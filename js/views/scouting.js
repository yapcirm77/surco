import { fruitLabel, fruitSpeciesInfo, getBed, getCrop, getParcel } from '../model.js';
import { t, tc } from '../i18n.js';
import { cropIconContent, esc, formatDate, formatNumber, icon, normalizeText, todayISO } from '../utils.js';
import { getPhoto } from '../photos.js';

const TYPE_ICONS = {
  pest: 'alert',
  disease: 'alert',
  weed: 'leaf',
  beneficial: 'sprout',
  otherObservation: 'search',
};

export const SCOUTING_GUIDES = [
  {
    id: 'aphid',
    type: 'pest',
    aliases: ['pulgon', 'pulgones', 'aphid', 'aphids'],
    defaults: {
      symptoms: ['insects', 'honeydew'],
      parts: ['underside', 'shoots'],
    },
  },
];

export function getScoutingGuide(id) {
  return SCOUTING_GUIDES.find((guide) => guide.id === id) || null;
}

export function findScoutingGuide(name) {
  const normalized = normalizeText(name);
  if (!normalized) return null;
  return SCOUTING_GUIDES.find((guide) => guide.aliases.some((alias) => normalized.includes(normalizeText(alias)))) || null;
}

export function renderScoutingGuide(guideId) {
  const guide = getScoutingGuide(guideId);
  if (!guide) return '';
  const base = `scouting.guides.${guide.id}`;
  const lines = (key) => String(t(`${base}.${key}`)).split('\n').map((line) => line.trim()).filter(Boolean);
  const checklist = lines('checklist');
  const observe = lines('observe');
  const consult = lines('consult');
  return `
    <div class="scouting-guide-quick">
      <div class="scouting-guide-quick-card">
        <span class="scouting-guide-quick-icon">${icon('search', 18)}</span>
        <strong>${esc(t('scouting.guides.look'))}</strong>
        <p>${esc(t(`${base}.look`))}</p>
      </div>
      <div class="scouting-guide-quick-card">
        <span class="scouting-guide-quick-icon">${icon('bug', 18)}</span>
        <strong>${esc(t('scouting.guides.signs'))}</strong>
        <p>${esc(t(`${base}.signs`))}</p>
      </div>
      <div class="scouting-guide-quick-card">
        <span class="scouting-guide-quick-icon">${icon('alert', 18)}</span>
        <strong>${esc(t('scouting.guides.confuse'))}</strong>
        <p>${esc(t(`${base}.confuse`))}</p>
      </div>
    </div>
    <section class="scouting-guide-section">
      <h4>${esc(t('scouting.guides.checklist'))}</h4>
      <ul class="scouting-guide-list is-check">${checklist.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
    </section>
    <div class="scouting-guide-columns">
      <section class="scouting-guide-section">
        <h4>${esc(t('scouting.guides.observe'))}</h4>
        <ul class="scouting-guide-list">${observe.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
      </section>
      <section class="scouting-guide-section">
        <h4>${esc(t('scouting.guides.consult'))}</h4>
        <ul class="scouting-guide-list">${consult.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
      </section>
    </div>
    <div class="scouting-guide-note">
      ${icon('info', 17)}
      <p>${esc(t('scouting.guides.disclaimer'))}</p>
    </div>
  `;
}

function scoutingPhotos(entry) {
  const photos = Array.isArray(entry.photos) ? entry.photos.filter(Boolean) : [];
  if (photos.length) return photos;
  return (Array.isArray(entry.photoIds) ? entry.photoIds : []).map(getPhoto).filter(Boolean);
}

function scoutingCard(state, entry) {
  const crop = entry.cropId ? getCrop(state, entry.cropId) : null;
  const bed = entry.bedId ? getBed(state, entry.bedId) : null;
  const parcel = getParcel(state, entry.parcelId);
  const fruit = entry.fruitId ? (state.fruitTrees || []).find((item) => item.id === entry.fruitId) : null;
  const photos = scoutingPhotos(entry);
  const unidentified = Boolean(entry.unidentified) || !entry.name;
  const title = unidentified ? t('scouting.unidentified') : entry.name;
  const guide = unidentified ? null : findScoutingGuide(entry.name);
  const place = fruit
    ? [`${t('scouting.fruitTarget')} · ${fruitLabel(fruit)}`, parcel?.name].filter(Boolean).join(' · ')
    : [crop?.name, bed?.name || parcel?.name].filter(Boolean).join(' · ');
  const statusClass = entry.status === 'resolved' ? 'badge-ok' : entry.status === 'open' ? 'badge-neutral' : 'badge-warn';
  const reviewOverdue = entry.nextReview && entry.nextReview < todayISO() && entry.status !== 'resolved';
  const reviewLabel = entry.nextReview
    ? t(reviewOverdue ? 'scouting.review.overdue' : 'scouting.review.label', { date: formatDate(entry.nextReview, { year: true }) })
    : t('scouting.review.none');
  const media = photos.length
    ? `<button class="scouting-card-media" type="button" data-action="open-scouting-photos" data-id="${esc(entry.id)}" aria-label="${esc(t('scouting.actions.viewPhotos'))}">
        <img src="${esc(photos[0])}" alt="${esc(t('scouting.form.photoAlt'))}" loading="lazy">
        <span class="scouting-photo-count">${esc(tc('scouting.photos', photos.length))}</span>
      </button>`
    : `<div class="scouting-card-media is-empty">
        <span class="scouting-empty-crop">${fruit ? esc(fruitSpeciesInfo(fruit).icon) : cropIconContent(crop, 40)}</span>
        <span>${esc(fruit ? fruitLabel(fruit) : (crop?.name || t('scouting.noCrop')))}</span>
      </div>`;
  const symptoms = (entry.symptoms || []).slice(0, 3).map((key) => `<span class="scouting-chip">${esc(t(`scouting.symptoms.${key}`))}</span>`).join('');
  const moreSymptoms = (entry.symptoms || []).length > 3 ? `<span class="scouting-chip is-muted">+${(entry.symptoms || []).length - 3}</span>` : '';
  const guideButton = guide
    ? `<button class="btn btn-ghost btn-sm" type="button" data-action="open-scouting-guide" data-guide="${esc(guide.id)}">${icon('book', 14)} ${esc(t('scouting.actions.openGuide'))}</button>`
    : '';
  const completeButton = unidentified
    ? `<button class="btn btn-ghost btn-sm" type="button" data-action="edit-scouting" data-id="${esc(entry.id)}">${esc(t('scouting.actions.complete'))}</button>`
    : `<button class="icon-btn" type="button" data-action="edit-scouting" data-id="${esc(entry.id)}" title="${esc(t('scouting.actions.edit'))}" aria-label="${esc(t('scouting.actions.editAria'))}">${icon('edit', 16)}</button>`;
  return `<article class="scouting-card">
    ${media}
    <div class="scouting-card-body">
      <div class="scouting-card-meta">
        <span class="badge ${statusClass}">${esc(t(`scouting.status.${entry.status}`))}</span>
        <span class="scouting-date">${formatDate(entry.date, { year: true })}</span>
      </div>
      <span class="scouting-card-type">${icon(TYPE_ICONS[entry.type] || 'search', 13)} ${esc(t(`scouting.types.${entry.type}`))}</span>
      <h3>${esc(title)}</h3>
      ${place ? `<p class="scouting-card-place">${esc(place)}</p>` : ''}
      <div class="scouting-card-chips">
        ${symptoms}${moreSymptoms}
        <span class="scouting-chip is-scope">${esc(t(`scouting.severity.${entry.severity}`))}</span>
      </div>
      ${entry.notes ? `<p class="scouting-card-notes">${esc(entry.notes)}</p>` : ''}
      <div class="scouting-card-foot">
        <span class="scouting-review ${reviewOverdue ? 'is-overdue' : ''}">${icon('calendar', 13)} ${esc(reviewLabel)}</span>
        <div class="scouting-card-actions">
          ${completeButton}
          ${guideButton}
          <button class="icon-btn danger" type="button" data-action="delete-scouting" data-id="${esc(entry.id)}" title="${esc(t('scouting.actions.delete'))}" aria-label="${esc(t('scouting.actions.deleteAria'))}">${icon('trash', 16)}</button>
        </div>
      </div>
    </div>
  </article>`;
}

export function renderScouting(state, ui) {
  const all = state.scouting || [];
  const query = normalizeText(ui.scouting?.query || '');
  const parcelId = ui.scouting?.parcelId || 'all';
  const type = ui.scouting?.type || 'all';
  const status = ui.scouting?.status || 'all';
  const filtered = all
    .filter((entry) => parcelId === 'all' || entry.parcelId === parcelId)
    .filter((entry) => type === 'all' || entry.type === type)
    .filter((entry) => status === 'all' || entry.status === status)
    .filter((entry) => {
      if (!query) return true;
      const bed = state.beds.find((item) => item.id === entry.bedId);
      const crop = entry.cropId ? getCrop(state, entry.cropId) : null;
      const fruit = entry.fruitId ? (state.fruitTrees || []).find((item) => item.id === entry.fruitId) : null;
      return normalizeText(`${entry.name} ${entry.notes} ${bed?.name || ''} ${crop?.name || ''} ${fruit ? fruitLabel(fruit) : ''}`).includes(query);
    })
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  const openCount = all.filter((entry) => entry.status !== 'resolved').length;
  const observingCount = all.filter((entry) => entry.status === 'observing').length;
  const treatedCount = all.filter((entry) => entry.status === 'treated').length;
  const resolvedCount = all.filter((entry) => entry.status === 'resolved').length;
  const summary = [
    { label: t('scouting.summary.open'), value: formatNumber(openCount, 0), iconName: 'alert', tone: openCount ? 'tone-amber' : 'tone-green' },
    { label: t('scouting.summary.observing'), value: formatNumber(observingCount, 0), iconName: 'search', tone: observingCount ? 'tone-blue' : 'tone-green' },
    { label: t('scouting.summary.treated'), value: formatNumber(treatedCount, 0), iconName: 'clock', tone: treatedCount ? 'tone-terra' : 'tone-green' },
    { label: t('scouting.summary.resolved'), value: formatNumber(resolvedCount, 0), iconName: 'check', tone: 'tone-green' },
  ];
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('scouting.eyebrow'))}</p>
        <h2>${esc(t('scouting.title'))}</h2>
        <p class="page-sub">${esc(t('scouting.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-ghost" type="button" data-action="open-scouting-guide" data-guide="aphid">${icon('book', 16)} ${esc(t('scouting.guides.example'))}</button>
        <button class="btn btn-primary" type="button" data-action="new-scouting">${icon('plus', 16)} ${esc(t('scouting.new'))}</button>
      </div>
    </section>

    <section class="scouting-learn" aria-labelledby="scouting-guide-title">
      <div class="scouting-section-head">
        <div>
          <p class="eyebrow">${esc(t('scouting.learn.kicker'))}</p>
          <h3 id="scouting-guide-title">${esc(t('scouting.learn.title'))}</h3>
        </div>
        <p class="scouting-section-note">${esc(t('scouting.learn.note'))}</p>
      </div>
      <div class="scouting-learn-grid">
        <article class="scouting-learn-card">
          <span class="scouting-learn-number">01</span>
          <span class="scouting-learn-icon">${icon('bug', 21)}</span>
          <h4>${esc(t('scouting.learn.card1.title'))}</h4>
          <p>${esc(t('scouting.learn.card1.text'))}</p>
          <button class="scouting-text-link" type="button" data-action="open-scouting-guide" data-guide="aphid">${esc(t('scouting.learn.card1.link'))}</button>
        </article>
        <article class="scouting-learn-card is-blue">
          <span class="scouting-learn-number">02</span>
          <span class="scouting-learn-icon">${icon('search', 21)}</span>
          <h4>${esc(t('scouting.learn.card2.title'))}</h4>
          <p>${esc(t('scouting.learn.card2.text'))}</p>
          <span class="scouting-learn-hint">${esc(t('scouting.learn.card2.hint'))}</span>
        </article>
        <article class="scouting-learn-card is-terra">
          <span class="scouting-learn-number">03</span>
          <span class="scouting-learn-icon">${icon('leaf', 21)}</span>
          <h4>${esc(t('scouting.learn.card3.title'))}</h4>
          <p>${esc(t('scouting.learn.card3.text'))}</p>
          <span class="scouting-learn-hint">${esc(t('scouting.learn.card3.hint'))}</span>
        </article>
      </div>
    </section>

    <section class="scouting-start-card">
      <span class="scouting-start-icon">${icon('image', 23)}</span>
      <div>
        <h3>${esc(t('scouting.start.title'))}</h3>
        <p>${esc(t('scouting.start.text'))}</p>
      </div>
      <button class="btn btn-primary" type="button" data-action="new-scouting">${esc(t('scouting.start.cta'))}</button>
    </section>

    ${all.length > 0 ? `
      <div class="stat-grid scouting-stats">
        ${summary.map((item) => `<article class="stat-card ${item.tone}">
          <div class="stat-icon">${icon(item.iconName, 20)}</div>
          <div class="stat-label">${esc(item.label)}</div>
          <div class="stat-value">${esc(item.value)}</div>
        </article>`).join('')}
      </div>
      <div class="toolbar scouting-toolbar">
        <label class="search-box">
          ${icon('search', 17)}
          <input id="scouting-search" type="search" data-search="scouting" value="${esc(ui.scouting?.query || '')}" placeholder="${esc(t('scouting.search.placeholder'))}" aria-label="${esc(t('scouting.search.aria'))}" autocomplete="off">
        </label>
        <label class="select-box">
          <span class="sr-only">${esc(t('scouting.filter.typeAria'))}</span>
          <select data-filter="scouting-type" aria-label="${esc(t('scouting.filter.typeAria'))}">
            <option value="all">${esc(t('scouting.filter.allTypes'))}</option>
            ${['pest', 'disease', 'weed', 'beneficial', 'otherObservation'].map((key) => `<option value="${key}" ${type === key ? 'selected' : ''}>${esc(t(`scouting.types.${key}`))}</option>`).join('')}
          </select>
        </label>
        <label class="select-box">
          <span class="sr-only">${esc(t('scouting.filter.statusAria'))}</span>
          <select data-filter="scouting-status" aria-label="${esc(t('scouting.filter.statusAria'))}">
            <option value="all">${esc(t('scouting.filter.allStatuses'))}</option>
            ${['open', 'observing', 'treated', 'resolved'].map((key) => `<option value="${key}" ${status === key ? 'selected' : ''}>${esc(t(`scouting.status.${key}`))}</option>`).join('')}
          </select>
        </label>
        <label class="select-box">
          <span class="sr-only">${esc(t('scouting.filter.parcelAria'))}</span>
          <select data-filter="scouting-parcel" aria-label="${esc(t('scouting.filter.parcelAria'))}">
            <option value="all">${esc(t('irrigation.filter.allParcels'))}</option>
            ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
          </select>
        </label>
        <span class="toolbar-count">${esc(tc('scouting.count', filtered.length))}</span>
      </div>
      ${filtered.length === 0 ? `
        <section class="empty-state card">
          <div class="empty-icon">${icon('search', 34)}</div>
          <h3>${esc(t('scouting.empty.filteredTitle'))}</h3>
          <p>${esc(t('scouting.empty.filteredText'))}</p>
        </section>
      ` : `
        <div class="scouting-grid">
          ${filtered.map((entry) => scoutingCard(state, entry)).join('')}
        </div>
      `}
    ` : `
      <section class="empty-state card">
        <div class="empty-icon">${icon('bug', 34)}</div>
        <h3>${esc(t('scouting.empty.title'))}</h3>
        <p>${esc(t('scouting.empty.text'))}</p>
        <div class="empty-actions"><button class="btn btn-primary" type="button" data-action="new-scouting">${icon('plus', 16)} ${esc(t('scouting.empty.create'))}</button></div>
      </section>
    `}
  `;
}
