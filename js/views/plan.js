import { familyColor } from '../constants.js';
import { shortMonthNames, t, tc } from '../i18n.js';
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

function orderPlanItems(items) {
  return items.map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const ao = Number.isFinite(Number(a.item.planOrder)) && a.item.planOrder !== null ? Number(a.item.planOrder) : null;
      const bo = Number.isFinite(Number(b.item.planOrder)) && b.item.planOrder !== null ? Number(b.item.planOrder) : null;
      if (ao !== null && bo !== null) return ao - bo || a.index - b.index;
      if (ao !== null) return -1;
      if (bo !== null) return 1;
      return a.index - b.index;
    })
    .map(({ item }) => item);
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
  const title = t('plan.repeatTitle', {
    family: item.conflict.family,
    date: formatDate(item.conflict.priorDate, { year: true }),
  });
  return `<span class="badge badge-danger" title="${esc(title)}">${icon('alert', 13)} ${esc(t('plan.repeat', { family: item.conflict.family }))}</span>`;
}

function rowActions(item) {
  const cropName = item.crop?.name || t('plan.cropFallback');
  return `
    <button class="icon-btn" data-action="edit-planting" data-id="${esc(item.id)}" title="${esc(t('plan.actions.edit'))}" aria-label="${esc(t('plan.actions.editAria', { crop: cropName }))}">${icon('edit', 16)}</button>
    <button class="icon-btn" data-action="succession-planting" data-id="${esc(item.id)}" title="${esc(t('plan.actions.succession'))}" aria-label="${esc(t('plan.actions.successionAria', { crop: cropName }))}">${icon('refresh', 16)}</button>
    <button class="icon-btn" data-action="duplicate-planting" data-id="${esc(item.id)}" title="${esc(t('plan.actions.duplicate'))}" aria-label="${esc(t('plan.actions.duplicateAria', { crop: cropName }))}">${icon('copy', 16)}</button>
    <button class="icon-btn danger" data-action="delete-planting" data-id="${esc(item.id)}" title="${esc(t('plan.actions.delete'))}" aria-label="${esc(t('plan.actions.deleteAria', { crop: cropName }))}">${icon('trash', 16)}</button>
  `;
}

function successionBadge(item) {
  if (!item.successionId) return '';
  const total = item.successionTotal || 1;
  const number = item.successionNumber || 1;
  return `<span class="badge badge-soft succession-badge" title="${esc(t('plan.succession.badgeTitle', { total }))}">${icon('refresh', 11)} ${esc(t('plan.succession.badge', { index: number, total }))}<button type="button" class="succession-remove" data-action="remove-succession" data-id="${esc(item.id)}" title="${esc(t('plan.succession.remove'))}" aria-label="${esc(t('plan.succession.removeAria'))}">×</button></span>`;
}

function selectionCheckbox(item, selected) {
  const cropName = item.crop?.name || t('plan.cropFallback');
  return `
    <label class="plan-select-check" title="${esc(t('plan.actions.select'))}">
      <input type="checkbox" data-plan-select data-id="${esc(item.id)}" ${selected.has(item.id) ? 'checked' : ''} aria-label="${esc(t('plan.actions.selectAria', { crop: cropName }))}">
    </label>
  `;
}

function planDragHandle(item) {
  const cropName = item.crop?.name || t('plan.cropFallback');
  return `<span class="plan-drag-handle" draggable="true" data-plan-drag-id="${esc(item.id)}" title="${esc(t('plan.reorderHandle'))}" aria-label="${esc(t('plan.reorderHandleAria', { crop: cropName }))}">${icon('grip', 14)}</span>`;
}

function renderTimeline(items, season, selectionMode = false, selected = new Set()) {
  const months = shortMonthNames();
  return `
    <div class="timeline-wrap">
      <div class="timeline-scroll-hint">${icon('arrowRight', 14)} ${esc(t('plan.timeline.swipe'))}</div>
      <div class="timeline" role="table" aria-label="${esc(t('plan.timeline.aria', { season }))}">
        <div class="tl-row tl-head" role="row">
          <div class="tl-crop" role="columnheader">${esc(t('plan.timeline.crop'))}</div>
          <div class="tl-months" role="columnheader">
            ${months.map((month) => `<span class="tl-month-label">${esc(month)}</span>`).join('')}
          </div>
          <div class="tl-bed" role="columnheader">${esc(t('plan.timeline.bed'))}</div>
          <div class="tl-actions" role="columnheader"><span class="sr-only">${esc(t('plan.timeline.actions'))}</span></div>
        </div>
        ${items.map((item) => {
          const segments = timelineSegments(item, season);
          const color = safeColor(item.crop?.color);
          const startType = getStartType(item);
          const harvestRange = `${formatDate(item.harvestStart)}–${formatDate(item.harvestEnd || item.harvestStart)}`;
          const barTitle = startType === 'self'
            ? t('plan.timeline.bar.self', { sow: formatDate(item.sowDate), transplant: formatDate(item.transplantDate), harvest: harvestRange })
            : startType === 'bought'
              ? t('plan.timeline.bar.bought', { sow: formatDate(item.sowDate), harvest: harvestRange })
              : t('plan.timeline.bar.direct', { sow: formatDate(item.sowDate), harvest: harvestRange });
          return `
            <div class="tl-row${selected.has(item.id) ? ' is-selected' : ''}" role="row" data-plan-row-id="${esc(item.id)}" style="--crop-color:${color}">
              <div class="tl-crop" role="cell">
                ${planDragHandle(item)}
                ${selectionMode ? selectionCheckbox(item, selected) : ''}
                <span class="crop-emoji" style="--crop-color:${color}">${cropIconContent(item.crop, 24)}</span>
                <div class="tl-crop-text">
                  <div class="tl-crop-name">${esc(item.crop?.name || t('plan.cropFallback'))} ${successionBadge(item)}</div>
                  <div class="tl-crop-meta">${esc(item.variety?.name || t('plan.noVariety'))} · ${esc(item.crop?.family || t('plan.otherFamily'))}</div>
                  ${item.conflict ? `<div class="tl-crop-alert">${icon('alert', 13)} ${esc(t('plan.timeline.repeatedFamily', { date: formatDate(item.conflict.priorDate, { year: true }) }))}</div>` : ''}
                </div>
              </div>
              <div class="tl-track" role="cell" title="${esc(barTitle)}">
                ${segments.inside ? `
                  ${segments.nursery ? `<span class="tl-nursery" style="${segments.nursery.style}"></span>` : ''}
                  ${segments.growth ? `<span class="tl-bar tl-growth" style="${segments.growth.style}"></span>` : ''}
                  ${segments.harvest ? `<span class="tl-bar tl-harvest" style="${segments.harvest.style}"></span>` : ''}
                ` : `<span class="tl-outside">${esc(t('plan.timeline.outside', { season }))}</span>`}
              </div>
              <div class="tl-bed" role="cell">
                <span class="tl-bed-name">${esc(item.bed?.name || t('plan.noBed'))}</span>
                <span class="tl-bed-sub">${esc(item.parcel?.name || '')}</span>
              </div>
              <div class="tl-actions" role="cell">${rowActions(item)}</div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="timeline-legend">
        <span><i class="legend-dot legend-nursery"></i> ${esc(t('plan.timeline.nursery'))}</span>
        <span><i class="legend-dot legend-growth"></i> ${esc(t('plan.timeline.growth'))}</span>
        <span><i class="legend-dot legend-harvest"></i> ${esc(t('plan.timeline.harvest'))}</span>
        <span class="legend-note">${esc(t('plan.timeline.cutNote', { season }))}</span>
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
            <th>${esc(t('plan.table.crop'))}</th>
            <th>${esc(t('plan.table.bed'))}</th>
            <th>${esc(t('plan.table.start'))}</th>
            <th>${esc(t('plan.table.harvest'))}</th>
            <th>${esc(t('plan.table.plants'))}</th>
            <th>${esc(t('plan.table.rotation'))}</th>
            ${print ? '' : `<th><span class="sr-only">${esc(t('plan.table.actions'))}</span></th>`}
          </tr>
        </thead>
        <tbody>
          ${items.map((item) => {
            const color = safeColor(item.crop?.color);
            const startType = getStartType(item);
            const startLabel = startType === 'self' ? t('plan.start.nursery') : startType === 'bought' ? t('plan.start.planting') : t('plan.start.direct');
            return `
              <tr class="${selected.has(item.id) ? 'is-selected' : ''}" data-plan-row-id="${esc(item.id)}">
                <td>
                  <div class="table-crop">
                    ${print ? '' : planDragHandle(item)}
                    ${selectionMode && !print ? selectionCheckbox(item, selected) : ''}
                    <span class="crop-emoji" style="--crop-color:${color}">${cropIconContent(item.crop, 24)}</span>
                    <div>
                      <strong>${esc(item.crop?.name || t('plan.cropFallback'))}</strong> ${successionBadge(item)}
                      <span class="table-sub">${esc(item.variety?.name || t('plan.noVariety'))} · ${esc(item.crop?.family || t('plan.otherFamily'))}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span>${esc(item.bed?.name || t('plan.noBed'))}</span>
                  <span class="table-sub">${esc(item.parcel?.name || '')}</span>
                </td>
                <td>
                  <span>${esc(startLabel)} ${formatDate(item.sowDate, { year: true })}</span>
                  ${startType === 'self' && item.transplantDate ? `<span class="table-sub">${esc(t('plan.transplant'))} ${formatDate(item.transplantDate, { year: true })}</span>` : ''}
                </td>
                <td>
                  <span>${formatDate(item.harvestStart, { year: true })}</span>
                  <span class="table-sub">${esc(t('plan.until', { date: formatDate(item.harvestEnd || item.harvestStart, { year: true }) }))}</span>
                </td>
                <td>
                  <span>${tc('units.plant', item.metrics.plants)}</span>
                  <span class="table-sub">${formatNumber(item.metrics.areaM2, 1)} m² · ${tc('units.row', item.rows)}</span>
                </td>
                <td>${item.conflict
                  ? `<span class="badge badge-danger" title="${esc(t('plan.rotation.repeatedTitle'))}">${icon('alert', 13)} ${esc(item.conflict.family)}</span><span class="table-sub">${esc(t('plan.rotation.before', { crop: item.conflict.priorCrop?.name || t('plan.cropFallback'), date: formatDate(item.conflict.priorDate, { year: true }) }))}</span>`
                  : `<span class="badge badge-ok">${icon('check', 13)} ${esc(t('plan.rotation.correct'))}</span>`}</td>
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
        const startLabel = startType === 'self' ? t('plan.start.nursery') : startType === 'bought' ? t('plan.start.planting') : t('plan.start.sowing');
        return `
          <article class="plan-card${selected.has(item.id) ? ' is-selected' : ''}" data-plan-row-id="${esc(item.id)}">
            <div class="plan-card-head">
              ${planDragHandle(item)}
              ${selectionMode ? selectionCheckbox(item, selected) : ''}
              <span class="crop-emoji" style="--crop-color:${color}">${cropIconContent(item.crop, 24)}</span>
              <div class="plan-card-title">
                <strong>${esc(item.crop?.name || t('plan.cropFallback'))}</strong> ${successionBadge(item)}
                <span class="muted small">${esc(item.variety?.name || t('plan.noVariety'))} · ${esc(item.crop?.family || t('plan.otherFamily'))}</span>
              </div>
              <div class="row-actions">${rowActions(item)}</div>
            </div>
            <div class="plan-card-meta">
              <span class="badge badge-neutral">${icon('layers', 13)} ${esc(item.bed?.name || t('plan.noBed'))}${item.parcel?.name ? ` · ${esc(item.parcel.name)}` : ''}</span>
              ${item.conflict ? `<span class="badge badge-danger">${icon('alert', 13)} ${esc(t('plan.repeat', { family: item.conflict.family }))}</span>` : ''}
            </div>
            <div class="plan-card-dates">
              <div class="plan-date">
                <span class="plan-date-label">${esc(startLabel)}</span>
                <span>${formatDate(item.sowDate, { year: true })}</span>
              </div>
              ${startType === 'self' && item.transplantDate ? `
                <div class="plan-date">
                  <span class="plan-date-label">${esc(t('plan.transplant'))}</span>
                  <span>${formatDate(item.transplantDate, { year: true })}</span>
                </div>
              ` : ''}
              <div class="plan-date">
                <span class="plan-date-label">${esc(t('plan.timeline.harvest'))}</span>
                <span>${formatDate(item.harvestStart, { year: true })} → ${formatDate(item.harvestEnd || item.harvestStart, { year: true })}</span>
              </div>
            </div>
            <div class="plan-card-metrics">
              ${tc('units.plant', item.metrics.plants)} · ${formatNumber(item.metrics.areaM2, 1)} m² · ${tc('units.row', item.rows)}
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

export function renderPlan(state, ui) {
  const season = state.settings.season;
  const baseItems = orderPlanItems(seasonPlantings(state, season).map((planting) => enrich(state, planting)));
  const successionCounts = new Map();
  for (const item of baseItems) {
    if (item.successionId) successionCounts.set(item.successionId, (successionCounts.get(item.successionId) || 0) + 1);
  }
  const all = baseItems.map((item) => item.successionId
    ? { ...item, successionTotal: successionCounts.get(item.successionId) || 1, successionNumber: (Number(item.successionIndex) || 0) + 1 }
    : item);
  const query = ui.plan.query || '';
  const parcelId = ui.plan.parcelId || 'all';
  const structureId = ui.plan.structureId || 'all';
  const q = normalizeText(query);
  const filtered = all
    .filter((item) => parcelId === 'all' || item.bed?.parcelId === parcelId)
    .filter((item) => structureId === 'all' || (structureId === '__open__' ? !item.bed?.structureId : item.bed?.structureId === structureId))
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
        <p class="eyebrow">${esc(t('plan.eyebrow'))}</p>
        <h2>${esc(t('plan.title'))}</h2>
        <p class="page-sub">${esc(t('plan.subtitle', { season }))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-planting" aria-keyshortcuts="Alt+N">${icon('plus', 16)} ${esc(t('plan.new'))}</button>
      </div>
    </section>

    ${selectionMode ? `
      <div class="batch-bar" role="region" aria-label="${esc(t('plan.batch.aria'))}">
        <div class="batch-info"><strong>${esc(tc('units.selectedPlanting', selectedCount))}</strong></div>
        <span class="batch-reorder-hint hint">${esc(t('plan.batch.dragHint'))}</span>
        <div class="batch-actions">
          <button type="button" class="btn btn-soft btn-sm" data-action="plan-select-visible">${icon('check', 14)} ${esc(t('plan.batch.selectVisible'))}</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="batch-duplicate" ${selectedCount ? '' : 'disabled'}>${icon('copy', 14)} ${esc(t('plan.batch.duplicate'))}</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="batch-move-bed" ${selectedCount ? '' : 'disabled'}>${icon('layers', 14)} ${esc(t('plan.batch.moveBed'))}</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="batch-change-season" ${selectedCount ? '' : 'disabled'}>${icon('calendar', 14)} ${esc(t('plan.batch.changeSeason'))}</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="batch-shift-dates" ${selectedCount ? '' : 'disabled'}>${icon('clock', 14)} ${esc(t('plan.batch.shiftDates'))}</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="batch-delete" ${selectedCount ? '' : 'disabled'}>${icon('trash', 14)} ${esc(t('plan.batch.delete'))}</button>
        </div>
      </div>
    ` : ''}

    ${all.length > 0 ? `
      <div class="page-tools plan-tools">
        <button type="button" class="btn btn-soft btn-sm" data-action="toggle-plan-selection">${icon(selectionMode ? 'x' : 'checkSquare', 15)} ${esc(selectionMode ? t('plan.batch.cancelSelection') : t('plan.batch.select'))}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="export-plan-csv">${icon('download', 15)} ${esc(t('plan.exportCsv'))}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="print-plan">${icon('print', 15)} ${esc(t('plan.print'))}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="duplicate-season">${icon('copy', 15)} ${esc(t('plan.duplicateSeason'))}</button>
      </div>
    ` : ''}

    <div class="toolbar toolbar-plan">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="plan-search" type="search" data-search="plan" value="${esc(query)}" placeholder="${esc(t('plan.search.placeholder'))}" aria-label="${esc(t('plan.search.aria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('plan.filter.parcelAria'))}</span>
        <select data-filter="plan-parcel" aria-label="${esc(t('plan.filter.parcelAria'))}">
          <option value="all">${esc(t('plan.filter.allParcels'))}</option>
          ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('plan.filter.structureAria'))}</span>
        <select data-filter="plan-structure" aria-label="${esc(t('plan.filter.structureAria'))}">
          <option value="all">${esc(t('plan.filter.allStructures'))}</option>
          <option value="__open__" ${structureId === '__open__' ? 'selected' : ''}>${esc(t('plan.filter.openStructure'))}</option>
          ${(state.structures || []).map((structure) => `<option value="${esc(structure.id)}" ${structure.id === structureId ? 'selected' : ''}>${esc(t(`forms.bed.location_${structure.type}`))} · ${esc(structure.name)} · ${esc(state.parcels.find((parcel) => parcel.id === structure.parcelId)?.name || '')}</option>`).join('')}
        </select>
      </label>
      <div class="segmented" role="group" aria-label="${esc(t('plan.view.aria'))}">
        <button class="seg-btn ${view === 'timeline' ? 'is-active' : ''}" data-action="set-plan-view" data-view="timeline" aria-pressed="${view === 'timeline'}">${icon('timeline', 16)} ${esc(t('plan.view.timeline'))}</button>
        <button class="seg-btn ${view === 'list' ? 'is-active' : ''}" data-action="set-plan-view" data-view="list" aria-pressed="${view === 'list'}">${icon('list', 16)} ${esc(t('plan.view.list'))}</button>
      </div>
      <span class="toolbar-count">${tc('units.planting', filtered.length)} · ${formatNumber(totalArea, 1)} m²</span>
    </div>

    ${all.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('sprout', 34)}</div>
        <h3>${esc(t('plan.empty.noPlantings', { season }))}</h3>
        <p>${esc(hasBeds ? t('plan.empty.withBeds') : t('plan.empty.noBeds'))}</p>
        <div class="empty-actions">
          ${hasBeds
        ? `<button class="btn btn-primary" data-action="new-planting" aria-keyshortcuts="Alt+N">${icon('plus', 16)} ${esc(t('plan.empty.newPlanting'))}</button>`
            : `<a class="btn btn-primary" href="#/parcelas">${icon('plus', 16)} ${esc(t('plan.empty.createParcel'))}</a>`}
          <a class="btn btn-soft" href="#/catalogo">${esc(t('plan.empty.viewCatalog'))}</a>
        </div>
      </section>
    ` : filtered.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>${esc(t('plan.empty.noResults'))}</h3>
        <p>${esc(t('plan.empty.noResultsText'))}</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="clear-plan-filters">${esc(t('plan.empty.clearFilters'))}</button>
        </div>
      </section>
    ` : (view === 'timeline'
      ? renderTimeline(filtered, season, selectionMode, selected)
      : `<div class="plan-list-view">${renderTable(filtered, state, { selectionMode, selected })}${renderCards(filtered, selectionMode, selected)}</div>`)}
    ${filtered.length > 0 ? `<div class="plan-print">${renderTable(filtered, state, { print: true })}</div>` : ''}
  `;
}
