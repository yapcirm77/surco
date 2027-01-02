import { t, tc } from '../i18n.js';
import { irrigationTabsHtml, renderHydraulicDesignPage } from './hydraulics.js';
import { fruitLabel } from '../model.js';
import {
  esc,
  formatDate,
  formatMinutes,
  formatNumber,
  icon,
  normalizeText,
} from '../utils.js';

export function renderIrrigation(state, ui) {
  if (ui.irrigation?.tab === 'design') return renderHydraulicDesignPage(state, ui);
  const all = state.irrigations || [];
  const query = normalizeText(ui.irrigation?.query || '');
  const parcelId = ui.irrigation?.parcelId || 'all';
  const method = ui.irrigation?.method || 'all';
  const filtered = all
    .filter((entry) => parcelId === 'all' || entry.parcelId === parcelId)
    .filter((entry) => method === 'all' || entry.method === method)
    .filter((entry) => {
      if (!query) return true;
      const bed = state.beds.find((item) => item.id === entry.bedId);
      const fruit = entry.fruitId ? (state.fruitTrees || []).find((item) => item.id === entry.fruitId) : null;
      return normalizeText(`${entry.notes} ${bed?.name || ''} ${fruit ? fruitLabel(fruit) : ''}`).includes(query);
    })
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  const liters = filtered.reduce((sum, entry) => sum + Math.max(0, Number(entry.liters) || 0), 0);
  const minutes = filtered.reduce((sum, entry) => sum + Math.max(0, Number(entry.minutes) || 0), 0);
  const average = filtered.length ? liters / filtered.length : 0;
  const summary = [
    { label: t('irrigation.summary.events'), value: formatNumber(filtered.length, 0), iconName: 'calendar', tone: 'tone-blue' },
    { label: t('irrigation.summary.liters'), value: `${formatNumber(liters, 1)} L`, iconName: 'leaf', tone: 'tone-green' },
    { label: t('irrigation.summary.minutes'), value: formatMinutes(minutes), iconName: 'clock', tone: 'tone-amber' },
    { label: t('irrigation.summary.average'), value: `${formatNumber(average, 1)} L`, iconName: 'chart', tone: 'tone-green' },
  ];
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('irrigation.eyebrow'))}</p>
        <h2>${esc(t('irrigation.title'))}</h2>
        <p class="page-sub">${esc(t('irrigation.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-irrigation">${icon('plus', 16)} ${esc(t('irrigation.new'))}</button>
      </div>
    </section>
    ${irrigationTabsHtml('records')}
    <div class="stat-grid irrigation-stats">
      ${summary.map((item) => `<article class="stat-card ${item.tone}">
        <div class="stat-icon">${icon(item.iconName, 20)}</div>
        <div class="stat-label">${esc(item.label)}</div>
        <div class="stat-value">${esc(item.value)}</div>
      </article>`).join('')}
    </div>
    <div class="toolbar irrigation-toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="irrigation-search" type="search" data-search="irrigation" value="${esc(ui.irrigation?.query || '')}" placeholder="${esc(t('irrigation.search.placeholder'))}" aria-label="${esc(t('irrigation.search.aria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('irrigation.filter.parcelAria'))}</span>
        <select data-filter="irrigation-parcel" aria-label="${esc(t('irrigation.filter.parcelAria'))}">
          <option value="all">${esc(t('irrigation.filter.allParcels'))}</option>
          ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('irrigation.filter.methodAria'))}</span>
        <select data-filter="irrigation-method" aria-label="${esc(t('irrigation.filter.methodAria'))}">
          <option value="all">${esc(t('irrigation.filter.allMethods'))}</option>
          ${['drip', 'sprinkler', 'hose', 'flood', 'otherMethod'].map((key) => `<option value="${key}" ${method === key ? 'selected' : ''}>${esc(t(`irrigation.methods.${key}`))}</option>`).join('')}
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('irrigation.count', filtered.length))}</span>
    </div>
    ${all.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('leaf', 34)}</div>
        <h3>${esc(t('irrigation.empty.title'))}</h3>
        <p>${esc(t('irrigation.empty.text'))}</p>
        <div class="empty-actions"><button class="btn btn-primary" data-action="new-irrigation">${icon('plus', 16)} ${esc(t('irrigation.empty.create'))}</button></div>
      </section>
    ` : filtered.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>${esc(t('irrigation.empty.filteredTitle'))}</h3>
        <p>${esc(t('irrigation.empty.filteredText'))}</p>
      </section>
    ` : `
      <div class="table-wrap">
        <table class="table irrigation-table">
          <thead><tr>
            <th>${esc(t('irrigation.table.date'))}</th>
            <th>${esc(t('irrigation.table.place'))}</th>
            <th>${esc(t('irrigation.table.method'))}</th>
            <th>${esc(t('irrigation.table.minutes'))}</th>
            <th>${esc(t('irrigation.table.liters'))}</th>
            <th>${esc(t('ui.label.notes'))}</th>
            <th><span class="sr-only">${esc(t('irrigation.table.actions'))}</span></th>
          </tr></thead>
          <tbody>
            ${filtered.map((entry) => {
              const parcel = state.parcels.find((item) => item.id === entry.parcelId);
              const bed = state.beds.find((item) => item.id === entry.bedId);
              const fruit = entry.fruitId ? (state.fruitTrees || []).find((item) => item.id === entry.fruitId) : null;
              const targetName = fruit ? `${t('irrigation.fruitTarget')} · ${fruitLabel(fruit)}` : (bed?.name || t('irrigation.wholeParcel'));
              return `<tr>
                <td><strong>${formatDate(entry.date, { year: true })}</strong></td>
                <td>
                  <span>${esc(parcel?.name || t('irrigation.noParcel'))}</span>
                  <span class="table-sub">${esc(targetName)}</span>
                </td>
                <td><span class="badge badge-neutral">${icon('leaf', 12)} ${esc(t(`irrigation.methods.${entry.method}`))}</span></td>
                <td>${entry.minutes > 0 ? formatMinutes(entry.minutes) : '—'}</td>
                <td>${entry.liters > 0 ? `${formatNumber(entry.liters, entry.liters % 1 ? 1 : 0)} L` : '—'}</td>
                <td>${entry.notes ? esc(entry.notes) : '—'}</td>
                <td><div class="row-actions">
                  <button class="icon-btn" data-action="edit-irrigation" data-id="${esc(entry.id)}" title="${esc(t('irrigation.actions.edit'))}" aria-label="${esc(t('irrigation.actions.editAria'))}">${icon('edit', 16)}</button>
                  <button class="icon-btn danger" data-action="delete-irrigation" data-id="${esc(entry.id)}" title="${esc(t('irrigation.actions.delete'))}" aria-label="${esc(t('irrigation.actions.deleteAria'))}">${icon('trash', 16)}</button>
                </div></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `}
  `;
}
