import {
  compareParcelMapPosition,
  fruitLabel,
  fruitSpeciesInfo,
  getFruitProfile,
} from '../model.js';
import { t, tc } from '../i18n.js';
import { esc, formatNumber, icon } from '../utils.js';

function fruitDetails(fruit) {
  const info = fruitSpeciesInfo(fruit);
  const variety = String(fruit.variety || '').trim();
  const speciesVariety = [info.name, variety].filter(Boolean).join(' · ');
  const meta = [];
  if (fruit.spacingM || fruit.rowSpacingM) {
    meta.push(t('fruits.frameShort', {
      plant: fruit.spacingM ? formatNumber(fruit.spacingM, 1) : '—',
      row: fruit.rowSpacingM ? formatNumber(fruit.rowSpacingM, 1) : '—',
    }));
  }
  if (fruit.plantedYear) meta.push(t('fruits.plantedShort', { year: fruit.plantedYear }));
  return { info, speciesVariety, meta };
}

function fruitRowHtml(fruit) {
  const { info, speciesVariety, meta } = fruitDetails(fruit);
  const profile = getFruitProfile(fruit.speciesId);
  const title = fruitLabel(fruit);
  const count = Math.max(0, Number(fruit.count) || 0);
  return `
    <article class="fruit-row" data-fruit-id="${esc(fruit.id)}">
      <span class="fruit-species-icon" style="--fruit-color:${esc(info.color)}" aria-hidden="true">${esc(info.icon)}</span>
      <div class="fruit-row-main">
        <strong class="fruit-row-title">${esc(title)}</strong>
        ${title !== speciesVariety ? `<span class="fruit-row-species">${esc(speciesVariety)}</span>` : ''}
        <span class="fruit-row-meta">
          <span class="fruit-count">${esc(tc('units.tree', count))}</span>
          ${meta.map((item) => `<span>${esc(item)}</span>`).join('')}
        </span>
        ${fruit.notes ? `<p class="fruit-row-notes">${esc(fruit.notes)}</p>` : ''}
        ${profile ? `<button type="button" class="fruit-profile-link" data-action="open-fruit-profile" data-species-id="${esc(profile.id)}" aria-label="${esc(t('catalog.fruit.viewProfileAria', { name: profile.name }))}">${icon('book', 14)} ${esc(t('catalog.fruit.viewProfile'))}</button>` : ''}
      </div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-action="edit-fruit" data-id="${esc(fruit.id)}" title="${esc(t('fruits.edit'))}" aria-label="${esc(t('fruits.editAria', { name: title }))}">${icon('edit', 16)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-fruit" data-id="${esc(fruit.id)}" title="${esc(t('fruits.delete'))}" aria-label="${esc(t('fruits.deleteAria', { name: title }))}">${icon('trash', 16)}</button>
      </div>
    </article>
  `;
}

function groupHtml(parcel, fruits) {
  const parcelName = parcel.name || t('parcels.parcelFallback');
  const totalTrees = fruits.reduce((total, fruit) => total + (Math.max(0, Number(fruit.count)) || 0), 0);
  return `
    <section class="card fruit-parcel-card" data-fruit-parcel="${esc(parcel.id)}">
      <div class="parcel-head">
        <div class="parcel-title">
          <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
          <div>
            <h3>${esc(parcelName)}</h3>
            <p class="muted">${esc(t('fruits.groupMeta', {
              fruits: tc('units.fruit', fruits.length),
              trees: tc('units.tree', totalTrees),
            }))}</p>
          </div>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-fruit" data-parcel-id="${esc(parcel.id)}">${icon('plus', 14)} ${esc(t('fruits.addToParcel'))}</button>
      </div>
      <div class="fruit-list">${fruits.map(fruitRowHtml).join('')}</div>
    </section>
  `;
}

export function renderFruits(state) {
  const parcels = state.parcels.slice().sort(compareParcelMapPosition);
  const fruits = Array.isArray(state.fruitTrees) ? state.fruitTrees : [];
  const totalTrees = fruits.reduce((total, fruit) => total + (Math.max(0, Number(fruit.count)) || 0), 0);
  const speciesKeys = new Set(fruits.map((fruit) => fruitSpeciesInfo(fruit).id === 'custom'
    ? `custom:${fruitSpeciesInfo(fruit).name}`
    : fruitSpeciesInfo(fruit).id));
  const grouped = parcels
    .map((parcel) => ({ parcel, fruits: fruits.filter((fruit) => fruit.parcelId === parcel.id) }))
    .filter((entry) => entry.fruits.length > 0);
  const canAdd = parcels.length > 0;

  const header = `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('fruits.eyebrow'))}</p>
        <h2>${esc(t('fruits.title'))}</h2>
        <p class="page-sub">${esc(t('fruits.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-soft" data-action="open-fruits-map">${icon('tree', 16)} ${esc(t('fruits.viewMap'))}</button>
        ${canAdd ? `<button type="button" class="btn btn-primary" data-action="new-fruit">${icon('plus', 16)} ${esc(t('fruits.new'))}</button>` : ''}
      </div>
    </section>
  `;

  if (!parcels.length) {
    return `${header}
      <section class="empty-state card">
        <div class="empty-icon">${icon('tree', 34)}</div>
        <h3>${esc(t('fruits.noParcelsTitle'))}</h3>
        <p>${esc(t('fruits.noParcelsText'))}</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/parcelas">${icon('layers', 16)} ${esc(t('fruits.noParcelsAction'))}</a>
        </div>
      </section>
    `;
  }

  if (!fruits.length) {
    return `${header}
      <section class="empty-state card">
        <div class="empty-icon">${icon('tree', 34)}</div>
        <h3>${esc(t('fruits.emptyTitle'))}</h3>
        <p>${esc(t('fruits.emptyText'))}</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" data-action="new-fruit">${icon('plus', 16)} ${esc(t('fruits.emptyCreate'))}</button>
        </div>
      </section>
    `;
  }

  return `${header}
    <section class="fruit-stats" aria-label="${esc(t('fruits.statsAria'))}">
      <div class="fruit-stat"><span>${esc(t('fruits.statsRecords'))}</span><strong>${esc(tc('units.fruit', fruits.length))}</strong></div>
      <div class="fruit-stat"><span>${esc(t('fruits.statsTrees'))}</span><strong>${esc(tc('units.tree', totalTrees))}</strong></div>
      <div class="fruit-stat"><span>${esc(t('fruits.statsSpecies'))}</span><strong>${esc(tc('units.species', speciesKeys.size))}</strong></div>
    </section>
    <div class="stack fruit-groups">
      ${grouped.map(({ parcel, fruits: parcelFruits }) => groupHtml(parcel, parcelFruits)).join('')}
    </div>
  `;
}
