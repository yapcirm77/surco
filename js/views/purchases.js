import { t, tc } from '../i18n.js';
import {
  esc,
  formatDate,
  formatMoney,
  formatNumber,
  icon,
  normalizeText,
} from '../utils.js';

const CATEGORY_ICONS = {
  seeds: 'seed',
  plants: 'sprout',
  fertilizer: 'leaf',
  amendment: 'layers',
  phytosanitary: 'alert',
  substrate: 'tray',
  tools: 'wallet',
  otherPurchase: 'basket',
};

export function renderPurchases(state, ui) {
  const all = state.purchases || [];
  const query = normalizeText(ui.purchases?.query || '');
  const category = ui.purchases?.category || 'all';
  const status = ui.purchases?.status || 'all';
  const priority = ui.purchases?.priority || 'all';
  const filtered = all
    .filter((entry) => category === 'all' || entry.category === category)
    .filter((entry) => status === 'all' || entry.status === status)
    .filter((entry) => priority === 'all' || entry.priority === priority)
    .filter((entry) => !query || normalizeText(`${entry.name} ${entry.supplier} ${entry.notes}`).includes(query))
    .slice()
    .sort((a, b) => {
      const done = (entry) => ['received', 'cancelled'].includes(entry.status) ? 1 : 0;
      return done(a) - done(b)
        || Number(b.priority === 'high') - Number(a.priority === 'high')
        || String(a.neededBy || '9999').localeCompare(String(b.neededBy || '9999'))
        || String(a.name).localeCompare(String(b.name), 'es');
    });
  const active = all.filter((entry) => !['received', 'cancelled'].includes(entry.status));
  const pendingCount = active.filter((entry) => entry.status === 'pending').length;
  const highCount = active.filter((entry) => entry.priority === 'high').length;
  const orderedCount = active.filter((entry) => entry.status === 'ordered').length;
  const budget = active.reduce((sum, entry) => sum + Math.max(0, Number(entry.quantity) || 0) * Math.max(0, Number(entry.estimatedPrice) || 0), 0);
  const summary = [
    { label: t('purchases.summary.pending'), value: formatNumber(pendingCount, 0), iconName: 'basket', tone: pendingCount ? 'tone-amber' : 'tone-green' },
    { label: t('purchases.summary.high'), value: formatNumber(highCount, 0), iconName: 'alert', tone: highCount ? 'tone-red' : 'tone-green' },
    { label: t('purchases.summary.ordered'), value: formatNumber(orderedCount, 0), iconName: 'clock', tone: 'tone-blue' },
    { label: t('purchases.summary.budget'), value: formatMoney(budget), iconName: 'coins', tone: 'tone-green' },
  ];
  const lowSupplies = (state.supplies || [])
    .filter((item) => Number(item.minStock) > 0 && Number(item.quantity) <= Number(item.minStock))
    .map((item) => {
      const suggested = Math.max(Number(item.minStock) * 2 - Number(item.quantity), Number(item.minStock) - Number(item.quantity), 0);
      return { item, suggested };
    });
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('purchases.eyebrow'))}</p>
        <h2>${esc(t('purchases.title'))}</h2>
        <p class="page-sub">${esc(t('purchases.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-purchase">${icon('plus', 16)} ${esc(t('purchases.new'))}</button>
      </div>
    </section>
    <div class="stat-grid purchases-stats">
      ${summary.map((item) => `<article class="stat-card ${item.tone}">
        <div class="stat-icon">${icon(item.iconName, 20)}</div>
        <div class="stat-label">${esc(item.label)}</div>
        <div class="stat-value">${esc(item.value)}</div>
      </article>`).join('')}
    </div>
    ${lowSupplies.length ? `
      <section class="card purchase-suggestions">
        <div>
          <strong>${icon('alert', 15)} ${esc(t('purchases.suggestions.title'))}</strong>
          <p class="hint">${esc(t('purchases.suggestions.hint'))}</p>
        </div>
        <div class="purchase-suggestion-list">
          ${lowSupplies.map(({ item, suggested }) => `<div class="purchase-suggestion">
            <div><strong>${esc(item.name)}</strong><span class="hint">${esc(t('purchases.suggestions.stock', { current: formatNumber(item.quantity, item.quantity % 1 ? 2 : 0), min: formatNumber(item.minStock, item.minStock % 1 ? 2 : 0), unit: item.unit }))}</span></div>
            <span class="badge badge-warn">${formatNumber(suggested, suggested % 1 ? 2 : 0)} ${esc(item.unit)}</span>
            <button type="button" class="btn btn-soft btn-sm" data-action="new-purchase-from-supply" data-id="${esc(item.id)}">${icon('plus', 13)} ${esc(t('purchases.suggestions.add'))}</button>
          </div>`).join('')}
        </div>
      </section>
    ` : ''}
    <div class="toolbar purchases-toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="purchases-search" type="search" data-search="purchases" value="${esc(ui.purchases?.query || '')}" placeholder="${esc(t('purchases.search.placeholder'))}" aria-label="${esc(t('purchases.search.aria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('purchases.filter.categoryAria'))}</span>
        <select data-filter="purchases-category" aria-label="${esc(t('purchases.filter.categoryAria'))}">
          <option value="all">${esc(t('purchases.categories.all'))}</option>
          ${['seeds', 'plants', 'fertilizer', 'amendment', 'phytosanitary', 'substrate', 'tools', 'otherPurchase'].map((key) => `<option value="${key}" ${category === key ? 'selected' : ''}>${esc(t(`purchases.categories.${key}`))}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('purchases.filter.statusAria'))}</span>
        <select data-filter="purchases-status" aria-label="${esc(t('purchases.filter.statusAria'))}">
          <option value="all">${esc(t('purchases.filter.allStatuses'))}</option>
          ${['pending', 'ordered', 'received', 'cancelled'].map((key) => `<option value="${key}" ${status === key ? 'selected' : ''}>${esc(t(`purchases.status.${key}`))}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('purchases.filter.priorityAria'))}</span>
        <select data-filter="purchases-priority" aria-label="${esc(t('purchases.filter.priorityAria'))}">
          <option value="all">${esc(t('purchases.filter.allPriorities'))}</option>
          ${['high', 'normal', 'low'].map((key) => `<option value="${key}" ${priority === key ? 'selected' : ''}>${esc(t(`purchases.priority.${key}`))}</option>`).join('')}
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('purchases.count', filtered.length))}</span>
    </div>
    ${all.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('basket', 34)}</div>
        <h3>${esc(t('purchases.empty.title'))}</h3>
        <p>${esc(t('purchases.empty.text'))}</p>
        <div class="empty-actions"><button class="btn btn-primary" data-action="new-purchase">${icon('plus', 16)} ${esc(t('purchases.empty.create'))}</button></div>
      </section>
    ` : filtered.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>${esc(t('purchases.empty.filteredTitle'))}</h3>
        <p>${esc(t('purchases.empty.filteredText'))}</p>
      </section>
    ` : `
      <div class="table-wrap">
        <table class="table purchases-table">
          <thead><tr>
            <th>${esc(t('purchases.table.item'))}</th>
            <th>${esc(t('purchases.table.quantity'))}</th>
            <th>${esc(t('purchases.table.supplier'))}</th>
            <th>${esc(t('purchases.table.neededBy'))}</th>
            <th>${esc(t('purchases.table.priority'))}</th>
            <th>${esc(t('purchases.table.status'))}</th>
            <th>${esc(t('purchases.table.price'))}</th>
            <th><span class="sr-only">${esc(t('purchases.table.actions'))}</span></th>
          </tr></thead>
          <tbody>
            ${filtered.map((entry) => {
              const cost = Math.max(0, Number(entry.quantity) || 0) * Math.max(0, Number(entry.estimatedPrice) || 0);
              const done = ['received', 'cancelled'].includes(entry.status);
              return `<tr class="${done ? 'is-purchase-done' : ''}">
                <td><div class="inventory-name"><span class="inventory-category-icon">${icon(CATEGORY_ICONS[entry.category] || 'basket', 17)}</span><div><strong>${esc(entry.name)}</strong><span class="table-sub">${esc(t(`purchases.categories.${entry.category}`))}${entry.notes ? ` · ${esc(entry.notes)}` : ''}</span></div></div></td>
                <td><strong>${formatNumber(entry.quantity, entry.quantity % 1 ? 2 : 0)} ${esc(t(`inventory.units.${entry.unit}`) === `inventory.units.${entry.unit}` ? entry.unit : t(`inventory.units.${entry.unit}`))}</strong></td>
                <td>${entry.supplier ? esc(entry.supplier) : '—'}</td>
                <td>${entry.neededBy ? formatDate(entry.neededBy, { year: true }) : '—'}</td>
                <td><span class="badge ${entry.priority === 'high' ? 'badge-danger' : entry.priority === 'low' ? 'badge-neutral' : 'badge-warn'}">${esc(t(`purchases.priority.${entry.priority}`))}</span></td>
                <td><span class="badge ${entry.status === 'received' ? 'badge-ok' : entry.status === 'cancelled' ? 'badge-neutral' : entry.status === 'ordered' ? 'badge-warn' : 'badge-neutral'}">${esc(t(`purchases.status.${entry.status}`))}</span></td>
                <td>${entry.estimatedPrice > 0 ? `${formatMoney(entry.estimatedPrice)} / ${esc(entry.unit)}<span class="table-sub">${formatMoney(cost)}</span>` : '—'}</td>
                <td><div class="row-actions">
                  <button class="icon-btn" data-action="edit-purchase" data-id="${esc(entry.id)}" title="${esc(t('purchases.actions.edit'))}" aria-label="${esc(t('purchases.actions.editAria', { name: entry.name }))}">${icon('edit', 16)}</button>
                  <button class="icon-btn danger" data-action="delete-purchase" data-id="${esc(entry.id)}" title="${esc(t('purchases.actions.delete'))}" aria-label="${esc(t('purchases.actions.deleteAria', { name: entry.name }))}">${icon('trash', 16)}</button>
                </div></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `}
  `;
}
