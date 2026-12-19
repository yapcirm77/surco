import {
  APP_NAME,
  APP_VERSION,
  ASSOCIATION_TYPES,
  BED_COVER_KINDS,
  COST_CATEGORIES,
  FAMILY_LIST,
  GREEN_MANURE_SPECIES,
  HARVEST_QUALITIES,
  HARVEST_UNITS,
  ITINERARY_ANCHORS,
  NOTE_PHOTO_MAX_CHARS,
  NOTE_PHOTO_MAX_SIDE,
  SEED_STOCK_UNITS,
  START_TYPE_LABELS,
  START_TYPES,
  SUN_EXPOSURES,
  TASK_RECURRENCES,
} from './constants.js';
import * as actions from './actions.js';
import {
  backupStorageAvailable,
  clearBackups,
  deleteBackup,
  getBackup,
  listBackups,
  markManualExport,
  requestPersistentStorage,
  storageStatus,
} from './backups.js';
import {
  clearSyncConfig,
  downloadSnapshot,
  downloadSnapshotWithMeta,
  readSyncConfig,
  saveSyncConfig,
  syncConfigured,
  uploadSnapshot,
} from './sync.js';
import {
  fetchOpenMeteoClimate,
  geocodePlace,
  normalizeClimate,
  parseMonthDay,
  plantingClimateAdvice,
  refreshClimateForecast,
} from './climate.js';
import {
  HUERTO_MERCADILLO_BRIDGE_KEY,
  readHuertoMercadilloBridge,
} from './sales.js';
import {
  allTasks,
  associationAdvice,
  associationTypeLabel,
  bedCoverKindLabel,
  bedCoverOverlap,
  bedCoversForSeason,
  computeDates,
  eventsBetween,
  getBed,
  getCrop,
  getItinerary,
  getParcel,
  getStartType,
  getVariety,
  harvestUnitLabel,
  harvestsOnDate,
  plantingHarvestTotals,
  plantingLabel,
  plantingMetrics,
  rotationConflict,
  seasonPlantings,
  seedNeeds,
  sunCompatibility,
  sunExposureLabel,
  suggestRows,
} from './model.js';
import { getState, hadStoredState, hydratePhotos, subscribe } from './store.js';
import { initI18n, setLocale, t, tn } from './i18n.js';
import {
  addDays,
  bedNameSequence,
  cropIconContent,
  downloadFile,
  esc,
  formatDate,
  formatBytes,
  formatDateTime,
  formatLongDate,
  formatMonthYear,
  formatMinutes,
  formatMoney,
  formatNumber,
  icon,
  isoFromDate,
  isStandalone,
  normalizeText,
  parseISO,
  pluralize,
  safeColor,
  startOfWeekISO,
  todayISO,
  toNum,
} from './utils.js';
import { renderDashboard } from './views/dashboard.js';
import { renderParcels } from './views/parcels.js';
import { renderMap } from './views/map.js';
import { renderCatalog } from './views/catalog.js';
import { renderPlan } from './views/plan.js';
import { renderCalendar } from './views/calendar.js';
import { renderRotations } from './views/rotations.js';
import { renderSeeds } from './views/seeds.js';
import { renderHarvests } from './views/harvests.js';
import { renderSales } from './views/sales.js';
import { renderCosts } from './views/costs.js';
import { renderItineraries } from './views/itineraries.js';
import { renderNotes } from './views/notes.js';
import { renderTasks } from './views/tasks.js';
import { renderSettings } from './views/settings.js';
import { renderReport } from './views/report.js';
import { renderClimate } from './views/climate.js';

const app = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

function isAppleTouchDevice() {
  // En iPad/iPhone, enfocar un campo al abrir un modal puede impedir que iOS
  // muestre el teclado; en esos dispositivos el foco se deja en el modal.
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

const ROUTES = [
  { id: 'resumen', icon: 'home', render: renderDashboard, bottom: true },
  { id: 'plan', icon: 'sprout', render: renderPlan, bottom: true },
  { id: 'calendario', icon: 'calendar', render: renderCalendar, bottom: true },
  { id: 'tareas', icon: 'checkSquare', render: renderTasks, bottom: true },
  { id: 'itinerarios', icon: 'timeline', render: renderItineraries },
  { id: 'parcelas', icon: 'layers', render: renderParcels },
  { id: 'mapa', icon: 'map', render: renderMap },
  { id: 'rotaciones', icon: 'refresh', render: renderRotations },
  { id: 'semillas', icon: 'seed', render: renderSeeds },
  { id: 'cosechas', icon: 'basket', render: renderHarvests },
  { id: 'ventas', icon: 'receipt', render: renderSales },
  { id: 'costes', icon: 'wallet', render: renderCosts },
  { id: 'cuaderno', icon: 'notebook', render: renderNotes },
  { id: 'catalogo', icon: 'book', render: renderCatalog },
  { id: 'informe', icon: 'chart', render: renderReport },
  { id: 'clima', icon: 'sun', render: renderClimate },
  { id: 'ajustes', icon: 'sliders', render: renderSettings },
];

const NAV_GROUPS = [
  { titleKey: 'nav.group.planning', ids: ['resumen', 'plan', 'calendario', 'tareas', 'itinerarios'] },
  { titleKey: 'nav.group.garden', ids: ['parcelas', 'mapa', 'rotaciones', 'semillas', 'cosechas', 'ventas', 'costes', 'cuaderno', 'catalogo'] },
  { titleKey: 'nav.group.system', ids: ['informe', 'clima', 'ajustes'] },
];

function routeFor(id) {
  return ROUTES.find((route) => route.id === id) || ROUTES[0];
}

function routeIdFromHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const id = decodeURIComponent(raw.split('?')[0]);
  return ROUTES.some((route) => route.id === id) ? id : 'resumen';
}

function shiftMonth(monthKey, delta) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1, 12);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

const initialToday = todayISO();
const ui = {
  route: 'resumen',
  mobileNav: false,
  installed: isStandalone(),
  canInstall: Boolean(window.__surcoInstallPrompt) && !isStandalone(),
  parcelBedsOpen: {},
  storage: null,
  plan: {
    query: '',
    parcelId: 'all',
    view: window.matchMedia('(max-width: 760px)').matches ? 'list' : 'timeline',
    selectionMode: false,
    selected: [],
  },
  catalog: { query: '', family: 'all', associationsOpen: false },
  seeds: { query: '' },
  harvests: { query: '', season: 'current' },
  sales: { query: '', season: 'current' },
  notes: { query: '', photo: 'all' },
  calendar: { month: initialToday.slice(0, 7), parcelId: 'all', type: 'all' },
  tasks: { view: 'list', filter: 'pending', weekStart: startOfWeekISO(initialToday) },
  report: { season: null },
};

let lastFocusedElement = null;
let pendingConfirm = null;
let lastRenderedRoute = null;
let searchTimer = null;
let installPrompt = window.__surcoInstallPrompt || null;
let autoSyncTimer = null;
let syncInFlight = false;
let bridgeSyncTimer = null;
let mapClickSuppressionUntil = 0;
let onboardingActive = false;
let onboardingDraft = null;
const ONBOARDING_KEY = 'surco.onboarding.v1';

function captureFocus() {
  const active = document.activeElement;
  if (!active || !app.contains(active) || !active.id) return null;
  if (!['INPUT', 'TEXTAREA'].includes(active.tagName)) return null;
  return { id: active.id, start: active.selectionStart, end: active.selectionEnd };
}

function restoreFocus(context) {
  if (!context) return;
  const element = document.getElementById(context.id);
  if (!element) return;
  element.focus();
  try {
    if (typeof context.start === 'number' && typeof context.end === 'number' && typeof element.setSelectionRange === 'function') {
      element.setSelectionRange(context.start, context.end);
    }
  } catch {
    // Algunos tipos de input (fecha, número) no admiten selección.
  }
}

function syncInstallState() {
  installPrompt = window.__surcoInstallPrompt || null;
  ui.installed = isStandalone();
  ui.canInstall = Boolean(installPrompt) && !ui.installed;
}

function iconLink(route, { bottom = false } = {}) {
  const active = ui.route === route.id;
  const shortcut = {
    resumen: 'Alt+1',
    plan: 'Alt+2',
    calendario: 'Alt+3',
    tareas: 'Alt+4',
    informe: 'Alt+5',
    ajustes: 'Alt+6',
  }[route.id];
  const label = bottom ? t(`nav.bottom.${route.id}`) : t(`nav.items.${route.id}`);
  return `<a href="#/${route.id}" class="nav-link ${bottom ? 'bottom-link' : ''} ${active ? 'is-active' : ''}" ${active ? 'aria-current="page"' : ''}${shortcut ? ` aria-keyshortcuts="${shortcut}"` : ''}>
    ${icon(route.icon, bottom ? 20 : 18)}
    <span>${esc(label)}</span>
  </a>`;
}

function renderSidebar(state) {
  return `
    <aside class="sidebar" id="main-sidebar" aria-label="${esc(t('nav.sidebar.menu'))}">
      <div class="brand">
        <img class="brand-logo" src="icons/logo.svg" alt="" width="40" height="40">
        <div>
          <div class="brand-name">${APP_NAME}</div>
          <div class="brand-tagline">${esc(t('nav.brand.tagline'))}</div>
        </div>
      </div>
      <div class="sidebar-farm" title="${esc(t('nav.sidebar.farm'))}">
        ${icon('mapPin', 15)}
        <span>${esc(state.settings.farmName)}</span>
      </div>
      <nav class="nav" aria-label="${esc(t('nav.sidebar.sections'))}">
        ${NAV_GROUPS.map((group) => `
          <div class="nav-group">
            <div class="nav-group-title">${esc(t(group.titleKey))}</div>
            ${group.ids.map((id) => iconLink(routeFor(id))).join('')}
          </div>
        `).join('')}
      </nav>
      <div class="sidebar-foot">
        <button type="button" class="btn btn-sidebar" data-action="update-app">${icon('refresh', 16)} ${esc(t('nav.updateApp'))}</button>
        ${ui.canInstall ? `<button type="button" class="btn btn-sidebar" data-action="install-app">${icon('install', 16)} ${esc(t('nav.installApp'))}</button>` : ''}
        ${ui.installed ? `<div class="installed-note">${icon('check', 14)} ${esc(t('nav.installed'))}</div>` : ''}
        <p class="sidebar-note">${icon('leaf', 14)} ${esc(t('nav.localOnly'))}</p>
        <span class="sidebar-version">${APP_NAME} ${APP_VERSION}</span>
        <span class="sidebar-copyright">© 2026 Yapci Rodríguez Martín · Licencia MIT</span>
      </div>
    </aside>
  `;
}

function renderTopbar(state) {
  const season = state.settings.season;
  return `
    <header class="topbar">
      <button type="button" class="icon-btn menu-btn" data-action="toggle-mobile-nav" aria-label="${esc(t('nav.openMenu'))}" aria-expanded="${ui.mobileNav}" aria-controls="main-sidebar">${icon('menu', 21)}</button>
      <div class="topbar-brand">
        <img src="icons/logo.svg" alt="" width="28" height="28">
        <span>${APP_NAME}</span>
      </div>
      <span class="topbar-farm">${icon('mapPin', 15)}${esc(state.settings.farmName)}</span>
      <div class="topbar-spacer"></div>
      ${ui.canInstall ? `<button type="button" class="btn btn-soft btn-top-install" data-action="install-app">${icon('install', 16)} <span>${esc(t('nav.install'))}</span></button>` : ''}
      <div class="season-switch" aria-label="${esc(t('nav.season.planning'))}">
        <button type="button" class="icon-btn" data-action="season-prev" aria-label="${esc(t('nav.season.prev'))}">${icon('chevronLeft', 18)}</button>
        <span class="season-label"><span class="season-caption">${esc(t('nav.season.caption'))}</span><strong>${season}</strong></span>
        <button type="button" class="icon-btn" data-action="season-next" aria-label="${esc(t('nav.season.next'))}">${icon('chevronRight', 18)}</button>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  return `
    <nav class="bottom-nav" aria-label="${esc(t('nav.bottomNav'))}">
      ${ROUTES.filter((route) => route.bottom).map((route) => iconLink(route, { bottom: true })).join('')}
      <button type="button" class="bottom-link bottom-more ${ui.mobileNav ? 'is-active' : ''}" data-action="toggle-mobile-nav" aria-label="${esc(t('nav.moreAria'))}" aria-expanded="${ui.mobileNav}" aria-controls="main-sidebar">${icon('menu', 18)}<span>${esc(t('nav.more'))}</span></button>
    </nav>
  `;
}

function renderApp() {
  const state = getState();
  const route = routeFor(ui.route);
  if (route.id !== 'plan' && (ui.plan.selectionMode || ui.plan.selected.length)) {
    ui.plan.selectionMode = false;
    ui.plan.selected = [];
  }
  const focus = captureFocus();
  const mainHtml = route.render(state, ui);
  app.innerHTML = `
    <div class="app-shell ${ui.mobileNav ? 'nav-open' : ''}">
      <button type="button" class="skip-link" data-action="skip-to-content">${esc(t('nav.skip'))}</button>
      ${renderSidebar(state)}
      <div class="nav-backdrop" data-action="close-mobile-nav"></div>
      <div class="main">
        ${renderTopbar(state)}
        <main class="view" id="view" tabindex="-1">${mainHtml}</main>
        ${renderBottomNav()}
      </div>
    </div>
  `;
  document.title = `${t(`nav.titles.${route.id}`)} · ${APP_NAME}`;
  document.body.classList.toggle('modal-open', modalRoot.classList.contains('is-open'));
  document.body.classList.toggle('nav-open', ui.mobileNav);
  restoreFocus(focus);
  if (route.id === 'mapa') wireMapInteractions();
  if (lastRenderedRoute !== route.id) {
    lastRenderedRoute = route.id;
    window.scrollTo(0, 0);
  }
}

function wireMapInteractions() {
  const board = document.querySelector('.map-board');
  if (!board) return;
  board.querySelectorAll('[data-map-drag-parcel]').forEach((handle) => {
    handle.addEventListener('pointerdown', (event) => startMapParcelDrag(event, handle, board));
  });
  board.querySelectorAll('[data-map-drag-planting]').forEach((chip) => {
    chip.addEventListener('pointerdown', (event) => startMapPlantingDrag(event, chip));
  });
}

function startMapParcelDrag(event, handle, board) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const card = handle.closest('.map-parcel');
  if (!card) return;
  const startX = event.clientX;
  const startY = event.clientY;
  const baseX = Number(card.dataset.mapX) || 0;
  const baseY = Number(card.dataset.mapY) || 0;
  const boardWidth = board.clientWidth;
  const boardHeight = board.clientHeight;
  const cardWidth = card.offsetWidth;
  const cardHeight = card.offsetHeight;
  const pointerId = event.pointerId;
  let currentX = baseX;
  let currentY = baseY;
  let moved = false;

  event.preventDefault();
  event.stopPropagation();
  card.classList.add('is-dragging');
  board.classList.add('is-arranging');
  try {
    handle.setPointerCapture(pointerId);
  } catch {
    // Algunos navegadores antiguos no implementan la captura de puntero.
  }

  const cleanup = () => {
    card.classList.remove('is-dragging');
    board.classList.remove('is-arranging');
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('blur', onCancel);
    try {
      handle.releasePointerCapture(pointerId);
    } catch {
      // La captura ya se ha liberado.
    }
  };

  const onMove = (moveEvent) => {
    const dx = moveEvent.clientX - startX;
    const dy = moveEvent.clientY - startY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
    currentX = Math.max(0, Math.min(boardWidth - cardWidth, baseX + dx));
    currentY = Math.max(0, Math.min(boardHeight - cardHeight, baseY + dy));
    card.style.transform = `translate(${currentX - baseX}px, ${currentY - baseY}px)`;
    moveEvent.preventDefault();
  };

  const onUp = () => {
    cleanup();
    if (!moved) return;
    const nextX = Math.max(0, Math.min(boardWidth - cardWidth, Math.round(currentX / 10) * 10));
    const nextY = Math.max(0, Math.min(boardHeight - cardHeight, Math.round(currentY / 10) * 10));
    if (nextX === baseX && nextY === baseY) {
      card.style.transform = '';
      return;
    }
    actions.moveParcelMap(card.dataset.parcelId, nextX, nextY);
  };

  const onCancel = () => {
    cleanup();
    card.style.transform = '';
  };

  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('blur', onCancel);
}

function startMapPlantingDrag(event, chip) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const originBed = chip.closest('.map-bed');
  const plantingId = chip.dataset.id;
  if (!originBed || !plantingId) return;
  const startX = event.clientX;
  const startY = event.clientY;
  const pointerId = event.pointerId;
  let dragging = false;
  let ghost = null;
  let targetBed = null;
  let activeTargetBed = null;

  const clearTarget = () => {
    if (activeTargetBed) {
      activeTargetBed.classList.remove('is-drop-target');
      activeTargetBed = null;
    }
  };

  const cleanup = () => {
    clearTarget();
    chip.classList.remove('is-dragging');
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('blur', onCancel);
    try {
      chip.releasePointerCapture(pointerId);
    } catch {
      // La captura ya se ha liberado.
    }
  };

  const onMove = (moveEvent) => {
    const dx = moveEvent.clientX - startX;
    const dy = moveEvent.clientY - startY;
    if (!dragging && Math.hypot(dx, dy) > 5) {
      dragging = true;
      ghost = chip.cloneNode(true);
      ghost.classList.add('map-planting-ghost');
      ghost.removeAttribute('data-action');
      ghost.removeAttribute('data-id');
      ghost.removeAttribute('data-map-drag-planting');
      ghost.tabIndex = -1;
      ghost.style.left = `${moveEvent.clientX}px`;
      ghost.style.top = `${moveEvent.clientY}px`;
      document.body.appendChild(ghost);
      chip.classList.add('is-dragging');
    }
    if (!dragging) return;
    moveEvent.preventDefault();
    ghost.style.left = `${moveEvent.clientX}px`;
    ghost.style.top = `${moveEvent.clientY}px`;

    const under = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
    const bed = under?.closest?.('.map-bed') || null;
    if (bed !== targetBed) {
      clearTarget();
      targetBed = bed;
      if (targetBed && targetBed.dataset.bedId !== originBed.dataset.bedId) {
        activeTargetBed = targetBed;
        activeTargetBed.classList.add('is-drop-target');
      }
    }
  };

  const onUp = () => {
    const dropBed = targetBed;
    const wasDragging = dragging;
    cleanup();
    if (!wasDragging) return;
    mapClickSuppressionUntil = performance.now() + 450;
    if (!dropBed || dropBed.dataset.bedId === originBed.dataset.bedId) return;
    try {
      actions.movePlanting(plantingId, dropBed.dataset.bedId);
      showToast(t('toast.plantingMovedTo', { bed: dropBed.dataset.bedName || t('toast.otherBed') }));
    } catch (error) {
      showToast(error.message || t('toast.movePlantingFailed'), 'danger');
    }
  };

  const onCancel = () => {
    cleanup();
  };

  try {
    chip.setPointerCapture(pointerId);
  } catch {
    // Algunos navegadores antiguos no implementan la captura de puntero.
  }
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('blur', onCancel);
}

function showToast(message, tone = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${tone}`;
  toast.innerHTML = `${icon(tone === 'danger' ? 'alert' : tone === 'info' ? 'info' : 'check', 16)}<span>${esc(message)}</span>`;
  toastRoot.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 250);
  }, 3400);
}

function formError(form, message) {
  const error = form.querySelector('.form-error');
  if (error) {
    error.textContent = message;
    error.hidden = false;
  }
  showToast(message, 'danger');
}

function modalHead(eyebrow, title, subtitle = '') {
  return `
    <div class="modal-head">
      <div>
        <p class="eyebrow">${esc(eyebrow)}</p>
        <h3>${esc(title)}</h3>
        ${subtitle ? `<p class="modal-sub">${esc(subtitle)}</p>` : ''}
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="${esc(t('forms.close'))}">${icon('x', 20)}</button>
    </div>
  `;
}

function formModal({ form, eyebrow, title, subtitle = '', body, submitLabel = t('forms.save'), cancelLabel = t('forms.cancel'), danger = false }) {
  return `
    <form class="modal-form" data-form="${form}">
      ${modalHead(eyebrow, title, subtitle)}
      <div class="modal-body">${body}</div>
      <p class="form-error" role="alert" hidden></p>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(cancelLabel)}</button>
        <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(submitLabel)}</button>
      </div>
    </form>
  `;
}

function openModal(html) {
  const wasOpen = modalRoot.classList.contains('is-open');
  if (!wasOpen) lastFocusedElement = document.activeElement;
  modalRoot.innerHTML = `<div class="modal-backdrop" data-backdrop></div><div class="modal" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  modalRoot.classList.add('is-open');
  document.body.classList.add('modal-open');
  app.setAttribute('inert', '');
  const modal = modalRoot.querySelector('.modal');
  const title = modal.querySelector('.modal-head h3');
  if (title) {
    title.id = 'modal-title';
    modal.setAttribute('aria-labelledby', 'modal-title');
  }
  const subtitle = modal.querySelector('.modal-sub');
  if (subtitle) {
    subtitle.id = 'modal-subtitle';
    modal.setAttribute('aria-describedby', 'modal-subtitle');
  }
  const firstField = modal.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
  const fallback = modal.querySelector('button:not([disabled]), a[href]');
  const focusTarget = isAppleTouchDevice() ? modal : (firstField || fallback || modal);
  try {
    focusTarget.focus();
  } catch {
    modal.focus();
  }
}

function closeModal() {
  if (!modalRoot.classList.contains('is-open')) return;
  if (onboardingActive) return;
  modalRoot.classList.remove('is-open');
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  app.removeAttribute('inert');
  pendingConfirm = null;
  const target = lastFocusedElement;
  lastFocusedElement = null;
  if (target && document.contains(target)) {
    try {
      target.focus();
    } catch {
      // Ignorar.
    }
  }
}

function askConfirm({ title, message, confirmLabel = t('forms.confirm'), cancelLabel = t('forms.cancel'), tone = 'danger', onConfirm }) {
  pendingConfirm = onConfirm;
  openModal(`
    <div class="modal-head">
      <div>
        <p class="eyebrow">${esc(t('forms.confirm'))}</p>
        <h3>${esc(title)}</h3>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="${esc(t('forms.close'))}">${icon('x', 20)}</button>
    </div>
    <div class="modal-body">
      <p class="confirm-text">${esc(message)}</p>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(cancelLabel)}</button>
      <button type="button" class="btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}" data-action="confirm-yes">${esc(confirmLabel)}</button>
    </div>
  `);
}

function onboardingMarker() {
  try {
    return localStorage.getItem(ONBOARDING_KEY) || '';
  } catch {
    return '';
  }
}

function setOnboardingMarker(value) {
  try {
    localStorage.setItem(ONBOARDING_KEY, value);
  } catch {
    // El navegador puede bloquear el almacenamiento local.
  }
}

function onboardingHead(step, title, subtitle = '') {
  const progress = step
    ? `<div class="onboarding-progress" aria-label="${esc(t('onboarding.progressAria', { step }))}">
        ${[1, 2, 3].map((number) => `<span class="${number === step ? 'is-active' : ''} ${number < step ? 'is-done' : ''}">${number}</span>`).join('')}
      </div>`
    : '';
  return `
    <div class="modal-head onboarding-head">
      <div>
        <p class="eyebrow">${esc(t('onboarding.eyebrow'))}</p>
        <h3>${esc(title)}</h3>
        ${subtitle ? `<p class="modal-sub">${esc(subtitle)}</p>` : ''}
      </div>
      ${progress}
    </div>
  `;
}

function onboardingWelcomeHtml() {
  return `
    <div class="modal-form onboarding-modal">
      ${onboardingHead(null, t('onboarding.welcome.title'), t('onboarding.welcome.subtitle'))}
      <div class="modal-body">
        <div class="onboarding-choice-grid">
          <button type="button" class="onboarding-choice" data-action="onboarding-demo">
            <span class="onboarding-choice-icon">${icon('sprout', 26)}</span>
            <strong>${esc(t('onboarding.welcome.demo'))}</strong>
            <span>${esc(t('onboarding.welcome.demoText'))}</span>
            <em>${esc(t('onboarding.welcome.demoRecommended'))}</em>
          </button>
          <button type="button" class="onboarding-choice" data-action="onboarding-empty">
            <span class="onboarding-choice-icon">${icon('leaf', 26)}</span>
            <strong>${esc(t('onboarding.welcome.empty'))}</strong>
            <span>${esc(t('onboarding.welcome.emptyText'))}</span>
            <em>${esc(t('onboarding.welcome.emptyHint'))}</em>
          </button>
        </div>
      </div>
    </div>
  `;
}

function openOnboardingWelcome() {
  onboardingActive = true;
  onboardingDraft = {
    farmName: t('onboarding.farm.default'),
    parcelName: t('onboarding.bed.defaultParcel'),
    bedName: t('onboarding.bed.defaultBed'),
    bedLengthM: 8,
    bedWidthM: 1.2,
    cropId: '',
    varietyId: '',
    startType: '',
    sowDate: todayISO(),
    plantingLengthM: 4,
    plantingRows: 1,
  };
  openModal(onboardingWelcomeHtml());
}

function openOnboardingFarm() {
  onboardingActive = true;
  openModal(`
    <form class="modal-form onboarding-modal" data-form="onboarding-farm">
      ${onboardingHead(1, t('onboarding.farm.title'), t('onboarding.farm.subtitle'))}
      <div class="modal-body">
        <label class="field">
          <span>${esc(t('ui.label.gardenName'))}</span>
          <input name="farmName" type="text" value="${esc(onboardingDraft?.farmName || t('onboarding.farm.default'))}" maxlength="60" required autocomplete="off" placeholder="${esc(t('onboarding.farm.placeholder'))}">
        </label>
      </div>
      <p class="form-error" role="alert" hidden></p>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-action="onboarding-back">${esc(t('forms.back'))}</button>
        <button type="submit" class="btn btn-primary">${esc(t('forms.next'))}</button>
      </div>
    </form>
  `);
}

function openOnboardingBed() {
  onboardingActive = true;
  const draft = onboardingDraft || {};
  openModal(`
    <form class="modal-form onboarding-modal" data-form="onboarding-bed">
      ${onboardingHead(2, t('onboarding.bed.title'), t('onboarding.bed.subtitle'))}
      <div class="modal-body">
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>${esc(t('ui.label.plotName'))}</span>
            <input name="parcelName" type="text" value="${esc(draft.parcelName || t('onboarding.bed.defaultParcel'))}" maxlength="50" required autocomplete="off">
          </label>
          <label class="field">
            <span>${esc(t('ui.label.bedName'))}</span>
            <input name="bedName" type="text" value="${esc(draft.bedName || t('onboarding.bed.defaultBed'))}" maxlength="50" required autocomplete="off">
          </label>
        </div>
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>${esc(t('ui.label.bedLengthM'))}</span>
            <input name="bedLengthM" type="number" value="${esc(draft.bedLengthM ?? 8)}" min="0.1" step="0.1" required>
          </label>
          <label class="field">
            <span>${esc(t('ui.label.bedWidthM'))}</span>
            <input name="bedWidthM" type="number" value="${esc(draft.bedWidthM ?? 1.2)}" min="0.1" step="0.1" required>
          </label>
        </div>
      </div>
      <p class="form-error" role="alert" hidden></p>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-action="onboarding-back">${esc(t('forms.back'))}</button>
        <button type="submit" class="btn btn-primary">${esc(t('forms.next'))}</button>
      </div>
    </form>
  `);
}

function openOnboardingPlanting() {
  onboardingActive = true;
  const state = getState();
  const draft = onboardingDraft || {};
  const cropId = draft.cropId || (state.crops.find((crop) => crop.id === 'tomate')?.id || state.crops[0]?.id || '');
  const crop = state.crops.find((item) => item.id === cropId);
  const startType = draft.startType
    || ((crop?.daysNursery || 0) > 0 ? 'self' : 'direct');
  const varieties = state.varieties.filter((variety) => variety.cropId === cropId);
  openModal(`
    <form class="modal-form onboarding-modal" data-form="onboarding-planting">
      ${onboardingHead(3, t('onboarding.planting.title'), t('onboarding.planting.subtitle'))}
      <div class="modal-body">
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>${esc(t('ui.label.crop'))}</span>
            <select id="onboarding-crop" name="cropId" required>
              ${state.crops.map((item) => `<option value="${esc(item.id)}" ${item.id === cropId ? 'selected' : ''}>${esc(item.icon || '🌱')} ${esc(item.name)}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>${esc(t('ui.label.varietyOptional'))}</span>
            <select id="onboarding-variety" name="varietyId">
              <option value="">${esc(t('forms.noVariety'))}</option>
              ${varieties.map((variety) => `<option value="${esc(variety.id)}" ${variety.id === draft.varietyId ? 'selected' : ''}>${esc(variety.name)}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>${esc(t('ui.label.startType'))}</span>
            <select name="startType" required>
              ${START_TYPES.map((type) => `<option value="${type}" ${type === startType ? 'selected' : ''}>${esc(t(`start.${type}`))}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>${esc(t('ui.label.sowingPlantingDate'))}</span>
            <input name="sowDate" type="date" value="${esc(draft.sowDate || todayISO())}" required>
          </label>
        </div>
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>${esc(t('ui.label.lengthToSow'))}</span>
            <input name="plantingLengthM" type="number" value="${esc(draft.plantingLengthM ?? 4)}" min="0.1" step="0.1" required>
          </label>
          <label class="field">
            <span>${esc(t('ui.label.rows'))}</span>
            <input name="plantingRows" type="number" value="${esc(draft.plantingRows ?? 1)}" min="1" step="1" required>
          </label>
        </div>
      </div>
      <p class="form-error" role="alert" hidden></p>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-action="onboarding-back">${esc(t('forms.back'))}</button>
        <button type="button" class="btn btn-ghost" data-action="onboarding-skip-planting">${esc(t('onboarding.planting.skip'))}</button>
        <button type="submit" class="btn btn-primary">${esc(t('onboarding.planting.create'))}</button>
      </div>
    </form>
  `);
  const cropSelect = modalRoot.querySelector('#onboarding-crop');
  const varietySelect = modalRoot.querySelector('#onboarding-variety');
  if (cropSelect && varietySelect) {
    cropSelect.addEventListener('change', () => {
      const nextCropId = cropSelect.value;
      const nextVarieties = state.varieties.filter((variety) => variety.cropId === nextCropId);
      varietySelect.innerHTML = `<option value="">${esc(t('forms.noVariety'))}</option>${nextVarieties.map((variety) => `<option value="${esc(variety.id)}">${esc(variety.name)}</option>`).join('')}`;
    });
  }
}

function captureOnboardingForm() {
  const form = modalRoot.querySelector('form[data-form^="onboarding-"]');
  if (!form) return;
  const data = Object.fromEntries(new FormData(form).entries());
  onboardingDraft = { ...(onboardingDraft || {}), ...data };
}

function finishOnboarding({ includePlanting = true } = {}) {
  const draft = onboardingDraft || {};
  actions.restoreEmpty();
  actions.updateSettings({ farmName: String(draft.farmName || t('onboarding.farm.default')).trim() || t('onboarding.farm.default') });
  const parcel = actions.addParcel({
    name: String(draft.parcelName || t('onboarding.bed.defaultParcel')).trim() || 'Parcela 1',
    color: '#4f8a5b',
    notes: '',
  });
  const bed = actions.addBed({
    parcelId: parcel.id,
    name: String(draft.bedName || t('onboarding.bed.defaultBed')).trim() || 'Bancal 1',
    lengthM: Math.max(0.1, Number(draft.bedLengthM) || 8),
    widthM: Math.max(0.1, Number(draft.bedWidthM) || 1.2),
    notes: '',
  });
  if (includePlanting) {
    const state = getState();
    const crop = getCrop(state, draft.cropId) || state.crops.find((item) => item.id === 'tomate') || state.crops[0];
    if (crop) {
      const requestedStart = START_TYPES.includes(draft.startType) ? draft.startType : 'direct';
      const startType = requestedStart === 'self' && (crop.daysNursery || 0) <= 0 ? 'direct' : requestedStart;
      const variety = state.varieties.find((item) => item.id === draft.varietyId && item.cropId === crop.id) || null;
      actions.savePlanting({
        cropId: crop.id,
        varietyId: variety?.id || null,
        bedId: bed.id,
        season: state.settings.season,
        sowDate: draft.sowDate || todayISO(),
        lengthM: Math.max(0.1, Number(draft.plantingLengthM) || 4),
        rows: Math.max(1, Math.round(Number(draft.plantingRows) || 1)),
        startType,
        daysNursery: startType === 'self' ? Math.max(1, Number(crop.daysNursery) || 1) : 0,
        daysToHarvest: crop.daysToHarvest,
        harvestDays: crop.harvestDays,
        notes: '',
      });
    }
  }
  onboardingDraft = null;
  onboardingActive = false;
  setOnboardingMarker('empty');
  closeModal();
  ui.route = 'resumen';
  try { history.replaceState(null, '', '#/resumen'); } catch { location.hash = '#/resumen'; }
  renderApp();
  showToast(includePlanting ? t('toast.farmReady') : t('toast.emptyGardenCreated'));
}

function maybeShowOnboarding() {
  const marker = onboardingMarker();
  if (readHuertoMercadilloBridge() && (!marker || marker === 'pending')) {
    setOnboardingMarker('bridge');
    return;
  }
  if (marker === 'pending') {
    openOnboardingWelcome();
    return;
  }
  if (marker) return;
  if (hadStoredState()) {
    setOnboardingMarker('existing');
    return;
  }
  setOnboardingMarker('pending');
  openOnboardingWelcome();
}

function familyOptionsList() {
  const state = getState();
  return [...new Set([...FAMILY_LIST, ...state.crops.map((crop) => crop.family).filter(Boolean)])];
}

function openParcelModal(parcelId = null) {
  const state = getState();
  const parcel = parcelId ? state.parcels.find((item) => item.id === parcelId) : null;
  openModal(formModal({
    form: 'parcel',
    eyebrow: t('forms.plotsBeds'),
    title: parcel ? t('forms.parcel.editTitle') : t('forms.parcel.newTitle'),
    subtitle: t('forms.parcel.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(parcel?.id || '')}">
      <label class="field">
        <span>${esc(t('ui.label.plotName'))}</span>
        <input name="name" type="text" value="${esc(parcel?.name || '')}" maxlength="50" required autocomplete="off" placeholder="${esc(t('onboarding.farm.placeholder'))}">
      </label>
      <label class="field field-color">
        <span>${esc(t('ui.label.identifyColor'))}</span>
        <input name="color" type="color" value="${safeColor(parcel?.color, '#4f8a5b')}">
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('forms.parcel.notesPlaceholder'))}">${esc(parcel?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: parcel ? t('forms.saveChanges') : t('forms.parcel.create'),
  }));
}

function openBedModal(bedId = null, parcelId = null) {
  const state = getState();
  const bed = bedId ? state.beds.find((item) => item.id === bedId) : null;
  if (!bed && state.parcels.length === 0) {
    showToast(t('toast.auto0'), 'danger');
    return;
  }
  const selectedParcel = bed?.parcelId || parcelId || state.parcels[0]?.id;
  const defaultName = t('forms.bed.defaultName', { number: state.beds.length + 1 });
  openModal(formModal({
    form: 'bed',
    eyebrow: t('forms.plotsBeds'),
    title: bed ? t('forms.bed.editTitle') : t('forms.bed.newTitle'),
    subtitle: bed
      ? t('forms.bed.editSubtitle')
      : t('forms.bed.newSubtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(bed?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.plot'))}</span>
          <select name="parcelId" required>
            ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === selectedParcel ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.bedName'))}</span>
          <input name="name" type="text" value="${esc(bed?.name || defaultName)}" maxlength="50" required autocomplete="off">
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.lengthM'))}</span>
          <input name="lengthM" type="number" value="${esc(bed?.lengthM ?? 8)}" min="0.1" step="0.1" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.widthM'))}</span>
          <input name="widthM" type="number" value="${esc(bed?.widthM ?? 1.2)}" min="0.1" step="0.1" required>
        </label>
      </div>
      ${bed ? '' : `
      <label class="field">
        <span>${esc(t('ui.label.identicalBeds'))}</span>
        <input name="quantity" type="number" value="1" min="1" max="200" step="1">
        <small class="hint">${esc(t('forms.bed.quantityHint'))}</small>
      </label>`}
      <label class="field">
        <span>${esc(t('ui.label.bedSun'))}</span>
        <select name="sunExposure">
          ${SUN_EXPOSURES.map((item) => `<option value="${esc(item.id)}" ${item.id === (bed?.sunExposure || 'full') ? 'selected' : ''}>${esc(sunExposureLabel(item.id))}</option>`).join('')}
        </select>
        <small class="hint">${esc(t('forms.bed.sunHint'))}</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('forms.bed.notesPlaceholder'))}">${esc(bed?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: bed ? t('forms.saveChanges') : t('forms.bed.create'),
  }));
  const quantityInput = modalRoot.querySelector('form[data-form="bed"] input[name="quantity"]');
  const submitButton = modalRoot.querySelector('form[data-form="bed"] button[type="submit"]');
  if (quantityInput && submitButton) {
    const updateSubmitLabel = () => {
      const count = Math.max(1, Math.min(200, Math.round(Number(quantityInput.value) || 1)));
      submitButton.textContent = count > 1 ? t('forms.bed.createMany', { count }) : t('forms.bed.create');
    };
    quantityInput.addEventListener('input', updateSubmitLabel);
    updateSubmitLabel();
  }
}

function openBedCoverModal(coverId = null, bedId = null) {
  const state = getState();
  const cover = coverId ? (state.bedCovers || []).find((item) => item.id === coverId) : null;
  if (coverId && !cover) {
    showToast(t('toast.auto1'), 'danger');
    return;
  }
  if (state.beds.length === 0) {
    showToast(t('toast.auto2'), 'danger');
    return;
  }
  const season = cover?.season || state.settings.season;
  const selectedBed = cover?.bedId || bedId || state.beds[0].id;
  openModal(formModal({
    form: 'bed-cover',
    eyebrow: t('forms.cover.eyebrow'),
    title: cover ? t('forms.cover.editTitle') : t('forms.cover.newTitle'),
    subtitle: t('forms.cover.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(cover?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.season'))}</span>
          <input name="season" type="number" value="${esc(season)}" min="2000" max="2200" step="1" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.bed'))}</span>
          <select name="bedId" required>
            ${state.beds.map((bed) => {
              const parcel = getParcel(state, bed.parcelId);
              return `<option value="${esc(bed.id)}" ${bed.id === selectedBed ? 'selected' : ''}>${esc(parcel?.name || t('forms.cover.parcelFallback'))} · ${esc(bed.name)}</option>`;
            }).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.type'))}</span>
          <select name="kind">
            ${BED_COVER_KINDS.map((kind) => `<option value="${esc(kind.id)}" ${kind.id === (cover?.kind || 'rest') ? 'selected' : ''}>${esc(bedCoverKindLabel(kind.id))}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.greenManureSpecies'))}</span>
          <input name="species" type="text" value="${esc(cover?.species || '')}" list="green-manure-species" maxlength="60" placeholder="${esc(t('forms.cover.speciesPlaceholder'))}">
          <datalist id="green-manure-species">
            ${GREEN_MANURE_SPECIES.map((species) => `<option value="${esc(species)}"></option>`).join('')}
          </datalist>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.from'))}</span>
          <input name="fromDate" type="date" value="${esc(cover?.fromDate || `${season}-06-01`)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.to'))}</span>
          <input name="toDate" type="date" value="${esc(cover?.toDate || `${season}-08-31`)}" required>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('forms.cover.notesPlaceholder'))}">${esc(cover?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: cover ? t('forms.saveChanges') : t('forms.cover.save'),
  }));
}

function openCropModal(cropId = null) {
  const state = getState();
  const crop = cropId ? state.crops.find((item) => item.id === cropId) : null;
  const defaults = crop || {
    name: '', family: t('catalog.crop.otherFamily'), icon: '🌱', color: '#4f8a5b',
    daysNursery: 0, daysToHarvest: 60, harvestDays: 30, spacingCm: 30, rowSpacingCm: 40, yieldKgM2: 1, salePrice: 0, sunNeed: 'full', notes: '',
    seedsPerGram: 0, seedsPerHole: 1, seedExtraPct: 10, trayCells: 40, nurseryLossPct: 10,
  };
  openModal(formModal({
    form: 'crop',
    eyebrow: t('forms.crop.eyebrow'),
    title: crop ? t('forms.crop.editTitle') : t('forms.crop.newTitle'),
    subtitle: t('forms.crop.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(crop?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.cropName'))}</span>
          <input name="name" type="text" value="${esc(defaults.name)}" maxlength="50" required autocomplete="off" placeholder="${esc(t('forms.crop.namePlaceholder'))}">
        </label>
        <label class="field">
          <span>${esc(t('ui.label.botanicalFamily'))}</span>
          <input name="family" type="text" value="${esc(defaults.family)}" list="family-options" maxlength="40" required autocomplete="off">
          <datalist id="family-options">
            ${familyOptionsList().map((family) => `<option value="${esc(family)}"></option>`).join('')}
          </datalist>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field field-icon">
          <span>${esc(t('ui.label.icon'))}</span>
          <input name="icon" type="text" value="${esc(defaults.icon)}" maxlength="8" placeholder="🌱">
          <small class="hint">${esc(t('forms.crop.iconHint'))}</small>
        </label>
        <label class="field field-color">
          <span>${esc(t('ui.label.color'))}</span>
          <input name="color" type="color" value="${safeColor(defaults.color, '#4f8a5b')}">
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.daysNursery'))}</span>
          <input name="daysNursery" type="number" value="${esc(defaults.daysNursery)}" min="0" step="1" required>
          <small class="hint">${esc(t('forms.crop.directHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.daysToHarvest'))}</span>
          <input name="daysToHarvest" type="number" value="${esc(defaults.daysToHarvest)}" min="0" step="1" required>
          <small class="hint">${esc(t('forms.crop.daysToHarvestHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.harvestDuration'))}</span>
          <input name="harvestDays" type="number" value="${esc(defaults.harvestDays)}" min="0" step="1" required>
          <small class="hint">${esc(t('forms.crop.harvestDaysHint'))}</small>
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.betweenPlants'))}</span>
          <input name="spacingCm" type="number" value="${esc(defaults.spacingCm)}" min="1" step="1" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.betweenRows'))}</span>
          <input name="rowSpacingCm" type="number" value="${esc(defaults.rowSpacingCm)}" min="1" step="1" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.yield'))}</span>
          <input name="yieldKgM2" type="number" value="${esc(defaults.yieldKgM2)}" min="0" step="0.1" required>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.guideSalePrice'))}</span>
        <input name="salePrice" type="number" value="${esc(defaults.salePrice ?? 0)}" min="0" step="0.1">
        <small class="hint">${esc(t('forms.crop.salePriceHint'))}</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.sunNeed'))}</span>
        <select name="sunNeed">
          ${SUN_EXPOSURES.map((item) => `<option value="${esc(item.id)}" ${item.id === (defaults.sunNeed || 'full') ? 'selected' : ''}>${esc(sunExposureLabel(item.id))}</option>`).join('')}
        </select>
        <small class="hint">${esc(t('forms.crop.sunHint'))}</small>
      </label>
      <p class="form-section-title">${esc(t('forms.crop.seedsTitle'))}</p>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.seedsPerGram'))}</span>
          <input name="seedsPerGram" type="number" value="${esc(defaults.seedsPerGram ?? 0)}" min="0" step="0.1">
          <small class="hint">${esc(t('forms.crop.seedsPerGramHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.seedsPerHole'))}</span>
          <input name="seedsPerHole" type="number" value="${esc(defaults.seedsPerHole ?? 1)}" min="1" step="1">
          <small class="hint">${esc(t('forms.crop.seedsPerHoleHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.seedReserve'))}</span>
          <input name="seedExtraPct" type="number" value="${esc(defaults.seedExtraPct ?? 10)}" min="0" step="1">
          <small class="hint">${esc(t('forms.crop.seedExtraPctHint'))}</small>
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.cellsPerTray'))}</span>
          <input name="trayCells" type="number" value="${esc(defaults.trayCells ?? 40)}" min="0" step="1">
          <small class="hint">${esc(t('forms.crop.trayCellsHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.nurseryLoss'))}</span>
          <input name="nurseryLossPct" type="number" value="${esc(defaults.nurseryLossPct ?? 10)}" min="0" max="95" step="1">
          <small class="hint">${esc(t('forms.crop.nurseryLossPctHint'))}</small>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.growingNotes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('forms.crop.notesPlaceholder'))}">${esc(defaults.notes || '')}</textarea>
      </label>
    `,
    submitLabel: crop ? t('forms.saveChanges') : t('forms.crop.create'),
  }));
}

function openAssociationModal(associationId = null) {
  const state = getState();
  const association = associationId
    ? (state.associations || []).find((item) => item.id === associationId)
    : null;
  if (associationId && !association) {
    showToast(t('toast.auto3'), 'danger');
    return;
  }
  const crops = state.crops.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  if (crops.length < 2) {
    showToast(t('toast.auto4'), 'danger');
    return;
  }
  const cropOptions = (selected) => crops.map((crop) => (
    `<option value="${esc(crop.id)}" ${crop.id === selected ? 'selected' : ''}>${esc(crop.icon || '🌱')} ${esc(crop.name)}</option>`
  )).join('');
  openModal(formModal({
    form: 'association',
    eyebrow: t('forms.assoc.eyebrow'),
    title: association ? t('forms.assoc.editTitle') : t('forms.assoc.newTitle'),
    subtitle: t('forms.assoc.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(association?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.cropA'))}</span>
          <select name="cropA" required>${cropOptions(association?.cropA || crops[0].id)}</select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.cropB'))}</span>
          <select name="cropB" required>${cropOptions(association?.cropB || crops[1].id)}</select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.relationshipType'))}</span>
        <select name="type">
          ${ASSOCIATION_TYPES.map((type) => `<option value="${esc(type.id)}" ${type.id === (association?.type || 'good') ? 'selected' : ''}>${esc(associationTypeLabel(type.id))}</option>`).join('')}
        </select>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('forms.assoc.notesPlaceholder'))}">${esc(association?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: association ? t('forms.saveChanges') : t('forms.assoc.save'),
  }));
}

function openVarietiesModal(cropId) {
  const state = getState();
  const crop = getCrop(state, cropId);
  if (!crop) {
    closeModal();
    return;
  }
  const varieties = state.varieties.filter((variety) => variety.cropId === cropId);
  openModal(`
    ${modalHead(t('forms.crop.eyebrow'), t('forms.varieties.title', { crop: crop.name }), t('forms.varieties.subtitle'))}
    <div class="modal-body">
      ${varieties.length === 0 ? `<p class="muted">${esc(t('forms.varieties.empty'))}</p>` : `
        <ul class="variety-list">
          ${varieties.map((variety) => `
            <li class="variety-list-item">
              <span class="crop-emoji" style="--crop-color:${esc(crop.color || '#4f8a5b')}">${cropIconContent(crop, 24)}</span>
              <span class="variety-list-name">${esc(variety.name)}</span>
              <button type="button" class="icon-btn danger" data-action="delete-variety" data-id="${esc(variety.id)}" data-crop-id="${esc(cropId)}" title="${esc(t('forms.varieties.delete'))}" aria-label="${esc(t('forms.varieties.deleteAria', { name: variety.name }))}">${icon('trash', 15)}</button>
            </li>
          `).join('')}
        </ul>
      `}
    </div>
    <form class="variety-add-form" data-form="variety">
      <input type="hidden" name="cropId" value="${esc(cropId)}">
      <label class="field">
        <span>${esc(t('ui.label.addVariety'))}</span>
        <div class="inline-field">
          <input name="name" type="text" maxlength="40" required placeholder="Ej. Cherry, Romana..." autocomplete="off">
          <button type="submit" class="btn btn-primary">${icon('plus', 15)} ${esc(t('forms.add'))}</button>
        </div>
      </label>
    </form>
    <div class="modal-foot">
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

function varietyOptions(state, cropId, selectedId) {
  const varieties = state.varieties.filter((variety) => variety.cropId === cropId);
  return `<option value="">${esc(t('forms.noVariety'))}</option>${varieties.map((variety) => `<option value="${esc(variety.id)}" ${variety.id === selectedId ? 'selected' : ''}>${esc(variety.name)}</option>`).join('')}`;
}

function bedOptions(state, selectedId) {
  return state.parcels.map((parcel) => {
    const beds = state.beds.filter((bed) => bed.parcelId === parcel.id);
    if (beds.length === 0) return '';
    return `<optgroup label="${esc(parcel.name)}">
      ${beds.map((bed) => `<option value="${esc(bed.id)}" ${bed.id === selectedId ? 'selected' : ''}>${esc(bed.name)}</option>`).join('')}
    </optgroup>`;
  }).join('') + state.beds.filter((bed) => !state.parcels.some((parcel) => parcel.id === bed.parcelId)).map((bed) => `<option value="${esc(bed.id)}" ${bed.id === selectedId ? 'selected' : ''}>${esc(bed.name)}</option>`).join('');
}

function startTypeOptions(selected) {
  return START_TYPES.map((type) => `<option value="${type}" ${type === selected ? 'selected' : ''}>${esc(t(`start.${type}`))}</option>`).join('');
}

function openPlantingModal(plantingId = null, { duplicate = false } = {}) {
  const state = getState();
  const existing = plantingId ? state.plantings.find((planting) => planting.id === plantingId) : null;
  if (plantingId && !existing) {
    showToast(t('toast.auto5'), 'danger');
    return;
  }
  if (!existing && state.crops.length === 0) {
    showToast(t('toast.auto6'), 'danger');
    return;
  }
  if (!existing && state.beds.length === 0) {
    showToast(t('toast.auto7'), 'danger');
    location.hash = '#/parcelas';
    return;
  }
  const isEdit = Boolean(existing) && !duplicate;
  const cropId = existing?.cropId || state.crops.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'))[0]?.id;
  const crop = getCrop(state, cropId);
  const bedId = existing?.bedId || state.beds[0]?.id;
  const bed = getBed(state, bedId);
  const season = existing?.season ?? state.settings.season;
  const varietyId = existing?.varietyId || '';
  const today = todayISO();
  const defaultSowDate = Number(season) === Number(today.slice(0, 4)) ? today : `${season}-03-01`;
  const sowDate = existing?.sowDate || defaultSowDate;
  const lengthM = existing?.lengthM ?? bed?.lengthM ?? 1;
  const rows = existing?.rows ?? suggestRows(bed, crop);
  const startType = existing ? getStartType(existing) : (Number(crop?.daysNursery) > 0 ? 'self' : 'direct');
  const rawNursery = existing?.daysNursery ?? crop?.daysNursery ?? 0;
  const daysNursery = startType === 'self'
    ? (Number(rawNursery) > 0 ? Number(rawNursery) : Math.max(1, Number(crop?.daysNursery) || 1))
    : 0;
  const daysToHarvest = existing?.daysToHarvest ?? crop?.daysToHarvest ?? 0;
  const harvestDays = existing?.harvestDays ?? crop?.harvestDays ?? 0;
  const notes = existing?.notes || '';
  const selectedItineraries = new Set(Array.isArray(existing?.itineraryIds) ? existing.itineraryIds : []);
  const title = duplicate ? 'Duplicar siembra' : isEdit ? 'Editar siembra' : 'Nueva siembra';
  const subtitle = duplicate
    ? 'Se creará una nueva siembra con los mismos datos. Ajusta fechas, bancal o variedad antes de guardar.'
    : `Temporada ${season}. Surco calculará la siembra, el trasplante y la cosecha según el tipo de inicio.`;
  const sortedCrops = state.crops.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));

  openModal(formModal({
    form: 'planting',
    eyebrow: 'Plan de cultivos',
    title,
    subtitle,
    body: `
      <input type="hidden" name="id" value="${esc(isEdit ? existing.id : '')}">
      <input type="hidden" name="season" value="${esc(season)}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.crop'))}</span>
          <select id="pf-crop" name="cropId" required>
            ${sortedCrops.map((item) => `<option value="${esc(item.id)}" ${item.id === cropId ? 'selected' : ''}>${esc(item.icon || '🌱')} ${esc(item.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.variety'))}</span>
          <select id="pf-variety" name="varietyId">
            ${varietyOptions(state, cropId, varietyId)}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.bed'))}</span>
          <select id="pf-bed" name="bedId" required>
            ${bedOptions(state, bedId)}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.startType'))}</span>
          <select id="pf-start" name="startType" required>
            ${startTypeOptions(startType)}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span id="pf-sow-label">Fecha de siembra o plantación</span>
          <input id="pf-sow" type="date" name="sowDate" value="${esc(sowDate)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.length'))}</span>
          <input id="pf-length" type="number" name="lengthM" value="${esc(lengthM)}" min="0.1" step="0.1" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.rows'))}</span>
          <input id="pf-rows" type="number" name="rows" value="${esc(rows)}" min="1" step="1" required>
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.daysNursery'))}</span>
          <input id="pf-nursery" type="number" name="daysNursery" value="${esc(daysNursery)}" min="${startType === 'self' ? '1' : '0'}" step="1" ${startType === 'self' ? 'required' : 'disabled'}>
          <small class="hint">Solo para plántulas hechas en casa.</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.daysToHarvest'))}</span>
          <input id="pf-harvest" type="number" name="daysToHarvest" value="${esc(daysToHarvest)}" min="0" step="1" required>
          <small class="hint">Desde el trasplante o, si días en semillero es 0, desde la siembra.</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.harvestDurationDays'))}</span>
          <input id="pf-duration" type="number" name="harvestDays" value="${esc(harvestDays)}" min="0" step="1" required>
        </label>
      </div>
      <p class="hint">La siembra directa no usa semillero. Las plántulas compradas se plantan directamente en el bancal. Las plántulas hechas en casa necesitan al menos 1 día de semillero.</p>
      <div class="planting-preview" id="pf-preview"></div>
      <div class="planting-rotation" id="pf-rotation"></div>
      <div class="planting-climate" id="pf-climate"></div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="Observaciones de esta siembra...">${esc(notes)}</textarea>
      </label>
      <fieldset class="itinerary-picker">
        <legend>Itinerarios de tareas</legend>
        <p class="hint">Marca las plantillas que quieres aplicar a esta siembra. Sus tareas aparecerán en Tareas y en el calendario con fechas relativas a la siembra.</p>
        ${state.itineraries?.length
          ? `<div class="check-list">
              ${state.itineraries.map((itinerary) => `
                <label class="check-item">
                  <input type="checkbox" name="itineraryIds" value="${esc(itinerary.id)}" ${selectedItineraries.has(itinerary.id) ? 'checked' : ''}>
                  <span class="check-item-body">
                    <strong>${esc(itinerary.name)}</strong>
                    <small>${(itinerary.tasks || []).length} ${(itinerary.tasks || []).length === 1 ? 'tarea' : 'tareas'}${itinerary.description ? ` · ${esc(itinerary.description)}` : ''}</small>
                  </span>
                </label>
              `).join('')}
            </div>`
          : '<p class="hint">No hay itinerarios todavía. Puedes crearlos en la sección Itinerarios.</p>'}
      </fieldset>
    `,
    submitLabel: isEdit ? 'Guardar cambios' : duplicate ? 'Crear copia' : 'Añadir siembra',
  }));
  wirePlantingForm();
}

function wirePlantingForm() {
  const form = modalRoot.querySelector('form[data-form="planting"]');
  if (!form) return;
  const field = (id) => form.querySelector(`#${id}`);
  const cropSelect = field('pf-crop');
  const varietySelect = field('pf-variety');
  const bedSelect = field('pf-bed');
  const startSelect = field('pf-start');
  const sowInput = field('pf-sow');
  const sowLabel = field('pf-sow-label');
  const lengthInput = field('pf-length');
  const rowsInput = field('pf-rows');
  const nurseryInput = field('pf-nursery');
  const harvestInput = field('pf-harvest');
  const durationInput = field('pf-duration');
  const hiddenId = form.querySelector('input[name="id"]');
  const hiddenSeason = form.querySelector('input[name="season"]');
  const preview = field('pf-preview');
  const rotation = field('pf-rotation');
  const climateNotice = field('pf-climate');
  const state = getState();
  const climate = normalizeClimate(state.climate);

  function updateVarietyOptions() {
    const current = varietySelect.value;
    const cropId = cropSelect.value;
    const options = state.varieties.filter((variety) => variety.cropId === cropId);
    varietySelect.innerHTML = `<option value="">${esc(t('forms.noVariety'))}</option>${options.map((variety) => `<option value="${esc(variety.id)}" ${variety.id === current ? 'selected' : ''}>${esc(variety.name)}</option>`).join('')}`;
  }

  function applyCropDefaults() {
    const crop = getCrop(state, cropSelect.value);
    if (!crop) return;
    harvestInput.value = crop.daysToHarvest ?? 0;
    durationInput.value = crop.harvestDays ?? 0;
    const bed = getBed(state, bedSelect.value);
    rowsInput.value = suggestRows(bed, crop);
    const currentType = startSelect.value;
    const nextType = currentType === 'bought' ? 'bought' : (Number(crop.daysNursery) > 0 ? 'self' : 'direct');
    startSelect.value = nextType;
    syncStartTypeState({ setDefaultNursery: true });
  }

  function updateSowLabel() {
    const startType = startSelect.value;
    sowLabel.textContent = startType === 'bought'
      ? 'Fecha de plantación'
      : startType === 'self'
        ? 'Fecha de siembra en semillero'
        : 'Fecha de siembra directa';
  }

  function syncStartTypeState({ setDefaultNursery = false } = {}) {
    const startType = startSelect.value;
    const self = startType === 'self';
    nurseryInput.disabled = !self;
    nurseryInput.required = self;
    if (self) {
      nurseryInput.min = '1';
      if (setDefaultNursery || toNum(nurseryInput.value, 0) <= 0) {
        const crop = getCrop(state, cropSelect.value);
        nurseryInput.value = Math.max(1, Number(crop?.daysNursery) || 1);
      }
    } else {
      nurseryInput.value = 0;
      nurseryInput.min = '0';
    }
    updateSowLabel();
  }

  function updatePreview() {
    const crop = getCrop(state, cropSelect.value);
    const bed = getBed(state, bedSelect.value);
    const sowDate = sowInput.value;
    const lengthM = toNum(lengthInput.value, 0);
    const rows = Math.max(1, Math.round(toNum(rowsInput.value, 1)));
    const startType = startSelect.value;
    const daysNursery = startType === 'self' ? Math.max(0, toNum(nurseryInput.value, 0)) : 0;
    const daysToHarvest = Math.max(0, toNum(harvestInput.value, 0));
    const harvestDays = Math.max(0, toNum(durationInput.value, 0));
    const dates = computeDates({ sowDate, daysNursery, daysToHarvest, harvestDays });
    const temp = {
      id: hiddenId.value || '__preview__',
      cropId: cropSelect.value,
      varietyId: varietySelect.value || null,
      bedId: bedSelect.value,
      season: Number(hiddenSeason.value),
      sowDate,
      lengthM,
      rows,
      startType,
      daysNursery,
      daysToHarvest,
      harvestDays,
      ...dates,
    };
    const metrics = plantingMetrics(state, temp);
    if (!crop || !bed || !sowDate) {
      preview.innerHTML = '<span class="hint">Elige cultivo, bancal y fecha para ver las fechas calculadas.</span>';
      rotation.innerHTML = '';
      updateClimateNotice();
      return;
    }
    const seed = seedNeeds(state, temp);
    let seedSummary = '';
    if (seed.startType === 'bought') {
      seedSummary = `${seed.plantsToOrder} ${seed.plantsToOrder === 1 ? 'plantón a comprar' : 'plantones a comprar'}`;
    } else if (!seed.seedDataComplete) {
      seedSummary = 'Semillas: faltan datos del cultivo';
    } else if (seed.startType === 'self') {
      const trays = seed.trayDataComplete
        ? `${seed.traysToStart} ${seed.traysToStart === 1 ? 'bandeja' : 'bandejas'}`
        : 'bandeja sin tamaño';
      seedSummary = `${formatNumber(seed.seedsToBuy, 0)} semillas · ${trays} · ${formatNumber(seed.grams, 2)} g`;
    } else {
      seedSummary = `${formatNumber(seed.seedsToBuy, 0)} semillas · ${formatNumber(seed.grams, 2)} g`;
    }
    preview.innerHTML = `
      <div class="preview-dates">
        ${startType === 'self'
          ? `<span><strong>Semillero</strong> ${formatDate(sowDate, { year: true })}</span>
             <span><strong>Trasplante</strong> ${formatDate(dates.transplantDate, { year: true })}</span>`
          : startType === 'bought'
            ? `<span><strong>Plantación</strong> ${formatDate(sowDate, { year: true })}</span>`
            : `<span><strong>Siembra directa</strong> ${formatDate(sowDate, { year: true })}</span>`}
        <span><strong>Cosecha</strong> ${formatDate(dates.harvestStart, { year: true })} → ${formatDate(dates.harvestEnd, { year: true })}</span>
      </div>
      <div class="preview-metrics">
        <span>${metrics.plants} ${metrics.plants === 1 ? 'planta' : 'plantas'}</span>
        <span>${formatNumber(metrics.areaM2, 1)} m²</span>
        <span>${metrics.yieldKg > 0 ? `~${formatNumber(metrics.yieldKg, 1)} kg` : 'Sin rendimiento estimado'}</span>
        <span>${seedSummary}</span>
      </div>
    `;
    const conflict = rotationConflict(state, temp);
    const sun = sunCompatibility(state, temp);
    const advice = associationAdvice(state, temp, hiddenId.value || null);
    const cover = bedCoverOverlap(state, temp);
    const agronomy = [];
    if (sun && !sun.ok) {
      agronomy.push(`
        <div class="rotation-warning">
          ${icon('sun', 15)}
          <p>El bancal es <strong>${esc(sun.haveLabel)}</strong> y este cultivo necesita <strong>${esc(sun.needLabel)}</strong>.</p>
        </div>
      `);
    }
    if (cover) {
      agronomy.push(`
        <div class="rotation-warning">
          ${icon('leaf', 15)}
          <p>El bancal tiene <strong>${esc(bedCoverKindLabel(cover.kind).toLowerCase())}</strong>${cover.species ? ` de ${esc(cover.species)}` : ''} del ${formatDate(cover.fromDate, { year: true })} al ${formatDate(cover.toDate, { year: true })}. Revisa si las fechas se solapan con la siembra.</p>
        </div>
      `);
    }
    for (const item of advice) {
      agronomy.push(`
        <div class="rotation-warning association-advice ${item.type === 'bad' ? 'is-bad' : 'is-good'}">
          ${icon(item.type === 'bad' ? 'alert' : 'leaf', 15)}
          <p><strong>${cropIconContent(item.crop, 16)} ${esc(item.crop.name)}</strong>: ${esc(associationTypeLabel(item.type))}. ${esc(item.notes || '')}</p>
        </div>
      `);
    }
    if (conflict) {
      rotation.innerHTML = `
        <div class="rotation-warning">
          ${icon('alert', 15)}
          <p><strong>${esc(conflict.family)}</strong> ya estuvo en este bancal en ${conflict.prior.season}. Repetir familia con ${conflict.gapYears} ${conflict.gapYears === 1 ? 'año' : 'años'} de diferencia puede favorecer plagas.</p>
        </div>
        ${agronomy.join('')}
      `;
    } else {
      rotation.innerHTML = `
        <div class="rotation-ok">${icon('check', 15)}<p>Sin conflictos de rotación para este bancal.</p></div>
        ${agronomy.join('')}
      `;
    }
    updateClimateNotice();
  }

  function updateClimateNotice() {
    if (!climateNotice) return;
    const crop = getCrop(state, cropSelect.value);
    const sowDate = sowInput.value;
    if (!crop || !sowDate) {
      climateNotice.innerHTML = '';
      return;
    }
    const startType = startSelect.value;
    const daysNursery = startType === 'self' ? Math.max(0, toNum(nurseryInput.value, 0)) : 0;
    const daysToHarvest = Math.max(0, toNum(harvestInput.value, 0));
    const harvestDays = Math.max(0, toNum(durationInput.value, 0));
    const dates = computeDates({ sowDate, daysNursery, daysToHarvest, harvestDays });
    const temp = {
      id: hiddenId.value || '__preview__',
      cropId: cropSelect.value,
      bedId: bedSelect.value,
      season: Number(hiddenSeason.value),
      sowDate,
      startType,
      daysNursery,
      daysToHarvest,
      harvestDays,
      ...dates,
    };
    const advice = plantingClimateAdvice(temp, crop, climate);
    if (!advice) {
      climateNotice.innerHTML = '';
      return;
    }
    if (!advice.warnings.length) {
      climateNotice.innerHTML = `<p class="hint climate-ok">${icon('check', 14)} Dentro de la ventana climática recomendada para ${esc(crop.name)}.</p>`;
      return;
    }
    const items = advice.warnings.map((warning) => `
      <li>${esc(warning.message)} Ventana: ${formatDate(isoFromDate(warning.window.start))}–${formatDate(isoFromDate(warning.window.end))}.</li>
    `).join('');
    climateNotice.innerHTML = `
      <div class="callout warn">
        <div class="callout-title">Aviso de clima</div>
        <ul>${items}</ul>
        <p class="hint">Puedes continuar; Surco no bloquea la siembra.</p>
      </div>
    `;
  }

  cropSelect.addEventListener('change', () => {
    updateVarietyOptions();
    applyCropDefaults();
    updatePreview();
  });
  bedSelect.addEventListener('change', () => {
    const bed = getBed(state, bedSelect.value);
    if (bed && !hiddenId.value) lengthInput.value = bed.lengthM;
    rowsInput.value = suggestRows(bed, getCrop(state, cropSelect.value));
    updatePreview();
  });
  startSelect.addEventListener('change', () => {
    syncStartTypeState();
    updatePreview();
  });
  form.addEventListener('input', (event) => {
    if (['pf-crop', 'pf-bed', 'pf-variety', 'pf-start'].includes(event.target.id)) return;
    updatePreview();
  });
  form.addEventListener('change', (event) => {
    if (['pf-crop', 'pf-bed', 'pf-start'].includes(event.target.id)) return;
    updatePreview();
  });
  form.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (['submit', 'button', 'checkbox', 'radio'].includes(target.type)) return;
    /* En iPad, el botón Intro del teclado envía el formulario. Evita que se cierre
       la ficha mientras se editan filas, medidas o fechas. */
    event.preventDefault();
  });
  syncStartTypeState();
  updatePreview();
}

function harvestPlantingOptions(state, plantings, selectedId) {
  const bySeason = new Map();
  for (const planting of plantings) {
    const season = Number(planting.season);
    if (!bySeason.has(season)) bySeason.set(season, []);
    bySeason.get(season).push(planting);
  }
  return [...bySeason.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([season, items]) => `
      <optgroup label="Temporada ${esc(season)}">
        ${items.map((planting) => {
          const crop = getCrop(state, planting.cropId);
          const variety = getVariety(state, planting.varietyId);
          const bed = getBed(state, planting.bedId);
          const label = `${crop?.icon || '🌱'} ${crop?.name || 'Cultivo'}${variety ? ` · ${variety.name}` : ''} · ${bed?.name || 'Sin bancal'}`;
          return `<option value="${esc(planting.id)}" ${planting.id === selectedId ? 'selected' : ''}>${esc(label)}</option>`;
        }).join('')}
      </optgroup>
    `)
    .join('');
}

function openHarvestModal(harvestId = null) {
  const state = getState();
  const existing = harvestId ? (state.harvests || []).find((item) => item.id === harvestId) : null;
  if (harvestId && !existing) {
    showToast(t('toast.auto8'), 'danger');
    return;
  }
  const activeSeason = state.settings.season;
  const filterAll = (ui.harvests.season || 'current') === 'all';
  const plantings = state.plantings
    .filter((planting) => filterAll || Number(planting.season) === Number(activeSeason))
    .slice()
    .sort((a, b) => (
      Number(b.season) - Number(a.season)
      || String(getCrop(state, a.cropId)?.name || '').localeCompare(String(getCrop(state, b.cropId)?.name || ''), 'es')
      || String(getBed(state, a.bedId)?.name || '').localeCompare(String(getBed(state, b.bedId)?.name || ''), 'es')
    ));
  if (existing && !plantings.some((planting) => planting.id === existing.plantingId)) {
    const extra = state.plantings.find((planting) => planting.id === existing.plantingId);
    if (extra) plantings.push(extra);
  }
  if (plantings.length === 0) {
    showToast(t('toast.auto9'), 'danger');
    return;
  }

  const plantingId = existing?.plantingId || plantings[0].id;
  const date = existing?.date || todayISO();
  const quantity = existing?.quantity ?? '';
  const unit = existing?.unit || 'kg';
  const quality = existing?.quality || '';
  const workMinutes = existing?.workMinutes ?? '';
  const price = existing?.price ?? '';
  const notes = existing?.notes || '';

  openModal(formModal({
    form: 'harvest',
    eyebrow: 'Cosechas',
    title: existing ? 'Editar cosecha' : 'Nueva cosecha',
    subtitle: 'Asocia la recolección a una siembra. Los kilos y gramos se usan para comparar con el rendimiento estimado; el resto de unidades se muestran sin convertir.',
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <label class="field">
        <span>${esc(t('ui.label.sowing'))}</span>
        <select id="hf-planting" name="plantingId" required>
          ${harvestPlantingOptions(state, plantings, plantingId)}
        </select>
      </label>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.harvestDate'))}</span>
          <input id="hf-date" type="date" name="date" value="${esc(date)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.quantity'))}</span>
          <input id="hf-quantity" type="number" name="quantity" value="${esc(quantity)}" min="0.01" step="0.01" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.unit'))}</span>
          <select id="hf-unit" name="unit" required>
            ${HARVEST_UNITS.map((item) => `<option value="${item.id}" ${item.id === unit ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.qualityOptional'))}</span>
          <select name="quality">
            <option value="">Sin indicar</option>
            ${HARVEST_QUALITIES.map((item) => `<option value="${esc(item)}" ${item === quality ? 'selected' : ''}>${esc(item)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.workTimeMin'))}</span>
          <input id="hf-minutes" type="number" name="workMinutes" value="${esc(workMinutes)}" min="0" step="5">
        </label>
      </div>
      <label class="field">
        <span id="hf-price-label">Precio de venta (€/kg)</span>
        <input id="hf-price" type="number" name="price" value="${esc(price)}" min="0" step="0.01" placeholder="Opcional">
        <small class="hint">En kg y g se interpreta como €/kg; en unidades, manojos o litros, como €/unidad. Si lo dejas vacío se usa el precio orientativo del cultivo.</small>
      </label>
      <p class="hint">Solo las cosechas en kg o g se convierten a kilos para compararlas con el rendimiento estimado. Unidades, manojos y litros se guardan como cifras independientes.</p>
      <div class="planting-preview" id="hf-preview"></div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="Calidad, incidencias, destino de la cosecha...">${esc(notes)}</textarea>
      </label>
    `,
    submitLabel: existing ? 'Guardar cambios' : 'Registrar cosecha',
  }));
  wireHarvestForm();
}

function wireHarvestForm() {
  const form = modalRoot.querySelector('form[data-form="harvest"]');
  if (!form) return;
  const plantingSelect = form.querySelector('#hf-planting');
  const dateInput = form.querySelector('#hf-date');
  const hiddenId = form.querySelector('input[name="id"]');
  const preview = form.querySelector('#hf-preview');
  const unitSelect = form.querySelector('#hf-unit');
  const priceLabel = form.querySelector('#hf-price-label');
  const state = getState();

  function updatePriceLabel() {
    if (!priceLabel) return;
    const unit = HARVEST_UNITS.find((item) => item.id === unitSelect.value);
    priceLabel.textContent = unit && unit.toKg != null
      ? 'Precio de venta (€/kg)'
      : 'Precio de venta (€/unidad)';
  }

  function updatePreview() {
    updatePriceLabel();
    const planting = state.plantings.find((item) => item.id === plantingSelect.value);
    if (!planting) {
      preview.innerHTML = '<span class="hint">Selecciona una siembra para ver su rendimiento estimado.</span>';
      return;
    }
    const metrics = plantingMetrics(state, planting);
    const totals = plantingHarvestTotals(state, planting.id, hiddenId.value || null);
    const otherUnits = HARVEST_UNITS
      .filter((unit) => unit.toKg == null && totals.units[unit.id] > 0)
      .map((unit) => `${formatNumber(totals.units[unit.id], 2)} ${unit.label}`)
      .join(' · ');
    const date = dateInput.value;
    const end = planting.harvestEnd || planting.harvestStart;
    const outside = Boolean(date && planting.harvestStart && (date < planting.harvestStart || date > end));
    preview.innerHTML = `
      <div class="preview-dates">
        <span><strong>Ventana</strong> ${formatDate(planting.harvestStart, { year: true })} → ${formatDate(end, { year: true })}</span>
        <span><strong>Estimado</strong> ${metrics.yieldKg > 0 ? `${formatNumber(metrics.yieldKg, 1)} kg` : 'Sin estimación'}</span>
        <span><strong>Cosechado hasta ahora</strong> ${formatNumber(totals.kg, 1)} kg</span>
        ${outside ? '<span class="badge badge-warn">Fuera de la ventana prevista</span>' : ''}
      </div>
      <div class="preview-metrics">
        <span>${metrics.plants} ${metrics.plants === 1 ? 'planta' : 'plantas'}</span>
        <span>${formatNumber(metrics.areaM2, 1)} m²</span>
        <span>${formatMinutes(totals.workMinutes)} trabajados</span>
        ${otherUnits ? `<span>${otherUnits}</span>` : ''}
      </div>
    `;
  }

  plantingSelect.addEventListener('change', updatePreview);
  dateInput.addEventListener('input', updatePreview);
  form.addEventListener('change', (event) => {
    if (event.target.id === 'hf-planting') return;
    updatePreview();
  });
  form.addEventListener('input', (event) => {
    if (event.target.id === 'hf-date') return;
    updatePreview();
  });
  updatePreview();
}

function defaultRecordDate(season) {
  const today = todayISO();
  return Number(season) === Number(today.slice(0, 4)) ? today : `${season}-03-01`;
}

function openLaborModal(laborId = null) {
  const state = getState();
  const existing = laborId ? (state.labor || []).find((item) => item.id === laborId) : null;
  if (laborId && !existing) {
    showToast(t('toast.auto10'), 'danger');
    return;
  }
  const season = existing?.season ?? state.settings.season;
  const date = existing?.date || defaultRecordDate(season);
  const description = existing?.description || '';
  const plantingId = existing?.plantingId || '';
  const minutes = existing?.minutes ?? '';
  const hourlyRate = existing?.hourlyRate ?? state.settings.laborRate;
  const notes = existing?.notes || '';

  openModal(formModal({
    form: 'labor',
    eyebrow: 'Mano de obra',
    title: existing ? 'Editar labor' : 'Nueva labor',
    subtitle: 'Anota el tiempo de una labor. Puedes vincularla a una siembra o dejarla como trabajo general.',
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <input type="hidden" name="season" value="${esc(season)}">
      <label class="field">
        <span>${esc(t('ui.label.description'))}</span>
        <input id="lf-description" type="text" name="description" value="${esc(description)}" maxlength="120" placeholder="Preparar el bancal, desherbar, regar..." required autocomplete="off">
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input id="lf-date" type="date" name="date" value="${esc(date)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.sowingOptional'))}</span>
          <select id="lf-planting" name="plantingId">
            <option value="">Sin vincular · labor general</option>
            ${harvestPlantingOptions(state, state.plantings, plantingId)}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.timeMin'))}</span>
          <input id="lf-minutes" type="number" name="minutes" value="${esc(minutes)}" min="1" step="1" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.hourlyCost'))}</span>
          <input id="lf-rate" type="number" name="hourlyRate" value="${esc(hourlyRate)}" min="0" step="0.5" required>
        </label>
      </div>
      <p class="hint" id="labor-preview"></p>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="Personas, herramientas, incidencias...">${esc(notes)}</textarea>
      </label>
    `,
    submitLabel: existing ? 'Guardar cambios' : 'Guardar labor',
  }));
  wireLaborForm();
}

function wireLaborForm() {
  const form = modalRoot.querySelector('form[data-form="labor"]');
  if (!form) return;
  const minutesInput = form.querySelector('#lf-minutes');
  const rateInput = form.querySelector('#lf-rate');
  const preview = form.querySelector('#labor-preview');
  const update = () => {
    const minutes = toNum(minutesInput.value);
    const rate = toNum(rateInput.value);
    preview.textContent = `Coste estimado: ${formatMoney((minutes / 60) * rate)}`;
  };
  form.addEventListener('input', update);
  update();
}

function openCostModal(costId = null) {
  const state = getState();
  const existing = costId ? (state.costs || []).find((item) => item.id === costId) : null;
  if (costId && !existing) {
    showToast(t('toast.auto11'), 'danger');
    return;
  }
  const season = existing?.season ?? state.settings.season;
  const date = existing?.date || defaultRecordDate(season);
  const description = existing?.description || '';
  const category = existing?.category || 'seeds';
  const amount = existing?.amount ?? '';
  const plantingId = existing?.plantingId || '';
  const notes = existing?.notes || '';

  openModal(formModal({
    form: 'cost',
    eyebrow: 'Costes',
    title: existing ? 'Editar coste' : 'Nuevo coste',
    subtitle: 'Añade un gasto de la temporada. Si lo vinculas a una siembra, se asignará a su cultivo; si no, se contabilizará como gasto general.',
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <input type="hidden" name="season" value="${esc(season)}">
      <label class="field">
        <span>${esc(t('ui.label.description'))}</span>
        <input id="cf-description" type="text" name="description" value="${esc(description)}" maxlength="120" placeholder="Semillas, mantillo, riego..." required autocomplete="off">
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input id="cf-date" type="date" name="date" value="${esc(date)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.category'))}</span>
          <select id="cf-category" name="category" required>
            ${COST_CATEGORIES.map((item) => `<option value="${esc(item.id)}" ${item.id === category ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.amount'))}</span>
          <input id="cf-amount" type="number" name="amount" value="${esc(amount)}" min="0.01" step="0.01" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.sowingOptional'))}</span>
          <select id="cf-planting" name="plantingId">
            <option value="">Sin vincular · coste general</option>
            ${harvestPlantingOptions(state, state.plantings, plantingId)}
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="Proveedor, cantidad, factura...">${esc(notes)}</textarea>
      </label>
    `,
    submitLabel: existing ? 'Guardar cambios' : 'Guardar coste',
  }));
}

function downloadCsv(result) {
  downloadFile(result.filename, `\ufeff${result.content}`, 'text/csv;charset=utf-8');
}

function openBatchMoveModal() {
  const state = getState();
  const selected = ui.plan.selected || [];
  if (!selected.length) {
    showToast(t('toast.auto12'), 'danger');
    return;
  }
  if (!state.beds.length) {
    showToast(t('toast.auto13'), 'danger');
    return;
  }
  openModal(formModal({
    form: 'batch-move',
    eyebrow: 'Edición por lotes',
    title: 'Mover a bancal',
    subtitle: `${selected.length} ${selected.length === 1 ? 'siembra seleccionada' : 'siembras seleccionadas'}. Elige el bancal de destino.`,
    body: `
      <label class="field">
        <span>${esc(t('ui.label.destinationBed'))}</span>
        <select id="bm-bed" name="bedId" required>${bedOptions(state, '')}</select>
      </label>
      <p class="hint">Se actualizará el bancal de cada siembra seleccionada. Las fechas, el cultivo y la variedad no cambian.</p>
    `,
    submitLabel: 'Mover siembras',
  }));
}

function openBatchSeasonModal() {
  const state = getState();
  const selected = ui.plan.selected || [];
  if (!selected.length) {
    showToast(t('toast.auto12'), 'danger');
    return;
  }
  const target = Number(state.settings.season) + 1;
  openModal(formModal({
    form: 'batch-season',
    eyebrow: 'Edición por lotes',
    title: 'Cambiar temporada',
    subtitle: `${selected.length} ${selected.length === 1 ? 'siembra seleccionada' : 'siembras seleccionadas'}. Las fechas se ajustan al mismo día y mes de la temporada destino.`,
    body: `
      <label class="field">
        <span>${esc(t('ui.label.targetSeason'))}</span>
        <input id="bs-season" type="number" name="season" value="${target}" min="1900" max="2200" step="1" required>
      </label>
      <p class="hint">Las labores y costes vinculados a esas siembras también pasarán a la temporada destino. Las cosechas ya registradas siguen vinculadas a la siembra.</p>
    `,
    submitLabel: 'Cambiar temporada',
  }));
}

function openBatchShiftModal() {
  const state = getState();
  const selected = ui.plan.selected || [];
  if (!selected.length) {
    showToast(t('toast.auto12'), 'danger');
    return;
  }
  openModal(formModal({
    form: 'batch-shift',
    eyebrow: 'Edición por lotes',
    title: 'Desplazar fechas',
    subtitle: `${selected.length} ${selected.length === 1 ? 'siembra seleccionada' : 'siembras seleccionadas'}. Se moverán la siembra, el trasplante y la cosecha.`,
    body: `
      <label class="field">
        <span>${esc(t('ui.label.shiftDays'))}</span>
        <input id="bd-days" type="number" name="days" value="7" min="-3650" max="3650" step="1" required>
      </label>
      <p class="hint">Usa un número negativo para adelantar las fechas. El cambio se aplica a la fecha de siembra o plantación y se recalculan las demás.</p>
    `,
    submitLabel: 'Desplazar fechas',
  }));
}

function openDuplicateSeasonModal() {
  const state = getState();
  const sourceSeason = Number(state.settings.season);
  const count = state.plantings.filter((planting) => Number(planting.season) === sourceSeason).length;
  if (!count) {
    showToast(t('errors.noPlantingsInSeason', { season: sourceSeason }), 'danger');
    return;
  }
  const target = sourceSeason + 1;
  openModal(formModal({
    form: 'duplicate-season',
    eyebrow: 'Temporada',
    title: 'Duplicar temporada',
    subtitle: `Se copiarán ${count} ${count === 1 ? 'siembra' : 'siembras'} de ${sourceSeason} a la temporada destino.`,
    body: `
      <label class="field">
        <span>${esc(t('ui.label.targetSeason'))}</span>
        <input id="ds-season" type="number" name="toSeason" value="${target}" min="1900" max="2200" step="1" required>
      </label>
      <p class="hint">Las fechas se ajustan al mismo día y mes de la temporada destino. Se mantienen las observaciones de cada siembra y los itinerarios aplicados. No se copian las notas del cuaderno, ni cosechas, labores o costes.</p>
    `,
    submitLabel: 'Duplicar temporada',
  }));
}

function openTaskModal(prefillDate = todayISO(), taskId = null) {
  const state = getState();
  const existing = taskId ? state.manualTasks.find((task) => task.id === taskId) : null;
  if (taskId && !existing) {
    showToast(t('toast.auto14'), 'danger');
    return;
  }
  const isEdit = Boolean(existing);
  const recurrence = existing?.recurrence || 'none';
  const repeatUntil = existing?.repeatUntil || '';
  const dueDate = existing?.dueDate || prefillDate;
  openModal(formModal({
    form: 'task',
    eyebrow: 'Tareas',
    title: isEdit ? 'Editar tarea' : 'Nueva tarea',
    subtitle: isEdit
      ? 'Cambia la fecha, el texto o la repetición. Si la tarea ya está hecha, la repetición se aplicará a las siguientes.'
      : 'Añade tareas manuales para riegos, compras, mantenimiento o lo que necesites recordar.',
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <label class="field">
        <span>${esc(t('ui.label.taskTitle'))}</span>
        <input name="title" type="text" maxlength="80" required autocomplete="off" placeholder="Ej. Comprar semillas de lechuga" value="${esc(existing?.title || '')}">
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input name="dueDate" type="date" value="${esc(dueDate)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.repeat'))}</span>
          <select id="tf-recurrence" name="recurrence">
            ${TASK_RECURRENCES.map((item) => `<option value="${item.id}" ${item.id === recurrence ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field" id="tf-until-field">
        <span>${esc(t('ui.label.repeatUntil'))}</span>
        <input id="tf-until" name="repeatUntil" type="date" value="${esc(repeatUntil)}">
        <small class="hint">Opcional. Si se deja vacío, la tarea se repite indefinidamente.</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="Detalles opcionales...">${esc(existing?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: isEdit ? 'Guardar cambios' : 'Añadir tarea',
  }));
  wireTaskForm();
}

function wireTaskForm() {
  const form = modalRoot.querySelector('form[data-form="task"]');
  if (!form) return;
  const recurrence = form.querySelector('#tf-recurrence');
  const until = form.querySelector('#tf-until');
  const untilField = form.querySelector('#tf-until-field');
  if (!recurrence || !until || !untilField) return;
  function update() {
    const none = recurrence.value === 'none';
    until.disabled = none;
    untilField.classList.toggle('is-disabled', none);
    if (none) until.value = '';
  }
  recurrence.addEventListener('change', update);
  update();
}

function openSeedStockModal(stockId = null) {
  const state = getState();
  const existing = stockId ? (state.seedStock || []).find((item) => item.id === stockId) : null;
  if (stockId && !existing) {
    showToast(t('toast.auto15'), 'danger');
    return;
  }
  const sortedCrops = state.crops.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  if (sortedCrops.length === 0) {
    showToast(t('toast.auto6'), 'danger');
    return;
  }
  const cropId = existing?.cropId || sortedCrops[0].id;
  const varietyId = existing?.varietyId || '';
  const isEdit = Boolean(existing);
  openModal(formModal({
    form: 'seed-stock',
    eyebrow: 'Stock de semillas',
    title: isEdit ? 'Editar semilla' : 'Añadir semilla',
    subtitle: 'Guarda lo que tienes y Surco lo descontará de las listas de compra.',
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.crop'))}</span>
          <select id="ss-crop" name="cropId" required>
            ${sortedCrops.map((crop) => `<option value="${esc(crop.id)}" ${crop.id === cropId ? 'selected' : ''}>${esc(crop.icon || '🌱')} ${esc(crop.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.variety'))}</span>
          <select id="ss-variety" name="varietyId">${varietyOptions(state, cropId, varietyId)}</select>
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.lotOrPacket'))}</span>
          <input name="label" type="text" maxlength="60" value="${esc(existing?.label || '')}" placeholder="Ej. Sobre 2026">
        </label>
        <label class="field">
          <span>${esc(t('ui.label.quantity'))}</span>
          <input name="quantity" type="number" min="0.01" step="0.01" value="${esc(existing?.quantity ?? 1)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.unit'))}</span>
          <select name="unit">
            ${SEED_STOCK_UNITS.map((unit) => `<option value="${unit.id}" ${unit.id === (existing?.unit || 'g') ? 'selected' : ''}>${esc(unit.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.supplier'))}</span>
          <input name="provider" type="text" maxlength="60" value="${esc(existing?.provider || '')}" placeholder="Opcional">
        </label>
        <label class="field">
          <span>${esc(t('ui.label.expires'))}</span>
          <input name="expiresOn" type="date" value="${esc(existing?.expiresOn || '')}">
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="Detalles opcionales...">${esc(existing?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: isEdit ? 'Guardar cambios' : 'Añadir semilla',
  }));
  wireSeedStockForm();
}

function wireSeedStockForm() {
  const form = modalRoot.querySelector('form[data-form="seed-stock"]');
  if (!form) return;
  const state = getState();
  const cropSelect = form.querySelector('#ss-crop');
  const varietySelect = form.querySelector('#ss-variety');
  if (!cropSelect || !varietySelect) return;
  cropSelect.addEventListener('change', () => {
    varietySelect.innerHTML = varietyOptions(state, cropSelect.value, '');
  });
}

function openNurseryModal(batchId = null) {
  const state = getState();
  const existing = batchId ? (state.nurseryBatches || []).find((item) => item.id === batchId) : null;
  if (batchId && !existing) {
    showToast(t('toast.auto16'), 'danger');
    return;
  }
  const sortedCrops = state.crops.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  if (sortedCrops.length === 0) {
    showToast(t('toast.auto6'), 'danger');
    return;
  }
  const cropId = existing?.cropId || sortedCrops[0].id;
  const crop = getCrop(state, cropId);
  const varietyId = existing?.varietyId || '';
  const season = existing?.season ?? state.settings.season;
  const sowDate = existing?.sowDate || defaultRecordDate(season);
  const trays = existing?.trays ?? 1;
  const trayCells = existing?.trayCells ?? Math.max(1, Number(crop?.trayCells) || 40);
  const seedsPerHole = Math.max(1, Number(crop?.seedsPerHole) || 1);
  const sownSeeds = existing?.sownSeeds ?? Math.max(1, Math.round(trays * trayCells * seedsPerHole));
  const germinated = existing?.germinated ?? 0;
  const transplanted = existing?.transplanted ?? 0;
  const transplantDate = existing?.transplantDate || '';
  const notes = existing?.notes || '';
  const isEdit = Boolean(existing);
  openModal(formModal({
    form: 'nursery',
    eyebrow: 'Semillero real',
    title: isEdit ? 'Editar semillero' : 'Registrar semillero',
    subtitle: 'Anota las bandejas reales, cuántas semillas sembraste y cómo va el nacimiento.',
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <input type="hidden" name="season" value="${esc(season)}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.crop'))}</span>
          <select id="nf-crop" name="cropId" required>
            ${sortedCrops.map((item) => `<option value="${esc(item.id)}" ${item.id === cropId ? 'selected' : ''}>${esc(item.icon || '🌱')} ${esc(item.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.variety'))}</span>
          <select id="nf-variety" name="varietyId">${varietyOptions(state, cropId, varietyId)}</select>
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.sowingDate'))}</span>
          <input id="nf-sow" name="sowDate" type="date" value="${esc(sowDate)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.trays'))}</span>
          <input id="nf-trays" name="trays" type="number" min="1" step="1" value="${esc(trays)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.cellsPerTray'))}</span>
          <input id="nf-cells" name="trayCells" type="number" min="1" step="1" value="${esc(trayCells)}" required>
        </label>
      </div>
      <p class="hint nursery-form-preview" id="nf-preview"></p>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.seedsSown'))}</span>
          <input id="nf-sown" name="sownSeeds" type="number" min="1" step="1" value="${esc(sownSeeds)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.germinated'))}</span>
          <input name="germinated" type="number" min="0" step="1" value="${esc(germinated)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.transplanted'))}</span>
          <input name="transplanted" type="number" min="0" step="1" value="${esc(transplanted)}" required>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.transplantDate'))}</span>
          <input name="transplantDate" type="date" value="${esc(transplantDate)}">
          <small class="hint">Opcional. Si está vacía, se muestra la fecha prevista según el cultivo.</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.notes'))}</span>
          <textarea name="notes" rows="2" placeholder="Sustrato, incidencias, observaciones...">${esc(notes)}</textarea>
        </label>
      </div>
    `,
    submitLabel: isEdit ? 'Guardar cambios' : 'Registrar semillero',
  }));
  wireNurseryForm(isEdit);
}

function wireNurseryForm(isEdit = false) {
  const form = modalRoot.querySelector('form[data-form="nursery"]');
  if (!form) return;
  const state = getState();
  const cropSelect = form.querySelector('#nf-crop');
  const varietySelect = form.querySelector('#nf-variety');
  const sowInput = form.querySelector('#nf-sow');
  const traysInput = form.querySelector('#nf-trays');
  const cellsInput = form.querySelector('#nf-cells');
  const sownInput = form.querySelector('#nf-sown');
  const preview = form.querySelector('#nf-preview');
  if (!cropSelect || !varietySelect || !sowInput || !traysInput || !cellsInput || !sownInput || !preview) return;
  sownInput.dataset.auto = isEdit ? '0' : '1';

  function suggestedSeeds() {
    const crop = getCrop(state, cropSelect.value);
    const seedsPerHole = Math.max(1, Number(crop?.seedsPerHole) || 1);
    return Math.max(1, Math.round((Number(traysInput.value) || 0) * (Number(cellsInput.value) || 0) * seedsPerHole));
  }

  function syncAutoSeeds() {
    if (sownInput.dataset.auto === '1') sownInput.value = suggestedSeeds();
  }

  function updatePreview() {
    const crop = getCrop(state, cropSelect.value);
    const trays = Math.max(0, Number(traysInput.value) || 0);
    const cells = Math.max(0, Number(cellsInput.value) || 0);
    const expected = crop?.daysNursery && sowInput.value
      ? addDays(sowInput.value, crop.daysNursery)
      : null;
    preview.textContent = `${trays} ${pluralize(trays, 'bandeja', 'bandejas')} × ${cells} celdas = ${trays * cells} celdas.`
      + `${expected ? ` Trasplante previsto: ${formatDate(expected, { year: true })}.` : ''}`
      + ` Semillas sugeridas: ${suggestedSeeds()}.`;
  }

  function updateVarietyOptions() {
    varietySelect.innerHTML = varietyOptions(state, cropSelect.value, '');
  }

  cropSelect.addEventListener('change', () => {
    const crop = getCrop(state, cropSelect.value);
    updateVarietyOptions();
    cellsInput.value = Math.max(1, Number(crop?.trayCells) || 40);
    sownInput.dataset.auto = '1';
    syncAutoSeeds();
    updatePreview();
  });
  sownInput.addEventListener('input', () => {
    sownInput.dataset.auto = '0';
  });
  traysInput.addEventListener('input', () => {
    syncAutoSeeds();
    updatePreview();
  });
  cellsInput.addEventListener('input', () => {
    syncAutoSeeds();
    updatePreview();
  });
  sowInput.addEventListener('change', updatePreview);
  updatePreview();
}

function openItineraryModal(itineraryId = null) {
  const state = getState();
  const existing = itineraryId ? getItinerary(state, itineraryId) : null;
  if (itineraryId && !existing) {
    showToast(t('toast.auto17'), 'danger');
    return;
  }
  const isEdit = Boolean(existing);
  openModal(formModal({
    form: 'itinerary',
    eyebrow: 'Tareas personalizadas',
    title: isEdit ? 'Editar itinerario' : 'Nuevo itinerario',
    subtitle: 'Ponle un nombre y una descripción. Después podrás añadir las tareas que lo componen.',
    body: `
      <input type="hidden" name="id" value="${esc(isEdit ? existing.id : '')}">
      <label class="field">
        <span>${esc(t('ui.label.itineraryName'))}</span>
        <input id="itf-name" name="name" type="text" maxlength="80" required autocomplete="off" value="${esc(existing?.name || '')}" placeholder="Ej. Cuidados del tomate">
      </label>
      <label class="field">
        <span>${esc(t('ui.label.descriptionOptional'))}</span>
        <textarea name="description" rows="2" placeholder="Para qué sirve o a qué cultivos lo aplicas...">${esc(existing?.description || '')}</textarea>
      </label>
    `,
    submitLabel: isEdit ? 'Guardar cambios' : 'Crear itinerario',
  }));
}

function openItineraryTaskModal(itineraryId, taskId = null) {
  const state = getState();
  const itinerary = getItinerary(state, itineraryId);
  if (!itinerary) {
    showToast(t('toast.auto17'), 'danger');
    return;
  }
  const existing = taskId ? (itinerary.tasks || []).find((task) => task.id === taskId) : null;
  if (taskId && !existing) {
    showToast(t('toast.auto18'), 'danger');
    return;
  }
  const isEdit = Boolean(existing);
  const days = existing ? Math.abs(Math.round(Number(existing.offsetDays) || 0)) : 0;
  const direction = existing && Number(existing.offsetDays) < 0 ? 'before' : 'after';
  openModal(formModal({
    form: 'itinerary-task',
    eyebrow: 'Itinerario',
    title: isEdit ? 'Editar tarea' : 'Añadir tarea',
    subtitle: `Tarea del itinerario «${itinerary.name}». La fecha se calculará al aplicarlo a cada siembra.`,
    body: `
      <input type="hidden" name="id" value="${esc(isEdit ? existing.id : '')}">
      <input type="hidden" name="itineraryId" value="${esc(itinerary.id)}">
      <label class="field">
        <span>${esc(t('ui.label.taskTitle'))}</span>
        <input name="title" type="text" list="itinerary-task-titles" maxlength="80" required autocomplete="off" value="${esc(existing?.title || '')}" placeholder="Ej. Tutorar">
        <datalist id="itinerary-task-titles">
          <option value="Revisar riego"></option>
          <option value="Escardar"></option>
          <option value="Acolchar"></option>
          <option value="Tutorar"></option>
          <option value="Podar chupones"></option>
          <option value="Abonar"></option>
          <option value="Tratar plagas"></option>
          <option value="Desherbar"></option>
        </datalist>
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.plantingMilestone'))}</span>
          <select name="anchor" required>
            ${ITINERARY_ANCHORS.map((anchor) => `<option value="${esc(anchor.id)}" ${anchor.id === (existing?.anchor || 'planting') ? 'selected' : ''}>${esc(anchor.label)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.milestoneRelation'))}</span>
          <select name="direction">
            <option value="after" ${direction === 'after' ? 'selected' : ''}>Después</option>
            <option value="before" ${direction === 'before' ? 'selected' : ''}>Antes</option>
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.daysDifference'))}</span>
        <input name="days" type="number" min="0" max="365" step="1" value="${esc(days)}" required>
        <small class="hint">Usa 0 para el mismo día. Por ejemplo, 7 días después del paso al bancal o 14 días antes del inicio de cosecha.</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notesOptional'))}</span>
        <textarea name="notes" rows="2" placeholder="Detalles para hacer la tarea...">${esc(existing?.notes || '')}</textarea>
      </label>
      <p class="hint">Si una siembra no tiene el hito elegido, por ejemplo «Siembra en semillero» en una siembra directa, esta tarea se omite para esa siembra.</p>
    `,
    submitLabel: isEdit ? 'Guardar tarea' : 'Añadir tarea',
  }));
}

function openItineraryApplyModal(itineraryId) {
  const state = getState();
  const itinerary = getItinerary(state, itineraryId);
  if (!itinerary) {
    showToast(t('toast.auto17'), 'danger');
    return;
  }
  const season = state.settings.season;
  const plantings = seasonPlantings(state, season);
  if (plantings.length === 0) {
    openModal(`
      ${modalHead('Itinerario', itinerary.name, `Temporada ${season}`)}
      <div class="modal-body">
        <p class="muted">No hay siembras en la temporada ${esc(season)}. Crea una siembra en el plan y vuelve a aplicar el itinerario.</p>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
      </div>
    `);
    return;
  }
  const selected = new Set(plantings.filter((planting) => (planting.itineraryIds || []).includes(itinerary.id)).map((planting) => planting.id));
  openModal(formModal({
    form: 'itinerary-apply',
    eyebrow: 'Itinerario',
    title: `Aplicar «${itinerary.name}»`,
    subtitle: `Marca las siembras de la temporada ${season} que deben recibir este itinerario.`,
    body: `
      <input type="hidden" name="itineraryId" value="${esc(itinerary.id)}">
      <div class="check-list itinerary-apply-list">
        ${plantings.map((planting) => {
          const crop = getCrop(state, planting.cropId);
          const variety = getVariety(state, planting.varietyId);
          const bed = getBed(state, planting.bedId);
          return `
            <label class="check-item">
              <input type="checkbox" name="plantingIds" value="${esc(planting.id)}" ${selected.has(planting.id) ? 'checked' : ''}>
              <span class="check-item-body">
                <strong>${cropIconContent(crop, 16)} ${esc(crop?.name || 'Cultivo')}${variety ? ` · ${esc(variety.name)}` : ''}</strong>
                <small>${esc(bed?.name || 'Sin bancal')} · Siembra ${esc(formatDate(planting.sowDate, { year: true }))}</small>
              </span>
            </label>
          `;
        }).join('')}
      </div>
      <p class="hint">Las tareas cuyo hito no exista en una siembra se omitirán para ella. Si desmarcas una siembra, dejarás de ver sus tareas de este itinerario.</p>
    `,
    submitLabel: 'Guardar aplicación',
  }));
}

function notePlantingOptions(state, selectedId) {
  const groups = new Map();
  for (const planting of state.plantings) {
    const season = Number(planting.season) || 0;
    if (!groups.has(season)) groups.set(season, []);
    groups.get(season).push(planting);
  }
  return [...groups.keys()]
    .sort((a, b) => b - a)
    .map((season) => {
      const options = groups.get(season)
        .slice()
        .sort((a, b) => String(b.sowDate).localeCompare(String(a.sowDate)))
        .map((planting) => {
          const crop = getCrop(state, planting.cropId);
          return `<option value="${esc(planting.id)}" ${planting.id === selectedId ? 'selected' : ''}>${esc(crop?.icon || '🌱')} ${esc(plantingLabel(state, planting))}</option>`;
        })
        .join('');
      return options ? `<optgroup label="Temporada ${esc(season)}">${options}</optgroup>` : '';
    })
    .join('');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la foto.'));
    reader.readAsDataURL(file);
  });
}

async function compressNotePhoto(file) {
  if (!file) throw new Error(t('form.photoRequired'));
  if (!String(file.type || '').startsWith('image/')) {
    throw new Error(t('form.notImage'));
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error(t('form.imageTooLarge'));
  }
  const dataUrl = await readFileAsDataUrl(file);
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo interpretar la imagen.'));
    img.src = dataUrl;
  });
  const render = (limit, quality) => {
    const widthBase = image.naturalWidth || 1;
    const heightBase = image.naturalHeight || 1;
    const scale = Math.min(1, limit / Math.max(widthBase, heightBase));
    const width = Math.max(1, Math.round(widthBase * scale));
    const height = Math.max(1, Math.round(heightBase * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  };
  let output = render(NOTE_PHOTO_MAX_SIDE, 0.72);
  if (output.length > NOTE_PHOTO_MAX_CHARS) {
    output = render(Math.round(NOTE_PHOTO_MAX_SIDE * 0.78), 0.62);
  }
  if (output.length > NOTE_PHOTO_MAX_CHARS) {
    throw new Error(t('form.photoStillTooLarge'));
  }
  return output;
}

function openNoteModal(noteId = null) {
  const state = getState();
  const existing = noteId ? (state.notes || []).find((note) => note.id === noteId) : null;
  if (noteId && !existing) {
    showToast(t('toast.auto19'), 'danger');
    return;
  }
  const isEdit = Boolean(existing);
  const photo = existing?.photo || '';
  openModal(formModal({
    form: 'note',
    eyebrow: 'Cuaderno',
    title: isEdit ? 'Editar nota' : 'Nueva nota',
    subtitle: 'Fecha, texto y, si quieres, una foto. Puedes vincular la nota a una siembra o dejarla como apunte general.',
    body: `
      <input type="hidden" name="id" value="${esc(isEdit ? existing.id : '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input id="note-date" name="date" type="date" value="${esc(existing?.date || todayISO())}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.relatedPlanting'))}</span>
          <select name="plantingId" id="note-planting">
            <option value="">Nota general</option>
            ${notePlantingOptions(state, existing?.plantingId || '')}
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.title'))}</span>
        <input name="title" type="text" maxlength="100" required autocomplete="off" value="${esc(existing?.title || '')}" placeholder="Ej. Primeros frutos cuajados">
      </label>
      <label class="field">
        <span>${esc(t('ui.label.text'))}</span>
        <textarea name="text" rows="3" maxlength="4000" placeholder="Observaciones, incidencias, tratamientos...">${esc(existing?.text || '')}</textarea>
      </label>
      <div class="note-photo-field">
        <span class="field-label">Foto (opcional)</span>
        <input id="note-photo-file" type="file" accept="image/*">
        <small class="hint">Se recomienda una imagen de menos de 10 MB. Surco la comprime a ${esc(NOTE_PHOTO_MAX_SIDE)} px y la guarda en este dispositivo.</small>
        <input type="hidden" name="photo" value="${esc(photo)}">
        <div id="note-photo-preview" class="note-photo-preview">${photo ? `<img src="${esc(photo)}" alt="Foto de la nota">` : '<span class="hint">Sin foto</span>'}</div>
        <button type="button" class="btn btn-sm btn-soft" id="note-photo-clear" ${photo ? '' : 'hidden'}>Quitar foto</button>
        <p class="hint" id="note-photo-status"></p>
      </div>
    `,
    submitLabel: isEdit ? 'Guardar cambios' : 'Guardar nota',
  }));
  wireNoteForm();
}

function wireNoteForm() {
  const form = modalRoot.querySelector('form[data-form="note"]');
  if (!form) return;
  const fileInput = form.querySelector('#note-photo-file');
  const hiddenPhoto = form.querySelector('input[name="photo"]');
  const preview = form.querySelector('#note-photo-preview');
  const clearButton = form.querySelector('#note-photo-clear');
  const status = form.querySelector('#note-photo-status');
  const submit = form.querySelector('button[type="submit"]');
  if (!fileInput || !hiddenPhoto || !preview || !clearButton || !status || !submit) return;
  let photoSerial = 0;

  const renderPreview = (value) => {
    if (value) {
      preview.innerHTML = `<img src="${esc(value)}" alt="Foto de la nota">`;
      clearButton.hidden = false;
    } else {
      preview.innerHTML = '<span class="hint">Sin foto</span>';
      clearButton.hidden = true;
    }
  };

  clearButton.addEventListener('click', () => {
    photoSerial += 1;
    hiddenPhoto.value = '';
    fileInput.value = '';
    status.textContent = '';
    if (submit) submit.disabled = false;
    renderPreview('');
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const serial = ++photoSerial;
    const previous = hiddenPhoto.value;
    status.textContent = 'Preparando foto...';
    submit.disabled = true;
    try {
      const compressed = await compressNotePhoto(file);
      if (serial !== photoSerial || !form.isConnected) return;
      hiddenPhoto.value = compressed;
      renderPreview(compressed);
      status.textContent = `Foto lista (${Math.round(compressed.length / 1024)} KB aprox.).`;
    } catch (error) {
      if (serial !== photoSerial || !form.isConnected) return;
      status.textContent = '';
      showToast(error.message || t('toast.preparePhotoFailed'), 'danger');
      renderPreview(previous);
    } finally {
      if (serial === photoSerial && form.isConnected) {
        fileInput.value = '';
        submit.disabled = false;
      }
    }
  });
}

function openNotePhotoModal(noteId) {
  const state = getState();
  const note = (state.notes || []).find((item) => item.id === noteId);
  if (!note || !note.photo) {
    showToast(t('toast.auto20'), 'danger');
    return;
  }
  const planting = note.plantingId ? state.plantings.find((item) => item.id === note.plantingId) : null;
  const label = planting ? plantingLabel(state, planting) : (note.plantingLabel || '');
  openModal(`
    ${modalHead('Cuaderno', note.title, `${formatDate(note.date, { year: true })}${label ? ` · ${label}` : ''}`)}
    <div class="modal-body">
      <div class="note-photo-full">
        <img src="${esc(note.photo)}" alt="Foto de la nota: ${esc(note.title)}">
      </div>
      ${note.text ? `<p class="note-photo-caption">${esc(note.text)}</p>` : ''}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-soft" data-action="edit-note" data-id="${esc(note.id)}">${icon('edit', 16)} Editar nota</button>
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

function openDayModal(date) {
  const state = getState();
  const events = eventsBetween(state, date, date);
  const harvests = harvestsOnDate(state, date);
  const eventItems = events.map((event) => {
    if (event.type === 'tarea') {
      if (event.kind === 'itinerary') {
        return `
          <li class="day-event type-tarea">
            <span class="day-event-icon">${cropIconContent(getCrop(state, event.cropId), 16)}</span>
            <div class="day-event-body">
              <div class="day-event-title">${esc(event.title)}${event.done ? ' · Hecha' : ''}</div>
              <div class="day-event-meta">Itinerario · ${esc(event.itineraryName || 'Tarea personalizada')}${event.bedName ? ` · ${esc(event.bedName)}` : ''}</div>
            </div>
            <button type="button" class="btn btn-sm btn-soft" data-action="edit-planting" data-id="${esc(event.plantingId)}">Editar</button>
          </li>
        `;
      }
      return `
        <li class="day-event type-tarea">
          <span class="day-event-icon">${icon('checkSquare', 16)}</span>
          <div class="day-event-body">
            <div class="day-event-title">${esc(event.title)}</div>
            <div class="day-event-meta">Tarea manual${event.done ? ' · Hecha' : ''}</div>
          </div>
        </li>
      `;
    }
    return `
      <li class="day-event type-${event.type}">
        <span class="day-event-icon">${cropIconContent(getCrop(state, event.cropId), 16)}</span>
        <div class="day-event-body">
          <div class="day-event-title">${esc(event.label)} · ${esc(event.cropName || 'Cultivo')}${event.varietyName ? ` <span class="muted">(${esc(event.varietyName)})</span>` : ''}</div>
          <div class="day-event-meta">${esc(event.bedName || 'Sin bancal')}</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-action="edit-planting" data-id="${esc(event.plantingId)}">Editar</button>
      </li>
    `;
  }).join('');
  const harvestItems = harvests.map((planting) => {
    const crop = getCrop(state, planting.cropId);
    return `
      <li class="day-harvest-item">
        <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 28)}</span>
        <div>
          <div>${esc(crop?.name || 'Cultivo')}</div>
          <div class="muted small">${esc(getBed(state, planting.bedId)?.name || 'Sin bancal')}</div>
        </div>
      </li>
    `;
  }).join('');
  openModal(`
    ${modalHead('Calendario', formatLongDate(date), `Temporada ${state.settings.season} · ${events.length} ${events.length === 1 ? 'evento' : 'eventos'}${harvests.length ? ` · ${harvests.length} en cosecha` : ''}`)}
    <div class="modal-body">
      ${events.length === 0 && harvests.length === 0 ? '<p class="muted">No hay nada planificado para este día.</p>' : ''}
      ${eventItems ? `<ul class="day-event-list">${eventItems}</ul>` : ''}
      ${harvests.length ? `<h4 class="day-subtitle">En cosecha</h4><ul class="day-harvest-list">${harvestItems}</ul>` : ''}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-soft" data-action="new-task-day" data-date="${esc(date)}">${icon('plus', 15)} Añadir tarea</button>
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

function openKeyboardHelp() {
  openModal(`
    ${modalHead('Accesibilidad', 'Atajos de teclado', 'Surco funciona con teclado y lectores de pantalla. Estos atajos no se activan mientras escribes en un campo.')}
    <div class="modal-body">
      <ul class="shortcut-list">
        <li><kbd>?</kbd><span>${esc(t('ui.label.openHelp'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>1</kbd><span>${esc(t('ui.label.summary'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>2</kbd><span>${esc(t('ui.label.cropPlan'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>3</kbd><span>${esc(t('ui.label.calendar'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>4</kbd><span>${esc(t('ui.label.tasks'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>5</kbd><span>${esc(t('ui.label.seasonReport'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>6</kbd><span>${esc(t('ui.label.settings'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>N</kbd><span>${esc(t('ui.label.newPlanting'))}</span></li>
        <li><kbd>Alt</kbd> + <kbd>T</kbd><span>${esc(t('ui.label.newTask'))}</span></li>
        <li><kbd>Tab</kbd> / <kbd>Mayús</kbd> + <kbd>Tab</kbd><span>${esc(t('ui.label.moveDialog'))}</span></li>
        <li><kbd>Esc</kbd><span>${esc(t('ui.label.closeDialogMenu'))}</span></li>
      </ul>
      <p class="hint">Los campos de formulario y los botones muestran un contorno de foco visible. Si el sistema tiene activada la reducción de movimiento, Surco desactiva las animaciones.</p>
    </div>
    <div class="modal-foot"><button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button></div>
  `);
}

function openInstallHelp() {
  const canInstall = Boolean(installPrompt) && !ui.installed;
  openModal(`
    ${modalHead('Aplicación', 'Instalar Surco', 'Conviértela en una app en tu escritorio o móvil.')}
    <div class="modal-body">
      ${canInstall ? `<button type="button" class="btn btn-primary" data-action="install-app">${icon('install', 16)} Instalar ahora</button>` : ''}
      <div class="install-help-grid">
        <div>
          <h4>Chrome o Edge en ordenador</h4>
          <p>Abre Surco en el navegador y pulsa el icono de instalar de la barra de direcciones, o entra en el menú ⋮ y elige <strong>Instalar Surco</strong>.</p>
        </div>
        <div>
          <h4>Android</h4>
          <p>En Chrome, abre el menú ⋮ y elige <strong>Instalar app</strong> o <strong>Añadir a pantalla de inicio</strong>.</p>
        </div>
        <div>
          <h4>iPhone o iPad</h4>
          <p>En Safari, pulsa Compartir y elige <strong>Añadir a pantalla de inicio</strong>.</p>
        </div>
        <div>
          <h4>Sin conexión</h4>
          <p>Una vez instalada, Surco guarda la aplicación en tu dispositivo. Tus datos también se quedan en este navegador.</p>
        </div>
      </div>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

async function openBackupsModal() {
  const fallback = !backupStorageAvailable();
  if (fallback) {
    openModal(`
      ${modalHead('Copias', 'Copias automáticas', 'Este navegador no permite el almacenamiento local de copias.')}
      <div class="modal-body"><p class="muted">Puedes seguir usando la copia JSON manual desde Ajustes.</p></div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button></div>
    `);
    return;
  }
  let backups = [];
  try {
    backups = await listBackups();
  } catch (error) {
    showToast(error.message || t('toast.readAutoBackupsFailed'), 'danger');
    return;
  }
  openModal(`
    ${modalHead('Copias', 'Copias automáticas', 'Surco guarda una copia de seguridad antes de los cambios. Se conservan las últimas 8.')}
    <div class="modal-body">
      ${backups.length === 0 ? '<p class="muted">Todavía no hay copias automáticas. Se crearán cuando modifiques datos.</p>' : `
        <ul class="backup-list">
          ${backups.map((backup) => `
            <li class="backup-item">
              <div>
                <strong>${formatDateTime(backup.createdAt)}</strong>
                <span class="table-sub">${formatBytes(backup.size)} · ${esc(backup.reason || 'automática')}</span>
              </div>
              <div class="row-actions">
                <button type="button" class="btn btn-soft btn-sm" data-action="restore-backup" data-id="${esc(backup.id)}">Restaurar</button>
                <button type="button" class="icon-btn danger" data-action="delete-backup" data-id="${esc(backup.id)}" title="Eliminar copia" aria-label="Eliminar copia del ${formatDateTime(backup.createdAt)}">${icon('trash', 15)}</button>
              </div>
            </li>
          `).join('')}
        </ul>
      `}
    </div>
    <div class="modal-foot">
      ${backups.length > 0 ? `<button type="button" class="btn btn-ghost danger" data-action="clear-backups">Borrar todas</button>` : ''}
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

async function restoreBackupFromId(id) {
  let record;
  try {
    record = await getBackup(Number(id));
  } catch (error) {
    showToast(error.message || t('toast.readBackupFailed'), 'danger');
    return;
  }
  if (!record) {
    showToast(t('toast.auto21'), 'danger');
    return;
  }
  let imported;
  try {
    imported = actions.parseImport(JSON.stringify({ state: JSON.parse(record.state) }));
  } catch (error) {
    showToast(error.message || t('toast.backupUnreadable'), 'danger');
    return;
  }
  askConfirm({
    title: 'Restaurar copia automática',
    message: `Se reemplazarán los datos actuales por la copia del ${formatDateTime(record.createdAt)}. Exporta una copia si quieres conservar lo que tienes ahora.`,
    confirmLabel: 'Restaurar copia',
    onConfirm: async () => {
      resetFilters();
      actions.importState(imported);
      await hydratePhotos();
      renderApp();
      showToast(t('toast.auto22'));
    },
  });
}

async function deleteBackupFromId(id) {
  let record;
  try {
    record = await getBackup(Number(id));
  } catch (error) {
    showToast(error.message || t('toast.readBackupFailed'), 'danger');
    return;
  }
  if (!record) return;
  askConfirm({
    title: 'Eliminar copia automática',
    message: `Se eliminará la copia del ${formatDateTime(record.createdAt)}.`,
    confirmLabel: 'Eliminar copia',
    onConfirm: async () => {
      try {
        await deleteBackup(record.id);
        showToast(t('toast.auto23'));
        await openBackupsModal();
      } catch (error) {
        showToast(error.message || t('toast.deleteBackupFailed'), 'danger');
      }
    },
  });
}

async function clearBackupsNow() {
  askConfirm({
    title: 'Borrar todas las copias automáticas',
    message: 'Se eliminarán todas las copias automáticas guardadas en este navegador. La copia JSON manual no se toca.',
    confirmLabel: 'Borrar todas',
    onConfirm: async () => {
      try {
        await clearBackups();
        showToast(t('toast.auto24'));
        await openBackupsModal();
      } catch (error) {
        showToast(error.message || t('toast.deleteBackupsFailed'), 'danger');
      }
    },
  });
}

async function refreshStorageStatus({ request = false, notify = false } = {}) {
  let status = await storageStatus();
  if (request && status.supported && !status.persisted) {
    const granted = await requestPersistentStorage();
    status = await storageStatus();
    if (notify) {
      showToast(granted ? t('toast.storageProtected') : t('toast.storageNotGranted'), granted ? 'success' : 'danger');
    }
  } else if (notify) {
    showToast(status.persisted ? t('toast.storageAlreadyProtected') : t('toast.storageUnsupported'), status.persisted ? 'success' : 'danger');
  }
  ui.storage = status;
  renderApp();
}

async function syncUploadNow() {
  const config = readSyncConfig();
  if (!syncConfigured(config)) {
    showToast(t('toast.auto25'), 'danger');
    return;
  }
  showToast(t('toast.auto26'), 'info');
  try {
    const result = await uploadSnapshot(config, actions.exportSnapshot());
    saveSyncConfig({ lastUploadAt: new Date().toISOString(), lastError: '' });
    renderApp();
    showToast(t('toast.backupUploaded', { bytes: formatBytes(result.bytes) }));
  } catch (error) {
    showToast(error.message || t('toast.uploadBackupFailed'), 'danger');
  }
}

async function syncDownloadNow() {
  const config = readSyncConfig();
  if (!syncConfigured(config)) {
    showToast(t('toast.auto25'), 'danger');
    return;
  }
  showToast(t('toast.auto27'), 'info');
  try {
    const remote = await downloadSnapshot(config);
    saveSyncConfig({ lastDownloadAt: new Date().toISOString(), lastError: '' });
    const imported = actions.parseImport(JSON.stringify(remote));
    resetFilters();
    actions.importState(imported);
    await hydratePhotos();
    renderApp();
    showToast(t('toast.auto28'));
  } catch (error) {
    showToast(error.message || t('toast.downloadBackupFailed'), 'danger');
  }
}

async function syncMergeNow({ silent = false } = {}) {
  const config = readSyncConfig();
  if (!syncConfigured(config)) {
    if (!silent) showToast(t('toast.auto25'), 'danger');
    return;
  }
  if (!navigator.onLine) {
    if (!silent) showToast(t('toast.auto29'), 'info');
    return;
  }
  if (syncInFlight) return;
  syncInFlight = true;
  if (!silent) showToast(t('toast.auto30'), 'info');
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let remote;
      try {
        remote = await downloadSnapshotWithMeta(config);
      } catch (error) {
        if (error.status === 404) {
          await uploadSnapshot(config, actions.exportSnapshot());
          const now = new Date().toISOString();
          saveSyncConfig({ lastSyncAt: now, lastUploadAt: now, lastError: '' });
          configureAutoSync();
          if (!silent) {
            renderApp();
            showToast(t('toast.auto31'));
          }
          return;
        }
        throw error;
      }
      actions.mergeSyncState(remote.data.state);
      await hydratePhotos();
      renderApp();
      const merged = actions.exportSnapshot();
      try {
        await uploadSnapshot(config, merged, { ifMatch: remote.etag });
        const now = new Date().toISOString();
        saveSyncConfig({ lastSyncAt: now, lastUploadAt: now, lastDownloadAt: now, lastError: '' });
        if (!silent) {
          renderApp();
          showToast(t('toast.auto32'));
        }
        return;
      } catch (error) {
        if (error.code === 'conflict') continue;
        throw error;
      }
    }
    throw new Error(t('form.backupBusy'));
  } catch (error) {
    saveSyncConfig({ lastError: error.message || 'No se pudo sincronizar.' });
    if (!silent) showToast(error.message || t('toast.cloudSyncFailed'), 'danger');
  } finally {
    syncInFlight = false;
  }
}

function configureAutoSync() {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
  const config = readSyncConfig();
  if (!config.auto || !syncConfigured(config)) return;
  const run = () => {
    if (
      !navigator.onLine
      || syncInFlight
      || ui.route === 'ajustes'
      || document.querySelector('.modal')
      || document.activeElement?.closest?.('input, textarea, select, [contenteditable="true"]')
    ) return;
    syncMergeNow({ silent: true });
  };
  setTimeout(run, 2500);
  autoSyncTimer = setInterval(run, 5 * 60 * 1000);
}

async function searchClimatePlace(form) {
  const formData = new FormData(form);
  const query = String(formData.get('query') || '').trim();
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    if (!query) throw new Error(t('form.municipalityRequired'));
    showToast(t('toast.auto33'), 'info');
    const place = await geocodePlace(query);
    showToast(t('toast.calculatingWeather', { place: place.name }), 'info');
    const profile = await fetchOpenMeteoClimate(place);
    actions.replaceClimate(profile);
    showToast(t('toast.weatherCalculated', { place: profile.name }));
    renderApp();
  } catch (error) {
    if (button) button.disabled = false;
    showToast(error.message || t('toast.calculateWeatherFailed'), 'danger');
  }
}

async function refreshClimateNow() {
  const climate = getState().climate;
  if (!climate || climate.latitude == null || climate.longitude == null) {
    showToast(t('toast.auto34'), 'danger');
    return;
  }
  showToast(t('toast.auto35'), 'info');
  try {
    const updated = await refreshClimateForecast(climate);
    actions.replaceClimate(updated);
    showToast(t('toast.auto36'));
    renderApp();
  } catch (error) {
    showToast(error.message || t('toast.updateForecastFailed'), 'danger');
  }
}

function syncSalesBridgeNow({ silent = false } = {}) {
  const bridge = readHuertoMercadilloBridge();
  if (!bridge) {
    if (!silent) showToast(t('toast.auto37'), 'danger');
    return null;
  }
  try {
    const result = actions.syncHuertoMercadilloBridge(bridge.raw);
    const parts = [];
    if (result.imported) parts.push(`${result.imported} ${result.imported === 1 ? 'línea nueva' : 'líneas nuevas'}`);
    if (result.updated) parts.push(`${result.updated} ${result.updated === 1 ? 'línea actualizada' : 'líneas actualizadas'}`);
    if (result.removed) parts.push(`${result.removed} ${result.removed === 1 ? 'línea retirada' : 'líneas retiradas'}`);
    if (!silent || parts.length) {
      showToast(parts.length ? t('toast.hmPrefix', { details: parts.join(', ') }) : t('toast.hmSalesUpToDate'));
    }
    renderApp();
    return result;
  } catch (error) {
    if (!silent) showToast(error.message || t('toast.hmSyncSalesFailed'), 'danger');
    return null;
  }
}

async function persistStorageNow() {
  await refreshStorageStatus({ request: true, notify: true });
}

async function promptInstall() {
  const prompt = window.__surcoInstallPrompt;
  if (!prompt) {
    openInstallHelp();
    return;
  }
  window.__surcoInstallPrompt = null;
  installPrompt = null;
  prompt.prompt();
  try {
    await prompt.userChoice;
  } catch {
    // El usuario cerró el diálogo.
  }
  syncInstallState();
  renderApp();
}

function resetFilters() {
  const today = todayISO();
  ui.plan.query = '';
  ui.plan.parcelId = 'all';
  ui.catalog.query = '';
  ui.catalog.family = 'all';
  ui.seeds.query = '';
  ui.harvests.query = '';
  ui.harvests.season = 'current';
  ui.sales.query = '';
  ui.sales.season = 'current';
  ui.notes.query = '';
  ui.notes.photo = 'all';
  ui.calendar.month = today.slice(0, 7);
  ui.calendar.parcelId = 'all';
  ui.calendar.type = 'all';
  ui.tasks.filter = 'pending';
  ui.tasks.weekStart = startOfWeekISO(today);
  clearPlanSelection();
}

function clearPlanSelection() {
  ui.plan.selectionMode = false;
  ui.plan.selected = [];
}

function findTask(taskId) {
  const state = getState();
  return allTasks(state, state.settings.season).find((task) => task.id === taskId) || null;
}

function handleAction(action, element, event) {
  event.preventDefault();
  const state = getState();

  switch (action) {
    case 'close-modal':
      closeModal();
      return;
    case 'onboarding-demo':
      onboardingActive = false;
      setOnboardingMarker('demo');
      closeModal();
      renderApp();
      showToast(t('toast.auto38'));
      return;
    case 'onboarding-empty':
      openOnboardingFarm();
      return;
    case 'onboarding-back': {
      const currentForm = modalRoot.querySelector('form[data-form]');
      const currentType = currentForm?.dataset.form || '';
      if (currentType === 'onboarding-bed') {
        captureOnboardingForm();
        openOnboardingFarm();
      } else if (currentType === 'onboarding-planting') {
        captureOnboardingForm();
        openOnboardingBed();
      } else {
        openOnboardingWelcome();
      }
      return;
    }
    case 'onboarding-skip-planting':
      finishOnboarding({ includePlanting: false });
      return;
    case 'new-bed-cover':
      openBedCoverModal(null, element.dataset.bedId || null);
      return;
    case 'edit-bed-cover':
      openBedCoverModal(element.dataset.id);
      return;
    case 'delete-bed-cover': {
      const cover = (state.bedCovers || []).find((item) => item.id === element.dataset.id);
      if (!cover) return;
      askConfirm({
        title: 'Eliminar descanso o abono verde',
        message: 'Se eliminará este periodo del bancal. Podrás volver a crearlo cuando quieras.',
        confirmLabel: 'Eliminar',
        onConfirm: () => {
          actions.deleteBedCover(cover.id);
          showToast(t('toast.auto39'));
        },
      });
      return;
    }
    case 'new-association':
      openAssociationModal();
      return;
    case 'toggle-associations':
      ui.catalog.associationsOpen = !ui.catalog.associationsOpen;
      renderApp();
      return;
    case 'edit-association':
      openAssociationModal(element.dataset.id);
      return;
    case 'delete-association': {
      const association = (state.associations || []).find((item) => item.id === element.dataset.id);
      if (!association) return;
      askConfirm({
        title: 'Eliminar asociación',
        message: 'Se eliminará esta recomendación del catálogo de asociaciones.',
        confirmLabel: 'Eliminar',
        onConfirm: () => {
          actions.deleteAssociation(association.id);
          showToast(t('toast.auto40'));
        },
      });
      return;
    }
    case 'confirm-yes': {
      const callback = pendingConfirm;
      pendingConfirm = null;
      closeModal();
      if (callback) callback();
      return;
    }
    case 'skip-to-content': {
      document.getElementById('view')?.focus();
      return;
    }
    case 'update-app':
      updateApp();
      return;
    case 'toggle-mobile-nav':
      ui.mobileNav = !ui.mobileNav;
      renderApp();
      return;
    case 'toggle-parcel-beds': {
      const expanded = element.getAttribute('aria-expanded') === 'true';
      ui.parcelBedsOpen[element.dataset.id] = !expanded;
      renderApp();
      return;
    }
    case 'close-mobile-nav':
      ui.mobileNav = false;
      renderApp();
      return;
    case 'season-prev':
      clearPlanSelection();
      actions.setSeason(state.settings.season - 1);
      return;
    case 'season-next':
      clearPlanSelection();
      actions.setSeason(state.settings.season + 1);
      return;
    case 'set-plan-view':
      ui.plan.view = element.dataset.view === 'list' ? 'list' : 'timeline';
      renderApp();
      return;
    case 'toggle-plan-selection':
      ui.plan.selectionMode = !ui.plan.selectionMode;
      ui.plan.selected = [];
      renderApp();
      return;
    case 'plan-select-visible': {
      const ids = [...document.querySelectorAll('[data-plan-select]')].map((checkbox) => checkbox.dataset.id);
      ui.plan.selected = ids;
      renderApp();
      return;
    }
    case 'export-plan-csv':
      downloadCsv(actions.planCsv({
        season: state.settings.season,
        query: ui.plan.query,
        parcelId: ui.plan.parcelId,
      }));
      showToast(t('toast.auto41'));
      return;
    case 'print-plan':
      window.print();
      return;
    case 'print-report':
      window.print();
      return;
    case 'duplicate-season':
      openDuplicateSeasonModal();
      return;
    case 'batch-move-bed':
      openBatchMoveModal();
      return;
    case 'batch-change-season':
      openBatchSeasonModal();
      return;
    case 'batch-shift-dates':
      openBatchShiftModal();
      return;
    case 'batch-delete': {
      const ids = [...(ui.plan.selected || [])];
      if (!ids.length) {
        showToast(t('toast.auto12'), 'danger');
        return;
      }
      askConfirm({
        title: 'Eliminar siembras',
        message: `Se eliminarán ${ids.length} ${ids.length === 1 ? 'siembra seleccionada' : 'siembras seleccionadas'}. Sus cosechas registradas se eliminarán; sus notas, labores y costes se conservarán como históricos.`,
        confirmLabel: 'Eliminar siembras',
        onConfirm: () => {
          clearPlanSelection();
          try {
            const count = actions.deletePlantings(ids);
            showToast(tn('toast.plantingDeleted', count, { count }));
          } catch (error) {
            showToast(error.message || t('toast.deletePlantingsFailed'), 'danger');
          }
        },
      });
      return;
    }
    case 'set-tasks-view':
      ui.tasks.view = element.dataset.view === 'week' ? 'week' : 'list';
      if (ui.tasks.view === 'week' && ['today', 'overdue', 'week'].includes(ui.tasks.filter)) {
        ui.tasks.filter = 'pending';
      }
      renderApp();
      return;
    case 'set-task-filter':
      ui.tasks.filter = ['pending', 'today', 'overdue', 'week', 'all', 'done'].includes(element.dataset.filter)
        ? element.dataset.filter
        : 'pending';
      if (['today', 'overdue', 'week'].includes(element.dataset.filter)) ui.tasks.view = 'list';
      renderApp();
      return;
    case 'clear-plan-filters':
      ui.plan.query = '';
      ui.plan.parcelId = 'all';
      ui.plan.selected = [];
      renderApp();
      return;
    case 'clear-seeds-filters':
      ui.seeds.query = '';
      renderApp();
      return;
    case 'print-seeds':
      window.print();
      return;
    case 'new-seed-stock':
      openSeedStockModal();
      return;
    case 'edit-seed-stock':
      openSeedStockModal(element.dataset.id);
      return;
    case 'delete-seed-stock': {
      const item = (state.seedStock || []).find((seed) => seed.id === element.dataset.id);
      if (!item) return;
      const crop = getCrop(state, item.cropId);
      askConfirm({
        title: 'Eliminar semilla',
        message: `Se eliminará el lote "${item.label || crop?.name || 'Semilla'}" del stock. Las listas de compra volverán a calcularse sin él.`,
        confirmLabel: 'Eliminar semilla',
        onConfirm: () => {
          actions.deleteSeedStock(item.id);
          showToast(t('toast.auto42'));
        },
      });
      return;
    }
    case 'new-nursery':
      openNurseryModal();
      return;
    case 'edit-nursery':
      openNurseryModal(element.dataset.id);
      return;
    case 'delete-nursery': {
      const batch = (state.nurseryBatches || []).find((item) => item.id === element.dataset.id);
      if (!batch) return;
      const crop = getCrop(state, batch.cropId);
      askConfirm({
        title: 'Eliminar semillero',
        message: `Se eliminará el semillero de ${crop?.name || 'cultivo'} del ${formatDate(batch.sowDate, { year: true })}.`,
        confirmLabel: 'Eliminar semillero',
        onConfirm: () => {
          actions.deleteNurseryBatch(batch.id);
          showToast(t('toast.auto43'));
        },
      });
      return;
    }
    case 'new-harvest':
      openHarvestModal();
      return;
    case 'edit-harvest':
      openHarvestModal(element.dataset.id);
      return;
    case 'delete-harvest': {
      const harvest = (state.harvests || []).find((item) => item.id === element.dataset.id);
      if (!harvest) return;
      const planting = state.plantings.find((item) => item.id === harvest.plantingId);
      const crop = planting ? getCrop(state, planting.cropId) : null;
      askConfirm({
        title: 'Eliminar cosecha',
        message: `Se eliminará la cosecha de ${crop?.name || 'cultivo'} del ${formatDate(harvest.date, { year: true })} (${formatNumber(harvest.quantity, 2)} ${harvestUnitLabel(harvest.unit)}). Esta acción no se puede deshacer.`,
        confirmLabel: 'Eliminar cosecha',
        onConfirm: () => {
          actions.deleteHarvest(harvest.id);
          showToast(t('toast.auto44'));
        },
      });
      return;
    }
    case 'show-all-harvests':
      ui.harvests.season = 'all';
      renderApp();
      return;
    case 'clear-harvest-search':
      ui.harvests.query = '';
      renderApp();
      return;
    case 'print-harvests':
      window.print();
      return;
    case 'export-harvests-csv':
      downloadCsv(actions.harvestsCsv({
        season: ui.harvests.season === 'all' ? 'all' : state.settings.season,
        query: ui.harvests.query || '',
      }));
      showToast(t('toast.auto45'));
      return;
    case 'export-costs-csv':
      downloadCsv(actions.costsCsv());
      showToast(t('toast.auto46'));
      return;
    case 'print-costs':
      window.print();
      return;
    case 'new-labor':
      openLaborModal();
      return;
    case 'edit-labor':
      openLaborModal(element.dataset.id);
      return;
    case 'delete-labor': {
      const labor = (state.labor || []).find((item) => item.id === element.dataset.id);
      if (!labor) return;
      askConfirm({
        title: 'Eliminar labor',
        message: `Se eliminará la labor "${labor.description}" del ${formatDate(labor.date, { year: true })} (${formatMinutes(labor.minutes)}). Esta acción no se puede deshacer.`,
        confirmLabel: 'Eliminar labor',
        onConfirm: () => {
          actions.deleteLabor(labor.id);
          showToast(t('toast.auto47'));
        },
      });
      return;
    }
    case 'new-cost':
      openCostModal();
      return;
    case 'edit-cost':
      openCostModal(element.dataset.id);
      return;
    case 'delete-cost': {
      const cost = (state.costs || []).find((item) => item.id === element.dataset.id);
      if (!cost) return;
      askConfirm({
        title: 'Eliminar coste',
        message: `Se eliminará el coste "${cost.description}" del ${formatDate(cost.date, { year: true })} (${formatMoney(cost.amount)}). Esta acción no se puede deshacer.`,
        confirmLabel: 'Eliminar coste',
        onConfirm: () => {
          actions.deleteCost(cost.id);
          showToast(t('toast.auto48'));
        },
      });
      return;
    }
    case 'calendar-prev':
      ui.calendar.month = shiftMonth(ui.calendar.month, -1);
      renderApp();
      return;
    case 'calendar-next':
      ui.calendar.month = shiftMonth(ui.calendar.month, 1);
      renderApp();
      return;
    case 'calendar-today':
      ui.calendar.month = todayISO().slice(0, 7);
      renderApp();
      return;
    case 'open-day':
      openDayModal(element.dataset.date);
      return;
    case 'week-prev':
      ui.tasks.weekStart = addDays(ui.tasks.weekStart || startOfWeekISO(todayISO()), -7);
      renderApp();
      return;
    case 'week-next':
      ui.tasks.weekStart = addDays(ui.tasks.weekStart || startOfWeekISO(todayISO()), 7);
      renderApp();
      return;
    case 'week-today':
      ui.tasks.weekStart = startOfWeekISO(todayISO());
      renderApp();
      return;
    case 'new-planting':
      openPlantingModal();
      return;
    case 'auto-layout-map':
      actions.autoLayoutMap();
      showToast(t('toast.auto49'));
      return;
    case 'edit-planting':
      openPlantingModal(element.dataset.id);
      return;
    case 'duplicate-planting':
      openPlantingModal(element.dataset.id, { duplicate: true });
      return;
    case 'delete-planting': {
      const planting = state.plantings.find((item) => item.id === element.dataset.id);
      if (!planting) return;
      const crop = getCrop(state, planting.cropId);
      const bed = getBed(state, planting.bedId);
      const harvestCount = (state.harvests || []).filter((harvest) => harvest.plantingId === planting.id).length;
      const noteCount = (state.notes || []).filter((note) => note.plantingId === planting.id).length;
      const costRecordCount = [...(state.labor || []), ...(state.costs || [])]
        .filter((entry) => entry.plantingId === planting.id).length;
      askConfirm({
        title: 'Eliminar siembra',
        message: `Se eliminará la siembra de ${crop?.name || 'cultivo'}${bed ? ` en ${bed.name}` : ''}. Las tareas generadas para ella dejarán de mostrarse.${harvestCount > 0 ? ` También se eliminarán ${harvestCount} ${harvestCount === 1 ? 'cosecha registrada' : 'cosechas registradas'}.` : ''}${noteCount > 0 ? ` Sus ${noteCount} ${noteCount === 1 ? 'nota' : 'notas'} del cuaderno se conservarán como ${noteCount === 1 ? 'nota histórica' : 'notas históricas'}.` : ''}${costRecordCount > 0 ? ` Sus ${costRecordCount} ${costRecordCount === 1 ? 'registro' : 'registros'} de labor y costes se conservarán como históricos.` : ''}`,
        confirmLabel: 'Eliminar siembra',
        onConfirm: () => {
          actions.deletePlanting(planting.id);
          showToast(t('toast.auto50'));
        },
      });
      return;
    }
    case 'new-task':
      openTaskModal();
      return;
    case 'new-task-day':
      openTaskModal(element.dataset.date || todayISO());
      return;
    case 'edit-task':
      openTaskModal(todayISO(), element.dataset.id);
      return;
    case 'postpone-task': {
      const task = findTask(element.dataset.taskId);
      if (!task) {
        showToast(t('toast.auto51'), 'danger');
        return;
      }
      try {
        const nextDate = actions.postponeTask(task, Number(element.dataset.days));
        showToast(t('toast.taskPostponed', { date: formatDate(nextDate, { year: true }) }));
      } catch (error) {
        showToast(error.message || t('toast.postponeTaskFailed'), 'danger');
      }
      return;
    }
    case 'export-tasks-ics': {
      const ics = actions.tasksIcs();
      downloadFile(ics.filename, ics.content, 'text/calendar;charset=utf-8');
      showToast(t('toast.auto52'));
      return;
    }
    case 'delete-task': {
      const task = state.manualTasks.find((item) => item.id === element.dataset.id);
      if (!task) return;
      askConfirm({
        title: 'Eliminar tarea',
        message: `Se eliminará la tarea "${task.title}".`,
        confirmLabel: 'Eliminar tarea',
        onConfirm: () => {
          actions.deleteManualTask(task.id);
          showToast(t('toast.auto53'));
        },
      });
      return;
    }
    case 'new-note':
      openNoteModal();
      return;
    case 'edit-note':
      openNoteModal(element.dataset.id);
      return;
    case 'delete-note': {
      const note = (state.notes || []).find((item) => item.id === element.dataset.id);
      if (!note) return;
      askConfirm({
        title: 'Eliminar nota',
        message: `Se eliminará la nota "${note.title}"${note.photo ? ' y su foto' : ''}.`,
        confirmLabel: 'Eliminar nota',
        onConfirm: () => {
          actions.deleteNote(note.id);
          showToast(t('toast.auto54'));
        },
      });
      return;
    }
    case 'open-note-photo':
      openNotePhotoModal(element.dataset.id);
      return;
    case 'show-all-notes':
      ui.notes.query = '';
      ui.notes.photo = 'all';
      renderApp();
      return;
    case 'new-itinerary':
      openItineraryModal();
      return;
    case 'edit-itinerary':
      openItineraryModal(element.dataset.id);
      return;
    case 'duplicate-itinerary': {
      const itinerary = getItinerary(state, element.dataset.id);
      if (!itinerary) return;
      actions.duplicateItinerary(itinerary.id);
      showToast(t('toast.auto55'));
      return;
    }
    case 'delete-itinerary': {
      const itinerary = getItinerary(state, element.dataset.id);
      if (!itinerary) return;
      const taskCount = (itinerary.tasks || []).length;
      const usage = state.plantings.filter((planting) => (planting.itineraryIds || []).includes(itinerary.id)).length;
      askConfirm({
        title: 'Eliminar itinerario',
        message: `Se eliminará el itinerario "${itinerary.name}"${taskCount > 0 ? ` y sus ${taskCount} ${taskCount === 1 ? 'tarea' : 'tareas'}` : ''}${usage > 0 ? `. Dejará de aplicarse a ${usage} ${usage === 1 ? 'siembra' : 'siembras'} y sus tareas generadas desaparecerán` : ''}.`,
        confirmLabel: 'Eliminar itinerario',
        onConfirm: () => {
          actions.deleteItinerary(itinerary.id);
          showToast(t('toast.auto56'));
        },
      });
      return;
    }
    case 'new-itinerary-task':
      openItineraryTaskModal(element.dataset.id);
      return;
    case 'edit-itinerary-task':
      openItineraryTaskModal(element.dataset.id, element.dataset.taskId);
      return;
    case 'delete-itinerary-task': {
      const itinerary = getItinerary(state, element.dataset.id);
      const task = itinerary?.tasks?.find((item) => item.id === element.dataset.taskId);
      if (!itinerary || !task) return;
      askConfirm({
        title: 'Eliminar tarea del itinerario',
        message: `Se eliminará la tarea "${task.title}" del itinerario "${itinerary.name}". Dejará de mostrarse en las siembras que lo tengan aplicado.`,
        confirmLabel: 'Eliminar tarea',
        onConfirm: () => {
          actions.deleteItineraryTask(itinerary.id, task.id);
          showToast(t('toast.auto57'));
        },
      });
      return;
    }
    case 'apply-itinerary':
      openItineraryApplyModal(element.dataset.id);
      return;
    case 'toggle-task': {
      const task = findTask(element.dataset.taskId);
      if (!task) {
        showToast(t('toast.auto51'), 'danger');
        return;
      }
      actions.toggleTask(task);
      return;
    }
    case 'new-parcel':
      openParcelModal();
      return;
    case 'edit-parcel':
      openParcelModal(element.dataset.id);
      return;
    case 'delete-parcel': {
      const parcel = state.parcels.find((item) => item.id === element.dataset.id);
      if (!parcel) return;
      const beds = state.beds.filter((bed) => bed.parcelId === parcel.id);
      const bedIds = new Set(beds.map((bed) => bed.id));
      const affectedPlantings = state.plantings.filter((planting) => bedIds.has(planting.bedId));
      const count = affectedPlantings.length;
      const plantingIds = new Set(affectedPlantings.map((planting) => planting.id));
      const harvests = (state.harvests || []).filter((harvest) => plantingIds.has(harvest.plantingId)).length;
      const notes = (state.notes || []).filter((note) => plantingIds.has(note.plantingId)).length;
      const costRecords = [...(state.labor || []), ...(state.costs || [])]
        .filter((entry) => plantingIds.has(entry.plantingId)).length;
      askConfirm({
        title: 'Eliminar parcela',
        message: count > 0
          ? `Se eliminará la parcela "${parcel.name}", sus ${beds.length} ${beds.length === 1 ? 'bancal' : 'bancales'} y ${count} ${count === 1 ? 'siembra' : 'siembras'} asociadas${harvests > 0 ? `, junto con ${harvests} ${harvests === 1 ? 'cosecha registrada' : 'cosechas registradas'}` : ''}.${notes > 0 ? ' Las notas y fotos del cuaderno de esas siembras se conservarán como notas históricas.' : ''}${costRecords > 0 ? ' Los registros de labor y costes de esas siembras se conservarán como históricos.' : ''}`
          : `Se eliminará la parcela "${parcel.name}"${beds.length ? ` y sus ${beds.length} ${beds.length === 1 ? 'bancal' : 'bancales'}` : ''}.`,
        confirmLabel: 'Eliminar parcela',
        onConfirm: () => {
          actions.deleteParcel(parcel.id);
          showToast(t('toast.auto58'));
        },
      });
      return;
    }
    case 'new-bed':
      openBedModal(null, element.dataset.parcelId);
      return;
    case 'edit-bed':
      openBedModal(element.dataset.id);
      return;
    case 'duplicate-bed': {
      const bed = state.beds.find((item) => item.id === element.dataset.id);
      if (!bed) return;
      const existingNames = state.beds
        .filter((item) => item.parcelId === bed.parcelId)
        .map((item) => item.name);
      const name = bedNameSequence(bed.name, 1, existingNames)[0];
      if (!name) return;
      actions.addBed({
        parcelId: bed.parcelId,
        name,
        lengthM: bed.lengthM,
        widthM: bed.widthM,
        notes: bed.notes,
        sunExposure: bed.sunExposure,
      });
      showToast(t('toast.auto59'));
      return;
    }
    case 'delete-bed': {
      const bed = state.beds.find((item) => item.id === element.dataset.id);
      if (!bed) return;
      const affectedPlantings = state.plantings.filter((planting) => planting.bedId === bed.id);
      const count = affectedPlantings.length;
      const plantingIds = new Set(affectedPlantings.map((planting) => planting.id));
      const harvests = (state.harvests || []).filter((harvest) => plantingIds.has(harvest.plantingId)).length;
      const notes = (state.notes || []).filter((note) => plantingIds.has(note.plantingId)).length;
      const costRecords = [...(state.labor || []), ...(state.costs || [])]
        .filter((entry) => plantingIds.has(entry.plantingId)).length;
      askConfirm({
        title: 'Eliminar bancal',
        message: count > 0
          ? `Se eliminará el bancal "${bed.name}" y ${count} ${count === 1 ? 'siembra' : 'siembras'} asociadas${harvests > 0 ? `, junto con ${harvests} ${harvests === 1 ? 'cosecha registrada' : 'cosechas registradas'}` : ''}.${notes > 0 ? ' Las notas y fotos del cuaderno de esas siembras se conservarán como notas históricas.' : ''}${costRecords > 0 ? ' Los registros de labor y costes de esas siembras se conservarán como históricos.' : ''}`
          : `Se eliminará el bancal "${bed.name}".`,
        confirmLabel: 'Eliminar bancal',
        onConfirm: () => {
          actions.deleteBed(bed.id);
          showToast(t('toast.auto60'));
        },
      });
      return;
    }
    case 'new-crop':
      openCropModal();
      return;
    case 'edit-crop':
      openCropModal(element.dataset.id);
      return;
    case 'delete-crop': {
      const crop = state.crops.find((item) => item.id === element.dataset.id);
      if (!crop) return;
      const affectedPlantings = state.plantings.filter((planting) => planting.cropId === crop.id);
      const plantings = affectedPlantings.length;
      const varieties = state.varieties.filter((variety) => variety.cropId === crop.id).length;
      const plantingIds = new Set(affectedPlantings.map((planting) => planting.id));
      const harvests = (state.harvests || []).filter((harvest) => plantingIds.has(harvest.plantingId)).length;
      const notes = (state.notes || []).filter((note) => plantingIds.has(note.plantingId)).length;
      const costRecords = [...(state.labor || []), ...(state.costs || [])]
        .filter((entry) => plantingIds.has(entry.plantingId)).length;
      const stockLots = (state.seedStock || []).filter((item) => item.cropId === crop.id).length;
      const nursery = (state.nurseryBatches || []).filter((item) => item.cropId === crop.id).length;
      askConfirm({
        title: 'Eliminar cultivo',
        message: plantings > 0 || varieties > 0 || stockLots > 0 || nursery > 0
          ? `Se eliminará "${crop.name}", ${varieties} ${varieties === 1 ? 'variedad' : 'variedades'} y ${plantings} ${plantings === 1 ? 'siembra' : 'siembras'}${harvests > 0 ? `, junto con ${harvests} ${harvests === 1 ? 'cosecha registrada' : 'cosechas registradas'}` : ''}.${stockLots > 0 ? ` También se eliminarán ${stockLots} ${stockLots === 1 ? 'lote de semillas' : 'lotes de semillas'} del stock.` : ''}${nursery > 0 ? ` Se eliminarán ${nursery} ${nursery === 1 ? 'semillero' : 'semilleros'}.` : ''}${notes > 0 ? ' Las notas y fotos del cuaderno de esas siembras se conservarán como notas históricas.' : ''}${costRecords > 0 ? ' Los registros de labor y costes de esas siembras se conservarán como históricos.' : ''} Esta acción no se puede deshacer.`
          : `Se eliminará "${crop.name}" del catálogo.`,
        confirmLabel: 'Eliminar cultivo',
        onConfirm: () => {
          actions.deleteCrop(crop.id);
          showToast(t('toast.auto61'));
        },
      });
      return;
    }
    case 'manage-varieties':
      openVarietiesModal(element.dataset.cropId);
      return;
    case 'delete-variety': {
      const variety = state.varieties.find((item) => item.id === element.dataset.id);
      if (!variety) return;
      const cropId = element.dataset.cropId || variety.cropId;
      const used = state.plantings.filter((planting) => planting.varietyId === variety.id).length;
      const stockUsed = (state.seedStock || []).filter((item) => item.varietyId === variety.id).length;
      const nurseryUsed = (state.nurseryBatches || []).filter((item) => item.varietyId === variety.id).length;
      const varietyUses = [
        used ? `${used} ${used === 1 ? 'siembra' : 'siembras'}` : '',
        stockUsed ? `${stockUsed} ${stockUsed === 1 ? 'lote de semillas' : 'lotes de semillas'}` : '',
        nurseryUsed ? `${nurseryUsed} ${nurseryUsed === 1 ? 'semillero' : 'semilleros'}` : '',
      ].filter(Boolean);
      askConfirm({
        title: 'Eliminar variedad',
        message: used > 0 || stockUsed > 0 || nurseryUsed > 0
          ? `Se eliminará la variedad "${variety.name}". Quedarán sin variedad: ${varietyUses.join(', ')}.`
          : `Se eliminará la variedad "${variety.name}".`,
        confirmLabel: 'Eliminar variedad',
        onConfirm: () => {
          actions.deleteVariety(variety.id);
          if (getCrop(getState(), cropId)) openVarietiesModal(cropId);
          showToast(t('toast.auto62'));
        },
      });
      return;
    }
    case 'export-data': {
      const snapshot = actions.exportSnapshot();
      downloadFile(`surco-copia-${todayISO()}.json`, JSON.stringify(snapshot, null, 2));
      markManualExport();
      renderApp();
      showToast(t('toast.auto63'));
      return;
    }
    case 'open-backups':
      openBackupsModal();
      return;
    case 'restore-backup':
      restoreBackupFromId(element.dataset.id);
      return;
    case 'delete-backup':
      deleteBackupFromId(element.dataset.id);
      return;
    case 'clear-sales':
      askConfirm({
        title: 'Vaciar ventas',
        message: 'Se eliminarán todas las ventas importadas de Huerto Mercadillo. Tus cultivos, cosechas, costes y asignaciones de productos no se modifican.',
        confirmLabel: 'Vaciar ventas',
        onConfirm: () => {
          const result = actions.clearSales();
          renderApp();
          showToast(tn('toast.saleDeleted', result.count, { count: result.count }));
        },
      });
      return;
    case 'sales-bridge-sync':
      syncSalesBridgeNow();
      return;
    case 'clear-backups':
      clearBackupsNow();
      return;
    case 'persist-storage':
      persistStorageNow();
      return;
    case 'sync-merge':
      syncMergeNow();
      return;
    case 'climate-refresh':
      refreshClimateNow();
      return;
    case 'sync-upload':
      syncUploadNow();
      return;
    case 'sync-download':
      askConfirm({
        title: 'Descargar copia remota',
        message: 'Se descargará la copia cifrada remota y se reemplazarán los datos actuales. Exporta una copia local antes si quieres conservar lo que tienes ahora.',
        confirmLabel: 'Descargar y reemplazar',
        onConfirm: () => {
          syncDownloadNow();
        },
      });
      return;
    case 'sync-clear':
      askConfirm({
        title: 'Borrar credenciales de sincronización',
        message: 'Se borrarán la URL, el usuario, la contraseña y la frase de cifrado de este navegador. La copia remota no se elimina.',
        confirmLabel: 'Borrar credenciales',
        onConfirm: () => {
          clearSyncConfig();
          configureAutoSync();
          renderApp();
          showToast(t('toast.auto64'));
        },
      });
      return;
    case 'restore-demo':
      askConfirm({
        title: 'Restaurar datos de ejemplo',
        message: 'Se reemplazarán todos los datos actuales por el huerto de ejemplo. Exporta una copia antes si quieres conservar lo tuyo.',
        confirmLabel: 'Restaurar ejemplo',
        onConfirm: () => {
          resetFilters();
          actions.restoreDemo();
          showToast(t('toast.auto65'));
        },
      });
      return;
    case 'clear-plan':
      askConfirm({
        title: 'Vaciar planificación',
        message: 'Se eliminarán todas las parcelas, bancales, siembras, cosechas registradas, labores, costes, notas del cuaderno, tareas, semillas en stock y semilleros. El catálogo de cultivos, los itinerarios y los ajustes se conservarán.',
        confirmLabel: 'Vaciar planificación',
        onConfirm: () => {
          resetFilters();
          actions.clearPlan();
          showToast(t('toast.auto66'));
        },
      });
      return;
    case 'install-app':
      promptInstall();
      return;
    case 'install-help':
      openInstallHelp();
      return;
    case 'keyboard-help':
      openKeyboardHelp();
      return;
    default:
      console.warn('Acción no reconocida:', action);
  }
}

document.addEventListener('click', (event) => {
  if (mapClickSuppressionUntil && performance.now() < mapClickSuppressionUntil) {
    mapClickSuppressionUntil = 0;
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (event.target.matches?.('[data-backdrop]')) {
    closeModal();
    return;
  }
  const actionElement = event.target.closest?.('[data-action]');
  if (actionElement) {
    handleAction(actionElement.dataset.action, actionElement, event);
    return;
  }
  const navLink = event.target.closest?.('a[href^="#/"]');
  if (navLink && ui.mobileNav) {
    ui.mobileNav = false;
    renderApp();
  }
});

document.addEventListener('submit', (event) => {
  const form = event.target.closest?.('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const type = form.dataset.form;
  const formData = new FormData(form);
  const data = Object.fromEntries(formData.entries());
  if (type === 'planting') data.itineraryIds = formData.getAll('itineraryIds').map(String);
  if (type === 'itinerary-apply') data.plantingIds = formData.getAll('plantingIds').map(String);
  try {
    if (type === 'settings') {
      actions.updateSettings({
        farmName: data.farmName,
        rotationYears: Number(data.rotationYears),
        laborRate: toNum(data.laborRate),
      });
      showToast(t('toast.auto67'));
      return;
    }
    if (type === 'sync-config') {
      const url = String(data.url || '').trim();
      const passphrase = String(data.passphrase || '');
      if (!url) throw new Error(t('form.remoteUrl'));
      if (passphrase.length < 8) throw new Error(t('form.passphraseLength'));
      saveSyncConfig({
        url,
        username: String(data.username || '').trim(),
        password: String(data.password || ''),
        passphrase,
        userName: String(data.userName || '').trim(),
        auto: Boolean(data.auto),
      });
      configureAutoSync();
      showToast(t('toast.auto68'));
      renderApp();
      return;
    }
    if (type === 'climate-search') {
      searchClimatePlace(form);
      return;
    }
    if (type === 'climate-manual') {
      const noFrost = Boolean(data.noFrost);
      const lastFrost = String(data.lastFrost || '').trim();
      const firstFrost = String(data.firstFrost || '').trim();
      const seasonStart = String(data.seasonStart || '').trim();
      const seasonEnd = String(data.seasonEnd || '').trim();
      if (!noFrost && (!parseMonthDay(lastFrost) || !parseMonthDay(firstFrost))) {
        throw new Error(t('form.frostDates'));
      }
      if (!parseMonthDay(seasonStart) || !parseMonthDay(seasonEnd)) {
        throw new Error(t('form.seasonDates'));
      }
      actions.updateClimate({
        name: String(data.name || '').trim() || 'Mi huerto',
        provider: 'manual',
        noFrost,
        lastFrost: noFrost ? '' : lastFrost,
        firstFrost: noFrost ? '' : firstFrost,
        lastFrostSafe: noFrost ? '' : lastFrost,
        firstFrostSafe: noFrost ? '' : firstFrost,
        seasonStart,
        seasonEnd,
      });
      showToast(t('toast.auto69'));
      renderApp();
      return;
    }
    if (type === 'onboarding-farm') {
      onboardingDraft = {
        ...(onboardingDraft || {}),
        farmName: String(data.farmName || '').trim() || 'Mi huerto',
      };
      openOnboardingBed();
      return;
    }
    if (type === 'onboarding-bed') {
      if (!String(data.parcelName || '').trim()) throw new Error(t('form.parcelName'));
      if (!String(data.bedName || '').trim()) throw new Error(t('form.bedName'));
      if (toNum(data.bedLengthM) <= 0 || toNum(data.bedWidthM) <= 0) {
        throw new Error(t('form.bedSize'));
      }
      onboardingDraft = {
        ...(onboardingDraft || {}),
        parcelName: String(data.parcelName || '').trim(),
        bedName: String(data.bedName || '').trim(),
        bedLengthM: toNum(data.bedLengthM),
        bedWidthM: toNum(data.bedWidthM),
      };
      openOnboardingPlanting();
      return;
    }
    if (type === 'onboarding-planting') {
      if (!data.cropId) throw new Error(t('errors.cropRequired'));
      if (!data.sowDate) throw new Error(t('errors.plantingDateRequired'));
      if (toNum(data.plantingLengthM) <= 0) throw new Error(t('form.lengthPositive'));
      if (toNum(data.plantingRows) < 1) throw new Error(t('form.atLeastOneRow'));
      onboardingDraft = {
        ...(onboardingDraft || {}),
        cropId: data.cropId,
        varietyId: data.varietyId || '',
        startType: data.startType || 'direct',
        sowDate: data.sowDate,
        plantingLengthM: toNum(data.plantingLengthM),
        plantingRows: Math.round(toNum(data.plantingRows)),
      };
      finishOnboarding({ includePlanting: true });
      return;
    }
    if (type === 'bed-cover') {
      if (!data.bedId) throw new Error(t('errors.bedRequired'));
      if (!data.fromDate || !data.toDate) throw new Error(t('form.coverDates'));
      if (data.kind === 'green-manure' && !String(data.species || '').trim()) {
        throw new Error(t('errors.greenManureSpecies'));
      }
      const payload = {
        bedId: data.bedId,
        season: Number(data.season) || Number(String(data.fromDate).slice(0, 4)) || getState().settings.season,
        kind: data.kind,
        species: data.species,
        fromDate: data.fromDate,
        toDate: data.toDate,
        notes: data.notes,
      };
      if (data.id) {
        actions.saveBedCover(payload, data.id);
        showToast(t('toast.auto70'));
      } else {
        actions.saveBedCover(payload);
        showToast(t('toast.auto71'));
      }
      closeModal();
      return;
    }
    if (type === 'association') {
      if (!data.cropA || !data.cropB) throw new Error(t('form.twoCrops'));
      if (data.cropA === data.cropB) throw new Error(t('errors.twoDifferentCrops'));
      const payload = {
        cropA: data.cropA,
        cropB: data.cropB,
        type: data.type,
        notes: data.notes,
      };
      if (data.id) {
        actions.saveAssociation(payload, data.id);
        showToast(t('toast.auto72'));
      } else {
        actions.saveAssociation(payload);
        showToast(t('toast.auto73'));
      }
      closeModal();
      return;
    }
    if (type === 'parcel') {
      if (!String(data.name || '').trim()) throw new Error(t('form.parcelName'));
      if (data.id) {
        actions.updateParcel(data.id, { name: data.name, color: data.color, notes: data.notes });
        showToast(t('toast.auto74'));
      } else {
        actions.addParcel({ name: data.name, color: data.color, notes: data.notes });
        showToast(t('toast.auto75'));
      }
      closeModal();
      return;
    }
    if (type === 'bed') {
      if (!String(data.name || '').trim()) throw new Error(t('form.bedName'));
      if (toNum(data.lengthM) <= 0 || toNum(data.widthM) <= 0) throw new Error(t('form.dimensionsPositive'));
      if (data.id) {
        actions.updateBed(data.id, { parcelId: data.parcelId, name: data.name, lengthM: toNum(data.lengthM), widthM: toNum(data.widthM), notes: data.notes, sunExposure: data.sunExposure });
        showToast(t('toast.auto76'));
      } else {
        const quantity = Math.max(1, Math.min(200, Math.round(toNum(data.quantity) || 1)));
        if (quantity > 1) {
          const existingNames = getState().beds
            .filter((item) => item.parcelId === data.parcelId)
            .map((item) => item.name);
          const names = bedNameSequence(data.name, quantity, existingNames);
          actions.addBeds({
            parcelId: data.parcelId,
            names,
            lengthM: toNum(data.lengthM),
            widthM: toNum(data.widthM),
            notes: data.notes,
            sunExposure: data.sunExposure,
          });
          showToast(tn('toast.bedsCreated', names.length, { count: names.length }));
        } else {
          actions.addBed({ parcelId: data.parcelId, name: data.name, lengthM: toNum(data.lengthM), widthM: toNum(data.widthM), notes: data.notes, sunExposure: data.sunExposure });
          showToast(t('toast.auto77'));
        }
      }
      closeModal();
      return;
    }
    if (type === 'crop') {
      if (!String(data.name || '').trim()) throw new Error(t('form.cropName'));
      const cropName = normalizeText(String(data.name).trim());
      const duplicateCrop = getState().crops.find((crop) => crop.id !== data.id && normalizeText(crop.name) === cropName);
      if (duplicateCrop) throw new Error(t('form.cropNameExists'));
      const payload = {
        name: data.name,
        family: data.family,
        icon: data.icon,
        color: data.color,
        daysNursery: toNum(data.daysNursery),
        daysToHarvest: toNum(data.daysToHarvest),
        harvestDays: toNum(data.harvestDays),
        spacingCm: toNum(data.spacingCm),
        rowSpacingCm: toNum(data.rowSpacingCm),
        yieldKgM2: toNum(data.yieldKgM2),
        salePrice: toNum(data.salePrice),
        sunNeed: data.sunNeed || 'full',
        seedsPerGram: toNum(data.seedsPerGram),
        seedsPerHole: toNum(data.seedsPerHole),
        seedExtraPct: toNum(data.seedExtraPct),
        trayCells: toNum(data.trayCells),
        nurseryLossPct: toNum(data.nurseryLossPct),
        notes: data.notes,
      };
      if (data.id) {
        actions.updateCrop(data.id, payload);
        showToast(t('toast.auto78'));
      } else {
        actions.addCrop(payload);
        showToast(t('toast.auto79'));
      }
      closeModal();
      return;
    }
    if (type === 'variety') {
      actions.addVariety(data.cropId, data.name);
      openVarietiesModal(data.cropId);
      showToast(t('toast.auto80'));
      return;
    }
    if (type === 'planting') {
      if (!data.cropId) throw new Error(t('errors.cropRequired'));
      if (!data.bedId) throw new Error(t('errors.bedRequired'));
      if (!data.sowDate) throw new Error(t('errors.plantingDateRequired'));
      if (toNum(data.lengthM) <= 0) throw new Error(t('form.lengthPositive'));
      if (toNum(data.rows) < 1) throw new Error(t('form.atLeastOneRow'));
      if (!START_TYPES.includes(data.startType)) throw new Error(t('form.startTypeInvalid'));
      if (data.startType === 'self' && toNum(data.daysNursery) <= 0) {
        throw new Error(t('errors.nurseryDaysRequired'));
      }
      const payload = {
        cropId: data.cropId,
        varietyId: data.varietyId || null,
        bedId: data.bedId,
        season: Number(data.season) || getState().settings.season,
        sowDate: data.sowDate,
        lengthM: toNum(data.lengthM),
        rows: toNum(data.rows),
        startType: data.startType,
        daysNursery: toNum(data.daysNursery),
        daysToHarvest: toNum(data.daysToHarvest),
        harvestDays: toNum(data.harvestDays),
        notes: data.notes,
        itineraryIds: data.itineraryIds || [],
      };
      if (data.id) {
        actions.savePlanting(payload, data.id);
        showToast(t('toast.auto81'));
      } else {
        actions.savePlanting(payload);
        showToast(t('toast.auto82'));
      }
      closeModal();
      return;
    }
    if (type === 'harvest') {
      if (!data.plantingId) throw new Error(t('form.plantingRequired'));
      if (!data.date) throw new Error(t('errors.harvestDateRequired'));
      if (toNum(data.quantity) <= 0) throw new Error(t('errors.harvestQuantityPositive'));
      const payload = {
        plantingId: data.plantingId,
        date: data.date,
        quantity: toNum(data.quantity),
        unit: data.unit,
        price: data.price === '' || data.price == null ? null : toNum(data.price),
        quality: data.quality || '',
        workMinutes: toNum(data.workMinutes),
        notes: data.notes,
      };
      if (data.id) {
        actions.saveHarvest(payload, data.id);
        showToast(t('toast.auto83'));
      } else {
        actions.saveHarvest(payload);
        showToast(t('toast.auto84'));
      }
      closeModal();
      return;
    }
    if (type === 'labor') {
      if (!String(data.description || '').trim()) throw new Error(t('errors.laborDescription'));
      if (!data.date) throw new Error(t('errors.laborDate'));
      if (toNum(data.minutes) <= 0) throw new Error(t('errors.laborMinutes'));
      if (toNum(data.hourlyRate) < 0) throw new Error(t('errors.laborRate'));
      const payload = {
        date: data.date,
        season: Number(data.season) || getState().settings.season,
        description: data.description,
        plantingId: data.plantingId || null,
        minutes: toNum(data.minutes),
        hourlyRate: toNum(data.hourlyRate),
        notes: data.notes,
      };
      if (data.id) {
        actions.saveLabor(payload, data.id);
        showToast(t('toast.auto85'));
      } else {
        actions.saveLabor(payload);
        showToast(t('toast.auto86'));
      }
      closeModal();
      return;
    }
    if (type === 'cost') {
      if (!String(data.description || '').trim()) throw new Error(t('errors.costDescription'));
      if (!data.date) throw new Error(t('errors.costDate'));
      if (toNum(data.amount) <= 0) throw new Error(t('errors.costAmount'));
      if (!COST_CATEGORIES.some((category) => category.id === data.category)) {
        throw new Error(t('errors.costCategory'));
      }
      const payload = {
        date: data.date,
        season: Number(data.season) || getState().settings.season,
        description: data.description,
        plantingId: data.plantingId || null,
        category: data.category,
        amount: toNum(data.amount),
        notes: data.notes,
      };
      if (data.id) {
        actions.saveCost(payload, data.id);
        showToast(t('toast.auto87'));
      } else {
        actions.saveCost(payload);
        showToast(t('toast.auto88'));
      }
      closeModal();
      return;
    }
    if (type === 'task') {
      if (!String(data.title || '').trim()) throw new Error(t('errors.taskTitle'));
      const payload = {
        title: data.title,
        dueDate: data.dueDate,
        notes: data.notes,
        recurrence: data.recurrence || 'none',
        repeatUntil: data.repeatUntil || null,
      };
      if (data.id) {
        actions.updateManualTask(data.id, payload);
        showToast(t('toast.auto89'));
      } else {
        actions.addManualTask(payload);
        showToast(t('toast.auto90'));
      }
      closeModal();
      return;
    }
    if (type === 'seed-stock') {
      const payload = {
        cropId: data.cropId,
        varietyId: data.varietyId || null,
        label: data.label,
        quantity: toNum(data.quantity),
        unit: data.unit,
        provider: data.provider,
        expiresOn: data.expiresOn,
        notes: data.notes,
      };
      if (data.id) {
        actions.saveSeedStock(payload, data.id);
        showToast(t('toast.auto91'));
      } else {
        actions.saveSeedStock(payload);
        showToast(t('toast.auto92'));
      }
      closeModal();
      return;
    }
    if (type === 'nursery') {
      const payload = {
        cropId: data.cropId,
        varietyId: data.varietyId || null,
        season: Number(data.season) || state.settings.season,
        sowDate: data.sowDate,
        trays: toNum(data.trays),
        trayCells: toNum(data.trayCells),
        sownSeeds: toNum(data.sownSeeds),
        germinated: toNum(data.germinated),
        transplanted: toNum(data.transplanted),
        transplantDate: data.transplantDate,
        notes: data.notes,
      };
      if (data.id) {
        actions.saveNurseryBatch(payload, data.id);
        showToast(t('toast.auto93'));
      } else {
        actions.saveNurseryBatch(payload);
        showToast(t('toast.auto94'));
      }
      closeModal();
      return;
    }
    if (type === 'itinerary') {
      if (!String(data.name || '').trim()) throw new Error(t('errors.itineraryName'));
      if (data.id) {
        actions.updateItinerary(data.id, { name: data.name, description: data.description });
        showToast(t('toast.auto95'));
      } else {
        actions.addItinerary({ name: data.name, description: data.description });
        showToast(t('toast.auto96'));
      }
      closeModal();
      return;
    }
    if (type === 'itinerary-task') {
      if (!String(data.title || '').trim()) throw new Error(t('errors.taskTitle'));
      if (!ITINERARY_ANCHORS.some((anchor) => anchor.id === data.anchor)) throw new Error(t('errors.milestone'));
      const days = toNum(data.days);
      if (!Number.isInteger(days) || days < 0 || days > 365) throw new Error(t('form.daysRange'));
      const offsetDays = data.direction === 'before' ? -days : days;
      const payload = {
        title: data.title,
        anchor: data.anchor,
        offsetDays,
        notes: data.notes,
      };
      if (data.id) {
        actions.saveItineraryTask(data.itineraryId, payload, data.id);
        showToast(t('toast.auto97'));
      } else {
        actions.saveItineraryTask(data.itineraryId, payload);
        showToast(t('toast.auto98'));
      }
      closeModal();
      return;
    }
    if (type === 'itinerary-apply') {
      const result = actions.setItineraryPlantings(data.itineraryId, data.plantingIds || []);
      showToast(result.applied > 0
        ? tn('toast.itineraryApplied', result.applied, { count: result.applied, season: result.season })
        : t('toast.itineraryNotApplied', { season: result.season }));
      closeModal();
      return;
    }
    if (type === 'note') {
      if (!String(data.title || '').trim()) throw new Error(t('errors.noteTitle'));
      if (!data.date) throw new Error(t('errors.noteDate'));
      const payload = {
        date: data.date,
        title: data.title,
        text: data.text,
        plantingId: data.plantingId || null,
        photo: data.photo || '',
      };
      if (data.id) {
        actions.saveNote(payload, data.id);
        showToast(t('toast.auto99'));
      } else {
        actions.saveNote(payload);
        showToast(t('toast.auto100'));
      }
      closeModal();
      return;
    }
    if (type === 'batch-move') {
      if (!data.bedId) throw new Error(t('errors.bedRequired'));
      const ids = [...(ui.plan.selected || [])];
      if (!ids.length) throw new Error(t('errors.selectPlantings'));
      const count = actions.batchMovePlantings(ids, data.bedId);
      clearPlanSelection();
      closeModal();
      renderApp();
      showToast(tn('toast.batchMoved', count, { count }));
      return;
    }
    if (type === 'batch-season') {
      const ids = [...(ui.plan.selected || [])];
      if (!ids.length) throw new Error(t('errors.selectPlantings'));
      const count = actions.batchSetPlantingSeason(ids, Number(data.season));
      clearPlanSelection();
      closeModal();
      renderApp();
      showToast(tn('toast.batchSeason', count, { count }));
      return;
    }
    if (type === 'batch-shift') {
      const ids = [...(ui.plan.selected || [])];
      if (!ids.length) throw new Error(t('errors.selectPlantings'));
      const count = actions.batchShiftPlantings(ids, Number(data.days));
      clearPlanSelection();
      closeModal();
      renderApp();
      showToast(tn('toast.batchShift', count, { count }));
      return;
    }
    if (type === 'duplicate-season') {
      const targetSeason = Number(data.toSeason);
      if (!Number.isInteger(targetSeason) || targetSeason < 1900 || targetSeason > 2200) {
        throw new Error(t('errors.seasonRequired'));
      }
      const sourceSeason = getState().settings.season;
      const count = actions.duplicateSeason({ fromSeason: sourceSeason, toSeason: targetSeason });
      clearPlanSelection();
      closeModal();
      actions.setSeason(targetSeason);
      showToast(tn('toast.batchCopied', count, { count, season: targetSeason }));
      return;
    }
    throw new Error(t('form.unrecognized'));
  } catch (error) {
    formError(form, error.message || t('form.saveFailed'));
  }
});

document.addEventListener('input', (event) => {
  const target = event.target;
  const search = target.dataset?.search;
  if (!search) return;
  if (search === 'plan') {
    ui.plan.query = target.value;
    ui.plan.selected = [];
  }
  else if (search === 'catalog') ui.catalog.query = target.value;
  else if (search === 'seeds') ui.seeds.query = target.value;
  else if (search === 'harvests') ui.harvests.query = target.value;
  else if (search === 'sales') ui.sales.query = target.value;
  else if (search === 'notes') ui.notes.query = target.value;
  else return;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => renderApp(), 120);
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (target.id === 'language-select') {
    setLocale(target.value);
    renderApp();
    showToast(t('toast.languageChanged'));
    return;
  }
  if (target.id === 'import-file') {
    const file = target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      const imported = actions.parseImport(text);
      askConfirm({
        title: 'Importar copia',
        message: `Se reemplazarán todos los datos actuales por la copia "${file.name}". Esta acción no se puede deshacer.`,
        confirmLabel: 'Importar y reemplazar',
        onConfirm: async () => {
          resetFilters();
          actions.importState(imported);
          await hydratePhotos();
          renderApp();
          showToast(t('toast.auto101'));
        },
      });
    }).catch((error) => {
      showToast(error.message || t('toast.readFileFailed'), 'danger');
    }).finally(() => {
      target.value = '';
    });
    return;
  }
  if (target.id === 'report-prices-file') {
    const file = target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      const result = actions.importPricesCsv(text);
      renderApp();
      const missing = result.missing.length > 0
        ? t('toast.unmatchedCount', { count: result.missing.length })
        : '';
      showToast(tn('toast.pricesImported', result.updated, { count: result.updated, missing }), 'success');
    }).catch((error) => {
      showToast(error.message || t('toast.priceCsvImportFailed'), 'danger');
    }).finally(() => {
      target.value = '';
    });
    return;
  }
  if (target.id === 'sales-import-file') {
    const file = target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      const result = actions.importHuertoMercadilloSales(text);
      renderApp();
      const skipped = result.skipped > 0 ? t('toast.skippedCount', { count: result.skipped }) : '';
      const unmapped = result.unmapped > 0 ? t('toast.unmappedCount', { count: result.unmapped }) : '';
      showToast(tn('toast.salesImported', result.imported, { count: result.imported, skipped, unmapped }), result.imported > 0 ? 'success' : 'info');
    }).catch((error) => {
      showToast(error.message || t('toast.hmImportFailed'), 'danger');
    }).finally(() => {
      target.value = '';
    });
    return;
  }
  if (target.matches?.('select[data-sale-map]')) {
    const row = target.closest('[data-sale-row]');
    const productKey = target.dataset.productKey || row?.dataset.productKey || '';
    const cropSelect = row?.querySelector('select[data-sale-map="crop"]');
    const cropId = target.dataset.saleMap === 'crop' ? target.value : cropSelect?.value || '';
    const varietyId = target.dataset.saleMap === 'variety' ? target.value : '';
    const result = actions.setSaleProductMapping(productKey, cropId || null, varietyId || null);
    renderApp();
    showToast(result.updated > 0
      ? tn('toast.salesMappingUpdated', result.updated, { count: result.updated })
      : t('toast.productUpdated'));
    return;
  }
  if (target.matches?.('[data-plan-select]')) {
    const selected = new Set(ui.plan.selected || []);
    if (target.checked) selected.add(target.dataset.id);
    else selected.delete(target.dataset.id);
    ui.plan.selected = [...selected];
    renderApp();
    return;
  }
  if (target.matches?.('[data-filter="task-filter"]')) {
    const next = ['pending', 'today', 'overdue', 'week', 'all', 'done'].includes(target.value)
      ? target.value
      : 'pending';
    ui.tasks.filter = next;
    if (['today', 'overdue', 'week'].includes(next)) ui.tasks.view = 'list';
    renderApp();
    return;
  }
  const filter = target.dataset?.filter;
  if (!filter) return;
  if (filter === 'plan-parcel') {
    ui.plan.parcelId = target.value;
    ui.plan.selected = [];
  }
  else if (filter === 'catalog-family') ui.catalog.family = target.value;
  else if (filter === 'calendar-parcel') ui.calendar.parcelId = target.value;
  else if (filter === 'calendar-type') ui.calendar.type = target.value;
  else if (filter === 'harvest-season') ui.harvests.season = target.value === 'all' ? 'all' : 'current';
  else if (filter === 'sales-season') ui.sales.season = target.value === 'all' ? 'all' : 'current';
  else if (filter === 'report-season') ui.report.season = Number(target.value) || getState().settings.season;
  else if (filter === 'note-photo') ui.notes.photo = target.value;
  else return;
  renderApp();
});

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const typing = Boolean(target && (
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    || target.isContentEditable
  ));
  const dialogOpen = modalRoot.classList.contains('is-open');
  if (!typing && !dialogOpen && !event.ctrlKey && !event.metaKey && !event.repeat) {
    if (event.key === '?') {
      event.preventDefault();
      openKeyboardHelp();
      return;
    }
    if (event.altKey) {
      const routes = ['resumen', 'plan', 'calendario', 'tareas', 'informe', 'ajustes'];
      const digit = Number(event.key);
      if (Number.isInteger(digit) && digit >= 1 && digit <= routes.length) {
        event.preventDefault();
        closeModal();
        ui.mobileNav = false;
        ui.route = routes[digit - 1];
        history.replaceState(null, '', `#/${ui.route}`);
        renderApp();
        return;
      }
      const hotkey = String(event.key || '').toLowerCase();
      if (hotkey === 'n') {
        event.preventDefault();
        openPlantingModal();
        return;
      }
      if (hotkey === 't') {
        event.preventDefault();
        openTaskModal();
        return;
      }
    }
  }
  if (event.key === 'Escape') {
    if (modalRoot.classList.contains('is-open')) {
      closeModal();
    } else if (ui.mobileNav) {
      ui.mobileNav = false;
      renderApp();
    }
    return;
  }
  if (event.key === 'Tab') {
    const modal = modalRoot.querySelector('.modal');
    if (!modal) return;
    const focusable = modal.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

// En iPad/iPhone, Enter en un campo de una línea debe cerrar el teclado.
// Si el campo está dentro de un formulario, primero se envía y luego se quita
// el foco; en un textarea, Enter sigue siendo un salto de línea.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.isComposing) return;
  const target = event.target;
  if (!target) return;
  if (target.tagName === 'TEXTAREA') {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      target.blur();
    }
    return;
  }
  if (target.tagName !== 'INPUT') return;
  if (!target.closest('form')) {
    event.preventDefault();
    target.blur();
  }
});

document.addEventListener('submit', () => {
  const active = document.activeElement;
  if (!active || active.tagName !== 'INPUT') return;
  setTimeout(() => {
    if (active.isConnected) active.blur();
  }, 0);
});

async function updateApp() {
  if (!navigator.onLine) {
    showToast(t('toast.auto102'), 'info');
    return;
  }
  if (!('serviceWorker' in navigator)) {
    window.location.reload();
    return;
  }
  const buttons = [...document.querySelectorAll('[data-action="update-app"]')];
  buttons.forEach((button) => { button.disabled = true; });
  showToast(t('toast.auto103'), 'info');
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      window.location.reload();
      return;
    }
    await registration.update();
    const worker = registration.installing || registration.waiting;
    if (worker) {
      await Promise.race([
        new Promise((resolve) => {
          const check = () => {
            if (worker.state === 'activated' || worker.state === 'redundant') resolve();
          };
          worker.addEventListener('statechange', check);
          check();
        }),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    }
    window.location.reload();
  } catch (error) {
    buttons.forEach((button) => { button.disabled = false; });
    showToast(t('toast.auto104'), 'danger');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('./sw.js').then((registration) => {
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            showToast(t('toast.auto105'), 'info');
          }
        });
      });
    }).catch((error) => {
      console.warn('No se pudo registrar el service worker:', error);
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register);
}

async function init() {
  syncInstallState();
  await initI18n();
  if (!location.hash) {
    history.replaceState(null, '', '#/resumen');
  }
  ui.route = routeIdFromHash();
  window.addEventListener('hashchange', () => {
    const nextRoute = routeIdFromHash();
    if (nextRoute === ui.route) {
      ui.mobileNav = false;
      renderApp();
      return;
    }
    closeModal();
    ui.mobileNav = false;
    ui.route = nextRoute;
    renderApp();
  });
  window.addEventListener('surco:install-available', () => {
    syncInstallState();
    renderApp();
  });
  window.addEventListener('appinstalled', () => {
    window.__surcoInstallPrompt = null;
    ui.installed = true;
    ui.canInstall = false;
    renderApp();
    showToast(t('toast.auto106'));
  });
  window.addEventListener('offline', () => showToast(t('toast.auto107'), 'info'));
  window.addEventListener('online', () => {
    showToast(t('toast.auto108'), 'success');
    configureAutoSync();
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== HUERTO_MERCADILLO_BRIDGE_KEY) return;
    clearTimeout(bridgeSyncTimer);
    bridgeSyncTimer = setTimeout(() => syncSalesBridgeNow({ silent: true }), 600);
  });
  await hydratePhotos();
  subscribe(renderApp);
  renderApp();
  maybeShowOnboarding();
  configureAutoSync();
  setTimeout(() => {
    if (!document.querySelector('.modal') && readHuertoMercadilloBridge()) {
      syncSalesBridgeNow({ silent: true });
    }
  }, 1200);
  const storageAsked = (() => {
    try {
      return localStorage.getItem('surco.storage.asked') === '1';
    } catch {
      return false;
    }
  })();
  if (!storageAsked) {
    try {
      localStorage.setItem('surco.storage.asked', '1');
    } catch {
      // El navegador puede bloquear el almacenamiento local.
    }
  }
  refreshStorageStatus({ request: !storageAsked }).catch(() => {});
  registerServiceWorker();
}

init().catch((error) => {
  console.error('No se pudo iniciar Surco:', error);
});
