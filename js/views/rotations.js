import { familyColor } from '../constants.js';
import { getBed, getCrop, getParcel, getVariety, rotationConflict, seasonPlantings } from '../model.js';
import { cropIconContent, esc, formatNumber, icon, pluralize } from '../utils.js';

function rotationCell(state, bed, season, years, currentSeason) {
  const plantings = state.plantings.filter((planting) => planting.bedId === bed.id && Number(planting.season) === season);
  if (plantings.length === 0) {
    return `<div class="rot-year ${season === currentSeason ? 'is-current' : ''} is-empty">
      <span class="rot-year-label">${season}</span>
      <span class="rot-empty">Sin cultivo</span>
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
          <span class="rot-crop-name">${esc(crop?.name || 'Cultivo')}</span>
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
    return `
      <section class="card rotation-card">
        <div class="rotation-head">
          <div class="parcel-title">
            <span class="parcel-dot" style="background:${esc(parcel?.color || '#4f8a5b')}"></span>
            <div>
              <h3>${esc(bed.name || 'Bancal')}</h3>
              <p class="muted">${esc(parcel?.name || 'Sin parcela')} · ${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m</p>
            </div>
          </div>
          ${parcelAlerts.length > 0 ? `<span class="badge badge-danger">${icon('alert', 13)} ${parcelAlerts.length} ${pluralize(parcelAlerts.length, 'aviso', 'avisos')}</span>` : `<span class="badge badge-ok">${icon('check', 13)} Rotación correcta</span>`}
        </div>
        <div class="rot-grid" role="group" aria-label="Historial de rotación de ${esc(bed.name)}">
          ${years.map((year) => rotationCell(state, bed, year, years, season)).join('')}
        </div>
        ${parcelAlerts.map(({ planting, conflict }) => `
          <div class="rot-warning">
            ${icon('alert', 15)}
            <p>${esc(conflict.family)} ya ocupó este bancal en ${conflict.prior.season} con ${esc(conflict.priorCrop?.name || 'otro cultivo')}. Repetir la familia con solo ${conflict.gapYears} ${pluralize(conflict.gapYears, 'año', 'años')} de diferencia puede favorecer plagas y empobrecer el suelo.</p>
          </div>
        `).join('')}
      </section>
    `;
  }).join('');

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Suelo sano</p>
        <h2>Rotaciones</h2>
        <p class="page-sub">Historial por bancal de las últimas temporadas. Surco te avisa si repites familia antes de ${minYears} ${pluralize(minYears, 'año', 'años')}. <a href="#/ajustes">Cambiar en Ajustes</a>.</p>
      </div>
    </section>

    <section class="card rotation-summary ${alerts.length ? 'has-alerts' : ''}">
      <div class="rotation-summary-title">
        <span class="empty-icon ${alerts.length ? 'alert' : ''}">${icon(alerts.length ? 'alert' : 'check', 22)}</span>
        <div>
          <h3>${alerts.length === 0 ? 'Sin conflictos de rotación' : `${alerts.length} ${pluralize(alerts.length, 'alerta', 'alertas')} para la temporada ${season}`}</h3>
          <p>${alerts.length === 0 ? `Ninguna familia se repite en un mismo bancal dentro de los últimos ${minYears} ${pluralize(minYears, 'año', 'años')}.` : 'Puedes guardar la planificación igualmente, pero conviene revisar estas repeticiones.'}</p>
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
                  <strong>${esc(crop?.name || 'Cultivo')} · ${esc(bed?.name || 'Bancal')}</strong>
                  <p>${esc(conflict.family)} ya estuvo allí en ${conflict.prior.season} (${conflict.gapYears} ${pluralize(conflict.gapYears, 'año', 'años')} de diferencia).</p>
                </div>
                <button class="btn btn-sm btn-soft" data-action="edit-planting" data-id="${esc(planting.id)}">Editar</button>
              </li>
            `;
          }).join('')}
        </ul>
      ` : ''}
    </section>

    ${state.beds.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('refresh', 34)}</div>
        <h3>Aún no hay bancales</h3>
        <p>Crea tus parcelas y bancales para empezar a construir un historial de rotaciones.</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/parcelas">Ir a parcelas y bancales</a>
        </div>
      </section>
    ` : `
      <div class="stack">
        ${bedCards}
      </div>
    `}
  `;
}
