import { getBed, getCrop, getParcel, getVariety, rotationConflict, seasonPlantings } from '../model.js';
import { t, tc } from '../i18n.js';
import { cropIconContent, esc, formatDate, formatNumber, icon } from '../utils.js';

function rotationCell(state, bed, season, years, currentSeason) {
  const plantings = state.plantings.filter((planting) => planting.bedId === bed.id && Number(planting.season) === season);
  if (plantings.length === 0) {
    return `<div class="rot-year ${season === currentSeason ? 'is-current' : ''} is-empty">
      <span class="rot-year-label">${season}</span>
      <span class="rot-empty">${esc(t('rotations.emptyCell'))}</span>
    </div>`;
  }
  return `<div class="rot-year ${season === currentSeason ? 'is-current' : ''}">
    <span class="rot-year-label">${season}</span>
    <div class="rot-year-crops">
      ${plantings.map((planting) => {
        const crop = getCrop(state, planting.cropId);
        const variety = getVariety(state, planting.varietyId);
        return `<span class="rot-crop" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">
        <span class="rot-crop-emoji">${cropIconContent(crop, 16)}</span>
          <span class="rot-crop-name">${esc(crop?.name || t('rotations.cropFallback'))}</span>
          ${variety ? `<span class="rot-crop-variety">${esc(variety.name)}</span>` : ''}
        </span>`;
      }).join('')}
    </div>
  </div>`;
}

export function renderRotations(state, ui) {
  const season = state.settings.season;
  const minYears = state.settings.rotationYears;
  const years = [season - 3, season - 2, season - 1, season];
  const currentPlantings = seasonPlantings(state, season);
  const alerts = currentPlantings
    .map((planting) => ({ planting, conflict: rotationConflict(state, planting) }))
    .filter((entry) => entry.conflict);

  const bedCards = state.beds.map((bed) => {
    const parcel = getParcel(state, bed.parcelId);
    const parcelAlerts = alerts.filter(({ planting }) => planting.bedId === bed.id);
    const bedName = bed.name || t('rotations.bedFallback');
    return `
      <section class="card rotation-card">
        <div class="rotation-head">
          <div class="parcel-title">
            <span class="parcel-dot" style="background:${esc(parcel?.color || '#4f8a5b')}"></span>
            <div>
              <h3>${esc(bedName)}</h3>
              <p class="muted">${esc(parcel?.name || t('rotations.noParcel'))} · ${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m</p>
            </div>
          </div>
          ${parcelAlerts.length > 0 ? `<span class="badge badge-danger">${icon('alert', 13)} ${esc(tc('rotations.alert', parcelAlerts.length))}</span>` : `<span class="badge badge-ok">${icon('check', 13)} ${esc(t('rotations.correct'))}</span>`}
        </div>
        <div class="rot-grid" role="group" aria-label="${esc(t('rotations.historyAria', { bed: bedName }))}">
          ${years.map((year) => rotationCell(state, bed, year, years, season)).join('')}
        </div>
        ${parcelAlerts.map(({ planting, conflict }) => `
          <div class="rot-warning">
            ${icon('alert', 15)}
            <p>${esc(t('rotations.warning', {
              family: conflict.family,
              crop: conflict.priorCrop?.name || t('rotations.otherCrop'),
              date: formatDate(conflict.priorDate, { year: true }),
              years: tc('units.year', minYears),
            }))}</p>
          </div>
        `).join('')}
      </section>
    `;
  }).join('');

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('rotations.eyebrow'))}</p>
        <h2>${esc(t('rotations.title'))}</h2>
        <p class="page-sub">${esc(t('rotations.subtitle', { years: tc('units.year', minYears) }))} <a href="#/ajustes">${esc(t('rotations.changeSettings'))}</a>.</p>
      </div>
    </section>

    <section class="card rotation-summary ${alerts.length ? 'has-alerts' : ''}">
      <div class="rotation-summary-title">
        <span class="empty-icon ${alerts.length ? 'alert' : ''}">${icon(alerts.length ? 'alert' : 'check', 22)}</span>
        <div>
          <h3>${esc(alerts.length === 0 ? t('rotations.summary.noConflict') : t('rotations.summary.conflictsTitle', { alerts: tc('rotations.alert', alerts.length), season }))}</h3>
          <p>${esc(alerts.length === 0 ? t('rotations.summary.noRepeat', { years: tc('units.year', minYears) }) : t('rotations.summary.review'))}</p>
        </div>
      </div>
      ${alerts.length > 0 ? `
        <ul class="alert-list">
          ${alerts.map(({ planting, conflict }) => {
            const bed = getBed(state, planting.bedId);
            const crop = getCrop(state, planting.cropId);
            return `
              <li class="alert-item">
                <span class="alert-icon">${icon('alert', 15)}</span>
                <div>
                  <strong>${esc(crop?.name || t('rotations.cropFallback'))} · ${esc(bed?.name || t('rotations.bedFallback'))}</strong>
                  <p>${esc(t('rotations.alertItem', {
                    family: conflict.family,
                    crop: conflict.priorCrop?.name || t('rotations.otherCrop'),
                    date: formatDate(conflict.priorDate, { year: true }),
                  }))}</p>
                </div>
                <button class="btn btn-sm btn-soft" data-action="edit-planting" data-id="${esc(planting.id)}">${esc(t('rotations.edit'))}</button>
              </li>
            `;
          }).join('')}
        </ul>
      ` : ''}
    </section>

    ${state.beds.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('refresh', 34)}</div>
        <h3>${esc(t('rotations.empty.title'))}</h3>
        <p>${esc(t('rotations.empty.text'))}</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/parcelas">${esc(t('rotations.empty.button'))}</a>
        </div>
      </section>
    ` : `
      <div class="stack">
        ${bedCards}
      </div>
    `}
  `;
}
