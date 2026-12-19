import { shortWeekdayNames, t, tc } from '../i18n.js';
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
    meta = t('common.manualTask');
    if (task.recurrence && task.recurrence !== 'none') {
      meta += ` · ${t(`tasks.recurrence.${task.recurrence}`)}`;
    }
  } else {
    const bed = getBed(state, task.bedId);
    const bedName = bed ? bed.name : t('common.noBed');
    meta = task.kind === 'itinerary' && task.itineraryName
      ? `${bedName} · ${task.itineraryName}`
      : bedName;
  }
  if (task.done && task.doneAt) {
    meta += ` · ${t('tasks.doneOn', { date: formatDateTime(task.doneAt) })}`;
  }
  return meta;
}

function postponeButtons(task) {
  if (task.done) return '';
  return `
    <span class="task-postpone-group">
      <button type="button" class="task-postpone" data-action="postpone-task" data-task-id="${esc(task.id)}" data-days="1" title="${esc(t('tasks.postpone.oneDay'))}" aria-label="${esc(t('tasks.postpone.ariaDay', { title: task.title }))}">+1d</button>
      <button type="button" class="task-postpone" data-action="postpone-task" data-task-id="${esc(task.id)}" data-days="7" title="${esc(t('tasks.postpone.oneWeek'))}" aria-label="${esc(t('tasks.postpone.ariaWeek', { title: task.title }))}">+7d</button>
    </span>
  `;
}

function taskBadge(task, today) {
  const status = taskStatus(task, today);
  if (status === 'done') return `<span class="badge badge-ok">${esc(t('tasks.done'))}</span>`;
  if (status === 'overdue') return `<span class="badge badge-danger">${formatRelative(task.dueDate, today)}</span>`;
  if (status === 'today') return `<span class="badge badge-warn">${esc(t('tasks.filter.today'))}</span>`;
  return `<span class="badge badge-neutral">${formatRelative(task.dueDate, today)}</span>`;
}

function taskItem(state, task, today) {
  const status = taskStatus(task, today);
  const iconMarkup = task.auto && task.cropIcon
    ? `<span class="task-crop-icon" style="--crop-color:${esc(task.cropColor || '#4f8a5b')}">${cropIconContent({ icon: task.cropIcon, iconFile: task.cropIconFile }, 16)}</span>`
    : `<span class="task-crop-icon type-${status}">${icon('checkSquare', 17)}</span>`;
  const markLabel = task.done ? t('tasks.markPending') : t('tasks.markDone');
  return `
    <li class="task-item ${status === 'done' ? 'is-done' : ''} ${status === 'overdue' ? 'is-overdue' : ''}">
      <button class="task-check ${task.done ? 'is-checked' : ''}" role="checkbox" aria-checked="${task.done}" data-action="toggle-task" data-task-id="${esc(task.id)}" aria-label="${esc(markLabel)}: ${esc(task.title)}" title="${esc(markLabel)}"></button>
      ${iconMarkup}
      <div class="task-main">
        <div class="task-title">${taskTitle(task)}</div>
        <div class="task-meta">${esc(taskMeta(task, state))}${task.notes ? ` · ${esc(task.notes)}` : ''}</div>
      </div>
      <div class="task-side">
        ${taskBadge(task, today)}
        ${postponeButtons(task)}
        ${task.manual ? `<button class="icon-btn danger task-delete" data-action="delete-task" data-id="${esc(task.id)}" title="${esc(t('tasks.delete'))}" aria-label="${esc(t('tasks.deleteAria', { title: task.title }))}">${icon('trash', 15)}</button>` : ''}
      </div>
    </li>
  `;
}

function groupTasks(tasks, today) {
  const pending = tasks.filter((task) => !task.done);
  const done = tasks.filter((task) => task.done);
  return [
    { key: 'overdue', titleKey: 'tasks.group.overdue', tasks: pending.filter((task) => task.dueDate < today), tone: 'danger' },
    { key: 'today', titleKey: 'tasks.group.today', tasks: pending.filter((task) => task.dueDate === today), tone: 'today' },
    { key: 'week', titleKey: 'tasks.group.week', tasks: pending.filter((task) => task.dueDate > today && task.dueDate <= addDays(today, 7)), tone: '' },
    { key: 'later', titleKey: 'tasks.group.later', tasks: pending.filter((task) => task.dueDate > addDays(today, 7)), tone: '' },
    { key: 'done', titleKey: 'tasks.group.done', tasks: done.sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || ''))), tone: 'done' },
  ];
}

function renderList(state, tasks, today, filter) {
  if (filter === 'done') {
    const done = tasks.filter((task) => task.done);
    return done.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('checkSquare', 34)}</div>
        <h3>${esc(t('tasks.empty.doneTitle'))}</h3>
        <p>${esc(t('tasks.empty.doneText'))}</p>
        <div class="empty-actions"><button class="btn btn-soft" data-action="set-task-filter" data-filter="pending">${esc(t('tasks.empty.viewPending'))}</button></div>
      </section>
    ` : `<div class="task-groups">${done.length ? `
      <section class="task-group">
        <div class="task-group-head"><h3>${esc(t('tasks.group.done'))}</h3><span class="count">${done.length}</span></div>
        <ul class="task-list">${done.map((task) => taskItem(state, task, today)).join('')}</ul>
      </section>` : ''}</div>`;
  }

  const groups = groupTasks(tasks, today).filter((group) => {
    if (group.key === 'done' && filter === 'pending') return false;
    return group.tasks.length > 0;
  });
  if (groups.length === 0) {
    const emptyKeys = {
      overdue: ['tasks.empty.overdueTitle', 'tasks.empty.overdueText'],
      today: ['tasks.empty.todayTitle', 'tasks.empty.todayText'],
      week: ['tasks.empty.weekTitle', 'tasks.empty.weekText'],
      all: ['tasks.empty.allTitle', 'tasks.empty.allText'],
    };
    const [titleKey, textKey] = emptyKeys[filter] || ['tasks.empty.todoTitle', 'tasks.empty.todoText'];
    return `
      <section class="empty-state card">
        <div class="empty-icon">${icon('check', 34)}</div>
        <h3>${esc(t(titleKey))}</h3>
        <p>${esc(t(textKey, { season: state.settings.season }))}</p>
        <div class="empty-actions">
          <button class="btn btn-soft" data-action="set-task-filter" data-filter="all">${esc(t('tasks.empty.viewAll'))}</button>
        </div>
      </section>
    `;
  }
  return `
    <div class="task-groups">
      ${groups.map((group) => `
        <section class="task-group ${group.tone === 'danger' ? 'has-overdue' : ''}">
          <div class="task-group-head">
            <h3>${esc(t(group.titleKey))}</h3>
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
  const weekdays = shortWeekdayNames();
  return `
    <div class="week-board">
      ${days.map((date) => {
        const dateTasks = tasks.filter((task) => task.dueDate === date);
        const parsed = parseISO(date);
        const isToday = date === today;
        return `
          <section class="week-col ${isToday ? 'is-today' : ''}">
            <header class="week-col-head">
              <span class="week-day">${esc(weekdays[(parsed.getDay() + 6) % 7])}</span>
              <strong class="week-date">${parsed.getDate()}</strong>
              <span class="week-month">${esc(formatDate(date).replace(String(parsed.getDate()), '').trim())}</span>
              <span class="week-count">${tc('units.task', dateTasks.length)}</span>
            </header>
            <div class="week-col-body">
              ${dateTasks.length === 0 ? `<p class="week-empty">${esc(t('tasks.week.empty'))}</p>` : dateTasks.map((task) => {
                const status = taskStatus(task, today);
                return `
                  <article class="week-task ${status === 'done' ? 'is-done' : ''} ${status === 'overdue' ? 'is-overdue' : ''}" style="--crop-color:${esc(task.cropColor || '#4f8a5b')}">
                    <div class="week-task-head">
    ${task.auto && task.cropIcon ? `<span class="task-crop-icon">${cropIconContent({ icon: task.cropIcon, iconFile: task.cropIconFile }, 16)}</span>` : `<span class="task-crop-icon">${icon('checkSquare', 16)}</span>`}
                      <div class="week-task-title">${taskTitle(task)}</div>
                    </div>
                    <div class="week-task-meta">${esc(taskMeta(task, state))}</div>
                    <div class="week-task-foot">
                      <button class="task-check ${task.done ? 'is-checked' : ''}" role="checkbox" aria-checked="${task.done}" data-action="toggle-task" data-task-id="${esc(task.id)}" aria-label="${esc(task.done ? t('tasks.markPending') : t('tasks.markDone'))}: ${esc(task.title)}"></button>
                      ${postponeButtons(task)}
                      ${task.manual ? `<button class="icon-btn danger" data-action="delete-task" data-id="${esc(task.id)}" title="${esc(t('tasks.delete'))}" aria-label="${esc(t('tasks.deleteAria', { title: task.title }))}">${icon('trash', 14)}</button>` : ''}
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </section>
        `;
      }).join('')}
    </div>
    <div class="week-range">${esc(t('tasks.week.range', { start: formatDate(start, { year: true }), end: formatDate(end, { year: true }) }))}</div>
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
        <p class="eyebrow">${esc(t('tasks.eyebrow'))}</p>
        <h2>${esc(t('tasks.title'))}</h2>
        <p class="page-sub">${esc(t('tasks.subtitle', { season }))}</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/itinerarios">${icon('timeline', 16)} ${esc(t('tasks.itineraries'))}</a>
        ${pendingCount > 0 ? `<button class="btn btn-soft" data-action="export-tasks-ics">${icon('calendar', 16)} ${esc(t('tasks.export'))}</button>` : ''}
        <button class="btn btn-primary" data-action="new-task" aria-keyshortcuts="Alt+T">${icon('plus', 16)} ${esc(t('tasks.new'))}</button>
      </div>
    </section>

    <div class="toolbar toolbar-tasks">
      <div class="segmented" role="group" aria-label="${esc(t('tasks.view.aria'))}">
        <button class="seg-btn ${view === 'list' ? 'is-active' : ''}" data-action="set-tasks-view" data-view="list" aria-pressed="${view === 'list'}">${icon('list', 16)} ${esc(t('tasks.view.list'))}</button>
        <button class="seg-btn ${view === 'week' ? 'is-active' : ''}" data-action="set-tasks-view" data-view="week" aria-pressed="${view === 'week'}">${icon('week', 16)} ${esc(t('tasks.view.week'))}</button>
      </div>
      <label class="select-box task-filter-box">
        <select id="task-filter" data-filter="task-filter" aria-label="${esc(t('tasks.filterAria'))}">
          <option value="pending" ${filter === 'pending' ? 'selected' : ''}>${esc(t('tasks.filter.pending'))}</option>
          <option value="today" ${filter === 'today' ? 'selected' : ''}>${esc(t('tasks.filter.today'))}</option>
          <option value="overdue" ${filter === 'overdue' ? 'selected' : ''}>${esc(t('tasks.filter.overdue'))}</option>
          <option value="week" ${filter === 'week' ? 'selected' : ''}>${esc(t('tasks.filter.week'))}</option>
          <option value="all" ${filter === 'all' ? 'selected' : ''}>${esc(t('tasks.filter.all'))}</option>
          <option value="done" ${filter === 'done' ? 'selected' : ''}>${esc(t('tasks.filter.done'))}</option>
        </select>
      </label>
      ${view === 'week' ? `
        <div class="week-nav">
          <button class="icon-btn" data-action="week-prev" aria-label="${esc(t('tasks.weekPrev'))}">${icon('chevronLeft', 17)}</button>
          <button class="btn btn-sm btn-soft" data-action="week-today">${esc(t('tasks.thisWeek'))}</button>
          <button class="icon-btn" data-action="week-next" aria-label="${esc(t('tasks.weekNext'))}">${icon('chevronRight', 17)}</button>
        </div>
      ` : ''}
      <span class="toolbar-count">${esc(tc('units.pending', pendingCount))}</span>
    </div>

    ${view === 'list' ? renderList(state, tasks, today, filter) : renderWeek(state, tasks, today, weekStart)}
  `;
}
