import { buildSeedPlan, getCrop, getVariety, nurseryReport } from '../model.js';
import { cropIconContent, esc, formatDate, formatNumber, icon, normalizeText, pluralize } from '../utils.js';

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

function cropCell(group) {
  return `
    <div class="table-crop">
      <span class="crop-emoji" style="--crop-color:${esc(group.cropColor || '#4f8a5b')}">${cropIconContent({ icon: group.cropIcon, iconFile: group.cropIconFile }, 24)}</span>
      <div>
        <strong>${esc(group.cropName || 'Cultivo')}</strong>
        <span class="table-sub">${esc(group.family || 'Otras')}</span>
      </div>
    </div>
  `;
}

function typeBadge(group) {
  if (group.direct > 0 && group.self > 0) return '<span class="badge badge-neutral">Directa + semillero</span>';
  if (group.self > 0) return '<span class="badge badge-ok">Semillero</span>';
  return '<span class="badge badge-neutral">Directa</span>';
}

function emptyBlock(iconName, message) {
  return `<div class="mini-empty">${icon(iconName, 24)}<p>${esc(message)}</p></div>`;
}

function stockSection(lots, state, query) {
  if (lots.length === 0) {
    return `
      <div class="mini-empty">
        ${icon('seed', 24)}
        <p>${query ? 'Ningún lote coincide con la búsqueda.' : 'No has registrado semillas en stock.'}</p>
        ${query ? '' : `<button type="button" class="btn btn-soft btn-sm" data-action="new-seed-stock">${icon('plus', 14)} Añadir semilla</button>`}
      </div>
    `;
  }
  return `
    <div class="table-wrap seed-stock-table-wrap">
      <table class="table seed-stock-table">
        <caption class="sr-only">Stock de semillas</caption>
        <thead>
          <tr>
            <th>Semilla</th>
            <th>Lote</th>
            <th class="seed-num">Cantidad</th>
            <th>Caduca</th>
            <th><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${lots.map((item) => {
            const crop = getCrop(state, item.cropId);
            const variety = getVariety(state, item.varietyId);
            const unit = item.unit === 'seeds' ? 'semillas' : 'g';
            const quantity = item.unit === 'seeds'
              ? formatNumber(item.quantity, 0)
              : formatNumber(item.quantity, 2);
            const name = item.label || crop?.name || 'Semilla';
            return `
              <tr>
                <td>
                  <div class="table-crop">
                    <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 24)}</span>
                    <div>
                      <strong>${esc(crop?.name || 'Cultivo')}</strong>
                      <span class="table-sub">${esc(variety?.name || crop?.family || 'Otras')}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <strong>${esc(item.label || 'Sin lote')}</strong>
                  ${item.provider ? `<span class="table-sub">${esc(item.provider)}</span>` : ''}
                </td>
                <td class="seed-num"><strong>${quantity} ${unit}</strong></td>
                <td>${item.expiresOn ? formatDate(item.expiresOn, { year: true }) : '<span class="muted">—</span>'}</td>
                <td>
                  <div class="row-actions">
                    <button type="button" class="icon-btn" data-action="edit-seed-stock" data-id="${esc(item.id)}" title="Editar semilla" aria-label="Editar ${esc(name)}">${icon('edit', 15)}</button>
                    <button type="button" class="icon-btn danger" data-action="delete-seed-stock" data-id="${esc(item.id)}" title="Eliminar semilla" aria-label="Eliminar ${esc(name)}">${icon('trash', 15)}</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
    <div class="seed-stock-cards">
      ${lots.map((item) => {
        const crop = getCrop(state, item.cropId);
        const variety = getVariety(state, item.varietyId);
        const unit = item.unit === 'seeds' ? 'semillas' : 'g';
        const quantity = item.unit === 'seeds'
          ? formatNumber(item.quantity, 0)
          : formatNumber(item.quantity, 2);
        const name = item.label || crop?.name || 'Semilla';
        return `
          <article class="seed-stock-card">
            <div class="seed-stock-card-head">
              <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 24)}</span>
              <div class="seed-stock-card-title">
                <strong>${esc(crop?.name || 'Cultivo')}</strong>
                <span class="table-sub">${esc(variety?.name || crop?.family || 'Otras')}</span>
              </div>
              <div class="row-actions">
                <button type="button" class="icon-btn" data-action="edit-seed-stock" data-id="${esc(item.id)}" title="Editar semilla" aria-label="Editar ${esc(name)}">${icon('edit', 15)}</button>
                <button type="button" class="icon-btn danger" data-action="delete-seed-stock" data-id="${esc(item.id)}" title="Eliminar semilla" aria-label="Eliminar ${esc(name)}">${icon('trash', 15)}</button>
              </div>
            </div>
            <div class="seed-stock-card-meta">
              <span><strong>${esc(item.label || 'Sin lote')}</strong></span>
              ${item.provider ? `<span>${esc(item.provider)}</span>` : ''}
              <span><strong>${quantity} ${unit}</strong></span>
              <span>${item.expiresOn ? `Caduca ${formatDate(item.expiresOn, { year: true })}` : 'Sin caducidad'}</span>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function nurseryCard(batch) {
  const labels = { sown: 'Sembrado', germinated: 'Nacido', transplanted: 'Trasplantado' };
  const tones = { sown: 'badge-neutral', germinated: 'badge-ok', transplanted: 'badge-ok' };
  const cropName = batch.cropName || 'Cultivo';
  const status = labels[batch.status] || labels.sown;
  return `
    <article class="nursery-card ${batch.needsTransplant ? 'needs-transplant' : ''}">
      <div class="nursery-head">
        <span class="crop-emoji" style="--crop-color:${esc(batch.cropColor || '#4f8a5b')}">${cropIconContent({ icon: batch.cropIcon, iconFile: batch.cropIconFile }, 24)}</span>
        <div class="nursery-title">
          <strong>${esc(cropName)}</strong>
          <span class="table-sub">${esc(batch.varietyName || 'Sin variedad')} · Temporada ${esc(batch.season)}</span>
        </div>
        <span class="badge ${tones[batch.status] || 'badge-neutral'}">${status}</span>
        <div class="row-actions">
          <button type="button" class="icon-btn" data-action="edit-nursery" data-id="${esc(batch.id)}" title="Editar semillero" aria-label="Editar semillero de ${esc(cropName)}">${icon('edit', 15)}</button>
          <button type="button" class="icon-btn danger" data-action="delete-nursery" data-id="${esc(batch.id)}" title="Eliminar semillero" aria-label="Eliminar semillero de ${esc(cropName)}">${icon('trash', 15)}</button>
        </div>
      </div>
      <div class="nursery-meta">
        <span>${icon('calendar', 14)} Sembrado el ${formatDate(batch.sowDate, { year: true })}</span>
        <span>${icon('tray', 14)} ${formatNumber(batch.trays, 0)} ${pluralize(batch.trays, 'bandeja', 'bandejas')} × ${formatNumber(batch.trayCells, 0)} celdas</span>
      </div>
      <div class="nursery-progress">
        <div class="nursery-progress-head">
          <span>Nacidas</span>
          <strong>${formatNumber(batch.germinated, 0)} / ${formatNumber(batch.sownSeeds, 0)} · ${batch.germinationPct} %</strong>
        </div>
        <div class="nursery-bar" role="img" aria-label="${batch.germinationPct} % de nacidas"><span style="width:${batch.germinationPct}%"></span></div>
      </div>
      <div class="nursery-foot">
        <span>Trasplantadas: <strong>${formatNumber(batch.transplanted, 0)}</strong></span>
        <span>${batch.transplantDate
          ? `Trasplantado el ${formatDate(batch.transplantDate, { year: true })}`
          : batch.expectedTransplantDate
            ? `Trasplante previsto: ${formatDate(batch.expectedTransplantDate, { year: true })}`
            : 'Sin fecha de trasplante'}</span>
      </div>
      ${batch.needsTransplant ? `<div class="nursery-alert">${icon('alert', 14)} Trasplante pendiente</div>` : ''}
      ${batch.notes ? `<p class="hint nursery-notes">${esc(batch.notes)}</p>` : ''}
    </article>
  `;
}

function nurserySection(batches, query) {
  if (batches.length === 0) {
    return `
      <div class="mini-empty">
        ${icon('tray', 24)}
        <p>${query ? 'Ningún semillero coincide con la búsqueda.' : 'Todavía no has registrado semilleros.'}</p>
        ${query ? '' : `<button type="button" class="btn btn-soft btn-sm" data-action="new-nursery">${icon('plus', 14)} Registrar semillero</button>`}
      </div>
    `;
  }
  return `<div class="nursery-grid">${batches.map(nurseryCard).join('')}</div>`;
}

function stockCell(group) {
  if (!group.stockLots) return '<span class="muted">—</span>';
  if (group.stockGramsKnown) {
    const seeds = group.stockSeedsKnown && group.stockSeeds != null
      ? `<span class="table-sub">${formatNumber(group.stockSeeds, 0)} semillas</span>`
      : '';
    return `<strong>${formatNumber(group.stockGrams, 2)} g</strong>${seeds}`;
  }
  if (group.stockSeedsKnown && group.stockSeeds != null) {
    return `<strong>${formatNumber(group.stockSeeds, 0)} semillas</strong><span class="table-sub">sin equivalencia en g</span>`;
  }
  return '<span class="muted">—</span>';
}

function purchaseCell(group) {
  if (group.gramsToBuy != null) {
    const subtitle = group.stockCovered
      ? 'Cubierto con stock'
      : group.stockLots
        ? `Stock ${formatNumber(group.stockGrams, 2)} g`
        : 'Sin stock';
    return `<strong>${formatNumber(group.gramsToBuy, 2)} g</strong><span class="table-sub">${subtitle}</span>`;
  }
  if (!group.seedDataComplete) return '<span class="badge badge-warn">Falta dato</span>';
  return '<span class="badge badge-warn">Stock sin convertir</span>';
}

function seedTable(groups) {
  if (groups.length === 0) {
    return emptyBlock('seed', 'No hay semillas que comprar para esta temporada.');
  }
  return `
    <div class="table-wrap seed-table-wrap">
      <table class="table seed-table">
        <caption class="sr-only">Semillas a comprar para la temporada</caption>
        <thead>
          <tr>
            <th>Cultivo</th>
            <th>Variedad</th>
            <th>Origen</th>
            <th class="seed-num">Semillas</th>
            <th class="seed-num">En stock</th>
            <th class="seed-num">A comprar (g)</th>
          </tr>
        </thead>
        <tbody>
          ${groups.map((group) => `
            <tr>
              <td>${cropCell(group)}</td>
              <td>${group.varietyName ? esc(group.varietyName) : '<span class="muted">Sin variedad</span>'}</td>
              <td>
                ${typeBadge(group)}
                <span class="table-sub">${group.plantings} ${pluralize(group.plantings, 'siembra', 'siembras')}</span>
              </td>
              <td class="seed-num">
                <strong>${formatNumber(group.seedsToBuy, 0)}</strong>
                <span class="table-sub">con reserva</span>
              </td>
              <td class="seed-num">${stockCell(group)}</td>
              <td class="seed-num">${purchaseCell(group)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function selfTable(groups) {
  if (groups.length === 0) {
    return emptyBlock('tray', 'No hay plántulas que producir en casa para esta temporada.');
  }
  return `
    <div class="table-wrap seed-table-wrap">
      <table class="table seed-table">
        <caption class="sr-only">Plántulas a producir en semillero</caption>
        <thead>
          <tr>
            <th>Cultivo</th>
            <th>Variedad</th>
            <th class="seed-num">Plantas necesarias</th>
            <th class="seed-num">Plantas a iniciar</th>
            <th class="seed-num">Bandejas</th>
            <th class="seed-num">Semillas</th>
            <th class="seed-num">A comprar</th>
          </tr>
        </thead>
        <tbody>
          ${groups.map((group) => `
            <tr>
              <td>${cropCell(group)}</td>
              <td>${group.varietyName ? esc(group.varietyName) : '<span class="muted">Sin variedad</span>'}</td>
              <td class="seed-num"><strong>${formatNumber(group.plantsNeeded, 0)}</strong></td>
              <td class="seed-num">
                <strong>${formatNumber(group.plantsToStart, 0)}</strong>
                <span class="table-sub">pérdida ${formatNumber(group.nurseryLossPct, 0)} %</span>
              </td>
              <td class="seed-num">
                ${group.trayDataComplete
                  ? `<strong>${formatNumber(group.traysToStart, 0)}</strong><span class="table-sub">${formatNumber(group.trayCells, 0)} celdas</span>`
                  : '<span class="badge badge-warn">Falta tamaño</span>'}
              </td>
              <td class="seed-num">
                <strong>${formatNumber(group.seedsToBuy, 0)}</strong>
                <span class="table-sub">${group.seedDataComplete ? `${formatNumber(group.grams, 2)} g` : 'falta semillas/g'}</span>
              </td>
              <td class="seed-num">${purchaseCell(group)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function boughtTable(groups) {
  if (groups.length === 0) {
    return emptyBlock('leaf', 'No hay plantones comprados para esta temporada.');
  }
  return `
    <div class="table-wrap seed-table-wrap">
      <table class="table seed-table seed-table-bought">
        <caption class="sr-only">Plantones a comprar</caption>
        <thead>
          <tr>
            <th>Cultivo</th>
            <th>Variedad</th>
            <th class="seed-num">Plantones a comprar</th>
            <th class="seed-num">Siembras</th>
          </tr>
        </thead>
        <tbody>
          ${groups.map((group) => `
            <tr>
              <td>${cropCell(group)}</td>
              <td>${group.varietyName ? esc(group.varietyName) : '<span class="muted">Sin variedad</span>'}</td>
              <td class="seed-num"><strong>${formatNumber(group.plantsToOrder, 0)}</strong></td>
              <td class="seed-num">${formatNumber(group.plantings, 0)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function seedSection({ eyebrow, title, description, count, content, countUnit = ['referencia', 'referencias'] }) {
  return `
    <section class="card seed-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">${eyebrow}</p>
          <h3>${title}</h3>
          <p class="hint seed-section-sub">${description}</p>
        </div>
        <span class="badge badge-neutral">${count} ${pluralize(count, countUnit[0], countUnit[1])}</span>
      </div>
      ${content}
    </section>
  `;
}

export function renderSeeds(state, ui) {
  const season = state.settings.season;
  const data = buildSeedPlan(state, season);
  const query = ui.seeds?.query || '';
  const q = normalizeText(query);
  const stockLots = (state.seedStock || []).filter((item) => {
    if (!q) return true;
    const crop = getCrop(state, item.cropId);
    const variety = getVariety(state, item.varietyId);
    return normalizeText([
      crop?.name || '',
      crop?.family || '',
      variety?.name || '',
      item.label || '',
      item.provider || '',
      item.notes || '',
    ].join(' ')).includes(q);
  });
  const nursery = nurseryReport(state, null).filter((batch) => {
    if (!q) return true;
    return normalizeText([
      batch.cropName,
      batch.varietyName,
      batch.notes,
      batch.season,
    ].join(' ')).includes(q);
  });

  const pageHead = `
    <section class="page-head">
      <div>
        <p class="eyebrow">Compras y semilleros</p>
        <h2>Semillas y plantones</h2>
        <p class="page-sub">Listas generadas con las siembras de la temporada ${season}. El stock de semillas se descuenta de la compra y los semilleros reales guardan lo que has sembrado en bandejas.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-soft" data-action="new-seed-stock">${icon('seed', 16)} Añadir semilla</button>
        <button class="btn btn-primary" data-action="new-nursery">${icon('tray', 16)} Registrar semillero</button>
        <button class="btn btn-soft" data-action="print-seeds">${icon('print', 16)} Imprimir / PDF</button>
      </div>
    </section>
  `;

  const matches = (group) => !q || normalizeText(`${group.cropName} ${group.varietyName} ${group.family}`).includes(q);
  const seeds = data.seeds.filter(matches);
  const selfGroups = data.self.filter(matches);
  const bought = data.bought.filter(matches);
  const hasResults = seeds.length + selfGroups.length + bought.length > 0;
  const references = seeds.length + bought.length;

  const stats = data.plantings === 0 ? '' : `
    <section class="stat-grid" aria-label="Resumen de semillas y plantones">
      ${statCard({
        iconName: 'seed',
        label: 'Semillas a comprar',
        value: `${formatNumber(data.totals.seedGramsToBuy, 2)} g`,
        sub: `${data.seeds.length} ${pluralize(data.seeds.length, 'referencia', 'referencias')} · ${formatNumber(data.totals.seedCount, 0)} semillas`,
        tone: 'tone-amber',
      })}
      ${statCard({
        iconName: 'tray',
        label: 'Bandejas a preparar',
        value: formatNumber(data.totals.selfTrays, 0),
        sub: `${data.self.length} ${pluralize(data.self.length, 'semillero', 'semilleros')}`,
        tone: 'tone-blue',
      })}
      ${statCard({
        iconName: 'sprout',
        label: 'Plantones a producir',
        value: formatNumber(data.totals.selfPlants, 0),
        sub: 'Incluye la pérdida de semillero',
        tone: 'tone-green',
      })}
      ${statCard({
        iconName: 'leaf',
        label: 'Plantones a comprar',
        value: formatNumber(data.totals.boughtPlants, 0),
        sub: `${data.bought.length} ${pluralize(data.bought.length, 'referencia', 'referencias')}`,
        tone: 'tone-terra',
      })}
    </section>
  `;

  const issueCard = data.issues.length === 0 ? '' : `
    <section class="card seed-issue-card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Revisar catálogo</p>
          <h3>Faltan datos para calcular algunas cantidades</h3>
        </div>
      </div>
      <ul class="seed-issue-list">
        ${data.issues.map((issue) => `
          <li>
            ${icon('alert', 14)}
            <span>
              <strong>${esc(issue.cropName)}</strong>: ${issue.reasons.map((reason) => esc(reason)).join(' y ')}${issue.varieties.length ? ` (${issue.varieties.map((name) => esc(name)).join(', ')})` : ''}.
            </span>
          </li>
        `).join('')}
      </ul>
      <p class="hint">Completa esos datos en el <a href="#/catalogo">catálogo de cultivos</a>. Las cantidades afectadas aparecen como «Falta dato».</p>
    </section>
  `;

  const inventory = `
    <div class="seed-inventory-grid">
      ${seedSection({
        eyebrow: 'Semillero',
        title: 'Semilleros reales',
        description: 'Lo que has sembrado en bandejas, con nacimiento y trasplante.',
        count: nursery.length,
        countUnit: ['semillero', 'semilleros'],
        content: nurserySection(nursery, query),
      })}
      ${seedSection({
        eyebrow: 'Inventario',
        title: 'Stock de semillas',
        description: 'Lotes guardados. Se descuentan de las listas de compra de la temporada.',
        count: stockLots.length,
        countUnit: ['lote', 'lotes'],
        content: stockSection(stockLots, state, query),
      })}
    </div>
  `;

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="seeds-search" type="search" data-search="seeds" value="${esc(query)}" placeholder="Buscar cultivo, variedad o familia..." aria-label="Buscar en semillas y plantones" autocomplete="off">
      </label>
      <span class="toolbar-count">${references} ${pluralize(references, 'referencia', 'referencias')}</span>
    </div>
  `;

  const results = data.plantings === 0 ? `
    <section class="empty-state card">
      <div class="empty-icon">${icon('seed', 34)}</div>
      <h3>No hay siembras en la temporada ${season}</h3>
      <p>Las listas de semillas y plantones se generan a partir de las siembras del plan. El stock y los semilleros reales puedes gestionarlos aunque todavía no haya siembras.</p>
      <div class="empty-actions">
        <a class="btn btn-primary" href="#/plan">${icon('sprout', 16)} Ir al plan de cultivos</a>
      </div>
    </section>
  ` : hasResults ? `
    ${seedSection({
      eyebrow: 'Lista 1',
      title: 'Semillas a comprar',
      description: 'Incluye siembras directas y plántulas hechas en casa. La cantidad en gramos es orientativa.',
      count: seeds.length,
      content: seedTable(seeds),
    })}
    ${seedSection({
      eyebrow: 'Lista 2',
      title: 'Plántulas a producir',
      description: 'Semilleros para las plántulas hechas en casa, con la pérdida estimada ya aplicada.',
      count: selfGroups.length,
      content: selfTable(selfGroups),
    })}
    ${seedSection({
      eyebrow: 'Lista 3',
      title: 'Plantones a comprar',
      description: 'Plantas que se compran ya hechas y se plantan directamente en el bancal.',
      count: bought.length,
      content: boughtTable(bought),
    })}
    <p class="catalog-note">${icon('info', 15)} El stock se descuenta de la compra. Cálculo: plantas necesarias × semillas por golpe × (1 + reserva). En semillero, las plantas a iniciar incluyen la pérdida estimada y las bandejas se redondean al alza.</p>
  ` : `
    <section class="empty-state card">
      <div class="empty-icon">${icon('search', 34)}</div>
      <h3>Sin resultados</h3>
      <p>No hay semillas ni plantones que coincidan con «${esc(query)}».</p>
      <div class="empty-actions">
        <button class="btn btn-soft" data-action="clear-seeds-filters">Limpiar búsqueda</button>
      </div>
    </section>
  `;

  return `
    ${pageHead}
    ${toolbar}
    ${stats}
    ${issueCard}
    ${inventory}
    ${results}
  `;
}
