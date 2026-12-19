import { buildSeedPlan, getCrop, getVariety, nurseryReport } from '../model.js';
import { t, tc, tn } from '../i18n.js';
import { cropIconContent, esc, formatDate, formatNumber, icon, normalizeText } from '../utils.js';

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
        <strong>${esc(group.cropName || t('common.crop'))}</strong>
        <span class="table-sub">${esc(group.family || t('catalog.crop.otherFamily'))}</span>
      </div>
    </div>
  `;
}

function typeBadge(group) {
  if (group.direct > 0 && group.self > 0) return `<span class="badge badge-neutral">${esc(t('seeds.badge.directPlusNursery'))}</span>`;
  if (group.self > 0) return `<span class="badge badge-ok">${esc(t('seeds.badge.nursery'))}</span>`;
  return `<span class="badge badge-neutral">${esc(t('seeds.badge.direct'))}</span>`;
}

function emptyBlock(iconName, message) {
  return `<div class="mini-empty">${icon(iconName, 24)}<p>${esc(message)}</p></div>`;
}

function stockSection(lots, state, query) {
  if (lots.length === 0) {
    return `
      <div class="mini-empty">
        ${icon('seed', 24)}
        <p>${esc(query ? t('seeds.stock.noMatch') : t('seeds.stock.noQuery'))}</p>
        ${query ? '' : `<button type="button" class="btn btn-soft btn-sm" data-action="new-seed-stock">${icon('plus', 14)} ${esc(t('seeds.addSeed'))}</button>`}
      </div>
    `;
  }
  const tableRows = lots.map((item) => {
    const crop = getCrop(state, item.cropId);
    const variety = getVariety(state, item.varietyId);
    const unit = item.unit === 'seeds' ? t('seeds.stock.unitSeeds') : 'g';
    const quantity = item.unit === 'seeds'
      ? formatNumber(item.quantity, 0)
      : formatNumber(item.quantity, 2);
    const name = item.label || crop?.name || t('seeds.stock.fallbackSeed');
    return `
      <tr>
        <td>
          <div class="table-crop">
            <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 24)}</span>
            <div>
              <strong>${esc(crop?.name || t('common.crop'))}</strong>
              <span class="table-sub">${esc(variety?.name || crop?.family || t('catalog.crop.otherFamily'))}</span>
            </div>
          </div>
        </td>
        <td>
          <strong>${esc(item.label || t('seeds.stock.noLot'))}</strong>
          ${item.provider ? `<span class="table-sub">${esc(item.provider)}</span>` : ''}
        </td>
        <td class="seed-num"><strong>${quantity} ${unit}</strong></td>
        <td>${item.expiresOn ? formatDate(item.expiresOn, { year: true }) : '<span class="muted">—</span>'}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="icon-btn" data-action="edit-seed-stock" data-id="${esc(item.id)}" title="${esc(t('seeds.stock.edit'))}" aria-label="${esc(t('seeds.stock.editAria', { name }))}">${icon('edit', 15)}</button>
            <button type="button" class="icon-btn danger" data-action="delete-seed-stock" data-id="${esc(item.id)}" title="${esc(t('seeds.stock.delete'))}" aria-label="${esc(t('seeds.stock.deleteAria', { name }))}">${icon('trash', 15)}</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
  const cards = lots.map((item) => {
    const crop = getCrop(state, item.cropId);
    const variety = getVariety(state, item.varietyId);
    const unit = item.unit === 'seeds' ? t('seeds.stock.unitSeeds') : 'g';
    const quantity = item.unit === 'seeds'
      ? formatNumber(item.quantity, 0)
      : formatNumber(item.quantity, 2);
    const name = item.label || crop?.name || t('seeds.stock.fallbackSeed');
    return `
      <article class="seed-stock-card">
        <div class="seed-stock-card-head">
          <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 24)}</span>
          <div class="seed-stock-card-title">
            <strong>${esc(crop?.name || t('common.crop'))}</strong>
            <span class="table-sub">${esc(variety?.name || crop?.family || t('catalog.crop.otherFamily'))}</span>
          </div>
          <div class="row-actions">
            <button type="button" class="icon-btn" data-action="edit-seed-stock" data-id="${esc(item.id)}" title="${esc(t('seeds.stock.edit'))}" aria-label="${esc(t('seeds.stock.editAria', { name }))}">${icon('edit', 15)}</button>
            <button type="button" class="icon-btn danger" data-action="delete-seed-stock" data-id="${esc(item.id)}" title="${esc(t('seeds.stock.delete'))}" aria-label="${esc(t('seeds.stock.deleteAria', { name }))}">${icon('trash', 15)}</button>
          </div>
        </div>
        <div class="seed-stock-card-meta">
          <span><strong>${esc(item.label || t('seeds.stock.noLot'))}</strong></span>
          ${item.provider ? `<span>${esc(item.provider)}</span>` : ''}
          <span><strong>${quantity} ${unit}</strong></span>
          <span>${item.expiresOn ? esc(t('seeds.stock.expires', { date: formatDate(item.expiresOn, { year: true }) })) : esc(t('seeds.stock.noExpiry'))}</span>
        </div>
      </article>
    `;
  }).join('');
  return `
    <div class="table-wrap seed-stock-table-wrap">
      <table class="table seed-stock-table">
        <caption class="sr-only">${esc(t('seeds.stock.caption'))}</caption>
        <thead>
          <tr>
            <th>${esc(t('seeds.stock.crop'))}</th>
            <th>${esc(t('seeds.stock.lot'))}</th>
            <th class="seed-num">${esc(t('seeds.stock.quantity'))}</th>
            <th>${esc(t('seeds.stock.expiresCol'))}</th>
            <th><span class="sr-only">${esc(t('seeds.stock.actions'))}</span></th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>
    </div>
    <div class="seed-stock-cards">${cards}</div>
  `;
}

function nurseryCard(batch) {
  const labels = {
    sown: t('seeds.nursery.status.sown'),
    germinated: t('seeds.nursery.status.germinated'),
    transplanted: t('seeds.nursery.status.transplanted'),
  };
  const tones = { sown: 'badge-neutral', germinated: 'badge-ok', transplanted: 'badge-ok' };
  const cropName = batch.cropName || t('common.crop');
  const status = labels[batch.status] || labels.sown;
  const trays = t('seeds.nursery.trays', {
    trays: tc('seeds.tray', batch.trays),
    cells: formatNumber(batch.trayCells, 0),
  });
  return `
    <article class="nursery-card ${batch.needsTransplant ? 'needs-transplant' : ''}">
      <div class="nursery-head">
        <span class="crop-emoji" style="--crop-color:${esc(batch.cropColor || '#4f8a5b')}">${cropIconContent({ icon: batch.cropIcon, iconFile: batch.cropIconFile }, 24)}</span>
        <div class="nursery-title">
          <strong>${esc(cropName)}</strong>
          <span class="table-sub">${esc(batch.varietyName || t('seeds.nursery.noVariety'))} · ${esc(t('seeds.nursery.season', { season: batch.season }))}</span>
        </div>
        <span class="badge ${tones[batch.status] || 'badge-neutral'}">${esc(status)}</span>
        <div class="row-actions">
          <button type="button" class="icon-btn" data-action="edit-nursery" data-id="${esc(batch.id)}" title="${esc(t('seeds.nursery.edit'))}" aria-label="${esc(t('seeds.nursery.editAria', { crop: cropName }))}">${icon('edit', 15)}</button>
          <button type="button" class="icon-btn danger" data-action="delete-nursery" data-id="${esc(batch.id)}" title="${esc(t('seeds.nursery.delete'))}" aria-label="${esc(t('seeds.nursery.deleteAria', { crop: cropName }))}">${icon('trash', 15)}</button>
        </div>
      </div>
      <div class="nursery-meta">
        <span>${icon('calendar', 14)} ${esc(t('seeds.nursery.sownOn', { date: formatDate(batch.sowDate, { year: true }) }))}</span>
        <span>${icon('tray', 14)} ${esc(trays)}</span>
      </div>
      <div class="nursery-progress">
        <div class="nursery-progress-head">
          <span>${esc(t('seeds.nursery.germinated'))}</span>
          <strong>${formatNumber(batch.germinated, 0)} / ${formatNumber(batch.sownSeeds, 0)} · ${batch.germinationPct} %</strong>
        </div>
        <div class="nursery-bar" role="img" aria-label="${esc(t('seeds.nursery.germinationAria', { pct: batch.germinationPct }))}"><span style="width:${batch.germinationPct}%"></span></div>
      </div>
      <div class="nursery-foot">
        <span>${esc(t('seeds.nursery.transplanted', { count: formatNumber(batch.transplanted, 0) }))}</span>
        <span>${batch.transplantDate
          ? esc(t('seeds.nursery.transplantedOn', { date: formatDate(batch.transplantDate, { year: true }) }))
          : batch.expectedTransplantDate
            ? esc(t('seeds.nursery.expectedTransplant', { date: formatDate(batch.expectedTransplantDate, { year: true }) }))
            : esc(t('seeds.nursery.noTransplantDate'))}</span>
      </div>
      ${batch.needsTransplant ? `<div class="nursery-alert">${icon('alert', 14)} ${esc(t('seeds.nursery.needsTransplant'))}</div>` : ''}
      ${batch.notes ? `<p class="hint nursery-notes">${esc(batch.notes)}</p>` : ''}
    </article>
  `;
}

function nurserySection(batches, query) {
  if (batches.length === 0) {
    return `
      <div class="mini-empty">
        ${icon('tray', 24)}
        <p>${esc(query ? t('seeds.nursery.noMatch') : t('seeds.nursery.noQuery'))}</p>
        ${query ? '' : `<button type="button" class="btn btn-soft btn-sm" data-action="new-nursery">${icon('plus', 14)} ${esc(t('seeds.registerNursery'))}</button>`}
      </div>
    `;
  }
  return `<div class="nursery-grid">${batches.map(nurseryCard).join('')}</div>`;
}

function stockCell(group) {
  if (!group.stockLots) return '<span class="muted">—</span>';
  if (group.stockGramsKnown) {
    const seeds = group.stockSeedsKnown && group.stockSeeds != null
      ? `<span class="table-sub">${formatNumber(group.stockSeeds, 0)} ${esc(tn('seeds.seed', group.stockSeeds))}</span>`
      : '';
    return `<strong>${formatNumber(group.stockGrams, 2)} g</strong>${seeds}`;
  }
  if (group.stockSeedsKnown && group.stockSeeds != null) {
    return `<strong>${formatNumber(group.stockSeeds, 0)} ${esc(tn('seeds.seed', group.stockSeeds))}</strong><span class="table-sub">${esc(t('seeds.stock.noGramEquivalent'))}</span>`;
  }
  return '<span class="muted">—</span>';
}

function purchaseCell(group) {
  if (group.gramsToBuy != null) {
    const subtitle = group.stockCovered
      ? t('seeds.stock.covered')
      : group.stockLots
        ? t('seeds.stock.stockGrams', { grams: formatNumber(group.stockGrams, 2) })
        : t('seeds.stock.noStock');
    return `<strong>${formatNumber(group.gramsToBuy, 2)} g</strong><span class="table-sub">${esc(subtitle)}</span>`;
  }
  if (!group.seedDataComplete) return `<span class="badge badge-warn">${esc(t('seeds.stock.missingData'))}</span>`;
  return `<span class="badge badge-warn">${esc(t('seeds.stock.unconverted'))}</span>`;
}

function seedTable(groups) {
  if (groups.length === 0) {
    return emptyBlock('seed', t('seeds.table.noSeedsToBuy'));
  }
  return `
    <div class="table-wrap seed-table-wrap">
      <table class="table seed-table">
        <caption class="sr-only">${esc(t('seeds.table.seedsCaption'))}</caption>
        <thead>
          <tr>
            <th>${esc(t('seeds.table.crop'))}</th>
            <th>${esc(t('seeds.table.variety'))}</th>
            <th>${esc(t('seeds.table.origin'))}</th>
            <th class="seed-num">${esc(t('seeds.table.seeds'))}</th>
            <th class="seed-num">${esc(t('seeds.table.inStock'))}</th>
            <th class="seed-num">${esc(t('seeds.table.toBuyG'))}</th>
          </tr>
        </thead>
        <tbody>
          ${groups.map((group) => `
            <tr>
              <td>${cropCell(group)}</td>
              <td>${group.varietyName ? esc(group.varietyName) : `<span class="muted">${esc(t('seeds.table.noVariety'))}</span>`}</td>
              <td>
                ${typeBadge(group)}
                <span class="table-sub">${esc(tc('units.planting', group.plantings))}</span>
              </td>
              <td class="seed-num">
                <strong>${formatNumber(group.seedsToBuy, 0)}</strong>
                <span class="table-sub">${esc(t('seeds.table.withReserve'))}</span>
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
    return emptyBlock('tray', t('seeds.table.noSelfToProduce'));
  }
  return `
    <div class="table-wrap seed-table-wrap">
      <table class="table seed-table">
        <caption class="sr-only">${esc(t('seeds.table.selfCaption'))}</caption>
        <thead>
          <tr>
            <th>${esc(t('seeds.table.crop'))}</th>
            <th>${esc(t('seeds.table.variety'))}</th>
            <th class="seed-num">${esc(t('seeds.table.plantsNeeded'))}</th>
            <th class="seed-num">${esc(t('seeds.table.plantsToStart'))}</th>
            <th class="seed-num">${esc(t('seeds.table.trays'))}</th>
            <th class="seed-num">${esc(t('seeds.table.seeds'))}</th>
            <th class="seed-num">${esc(t('seeds.table.toBuy'))}</th>
          </tr>
        </thead>
        <tbody>
          ${groups.map((group) => `
            <tr>
              <td>${cropCell(group)}</td>
              <td>${group.varietyName ? esc(group.varietyName) : `<span class="muted">${esc(t('seeds.table.noVariety'))}</span>`}</td>
              <td class="seed-num"><strong>${formatNumber(group.plantsNeeded, 0)}</strong></td>
              <td class="seed-num">
                <strong>${formatNumber(group.plantsToStart, 0)}</strong>
                <span class="table-sub">${esc(t('seeds.table.loss', { pct: formatNumber(group.nurseryLossPct, 0) }))}</span>
              </td>
              <td class="seed-num">
                ${group.trayDataComplete
                  ? `<strong>${formatNumber(group.traysToStart, 0)}</strong><span class="table-sub">${esc(t('catalog.crop.cells', { count: formatNumber(group.trayCells, 0) }))}</span>`
                  : `<span class="badge badge-warn">${esc(t('seeds.table.missingTray'))}</span>`}
              </td>
              <td class="seed-num">
                <strong>${formatNumber(group.seedsToBuy, 0)}</strong>
                <span class="table-sub">${group.seedDataComplete ? `${formatNumber(group.grams, 2)} g` : esc(t('seeds.table.missingSeedData'))}</span>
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
    return emptyBlock('leaf', t('seeds.table.noSeedlingsToBuy'));
  }
  return `
    <div class="table-wrap seed-table-wrap">
      <table class="table seed-table seed-table-bought">
        <caption class="sr-only">${esc(t('seeds.table.boughtCaption'))}</caption>
        <thead>
          <tr>
            <th>${esc(t('seeds.table.crop'))}</th>
            <th>${esc(t('seeds.table.variety'))}</th>
            <th class="seed-num">${esc(t('seeds.table.seedlingsToBuy'))}</th>
            <th class="seed-num">${esc(t('seeds.table.plantings'))}</th>
          </tr>
        </thead>
        <tbody>
          ${groups.map((group) => `
            <tr>
              <td>${cropCell(group)}</td>
              <td>${group.varietyName ? esc(group.varietyName) : `<span class="muted">${esc(t('seeds.table.noVariety'))}</span>`}</td>
              <td class="seed-num"><strong>${formatNumber(group.plantsToOrder, 0)}</strong></td>
              <td class="seed-num">${formatNumber(group.plantings, 0)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function seedSection({ eyebrow, title, description, countText, content }) {
  return `
    <section class="card seed-section">
      <div class="card-head">
        <div>
          <p class="eyebrow">${eyebrow}</p>
          <h3>${title}</h3>
          <p class="hint seed-section-sub">${description}</p>
        </div>
        <span class="badge badge-neutral">${esc(countText)}</span>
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
        <p class="eyebrow">${esc(t('seeds.eyebrow'))}</p>
        <h2>${esc(t('seeds.title'))}</h2>
        <p class="page-sub">${esc(t('seeds.subtitle', { season }))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-soft" data-action="new-seed-stock">${icon('seed', 16)} ${esc(t('seeds.addSeed'))}</button>
        <button class="btn btn-primary" data-action="new-nursery">${icon('tray', 16)} ${esc(t('seeds.registerNursery'))}</button>
        <button class="btn btn-soft" data-action="print-seeds">${icon('print', 16)} ${esc(t('seeds.print'))}</button>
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
    <section class="stat-grid" aria-label="${esc(t('seeds.stats.aria'))}">
      ${statCard({
        iconName: 'seed',
        label: esc(t('seeds.stats.seedsTitle')),
        value: `${formatNumber(data.totals.seedGramsToBuy, 2)} g`,
        sub: esc(t('seeds.stats.seedsSub', { references: tc('seeds.reference', data.seeds.length), seeds: tc('seeds.seed', data.totals.seedCount) })),
        tone: 'tone-amber',
      })}
      ${statCard({
        iconName: 'tray',
        label: esc(t('seeds.stats.traysTitle')),
        value: formatNumber(data.totals.selfTrays, 0),
        sub: esc(tc('seeds.nursery', data.self.length)),
        tone: 'tone-blue',
      })}
      ${statCard({
        iconName: 'sprout',
        label: esc(t('seeds.stats.plantsTitle')),
        value: formatNumber(data.totals.selfPlants, 0),
        sub: esc(t('seeds.stats.plantsSub')),
        tone: 'tone-green',
      })}
      ${statCard({
        iconName: 'leaf',
        label: esc(t('seeds.stats.boughtTitle')),
        value: formatNumber(data.totals.boughtPlants, 0),
        sub: esc(tc('seeds.reference', data.bought.length)),
        tone: 'tone-terra',
      })}
    </section>
  `;

  const issueReason = (reason) => {
    if (reason === 'falta el tamaño de bandeja') return t('seeds.issue.reason.traySize');
    if (reason === 'faltan semillas por gramo') return t('seeds.issue.reason.seedsPerGram');
    return reason;
  };

  const issueCard = data.issues.length === 0 ? '' : `
    <section class="card seed-issue-card">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('seeds.issue.eyebrow'))}</p>
          <h3>${esc(t('seeds.issue.title'))}</h3>
        </div>
      </div>
      <ul class="seed-issue-list">
        ${data.issues.map((issue) => `
          <li>
            ${icon('alert', 14)}
            <span>
              <strong>${esc(issue.cropName)}</strong>: ${issue.reasons.map((reason) => esc(issueReason(reason))).join(` ${esc(t('seeds.issue.and'))} `)}${issue.varieties.length ? ` (${issue.varieties.map((name) => esc(name)).join(', ')})` : ''}.
            </span>
          </li>
        `).join('')}
      </ul>
      <p class="hint">${esc(t('seeds.issue.hintBefore'))} <a href="#/catalogo">${esc(t('seeds.issue.hintLink'))}</a>${esc(t('seeds.issue.hintAfter'))}</p>
    </section>
  `;

  const inventory = `
    <div class="seed-inventory-grid">
      ${seedSection({
        eyebrow: esc(t('seeds.inventory.nursery.eyebrow')),
        title: esc(t('seeds.inventory.nursery.title')),
        description: esc(t('seeds.inventory.nursery.description')),
        countText: tc('seeds.nursery', nursery.length),
        content: nurserySection(nursery, query),
      })}
      ${seedSection({
        eyebrow: esc(t('seeds.inventory.stock.eyebrow')),
        title: esc(t('seeds.inventory.stock.title')),
        description: esc(t('seeds.inventory.stock.description')),
        countText: tc('seeds.lot', stockLots.length),
        content: stockSection(stockLots, state, query),
      })}
    </div>
  `;

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="seeds-search" type="search" data-search="seeds" value="${esc(query)}" placeholder="${esc(t('seeds.searchPlaceholder'))}" aria-label="${esc(t('seeds.searchAria'))}" autocomplete="off">
      </label>
      <span class="toolbar-count">${esc(tc('seeds.reference', references))}</span>
    </div>
  `;

  const results = data.plantings === 0 ? `
    <section class="empty-state card">
      <div class="empty-icon">${icon('seed', 34)}</div>
      <h3>${esc(t('seeds.empty.noPlantings.title', { season }))}</h3>
      <p>${esc(t('seeds.empty.noPlantings.text'))}</p>
      <div class="empty-actions">
        <a class="btn btn-primary" href="#/plan">${icon('sprout', 16)} ${esc(t('seeds.empty.goPlan'))}</a>
      </div>
    </section>
  ` : hasResults ? `
    ${seedSection({
      eyebrow: esc(t('seeds.section.eyebrow1')),
      title: esc(t('seeds.list.seeds.title')),
      description: esc(t('seeds.list.seeds.description')),
      countText: tc('seeds.reference', seeds.length),
      content: seedTable(seeds),
    })}
    ${seedSection({
      eyebrow: esc(t('seeds.section.eyebrow2')),
      title: esc(t('seeds.list.self.title')),
      description: esc(t('seeds.list.self.description')),
      countText: tc('seeds.reference', selfGroups.length),
      content: selfTable(selfGroups),
    })}
    ${seedSection({
      eyebrow: esc(t('seeds.section.eyebrow3')),
      title: esc(t('seeds.list.bought.title')),
      description: esc(t('seeds.list.bought.description')),
      countText: tc('seeds.reference', bought.length),
      content: boughtTable(bought),
    })}
    <p class="catalog-note">${icon('info', 15)} ${esc(t('seeds.note'))}</p>
  ` : `
    <section class="empty-state card">
      <div class="empty-icon">${icon('search', 34)}</div>
      <h3>${esc(t('seeds.empty.noResults.title'))}</h3>
      <p>${esc(t('seeds.empty.noResults.text', { query }))}</p>
      <div class="empty-actions">
        <button class="btn btn-soft" data-action="clear-seeds-filters">${esc(t('seeds.empty.clear'))}</button>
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
