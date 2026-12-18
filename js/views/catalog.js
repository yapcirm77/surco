import { FAMILY_LIST, familyColor } from '../constants.js';
import { cropIconContent, esc, formatNumber, icon, normalizeText, pluralize } from '../utils.js';
import { associationTypeLabel, getCrop, sunExposureLabel } from '../model.js';

export function renderCatalog(state, ui) {
  const query = ui.catalog.query || '';
  const familyFilter = ui.catalog.family || 'all';
  const families = [...new Set([...FAMILY_LIST, ...state.crops.map((crop) => crop.family).filter(Boolean)])];
  const q = normalizeText(query);
  const crops = state.crops
    .filter((crop) => familyFilter === 'all' || crop.family === familyFilter)
    .filter((crop) => !q || normalizeText(`${crop.name} ${crop.family} ${(state.varieties.filter((variety) => variety.cropId === crop.id).map((variety) => variety.name).join(' '))}`).includes(q))
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));

  const cropCards = crops.map((crop) => {
    const varieties = state.varieties.filter((variety) => variety.cropId === crop.id);
    const shownVarieties = varieties.slice(0, 4);
    return `
      <article class="card crop-card">
        <div class="crop-card-head">
        <span class="crop-emoji crop-emoji-lg" style="--crop-color:${esc(crop.color || '#4f8a5b')}">${cropIconContent(crop, 34)}</span>
          <div class="crop-card-title">
            <h3>${esc(crop.name)}</h3>
            <p class="family-line"><span class="family-dot" style="--fc:${familyColor(crop.family)}"></span>${esc(crop.family || 'Otras')}</p>
          </div>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-crop" data-id="${esc(crop.id)}" title="Editar cultivo" aria-label="Editar cultivo ${esc(crop.name)}">${icon('edit', 17)}</button>
            <button class="icon-btn danger" data-action="delete-crop" data-id="${esc(crop.id)}" title="Eliminar cultivo" aria-label="Eliminar cultivo ${esc(crop.name)}">${icon('trash', 17)}</button>
          </div>
        </div>
        <div class="crop-facts">
          <span class="fact"><span class="fact-label">Semillero</span><strong>${Number(crop.daysNursery) > 0 ? `${formatNumber(crop.daysNursery, 0)} d` : 'Siembra directa'}</strong></span>
          <span class="fact"><span class="fact-label">Hasta cosecha</span><strong>${formatNumber(crop.daysToHarvest, 0)} d</strong></span>
          <span class="fact"><span class="fact-label">Duración cosecha</span><strong>${formatNumber(crop.harvestDays, 0)} d</strong></span>
          <span class="fact"><span class="fact-label">Marco</span><strong>${formatNumber(crop.spacingCm, 0)} × ${formatNumber(crop.rowSpacingCm, 0)} cm</strong></span>
          <span class="fact"><span class="fact-label">Rendimiento</span><strong>${formatNumber(crop.yieldKgM2, 1)} kg/m²</strong></span>
          <span class="fact"><span class="fact-label">Semillas</span><strong>${Number(crop.seedsPerGram) > 0 ? `${formatNumber(crop.seedsPerGram, 1)} / g` : 'Sin dato'}</strong></span>
          <span class="fact"><span class="fact-label">Bandeja</span><strong>${Number(crop.trayCells) > 0 ? `${formatNumber(crop.trayCells, 0)} celdas` : 'Sin dato'}</strong></span>
          <span class="fact"><span class="fact-label">Sol</span><strong>${esc(sunExposureLabel(crop.sunNeed))}</strong></span>
        </div>
        ${crop.notes ? `<p class="crop-notes">${esc(crop.notes)}</p>` : ''}
        <div class="variety-row">
          <span class="variety-title">Variedades</span>
          <div class="variety-chips">
            ${shownVarieties.length === 0
              ? '<span class="muted small">Sin variedades</span>'
              : shownVarieties.map((variety) => `<span class="variety-chip">${variety.iconFile ? cropIconContent(variety, 16) : ''}${esc(variety.name)}</span>`).join('') + (varieties.length > 4 ? `<span class="muted small">+${varieties.length - 4}</span>` : '')}
          </div>
          <button class="btn btn-sm btn-soft" data-action="manage-varieties" data-crop-id="${esc(crop.id)}">Gestionar</button>
        </div>
      </article>
    `;
  }).join('');

  const associationItems = (state.associations || [])
    .map((association) => {
      const cropA = getCrop(state, association.cropA);
      const cropB = getCrop(state, association.cropB);
      if (!cropA || !cropB) return '';
      return `
        <li class="association-item ${association.type === 'bad' ? 'is-bad' : 'is-good'}">
        <span class="association-crops">${cropIconContent(cropA, 16)} ${esc(cropA.name)} <span class="association-join">+</span> ${cropIconContent(cropB, 16)} ${esc(cropB.name)}</span>
          <span class="badge ${association.type === 'bad' ? 'badge-warn' : 'badge-ok'}">${esc(associationTypeLabel(association.type))}</span>
          ${association.notes ? `<span class="table-sub">${esc(association.notes)}</span>` : ''}
          <div class="row-actions">
            <button type="button" class="icon-btn" data-action="edit-association" data-id="${esc(association.id)}" title="Editar asociación" aria-label="Editar asociación de ${esc(cropA.name)} y ${esc(cropB.name)}">${icon('edit', 15)}</button>
            <button type="button" class="icon-btn danger" data-action="delete-association" data-id="${esc(association.id)}" title="Eliminar asociación" aria-label="Eliminar asociación de ${esc(cropA.name)} y ${esc(cropB.name)}">${icon('trash', 15)}</button>
          </div>
        </li>
      `;
    }).filter(Boolean);
  const associationCount = associationItems.length;
  const associations = associationItems.join('');
  const associationsOpen = Boolean(ui.catalog.associationsOpen);

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Catálogo</p>
        <h2>Cultivos y variedades</h2>
        <p class="page-sub">${state.crops.length} ${pluralize(state.crops.length, 'cultivo', 'cultivos')} con sus tiempos, marcos de plantación, rendimiento estimado y datos de semillas. Todo es editable.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-crop">${icon('plus', 16)} Nuevo cultivo</button>
      </div>
    </section>

    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="catalog-search" type="search" data-search="catalog" value="${esc(query)}" placeholder="Buscar cultivo, familia o variedad..." aria-label="Buscar en el catálogo" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">Filtrar por familia</span>
        <select data-filter="catalog-family" aria-label="Filtrar por familia">
          <option value="all">Todas las familias</option>
          ${families.map((family) => `<option value="${esc(family)}" ${family === familyFilter ? 'selected' : ''}>${esc(family)}</option>`).join('')}
        </select>
      </label>
      <span class="toolbar-count">${crops.length} ${pluralize(crops.length, 'resultado', 'resultados')}</span>
    </div>

    ${crops.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('book', 34)}</div>
        <h3>No hay cultivos que coincidan</h3>
        <p>Prueba con otra búsqueda, cambia la familia o crea un cultivo nuevo.</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-crop">${icon('plus', 16)} Nuevo cultivo</button>
        </div>
      </section>
    ` : `
      <div class="crop-grid">
        ${cropCards}
      </div>
    `}

    <section class="card associations-card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Agronomía</p>
          <h3>Asociaciones de cultivos</h3>
          <p class="hint">Buenas y malas compañías en el mismo bancal. Incluye una selección de asociaciones del calendario de rotaciones del Rincón del Agricultor. Surco avisa al planificar una siembra.</p>
        </div>
        <div class="association-actions">
          <button type="button" class="btn btn-soft btn-sm" data-action="new-association">${icon('plus', 15)} Nueva asociación</button>
          ${associationCount ? `<button type="button" class="btn btn-soft btn-sm association-toggle" data-action="toggle-associations" aria-expanded="${associationsOpen}" aria-controls="association-list">${icon('chevronRight', 14)} ${associationsOpen ? 'Ocultar asociaciones' : `Mostrar ${associationCount} asociaciones`}</button>` : ''}
        </div>
      </div>
      ${associationCount === 0
        ? '<p class="muted">Todavía no hay asociaciones registradas.</p>'
        : associationsOpen
          ? `<ul class="association-list" id="association-list">${associations}</ul>`
          : `<p class="muted association-collapsed">${associationCount} ${pluralize(associationCount, 'asociación', 'asociaciones')} ocultas. Pulsa «Mostrar» para revisarlas.</p>`}
    </section>

    <p class="catalog-note">${icon('info', 15)} Los días, marcos y rendimientos son valores orientativos; ajústalos a tu clima, suelo y variedad.</p>
  `;
}
