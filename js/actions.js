import { getState, replaceState, resetToInitial, update as storeUpdate } from './store.js';
import {
  allTasks,
  autoTaskId,
  compareParcelMapPosition,
  computeDates,
  costCategoryLabel,
  costReport,
  defaultParcelMapPosition,
  findFruitSpecies,
  fruitHistory,
  getBed,
  getCrop,
  getParcel,
  getStartType,
  getVariety,
  harvestIncome,
  harvestReport,
  harvestSeason,
  harvestUnitLabel,
  normalizeDepletionPct,
  normalizeDripEfficiency,
  normalizeEffectiveRainFactor,
  normalizeIrrigationFactor,
  normalizeKcProfile,
  normalizeRootDepth,
  normalizeSoilTexture,
  normalizeWaterProfile,
  plantingLabel,
  plantingMetrics,
  seasonComparison,
  seasonPlanVsActual,
  seasonPlantings,
} from './model.js';
import { normalizeState } from './seed.js';
import { parseHuertoMercadilloBackup, parseHuertoMercadilloBridge, resolveSaleMapping } from './sales.js';
import { buildHydrawiseIrrigationRecords, normalizeHydrawiseConfig } from './hydrawise.js';
import { normalizeClimate } from './climate.js';
import {
  COST_CATEGORIES,
  DEFAULT_LABOR_RATE,
  DEFAULT_TASK_MINUTES,
  ASSOCIATION_TYPES,
  BED_COVER_KINDS,
  HARVEST_QUALITIES,
  HARVEST_UNITS,
  ITINERARY_ANCHORS,
  MAP_BOARD_WIDTH,
  MAP_CARD_WIDTH,
  NOTE_PHOTO_MAX_CHARS,
  SEED_STOCK_UNITS,
  START_TYPES,
  START_TYPE_LABELS,
  SUN_EXPOSURES,
  SUPPLY_CATEGORIES,
  SUPPLY_UNITS,
  IRRIGATION_METHODS,
  SCOUTING_TYPES,
  SCOUTING_SEVERITIES,
  SCOUTING_STATUSES,
  SCOUTING_SYMPTOMS,
  SCOUTING_PLANT_PARTS,
  PURCHASE_CATEGORIES,
  PURCHASE_PRIORITIES,
  PURCHASE_STATUSES,
  TASK_RECURRENCES,
  TASK_RECURRENCE_LABELS,
} from './constants.js';
import { addDays, addMonths, formatNumber, normalizeText, toCsv, todayISO, uid } from './utils.js';
import { t } from './i18n.js';
import { savePhoto } from './photos.js';
import { mergeStates } from './sync.js';

function cleanupOrphanSuccessions(state) {
  const groups = new Map();
  for (const planting of state.plantings || []) {
    if (!planting.successionId) continue;
    if (!groups.has(planting.successionId)) groups.set(planting.successionId, []);
    groups.get(planting.successionId).push(planting);
  }
  for (const group of groups.values()) {
    if (group.length <= 1) {
      for (const planting of group) {
        planting.successionId = null;
        planting.successionIndex = null;
      }
      continue;
    }
    group.sort((a, b) => (Number(a.successionIndex) || 0) - (Number(b.successionIndex) || 0));
    group.forEach((planting, index) => { planting.successionIndex = index; });
  }
}

function update(mutator) {
  const state = getState();
  if (state.settings?.accessMode === 'viewer') {
    const error = new Error(t('errors.readOnlyMode'));
    error.code = 'READ_ONLY';
    throw error;
  }
  return storeUpdate((draft) => {
    const result = mutator(draft);
    cleanupOrphanSuccessions(draft);
    return result;
  });
}

export function setAccessMode(mode) {
  const nextMode = mode === 'viewer' ? 'viewer' : 'editor';
  return storeUpdate((state) => {
    state.settings = { ...state.settings, accessMode: nextMode };
    return nextMode;
  });
}

function cleanupProgressForPlantings(state, plantings) {
  if (!plantings.length) return;
  const ids = plantings.map((planting) => planting.id);
  for (const key of Object.keys(state.taskProgress || {})) {
    if (ids.some((id) => key.endsWith(`:${id}`))) {
      delete state.taskProgress[key];
    }
  }
}

function cleanupHarvestsForPlantings(state, plantings) {
  if (!plantings.length) return 0;
  const ids = new Set(plantings.map((planting) => planting.id));
  const before = (state.harvests || []).length;
  state.harvests = (state.harvests || []).filter((harvest) => !ids.has(harvest.plantingId));
  return before - state.harvests.length;
}

function cleanupItineraryProgress(state, itineraryId, plantingIds = null) {
  const prefix = `auto:itinerary:${itineraryId}:`;
  const plantingIdSet = plantingIds ? new Set(plantingIds) : null;
  for (const key of Object.keys(state.taskProgress || {})) {
    if (!key.startsWith(prefix)) continue;
    if (plantingIdSet && !plantingIdSet.has(key.split(':').pop())) continue;
    delete state.taskProgress[key];
  }
}

function cleanupItineraryTaskProgress(state, itineraryId, taskId) {
  const prefix = `auto:itinerary:${itineraryId}:${taskId}:`;
  for (const key of Object.keys(state.taskProgress || {})) {
    if (key.startsWith(prefix)) delete state.taskProgress[key];
  }
}

function cleanupNotesForPlantings(state, plantings) {
  if (!plantings.length) return 0;
  const byId = new Map(plantings.map((planting) => [planting.id, planting]));
  let preserved = 0;
  for (const note of state.notes || []) {
    if (!note.plantingId || !byId.has(note.plantingId)) continue;
    note.plantingLabel = plantingLabel(state, byId.get(note.plantingId)) || note.plantingLabel || '';
    note.plantingId = null;
    preserved += 1;
  }
  return preserved;
}

function cleanupCostRecordsForPlantings(state, plantings) {
  if (!plantings.length) return;
  const byId = new Map(plantings.map((planting) => [planting.id, planting]));
  for (const collection of [state.labor || [], state.costs || []]) {
    for (const entry of collection) {
      if (!entry.plantingId || !byId.has(entry.plantingId)) continue;
      const planting = byId.get(entry.plantingId);
      const crop = state.crops.find((item) => item.id === planting.cropId);
      entry.plantingLabel = plantingLabel(state, planting) || entry.plantingLabel || '';
      entry.cropId = crop?.id || entry.cropId || planting.cropId;
      entry.cropName = crop?.name || entry.cropName || '';
      entry.plantingId = null;
    }
  }
}

function nextFreeMapPosition(parcels) {
  const used = new Set(parcels.map((parcel) => `${Math.round(Number(parcel.mapX) || 0)}:${Math.round(Number(parcel.mapY) || 0)}`));
  for (let index = 0; index < 1000; index += 1) {
    const position = defaultParcelMapPosition(index);
    if (!used.has(`${position.x}:${position.y}`)) return position;
  }
  return defaultParcelMapPosition(parcels.length);
}

function dateInSeason(dateStr, season) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!match) return dateStr;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const year = Number(season);
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, maxDay)).padStart(2, '0')}`;
}

function selectedPlantings(state, ids) {
  const set = new Set(Array.isArray(ids) ? ids : []);
  return state.plantings.filter((planting) => set.has(planting.id));
}

export function addParcel({ name, color, notes }) {
  return update((state) => {
    const position = nextFreeMapPosition(state.parcels);
    const parcel = {
      id: uid('parcel'),
      name: String(name || '').trim(),
      color: color || '#4f8a5b',
      notes: notes || '',
      mapX: position.x,
      mapY: position.y,
    };
    state.parcels.push(parcel);
    return parcel;
  });
}

export function moveParcelMap(id, mapX, mapY) {
  return update((state) => {
    const parcel = state.parcels.find((item) => item.id === id);
    if (!parcel) return null;
    const x = Number(mapX);
    const y = Number(mapY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return parcel;
    parcel.mapX = Math.max(0, Math.min(MAP_BOARD_WIDTH - MAP_CARD_WIDTH, Math.round(x)));
    parcel.mapY = Math.max(0, Math.round(y));
    return parcel;
  });
}

export function autoLayoutMap() {
  return update((state) => {
    state.parcels.forEach((parcel, index) => {
      const position = defaultParcelMapPosition(index);
      parcel.mapX = position.x;
      parcel.mapY = position.y;
    });
    return state.parcels.length;
  });
}

/**
 * Reordena las parcelas en Bancales manteniendo los huecos del tablero.
 * La parcela arrastrada pasa al hueco de la destino; las intermedias se
 * desplazan una posición. Así Tarjetas y Bancales siguen el mismo orden.
 */
export function reorderMapParcel(parcelId, targetId) {
  return update((state) => {
    if (!parcelId || !targetId || parcelId === targetId) return false;
    const ordered = state.parcels.slice().sort(compareParcelMapPosition);
    const from = ordered.findIndex((parcel) => parcel.id === parcelId);
    const to = ordered.findIndex((parcel) => parcel.id === targetId);
    if (from < 0 || to < 0) return false;
    const slots = ordered.map((parcel) => ({ mapX: parcel.mapX, mapY: parcel.mapY }));
    const [moved] = ordered.splice(from, 1);
    ordered.splice(to, 0, moved);
    ordered.forEach((parcel, index) => {
      parcel.mapX = slots[index].mapX;
      parcel.mapY = slots[index].mapY;
    });
    return true;
  });
}

export function updateParcel(id, data) {
  return update((state) => {
    const parcel = state.parcels.find((item) => item.id === id);
    if (!parcel) return null;
    Object.assign(parcel, {
      name: String(data.name || parcel.name).trim(),
      color: data.color || parcel.color,
      notes: data.notes ?? parcel.notes,
    });
    return parcel;
  });
}

export function saveParcelPolygon(id, points) {
  return update((state) => {
    const parcel = state.parcels.find((item) => item.id === id);
    if (!parcel) return null;
    parcel.mapPolygon = (Array.isArray(points) ? points : [])
      .filter((point) => point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)))
      .map((point) => ({
        x: Math.max(0, Math.min(MAP_BOARD_WIDTH, Math.round(Number(point.x)))),
        y: Math.max(0, Math.round(Number(point.y))),
      }))
      .slice(0, 200);
    return parcel;
  });
}

export function deleteParcel(id) {
  return update((state) => {
    const bedIds = new Set(state.beds.filter((bed) => bed.parcelId === id).map((bed) => bed.id));
    const affectedPlantings = state.plantings.filter((planting) => bedIds.has(planting.bedId));
    cleanupProgressForPlantings(state, affectedPlantings);
    const removedHarvests = cleanupHarvestsForPlantings(state, affectedPlantings);
    cleanupNotesForPlantings(state, affectedPlantings);
    cleanupCostRecordsForPlantings(state, affectedPlantings);
    state.plantings = state.plantings.filter((planting) => !bedIds.has(planting.bedId));
    state.bedCovers = (state.bedCovers || []).filter((cover) => !bedIds.has(cover.bedId));
    state.beds = state.beds.filter((bed) => !bedIds.has(bed.id));
    state.structures = (state.structures || []).filter((structure) => structure.parcelId !== id);
    const removedFruits = (state.fruitTrees || []).filter((fruit) => fruit.parcelId === id);
    const removedFruitIds = new Set(removedFruits.map((fruit) => fruit.id));
    state.fruitTrees = (state.fruitTrees || []).filter((fruit) => fruit.parcelId !== id);
    state.fruitHarvests = (state.fruitHarvests || []).filter((harvest) => !removedFruitIds.has(harvest.fruitId));
    state.irrigations = (state.irrigations || []).filter((entry) => !entry.fruitId || !removedFruitIds.has(entry.fruitId));
    for (const task of state.manualTasks || []) {
      if (task.fruitId && removedFruitIds.has(task.fruitId)) task.fruitId = null;
    }
    for (const note of state.notes || []) {
      if (note.fruitId && removedFruitIds.has(note.fruitId)) note.fruitId = null;
    }
    for (const entry of state.scouting || []) {
      if (entry.fruitId && removedFruitIds.has(entry.fruitId)) entry.fruitId = null;
    }
    state.parcels = state.parcels.filter((parcel) => parcel.id !== id);
    return { beds: bedIds.size, plantings: affectedPlantings.length, harvests: removedHarvests, fruits: removedFruits.length };
  });
}

function normalizeMapLines(value) {
  const count = Math.round(Number(value) || 0);
  return Number.isFinite(count) && count > 0 ? Math.min(count, 200) : null;
}

function normalizeLineNumbers(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => Math.round(Number(item))).filter((item) => Number.isInteger(item) && item >= 1 && item <= 200))].sort((a, b) => a - b);
}

function expandBedLinesForPlantings(state, bedId, plantings) {
  const bed = state.beds.find((item) => item.id === bedId);
  const declared = normalizeMapLines(bed?.mapLines);
  if (!bed || !declared) return;
  let maxUsed = declared;
  for (const planting of plantings || []) {
    if (!planting || planting.bedId !== bedId) continue;
    const explicit = normalizeLineNumbers(planting.lineNumbers);
    const lines = explicit.length
      ? explicit
      : Array.from(
        { length: Math.max(1, Math.round(Number(planting.rows) || 1)) },
        (_, index) => Math.max(1, Math.round(Number(planting.lineStart) || 1)) + index,
      );
    maxUsed = Math.max(maxUsed, ...lines);
  }
  if (maxUsed > declared) bed.mapLines = Math.min(200, maxUsed);
}

function normalizeBedLocation(locationType, structureName) {
  const type = ['tunnel', 'greenhouse'].includes(locationType) ? locationType : 'open';
  return {
    locationType: type,
    structureName: type === 'open' ? '' : String(structureName || '').trim().slice(0, 60),
  };
}

function resolveBedLocation(state, parcelId, { structureId, locationType, structureName } = {}) {
  const structure = structureId
    ? (state.structures || []).find((item) => item.id === structureId && item.parcelId === parcelId)
    : null;
  if (structureId && !structure) throw new Error(t('errors.structureMissing'));
  if (structure) {
    return { structureId: structure.id, locationType: structure.type, structureName: structure.name };
  }
  if (structureId === undefined) {
    return { structureId: null, ...normalizeBedLocation(locationType, structureName) };
  }
  return { structureId: null, locationType: 'open', structureName: '' };
}

export function saveStructure(input, existingId = null) {
  return update((state) => {
    const parcel = state.parcels.find((item) => item.id === input.parcelId);
    if (!parcel) throw new Error(t('errors.parcelRequired'));
    const name = String(input.name || '').trim().slice(0, 60);
    if (!name) throw new Error(t('errors.structureName'));
    const type = input.type === 'greenhouse' ? 'greenhouse' : 'tunnel';
    const notes = String(input.notes || '').slice(0, 500);
    state.structures = state.structures || [];
    const existing = existingId ? state.structures.find((item) => item.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.structureMissing'));
    if (existing) {
      existing.parcelId = parcel.id;
      existing.name = name;
      existing.type = type;
      existing.notes = notes;
      for (const bed of state.beds.filter((item) => item.structureId === existing.id)) {
        bed.locationType = type;
        bed.structureName = name;
      }
      return existing;
    }
    const structure = { id: uid('structure'), parcelId: parcel.id, name, type, notes };
    state.structures.push(structure);
    return structure;
  });
}

export function deleteStructure(id) {
  return update((state) => {
    if (!(state.structures || []).some((item) => item.id === id)) return 0;
    const affected = state.beds.filter((bed) => bed.structureId === id);
    for (const bed of affected) {
      bed.structureId = null;
      bed.locationType = 'open';
      bed.structureName = '';
    }
    state.structures = (state.structures || []).filter((item) => item.id !== id);
    return affected.length;
  });
}

export function addBed({ parcelId, name, lengthM, widthM, notes, sunExposure, mapOrientation, mapMixed, mapLines, structureId, locationType, structureName }) {
  return update((state) => {
    const bed = {
      id: uid('bed'),
      parcelId,
      name: String(name || '').trim(),
      lengthM: Number(lengthM) || 0,
      widthM: Number(widthM) || 1.2,
      notes: notes || '',
      sunExposure: SUN_EXPOSURES.some((item) => item.id === sunExposure) ? sunExposure : 'full',
      mapOrientation: mapOrientation === 'vertical' ? 'vertical' : 'horizontal',
      mapMixed: Boolean(mapMixed),
      mapLines: normalizeMapLines(mapLines),
      ...resolveBedLocation(state, parcelId, { structureId, locationType, structureName }),
    };
    state.beds.push(bed);
    return bed;
  });
}

export function addBeds({ parcelId, names, lengthM, widthM, notes, sunExposure, mapOrientation, mapMixed, mapLines, structureId, locationType, structureName }) {
  return update((state) => {
    const created = (Array.isArray(names) ? names : [])
      .map((name) => String(name || '').trim())
      .filter(Boolean)
      .map((name) => ({
        id: uid('bed'),
        parcelId,
        name,
        lengthM: Number(lengthM) || 0,
        widthM: Number(widthM) || 1.2,
        notes: notes || '',
        sunExposure: SUN_EXPOSURES.some((item) => item.id === sunExposure) ? sunExposure : 'full',
        mapOrientation: mapOrientation === 'vertical' ? 'vertical' : 'horizontal',
        mapMixed: Boolean(mapMixed),
        mapLines: normalizeMapLines(mapLines),
        ...resolveBedLocation(state, parcelId, { structureId, locationType, structureName }),
      }));
    state.beds.push(...created);
    return created;
  });
}

export function updateBed(id, data) {
  return update((state) => {
    const bed = state.beds.find((item) => item.id === id);
    if (!bed) return null;
    const parcelId = data.parcelId || bed.parcelId;
    let location;
    if (data.structureId !== undefined) {
      location = resolveBedLocation(state, parcelId, { structureId: data.structureId });
    } else if (data.locationType !== undefined || data.structureName !== undefined) {
      location = resolveBedLocation(state, parcelId, {
        locationType: data.locationType ?? bed.locationType,
        structureName: data.structureName ?? bed.structureName,
      });
    } else {
      const structure = (state.structures || []).find((item) => item.id === bed.structureId && item.parcelId === parcelId);
      location = structure
        ? { structureId: structure.id, locationType: structure.type, structureName: structure.name }
        : { structureId: null, locationType: 'open', structureName: '' };
    }
    Object.assign(bed, {
      parcelId,
      name: String(data.name || bed.name).trim(),
      lengthM: Number(data.lengthM) || 0,
      widthM: Number(data.widthM) || 1.2,
      notes: data.notes ?? bed.notes,
      sunExposure: SUN_EXPOSURES.some((item) => item.id === data.sunExposure)
        ? data.sunExposure
        : (bed.sunExposure || 'full'),
      mapOrientation: data.mapOrientation === 'vertical'
        ? 'vertical'
        : data.mapOrientation === 'horizontal'
          ? 'horizontal'
          : (bed.mapOrientation || 'horizontal'),
      mapMixed: data.mapMixed === undefined ? Boolean(bed.mapMixed) : Boolean(data.mapMixed),
      mapLines: data.mapLines === undefined ? (bed.mapLines || null) : normalizeMapLines(data.mapLines),
      ...location,
    });
    return bed;
  });
}

export function saveBedHydraulic(bedId, input) {
  return update((state) => {
    const bed = state.beds.find((item) => item.id === bedId);
    if (!bed) throw new Error(t('errors.bedRequired'));
    const current = bed.hydraulic || {};
    const rawLines = Array.isArray(input?.lines) ? input.lines : [];
    if (rawLines.length < 1 || rawLines.length > 100) throw new Error(t('errors.hydraulicLinesRequired'));
    if (input?.type && input.type !== 'drip') throw new Error(t('errors.hydraulicType'));
    const usedIds = new Set();
    const lines = rawLines.map((raw) => {
      const spacingCm = Number(raw?.spacingCm);
      if (!Number.isFinite(spacingCm) || spacingCm < 0.1 || spacingCm > 2000) {
        throw new Error(t('errors.hydraulicSpacing'));
      }
      let flowLh = null;
      if (raw?.flowLh !== null && raw?.flowLh !== undefined && raw?.flowLh !== '') {
        const flow = Number(raw.flowLh);
        if (!Number.isFinite(flow) || flow <= 0 || flow > 1000) throw new Error(t('errors.hydraulicFlow'));
        flowLh = Math.round(flow * 1000) / 1000;
      }
      const requestedId = typeof raw?.id === 'string' ? raw.id : '';
      const id = requestedId && !usedIds.has(requestedId) ? requestedId : uid('dripline');
      usedIds.add(id);
      return { id, spacingCm: Math.round(spacingCm * 100) / 100, flowLh };
    });
    bed.hydraulic = {
      type: 'drip',
      lines,
      efficiency: normalizeDripEfficiency(input?.efficiency ?? current.efficiency),
      localFactor: normalizeIrrigationFactor(input?.localFactor ?? current.localFactor),
      rainFactor: normalizeEffectiveRainFactor(input?.rainFactor ?? current.rainFactor),
      soilTexture: normalizeSoilTexture(input?.soilTexture ?? current.soilTexture),
      depletionPct: normalizeDepletionPct(input?.depletionPct ?? current.depletionPct),
      updatedAt: new Date().toISOString(),
    };
    return bed.hydraulic;
  });
}

export function deleteBedHydraulic(bedId) {
  return update((state) => {
    const bed = state.beds.find((item) => item.id === bedId);
    if (!bed) return false;
    const hadDesign = Boolean(bed.hydraulic?.lines?.length);
    delete bed.hydraulic;
    return hadDesign;
  });
}

export function deleteBed(id) {
  return update((state) => {
    const affectedPlantings = state.plantings.filter((planting) => planting.bedId === id);
    cleanupProgressForPlantings(state, affectedPlantings);
    const removedHarvests = cleanupHarvestsForPlantings(state, affectedPlantings);
    cleanupNotesForPlantings(state, affectedPlantings);
    cleanupCostRecordsForPlantings(state, affectedPlantings);
    state.plantings = state.plantings.filter((planting) => planting.bedId !== id);
    state.bedCovers = (state.bedCovers || []).filter((cover) => cover.bedId !== id);
    state.beds = state.beds.filter((bed) => bed.id !== id);
    return { plantings: affectedPlantings.length, harvests: removedHarvests };
  });
}

export function saveBedCover(input, existingId = null) {
  return update((state) => {
    const bed = state.beds.find((item) => item.id === input.bedId);
    if (!bed) throw new Error(t('errors.bedRequired'));
    const kind = BED_COVER_KINDS.some((item) => item.id === input.kind) ? input.kind : 'rest';
    const fromDate = String(input.fromDate || '');
    const toDate = String(input.toDate || fromDate);
    if (!fromDate) throw new Error(t('errors.startDateRequired'));
    if (toDate < fromDate) throw new Error(t('errors.endDateBeforeStart'));
    const species = String(input.species || '').trim();
    if (kind === 'green-manure' && !species) throw new Error(t('errors.greenManureSpecies'));
    const season = Number(input.season) || Number(fromDate.slice(0, 4)) || state.settings.season;
    const payload = {
      bedId: bed.id,
      season,
      kind,
      species,
      fromDate,
      toDate,
      notes: String(input.notes || ''),
    };
    if (existingId) {
      const cover = (state.bedCovers || []).find((item) => item.id === existingId);
      if (!cover) throw new Error(t('errors.bedCoverMissing'));
      Object.assign(cover, payload);
      return cover;
    }
    const cover = { id: uid('bed-cover'), ...payload };
    state.bedCovers = state.bedCovers || [];
    state.bedCovers.push(cover);
    return cover;
  });
}

export function deleteBedCover(id) {
  return update((state) => {
    const before = (state.bedCovers || []).length;
    state.bedCovers = (state.bedCovers || []).filter((item) => item.id !== id);
    return before - state.bedCovers.length;
  });
}

function cropPayload(data, current = {}) {
  return {
    name: String(data.name || current.name || '').trim(),
    family: String(data.family || current.family || 'Otras').trim(),
    icon: String(data.icon || current.icon || '🌱').slice(0, 8),
    color: data.color || current.color || '#4f8a5b',
    daysNursery: Math.max(0, Number(data.daysNursery ?? current.daysNursery ?? 0)),
    daysToHarvest: Math.max(0, Number(data.daysToHarvest ?? current.daysToHarvest ?? 0)),
    harvestDays: Math.max(0, Number(data.harvestDays ?? current.harvestDays ?? 0)),
    spacingCm: Math.max(1, Number(data.spacingCm ?? current.spacingCm ?? 30)),
    rowSpacingCm: Math.max(1, Number(data.rowSpacingCm ?? current.rowSpacingCm ?? 40)),
    yieldKgM2: Math.max(0, Number(data.yieldKgM2 ?? current.yieldKgM2 ?? 0)),
    salePrice: Math.max(0, Number(data.salePrice ?? current.salePrice ?? 0)),
    sunNeed: SUN_EXPOSURES.some((item) => item.id === data.sunNeed)
      ? data.sunNeed
      : (current.sunNeed || 'full'),
    seedsPerGram: Math.max(0, Number(data.seedsPerGram ?? current.seedsPerGram ?? 0)),
    seedsPerHole: Math.max(1, Number(data.seedsPerHole ?? current.seedsPerHole ?? 1)),
    seedExtraPct: Math.max(0, Number(data.seedExtraPct ?? current.seedExtraPct ?? 10)),
    trayCells: Math.max(0, Math.round(Number(data.trayCells ?? current.trayCells ?? 40))),
    nurseryLossPct: Math.min(95, Math.max(0, Number(data.nurseryLossPct ?? current.nurseryLossPct ?? 10))),
    notes: data.notes ?? current.notes ?? '',
    water: data.water !== undefined ? normalizeWaterProfile(data.water) : (current.water ?? null),
    kc: data.kc !== undefined ? normalizeKcProfile(data.kc) : (current.kc ?? null),
    rootDepthCm: normalizeRootDepth(data.rootDepthCm ?? current.rootDepthCm),
    depletionPct: normalizeDepletionPct(data.depletionPct ?? current.depletionPct, null),
  };
}

export function addCrop(data) {
  return update((state) => {
    const crop = { id: uid('crop'), ...cropPayload(data) };
    state.crops.push(crop);
    return crop;
  });
}

export function updateCrop(id, data) {
  return update((state) => {
    const crop = state.crops.find((item) => item.id === id);
    if (!crop) return null;
    Object.assign(crop, cropPayload(data, crop));
    return crop;
  });
}

export function deleteCrop(id) {
  return update((state) => {
    const affectedPlantings = state.plantings.filter((planting) => planting.cropId === id);
    cleanupProgressForPlantings(state, affectedPlantings);
    const removedHarvests = cleanupHarvestsForPlantings(state, affectedPlantings);
    cleanupNotesForPlantings(state, affectedPlantings);
    cleanupCostRecordsForPlantings(state, affectedPlantings);
    state.plantings = state.plantings.filter((planting) => planting.cropId !== id);
    const removedVarieties = state.varieties.filter((variety) => variety.cropId === id).length;
    state.varieties = state.varieties.filter((variety) => variety.cropId !== id);
    state.associations = (state.associations || []).filter((association) => association.cropA !== id && association.cropB !== id);
    const removedStock = (state.seedStock || []).filter((item) => item.cropId === id).length;
    state.seedStock = (state.seedStock || []).filter((item) => item.cropId !== id);
    const removedNursery = (state.nurseryBatches || []).filter((item) => item.cropId === id).length;
    state.nurseryBatches = (state.nurseryBatches || []).filter((item) => item.cropId !== id);
    for (const sale of state.sales || []) {
      if (sale.cropId === id) {
        sale.cropId = null;
        sale.varietyId = null;
      }
    }
    for (const [key, mapping] of Object.entries(state.saleMappings || {})) {
      if (mapping?.cropId === id) delete state.saleMappings[key];
    }
    state.crops = state.crops.filter((crop) => crop.id !== id);
    return {
      plantings: affectedPlantings.length,
      varieties: removedVarieties,
      harvests: removedHarvests,
      seedStock: removedStock,
      nurseryBatches: removedNursery,
    };
  });
}

export function saveFruitTree(data, existingId = null) {
  return update((state) => {
    const parcel = state.parcels.find((item) => item.id === data.parcelId);
    if (!parcel) throw new Error(t('errors.fruitParcel'));
    const speciesText = String(data.species || '').trim();
    if (!speciesText) throw new Error(t('errors.fruitSpecies'));
    const species = findFruitSpecies(speciesText);
    const count = Math.round(Number(data.count));
    if (!Number.isFinite(count) || count < 1 || count > 9999) throw new Error(t('errors.fruitCount'));
    const measure = (value) => {
      if (value === '' || value === null || value === undefined) return null;
      const number = Number(value);
      if (!Number.isFinite(number) || number <= 0 || number > 100) throw new Error(t('errors.fruitFrame'));
      return Math.round(number * 100) / 100;
    };
    let plantedYear = null;
    if (data.plantedYear !== '' && data.plantedYear !== null && data.plantedYear !== undefined) {
      const year = Number(data.plantedYear);
      const currentYear = new Date().getFullYear();
      if (!Number.isFinite(year) || year < 1900 || year > currentYear + 2) {
        throw new Error(t('errors.fruitYear'));
      }
      plantedYear = Math.round(year);
    }
    const now = new Date().toISOString();
    const payload = {
      parcelId: parcel.id,
      speciesId: species ? species.id : 'custom',
      species: species ? species.name : speciesText.slice(0, 60),
      variety: String(data.variety || '').trim().slice(0, 80),
      count,
      spacingM: measure(data.spacingM),
      rowSpacingM: measure(data.rowSpacingM),
      plantedYear,
      name: String(data.name || '').trim().slice(0, 80),
      notes: String(data.notes || '').slice(0, 2000),
      updatedAt: now,
    };
    state.fruitTrees = Array.isArray(state.fruitTrees) ? state.fruitTrees : [];
    if (existingId) {
      const existing = state.fruitTrees.find((item) => item.id === existingId);
      if (!existing) throw new Error(t('errors.fruitMissing'));
      const previousParcelId = existing.parcelId;
      Object.assign(existing, payload);
      if (existing.parcelId !== previousParcelId) {
        for (const entry of state.irrigations || []) {
          if (entry.fruitId === existing.id) entry.parcelId = existing.parcelId;
        }
        for (const entry of state.scouting || []) {
          if (entry.fruitId === existing.id) entry.parcelId = existing.parcelId;
        }
      }
      return existing;
    }
    const fruit = { id: uid('fruit'), ...payload, createdAt: now };
    state.fruitTrees.push(fruit);
    return fruit;
  });
}

export function deleteFruitTree(id) {
  return update((state) => {
    const fruit = (state.fruitTrees || []).find((item) => item.id === id) || null;
    if (!fruit) throw new Error(t('errors.fruitMissing'));
    state.fruitTrees = state.fruitTrees.filter((item) => item.id !== id);
    state.fruitHarvests = (state.fruitHarvests || []).filter((harvest) => harvest.fruitId !== id);
    state.irrigations = (state.irrigations || []).filter((entry) => entry.fruitId !== id);
    for (const task of state.manualTasks || []) {
      if (task.fruitId === id) task.fruitId = null;
    }
    for (const note of state.notes || []) {
      if (note.fruitId === id) note.fruitId = null;
    }
    for (const entry of state.scouting || []) {
      if (entry.fruitId === id) entry.fruitId = null;
    }
    return fruit;
  });
}

export function saveFruitHarvest(input, existingId = null) {
  return update((state) => {
    const fruit = (state.fruitTrees || []).find((item) => item.id === input.fruitId);
    if (!fruit) throw new Error(t('errors.fruitHarvestFruit'));
    const date = String(input.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(t('errors.fruitHarvestDate'));
    const kg = Math.round((Number(input.kg) || 0) * 100) / 100;
    if (!Number.isFinite(kg) || kg <= 0 || kg > 1000000) throw new Error(t('errors.fruitHarvestKg'));
    const now = new Date().toISOString();
    const payload = {
      fruitId: fruit.id,
      date,
      kg,
      quality: HARVEST_QUALITIES.includes(input.quality) ? input.quality : '',
      notes: String(input.notes || '').slice(0, 1000),
      updatedAt: now,
    };
    state.fruitHarvests = Array.isArray(state.fruitHarvests) ? state.fruitHarvests : [];
    const existing = existingId ? state.fruitHarvests.find((item) => item.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.fruitHarvestMissing'));
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const record = { id: uid('fruitHarvest'), ...payload, createdAt: now };
    state.fruitHarvests.push(record);
    return record;
  });
}

export function deleteFruitHarvest(id) {
  return update((state) => {
    const record = (state.fruitHarvests || []).find((item) => item.id === id) || null;
    if (!record) throw new Error(t('errors.fruitHarvestMissing'));
    state.fruitHarvests = state.fruitHarvests.filter((item) => item.id !== id);
    return record;
  });
}

export function saveAssociation(input, existingId = null) {
  return update((state) => {
    const cropA = state.crops.find((crop) => crop.id === input.cropA);
    const cropB = state.crops.find((crop) => crop.id === input.cropB);
    if (!cropA || !cropB) throw new Error(t('errors.twoCropsValid'));
    if (cropA.id === cropB.id) throw new Error(t('errors.twoDifferentCrops'));
    const type = ASSOCIATION_TYPES.some((item) => item.id === input.type) ? input.type : 'good';
    const notes = String(input.notes || '');
    const duplicate = (state.associations || []).find((item) => (
      ((item.cropA === cropA.id && item.cropB === cropB.id) || (item.cropA === cropB.id && item.cropB === cropA.id))
      && item.id !== existingId
    ));
    if (duplicate) {
      Object.assign(duplicate, { cropA: cropA.id, cropB: cropB.id, type, notes });
      return duplicate;
    }
    if (existingId) {
      const association = (state.associations || []).find((item) => item.id === existingId);
      if (!association) throw new Error(t('errors.associationMissing'));
      Object.assign(association, { cropA: cropA.id, cropB: cropB.id, type, notes });
      return association;
    }
    const association = { id: uid('association'), cropA: cropA.id, cropB: cropB.id, type, notes };
    state.associations = state.associations || [];
    state.associations.push(association);
    return association;
  });
}

export function deleteAssociation(id) {
  return update((state) => {
    const before = (state.associations || []).length;
    state.associations = (state.associations || []).filter((item) => item.id !== id);
    return before - state.associations.length;
  });
}

export function addVariety(cropId, name) {
  return update((state) => {
    const variety = {
      id: uid('var'),
      cropId,
      name: String(name || '').trim(),
    };
    if (!variety.name) throw new Error(t('errors.varietyName'));
    state.varieties.push(variety);
    return variety;
  });
}

export function deleteVariety(id) {
  return update((state) => {
    let cleared = 0;
    for (const planting of state.plantings) {
      if (planting.varietyId === id) {
        planting.varietyId = null;
        cleared += 1;
      }
    }
    for (const item of state.seedStock || []) {
      if (item.varietyId === id) item.varietyId = null;
    }
    for (const batch of state.nurseryBatches || []) {
      if (batch.varietyId === id) batch.varietyId = null;
    }
    for (const sale of state.sales || []) {
      if (sale.varietyId === id) sale.varietyId = null;
    }
    for (const mapping of Object.values(state.saleMappings || {})) {
      if (mapping?.varietyId === id) mapping.varietyId = null;
    }
    state.varieties = state.varieties.filter((variety) => variety.id !== id);
    return { cleared };
  });
}

export function savePlanting(input, existingId = null) {
  return update((state) => {
    const crop = state.crops.find((item) => item.id === input.cropId);
    const bed = state.beds.find((item) => item.id === input.bedId);
    if (!crop) throw new Error(t('errors.cropRequired'));
    if (!bed) throw new Error(t('errors.bedRequired'));
    if (!input.sowDate) throw new Error(t('errors.plantingDateRequired'));

    const varietyId = input.varietyId && state.varieties.some((variety) => variety.id === input.varietyId && variety.cropId === input.cropId)
      ? input.varietyId
      : null;
    const startType = START_TYPES.includes(input.startType)
      ? input.startType
      : (Number(input.daysNursery) > 0 ? 'self' : 'direct');
    const requestedNursery = Math.max(0, Number(input.daysNursery) || 0);
    if (startType === 'self' && requestedNursery <= 0) {
      throw new Error(t('errors.nurseryDaysRequired'));
    }
    const daysNursery = startType === 'self' ? requestedNursery : 0;

    const dates = computeDates({
      sowDate: input.sowDate,
      daysNursery,
      daysToHarvest: input.daysToHarvest,
      harvestDays: input.harvestDays,
    });
    const existingPlanting = existingId ? state.plantings.find((item) => item.id === existingId) : null;
    const itineraryIds = Array.isArray(input.itineraryIds)
      ? [...new Set(input.itineraryIds)].filter((id) => (state.itineraries || []).some((itinerary) => itinerary.id === id))
      : (existingPlanting?.itineraryIds || []);

    const inputLines = normalizeLineNumbers(input.lineNumbers);
    const inputRows = Math.max(1, Math.round(Number(input.rows) || 1));
    const inputLineStart = Math.max(1, Math.round(Number(input.lineStart) || 1));
    const lineNumbers = inputLines.length
      ? inputLines
      : Array.from({ length: inputRows }, (_, index) => inputLineStart + index).filter((line) => line <= 200);
    const rowCount = Math.max(1, lineNumbers.length);
    const payload = {
      cropId: input.cropId,
      varietyId,
      bedId: input.bedId,
      season: Number(input.season) || new Date().getFullYear(),
      sowDate: input.sowDate,
      lengthM: Math.max(0, Number(input.lengthM) || 0),
      rows: rowCount,
      lineStart: lineNumbers[0] || 1,
      lineNumbers,
      startType,
      daysNursery,
      daysToHarvest: Math.max(0, Number(input.daysToHarvest) || 0),
      harvestDays: Math.max(0, Number(input.harvestDays) || 0),
      notes: input.notes || '',
      itineraryIds,
      ...dates,
    };

    if (existingId) {
      const planting = existingPlanting;
      if (!planting) throw new Error(t('errors.plantingMissing'));
      const nextItineraries = new Set(itineraryIds);
      for (const itineraryId of planting.itineraryIds || []) {
        if (!nextItineraries.has(itineraryId)) {
          cleanupItineraryProgress(state, itineraryId, [planting.id]);
        }
      }
      Object.assign(planting, payload);
      expandBedLinesForPlantings(state, planting.bedId, [planting]);
      return planting;
    }

    const planting = { id: uid('planting'), ...payload };
    state.plantings.push(planting);
    expandBedLinesForPlantings(state, planting.bedId, [planting]);
    return planting;
  });
}

export function deletePlanting(id) {
  return update((state) => {
    const planting = state.plantings.find((item) => item.id === id);
    if (!planting) return false;
    cleanupProgressForPlantings(state, [planting]);
    cleanupHarvestsForPlantings(state, [planting]);
    cleanupNotesForPlantings(state, [planting]);
    cleanupCostRecordsForPlantings(state, [planting]);
    state.plantings = state.plantings.filter((item) => item.id !== id);
    return true;
  });
}

export function movePlanting(id, bedId) {
  return update((state) => {
    const planting = state.plantings.find((item) => item.id === id);
    const bed = state.beds.find((item) => item.id === bedId);
    if (!planting) throw new Error(t('errors.plantingMissing'));
    if (!bed) throw new Error(t('errors.targetBedMissing'));
    planting.bedId = bed.id;
    expandBedLinesForPlantings(state, bed.id, [planting]);
    return planting;
  });
}

export function batchMovePlantings(ids, bedId) {
  return update((state) => {
    const bed = state.beds.find((item) => item.id === bedId);
    if (!bed) throw new Error(t('errors.bedRequired'));
    const plantings = selectedPlantings(state, ids);
    if (!plantings.length) throw new Error(t('errors.selectPlantings'));
    for (const planting of plantings) planting.bedId = bed.id;
    expandBedLinesForPlantings(state, bed.id, plantings);
    return plantings.length;
  });
}

export function batchShiftPlantings(ids, days) {
  return update((state) => {
    const shift = Math.round(Number(days) || 0);
    if (!shift) throw new Error(t('errors.shiftDays'));
    const plantings = selectedPlantings(state, ids);
    if (!plantings.length) throw new Error(t('errors.selectPlantings'));
    for (const planting of plantings) {
      planting.sowDate = addDays(planting.sowDate, shift);
      Object.assign(planting, computeDates({
        sowDate: planting.sowDate,
        daysNursery: planting.daysNursery,
        daysToHarvest: planting.daysToHarvest,
        harvestDays: planting.harvestDays,
      }));
    }
    return plantings.length;
  });
}

export function batchSetPlantingSeason(ids, season) {
  return update((state) => {
    const targetSeason = Number(season);
    if (!Number.isInteger(targetSeason) || targetSeason < 1900 || targetSeason > 2200) {
      throw new Error(t('errors.seasonRequired'));
    }
    const plantings = selectedPlantings(state, ids);
    if (!plantings.length) throw new Error(t('errors.selectPlantings'));
    const plantingIds = new Set(plantings.map((planting) => planting.id));
    for (const planting of plantings) {
      planting.season = targetSeason;
      planting.sowDate = dateInSeason(planting.sowDate, targetSeason);
      Object.assign(planting, computeDates({
        sowDate: planting.sowDate,
        daysNursery: planting.daysNursery,
        daysToHarvest: planting.daysToHarvest,
        harvestDays: planting.harvestDays,
      }));
    }
    for (const entry of [...(state.labor || []), ...(state.costs || [])]) {
      if (entry.plantingId && plantingIds.has(entry.plantingId)) entry.season = targetSeason;
    }
    return plantings.length;
  });
}

function orderedSeasonList(state, season) {
  const items = seasonPlantings(state, season);
  return items.map((planting, index) => ({ planting, index }))
    .sort((a, b) => {
      const ao = Number.isFinite(Number(a.planting.planOrder)) && a.planting.planOrder !== null ? Number(a.planting.planOrder) : null;
      const bo = Number.isFinite(Number(b.planting.planOrder)) && b.planting.planOrder !== null ? Number(b.planting.planOrder) : null;
      if (ao !== null && bo !== null) return ao - bo || a.index - b.index;
      if (ao !== null) return -1;
      if (bo !== null) return 1;
      return a.index - b.index;
    })
    .map(({ planting }) => planting);
}

export function duplicatePlantings(ids) {
  return update((state) => {
    const wanted = new Set((ids || []).map(String));
    const sources = state.plantings.filter((planting) => wanted.has(planting.id));
    if (!sources.length) throw new Error(t('errors.noPlantingsSelected'));
    const copies = sources.map((planting) => {
      const copy = JSON.parse(JSON.stringify(planting));
      copy.id = uid('planting');
      copy.planOrder = null;
      copy.successionId = null;
      copy.successionIndex = null;
      return copy;
    });
    state.plantings.push(...copies);
    return copies.map((copy) => copy.id);
  });
}

export function createSuccession(sourceId, { intervalDays, repetitions, bedId } = {}) {
  return update((state) => {
    const source = state.plantings.find((planting) => planting.id === sourceId);
    if (!source) throw new Error(t('errors.plantingMissing'));
    const interval = Math.round(Number(intervalDays));
    const count = Math.round(Number(repetitions));
    if (!Number.isFinite(interval) || interval < 1 || interval > 365) throw new Error(t('errors.successionInterval'));
    if (!Number.isFinite(count) || count < 1 || count > 52) throw new Error(t('errors.successionRepetitions'));
    const destination = state.beds.find((bed) => bed.id === (bedId || source.bedId));
    if (!destination) throw new Error(t('errors.bedRequired'));
    const existingGroup = source.successionId
      ? state.plantings.filter((planting) => planting.successionId === source.successionId)
      : [];
    const successionId = source.successionId || uid('succ');
    let base = source;
    let maxIndex = 0;
    if (existingGroup.length) {
      maxIndex = Math.max(...existingGroup.map((planting) => Number(planting.successionIndex) || 0));
      base = existingGroup.slice().sort((a, b) => (Number(b.successionIndex) || 0) - (Number(a.successionIndex) || 0)
        || String(b.sowDate).localeCompare(String(a.sowDate)))[0];
    } else {
      source.successionId = successionId;
      source.successionIndex = 0;
    }
    const copies = [];
    for (let step = 1; step <= count; step += 1) {
      const sowDate = addDays(base.sowDate, interval * step);
      const copy = JSON.parse(JSON.stringify(base));
      copy.id = uid('planting');
      copy.planOrder = null;
      copy.sowDate = sowDate;
      copy.bedId = destination.id;
      copy.successionId = successionId;
      copy.successionIndex = maxIndex + step;
      Object.assign(copy, computeDates({
        sowDate,
        daysNursery: copy.daysNursery,
        daysToHarvest: copy.daysToHarvest,
        harvestDays: copy.harvestDays,
      }));
      copies.push(copy);
    }
    state.plantings.push(...copies);
    expandBedLinesForPlantings(state, destination.id, copies);
    return { ids: copies.map((copy) => copy.id), successionId, count: copies.length };
  });
}

export function removeFromSuccession(id) {
  return update((state) => {
    const planting = state.plantings.find((item) => item.id === id);
    if (!planting || !planting.successionId) return false;
    planting.successionId = null;
    planting.successionIndex = null;
    return true;
  });
}

export function reorderPlantingsBlock(ids, targetId, position = 'before') {
  return update((state) => {
    const movedIds = new Set((ids || []).map(String));
    const first = state.plantings.find((planting) => movedIds.has(planting.id));
    const target = state.plantings.find((planting) => planting.id === targetId);
    if (!first || !target || movedIds.has(targetId)) return false;
    const season = Number(first.season);
    if (Number(target.season) !== season) return false;
    const ordered = orderedSeasonList(state, season);
    const moving = ordered.filter((planting) => movedIds.has(planting.id));
    if (!moving.length) return false;
    const rest = ordered.filter((planting) => !movedIds.has(planting.id));
    let index = rest.findIndex((planting) => planting.id === targetId);
    if (index < 0) return false;
    if (position === 'after') index += 1;
    rest.splice(index, 0, ...moving);
    rest.forEach((planting, order) => { planting.planOrder = order; });
    return true;
  });
}

export function deletePlantings(ids) {
  return update((state) => {
    const plantings = selectedPlantings(state, ids);
    if (!plantings.length) throw new Error(t('errors.selectPlantings'));
    cleanupProgressForPlantings(state, plantings);
    cleanupHarvestsForPlantings(state, plantings);
    cleanupNotesForPlantings(state, plantings);
    cleanupCostRecordsForPlantings(state, plantings);
    const idsToRemove = new Set(plantings.map((planting) => planting.id));
    state.plantings = state.plantings.filter((planting) => !idsToRemove.has(planting.id));
    return plantings.length;
  });
}

export function duplicateSeason({ fromSeason, toSeason }) {
  return update((state) => {
    const sourceSeason = Number(fromSeason) || Number(state.settings.season);
    const targetSeason = Number(toSeason);
    if (!Number.isInteger(targetSeason) || targetSeason < 1900 || targetSeason > 2200) {
      throw new Error(t('errors.seasonRequired'));
    }
    if (targetSeason === sourceSeason) throw new Error(t('errors.targetSeasonDifferent'));
    const source = seasonPlantings(state, sourceSeason);
    if (!source.length) throw new Error(t('errors.noPlantingsInSeason', { season: sourceSeason }));
    const itineraryIds = new Set((state.itineraries || []).map((itinerary) => itinerary.id));
    const copies = source.map((planting) => {
      const sowDate = dateInSeason(planting.sowDate, targetSeason);
      return {
        id: uid('planting'),
        cropId: planting.cropId,
        varietyId: planting.varietyId && state.varieties.some((variety) => variety.id === planting.varietyId && variety.cropId === planting.cropId)
          ? planting.varietyId
          : null,
        bedId: planting.bedId,
        season: targetSeason,
        sowDate,
        lengthM: planting.lengthM,
        rows: planting.rows,
        lineStart: planting.lineStart || 1,
        lineNumbers: Array.isArray(planting.lineNumbers) ? [...planting.lineNumbers] : [],
        startType: planting.startType,
        daysNursery: planting.daysNursery,
        daysToHarvest: planting.daysToHarvest,
        harvestDays: planting.harvestDays,
        notes: planting.notes || '',
        itineraryIds: (planting.itineraryIds || []).filter((id) => itineraryIds.has(id)),
        ...computeDates({
          sowDate,
          daysNursery: planting.daysNursery,
          daysToHarvest: planting.daysToHarvest,
          harvestDays: planting.harvestDays,
        }),
      };
    });
    state.plantings.push(...copies);
    return copies.length;
  });
}

export function savePurchase(input, existingId = null) {
  return update((state) => {
    const name = String(input.name || '').trim().slice(0, 100);
    if (!name) throw new Error(t('errors.purchaseName'));
    const quantity = Number(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) throw new Error(t('errors.purchaseQuantity'));
    const estimatedPrice = Math.max(0, Number(input.estimatedPrice) || 0);
    const now = new Date().toISOString();
    const payload = {
      name,
      category: PURCHASE_CATEGORIES.includes(input.category) ? input.category : 'otherPurchase',
      quantity: Math.max(0, quantity),
      unit: String(input.unit || 'units').trim().slice(0, 20) || 'units',
      supplier: String(input.supplier || '').trim().slice(0, 80),
      estimatedPrice,
      priority: PURCHASE_PRIORITIES.includes(input.priority) ? input.priority : 'normal',
      status: PURCHASE_STATUSES.includes(input.status) ? input.status : 'pending',
      neededBy: /^\d{4}-\d{2}-\d{2}$/.test(String(input.neededBy || '')) ? String(input.neededBy) : '',
      notes: String(input.notes || '').slice(0, 500),
      updatedAt: now,
    };
    state.purchases = Array.isArray(state.purchases) ? state.purchases : [];
    const existing = existingId ? state.purchases.find((entry) => entry.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.purchaseMissing'));
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const purchase = { id: uid('purchase'), ...payload, createdAt: now };
    state.purchases.push(purchase);
    return purchase;
  });
}

export function deletePurchase(id) {
  return update((state) => {
    const before = (state.purchases || []).length;
    state.purchases = (state.purchases || []).filter((entry) => entry.id !== id);
    return before - state.purchases.length;
  });
}

export function saveScouting(input, existingId = null) {
  return update((state) => {
    const date = String(input.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(t('errors.scoutingDate'));
    state.scouting = Array.isArray(state.scouting) ? state.scouting : [];
    const existing = existingId ? state.scouting.find((entry) => entry.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.scoutingMissing'));
    const fruitId = input.fruitId === undefined
      ? (existing?.fruitId || null)
      : (input.fruitId || null);
    const fruit = fruitId ? (state.fruitTrees || []).find((item) => item.id === fruitId) : null;
    if (fruitId && !fruit) throw new Error(t('errors.scoutingFruit'));
    let planting = null;
    let parcel;
    let bed;
    if (fruit) {
      parcel = state.parcels.find((item) => item.id === fruit.parcelId);
      if (!parcel) throw new Error(t('errors.scoutingParcel'));
    } else {
      const plantingId = input.plantingId === undefined
        ? (existing?.plantingId || null)
        : (input.plantingId || null);
      planting = plantingId ? state.plantings.find((item) => item.id === plantingId) : null;
      if (plantingId && !planting) throw new Error(t('errors.scoutingPlanting'));
      if (planting) {
        bed = state.beds.find((item) => item.id === planting.bedId) || null;
        parcel = bed ? state.parcels.find((item) => item.id === bed.parcelId) : null;
        if (!parcel) throw new Error(t('errors.scoutingPlanting'));
      } else {
        parcel = state.parcels.find((item) => item.id === input.parcelId);
        if (!parcel) throw new Error(t('errors.scoutingParcel'));
        bed = input.bedId ? state.beds.find((item) => item.id === input.bedId) : null;
        if (input.bedId && (!bed || bed.parcelId !== parcel.id)) throw new Error(t('errors.scoutingBed'));
      }
    }
    const rawName = String(input.name || '').trim().slice(0, 100);
    const unidentified = Boolean(input.unidentified) || !rawName;
    const name = unidentified ? '' : rawName;
    const rawPhotos = Array.isArray(input.photos) ? input.photos : (existing?.photos || []);
    if (rawPhotos.length > 3) throw new Error(t('errors.scoutingPhotoLimit'));
    for (const photo of rawPhotos) {
      if (!photo || !/^data:image\//i.test(String(photo))) throw new Error(t('errors.photoFormat'));
      if (String(photo).length > NOTE_PHOTO_MAX_CHARS) throw new Error(t('errors.photoTooLarge'));
    }
    const photos = rawPhotos.map(String);
    const previousPhotos = Array.isArray(existing?.photos) ? existing.photos : [];
    const previousIds = Array.isArray(existing?.photoIds) ? existing.photoIds : [];
    const usedPrevious = new Set();
    const photoIds = photos.map((photo) => {
      const index = previousPhotos.findIndex((previous, candidate) => previous === photo && !usedPrevious.has(candidate));
      if (index >= 0) {
        usedPrevious.add(index);
        return previousIds[index] || uid('photo');
      }
      return uid('photo');
    });
    photos.forEach((photo, index) => {
      savePhoto(photoIds[index], photo).catch(() => {});
    });
    const now = new Date().toISOString();
    const payload = {
      date,
      season: Number(date.slice(0, 4)) || Number(state.settings.season),
      parcelId: parcel.id,
      bedId: bed ? bed.id : null,
      plantingId: planting?.id || null,
      fruitId: fruit ? fruit.id : null,
      cropId: planting?.cropId || null,
      varietyId: planting?.varietyId || null,
      type: SCOUTING_TYPES.includes(input.type) ? input.type : (existing?.type || 'otherObservation'),
      name,
      unidentified,
      severity: SCOUTING_SEVERITIES.includes(input.severity) ? input.severity : (existing?.severity || 'low'),
      status: SCOUTING_STATUSES.includes(input.status) ? input.status : (existing?.status || 'observing'),
      symptoms: input.symptoms === undefined
        ? (existing?.symptoms || [])
        : [...new Set((Array.isArray(input.symptoms) ? input.symptoms : []).filter((key) => SCOUTING_SYMPTOMS.includes(key)))],
      parts: input.parts === undefined
        ? (existing?.parts || [])
        : [...new Set((Array.isArray(input.parts) ? input.parts : []).filter((key) => SCOUTING_PLANT_PARTS.includes(key)))],
      nextReview: input.nextReview === undefined
        ? (existing?.nextReview || '')
        : (/^\d{4}-\d{2}-\d{2}$/.test(String(input.nextReview || '')) ? String(input.nextReview) : ''),
      photos,
      photoIds,
      notes: String(input.notes || '').slice(0, 1000),
      updatedAt: now,
    };
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const entry = { id: uid('scouting'), ...payload, createdAt: now };
    state.scouting.push(entry);
    return entry;
  });
}

export function deleteScouting(id) {
  return update((state) => {
    const before = (state.scouting || []).length;
    state.scouting = (state.scouting || []).filter((entry) => entry.id !== id);
    return before - state.scouting.length;
  });
}

export function saveIrrigation(input, existingId = null) {
  return update((state) => {
    const date = String(input.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(t('errors.irrigationDate'));
    const fruit = input.fruitId ? (state.fruitTrees || []).find((item) => item.id === input.fruitId) : null;
    if (input.fruitId && !fruit) throw new Error(t('errors.irrigationFruit'));
    const parcel = state.parcels.find((item) => item.id === (fruit ? fruit.parcelId : input.parcelId));
    if (!parcel) throw new Error(t('errors.irrigationParcel'));
    const bed = !fruit && input.bedId ? state.beds.find((item) => item.id === input.bedId) : null;
    if (!fruit && input.bedId && (!bed || bed.parcelId !== parcel.id)) throw new Error(t('errors.irrigationBed'));
    const minutes = Math.max(0, Number(input.minutes) || 0);
    const liters = Math.max(0, Number(input.liters) || 0);
    if (minutes <= 0 && liters <= 0) throw new Error(t('errors.irrigationAmount'));
    const now = new Date().toISOString();
    const payload = {
      date,
      season: Number(date.slice(0, 4)) || Number(state.settings.season),
      parcelId: parcel.id,
      bedId: bed ? bed.id : null,
      fruitId: fruit ? fruit.id : null,
      method: IRRIGATION_METHODS.includes(input.method) ? input.method : 'otherMethod',
      minutes,
      liters,
      notes: String(input.notes || '').slice(0, 500),
      updatedAt: now,
    };
    state.irrigations = Array.isArray(state.irrigations) ? state.irrigations : [];
    const existing = existingId ? state.irrigations.find((entry) => entry.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.irrigationMissing'));
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const entry = { id: uid('irrigation'), ...payload, source: 'manual', createdAt: now };
    state.irrigations.push(entry);
    return entry;
  });
}

export function importHydrawiseEvents(events) {
  return update((state) => {
    const config = normalizeHydrawiseConfig(state.settings?.hydrawise, state);
    state.settings = { ...state.settings, hydrawise: config };
    const result = buildHydrawiseIrrigationRecords(events, config, state);
    if (result.records.length) {
      state.irrigations = [...(state.irrigations || []), ...result.records];
    }
    return {
      added: result.records.length,
      skippedUnmapped: result.skippedUnmapped,
      skippedDuplicate: result.skippedDuplicate,
      skippedInvalid: result.skippedInvalid,
    };
  });
}

export function deleteIrrigation(id) {
  return update((state) => {
    const before = (state.irrigations || []).length;
    state.irrigations = (state.irrigations || []).filter((entry) => entry.id !== id);
    return before - state.irrigations.length;
  });
}

export function saveSupply(input, existingId = null) {
  return update((state) => {
    const name = String(input.name || '').trim().slice(0, 80);
    if (!name) throw new Error(t('errors.supplyName'));
    const quantity = Number(input.quantity);
    const minStock = Number(input.minStock);
    if (!Number.isFinite(quantity) || quantity < 0) throw new Error(t('errors.supplyQuantity'));
    if (!Number.isFinite(minStock) || minStock < 0) throw new Error(t('errors.supplyMinStock'));
    const now = new Date().toISOString();
    const payload = {
      name,
      category: SUPPLY_CATEGORIES.includes(input.category) ? input.category : 'otherMaterial',
      quantity: Math.max(0, quantity),
      unit: SUPPLY_UNITS.includes(input.unit) ? input.unit : 'kg',
      minStock: Math.max(0, minStock),
      unitCost: Math.max(0, Number(input.unitCost) || 0),
      provider: String(input.provider || '').trim().slice(0, 80),
      expiryDate: /^\d{4}-\d{2}-\d{2}$/.test(String(input.expiryDate || '')) ? String(input.expiryDate) : '',
      notes: String(input.notes || '').slice(0, 500),
      updatedAt: now,
    };
    state.supplies = Array.isArray(state.supplies) ? state.supplies : [];
    const existing = existingId ? state.supplies.find((entry) => entry.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.supplyMissing'));
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const supply = { id: uid('supply'), ...payload, createdAt: now };
    state.supplies.push(supply);
    return supply;
  });
}

export function deleteSupply(id) {
  return update((state) => {
    const before = (state.supplies || []).length;
    state.supplies = (state.supplies || []).filter((entry) => entry.id !== id);
    return before - state.supplies.length;
  });
}

export function saveSeedStock(input, existingId = null) {
  return update((state) => {
    const crop = state.crops.find((item) => item.id === input.cropId);
    if (!crop) throw new Error(t('errors.cropRequired'));
    const varietyId = input.varietyId
      && state.varieties.some((variety) => variety.id === input.varietyId && variety.cropId === input.cropId)
      ? input.varietyId
      : null;
    const quantity = Number(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) throw new Error(t('errors.quantityPositive'));
    const unit = SEED_STOCK_UNITS.some((item) => item.id === input.unit) ? input.unit : 'g';
    const now = new Date().toISOString();
    const existing = existingId ? state.seedStock?.find((item) => item.id === existingId) : null;
    const payload = {
      cropId: crop.id,
      varietyId,
      label: String(input.label || '').trim(),
      quantity,
      unit,
      provider: String(input.provider || '').trim(),
      expiresOn: String(input.expiresOn || ''),
      notes: String(input.notes || ''),
      updatedAt: now,
    };
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const entry = { id: uid('seed'), ...payload, createdAt: now };
    state.seedStock = Array.isArray(state.seedStock) ? state.seedStock : [];
    state.seedStock.push(entry);
    return entry;
  });
}

export function deleteSeedStock(id) {
  return update((state) => {
    const before = (state.seedStock || []).length;
    state.seedStock = (state.seedStock || []).filter((item) => item.id !== id);
    return before - state.seedStock.length;
  });
}

export function saveNurseryBatch(input, existingId = null) {
  return update((state) => {
    const crop = state.crops.find((item) => item.id === input.cropId);
    if (!crop) throw new Error(t('errors.cropRequired'));
    const varietyId = input.varietyId
      && state.varieties.some((variety) => variety.id === input.varietyId && variety.cropId === input.cropId)
      ? input.varietyId
      : null;
    if (!input.sowDate) throw new Error(t('errors.nurserySowDateRequired'));
    const trays = Math.round(Number(input.trays) || 0);
    const trayCells = Math.round(Number(input.trayCells) || 0);
    if (trays < 1) throw new Error(t('errors.traysRequired'));
    if (trayCells < 1) throw new Error(t('errors.trayCellsRequired'));
    const sownSeeds = Math.round(Number(input.sownSeeds) || 0);
    if (sownSeeds < 1) throw new Error(t('errors.sownSeedsRequired'));
    const germinated = Math.min(sownSeeds, Math.max(0, Math.round(Number(input.germinated) || 0)));
    const transplanted = Math.min(germinated, Math.max(0, Math.round(Number(input.transplanted) || 0)));
    const now = new Date().toISOString();
    const existing = existingId ? state.nurseryBatches?.find((item) => item.id === existingId) : null;
    const payload = {
      cropId: crop.id,
      varietyId,
      season: Number(input.season) || Number(state.settings.season),
      sowDate: input.sowDate,
      trays,
      trayCells,
      sownSeeds,
      germinated,
      transplanted,
      transplantDate: String(input.transplantDate || ''),
      notes: String(input.notes || ''),
      updatedAt: now,
    };
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const entry = { id: uid('nursery'), ...payload, createdAt: now };
    state.nurseryBatches = Array.isArray(state.nurseryBatches) ? state.nurseryBatches : [];
    state.nurseryBatches.push(entry);
    return entry;
  });
}

export function deleteNurseryBatch(id) {
  return update((state) => {
    const before = (state.nurseryBatches || []).length;
    state.nurseryBatches = (state.nurseryBatches || []).filter((item) => item.id !== id);
    return before - state.nurseryBatches.length;
  });
}

export function saveHarvest(input, existingId = null) {
  return update((state) => {
    const planting = state.plantings.find((item) => item.id === input.plantingId);
    if (!planting) throw new Error(t('errors.harvestPlantingRequired'));
    if (!input.date) throw new Error(t('errors.harvestDateRequired'));
    const quantity = Number(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(t('errors.harvestQuantityPositive'));
    }
    if (!HARVEST_UNITS.some((unit) => unit.id === input.unit)) {
      throw new Error(t('errors.harvestUnitRequired'));
    }
    const quality = String(input.quality || '').trim();
    if (quality && !HARVEST_QUALITIES.includes(quality)) {
      throw new Error(t('errors.harvestQualityInvalid'));
    }

    const existingHarvest = existingId ? (state.harvests || []).find((item) => item.id === existingId) : null;
    if (existingId && !existingHarvest) throw new Error(t('errors.harvestMissing'));
    // La cosecha guarda el bancal donde se recogió. Cambiar de bancal la
    // siembra más adelante no reescribe el historial de cosechas anteriores.
    const requestedBedId = typeof input.bedId === 'string' ? input.bedId : '';
    const requestedBedExists = state.beds.some((bed) => bed.id === requestedBedId);
    let bedId;
    if (requestedBedExists) bedId = requestedBedId;
    else if (existingHarvest && existingHarvest.plantingId === planting.id) {
      bedId = existingHarvest.bedId || planting.bedId || '';
    } else bedId = planting.bedId || '';

    const payload = {
      plantingId: input.plantingId,
      bedId,
      date: input.date,
      quantity,
      unit: input.unit,
      price: input.price === null || input.price === undefined || input.price === ''
        ? null
        : Math.max(0, Number(input.price) || 0),
      quality,
      workMinutes: Math.max(0, Math.round(Number(input.workMinutes) || 0)),
      notes: String(input.notes || ''),
    };

    if (existingId) {
      Object.assign(existingHarvest, payload, { updatedAt: new Date().toISOString() });
      return existingHarvest;
    }

    const harvest = {
      id: uid('harvest'),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    state.harvests = state.harvests || [];
    state.harvests.push(harvest);
    return harvest;
  });
}

export function deleteHarvest(id) {
  return update((state) => {
    const exists = (state.harvests || []).some((item) => item.id === id);
    if (!exists) return false;
    state.harvests = (state.harvests || []).filter((item) => item.id !== id);
    return true;
  });
}

/**
 * Registra una cosecha repartida entre varios bancales.
 * Crea un registro histórico por bancal, con su cantidad y minutos de trabajo,
 * todos enlazados por harvestGroupId. La suma de kilos y minutos coincide con
 * la cantidad total indicada; los informes por bancal reciben solo su parte.
 */
export function saveHarvests(input, allocations) {
  return update((state) => {
    const planting = state.plantings.find((item) => item.id === input.plantingId);
    if (!planting) throw new Error(t('errors.harvestPlantingRequired'));
    if (!input.date) throw new Error(t('errors.harvestDateRequired'));
    if (!HARVEST_UNITS.some((unit) => unit.id === input.unit)) {
      throw new Error(t('errors.harvestUnitRequired'));
    }
    const quality = String(input.quality || '').trim();
    if (quality && !HARVEST_QUALITIES.includes(quality)) {
      throw new Error(t('errors.harvestQualityInvalid'));
    }
    if (!Array.isArray(allocations) || allocations.length === 0) {
      throw new Error(t('errors.harvestBedsRequired'));
    }
    const seen = new Set();
    const shares = allocations.map((allocation) => {
      const bedId = String(allocation?.bedId || '');
      if (!state.beds.some((bed) => bed.id === bedId)) throw new Error(t('errors.harvestBedRequired'));
      if (seen.has(bedId)) throw new Error(t('errors.harvestBedsDuplicate'));
      seen.add(bedId);
      const quantity = Number(allocation?.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) throw new Error(t('errors.harvestQuantityPositive'));
      return { bedId, quantity };
    });
    const totalQuantity = shares.reduce((total, share) => total + share.quantity, 0);
    const totalMinutes = Math.max(0, Math.round(Number(input.workMinutes) || 0));
    // Reparte minutos con mayor resto para no perder ni inventar minutos.
    const exactMinutes = shares.map((share) => totalMinutes * share.quantity / totalQuantity);
    const minutes = exactMinutes.map((value) => Math.floor(value));
    let pendingMinutes = totalMinutes - minutes.reduce((total, value) => total + value, 0);
    const remainderOrder = exactMinutes
      .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
    for (const entry of remainderOrder) {
      if (pendingMinutes <= 0) break;
      minutes[entry.index] += 1;
      pendingMinutes -= 1;
    }
    const groupId = uid('harvestgroup');
    const createdAt = new Date().toISOString();
    const price = input.price === null || input.price === undefined || input.price === ''
      ? null
      : Math.max(0, Number(input.price) || 0);
    const records = shares.map((share, index) => ({
      id: uid('harvest'),
      harvestGroupId: groupId,
      plantingId: planting.id,
      bedId: share.bedId,
      date: input.date,
      quantity: share.quantity,
      unit: input.unit,
      price,
      quality,
      workMinutes: minutes[index],
      notes: String(input.notes || ''),
      createdAt,
    }));
    state.harvests = state.harvests || [];
    state.harvests.push(...records);
    return records;
  });
}

export function importHuertoMercadilloSales(text) {
  const parsed = parseHuertoMercadilloBackup(text);
  return update((state) => {
    state.sales = Array.isArray(state.sales) ? state.sales : [];
    state.saleMappings = state.saleMappings && typeof state.saleMappings === 'object' ? state.saleMappings : {};
    const existing = new Set(state.sales.map((sale) => sale.sourceId).filter(Boolean));
    const products = new Set();
    let imported = 0;
    let skipped = 0;
    let unmapped = 0;
    for (const raw of parsed.sales) {
      if (existing.has(raw.sourceId)) {
        skipped += 1;
        continue;
      }
      const mapping = resolveSaleMapping(state, raw.productName);
      const sale = {
        id: uid('sale'),
        ...raw,
        sourceChannel: 'backup',
        cropId: mapping.cropId,
        varietyId: mapping.varietyId,
        importedAt: new Date().toISOString(),
      };
      state.sales.push(sale);
      existing.add(sale.sourceId);
      products.add(sale.productKey);
      if (mapping.cropId) {
        state.saleMappings[sale.productKey] = { cropId: mapping.cropId, varietyId: mapping.varietyId || null };
      } else {
        unmapped += 1;
      }
      imported += 1;
    }
    return {
      imported,
      skipped: skipped + parsed.skipped,
      tickets: parsed.tickets,
      products: products.size,
      unmapped,
    };
  });
}

export function syncHuertoMercadilloBridge(text) {
  const parsed = parseHuertoMercadilloBridge(text);
  return update((state) => {
    state.sales = Array.isArray(state.sales) ? state.sales : [];
    state.saleMappings = state.saleMappings && typeof state.saleMappings === 'object' ? state.saleMappings : {};
    const incoming = new Map(parsed.sales.map((raw) => [raw.sourceId, raw]));
    const existingBySource = new Map(state.sales.map((sale) => [sale.sourceId, sale]));
    const now = new Date().toISOString();
    const next = state.sales.filter((sale) => {
      if (sale.sourceChannel === 'bridge') return false;
      return !incoming.has(sale.sourceId);
    });
    let imported = 0;
    let updated = 0;
    let unmapped = 0;
    const products = new Set();
    for (const raw of parsed.sales) {
      const existing = existingBySource.get(raw.sourceId);
      const sameProduct = Boolean(existing && existing.productKey === raw.productKey);
      const mapping = sameProduct && existing.cropId
        ? { cropId: existing.cropId, varietyId: existing.varietyId || null }
        : resolveSaleMapping(state, raw.productName);
      const sale = {
        ...(existing || { id: uid('sale'), importedAt: now }),
        ...raw,
        sourceChannel: 'bridge',
        cropId: mapping.cropId,
        varietyId: mapping.varietyId,
        importedAt: existing?.importedAt || now,
      };
      next.push(sale);
      products.add(sale.productKey);
      if (mapping.cropId) {
        state.saleMappings[sale.productKey] = { cropId: mapping.cropId, varietyId: mapping.varietyId || null };
      } else {
        unmapped += 1;
      }
      if (existing) updated += 1;
      else imported += 1;
    }
    const removed = state.sales.filter((sale) => sale.sourceChannel === 'bridge' && !incoming.has(sale.sourceId)).length;
    state.sales = next;
    return {
      imported,
      updated,
      removed,
      skipped: parsed.skipped,
      tickets: parsed.tickets,
      cancelled: parsed.cancelled,
      products: products.size,
      unmapped,
    };
  });
}

export function setSaleProductMapping(productKey, cropId, varietyId) {
  return update((state) => {
    const key = String(productKey || '');
    if (!key) return { updated: 0 };
    const crop = cropId ? state.crops.find((item) => item.id === cropId) : null;
    const variety = crop && varietyId
      ? state.varieties.find((item) => item.id === varietyId && item.cropId === crop.id) || null
      : null;
    state.saleMappings = state.saleMappings && typeof state.saleMappings === 'object' ? state.saleMappings : {};
    if (crop) {
      state.saleMappings[key] = { cropId: crop.id, varietyId: variety?.id || null };
    } else {
      delete state.saleMappings[key];
    }
    let updated = 0;
    for (const sale of state.sales || []) {
      if ((sale.productKey || normalizeText(sale.productName)) !== key) continue;
      sale.cropId = crop?.id || null;
      sale.varietyId = variety?.id || null;
      updated += 1;
    }
    return { updated };
  });
}

export function clearSales() {
  return update((state) => {
    const count = (state.sales || []).length;
    state.sales = [];
    return { count };
  });
}

function costEntrySnapshot(state, plantingId) {
  if (!plantingId) {
    return { plantingId: null, plantingLabel: '', cropId: null, cropName: '' };
  }
  const planting = state.plantings.find((item) => item.id === plantingId);
  if (!planting) throw new Error(t('errors.selectedPlantingMissing'));
  const crop = state.crops.find((item) => item.id === planting.cropId);
  return {
    plantingId: planting.id,
    plantingLabel: plantingLabel(state, planting),
    cropId: crop?.id || planting.cropId || null,
    cropName: crop?.name || '',
  };
}

export function saveLabor(input, existingId = null) {
  return update((state) => {
    const existing = existingId ? (state.labor || []).find((entry) => entry.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.laborMissing'));
    const description = String(input.description || '').trim();
    if (!description) throw new Error(t('errors.laborDescription'));
    if (!input.date) throw new Error(t('errors.laborDate'));
    const minutes = Number(input.minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) throw new Error(t('errors.laborMinutes'));
    const rawRate = input.hourlyRate === null || input.hourlyRate === undefined || input.hourlyRate === ''
      ? state.settings.laborRate
      : Number(input.hourlyRate);
    if (!Number.isFinite(rawRate) || rawRate < 0) throw new Error(t('errors.laborRate'));

    const plantingId = input.plantingId === undefined
      ? (existing?.plantingId || null)
      : (input.plantingId || null);
    const payload = {
      date: input.date,
      season: Number(input.season) || Number(existing?.season) || state.settings.season,
      ...costEntrySnapshot(state, plantingId),
      description,
      minutes: Math.max(1, Math.round(minutes)),
      hourlyRate: rawRate,
      notes: String(input.notes || ''),
    };

    if (existingId) {
      Object.assign(existing, payload, { updatedAt: new Date().toISOString() });
      return existing;
    }
    const labor = {
      id: uid('labor'),
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.labor = state.labor || [];
    state.labor.push(labor);
    return labor;
  });
}

export function deleteLabor(id) {
  return update((state) => {
    const exists = (state.labor || []).some((entry) => entry.id === id);
    if (!exists) return false;
    state.labor = (state.labor || []).filter((entry) => entry.id !== id);
    return true;
  });
}

export function saveCost(input, existingId = null) {
  return update((state) => {
    const existing = existingId ? (state.costs || []).find((entry) => entry.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.costMissing'));
    const description = String(input.description || '').trim();
    if (!description) throw new Error(t('errors.costDescription'));
    if (!input.date) throw new Error(t('errors.costDate'));
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error(t('errors.costAmount'));
    if (!COST_CATEGORIES.some((category) => category.id === input.category)) {
      throw new Error(t('errors.costCategory'));
    }

    const plantingId = input.plantingId === undefined
      ? (existing?.plantingId || null)
      : (input.plantingId || null);
    const payload = {
      date: input.date,
      season: Number(input.season) || Number(existing?.season) || state.settings.season,
      ...costEntrySnapshot(state, plantingId),
      category: input.category,
      description,
      amount,
      notes: String(input.notes || ''),
    };

    if (existingId) {
      Object.assign(existing, payload, { updatedAt: new Date().toISOString() });
      return existing;
    }
    const cost = {
      id: uid('cost'),
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.costs = state.costs || [];
    state.costs.push(cost);
    return cost;
  });
}

export function deleteCost(id) {
  return update((state) => {
    const exists = (state.costs || []).some((entry) => entry.id === id);
    if (!exists) return false;
    state.costs = (state.costs || []).filter((entry) => entry.id !== id);
    return true;
  });
}

export function saveNote(input, existingId = null) {
  return update((state) => {
    const existing = existingId ? (state.notes || []).find((note) => note.id === existingId) : null;
    if (existingId && !existing) throw new Error(t('errors.noteMissing'));
    const title = String(input.title || '').trim();
    if (!title) throw new Error(t('errors.noteTitle'));
    if (!input.date) throw new Error(t('errors.noteDate'));

    const plantingId = input.plantingId === undefined
      ? (existing?.plantingId || null)
      : (input.plantingId || null);
    const planting = plantingId ? state.plantings.find((item) => item.id === plantingId) : null;
    if (plantingId && !planting) throw new Error(t('errors.selectedPlantingMissing'));
    const bedId = input.bedId === undefined ? (existing?.bedId || null) : (input.bedId || null);
    const bed = bedId ? state.beds.find((item) => item.id === bedId) : null;
    if (bedId && !bed) throw new Error(t('errors.noteBedMissing'));
    const taskId = input.taskId === undefined ? (existing?.taskId || null) : (input.taskId || null);
    const task = taskId ? allTasks(state, state.settings.season).find((item) => item.id === taskId) : null;
    if (taskId && !task && taskId !== existing?.taskId) throw new Error(t('errors.noteTaskMissing'));

    const fruitId = input.fruitId === undefined
      ? (existing?.fruitId || null)
      : (input.fruitId || null);
    const fruit = fruitId ? (state.fruitTrees || []).find((item) => item.id === fruitId) : null;
    if (fruitId && !fruit) throw new Error(t('errors.noteFruit'));

    const photo = input.photo === undefined ? (existing?.photo || '') : String(input.photo || '');
    if (photo && !/^data:image\//i.test(photo)) {
      throw new Error(t('errors.photoFormat'));
    }
    if (photo.length > NOTE_PHOTO_MAX_CHARS) {
      throw new Error(t('errors.photoTooLarge'));
    }
    const previousPhoto = existing?.photo || '';
    let photoId = existing?.photoId || '';
    if (photo && (!photoId || (input.photo !== undefined && photo !== previousPhoto))) {
      photoId = uid('photo');
    }
    if (!photo) photoId = '';
    if (photo && photoId) savePhoto(photoId, photo).catch(() => {});

    const payload = {
      date: input.date,
      title,
      text: String(input.text ?? existing?.text ?? ''),
      plantingId: planting?.id || null,
      plantingLabel: planting
        ? plantingLabel(state, planting)
        : (existing?.plantingLabel || String(input.plantingLabel || '')),
      fruitId: fruit ? fruit.id : null,
      bedId: bed?.id || null,
      taskId: task?.id || (taskId && existing?.taskId === taskId ? taskId : null),
      taskLabel: task ? task.title : (taskId ? (existing?.taskLabel || String(input.taskLabel || '')) : ''),
      photo,
      photoId,
    };
    const now = new Date().toISOString();

    if (existing) {
      Object.assign(existing, payload, { updatedAt: now });
      return existing;
    }

    const note = {
      id: uid('note'),
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    state.notes = state.notes || [];
    state.notes.push(note);
    return note;
  });
}

export function deleteNote(id) {
  return update((state) => {
    const before = (state.notes || []).length;
    state.notes = (state.notes || []).filter((note) => note.id !== id);
    return state.notes.length < before;
  });
}

export function addItinerary({ name, description = '' }) {
  return update((state) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) throw new Error(t('errors.itineraryName'));
    const itinerary = {
      id: uid('itinerary'),
      name: trimmed,
      description: String(description || ''),
      tasks: [],
    };
    state.itineraries = state.itineraries || [];
    state.itineraries.push(itinerary);
    return itinerary;
  });
}

export function updateItinerary(id, data) {
  return update((state) => {
    const itinerary = (state.itineraries || []).find((item) => item.id === id);
    if (!itinerary) throw new Error(t('errors.itineraryMissing'));
    itinerary.name = String(data.name || itinerary.name).trim() || itinerary.name;
    itinerary.description = data.description ?? itinerary.description;
    return itinerary;
  });
}

export function deleteItinerary(id) {
  return update((state) => {
    const exists = (state.itineraries || []).some((item) => item.id === id);
    if (!exists) return false;
    cleanupItineraryProgress(state, id);
    for (const planting of state.plantings) {
      planting.itineraryIds = (planting.itineraryIds || []).filter((itineraryId) => itineraryId !== id);
    }
    state.itineraries = (state.itineraries || []).filter((item) => item.id !== id);
    return true;
  });
}

export function duplicateItinerary(id) {
  return update((state) => {
    const source = (state.itineraries || []).find((item) => item.id === id);
    if (!source) throw new Error(t('errors.itineraryMissing'));
    const copy = {
      id: uid('itinerary'),
      name: `${source.name} (copia)`,
      description: source.description || '',
      tasks: (source.tasks || []).map((task) => ({
        id: uid('itinerary-task'),
        title: task.title,
        anchor: task.anchor,
        offsetDays: task.offsetDays,
        notes: task.notes || '',
      })),
    };
    state.itineraries = state.itineraries || [];
    state.itineraries.push(copy);
    return copy;
  });
}

export function saveItineraryTask(itineraryId, input, existingId = null) {
  return update((state) => {
    const itinerary = (state.itineraries || []).find((item) => item.id === itineraryId);
    if (!itinerary) throw new Error(t('errors.itineraryMissing'));
    const title = String(input.title || '').trim();
    if (!title) throw new Error(t('errors.taskTitle'));
    if (!ITINERARY_ANCHORS.some((item) => item.id === input.anchor)) {
      throw new Error(t('errors.milestone'));
    }
    const offsetDays = Math.max(-365, Math.min(365, Math.round(Number(input.offsetDays) || 0)));
    const payload = {
      title,
      anchor: input.anchor,
      offsetDays,
      notes: String(input.notes || ''),
    };

    if (existingId) {
      const task = (itinerary.tasks || []).find((item) => item.id === existingId);
      if (!task) throw new Error(t('errors.itineraryTaskMissing'));
      Object.assign(task, payload);
      return task;
    }

    const task = { id: uid('itinerary-task'), ...payload };
    itinerary.tasks = itinerary.tasks || [];
    itinerary.tasks.push(task);
    return task;
  });
}

export function deleteItineraryTask(itineraryId, taskId) {
  return update((state) => {
    const itinerary = (state.itineraries || []).find((item) => item.id === itineraryId);
    if (!itinerary) return false;
    const before = (itinerary.tasks || []).length;
    itinerary.tasks = (itinerary.tasks || []).filter((task) => task.id !== taskId);
    if (itinerary.tasks.length === before) return false;
    cleanupItineraryTaskProgress(state, itineraryId, taskId);
    return true;
  });
}

export function setItineraryPlantings(itineraryId, plantingIds, season = null) {
  return update((state) => {
    const itinerary = (state.itineraries || []).find((item) => item.id === itineraryId);
    if (!itinerary) throw new Error(t('errors.itineraryMissing'));
    const targetSeason = season === null || season === undefined ? Number(state.settings.season) : Number(season);
    const selected = new Set(plantingIds || []);
    let applied = 0;
    for (const planting of state.plantings) {
      if (Number(planting.season) !== targetSeason) continue;
      const ids = new Set(planting.itineraryIds || []);
      const had = ids.has(itineraryId);
      if (selected.has(planting.id)) {
        if (!had) {
          cleanupItineraryProgress(state, itineraryId, [planting.id]);
          ids.add(itineraryId);
        }
        applied += 1;
      } else if (had) {
        ids.delete(itineraryId);
        cleanupItineraryProgress(state, itineraryId, [planting.id]);
      }
      planting.itineraryIds = [...ids];
    }
    return { itineraryId, season: targetSeason, applied };
  });
}

export function setSeason(year) {
  return update((state) => {
    state.settings.season = Number(year) || new Date().getFullYear();
    return state.settings.season;
  });
}

export function updateSettings(patch) {
  return update((state) => {
    state.settings = { ...state.settings, ...patch };
    state.settings.season = Number(state.settings.season) || new Date().getFullYear();
    const rotationYears = Number(state.settings.rotationYears);
    state.settings.rotationYears = Number.isFinite(rotationYears) ? Math.max(1, Math.round(rotationYears)) : 3;
    const rawLaborRate = state.settings.laborRate;
    const laborRate = rawLaborRate === null || rawLaborRate === undefined || rawLaborRate === ''
      ? NaN
      : Number(rawLaborRate);
    state.settings.laborRate = Number.isFinite(laborRate) ? Math.max(0, laborRate) : DEFAULT_LABOR_RATE;
    state.settings.farmName = String(state.settings.farmName || '').trim() || 'Mi huerto';
    return state.settings;
  });
}

export function updateClimate(patch) {
  return update((state) => {
    state.climate = normalizeClimate({
      ...state.climate,
      ...patch,
      updatedAt: patch?.updatedAt || new Date().toISOString(),
    });
    return state.climate;
  });
}

export function replaceClimate(profile) {
  return update((state) => {
    state.climate = normalizeClimate(profile);
    return state.climate;
  });
}

function normalizeRecurrence(value) {
  return TASK_RECURRENCES.some((item) => item.id === value) ? value : 'none';
}

function isISODate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

function nextRecurrenceDate(dateStr, recurrence) {
  if (recurrence === 'daily') return addDays(dateStr, 1);
  if (recurrence === 'weekly') return addDays(dateStr, 7);
  if (recurrence === 'biweekly') return addDays(dateStr, 14);
  if (recurrence === 'monthly') return addMonths(dateStr, 1);
  return null;
}

export function addManualTask({ title, dueDate, notes, recurrence = 'none', repeatUntil = null, fruitId = null }) {
  return update((state) => {
    const taskId = uid('task');
    const fruit = fruitId ? (state.fruitTrees || []).find((item) => item.id === fruitId) : null;
    if (fruitId && !fruit) throw new Error(t('errors.taskFruit'));
    const normalizedRecurrence = normalizeRecurrence(recurrence);
    const task = {
      id: taskId,
      title: String(title || '').trim(),
      dueDate: dueDate || todayISO(),
      notes: notes || '',
      done: false,
      doneAt: null,
      recurrence: normalizedRecurrence,
      repeatUntil: normalizedRecurrence !== 'none' && isISODate(repeatUntil) ? repeatUntil : null,
      seriesId: taskId,
      previousId: null,
      nextTaskId: null,
      fruitId: fruit ? fruit.id : null,
      createdAt: new Date().toISOString(),
    };
    if (!task.title) throw new Error(t('errors.taskTitle'));
    state.manualTasks.push(task);
    return task;
  });
}

export function updateManualTask(id, patch) {
  return update((state) => {
    const task = state.manualTasks.find((item) => item.id === id);
    if (!task) throw new Error(t('errors.taskMissing'));
    if (patch.title !== undefined) {
      const title = String(patch.title || '').trim();
      if (!title) throw new Error(t('errors.taskTitle'));
      task.title = title;
    }
    if (patch.dueDate !== undefined) task.dueDate = patch.dueDate || task.dueDate;
    if (patch.notes !== undefined) task.notes = String(patch.notes || '');
    if (patch.recurrence !== undefined) task.recurrence = normalizeRecurrence(patch.recurrence);
    if (patch.fruitId !== undefined) {
      const requested = String(patch.fruitId || '').trim();
      if (requested) {
        const fruit = (state.fruitTrees || []).find((item) => item.id === requested);
        if (!fruit) throw new Error(t('errors.taskFruit'));
        task.fruitId = fruit.id;
      } else {
        task.fruitId = null;
      }
    }
    if (patch.repeatUntil !== undefined) {
      task.repeatUntil = task.recurrence !== 'none' && isISODate(patch.repeatUntil)
        ? patch.repeatUntil
        : null;
    }
    if (task.recurrence === 'none') task.repeatUntil = null;
    return task;
  });
}

export function deleteManualTask(id) {
  return update((state) => {
    const task = state.manualTasks.find((item) => item.id === id);
    if (!task) return;
    if (task.previousId) {
      const previous = state.manualTasks.find((item) => item.id === task.previousId);
      if (previous?.nextTaskId === task.id) previous.nextTaskId = null;
    }
    if (task.nextTaskId) {
      const next = state.manualTasks.find((item) => item.id === task.nextTaskId);
      if (next) next.previousId = null;
    }
    state.manualTasks = state.manualTasks.filter((item) => item.id !== id);
  });
}

export function toggleTask(task) {
  return update((state) => {
    if (task.auto) {
      const existing = state.taskProgress?.[task.id];
      if (existing?.done) {
        if (existing.dueDate) state.taskProgress[task.id] = { dueDate: existing.dueDate };
        else delete state.taskProgress[task.id];
        return false;
      }
      state.taskProgress = state.taskProgress || {};
      state.taskProgress[task.id] = {
        ...(existing || {}),
        done: true,
        doneAt: new Date().toISOString(),
      };
      return true;
    }
    const manual = state.manualTasks.find((item) => item.id === task.id);
    if (!manual) return false;
    if (!manual.done) {
      manual.done = true;
      manual.doneAt = new Date().toISOString();
      if (manual.recurrence && manual.recurrence !== 'none') {
        const existingNext = manual.nextTaskId
          ? state.manualTasks.find((item) => item.id === manual.nextTaskId)
          : null;
        if (!existingNext) {
          const nextDate = nextRecurrenceDate(manual.dueDate, manual.recurrence);
          if (nextDate && (!manual.repeatUntil || nextDate <= manual.repeatUntil)) {
            const next = {
              id: uid('task'),
              title: manual.title,
              dueDate: nextDate,
              notes: manual.notes || '',
              done: false,
              doneAt: null,
              recurrence: manual.recurrence,
              repeatUntil: manual.repeatUntil || null,
              seriesId: manual.seriesId || manual.id,
              previousId: manual.id,
              nextTaskId: null,
              fruitId: manual.fruitId || null,
              createdAt: new Date().toISOString(),
            };
            state.manualTasks.push(next);
            manual.nextTaskId = next.id;
          }
        }
      }
      return true;
    }
    if (manual.nextTaskId) {
      const next = state.manualTasks.find((item) => item.id === manual.nextTaskId);
      if (next && !next.done) {
        state.manualTasks = state.manualTasks.filter((item) => item.id !== next.id);
        manual.nextTaskId = null;
      }
    }
    manual.done = false;
    manual.doneAt = null;
    return false;
  });
}

const WORKER_COLORS = ['#4f8a5b', '#c46a3a', '#3f6d8f', '#8f6a1e', '#8b5a9e', '#4f9e8a'];

export function addWorker(name, weeklyHours = 40) {
  return update((state) => {
    const clean = String(name || '').trim();
    if (!clean) throw new Error(t('errors.workerNameRequired'));
    state.workers = state.workers || [];
    if (state.workers.length >= 40) throw new Error(t('errors.workersLimit'));
    const worker = {
      id: uid('worker'),
      name: clean.slice(0, 40),
      color: WORKER_COLORS[state.workers.length % WORKER_COLORS.length],
      weeklyHours: Number.isFinite(Number(weeklyHours)) ? Math.max(0, Math.min(168, Number(weeklyHours))) : 40,
    };
    state.workers.push(worker);
    return worker;
  });
}

export function setWorkerCapacity(id, weeklyHours) {
  return update((state) => {
    const worker = (state.workers || []).find((item) => item.id === id);
    if (!worker) return null;
    worker.weeklyHours = Number.isFinite(Number(weeklyHours))
      ? Math.max(0, Math.min(168, Number(weeklyHours)))
      : 40;
    return worker;
  });
}

export function removeWorker(id) {
  return update((state) => {
    state.workers = (state.workers || []).filter((worker) => worker.id !== id);
    Object.values(state.taskWorkload || {}).forEach((workload) => {
      if (workload.personId === id) workload.personId = '';
    });
    return true;
  });
}

export function setTaskDefault(kind, minutes) {
  return update((state) => {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_TASK_MINUTES, kind)) return null;
    state.taskDefaults = { ...DEFAULT_TASK_MINUTES, ...(state.taskDefaults || {}) };
    state.taskDefaults[kind] = Number.isFinite(Number(minutes))
      ? Math.max(0, Math.min(1440, Math.round(Number(minutes))))
      : DEFAULT_TASK_MINUTES[kind];
    return state.taskDefaults[kind];
  });
}

export function setTaskWorkload(taskId, patch) {
  return update((state) => {
    if (!taskId) return null;
    state.taskWorkload = state.taskWorkload || {};
    const previous = state.taskWorkload[taskId] || { minutes: 0, personId: '' };
    const next = {
      minutes: patch.minutes === undefined
        ? Math.max(0, Number(previous.minutes) || 0)
        : Math.max(0, Math.min(1440, Math.round(Number(patch.minutes) || 0))),
      personId: patch.personId === undefined ? String(previous.personId || '') : String(patch.personId || ''),
    };
    if (!state.workers.some((worker) => worker.id === next.personId)) next.personId = '';
    if (next.minutes > 0 || next.personId) state.taskWorkload[taskId] = next;
    else delete state.taskWorkload[taskId];
    return next;
  });
}

export function postponeTask(task, days) {
  return update((state) => {
    const shift = Math.round(Number(days) || 0);
    if (!shift) throw new Error(t('errors.shiftDays'));
    if (task.auto) {
      const progress = state.taskProgress?.[task.id] || {};
      if (progress.done) throw new Error(t('errors.taskDonePostpone'));
      state.taskProgress = state.taskProgress || {};
      state.taskProgress[task.id] = {
        ...progress,
        dueDate: addDays(task.dueDate, shift),
      };
      return state.taskProgress[task.id].dueDate;
    }
    const manual = state.manualTasks.find((item) => item.id === task.id);
    if (!manual) throw new Error(t('errors.taskMissing'));
    if (manual.done) throw new Error(t('errors.taskDonePostpone'));
    manual.dueDate = addDays(manual.dueDate, shift);
    return manual.dueDate;
  });
}

export function clearPlan() {
  return update((state) => {
    const fruitIds = new Set((state.fruitTrees || []).map((fruit) => fruit.id));
    state.parcels = [];
    state.beds = [];
    state.fruitTrees = [];
    state.fruitHarvests = [];
    state.irrigations = (state.irrigations || []).filter((entry) => !entry.fruitId || !fruitIds.has(entry.fruitId));
    state.plantings = [];
    state.harvests = [];
    state.labor = [];
    state.costs = [];
    state.notes = [];
  state.manualTasks = [];
  state.taskProgress = {};
  state.taskWorkload = {};
    for (const entry of state.scouting || []) {
      if (entry.fruitId && fruitIds.has(entry.fruitId)) entry.fruitId = null;
    }
    state.seedStock = [];
    state.nurseryBatches = [];
    state.bedCovers = [];
    return true;
  });
}

export function restoreDemo() {
  return resetToInitial({ demo: true });
}

export function restoreEmpty() {
  return resetToInitial({ demo: false });
}

function parsePriceCsvRows(text) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const delimiter = lines[0].includes(';') ? ';' : (lines[0].includes('\t') ? '\t' : ',');
  return lines.map((line) => {
    const cells = [];
    let current = '';
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (char === '"') {
        if (quoted && line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (char === delimiter && !quoted) {
        cells.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

/**
 * Importa precios medios de venta desde un CSV sencillo.
 * Acepta columnas «cultivo/precio» o «producto/precio» (con cabecera opcional).
 */
export function importPricesCsv(text) {
  return update((state) => {
    const rows = parsePriceCsvRows(text);
    if (rows.length === 0) throw new Error(t('errors.csvEmpty'));
    const header = rows[0].map((cell) => normalizeText(cell));
    const cropIndex = header.findIndex((cell) => cell.includes('cultivo') || cell.includes('producto') || cell === 'nombre');
    const priceIndex = header.findIndex((cell) => cell.includes('precio'));
    const hasHeader = cropIndex >= 0 || priceIndex >= 0;
    const cropColumn = cropIndex >= 0 ? cropIndex : 0;
    const priceColumn = priceIndex >= 0 ? priceIndex : 1;
    let updated = 0;
    const missing = [];
    const dataRows = hasHeader ? rows.slice(1) : rows;
    for (const row of dataRows) {
      const cropName = normalizeText(row[cropColumn] || '');
      const rawPrice = String(row[priceColumn] || '').replace(',', '.');
      const price = Number(rawPrice);
      if (!cropName || !Number.isFinite(price) || price < 0) continue;
      const crop = state.crops.find((item) => item.id === row[cropColumn] || normalizeText(item.name) === cropName);
      if (!crop) {
        missing.push(String(row[cropColumn] || '').trim());
        continue;
      }
      crop.salePrice = Math.max(0, price);
      updated += 1;
    }
    if (updated === 0) throw new Error(t('errors.csvNoPrice'));
    return { updated, missing };
  });
}

export function planCsv({ season = null, query = '', parcelId = 'all' } = {}) {
  const state = getState();
  const activeSeason = Number(season) || Number(state.settings.season);
  const rows = [[
    'Temporada', 'Cultivo', 'Familia', 'Variedad', 'Bancal', 'Parcela', 'Tipo de inicio',
    'Siembra o plantación', 'Trasplante', 'Inicio de cosecha', 'Fin de cosecha',
    'Largo (m)', 'Filas', 'Plantas', 'Superficie (m²)', 'Rendimiento estimado (kg)',
    'Itinerarios', 'Notas',
  ]];
  const q = normalizeText(query);
  const plantings = seasonPlantings(state, activeSeason).filter((planting) => {
    const bed = getBed(state, planting.bedId);
    if (parcelId !== 'all' && bed?.parcelId !== parcelId) return false;
    if (!q) return true;
    const crop = getCrop(state, planting.cropId);
    const variety = getVariety(state, planting.varietyId);
    const parcel = bed ? getParcel(state, bed.parcelId) : null;
    return normalizeText([
      crop?.name || '',
      crop?.family || '',
      variety?.name || '',
      bed?.name || '',
      parcel?.name || '',
    ].join(' ')).includes(q);
  });
  for (const planting of plantings) {
    const crop = getCrop(state, planting.cropId);
    const variety = getVariety(state, planting.varietyId);
    const bed = getBed(state, planting.bedId);
    const parcel = bed ? getParcel(state, bed.parcelId) : null;
    const metrics = plantingMetrics(state, planting);
    const itineraries = (planting.itineraryIds || [])
      .map((id) => state.itineraries.find((itinerary) => itinerary.id === id)?.name)
      .filter(Boolean)
      .join(', ');
    rows.push([
      activeSeason,
      crop?.name || '',
      crop?.family || '',
      variety?.name || '',
      bed?.name || '',
      parcel?.name || '',
      t(`start.${getStartType(planting)}`),
      planting.sowDate || '',
      planting.transplantDate || '',
      planting.harvestStart || '',
      planting.harvestEnd || '',
      formatNumber(planting.lengthM, 2),
      planting.rows,
      metrics.plants,
      formatNumber(metrics.areaM2, 2),
      formatNumber(metrics.yieldKg, 2),
      itineraries,
      planting.notes || '',
    ]);
  }
  return {
    filename: `surco-plan-${activeSeason}.csv`,
    content: toCsv(rows),
  };
}

export function harvestsCsv({ season = null, query = '' } = {}) {
  const state = getState();
  const allSeasons = season === 'all';
  const selectedSeason = allSeasons ? null : (Number(season) || Number(state.settings.season));
  const report = harvestReport(state, { season: selectedSeason, query });
  const rows = [[
    'Temporada', 'Fecha', 'Cultivo', 'Familia', 'Variedad', 'Bancal', 'Parcela',
    'Cantidad', 'Unidad', 'Precio', 'Ingresos', 'Calidad', 'Tiempo de trabajo (min)', 'Kilos', 'Notas',
  ]];
  for (const record of report.records) {
    rows.push([
      record.season ?? harvestSeason(record) ?? '',
      record.date || '',
      record.crop?.name || '',
      record.crop?.family || '',
      record.variety?.name || '',
      record.bed?.name || '',
      record.parcel?.name || '',
      formatNumber(record.quantity, 2),
      record.unitLabel || harvestUnitLabel(record.unit),
      record.price == null ? '' : formatNumber(record.price, 2),
      formatNumber(harvestIncome(state, record), 2),
      record.quality || '',
      Math.max(0, Math.round(Number(record.workMinutes) || 0)),
      record.kg == null ? '' : formatNumber(record.kg, 3),
      record.notes || '',
    ]);
  }
  return {
    filename: `surco-cosechas-${allSeasons ? 'todas' : selectedSeason}.csv`,
    content: toCsv(rows),
  };
}

export function fruitHistoryCsv(fruitId, { year = null, type = 'all' } = {}) {
  const report = fruitHistory(getState(), fruitId, { year, type });
  if (!report) throw new Error(t('errors.fruitMissing'));
  if (!report.events.length) throw new Error(t('errors.fruitHistoryEmpty'));
  const rows = [[
    'Fecha', 'Tipo', 'Detalle', 'Kg', 'Calidad', 'Minutos', 'Litros', 'Estado', 'Notas',
  ]];
  const typeLabels = {
    task: 'Tarea',
    harvest: 'Cosecha',
    irrigation: 'Riego',
    note: 'Nota',
    scouting: 'Observación',
  };
  for (const event of report.events) {
    let detail = '';
    let kg = '';
    let quality = '';
    let minutes = '';
    let liters = '';
    let status = '';
    let notes = event.notes || '';
    if (event.type === 'task') {
      detail = event.title;
      status = event.done ? 'Hecha' : 'Pendiente';
    } else if (event.type === 'harvest') {
      detail = `Cosecha (${event.quality || 'sin calidad'})`;
      kg = formatNumber(event.kg, 2);
      quality = event.quality || '';
    } else if (event.type === 'irrigation') {
      detail = t(`irrigation.methods.${event.method}`);
      minutes = Math.round(event.minutes);
      liters = formatNumber(event.liters, 2);
    } else if (event.type === 'note') {
      detail = event.title;
    } else if (event.type === 'scouting') {
      detail = event.unidentified ? t('scouting.unidentified') : event.title;
      status = t(`scouting.status.${event.status}`);
    }
    notes = String(notes);
    rows.push([
      event.date,
      typeLabels[event.type] || event.type,
      detail,
      kg,
      quality,
      minutes,
      liters,
      status,
      notes,
    ]);
  }
  const safeId = String(report.fruit.id).replace(/[^a-z0-9_-]+/gi, '-');
  const period = year === null || year === undefined || year === 'all' ? 'todo' : String(year);
  return {
    filename: `surco-frutal-${safeId}-${period}.csv`,
    content: toCsv(rows),
  };
}

export function seasonComparisonCsv() {
  const rows = [['Temporada', 'Ingresos', 'Costes', 'Margen', 'Cosecha (kg)', 'Tareas completadas', 'Tareas totales']];
  for (const row of seasonComparison(getState())) {
    rows.push([
      row.season,
      Math.round(row.revenue * 100) / 100,
      Math.round(row.totalCost * 100) / 100,
      Math.round(row.margin * 100) / 100,
      Math.round(row.harvestKg * 100) / 100,
      row.tasksDone,
      row.tasksTotal,
    ]);
  }
  return { filename: 'surco-comparativa-temporadas.csv', content: toCsv(rows) };
}

export function seasonPlanActualCsv(season = null) {
  const state = getState();
  const activeSeason = Number(season) || Number(state.settings.season);
  const values = seasonPlanVsActual(state, activeSeason);
  const round = (value) => Math.round((Number(value) || 0) * 100) / 100;
  const percent = (planned, actual) => (planned > 0 ? `${Math.round((actual / planned) * 1000) / 10}%` : '');
  const rows = [['Temporada', 'Métrica', 'Previsto', 'Real', 'Real / previsto']];
  rows.push([activeSeason, 'Rendimiento (kg)', round(values.yieldKg.planned), round(values.yieldKg.actual), percent(values.yieldKg.planned, values.yieldKg.actual)]);
  rows.push([activeSeason, 'Ingresos (€)', round(values.revenue.planned), round(values.revenue.actual), percent(values.revenue.planned, values.revenue.actual)]);
  rows.push([activeSeason, 'Tareas completadas', values.tasks.planned, values.tasks.actual, percent(values.tasks.planned, values.tasks.actual)]);
  rows.push([activeSeason, 'Horas de trabajo', round(values.hours.planned), round(values.hours.actual), percent(values.hours.planned, values.hours.actual)]);
  rows.push([activeSeason, 'Costes registrados (€)', '', round(values.totalCost), '']);
  return { filename: `surco-previsto-real-${activeSeason}.csv`, content: toCsv(rows) };
}

export function costsCsv(season = null) {
  const state = getState();
  const activeSeason = Number(season) || Number(state.settings.season);
  const report = costReport(state, activeSeason);
  const rows = [[
    'Temporada', 'Fecha', 'Tipo', 'Categoría', 'Descripción', 'Cultivo', 'Siembra',
    'Minutos', 'Tarifa horaria', 'Coste mano de obra', 'Importe', 'Total', 'Notas',
  ]];
  const detail = [];
  for (const entry of report.laborEntries) {
    detail.push({
      date: entry.date,
      row: [
        activeSeason, entry.date || '', 'Labor', '', entry.description, entry.groupName,
        entry.plantingLabel || '', formatNumber(entry.minutes, 2), formatNumber(entry.rate, 2),
        formatNumber(entry.cost, 2), '', formatNumber(entry.cost, 2), entry.notes || '',
      ],
    });
  }
  for (const entry of report.costEntries) {
    detail.push({
      date: entry.date,
      row: [
        activeSeason, entry.date || '', 'Coste', costCategoryLabel(entry.category), entry.description,
        entry.groupName, entry.plantingLabel || '', '', '', '', formatNumber(entry.amount, 2),
        formatNumber(entry.amount, 2), entry.notes || '',
      ],
    });
  }
  detail
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .forEach((entry) => rows.push(entry.row));
  for (const group of report.groups.filter((item) => item.harvestMinutes > 0)) {
    rows.push([
      activeSeason, '', 'Cosecha', 'Mano de obra', 'Trabajo en cosechas', group.name, '',
      formatNumber(group.harvestMinutes, 2), formatNumber(report.defaultRate, 2),
      formatNumber(group.harvestLaborCost, 2), '', formatNumber(group.harvestLaborCost, 2), '',
    ]);
  }
  return {
    filename: `surco-costes-${activeSeason}.csv`,
    content: toCsv(rows),
  };
}

function icsEscape(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function icsFold(line) {
  const chunks = [];
  let rest = String(line);
  while (rest.length > 73) {
    chunks.push(rest.slice(0, 73));
    rest = rest.slice(73);
  }
  chunks.push(rest);
  return chunks.join('\r\n ');
}

export function tasksIcs(season = null) {
  const state = getState();
  const activeSeason = Number(season) || Number(state.settings.season);
  const tasks = allTasks(state, activeSeason).filter((task) => !task.done);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Surco//Tareas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:Surco · Tareas ${activeSeason}`,
  ];
  for (const task of tasks) {
    const description = [];
    if (task.auto) {
      const bed = getBed(state, task.bedId);
      if (task.cropName) description.push(task.cropName);
      if (bed) description.push(bed.name);
      if (task.itineraryName) description.push(task.itineraryName);
    } else {
      description.push('Tarea manual');
    }
    if (task.notes) description.push(task.notes);
    if (task.recurrence && task.recurrence !== 'none') {
      description.push(`Repetición: ${TASK_RECURRENCE_LABELS[task.recurrence] || task.recurrence}`);
    }
    lines.push(
      'BEGIN:VEVENT',
      `UID:surco-${task.id}@local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${String(task.dueDate).replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${String(addDays(task.dueDate, 1)).replace(/-/g, '')}`,
      `SUMMARY:${icsEscape(task.title)}`,
      `DESCRIPTION:${icsEscape(description.join(' · '))}`,
      'CATEGORIES:Surco,Tarea',
      'STATUS:CONFIRMED',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return {
    filename: `surco-tareas-${activeSeason}.ics`,
    content: `${lines.map(icsFold).join('\r\n')}\r\n`,
  };
}

export function exportSnapshot() {
  return {
    app: 'surco',
    version: 1,
    exportedAt: new Date().toISOString(),
    state: getState(),
  };
}

export function parseImport(text) {
  const parsed = JSON.parse(text);
  const rawState = parsed && parsed.state && typeof parsed.state === 'object' ? parsed.state : parsed;
  if (!rawState || typeof rawState !== 'object') {
    throw new Error(t('errors.noSurcoData'));
  }
  const requiredArrays = ['crops', 'varieties', 'parcels', 'beds', 'plantings', 'harvests', 'notes', 'manualTasks'];
  const hasExpectedShape = requiredArrays.some((key) => Array.isArray(rawState[key]));
  if (!hasExpectedShape) {
    throw new Error(t('errors.notSurcoBackup'));
  }
  return normalizeState(rawState);
}

export function importState(input) {
  return replaceState(input);
}

export function mergeSyncState(remoteState) {
  return replaceState(mergeStates(getState(), remoteState));
}

export function autoIdForTask(kind, plantingId) {
  return autoTaskId(kind, plantingId);
}
