import { FAMILY_LIST, familyColor } from '../constants.js';
import { getLocaleTag, t, tc, tn } from '../i18n.js';
import { cropIconContent, esc, formatNumber, icon, normalizeText } from '../utils.js';
import { associationTypeLabel, familyLabel, getCrop, getFruitProfiles, getVariety, sunExposureLabel } from '../model.js';

function fruitCatalogCardHtml(profile) {
  const shownVarieties = profile.varieties.slice(0, 4);
  const extraVarieties = profile.varieties.length - shownVarieties.length;
  return `
    <article class="card fruit-catalog-card" data-fruit-catalog="${esc(profile.id)}">
      <div class="fruit-catalog-head">
        <span class="fruit-species-icon fruit-catalog-icon" style="--fruit-color:${esc(profile.color)}" aria-hidden="true">${esc(profile.icon)}</span>
        <div class="fruit-catalog-title">
          <h3>${esc(profile.name)}</h3>
          <p class="fruit-catalog-taxonomy"><em>${esc(profile.scientificName)}</em> · ${esc(profile.family)}</p>
        </div>
      </div>
      <span class="fruit-catalog-type">${esc(profile.type)}</span>
      <p class="fruit-catalog-summary">${esc(profile.summary)}</p>
      <div class="crop-facts fruit-catalog-facts">
        <span class="fact"><span class="fact-label">${esc(t('catalog.fruit.fact.sun'))}</span><strong>${esc(profile.sunLabel)}</strong></span>
        <span class="fact"><span class="fact-label">${esc(t('catalog.fruit.fact.spacing'))}</span><strong>${esc(profile.spacing)}</strong></span>
        <span class="fact"><span class="fact-label">${esc(t('catalog.fruit.fact.years'))}</span><strong>${esc(profile.years)}</strong></span>
      </div>
      <div class="variety-row fruit-catalog-varieties">
        <span class="variety-title">${esc(t('catalog.varieties'))}</span>
        <div class="variety-chips">
          ${shownVarieties.map((name) => `<span class="variety-chip">${esc(name)}</span>`).join('')}
          ${extraVarieties > 0 ? `<span class="muted small">+${extraVarieties}</span>` : ''}
        </div>
      </div>
      <div class="fruit-catalog-foot">
        <button type="button" class="btn btn-soft btn-sm" data-action="open-fruit-profile" data-species-id="${esc(profile.id)}" aria-label="${esc(t('catalog.fruit.viewProfileAria', { name: profile.name }))}">${icon('book', 15)} ${esc(t('catalog.fruit.viewProfile'))}</button>
      </div>
    </article>
  `;
}

export function renderCatalog(state, ui) {
  const tab = ui.catalog.tab === 'fruits' ? 'fruits' : 'crops';
  const query = ui.catalog.query || '';
  const familyFilter = ui.catalog.family || 'all';
  const families = [...new Set([...FAMILY_LIST, ...state.crops.map((crop) => crop.family).filter(Boolean)])];
  const q = normalizeText(query);
  const crops = state.crops
    .filter((crop) => familyFilter === 'all' || crop.family === familyFilter)
    .map((crop) => getCrop(state, crop.id))
    .filter((crop) => !q || normalizeText(`${crop.name} ${crop.family} ${state.varieties.filter((variety) => variety.cropId === crop.id).map((variety) => getVariety(state, variety.id)?.name || '').join(' ')}`).includes(q))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), getLocaleTag()));

  const cropCards = crops.map((crop) => {
    const varieties = state.varieties.filter((variety) => variety.cropId === crop.id).map((variety) => getVariety(state, variety.id));
    const shownVarieties = varieties.slice(0, 4);
    return `
      <article class="card crop-card">
        <div class="crop-card-head">
        <span class="crop-emoji crop-emoji-lg" style="--crop-color:${esc(crop.color || '#4f8a5b')}">${cropIconContent(crop, 34)}</span>
          <div class="crop-card-title">
            <h3>${esc(crop.name)}</h3>
            <p class="family-line"><span class="family-dot" style="--fc:${familyColor(crop.family)}"></span>${esc(crop.family || t('catalog.crop.otherFamily'))}</p>
          </div>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-crop" data-id="${esc(crop.id)}" title="${esc(t('catalog.crop.edit'))}" aria-label="${esc(t('catalog.crop.editAria', { name: crop.name }))}">${icon('edit', 17)}</button>
            <button class="icon-btn danger" data-action="delete-crop" data-id="${esc(crop.id)}" title="${esc(t('catalog.crop.delete'))}" aria-label="${esc(t('catalog.crop.deleteAria', { name: crop.name }))}">${icon('trash', 17)}</button>
          </div>
        </div>
        <div class="crop-facts">
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.nursery'))}</span><strong>${Number(crop.daysNursery) > 0 ? `${formatNumber(crop.daysNursery, 0)} d` : esc(t('catalog.crop.direct'))}</strong></span>
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.untilHarvest'))}</span><strong>${formatNumber(crop.daysToHarvest, 0)} d</strong></span>
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.harvestDuration'))}</span><strong>${formatNumber(crop.harvestDays, 0)} d</strong></span>
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.spacing'))}</span><strong>${formatNumber(crop.spacingCm, 0)} × ${formatNumber(crop.rowSpacingCm, 0)} cm</strong></span>
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.yield'))}</span><strong>${formatNumber(crop.yieldKgM2, 1)} kg/m²</strong></span>
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.seeds'))}</span><strong>${Number(crop.seedsPerGram) > 0 ? `${formatNumber(crop.seedsPerGram, 1)} / g` : esc(t('catalog.crop.noData'))}</strong></span>
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.tray'))}</span><strong>${Number(crop.trayCells) > 0 ? esc(t('catalog.crop.cells', { count: formatNumber(crop.trayCells, 0) })) : esc(t('catalog.crop.noData'))}</strong></span>
          <span class="fact"><span class="fact-label">${esc(t('catalog.crop.sun'))}</span><strong>${esc(sunExposureLabel(crop.sunNeed))}</strong></span>
        </div>
        ${crop.notes ? `<p class="crop-notes">${esc(crop.notes)}</p>` : ''}
        <div class="variety-row">
          <span class="variety-title">${esc(t('catalog.varieties'))}</span>
          <div class="variety-chips">
            ${shownVarieties.length === 0
              ? `<span class="muted small">${esc(t('catalog.noVarieties'))}</span>`
              : shownVarieties.map((variety) => `<span class="variety-chip">${variety.iconFile ? cropIconContent(variety, 16) : ''}${esc(variety.name)}</span>`).join('') + (varieties.length > 4 ? `<span class="muted small">+${varieties.length - 4}</span>` : '')}
          </div>
          <button class="btn btn-sm btn-soft" data-action="manage-varieties" data-crop-id="${esc(crop.id)}">${esc(t('catalog.manage'))}</button>
        </div>
      </article>
    `;
  }).join('');

  const associationItems = (state.associations || [])
    .map((association) => {
      const cropA = getCrop(state, association.cropA);
      const cropB = getCrop(state, association.cropB);
      if (!cropA || !cropB) return '';
      return `
        <li class="association-item ${association.type === 'bad' ? 'is-bad' : 'is-good'}">
        <span class="association-crops">${cropIconContent(cropA, 16)} ${esc(cropA.name)} <span class="association-join">+</span> ${cropIconContent(cropB, 16)} ${esc(cropB.name)}</span>
          <span class="badge ${association.type === 'bad' ? 'badge-warn' : 'badge-ok'}">${esc(associationTypeLabel(association.type))}</span>
          ${association.notes ? `<span class="table-sub">${esc(association.notes)}</span>` : ''}
          <div class="row-actions">
            <button type="button" class="icon-btn" data-action="edit-association" data-id="${esc(association.id)}" title="${esc(t('catalog.assoc.edit'))}" aria-label="${esc(t('catalog.assoc.editAria', { a: cropA.name, b: cropB.name }))}">${icon('edit', 15)}</button>
            <button type="button" class="icon-btn danger" data-action="delete-association" data-id="${esc(association.id)}" title="${esc(t('catalog.assoc.delete'))}" aria-label="${esc(t('catalog.assoc.deleteAria', { a: cropA.name, b: cropB.name }))}">${icon('trash', 15)}</button>
          </div>
        </li>
      `;
    }).filter(Boolean);
  const associationCount = associationItems.length;
  const associations = associationItems.join('');
  const associationsOpen = Boolean(ui.catalog.associationsOpen);

  const allFruitProfiles = getFruitProfiles();
  const fruitQuery = ui.catalog.fruitQuery || '';
  const fruitQ = normalizeText(fruitQuery);
  const fruitProfiles = allFruitProfiles
    .filter((profile) => !fruitQ || normalizeText([
      profile.name,
      profile.scientificName,
      profile.family,
      profile.type,
      profile.summary,
      profile.varieties.join(' '),
    ].join(' ')).includes(fruitQ))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), getLocaleTag()));
  const fruitCards = fruitProfiles.map(fruitCatalogCardHtml).join('');

  const pageSubtitle = tab === 'fruits'
    ? t('catalog.fruit.subtitle', { species: tc('units.species', allFruitProfiles.length) })
    : t('catalog.subtitle', { crops: tc('units.crop', state.crops.length) });

  const cropPanel = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="catalog-search" type="search" data-search="catalog" value="${esc(query)}" placeholder="${esc(t('catalog.searchPlaceholder'))}" aria-label="${esc(t('catalog.searchAria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('catalog.filterFamilyAria'))}</span>
        <select data-filter="catalog-family" aria-label="${esc(t('catalog.filterFamilyAria'))}">
          <option value="all">${esc(t('catalog.allFamilies'))}</option>
          ${families.map((family) => `<option value="${esc(family)}" ${family === familyFilter ? 'selected' : ''}>${esc(familyLabel(family))}</option>`).join('')}
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('catalog.results', crops.length))}</span>
    </div>

    ${crops.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('book', 34)}</div>
        <h3>${esc(t('catalog.empty.title'))}</h3>
        <p>${esc(t('catalog.empty.text'))}</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-crop">${icon('plus', 16)} ${esc(t('catalog.empty.new'))}</button>
        </div>
      </section>
    ` : `
      <div class="crop-grid">
        ${cropCards}
      </div>
    `}

    <section class="card associations-card">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('catalog.assoc.eyebrow'))}</p>
          <h3>${esc(t('catalog.assoc.title'))}</h3>
          <p class="hint">${esc(t('catalog.assoc.hint'))}</p>
        </div>
        <div class="association-actions">
          <button type="button" class="btn btn-soft btn-sm" data-action="new-association">${icon('plus', 15)} ${esc(t('catalog.assoc.new'))}</button>
          ${associationCount ? `<button type="button" class="btn btn-soft btn-sm association-toggle" data-action="toggle-associations" aria-expanded="${associationsOpen}" aria-controls="association-list">${icon('chevronRight', 14)} ${associationsOpen ? esc(t('catalog.assoc.hide')) : esc(t('catalog.assoc.show', { count: associationCount }))}</button>` : ''}
        </div>
      </div>
      ${associationCount === 0
        ? `<p class="muted">${esc(t('catalog.assoc.empty'))}</p>`
        : associationsOpen
          ? `<ul class="association-list" id="association-list">${associations}</ul>`
          : `<p class="muted association-collapsed">${esc(tn('catalog.assoc.hidden', associationCount, { count: associationCount }))}</p>`}
    </section>

    <p class="catalog-note">${icon('info', 15)} ${esc(t('catalog.note'))}</p>
  `;

  const fruitPanel = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="catalog-fruit-search" type="search" data-search="catalog-fruits" value="${esc(fruitQuery)}" placeholder="${esc(t('catalog.fruit.searchPlaceholder'))}" aria-label="${esc(t('catalog.fruit.searchAria'))}" autocomplete="off">
      </label>
      <span class="toolbar-count">${esc(tc('catalog.fruit.results', fruitProfiles.length))}</span>
    </div>

    ${fruitProfiles.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('tree', 34)}</div>
        <h3>${esc(t('catalog.fruit.emptyTitle'))}</h3>
        <p>${esc(t('catalog.fruit.emptyText'))}</p>
      </section>
    ` : `
      <div class="fruit-catalog-grid">
        ${fruitCards}
      </div>
    `}

    <p class="catalog-note">${icon('info', 15)} ${esc(t('catalog.fruit.note'))}</p>
  `;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('catalog.eyebrow'))}</p>
        <h2>${esc(t('catalog.title'))}</h2>
        <p class="page-sub">${esc(pageSubtitle)}</p>
      </div>
      <div class="page-actions">
        ${tab === 'fruits'
          ? `<a class="btn btn-soft" href="#/frutales">${icon('tree', 16)} ${esc(t('catalog.fruit.mine'))}</a>`
          : `<button class="btn btn-primary" data-action="new-crop">${icon('plus', 16)} ${esc(t('catalog.newCrop'))}</button>`}
      </div>
    </section>

    <div class="catalog-tabs">
      <div class="segmented" role="group" aria-label="${esc(t('catalog.tab.aria'))}">
        <button type="button" class="seg-btn ${tab === 'crops' ? 'is-active' : ''}" data-action="catalog-tab" data-tab="crops" aria-pressed="${tab === 'crops'}">${icon('sprout', 16)} ${esc(t('catalog.tab.crops'))}</button>
        <button type="button" class="seg-btn ${tab === 'fruits' ? 'is-active' : ''}" data-action="catalog-tab" data-tab="fruits" aria-pressed="${tab === 'fruits'}">${icon('tree', 16)} ${esc(t('catalog.tab.fruits'))}</button>
      </div>
    </div>

    ${tab === 'fruits' ? fruitPanel : cropPanel}
  `;
}
