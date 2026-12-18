import {
  MAP_BOARD_MIN_HEIGHT,
  MAP_BOARD_WIDTH,
  MAP_CARD_WIDTH,
  MAP_ROW_HEIGHT,
} from '../constants.js';
import {
  bedCoverKindLabel,
  bedCoversForSeason,
  getCrop,
  seasonPlantings,
  sunExposureLabel,
} from '../model.js';
import { cropIconContent, esc, formatNumber, icon, pluralize } from '../utils.js';

function plantingChip(state, planting) {
  const crop = getCrop(state, planting.cropId);
  if (!crop) return '';
  const variety = planting.varietyId
    ? (state.varieties || []).find((item) => item.id === planting.varietyId)
    : null;
  const label = [crop.name, variety?.name].filter(Boolean).join(' · ');
  return `
    <button type="button"
      class="map-planting"
      data-action="edit-planting"
      data-id="${esc(planting.id)}"
      data-map-drag-planting
      title="Arrastra para mover la siembra o pulsa para editarla"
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

  const bedHtml = beds.length === 0
    ? '<p class="hint">Esta parcela aún no tiene bancales. Añade el primero para verlo en el mapa.</p>'
    : beds.map((bed) => {
      const bedPlantings = seasonPlantingsList.filter((planting) => planting.bedId === bed.id);
      const bedCovers = bedCoversForSeason(state, season).filter((cover) => cover.bedId === bed.id);
      return `
        <div class="map-bed" data-bed-id="${esc(bed.id)}" data-bed-name="${esc(bed.name || 'Bancal')}">
          <div class="map-bed-head">
            <div>
              <strong>${esc(bed.name || 'Bancal')}</strong>
              <span class="muted">${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m · ${icon('sun', 11)} ${esc(sunExposureLabel(bed.sunExposure))}</span>
              ${bedCovers.length ? `<span class="map-bed-cover">${esc(bedCovers.map((cover) => `${bedCoverKindLabel(cover.kind)}${cover.species ? `: ${cover.species}` : ''}`).join(' · '))}</span>` : ''}
            </div>
            <button type="button" class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="Editar bancal" aria-label="Editar bancal ${esc(bed.name)}">${icon('edit', 14)}</button>
          </div>
          <div class="map-bed-crops">
            ${bedPlantings.length
              ? bedPlantings.map((planting) => plantingChip(state, planting)).join('')
              : `<span class="muted small">Sin cultivos en ${esc(season)}</span>`}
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
          aria-label="Mover parcela ${esc(parcel.name || 'Parcela')}"
          title="Arrastra para mover la parcela">${icon('grip', 16)}</button>
        <div class="map-parcel-title">
          <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
          <div>
            <h3>${esc(parcel.name || 'Parcela')}</h3>
            <p class="muted">${beds.length} ${pluralize(beds.length, 'bancal', 'bancales')} · ${plantingCount} ${pluralize(plantingCount, 'siembra', 'siembras')} en ${esc(season)}</p>
          </div>
        </div>
        <button type="button" class="icon-btn" data-action="edit-parcel" data-id="${esc(parcel.id)}" title="Editar parcela" aria-label="Editar parcela ${esc(parcel.name)}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-parcel" data-id="${esc(parcel.id)}" title="Eliminar parcela" aria-label="Eliminar parcela ${esc(parcel.name)}">${icon('trash', 16)}</button>
      </header>
      <div class="map-parcel-beds">${bedHtml}</div>
      <div class="map-parcel-foot">
        <button type="button" class="btn btn-soft btn-sm" data-action="new-bed" data-parcel-id="${esc(parcel.id)}">${icon('plus', 14)} Añadir bancal</button>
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
        <button type="button" class="btn btn-soft" data-action="auto-layout-map">${icon('refresh', 16)} Reorganizar</button>
        <button type="button" class="btn btn-soft" data-action="new-planting">${icon('plus', 16)} Nueva siembra</button>
        <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} Nueva parcela</button>
      </div>
    `
    : `
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} Nueva parcela</button>
      </div>
    `;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Estructura</p>
        <h2>Mapa de campo</h2>
        <p class="page-sub">Arrastra las parcelas desde el asa para colocarlas en el terreno y mueve las siembras de un bancal a otro. El mapa muestra la temporada ${esc(season)}.</p>
      </div>
      ${pageActions}
    </section>

    ${hasParcels ? `
      <div class="map-toolbar">
        <div class="map-legend">
          <span>${icon('grip', 14)} Arrastra el asa de una parcela</span>
          <span>${icon('sprout', 14)} Arrastra una siembra a otro bancal</span>
          <span>${icon('calendar', 14)} Temporada ${esc(season)}</span>
        </div>
        <span class="map-legend-note">Los cambios se guardan al soltar.</span>
      </div>
      <div class="map-viewport" tabindex="0" aria-label="Mapa de campo con parcelas y bancales">
        <div class="map-board" style="width:${MAP_BOARD_WIDTH}px;height:${mapHeight}px">
          ${parcels.map((parcel) => parcelCard(state, parcel, seasonPlantingsList, season)).join('')}
        </div>
      </div>
    ` : `
      <section class="empty-state card">
        <div class="empty-icon">${icon('map', 34)}</div>
        <h3>Aún no hay un mapa</h3>
        <p>Crea una parcela, añade sus bancales y colócalos en el mapa. Después podrás mover las siembras entre bancales con solo arrastrarlas.</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} Crear mi primera parcela</button>
        </div>
      </section>
    `}
  `;
}
