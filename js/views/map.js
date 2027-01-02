import {
  APP_VERSION,
  MAP_BOARD_MIN_HEIGHT,
  MAP_BOARD_WIDTH,
  MAP_CARD_WIDTH,
  MAP_ROW_HEIGHT,
} from '../constants.js';
import { t, tc, tn } from '../i18n.js';
import { hydraulicMapHtml } from './hydraulics.js';
import {
  allTasks,
  bedCoverKindLabel,
  bedCoversForSeason,
  compareParcelMapPosition,
  fruitLabel,
  fruitSpeciesInfo,
  getCrop,
  getFruitProfile,
  getParcel,
  getVariety,
  rotationConflict,
  seasonPlantings,
  sunExposureLabel,
  taskStatus,
} from '../model.js';
import {
  addDays,
  cropIconContent,
  esc,
  formatDate,
  formatLongDate,
  formatNumber,
  icon,
  todayISO,
} from '../utils.js';

function plantingChip(state, planting, selectedPlantingId = '') {
  const crop = getCrop(state, planting.cropId);
  if (!crop) return '';
  const variety = getVariety(state, planting.varietyId);
  const label = [crop.name, variety?.name].filter(Boolean).join(' · ');
  return `
    <button type="button"
      class="map-planting ${planting.id === selectedPlantingId ? 'is-selected' : ''}"
      data-id="${esc(planting.id)}"
      data-map-drag-planting
      title="${esc(t('map.chipTitle'))}"
      style="--crop-color:${esc(crop.color || '#4f8a5b')}">
      <span class="map-planting-grip" aria-hidden="true">${icon('grip', 11)}</span>
    <span class="map-planting-icon" aria-hidden="true">${cropIconContent(crop, 16)}</span>
      <span class="map-planting-name">${esc(label)}</span>
    </button>
  `;
}

function readMapMode() {
  try {
    const stored = JSON.parse(localStorage.getItem('surco.map.prefs.v1') || 'null');
    if (stored?.mode === 'plan') return 'plan';
    if (stored?.mode === 'real') return 'real';
    if (stored?.mode === 'beds') return 'beds';
    if (stored?.mode === 'fruits') return 'fruits';
    if (stored?.mode === 'hydraulic') return 'hydraulic';
    return 'cards';
  } catch {
    return 'cards';
  }
}

function fruitChipHtml(fruit) {
  const info = fruitSpeciesInfo(fruit);
  const profile = getFruitProfile(fruit.speciesId);
  const count = Math.max(0, Number(fruit.count) || 0);
  const title = fruitLabel(fruit);
  const variety = String(fruit.variety || '').trim();
  const speciesVariety = [info.name, variety].filter(Boolean).join(' · ');
  return `
    <div class="map-fruit-row">
      <button type="button" class="map-fruit" data-action="edit-fruit" data-id="${esc(fruit.id)}"
        style="--fruit-color:${esc(info.color)}" title="${esc(t('fruits.mapChipTitle', { name: title }))}">
        <span class="map-fruit-emoji" aria-hidden="true">${esc(info.icon)}</span>
        <span class="map-fruit-copy">
          <strong>${esc(title)}</strong>
          <small>${title !== speciesVariety ? `${esc(speciesVariety)} · ` : ''}${esc(tc('units.tree', count))}</small>
        </span>
      </button>
      ${profile ? `<button type="button" class="map-fruit-info" data-action="open-fruit-profile" data-species-id="${esc(profile.id)}" title="${esc(t('catalog.fruit.viewProfileAria', { name: profile.name }))}" aria-label="${esc(t('catalog.fruit.viewProfileAria', { name: profile.name }))}">${icon('book', 15)}</button>` : ''}
    </div>
  `;
}

function fruitParcelCard(state, parcel, fruits) {
  const mapX = Math.max(0, Math.min(MAP_BOARD_WIDTH - MAP_CARD_WIDTH, Number(parcel.mapX) || 0));
  const mapY = Math.max(0, Number(parcel.mapY) || 0);
  const parcelName = parcel.name || t('map.parcelFallback');
  const totalTrees = fruits.reduce((total, fruit) => total + (Math.max(0, Number(fruit.count)) || 0), 0);
  return `
    <section class="map-parcel map-fruit-parcel"
      data-parcel-id="${esc(parcel.id)}"
      data-map-x="${mapX}"
      data-map-y="${mapY}"
      style="left:${mapX}px;top:${mapY}px;--parcel-color:${esc(parcel.color || '#4f8a5b')}">
      <header class="map-parcel-head">
        <button type="button" class="map-drag-handle" data-map-drag-parcel
          aria-label="${esc(t('map.moveParcelAria', { name: parcelName }))}" title="${esc(t('map.dragParcelTitle'))}">${icon('grip', 16)}</button>
        <div class="map-parcel-title">
          <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
          <div>
            <h3>${esc(parcelName)}</h3>
            <p class="muted">${esc(t('map.fruits.parcelMeta', {
              fruits: tc('units.fruit', fruits.length),
              trees: tc('units.tree', totalTrees),
            }))}</p>
          </div>
        </div>
        <button type="button" class="icon-btn" data-action="edit-parcel" data-id="${esc(parcel.id)}" title="${esc(t('map.editParcel'))}" aria-label="${esc(t('map.editParcelAria', { name: parcelName }))}">${icon('edit', 14)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-parcel" data-id="${esc(parcel.id)}" title="${esc(t('map.deleteParcel'))}" aria-label="${esc(t('map.deleteParcelAria', { name: parcelName }))}">${icon('trash', 14)}</button>
      </header>
      <div class="map-fruits">${fruits.map(fruitChipHtml).join('')}</div>
      <div class="map-parcel-foot">
        <button type="button" class="btn btn-soft btn-sm" data-action="new-fruit" data-parcel-id="${esc(parcel.id)}">${icon('plus', 14)} ${esc(t('fruits.addToParcel'))}</button>
      </div>
    </section>
  `;
}

function estimatedFruitParcelHeight(fruitCount) {
  return 150 + Math.max(1, fruitCount) * 58;
}

const MAP_FILTER_DEFAULTS = {
  showPlantings: true,
  showCovers: true,
  showEmpty: true,
  attentionOnly: false,
  date: '',
  family: '',
  crop: '',
  status: 'all',
  parcelId: 'all',
};

function readMapFilters() {
  const defaults = { ...MAP_FILTER_DEFAULTS };
  try {
    const stored = JSON.parse(localStorage.getItem('surco.map.prefs.v1') || 'null');
    const raw = stored?.filters;
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      showPlantings: raw.showPlantings !== false,
      showCovers: raw.showCovers !== false,
      showEmpty: raw.showEmpty !== false,
      attentionOnly: raw.attentionOnly === true,
      date: typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : '',
      family: typeof raw.family === 'string' ? raw.family : '',
      crop: typeof raw.crop === 'string' ? raw.crop : '',
      status: ['all', 'empty', 'planted', 'soon'].includes(raw.status) ? raw.status : 'all',
      parcelId: typeof raw.parcelId === 'string' ? raw.parcelId : 'all',
    };
  } catch {
    return defaults;
  }
}

function mapFiltersActive(filters) {
  return Object.keys(MAP_FILTER_DEFAULTS).some((key) => filters[key] !== MAP_FILTER_DEFAULTS[key]);
}

function mapAgronomyForBed(state, bed, bedPlantings, tasks, harvests, today, attentionHarvestLimit) {
  const pending = tasks.filter((task) => task.bedId === bed.id && !task.done);
  const overdue = pending.filter((task) => taskStatus(task, today) === 'overdue').length;
  const attentionTasks = pending.filter((task) => ['overdue', 'today', 'week'].includes(taskStatus(task, today))).length;
  const conflicts = [];
  const seen = new Set();
  bedPlantings.forEach((planting) => {
    const conflict = rotationConflict(state, planting);
    if (!conflict) return;
    const key = `${conflict.family}|${conflict.prior.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    conflicts.push({ ...conflict, plantingId: planting.id });
  });
  const nextHarvest = bedPlantings
    .map((planting) => planting.harvestStart)
    .filter((date) => date && date >= today)
    .sort()[0] || null;
  const activeHarvest = bedPlantings.find((planting) => (
    planting.harvestStart
    && planting.harvestStart <= today
    && (planting.harvestEnd ? planting.harvestEnd >= today : planting.harvestStart === today)
  )) || null;
  const bedPlantingIds = new Set(bedPlantings.map((planting) => planting.id));
  const harvestCount = (harvests || []).filter((harvest) => bedPlantingIds.has(harvest.plantingId)).length;
  const attentionHarvest = Boolean(activeHarvest || (nextHarvest && nextHarvest <= attentionHarvestLimit));
  return {
    conflicts,
    pendingTasks: pending.length,
    overdueTasks: overdue,
    attentionTasks,
    nextTask: pending[0] || null,
    nextHarvest,
    activeHarvest,
    harvestCount,
    attentionHarvest,
    attention: Boolean(conflicts.length || attentionTasks || attentionHarvest),
  };
}

function mapAgronomyBadgesHtml(agronomy) {
  if (!agronomy) return '';
  const badges = [];
  if (agronomy.conflicts.length) {
    const conflict = agronomy.conflicts[0];
    const priorName = conflict.priorCrop?.name || '';
    const title = t('map.agro.rotationTitle', {
      family: conflict.family || '',
      crop: priorName,
      date: formatDate(conflict.priorDate, { year: true }),
    });
    badges.push(`<span class="map-agro-badge is-warning" title="${esc(title)}">${icon('refresh', 11)} ${esc(t('map.agro.rotation', { family: conflict.family || '' }))}</span>`);
  }
  if (agronomy.pendingTasks) {
    const pendingWord = tn('units.pending', agronomy.pendingTasks);
    const overdueWord = tn('units.overdue', agronomy.overdueTasks);
    const text = agronomy.overdueTasks
      ? t('map.agro.tasksOverdue', { count: agronomy.pendingTasks, pending: pendingWord, overdue: agronomy.overdueTasks, overdueWord })
      : t('map.agro.tasks', { count: agronomy.pendingTasks, pending: pendingWord });
    const title = agronomy.nextTask
      ? t('map.agro.tasksTitle', {
        title: agronomy.nextTask.title,
        date: formatDate(agronomy.nextTask.dueDate, { year: true }),
      })
      : '';
    badges.push(`<span class="map-agro-badge ${agronomy.overdueTasks ? 'is-danger' : agronomy.attentionTasks ? 'is-warning' : ''}" title="${esc(title)}">${icon('checkSquare', 11)} ${esc(text)}</span>`);
  }
  if (agronomy.activeHarvest) {
    badges.push(`<span class="map-agro-badge is-warning">${icon('clock', 11)} ${esc(t('map.agro.harvestNow', { date: formatDate(agronomy.activeHarvest.harvestStart) }))}</span>`);
  } else if (agronomy.nextHarvest) {
    badges.push(`<span class="map-agro-badge ${agronomy.attentionHarvest ? 'is-warning' : ''}">${icon('calendar', 11)} ${esc(t('map.inspector.harvest', { date: formatDate(agronomy.nextHarvest) }))}</span>`);
  }
  if (agronomy.harvestCount) {
    badges.push(`<span class="map-agro-badge is-ok">${icon('basket', 11)} ${esc(t('map.agro.harvests', { count: agronomy.harvestCount }))}</span>`);
  }
  return badges.length ? `<div class="map-bed-agro">${badges.join('')}</div>` : '';
}

function mapAgronomySummaryHtml(agronomy) {
  if (!agronomy) return '';
  const rotation = agronomy.conflicts.length
    ? agronomy.conflicts.map((conflict) => t('map.agro.rotationConflict', {
      family: conflict.family || '',
      crop: conflict.priorCrop?.name || '',
      date: formatDate(conflict.priorDate, { year: true }),
    })).join(' · ')
    : t('map.agro.noRotation');
  const tasks = agronomy.pendingTasks
    ? `${agronomy.pendingTasks} ${tn('units.pending', agronomy.pendingTasks)}${agronomy.overdueTasks ? ` · ${agronomy.overdueTasks} ${tn('units.overdue', agronomy.overdueTasks)}` : ''}`
    : t('map.agro.noPending');
  const harvest = agronomy.activeHarvest
    ? t('map.agro.harvestNow', { date: formatDate(agronomy.activeHarvest.harvestStart, { year: true }) })
    : agronomy.nextHarvest ? formatDate(agronomy.nextHarvest, { year: true }) : '—';
  return `
    <div class="map-inspector-agro">
      <div class="map-inspector-agro-row ${agronomy.conflicts.length ? 'is-warning' : ''}"><span>${esc(t('map.agro.rotationLabel'))}</span><strong>${esc(rotation)}</strong></div>
      <div class="map-inspector-agro-row ${agronomy.overdueTasks ? 'is-warning' : ''}"><span>${esc(t('map.agro.tasksLabel'))}</span><strong>${esc(tasks)}</strong></div>
      <div class="map-inspector-agro-row"><span>${esc(t('map.agro.nextHarvestLabel'))}</span><strong>${esc(harvest)}</strong></div>
      <div class="map-inspector-agro-row"><span>${esc(t('map.agro.harvestsLabel'))}</span><strong>${agronomy.harvestCount}</strong></div>
    </div>
  `;
}

function mapPlantingStart(planting) {
  return planting.startType === 'self' && planting.transplantDate ? planting.transplantDate : planting.sowDate;
}

function mapPlantingLines(planting) {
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

function formatLineNumbers(lines) {
  const sorted = [...new Set(lines)].sort((a, b) => a - b);
  const parts = [];
  for (let index = 0; index < sorted.length;) {
    let end = index;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end += 1;
    parts.push(end === index ? String(sorted[index]) : `${sorted[index]}-${sorted[end]}`);
    index = end + 1;
  }
  return parts.join(', ');
}

function mapPlantingEnd(planting) {
  return planting.harvestEnd || planting.harvestStart || mapPlantingStart(planting);
}

function mapPlantingActiveOn(planting, date) {
  const start = mapPlantingStart(planting);
  if (!start) return false;
  return start <= date && date <= mapPlantingEnd(planting);
}

function mapDefaultReferenceDate(seasonPlantingsList, today) {
  const inHarvest = seasonPlantingsList.some((planting) => (
    planting.harvestStart
    && planting.harvestStart <= today
    && (planting.harvestEnd || planting.harvestStart) >= today
  ));
  if (inHarvest) return today;
  return seasonPlantingsList
    .map((planting) => planting.harvestStart)
    .filter((date) => date && date >= today)
    .sort()[0] || today;
}

function buildMapViewData(state, seasonPlantingsList, season, filters) {
  const today = todayISO();
  const soonLimit = addDays(today, 30);
  const attentionHarvestLimit = addDays(today, 7);
  const referenceDate = filters.date || mapDefaultReferenceDate(seasonPlantingsList, today);
  const tasks = allTasks(state, season);
  const harvests = state.harvests || [];
  const covers = bedCoversForSeason(state, season);
  const mapParcels = [];

  state.parcels.slice().sort(compareParcelMapPosition).forEach((parcel) => {
    if (filters.parcelId !== 'all' && parcel.id !== filters.parcelId) return;
    const parcelBeds = state.beds.filter((bed) => bed.parcelId === parcel.id);
    if (!parcelBeds.length) {
      if (filters.showEmpty && filters.showPlantings && !filters.family && !filters.crop
        && !filters.attentionOnly
        && (filters.status === 'all' || filters.status === 'empty')) {
        mapParcels.push({ parcel, beds: [] });
      }
      return;
    }

    const beds = [];
    parcelBeds.forEach((bed) => {
      const visibleSeasonPlantings = filters.showPlantings
        ? seasonPlantingsList.filter((planting) => {
          if (planting.bedId !== bed.id) return false;
          const crop = getCrop(state, planting.cropId);
          if (!crop) return false;
          if (filters.family && crop.family !== filters.family) return false;
          if (filters.crop && planting.cropId !== filters.crop) return false;
          return true;
        })
        : [];
      const bedPlantings = visibleSeasonPlantings.filter((planting) => mapPlantingActiveOn(planting, referenceDate));
      if (filters.status === 'empty' && bedPlantings.length) return;
      if (filters.status === 'planted' && !bedPlantings.length) return;
      if (filters.status === 'soon' && !visibleSeasonPlantings.some((planting) => (
        planting.harvestStart && planting.harvestStart >= today && planting.harvestStart <= soonLimit
      ))) return;
      if (!filters.showEmpty && !bedPlantings.length) return;
      const agronomy = mapAgronomyForBed(state, bed, visibleSeasonPlantings, tasks, harvests, today, attentionHarvestLimit);
      if (filters.attentionOnly && !agronomy.attention) return;
      beds.push({
        bed,
        bedPlantings,
        seasonPlantings: visibleSeasonPlantings,
        bedCovers: filters.showCovers ? covers.filter((cover) => cover.bedId === bed.id) : [],
        agronomy,
      });
    });
    if (beds.length) mapParcels.push({ parcel, beds });
  });

  return { parcels: mapParcels, today, soonLimit, referenceDate, dateAuto: !filters.date };
}

function planBedHtml(state, bed, bedPlantings, bedCovers, bedName, maxBedLength, selectedPlantingId = '', bedSelected = false, agronomy = null) {
  const occupancy = mapBedOccupancy(bed, bedPlantings);
  const { length: bedLength, capacity, used, free, overflow, lineMode, lineCount } = occupancy;
  const mixed = Boolean(bed.mapMixed);
  const basis = Math.max(capacity, used, 0.1);
  const orientation = bed.mapOrientation === 'vertical' ? 'vertical' : 'horizontal';
  const ratio = Math.max(0.001, bedLength / Math.max(1, maxBedLength));
  const unit = lineMode ? ` ${t('map.plan.lineUnit')}` : ' m';
  const usedText = `${formatNumber(used, 1)}${unit}`;
  const totalText = `${formatNumber(capacity, 1)}${unit}`;
  const freeText = `${formatNumber(free, 1)}${unit}`;
  const freeShortText = `${formatNumber(free, 1)} m`;
  const overflowText = `${formatNumber(overflow, 1)}${unit}`;
  const usedLabel = lineMode
    ? t('map.plan.usedLines', { used: formatNumber(used, 1), total: formatNumber(capacity, 1) })
    : t('map.plan.used', { used: usedText, total: totalText });
  let segments = '';

  bedPlantings.forEach((planting) => {
    const crop = getCrop(state, planting.cropId);
    if (!crop) return;
    const variety = getVariety(state, planting.varietyId);
    const meters = Math.max(0, Number(planting.lengthM) || 0);
    const rowFactor = lineMode ? Math.max(1, Math.round(Number(planting.rows) || 1)) : 1;
    const share = meters * rowFactor / basis * 100;
    if (share <= 0) return;
    segments += `
      <button type="button"
        class="plan-seg ${planting.id === selectedPlantingId ? 'is-selected' : ''}"
        data-id="${esc(planting.id)}"
        data-map-drag-planting
        title="${esc(t('map.chipTitle'))}"
        style="${mixed ? '' : `flex:0 0 ${share.toFixed(2)}%;`}--crop-color:${esc(crop.color || '#4f8a5b')}">
        <span class="plan-seg-name">${esc(crop.name)}${variety ? ` · ${esc(variety.name)}` : ''}</span>
        <span class="plan-seg-meta">${esc(formatNumber(meters, 1))} m${lineMode ? ` × ${rowFactor}` : ''}</span>
      </button>
    `;
  });

  if (!bedPlantings.length) {
    segments = `<span class="plan-seg plan-seg-empty"${mixed ? '' : ' style="flex:0 0 100%"'}><span class="plan-seg-name">${esc(t('map.plan.emptyBed'))}</span></span>`;
  } else if (free > 0.0001) {
    const freeFullLabel = t('map.plan.free', { amount: freeText });
    segments += `<span class="plan-seg plan-seg-empty"${mixed ? '' : ` style="flex:0 0 ${(free / basis * 100).toFixed(2)}%"`} title="${esc(freeFullLabel)}" aria-label="${esc(freeFullLabel)}"><span class="plan-seg-name">${esc(freeShortText)}</span></span>`;
  }

  return `
    <div class="map-bed map-bed-plan ${orientation === 'vertical' ? 'is-vertical' : ''} ${mixed ? 'is-mixed' : ''} ${bedSelected ? 'is-selected' : ''}"
      data-bed-id="${esc(bed.id)}"
      data-bed-name="${esc(bedName)}"
      data-map-orientation="${orientation}"
      data-bed-length="${bedLength}"
      style="--bed-ratio:${ratio.toFixed(4)}">
      <div class="map-bed-head">
        <div>
          <strong>${esc(bedName)}</strong>
          <span class="muted">${formatNumber(bedLength, 1)} × ${formatNumber(bed.widthM, 1)} m · ${icon('sun', 11)} ${esc(sunExposureLabel(bed.sunExposure))}${lineMode ? ` · ${esc(t('map.plan.lineBadge', { count: lineCount }))}` : ''}</span>
          ${mixed ? `<span class="map-mixed-badge">${esc(t('map.plan.mixed'))}</span>` : ''}
          ${bedCovers.length ? `<span class="map-bed-cover">${esc(bedCovers.map((cover) => `${bedCoverKindLabel(cover.kind)}${cover.species ? `: ${cover.species}` : ''}`).join(' · '))}</span>` : ''}
        </div>
        <button type="button" class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="${esc(t('map.editBed'))}" aria-label="${esc(t('map.editBedAria', { name: bedName }))}">${icon('edit', 14)}</button>
      </div>
      ${mapAgronomyBadgesHtml(agronomy)}
      <div class="plan-bed-stage">
        <div class="plan-bed-track" title="${esc(usedLabel)}" aria-label="${esc(usedLabel)}">
          ${segments}
        </div>
      </div>
      <div class="plan-bed-foot ${overflow > 0 ? 'is-overflow' : ''}">
        <span>${esc(usedLabel)}</span>
        <strong>${overflow > 0.0001
          ? esc(t('map.plan.overflow', { amount: overflowText }))
          : mixed
            ? esc(`${t('map.plan.mixed')}${free > 0.0001 ? ` · ${t('map.plan.free', { amount: freeText })}` : ''}`)
            : esc(t('map.plan.free', { amount: freeText }))}</strong>
      </div>
    </div>
  `;
}

function parcelCard(state, parcel, preparedBeds, season, mode = 'cards', maxBedLength = 1, selection = null) {
  const mapX = Math.max(0, Math.min(MAP_BOARD_WIDTH - MAP_CARD_WIDTH, Number(parcel.mapX) || 0));
  const mapY = Math.max(0, Number(parcel.mapY) || 0);
  const plantingCount = preparedBeds.reduce((total, item) => total + item.bedPlantings.length, 0);
  const parcelName = parcel.name || t('map.parcelFallback');

  const bedHtml = preparedBeds.length === 0
    ? `<p class="hint">${esc(t('map.noBeds'))}</p>`
    : preparedBeds.map(({ bed, bedPlantings, bedCovers, agronomy }) => {
      const bedName = bed.name || t('map.bedFallback');
      const bedSelected = selection?.bedId === bed.id;
      if (mode === 'plan') return planBedHtml(state, bed, bedPlantings, bedCovers, bedName, maxBedLength, selection?.plantingId || '', bedSelected, agronomy);
      return `
        <div class="map-bed ${bedSelected ? 'is-selected' : ''}" data-bed-id="${esc(bed.id)}" data-bed-name="${esc(bedName)}">
          <div class="map-bed-head">
            <div>
              <strong>${esc(bedName)}</strong>
              <span class="muted">${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m · ${icon('sun', 11)} ${esc(sunExposureLabel(bed.sunExposure))}${Number(bed.mapLines) > 0 ? ` · ${esc(t('map.plan.lineBadge', { count: Number(bed.mapLines) }))}` : ''}</span>
              ${bed.mapMixed ? `<span class="map-mixed-badge">${esc(t('map.plan.mixed'))}</span>` : ''}
              ${bedCovers.length ? `<span class="map-bed-cover">${esc(bedCovers.map((cover) => `${bedCoverKindLabel(cover.kind)}${cover.species ? `: ${cover.species}` : ''}`).join(' · '))}</span>` : ''}
            </div>
            <button type="button" class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="${esc(t('map.editBed'))}" aria-label="${esc(t('map.editBedAria', { name: bedName }))}">${icon('edit', 14)}</button>
          </div>
          ${mapAgronomyBadgesHtml(agronomy)}
          <div class="map-bed-crops">
            ${bedPlantings.length
              ? bedPlantings.map((planting) => plantingChip(state, planting, selection?.plantingId || '')).join('')
              : `<span class="muted small">${esc(t('map.noCropsSeason', { season }))}</span>`}
          </div>
        </div>
      `;
    }).join('');

  return `
    <section class="map-parcel"
      data-parcel-id="${esc(parcel.id)}"
      data-map-x="${mapX}"
      data-map-y="${mapY}"
      style="left:${mapX}px;top:${mapY}px;--parcel-color:${esc(parcel.color || '#4f8a5b')}">
      <header class="map-parcel-head">
        <button type="button"
          class="map-drag-handle"
          data-map-drag-parcel
          aria-label="${esc(t('map.moveParcelAria', { name: parcelName }))}"
          title="${esc(t('map.dragParcelTitle'))}">${icon('grip', 16)}</button>
        <div class="map-parcel-title">
          <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
          <div>
            <h3>${esc(parcelName)}</h3>
            <p class="muted">${esc(t('map.parcelMeta', {
              beds: tc('units.bed', preparedBeds.length),
              plantings: tc('units.planting', plantingCount),
              season,
            }))}</p>
          </div>
        </div>
        <button type="button" class="icon-btn" data-action="edit-parcel" data-id="${esc(parcel.id)}" title="${esc(t('map.editParcel'))}" aria-label="${esc(t('map.editParcelAria', { name: parcelName }))}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-parcel" data-id="${esc(parcel.id)}" title="${esc(t('map.deleteParcel'))}" aria-label="${esc(t('map.deleteParcelAria', { name: parcelName }))}">${icon('trash', 16)}</button>
      </header>
      <div class="map-parcel-beds">${bedHtml}</div>
      <div class="map-parcel-foot">
        <button type="button" class="btn btn-soft btn-sm" data-action="new-bed" data-parcel-id="${esc(parcel.id)}">${icon('plus', 14)} ${esc(t('map.addBed'))}</button>
      </div>
    </section>
  `;
}

function estimatedParcelHeight(state, parcel, mode = 'cards', bedCount = null) {
  const beds = bedCount ?? state.beds.filter((bed) => bed.parcelId === parcel.id).length;
  return mode === 'plan' ? 150 + beds * 170 : 200 + beds * 120;
}

function mapBedOccupancy(bed, bedPlantings) {
  const length = Math.max(0.1, Number(bed.lengthM) || 0);
  const lengths = bedPlantings.map((planting) => Math.max(0, Number(planting.lengthM) || 0));
  const mixed = Boolean(bed.mapMixed);
  const lineCount = Math.round(Number(bed.mapLines) || 0);
  const lineMode = lineCount > 0;
  const mixedLineMode = mixed && lineMode;
  let used = 0;
  let capacity = length;
  if (mixedLineMode) {
    // En cama mixta los cultivos se intercalan en las mismas líneas. Cada
    // línea cuenta la suma de sus tramos, pero nunca más que su longitud;
    // así 6 m + 6 m cubren 12 m y 12 m + 12 m no generan un exceso falso.
    const coverage = new Map();
    bedPlantings.forEach((planting) => {
      const meters = Math.max(0, Number(planting.lengthM) || 0);
      if (!meters) return;
      mapPlantingLines(planting).forEach((line) => {
        if (line < 1 || line > lineCount) return;
        coverage.set(line, (coverage.get(line) || 0) + meters);
      });
    });
    used = [...coverage.values()].reduce((total, meters) => total + Math.min(length, meters), 0);
    capacity = length * lineCount;
  } else if (mixed) {
    used = Math.max(0, ...lengths);
  } else if (lineMode) {
    used = bedPlantings.reduce((total, planting) => (
      total + Math.max(0, Number(planting.lengthM) || 0) * Math.max(1, Math.round(Number(planting.rows) || 1))
    ), 0);
    capacity = length * lineCount;
  } else {
    used = lengths.reduce((total, value) => total + value, 0);
  }
  return {
    length,
    capacity,
    used,
    free: Math.max(0, capacity - used),
    overflow: Math.max(0, used - capacity),
    percent: Math.min(100, Math.round(used / capacity * 100)),
    lineMode,
    lineCount,
    mixedLineMode,
  };
}

function mapInspectorMetrics(bed, occupancy) {
  const unit = occupancy.lineMode ? ` ${t('map.plan.lineUnit')}` : ' m';
  return `
    <div class="map-inspector-metrics">
      <div class="map-inspector-metric">
        <span>${esc(t('map.inspector.used'))}</span>
        <strong>${formatNumber(occupancy.used, 1)} / ${formatNumber(occupancy.capacity, 1)}${esc(unit)}</strong>
      </div>
      <div class="map-inspector-metric">
        <span>${occupancy.overflow > 0.0001 ? esc(t('map.inspector.overflow')) : esc(t('map.inspector.free'))}</span>
        <strong>${formatNumber(occupancy.overflow > 0.0001 ? occupancy.overflow : occupancy.free, 1)}${esc(unit)}</strong>
      </div>
    </div>
    <div class="map-inspector-usage">
      <div class="map-inspector-usage-line">
        <span>${esc(t('map.inspector.bedUse'))}</span>
        <strong>${occupancy.percent}%</strong>
      </div>
      <div class="map-inspector-bar ${occupancy.overflow > 0.0001 ? 'is-overflow' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${occupancy.percent}">
        <span style="width:${occupancy.percent}%"></span>
      </div>
    </div>
    ${occupancy.lineMode && !occupancy.mixedLineMode ? `<p class="map-line-note">${esc(t('map.inspector.lineModeNote', { count: occupancy.lineCount }))}</p>` : ''}
  `;
}

function mapInspectorClose() {
  return `<button type="button" class="icon-btn" data-action="map-close-inspector" aria-label="${esc(t('map.inspector.close'))}" title="${esc(t('map.inspector.close'))}">${icon('x', 16)}</button>`;
}

function mapBedInspector(state, bed, parcel, bedPlantings, season, agronomy = null, seasonPlantings = bedPlantings) {
  const occupancy = mapBedOccupancy(bed, bedPlantings);
  const bedName = bed.name || t('map.bedFallback');
  const parcelName = parcel?.name || t('map.parcelFallback');
  const activeIds = new Set(bedPlantings.map((planting) => planting.id));
  const orderedSeason = seasonPlantings.slice().sort((a, b) => (
    String(mapPlantingStart(a) || '').localeCompare(String(mapPlantingStart(b) || ''))
    || String(a.id).localeCompare(String(b.id))
  ));
  const inactiveCount = orderedSeason.filter((planting) => !activeIds.has(planting.id)).length;
  const rows = orderedSeason.map((planting) => {
    const crop = getCrop(state, planting.cropId);
    if (!crop) return '';
    const variety = getVariety(state, planting.varietyId);
    const harvest = planting.harvestStart ? formatDate(planting.harvestStart) : '—';
    const active = activeIds.has(planting.id);
    const rows = Math.max(1, Math.round(Number(planting.rows) || 1));
    const lines = mapPlantingLines(planting);
    const lineText = lines.length ? ` · ${t('map.inspector.linesLabel')} ${formatLineNumbers(lines)}` : '';
    return `
      <button type="button" class="map-inspector-crop ${active ? '' : 'is-inactive'}" data-action="map-select-planting" data-id="${esc(planting.id)}">
        <span class="map-inspector-swatch" style="background:${esc(crop.color || '#4f8a5b')}"></span>
        <span class="map-inspector-crop-copy">
          <span class="name">${esc(crop.name)}${variety ? ` · ${esc(variety.name)}` : ''}</span>
          ${active ? '' : `<span class="map-inspector-crop-status">${esc(t('map.inspector.plantingInactive'))}</span>`}
          <span class="detail">${formatNumber(planting.lengthM, 1)} m · ${esc(tc('units.row', rows))}${esc(lineText)} · ${esc(t('map.inspector.harvest', { date: harvest }))}</span>
        </span>
        <span class="map-inspector-chevron" aria-hidden="true">${icon('chevronRight', 14)}</span>
      </button>
    `;
  }).join('');

  return `
    <aside class="map-inspector" aria-label="${esc(t('map.inspector.aria'))}">
      <div class="map-inspector-head">
        <div>
          <p class="eyebrow">${esc(t('map.inspector.bedKicker'))}</p>
          <h2>${esc(bedName)}</h2>
        </div>
        ${mapInspectorClose()}
      </div>
      <p class="map-inspector-sub">${esc(parcelName)} · ${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m · ${esc(sunExposureLabel(bed.sunExposure))}</p>
      ${bed.mapMixed ? `<p class="map-mixed-note">${esc(t(occupancy.mixedLineMode ? 'map.inspector.mixedLineNote' : 'map.inspector.mixedNote'))}</p>` : ''}
      ${mapInspectorMetrics(bed, occupancy)}
      ${mapAgronomySummaryHtml(agronomy)}
      ${orderedSeason.length ? `
        <p class="map-inspector-section-title">${esc(t('map.inspector.seasonPlantings', { count: orderedSeason.length }))}</p>
        ${inactiveCount ? `<p class="map-inspector-season-note">${esc(t('map.inspector.seasonPlantingsHint'))}</p>` : ''}
      ` : ''}
      <div class="map-inspector-list">
        ${rows || `<p class="map-inspector-empty">${esc(t('map.inspector.noCrops', { season }))}</p>`}
      </div>
      <div class="map-inspector-actions">
        <button type="button" class="btn btn-primary" data-action="map-add-planting" data-bed-id="${esc(bed.id)}">${icon('plus', 16)} ${esc(t('map.inspector.addHere'))}</button>
        <div class="map-inspector-row">
          <button type="button" class="btn btn-soft" data-action="edit-bed" data-id="${esc(bed.id)}">${icon('edit', 14)} ${esc(t('map.inspector.editBed'))}</button>
          <button type="button" class="btn btn-soft" data-action="map-move-bed" data-id="${esc(bed.id)}">${icon('arrowRight', 14)} ${esc(t('map.inspector.moveBed'))}</button>
        </div>
      </div>
    </aside>
  `;
}

function mapPlantingInspector(state, planting, bed, parcel, season) {
  const crop = getCrop(state, planting.cropId);
  if (!crop) return '';
  const variety = getVariety(state, planting.varietyId);
  const title = [crop.name, variety?.name].filter(Boolean).join(' · ');
  const bedName = bed.name || t('map.bedFallback');
  const parcelName = parcel?.name || t('map.parcelFallback');
  const harvest = planting.harvestStart ? formatDate(planting.harvestStart, { year: true }) : '—';
  const rows = Math.max(1, Math.round(Number(planting.rows) || 1));
  const lines = mapPlantingLines(planting);
  const lineText = lines.length ? ` · ${t('map.inspector.linesLabel')} ${formatLineNumbers(lines)} · ${tc('units.row', rows)}` : '';
  return `
    <aside class="map-inspector" aria-label="${esc(t('map.inspector.aria'))}">
      <div class="map-inspector-head">
        <div>
          <p class="eyebrow">${esc(t('map.inspector.plantingKicker'))}</p>
          <h2><span class="map-inspector-dot" style="background:${esc(crop.color || '#4f8a5b')}"></span>${esc(title)}</h2>
        </div>
        ${mapInspectorClose()}
      </div>
      <p class="map-inspector-sub">${esc(bedName)} · ${esc(parcelName)} · ${esc(t('map.legend.season', { season }))}</p>
      <div class="map-inspector-metrics">
        <div class="map-inspector-metric">
          <span>${esc(t('map.inspector.lengthLabel'))}</span>
          <strong>${formatNumber(planting.lengthM, 1)} m</strong>
        </div>
        <div class="map-inspector-metric">
          <span>${esc(t('map.inspector.harvestLabel'))}</span>
          <strong>${esc(harvest)}</strong>
        </div>
      </div>
      <p class="map-inspector-sown">${esc(t('map.inspector.sown', { date: formatDate(planting.sowDate, { year: true }) }))}${esc(lineText)}</p>
      <div class="map-inspector-actions">
        <button type="button" class="btn btn-primary" data-action="edit-planting" data-id="${esc(planting.id)}">${icon('edit', 15)} ${esc(t('map.inspector.editPlanting'))}</button>
        <div class="map-inspector-row">
          <button type="button" class="btn btn-soft" data-action="map-move-planting" data-id="${esc(planting.id)}">${icon('arrowRight', 14)} ${esc(t('map.inspector.movePlanting'))}</button>
          <button type="button" class="btn btn-soft" data-action="duplicate-planting" data-id="${esc(planting.id)}">${icon('copy', 14)} ${esc(t('map.inspector.duplicate'))}</button>
        </div>
        <button type="button" class="btn btn-soft" data-action="map-planting-tasks" data-id="${esc(planting.id)}">${icon('list', 14)} ${esc(t('map.inspector.tasks'))}</button>
      </div>
      <button type="button" class="btn btn-ghost map-inspector-back" data-action="map-select-bed" data-id="${esc(bed.id)}">${icon('chevronLeft', 14)} ${esc(t('map.inspector.backToBed'))}</button>
    </aside>
  `;
}

function mapLayersPanel(state, filters, activeCount, referenceDate) {
  const families = [...new Set(state.crops.map((crop) => crop.family).filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b), 'es'));
  const crops = state.crops
    .filter((crop) => !filters.family || crop.family === filters.family)
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  const option = (value, label, current) => `<option value="${esc(value)}" ${String(value) === String(current) ? 'selected' : ''}>${esc(label)}</option>`;
  const check = (name, label) => `<label class="map-layer-check"><input type="checkbox" data-map-filter="${name}" ${filters[name] ? 'checked' : ''}><span>${esc(label)}</span></label>`;

  return `
    <section class="map-layers-panel" id="map-layers-panel" aria-label="${esc(t('map.layers.panelAria'))}">
      <div class="map-layers-groups">
        <fieldset class="map-layers-group">
          <legend>${esc(t('map.layers.show'))}</legend>
          <div class="map-layers-check-grid">
            ${check('showPlantings', t('map.layers.plantings'))}
            ${check('showCovers', t('map.layers.covers'))}
            ${check('showEmpty', t('map.layers.empty'))}
            ${check('attentionOnly', t('map.layers.attention'))}
          </div>
        </fieldset>
        <fieldset class="map-layers-group">
          <legend>${esc(t('map.layers.filter'))}</legend>
          <div class="map-layers-filter-grid">
            <label class="map-layer-field">
              <span>${esc(t('map.layers.family'))}</span>
              <select data-map-filter="family">
                ${option('', t('map.layers.all'), filters.family)}
                ${families.map((family) => option(family, family, filters.family)).join('')}
              </select>
            </label>
            <label class="map-layer-field">
              <span>${esc(t('map.layers.crop'))}</span>
              <select data-map-filter="crop">
                ${option('', t('map.layers.all'), filters.crop)}
                ${crops.map((crop) => option(crop.id, crop.name, filters.crop)).join('')}
              </select>
            </label>
            <label class="map-layer-field">
              <span>${esc(t('map.layers.status'))}</span>
              <select data-map-filter="status">
                ${option('all', t('map.layers.statusAll'), filters.status)}
                ${option('empty', t('map.layers.statusEmpty'), filters.status)}
                ${option('planted', t('map.layers.statusPlanted'), filters.status)}
                ${option('soon', t('map.layers.statusSoon'), filters.status)}
              </select>
            </label>
            <label class="map-layer-field">
              <span>${esc(t('map.layers.parcel'))}</span>
              <select data-map-filter="parcelId">
                ${option('all', t('map.layers.all'), filters.parcelId)}
                ${state.parcels.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es')).map((parcel) => option(parcel.id, parcel.name, filters.parcelId)).join('')}
              </select>
            </label>
            <label class="map-layer-field">
              <span>${esc(t('map.layers.date'))}</span>
              <input type="date" data-map-filter="date" value="${esc(referenceDate)}" title="${esc(t('map.layers.dateHint'))}">
            </label>
          </div>
        </fieldset>
      </div>
      <div class="map-layers-foot">
        <p class="map-layers-note">${esc(t('map.layers.note'))}</p>
        <button type="button" class="btn btn-sm btn-soft" data-action="clear-map-filters" ${activeCount ? '' : 'disabled'}>${icon('refresh', 14)} ${esc(t('map.layers.clear'))}</button>
      </div>
    </section>
  `;
}

function mapPrintLegend(state, mapParcels) {
  const seen = new Map();
  mapParcels.forEach(({ beds }) => beds.forEach(({ bedPlantings }) => bedPlantings.forEach((planting) => {
    const crop = getCrop(state, planting.cropId);
    if (crop && !seen.has(crop.id)) seen.set(crop.id, crop);
  })));
  const keys = [...seen.values()].map((crop) => `<span class="map-print-key"><i style="background:${esc(crop.color || '#4f8a5b')}"></i>${esc(crop.name)}</span>`);
  keys.push(`<span class="map-print-key"><i class="map-print-key-free"></i>${esc(t('map.inspector.free'))}</span>`);
  return `<div class="map-print-legend"><strong>${esc(t('map.print.legend'))}</strong>${keys.join('')}</div>`;
}

function mapPrintHtml(state, mapParcels, season, mode, maxBedLength) {
  const farmName = state.settings.farmName || 'Surco';
  const pageUrl = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';
  return `
    <section class="map-print" aria-hidden="true">
      <header class="map-print-head">
        <div>
          <p class="map-print-farm">${esc(farmName)}</p>
          <h1>${esc(t('map.title'))}</h1>
        </div>
        <p class="map-print-meta">${esc(t('map.legend.season', { season }))} · ${esc(formatLongDate(todayISO()))}</p>
      </header>
      ${mapPrintLegend(state, mapParcels)}
      <div class="map-print-board">
        ${mapParcels.map(({ parcel, beds }) => parcelCard(state, parcel, beds, season, mode, maxBedLength, null)).join('')}
      </div>
      <footer class="map-print-foot">
        <span>Surco · v${esc(APP_VERSION)}</span>
        <span>${esc(pageUrl)}</span>
      </footer>
    </section>
  `;
}

function fruitPrintHtml(state, fruitEntries, season) {
  const farmName = state.settings.farmName || 'Surco';
  const pageUrl = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';
  return `
    <section class="map-print" aria-hidden="true">
      <header class="map-print-head">
        <div>
          <p class="map-print-farm">${esc(farmName)}</p>
          <h1>${esc(t('map.fruits.printTitle'))}</h1>
        </div>
        <p class="map-print-meta">${esc(t('map.legend.season', { season }))} · ${esc(formatLongDate(todayISO()))}</p>
      </header>
      <div class="map-print-board">
        ${fruitEntries.map(({ parcel, fruits }) => fruitParcelCard(state, parcel, fruits)).join('')}
      </div>
      <footer class="map-print-foot">
        <span>Surco · v${esc(APP_VERSION)}</span>
        <span>${esc(pageUrl)}</span>
      </footer>
    </section>
  `;
}

function readMapPlan(state) {
  const plan = state.settings?.mapPlan || {};
  return {
    photo: typeof plan.photo === 'string' && /^data:image\//i.test(plan.photo) ? plan.photo : '',
    widthM: Number.isFinite(Number(plan.widthM)) && Number(plan.widthM) > 0 ? Number(plan.widthM) : 0,
    northAngle: Number.isFinite(Number(plan.northAngle)) ? ((Number(plan.northAngle) % 360) + 360) % 360 : 0,
    opacity: Number.isFinite(Number(plan.opacity)) ? Math.min(1, Math.max(0.05, Number(plan.opacity))) : 0.45,
    show: plan.show !== false,
    bgScale: Number.isFinite(Number(plan.bgScale)) ? Math.min(4, Math.max(0.25, Number(plan.bgScale))) : 1,
    bgX: Number.isFinite(Number(plan.bgX)) ? Math.min(6000, Math.max(-6000, Number(plan.bgX))) : 0,
    bgY: Number.isFinite(Number(plan.bgY)) ? Math.min(6000, Math.max(-6000, Number(plan.bgY))) : 0,
    bgRotate: Number.isFinite(Number(plan.bgRotate)) ? ((((Number(plan.bgRotate) + 180) % 360) + 360) % 360) - 180 : 0,
  };
}

function mapScaleBarHtml(widthM, bgScale = 1) {
  if (!widthM) return '';
  const pxPerM = MAP_BOARD_WIDTH * bgScale / widthM;
  const target = 150;
  const raw = target / pxPerM;
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 0.0001))));
  const base = raw / power;
  const meters = (base >= 5 ? 5 : base >= 2 ? 2 : 1) * power;
  const width = Math.max(24, Math.round(meters * pxPerM));
  const label = `${formatNumber(meters, meters < 1 ? 2 : 0)} m`;
  return `<div class="map-scale-bar" style="--scale-width:${width}px" title="${esc(t('map.plan.scaleTitle', { meters: formatNumber(widthM, 1) }))}"><span class="map-scale-line"></span><span class="map-scale-label">${esc(label)}</span></div>`;
}

function mapNorthHtml(plan) {
  if (!plan.photo && !plan.widthM) return '';
  const angle = (((plan.northAngle + plan.bgRotate) % 360) + 360) % 360;
  const title = t('map.plan.northTitle', { degrees: formatNumber(angle, 0) });
  return `<div class="map-north-arrow" title="${esc(title)}" aria-label="${esc(title)}"><span class="map-north-needle" style="transform:rotate(${angle}deg)">▲</span><span class="map-north-label">N</span></div>`;
}

function mapPolygonsHtml(state, ui, mapHeight, showSaved = true) {
  const drawing = ui.map?.polygonEdit || null;
  const outlined = showSaved ? state.parcels.filter((parcel) => Array.isArray(parcel.mapPolygon) && parcel.mapPolygon.length >= 3) : [];
  if (!outlined.length && !drawing?.points?.length) return '';
  const shapes = outlined.map((parcel) => {
    const color = esc(parcel.color || '#4f8a5b');
    const points = parcel.mapPolygon.map((point) => `${Math.round(Number(point.x))},${Math.round(Number(point.y))}`).join(' ');
    return `<polygon points="${points}" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
  }).join('');
  let draft = '';
  if (drawing?.points?.length) {
    const color = esc(state.parcels.find((parcel) => parcel.id === drawing.parcelId)?.color || '#4f8a5b');
    const points = drawing.points.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ');
    draft = `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="3" stroke-dasharray="7 5"/>${drawing.points.map(([x, y]) => `<circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="5" fill="#fff" stroke="${color}" stroke-width="2"/>`).join('')}`;
  }
  return `<svg class="map-polygons" viewBox="0 0 ${MAP_BOARD_WIDTH} ${mapHeight}" preserveAspectRatio="none" aria-hidden="true">${shapes}${draft}</svg>`;
}

function mapRealLabelsHtml(state, mapParcels, mapPlan) {
  const labels = [];
  let missing = 0;
  mapParcels.forEach(({ parcel, beds }) => {
    if (!Array.isArray(parcel.mapPolygon) || parcel.mapPolygon.length < 3) {
      missing += 1;
      return;
    }
    const xs = parcel.mapPolygon.map((point) => Number(point.x) || 0);
    const ys = parcel.mapPolygon.map((point) => Number(point.y) || 0);
    const cx = Math.round(xs.reduce((total, value) => total + value, 0) / xs.length);
    const cy = Math.round(ys.reduce((total, value) => total + value, 0) / ys.length);
    labels.push(`<div class="map-real-label" style="left:${cx}px;top:${cy}px;--parcel-color:${esc(parcel.color || '#4f8a5b')}"><span>${esc(parcel.name || t('map.parcelFallback'))}</span><small>${tc('units.bed', beds.length)}</small></div>`);
  });
  const hints = [];
  if (!mapPlan.photo) hints.push(`<div class="map-real-hint"><strong>${esc(t('map.real.noPhotoTitle'))}</strong><span>${esc(t('map.real.noPhotoText'))}</span></div>`);
  if (missing) hints.push(`<div class="map-real-hint map-real-hint-small">${esc(t('map.real.missing', { parcels: tc('units.parcel', missing) }))}</div>`);
  if (!labels.length && !hints.some((hint) => hint.includes('map-real-hint-small'))) hints.push(`<div class="map-real-hint map-real-hint-small">${esc(t('map.real.noPolygons'))}</div>`);
  return `${labels.join('')}${hints.join('')}`;
}

function bancalLineCount(bed, bedPlantings) {
  const declared = Math.round(Number(bed.mapLines) || 0);
  if (declared > 0) return Math.min(200, declared);
  return Math.max(1, ...bedPlantings.map((planting) => Math.max(1, Math.round(Number(planting.rows) || 1))));
}

function bedsViewHtml(state, mapData) {
  const parcelsHtml = mapData.parcels
    .slice()
    .sort((a, b) => compareParcelMapPosition(a.parcel, b.parcel))
    .map(({ parcel, beds }) => {
    const plantingCount = beds.reduce((total, item) => total + item.bedPlantings.length, 0);
    const bedsHtml = beds.map(({ bed, bedPlantings }) => {
      const lineCount = bancalLineCount(bed, bedPlantings);
      const bedLength = Math.max(0.1, Number(bed.lengthM) || 0);
      const plantingLines = (planting) => (Array.isArray(planting.lineNumbers) && planting.lineNumbers.length
        ? planting.lineNumbers
        : Array.from({ length: Math.max(1, Math.round(Number(planting.rows) || 1)) }, (_, index) => Math.max(1, Math.round(Number(planting.lineStart) || 1)) + index));
      const lines = [];
      for (let lineNo = 1; lineNo <= lineCount; lineNo += 1) {
        if (bed.mapMixed) {
          let track = '';
          const linePlantings = bedPlantings.filter((planting) => plantingLines(planting).includes(lineNo));
          const mixedGroups = [];
          const seenCrops = new Set();
          linePlantings.forEach((planting) => {
            const crop = getCrop(state, planting.cropId);
            if (!crop || seenCrops.has(crop.id)) return;
            seenCrops.add(crop.id);
            mixedGroups.push({
              crop,
              plantings: linePlantings.filter((item) => getCrop(state, item.cropId)?.id === crop.id),
            });
          });
          if (mixedGroups.length) {
            const iconCount = Math.max(2, Math.min(10, Math.round(bedLength / 1.2)));
            const iconButtons = Array.from({ length: iconCount }, (_, index) => {
              const group = mixedGroups[index % mixedGroups.length];
              const planting = group.plantings[0];
              const variety = getVariety(state, planting.varietyId);
              const meters = Math.max(0, Number(planting.lengthM) || 0);
              const label = `${[group.crop.name, variety?.name].filter(Boolean).join(' · ')} · ${formatNumber(meters, 1)} m`;
              return `<button type="button" class="beds-icon-btn" data-action="map-select-planting" data-id="${esc(planting.id)}" title="${esc(label)}" aria-label="${esc(label)}" style="--crop-color:${esc(group.crop.color || '#4f8a5b')}">${cropIconContent(group.crop, 20)}</button>`;
            }).join('');
            track = `<div class="beds-run beds-run-mixed" role="group" aria-label="${esc(t('map.beds.mixedAria'))}"><span class="beds-run-icons">${iconButtons}</span></div>`;
          }
          lines.push(`<div class="beds-line ${track ? 'has-crops' : ''}" aria-label="${esc(t('map.beds.lineLabel', { line: lineNo }))}"><span class="beds-line-no" aria-hidden="true">${lineNo}</span><div class="beds-line-track">${track}</div></div>`);
          continue;
        }
        const runs = [];
        bedPlantings.forEach((planting) => {
          if (!plantingLines(planting).includes(lineNo)) return;
          const crop = getCrop(state, planting.cropId);
          if (!crop) return;
          const variety = getVariety(state, planting.varietyId);
          const meters = Math.max(0, Number(planting.lengthM) || 0);
          const ratio = Math.max(0.06, Math.min(1, meters / bedLength));
          const iconCount = Math.max(1, Math.min(8, Math.round(meters / 1.5)));
          const icons = Array.from({ length: iconCount }, () => cropIconContent(crop, 20)).join('');
          const label = `${[crop.name, variety?.name].filter(Boolean).join(' · ')} · ${formatNumber(meters, 1)} m`;
          runs.push(`<button type="button" class="beds-run" data-action="map-select-planting" data-id="${esc(planting.id)}" title="${esc(label)}" aria-label="${esc(label)}" style="flex-basis:${(ratio * 100).toFixed(2)}%;--crop-color:${esc(crop.color || '#4f8a5b')}"><span class="beds-run-icons">${icons}</span></button>`);
        });
        lines.push(`<div class="beds-line ${runs.length ? 'has-crops' : ''}" aria-label="${esc(t('map.beds.lineLabel', { line: lineNo }))}"><span class="beds-line-no" aria-hidden="true">${lineNo}</span><div class="beds-line-track">${runs.join('')}</div></div>`);
      }
      return `
        <article class="beds-bed" data-bed-id="${esc(bed.id)}">
          <div class="beds-bed-top">
            <button type="button" class="map-drag-handle beds-bed-drag-handle" data-map-drag-bed-to-parcel aria-label="${esc(t('map.beds.dragBedAria', { name: bed.name || t('map.bedFallback') }))}" title="${esc(t('map.beds.dragBedTitle'))}">${icon('grip', 13)}</button>
            <button type="button" class="beds-bed-head" data-action="map-select-bed" data-id="${esc(bed.id)}">
              <strong>${esc(bed.name || t('map.bedFallback'))}</strong>
              <span>${formatNumber(Number(bed.lengthM) || 0, 1)} × ${formatNumber(Number(bed.widthM) || 0, 1)} m · ${esc(t('map.plan.lineBadge', { count: lineCount }))}${Number(bed.mapLines) > 0 ? '' : ` · ${esc(t('map.beds.inferredLines'))}`}</span>
            </button>
          </div>
          <div class="beds-lines">${lines.join('')}</div>
        </article>
      `;
    }).join('');
    return `
      <section class="beds-parcel" data-parcel-id="${esc(parcel.id)}" style="--parcel-color:${esc(parcel.color || '#4f8a5b')}">
        <header class="beds-parcel-head">
          <button type="button" class="map-drag-handle beds-drag-handle" data-map-reorder-parcel aria-label="${esc(t('map.moveParcelAria', { name: parcel.name || t('map.parcelFallback') }))}" title="${esc(t('map.dragParcelTitle'))}">${icon('grip', 16)}</button>
          <span class="beds-parcel-dot" aria-hidden="true"></span>
          <div>
            <h3>${esc(parcel.name || t('map.parcelFallback'))}</h3>
            <p>${esc(tc('units.bed', beds.length))} · ${esc(tc('units.planting', plantingCount))}</p>
          </div>
        </header>
        <div class="beds-bed-list">${bedsHtml}</div>
      </section>
    `;
  }).join('');
  return `<div class="beds-grid">${parcelsHtml}</div>`;
}

function bedsPrintHtml(state, mapData, season, referenceDate) {
  const farmName = state.settings.farmName || 'Surco';
  const pageUrl = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';
  return `
    <section class="map-print map-print-beds" aria-hidden="true">
      <header class="map-print-head">
        <div>
          <p class="map-print-farm">${esc(farmName)}</p>
          <h1>${esc(t('map.mode.beds'))} · ${esc(t('map.title'))}</h1>
        </div>
        <p class="map-print-meta">${esc(t('map.legend.season', { season }))} · ${esc(t('map.date.viewing', { date: formatDate(referenceDate, { year: true }) }))}</p>
      </header>
      <p class="map-print-meta map-print-beds-note">${esc(t('map.beds.legend'))}</p>
      <div class="map-print-beds-body">${bedsViewHtml(state, mapData)}</div>
      <footer class="map-print-foot">
        <span>Surco · v${esc(APP_VERSION)}</span>
        <span>${esc(pageUrl)}</span>
      </footer>
    </section>
  `;
}

function hydraulicPrintHtml(state, season, referenceDate) {
  const farmName = state.settings.farmName || 'Surco';
  const pageUrl = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';
  return `
    <section class="map-print map-print-hydraulic" aria-hidden="true">
      <header class="map-print-head">
        <div>
          <p class="map-print-farm">${esc(farmName)}</p>
          <h1>${esc(t('map.mode.hydraulic'))} · ${esc(t('map.title'))}</h1>
        </div>
        <p class="map-print-meta">${esc(t('hydraulic.printNote'))}</p>
      </header>
      <div class="map-print-beds-body hydraulic-print-body">${hydraulicMapHtml(state)}</div>
      <footer class="map-print-foot">
        <span>Surco · v${esc(APP_VERSION)}</span>
        <span>${esc(pageUrl)}</span>
      </footer>
    </section>
  `;
}

export function renderMap(state, ui = {}) {
  const mode = readMapMode();
  const fruitMode = mode === 'fruits';
  const hydraulicMode = mode === 'hydraulic';
  const season = state.settings.season;
  const seasonPlantingsList = seasonPlantings(state, season);
  const allParcels = state.parcels;
  const maxBedLength = Math.max(1, ...state.beds.map((bed) => Number(bed.lengthM) || 0));
  const filters = readMapFilters();
  if (filters.family && !state.crops.some((crop) => crop.family === filters.family)) filters.family = '';
  if (filters.crop) {
    const crop = state.crops.find((item) => item.id === filters.crop);
    if (!crop || (filters.family && crop.family !== filters.family)) filters.crop = '';
  }
  if (filters.parcelId !== 'all' && !state.parcels.some((parcel) => parcel.id === filters.parcelId)) filters.parcelId = 'all';
  const activeFilterCount = fruitMode ? 0 : Object.keys(MAP_FILTER_DEFAULTS).filter((key) => filters[key] !== MAP_FILTER_DEFAULTS[key]).length;
  const layersOpen = Boolean(ui.map?.layersOpen);
  const fruitParcels = fruitMode
    ? allParcels.slice().sort(compareParcelMapPosition).map((parcel) => ({
      parcel,
      beds: [],
      fruits: (Array.isArray(state.fruitTrees) ? state.fruitTrees : []).filter((fruit) => fruit.parcelId === parcel.id),
    })).filter((entry) => entry.fruits.length > 0)
    : [];
  const mapData = fruitMode
    ? { parcels: fruitParcels, today: todayISO(), soonLimit: todayISO(), referenceDate: todayISO(), dateAuto: true }
    : buildMapViewData(state, seasonPlantingsList, season, filters);
  const hydraulicHasContent = hydraulicMode && state.parcels.some((parcel) => state.beds.some((bed) => bed.parcelId === parcel.id));
  const referenceDate = mapData.referenceDate;
  const mapPlan = readMapPlan(state);
  const realMode = mode === 'real';
  const bedsMode = mode === 'beds';
  const bgAdjust = Boolean(ui.map?.bgAdjust) && realMode;
  const polygonEdit = ui.map?.polygonEdit || null;
  const polygonParcel = polygonEdit ? state.parcels.find((parcel) => parcel.id === polygonEdit.parcelId) : null;
  if (fruitMode && ui.map) ui.map.selection = null;
  const rawSelection = ui.map?.selection;
  let selectedEntry = null;
  let selectedPlanting = null;
  if (rawSelection?.type === 'planting') {
    selectedEntry = mapData.parcels.flatMap(({ parcel, beds }) => beds.map((entry) => ({ ...entry, parcel })))
      .find((entry) => entry.seasonPlantings.some((planting) => planting.id === rawSelection.id)) || null;
    selectedPlanting = selectedEntry ? selectedEntry.seasonPlantings.find((planting) => planting.id === rawSelection.id) || null : null;
  } else if (rawSelection?.type === 'bed') {
    selectedEntry = mapData.parcels.flatMap(({ parcel, beds }) => beds.map((entry) => ({ ...entry, parcel })))
      .find((entry) => entry.bed.id === rawSelection.id) || null;
  }
  if (rawSelection && !selectedEntry && ui.map) ui.map.selection = null;
  const selectedBed = selectedEntry?.bed || null;
  const selection = selectedBed ? { bedId: selectedBed.id, plantingId: selectedPlanting?.id || '' } : null;
  const inspectorHtml = (hydraulicMode || fruitMode) ? '' : (selectedEntry
    ? (selectedPlanting
      ? mapPlantingInspector(state, selectedPlanting, selectedEntry.bed, selectedEntry.parcel, season)
      : mapBedInspector(state, selectedEntry.bed, selectedEntry.parcel, selectedEntry.bedPlantings, season, selectedEntry.agronomy, selectedEntry.seasonPlantings))
    : '');
  const hasParcels = allParcels.length > 0;
  const mapHeight = Math.max(
    MAP_BOARD_MIN_HEIGHT,
    ...mapData.parcels.map(({ parcel, beds, fruits }) => (Number(parcel.mapY) || 0) + Math.max(MAP_ROW_HEIGHT, (fruitMode
      ? estimatedFruitParcelHeight(fruits?.length || 0)
      : estimatedParcelHeight(state, parcel, mode, beds.length)) + 20)),
  );
  const mapContentHtml = fruitMode
    ? mapData.parcels.map(({ parcel, fruits }) => fruitParcelCard(state, parcel, fruits)).join('')
    : realMode
    ? mapRealLabelsHtml(state, mapData.parcels, mapPlan)
    : mapData.parcels.map(({ parcel, beds }) => parcelCard(state, parcel, beds, season, mode, maxBedLength, selection)).join('');

  const pageActions = !hasParcels
    ? `
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} ${esc(t('map.newParcel'))}</button>
      </div>
    `
    : fruitMode
      ? `
      <div class="page-actions">
        <button type="button" class="btn btn-soft" data-action="auto-layout-map">${icon('refresh', 16)} ${esc(t('map.reorganize'))}</button>
        <button type="button" class="btn btn-soft" data-action="print-map">${icon('print', 16)} ${esc(t('map.print.action'))}</button>
        <button type="button" class="btn btn-soft" data-action="open-map-plan">${icon('image', 16)} ${esc(t('map.plan.button'))}</button>
        <button type="button" class="btn btn-primary" data-action="new-fruit">${icon('plus', 16)} ${esc(t('fruits.new'))}</button>
      </div>
    `
      : `
      <div class="page-actions">
        ${(bedsMode || hydraulicMode) ? `
        <button type="button" class="btn btn-soft" data-action="print-map">${icon('print', 16)} ${esc(t('map.print.action'))}</button>
        ` : `
        <button type="button" class="btn btn-soft" data-action="auto-layout-map">${icon('refresh', 16)} ${esc(t('map.reorganize'))}</button>
        <button type="button" class="btn btn-soft" data-action="print-map">${icon('print', 16)} ${esc(t('map.print.action'))}</button>
        <button type="button" class="btn btn-soft" data-action="open-map-plan">${icon('image', 16)} ${esc(t('map.plan.button'))}</button>
        `}
        ${realMode ? `<button type="button" class="btn btn-soft" data-action="open-map-outlines">${icon('ruler', 16)} ${esc(t('map.real.outlines'))}</button>` : ''}
        <button type="button" class="btn btn-soft" data-action="new-planting">${icon('plus', 16)} ${esc(t('map.newPlanting'))}</button>
        <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} ${esc(t('map.newParcel'))}</button>
      </div>
    `;

  return `
    <section class="page-head map-page-head">
      <div>
        <p class="eyebrow">${esc(t(fruitMode ? 'fruits.eyebrow' : 'map.eyebrow'))}</p>
        <h2>${esc(t('map.title'))}</h2>
        <p class="page-sub">${esc(t(fruitMode ? 'map.fruits.subtitle' : hydraulicMode ? 'hydraulic.mapSubtitle' : 'map.subtitle', { season }))}</p>
      </div>
      ${pageActions}
    </section>

    ${hasParcels ? `
      <div class="map-toolbar">
        <div class="map-mode-switch" role="group" aria-label="${esc(t('map.mode.aria'))}">
          <button type="button" class="map-mode-btn ${mode === 'plan' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="plan" aria-pressed="${mode === 'plan'}">${esc(t('map.mode.plan'))}</button>
          <button type="button" class="map-mode-btn ${mode === 'cards' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="cards" aria-pressed="${mode === 'cards'}">${esc(t('map.mode.cards'))}</button>
          <button type="button" class="map-mode-btn ${mode === 'real' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="real" aria-pressed="${mode === 'real'}">${esc(t('map.mode.real'))}</button>
          <button type="button" class="map-mode-btn ${mode === 'beds' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="beds" aria-pressed="${mode === 'beds'}">${esc(t('map.mode.beds'))}</button>
          <button type="button" class="map-mode-btn ${mode === 'fruits' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="fruits" aria-pressed="${mode === 'fruits'}">${esc(t('map.mode.fruits'))}</button>
          <button type="button" class="map-mode-btn ${mode === 'hydraulic' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="hydraulic" aria-pressed="${mode === 'hydraulic'}">${esc(t('map.mode.hydraulic'))}</button>
        </div>
        <div class="map-legend">
          ${fruitMode ? `<span>${icon('tree', 14)} ${esc(t('map.fruits.legend'))}</span>` : hydraulicMode ? `<span>${icon('water', 14)} ${esc(t('hydraulic.mapLegendHint'))}</span>` : bedsMode ? `<span>${icon('sprout', 14)} ${esc(t('map.beds.legend'))}</span>
          <span>${icon('grip', 14)} ${esc(t('map.beds.dragHint'))}</span>` : `
          <span>${icon('grip', 14)} ${esc(t('map.legend.dragParcel'))}</span>
          <span>${icon('sprout', 14)} ${esc(t('map.legend.dragPlanting'))}</span>
          `}
          ${fruitMode ? '' : `
          <span>${icon('calendar', 14)} ${esc(t('map.legend.season', { season }))}</span>
          <span class="map-date-chip">${icon('clock', 14)} ${esc(t('map.date.viewing', { date: formatDate(referenceDate, { year: true }) }))}</span>
          `}
        </div>
        <div class="map-view-controls">
          ${(hydraulicMode || fruitMode) ? '' : `<button type="button" class="map-layers-toggle ${layersOpen ? 'is-open' : ''} ${activeFilterCount ? 'is-active' : ''}" data-action="toggle-map-layers" aria-expanded="${layersOpen}" aria-controls="map-layers-panel">${icon('layers', 15)} ${esc(t('map.layers.toggle'))}${activeFilterCount ? `<span class="map-layers-count">${activeFilterCount}</span>` : ''}</button>`}
          ${(bedsMode || hydraulicMode) ? '' : `
          <span class="map-legend-note">${esc(t('map.legend.save'))}</span>
          <div class="map-zoom" role="group" aria-label="${esc(t('map.zoom.aria'))}">
            <button type="button" class="map-zoom-btn" data-map-zoom-out aria-label="${esc(t('map.zoom.out'))}" title="${esc(t('map.zoom.out'))}">${icon('minus', 16)}</button>
            <span class="map-zoom-value" data-map-zoom-value aria-live="polite">100%</span>
            <button type="button" class="map-zoom-btn" data-map-zoom-in aria-label="${esc(t('map.zoom.in'))}" title="${esc(t('map.zoom.in'))}">${icon('plus', 16)}</button>
            <button type="button" class="map-zoom-fit" data-map-zoom-fit title="${esc(t('map.zoom.help'))}">${icon('fit', 15)} ${esc(t('map.zoom.fit'))}</button>
          </div>
          `}
        </div>
      </div>
      ${layersOpen && !hydraulicMode && !fruitMode ? mapLayersPanel(state, filters, activeFilterCount, referenceDate) : ''}
      ${realMode && mapPlan.photo ? `
        <div class="map-real-tools">
          <span class="map-real-tools-label">${icon('image', 15)} ${esc(t('map.real.toolsLabel'))} · ${formatNumber(mapPlan.bgScale * 100, 0)} % · ${formatNumber(mapPlan.bgRotate, 0)}°</span>
          <div class="map-real-tool-buttons">
            <button type="button" class="btn btn-sm ${bgAdjust ? 'btn-primary' : 'btn-soft'}" data-action="toggle-bg-adjust">${esc(t(bgAdjust ? 'map.real.done' : 'map.real.adjust'))}</button>
            ${bgAdjust ? `
              <button type="button" class="btn btn-sm btn-soft" data-action="map-bg-scale" data-delta="-0.05" title="${esc(t('map.real.smaller'))}" aria-label="${esc(t('map.real.smaller'))}">−</button>
              <button type="button" class="btn btn-sm btn-soft" data-action="map-bg-scale" data-delta="0.05" title="${esc(t('map.real.bigger'))}" aria-label="${esc(t('map.real.bigger'))}">+</button>
              <button type="button" class="btn btn-sm btn-soft" data-action="map-bg-rotate" data-delta="-5" title="${esc(t('map.real.rotateLeft'))}" aria-label="${esc(t('map.real.rotateLeft'))}">⟲</button>
              <button type="button" class="btn btn-sm btn-soft" data-action="map-bg-rotate" data-delta="5" title="${esc(t('map.real.rotateRight'))}" aria-label="${esc(t('map.real.rotateRight'))}">⟳</button>
              <button type="button" class="btn btn-sm btn-ghost" data-action="map-bg-reset">${esc(t('map.real.resetBg'))}</button>
            ` : ''}
          </div>
        </div>
      ` : ''}
      ${polygonEdit ? `
        <div class="map-polygon-bar">
          <span>${icon('ruler', 15)} ${esc(t('map.polygon.drawing', { name: polygonParcel?.name || t('map.parcelFallback'), count: polygonEdit.points.length }))}</span>
          <div class="map-polygon-bar-actions">
            <button type="button" class="btn btn-sm btn-ghost" data-action="undo-map-polygon-point" ${polygonEdit.points.length ? '' : 'disabled'}>${esc(t('map.polygon.undoPoint'))}</button>
            <button type="button" class="btn btn-sm btn-primary" data-action="finish-map-polygon" ${polygonEdit.points.length >= 3 ? '' : 'disabled'}>${esc(t('map.polygon.finish'))}</button>
            <button type="button" class="btn btn-sm" data-action="cancel-map-polygon">${esc(t('map.polygon.cancel'))}</button>
          </div>
        </div>
      ` : ''}
      ${(hydraulicMode ? hydraulicHasContent : mapData.parcels.length) ? ((bedsMode || hydraulicMode) ? `
        <div class="map-workspace beds-workspace ${hydraulicMode ? 'hydraulic-workspace' : ''} ${inspectorHtml ? 'has-inspector' : ''}">
          ${hydraulicMode ? hydraulicMapHtml(state) : bedsViewHtml(state, mapData)}
          ${inspectorHtml}
        </div>
        ${inspectorHtml ? `<button type="button" class="map-inspector-backdrop" data-action="map-close-inspector" aria-label="${esc(t('map.inspector.close'))}" tabindex="-1"></button>` : ''}
      ` : `
        <div class="map-workspace ${inspectorHtml ? 'has-inspector' : ''}">
          <div class="map-viewport" tabindex="0" aria-label="${esc(t('map.viewportAria'))}" title="${esc(t('map.zoom.help'))}">
            <div class="map-board ${realMode ? 'is-real' : ''}" style="width:${MAP_BOARD_WIDTH}px;height:${mapHeight}px">
              ${realMode && mapPlan.photo && mapPlan.show ? `<img class="map-plan-background map-real-background" src="${esc(mapPlan.photo)}" alt="" draggable="false" style="opacity:${mapPlan.opacity};transform:translate(${mapPlan.bgX}px, ${mapPlan.bgY}px) rotate(${mapPlan.bgRotate}deg) scale(${mapPlan.bgScale})">` : ''}
              ${mapPolygonsHtml(state, ui, mapHeight, realMode)}
              ${mapContentHtml}
              ${realMode ? `${mapScaleBarHtml(mapPlan.widthM, mapPlan.bgScale)}${mapNorthHtml(mapPlan)}` : ''}
              ${polygonEdit ? `<div class="map-polygon-draw-layer" aria-hidden="true"></div>` : ''}
              ${bgAdjust && !polygonEdit ? `<div class="map-bg-drag-layer" aria-hidden="true"></div>` : ''}
            </div>
          </div>
          ${inspectorHtml}
        </div>
        ${inspectorHtml ? `<button type="button" class="map-inspector-backdrop" data-action="map-close-inspector" aria-label="${esc(t('map.inspector.close'))}" tabindex="-1"></button>` : ''}
      `) : fruitMode ? `
        <section class="empty-state card map-filter-empty map-fruit-empty">
          <div class="empty-icon">${icon('tree', 34)}</div>
          <h3>${esc(t('map.fruits.emptyTitle'))}</h3>
          <p>${esc(t('map.fruits.emptyText'))}</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-action="new-fruit">${icon('plus', 16)} ${esc(t('fruits.new'))}</button>
            <button type="button" class="btn btn-soft" data-action="set-map-mode" data-mode="cards">${esc(t('map.mode.cards'))}</button>
          </div>
        </section>
      ` : `
        <section class="empty-state card map-filter-empty">
          <div class="empty-icon">${icon('filter', 34)}</div>
          <h3>${esc(t('map.layers.noResultsTitle'))}</h3>
          <p>${esc(t('map.layers.noResultsText'))}</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-action="clear-map-filters">${icon('refresh', 16)} ${esc(t('map.layers.clear'))}</button>
          </div>
        </section>
      `}
      ${bedsMode ? bedsPrintHtml(state, mapData, season, referenceDate) : hydraulicMode ? hydraulicPrintHtml(state, season, referenceDate) : fruitMode ? fruitPrintHtml(state, mapData.parcels, season) : mapPrintHtml(state, mapData.parcels, season, mode, maxBedLength)}
    ` : `
      <section class="empty-state card">
        <div class="empty-icon">${icon('map', 34)}</div>
        <h3>${esc(t('map.empty.title'))}</h3>
        <p>${esc(t('map.empty.text'))}</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} ${esc(t('map.empty.create'))}</button>
        </div>
      </section>
    `}
  `;
}
