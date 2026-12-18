import {
  itineraryAnchorLabel,
  itineraryOffsetLabel,
  itineraryUsage,
} from '../model.js';
import { esc, icon, pluralize } from '../utils.js';

function taskItem(itinerary, task) {
  return `
    <li class="itinerary-task">
      <span class="itinerary-task-marker">${icon('timeline', 16)}</span>
      <div class="itinerary-task-body">
        <strong>${esc(task.title)}</strong>
        <div class="itinerary-task-meta">${esc(itineraryOffsetLabel(task.offsetDays))} · ${esc(itineraryAnchorLabel(task.anchor))}</div>
        ${task.notes ? `<p class="itinerary-task-notes">${esc(task.notes)}</p>` : ''}
      </div>
      <div class="row-actions">
        <button class="icon-btn" data-action="edit-itinerary-task" data-id="${esc(itinerary.id)}" data-task-id="${esc(task.id)}" title="Editar tarea" aria-label="Editar tarea ${esc(task.title)}">${icon('edit', 16)}</button>
        <button class="icon-btn danger" data-action="delete-itinerary-task" data-id="${esc(itinerary.id)}" data-task-id="${esc(task.id)}" title="Eliminar tarea" aria-label="Eliminar tarea ${esc(task.title)}">${icon('trash', 16)}</button>
      </div>
    </li>
  `;
}

function itineraryCard(state, itinerary) {
  const season = state.settings.season;
  const tasks = itinerary.tasks || [];
  const usage = itineraryUsage(state, itinerary.id, season);
  return `
    <section class="card itinerary-card">
      <div class="itinerary-card-head">
        <div class="itinerary-card-title">
          <p class="eyebrow">Itinerario</p>
          <h3>${esc(itinerary.name)}</h3>
          ${itinerary.description ? `<p class="itinerary-description">${esc(itinerary.description)}</p>` : ''}
        </div>
        <div class="itinerary-card-actions">
          <button class="btn btn-sm btn-soft" data-action="apply-itinerary" data-id="${esc(itinerary.id)}" title="Aplicar a siembras" aria-label="Aplicar itinerario ${esc(itinerary.name)} a siembras">${icon('checkSquare', 15)} Aplicar</button>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-itinerary" data-id="${esc(itinerary.id)}" title="Editar itinerario" aria-label="Editar itinerario ${esc(itinerary.name)}">${icon('edit', 16)}</button>
            <button class="icon-btn" data-action="duplicate-itinerary" data-id="${esc(itinerary.id)}" title="Duplicar itinerario" aria-label="Duplicar itinerario ${esc(itinerary.name)}">${icon('copy', 16)}</button>
            <button class="icon-btn danger" data-action="delete-itinerary" data-id="${esc(itinerary.id)}" title="Eliminar itinerario" aria-label="Eliminar itinerario ${esc(itinerary.name)}">${icon('trash', 16)}</button>
          </div>
        </div>
      </div>
      <div class="itinerary-meta">
        <span class="badge badge-neutral">${tasks.length} ${pluralize(tasks.length, 'tarea', 'tareas')}</span>
        <span class="badge badge-neutral">${usage} ${pluralize(usage, 'siembra', 'siembras')} en ${esc(season)}</span>
      </div>
      ${tasks.length === 0
        ? `<div class="mini-empty">${icon('timeline', 24)}<p>Este itinerario aún no tiene tareas. Añade la primera para definir su rutina.</p></div>`
        : `<ul class="itinerary-task-list">${tasks.map((task) => taskItem(itinerary, task)).join('')}</ul>`}
      <div class="itinerary-card-foot">
        <button class="btn btn-sm btn-soft" data-action="new-itinerary-task" data-id="${esc(itinerary.id)}">${icon('plus', 15)} Añadir tarea</button>
        <span class="hint">Las fechas se calculan al aplicar el itinerario a cada siembra.</span>
      </div>
    </section>
  `;
}

export function renderItineraries(state) {
  const itineraries = state.itineraries || [];
  const season = state.settings.season;
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Tareas personalizadas</p>
        <h2>Itinerarios</h2>
        <p class="page-sub">Agrupa tareas en plantillas y aplícalas a una o varias siembras. Cada tarea toma su fecha de un hito de la siembra, con un desplazamiento de días antes o después.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-itinerary">${icon('plus', 16)} Nuevo itinerario</button>
      </div>
    </section>

    ${itineraries.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('timeline', 34)}</div>
        <h3>Crea tu primer itinerario</h3>
        <p>Un itinerario es una plantilla de tareas. Por ejemplo: preparar tutores una semana antes de la plantación, revisar el riego a los 7 días o podar chupones a los 30 días.</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-itinerary">${icon('plus', 16)} Nuevo itinerario</button>
        </div>
      </section>
    ` : `
      <div class="itinerary-list">
        ${itineraries.map((itinerary) => itineraryCard(state, itinerary)).join('')}
      </div>
    `}

    <div class="callout info">
      <div class="callout-title">Cómo funcionan los itinerarios</div>
      <p>Las tareas de un itinerario no están asociadas a un cultivo concreto: se aplican a las siembras que tú elijas. Las fechas se recalculan automáticamente si cambian la fecha de siembra o los días de semillero, cosecha o duración. Si una siembra no tiene el hito elegido, esa tarea se omite para ella. En la temporada activa, ${esc(season)}, la vista de Tareas y el calendario muestran las tareas generadas.</p>
    </div>
  `;
}
