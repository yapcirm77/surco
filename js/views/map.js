import {
  MAP_BOARD_MIN_HEIGHT,
  MAP_BOARD_WIDTH,
  MAP_CARD_WIDTH,
  MAP_ROW_HEIGHT,
} from '../constants.js';
import { t, tc } from '../i18n.js';
import {
  bedCoverKindLabel,
  bedCoversForSeason,
  getCrop,
  getParcel,
  getVariety,
  seasonPlantings,
  sunExposureLabel,
} from '../model.js';
import { cropIconContent, esc, formatDate, formatNumber, icon } from '../utils.js';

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
    return stored?.mode === 'plan' ? 'plan' : 'cards';
  } catch {
    return 'cards';
  }
}

function planBedHtml(state, bed, bedPlantings, bedCovers, bedName, maxBedLength, selectedPlantingId = '', bedSelected = false) {
  const occupancy = mapBedOccupancy(bed, bedPlantings);
  const { length: bedLength, used, free, overflow } = occupancy;
  const mixed = Boolean(bed.mapMixed);
  const basis = Math.max(bedLength, used, 0.1);
  const orientation = bed.mapOrientation === 'vertical' ? 'vertical' : 'horizontal';
  const ratio = Math.max(0.001, bedLength / Math.max(1, maxBedLength));
  const usedText = `${formatNumber(used, 1)} m`;
  const totalText = `${formatNumber(bedLength, 1)} m`;
  let segments = '';

  bedPlantings.forEach((planting) => {
    const crop = getCrop(state, planting.cropId);
    if (!crop) return;
    const variety = getVariety(state, planting.varietyId);
    const meters = Math.max(0, Number(planting.lengthM) || 0);
    const share = meters / basis * 100;
    if (share <= 0) return;
    segments += `
      <button type="button"
        class="plan-seg ${planting.id === selectedPlantingId ? 'is-selected' : ''}"
        data-id="${esc(planting.id)}"
        data-map-drag-planting
        title="${esc(t('map.chipTitle'))}"
        style="${mixed ? '' : `flex:0 0 ${share.toFixed(2)}%;`}--crop-color:${esc(crop.color || '#4f8a5b')}">
        <span class="plan-seg-name">${esc(crop.name)}${variety ? ` · ${esc(variety.name)}` : ''}</span>
        <span class="plan-seg-meta">${esc(formatNumber(meters, 1))} m</span>
      </button>
    `;
  });

  if (!bedPlantings.length) {
    segments = `<span class="plan-seg plan-seg-empty"${mixed ? '' : ' style="flex:0 0 100%"'}><span class="plan-seg-name">${esc(t('map.plan.emptyBed'))}</span></span>`;
  } else if (free > 0.0001) {
    segments += `<span class="plan-seg plan-seg-empty"${mixed ? '' : ` style="flex:0 0 ${(free / basis * 100).toFixed(2)}%"`}><span class="plan-seg-name">${esc(t('map.plan.free', { amount: `${formatNumber(free, 1)} m` }))}</span></span>`;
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
          <span class="muted">${formatNumber(bedLength, 1)} × ${formatNumber(bed.widthM, 1)} m · ${icon('sun', 11)} ${esc(sunExposureLabel(bed.sunExposure))}</span>
          ${mixed ? `<span class="map-mixed-badge">${esc(t('map.plan.mixed'))}</span>` : ''}
          ${bedCovers.length ? `<span class="map-bed-cover">${esc(bedCovers.map((cover) => `${bedCoverKindLabel(cover.kind)}${cover.species ? `: ${cover.species}` : ''}`).join(' · '))}</span>` : ''}
        </div>
        <button type="button" class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="${esc(t('map.editBed'))}" aria-label="${esc(t('map.editBedAria', { name: bedName }))}">${icon('edit', 14)}</button>
      </div>
      <div class="plan-bed-stage">
        <div class="plan-bed-track" title="${esc(t('map.plan.used', { used: usedText, total: totalText }))}" aria-label="${esc(t('map.plan.used', { used: usedText, total: totalText }))}">
          ${segments}
        </div>
      </div>
      <div class="plan-bed-foot ${overflow > 0 ? 'is-overflow' : ''}">
        <span>${esc(t('map.plan.used', { used: usedText, total: totalText }))}</span>
        <strong>${overflow > 0.0001 ? esc(t('map.plan.overflow', { amount: `${formatNumber(overflow, 1)} m` })) : mixed ? esc(t('map.plan.mixed')) : esc(t('map.plan.free', { amount: `${formatNumber(free, 1)} m` }))}</strong>
      </div>
    </div>
  `;
}

function parcelCard(state, parcel, seasonPlantingsList, season, mode = 'cards', maxBedLength = 1, selection = null) {
  const beds = state.beds.filter((bed) => bed.parcelId === parcel.id);
  const mapX = Math.max(0, Math.min(MAP_BOARD_WIDTH - MAP_CARD_WIDTH, Number(parcel.mapX) || 0));
  const mapY = Math.max(0, Number(parcel.mapY) || 0);
  const plantingCount = beds.reduce(
    (total, bed) => total + seasonPlantingsList.filter((planting) => planting.bedId === bed.id).length,
    0,
  );
  const parcelName = parcel.name || t('map.parcelFallback');

  const bedHtml = beds.length === 0
    ? `<p class="hint">${esc(t('map.noBeds'))}</p>`
    : beds.map((bed) => {
      const bedPlantings = seasonPlantingsList.filter((planting) => planting.bedId === bed.id);
      const bedCovers = bedCoversForSeason(state, season).filter((cover) => cover.bedId === bed.id);
      const bedName = bed.name || t('map.bedFallback');
      const bedSelected = selection?.bedId === bed.id;
      if (mode === 'plan') return planBedHtml(state, bed, bedPlantings, bedCovers, bedName, maxBedLength, selection?.plantingId || '', bedSelected);
      return `
        <div class="map-bed ${bedSelected ? 'is-selected' : ''}" data-bed-id="${esc(bed.id)}" data-bed-name="${esc(bedName)}">
          <div class="map-bed-head">
            <div>
              <strong>${esc(bedName)}</strong>
              <span class="muted">${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m · ${icon('sun', 11)} ${esc(sunExposureLabel(bed.sunExposure))}</span>
              ${bed.mapMixed ? `<span class="map-mixed-badge">${esc(t('map.plan.mixed'))}</span>` : ''}
              ${bedCovers.length ? `<span class="map-bed-cover">${esc(bedCovers.map((cover) => `${bedCoverKindLabel(cover.kind)}${cover.species ? `: ${cover.species}` : ''}`).join(' · '))}</span>` : ''}
            </div>
            <button type="button" class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="${esc(t('map.editBed'))}" aria-label="${esc(t('map.editBedAria', { name: bedName }))}">${icon('edit', 14)}</button>
          </div>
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
              beds: tc('units.bed', beds.length),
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

function estimatedParcelHeight(state, parcel, mode = 'cards') {
  const beds = state.beds.filter((bed) => bed.parcelId === parcel.id).length;
  return mode === 'plan' ? 150 + beds * 170 : 140 + beds * 86;
}

function mapBedOccupancy(bed, bedPlantings) {
  const length = Math.max(0.1, Number(bed.lengthM) || 0);
  const lengths = bedPlantings.map((planting) => Math.max(0, Number(planting.lengthM) || 0));
  const used = bed.mapMixed ? Math.max(0, ...lengths) : lengths.reduce((total, value) => total + value, 0);
  return {
    length,
    used,
    free: Math.max(0, length - used),
    overflow: Math.max(0, used - length),
    percent: Math.min(100, Math.round(used / length * 100)),
  };
}

function mapInspectorMetrics(bed, occupancy) {
  return `
    <div class="map-inspector-metrics">
      <div class="map-inspector-metric">
        <span>${esc(t('map.inspector.used'))}</span>
        <strong>${formatNumber(occupancy.used, 1)} / ${formatNumber(occupancy.length, 1)} m</strong>
      </div>
      <div class="map-inspector-metric">
        <span>${occupancy.overflow > 0.0001 ? esc(t('map.inspector.overflow')) : esc(t('map.inspector.free'))}</span>
        <strong>${formatNumber(occupancy.overflow > 0.0001 ? occupancy.overflow : occupancy.free, 1)} m</strong>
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
  `;
}

function mapInspectorClose() {
  return `<button type="button" class="icon-btn" data-action="map-close-inspector" aria-label="${esc(t('map.inspector.close'))}" title="${esc(t('map.inspector.close'))}">${icon('x', 16)}</button>`;
}

function mapBedInspector(state, bed, parcel, bedPlantings, season) {
  const occupancy = mapBedOccupancy(bed, bedPlantings);
  const bedName = bed.name || t('map.bedFallback');
  const parcelName = parcel?.name || t('map.parcelFallback');
  const rows = bedPlantings.map((planting) => {
    const crop = getCrop(state, planting.cropId);
    if (!crop) return '';
    const variety = getVariety(state, planting.varietyId);
    const harvest = planting.harvestStart ? formatDate(planting.harvestStart) : '—';
    return `
      <button type="button" class="map-inspector-crop" data-action="map-select-planting" data-id="${esc(planting.id)}">
        <span class="map-inspector-swatch" style="background:${esc(crop.color || '#4f8a5b')}"></span>
        <span class="map-inspector-crop-copy">
          <span class="name">${esc(crop.name)}${variety ? ` · ${esc(variety.name)}` : ''}</span>
          <span class="detail">${formatNumber(planting.lengthM, 1)} m · ${esc(t('map.inspector.harvest', { date: harvest }))}</span>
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
      ${bed.mapMixed ? `<p class="map-mixed-note">${esc(t('map.inspector.mixedNote'))}</p>` : ''}
      ${mapInspectorMetrics(bed, occupancy)}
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
      <p class="map-inspector-sown">${esc(t('map.inspector.sown', { date: formatDate(planting.sowDate, { year: true }) }))}</p>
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

export function renderMap(state, ui = {}) {
  const mode = readMapMode();
  const season = state.settings.season;
  const seasonPlantingsList = seasonPlantings(state, season);
  const parcels = state.parcels;
  const maxBedLength = Math.max(1, ...state.beds.map((bed) => Number(bed.lengthM) || 0));
  const rawSelection = ui.map?.selection;
  let selectedBed = null;
  let selectedPlanting = null;
  if (rawSelection?.type === 'planting') {
    selectedPlanting = state.plantings.find((planting) => planting.id === rawSelection.id) || null;
    selectedBed = selectedPlanting ? state.beds.find((bed) => bed.id === selectedPlanting.bedId) || null : null;
  } else if (rawSelection?.type === 'bed') {
    selectedBed = state.beds.find((bed) => bed.id === rawSelection.id) || null;
  }
  if (rawSelection && !selectedBed && ui.map) ui.map.selection = null;
  const selection = selectedBed ? { bedId: selectedBed.id, plantingId: selectedPlanting?.id || '' } : null;
  const selectedParcel = selectedBed ? getParcel(state, selectedBed.parcelId) : null;
  const inspectorHtml = selectedBed
    ? (selectedPlanting
      ? mapPlantingInspector(state, selectedPlanting, selectedBed, selectedParcel, season)
      : mapBedInspector(state, selectedBed, selectedParcel, seasonPlantingsList.filter((planting) => planting.bedId === selectedBed.id), season))
    : '';
  const hasParcels = parcels.length > 0;
  const mapHeight = Math.max(
    MAP_BOARD_MIN_HEIGHT,
    ...parcels.map((parcel) => (Number(parcel.mapY) || 0) + Math.max(MAP_ROW_HEIGHT, estimatedParcelHeight(state, parcel, mode) + 20)),
  );

  const pageActions = hasParcels
    ? `
      <div class="page-actions">
        <button type="button" class="btn btn-soft" data-action="auto-layout-map">${icon('refresh', 16)} ${esc(t('map.reorganize'))}</button>
        <button type="button" class="btn btn-soft" data-action="new-planting">${icon('plus', 16)} ${esc(t('map.newPlanting'))}</button>
        <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} ${esc(t('map.newParcel'))}</button>
      </div>
    `
    : `
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} ${esc(t('map.newParcel'))}</button>
      </div>
    `;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('map.eyebrow'))}</p>
        <h2>${esc(t('map.title'))}</h2>
        <p class="page-sub">${esc(t('map.subtitle', { season }))}</p>
      </div>
      ${pageActions}
    </section>

    ${hasParcels ? `
      <div class="map-toolbar">
        <div class="map-mode-switch" role="group" aria-label="${esc(t('map.mode.aria'))}">
          <button type="button" class="map-mode-btn ${mode === 'plan' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="plan" aria-pressed="${mode === 'plan'}">${esc(t('map.mode.plan'))}</button>
          <button type="button" class="map-mode-btn ${mode === 'cards' ? 'is-active' : ''}" data-action="set-map-mode" data-mode="cards" aria-pressed="${mode === 'cards'}">${esc(t('map.mode.cards'))}</button>
        </div>
        <div class="map-legend">
          <span>${icon('grip', 14)} ${esc(t('map.legend.dragParcel'))}</span>
          <span>${icon('sprout', 14)} ${esc(t('map.legend.dragPlanting'))}</span>
          <span>${icon('calendar', 14)} ${esc(t('map.legend.season', { season }))}</span>
        </div>
        <div class="map-view-controls">
          <span class="map-legend-note">${esc(t('map.legend.save'))}</span>
          <div class="map-zoom" role="group" aria-label="${esc(t('map.zoom.aria'))}">
            <button type="button" class="map-zoom-btn" data-map-zoom-out aria-label="${esc(t('map.zoom.out'))}" title="${esc(t('map.zoom.out'))}">${icon('minus', 16)}</button>
            <span class="map-zoom-value" data-map-zoom-value aria-live="polite">100%</span>
            <button type="button" class="map-zoom-btn" data-map-zoom-in aria-label="${esc(t('map.zoom.in'))}" title="${esc(t('map.zoom.in'))}">${icon('plus', 16)}</button>
            <button type="button" class="map-zoom-fit" data-map-zoom-fit title="${esc(t('map.zoom.help'))}">${icon('fit', 15)} ${esc(t('map.zoom.fit'))}</button>
          </div>
        </div>
      </div>
      <div class="map-workspace ${inspectorHtml ? 'has-inspector' : ''}">
        <div class="map-viewport" tabindex="0" aria-label="${esc(t('map.viewportAria'))}" title="${esc(t('map.zoom.help'))}">
          <div class="map-board" style="width:${MAP_BOARD_WIDTH}px;height:${mapHeight}px">
            ${parcels.map((parcel) => parcelCard(state, parcel, seasonPlantingsList, season, mode, maxBedLength, selection)).join('')}
          </div>
        </div>
        ${inspectorHtml}
      </div>
      ${inspectorHtml ? `<button type="button" class="map-inspector-backdrop" data-action="map-close-inspector" aria-label="${esc(t('map.inspector.close'))}" tabindex="-1"></button>` : ''}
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
