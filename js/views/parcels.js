import {
  bedCoverKindLabel,
  bedCoversForSeason,
  getCrop,
  seasonPlantings,
  sunExposureLabel,
} from '../model.js';
import { cropIconContent, esc, formatDate, formatNumber, icon, pluralize } from '../utils.js';

export function renderParcels(state, ui) {
  const season = state.settings.season;
  const seasonPlantingsList = seasonPlantings(state, season);
  const seasonCovers = bedCoversForSeason(state, season);
  const parcels = state.parcels;

  const parcelCards = parcels.map((parcel) => {
    const beds = state.beds.filter((bed) => bed.parcelId === parcel.id);
    const area = beds.reduce((total, bed) => total + (Number(bed.lengthM) || 0) * (Number(bed.widthM) || 0), 0);
    const count = seasonPlantingsList.filter((planting) => beds.some((bed) => bed.id === planting.bedId)).length;
    const bedsOpen = ui.parcelBedsOpen?.[parcel.id] ?? beds.length <= 10;
    return `
      <section class="card parcel-card">
        <div class="parcel-head">
          <div class="parcel-title">
            <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
            <div>
              <h3>${esc(parcel.name || 'Parcela')}</h3>
              <p class="muted">${beds.length} ${pluralize(beds.length, 'bancal', 'bancales')} · ${formatNumber(area, 1)} m² · ${count} ${pluralize(count, 'siembra', 'siembras')} en ${season}</p>
            </div>
          </div>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-parcel" data-id="${esc(parcel.id)}" title="Editar parcela" aria-label="Editar parcela ${esc(parcel.name)}">${icon('edit', 17)}</button>
            <button class="icon-btn danger" data-action="delete-parcel" data-id="${esc(parcel.id)}" title="Eliminar parcela" aria-label="Eliminar parcela ${esc(parcel.name)}">${icon('trash', 17)}</button>
          </div>
        </div>
        ${parcel.notes ? `<p class="parcel-notes">${esc(parcel.notes)}</p>` : ''}
        <div class="parcel-beds">
          <button type="button" class="parcel-beds-toggle" data-action="toggle-parcel-beds" data-id="${esc(parcel.id)}" aria-expanded="${bedsOpen}" aria-controls="beds-${esc(parcel.id)}">
            <span class="parcel-beds-label">${icon('layers', 15)} Bancales (${beds.length})</span>
            <span class="parcel-beds-hint"><span class="show">Mostrar</span><span class="hide">Ocultar</span>${icon('chevronRight', 14, 'parcel-beds-chevron')}</span>
          </button>
          <div class="bed-list" id="beds-${esc(parcel.id)}" ${bedsOpen ? '' : 'hidden'}>
            ${beds.length === 0 ? `<p class="hint">Esta parcela aún no tiene bancales. Añade el primero para empezar a planificar.</p>` : beds.map((bed) => {
            const bedPlantings = seasonPlantingsList.filter((planting) => planting.bedId === bed.id);
            const crops = [...new Set(bedPlantings.map((planting) => getCrop(state, planting.cropId)).filter(Boolean))];
            const bedArea = (Number(bed.lengthM) || 0) * (Number(bed.widthM) || 0);
            const bedCovers = seasonCovers.filter((cover) => cover.bedId === bed.id);
            return `
              <div class="bed-row">
                <div class="bed-main">
                  <span class="bed-icon">${icon('layers', 17)}</span>
                  <div>
                    <strong>${esc(bed.name || 'Bancal')}</strong>
                    <span class="muted">${formatNumber(bed.lengthM, 1)} × ${formatNumber(bed.widthM, 1)} m · ${formatNumber(bedArea, 1)} m²</span>
                    <span class="bed-traits">
                      <span class="bed-trait">${icon('sun', 12)} ${esc(sunExposureLabel(bed.sunExposure))}</span>
                      ${bedCovers.map((cover) => `<span class="bed-trait bed-trait-cover">${esc(bedCoverKindLabel(cover.kind))}${cover.species ? `: ${esc(cover.species)}` : ''}</span>`).join('')}
                    </span>
                  </div>
                </div>
                <div class="bed-crops">
                  ${crops.length === 0
                    ? `<span class="muted small">Sin cultivos en ${season}</span>`
                    : crops.slice(0, 3).map((crop) => `
                        <span class="crop-chip" style="--crop-color:${esc(crop.color || '#4f8a5b')}">
                          <span>${cropIconContent(crop, 16)}</span>${esc(crop.name)}
                        </span>
                      `).join('') + (crops.length > 3 ? `<span class="muted small">+${crops.length - 3}</span>` : '')}
                </div>
                <div class="row-actions">
                  <button class="icon-btn" data-action="duplicate-bed" data-id="${esc(bed.id)}" title="Copiar bancal" aria-label="Copiar bancal ${esc(bed.name)}">${icon('copy', 16)}</button>
                  <button class="icon-btn" data-action="edit-bed" data-id="${esc(bed.id)}" title="Editar bancal" aria-label="Editar bancal ${esc(bed.name)}">${icon('edit', 16)}</button>
                  <button class="icon-btn danger" data-action="delete-bed" data-id="${esc(bed.id)}" title="Eliminar bancal" aria-label="Eliminar bancal ${esc(bed.name)}">${icon('trash', 16)}</button>
                </div>
              </div>
            `;
            }).join('')}
          </div>
        </div>
        <div class="card-foot">
          <button class="btn btn-soft btn-sm" data-action="new-bed" data-parcel-id="${esc(parcel.id)}">${icon('plus', 15)} Añadir bancal</button>
        </div>
      </section>
    `;
  }).join('');

  const soilSection = `
    <section class="card soil-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">Suelo</p>
          <h3>Descanso y abonos verdes</h3>
          <p class="hint">Planifica periodos sin cultivo o siembras de abono verde. Se muestran en la temporada activa.</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-bed-cover">${icon('plus', 15)} Añadir descanso o abono</button>
      </div>
      ${seasonCovers.length === 0 ? `
        <p class="muted">No hay descansos ni abonos verdes planificados para ${esc(season)}.</p>
      ` : `
        <div class="soil-list">
          ${seasonCovers.map((cover) => {
            const bed = state.beds.find((item) => item.id === cover.bedId);
            const parcel = bed ? state.parcels.find((item) => item.id === bed.parcelId) : null;
            return `
              <div class="soil-row">
                <span class="soil-icon">${icon(cover.kind === 'rest' ? 'refresh' : 'leaf', 16)}</span>
                <div class="soil-main">
                  <strong>${esc(bed?.name || 'Bancal')} · ${esc(bedCoverKindLabel(cover.kind))}${cover.species ? ` (${esc(cover.species)})` : ''}</strong>
                  <span class="muted">${esc(parcel?.name || 'Parcela')} · ${formatDate(cover.fromDate, { year: true })} → ${formatDate(cover.toDate, { year: true })}</span>
                  ${cover.notes ? `<span class="table-sub">${esc(cover.notes)}</span>` : ''}
                </div>
                <div class="row-actions">
                  <button type="button" class="icon-btn" data-action="edit-bed-cover" data-id="${esc(cover.id)}" title="Editar descanso o abono" aria-label="Editar ${esc(bedCoverKindLabel(cover.kind))} de ${esc(bed?.name || 'bancal')}">${icon('edit', 15)}</button>
                  <button type="button" class="icon-btn danger" data-action="delete-bed-cover" data-id="${esc(cover.id)}" title="Eliminar descanso o abono" aria-label="Eliminar ${esc(bedCoverKindLabel(cover.kind))} de ${esc(bed?.name || 'bancal')}">${icon('trash', 15)}</button>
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
        <p class="eyebrow">Estructura</p>
        <h2>Parcelas y bancales</h2>
        <p class="page-sub">Organiza el terreno en parcelas y bancales con sus medidas. Surco usará esas medidas para calcular superficie y plantas.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/mapa">${icon('map', 16)} Ver mapa</a>
        <button class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} Nueva parcela</button>
      </div>
    </section>

    ${parcels.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('layers', 34)}</div>
        <h3>Aún no tienes parcelas</h3>
        <p>Crea una parcela, añade sus bancales y empieza a planificar. Puedes tener una sola parcela o separar por zonas y riegos.</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-parcel">${icon('plus', 16)} Crear mi primera parcela</button>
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
