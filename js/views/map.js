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
  getVariety,
  seasonPlantings,
  sunExposureLabel,
} from '../model.js';
import { cropIconContent, esc, formatNumber, icon } from '../utils.js';

function plantingChip(state, planting) {
  const crop = getCrop(state, planting.cropId);
  if (!crop) return '';
  const variety = getVariety(state, planting.varietyId);
  const label = [crop.name, variety?.name].filter(Boolean).join(' · ');
  return `
    <button type="button"
      class="map-planting"
      data-action="edit-planting"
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

function parcelCard(state, parcel, seasonPlantingsList, season) {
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
      return `
        <div class="map-bed" data-bed-id="${esc(bed.id)}" data-bed-name="${esc(bedName)}">
          <div class="map-bed-head">
            <div>
              <strong>${esc(bedName)}</strong>
              <span class="muted">${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m · ${icon('sun', 11)} ${esc(sunExposureLabel(bed.sunExposure))}</span>
              ${bedCovers.length ? `<span class="map-bed-cover">${esc(bedCovers.map((cover) => `${bedCoverKindLabel(cover.kind)}${cover.species ? `: ${cover.species}` : ''}`).join(' · '))}</span>` : ''}
            </div>
            <button type="button" class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="${esc(t('map.editBed'))}" aria-label="${esc(t('map.editBedAria', { name: bedName }))}">${icon('edit', 14)}</button>
          </div>
          <div class="map-bed-crops">
            ${bedPlantings.length
              ? bedPlantings.map((planting) => plantingChip(state, planting)).join('')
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

function estimatedParcelHeight(state, parcel) {
  const beds = state.beds.filter((bed) => bed.parcelId === parcel.id).length;
  return 140 + beds * 86;
}

export function renderMap(state) {
  const season = state.settings.season;
  const seasonPlantingsList = seasonPlantings(state, season);
  const parcels = state.parcels;
  const hasParcels = parcels.length > 0;
  const mapHeight = Math.max(
    MAP_BOARD_MIN_HEIGHT,
    ...parcels.map((parcel) => (Number(parcel.mapY) || 0) + Math.max(MAP_ROW_HEIGHT, estimatedParcelHeight(state, parcel) + 20)),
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
      <div class="map-viewport" tabindex="0" aria-label="${esc(t('map.viewportAria'))}" title="${esc(t('map.zoom.help'))}">
        <div class="map-board" style="width:${MAP_BOARD_WIDTH}px;height:${mapHeight}px">
          ${parcels.map((parcel) => parcelCard(state, parcel, seasonPlantingsList, season)).join('')}
        </div>
      </div>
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
