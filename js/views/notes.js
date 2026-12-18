import { plantingLabel } from '../model.js';
import {
  esc,
  formatDate,
  icon,
  normalizeText,
  pluralize,
} from '../utils.js';

function noteTarget(state, note) {
  const planting = note.plantingId
    ? state.plantings.find((item) => item.id === note.plantingId)
    : null;
  return {
    planting,
    label: planting ? plantingLabel(state, planting) : (note.plantingLabel || ''),
  };
}

function noteCard(state, note) {
  const target = noteTarget(state, note);
  return `
    <article class="card note-card ${note.photo ? 'has-photo' : ''}">
      ${note.photo ? `
        <button type="button" class="note-photo" data-action="open-note-photo" data-id="${esc(note.id)}" title="Ampliar foto" aria-label="Ampliar foto de ${esc(note.title)}">
          <img src="${esc(note.photo)}" alt="Foto de la nota: ${esc(note.title)}" loading="lazy">
        </button>
      ` : ''}
      <div class="note-content">
        <div class="note-head">
          <div class="note-heading">
            <div class="note-meta">
              <span class="note-date">${icon('calendar', 13)} ${formatDate(note.date, { year: true })}</span>
              <span class="note-target">${icon(target.planting ? 'sprout' : 'notebook', 13)} ${esc(target.label || 'Nota general')}</span>
            </div>
            <h3>${esc(note.title)}</h3>
          </div>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-note" data-id="${esc(note.id)}" title="Editar nota" aria-label="Editar nota ${esc(note.title)}">${icon('edit', 16)}</button>
            <button class="icon-btn danger" data-action="delete-note" data-id="${esc(note.id)}" title="Eliminar nota" aria-label="Eliminar nota ${esc(note.title)}">${icon('trash', 16)}</button>
          </div>
        </div>
        ${note.text ? `<p class="note-text">${esc(note.text)}</p>` : ''}
        ${target.planting ? `<button type="button" class="link-btn note-planting-link" data-action="edit-planting" data-id="${esc(target.planting.id)}">Ver siembra ${icon('arrowRight', 13)}</button>` : ''}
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
        <p class="eyebrow">Fotos y notas fechadas</p>
        <h2>Cuaderno</h2>
        <p class="page-sub">Anota lo que observas en el huerto y adjunta una foto. Las notas se pueden vincular a una siembra o quedar como apuntes generales.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-note">${icon('plus', 16)} Nueva nota</button>
      </div>
    </section>
  `;

  if (allNotes.length === 0) {
    return `
      ${pageHead}
      <section class="empty-state card">
        <div class="empty-icon">${icon('notebook', 34)}</div>
        <h3>El cuaderno está vacío</h3>
        <p>Anota una observación, una incidencia o una tarea hecha, con su fecha y, si quieres, una foto. Las notas quedarán ordenadas de la más reciente a la más antigua.</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-note">${icon('plus', 16)} Nueva nota</button>
        </div>
      </section>
    `;
  }

  const toolbar = `
    <div class="toolbar">
      <label class="search-box">
        ${icon('search', 17)}
        <input id="notes-search" type="search" data-search="notes" value="${esc(query)}" placeholder="Buscar título, texto, siembra o fecha..." aria-label="Buscar en el cuaderno" autocomplete="off">
      </label>
      <label class="select-box">
        <span class="sr-only">Filtrar por foto</span>
        <select data-filter="note-photo" aria-label="Filtrar notas por foto">
          <option value="all" ${photoFilter === 'all' ? 'selected' : ''}>Todas las notas</option>
          <option value="with" ${photoFilter === 'with' ? 'selected' : ''}>Solo con foto</option>
          <option value="without" ${photoFilter === 'without' ? 'selected' : ''}>Solo sin foto</option>
        </select>
      </label>
      <span class="toolbar-count">${allNotes.length} ${pluralize(allNotes.length, 'nota', 'notas')} · ${withPhotoTotal} con foto</span>
    </div>
  `;

  if (notes.length === 0) {
    return `
      ${pageHead}
      ${toolbar}
      <section class="empty-state card">
        <div class="empty-icon">${icon('search', 34)}</div>
        <h3>No hay notas que coincidan</h3>
        <p>Prueba con otra búsqueda o quita el filtro de foto.</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="show-all-notes">Ver todas las notas</button>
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
      <div class="callout-title">Cuaderno local</div>
      <p>Las fotos se comprimen y se guardan en este dispositivo junto con las notas; las copias JSON las incluyen. Si eliminas una siembra, sus notas se conservan como notas históricas. <strong>Vaciar planificación</strong> elimina el cuaderno completo.</p>
    </div>
  `;
}
