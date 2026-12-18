import { MONTHS_SHORT, familyColor } from '../constants.js';
import {
  getBed,
  getCrop,
  getParcel,
  getStartType,
  getVariety,
  plantingMetrics,
  rotationConflict,
  seasonPlantings,
} from '../model.js';
import {
  cropIconContent,
  dayOfYear,
  daysInYear,
  esc,
  formatDate,
  formatNumber,
  icon,
  normalizeText,
  pluralize,
  safeColor,
} from '../utils.js';

function enrich(state, planting) {
  const crop = getCrop(state, planting.cropId);
  const variety = getVariety(state, planting.varietyId);
  const bed = getBed(state, planting.bedId);
  const parcel = bed ? getParcel(state, bed.parcelId) : null;
  return {
    ...planting,
    crop,
    variety,
    bed,
    parcel,
    metrics: plantingMetrics(state, planting),
    conflict: rotationConflict(state, planting),
  };
}

function clipSegment(start, end, yearStart, yearEnd) {
  if (!start || !end) return null;
  const startDate = start < yearStart ? yearStart : start;
  const endDate = end > yearEnd ? yearEnd : end;
  if (endDate < yearStart || startDate > yearEnd || endDate < startDate) return null;
  return { start: startDate, end: endDate };
}

function segmentStyle(segment, days) {
  const left = ((dayOfYear(segment.start) - 1) / days) * 100;
  const right = (dayOfYear(segment.end) / days) * 100;
  const width = Math.max(0.9, right - left);
  return `left:${left.toFixed(2)}%;width:${width.toFixed(2)}%`;
}

function timelineSegments(item, season) {
  const yearStart = `${season}-01-01`;
  const yearEnd = `${season}-12-31`;
  const days = daysInYear(Number(season));
  const growthStart = item.transplantDate || item.sowDate || item.harvestStart;
  const harvestEnd = item.harvestEnd || item.harvestStart;
  const growth = clipSegment(growthStart, item.harvestStart, yearStart, yearEnd);
  const harvest = clipSegment(item.harvestStart, harvestEnd, yearStart, yearEnd);
  const nursery = Number(item.daysNursery) > 0 ? clipSegment(item.sowDate, item.transplantDate, yearStart, yearEnd) : null;
  return {
    growth: growth ? { style: segmentStyle(growth, days), start: growth.start, end: growth.end } : null,
    harvest: harvest ? { style: segmentStyle(harvest, days), start: harvest.start, end: harvest.end } : null,
    nursery: nursery ? { style: segmentStyle(nursery, days) } : null,
    inside: Boolean(growth || harvest || nursery),
  };
}

function alertPill(item, state) {
  if (!item.conflict) return '';
  const years = item.conflict.gapYears;
  return `<span class="badge badge-danger" title="${esc(item.conflict.family)} también estuvo en este bancal en ${item.conflict.prior.season}">${icon('alert', 13)} Repite ${esc(item.conflict.family)} (${item.conflict.prior.season})</span>`;
}

function rowActions(item) {
  return `
    <button class="icon-btn" data-action="edit-planting" data-id="${esc(item.id)}" title="Editar siembra" aria-label="Editar ${esc(item.crop?.name || 'siembra')}">${icon('edit', 16)}</button>
    <button class="icon-btn" data-action="duplicate-planting" data-id="${esc(item.id)}" title="Duplicar siembra" aria-label="Duplicar ${esc(item.crop?.name || 'siembra')}">${icon('copy', 16)}</button>
    <button class="icon-btn danger" data-action="delete-planting" data-id="${esc(item.id)}" title="Eliminar siembra" aria-label="Eliminar ${esc(item.crop?.name || 'siembra')}">${icon('trash', 16)}</button>
  `;
}

function selectionCheckbox(item, selected) {
  return `
    <label class="plan-select-check" title="Seleccionar siembra">
      <input type="checkbox" data-plan-select data-id="${esc(item.id)}" ${selected.has(item.id) ? 'checked' : ''} aria-label="Seleccionar ${esc(item.crop?.name || 'siembra')}">
    </label>
  `;
}

function renderTimeline(items, season, selectionMode = false, selected = new Set()) {
  return `
    <div class="timeline-wrap">
      <div class="timeline-scroll-hint">${icon('arrowRight', 14)} Desliza para ver todos los meses</div>
      <div class="timeline" role="table" aria-label="Cronograma de cultivos ${season}">
        <div class="tl-row tl-head" role="row">
          <div class="tl-crop" role="columnheader">Cultivo</div>
          <div class="tl-months" role="columnheader">
            ${MONTHS_SHORT.map((month) => `<span class="tl-month-label">${month}</span>`).join('')}
          </div>
          <div class="tl-bed" role="columnheader">Bancal</div>
          <div class="tl-actions" role="columnheader"><span class="sr-only">Acciones</span></div>
        </div>
        ${items.map((item) => {
          const segments = timelineSegments(item, season);
          const color = safeColor(item.crop?.color);
          const startType = getStartType(item);
          const barTitle = startType === 'self'
            ? `Semillero ${formatDate(item.sowDate)} · Trasplante ${formatDate(item.transplantDate)} · Cosecha ${formatDate(item.harvestStart)}–${formatDate(item.harvestEnd || item.harvestStart)}`
            : startType === 'bought'
              ? `Plantación ${formatDate(item.sowDate)} · Cosecha ${formatDate(item.harvestStart)}–${formatDate(item.harvestEnd || item.harvestStart)}`
              : `Siembra ${formatDate(item.sowDate)} · Cosecha ${formatDate(item.harvestStart)}–${formatDate(item.harvestEnd || item.harvestStart)}`;
          return `
            <div class="tl-row${selected.has(item.id) ? ' is-selected' : ''}" role="row" style="--crop-color:${color}">
              <div class="tl-crop" role="cell">
                ${selectionMode ? selectionCheckbox(item, selected) : ''}
                <span class="crop-emoji" style="--crop-color:${color}">${cropIconContent(item.crop, 24)}</span>
                <div class="tl-crop-text">
                  <div class="tl-crop-name">${esc(item.crop?.name || 'Cultivo')}</div>
                  <div class="tl-crop-meta">${esc(item.variety?.name || 'Sin variedad')} · ${esc(item.crop?.family || 'Otras')}</div>
                  ${item.conflict ? `<div class="tl-crop-alert">${icon('alert', 13)} Familia repetida (${item.conflict.prior.season})</div>` : ''}
                </div>
              </div>
              <div class="tl-track" role="cell" title="${esc(barTitle)}">
                ${segments.inside ? `
                  ${segments.nursery ? `<span class="tl-nursery" style="${segments.nursery.style}"></span>` : ''}
                  ${segments.growth ? `<span class="tl-bar tl-growth" style="${segments.growth.style}"></span>` : ''}
                  ${segments.harvest ? `<span class="tl-bar tl-harvest" style="${segments.harvest.style}"></span>` : ''}
                ` : `<span class="tl-outside">Fuera de ${season}</span>`}
              </div>
              <div class="tl-bed" role="cell">
                <span class="tl-bed-name">${esc(item.bed?.name || 'Sin bancal')}</span>
                <span class="tl-bed-sub">${esc(item.parcel?.name || '')}</span>
              </div>
              <div class="tl-actions" role="cell">${rowActions(item)}</div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="timeline-legend">
        <span><i class="legend-dot legend-nursery"></i> Semillero</span>
        <span><i class="legend-dot legend-growth"></i> Crecimiento</span>
        <span><i class="legend-dot legend-harvest"></i> Cosecha</span>
        <span class="legend-note">Las barras se recortan al año ${season}.</span>
      </div>
    </div>
  `;
}

function renderTable(items, state, { selectionMode = false, selected = new Set(), print = false } = {}) {
  return `
    <div class="table-wrap">
      <table class="table plan-table">
        <thead>
          <tr>
            <th>Cultivo</th>
            <th>Bancal</th>
            <th>Inicio</th>
            <th>Cosecha</th>
            <th>Plantas / superficie</th>
            <th>Rotación</th>
            ${print ? '' : '<th><span class="sr-only">Acciones</span></th>'}
          </tr>
        </thead>
        <tbody>
          ${items.map((item) => {
            const color = safeColor(item.crop?.color);
            const startType = getStartType(item);
            const startLabel = startType === 'self' ? 'Semillero' : startType === 'bought' ? 'Plantación' : 'Siembra directa';
            return `
              <tr class="${selected.has(item.id) ? 'is-selected' : ''}">
                <td>
                  <div class="table-crop">
                    ${selectionMode && !print ? selectionCheckbox(item, selected) : ''}
                    <span class="crop-emoji" style="--crop-color:${color}">${cropIconContent(item.crop, 24)}</span>
                    <div>
                      <strong>${esc(item.crop?.name || 'Cultivo')}</strong>
                      <span class="table-sub">${esc(item.variety?.name || 'Sin variedad')} · ${esc(item.crop?.family || 'Otras')}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span>${esc(item.bed?.name || 'Sin bancal')}</span>
                  <span class="table-sub">${esc(item.parcel?.name || '')}</span>
                </td>
                <td>
                  <span>${startLabel} ${formatDate(item.sowDate, { year: true })}</span>
                  ${startType === 'self' && item.transplantDate ? `<span class="table-sub">Trasplante ${formatDate(item.transplantDate, { year: true })}</span>` : ''}
                </td>
                <td>
                  <span>${formatDate(item.harvestStart, { year: true })}</span>
                  <span class="table-sub">hasta ${formatDate(item.harvestEnd || item.harvestStart, { year: true })}</span>
                </td>
                <td>
                  <span>${item.metrics.plants} ${pluralize(item.metrics.plants, 'planta', 'plantas')}</span>
                  <span class="table-sub">${formatNumber(item.metrics.areaM2, 1)} m² · ${item.rows} ${pluralize(item.rows, 'fila', 'filas')}</span>
                </td>
                <td>${item.conflict
                  ? `<span class="badge badge-danger" title="Familia repetida en este bancal">${icon('alert', 13)} ${esc(item.conflict.family)}</span><span class="table-sub">Antes ${esc(item.conflict.priorCrop?.name || '')} (${item.conflict.prior.season})</span>`
                  : `<span class="badge badge-ok">${icon('check', 13)} Correcta</span>`}</td>
                ${print ? '' : `<td><div class="row-actions">${rowActions(item)}</div></td>`}
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderCards(items, selectionMode = false, selected = new Set()) {
  return `
    <div class="plan-cards">
      ${items.map((item) => {
        const color = safeColor(item.crop?.color);
        const startType = getStartType(item);
        const startLabel = startType === 'self' ? 'Semillero' : startType === 'bought' ? 'Plantación' : 'Siembra';
        return `
          <article class="plan-card${selected.has(item.id) ? ' is-selected' : ''}">
            <div class="plan-card-head">
              ${selectionMode ? selectionCheckbox(item, selected) : ''}
              <span class="crop-emoji" style="--crop-color:${color}">${cropIconContent(item.crop, 24)}</span>
              <div class="plan-card-title">
                <strong>${esc(item.crop?.name || 'Cultivo')}</strong>
                <span class="muted small">${esc(item.variety?.name || 'Sin variedad')} · ${esc(item.crop?.family || 'Otras')}</span>
              </div>
              <div class="row-actions">${rowActions(item)}</div>
            </div>
            <div class="plan-card-meta">
              <span class="badge badge-neutral">${icon('layers', 13)} ${esc(item.bed?.name || 'Sin bancal')}${item.parcel?.name ? ` · ${esc(item.parcel.name)}` : ''}</span>
              ${item.conflict ? `<span class="badge badge-danger">${icon('alert', 13)} Repite ${esc(item.conflict.family)}</span>` : ''}
            </div>
            <div class="plan-card-dates">
              <div class="plan-date">
                <span class="plan-date-label">${startLabel}</span>
                <span>${formatDate(item.sowDate, { year: true })}</span>
              </div>
              ${startType === 'self' && item.transplantDate ? `
                <div class="plan-date">
                  <span class="plan-date-label">Trasplante</span>
                  <span>${formatDate(item.transplantDate, { year: true })}</span>
                </div>
              ` : ''}
              <div class="plan-date">
                <span class="plan-date-label">Cosecha</span>
                <span>${formatDate(item.harvestStart, { year: true })} → ${formatDate(item.harvestEnd || item.harvestStart, { year: true })}</span>
              </div>
            </div>
            <div class="plan-card-metrics">
              ${item.metrics.plants} ${pluralize(item.metrics.plants, 'planta', 'plantas')} · ${formatNumber(item.metrics.areaM2, 1)} m² · ${item.rows} ${pluralize(item.rows, 'fila', 'filas')}
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

export function renderPlan(state, ui) {
  const season = state.settings.season;
  const all = seasonPlantings(state, season).map((planting) => enrich(state, planting));
  const query = ui.plan.query || '';
  const parcelId = ui.plan.parcelId || 'all';
  const q = normalizeText(query);
  const filtered = all
    .filter((item) => parcelId === 'all' || item.bed?.parcelId === parcelId)
    .filter((item) => !q || normalizeText(`${item.crop?.name || ''} ${item.crop?.family || ''} ${item.variety?.name || ''} ${item.bed?.name || ''} ${item.parcel?.name || ''}`).includes(q));
  const totalArea = filtered.reduce((total, item) => total + item.metrics.areaM2, 0);
  const view = ui.plan.view || 'timeline';
  const hasBeds = state.beds.length > 0;
  const selectionMode = Boolean(ui.plan.selectionMode);
  const selected = new Set(ui.plan.selected || []);
  const selectedCount = all.filter((item) => selected.has(item.id)).length;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Planificación</p>
        <h2>Plan de cultivos</h2>
        <p class="page-sub">Temporada ${season}. Organiza siembras, trasplantes y plantaciones, visualiza su evolución y detecta rotaciones repetidas.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-planting" aria-keyshortcuts="Alt+N">${icon('plus', 16)} Nueva siembra</button>
      </div>
    </section>

    ${selectionMode ? `
      <div class="batch-bar" role="region" aria-label="Edición por lotes">
        <div class="batch-info"><strong>${selectedCount}</strong> ${pluralize(selectedCount, 'siembra seleccionada', 'siembras seleccionadas')}</div>
        <div class="batch-actions">
          <button type="button" class="btn btn-soft btn-sm" data-action="plan-select-visible">${icon('check', 14)} Seleccionar visibles</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="batch-move-bed" ${selectedCount ? '' : 'disabled'}>${icon('layers', 14)} Mover a bancal</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="batch-change-season" ${selectedCount ? '' : 'disabled'}>${icon('calendar', 14)} Cambiar temporada</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="batch-shift-dates" ${selectedCount ? '' : 'disabled'}>${icon('clock', 14)} Desplazar fechas</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="batch-delete" ${selectedCount ? '' : 'disabled'}>${icon('trash', 14)} Eliminar</button>
        </div>
      </div>
    ` : ''}

    ${all.length > 0 ? `
      <div class="page-tools plan-tools">
        <button type="button" class="btn btn-soft btn-sm" data-action="toggle-plan-selection">${icon(selectionMode ? 'x' : 'checkSquare', 15)} ${selectionMode ? 'Cancelar selección' : 'Seleccionar'}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="export-plan-csv">${icon('download', 15)} Exportar CSV</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="print-plan">${icon('print', 15)} Imprimir / PDF</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="duplicate-season">${icon('copy', 15)} Duplicar temporada</button>
      </div>
    ` : ''}

    <div class="toolbar toolbar-plan">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="plan-search" type="search" data-search="plan" value="${esc(query)}" placeholder="Buscar cultivo, variedad o bancal..." aria-label="Buscar siembras" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">Filtrar por parcela</span>
        <select data-filter="plan-parcel" aria-label="Filtrar por parcela">
          <option value="all">Todas las parcelas</option>
          ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
        </select>
      </label>
      <div class="segmented" role="group" aria-label="Vista del plan">
        <button class="seg-btn ${view === 'timeline' ? 'is-active' : ''}" data-action="set-plan-view" data-view="timeline" aria-pressed="${view === 'timeline'}">${icon('timeline', 16)} Cronograma</button>
        <button class="seg-btn ${view === 'list' ? 'is-active' : ''}" data-action="set-plan-view" data-view="list" aria-pressed="${view === 'list'}">${icon('list', 16)} Lista</button>
      </div>
      <span class="toolbar-count">${filtered.length} ${pluralize(filtered.length, 'siembra', 'siembras')} · ${formatNumber(totalArea, 1)} m²</span>
    </div>

    ${all.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('sprout', 34)}</div>
        <h3>No hay siembras planificadas para ${season}</h3>
        <p>${hasBeds ? 'Añade tu primera siembra y Surco calculará las fechas de trasplante y cosecha, y generará las tareas.' : 'Primero crea una parcela y al menos un bancal; después podrás planificar tus cultivos.'}</p>
        <div class="empty-actions">
          ${hasBeds
        ? `<button class="btn btn-primary" data-action="new-planting" aria-keyshortcuts="Alt+N">${icon('plus', 16)} Nueva siembra</button>`
            : `<a class="btn btn-primary" href="#/parcelas">${icon('plus', 16)} Crear parcela y bancal</a>`}
          <a class="btn btn-soft" href="#/catalogo">Ver catálogo</a>
        </div>
      </section>
    ` : filtered.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>Sin resultados</h3>
        <p>No hay siembras que coincidan con la búsqueda o la parcela elegida.</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="clear-plan-filters">Limpiar filtros</button>
        </div>
      </section>
    ` : (view === 'timeline'
      ? renderTimeline(filtered, season, selectionMode, selected)
      : `<div class="plan-list-view">${renderTable(filtered, state, { selectionMode, selected })}${renderCards(filtered, selectionMode, selected)}</div>`)}
    ${filtered.length > 0 ? `<div class="plan-print">${renderTable(filtered, state, { print: true })}</div>` : ''}
  `;
}
