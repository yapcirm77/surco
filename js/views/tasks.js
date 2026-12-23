import { shortWeekdayNames, t, tc } from '../i18n.js';
import { DEFAULT_TASK_MINUTES } from '../constants.js';
import { allTasks, getBed, taskStatus } from '../model.js';
import {
  addDays,
  cropIconContent,
  esc,
  formatDate,
  formatDateTime,
  formatNumber,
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

function defaultTaskMinutes(state, task) {
  const configured = Number(state.taskDefaults?.[task.kind]);
  if (Number.isFinite(configured) && configured >= 0) return configured;
  return DEFAULT_TASK_MINUTES[task.kind] ?? 30;
}

function workloadFor(state, task) {
  const saved = state.taskWorkload?.[task.id];
  const minutes = saved ? Math.max(0, Number(saved.minutes) || 0) : defaultTaskMinutes(state, task);
  const personId = saved?.personId && (state.workers || []).some((worker) => worker.id === saved.personId) ? saved.personId : '';
  return { minutes, personId };
}

function hoursValue(minutes) {
  return String(Math.round((Math.max(0, Number(minutes) || 0) / 60) * 100) / 100);
}

function formatHours(minutes) {
  return `${formatNumber((Math.max(0, Number(minutes) || 0)) / 60, 1)} h`;
}

function renderWorkload(state, all, today, weekStart) {
  const start = startOfWeekISO(weekStart || today);
  const end = addDays(start, 6);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const weekdays = shortWeekdayNames();
  const workers = state.workers || [];
  const weekTasks = all.filter((task) => task.dueDate >= start && task.dueDate <= end);
  const totals = new Map([['', 0], ...workers.map((worker) => [worker.id, 0])]);
  weekTasks.forEach((task) => {
    const workload = workloadFor(state, task);
    const key = totals.has(workload.personId) ? workload.personId : '';
    totals.set(key, (totals.get(key) || 0) + workload.minutes);
  });
  const totalWeek = [...totals.values()].reduce((sum, value) => sum + value, 0);
  const actualMinutes = (state.labor || [])
    .filter((entry) => String(entry.date || '') >= start && String(entry.date || '') <= end)
    .reduce((sum, entry) => sum + Math.max(0, Number(entry.minutes) || 0), 0)
    + (state.harvests || [])
      .filter((entry) => String(entry.date || '') >= start && String(entry.date || '') <= end)
      .reduce((sum, entry) => sum + Math.max(0, Number(entry.workMinutes) || 0), 0);
  const delta = actualMinutes - totalWeek;
  const signedHours = (minutes) => `${minutes > 0 ? '+' : minutes < 0 ? '−' : ''}${formatHours(Math.abs(minutes))}`;
  const forecast = Array.from({ length: 4 }, (_, offset) => {
    const weekStartDate = addDays(start, offset * 7);
    const weekEndDate = addDays(weekStartDate, 6);
    const minutes = all
      .filter((task) => task.dueDate >= weekStartDate && task.dueDate <= weekEndDate && (offset === 0 || !task.done))
      .reduce((sum, task) => sum + workloadFor(state, task).minutes, 0);
    return { start: weekStartDate, end: weekEndDate, minutes };
  });
  const defaults = { ...DEFAULT_TASK_MINUTES, ...(state.taskDefaults || {}) };
  const workerChips = workers.map((worker) => `
    <span class="workload-worker-chip" style="--worker-color:${esc(worker.color || '#4f8a5b')}">
      <span class="workload-worker-dot" aria-hidden="true"></span>${esc(worker.name)}
      <input class="workload-worker-capacity" type="number" data-worker-capacity data-worker-id="${esc(worker.id)}" min="0" max="168" step="0.5" value="${esc(worker.weeklyHours ?? 40)}" title="${esc(t('tasks.workload.capacityAria', { name: worker.name }))}" aria-label="${esc(t('tasks.workload.capacityAria', { name: worker.name }))}">
      <span class="workload-capacity-unit">${esc(t('tasks.workload.perWeekShort'))}</span>
      <button type="button" class="workload-worker-remove" data-action="remove-worker" data-id="${esc(worker.id)}" title="${esc(t('tasks.workload.removeWorkerAria', { name: worker.name }))}" aria-label="${esc(t('tasks.workload.removeWorkerAria', { name: worker.name }))}">×</button>
    </span>
  `).join('');
  const totalChips = workers.map((worker) => {
    const workerMinutes = totals.get(worker.id) || 0;
    const capacity = Number.isFinite(Number(worker.weeklyHours)) ? Math.max(0, Number(worker.weeklyHours)) : 40;
    const overloaded = workerMinutes / 60 > capacity + 0.0001;
    return `<span class="workload-total-chip ${overloaded ? 'is-over' : ''}" style="--worker-color:${esc(worker.color || '#4f8a5b')}" ${overloaded ? `title="${esc(t('tasks.workload.overloadAria', { name: worker.name }))}"` : ''}>${esc(worker.name)} <strong>${esc(formatHours(workerMinutes))}</strong><span class="workload-capacity"> / ${esc(formatNumber(capacity, capacity % 1 ? 1 : 0))} h</span></span>`;
  }).join('');
  const unassigned = totals.get('') || 0;
  return `
    <section class="workload-team card">
      <div class="workload-team-copy">
        <strong>${esc(t('tasks.workload.team'))}</strong>
        <span class="hint">${esc(workers.length ? t('tasks.workload.teamHint') : t('tasks.workload.noWorkersHint'))}</span>
      </div>
      <div class="workload-worker-chips">${workerChips}</div>
      <div class="workload-add-worker">
        <input id="workload-worker-name" type="text" maxlength="40" autocomplete="off" placeholder="${esc(t('tasks.workload.addWorkerPlaceholder'))}" aria-label="${esc(t('tasks.workload.addWorkerPlaceholder'))}">
        <input id="workload-worker-capacity" type="number" min="0" max="168" step="0.5" value="40" title="${esc(t('tasks.workload.defaultCapacityAria'))}" aria-label="${esc(t('tasks.workload.defaultCapacityAria'))}">
        <button type="button" class="btn btn-sm btn-soft" data-action="add-worker">${icon('plus', 14)} ${esc(t('tasks.workload.addWorker'))}</button>
      </div>
      <div class="workload-totals">
        <span class="workload-totals-label">${esc(t('tasks.workload.total'))}</span>
        ${totalChips}
        ${unassigned > 0 ? `<span class="workload-total-chip is-unassigned">${esc(t('tasks.workload.unassigned'))} <strong>${esc(formatHours(unassigned))}</strong></span>` : ''}
        <span class="workload-grand-total">${esc(formatHours(totalWeek))}</span>
      </div>
    </section>
    <div class="workload-insights">
      <section class="workload-compare card">
        <div class="workload-insight-head">
          <strong>${esc(t('tasks.workload.compare.title'))}</strong>
          <span class="hint">${esc(t('tasks.workload.compare.hint'))}</span>
        </div>
        <div class="workload-compare-grid">
          <div><span>${esc(t('tasks.workload.compare.planned'))}</span><strong>${esc(formatHours(totalWeek))}</strong></div>
          <div><span>${esc(t('tasks.workload.compare.actual'))}</span><strong>${esc(formatHours(actualMinutes))}</strong></div>
          <div><span>${esc(t('tasks.workload.compare.delta'))}</span><strong class="${delta > 0 ? 'is-over' : ''}">${esc(signedHours(delta))}</strong></div>
        </div>
      </section>
      <section class="workload-forecast card">
        <div class="workload-insight-head">
          <strong>${esc(t('tasks.workload.forecast.title'))}</strong>
          <span class="hint">${esc(t('tasks.workload.forecast.hint'))}</span>
        </div>
        <div class="workload-forecast-weeks">
          ${forecast.map((week) => `
            <button type="button" class="workload-forecast-week ${week.start === start ? 'is-current' : ''}" data-action="goto-workload-week" data-date="${week.start}">
              <span>${esc(formatDate(week.start))} – ${esc(formatDate(week.end))}</span>
              <strong>${esc(formatHours(week.minutes))}</strong>
            </button>
          `).join('')}
        </div>
      </section>
      <section class="workload-defaults card">
        <div class="workload-insight-head">
          <strong>${esc(t('tasks.workload.defaults.title'))}</strong>
          <span class="hint">${esc(t('tasks.workload.defaults.hint'))}</span>
        </div>
        <div class="workload-defaults-grid">
          ${Object.keys(DEFAULT_TASK_MINUTES).map((kind) => `
            <label class="workload-field">
              <span>${esc(t(`tasks.workload.kinds.${kind}`))}</span>
              <input type="number" data-task-default-kind="${kind}" min="0" max="24" step="0.25" value="${esc(hoursValue(defaults[kind]))}" aria-label="${esc(t(`tasks.workload.kinds.${kind}`))}">
            </label>
          `).join('')}
        </div>
      </section>
    </div>
    <p class="workload-help hint">${esc(t('tasks.workload.dragHint'))}</p>
    <div class="week-board workload-board">
      ${days.map((date) => {
        const dateTasks = weekTasks.filter((task) => task.dueDate === date);
        const dayMinutes = dateTasks.reduce((sum, task) => sum + workloadFor(state, task).minutes, 0);
        const parsed = parseISO(date);
        const isToday = date === today;
        return `
          <section class="week-col workload-day ${isToday ? 'is-today' : ''}" data-workload-date="${date}">
            <header class="week-col-head">
              <span class="week-day">${esc(weekdays[(parsed.getDay() + 6) % 7])}</span>
              <strong class="week-date">${parsed.getDate()}</strong>
              <span class="week-month">${esc(formatDate(date).replace(String(parsed.getDate()), '').trim())}</span>
              <span class="week-count">${esc(formatHours(dayMinutes))} · ${esc(tc('units.task', dateTasks.length))}</span>
            </header>
            <div class="week-col-body">
              ${dateTasks.length === 0 ? `<p class="week-empty">${esc(t('tasks.workload.noTasks'))}</p>` : dateTasks.map((task) => {
                const workload = workloadFor(state, task);
                const status = taskStatus(task, today);
                const iconMarkup = task.auto && task.cropIcon
                  ? `<span class="task-crop-icon" style="--crop-color:${esc(task.cropColor || '#4f8a5b')}">${cropIconContent({ icon: task.cropIcon, iconFile: task.cropIconFile }, 16)}</span>`
                  : `<span class="task-crop-icon type-${status}">${icon('checkSquare', 16)}</span>`;
                return `
                  <article class="workload-task ${status === 'done' ? 'is-done' : ''} ${status === 'overdue' ? 'is-overdue' : ''}" data-workload-task-id="${esc(task.id)}" draggable="${task.done ? 'false' : 'true'}" style="--crop-color:${esc(task.cropColor || '#4f8a5b')}">
                    <div class="workload-task-head">
                      <span class="workload-drag" aria-hidden="true">${icon('grip', 13)}</span>
                      ${iconMarkup}
                      <div class="workload-task-copy">
                        <div class="workload-task-title">${taskTitle(task)}</div>
                        <div class="task-meta">${esc(taskMeta(task, state))}</div>
                      </div>
                    </div>
                    <div class="workload-task-fields">
                      <label class="workload-field">
                        <span>${esc(t('tasks.workload.hours'))}</span>
                        <input type="number" data-workload-minutes data-task-id="${esc(task.id)}" min="0" max="24" step="0.25" value="${esc(hoursValue(workload.minutes))}" aria-label="${esc(t('tasks.workload.hoursAria', { title: task.title }))}">
                      </label>
                      <label class="workload-field">
                        <span>${esc(t('tasks.workload.person'))}</span>
                        <select data-workload-person data-task-id="${esc(task.id)}" aria-label="${esc(t('tasks.workload.personAria', { title: task.title }))}">
                          <option value="">${esc(t('tasks.workload.unassigned'))}</option>
                          ${workers.map((worker) => `<option value="${esc(worker.id)}" ${worker.id === workload.personId ? 'selected' : ''}>${esc(worker.name)}</option>`).join('')}
                        </select>
                      </label>
                    </div>
                    <div class="workload-task-foot">
                      <button class="task-check ${task.done ? 'is-checked' : ''}" role="checkbox" aria-checked="${task.done}" data-action="toggle-task" data-task-id="${esc(task.id)}" aria-label="${esc(task.done ? t('tasks.markPending') : t('tasks.markDone'))}: ${esc(task.title)}"></button>
                      ${postponeButtons(task)}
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
  const view = dateFilter ? 'list' : (['list', 'week', 'workload'].includes(requestedView) ? requestedView : 'list');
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
        <button class="seg-btn ${view === 'workload' ? 'is-active' : ''}" data-action="set-tasks-view" data-view="workload" aria-pressed="${view === 'workload'}">${icon('clock', 16)} ${esc(t('tasks.view.workload'))}</button>
      </div>
      ${view === 'workload' ? '' : `<label class="select-box task-filter-box">
        <select id="task-filter" data-filter="task-filter" aria-label="${esc(t('tasks.filterAria'))}">
          <option value="pending" ${filter === 'pending' ? 'selected' : ''}>${esc(t('tasks.filter.pending'))}</option>
          <option value="today" ${filter === 'today' ? 'selected' : ''}>${esc(t('tasks.filter.today'))}</option>
          <option value="overdue" ${filter === 'overdue' ? 'selected' : ''}>${esc(t('tasks.filter.overdue'))}</option>
          <option value="week" ${filter === 'week' ? 'selected' : ''}>${esc(t('tasks.filter.week'))}</option>
          <option value="all" ${filter === 'all' ? 'selected' : ''}>${esc(t('tasks.filter.all'))}</option>
          <option value="done" ${filter === 'done' ? 'selected' : ''}>${esc(t('tasks.filter.done'))}</option>
        </select>
      </label>`}
      ${['week', 'workload'].includes(view) ? `
        <div class="week-nav">
          <button class="icon-btn" data-action="week-prev" aria-label="${esc(t('tasks.weekPrev'))}">${icon('chevronLeft', 17)}</button>
          <button class="btn btn-sm btn-soft" data-action="week-today">${esc(t('tasks.thisWeek'))}</button>
          <button class="icon-btn" data-action="week-next" aria-label="${esc(t('tasks.weekNext'))}">${icon('chevronRight', 17)}</button>
        </div>
      ` : ''}
      ${view === 'workload' ? '' : `<span class="toolbar-count">${esc(tc('units.pending', pendingCount))}</span>`}
    </div>

    ${view === 'list' ? renderList(state, tasks, today, filter) : view === 'week' ? renderWeek(state, tasks, today, weekStart) : renderWorkload(state, all, today, weekStart)}
  `;
}
