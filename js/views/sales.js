import { readHuertoMercadilloBridge, salesReport } from '../sales.js';
import { cropIconContent, esc, formatDate, formatDateTime, formatMoney, formatNumber, icon, normalizeText, pluralize } from '../utils.js';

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

function cropOptions(state, selectedId) {
  const crops = state.crops.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  return `<option value="">Sin asignar</option>${crops.map((crop) => `
    <option value="${esc(crop.id)}" ${crop.id === selectedId ? 'selected' : ''}>${crop.icon || '🌱'} ${esc(crop.name)}</option>
  `).join('')}`;
}

function varietyOptions(state, cropId, selectedId) {
  const varieties = state.varieties.filter((variety) => variety.cropId === cropId);
  if (varieties.length === 0) return '<option value="">Sin variedad</option>';
  return `<option value="">Sin variedad</option>${varieties.map((variety) => `
    <option value="${esc(variety.id)}" ${variety.id === selectedId ? 'selected' : ''}>${esc(variety.name)}</option>
  `).join('')}`;
}

function mappingTable(state, report) {
  if (report.byProduct.length === 0) return '';
  return `
    <section class="card sales-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">Productos</p>
          <h3>Asignar productos a cultivos</h3>
          <p class="hint">Cada producto de Huerto Mercadillo se asocia a un cultivo y, si quieres, a una variedad. El cambio se aplica a todas sus líneas importadas.</p>
        </div>
        <span class="badge badge-neutral">${report.byProduct.length} ${pluralize(report.byProduct.length, 'producto', 'productos')}</span>
      </div>
      <div class="table-wrap">
        <table class="table table-compact sales-map-table">
          <thead>
            <tr>
              <th>Producto</th>
              <th class="num">Líneas</th>
              <th class="num">Importe</th>
              <th>Cultivo</th>
              <th>Variedad</th>
            </tr>
          </thead>
          <tbody>
            ${report.byProduct.map((product) => {
              const crop = product.cropId ? state.crops.find((item) => item.id === product.cropId) || null : null;
              const variety = product.varietyId ? state.varieties.find((item) => item.id === product.varietyId) || null : null;
              return `
                <tr class="sales-map-row ${crop ? '' : 'is-unmapped'}" data-sale-row data-product-key="${esc(product.productKey)}">
                  <td>
                    <strong>${esc(product.productName)}</strong>
                    <span class="table-sub">${esc(product.unit ? `${formatNumber(product.quantity, 2)} ${product.unit}` : (product.units || []).join(', '))}</span>
                  </td>
                  <td class="num">${product.lines}</td>
                  <td class="num">${formatMoney(product.revenue)}</td>
                  <td>
                    <select class="sales-map-select" data-sale-map="crop" data-product-key="${esc(product.productKey)}" aria-label="Cultivo para ${esc(product.productName)}">
                      ${cropOptions(state, product.cropId)}
                    </select>
                  </td>
                  <td>
                    <select class="sales-map-select" data-sale-map="variety" data-product-key="${esc(product.productKey)}" aria-label="Variedad para ${esc(product.productName)}" ${crop ? '' : 'disabled'}>
                      ${varietyOptions(state, crop?.id || '', product.varietyId)}
                    </select>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function salesTable(state, records) {
  return `
    <section class="card sales-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">Historial</p>
          <h3>Ventas importadas</h3>
          <p class="hint">Cada fila es una línea de venta de Huerto Mercadillo. El importe incluye el descuento de línea y, si existe, el descuento global.</p>
        </div>
        <span class="badge badge-neutral">${records.length} ${pluralize(records.length, 'línea', 'líneas')}</span>
      </div>
      <div class="table-wrap">
        <table class="table table-compact sales-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Factura</th>
              <th>Producto</th>
              <th class="num">Cantidad</th>
              <th class="num">Total</th>
              <th>Cultivo</th>
              <th>Pago</th>
              <th>Cliente</th>
            </tr>
          </thead>
          <tbody>
            ${records.map((sale) => `
              <tr>
                <td>${formatDate(sale.date, { year: true })}</td>
                <td>${esc(sale.ticketNumber || '—')}</td>
                <td><strong>${esc(sale.productName)}</strong></td>
                <td class="num">${formatNumber(sale.quantity, 2)} ${esc(sale.unit || '')}</td>
                <td class="num">${formatMoney(sale.total)}</td>
                <td>
                  ${sale.crop
                    ? `<span class="sales-crop">${cropIconContent(sale.crop, 16)} ${esc(sale.crop.name)}${sale.variety ? ` · ${esc(sale.variety.name)}` : ''}</span>`
                    : '<span class="muted">Sin asignar</span>'}
                </td>
                <td>${esc(sale.paymentLabel || '—')}</td>
                <td>${esc(sale.clientName || '—')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function renderSales(state, ui) {
  const activeSeason = state.settings.season;
  const filterAll = (ui.sales?.season || 'current') === 'all';
  const query = ui.sales?.query || '';
  const report = salesReport(state, filterAll ? null : activeSeason);
  const allReport = salesReport(state, null);
  const bridge = readHuertoMercadilloBridge();
  const q = normalizeText(query);
  const records = q
    ? report.records.filter((sale) => normalizeText([
      sale.ticketNumber,
      sale.productName,
      sale.clientName,
      sale.paymentLabel,
      sale.crop?.name || '',
      sale.variety?.name || '',
      sale.date,
    ].join(' ')).includes(q))
    : report.records;

  const pageHead = `
    <section class="page-head">
      <div>
        <p class="eyebrow">Huerto Mercadillo</p>
        <h2>Ventas</h2>
        <p class="page-sub">Recibe las ventas de Huerto Mercadillo, asígnalas a tus cultivos y consúltalas en el informe de temporada. ${filterAll ? 'Mostrando todas las temporadas.' : `Mostrando la temporada ${activeSeason}.`}</p>
      </div>
      <div class="page-actions">
        ${report.lines > 0 ? `<button class="btn btn-soft danger" data-action="clear-sales">${icon('trash', 16)} Vaciar ventas</button>` : ''}
        <label class="btn btn-primary" for="sales-import-file">${icon('upload', 16)} Importar copia JSON</label>
        <input id="sales-import-file" type="file" accept="application/json,.json" hidden>
      </div>
    </section>
  `;

  const bridgeCard = `
    <section class="card sales-bridge">
      <div class="card-head">
        <div>
          <p class="eyebrow">Conexión local</p>
          <h3>Huerto Mercadillo en este dispositivo</h3>
          <p class="hint">${bridge
            ? 'Conectado. Surco recibe las facturas simplificadas y las facturas normales, y los productos que Huerto Mercadillo publique en este navegador.'
            : 'Abre Huerto Mercadillo → Ajustes → Surco y activa «Compartir ventas con Surco». La conexión local no sale de este dispositivo.'}</p>
        </div>
        ${bridge ? '<span class="badge badge-ok">Conectado</span>' : '<span class="badge badge-neutral">Sin conexión</span>'}
      </div>
      ${bridge ? `
        <p class="hint">Última publicación: ${esc(formatDateTime(bridge.generatedAt))} · ${bridge.documents} ${pluralize(bridge.documents, 'factura', 'facturas')} · ${bridge.products} ${pluralize(bridge.products, 'producto', 'productos')}.</p>
        <div class="sync-actions">
          <button type="button" class="btn btn-primary" data-action="sales-bridge-sync">${icon('refresh', 16)} Sincronizar ahora</button>
        </div>
      ` : `
        <p class="hint">La importación de la copia JSON de Huerto Mercadillo sigue disponible como alternativa manual.</p>
      `}
    </section>
  `;

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="sales-search" type="search" data-search="sales" value="${esc(query)}" placeholder="Buscar producto, factura, cliente o cultivo..." aria-label="Buscar ventas" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">Filtrar por temporada</span>
        <select data-filter="sales-season" aria-label="Filtrar ventas por temporada">
          <option value="current" ${filterAll ? '' : 'selected'}>Temporada activa (${activeSeason})</option>
          <option value="all" ${filterAll ? 'selected' : ''}>Todas las temporadas</option>
        </select>
      </label>
      <span class="toolbar-count">${records.length} ${pluralize(records.length, 'línea', 'líneas')} · ${report.tickets} ${pluralize(report.tickets, 'factura', 'facturas')}</span>
    </div>
  `;

  if (report.lines === 0) {
    const hasHistory = allReport.lines > 0;
    return `
      ${pageHead}
      ${bridgeCard}
      ${toolbar}
      <section class="empty-state card">
        <div class="empty-icon">${icon('receipt', 34)}</div>
        <h3>${filterAll ? 'Todavía no hay ventas importadas' : `No hay ventas importadas en ${activeSeason}`}</h3>
        <p>${hasHistory
          ? `Hay ${allReport.lines} ${pluralize(allReport.lines, 'línea de venta', 'líneas de venta')} en otras temporadas. Cambia el filtro para verlas.`
          : 'Si usas Huerto Mercadillo en este dispositivo, activa Ajustes → Surco → Compartir ventas con Surco. También puedes exportar su copia JSON desde Ajustes → Datos → Exportar copia y subirla aquí. El CSV de ventas solo contiene los totales por factura; la copia JSON incluye cada producto.'}</p>
        <div class="empty-actions">
          <label class="btn btn-primary" for="sales-import-file">${icon('upload', 16)} Importar copia JSON</label>
        </div>
      </section>
    `;
  }

  const stats = `
    <section class="stat-grid" aria-label="Resumen de ventas">
      ${statCard({
        iconName: 'coins',
        label: 'Ingresos por ventas',
        value: formatMoney(report.revenue),
        sub: `${report.lines} ${pluralize(report.lines, 'línea', 'líneas')} importadas`,
        tone: 'tone-green',
      })}
      ${statCard({
        iconName: 'receipt',
        label: 'Facturas',
        value: report.tickets,
        sub: report.averageTicket > 0 ? `${formatMoney(report.averageTicket)} de media` : 'Sin importe medio',
        tone: 'tone-blue',
      })}
      ${statCard({
        iconName: 'basket',
        label: 'Productos',
        value: report.products,
        sub: `${report.byCrop.filter((entry) => entry.cropId).length} cultivos asignados`,
        tone: 'tone-amber',
      })}
      ${statCard({
        iconName: 'alert',
        label: 'Sin asignar',
        value: formatMoney(report.unassignedRevenue),
        sub: `${report.unassignedLines} ${pluralize(report.unassignedLines, 'línea', 'líneas')} sin cultivar`,
        tone: report.unassignedLines > 0 ? 'tone-terra' : 'tone-green',
      })}
    </section>
  `;

  if (q && records.length === 0) {
    return `
      ${pageHead}
      ${bridgeCard}
      ${toolbar}
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>Sin resultados</h3>
        <p>No hay ventas que coincidan con «${esc(query)}».</p>
      </section>
    `;
  }

  return `
    ${pageHead}
    ${bridgeCard}
    ${toolbar}
    ${stats}
    ${mappingTable(state, report)}
    ${salesTable(state, records)}
  `;
}
