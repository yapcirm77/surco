import { HARVEST_UNITS } from '../constants.js';
import { harvestIncome, harvestReport } from '../model.js';
import {
  cropIconContent,
  esc,
  formatDate,
  formatMoney,
  formatMinutes,
  formatNumber,
  icon,
  pluralize,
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
        <strong>${esc(crop?.name || 'Cultivo')}</strong>
        <span class="table-sub">${esc(variety?.name || 'Sin variedad')} · ${esc(crop?.family || 'Otras')}</span>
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
  return `<span class="badge ${tone}">${esc(quality)}</span>`;
}

function unitSummary(units, { onlyOther = false } = {}) {
  return HARVEST_UNITS
    .filter((unit) => units?.[unit.id] != null)
    .filter((unit) => !onlyOther || unit.toKg == null)
    .map((unit) => `${formatNumber(units[unit.id], 2)} ${unit.label}`)
    .join(' · ');
}

function progressCell(entry) {
  if (entry.expectedKg <= 0) return '<span class="muted small">Sin estimación</span>';
  if (entry.percent == null) return '<span class="muted small">Sin kg</span>';
  const width = Math.min(100, Math.max(0, entry.percent));
  return `
    <div class="harvest-progress">
      <div class="harvest-progress-track">
        <div class="harvest-progress-fill" style="width:${width.toFixed(1)}%"></div>
      </div>
      <span class="harvest-progress-label">${formatNumber(entry.percent, 0)} % de lo estimado</span>
    </div>
  `;
}

function yieldTable(byPlanting) {
  if (byPlanting.length === 0) {
    return `<div class="mini-empty">${icon('basket', 24)}<p>No hay siembras con cosechas registradas.</p></div>`;
  }
  return `
    <div class="table-wrap">
      <table class="table harvest-table harvest-yield-table">
        <caption class="sr-only">Rendimiento cosechado frente al estimado por siembra</caption>
        <thead>
          <tr>
            <th>Siembra</th>
            <th>Bancal</th>
            <th class="hv-num">Estimado</th>
            <th class="hv-num">Cosechado</th>
            <th>Avance</th>
            <th class="hv-num">Tiempo</th>
          </tr>
        </thead>
        <tbody>
          ${byPlanting.map((entry) => {
            const otherUnits = unitSummary(entry.units, { onlyOther: true });
            return `
              <tr>
                <td>${cropCell(entry.crop, entry.variety)}</td>
                <td>
                  <span>${esc(entry.bed?.name || 'Sin bancal')}</span>
                  <span class="table-sub">${esc(entry.parcel?.name || '')}</span>
                </td>
                <td class="hv-num">${formatNumber(entry.expectedKg, 1)} kg</td>
                <td class="hv-num">
                  ${entry.kgRecords > 0
                    ? `<strong>${formatNumber(entry.actualKg, 1)} kg</strong>`
                    : '<span class="muted">Sin kg</span>'}
                  <span class="table-sub">${entry.records} ${pluralize(entry.records, 'cosecha', 'cosechas')}${otherUnits ? ` · ${otherUnits}` : ''}</span>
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
  return `
    <div class="row-actions">
      <button class="icon-btn" data-action="edit-harvest" data-id="${esc(record.id)}" title="Editar cosecha" aria-label="Editar cosecha de ${esc(record.crop?.name || 'cultivo')}">${icon('edit', 16)}</button>
      <button class="icon-btn danger" data-action="delete-harvest" data-id="${esc(record.id)}" title="Eliminar cosecha" aria-label="Eliminar cosecha de ${esc(record.crop?.name || 'cultivo')}">${icon('trash', 16)}</button>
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
              <strong>${esc(record.crop?.name || 'Cultivo')}</strong>
              <span class="muted small">${esc(record.variety?.name || 'Sin variedad')} · ${esc(record.crop?.family || 'Otras')}</span>
            </div>
            ${recordActions(record)}
          </div>
          <div class="plan-card-meta">
            <span class="badge badge-neutral">${icon('layers', 13)} ${esc(record.bed?.name || 'Sin bancal')}${record.parcel?.name ? ` · ${esc(record.parcel.name)}` : ''}</span>
            <span class="badge badge-neutral">${formatDate(record.date, { year: true })}</span>
            ${qualityBadge(record.quality)}
          </div>
          <div class="plan-card-dates">
            <div class="plan-date">
              <span class="plan-date-label">Cantidad</span>
              <span><strong>${formatNumber(record.quantity, 2)} ${esc(record.unitLabel)}</strong></span>
            </div>
            <div class="plan-date">
              <span class="plan-date-label">Tiempo</span>
              <span>${record.workMinutes > 0 ? formatMinutes(record.workMinutes) : '—'}</span>
            </div>
            ${harvestIncome(state, record) > 0 ? `
              <div class="plan-date">
                <span class="plan-date-label">Ingresos</span>
                <span><strong>${formatMoney(harvestIncome(state, record))}</strong></span>
              </div>
            ` : ''}
            ${record.notes ? `
              <div class="plan-date">
                <span class="plan-date-label">Notas</span>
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
    return `<div class="mini-empty">${icon('basket', 24)}<p>No hay cosechas que coincidan con la búsqueda.</p></div>`;
  }
  return `
    <div class="table-wrap harvest-record-table-wrap">
      <table class="table harvest-table harvest-record-table">
        <caption class="sr-only">Cosechas registradas</caption>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Siembra</th>
            <th class="hv-num">Cantidad</th>
            <th class="hv-num">Ingresos</th>
            <th>Calidad</th>
            <th class="hv-num">Tiempo</th>
            <th>Notas</th>
            <th><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${records.map((record) => `
            <tr>
              <td>${formatDate(record.date, { year: true })}</td>
              <td>
                ${cropCell(record.crop, record.variety)}
                <span class="table-sub">${esc(record.bed?.name || 'Sin bancal')}${record.parcel?.name ? ` · ${esc(record.parcel.name)}` : ''}</span>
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
          <p class="eyebrow">Resumen</p>
          <h3>Kilos por cultivo</h3>
          <p class="hint harvest-section-sub">Solo incluye las cosechas registradas en kg o g.</p>
        </div>
      </div>
      <div class="family-bars">
        ${withKg.map((entry) => `
          <div class="family-bar-row">
            <div class="family-bar-label">
              <span class="family-dot" style="--fc:${esc(entry.crop?.color || '#4f8a5b')}"></span>
              <span>${esc(entry.crop?.name || 'Cultivo')}</span>
              <span class="family-bar-count">${entry.records} ${pluralize(entry.records, 'registro', 'registros')} · ${formatMinutes(entry.workMinutes)}</span>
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
  const activeSeason = state.settings.season;
  const filterIsAll = (ui.harvests?.season || 'current') === 'all';
  const seasonFilter = filterIsAll ? null : activeSeason;
  const query = ui.harvests?.query || '';
  const baseReport = harvestReport(state, { season: seasonFilter, query: '' });
  const report = query ? harvestReport(state, { season: seasonFilter, query }) : baseReport;
  const allHistory = harvestReport(state, { season: null, query: '' });
  const hasBaseRecords = baseReport.records.length > 0;

  const pageHead = () => `
    <section class="page-head">
      <div>
        <p class="eyebrow">Cuaderno de campo</p>
        <h2>Cosechas</h2>
        <p class="page-sub">Anota lo que recoltes, el tiempo empleado y compáralo con el rendimiento estimado. ${filterIsAll ? 'Mostrando todas las temporadas.' : `Mostrando la temporada ${activeSeason}.`}</p>
      </div>
      <div class="page-actions">
        ${report.records.length > 0 ? `<button class="btn btn-soft" data-action="export-harvests-csv">${icon('download', 16)} Exportar CSV</button>` : ''}
        ${report.records.length > 0 ? `<button class="btn btn-soft" data-action="print-harvests">${icon('print', 16)} Imprimir / PDF</button>` : ''}
        <button class="btn btn-primary" data-action="new-harvest">${icon('plus', 16)} Nueva cosecha</button>
      </div>
    </section>
  `;

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="harvest-search" type="search" data-search="harvests" value="${esc(query)}" placeholder="Buscar cultivo, variedad, bancal o nota..." aria-label="Buscar cosechas" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">Filtrar por temporada</span>
        <select data-filter="harvest-season" aria-label="Filtrar cosechas por temporada">
          <option value="current" ${filterIsAll ? '' : 'selected'}>Temporada activa (${activeSeason})</option>
          <option value="all" ${filterIsAll ? 'selected' : ''}>Todas las temporadas</option>
        </select>
      </label>
      <span class="toolbar-count">${report.records.length} ${pluralize(report.records.length, 'registro', 'registros')} · ${report.byPlanting.length} ${pluralize(report.byPlanting.length, 'siembra', 'siembras')}</span>
    </div>
  `;

  if (!hasBaseRecords) {
    const hasHistory = allHistory.records.length > 0;
    const empty = `
      <section class="empty-state card">
        <div class="empty-icon">${icon('basket', 34)}</div>
        <h3>${filterIsAll ? 'Todavía no hay cosechas registradas' : `No hay cosechas registradas en ${activeSeason}`}</h3>
        <p>${filterIsAll
          ? 'Cuando recolectes algo, regístralo aquí para llevar el control de kilos y tiempo de trabajo.'
          : hasHistory
            ? `Hay ${allHistory.records.length} ${pluralize(allHistory.records.length, 'cosecha registrada', 'cosechas registradas')} en otras temporadas. Puedes verlas en el historial completo.`
            : 'Cuando recolectes algo, regístralo aquí para llevar el control de kilos y tiempo de trabajo.'}</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-harvest">${icon('plus', 16)} Nueva cosecha</button>
          ${hasHistory && !filterIsAll ? `<button class="btn btn-soft" data-action="show-all-harvests">Ver todas las temporadas (${allHistory.records.length})</button>` : ''}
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
        <h3>Sin resultados</h3>
        <p>No hay cosechas que coincidan con «${esc(query)}».</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="clear-harvest-search">Limpiar búsqueda</button>
        </div>
      </section>
    `;
  }

  const stats = `
    <section class="stat-grid" aria-label="Resumen de cosechas">
      ${statCard({
        iconName: 'basket',
        label: 'Cosechado',
        value: `${formatNumber(report.totals.kg, 1)} kg`,
        sub: `${report.totals.kgRecords} ${pluralize(report.totals.kgRecords, 'registro', 'registros')} en kg o g`,
        tone: 'tone-amber',
      })}
      ${statCard({
        iconName: 'clock',
        label: 'Tiempo de trabajo',
        value: `${formatNumber(report.totals.workMinutes / 60, 1)} h`,
        sub: `${formatNumber(report.totals.workMinutes, 0)} min en total`,
        tone: 'tone-blue',
      })}
      ${statCard({
        iconName: 'checkSquare',
        label: 'Cosechas registradas',
        value: report.totals.count,
        sub: `${report.byPlanting.length} ${pluralize(report.byPlanting.length, 'siembra', 'siembras')} con cosecha`,
        tone: 'tone-green',
      })}
      ${statCard({
        iconName: 'leaf',
        label: 'Cultivos cosechados',
        value: report.byCrop.length,
        sub: 'Con al menos una recolección',
        tone: 'tone-terra',
      })}
    </section>
  `;

  const otherUnitsNote = report.totals.otherUnitRecords > 0 ? `
    <p class="catalog-note">${icon('info', 15)} ${report.totals.otherUnitRecords} ${pluralize(report.totals.otherUnitRecords, 'registro', 'registros')} en unidades, manojos o litros no se convierten a kilos y no se comparan con el rendimiento estimado.</p>
  ` : '';

  const sections = `
    ${cropBars(report.byCrop)}
    <section class="card harvest-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">Rendimiento</p>
          <h3>Rendimiento por siembra</h3>
          <p class="hint harvest-section-sub">Cosechado frente al rendimiento estimado. El porcentaje es orientativo si la campaña aún no ha terminado.</p>
        </div>
        <span class="badge badge-neutral">${report.byPlanting.length} ${pluralize(report.byPlanting.length, 'siembra', 'siembras')}</span>
      </div>
      ${yieldTable(report.byPlanting)}
    </section>
    <section class="card harvest-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">Registro</p>
          <h3>Cosechas registradas</h3>
          <p class="hint harvest-section-sub">Cada fila es una recolección con su fecha, cantidad y tiempo de trabajo.</p>
        </div>
        <span class="badge badge-neutral">${report.records.length} ${pluralize(report.records.length, 'registro', 'registros')}</span>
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
