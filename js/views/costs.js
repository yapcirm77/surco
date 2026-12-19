import { costCategoryLabel, costReport, plantingLabel } from '../model.js';
import { t, tc } from '../i18n.js';
import {
  esc,
  formatDate,
  formatMinutes,
  formatMoney,
  formatNumber,
  icon,
} from '../utils.js';

function effectivePlantingLabel(state, entry) {
  if (entry.plantingId) {
    const planting = state.plantings.find((item) => item.id === entry.plantingId);
    if (planting) return plantingLabel(state, planting);
  }
  return entry.plantingLabel || (entry.cropName ? `${entry.cropName} · ${t('costs.historic')}` : t('costs.general'));
}

function laborRow(state, entry) {
  return `
    <div class="cost-row">
      <div class="cost-row-main">
        <strong>${esc(entry.description)}</strong>
        <span class="muted">${formatDate(entry.date, { year: true })} · ${esc(effectivePlantingLabel(state, entry))}</span>
      </div>
      <div class="cost-row-value">
        <strong>${formatMoney(entry.cost)}</strong>
        <span>${formatMinutes(entry.minutes)} · ${formatMoney(entry.rate)}/h</span>
      </div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-action="edit-labor" data-id="${esc(entry.id)}" title="${esc(t('costs.laborEdit'))}" aria-label="${esc(t('costs.laborEditAria', { description: entry.description }))}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-labor" data-id="${esc(entry.id)}" title="${esc(t('costs.laborDelete'))}" aria-label="${esc(t('costs.laborDeleteAria', { description: entry.description }))}">${icon('trash', 16)}</button>
      </div>
    </div>
  `;
}

function costRow(state, entry) {
  return `
    <div class="cost-row">
      <div class="cost-row-main">
        <strong>${esc(entry.description)}</strong>
        <span class="muted">${formatDate(entry.date, { year: true })} · ${esc(costCategoryLabel(entry.category))} · ${esc(effectivePlantingLabel(state, entry))}</span>
      </div>
      <div class="cost-row-value">
        <strong>${formatMoney(entry.amount)}</strong>
        <span>${esc(t('costs.costRecorded'))}</span>
      </div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-action="edit-cost" data-id="${esc(entry.id)}" title="${esc(t('costs.costEdit'))}" aria-label="${esc(t('costs.costEditAria', { description: entry.description }))}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-cost" data-id="${esc(entry.id)}" title="${esc(t('costs.costDelete'))}" aria-label="${esc(t('costs.costDeleteAria', { description: entry.description }))}">${icon('trash', 16)}</button>
      </div>
    </div>
  `;
}

function summaryRow(group) {
  const color = group.color || '#8a8f86';
  return `
    <tr>
      <td>
        <span class="cost-crop">
          <span class="cost-crop-dot" style="background:${esc(color)}"></span>
          <strong>${esc(group.icon || '🌱')} ${esc(group.name)}</strong>
        </span>
      </td>
      <td class="num">${formatNumber(group.hours, 2)} h</td>
      <td class="num">${formatMoney(group.laborCost)}</td>
      <td class="num">${formatMoney(group.inputCost)}</td>
      <td class="num"><strong>${formatMoney(group.totalCost)}</strong></td>
      <td class="num">${group.harvestKg > 0 ? `${formatNumber(group.harvestKg, 2)} kg` : '—'}</td>
      <td class="num">${group.costPerKg != null ? formatMoney(group.costPerKg) : '—'}</td>
    </tr>
  `;
}

export function renderCosts(state) {
  const report = costReport(state);
  const season = report.season;
  const laborCount = report.laborEntries.length;
  const costCount = report.costEntries.length;
  const harvestWork = report.harvestWork;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('costs.eyebrow'))}</p>
        <h2>${esc(t('costs.title'))}</h2>
        <p class="page-sub">${esc(t('costs.subtitle', { season }))}</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/informe">${icon('chart', 16)} ${esc(t('costs.report'))}</a>
        <button type="button" class="btn btn-soft" data-action="new-labor">${icon('clock', 16)} ${esc(t('costs.newLabor'))}</button>
        <button type="button" class="btn btn-primary" data-action="new-cost">${icon('plus', 16)} ${esc(t('costs.newCost'))}</button>
      </div>
    </section>

    <div class="page-tools">
      <button type="button" class="btn btn-soft btn-sm" data-action="export-costs-csv">${icon('download', 15)} ${esc(t('costs.export'))}</button>
      <button type="button" class="btn btn-soft btn-sm" data-action="print-costs">${icon('print', 15)} ${esc(t('costs.print'))}</button>
    </div>

    <section class="stat-grid" aria-label="${esc(t('costs.summaryAria'))}">
      ${[
        [t('costs.stats.hours'), formatMinutes(report.totals.laborMinutes), 'blue', 'clock'],
        [t('costs.stats.labor'), formatMoney(report.totals.laborCost), 'green', 'wallet'],
        [t('costs.stats.otherCosts'), formatMoney(report.totals.inputCost), 'amber', 'receipt'],
        [t('costs.stats.total'), formatMoney(report.totals.totalCost), 'terra', 'coins'],
      ].map(([label, value, tone, iconName]) => `
        <article class="stat-card tone-${tone}">
          <div class="stat-icon">${icon(iconName, 20)}</div>
          <div class="stat-label">${esc(label)}</div>
          <div class="stat-value">${esc(value)}</div>
        </article>
      `).join('')}
    </section>

    <div class="cost-columns">
      <section class="card cost-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('costs.work.eyebrow'))}</p>
            <h3>${esc(t('costs.work.title'))}</h3>
          </div>
          <span class="badge badge-neutral">${esc(tc('costs.labor', laborCount))}</span>
        </div>
        <div class="cost-auto">
          <div class="cost-row-main">
            <strong>${esc(t('costs.harvestWork'))}</strong>
            <span class="muted">${esc(t('costs.harvestWorkMeta', {
              harvests: tc('units.harvest', harvestWork.count),
              time: formatMinutes(harvestWork.minutes),
              rate: formatMoney(report.defaultRate),
            }))}</span>
          </div>
          <div class="cost-row-value">
            <strong>${formatMoney(harvestWork.cost)}</strong>
            <span>${esc(t('costs.autoCalculated'))}</span>
          </div>
        </div>
        <div class="cost-list">
          ${laborCount
            ? report.laborEntries.map((entry) => laborRow(state, entry)).join('')
            : `<p class="hint">${esc(t('costs.empty.labor', { season }))}</p>`}
        </div>
        <p class="cost-foot-note">${icon('info', 14)} ${esc(t('costs.labor.footNote'))} <a href="#/ajustes">${esc(t('costs.settingsLink'))}</a>.</p>
      </section>

      <section class="card cost-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('costs.expenses.eyebrow'))}</p>
            <h3>${esc(t('costs.expenses.title'))}</h3>
          </div>
          <span class="badge badge-neutral">${esc(tc('costs.cost', costCount))}</span>
        </div>
        ${report.categories.length ? `
          <div class="cost-category-list">
            ${report.categories.map((category) => `
              <span class="cost-category-chip">
                <span>${esc(category.label)}</span>
                <strong>${formatMoney(category.amount)}</strong>
              </span>
            `).join('')}
          </div>
        ` : ''}
        <div class="cost-list">
          ${costCount
            ? report.costEntries.map((entry) => costRow(state, entry)).join('')
            : `<p class="hint">${esc(t('costs.empty.expenses', { season }))}</p>`}
        </div>
        <p class="cost-foot-note">${icon('info', 14)} ${esc(t('costs.expenses.footNote'))}</p>
      </section>
    </div>

    <section class="card cost-summary-card">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('costs.balance.eyebrow'))}</p>
          <h3>${esc(t('costs.balance.title'))}</h3>
        </div>
        ${report.totals.harvestKg > 0
          ? `<span class="badge badge-ok">${formatMoney(report.totals.costPerKg)} / kg</span>`
          : `<span class="badge badge-neutral">${esc(t('costs.noKilos'))}</span>`}
      </div>
      <div class="table-wrap">
        <table class="table cost-table">
          <thead>
            <tr>
              <th>${esc(t('costs.table.crop'))}</th>
              <th class="num">${esc(t('costs.table.hours'))}</th>
              <th class="num">${esc(t('costs.table.labor'))}</th>
              <th class="num">${esc(t('costs.table.otherCosts'))}</th>
              <th class="num">${esc(t('costs.table.total'))}</th>
              <th class="num">${esc(t('costs.table.harvested'))}</th>
              <th class="num">${esc(t('costs.table.perKg'))}</th>
            </tr>
          </thead>
          <tbody>
            ${report.groups.length
              ? report.groups.map((group) => summaryRow(group)).join('')
              : `<tr><td colspan="7"><span class="muted">${esc(t('costs.emptySummary', { season }))}</span></td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="cost-foot-note">${icon('info', 14)} ${esc(t('costs.footNote'))}</p>
    </section>
  `;
}
