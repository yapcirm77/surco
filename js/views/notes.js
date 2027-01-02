import { t, tc } from '../i18n.js';
import { allTasks, fruitLabel, plantingLabel } from '../model.js';
import {
  esc,
  formatDate,
  icon,
  normalizeText,
} from '../utils.js';

function noteTarget(state, note) {
  const planting = note.plantingId
    ? state.plantings.find((item) => item.id === note.plantingId)
    : null;
  const bed = note.bedId ? state.beds.find((item) => item.id === note.bedId) : null;
  const task = note.taskId ? allTasks(state, state.settings.season).find((item) => item.id === note.taskId) : null;
  const fruit = note.fruitId ? (state.fruitTrees || []).find((item) => item.id === note.fruitId) : null;
  const bedParcel = bed ? state.parcels.find((item) => item.id === bed.parcelId) : null;
  const parts = [];
  if (planting) parts.push(plantingLabel(state, planting));
  if (bed) parts.push(`${bed.name}${bedParcel?.name ? ` · ${bedParcel.name}` : ''}`);
  if (task || note.taskLabel) parts.push(task?.title || note.taskLabel);
  if (fruit) parts.push(t('fruits.linkedName', { name: fruitLabel(fruit) }));
  return {
    planting,
    bed,
    task,
    fruit,
    label: parts.length ? parts.join(' · ') : (note.plantingLabel || ''),
    iconName: planting ? 'sprout' : bed ? 'layers' : (task || note.taskLabel) ? 'checkSquare' : fruit ? 'tree' : 'notebook',
  };
}

function noteCard(state, note) {
  const target = noteTarget(state, note);
  return `
    <article class="card note-card ${note.photo ? 'has-photo' : ''}">
      ${note.photo ? `
        <button type="button" class="note-photo" data-action="open-note-photo" data-id="${esc(note.id)}" title="${esc(t('notes.photoEnlarge'))}" aria-label="${esc(t('notes.photoEnlargeAria', { title: note.title }))}">
          <img src="${esc(note.photo)}" alt="${esc(t('notes.photoAlt', { title: note.title }))}" loading="lazy">
        </button>
      ` : ''}
      <div class="note-content">
        <div class="note-head">
          <div class="note-heading">
            <div class="note-meta">
              <span class="note-date">${icon('calendar', 13)} ${formatDate(note.date, { year: true })}</span>
              <span class="note-target">${icon(target.iconName, 13)} ${esc(target.label || t('notes.general'))}</span>
            </div>
            <h3>${esc(note.title)}</h3>
          </div>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-note" data-id="${esc(note.id)}" title="${esc(t('notes.edit'))}" aria-label="${esc(t('notes.editAria', { title: note.title }))}">${icon('edit', 16)}</button>
            <button class="icon-btn danger" data-action="delete-note" data-id="${esc(note.id)}" title="${esc(t('notes.delete'))}" aria-label="${esc(t('notes.deleteAria', { title: note.title }))}">${icon('trash', 16)}</button>
          </div>
        </div>
        ${note.text ? `<p class="note-text">${esc(note.text)}</p>` : ''}
        ${target.planting ? `<button type="button" class="link-btn note-planting-link" data-action="edit-planting" data-id="${esc(target.planting.id)}">${esc(t('notes.viewPlanting'))} ${icon('arrowRight', 13)}</button>` : ''}
        ${target.fruit ? `<button type="button" class="link-btn note-fruit-link" data-action="open-fruit-history" data-fruit-id="${esc(target.fruit.id)}">${esc(t('notes.viewFruit'))} ${icon('arrowRight', 13)}</button>` : ''}
      </div>
    </article>
  `;
}

export function renderNotes(state, ui) {
  const query = ui.notes?.query || '';
  const photoFilter = ui.notes?.photo || 'all';
  const needle = normalizeText(query);
  const allNotes = (state.notes || [])
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const withPhotoTotal = allNotes.filter((note) => note.photo).length;
  const notes = allNotes.filter((note) => {
    if (photoFilter === 'with' && !note.photo) return false;
    if (photoFilter === 'without' && note.photo) return false;
    if (!needle) return true;
    const target = noteTarget(state, note);
    const haystack = normalizeText([note.title, note.text, target.label, note.date].join(' '));
    return haystack.includes(needle);
  });

  const pageHead = `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('notes.eyebrow'))}</p>
        <h2>${esc(t('notes.title'))}</h2>
        <p class="page-sub">${esc(t('notes.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-note">${icon('plus', 16)} ${esc(t('notes.new'))}</button>
      </div>
    </section>
  `;

  if (allNotes.length === 0) {
    return `
      ${pageHead}
      <section class="empty-state card">
        <div class="empty-icon">${icon('notebook', 34)}</div>
        <h3>${esc(t('notes.empty.title'))}</h3>
        <p>${esc(t('notes.empty.text'))}</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-note">${icon('plus', 16)} ${esc(t('notes.new'))}</button>
        </div>
      </section>
    `;
  }

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="notes-search" type="search" data-search="notes" value="${esc(query)}" placeholder="${esc(t('notes.searchPlaceholder'))}" aria-label="${esc(t('notes.searchAria'))}" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">${esc(t('notes.filterPhotoAria'))}</span>
        <select data-filter="note-photo" aria-label="${esc(t('notes.filterNotesAria'))}">
          <option value="all" ${photoFilter === 'all' ? 'selected' : ''}>${esc(t('notes.filter.all'))}</option>
          <option value="with" ${photoFilter === 'with' ? 'selected' : ''}>${esc(t('notes.filter.with'))}</option>
          <option value="without" ${photoFilter === 'without' ? 'selected' : ''}>${esc(t('notes.filter.without'))}</option>
        </select>
      </label>
      <span class="toolbar-count">${esc(tc('notes.note', allNotes.length))} · ${esc(t('notes.withPhoto', { count: withPhotoTotal }))}</span>
    </div>
  `;

  if (notes.length === 0) {
    return `
      ${pageHead}
      ${toolbar}
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>${esc(t('notes.noResults.title'))}</h3>
        <p>${esc(t('notes.noResults.text'))}</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="show-all-notes">${esc(t('notes.noResults.showAll'))}</button>
        </div>
      </section>
    `;
  }

  return `
    ${pageHead}
    ${toolbar}
    <div class="note-list">
      ${notes.map((note) => noteCard(state, note)).join('')}
    </div>
    <div class="callout info">
      <div class="callout-title">${esc(t('notes.callout.title'))}</div>
      <p>${esc(t('notes.callout.textBefore'))} <strong>${esc(t('notes.callout.clearStrong'))}</strong>${esc(t('notes.callout.textAfter'))}</p>
    </div>
  `;
}
