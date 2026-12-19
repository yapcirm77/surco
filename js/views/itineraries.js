import {
  itineraryAnchorLabel,
  itineraryOffsetLabel,
  itineraryUsage,
} from '../model.js';
import { t, tc } from '../i18n.js';
import { esc, icon } from '../utils.js';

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
        <button class="icon-btn" data-action="edit-itinerary-task" data-id="${esc(itinerary.id)}" data-task-id="${esc(task.id)}" title="${esc(t('itineraries.taskEdit'))}" aria-label="${esc(t('itineraries.taskEditAria', { title: task.title }))}">${icon('edit', 16)}</button>
        <button class="icon-btn danger" data-action="delete-itinerary-task" data-id="${esc(itinerary.id)}" data-task-id="${esc(task.id)}" title="${esc(t('itineraries.taskDelete'))}" aria-label="${esc(t('itineraries.taskDeleteAria', { title: task.title }))}">${icon('trash', 16)}</button>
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
          <p class="eyebrow">${esc(t('itineraries.card.eyebrow'))}</p>
          <h3>${esc(itinerary.name)}</h3>
          ${itinerary.description ? `<p class="itinerary-description">${esc(itinerary.description)}</p>` : ''}
        </div>
        <div class="itinerary-card-actions">
          <button class="btn btn-sm btn-soft" data-action="apply-itinerary" data-id="${esc(itinerary.id)}" title="${esc(t('itineraries.applyTitle'))}" aria-label="${esc(t('itineraries.applyAria', { name: itinerary.name }))}">${icon('checkSquare', 15)} ${esc(t('itineraries.apply'))}</button>
          <div class="row-actions">
            <button class="icon-btn" data-action="edit-itinerary" data-id="${esc(itinerary.id)}" title="${esc(t('itineraries.edit'))}" aria-label="${esc(t('itineraries.editAria', { name: itinerary.name }))}">${icon('edit', 16)}</button>
            <button class="icon-btn" data-action="duplicate-itinerary" data-id="${esc(itinerary.id)}" title="${esc(t('itineraries.duplicate'))}" aria-label="${esc(t('itineraries.duplicateAria', { name: itinerary.name }))}">${icon('copy', 16)}</button>
            <button class="icon-btn danger" data-action="delete-itinerary" data-id="${esc(itinerary.id)}" title="${esc(t('itineraries.delete'))}" aria-label="${esc(t('itineraries.deleteAria', { name: itinerary.name }))}">${icon('trash', 16)}</button>
          </div>
        </div>
      </div>
      <div class="itinerary-meta">
        <span class="badge badge-neutral">${esc(tc('units.task', tasks.length))}</span>
        <span class="badge badge-neutral">${esc(t('itineraries.usedIn', { plantings: tc('units.planting', usage), season }))}</span>
      </div>
      ${tasks.length === 0
        ? `<div class="mini-empty">${icon('timeline', 24)}<p>${esc(t('itineraries.emptyTasks'))}</p></div>`
        : `<ul class="itinerary-task-list">${tasks.map((task) => taskItem(itinerary, task)).join('')}</ul>`}
      <div class="itinerary-card-foot">
        <button class="btn btn-sm btn-soft" data-action="new-itinerary-task" data-id="${esc(itinerary.id)}">${icon('plus', 15)} ${esc(t('itineraries.addTask'))}</button>
        <span class="hint">${esc(t('itineraries.footHint'))}</span>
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
        <p class="eyebrow">${esc(t('itineraries.eyebrow'))}</p>
        <h2>${esc(t('itineraries.title'))}</h2>
        <p class="page-sub">${esc(t('itineraries.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-itinerary">${icon('plus', 16)} ${esc(t('itineraries.new'))}</button>
      </div>
    </section>

    ${itineraries.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('timeline', 34)}</div>
        <h3>${esc(t('itineraries.empty.title'))}</h3>
        <p>${esc(t('itineraries.empty.text'))}</p>
        <div class="empty-actions">
          <button class="btn btn-primary" data-action="new-itinerary">${icon('plus', 16)} ${esc(t('itineraries.empty.new'))}</button>
        </div>
      </section>
    ` : `
      <div class="itinerary-list">
        ${itineraries.map((itinerary) => itineraryCard(state, itinerary)).join('')}
      </div>
    `}

    <div class="callout info">
      <div class="callout-title">${esc(t('itineraries.help.title'))}</div>
      <p>${esc(t('itineraries.help.text', { season }))}</p>
    </div>
  `;
}
