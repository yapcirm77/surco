import { t, tc } from '../i18n.js';
import {
  addDays,
  esc,
  formatDate,
  formatMoney,
  formatNumber,
  icon,
  normalizeText,
  todayISO,
} from '../utils.js';

const CATEGORY_ICONS = {
  fertilizer: 'leaf',
  amendment: 'layers',
  phytosanitary: 'alert',
  substrate: 'tray',
  other: 'basket',
};

export function renderInventory(state, ui) {
  const today = todayISO();
  const expiringLimit = addDays(today, 30);
  const all = state.supplies || [];
  const query = normalizeText(ui.inventory?.query || '');
  const category = ui.inventory?.category || 'all';
  const alertFilter = ui.inventory?.alert || 'all';
  const isLow = (item) => Number(item.minStock) > 0 && Number(item.quantity) <= Number(item.minStock);
  const isExpired = (item) => item.expiryDate && item.expiryDate < today;
  const isExpiring = (item) => item.expiryDate && item.expiryDate >= today && item.expiryDate <= expiringLimit;
  const lowCount = all.filter(isLow).length;
  const expiringCount = all.filter((item) => isExpired(item) || isExpiring(item)).length;
  const value = all.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.unitCost) || 0), 0);
  const filtered = all
    .filter((item) => category === 'all' || item.category === category)
    .filter((item) => {
      if (alertFilter === 'low') return isLow(item);
      if (alertFilter === 'expiring') return isExpired(item) || isExpiring(item);
      return true;
    })
    .filter((item) => !query || normalizeText(`${item.name} ${item.provider} ${item.notes}`).includes(query))
    .slice()
    .sort((a, b) => Number(isLow(b)) - Number(isLow(a))
      || Number(isExpired(b) || isExpiring(b)) - Number(isExpired(a) || isExpiring(a))
      || String(a.name).localeCompare(String(b.name), 'es'));
  const summary = [
    { label: t('inventory.summary.references'), value: formatNumber(all.length, 0), iconName: 'basket', tone: 'tone-green' },
    { label: t('inventory.summary.low'), value: formatNumber(lowCount, 0), iconName: 'alert', tone: lowCount ? 'tone-red' : 'tone-green' },
    { label: t('inventory.summary.expiring'), value: formatNumber(expiringCount, 0), iconName: 'calendar', tone: expiringCount ? 'tone-amber' : 'tone-green' },
    { label: t('inventory.summary.value'), value: formatMoney(value), iconName: 'coins', tone: 'tone-blue' },
  ];

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('inventory.eyebrow'))}</p>
        <h2>${esc(t('inventory.title'))}</h2>
        <p class="page-sub">${esc(t('inventory.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-supply">${icon('plus', 16)} ${esc(t('inventory.new'))}</button>
      </div>
    </section>

    <div class="stat-grid inventory-stats">
      ${summary.map((item) => `<article class="stat-card ${item.tone}">
        <div class="stat-icon">${icon(item.iconName, 20)}</div>
        <div class="stat-label">${esc(item.label)}</div>
        <div class="stat-value">${esc(item.value)}</div>
      </article>`).join('')}
    </div>

    <div class="toolbar inventory-toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="inventory-search" type="search" data-search="inventory" value="${esc(ui.inventory?.query || '')}" placeholder="${esc(t('inventory.search.placeholder'))}" aria-label="${esc(t('inventory.search.aria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('inventory.filter.categoryAria'))}</span>
        <select data-filter="inventory-category" aria-label="${esc(t('inventory.filter.categoryAria'))}">
          <option value="all">${esc(t('inventory.categories.all'))}</option>
          ${['fertilizer', 'amendment', 'phytosanitary', 'substrate', 'otherMaterial'].map((key) => `<option value="${key}" ${category === key ? 'selected' : ''}>${esc(t(`inventory.categories.${key}`))}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('inventory.filter.alertAria'))}</span>
        <select data-filter="inventory-alert" aria-label="${esc(t('inventory.filter.alertAria'))}">
          <option value="all">${esc(t('inventory.filter.allAlerts'))}</option>
          <option value="low" ${alertFilter === 'low' ? 'selected' : ''}>${esc(t('inventory.filter.low'))}</option>
          <option value="expiring" ${alertFilter === 'expiring' ? 'selected' : ''}>${esc(t('inventory.filter.expiring'))}</option>
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('inventory.count', filtered.length))}</span>
    </div>

    ${all.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('basket', 34)}</div>
        <h3>${esc(t('inventory.empty.title'))}</h3>
        <p>${esc(t('inventory.empty.text'))}</p>
        <div class="empty-actions"><button class="btn btn-primary" data-action="new-supply">${icon('plus', 16)} ${esc(t('inventory.empty.create'))}</button></div>
      </section>
    ` : filtered.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>${esc(t('inventory.empty.filteredTitle'))}</h3>
        <p>${esc(t('inventory.empty.filteredText'))}</p>
      </section>
    ` : `
      <div class="table-wrap">
        <table class="table inventory-table">
          <thead><tr>
            <th>${esc(t('inventory.table.supply'))}</th>
            <th>${esc(t('inventory.table.category'))}</th>
            <th>${esc(t('inventory.table.stock'))}</th>
            <th>${esc(t('inventory.table.min'))}</th>
            <th>${esc(t('inventory.table.expiry'))}</th>
            <th>${esc(t('inventory.table.provider'))}</th>
            <th>${esc(t('inventory.table.value'))}</th>
            <th><span class="sr-only">${esc(t('inventory.table.actions'))}</span></th>
          </tr></thead>
          <tbody>
            ${filtered.map((item) => {
              const low = isLow(item);
              const expired = isExpired(item);
              const soon = isExpiring(item);
              const unitLabel = t(`inventory.units.${item.unit}`);
              const value = Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.unitCost) || 0);
              return `<tr class="${low || expired ? 'is-inventory-alert' : ''}">
                <td>
                  <div class="inventory-name">
                    <span class="inventory-category-icon">${icon(CATEGORY_ICONS[item.category] || 'basket', 17)}</span>
                    <div>
                      <strong>${esc(item.name)}</strong>
                      ${item.notes ? `<span class="table-sub">${esc(item.notes)}</span>` : ''}
                    </div>
                  </div>
                </td>
                <td><span class="badge badge-neutral">${esc(t(`inventory.categories.${item.category}`))}</span></td>
                <td>
                  <strong>${formatNumber(item.quantity, item.quantity % 1 ? 2 : 0)} ${esc(unitLabel)}</strong>
                  <div class="inventory-badges">
                    ${Number(item.quantity) <= 0 ? `<span class="badge badge-danger">${esc(t('inventory.status.out'))}</span>` : ''}
                    ${low && Number(item.quantity) > 0 ? `<span class="badge badge-warn">${esc(t('inventory.status.low'))}</span>` : ''}
                  </div>
                </td>
                <td>${formatNumber(item.minStock, item.minStock % 1 ? 2 : 0)} ${esc(unitLabel)}</td>
                <td>
                  ${item.expiryDate ? `${formatDate(item.expiryDate, { year: true })}${expired ? `<span class="badge badge-danger">${esc(t('inventory.status.expired'))}</span>` : soon ? `<span class="badge badge-warn">${esc(t('inventory.status.soon'))}</span>` : ''}` : '—'}
                </td>
                <td>${item.provider ? esc(item.provider) : '—'}</td>
                <td>${item.unitCost > 0 ? `${formatMoney(item.unitCost)} / ${esc(unitLabel)}<span class="table-sub">${formatMoney(value)}</span>` : '—'}</td>
                <td><div class="row-actions">
                  <button class="icon-btn" data-action="edit-supply" data-id="${esc(item.id)}" title="${esc(t('inventory.actions.edit'))}" aria-label="${esc(t('inventory.actions.editAria', { name: item.name }))}">${icon('edit', 16)}</button>
                  <button class="icon-btn danger" data-action="delete-supply" data-id="${esc(item.id)}" title="${esc(t('inventory.actions.delete'))}" aria-label="${esc(t('inventory.actions.deleteAria', { name: item.name }))}">${icon('trash', 16)}</button>
                </div></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `}
  `;
}
