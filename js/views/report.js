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
  seasonPlantings,
} from '../model.js';
import {
  cropIconContent,
  esc,
  formatDate,
  formatMoney,
  formatNumber,
  formatMinutes,
  icon,
  pluralize,
} from '../utils.js';

const MONTHS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function reportYears(state) {
  const years = new Set([Number(state.settings.season) || new Date().getFullYear()]);
  for (const planting of state.plantings || []) {
    if (Number(planting.season)) years.add(Number(planting.season));
  }
  return [...years].sort((a, b) => b - a);
}

function miniBars(rows, formatter, tone = '') {
  if (rows.length === 0) return '<p class="muted small">Sin datos en esta temporada.</p>';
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
  if (max <= 0) return '<p class="muted small">Aún no hay cosechas en kg o g en esta temporada.</p>';
  return `
    <div class="month-chart" aria-label="Cosecha mensual en kilos">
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

function seasonSelect(state, selected) {
  return `
    <label class="report-season">
      <span>Temporada</span>
      <select data-filter="report-season" aria-label="Temporada del informe">
        ${reportYears(state).map((year) => `<option value="${year}" ${year === Number(selected) ? 'selected' : ''}>${year}</option>`).join('')}
      </select>
    </label>
  `;
}

function planRows(state, plantings, harvest) {
  if (plantings.length === 0) return '<p class="muted">No hay siembras en esta temporada.</p>';
  const actual = new Map(harvest.byPlanting.map((entry) => [entry.planting.id, entry.actualKg]));
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>Cultivo</th>
            <th>Variedad</th>
            <th>Bancal</th>
            <th>Siembra</th>
            <th>Trasplante</th>
            <th>Cosecha</th>
            <th class="num">Estimado</th>
            <th class="num">Real</th>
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
                <td><strong>${cropIconContent(crop, 16)} ${esc(crop?.name || 'Cultivo')}</strong></td>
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
  if (records.length === 0) return '<p class="muted">No hay cosechas registradas en esta temporada.</p>';
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Cultivo</th>
            <th>Bancal</th>
            <th class="num">Cantidad</th>
            <th class="num">Ingresos</th>
            <th>Trabajo</th>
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
                <td>${cropIconContent(crop, 16)} ${esc(crop?.name || 'Cultivo')}</td>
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
  if (byCrop.length === 0) return '<p class="muted">No hay costes ni ingresos que mostrar.</p>';
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>Cultivo</th>
            <th class="num">Ingresos</th>
            <th class="num">Costes</th>
            <th class="num">Margen</th>
            <th class="num">Coste / kg</th>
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
  if (byBed.length === 0) return '<p class="muted">No hay siembras con costes o ingresos por bancal.</p>';
  return `
    <div class="table-wrap">
      <table class="table report-table">
        <thead>
          <tr>
            <th>Bancal</th>
            <th class="num">Siembras</th>
            <th class="num">Ingresos</th>
            <th class="num">Costes</th>
            <th class="num">Margen</th>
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
  const harvest = report.harvestReport;
  const sales = report.sales;
  const cost = report.costReport;
  const tasks = allTasks(state, selectedSeason);
  const doneTasks = tasks.filter((task) => task.done);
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
    { label: 'Ingresos', value: formatMoney(report.revenue), sub: sales.revenue > 0 ? 'Cosechas y ventas' : 'Cosechas vendidas', tone: 'tone-green', iconName: 'coins' },
    { label: 'Costes', value: formatMoney(report.totalCost), sub: `${formatMinutes(cost.totals.laborMinutes)} de trabajo`, tone: 'tone-amber', iconName: 'wallet' },
    { label: 'Margen bruto', value: report.revenue > 0 ? formatMoney(report.margin) : '—', sub: report.marginPct != null ? `${formatNumber(report.marginPct, 1)} % sobre ingresos` : 'Registra precios de venta', tone: report.margin >= 0 ? 'tone-green' : 'tone-red', iconName: 'chart' },
    { label: 'Cosecha', value: `${formatNumber(report.harvestKg, 1)} kg`, sub: report.costPerKg != null ? `${formatMoney(report.costPerKg)} / kg` : 'Sin kilos registrados', tone: 'tone-blue', iconName: 'basket' },
  ];

  return `
    <div class="page-head">
      <div>
        <p class="eyebrow">Temporada ${selectedSeason}</p>
        <h2>Informe de temporada</h2>
        <p class="page-sub">Plan, cosechas, costes, notas y rentabilidad en un único documento listo para imprimir o guardar como PDF.</p>
      </div>
      <div class="page-actions report-controls">
        ${seasonSelect(state, selectedSeason)}
        <label class="btn btn-soft" for="report-prices-file">${icon('upload', 16)} Importar precios</label>
        <input id="report-prices-file" type="file" accept=".csv,text/csv" hidden>
        <button type="button" class="btn btn-primary" data-action="print-report">${icon('print', 16)} Imprimir / PDF</button>
      </div>
    </div>

    <div class="report-sheet">
      <div class="report-title">
        <div>
          <p class="eyebrow">Informe de temporada</p>
          <h3>${esc(state.settings.farmName || 'Mi huerto')}</h3>
        </div>
        <p>Temporada ${selectedSeason} · ${plantings.length} ${pluralize(plantings.length, 'siembra', 'siembras')} · ${formatNumber(plantings.reduce((total, planting) => total + (plantingMetrics(state, planting).areaM2 || 0), 0), 1)} m²</p>
      </div>

      <div class="stat-grid report-stats">
        ${summary.map((item) => `
          <article class="stat-card ${item.tone}">
            <div class="stat-icon">${icon(item.iconName, 20)}</div>
            <div class="stat-label">${item.label}</div>
            <div class="stat-value">${item.value}</div>
            <div class="stat-sub">${item.sub}</div>
          </article>
        `).join('')}
      </div>

      <section class="report-section">
        <div class="report-section-head">
          <h3>Rentabilidad</h3>
          <p>Ingresos de cosechas y ventas menos costes registrados.</p>
        </div>
        <div class="report-finance-grid">
          <div class="report-finance-card">
            <span>Margen bruto</span>
            <strong>${report.revenue > 0 ? formatMoney(report.margin) : '—'}</strong>
            <small>${report.generalCost > 0 ? `${formatMoney(report.generalCost)} de costes generales` : 'Sin costes generales'}</small>
          </div>
          <div class="report-finance-card">
            <span>Costes sin bancal</span>
            <strong>${formatMoney(report.unallocatedCost)}</strong>
            <small>Generales y de cultivo sin siembra</small>
          </div>
        </div>
        <h4>Por cultivo</h4>
        ${financeRows(report.byCrop)}
        <h4>Por bancal</h4>
        ${bedRows(report.byBed)}
      </section>

      <section class="report-section report-charts">
        <div class="report-section-head">
          <h3>Gráficos</h3>
          <p>Rendimiento, coste, evolución mensual y tareas completadas.</p>
        </div>
        <div class="report-chart-grid">
          <article class="report-chart-card">
            <h4>Rendimiento por cultivo</h4>
            ${miniBars(yieldRows, (value) => `${formatNumber(value, 1)} kg`, 'mini-chart-green')}
          </article>
          <article class="report-chart-card">
            <h4>Coste por cultivo</h4>
            ${miniBars(costRows, (value) => formatMoney(value), 'mini-chart-amber')}
          </article>
          <article class="report-chart-card">
            <h4>Evolución de cosechas</h4>
            ${monthChart(harvest.records)}
          </article>
          <article class="report-chart-card">
            <h4>Tareas completadas</h4>
            <div class="report-task-chart">
              <div class="report-task-number"><strong>${doneTasks.length}</strong><span>de ${tasks.length} tareas</span></div>
              <div class="report-task-track"><div class="report-task-fill" style="width:${tasks.length > 0 ? ((doneTasks.length / tasks.length) * 100).toFixed(1) : 0}%"></div></div>
              <p class="hint">${tasks.length - doneTasks.length} pendientes en la temporada.</p>
            </div>
          </article>
        </div>
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>Plan de cultivos</h3>
          <p>Siembras previstas y fechas calculadas.</p>
        </div>
        ${planRows(state, plantings, harvest)}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>Cosechas</h3>
          <p>Recolecciones registradas e ingresos por cosecha.</p>
        </div>
        ${harvestRows(state, harvest.records)}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>Ventas de Huerto Mercadillo</h3>
          <p>${sales.lines > 0 ? `${sales.tickets} ${pluralize(sales.tickets, 'ticket', 'tickets')} · ${sales.products} ${pluralize(sales.products, 'producto', 'productos')} · media ${formatMoney(sales.averageTicket)}` : 'Ventas importadas de Huerto Mercadillo.'}</p>
        </div>
        ${sales.lines === 0 ? '<p class="muted">No hay ventas de Huerto Mercadillo importadas en esta temporada.</p>' : `
          <div class="table-wrap">
            <table class="table table-compact">
              <thead>
                <tr>
                  <th>Cultivo</th>
                  <th class="num">Líneas</th>
                  <th class="num">Tickets</th>
                  <th class="num">Importe</th>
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
        ${sales.lines > 0 ? '<p class="hint">Las ventas no se reparten por bancal porque proceden de Huerto Mercadillo; se muestran por cultivo y producto.</p>' : ''}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>Costes</h3>
          <p>Resumen por cultivo y categoría de gasto.</p>
        </div>
        ${cost.groups.filter((group) => group.key !== 'general' && group.totalCost > 0).length > 0 ? financeRows(report.byCrop) : '<p class="muted">No hay costes registrados en esta temporada.</p>'}
        ${cost.categories.length > 0 ? `
          <div class="report-categories">
            ${cost.categories.map((category) => `<span><strong>${esc(category.label)}</strong> ${formatMoney(category.amount)}</span>`).join('')}
          </div>
        ` : ''}
      </section>

      <section class="report-section">
        <div class="report-section-head">
          <h3>Cuaderno</h3>
          <p>Notas fechadas durante la temporada.</p>
        </div>
        ${notes.length === 0 ? '<p class="muted">No hay notas en esta temporada.</p>' : `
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
