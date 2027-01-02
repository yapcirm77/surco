import {
  compareParcelMapPosition,
  fruitHarvestReport,
  fruitLabel,
  fruitSpeciesInfo,
  getFruitProfile,
  getParcel,
  harvestQualityLabel,
  harvestSeason,
} from '../model.js';
import { t, tc } from '../i18n.js';
import { esc, formatDate, formatNumber, icon, todayISO } from '../utils.js';

function fruitDetails(fruit) {
  const info = fruitSpeciesInfo(fruit);
  const variety = String(fruit.variety || '').trim();
  const speciesVariety = [info.name, variety].filter(Boolean).join(' · ');
  const meta = [];
  if (fruit.spacingM || fruit.rowSpacingM) {
    meta.push(t('fruits.frameShort', {
      plant: fruit.spacingM ? formatNumber(fruit.spacingM, 1) : '—',
      row: fruit.rowSpacingM ? formatNumber(fruit.rowSpacingM, 1) : '—',
    }));
  }
  if (fruit.plantedYear) meta.push(t('fruits.plantedShort', { year: fruit.plantedYear }));
  return { info, speciesVariety, meta };
}

function fruitRowHtml(fruit, { pendingTasks = 0, harvestedKg = 0 } = {}) {
  const { info, speciesVariety, meta } = fruitDetails(fruit);
  const profile = getFruitProfile(fruit.speciesId);
  const title = fruitLabel(fruit);
  const count = Math.max(0, Number(fruit.count) || 0);
  const summary = [];
  if (pendingTasks > 0) {
    summary.push(`<span class="fruit-row-badge">${icon('checkSquare', 12)} ${esc(tc('fruits.pendingTasks', pendingTasks))}</span>`);
  }
  if (harvestedKg > 0) {
    summary.push(`<span class="fruit-row-badge">${icon('basket', 12)} ${esc(t('fruits.harvestedAll', { kg: formatNumber(harvestedKg, 1) }))}</span>`);
  }
  return `
    <article class="fruit-row" data-fruit-id="${esc(fruit.id)}">
      <span class="fruit-species-icon" style="--fruit-color:${esc(info.color)}" aria-hidden="true">${esc(info.icon)}</span>
      <div class="fruit-row-main">
        <strong class="fruit-row-title">${esc(title)}</strong>
        ${title !== speciesVariety ? `<span class="fruit-row-species">${esc(speciesVariety)}</span>` : ''}
        <span class="fruit-row-meta">
          <span class="fruit-count">${esc(tc('units.tree', count))}</span>
          ${meta.map((item) => `<span>${esc(item)}</span>`).join('')}
        </span>
        ${fruit.notes ? `<p class="fruit-row-notes">${esc(fruit.notes)}</p>` : ''}
        ${summary.length ? `<div class="fruit-row-summary">${summary.join('')}</div>` : ''}
        <div class="fruit-row-links">
          <button type="button" class="fruit-row-link" data-action="open-fruit-history" data-fruit-id="${esc(fruit.id)}" aria-label="${esc(t('fruits.quickHistoryAria', { name: title }))}">${icon('clock', 14)} ${esc(t('fruits.quickHistory'))}</button>
          ${profile ? `<button type="button" class="fruit-row-link" data-action="open-fruit-profile" data-species-id="${esc(profile.id)}" aria-label="${esc(t('catalog.fruit.viewProfileAria', { name: profile.name }))}">${icon('book', 14)} ${esc(t('catalog.fruit.viewProfile'))}</button>` : ''}
          <button type="button" class="fruit-row-link" data-action="new-fruit-harvest" data-fruit-id="${esc(fruit.id)}" aria-label="${esc(t('fruits.quickHarvestAria', { name: title }))}">${icon('basket', 14)} ${esc(t('fruits.quickHarvest'))}</button>
          <button type="button" class="fruit-row-link" data-action="new-task" data-fruit-id="${esc(fruit.id)}" aria-label="${esc(t('fruits.quickTaskAria', { name: title }))}">${icon('plus', 14)} ${esc(t('fruits.quickTask'))}</button>
          <button type="button" class="fruit-row-link" data-action="new-irrigation" data-fruit-id="${esc(fruit.id)}" aria-label="${esc(t('fruits.quickIrrigationAria', { name: title }))}">${icon('water', 14)} ${esc(t('fruits.quickIrrigation'))}</button>
          <button type="button" class="fruit-row-link" data-action="new-note" data-fruit-id="${esc(fruit.id)}" aria-label="${esc(t('fruits.quickNoteAria', { name: title }))}">${icon('notebook', 14)} ${esc(t('fruits.quickNote'))}</button>
        </div>
      </div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-action="edit-fruit" data-id="${esc(fruit.id)}" title="${esc(t('fruits.edit'))}" aria-label="${esc(t('fruits.editAria', { name: title }))}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-fruit" data-id="${esc(fruit.id)}" title="${esc(t('fruits.delete'))}" aria-label="${esc(t('fruits.deleteAria', { name: title }))}">${icon('trash', 16)}</button>
      </div>
    </article>
  `;
}

function groupHtml(parcel, fruits, pendingByFruit, harvestKgByFruit) {
  const parcelName = parcel.name || t('parcels.parcelFallback');
  const totalTrees = fruits.reduce((total, fruit) => total + (Math.max(0, Number(fruit.count)) || 0), 0);
  return `
    <section class="card fruit-parcel-card" data-fruit-parcel="${esc(parcel.id)}">
      <div class="parcel-head">
        <div class="parcel-title">
          <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
          <div>
            <h3>${esc(parcelName)}</h3>
            <p class="muted">${esc(t('fruits.groupMeta', {
              fruits: tc('units.fruit', fruits.length),
              trees: tc('units.tree', totalTrees),
            }))}</p>
          </div>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-fruit" data-parcel-id="${esc(parcel.id)}">${icon('plus', 14)} ${esc(t('fruits.addToParcel'))}</button>
      </div>
      <div class="fruit-list">${fruits.map((fruit) => fruitRowHtml(fruit, {
        pendingTasks: pendingByFruit.get(fruit.id) || 0,
        harvestedKg: harvestKgByFruit.get(fruit.id) || 0,
      })).join('')}</div>
    </section>
  `;
}

function fruitHarvestsSectionHtml(state, report, selectedYear, filterIsAll, yearOptions) {
  const yearSelect = yearOptions
    .map((year) => `<option value="${year}" ${!filterIsAll && year === selectedYear ? 'selected' : ''}>${esc(t('fruits.harvestYearOption', { year }))}</option>`)
    .join('');
  const rows = report.records.map((record) => {
    const fruit = record.fruit;
    const parcel = getParcel(state, fruit.parcelId);
    const subtitle = [record.speciesName, parcel?.name].filter(Boolean).join(' · ');
    return `
      <tr data-fruit-harvest="${esc(record.id)}">
        <td><strong>${formatDate(record.date, { year: true })}</strong></td>
        <td><strong>${esc(record.fruitName)}</strong><span class="table-sub">${esc(subtitle)}</span></td>
        <td><strong>${esc(formatNumber(record.kg, 1))} kg</strong></td>
        <td>${record.quality ? esc(harvestQualityLabel(record.quality)) : '—'}</td>
        <td>${record.notes ? esc(record.notes) : '—'}</td>
        <td><div class="row-actions">
          <button type="button" class="icon-btn" data-action="edit-fruit-harvest" data-id="${esc(record.id)}" title="${esc(t('fruits.harvestEdit'))}" aria-label="${esc(t('fruits.harvestEditAria', { name: record.fruitName }))}">${icon('edit', 16)}</button>
          <button type="button" class="icon-btn danger" data-action="delete-fruit-harvest" data-id="${esc(record.id)}" title="${esc(t('fruits.harvestDelete'))}" aria-label="${esc(t('fruits.harvestDeleteAria', { name: record.fruitName }))}">${icon('trash', 16)}</button>
        </div></td>
      </tr>
    `;
  }).join('');
  return `
    <section class="card fruit-harvests-card" id="fruit-harvests" aria-label="${esc(t('fruits.harvestTitle'))}">
      <div class="card-head fruit-harvest-head">
        <div>
          <p class="eyebrow">${esc(t('fruits.harvestEyebrow'))}</p>
          <h3>${esc(t('fruits.harvestTitle'))}</h3>
          <p class="hint">${esc(t('fruits.harvestHint'))}</p>
        </div>
        <div class="fruit-harvest-actions">
          <label class="select-box">
            <span class="sr-only">${esc(t('fruits.harvestFilterAria'))}</span>
            <select data-filter="fruit-harvest-season" aria-label="${esc(t('fruits.harvestFilterAria'))}">
              ${yearSelect}
              <option value="all" ${filterIsAll ? 'selected' : ''}>${esc(t('fruits.harvestAllYears'))}</option>
            </select>
          </label>
          <button type="button" class="btn btn-soft btn-sm" data-action="new-fruit-harvest">${icon('plus', 15)} ${esc(t('fruits.harvestAdd'))}</button>
        </div>
      </div>
      ${report.records.length ? `
        <p class="fruit-harvest-total">${icon('basket', 15)} <strong>${esc(t('fruits.harvestTotalKg', { kg: formatNumber(report.totals.kg, 1) }))}</strong> <span>· ${esc(tc('harvests.record', report.totals.count))}</span></p>
        <div class="table-wrap">
          <table class="table fruit-harvests-table">
            <thead><tr>
              <th>${esc(t('ui.label.harvestDate'))}</th>
              <th>${esc(t('fruits.harvestFruit'))}</th>
              <th>${esc(t('fruits.harvestKg'))}</th>
              <th>${esc(t('fruits.harvestQuality'))}</th>
              <th>${esc(t('ui.label.notes'))}</th>
              <th aria-label="${esc(t('irrigation.table.actions'))}"></th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      ` : `
        <div class="fruit-harvest-empty">
          <div class="empty-icon">${icon('basket', 30)}</div>
          <h4>${esc(selectedYear ? t('fruits.harvestEmptyYearTitle', { year: selectedYear }) : t('fruits.harvestEmptyTitle'))}</h4>
          <p>${esc(selectedYear ? t('fruits.harvestEmptyYearText') : t('fruits.harvestEmptyText'))}</p>
        </div>
      `}
    </section>
  `;
}

export function renderFruits(state, ui = {}) {
  const parcels = state.parcels.slice().sort(compareParcelMapPosition);
  const fruits = Array.isArray(state.fruitTrees) ? state.fruitTrees : [];
  const totalTrees = fruits.reduce((total, fruit) => total + (Math.max(0, Number(fruit.count)) || 0), 0);
  const speciesKeys = new Set(fruits.map((fruit) => fruitSpeciesInfo(fruit).id === 'custom'
    ? `custom:${fruitSpeciesInfo(fruit).name}`
    : fruitSpeciesInfo(fruit).id));
  const grouped = parcels
    .map((parcel) => ({ parcel, fruits: fruits.filter((fruit) => fruit.parcelId === parcel.id) }))
    .filter((entry) => entry.fruits.length > 0);
  const canAdd = parcels.length > 0;

  const currentYear = Number(todayISO().slice(0, 4));
  const activeSeason = Number(state.settings?.season) || currentYear;
  const harvestFilter = ui.fruits?.harvestSeason ?? String(currentYear);
  const filterIsAll = harvestFilter === 'all';
  const requestedYear = Number(harvestFilter);
  const selectedYear = filterIsAll
    ? null
    : (Number.isInteger(requestedYear) && requestedYear > 0 ? requestedYear : currentYear);
  const fruitHarvests = Array.isArray(state.fruitHarvests) ? state.fruitHarvests : [];
  const report = fruitHarvestReport(state, { season: selectedYear });
  const allReport = fruitHarvestReport(state, { season: null });
  const years = new Set([currentYear, activeSeason]);
  if (selectedYear) years.add(selectedYear);
  for (const harvest of fruitHarvests) {
    const year = harvestSeason(harvest);
    if (year) years.add(year);
  }
  const yearOptions = [...years].sort((a, b) => b - a);

  const pendingByFruit = new Map();
  for (const task of state.manualTasks || []) {
    if (!task.fruitId || task.done) continue;
    pendingByFruit.set(task.fruitId, (pendingByFruit.get(task.fruitId) || 0) + 1);
  }
  const harvestKgByFruit = new Map();
  for (const harvest of allReport.records) {
    harvestKgByFruit.set(harvest.fruitId, (harvestKgByFruit.get(harvest.fruitId) || 0) + Math.max(0, Number(harvest.kg) || 0));
  }

  const header = `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('fruits.eyebrow'))}</p>
        <h2>${esc(t('fruits.title'))}</h2>
        <p class="page-sub">${esc(t('fruits.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-soft" data-action="open-fruits-map">${icon('tree', 16)} ${esc(t('fruits.viewMap'))}</button>
        ${canAdd ? `<button type="button" class="btn btn-primary" data-action="new-fruit">${icon('plus', 16)} ${esc(t('fruits.new'))}</button>` : ''}
      </div>
    </section>
  `;

  if (!parcels.length) {
    return `${header}
      <section class="empty-state card">
        <div class="empty-icon">${icon('tree', 34)}</div>
        <h3>${esc(t('fruits.noParcelsTitle'))}</h3>
        <p>${esc(t('fruits.noParcelsText'))}</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/parcelas">${icon('layers', 16)} ${esc(t('fruits.noParcelsAction'))}</a>
        </div>
      </section>
    `;
  }

  if (!fruits.length) {
    return `${header}
      <section class="empty-state card">
        <div class="empty-icon">${icon('tree', 34)}</div>
        <h3>${esc(t('fruits.emptyTitle'))}</h3>
        <p>${esc(t('fruits.emptyText'))}</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" data-action="new-fruit">${icon('plus', 16)} ${esc(t('fruits.emptyCreate'))}</button>
        </div>
      </section>
    `;
  }

  return `${header}
    <section class="fruit-stats" aria-label="${esc(t('fruits.statsAria'))}">
      <div class="fruit-stat"><span>${esc(t('fruits.statsRecords'))}</span><strong>${esc(tc('units.fruit', fruits.length))}</strong></div>
      <div class="fruit-stat"><span>${esc(t('fruits.statsTrees'))}</span><strong>${esc(tc('units.tree', totalTrees))}</strong></div>
      <div class="fruit-stat"><span>${esc(t('fruits.statsSpecies'))}</span><strong>${esc(tc('units.species', speciesKeys.size))}</strong></div>
      <div class="fruit-stat"><span>${esc(selectedYear ? t('fruits.statsHarvestYear', { year: selectedYear }) : t('fruits.statsHarvestAll'))}</span><strong>${esc(formatNumber(report.totals.kg, 1))} kg</strong></div>
    </section>
    <div class="stack fruit-groups">
      ${grouped.map(({ parcel, fruits: parcelFruits }) => groupHtml(parcel, parcelFruits, pendingByFruit, harvestKgByFruit)).join('')}
    </div>
    ${fruitHarvestsSectionHtml(state, report, selectedYear, filterIsAll, yearOptions)}
  `;
}
