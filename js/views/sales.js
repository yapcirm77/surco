import { t, tc, tn } from '../i18n.js';
import { readHuertoMercadilloBridge, salesReport } from '../sales.js';
import { getCrop, getVariety } from '../model.js';
import { cropIconContent, esc, formatDate, formatDateTime, formatMoney, formatNumber, icon, normalizeText } from '../utils.js';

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

function paymentLabel(sale) {
  const key = {
    efectivo: 'efectivo',
    transferencia: 'transferencia',
    bizum: 'bizum',
    tarjeta: 'tarjeta',
  }[sale.paymentMethod];
  return key ? t(`sales.payment.${key}`) : (sale.paymentLabel || '—');
}

function cropOptions(state, selectedId) {
  const crops = state.crops.map((crop) => getCrop(state, crop.id)).sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  return `<option value="">${esc(t('sales.mapping.unassigned'))}</option>${crops.map((crop) => `
    <option value="${esc(crop.id)}" ${crop.id === selectedId ? 'selected' : ''}>${crop.icon || '🌱'} ${esc(crop.name)}</option>
  `).join('')}`;
}

function varietyOptions(state, cropId, selectedId) {
  const varieties = state.varieties.filter((variety) => variety.cropId === cropId).map((variety) => getVariety(state, variety.id));
  if (varieties.length === 0) return `<option value="">${esc(t('sales.mapping.noVariety'))}</option>`;
  return `<option value="">${esc(t('sales.mapping.noVariety'))}</option>${varieties.map((variety) => `
    <option value="${esc(variety.id)}" ${variety.id === selectedId ? 'selected' : ''}>${esc(variety.name)}</option>
  `).join('')}`;
}

function mappingTable(state, report) {
  if (report.byProduct.length === 0) return '';
  return `
    <section class="card sales-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('sales.mapping.eyebrow'))}</p>
          <h3>${esc(t('sales.mapping.title'))}</h3>
          <p class="hint">${esc(t('sales.mapping.hint'))}</p>
        </div>
        <span class="badge badge-neutral">${esc(tc('sales.product', report.byProduct.length))}</span>
      </div>
      <div class="table-wrap">
        <table class="table table-compact sales-map-table">
          <thead>
            <tr>
              <th>${esc(t('sales.mapping.product'))}</th>
              <th class="num">${esc(t('sales.mapping.lines'))}</th>
              <th class="num">${esc(t('sales.mapping.amount'))}</th>
              <th>${esc(t('sales.mapping.crop'))}</th>
              <th>${esc(t('sales.mapping.variety'))}</th>
            </tr>
          </thead>
          <tbody>
            ${report.byProduct.map((product) => {
              const crop = product.cropId ? getCrop(state, product.cropId) : null;
              const variety = product.varietyId ? getVariety(state, product.varietyId) : null;
              return `
                <tr class="sales-map-row ${crop ? '' : 'is-unmapped'}" data-sale-row data-product-key="${esc(product.productKey)}">
                  <td>
                    <strong>${esc(product.productName)}</strong>
                    <span class="table-sub">${esc(product.unit ? `${formatNumber(product.quantity, 2)} ${product.unit}` : (product.units || []).join(', '))}</span>
                  </td>
                  <td class="num">${product.lines}</td>
                  <td class="num">${formatMoney(product.revenue)}</td>
                  <td>
                    <select class="sales-map-select" data-sale-map="crop" data-product-key="${esc(product.productKey)}" aria-label="${esc(t('sales.mapping.cropAria', { product: product.productName }))}">
                      ${cropOptions(state, product.cropId)}
                    </select>
                  </td>
                  <td>
                    <select class="sales-map-select" data-sale-map="variety" data-product-key="${esc(product.productKey)}" aria-label="${esc(t('sales.mapping.varietyAria', { product: product.productName }))}" ${crop ? '' : 'disabled'}>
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
          <p class="eyebrow">${esc(t('sales.history.eyebrow'))}</p>
          <h3>${esc(t('sales.history.title'))}</h3>
          <p class="hint">${esc(t('sales.history.hint'))}</p>
        </div>
        <span class="badge badge-neutral">${esc(tc('sales.line', records.length))}</span>
      </div>
      <div class="table-wrap">
        <table class="table table-compact sales-table">
          <thead>
            <tr>
              <th>${esc(t('sales.table.date'))}</th>
              <th>${esc(t('sales.table.invoice'))}</th>
              <th>${esc(t('sales.table.product'))}</th>
              <th class="num">${esc(t('sales.table.quantity'))}</th>
              <th class="num">${esc(t('sales.table.total'))}</th>
              <th>${esc(t('sales.table.crop'))}</th>
              <th>${esc(t('sales.table.payment'))}</th>
              <th>${esc(t('sales.table.customer'))}</th>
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
                    : `<span class="muted">${esc(t('sales.mapping.unassigned'))}</span>`}
                </td>
                <td>${esc(paymentLabel(sale))}</td>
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
        <p class="eyebrow">${esc(t('sales.eyebrow'))}</p>
        <h2>${esc(t('sales.title'))}</h2>
        <p class="page-sub">${esc(t('sales.subtitle'))} ${esc(filterAll ? t('sales.showingAll') : t('sales.showingSeason', { season: activeSeason }))}</p>
      </div>
      <div class="page-actions">
        ${report.lines > 0 ? `<button class="btn btn-soft danger" data-action="clear-sales">${icon('trash', 16)} ${esc(t('sales.clear'))}</button>` : ''}
        <button type="button" class="btn btn-soft" data-action="sales-bridge-paste">${icon('copy', 16)} ${esc(t('sales.local.paste'))}</button>
        <label class="btn btn-primary" for="sales-import-file">${icon('upload', 16)} ${esc(t('sales.import'))}</label>
        <input id="sales-import-file" type="file" accept="application/json,.json" hidden>
      </div>
    </section>
  `;

  const bridgeCard = `
    <section class="card sales-bridge">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('sales.local.eyebrow'))}</p>
          <h3>${esc(t('sales.local.title'))}</h3>
          <p class="hint">${esc(bridge ? t('sales.local.connected') : t('sales.local.disconnected'))}</p>
        </div>
        ${bridge ? `<span class="badge badge-ok">${esc(t('sales.local.statusConnected'))}</span>` : `<span class="badge badge-neutral">${esc(t('sales.local.statusDisconnected'))}</span>`}
      </div>
      ${bridge ? `
        <p class="hint">${esc(t('sales.local.published', {
          date: formatDateTime(bridge.generatedAt),
          invoices: tc('sales.invoice', bridge.documents),
          products: tc('sales.product', bridge.products),
        }))}</p>
        <div class="sync-actions">
          <button type="button" class="btn btn-primary" data-action="sales-bridge-sync">${icon('refresh', 16)} ${esc(t('sales.local.sync'))}</button>
        </div>
      ` : `
        <p class="hint">${esc(t('sales.local.manualNote'))}</p>
        <p class="hint">${esc(t('sales.local.pasteNote'))}</p>
      `}
    </section>
  `;

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="sales-search" type="search" data-search="sales" value="${esc(query)}" placeholder="${esc(t('sales.searchPlaceholder'))}" aria-label="${esc(t('sales.searchAria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('sales.filterAria'))}</span>
        <select data-filter="sales-season" aria-label="${esc(t('sales.filterSeasonAria'))}">
          <option value="current" ${filterAll ? '' : 'selected'}>${esc(t('sales.filter.activeSeason', { season: activeSeason }))}</option>
          <option value="all" ${filterAll ? 'selected' : ''}>${esc(t('sales.filter.allSeasons'))}</option>
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('sales.line', records.length))} · ${esc(tc('sales.invoice', report.tickets))}</span>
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
        <h3>${esc(filterAll ? t('sales.empty.title.all') : t('sales.empty.title.season', { season: activeSeason }))}</h3>
        <p>${hasHistory
          ? esc(tn('sales.empty.otherSeasons', allReport.lines, { lines: tc('sales.line', allReport.lines) }))
          : esc(t('sales.empty.text'))}</p>
        <div class="empty-actions">
          <label class="btn btn-primary" for="sales-import-file">${icon('upload', 16)} ${esc(t('sales.import'))}</label>
        </div>
      </section>
    `;
  }

  const stats = `
    <section class="stat-grid" aria-label="${esc(t('sales.stats.aria'))}">
      ${statCard({
        iconName: 'coins',
        label: esc(t('sales.stats.revenue')),
        value: formatMoney(report.revenue),
        sub: esc(t('sales.stats.revenueSub', { lines: tc('sales.line', report.lines) })),
        tone: 'tone-green',
      })}
      ${statCard({
        iconName: 'receipt',
        label: esc(t('sales.stats.invoices')),
        value: report.tickets,
        sub: esc(report.averageTicket > 0 ? t('sales.stats.average', { average: formatMoney(report.averageTicket) }) : t('sales.stats.noAverage')),
        tone: 'tone-blue',
      })}
      ${statCard({
        iconName: 'basket',
        label: esc(t('sales.stats.products')),
        value: report.products,
        sub: esc(t('sales.stats.assignedCrops', { crops: tc('units.crop', report.byCrop.filter((entry) => entry.cropId).length) })),
        tone: 'tone-amber',
      })}
      ${statCard({
        iconName: 'alert',
        label: esc(t('sales.stats.unassigned')),
        value: formatMoney(report.unassignedRevenue),
        sub: esc(t('sales.stats.unassignedSub', { lines: tc('sales.line', report.unassignedLines) })),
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
        <h3>${esc(t('sales.noResults.title'))}</h3>
        <p>${esc(t('sales.noResults.text', { query }))}</p>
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
