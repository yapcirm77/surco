import { t, tc } from '../i18n.js';
import {
  esc,
  formatDate,
  formatNumber,
  icon,
  normalizeText,
} from '../utils.js';

const TYPE_ICONS = {
  pest: 'alert',
  disease: 'alert',
  weed: 'leaf',
  beneficial: 'sprout',
  otherObservation: 'search',
};

export function renderScouting(state, ui) {
  const all = state.scouting || [];
  const query = normalizeText(ui.scouting?.query || '');
  const parcelId = ui.scouting?.parcelId || 'all';
  const type = ui.scouting?.type || 'all';
  const status = ui.scouting?.status || 'all';
  const filtered = all
    .filter((entry) => parcelId === 'all' || entry.parcelId === parcelId)
    .filter((entry) => type === 'all' || entry.type === type)
    .filter((entry) => status === 'all' || entry.status === status)
    .filter((entry) => {
      if (!query) return true;
      const bed = state.beds.find((item) => item.id === entry.bedId);
      return normalizeText(`${entry.name} ${entry.notes} ${bed?.name || ''}`).includes(query);
    })
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  const openCount = all.filter((entry) => entry.status !== 'resolved').length;
  const highCount = all.filter((entry) => entry.status !== 'resolved' && entry.severity === 'high').length;
  const treatedCount = all.filter((entry) => entry.status === 'treated').length;
  const resolvedCount = all.filter((entry) => entry.status === 'resolved').length;
  const summary = [
    { label: t('scouting.summary.open'), value: formatNumber(openCount, 0), iconName: 'alert', tone: openCount ? 'tone-amber' : 'tone-green' },
    { label: t('scouting.summary.high'), value: formatNumber(highCount, 0), iconName: 'alert', tone: highCount ? 'tone-red' : 'tone-green' },
    { label: t('scouting.summary.treated'), value: formatNumber(treatedCount, 0), iconName: 'clock', tone: 'tone-blue' },
    { label: t('scouting.summary.resolved'), value: formatNumber(resolvedCount, 0), iconName: 'check', tone: 'tone-green' },
  ];
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('scouting.eyebrow'))}</p>
        <h2>${esc(t('scouting.title'))}</h2>
        <p class="page-sub">${esc(t('scouting.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-scouting">${icon('plus', 16)} ${esc(t('scouting.new'))}</button>
      </div>
    </section>
    <div class="stat-grid scouting-stats">
      ${summary.map((item) => `<article class="stat-card ${item.tone}">
        <div class="stat-icon">${icon(item.iconName, 20)}</div>
        <div class="stat-label">${esc(item.label)}</div>
        <div class="stat-value">${esc(item.value)}</div>
      </article>`).join('')}
    </div>
    <div class="toolbar scouting-toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="scouting-search" type="search" data-search="scouting" value="${esc(ui.scouting?.query || '')}" placeholder="${esc(t('scouting.search.placeholder'))}" aria-label="${esc(t('scouting.search.aria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('scouting.filter.typeAria'))}</span>
        <select data-filter="scouting-type" aria-label="${esc(t('scouting.filter.typeAria'))}">
          <option value="all">${esc(t('scouting.filter.allTypes'))}</option>
          ${['pest', 'disease', 'weed', 'beneficial', 'otherObservation'].map((key) => `<option value="${key}" ${type === key ? 'selected' : ''}>${esc(t(`scouting.types.${key}`))}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('scouting.filter.statusAria'))}</span>
        <select data-filter="scouting-status" aria-label="${esc(t('scouting.filter.statusAria'))}">
          <option value="all">${esc(t('scouting.filter.allStatuses'))}</option>
          ${['open', 'treated', 'resolved'].map((key) => `<option value="${key}" ${status === key ? 'selected' : ''}>${esc(t(`scouting.status.${key}`))}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('scouting.filter.parcelAria'))}</span>
        <select data-filter="scouting-parcel" aria-label="${esc(t('scouting.filter.parcelAria'))}">
          <option value="all">${esc(t('irrigation.filter.allParcels'))}</option>
          ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('scouting.count', filtered.length))}</span>
    </div>
    ${all.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('alert', 34)}</div>
        <h3>${esc(t('scouting.empty.title'))}</h3>
        <p>${esc(t('scouting.empty.text'))}</p>
        <div class="empty-actions"><button class="btn btn-primary" data-action="new-scouting">${icon('plus', 16)} ${esc(t('scouting.empty.create'))}</button></div>
      </section>
    ` : filtered.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>${esc(t('scouting.empty.filteredTitle'))}</h3>
        <p>${esc(t('scouting.empty.filteredText'))}</p>
      </section>
    ` : `
      <div class="table-wrap">
        <table class="table scouting-table">
          <thead><tr>
            <th>${esc(t('scouting.table.date'))}</th>
            <th>${esc(t('scouting.table.issue'))}</th>
            <th>${esc(t('scouting.table.place'))}</th>
            <th>${esc(t('scouting.table.severity'))}</th>
            <th>${esc(t('scouting.table.status'))}</th>
            <th>${esc(t('ui.label.notes'))}</th>
            <th><span class="sr-only">${esc(t('scouting.table.actions'))}</span></th>
          </tr></thead>
          <tbody>
            ${filtered.map((entry) => {
              const parcel = state.parcels.find((item) => item.id === entry.parcelId);
              const bed = state.beds.find((item) => item.id === entry.bedId);
              return `<tr class="scouting-row-${entry.status}">
                <td><strong>${formatDate(entry.date, { year: true })}</strong></td>
                <td>
                  <div class="scouting-issue">
                    <span class="scouting-issue-icon">${icon(TYPE_ICONS[entry.type] || 'search', 16)}</span>
                    <div><strong>${esc(entry.name)}</strong><span class="table-sub">${esc(t(`scouting.types.${entry.type}`))}</span></div>
                  </div>
                </td>
                <td><span>${esc(parcel?.name || t('irrigation.noParcel'))}</span><span class="table-sub">${esc(bed?.name || t('irrigation.wholeParcel'))}</span></td>
                <td><span class="badge ${entry.severity === 'high' ? 'badge-danger' : entry.severity === 'medium' ? 'badge-warn' : 'badge-neutral'}">${esc(t(`scouting.severity.${entry.severity}`))}</span></td>
                <td><span class="badge ${entry.status === 'resolved' ? 'badge-ok' : entry.status === 'treated' ? 'badge-warn' : 'badge-neutral'}">${esc(t(`scouting.status.${entry.status}`))}</span></td>
                <td>${entry.notes ? esc(entry.notes) : '—'}</td>
                <td><div class="row-actions">
                  <button class="icon-btn" data-action="edit-scouting" data-id="${esc(entry.id)}" title="${esc(t('scouting.actions.edit'))}" aria-label="${esc(t('scouting.actions.editAria'))}">${icon('edit', 16)}</button>
                  <button class="icon-btn danger" data-action="delete-scouting" data-id="${esc(entry.id)}" title="${esc(t('scouting.actions.delete'))}" aria-label="${esc(t('scouting.actions.deleteAria'))}">${icon('trash', 16)}</button>
                </div></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `}
  `;
}
