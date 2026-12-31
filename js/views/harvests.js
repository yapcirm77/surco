import { HARVEST_UNITS } from '../constants.js';
import { t, tc, tn } from '../i18n.js';
import { harvestIncome, harvestReport, harvestSeason } from '../model.js';
import {
  cropIconContent,
  esc,
  formatDate,
  formatMoney,
  formatMinutes,
  formatNumber,
  icon,
  todayISO,
} from '../utils.js';

function statCard({ iconName, label, value, sub, tone = '' }) {
  return `
    <article class="stat-card ${tone}">
      <div class="stat-icon">${icon(iconName, 20)}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-value">${value}</div>
      <div class="stat-sub">${sub}</div>
    </article>
  `;
}

function cropCell(crop, variety) {
  return `
    <div class="table-crop">
      <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 28)}</span>
      <div>
        <strong>${esc(crop?.name || t('harvests.cropFallback'))}</strong>
        <span class="table-sub">${esc(variety?.name || t('harvests.noVariety'))} · ${esc(crop?.family || t('catalog.crop.otherFamily'))}</span>
      </div>
    </div>
  `;
}

function qualityBadge(quality) {
  if (!quality) return '<span class="muted small">—</span>';
  const tone = {
    Excelente: 'badge-ok',
    Buena: 'badge-neutral',
    Regular: 'badge-warn',
    Baja: 'badge-danger',
  }[quality] || 'badge-neutral';
  const qualityKey = {
    Excelente: 'excellent',
    Buena: 'good',
    Regular: 'fair',
    Baja: 'poor',
  }[quality];
  const label = qualityKey ? t(`harvests.quality.${qualityKey}`) : quality;
  return `<span class="badge ${tone}">${esc(label)}</span>`;
}

function unitSummary(units, { onlyOther = false } = {}) {
  return HARVEST_UNITS
    .filter((unit) => units?.[unit.id] != null)
    .filter((unit) => !onlyOther || unit.toKg == null)
    .map((unit) => `${formatNumber(units[unit.id], 2)} ${t(`harvests.unit.${unit.id}`)}`)
    .join(' · ');
}

function progressCell(entry) {
  if (entry.expectedKg <= 0) return `<span class="muted small">${esc(t('harvests.yieldTable.noEstimate'))}</span>`;
  if (entry.percent == null) return `<span class="muted small">${esc(t('harvests.yieldTable.noKg'))}</span>`;
  const width = Math.min(100, Math.max(0, entry.percent));
  return `
    <div class="harvest-progress">
      <div class="harvest-progress-track">
        <div class="harvest-progress-fill" style="width:${width.toFixed(1)}%"></div>
      </div>
      <span class="harvest-progress-label">${esc(t('harvests.yieldTable.percentOfEstimate', { pct: formatNumber(entry.percent, 0) }))}</span>
    </div>
  `;
}

function yieldTable(byPlanting) {
  if (byPlanting.length === 0) {
    return `<div class="mini-empty">${icon('basket', 24)}<p>${esc(t('harvests.yieldTable.noPlantings'))}</p></div>`;
  }
  return `
    <div class="table-wrap">
      <table class="table harvest-table harvest-yield-table">
        <caption class="sr-only">${esc(t('harvests.yieldTable.caption'))}</caption>
        <thead>
          <tr>
            <th>${esc(t('harvests.yieldTable.planting'))}</th>
            <th>${esc(t('harvests.yieldTable.bed'))}</th>
            <th class="hv-num">${esc(t('harvests.yieldTable.estimated'))}</th>
            <th class="hv-num">${esc(t('harvests.yieldTable.harvested'))}</th>
            <th>${esc(t('harvests.yieldTable.progress'))}</th>
            <th class="hv-num">${esc(t('harvests.yieldTable.time'))}</th>
          </tr>
        </thead>
        <tbody>
          ${byPlanting.map((entry) => {
            const otherUnits = unitSummary(entry.units, { onlyOther: true });
            return `
              <tr>
                <td>${cropCell(entry.crop, entry.variety)}</td>
                <td>
                  <span>${esc(entry.bed?.name || t('harvests.noBed'))}</span>
                  <span class="table-sub">${esc(entry.parcel?.name || '')}</span>
                </td>
                <td class="hv-num">${formatNumber(entry.expectedKg, 1)} kg</td>
                <td class="hv-num">
                  ${entry.kgRecords > 0
                    ? `<strong>${formatNumber(entry.actualKg, 1)} kg</strong>`
                    : `<span class="muted">${esc(t('harvests.yieldTable.noKg'))}</span>`}
                  <span class="table-sub">${esc(tc('harvests.record', entry.records))}${otherUnits ? ` · ${esc(otherUnits)}` : ''}</span>
                </td>
                <td>${progressCell(entry)}</td>
                <td class="hv-num">${formatMinutes(entry.workMinutes)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function recordActions(record) {
  const cropName = record.crop?.name || t('harvests.cropFallbackLower');
  return `
    <div class="row-actions">
      <button class="icon-btn" data-action="edit-harvest" data-id="${esc(record.id)}" title="${esc(t('harvests.edit'))}" aria-label="${esc(t('harvests.editAria', { crop: cropName }))}">${icon('edit', 16)}</button>
      <button class="icon-btn danger" data-action="delete-harvest" data-id="${esc(record.id)}" title="${esc(t('harvests.delete'))}" aria-label="${esc(t('harvests.deleteAria', { crop: cropName }))}">${icon('trash', 16)}</button>
    </div>
  `;
}

function recordCards(state, records) {
  return `
    <div class="harvest-record-cards">
      ${records.map((record) => `
        <article class="plan-card">
          <div class="plan-card-head">
            <span class="crop-emoji" style="--crop-color:${esc(record.crop?.color || '#4f8a5b')}">${cropIconContent(record.crop, 28)}</span>
            <div class="plan-card-title">
              <strong>${esc(record.crop?.name || t('harvests.cropFallback'))}</strong>
              <span class="muted small">${esc(record.variety?.name || t('harvests.noVariety'))} · ${esc(record.crop?.family || t('catalog.crop.otherFamily'))}</span>
            </div>
            ${recordActions(record)}
          </div>
          <div class="plan-card-meta">
            <span class="badge badge-neutral">${icon('layers', 13)} ${esc(record.bed?.name || t('harvests.noBed'))}${record.parcel?.name ? ` · ${esc(record.parcel.name)}` : ''}</span>
            <span class="badge badge-neutral">${formatDate(record.date, { year: true })}</span>
            ${qualityBadge(record.quality)}
          </div>
          <div class="plan-card-dates">
            <div class="plan-date">
              <span class="plan-date-label">${esc(t('harvests.card.quantity'))}</span>
              <span><strong>${formatNumber(record.quantity, 2)} ${esc(record.unitLabel)}</strong></span>
            </div>
            <div class="plan-date">
              <span class="plan-date-label">${esc(t('harvests.card.time'))}</span>
              <span>${record.workMinutes > 0 ? formatMinutes(record.workMinutes) : '—'}</span>
            </div>
            ${harvestIncome(state, record) > 0 ? `
              <div class="plan-date">
                <span class="plan-date-label">${esc(t('harvests.card.income'))}</span>
                <span><strong>${formatMoney(harvestIncome(state, record))}</strong></span>
              </div>
            ` : ''}
            ${record.notes ? `
              <div class="plan-date">
                <span class="plan-date-label">${esc(t('harvests.card.notes'))}</span>
                <span>${esc(record.notes)}</span>
              </div>
            ` : ''}
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

function recordList(state, records) {
  if (records.length === 0) {
    return `<div class="mini-empty">${icon('basket', 24)}<p>${esc(t('harvests.noSearchMatch'))}</p></div>`;
  }
  return `
    <div class="table-wrap harvest-record-table-wrap">
      <table class="table harvest-table harvest-record-table">
        <caption class="sr-only">${esc(t('harvests.table.caption'))}</caption>
        <thead>
          <tr>
            <th>${esc(t('harvests.table.date'))}</th>
            <th>${esc(t('harvests.table.planting'))}</th>
            <th class="hv-num">${esc(t('harvests.table.quantity'))}</th>
            <th class="hv-num">${esc(t('harvests.table.income'))}</th>
            <th>${esc(t('harvests.table.quality'))}</th>
            <th class="hv-num">${esc(t('harvests.table.time'))}</th>
            <th>${esc(t('harvests.table.notes'))}</th>
            <th><span class="sr-only">${esc(t('harvests.table.actions'))}</span></th>
          </tr>
        </thead>
        <tbody>
          ${records.map((record) => `
            <tr>
              <td>${formatDate(record.date, { year: true })}</td>
              <td>
                ${cropCell(record.crop, record.variety)}
                <span class="table-sub">${esc(record.bed?.name || t('harvests.noBed'))}${record.parcel?.name ? ` · ${esc(record.parcel.name)}` : ''}</span>
              </td>
              <td class="hv-num">
                <strong>${formatNumber(record.quantity, 2)}</strong> ${esc(record.unitLabel)}
              </td>
              <td class="hv-num">${harvestIncome(state, record) > 0 ? formatMoney(harvestIncome(state, record)) : '<span class="muted small">—</span>'}</td>
              <td>${qualityBadge(record.quality)}</td>
              <td class="hv-num">${record.workMinutes > 0 ? formatMinutes(record.workMinutes) : '<span class="muted small">—</span>'}</td>
              <td><span class="harvest-notes">${record.notes ? esc(record.notes) : '<span class="muted small">—</span>'}</span></td>
              <td>${recordActions(record)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    ${recordCards(state, records)}
  `;
}

function cropBars(byCrop) {
  const withKg = byCrop.filter((entry) => entry.actualKg > 0);
  if (withKg.length === 0) return '';
  const maxKg = Math.max(1, ...withKg.map((entry) => entry.actualKg));
  return `
    <section class="card harvest-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('harvests.cropBars.eyebrow'))}</p>
          <h3>${esc(t('harvests.cropBars.title'))}</h3>
          <p class="hint harvest-section-sub">${esc(t('harvests.cropBars.hint'))}</p>
        </div>
      </div>
      <div class="family-bars">
        ${withKg.map((entry) => `
          <div class="family-bar-row">
            <div class="family-bar-label">
              <span class="family-dot" style="--fc:${esc(entry.crop?.color || '#4f8a5b')}"></span>
              <span>${esc(entry.crop?.name || t('harvests.cropFallback'))}</span>
              <span class="family-bar-count">${esc(tc('harvests.record', entry.records))} · ${formatMinutes(entry.workMinutes)}</span>
            </div>
            <div class="family-bar-track">
              <div class="family-bar-fill" style="width:${Math.max(4, Math.round((entry.actualKg / maxKg) * 100))}%; background:${esc(entry.crop?.color || '#4f8a5b')}"></div>
              <span class="family-bar-value">${formatNumber(entry.actualKg, 1)} kg</span>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

export function renderHarvests(state, ui) {
  const currentYear = Number(todayISO().slice(0, 4));
  const activeSeason = Number(state.settings.season) || currentYear;
  const filterIsAll = ui.harvests?.season === 'all';
  const requestedSeason = Number(ui.harvests?.season);
  const selectedSeason = filterIsAll
    ? null
    : (Number.isInteger(requestedSeason) && requestedSeason > 0 ? requestedSeason : currentYear);
  const seasonYears = new Set([activeSeason, currentYear]);
  if (selectedSeason) seasonYears.add(selectedSeason);
  for (const record of state.harvests || []) {
    const year = harvestSeason(record);
    if (year) seasonYears.add(year);
  }
  const yearOptions = [...seasonYears].sort((a, b) => b - a);
  const query = ui.harvests?.query || '';
  const baseReport = harvestReport(state, { season: selectedSeason, query: '' });
  const report = query ? harvestReport(state, { season: selectedSeason, query }) : baseReport;
  const allHistory = harvestReport(state, { season: null, query: '' });
  const hasBaseRecords = baseReport.records.length > 0;

  const pageHead = () => `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('harvests.eyebrow'))}</p>
        <h2>${esc(t('harvests.title'))}</h2>
        <p class="page-sub">${esc(t('harvests.subtitle'))} ${esc(filterIsAll ? t('harvests.showingAll') : t('harvests.showingSeason', { season: selectedSeason }))} ${esc(t('harvests.seasonRule'))}</p>
      </div>
      <div class="page-actions">
        ${report.records.length > 0 ? `<button class="btn btn-soft" data-action="export-harvests-csv">${icon('download', 16)} ${esc(t('harvests.exportCsv'))}</button>` : ''}
        ${report.records.length > 0 ? `<button class="btn btn-soft" data-action="print-harvests">${icon('print', 16)} ${esc(t('harvests.print'))}</button>` : ''}
        <button class="btn btn-primary" data-action="new-harvest">${icon('plus', 16)} ${esc(t('harvests.new'))}</button>
      </div>
    </section>
  `;

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="harvest-search" type="search" data-search="harvests" value="${esc(query)}" placeholder="${esc(t('harvests.searchPlaceholder'))}" aria-label="${esc(t('harvests.searchAria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('harvests.filterAria'))}</span>
        <select data-filter="harvest-season" aria-label="${esc(t('harvests.filterSeasonAria'))}">
          ${yearOptions.map((year) => `<option value="${year}" ${!filterIsAll && year === selectedSeason ? 'selected' : ''}>${esc(t('harvests.filter.season', { season: year }))}</option>`).join('')}
          <option value="all" ${filterIsAll ? 'selected' : ''}>${esc(t('harvests.filter.allSeasons'))}</option>
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('harvests.record', report.records.length))} · ${esc(tc('units.planting', report.byPlanting.length))}</span>
    </div>
  `;

  if (!hasBaseRecords) {
    const hasHistory = allHistory.records.length > 0;
    const empty = `
      <section class="empty-state card">
        <div class="empty-icon">${icon('basket', 34)}</div>
        <h3>${esc(filterIsAll ? t('harvests.empty.title.all') : t('harvests.empty.title.season', { season: selectedSeason }))}</h3>
        <p>${filterIsAll
          ? esc(t('harvests.empty.text'))
          : hasHistory
            ? esc(tn('harvests.empty.otherSeasons', allHistory.records.length, { count: allHistory.records.length }))
            : esc(t('harvests.empty.text'))}</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-harvest">${icon('plus', 16)} ${esc(t('harvests.new'))}</button>
          ${hasHistory && !filterIsAll ? `<button class="btn btn-soft" data-action="show-all-harvests">${esc(t('harvests.showAll', { count: allHistory.records.length }))}</button>` : ''}
        </div>
      </section>
    `;
    return `${pageHead()}${toolbar}${empty}`;
  }

  if (query && report.records.length === 0) {
    return `
      ${pageHead()}
      ${toolbar}
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>${esc(t('harvests.noResults.title'))}</h3>
        <p>${esc(t('harvests.noResults.text', { query }))}</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="clear-harvest-search">${esc(t('harvests.clear'))}</button>
        </div>
      </section>
    `;
  }

  const stats = `
    <section class="stat-grid" aria-label="${esc(t('harvests.stats.aria'))}">
      ${statCard({
        iconName: 'basket',
        label: esc(t('harvests.stats.harvested')),
        value: `${formatNumber(report.totals.kg, 1)} kg`,
        sub: esc(t('harvests.stats.harvestedSub', { records: tc('harvests.record', report.totals.kgRecords) })),
        tone: 'tone-amber',
      })}
      ${statCard({
        iconName: 'clock',
        label: esc(t('harvests.stats.workTime')),
        value: `${formatNumber(report.totals.workMinutes / 60, 1)} h`,
        sub: esc(t('harvests.stats.workSub', { minutes: formatNumber(report.totals.workMinutes, 0) })),
        tone: 'tone-blue',
      })}
      ${statCard({
        iconName: 'checkSquare',
        label: esc(t('harvests.stats.records')),
        value: report.totals.count,
        sub: esc(t('harvests.stats.recordsSub', { plantings: tc('units.planting', report.byPlanting.length) })),
        tone: 'tone-green',
      })}
      ${statCard({
        iconName: 'leaf',
        label: esc(t('harvests.stats.crops')),
        value: report.byCrop.length,
        sub: esc(t('harvests.stats.cropsSub')),
        tone: 'tone-terra',
      })}
    </section>
  `;

  const otherUnitsNote = report.totals.otherUnitRecords > 0 ? `
    <p class="catalog-note">${icon('info', 15)} ${esc(t('harvests.otherUnits', { records: tc('harvests.record', report.totals.otherUnitRecords) }))}</p>
  ` : '';

  const sections = `
    ${cropBars(report.byCrop)}
    <section class="card harvest-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('harvests.yield.eyebrow'))}</p>
          <h3>${esc(t('harvests.yield.title'))}</h3>
          <p class="hint harvest-section-sub">${esc(t('harvests.yield.hint'))}</p>
        </div>
        <span class="badge badge-neutral">${esc(tc('units.planting', report.byPlanting.length))}</span>
      </div>
      ${yieldTable(report.byPlanting)}
    </section>
    <section class="card harvest-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('harvests.record.eyebrow'))}</p>
          <h3>${esc(t('harvests.record.title'))}</h3>
          <p class="hint harvest-section-sub">${esc(t('harvests.record.hint'))}</p>
        </div>
        <span class="badge badge-neutral">${esc(tc('harvests.record', report.records.length))}</span>
      </div>
      ${recordList(state, report.records)}
    </section>
  `;

  return `
    ${pageHead()}
    ${toolbar}
    ${stats}
    ${otherUnitsNote}
    ${sections}
  `;
}
