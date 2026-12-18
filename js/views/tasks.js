import { TASK_RECURRENCE_LABELS, WEEKDAYS_SHORT } from '../constants.js';
import { allTasks, getBed, taskStatus } from '../model.js';
import {
  addDays,
  cropIconContent,
  esc,
  formatDate,
  formatDateTime,
  formatRelative,
  icon,
  parseISO,
  pluralize,
  startOfWeekISO,
  todayISO,
} from '../utils.js';

function taskTitle(task) {
  if (task.auto && task.plantingId) {
    return `<button class="link-btn task-title-btn" data-action="edit-planting" data-id="${esc(task.plantingId)}">${esc(task.title)}</button>`;
  }
  if (task.manual) {
    return `<button class="link-btn task-title-btn" data-action="edit-task" data-id="${esc(task.id)}">${esc(task.title)}</button>`;
  }
  return `<span class="task-title-text">${esc(task.title)}</span>`;
}

function taskMeta(task, state) {
  let meta;
  if (!task.auto) {
    meta = 'Tarea manual';
    if (task.recurrence && task.recurrence !== 'none') {
      meta += ` · ${TASK_RECURRENCE_LABELS[task.recurrence] || task.recurrence}`;
    }
  } else {
    const bed = getBed(state, task.bedId);
    const bedName = bed ? bed.name : 'Sin bancal';
    meta = task.kind === 'itinerary' && task.itineraryName
      ? `${bedName} · ${task.itineraryName}`
      : bedName;
  }
  if (task.done && task.doneAt) {
    meta += ` · Hecha el ${formatDateTime(task.doneAt)}`;
  }
  return meta;
}

function postponeButtons(task) {
  if (task.done) return '';
  const title = esc(task.title);
  return `
    <span class="task-postpone-group">
      <button type="button" class="task-postpone" data-action="postpone-task" data-task-id="${esc(task.id)}" data-days="1" title="Posponer 1 día" aria-label="Posponer ${title} 1 día">+1d</button>
      <button type="button" class="task-postpone" data-action="postpone-task" data-task-id="${esc(task.id)}" data-days="7" title="Posponer 1 semana" aria-label="Posponer ${title} 1 semana">+7d</button>
    </span>
  `;
}

function taskBadge(task, today) {
  const status = taskStatus(task, today);
  if (status === 'done') return '<span class="badge badge-ok">Hecha</span>';
  if (status === 'overdue') return `<span class="badge badge-danger">${formatRelative(task.dueDate, today)}</span>`;
  if (status === 'today') return '<span class="badge badge-warn">Hoy</span>';
  return `<span class="badge badge-neutral">${formatRelative(task.dueDate, today)}</span>`;
}

function taskItem(state, task, today) {
  const status = taskStatus(task, today);
  const iconMarkup = task.auto && task.cropIcon
    ? `<span class="task-crop-icon" style="--crop-color:${esc(task.cropColor || '#4f8a5b')}">${cropIconContent({ icon: task.cropIcon, iconFile: task.cropIconFile }, 16)}</span>`
    : `<span class="task-crop-icon type-${status}">${icon('checkSquare', 17)}</span>`;
  return `
    <li class="task-item ${status === 'done' ? 'is-done' : ''} ${status === 'overdue' ? 'is-overdue' : ''}">
      <button class="task-check ${task.done ? 'is-checked' : ''}" role="checkbox" aria-checked="${task.done}" data-action="toggle-task" data-task-id="${esc(task.id)}" aria-label="${task.done ? 'Marcar como pendiente' : 'Marcar como hecha'}: ${esc(task.title)}" title="${task.done ? 'Marcar como pendiente' : 'Marcar como hecha'}"></button>
      ${iconMarkup}
      <div class="task-main">
        <div class="task-title">${taskTitle(task)}</div>
        <div class="task-meta">${esc(taskMeta(task, state))}${task.notes ? ` · ${esc(task.notes)}` : ''}</div>
      </div>
      <div class="task-side">
        ${taskBadge(task, today)}
        ${postponeButtons(task)}
        ${task.manual ? `<button class="icon-btn danger task-delete" data-action="delete-task" data-id="${esc(task.id)}" title="Eliminar tarea" aria-label="Eliminar tarea ${esc(task.title)}">${icon('trash', 15)}</button>` : ''}
      </div>
    </li>
  `;
}

function groupTasks(tasks, today) {
  const pending = tasks.filter((task) => !task.done);
  const done = tasks.filter((task) => task.done);
  return [
    { key: 'overdue', title: 'Vencidas', tasks: pending.filter((task) => task.dueDate < today), tone: 'danger' },
    { key: 'today', title: 'Hoy', tasks: pending.filter((task) => task.dueDate === today), tone: 'today' },
    { key: 'week', title: 'Próximos 7 días', tasks: pending.filter((task) => task.dueDate > today && task.dueDate <= addDays(today, 7)), tone: '' },
    { key: 'later', title: 'Más adelante', tasks: pending.filter((task) => task.dueDate > addDays(today, 7)), tone: '' },
    { key: 'done', title: 'Completadas', tasks: done.sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || ''))), tone: 'done' },
  ];
}

function renderList(state, tasks, today, filter) {
  if (filter === 'done') {
    const done = tasks.filter((task) => task.done);
    return done.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('checkSquare', 34)}</div>
        <h3>Todavía no hay tareas completadas</h3>
        <p>Cuando marques una tarea como hecha aparecerá aquí.</p>
        <div class="empty-actions"><button class="btn btn-soft" data-action="set-task-filter" data-filter="pending">Ver pendientes</button></div>
      </section>
    ` : `<div class="task-groups">${done.length ? `
      <section class="task-group">
        <div class="task-group-head"><h3>Completadas</h3><span class="count">${done.length}</span></div>
        <ul class="task-list">${done.map((task) => taskItem(state, task, today)).join('')}</ul>
      </section>` : ''}</div>`;
  }

  const groups = groupTasks(tasks, today).filter((group) => {
    if (group.key === 'done' && filter === 'pending') return false;
    return group.tasks.length > 0;
  });
  if (groups.length === 0) {
    const emptyTitles = {
      overdue: ['No hay tareas vencidas', 'No tienes tareas pendientes con fecha anterior a hoy.'],
      today: ['No hay tareas para hoy', 'Hoy no tienes tareas pendientes.'],
      week: ['Sin tareas en los próximos 7 días', 'No hay tareas pendientes entre mañana y los próximos 7 días.'],
      all: ['No hay tareas', 'Todavía no hay tareas en esta temporada.'],
    };
    const [title, text] = emptyTitles[filter] || [
      'Todo al día',
      `No hay tareas pendientes en la temporada ${state.settings.season}. Las tareas nuevas se generan al planificar siembras.`,
    ];
    return `
      <section class="empty-state card">
        <div class="empty-icon">${icon('check', 34)}</div>
        <h3>${title}</h3>
        <p>${text}</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="set-task-filter" data-filter="all">Ver todas</button>
        </div>
      </section>
    `;
  }
  return `
    <div class="task-groups">
      ${groups.map((group) => `
        <section class="task-group ${group.tone === 'danger' ? 'has-overdue' : ''}">
          <div class="task-group-head">
            <h3>${group.title}</h3>
            <span class="count">${group.tasks.length}</span>
          </div>
          <ul class="task-list">
            ${group.tasks
              .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
              .map((task) => taskItem(state, task, today))
              .join('')}
          </ul>
        </section>
      `).join('')}
    </div>
  `;
}

function renderWeek(state, tasks, today, weekStart) {
  const start = startOfWeekISO(weekStart || today);
  const end = addDays(start, 6);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  return `
    <div class="week-board">
      ${days.map((date) => {
        const dateTasks = tasks.filter((task) => task.dueDate === date);
        const parsed = parseISO(date);
        const isToday = date === today;
        return `
          <section class="week-col ${isToday ? 'is-today' : ''}">
            <header class="week-col-head">
              <span class="week-day">${WEEKDAYS_SHORT[(parsed.getDay() + 6) % 7]}</span>
              <strong class="week-date">${parsed.getDate()}</strong>
              <span class="week-month">${formatDate(date).replace(String(parsed.getDate()), '').trim()}</span>
              <span class="week-count">${dateTasks.length} ${pluralize(dateTasks.length, 'tarea', 'tareas')}</span>
            </header>
            <div class="week-col-body">
              ${dateTasks.length === 0 ? '<p class="week-empty">Sin tareas</p>' : dateTasks.map((task) => {
                const status = taskStatus(task, today);
                return `
                  <article class="week-task ${status === 'done' ? 'is-done' : ''} ${status === 'overdue' ? 'is-overdue' : ''}" style="--crop-color:${esc(task.cropColor || '#4f8a5b')}">
                    <div class="week-task-head">
    ${task.auto && task.cropIcon ? `<span class="task-crop-icon">${cropIconContent({ icon: task.cropIcon, iconFile: task.cropIconFile }, 16)}</span>` : `<span class="task-crop-icon">${icon('checkSquare', 16)}</span>`}
                      <div class="week-task-title">${taskTitle(task)}</div>
                    </div>
                    <div class="week-task-meta">${esc(taskMeta(task, state))}</div>
                    <div class="week-task-foot">
                      <button class="task-check ${task.done ? 'is-checked' : ''}" role="checkbox" aria-checked="${task.done}" data-action="toggle-task" data-task-id="${esc(task.id)}" aria-label="${task.done ? 'Marcar como pendiente' : 'Marcar como hecha'}: ${esc(task.title)}"></button>
                      ${postponeButtons(task)}
                      ${task.manual ? `<button class="icon-btn danger" data-action="delete-task" data-id="${esc(task.id)}" title="Eliminar tarea" aria-label="Eliminar tarea ${esc(task.title)}">${icon('trash', 14)}</button>` : ''}
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </section>
        `;
      }).join('')}
    </div>
    <div class="week-range">Semana del ${formatDate(start, { year: true })} al ${formatDate(end, { year: true })}</div>
  `;
}

export function renderTasks(state, ui) {
  const season = state.settings.season;
  const today = todayISO();
  const requestedView = ui.tasks.view || 'list';
  const filter = ui.tasks.filter || 'pending';
  const dateFilter = ['today', 'overdue', 'week'].includes(filter);
  const view = dateFilter ? 'list' : requestedView;
  const weekStart = ui.tasks.weekStart || startOfWeekISO(today);
  const all = allTasks(state, season);
  const tasks = all.filter((task) => {
    if (filter === 'pending') return !task.done;
    if (filter === 'done') return task.done;
    if (filter === 'today') return !task.done && task.dueDate === today;
    if (filter === 'overdue') return !task.done && task.dueDate < today;
    if (filter === 'week') return !task.done && task.dueDate > today && task.dueDate <= addDays(today, 7);
    return true;
  });
  const pendingCount = all.filter((task) => !task.done).length;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Rutina</p>
        <h2>Tareas</h2>
        <p class="page-sub">Lo que hay que hacer en la temporada ${season}. Las tareas de siembra, trasplante, plantación, cosecha y de itinerarios se generan automáticamente; las manuales se pueden repetir, posponer y exportar a tu calendario.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/itinerarios">${icon('timeline', 16)} Itinerarios</a>
        ${pendingCount > 0 ? `<button class="btn btn-soft" data-action="export-tasks-ics">${icon('calendar', 16)} Exportar .ics</button>` : ''}
        <button class="btn btn-primary" data-action="new-task" aria-keyshortcuts="Alt+T">${icon('plus', 16)} Nueva tarea</button>
      </div>
    </section>

    <div class="toolbar toolbar-tasks">
      <div class="segmented" role="group" aria-label="Vista de tareas">
        <button class="seg-btn ${view === 'list' ? 'is-active' : ''}" data-action="set-tasks-view" data-view="list" aria-pressed="${view === 'list'}">${icon('list', 16)} Lista</button>
        <button class="seg-btn ${view === 'week' ? 'is-active' : ''}" data-action="set-tasks-view" data-view="week" aria-pressed="${view === 'week'}">${icon('week', 16)} Semana</button>
      </div>
      <label class="select-box task-filter-box">
        <select id="task-filter" data-filter="task-filter" aria-label="Filtrar tareas">
          <option value="pending" ${filter === 'pending' ? 'selected' : ''}>Pendientes</option>
          <option value="today" ${filter === 'today' ? 'selected' : ''}>Hoy</option>
          <option value="overdue" ${filter === 'overdue' ? 'selected' : ''}>Atrasadas</option>
          <option value="week" ${filter === 'week' ? 'selected' : ''}>Próximos 7 días</option>
          <option value="all" ${filter === 'all' ? 'selected' : ''}>Todas</option>
          <option value="done" ${filter === 'done' ? 'selected' : ''}>Hechas</option>
        </select>
      </label>
      ${view === 'week' ? `
        <div class="week-nav">
          <button class="icon-btn" data-action="week-prev" aria-label="Semana anterior">${icon('chevronLeft', 17)}</button>
          <button class="btn btn-sm btn-soft" data-action="week-today">Esta semana</button>
          <button class="icon-btn" data-action="week-next" aria-label="Semana siguiente">${icon('chevronRight', 17)}</button>
        </div>
      ` : ''}
      <span class="toolbar-count">${pendingCount} ${pluralize(pendingCount, 'pendiente', 'pendientes')}</span>
    </div>

    ${view === 'list' ? renderList(state, tasks, today, filter) : renderWeek(state, tasks, today, weekStart)}
  `;
}
