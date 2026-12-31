import {
  bedCoverKindLabel,
  bedCoversForSeason,
  compareParcelMapPosition,
  getCrop,
  seasonPlantings,
  sunExposureLabel,
} from '../model.js';
import { t, tc } from '../i18n.js';
import { cropIconContent, esc, formatDate, formatNumber, icon } from '../utils.js';

function bedLocationInfo(state, bed) {
  const structure = (state.structures || []).find((item) => item.id === bed?.structureId);
  const type = structure?.type || (['tunnel', 'greenhouse'].includes(bed?.locationType) ? bed.locationType : 'open');
  const structureName = String(structure?.name || bed?.structureName || '').trim();
  const typeLabel = t(`forms.bed.location_${type}`);
  return {
    type,
    key: type === 'open' ? '0:open' : `${type === 'tunnel' ? '1' : '2'}:${type}:${structureName.toLocaleLowerCase()}`,
    iconName: type === 'open' ? 'sun' : type === 'tunnel' ? 'leaf' : 'home',
    displayName: type === 'open' || !structureName ? typeLabel : `${typeLabel} · ${structureName}`,
  };
}

export function renderParcels(state, ui) {
  const season = state.settings.season;
  const seasonPlantingsList = seasonPlantings(state, season);
  const seasonCovers = bedCoversForSeason(state, season);
  const parcels = state.parcels.slice().sort(compareParcelMapPosition);

  const parcelCards = parcels.map((parcel) => {
    const beds = state.beds.filter((bed) => bed.parcelId === parcel.id);
    const structures = (state.structures || []).filter((structure) => structure.parcelId === parcel.id);
    const area = beds.reduce((total, bed) => total + (Number(bed.lengthM) || 0) * (Number(bed.widthM) || 0), 0);
    const count = seasonPlantingsList.filter((planting) => beds.some((bed) => bed.id === planting.bedId)).length;
    const bedsOpen = ui.parcelBedsOpen?.[parcel.id] ?? beds.length <= 10;
    const parcelName = parcel.name || t('parcels.parcelFallback');
    const parcelMeta = t('parcels.parcelMeta', {
      beds: tc('units.bed', beds.length),
      area: formatNumber(area, 1),
      plantings: tc('units.planting', count),
      season,
    });
    return `
      <section class="card parcel-card">
        <div class="parcel-head">
          <div class="parcel-title">
            <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
            <div>
              <h3>${esc(parcelName)}</h3>
              <p class="muted">${esc(parcelMeta)}</p>
            </div>
          </div>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-parcel" data-id="${esc(parcel.id)}" title="${esc(t('parcels.editParcel'))}" aria-label="${esc(t('parcels.editParcelAria', { name: parcelName }))}">${icon('edit', 17)}</button>
            <button class="icon-btn danger" data-action="delete-parcel" data-id="${esc(parcel.id)}" title="${esc(t('parcels.deleteParcel'))}" aria-label="${esc(t('parcels.deleteParcelAria', { name: parcelName }))}">${icon('trash', 17)}</button>
          </div>
        </div>
        ${parcel.notes ? `<p class="parcel-notes">${esc(parcel.notes)}</p>` : ''}
        <div class="parcel-structures">
          <span class="parcel-structures-label">${icon('home', 14)} ${esc(t('parcels.structures.label'))}</span>
          ${structures.map((structure) => `
            <span class="structure-chip">
              ${icon(structure.type === 'greenhouse' ? 'home' : 'leaf', 13)}
              <strong>${esc(structure.name)}</strong>
              <small>${esc(t(`forms.bed.location_${structure.type}`))}</small>
              <button type="button" class="icon-btn" data-action="edit-structure" data-id="${esc(structure.id)}" title="${esc(t('parcels.structures.edit'))}" aria-label="${esc(t('parcels.structures.editAria', { name: structure.name }))}">${icon('edit', 13)}</button>
              <button type="button" class="icon-btn danger" data-action="delete-structure" data-id="${esc(structure.id)}" title="${esc(t('parcels.structures.delete'))}" aria-label="${esc(t('parcels.structures.deleteAria', { name: structure.name }))}">${icon('trash', 13)}</button>
            </span>
          `).join('')}
          <button type="button" class="btn btn-soft btn-sm" data-action="new-structure" data-parcel-id="${esc(parcel.id)}">${icon('plus', 13)} ${esc(t('parcels.structures.add'))}</button>
        </div>
        <div class="parcel-beds">
          <button type="button" class="parcel-beds-toggle" data-action="toggle-parcel-beds" data-id="${esc(parcel.id)}" aria-expanded="${bedsOpen}" aria-controls="beds-${esc(parcel.id)}">
            <span class="parcel-beds-label">${icon('layers', 15)} ${esc(t('parcels.bedsToggle', { count: beds.length }))}</span>
            <span class="parcel-beds-hint"><span class="show">${esc(t('parcels.show'))}</span><span class="hide">${esc(t('parcels.hide'))}</span>${icon('chevronRight', 14, 'parcel-beds-chevron')}</span>
          </button>
          <div class="bed-list" id="beds-${esc(parcel.id)}" ${bedsOpen ? '' : 'hidden'}>
            ${beds.length === 0 ? `<p class="hint">${esc(t('parcels.noBeds'))}</p>` : (() => {
              let lastLocationKey = '';
              return beds.slice().sort((a, b) => bedLocationInfo(state, a).key.localeCompare(bedLocationInfo(state, b).key)).map((bed) => {
            const bedPlantings = seasonPlantingsList.filter((planting) => planting.bedId === bed.id);
            const crops = [...new Set(bedPlantings.map((planting) => getCrop(state, planting.cropId)).filter(Boolean))];
            const bedArea = (Number(bed.lengthM) || 0) * (Number(bed.widthM) || 0);
            const bedCovers = seasonCovers.filter((cover) => cover.bedId === bed.id);
            const bedName = bed.name || t('parcels.bedFallback');
            const location = bedLocationInfo(state, bed);
            const locationHeader = location.key === lastLocationKey ? '' : `
              <div class="bed-location-head">
                <span class="bed-location-icon">${icon(location.iconName, 14)}</span>
                <strong>${esc(location.displayName)}</strong>
                <span class="bed-location-count">${esc(tc('units.bed', beds.filter((item) => bedLocationInfo(state, item).key === location.key).length))}</span>
              </div>`;
            lastLocationKey = location.key;
            return `
              ${locationHeader}
              <div class="bed-row">
                <div class="bed-main">
                  <span class="bed-icon">${icon('layers', 17)}</span>
                  <div>
                    <strong>${esc(bedName)}</strong>
                    <span class="muted">${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m · ${formatNumber(bedArea, 1)} m²</span>
                    <span class="bed-traits">
                      <span class="bed-trait">${icon('sun', 12)} ${esc(sunExposureLabel(bed.sunExposure))}</span>
                      ${bedCovers.map((cover) => `<span class="bed-trait bed-trait-cover">${esc(bedCoverKindLabel(cover.kind))}${cover.species ? `: ${esc(cover.species)}` : ''}</span>`).join('')}
                    </span>
                  </div>
                </div>
                <div class="bed-crops">
                  ${crops.length === 0
                    ? `<span class="muted small">${esc(t('parcels.noCropsSeason', { season }))}</span>`
                    : crops.slice(0, 3).map((crop) => `
                        <span class="crop-chip" style="--crop-color:${esc(crop.color || '#4f8a5b')}">
                          <span>${cropIconContent(crop, 16)}</span>${esc(crop.name)}
                        </span>
                      `).join('') + (crops.length > 3 ? `<span class="muted small">+${crops.length - 3}</span>` : '')}
                </div>
                <div class="row-actions">
                  <button class="icon-btn" data-action="duplicate-bed" data-id="${esc(bed.id)}" title="${esc(t('parcels.copyBed'))}" aria-label="${esc(t('parcels.copyBedAria', { name: bedName }))}">${icon('copy', 16)}</button>
                  <button class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="${esc(t('parcels.editBed'))}" aria-label="${esc(t('parcels.editBedAria', { name: bedName }))}">${icon('edit', 16)}</button>
                  <button class="icon-btn danger" data-action="delete-bed" data-id="${esc(bed.id)}" title="${esc(t('parcels.deleteBed'))}" aria-label="${esc(t('parcels.deleteBedAria', { name: bedName }))}">${icon('trash', 16)}</button>
                </div>
              </div>
            `;
              }).join('');
            })()}
          </div>
        </div>
        <div class="card-foot">
          <button class="btn btn-soft btn-sm" data-action="new-bed" data-parcel-id="${esc(parcel.id)}">${icon('plus', 15)} ${esc(t('parcels.addBed'))}</button>
        </div>
      </section>
    `;
  }).join('');

  const soilSection = `
    <section class="card soil-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('parcels.soil.eyebrow'))}</p>
          <h3>${esc(t('parcels.soil.title'))}</h3>
          <p class="hint">${esc(t('parcels.soil.hint'))}</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-bed-cover">${icon('plus', 15)} ${esc(t('parcels.soil.add'))}</button>
      </div>
      ${seasonCovers.length === 0 ? `
        <p class="muted">${esc(t('parcels.soil.empty', { season }))}</p>
      ` : `
        <div class="soil-list">
          ${seasonCovers.map((cover) => {
            const bed = state.beds.find((item) => item.id === cover.bedId);
            const parcel = bed ? state.parcels.find((item) => item.id === bed.parcelId) : null;
            const kind = bedCoverKindLabel(cover.kind);
            const bedName = bed?.name || t('parcels.soil.bedFallback');
            return `
              <div class="soil-row">
                <span class="soil-icon">${icon(cover.kind === 'rest' ? 'refresh' : 'leaf', 16)}</span>
                <div class="soil-main">
                  <strong>${esc(bed?.name || t('parcels.bedFallback'))} · ${esc(kind)}${cover.species ? ` (${esc(cover.species)})` : ''}</strong>
                  <span class="muted">${esc(parcel?.name || t('parcels.soil.parcelFallback'))} · ${formatDate(cover.fromDate, { year: true })} → ${formatDate(cover.toDate, { year: true })}</span>
                  ${cover.notes ? `<span class="table-sub">${esc(cover.notes)}</span>` : ''}
                </div>
                <div class="row-actions">
                  <button type="button" class="icon-btn" data-action="edit-bed-cover" data-id="${esc(cover.id)}" title="${esc(t('parcels.soil.edit'))}" aria-label="${esc(t('parcels.soil.editAria', { kind, bed: bedName }))}">${icon('edit', 15)}</button>
                  <button type="button" class="icon-btn danger" data-action="delete-bed-cover" data-id="${esc(cover.id)}" title="${esc(t('parcels.soil.delete'))}" aria-label="${esc(t('parcels.soil.deleteAria', { kind, bed: bedName }))}">${icon('trash', 15)}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </section>
  `;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('parcels.eyebrow'))}</p>
        <h2>${esc(t('parcels.title'))}</h2>
        <p class="page-sub">${esc(t('parcels.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/mapa">${icon('map', 16)} ${esc(t('parcels.viewMap'))}</a>
        <button class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} ${esc(t('parcels.newParcel'))}</button>
      </div>
    </section>

    ${parcels.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('layers', 34)}</div>
        <h3>${esc(t('parcels.empty.title'))}</h3>
        <p>${esc(t('parcels.empty.text'))}</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} ${esc(t('parcels.empty.create'))}</button>
        </div>
      </section>
    ` : `
      <div class="stack">
        ${parcelCards}
      </div>
    `}
    ${soilSection}
  `;
}
