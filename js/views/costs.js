import { costCategoryLabel, costReport, plantingLabel } from '../model.js';
import {
  esc,
  formatDate,
  formatMinutes,
  formatMoney,
  formatNumber,
  icon,
  pluralize,
} from '../utils.js';

function effectivePlantingLabel(state, entry) {
  if (entry.plantingId) {
    const planting = state.plantings.find((item) => item.id === entry.plantingId);
    if (planting) return plantingLabel(state, planting);
  }
  return entry.plantingLabel || (entry.cropName ? `${entry.cropName} · histórico` : 'General');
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
        <button type="button" class="icon-btn" data-action="edit-labor" data-id="${esc(entry.id)}" title="Editar labor" aria-label="Editar labor ${esc(entry.description)}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-labor" data-id="${esc(entry.id)}" title="Eliminar labor" aria-label="Eliminar labor ${esc(entry.description)}">${icon('trash', 16)}</button>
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
        <span>Coste registrado</span>
      </div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-action="edit-cost" data-id="${esc(entry.id)}" title="Editar coste" aria-label="Editar coste ${esc(entry.description)}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-cost" data-id="${esc(entry.id)}" title="Eliminar coste" aria-label="Eliminar coste ${esc(entry.description)}">${icon('trash', 16)}</button>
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
        <p class="eyebrow">Gestión</p>
        <h2>Mano de obra y costes</h2>
        <p class="page-sub">Registra las horas y los gastos de la temporada ${esc(season)}. El trabajo de las cosechas se valora automáticamente con la tarifa de Ajustes; las labores pueden tener su propia tarifa.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/informe">${icon('chart', 16)} Informe de temporada</a>
        <button type="button" class="btn btn-soft" data-action="new-labor">${icon('clock', 16)} Nueva labor</button>
        <button type="button" class="btn btn-primary" data-action="new-cost">${icon('plus', 16)} Nuevo coste</button>
      </div>
    </section>

    <div class="page-tools">
      <button type="button" class="btn btn-soft btn-sm" data-action="export-costs-csv">${icon('download', 15)} Exportar CSV</button>
      <button type="button" class="btn btn-soft btn-sm" data-action="print-costs">${icon('print', 15)} Imprimir / PDF</button>
    </div>

    <section class="stat-grid" aria-label="Resumen de mano de obra y costes">
      ${[
        ['Horas de trabajo', formatMinutes(report.totals.laborMinutes), 'blue', 'clock'],
        ['Mano de obra', formatMoney(report.totals.laborCost), 'green', 'wallet'],
        ['Otros costes', formatMoney(report.totals.inputCost), 'amber', 'receipt'],
        ['Coste total', formatMoney(report.totals.totalCost), 'terra', 'coins'],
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
            <p class="eyebrow">Trabajo</p>
            <h3>Mano de obra</h3>
          </div>
          <span class="badge badge-neutral">${laborCount} ${pluralize(laborCount, 'labor', 'labores')}</span>
        </div>
        <div class="cost-auto">
          <div class="cost-row-main">
            <strong>Trabajo en cosechas</strong>
            <span class="muted">${harvestWork.count} ${pluralize(harvestWork.count, 'cosecha', 'cosechas')} · ${formatMinutes(harvestWork.minutes)} · tarifa ${formatMoney(report.defaultRate)}/h</span>
          </div>
          <div class="cost-row-value">
            <strong>${formatMoney(harvestWork.cost)}</strong>
            <span>Calculado automáticamente</span>
          </div>
        </div>
        <div class="cost-list">
          ${laborCount
            ? report.laborEntries.map((entry) => laborRow(state, entry)).join('')
            : `<p class="hint">Aún no hay labores registradas en la temporada ${esc(season)}. Pulsa <strong>Nueva labor</strong> para anotar horas de preparación, riego, escarda o cualquier otra tarea.</p>`}
        </div>
        <p class="cost-foot-note">${icon('info', 14)} La tarifa del trabajo en cosechas y la tarifa por defecto de nuevas labores se configuran en <a href="#/ajustes">Ajustes</a>.</p>
      </section>

      <section class="card cost-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Gastos</p>
            <h3>Otros costes</h3>
          </div>
          <span class="badge badge-neutral">${costCount} ${pluralize(costCount, 'coste', 'costes')}</span>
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
            : `<p class="hint">Aún no hay gastos registrados en la temporada ${esc(season)}. Pulsa <strong>Nuevo coste</strong> para añadir semillas, plantones, mantillo, riego o cualquier otro gasto.</p>`}
        </div>
        <p class="cost-foot-note">${icon('info', 14)} Los costes se agrupan por categoría y se asignan al cultivo de la siembra vinculada; si no hay vínculo, se muestran como gasto general.</p>
      </section>
    </div>

    <section class="card cost-summary-card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Balance</p>
          <h3>Resumen por cultivo</h3>
        </div>
        ${report.totals.harvestKg > 0
          ? `<span class="badge badge-ok">${formatMoney(report.totals.costPerKg)} / kg</span>`
          : '<span class="badge badge-neutral">Sin kilos registrados</span>'}
      </div>
      <div class="table-wrap">
        <table class="table cost-table">
          <thead>
            <tr>
              <th>Cultivo</th>
              <th class="num">Horas</th>
              <th class="num">Mano de obra</th>
              <th class="num">Otros costes</th>
              <th class="num">Total</th>
              <th class="num">Cosechado</th>
              <th class="num">€/kg</th>
            </tr>
          </thead>
          <tbody>
            ${report.groups.length
              ? report.groups.map((group) => summaryRow(group)).join('')
              : `<tr><td colspan="7"><span class="muted">Todavía no hay datos de mano de obra, costes o cosechas en la temporada ${esc(season)}.</span></td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="cost-foot-note">${icon('info', 14)} El coste por kilo se calcula solo cuando hay cosechas registradas en kilos o gramos. Las cantidades en unidades, manojos o litros no se convierten.</p>
    </section>
  `;
}
