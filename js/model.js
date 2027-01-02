import {
  COST_CATEGORIES,
  COST_CATEGORY_LABELS,
  DEFAULT_TASK_MINUTES,
  ASSOCIATION_TYPE_LABELS,
  BED_COVER_KIND_LABELS,
  DEFAULT_DEPLETION_PCT,
  DEFAULT_ROOT_DEPTH_CM,
  DEFAULT_SOIL_TEXTURE,
  FRUIT_SPECIES,
  HARVEST_UNITS,
  ITINERARY_ANCHORS,
  MAP_CARD_WIDTH,
  MAP_GRID_COLUMNS,
  MAP_GRID_GAP,
  MAP_GRID_MARGIN,
  MAP_ROW_HEIGHT,
  START_TYPE_LABELS,
  START_TYPES,
  SOIL_TEXTURES,
  SUN_EXPOSURE_LABELS,
} from './constants.js';
import { addDays, diffDays, normalizeText, todayISO, sum } from './utils.js';
import { hasTranslation, t, tn } from './i18n.js';
import { salesReport } from './sales.js';
import { forecastWaterForDate } from './climate.js';
import { FRUIT_PROFILES } from './fruit-profiles.js';

export const TASK_TYPE_LABELS = {
  semillero: 'Semillero',
  siembra: 'Siembra',
  trasplante: 'Trasplante',
  plantacion: 'Plantación',
  cosecha: 'Cosecha',
  tarea: 'Tarea',
};

export function getCrop(state, id) {
  const crop = state.crops.find((item) => item.id === id) || null;
  if (!crop) return null;
  const key = `catalogue.crop.${crop.id}`;
  return {
    ...crop,
    name: hasTranslation(`${key}.name`) ? t(`${key}.name`) : crop.name,
    family: familyLabel(crop.family),
    notes: hasTranslation(`${key}.notes`) ? t(`${key}.notes`) : crop.notes,
  };
}

export function getVariety(state, id) {
  if (!id) return null;
  const variety = state.varieties.find((item) => item.id === id) || null;
  if (!variety) return null;
  const key = `catalogue.variety.${variety.id}.name`;
  return hasTranslation(key) ? { ...variety, name: t(key) } : variety;
}

export function getFruitSpecies(id) {
  const species = FRUIT_SPECIES.find((item) => item.id === id) || null;
  if (!species) return null;
  const key = `catalogue.fruit.${species.id}.name`;
  return {
    ...species,
    name: hasTranslation(key) ? t(key) : species.name,
  };
}

export function findFruitSpecies(value) {
  const target = normalizeText(value || '');
  if (!target) return null;
  return FRUIT_SPECIES.find((item) => {
    const key = `catalogue.fruit.${item.id}.name`;
    const names = [
      item.id,
      item.name,
      ...(Array.isArray(item.aliases) ? item.aliases : []),
      hasTranslation(key) ? t(key) : '',
    ];
    return names.some((name) => normalizeText(name) === target);
  }) || null;
}

const FRUIT_PROFILE_FIELDS = [
  'type',
  'summary',
  'years',
  'climate',
  'soil',
  'pollination',
  'irrigation',
  'pruning',
  'feeding',
  'harvest',
  'pests',
  'varietyNote',
  'tip',
];

function fruitProfileText(id, field) {
  const key = `catalogue.fruit.${id}.profile.${field}`;
  return hasTranslation(key) ? t(key) : '';
}

export function getFruitProfile(id) {
  const species = getFruitSpecies(id);
  const raw = FRUIT_PROFILES[id];
  if (!species || !raw) return null;
  const fields = Object.fromEntries(
    FRUIT_PROFILE_FIELDS.map((field) => [field, fruitProfileText(id, field)]),
  );
  return {
    ...species,
    ...raw,
    ...fields,
    varieties: fruitProfileText(id, 'varieties')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
    sunLabel: sunExposureLabel(raw.sun),
  };
}

export function getFruitProfiles() {
  return FRUIT_SPECIES.map((species) => getFruitProfile(species.id)).filter(Boolean);
}

export function fruitSpeciesInfo(fruit) {
  const species = getFruitSpecies(fruit?.speciesId);
  if (species) {
    return { id: species.id, name: species.name, icon: species.icon, color: species.color };
  }
  return {
    id: 'custom',
    name: String(fruit?.species || '').trim() || t('fruits.customSpecies'),
    icon: '🌳',
    color: '#5f8a52',
  };
}

export function fruitLabel(fruit) {
  const info = fruitSpeciesInfo(fruit);
  const variety = String(fruit?.variety || '').trim();
  const speciesLabel = [info.name, variety].filter(Boolean).join(' · ');
  return String(fruit?.name || '').trim() || speciesLabel || t('fruits.fallback');
}

export function familyLabel(family) {
  const key = `catalogue.family.${family}`;
  return hasTranslation(key) ? t(key) : family;
}

export function getBed(state, id) {
  return state.beds.find((bed) => bed.id === id) || null;
}

export function getParcel(state, id) {
  return state.parcels.find((parcel) => parcel.id === id) || null;
}

export function getParcelOfBed(state, bedId) {
  const bed = getBed(state, bedId);
  return bed ? getParcel(state, bed.parcelId) : null;
}

export function sunExposureLabel(id) {
  return t(`sun.${SUN_EXPOSURE_LABELS[id] ? id : 'full'}`);
}

export function bedCoverKindLabel(id) {
  return t(`cover.${BED_COVER_KIND_LABELS[id] ? id : 'rest'}`);
}

export function associationTypeLabel(id) {
  return t(`association.${ASSOCIATION_TYPE_LABELS[id] && id === 'bad' ? 'bad' : 'good'}`);
}

const SUN_RANK = { full: 3, partial: 2, shade: 1 };

export function sunCompatibility(state, planting) {
  const bed = getBed(state, planting?.bedId);
  const crop = getCrop(state, planting?.cropId);
  if (!bed || !crop) return null;
  const need = crop.sunNeed || 'full';
  const have = bed.sunExposure || 'full';
  const ok = (SUN_RANK[have] || 0) >= (SUN_RANK[need] || 0);
  return {
    ok,
    need,
    have,
    needLabel: sunExposureLabel(need),
    haveLabel: sunExposureLabel(have),
  };
}

export function associationAdvice(state, planting, excludeId = null) {
  const crop = getCrop(state, planting?.cropId);
  if (!crop) return [];
  const exclude = excludeId || planting?.id;
  const otherCrops = new Map();
  for (const other of state.plantings || []) {
    if (other.id === exclude) continue;
    if (other.bedId !== planting.bedId) continue;
    if (Number(other.season) !== Number(planting.season)) continue;
    if (other.cropId === crop.id) continue;
    const otherCrop = getCrop(state, other.cropId);
    if (!otherCrop) continue;
    otherCrops.set(otherCrop.id, otherCrop);
  }
  const advice = [];
  for (const otherCrop of otherCrops.values()) {
    const association = (state.associations || []).find((item) => (
      (item.cropA === crop.id && item.cropB === otherCrop.id)
      || (item.cropA === otherCrop.id && item.cropB === crop.id)
    ));
    if (!association) continue;
    advice.push({
      id: association.id,
      type: association.type,
      crop: otherCrop,
      notes: association.notes || '',
    });
  }
  return advice;
}

export function bedCoverOverlap(state, planting) {
  if (!planting?.bedId) return null;
  const start = planting.sowDate || '';
  const end = planting.harvestEnd || planting.harvestStart || start;
  if (!start) return null;
  return (state.bedCovers || []).find((cover) => (
    cover.bedId === planting.bedId
    && cover.fromDate <= end
    && cover.toDate >= start
  )) || null;
}

export function bedCoversForSeason(state, season) {
  return (state.bedCovers || []).filter((cover) => Number(cover.season) === Number(season));
}

/**
 * Resumen derivado del diseño de goteros de un bancal. No guarda cálculos:
 * el número de goteros, el caudal y las agrupaciones se recalculan siempre
 * desde la longitud del bancal y las líneas configuradas.
 */
export const WATER_STAGE_KEYS = ['initial', 'development', 'mid', 'late'];
export const DEFAULT_DRIP_EFFICIENCY = 0.9;
export const DEFAULT_IRRIGATION_FACTOR = 1;
export const DEFAULT_RAIN_FACTOR = 0.8;

export function normalizeDripEfficiency(value, fallback = DEFAULT_DRIP_EFFICIENCY) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(1, Math.max(0.3, number));
}

export function normalizeIrrigationFactor(value, fallback = DEFAULT_IRRIGATION_FACTOR) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(2, Math.max(0.5, number));
}

/**
 * Coeficiente de cultivo (Kc) por fase. Es un valor orientativo y editable que
 * multiplica la ET0 prevista. Se admite vacío para usar el perfil manual.
 */
export function normalizeKcProfile(value) {
  if (!value || typeof value !== 'object') return null;
  const profile = {};
  let hasAny = false;
  for (const key of WATER_STAGE_KEYS) {
    const raw = value[key];
    if (raw === null || raw === undefined || raw === '') {
      profile[key] = null;
      continue;
    }
    const number = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(number) || number < 0 || number > 3) {
      profile[key] = null;
      continue;
    }
    profile[key] = Math.round(number * 100) / 100;
    hasAny = true;
  }
  return hasAny ? profile : null;
}

export function normalizeEffectiveRainFactor(value, fallback = DEFAULT_RAIN_FACTOR) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(1, Math.max(0, number));
}

export function normalizeSoilTexture(value, fallback = DEFAULT_SOIL_TEXTURE) {
  return SOIL_TEXTURES.some((item) => item.id === value) ? value : fallback;
}

export function soilTextureAwcMmPerCm(value) {
  const id = normalizeSoilTexture(value);
  return SOIL_TEXTURES.find((item) => item.id === id)?.awcMmPerCm ?? 1.7;
}

export function normalizeDepletionPct(value, fallback = DEFAULT_DEPLETION_PCT) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(90, Math.max(10, Math.round(number)));
}

export function normalizeRootDepth(value, fallback = DEFAULT_ROOT_DEPTH_CM) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(300, Math.max(5, Math.round(number)));
}

export function normalizeWaterProfile(value) {
  if (!value || typeof value !== 'object') return null;
  const profile = {};
  let hasAny = false;
  for (const key of WATER_STAGE_KEYS) {
    const raw = value[key];
    if (raw === null || raw === undefined || raw === '') {
      profile[key] = null;
      continue;
    }
    const number = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(number) || number < 0 || number > 30) {
      profile[key] = null;
      continue;
    }
    profile[key] = Math.round(number * 10) / 10;
    hasAny = true;
  }
  return hasAny ? profile : null;
}

function plantingWaterStart(planting) {
  return planting?.startType === 'self' && planting.transplantDate ? planting.transplantDate : planting?.sowDate;
}

function plantingWaterEnd(planting) {
  return planting?.harvestEnd || planting?.harvestStart || plantingWaterStart(planting);
}

export function plantingWaterStage(planting, date = todayISO()) {
  const start = plantingWaterStart(planting);
  const end = plantingWaterEnd(planting);
  if (!start || !end || date < start || date > end) return null;
  const total = diffDays(start, end);
  if (total <= 0) return 'mid';
  const progress = Math.min(1, Math.max(0, diffDays(start, date) / total));
  if (progress < 0.2) return 'initial';
  if (progress < 0.45) return 'development';
  if (progress < 0.8) return 'mid';
  return 'late';
}

function plantingWaterLines(planting) {
  const explicit = Array.isArray(planting?.lineNumbers)
    ? [...new Set(planting.lineNumbers
      .map((item) => Math.round(Number(item)))
      .filter((item) => Number.isInteger(item) && item >= 1 && item <= 200))]
      .sort((a, b) => a - b)
    : [];
  if (explicit.length) return explicit;
  const rows = Math.max(1, Math.round(Number(planting?.rows) || 1));
  const start = Math.max(1, Math.round(Number(planting?.lineStart) || 1));
  return Array.from({ length: rows }, (_, index) => start + index).filter((line) => line <= 200);
}

function bedWaterAreas(bed, activePlantings) {
  const length = Math.max(0, Number(bed?.lengthM) || 0);
  const width = Math.max(0, Number(bed?.widthM) || 0);
  const bedArea = length * width;
  const lineCount = Math.max(0, Math.round(Number(bed?.mapLines) || 0));
  const areas = new Map();
  if (bedArea <= 0) return { bedArea, plantedArea: 0, areas, resolved: false };

  if (lineCount > 0) {
    const lineArea = bedArea / lineCount;
    const byLine = new Map();
    for (const planting of activePlantings) {
      const meters = Math.max(0, Number(planting.lengthM) || 0);
      if (!meters) continue;
      for (const line of plantingWaterLines(planting)) {
        if (line < 1 || line > lineCount) continue;
        if (!byLine.has(line)) byLine.set(line, []);
        byLine.get(line).push({ id: planting.id, meters });
      }
    }
    for (const entries of byLine.values()) {
      const totalMeters = entries.reduce((total, entry) => total + entry.meters, 0);
      if (!totalMeters) continue;
      for (const entry of entries) {
        const share = lineArea * (entry.meters / totalMeters);
        areas.set(entry.id, (areas.get(entry.id) || 0) + share);
      }
    }
    const plantedArea = [...areas.values()].reduce((total, area) => total + area, 0);
    return { bedArea, plantedArea, areas, resolved: true };
  }

  if (activePlantings.length === 1) {
    const meters = Math.max(0, Number(activePlantings[0].lengthM) || 0);
    const area = bedArea * Math.min(1, meters / length);
    areas.set(activePlantings[0].id, area);
    return { bedArea, plantedArea: area, areas, resolved: true };
  }

  const totalMeters = activePlantings.reduce((total, planting) => total + Math.max(0, Number(planting.lengthM) || 0), 0);
  if (!bed.mapMixed && totalMeters > 0 && totalMeters <= length + 0.0001) {
    for (const planting of activePlantings) {
      const meters = Math.max(0, Number(planting.lengthM) || 0);
      if (meters > 0) areas.set(planting.id, bedArea * (meters / length));
    }
    const plantedArea = [...areas.values()].reduce((total, area) => total + area, 0);
    return { bedArea, plantedArea, areas, resolved: true };
  }

  return { bedArea, plantedArea: 0, areas, resolved: false };
}

export function bedWaterEstimate(state, bedId, date = todayISO()) {
  const bed = state?.beds?.find((item) => item.id === bedId) || (bedId && typeof bedId === 'object' ? bedId : null);
  if (!bed) return null;
  const summary = bedHydraulicSummary(bed);
  const weather = forecastWaterForDate(state?.climate, date);
  const rainFactor = summary.rainFactor;
  const effectiveRainMm = weather.precipitationMm != null
    ? weather.precipitationMm * rainFactor
    : null;
  const activePlantings = (state?.plantings || []).filter((planting) => {
    if (planting.bedId !== bed.id) return false;
    const start = plantingWaterStart(planting);
    const end = plantingWaterEnd(planting);
    return Boolean(start && end && start <= date && date <= end);
  });
  const areaInfo = bedWaterAreas(bed, activePlantings);
  const groups = new Map();
  const entries = [];

  for (const planting of activePlantings) {
    const crop = (state?.crops || []).find((item) => item.id === planting.cropId);
    const areaM2 = areaInfo.areas.get(planting.id) || 0;
    const stageKey = plantingWaterStage(planting, date);
    const rawManual = stageKey && crop?.water ? crop.water[stageKey] : null;
    const manualValue = rawManual !== null && rawManual !== undefined && rawManual !== ''
      && Number.isFinite(Number(rawManual)) ? Number(rawManual) : null;
    const rawKc = stageKey && crop?.kc ? crop.kc[stageKey] : null;
    const kcValue = rawKc !== null && rawKc !== undefined && rawKc !== ''
      && Number.isFinite(Number(rawKc)) ? Number(rawKc) : null;
    let method = null;
    let needMmDay = null;
    let kc = null;
    let demandMmDay = null;
    let rainCreditMm = 0;
    if (kcValue != null && weather.et0 != null) {
      method = 'et0';
      kc = kcValue;
      demandMmDay = weather.et0 * kcValue * summary.localFactor;
      rainCreditMm = effectiveRainMm ?? 0;
      needMmDay = Math.max(0, demandMmDay - rainCreditMm);
    } else if (manualValue != null) {
      method = 'manual';
      demandMmDay = manualValue * summary.localFactor;
      needMmDay = demandMmDay;
    }
    const rootDepthCm = normalizeRootDepth(crop?.rootDepthCm);
    const depletionPct = normalizeDepletionPct(crop?.depletionPct, null);
    const hasArea = areaM2 > 0;
    const key = planting.cropId || crop?.id || planting.id;
    if (!groups.has(key)) groups.set(key, { cropId: crop?.id || planting.cropId || key, cropName: crop?.name || planting.cropId || '—', entries: [] });
    const entry = {
      plantingId: planting.id,
      stageKey,
      areaM2,
      method,
      kc,
      et0: method === 'et0' ? weather.et0 : null,
      demandMmDay,
      rainCreditMm,
      rootDepthCm,
      depletionPct,
      needMmDay,
      demandLitersDay: demandMmDay != null && hasArea ? demandMmDay * areaM2 : null,
      rainCreditLitersDay: method === 'et0' && hasArea ? rainCreditMm * areaM2 : null,
      litersDay: needMmDay != null && hasArea ? needMmDay * areaM2 : null,
      hasData: needMmDay != null && hasArea,
    };
    entries.push(entry);
    groups.get(key).entries.push(entry);
  }

  const crops = [...groups.values()].map((group) => {
    const areaM2 = group.entries.reduce((total, entry) => total + (entry.areaM2 || 0), 0);
    const complete = group.entries.length > 0 && group.entries.every((entry) => entry.hasData);
    const litersDay = complete ? group.entries.reduce((total, entry) => total + (entry.litersDay || 0), 0) : null;
    const stages = new Set(group.entries.map((entry) => entry.stageKey).filter(Boolean));
    const methods = new Set(group.entries.map((entry) => entry.method).filter(Boolean));
    const kcs = group.entries.map((entry) => entry.kc).filter((value) => value != null);
    const uniqueKcs = [...new Set(kcs.map((value) => Math.round(Number(value) * 10000) / 10000))]
      .sort((left, right) => left - right);
    return {
      cropId: group.cropId,
      cropName: group.cropName,
      areaM2,
      needMmDay: complete && areaM2 > 0 ? litersDay / areaM2 : null,
      litersDay,
      hasData: complete,
      stageKey: stages.size === 1 ? [...stages][0] : null,
      source: methods.size === 1 ? [...methods][0] : (methods.size > 1 ? 'mixed' : null),
      kc: kcs.length === group.entries.length && uniqueKcs.length === 1 ? uniqueKcs[0] : null,
      kcVariable: uniqueKcs.length > 1,
      kcMin: uniqueKcs.length ? uniqueKcs[0] : null,
      kcMax: uniqueKcs.length ? uniqueKcs[uniqueKcs.length - 1] : null,
      plantingCount: group.entries.length,
    };
  });

  const cropsWithData = crops.filter((crop) => crop.hasData);
  const areaWithData = cropsWithData.reduce((total, crop) => total + crop.areaM2, 0);
  const totalLitersDay = cropsWithData.length
    ? cropsWithData.reduce((total, crop) => total + (crop.litersDay || 0), 0)
    : null;
  const maxCrop = cropsWithData.reduce((best, crop) => (!best || crop.needMmDay > best.needMmDay ? crop : best), null);
  const maxNeedMmDay = maxCrop?.needMmDay ?? null;
  const hasData = cropsWithData.length > 0;
  const hasFlow = summary.configured && summary.allFlowsKnown && summary.totalFlowLh > 0;
  const usesEt0 = entries.some((entry) => entry.method === 'et0');
  const usesManual = entries.some((entry) => entry.method === 'manual');
  const dataEntries = entries.filter((entry) => entry.hasData);
  const demandLitersDay = dataEntries.length
    ? dataEntries.reduce((total, entry) => total + (entry.demandLitersDay || 0), 0)
    : null;
  const rainCreditLitersDay = dataEntries.length
    ? dataEntries.reduce((total, entry) => total + (entry.rainCreditLitersDay || 0), 0)
    : null;
  // En una cama mixta manda el cultivo más restrictivo: la raíz más superficial
  // y el agotamiento más bajo. Así la reserva no se calcula con una media que
  // podría dejar sin agua a la hortaliza de raíz superficial.
  const rootDepthCm = dataEntries.length
    ? Math.min(...dataEntries.map((entry) => entry.rootDepthCm))
    : null;
  const depletionPct = dataEntries.length
    ? Math.min(...dataEntries.map((entry) => (entry.depletionPct == null ? summary.depletionPct : entry.depletionPct)))
    : summary.depletionPct;
  const allData = hasData && crops.every((crop) => crop.hasData);
  const minutes = (liters, flow, efficiency) => (liters == null || !flow || !efficiency ? null : liters / (flow * efficiency) * 60);
  const maxLitersDay = maxNeedMmDay != null && areaInfo.bedArea > 0 ? maxNeedMmDay * areaInfo.bedArea : null;

  return {
    date,
    bedArea: areaInfo.bedArea,
    plantedArea: areaInfo.plantedArea,
    lineCount: summary.lineCount,
    flowLh: summary.totalFlowLh,
    configured: summary.configured,
    allFlowsKnown: summary.allFlowsKnown,
    efficiency: summary.efficiency,
    localFactor: summary.localFactor,
    rainFactor,
    soilTexture: summary.soilTexture,
    soilAwcMmPerCm: summary.soilAwcMmPerCm,
    depletionPct,
    bedDepletionPct: summary.depletionPct,
    weather: {
      ...weather,
      effectiveRainMm,
      rainFactor,
      rainKnown: weather.precipitationMm != null,
    },
    usesEt0,
    usesManual,
    demandLitersDay,
    rainCreditLitersDay,
    rootDepthCm,
    allData,
    crops,
    hasActiveCrops: crops.length > 0,
    hasData,
    hasMixedCrops: crops.length > 1,
    hasFreeArea: areaInfo.resolved && areaInfo.bedArea > 0 && areaInfo.plantedArea < areaInfo.bedArea - 0.01,
    areaResolved: areaInfo.resolved,
    missingLines: !areaInfo.resolved,
    incompleteCrops: crops.filter((crop) => !crop.hasData).length,
    totalLitersDay,
    averageCropNeedMmDay: hasData && areaWithData > 0 ? totalLitersDay / areaWithData : null,
    averageBedNeedMmDay: hasData && areaInfo.bedArea > 0 ? totalLitersDay / areaInfo.bedArea : null,
    maxNeedMmDay,
    maxCropName: maxCrop?.cropName || null,
    maxLitersDay,
    averageMinutesDay: minutes(totalLitersDay, summary.totalFlowLh, summary.efficiency),
    maxMinutesDay: minutes(maxLitersDay, summary.totalFlowLh, summary.efficiency),
    canComputeTime: hasFlow && hasData,
  };
}

/**
 * Resumen de demanda y caudal de una parcela para una fecha. Solo suma los
 * bancales con cultivos activos en esa fecha; los bancales en descanso no
 * aportan demanda. La demanda usa la necesidad diaria estimada de cada bancal
 * (litros al día) y el caudal usa el total de líneas con caudal conocido.
 */
export function parcelWaterSummary(state, parcelId, date = todayISO()) {
  const beds = (state?.beds || []).filter((bed) => bed.parcelId === parcelId);
  const estimates = beds.map((bed) => bedWaterEstimate(state, bed.id, date)).filter(Boolean);
  const active = estimates.filter((estimate) => estimate.hasActiveCrops);
  const activeWithData = active.filter((estimate) => estimate.hasData);
  const activeWithFlow = active.filter((estimate) => estimate.configured && estimate.allFlowsKnown);
  const demandLitersDay = activeWithData.length
    ? activeWithData.reduce((total, estimate) => total + (estimate.totalLitersDay || 0), 0)
    : null;
  const flowLh = activeWithFlow.length
    ? activeWithFlow.reduce((total, estimate) => total + (estimate.flowLh || 0), 0)
    : null;
  return {
    bedCount: beds.length,
    activeCount: active.length,
    activeWithDataCount: activeWithData.length,
    activeWithFlowCount: activeWithFlow.length,
    hasActiveCrops: active.length > 0,
    demandLitersDay,
    demandComplete: active.length > 0 && activeWithData.length === active.length,
    flowLh,
    flowComplete: active.length > 0 && activeWithFlow.length === active.length,
  };
}

/**
 * Balance sencillo de agua del suelo para un bancal. Parte de la reserva llena
 * al inicio de los datos recientes y simula día a día la demanda, la lluvia y
 * los riegos registrados. Los riegos del bancal restan el agua aplicada
 * (litros o minutos × caudal × eficiencia); los de toda la parcela se toman
 * como recarga completa. Usa la superficie total del bancal, la raíz más
 * superficial y el agotamiento más restrictivo. Es una estimación: no modela
 * drenaje, escorrentía ni uniformidad de emisión.
 */
export function bedWaterSchedule(state, bedId, date = todayISO()) {
  const bed = state?.beds?.find((item) => item.id === bedId) || (bedId && typeof bedId === 'object' ? bedId : null);
  if (!bed) return null;
  const summary = bedHydraulicSummary(bed);
  const today = bedWaterEstimate(state, bedId, date);
  if (!today) return null;
  const base = {
    date,
    bedArea: today.bedArea,
    plantedArea: today.plantedArea,
    hasMixedCrops: today.hasMixedCrops,
    configured: today.configured,
    allFlowsKnown: today.allFlowsKnown,
    flowLh: today.flowLh,
    efficiency: today.efficiency,
    rainFactor: today.rainFactor,
    soilTexture: summary.soilTexture,
    soilAwcMmPerCm: summary.soilAwcMmPerCm,
    bedDepletionPct: summary.depletionPct,
    depletionPct: today.depletionPct ?? summary.depletionPct,
    rootDepthCm: today.rootDepthCm,
  };
  if (!today.hasActiveCrops) return { ...base, available: false, reason: 'no-active-crops' };
  if (!today.allData) return { ...base, available: false, reason: 'missing-data' };
  const rootDepthCm = today.rootDepthCm ?? normalizeRootDepth(null);
  const depletionPct = today.depletionPct ?? summary.depletionPct;
  const totalAvailableMm = rootDepthCm * summary.soilAwcMmPerCm;
  const usableReserveMm = totalAvailableMm * depletionPct / 100;
  if (!(totalAvailableMm > 0) || !(usableReserveMm > 0)) {
    return { ...base, available: false, reason: 'invalid-reserve' };
  }
  const bedArea = today.bedArea;
  if (!(bedArea > 0)) return { ...base, available: false, reason: 'invalid-area' };

  const recentDates = (Array.isArray(state?.climate?.recent) ? state.climate.recent : [])
    .filter((day) => day && /^\d{4}-\d{2}-\d{2}$/.test(String(day.date || '')) && day.date < date)
    .map((day) => day.date)
    .sort();
  const windowStart = recentDates[0] || null;
  const windowEnd = recentDates[recentDates.length - 1] || null;
  if (!windowStart) return { ...base, available: false, reason: 'no-recent-weather' };

  const irrigationRecords = (state?.irrigations || [])
    .filter((entry) => entry && /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date || '')) && entry.date <= date
      // Los riegos dirigidos a un frutal no son una recarga de todos los bancales.
      && !entry.fruitId
      && (entry.bedId === bed.id || (!entry.bedId && entry.parcelId === bed.parcelId)))
    .sort((left, right) => String(left.date).localeCompare(String(right.date))
      || String(left.createdAt || '').localeCompare(String(right.createdAt || ''))
      || String(left.id || '').localeCompare(String(right.id || '')));
  const lastIrrigation = irrigationRecords[irrigationRecords.length - 1] || null;
  const lastIrrigationDate = lastIrrigation?.date || null;

  const canUseFlow = today.configured && today.allFlowsKnown && today.flowLh > 0 && today.efficiency > 0;
  const classifyRecord = (entry) => {
    if (!entry.bedId) return { kind: 'parcel-full' };
    const liters = Math.max(0, Number(entry.liters) || 0);
    if (liters > 0) return { kind: 'measured', appliedLiters: liters };
    const minutes = Math.max(0, Number(entry.minutes) || 0);
    if (minutes > 0 && entry.method === 'drip' && canUseFlow) {
      return { kind: 'from-minutes', appliedLiters: minutes / 60 * today.flowLh * today.efficiency };
    }
    return { kind: 'unmeasured-full' };
  };

  const eventsByDate = new Map();
  for (const record of irrigationRecords) {
    if (record.date < windowStart || record.date > date) continue;
    if (!eventsByDate.has(record.date)) eventsByDate.set(record.date, []);
    eventsByDate.get(record.date).push(classifyRecord(record));
  }

  let dataComplete = true;
  let usedManual = false;
  const readDay = (day) => {
    const estimate = bedWaterEstimate(state, bedId, day);
    if (!estimate) return { demandMm: 0, rainMm: 0, netMm: 0 };
    if (estimate.hasActiveCrops) {
      if (!estimate.allData) dataComplete = false;
      if (estimate.weather?.et0 == null && estimate.weather?.precipitationMm == null) dataComplete = false;
      if (estimate.usesManual) usedManual = true;
    }
    const demandMm = estimate.demandLitersDay != null ? estimate.demandLitersDay / bedArea : 0;
    const rainMm = estimate.rainCreditLitersDay != null ? estimate.rainCreditLitersDay / bedArea : 0;
    return { demandMm, rainMm, netMm: demandMm - rainMm };
  };

  const clampDepletion = (value) => Math.min(totalAvailableMm, Math.max(0, value));
  const recordsInWindow = [...eventsByDate.values()].flat();
  let measuredRecordCount = 0;
  let minutesRecordCount = 0;
  let unmeasuredRecordCount = 0;
  let parcelRecordCount = 0;
  for (const event of recordsInWindow) {
    if (event.kind === 'parcel-full') parcelRecordCount += 1;
    else if (event.kind === 'measured') measuredRecordCount += 1;
    else if (event.kind === 'from-minutes') minutesRecordCount += 1;
    else unmeasuredRecordCount += 1;
  }

  let depletion = 0;
  let todayNet = { demandMm: 0, rainMm: 0, netMm: 0 };
  let lastFullRechargeDate = null;
  let appliedLitersWindow = 0;
  let firstAppliedDate = null;
  let demandLitersPeriod = 0;
  let initialDeficitLitersPeriod = 0;
  for (let day = windowStart; day <= date; day = addDays(day, 1)) {
    const dayEvents = eventsByDate.get(day) || [];
    if (firstAppliedDate === null && dayEvents.some((event) => event.kind === 'measured' || event.kind === 'from-minutes')) {
      firstAppliedDate = day;
      initialDeficitLitersPeriod = depletion * bedArea;
    }
    for (const event of dayEvents) {
      if (event.kind === 'parcel-full' || event.kind === 'unmeasured-full') {
        depletion = 0;
        lastFullRechargeDate = day;
        continue;
      }
      const appliedMm = event.appliedLiters / bedArea;
      appliedLitersWindow += event.appliedLiters;
      depletion = clampDepletion(depletion - appliedMm);
      if (appliedMm >= totalAvailableMm - 1e-9) {
        depletion = 0;
        lastFullRechargeDate = day;
      }
    }
    const reading = readDay(day);
    if (firstAppliedDate !== null) demandLitersPeriod += reading.demandMm * bedArea;
    depletion = clampDepletion(depletion + reading.netMm);
    if (day === date) todayNet = reading;
  }
  const currentDepletion = depletion;

  const forecastDates = (Array.isArray(state?.climate?.forecast) ? state.climate.forecast : [])
    .filter((day) => day && /^\d{4}-\d{2}-\d{2}$/.test(String(day.date || '')) && day.date > date)
    .map((day) => day.date)
    .sort();
  let nextDate = null;
  let nextDateDepletion = null;
  let nextDateSource = null;
  let lastSimulatedDate = date;
  const forecastNets = forecastDates.map((day) => ({ day, ...readDay(day) }));
  const forecastNetSum = forecastNets.reduce((total, item) => total + item.netMm, 0);
  const forecastNetCount = forecastNets.length;
  if (currentDepletion >= usableReserveMm - 1e-9) {
    nextDate = date;
    nextDateDepletion = currentDepletion;
    nextDateSource = 'now';
  } else {
    let projectedDepletion = currentDepletion;
    for (const item of forecastNets) {
      lastSimulatedDate = item.day;
      projectedDepletion = clampDepletion(projectedDepletion + item.netMm);
      if (projectedDepletion >= usableReserveMm - 1e-9) {
        nextDate = item.day;
        nextDateDepletion = projectedDepletion;
        nextDateSource = 'forecast';
        break;
      }
    }
    if (!nextDate) {
      const avgNet = forecastNetCount > 0 ? forecastNetSum / forecastNetCount : todayNet.netMm;
      if (avgNet > 0.01) {
        const remaining = Math.max(0, usableReserveMm - projectedDepletion);
        const extraDays = Math.max(1, Math.ceil(remaining / avgNet));
        nextDate = addDays(lastSimulatedDate, extraDays);
        nextDateDepletion = usableReserveMm;
        nextDateSource = 'projected';
      }
    }
  }
  const averageNetMm = forecastNetCount > 0
    ? forecastNetSum / forecastNetCount
    : todayNet.netMm;
  const intervalDays = averageNetMm > 0.01
    ? Math.max(1, Math.round(usableReserveMm / averageNetMm))
    : null;
  const doseMm = nextDate == null
    ? null
    : nextDateSource === 'projected'
      ? usableReserveMm
      : (nextDateDepletion != null ? Math.min(totalAvailableMm, Math.max(0, nextDateDepletion)) : usableReserveMm);
  const doseLiters = doseMm != null ? doseMm * bedArea : null;
  const doseMinutes = doseLiters != null && canUseFlow
    ? doseLiters / (today.flowLh * today.efficiency) * 60
    : null;
  const partialArea = today.plantedArea > 0 && today.plantedArea < bedArea - 0.01;
  const shallowCycle = rootDepthCm <= 25 && intervalDays != null && intervalDays > 7;
  const appliedPeriodDays = firstAppliedDate ? diffDays(firstAppliedDate, date) + 1 : 0;
  const requiredLitersPeriod = demandLitersPeriod + initialDeficitLitersPeriod;
  // Compara el agua efectiva aportada por los riegos parciales anotados con la
  // demanda bruta de los cultivos en ese mismo periodo más el déficit que había
  // al empezar a anotar. Un 25 % de margen evita avisos por redondeos o por una
  // diferencia pequeña de superficie.
  const overwatered = Boolean(firstAppliedDate)
    && appliedLitersWindow > 0.01
    && appliedLitersWindow > requiredLitersPeriod * 1.25 + 0.01;
  const excessLitersPeriod = overwatered ? Math.max(0, appliedLitersWindow - requiredLitersPeriod) : 0;

  return {
    ...base,
    available: true,
    totalAvailableMm,
    usableReserveMm,
    depletionMm: currentDepletion,
    remainingUsefulMm: Math.max(0, usableReserveMm - currentDepletion),
    nextIrrigationDate: nextDate,
    nextIrrigationSource: nextDateSource,
    dueNow: nextDate === date,
    intervalDays,
    doseMm,
    doseLiters,
    doseMinutes,
    canComputeTime: doseMinutes != null && doseLiters != null,
    projected: nextDateSource === 'projected',
    dataComplete,
    usedManual,
    lastIrrigationDate,
    anchorDate: lastFullRechargeDate || windowStart,
    anchorSource: lastFullRechargeDate ? 'irrigation' : 'window-start',
    assumedFullAtStart: !lastFullRechargeDate,
    initialReserveAssumed: !lastFullRechargeDate,
    noIrrigationRecord: !lastIrrigation,
    irrigationOlderThanWindow: Boolean(lastIrrigationDate && lastIrrigationDate < windowStart),
    hasRecentIrrigation: Boolean(lastIrrigationDate && lastIrrigationDate >= windowStart),
    windowStart,
    windowEnd,
    recentDays: recentDates.length,
    forecastDays: forecastDates.length,
    rainCovers: nextDate == null && averageNetMm <= 0.01,
    currentNetMm: todayNet.netMm,
    averageNetMm,
    irrigationRecordCount: irrigationRecords.length,
    windowRecordCount: recordsInWindow.length,
    measuredRecordCount,
    minutesRecordCount,
    unmeasuredRecordCount,
    parcelRecordCount,
    partialRecordCount: measuredRecordCount + minutesRecordCount,
    fullRechargeCount: parcelRecordCount + unmeasuredRecordCount,
    appliedLitersWindow,
    appliedPeriodDays,
    demandLitersPeriod,
    initialDeficitLitersPeriod,
    requiredLitersPeriod,
    excessLitersPeriod,
    overwatered,
    partialArea,
    shallowCycle,
    dailyLitersDay: today.totalLitersDay,
    dailyMinutesDay: today.maxMinutesDay,
  };
}

export function bedHydraulicSummary(bed) {
  const lengthCm = Math.max(0, Number(bed?.lengthM) || 0) * 100;
  const sourceLines = Array.isArray(bed?.hydraulic?.lines) ? bed.hydraulic.lines : [];
  const lines = sourceLines.map((line, index) => {
    const spacingCm = Math.max(0, Number(line?.spacingCm) || 0);
    const hasFlow = line?.flowLh !== null && line?.flowLh !== undefined && line?.flowLh !== '';
    const flowLh = hasFlow && Number.isFinite(Number(line.flowLh)) ? Math.max(0, Number(line.flowLh)) : null;
    const emitters = lengthCm > 0 && spacingCm > 0 ? Math.floor(lengthCm / spacingCm) : 0;
    return {
      index: index + 1,
      id: line?.id || '',
      spacingCm,
      flowLh,
      emitters,
      flowPerLine: flowLh == null ? null : emitters * flowLh,
    };
  });
  const groupMap = new Map();
  for (const line of lines) {
    if (!groupMap.has(line.spacingCm)) groupMap.set(line.spacingCm, { spacingCm: line.spacingCm, count: 0 });
    groupMap.get(line.spacingCm).count += 1;
  }
  const flowLines = lines.filter((line) => line.flowPerLine != null);
  return {
    configured: lines.length > 0,
    lineCount: lines.length,
    lines,
    groups: [...groupMap.values()].sort((a, b) => a.spacingCm - b.spacingCm),
    totalEmitters: lines.reduce((total, line) => total + line.emitters, 0),
    flowKnownCount: flowLines.length,
    allFlowsKnown: lines.length > 0 && flowLines.length === lines.length,
    totalFlowLh: flowLines.reduce((total, line) => total + line.flowPerLine, 0),
    efficiency: normalizeDripEfficiency(bed?.hydraulic?.efficiency),
    localFactor: normalizeIrrigationFactor(bed?.hydraulic?.localFactor),
    rainFactor: normalizeEffectiveRainFactor(bed?.hydraulic?.rainFactor),
    soilTexture: normalizeSoilTexture(bed?.hydraulic?.soilTexture),
    soilAwcMmPerCm: soilTextureAwcMmPerCm(bed?.hydraulic?.soilTexture),
    depletionPct: normalizeDepletionPct(bed?.hydraulic?.depletionPct),
  };
}

export function defaultParcelMapPosition(index = 0) {
  const safeIndex = Math.max(0, Math.round(Number(index) || 0));
  const column = safeIndex % MAP_GRID_COLUMNS;
  const row = Math.floor(safeIndex / MAP_GRID_COLUMNS);
  return {
    x: MAP_GRID_MARGIN + column * (MAP_CARD_WIDTH + MAP_GRID_GAP),
    y: MAP_GRID_MARGIN + row * MAP_ROW_HEIGHT,
  };
}

/** Orden de lectura del tablero: primero por filas (arriba) y luego por columnas (izquierda). */
export function compareParcelMapPosition(a, b) {
  const yDifference = (Number(a?.mapY) || 0) - (Number(b?.mapY) || 0);
  if (yDifference) return yDifference;
  return (Number(a?.mapX) || 0) - (Number(b?.mapX) || 0);
}

export function plantingLabel(state, planting) {
  if (!planting) return '';
  const crop = getCrop(state, planting.cropId);
  const variety = getVariety(state, planting.varietyId);
  const bed = getBed(state, planting.bedId);
  return [crop?.name || t('common.crop'), variety?.name, bed?.name].filter(Boolean).join(' · ');
}

export function getItinerary(state, id) {
  return (state.itineraries || []).find((itinerary) => itinerary.id === id) || null;
}

export function computeDates({ sowDate, daysNursery = 0, daysToHarvest = 0, harvestDays = 0 }) {
  if (!sowDate) {
    return { sowDate: null, transplantDate: null, harvestStart: null, harvestEnd: null };
  }
  const nursery = Math.max(0, Number(daysNursery) || 0);
  const toHarvest = Math.max(0, Number(daysToHarvest) || 0);
  const duration = Math.max(0, Number(harvestDays) || 0);
  const transplantDate = nursery > 0 ? addDays(sowDate, nursery) : null;
  const base = transplantDate || sowDate;
  const harvestStart = addDays(base, toHarvest);
  const harvestEnd = addDays(harvestStart, duration);
  return { sowDate, transplantDate, harvestStart, harvestEnd };
}

export function autoTaskId(kind, plantingId) {
  return `auto:${kind}:${plantingId}`;
}

export function autoItineraryTaskId(itineraryId, itineraryTaskId, plantingId) {
  return `auto:itinerary:${itineraryId}:${itineraryTaskId}:${plantingId}`;
}

export function itineraryAnchorLabel(anchor) {
  return t(`itineraries.anchor.${ITINERARY_ANCHORS.some((item) => item.id === anchor) ? anchor : 'planting'}`);
}

export function itineraryOffsetLabel(offsetDays) {
  const days = Math.round(Number(offsetDays) || 0);
  if (days === 0) return t('itineraries.offset.sameDay');
  return tn(days > 0 ? 'itineraries.offset.after' : 'itineraries.offset.before', Math.abs(days), { count: Math.abs(days) });
}

export function itineraryAnchorDate(planting, anchor) {
  const startType = getStartType(planting);
  if (anchor === 'nursery') {
    return startType === 'self' && Number(planting.daysNursery) > 0 ? planting.sowDate : null;
  }
  if (anchor === 'planting') {
    return startType === 'self' ? (planting.transplantDate || planting.sowDate) : planting.sowDate;
  }
  if (anchor === 'harvest-start') return planting.harvestStart || null;
  if (anchor === 'harvest-end') {
    return Number(planting.harvestDays) > 0 ? (planting.harvestEnd || null) : null;
  }
  return null;
}

export function itineraryTaskDueDate(planting, task) {
  const anchorDate = itineraryAnchorDate(planting, task?.anchor);
  if (!anchorDate) return null;
  const offset = Math.round(Number(task?.offsetDays) || 0);
  return addDays(anchorDate, offset);
}

export function itineraryUsage(state, itineraryId, season = null) {
  return state.plantings.filter((planting) => {
    if (!(planting.itineraryIds || []).includes(itineraryId)) return false;
    return season === null || Number(planting.season) === Number(season);
  }).length;
}

export function suggestRows(bed, crop) {
  if (!bed || !crop) return 1;
  const widthCm = (Number(bed.widthM) || 0) * 100;
  const rowSpacing = Math.max(10, Number(crop.rowSpacingCm) || 40);
  return Math.max(1, Math.floor(widthCm / rowSpacing));
}

export function plantingMetrics(state, planting) {
  const crop = getCrop(state, planting.cropId);
  const bed = getBed(state, planting.bedId);
  const lengthM = Math.max(0, Number(planting.lengthM) || 0);
  const rows = Math.max(1, Math.round(Number(planting.rows) || 1));
  const spacingCm = Math.max(1, Number(crop?.spacingCm) || 30);
  const plantsPerRow = lengthM > 0 ? Math.max(1, Math.floor((lengthM * 100) / spacingCm)) : 0;
  const areaM2 = lengthM * (Number(bed?.widthM) || 0);
  const yieldKg = crop ? areaM2 * (Number(crop.yieldKgM2) || 0) : 0;
  return { lengthM, rows, plantsPerRow, plants: plantsPerRow * rows, areaM2, yieldKg, spacingCm };
}

export function seasonPlantings(state, season) {
  return state.plantings
    .filter((planting) => Number(planting.season) === Number(season))
    .slice()
    .sort((a, b) => String(a.sowDate).localeCompare(String(b.sowDate)) || String(a.id).localeCompare(String(b.id)));
}

export function getStartType(planting) {
  if (START_TYPES.includes(planting?.startType)) return planting.startType;
  return Number(planting?.daysNursery) > 0 ? 'self' : 'direct';
}

export function startTypeLabel(planting) {
  return t(`start.${getStartType(planting)}`);
}

export function seedParams(crop) {
  return {
    seedsPerGram: Math.max(0, Number(crop?.seedsPerGram) || 0),
    seedsPerHole: Math.max(1, Number(crop?.seedsPerHole) || 1),
    seedExtraPct: Math.max(0, Number(crop?.seedExtraPct) || 0),
    trayCells: Math.max(0, Math.round(Number(crop?.trayCells) || 0)),
    nurseryLossPct: Math.min(95, Math.max(0, Number(crop?.nurseryLossPct) || 0)),
  };
}

/**
 * Calcula semillas y plantones para una siembra concreta.
 * - direct: se siembra directamente en el bancal.
 * - self: se parte de semilla y se crían plántulas en semillero.
 * - bought: se compran las plántulas ya hechas.
 */
export function seedNeeds(state, planting) {
  const crop = getCrop(state, planting.cropId);
  const variety = getVariety(state, planting.varietyId);
  const startType = getStartType(planting);
  const params = seedParams(crop);
  const plantsNeeded = plantingMetrics(state, planting).plants;
  const base = {
    cropId: planting.cropId,
    cropName: crop?.name || '',
    cropIcon: crop?.icon || '🌱',
    cropIconFile: crop?.iconFile || '',
    cropColor: crop?.color || '#4f8a5b',
    family: crop?.family || 'Otras',
    varietyId: variety?.id || null,
    varietyName: variety?.name || '',
    startType,
    plantsNeeded,
    plantsToStart: 0,
    plantsToOrder: 0,
    traysToStart: 0,
    trayCells: params.trayCells,
    trayDataComplete: true,
    seedsBase: 0,
    seedsToBuy: 0,
    grams: null,
    seedDataComplete: false,
    seedsPerGram: params.seedsPerGram,
    seedsPerHole: params.seedsPerHole,
    seedExtraPct: params.seedExtraPct,
    nurseryLossPct: params.nurseryLossPct,
  };

  if (startType === 'bought') {
    return { ...base, plantsToOrder: plantsNeeded, seedDataComplete: true };
  }

  let plantsToStart = plantsNeeded;
  let traysToStart = 0;
  let trayDataComplete = true;
  if (startType === 'self') {
    const lossFactor = 1 - params.nurseryLossPct / 100;
    plantsToStart = Math.ceil(plantsNeeded / lossFactor);
    trayDataComplete = params.trayCells > 0;
    traysToStart = trayDataComplete ? Math.ceil(plantsToStart / params.trayCells) : 0;
  }

  const seedsBase = Math.ceil(plantsToStart * params.seedsPerHole);
  const seedsToBuy = Math.ceil(seedsBase * (1 + params.seedExtraPct / 100));
  const seedDataComplete = params.seedsPerGram > 0;

  return {
    ...base,
    plantsToStart,
    traysToStart,
    trayDataComplete,
    seedsBase,
    seedsToBuy,
    grams: seedDataComplete ? seedsToBuy / params.seedsPerGram : null,
    seedDataComplete,
  };
}

export function seedStockAvailability(state, item) {
  const crop = getCrop(state, item.cropId);
  const seedsPerGram = Math.max(0, Number(crop?.seedsPerGram) || 0);
  const quantity = Math.max(0, Number(item.quantity) || 0);
  if (item.unit === 'seeds') {
    const seeds = quantity;
    const grams = seedsPerGram > 0 ? seeds / seedsPerGram : null;
    return {
      crop,
      available: {
        grams,
        seeds,
        gramsKnown: grams != null,
        seedsKnown: true,
      },
    };
  }
  const grams = quantity;
  const seeds = seedsPerGram > 0 ? grams * seedsPerGram : null;
  return {
    crop,
    available: {
      grams,
      seeds,
      gramsKnown: true,
      seedsKnown: seeds != null,
    },
  };
}

export function seedStockSummary(state) {
  const summary = new Map();
  for (const item of state.seedStock || []) {
    const availability = seedStockAvailability(state, item);
    const crop = availability.crop;
    if (!crop) continue;
    const variety = getVariety(state, item.varietyId);
    const key = `${item.cropId}::${variety?.id || ''}`;
    const entry = summary.get(key) || {
      cropId: item.cropId,
      cropName: crop.name,
      cropIcon: crop.icon,
      cropIconFile: crop.iconFile || '',
      cropColor: crop.color,
      family: crop.family,
      varietyId: variety?.id || null,
      varietyName: variety?.name || '',
      grams: 0,
      seeds: 0,
      lots: 0,
      gramsKnown: true,
      seedsKnown: true,
    };
    entry.lots += 1;
    if (availability.available.gramsKnown) entry.grams += availability.available.grams || 0;
    else entry.gramsKnown = false;
    if (availability.available.seedsKnown) entry.seeds += availability.available.seeds || 0;
    else entry.seedsKnown = false;
    summary.set(key, entry);
  }
  return [...summary.values()].sort((a, b) => (
    String(a.cropName).localeCompare(String(b.cropName), 'es')
    || String(a.varietyName).localeCompare(String(b.varietyName), 'es')
  ));
}

export function seedStockForGroup(state, group) {
  const result = {
    grams: 0,
    seeds: 0,
    lots: 0,
    gramsKnown: true,
    seedsKnown: true,
  };
  for (const item of state.seedStock || []) {
    if (item.cropId !== group.cropId) continue;
    const isGeneric = !item.varietyId;
    const isSameVariety = item.varietyId && item.varietyId === group.varietyId;
    if (group.varietyId) {
      if (!isGeneric && !isSameVariety) continue;
    }
    const availability = seedStockAvailability(state, item);
    if (!availability.crop) continue;
    result.lots += 1;
    if (availability.available.gramsKnown) result.grams += availability.available.grams || 0;
    else result.gramsKnown = false;
    if (availability.available.seedsKnown) result.seeds += availability.available.seeds || 0;
    else result.seedsKnown = false;
  }
  return result;
}

export function applySeedStock(state, data) {
  const enrich = (group) => {
    const stock = seedStockForGroup(state, group);
    const canCalculate = group.seedDataComplete && group.grams != null && stock.gramsKnown;
    const gramsToBuy = canCalculate ? Math.max(0, group.grams - stock.grams) : null;
    return {
      ...group,
      stockGrams: stock.gramsKnown ? stock.grams : null,
      stockSeeds: stock.seedsKnown ? stock.seeds : null,
      stockLots: stock.lots,
      stockGramsKnown: stock.gramsKnown,
      stockSeedsKnown: stock.seedsKnown,
      gramsToBuy,
      stockCovered: gramsToBuy != null && gramsToBuy <= 0.0001,
    };
  };
  const seeds = data.seeds.map(enrich);
  const self = data.self.map(enrich);
  return {
    ...data,
    seeds,
    self,
    totals: {
      ...data.totals,
      seedGramsToBuy: sum(seeds.filter((group) => group.gramsToBuy != null).map((group) => group.gramsToBuy)),
      stockLots: (state.seedStock || []).length,
    },
  };
}

export function buildSeedPlan(state, season) {
  return applySeedStock(state, buildSeedLists(state, season));
}

export function nurseryReport(state, season) {
  const today = todayISO();
  return (state.nurseryBatches || [])
    .filter((batch) => !season || Number(batch.season) === Number(season))
    .map((batch) => {
      const crop = getCrop(state, batch.cropId);
      const variety = getVariety(state, batch.varietyId);
      const sownSeeds = Math.max(0, Math.round(Number(batch.sownSeeds) || 0));
      const germinated = Math.min(sownSeeds, Math.max(0, Math.round(Number(batch.germinated) || 0)));
      const transplanted = Math.min(germinated, Math.max(0, Math.round(Number(batch.transplanted) || 0)));
      const expectedTransplantDate = batch.sowDate && crop?.daysNursery
        ? addDays(batch.sowDate, crop.daysNursery)
        : null;
      const status = transplanted > 0
        ? 'transplanted'
        : germinated > 0
          ? 'germinated'
          : 'sown';
      return {
        ...batch,
        crop,
        variety,
        cropName: crop?.name || '',
        cropIcon: crop?.icon || '🌱',
        cropIconFile: crop?.iconFile || '',
        cropColor: crop?.color || '#4f8a5b',
        varietyName: variety?.name || '',
        sownSeeds,
        germinated,
        transplanted,
        expectedTransplantDate,
        germinationPct: sownSeeds > 0 ? Math.min(100, Math.round((germinated / sownSeeds) * 100)) : 0,
        transplantedPct: sownSeeds > 0 ? Math.min(100, Math.round((transplanted / sownSeeds) * 100)) : 0,
        status,
        needsTransplant: Boolean(expectedTransplantDate && expectedTransplantDate <= today && transplanted === 0),
      };
    })
    .sort((a, b) => String(b.sowDate).localeCompare(String(a.sowDate)) || String(b.id).localeCompare(String(a.id)));
}

/**
 * Agrupa por cultivo y variedad las necesidades de una temporada.
 * Devuelve las listas de semillas, plántulas a producir y plantones a comprar.
 */
export function buildSeedLists(state, season) {
  const plantings = seasonPlantings(state, season);
  const seedMap = new Map();
  const selfMap = new Map();
  const boughtMap = new Map();
  const issueMap = new Map();

  const seedIssue = (crop, need, reason) => {
    let issue = issueMap.get(crop.id);
    if (!issue) {
      issue = { cropId: crop.id, cropName: crop.name, reasons: new Set(), varieties: new Set() };
      issueMap.set(crop.id, issue);
    }
    issue.reasons.add(reason);
    if (need.varietyName) issue.varieties.add(need.varietyName);
  };

  for (const planting of plantings) {
    const crop = getCrop(state, planting.cropId);
    if (!crop) continue;
    const need = seedNeeds(state, planting);
    const key = `${crop.id}::${need.varietyId || ''}`;
    const groupBase = {
      cropId: crop.id,
      cropName: crop.name,
      cropIcon: crop.icon,
      cropIconFile: crop.iconFile || '',
      cropColor: crop.color,
      family: crop.family,
      varietyId: need.varietyId,
      varietyName: need.varietyName,
    };

    if (need.startType === 'bought') {
      const entry = boughtMap.get(key) || { ...groupBase, plantsToOrder: 0, plantings: 0 };
      entry.plantsToOrder += need.plantsToOrder;
      entry.plantings += 1;
      boughtMap.set(key, entry);
      continue;
    }

    if (need.startType === 'self') {
      const entry = selfMap.get(key) || {
        ...groupBase,
        plantsNeeded: 0,
        plantsToStart: 0,
        traysToStart: 0,
        trayDataComplete: true,
        trayCells: need.trayCells,
        nurseryLossPct: need.nurseryLossPct,
        seedsToBuy: 0,
        grams: 0,
        seedDataComplete: true,
        plantings: 0,
      };
      entry.plantsNeeded += need.plantsNeeded;
      entry.plantsToStart += need.plantsToStart;
      entry.traysToStart += need.traysToStart || 0;
      entry.seedsToBuy += need.seedsToBuy;
      entry.plantings += 1;
      entry.trayCells = need.trayCells;
      entry.nurseryLossPct = need.nurseryLossPct;
      if (need.grams != null) entry.grams += need.grams;
      if (!need.trayDataComplete) {
        entry.trayDataComplete = false;
        seedIssue(crop, need, 'falta el tamaño de bandeja');
      }
      if (!need.seedDataComplete) entry.seedDataComplete = false;
      selfMap.set(key, entry);
    }

    const seedEntry = seedMap.get(key) || {
      ...groupBase,
      seedsToBuy: 0,
      seedsBase: 0,
      grams: 0,
      plantings: 0,
      direct: 0,
      self: 0,
      seedDataComplete: true,
    };
    seedEntry.seedsToBuy += need.seedsToBuy;
    seedEntry.seedsBase += need.seedsBase;
    seedEntry.plantings += 1;
    if (need.startType === 'self') seedEntry.self += 1;
    else seedEntry.direct += 1;
    if (need.grams == null) {
      seedEntry.seedDataComplete = false;
      seedIssue(crop, need, 'faltan semillas por gramo');
    } else {
      seedEntry.grams += need.grams;
    }
    seedMap.set(key, seedEntry);
  }

  const sortGroups = (groups) => groups.sort((a, b) => (
    String(a.cropName).localeCompare(String(b.cropName), 'es')
    || String(a.varietyName).localeCompare(String(b.varietyName), 'es')
  ));
  const seeds = sortGroups([...seedMap.values()]);
  const self = sortGroups([...selfMap.values()]);
  const bought = sortGroups([...boughtMap.values()]);
  const issues = [...issueMap.values()]
    .map((issue) => ({ ...issue, reasons: [...issue.reasons], varieties: [...issue.varieties] }))
    .sort((a, b) => String(a.cropName).localeCompare(String(b.cropName), 'es'));

  return {
    plantings: plantings.length,
    seeds,
    self,
    bought,
    issues,
    totals: {
      seedGrams: sum(seeds.filter((group) => group.seedDataComplete).map((group) => group.grams)),
      seedCount: sum(seeds.map((group) => group.seedsToBuy)),
      selfPlants: sum(self.map((group) => group.plantsToStart)),
      selfTrays: sum(self.filter((group) => group.trayDataComplete).map((group) => group.traysToStart)),
      boughtPlants: sum(bought.map((group) => group.plantsToOrder)),
    },
  };
}

export function harvestUnit(unitId) {
  return HARVEST_UNITS.find((unit) => unit.id === unitId) || null;
}

export function harvestUnitLabel(unitId) {
  return harvestUnit(unitId) ? t(`harvests.unit.${unitId}`) : (unitId || '—');
}

export function harvestQualityLabel(quality) {
  const key = { Excelente: 'excellent', Buena: 'good', Regular: 'fair', Baja: 'poor' }[quality];
  return key ? t(`harvests.quality.${key}`) : quality;
}

export function harvestQuantityKg(harvest) {
  const unit = harvestUnit(harvest?.unit);
  if (!unit || unit.toKg == null) return null;
  const quantity = Math.max(0, Number(harvest?.quantity) || 0);
  return quantity * unit.toKg;
}

/**
 * Precio de venta aplicable a una cosecha.
 * En kg/g es €/kg; en el resto de unidades es €/unidad.
 * Si la cosecha no trae precio y es de peso, usa el precio orientativo del cultivo.
 */
export function harvestSalePrice(state, harvest) {
  const raw = harvest?.price;
  if (raw !== null && raw !== undefined && raw !== '') {
    const explicit = Number(raw);
    if (Number.isFinite(explicit)) return Math.max(0, explicit);
  }
  const unit = harvestUnit(harvest?.unit);
  if (!unit || unit.toKg == null) return 0;
  const planting = state.plantings.find((item) => item.id === harvest?.plantingId);
  const crop = planting ? getCrop(state, planting.cropId) : null;
  const fallback = Number(crop?.salePrice);
  return Number.isFinite(fallback) ? Math.max(0, fallback) : 0;
}

export function harvestIncome(state, harvest) {
  const price = harvestSalePrice(state, harvest);
  if (price <= 0) return 0;
  const unit = harvestUnit(harvest?.unit);
  if (unit?.toKg != null) return (harvestQuantityKg(harvest) || 0) * price;
  return Math.max(0, Number(harvest?.quantity) || 0) * price;
}

export function plantingHarvestTotals(state, plantingId, excludeId = null) {
  const records = (state.harvests || []).filter((harvest) => (
    harvest.plantingId === plantingId && harvest.id !== excludeId
  ));
  const totals = {
    kg: 0,
    workMinutes: 0,
    count: records.length,
    units: {},
  };
  for (const record of records) {
    const kg = harvestQuantityKg(record);
    if (kg != null) totals.kg += kg;
    totals.workMinutes += Math.max(0, Number(record.workMinutes) || 0);
    const unit = harvestUnit(record.unit) ? record.unit : 'kg';
    totals.units[unit] = (totals.units[unit] || 0) + Math.max(0, Number(record.quantity) || 0);
  }
  return totals;
}

/**
 * Construye el informe de cosechas de una temporada o de todo el historial.
 * - season: año concreto o null para todas las temporadas.
 * - query: texto libre para buscar por cultivo, variedad, bancal, notas o calidad.
 */
export function harvestSeason(record) {
  const year = Number(String(record?.date || '').slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

export function fruitHarvestReport(state, { season = null } = {}) {
  const fruitById = new Map((state?.fruitTrees || []).map((fruit) => [fruit.id, fruit]));
  const records = (state?.fruitHarvests || [])
    .filter((harvest) => harvest && fruitById.has(harvest.fruitId))
    .map((harvest) => {
      const fruit = fruitById.get(harvest.fruitId);
      const info = fruitSpeciesInfo(fruit);
      return {
        ...harvest,
        year: harvestSeason(harvest),
        fruit,
        fruitName: fruitLabel(fruit),
        speciesName: info.name,
      };
    })
    .filter((harvest) => season === null || season === undefined || harvest.year === Number(season))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))
      || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      || String(b.id).localeCompare(String(a.id)));
  return {
    records,
    totals: {
      count: records.length,
      kg: records.reduce((total, record) => total + Math.max(0, Number(record.kg) || 0), 0),
    },
  };
}

export function fruitHistory(state, fruitId, { year = null, type = 'all' } = {}) {
  const fruit = (state?.fruitTrees || []).find((item) => item.id === fruitId);
  if (!fruit) return null;
  const events = [];

  for (const task of state.manualTasks || []) {
    if (task.fruitId !== fruit.id) continue;
    events.push({
      key: `task:${task.id}`,
      id: task.id,
      type: 'task',
      date: String(task.dueDate || ''),
      createdAt: String(task.createdAt || ''),
      title: task.title || '',
      notes: task.notes || '',
      done: Boolean(task.done),
      doneAt: task.doneAt || null,
      recurrence: task.recurrence || 'none',
    });
  }

  for (const harvest of state.fruitHarvests || []) {
    if (harvest.fruitId !== fruit.id) continue;
    events.push({
      key: `harvest:${harvest.id}`,
      id: harvest.id,
      type: 'harvest',
      date: String(harvest.date || ''),
      createdAt: String(harvest.createdAt || ''),
      kg: Math.max(0, Number(harvest.kg) || 0),
      quality: harvest.quality || '',
      notes: harvest.notes || '',
    });
  }

  for (const irrigation of state.irrigations || []) {
    if (irrigation.fruitId !== fruit.id) continue;
    events.push({
      key: `irrigation:${irrigation.id}`,
      id: irrigation.id,
      type: 'irrigation',
      date: String(irrigation.date || ''),
      createdAt: String(irrigation.createdAt || ''),
      minutes: Math.max(0, Number(irrigation.minutes) || 0),
      liters: Math.max(0, Number(irrigation.liters) || 0),
      method: irrigation.method || 'otherMethod',
      source: irrigation.source || '',
      notes: irrigation.notes || '',
    });
  }

  for (const note of state.notes || []) {
    if (note.fruitId !== fruit.id) continue;
    events.push({
      key: `note:${note.id}`,
      id: note.id,
      type: 'note',
      date: String(note.date || ''),
      createdAt: String(note.createdAt || ''),
      title: note.title || '',
      notes: note.text || '',
      photo: note.photo || '',
      photoId: note.photoId || '',
    });
  }

  for (const observation of state.scouting || []) {
    if (observation.fruitId !== fruit.id) continue;
    const photos = Array.isArray(observation.photos) ? observation.photos.filter(Boolean) : [];
    const photoIds = Array.isArray(observation.photoIds) ? observation.photoIds.filter(Boolean) : [];
    events.push({
      key: `scouting:${observation.id}`,
      id: observation.id,
      type: 'scouting',
      date: String(observation.date || ''),
      createdAt: String(observation.createdAt || observation.updatedAt || ''),
      title: observation.name || '',
      unidentified: Boolean(observation.unidentified) || !observation.name,
      obsType: observation.type || 'otherObservation',
      severity: observation.severity || 'low',
      status: observation.status || 'open',
      nextReview: observation.nextReview || '',
      notes: observation.notes || '',
      photos,
      photoIds,
    });
  }

  const allEvents = events.map((event) => ({ ...event, year: harvestSeason(event) }));
  const availableYears = [...new Set(allEvents
    .map((event) => event.year)
    .filter((value) => Number.isInteger(value) && value > 0))]
    .sort((a, b) => b - a);
  const selectedYear = year === null || year === undefined || year === 'all' ? null : Number(year);
  const filtered = allEvents
    .filter((event) => selectedYear === null || event.year === selectedYear)
    .filter((event) => type === 'all' || event.type === type)
    .sort((a, b) => String(b.date).localeCompare(String(a.date))
      || String(b.createdAt).localeCompare(String(a.createdAt))
      || String(a.type).localeCompare(String(b.type))
      || String(b.id).localeCompare(String(a.id)));

  const totals = {
    harvestKg: 0,
    harvestCount: 0,
    taskCount: 0,
    taskDone: 0,
    taskPending: 0,
    irrigationCount: 0,
    irrigationMinutes: 0,
    irrigationLiters: 0,
    noteCount: 0,
    notePhotoCount: 0,
    scoutingCount: 0,
    scoutingOpenCount: 0,
  };
  for (const event of filtered) {
    if (event.type === 'harvest') {
      totals.harvestKg += event.kg;
      totals.harvestCount += 1;
    } else if (event.type === 'task') {
      totals.taskCount += 1;
      if (event.done) totals.taskDone += 1;
      else totals.taskPending += 1;
    } else if (event.type === 'irrigation') {
      totals.irrigationCount += 1;
      totals.irrigationMinutes += event.minutes;
      totals.irrigationLiters += event.liters;
    } else if (event.type === 'note') {
      totals.noteCount += 1;
      if (event.photo || event.photoId) totals.notePhotoCount += 1;
    } else if (event.type === 'scouting') {
      totals.scoutingCount += 1;
      if (event.status !== 'resolved') totals.scoutingOpenCount += 1;
    }
  }

  return {
    fruit,
    events: filtered,
    totals,
    availableYears,
    totalEvents: allEvents.length,
  };
}

export function harvestReport(state, { season = null, query = '' } = {}) {
  const q = normalizeText(query);
  const records = [];
  const byPlantingMap = new Map();
  const byCropMap = new Map();
  const totals = {
    kg: 0,
    workMinutes: 0,
    count: 0,
    kgRecords: 0,
    otherUnitRecords: 0,
    units: {},
  };

  for (const record of state.harvests || []) {
    const planting = state.plantings.find((item) => item.id === record.plantingId);
    if (!planting) continue;
    const seasonYear = harvestSeason(record);
    if (season != null && seasonYear !== Number(season)) continue;
    const crop = getCrop(state, planting.cropId);
    if (!crop) continue;
    const variety = getVariety(state, planting.varietyId);
    const bed = getBed(state, record.bedId || planting.bedId);
    const parcel = bed ? getParcel(state, bed.parcelId) : null;
    const unitLabel = harvestUnitLabel(record.unit);
    const searchText = normalizeText([
      crop.name,
      crop.family,
      variety?.name || '',
      bed?.name || '',
      parcel?.name || '',
      record.quality || '',
      record.notes || '',
      record.date || '',
      unitLabel,
    ].join(' '));
    if (q && !searchText.includes(q)) continue;

    const kg = harvestQuantityKg(record);
    const enriched = {
      ...record,
      season: seasonYear,
      planting,
      crop,
      variety,
      bed,
      parcel,
      kg,
      unitLabel,
    };
    records.push(enriched);

    totals.count += 1;
    totals.workMinutes += Math.max(0, Number(record.workMinutes) || 0);
    const unit = harvestUnit(record.unit) ? record.unit : 'kg';
    totals.units[unit] = (totals.units[unit] || 0) + Math.max(0, Number(record.quantity) || 0);
    if (kg == null) {
      totals.otherUnitRecords += 1;
    } else {
      totals.kg += kg;
      totals.kgRecords += 1;
    }

    let plantingEntry = byPlantingMap.get(planting.id);
    if (!plantingEntry) {
      const currentBed = getBed(state, planting.bedId);
      plantingEntry = {
        planting,
        crop,
        variety,
        bed: currentBed,
        parcel: currentBed ? getParcel(state, currentBed.parcelId) : null,
        shape: plantingMetrics(state, planting),
        actualKg: 0,
        expectedKg: 0,
        percent: null,
        kgRecords: 0,
        records: 0,
        workMinutes: 0,
        units: {},
      };
      plantingEntry.expectedKg = plantingEntry.shape.yieldKg;
      byPlantingMap.set(planting.id, plantingEntry);
    }
    plantingEntry.records += 1;
    plantingEntry.workMinutes += Math.max(0, Number(record.workMinutes) || 0);
    plantingEntry.units[unit] = (plantingEntry.units[unit] || 0) + Math.max(0, Number(record.quantity) || 0);
    if (kg == null) {
      plantingEntry.kgRecords += 0;
    } else {
      plantingEntry.actualKg += kg;
      plantingEntry.kgRecords += 1;
    }

    let cropEntry = byCropMap.get(crop.id);
    if (!cropEntry) {
      cropEntry = {
        crop,
        actualKg: 0,
        kgRecords: 0,
        records: 0,
        workMinutes: 0,
        units: {},
      };
      byCropMap.set(crop.id, cropEntry);
    }
    cropEntry.records += 1;
    cropEntry.workMinutes += Math.max(0, Number(record.workMinutes) || 0);
    cropEntry.units[unit] = (cropEntry.units[unit] || 0) + Math.max(0, Number(record.quantity) || 0);
    if (kg != null) {
      cropEntry.actualKg += kg;
      cropEntry.kgRecords += 1;
    }
  }

  const byPlanting = [...byPlantingMap.values()].map((entry) => ({
    ...entry,
    percent: entry.expectedKg > 0 && entry.kgRecords > 0
      ? (entry.actualKg / entry.expectedKg) * 100
      : null,
  })).sort((a, b) => (
    b.actualKg - a.actualKg
    || String(a.crop.name).localeCompare(String(b.crop.name), 'es')
    || String(a.variety?.name || '').localeCompare(String(b.variety?.name || ''), 'es')
  ));
  const byCrop = [...byCropMap.values()]
    .sort((a, b) => b.actualKg - a.actualKg || String(a.crop.name).localeCompare(String(b.crop.name), 'es'));

  return {
    records: records.sort((a, b) => (
      String(b.date).localeCompare(String(a.date))
      || String(b.id).localeCompare(String(a.id))
    )),
    totals,
    byPlanting,
    byCrop,
  };
}

export function costCategoryLabel(categoryId) {
  const code = categoryId === 'other' ? 'otherCategory' : categoryId;
  return t(`costs.category.${COST_CATEGORY_LABELS[categoryId] ? code : 'otherCategory'}`);
}

/**
 * Resumen de mano de obra y costes de una temporada.
 * - El trabajo registrado en cosechas se valora con la tarifa general de Ajustes.
 * - Las labores tienen su propia tarifa horaria.
 * - Los costes sin siembra se agrupan como «General».
 */
export function costReport(state, season = state.settings?.season) {
  const activeSeason = Number(season) || Number(state.settings?.season) || new Date().getFullYear();
  const defaultRate = Math.max(0, Number(state.settings?.laborRate) || 0);
  const groups = new Map();

  const ensureGroup = (key, data = {}) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        cropId: data.cropId || null,
        name: data.name || 'General',
        icon: data.icon || '📦',
        color: data.color || '#8a8f86',
        laborMinutes: 0,
        laborCost: 0,
        inputCost: 0,
        totalCost: 0,
        harvestKg: 0,
        harvestMinutes: 0,
        harvestLaborCost: 0,
        explicitMinutes: 0,
        explicitLaborCost: 0,
        laborCount: 0,
        costCount: 0,
      };
      groups.set(key, group);
    }
    return group;
  };

  const groupForCrop = (crop) => ensureGroup(`crop:${crop.id}`, {
    cropId: crop.id,
    name: crop.name,
    icon: crop.icon || '🌱',
    color: crop.color || '#4f8a5b',
  });

  const groupForEntry = (entry) => {
    const planting = entry.plantingId
      ? state.plantings.find((item) => item.id === entry.plantingId)
      : null;
    const crop = (planting && getCrop(state, planting.cropId))
      || (entry.cropId && getCrop(state, entry.cropId))
      || null;
    if (crop) return groupForCrop(crop);
    if (entry.cropId || entry.cropName) {
      return ensureGroup(`crop:${entry.cropId || entry.cropName}`, {
        cropId: entry.cropId || null,
        name: entry.cropName || 'Cultivo',
        icon: '🌱',
        color: '#8a8f86',
      });
    }
    return ensureGroup('general', { name: 'General', icon: '📦', color: '#8a8f86' });
  };

  const harvest = harvestReport(state, { season: activeSeason });
  for (const entry of harvest.byCrop) {
    const group = groupForCrop(entry.crop);
    const minutes = Math.max(0, Number(entry.workMinutes) || 0);
    const cost = (minutes / 60) * defaultRate;
    group.harvestMinutes += minutes;
    group.harvestLaborCost += cost;
    group.laborMinutes += minutes;
    group.laborCost += cost;
    group.harvestKg += Math.max(0, Number(entry.actualKg) || 0);
  }

  const laborEntries = (state.labor || [])
    .filter((entry) => Number(entry.season) === activeSeason)
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)))
    .map((entry) => {
      const group = groupForEntry(entry);
      const minutes = Math.max(0, Number(entry.minutes) || 0);
      const rate = Math.max(0, Number(entry.hourlyRate) || defaultRate);
      const cost = (minutes / 60) * rate;
      group.explicitMinutes += minutes;
      group.explicitLaborCost += cost;
      group.laborMinutes += minutes;
      group.laborCost += cost;
      group.laborCount += 1;
      return { ...entry, cost, rate, groupKey: group.key, groupName: group.name };
    });

  const categories = new Map();
  const costEntries = (state.costs || [])
    .filter((entry) => Number(entry.season) === activeSeason)
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)))
    .map((entry) => {
      const group = groupForEntry(entry);
      const amount = Math.max(0, Number(entry.amount) || 0);
      const category = COST_CATEGORIES.some((item) => item.id === entry.category) ? entry.category : 'other';
      group.inputCost += amount;
      group.costCount += 1;
      let categoryEntry = categories.get(category);
      if (!categoryEntry) {
        categoryEntry = {
          id: category,
          label: costCategoryLabel(category),
          amount: 0,
          count: 0,
        };
        categories.set(category, categoryEntry);
      }
      categoryEntry.amount += amount;
      categoryEntry.count += 1;
      return { ...entry, category, groupKey: group.key, groupName: group.name };
    });

  const groupList = [...groups.values()]
    .map((group) => ({
      ...group,
      totalCost: group.laborCost + group.inputCost,
      hours: group.laborMinutes / 60,
      costPerKg: group.harvestKg > 0 ? (group.laborCost + group.inputCost) / group.harvestKg : null,
    }))
    .sort((a, b) => {
      if (a.key === 'general') return 1;
      if (b.key === 'general') return -1;
      return b.totalCost - a.totalCost || String(a.name).localeCompare(String(b.name), 'es');
    });

  const totals = {
    harvestMinutes: harvest.totals.workMinutes,
    harvestLaborCost: (harvest.totals.workMinutes / 60) * defaultRate,
    explicitMinutes: laborEntries.reduce((total, entry) => total + Math.max(0, Number(entry.minutes) || 0), 0),
    explicitLaborCost: laborEntries.reduce((total, entry) => total + entry.cost, 0),
    laborMinutes: 0,
    laborCost: 0,
    inputCost: 0,
    totalCost: 0,
    harvestKg: harvest.totals.kg,
    costPerKg: null,
  };
  totals.laborMinutes = totals.harvestMinutes + totals.explicitMinutes;
  totals.laborCost = totals.harvestLaborCost + totals.explicitLaborCost;
  totals.inputCost = costEntries.reduce((total, entry) => total + Math.max(0, Number(entry.amount) || 0), 0);
  totals.totalCost = totals.laborCost + totals.inputCost;
  totals.costPerKg = totals.harvestKg > 0 ? totals.totalCost / totals.harvestKg : null;

  return {
    season: activeSeason,
    defaultRate,
    harvestWork: {
      minutes: harvest.totals.workMinutes,
      cost: (harvest.totals.workMinutes / 60) * defaultRate,
      count: harvest.totals.count,
      kg: harvest.totals.kg,
    },
    totals,
    groups: groupList,
    categories: [...categories.values()].sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label, 'es')),
    laborEntries,
    costEntries,
  };
}

/**
 * Ingresos, costes y margen bruto de una temporada.
 * - Los costes generales (sin siembra ni cultivo) se incluyen en el total,
 *   pero no se reparten entre bancales ni cultivos.
 * - Si un cultivo tiene ventas importadas en la temporada, se usan esas ventas
 *   como ingreso y no se suma el valor estimado de sus cosechas. Si no hay
 *   ventas del cultivo, se usa el valor de sus cosechas. Los kilos cosechados
 *   son siempre la producción física; las ventas no se añaden a esos kilos.
 * - El margen bruto es el ingreso resultante menos los costes registrados.
 */
export function profitReport(state, season = state.settings?.season) {
  const activeSeason = Number(season) || Number(state.settings?.season) || new Date().getFullYear();
  const cost = costReport(state, activeSeason);
  const harvest = harvestReport(state, { season: activeSeason });
  const sales = salesReport(state, activeSeason);
  const defaultRate = cost.defaultRate;
  const plantingMap = new Map();
  const bedMap = new Map();
  const cropRevenue = new Map();
  const salesRevenueByCrop = new Map();

  for (const entry of sales.byCrop) {
    if (!entry.cropId || !(entry.revenue > 0)) continue;
    salesRevenueByCrop.set(entry.cropId, (salesRevenueByCrop.get(entry.cropId) || 0) + entry.revenue);
    cropRevenue.set(entry.cropId, (cropRevenue.get(entry.cropId) || 0) + entry.revenue);
  }

  // Valor estimado de cada cosecha y peso para repartir las ventas reales
  // entre los bancales y siembras que produjeron ese cultivo.
  const harvestWeightByCrop = new Map();
  const harvestCountByCrop = new Map();
  const harvestRows = harvest.records.map((record) => {
    const estimatedIncome = harvestIncome(state, record);
    const cropId = record.crop.id;
    const weight = estimatedIncome > 0
      ? estimatedIncome
      : (Math.max(0, Number(record.kg) || 0) || Math.max(0, Number(record.quantity) || 0));
    harvestWeightByCrop.set(cropId, (harvestWeightByCrop.get(cropId) || 0) + weight);
    harvestCountByCrop.set(cropId, (harvestCountByCrop.get(cropId) || 0) + 1);
    return { record, estimatedIncome, weight };
  });

  let revenueFromHarvests = 0;
  let replacedHarvestValue = 0;
  for (const row of harvestRows) {
    const cropId = row.record.crop.id;
    if (salesRevenueByCrop.has(cropId)) {
      replacedHarvestValue += row.estimatedIncome;
      continue;
    }
    revenueFromHarvests += row.estimatedIncome;
    cropRevenue.set(cropId, (cropRevenue.get(cropId) || 0) + row.estimatedIncome);
  }
  for (const row of harvestRows) {
    const cropId = row.record.crop.id;
    const cropSales = salesRevenueByCrop.get(cropId);
    if (cropSales == null) {
      row.revenue = row.estimatedIncome;
      continue;
    }
    const totalWeight = harvestWeightByCrop.get(cropId) || 0;
    const count = harvestCountByCrop.get(cropId) || 0;
    row.revenue = totalWeight > 0
      ? cropSales * (row.weight / totalWeight)
      : (count > 0 ? cropSales / count : 0);
  }
  const revenue = sales.revenue + revenueFromHarvests;

  for (const planting of seasonPlantings(state, activeSeason)) {
    const crop = getCrop(state, planting.cropId);
    const bed = getBed(state, planting.bedId);
    const parcel = bed ? getParcel(state, bed.parcelId) : null;
    plantingMap.set(planting.id, {
      planting,
      crop,
      bed,
      parcel,
      label: plantingLabel(state, planting),
      revenue: 0,
      harvestKg: 0,
      workMinutes: 0,
      harvestLaborCost: 0,
      explicitLaborCost: 0,
      inputCost: 0,
      totalCost: 0,
      margin: 0,
      marginPct: null,
    });
  }

  for (const { record, revenue: recordRevenue } of harvestRows) {
    let entry = plantingMap.get(record.planting.id);
    if (!entry) {
      const bed = getBed(state, record.planting.bedId);
      const parcel = bed ? getParcel(state, bed.parcelId) : null;
      entry = {
        planting: record.planting,
        crop: record.crop,
        bed,
        parcel,
        label: plantingLabel(state, record.planting),
        revenue: 0,
        harvestKg: 0,
        workMinutes: 0,
        harvestLaborCost: 0,
        explicitLaborCost: 0,
        inputCost: 0,
        totalCost: 0,
        margin: 0,
        marginPct: null,
      };
      plantingMap.set(record.planting.id, entry);
    }
    entry.revenue += recordRevenue;
    entry.harvestKg += Math.max(0, Number(record.kg) || 0);
    entry.workMinutes += Math.max(0, Number(record.workMinutes) || 0);
  }

  for (const entry of plantingMap.values()) {
    entry.harvestLaborCost = (entry.workMinutes / 60) * defaultRate;
  }
  for (const entry of cost.laborEntries) {
    if (!entry.plantingId) continue;
    const target = plantingMap.get(entry.plantingId);
    if (target) target.explicitLaborCost += Math.max(0, Number(entry.cost) || 0);
  }
  for (const entry of cost.costEntries) {
    if (!entry.plantingId) continue;
    const target = plantingMap.get(entry.plantingId);
    if (target) target.inputCost += Math.max(0, Number(entry.amount) || 0);
  }

  const byPlanting = [...plantingMap.values()].map((entry) => {
    const totalCost = entry.harvestLaborCost + entry.explicitLaborCost + entry.inputCost;
    const margin = entry.revenue - totalCost;
    return {
      ...entry,
      totalCost,
      margin,
      marginPct: entry.revenue > 0 ? (margin / entry.revenue) * 100 : null,
    };
  });
  const ensureBedEntry = (bed, parcel) => {
    if (!bed) return null;
    let bedEntry = bedMap.get(bed.id);
    if (!bedEntry) {
      bedEntry = {
        bed,
        parcel,
        revenue: 0,
        harvestKg: 0,
        totalCost: 0,
        margin: 0,
        marginPct: null,
        plantings: 0,
      };
      bedMap.set(bed.id, bedEntry);
    }
    return bedEntry;
  };
  // Los ingresos, kilos y minutos de cosecha se imputan al bancal donde se
  // recogieron. Los costes de la siembra siguen su ubicación actual.
  for (const { record, revenue: recordRevenue } of harvestRows) {
    const bedEntry = ensureBedEntry(record.bed, record.parcel);
    if (!bedEntry) continue;
    bedEntry.revenue += recordRevenue;
    bedEntry.harvestKg += Math.max(0, Number(record.kg) || 0);
    bedEntry.totalCost += (Math.max(0, Number(record.workMinutes) || 0) / 60) * defaultRate;
  }
  for (const entry of byPlanting) {
    if (!entry.bed) continue;
    const bedEntry = ensureBedEntry(entry.bed, entry.parcel);
    if (!bedEntry) continue;
    bedEntry.plantings += 1;
    bedEntry.totalCost += entry.explicitLaborCost + entry.inputCost;
  }
  const byBed = [...bedMap.values()].map((entry) => ({
    ...entry,
    margin: entry.revenue - entry.totalCost,
    marginPct: entry.revenue > 0 ? ((entry.revenue - entry.totalCost) / entry.revenue) * 100 : null,
  })).sort((a, b) => (
    String(a.parcel?.name || '').localeCompare(String(b.parcel?.name || ''), 'es')
    || String(a.bed.name).localeCompare(String(b.bed.name), 'es')
  ));

  const byCrop = cost.groups
    .filter((group) => group.key !== 'general')
    .map((group) => {
      const cropRevenueValue = cropRevenue.get(group.cropId) || 0;
      const margin = cropRevenueValue - group.totalCost;
      return {
        ...group,
        revenue: cropRevenueValue,
        margin,
        marginPct: cropRevenueValue > 0 ? (margin / cropRevenueValue) * 100 : null,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.totalCost - a.totalCost || String(a.name).localeCompare(String(b.name), 'es'));
  for (const saleCrop of sales.byCrop) {
    if (!saleCrop.cropId || byCrop.some((entry) => entry.cropId === saleCrop.cropId)) continue;
    const crop = saleCrop.crop;
    if (!crop) continue;
    byCrop.push({
      key: `crop:${crop.id}`,
      cropId: crop.id,
      name: crop.name,
      icon: crop.icon || '🌱',
      color: crop.color || '#4f8a5b',
      laborMinutes: 0,
      laborCost: 0,
      inputCost: 0,
      totalCost: 0,
      harvestKg: 0,
      harvestMinutes: 0,
      harvestLaborCost: 0,
      explicitMinutes: 0,
      explicitLaborCost: 0,
      laborCount: 0,
      costCount: 0,
      revenue: saleCrop.revenue,
      margin: saleCrop.revenue,
      marginPct: 100,
    });
  }
  byCrop.sort((a, b) => b.revenue - a.revenue || b.totalCost - a.totalCost || String(a.name).localeCompare(String(b.name), 'es'));

  const generalGroup = cost.groups.find((group) => group.key === 'general');
  const allocatedCost = byBed.reduce((total, entry) => total + entry.totalCost, 0);
  const totalCost = cost.totals.totalCost;
  const totalMargin = revenue - totalCost;
  return {
    season: activeSeason,
    revenue,
    revenueFromSales: sales.revenue,
    revenueFromHarvests,
    harvestValueReplaced: replacedHarvestValue,
    totalCost,
    margin: totalMargin,
    marginPct: revenue > 0 ? (totalMargin / revenue) * 100 : null,
    harvestKg: harvest.totals.kg,
    costPerKg: harvest.totals.kg > 0 ? totalCost / harvest.totals.kg : null,
    byCrop,
    byBed,
    byPlanting,
    generalCost: generalGroup ? generalGroup.totalCost : 0,
    unallocatedCost: Math.max(0, totalCost - allocatedCost),
    costReport: cost,
    harvestReport: harvest,
    sales,
  };
}

export function seasonComparison(state) {
  const years = new Set([Number(state.settings?.season) || new Date().getFullYear()]);
  for (const planting of state.plantings || []) {
    if (Number(planting.season)) years.add(Number(planting.season));
  }
  for (const record of [...(state.harvests || []), ...(state.sales || []), ...(state.costs || []), ...(state.labor || [])]) {
    const year = Number(String(record.date || '').slice(0, 4));
    if (year) years.add(year);
  }
  return [...years].sort((a, b) => b - a).map((season) => {
    const report = profitReport(state, season);
    const tasks = allTasks(state, season).filter((task) => task.auto || String(task.dueDate || '').slice(0, 4) === String(season));
    return {
      season,
      revenue: report.revenue,
      totalCost: report.totalCost,
      margin: report.margin,
      harvestKg: report.harvestKg,
      tasksTotal: tasks.length,
      tasksDone: tasks.filter((task) => task.done).length,
    };
  });
}

export function seasonPlanVsActual(state, season) {
  const activeSeason = Number(season) || Number(state.settings?.season);
  const report = profitReport(state, activeSeason);
  const plantings = seasonPlantings(state, activeSeason);
  let plannedYieldKg = 0;
  let plannedRevenue = 0;
  for (const planting of plantings) {
    const metrics = plantingMetrics(state, planting);
    plannedYieldKg += metrics.yieldKg;
    plannedRevenue += metrics.yieldKg * Math.max(0, Number(getCrop(state, planting.cropId)?.salePrice) || 0);
  }
  const tasks = allTasks(state, activeSeason)
    .filter((task) => task.auto || String(task.dueDate || '').slice(0, 4) === String(activeSeason));
  const plannedMinutes = tasks.reduce((total, task) => {
    const saved = state.taskWorkload?.[task.id];
    if (saved) return total + Math.max(0, Number(saved.minutes) || 0);
    const configured = Number(state.taskDefaults?.[task.kind]);
    return total + (Number.isFinite(configured) ? Math.max(0, configured) : DEFAULT_TASK_MINUTES[task.kind] ?? 30);
  }, 0);
  return {
    season: activeSeason,
    yieldKg: { planned: plannedYieldKg, actual: report.harvestKg },
    revenue: { planned: plannedRevenue, actual: report.revenue },
    tasks: { planned: tasks.length, actual: tasks.filter((task) => task.done).length },
    hours: { planned: plannedMinutes / 60, actual: report.costReport.totals.laborMinutes / 60 },
    totalCost: report.totalCost,
  };
}

export function rotationCycleStart(planting) {
  if (getStartType(planting) === 'self' && planting.transplantDate) return planting.transplantDate;
  return planting.sowDate || planting.transplantDate || '';
}

function rotationCycleEnd(planting) {
  return planting.harvestEnd || planting.harvestStart || rotationCycleStart(planting) || '';
}

/**
 * Siembras de una temporada ordenadas por el inicio real de su ciclo en el
 * bancal. Las creadas más tarde no se intercalan con las ya planificadas para
 * una fecha anterior.
 */
export function rotationPlantings(state, season, bedId = null) {
  return seasonPlantings(state, season)
    .filter((planting) => !bedId || planting.bedId === bedId)
    .sort((a, b) => (
      String(rotationCycleStart(a)).localeCompare(String(rotationCycleStart(b)))
      || String(a.sowDate).localeCompare(String(b.sowDate))
      || String(a.id).localeCompare(String(b.id))
    ));
}

/**
 * Una repetición de familia se calcula con ciclos reales, no con la etiqueta
 * de temporada. Solo cuenta un ciclo anterior que ya hubiera terminado antes
 * de la nueva siembra: dos copias de la misma siembra, o dos cultivos que
 * comparten fechas en la misma cama, no son una repetición.
 */
export function rotationConflict(state, planting) {
  const crop = getCrop(state, planting.cropId);
  if (!crop || !planting.bedId) return null;
  const minYears = Math.max(1, Number(state.settings?.rotationYears) || 3);
  const start = rotationCycleStart(planting);
  const newYear = Number(String(start).slice(0, 4));
  if (!start || !Number.isInteger(newYear)) return null;
  const prior = state.plantings
    .filter((candidate) => candidate.id !== planting.id)
    .filter((candidate) => candidate.bedId === planting.bedId)
    .filter((candidate) => getCrop(state, candidate.cropId)?.family === crop.family)
    .filter((candidate) => {
      const candidateStart = rotationCycleStart(candidate);
      if (!candidateStart || candidateStart === start) return false;
      const candidateEnd = rotationCycleEnd(candidate);
      return candidateEnd && candidateEnd <= start;
    })
    .sort((a, b) => (
      String(rotationCycleStart(b)).localeCompare(String(rotationCycleStart(a)))
      || Number(b.season) - Number(a.season)
    ))[0];
  if (!prior) return null;
  const priorDate = rotationCycleStart(prior);
  const priorYear = Number(String(priorDate).slice(0, 4));
  const gapYears = newYear - priorYear;
  if (!Number.isInteger(priorYear) || gapYears >= minYears) return null;
  return {
    prior,
    priorCrop: getCrop(state, prior.cropId),
    priorDate,
    priorYear,
    gapYears,
    family: crop.family,
  };
}

export function allTasks(state, season) {
  const tasks = [];
  for (const planting of seasonPlantings(state, season)) {
    const crop = getCrop(state, planting.cropId);
    if (!crop) continue;
    const base = {
      auto: true,
      plantingId: planting.id,
      cropId: planting.cropId,
      bedId: planting.bedId,
      cropName: crop.name,
      cropIcon: crop.icon,
      cropIconFile: crop.iconFile || '',
      cropColor: crop.color,
      family: crop.family,
    };
    const addAuto = (kind, title, dueDate) => {
      if (!dueDate) return;
      const id = autoTaskId(kind, planting.id);
      const progress = state.taskProgress?.[id] || {};
      tasks.push({
        ...base,
        id,
        kind,
        title,
        dueDate: progress.dueDate || dueDate,
        done: Boolean(progress.done),
        doneAt: progress.doneAt || null,
        notes: '',
      });
    };

    const startType = getStartType(planting);
    if (startType === 'self') {
      addAuto('sow', `${t('tasks.auto.sowNursery')} · ${crop.name}`, planting.sowDate);
      addAuto('transplant', `${t('tasks.auto.transplant')} · ${crop.name}`, planting.transplantDate);
    } else if (startType === 'bought') {
      addAuto('planting', `${t('tasks.auto.planting')} · ${crop.name}`, planting.sowDate);
    } else {
      addAuto('sow', `${t('tasks.auto.directSow')} · ${crop.name}`, planting.sowDate);
    }
    addAuto('harvest', `${t('tasks.auto.harvest')} · ${crop.name}`, planting.harvestStart);
    if (Number(planting.harvestDays) > 0) {
      addAuto('harvest-end', `${t('tasks.auto.endHarvest')} · ${crop.name}`, planting.harvestEnd);
    }

    for (const itineraryId of planting.itineraryIds || []) {
      const itinerary = getItinerary(state, itineraryId);
      if (!itinerary) continue;
      for (const template of itinerary.tasks || []) {
        const dueDate = itineraryTaskDueDate(planting, template);
        if (!dueDate) continue;
        const id = autoItineraryTaskId(itinerary.id, template.id, planting.id);
        const progress = state.taskProgress?.[id] || {};
        tasks.push({
          ...base,
          id,
          kind: 'itinerary',
          title: `${template.title} · ${crop.name}`,
          dueDate: progress.dueDate || dueDate,
          done: Boolean(progress.done),
          doneAt: progress.doneAt || null,
          notes: template.notes || '',
          itineraryId: itinerary.id,
          itineraryName: itinerary.name,
          itineraryTaskId: template.id,
        });
      }
    }
  }

  for (const task of state.manualTasks || []) {
    const fruit = task.fruitId ? (state.fruitTrees || []).find((item) => item.id === task.fruitId) : null;
    const fruitInfo = fruit ? fruitSpeciesInfo(fruit) : null;
    tasks.push({
      id: task.id,
      kind: 'tarea',
      title: task.title,
      dueDate: task.dueDate,
      done: Boolean(task.done),
      doneAt: task.doneAt || null,
      notes: task.notes || '',
      auto: false,
      manual: true,
      recurrence: task.recurrence || 'none',
      repeatUntil: task.repeatUntil || null,
      seriesId: task.seriesId || null,
      fruitId: fruit ? fruit.id : null,
      fruitName: fruit ? fruitLabel(fruit) : '',
      fruitIcon: fruitInfo?.icon || '',
      fruitColor: fruitInfo?.color || '',
    });
  }

  return tasks.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)) || String(a.title).localeCompare(String(b.title)));
}

export function taskStatus(task, today = todayISO()) {
  if (task.done) return 'done';
  if (String(task.dueDate) < today) return 'overdue';
  if (String(task.dueDate) === today) return 'today';
  const diff = (new Date(`${task.dueDate}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000;
  return diff <= 7 ? 'week' : 'later';
}

export function eventsBetween(state, startISO, endISO) {
  const events = [];
  for (const planting of state.plantings) {
    const crop = getCrop(state, planting.cropId);
    if (!crop) continue;
    const bed = getBed(state, planting.bedId);
    const base = {
      plantingId: planting.id,
      cropId: crop.id,
      bedId: planting.bedId,
      cropName: crop.name,
      cropIcon: crop.icon,
      cropIconFile: crop.iconFile || '',
      cropColor: crop.color,
      family: crop.family,
      varietyName: getVariety(state, planting.varietyId)?.name || '',
      bedName: bed?.name || t('common.noBed'),
    };
    const add = (date, type, label, kind) => {
      if (!date || date < startISO || date > endISO) return;
      events.push({
        ...base,
        id: `${type}:${kind}:${planting.id}`,
        date,
        type,
        label,
        kind,
      });
    };
    const startType = getStartType(planting);
    if (planting.sowDate) {
      if (startType === 'self') add(planting.sowDate, 'semillero', t('tasks.event.nursery'), 'sow');
      else if (startType === 'bought') add(planting.sowDate, 'plantacion', t('tasks.event.planting'), 'planting');
      else add(planting.sowDate, 'siembra', t('tasks.event.sowing'), 'sow');
    }
    if (startType === 'self' && planting.transplantDate) add(planting.transplantDate, 'trasplante', t('tasks.event.transplant'), 'transplant');
    if (planting.harvestStart) add(planting.harvestStart, 'cosecha', t('tasks.event.harvestStart'), 'harvest-start');
    if (planting.harvestEnd && Number(planting.harvestDays) > 0) {
      add(planting.harvestEnd, 'cosecha', t('tasks.event.harvestEnd'), 'harvest-end');
    }

    for (const itineraryId of planting.itineraryIds || []) {
      const itinerary = getItinerary(state, itineraryId);
      if (!itinerary) continue;
      for (const template of itinerary.tasks || []) {
        const date = itineraryTaskDueDate(planting, template);
        if (!date || date < startISO || date > endISO) continue;
        const id = autoItineraryTaskId(itinerary.id, template.id, planting.id);
        const progress = state.taskProgress?.[id] || {};
        events.push({
          ...base,
          id,
          date,
          type: 'tarea',
          label: t('tasks.event.task'),
          kind: 'itinerary',
          title: `${template.title} · ${crop.name}`,
          notes: template.notes || '',
          done: Boolean(progress.done),
          itineraryId: itinerary.id,
          itineraryName: itinerary.name,
          itineraryTaskId: template.id,
        });
      }
    }
  }

  for (const task of state.manualTasks || []) {
    if (!task.dueDate || task.dueDate < startISO || task.dueDate > endISO) continue;
    events.push({
      id: `task:${task.id}`,
      date: task.dueDate,
      type: 'tarea',
      label: t('tasks.event.task'),
      kind: 'task',
      title: task.title,
      notes: task.notes || '',
      manualTaskId: task.id,
      done: Boolean(task.done),
      cropName: '',
      bedName: '',
    });
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
}

export function harvestsOnDate(state, dateISO) {
  return state.plantings.filter((planting) => {
    if (!planting.harvestStart) return false;
    const end = planting.harvestEnd || planting.harvestStart;
    return planting.harvestStart <= dateISO && end >= dateISO;
  });
}

export function familySummary(state, season) {
  const map = new Map();
  for (const planting of seasonPlantings(state, season)) {
    const crop = getCrop(state, planting.cropId);
    if (!crop) continue;
    const family = crop.family || 'Otras';
    const metrics = plantingMetrics(state, planting);
    const entry = map.get(family) || { family, areaM2: 0, count: 0 };
    entry.areaM2 += metrics.areaM2;
    entry.count += 1;
    map.set(family, entry);
  }
  return [...map.values()].sort((a, b) => b.areaM2 - a.areaM2);
}

export function seasonSummary(state, season) {
  const plantings = seasonPlantings(state, season);
  const tasks = allTasks(state, season);
  const today = todayISO();
  const pendingTasks = tasks.filter((task) => !task.done);
  const totalBedArea = sum(state.beds.map((bed) => (Number(bed.lengthM) || 0) * (Number(bed.widthM) || 0)));
  const plannedArea = sum(plantings.map((planting) => plantingMetrics(state, planting).areaM2));
  const rotationAlerts = plantings
    .map((planting) => ({ planting, conflict: rotationConflict(state, planting) }))
    .filter((entry) => entry.conflict);
  return {
    plantings,
    tasks,
    pendingTasks,
    overdueTasks: pendingTasks.filter((task) => String(task.dueDate) < today),
    todayTasks: pendingTasks.filter((task) => String(task.dueDate) === today),
    weekTasks: pendingTasks.filter((task) => task.dueDate >= today && task.dueDate <= addDays(today, 7)),
    totalBedArea,
    plannedArea,
    rotationAlerts,
    families: familySummary(state, season),
    uniqueCrops: new Set(plantings.map((planting) => planting.cropId)).size,
    uniqueVarieties: new Set(plantings.map((planting) => planting.varietyId).filter(Boolean)).size,
  };
}
