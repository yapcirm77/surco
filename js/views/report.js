import {
  allTasks,
  getBed,
  getCrop,
  getVariety,
  harvestIncome,
  harvestQuantityKg,
  harvestUnitLabel,
  plantingMetrics,
  profitReport,
  seasonComparison,
  seasonPlanVsActual,
  seasonPlantings,
} from '../model.js';
import { shortMonthNames, t, tc } from '../i18n.js';
import {
  cropIconContent,
  esc,
  formatDate,
  formatMoney,
  formatNumber,
  formatMinutes,
  icon,
} from '../utils.js';

const MONTHS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function reportYears(state) {
  const years = new Set([Number(state.settings.season) || new Date().getFullYear()]);
  for (const planting of state.plantings || []) {
    if (Number(planting.season)) years.add(Number(planting.season));
  }
  for (const record of [
    ...(state.harvests || []),
    ...(state.sales || []),
    ...(state.costs || []),
    ...(state.labor || []),
    ...(state.notes || []),
  ]) {
    const year = Number(String(record.date || '').slice(0, 4));
    if (year) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}

function miniBars(rows, formatter, tone = '') {
  if (rows.length === 0) return `<p class="muted small">${esc(t('report.charts.noData'))}</p>`;
  const max = Math.max(...rows.map((row) => row.value), 0) || 1;
  return `
    <div class="mini-chart">
      ${rows.map((row) => `
        <div class="mini-chart-row">
          <span class="mini-chart-label">${row.label}</span>
          <div class="mini-chart-track"><div class="mini-chart-fill ${tone}" style="width:${Math.max(2, (row.value / max) * 100).toFixed(1)}%"></div></div>
          <strong class="mini-chart-value">${formatter(row.value)}</strong>
        </div>
      `).join('')}
    </div>
  `;
}

function monthChart(records) {
  const months = Array.from({ length: 12 }, () => 0);
  for (const record of records) {
    const month = Number(String(record.date || '').slice(5, 7)) - 1;
    if (month >= 0 && month < 12) {
      const kg = harvestQuantityKg(record);
      if (kg != null) months[month] += kg;
    }
  }
  const max = Math.max(...months, 0);
  if (max <= 0) return `<p class="muted small">${esc(t('report.month.noData'))}</p>`;
  return `
    <div class="month-chart" aria-label="${esc(t('report.month.aria'))}">
      ${months.map((value, index) => `
        <div class="month-col" title="${MONTHS[index]}: ${formatNumber(value, 2)} kg">
          <span class="month-col-value">${value > 0 ? formatNumber(value, 1) : ''}</span>
          <div class="month-col-track"><div class="month-col-fill" style="height:${Math.max(2, (value / max) * 100).toFixed(1)}%"></div></div>
          <span class="month-col-label">${MONTHS[index]}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function monthlySum(records, dateOf, valueOf) {
  const months = Array.from({ length: 12 }, () => 0);
  for (const record of records) {
    const month = Number(String(dateOf(record) || '').slice(5, 7)) - 1;
    if (month >= 0 && month < 12) {
      const value = Number(valueOf(record));
      if (Number.isFinite(value)) months[month] += Math.max(0, value);
    }
  }
  return months;
}

function evolutionChart(seriesList, formatter, ariaLabel) {
  const months = shortMonthNames();
  const max = Math.max(...seriesList.flatMap((series) => series.values), 0);
  if (max <= 0) return `<p class="muted small">${t('report.evolution.noData')}</p>`;
  const width = 360;
  const height = 154;
  const left = 38;
  const right = 10;
  const top = 14;
  const bottom = 28;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const x = (index) => left + (plotW * index) / 11;
  const y = (value) => top + plotH - (Math.max(0, value) / max) * plotH;
  const pathFor = (values) => values.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ');
  const areaFor = (values) => `${pathFor(values)} L${x(11).toFixed(1)} ${(top + plotH).toFixed(1)} L${left} ${(top + plotH).toFixed(1)} Z`;
  const legend = seriesList.length > 1
    ? `<div class="evolution-legend">${seriesList.map((series) => `<span class="evolution-legend-item ${series.tone || ''}"><i></i>${esc(series.label || '')}</span>`).join('')}</div>`
    : '';
  const titleFor = (label, value) => `${label}: ${formatter(value)}`;
  return `
    <div class="evolution-chart" role="img" aria-label="${esc(ariaLabel)}">
      ${legend}
      <svg class="evolution-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
        <g class="evolution-grid">
          ${[0, 0.5, 1].map((ratio) => {
            const gy = top + plotH * (1 - ratio);
            return `<line x1="${left}" x2="${width - right}" y1="${gy.toFixed(1)}" y2="${gy.toFixed(1)}"></line><text x="${left - 5}" y="${(gy + 3).toFixed(1)}" text-anchor="end">${esc(formatNumber(max * ratio, max < 4 ? 1 : 0))}</text>`;
          }).join('')}
        </g>
        ${seriesList.map((series) => `
          <g class="evolution-series ${series.tone || ''}">
            <path class="evolution-area" d="${areaFor(series.values)}"></path>
            <path class="evolution-line" d="${pathFor(series.values)}"></path>
            ${series.values.map((value, index) => `<circle cx="${x(index).toFixed(1)}" cy="${y(value).toFixed(1)}" r="2.5"><title>${esc(titleFor(months[index], value))}</title></circle>`).join('')}
          </g>
        `).join('')}
        ${months.map((month, index) => `<text class="evolution-month" x="${x(index).toFixed(1)}" y="${height - 8}" text-anchor="middle">${esc(month)}</text>`).join('')}
      </svg>
    </div>
  `;
}

function evolutionSeries(report, tasks, season) {
  const harvestMonths = monthlySum(report.harvestReport.records, (record) => record.date, (record) => harvestQuantityKg(record) ?? 0);
  const salesMonths = monthlySum(report.sales.records, (sale) => sale.date, (sale) => sale.total);
  const costMonths = Array.from({ length: 12 }, () => 0);
  for (const entry of report.costReport.costEntries) {
    const month = Number(String(entry.date || '').slice(5, 7)) - 1;
    if (month >= 0 && month < 12) costMonths[month] += Math.max(0, Number(entry.amount) || 0);
  }
  for (const entry of report.costReport.laborEntries) {
    const month = Number(String(entry.date || '').slice(5, 7)) - 1;
    if (month >= 0 && month < 12) costMonths[month] += Math.max(0, Number(entry.cost) || 0);
  }
  for (const record of report.harvestReport.records) {
    const month = Number(String(record.date || '').slice(5, 7)) - 1;
    if (month >= 0 && month < 12) costMonths[month] += (Math.max(0, Number(record.workMinutes) || 0) / 60) * report.costReport.defaultRate;
  }
  const inSeason = (date) => String(date || '').slice(0, 4) === String(season);
  const plannedTasks = tasks.filter((task) => inSeason(task.dueDate));
  const doneTasks = plannedTasks.filter((task) => task.done);
  const plannedMonths = monthlySum(plannedTasks, (task) => task.dueDate, () => 1);
  const doneMonths = monthlySum(doneTasks, (task) => (inSeason(task.doneAt) ? task.doneAt : task.dueDate), () => 1);
  return {
    harvestMonths,
    salesMonths,
    costMonths,
    plannedMonths,
    doneMonths,
  };
}

function varianceCard(title, values, formatter, tone = 'tone-green') {
  const pct = values.planned > 0 ? (values.actual / values.planned) * 100 : null;
  const width = values.planned > 0
    ? Math.min(100, Math.max(0, (values.actual / values.planned) * 100))
    : (values.actual > 0 ? 100 : 0);
  const achieved = pct !== null && pct >= 100;
  return `
    <article class="variance-card ${tone} ${achieved ? 'is-achieved' : ''}">
      <h4>${esc(title)}</h4>
      <div class="variance-values">
        <div><span>${esc(t('report.variance.planned'))}</span><strong>${esc(formatter(values.planned))}</strong></div>
        <div><span>${esc(t('report.variance.actual'))}</span><strong>${esc(formatter(values.actual))}</strong></div>
      </div>
      <div class="variance-bar"><span style="width:${width.toFixed(1)}%"></span></div>
      <div class="variance-meta">${pct === null ? esc(t('report.variance.noPlan')) : esc(t('report.variance.adherence', { pct: formatNumber(pct, 0) }))}</div>
    </article>
  `;
}

function seasonSelect(state, selected) {
  return `
    <label class="report-season">
      <span>${esc(t('report.season'))}</span>
      <select data-filter="report-season" aria-label="${esc(t('report.seasonAria'))}">
        ${reportYears(state).map((year) => `<option value="${year}" ${year === Number(selected) ? 'selected' : ''}>${year}</option>`).join('')}
      </select>
    </label>
  `;
}

function planRows(state, plantings, harvest) {
  if (plantings.length === 0) return `<p class="muted">${esc(t('report.plan.noPlantings'))}</p>`;
  const actual = new Map(harvest.byPlanting.map((entry) => [entry.planting.id, entry.actualKg]));
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>${esc(t('report.table.crop'))}</th>
            <th>${esc(t('report.table.variety'))}</th>
            <th>${esc(t('report.table.bed'))}</th>
            <th>${esc(t('report.table.sowing'))}</th>
            <th>${esc(t('report.table.transplant'))}</th>
            <th>${esc(t('report.table.harvest'))}</th>
            <th class="num">${esc(t('report.table.estimated'))}</th>
            <th class="num">${esc(t('report.table.actual'))}</th>
          </tr>
        </thead>
        <tbody>
          ${plantings.map((planting) => {
            const crop = getCrop(state, planting.cropId);
            const variety = getVariety(state, planting.varietyId);
            const bed = getBed(state, planting.bedId);
            const metrics = plantingMetrics(state, planting);
            return `
              <tr>
                <td><strong>${cropIconContent(crop, 16)} ${esc(crop?.name || t('report.plan.cropFallback'))}</strong></td>
                <td>${esc(variety?.name || '—')}</td>
                <td>${esc(bed?.name || '—')}</td>
                <td>${formatDate(planting.sowDate)}</td>
                <td>${planting.transplantDate ? formatDate(planting.transplantDate) : '—'}</td>
                <td>${formatDate(planting.harvestStart)} – ${formatDate(planting.harvestEnd)}</td>
                <td class="num">${formatNumber(metrics.yieldKg, 1)} kg</td>
                <td class="num">${formatNumber(actual.get(planting.id) || 0, 1)} kg</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function harvestRows(state, records) {
  if (records.length === 0) return `<p class="muted">${esc(t('report.harvest.noHarvests'))}</p>`;
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>${esc(t('report.table.date'))}</th>
            <th>${esc(t('report.table.crop'))}</th>
            <th>${esc(t('report.table.bed'))}</th>
            <th class="num">${esc(t('report.table.quantity'))}</th>
            <th class="num">${esc(t('report.table.estimatedValue'))}</th>
            <th>${esc(t('report.table.work'))}</th>
          </tr>
        </thead>
        <tbody>
          ${records.map((record) => {
            const crop = getCrop(state, record.crop?.id) || record.crop;
            const bed = getBed(state, record.bed?.id) || record.bed;
            const income = harvestIncome(state, record);
            return `
              <tr>
                <td>${formatDate(record.date, { year: true })}</td>
                <td>${cropIconContent(crop, 16)} ${esc(crop?.name || t('report.plan.cropFallback'))}</td>
                <td>${esc(bed?.name || '—')}</td>
                <td class="num">${formatNumber(record.quantity, 2)} ${esc(harvestUnitLabel(record.unit))}</td>
                <td class="num">${income > 0 ? formatMoney(income) : '—'}</td>
                <td>${record.workMinutes > 0 ? formatMinutes(record.workMinutes) : '—'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function financeRows(byCrop) {
  if (byCrop.length === 0) return `<p class="muted">${esc(t('report.finance.noData'))}</p>`;
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>${esc(t('report.table.crop'))}</th>
            <th class="num">${esc(t('report.table.income'))}</th>
            <th class="num">${esc(t('report.table.costs'))}</th>
            <th class="num">${esc(t('report.table.margin'))}</th>
            <th class="num">${esc(t('report.table.costPerKg'))}</th>
          </tr>
        </thead>
        <tbody>
          ${byCrop.map((group) => `
            <tr>
              <td><strong>${esc(group.icon || '🌱')} ${esc(group.name)}</strong></td>
              <td class="num">${group.revenue > 0 ? formatMoney(group.revenue) : '—'}</td>
              <td class="num">${formatMoney(group.totalCost)}</td>
              <td class="num"><strong>${group.revenue > 0 ? formatMoney(group.margin) : '—'}</strong></td>
              <td class="num">${group.costPerKg != null ? formatMoney(group.costPerKg) : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function bedRows(byBed) {
  if (byBed.length === 0) return `<p class="muted">${esc(t('report.bed.noData'))}</p>`;
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>${esc(t('report.table.bed'))}</th>
            <th class="num">${esc(t('report.table.plantings'))}</th>
            <th class="num">${esc(t('report.table.income'))}</th>
            <th class="num">${esc(t('report.table.costs'))}</th>
            <th class="num">${esc(t('report.table.margin'))}</th>
          </tr>
        </thead>
        <tbody>
          ${byBed.map((entry) => `
            <tr>
              <td>${esc(entry.parcel?.name || '—')} · <strong>${esc(entry.bed.name)}</strong></td>
              <td class="num">${entry.plantings}</td>
              <td class="num">${entry.revenue > 0 ? formatMoney(entry.revenue) : '—'}</td>
              <td class="num">${formatMoney(entry.totalCost)}</td>
              <td class="num"><strong>${entry.revenue > 0 ? formatMoney(entry.margin) : '—'}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

export function renderReport(state, ui) {
  const selectedSeason = Number(ui.report?.season) || Number(state.settings.season);
  const report = profitReport(state, selectedSeason);
  const comparison = seasonComparison(state);
  const variance = seasonPlanVsActual(state, selectedSeason);
  const harvest = report.harvestReport;
  const sales = report.sales;
  const cost = report.costReport;
  const tasks = allTasks(state, selectedSeason);
  const doneTasks = tasks.filter((task) => task.done);
  const evolution = evolutionSeries(report, tasks, selectedSeason);
  const notes = (state.notes || [])
    .filter((note) => String(note.date || '').startsWith(`${selectedSeason}-`))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const plantings = seasonPlantings(state, selectedSeason);
  const yieldRows = harvest.byCrop
    .filter((entry) => entry.actualKg > 0)
    .sort((a, b) => b.actualKg - a.actualKg)
    .map((entry) => ({
      label: `${entry.crop.icon || '🌱'} ${entry.crop.name}`,
      value: entry.actualKg,
    }));
  const costRows = cost.groups
    .filter((group) => group.key !== 'general' && group.totalCost > 0)
    .sort((a, b) => b.totalCost - a.totalCost)
    .map((group) => ({
      label: `${group.icon || '🌱'} ${group.name}`,
      value: group.totalCost,
    }));
  const summary = [
    { label: t('report.summary.revenue'), value: formatMoney(report.revenue), sub: t(report.revenueFromSales > 0
      ? (report.revenueFromHarvests > 0 ? 'report.summary.revenueSubMixed' : 'report.summary.revenueSubSales')
      : 'report.summary.revenueSubHarvests'), tone: 'tone-green', iconName: 'coins' },
    { label: t('report.summary.costs'), value: formatMoney(report.totalCost), sub: t('report.summary.costsSub', { time: formatMinutes(cost.totals.laborMinutes) }), tone: 'tone-amber', iconName: 'wallet' },
    { label: t('report.summary.margin'), value: report.revenue > 0 ? formatMoney(report.margin) : '—', sub: report.marginPct != null ? t('report.summary.marginSubPct', { pct: formatNumber(report.marginPct, 1) }) : t('report.summary.marginSubNone'), tone: report.margin >= 0 ? 'tone-green' : 'tone-red', iconName: 'chart' },
    { label: t('report.summary.harvest'), value: `${formatNumber(report.harvestKg, 1)} kg`, sub: report.costPerKg != null ? `${formatMoney(report.costPerKg)} / kg` : t('report.summary.noKgs'), tone: 'tone-blue', iconName: 'basket' },
  ];

  return `
    <div class="page-head">
      <div>
        <p class="eyebrow">${esc(t('report.eyebrowSeason', { season: selectedSeason }))}</p>
        <h2>${esc(t('report.title'))}</h2>
        <p class="page-sub">${esc(t('report.subtitle'))}</p>
      </div>
      <div class="page-actions report-controls">
        ${seasonSelect(state, selectedSeason)}
        <label class="btn btn-soft" for="report-prices-file">${icon('upload', 16)} ${esc(t('report.importPrices'))}</label>
        <input id="report-prices-file" type="file" accept=".csv,text/csv" hidden>
        <button type="button" class="btn btn-primary" data-action="print-report">${icon('print', 16)} ${esc(t('report.print'))}</button>
      </div>
    </div>

    <div class="report-sheet">
      <div class="report-title">
        <div>
          <p class="eyebrow">${esc(t('report.sheet.title'))}</p>
          <h3>${esc(state.settings.farmName || t('report.sheet.farmFallback'))}</h3>
        </div>
        <p>${esc(t('report.sheet.meta', {
          season: selectedSeason,
          plantings: tc('units.planting', plantings.length),
          area: formatNumber(plantings.reduce((total, planting) => total + (plantingMetrics(state, planting).areaM2 || 0), 0), 1),
        }))}</p>
      </div>

      <div class="stat-grid report-stats">
        ${summary.map((item) => `
          <article class="stat-card ${item.tone}">
            <div class="stat-icon">${icon(item.iconName, 20)}</div>
            <div class="stat-label">${esc(item.label)}</div>
            <div class="stat-value">${item.value}</div>
            <div class="stat-sub">${esc(item.sub)}</div>
          </article>
        `).join('')}
      </div>

      <section class="report-section report-analytics">
        <div class="report-section-head">
          <div>
            <h3>${esc(t('report.comparison.title'))}</h3>
            <p>${esc(t('report.comparison.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" data-action="export-comparison-csv">${icon('download', 14)} ${esc(t('report.comparison.exportCsv'))}</button>
        </div>
        <div class="table-wrap">
          <table class="table table-compact comparison-table">
            <thead><tr>
              <th>${esc(t('report.comparison.season'))}</th>
              <th>${esc(t('report.comparison.yield'))}</th>
              <th>${esc(t('report.comparison.revenue'))}</th>
              <th>${esc(t('report.comparison.costs'))}</th>
              <th>${esc(t('report.comparison.margin'))}</th>
              <th>${esc(t('report.comparison.tasks'))}</th>
            </tr></thead>
            <tbody>
              ${comparison.map((row) => `<tr class="${row.season === selectedSeason ? 'is-current-season' : ''}">
                <td><strong>${row.season}</strong></td>
                <td>${formatNumber(row.harvestKg, 1)} kg</td>
                <td>${formatMoney(row.revenue)}</td>
                <td>${formatMoney(row.totalCost)}</td>
                <td class="${row.margin < 0 ? 'is-negative' : ''}">${formatMoney(row.margin)}</td>
                <td>${row.tasksDone} / ${row.tasksTotal}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <section class="report-section report-variance">
        <div class="report-section-head">
          <div>
            <h3>${esc(t('report.variance.title'))}</h3>
            <p>${esc(t('report.variance.subtitle', { season: selectedSeason }))}</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" data-action="export-variance-csv">${icon('download', 14)} ${esc(t('report.variance.exportCsv'))}</button>
        </div>
        <div class="variance-grid">
          ${varianceCard(t('report.variance.yield'), variance.yieldKg, (value) => `${formatNumber(value, 1)} kg`)}
          ${varianceCard(t('report.variance.revenue'), variance.revenue, (value) => formatMoney(value), 'tone-blue')}
          ${varianceCard(t('report.variance.tasks'), variance.tasks, (value) => formatNumber(value, 0), 'tone-amber')}
          ${varianceCard(t('report.variance.hours'), variance.hours, (value) => `${formatNumber(value, 1)} h`, 'tone-green')}
        </div>
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>${esc(t('report.finance.title'))}</h3>
          <p>${esc(t('report.finance.subtitle'))}</p>
        </div>
        <div class="report-finance-grid">
          <div class="report-finance-card">
            <span>${esc(t('report.finance.margin'))}</span>
            <strong>${report.revenue > 0 ? formatMoney(report.margin) : '—'}</strong>
            <small>${esc(report.generalCost > 0 ? t('report.finance.generalCosts', { amount: formatMoney(report.generalCost) }) : t('report.finance.noGeneralCosts'))}</small>
          </div>
          <div class="report-finance-card">
            <span>${esc(t('report.finance.unallocated'))}</span>
            <strong>${formatMoney(report.unallocatedCost)}</strong>
            <small>${esc(t('report.finance.unallocatedSub'))}</small>
          </div>
        </div>
        <h4>${esc(t('report.finance.byCrop'))}</h4>
        ${financeRows(report.byCrop)}
        <h4>${esc(t('report.finance.byBed'))}</h4>
        ${bedRows(report.byBed)}
      </section>

      <section class="report-section report-charts">
        <div class="report-section-head">
          <h3>${esc(t('report.charts.title'))}</h3>
          <p>${esc(t('report.charts.subtitle'))}</p>
        </div>
        <div class="report-chart-grid">
          <article class="report-chart-card">
            <h4>${esc(t('report.charts.yieldByCrop'))}</h4>
            ${miniBars(yieldRows, (value) => `${formatNumber(value, 1)} kg`, 'mini-chart-green')}
          </article>
          <article class="report-chart-card">
            <h4>${esc(t('report.charts.costByCrop'))}</h4>
            ${miniBars(costRows, (value) => formatMoney(value), 'mini-chart-amber')}
          </article>
          <article class="report-chart-card">
            <h4>${esc(t('report.charts.monthly'))}</h4>
            ${monthChart(harvest.records)}
          </article>
          <article class="report-chart-card">
            <h4>${esc(t('report.charts.tasks'))}</h4>
            <div class="report-task-chart">
              <div class="report-task-number"><strong>${doneTasks.length}</strong><span>${esc(t('report.charts.tasksOf', { total: tasks.length }))}</span></div>
              <div class="report-task-track"><div class="report-task-fill" style="width:${tasks.length > 0 ? ((doneTasks.length / tasks.length) * 100).toFixed(1) : 0}%"></div></div>
              <p class="hint">${esc(t('report.charts.pending', { count: tasks.length - doneTasks.length }))}</p>
            </div>
          </article>
        </div>
      </section>

      <section class="report-section report-evolution">
        <div class="report-section-head">
          <h3>${esc(t('report.evolution.title'))}</h3>
          <p>${esc(t('report.evolution.subtitle', { season: selectedSeason }))}</p>
        </div>
        <div class="evolution-grid">
          <article class="evolution-card">
            <h4>${esc(t('report.evolution.yield'))}</h4>
            ${evolutionChart([{ values: evolution.harvestMonths, tone: 'tone-green' }], (value) => `${formatNumber(value, 1)} kg`, t('report.evolution.yieldAria', { season: selectedSeason }))}
          </article>
          <article class="evolution-card">
            <h4>${esc(t('report.evolution.sales'))}</h4>
            ${evolutionChart([{ values: evolution.salesMonths, tone: 'tone-blue' }], (value) => formatMoney(value), t('report.evolution.salesAria', { season: selectedSeason }))}
          </article>
          <article class="evolution-card">
            <h4>${esc(t('report.evolution.costs'))}</h4>
            ${evolutionChart([{ values: evolution.costMonths, tone: 'tone-amber' }], (value) => formatMoney(value), t('report.evolution.costsAria', { season: selectedSeason }))}
          </article>
          <article class="evolution-card">
            <h4>${esc(t('report.evolution.tasks'))}</h4>
            ${evolutionChart([
              { label: t('report.evolution.tasksPlanned'), values: evolution.plannedMonths, tone: 'tone-amber' },
              { label: t('report.evolution.tasksDone'), values: evolution.doneMonths, tone: 'tone-green' },
            ], (value) => formatNumber(value, 0), t('report.evolution.tasksAria', { season: selectedSeason }))}
          </article>
        </div>
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>${esc(t('report.plan.title'))}</h3>
          <p>${esc(t('report.plan.subtitle'))}</p>
        </div>
        ${planRows(state, plantings, harvest)}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>${esc(t('report.harvest.title'))}</h3>
          <p>${esc(t('report.harvest.subtitle'))}</p>
        </div>
        ${harvestRows(state, harvest.records)}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>${esc(t('report.sales.title'))}</h3>
          <p>${sales.lines > 0
            ? esc(t('report.sales.meta', {
              tickets: tc('sales.invoice', sales.tickets),
              products: tc('sales.product', sales.products),
              average: formatMoney(sales.averageTicket),
            }))
            : esc(t('report.sales.subtitleAll'))}</p>
        </div>
        ${sales.lines === 0 ? `<p class="muted">${esc(t('report.sales.none'))}</p>` : `
          <div class="table-wrap">
            <table class="table table-compact">
              <thead>
                <tr>
                  <th>${esc(t('report.table.crop'))}</th>
                  <th class="num">${esc(t('report.table.lines'))}</th>
                  <th class="num">${esc(t('report.table.tickets'))}</th>
                  <th class="num">${esc(t('report.table.amount'))}</th>
                </tr>
              </thead>
              <tbody>
                ${sales.byCrop.map((entry) => `
                  <tr>
                    <td><strong>${entry.crop ? cropIconContent(entry.crop, 16) : ''} ${esc(entry.name)}</strong></td>
                    <td class="num">${entry.lines}</td>
                    <td class="num">${entry.tickets}</td>
                    <td class="num">${formatMoney(entry.revenue)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
        ${sales.lines > 0 ? `<p class="hint">${esc(t('report.sales.hint'))}</p>` : ''}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>${esc(t('report.costs.title'))}</h3>
          <p>${esc(t('report.costs.subtitle'))}</p>
        </div>
        ${cost.groups.filter((group) => group.key !== 'general' && group.totalCost > 0).length > 0 ? financeRows(report.byCrop) : `<p class="muted">${esc(t('report.costs.none'))}</p>`}
        ${cost.categories.length > 0 ? `
          <div class="report-categories">
            ${cost.categories.map((category) => `<span><strong>${esc(category.label)}</strong> ${formatMoney(category.amount)}</span>`).join('')}
          </div>
        ` : ''}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>${esc(t('report.notes.title'))}</h3>
          <p>${esc(t('report.notes.subtitle'))}</p>
        </div>
        ${notes.length === 0 ? `<p class="muted">${esc(t('report.notes.none'))}</p>` : `
          <ul class="report-notes">
            ${notes.map((note) => `
              <li>
                <span>${formatDate(note.date, { year: true })}</span>
                <strong>${esc(note.title)}</strong>
                <p>${esc(note.text || '')}</p>
              </li>
            `).join('')}
          </ul>
        `}
      </section>
    </div>
  `;
}
