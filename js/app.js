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
  SUPPLY_CATEGORIES,
  SUPPLY_UNITS,
  IRRIGATION_METHODS,
  SOIL_TEXTURES,
  DEFAULT_SOIL_TEXTURE,
  DEFAULT_DEPLETION_PCT,
  DEFAULT_ROOT_DEPTH_CM,
  FRUIT_SPECIES,
  MAP_BOARD_MIN_HEIGHT,
  SCOUTING_TYPES,
  SCOUTING_SEVERITIES,
  SCOUTING_STATUSES,
  SCOUTING_SYMPTOMS,
  SCOUTING_PLANT_PARTS,
  PURCHASE_CATEGORIES,
  PURCHASE_PRIORITIES,
  PURCHASE_STATUSES,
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
  cloudState,
  clearSyncConfig,
  downloadSnapshot,
  downloadSnapshotWithMeta,
  generateCloudCode,
  readSyncConfig,
  saveSyncConfig,
  SURCO_CLOUD_URL,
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
  bedHydraulicSummary,
  compareParcelMapPosition,
  computeDates,
  costCategoryLabel,
  DEFAULT_DRIP_EFFICIENCY,
  DEFAULT_IRRIGATION_FACTOR,
  DEFAULT_RAIN_FACTOR,
  eventsBetween,
  fruitLabel,
  fruitHistory,
  fruitSpeciesInfo,
  getBed,
  getCrop,
  getFruitProfile,
  getFruitSpecies,
  getItinerary,
  getParcel,
  getStartType,
  getVariety,
  harvestQualityLabel,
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
import { getPhoto } from './photos.js';
import { getLocaleTag, initI18n, setLocale, t, tc, tn } from './i18n.js';
import {
  HYDRAWISE_API_KEY_URL,
  HYDRAWISE_CODE_PATTERN,
  fetchHydrawiseEvents,
  fetchHydrawiseStatus,
  generateHydrawiseCode,
  normalizeHydrawiseConfig,
  setupHydrawise,
  switchHydrawiseController,
} from './hydrawise.js';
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
import { renderFruits } from './views/fruits.js';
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
import { renderInventory } from './views/inventory.js';
import { renderIrrigation } from './views/irrigation.js';
import { getScoutingGuide, renderScouting, renderScoutingGuide } from './views/scouting.js';
import { renderPurchases } from './views/purchases.js';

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

const KEYBOARD_MIN_INSET = 80;

function isEditableField(element) {
  if (!element) return false;
  if (element.isContentEditable) return true;
  if (element.tagName === 'TEXTAREA') return true;
  if (element.tagName !== 'INPUT') return false;
  return !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color', 'range']
    .includes(String(element.type || 'text').toLowerCase());
}

function keepModalFieldVisible(field) {
  const modal = field?.closest?.('#modal-root .modal');
  if (!field || !modal) return;
  const modalRect = modal.getBoundingClientRect();
  const fieldRect = field.getBoundingClientRect();
  const header = modal.querySelector('.modal-head');
  const footer = modal.querySelector('.modal-foot');
  const topLimit = modalRect.top + (header?.getBoundingClientRect().height || 0) + 12;
  const bottomLimit = modalRect.bottom - (footer?.getBoundingClientRect().height || 0) - 12;
  if (fieldRect.bottom > bottomLimit) modal.scrollTop += fieldRect.bottom - bottomLimit;
  else if (fieldRect.top < topLimit) modal.scrollTop -= topLimit - fieldRect.top;
}

function syncKeyboardInset() {
  const viewport = window.visualViewport;
  const active = document.activeElement;
  const inModal = Boolean(active?.closest?.('#modal-root .modal'));
  const editing = inModal && isEditableField(active);
  const rawInset = isAppleTouchDevice() && editing && viewport
    ? Math.max(0, window.innerHeight - viewport.height)
    : 0;
  const inset = rawInset >= KEYBOARD_MIN_INSET ? rawInset : 0;
  document.documentElement.style.setProperty('--keyboard-inset', `${inset}px`);
  document.body.classList.toggle('keyboard-open', inset > 0);
  if (editing && isAppleTouchDevice()) {
    requestAnimationFrame(() => keepModalFieldVisible(active));
    window.setTimeout(() => keepModalFieldVisible(active), 280);
  }
}

window.visualViewport?.addEventListener('resize', syncKeyboardInset);
window.visualViewport?.addEventListener('scroll', syncKeyboardInset);
window.addEventListener('resize', syncKeyboardInset);
window.addEventListener('orientationchange', () => window.setTimeout(syncKeyboardInset, 250));
document.addEventListener('focusin', (event) => {
  if (!event.target?.closest?.('#modal-root .modal')) return;
  syncKeyboardInset();
  window.setTimeout(syncKeyboardInset, 80);
  window.setTimeout(syncKeyboardInset, 320);
});
document.addEventListener('focusout', (event) => {
  if (!event.target?.closest?.('#modal-root .modal')) return;
  window.setTimeout(syncKeyboardInset, 0);
  window.setTimeout(syncKeyboardInset, 320);
});

const ROUTES = [
  { id: 'resumen', icon: 'home', render: renderDashboard, bottom: true },
  { id: 'plan', icon: 'sprout', render: renderPlan, bottom: true },
  { id: 'calendario', icon: 'calendar', render: renderCalendar, bottom: true },
  { id: 'tareas', icon: 'checkSquare', render: renderTasks, bottom: true },
  { id: 'itinerarios', icon: 'timeline', render: renderItineraries },
  { id: 'parcelas', icon: 'layers', render: renderParcels },
  { id: 'frutales', icon: 'tree', render: renderFruits },
  { id: 'mapa', icon: 'map', render: renderMap, bottom: true },
  { id: 'rotaciones', icon: 'refresh', render: renderRotations },
  { id: 'semillas', icon: 'seed', render: renderSeeds },
  { id: 'cosechas', icon: 'basket', render: renderHarvests },
  { id: 'ventas', icon: 'receipt', render: renderSales },
  { id: 'costes', icon: 'wallet', render: renderCosts },
  { id: 'insumos', icon: 'package', render: renderInventory },
  { id: 'riego', icon: 'water', render: renderIrrigation },
  { id: 'sanidad', icon: 'bug', render: renderScouting },
  { id: 'compras', icon: 'cart', render: renderPurchases },
  { id: 'cuaderno', icon: 'notebook', render: renderNotes },
  { id: 'catalogo', icon: 'book', render: renderCatalog },
  { id: 'informe', icon: 'chart', render: renderReport },
  { id: 'clima', icon: 'sun', render: renderClimate },
  { id: 'ajustes', icon: 'sliders', render: renderSettings },
];

const NAV_GROUPS = [
  { titleKey: 'nav.group.planning', ids: ['resumen', 'plan', 'calendario', 'tareas', 'itinerarios'] },
  { titleKey: 'nav.group.garden', ids: ['parcelas', 'frutales', 'mapa', 'rotaciones', 'semillas', 'cosechas', 'ventas', 'costes', 'insumos', 'riego', 'sanidad', 'compras', 'cuaderno', 'catalogo'] },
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
  catalog: { tab: 'crops', query: '', family: 'all', associationsOpen: false, fruitQuery: '' },
  fruits: {
    harvestSeason: String(initialToday.slice(0, 4)),
    historyFruitId: null,
    historyYear: 'all',
    historyType: 'all',
  },
  seeds: { query: '' },
  harvests: { query: '', season: initialToday.slice(0, 4) },
  sales: { query: '', season: 'current' },
  inventory: { query: '', category: 'all', alert: 'all' },
  irrigation: { query: '', parcelId: 'all', method: 'all', tab: 'records' },
  scouting: { query: '', parcelId: 'all', type: 'all', status: 'all' },
  purchases: { query: '', category: 'all', status: 'all', priority: 'all' },
  notes: { query: '', photo: 'all' },
  calendar: { month: initialToday.slice(0, 7), parcelId: 'all', type: 'all' },
  tasks: { view: 'list', filter: 'pending', weekStart: startOfWeekISO(initialToday) },
  report: { season: null },
  map: { selection: null, layersOpen: false, polygonEdit: null, bgAdjust: false },
};

let lastFocusedElement = null;
let pendingConfirm = null;
let lastRenderedRoute = null;
let searchTimer = null;
let installPrompt = window.__surcoInstallPrompt || null;
let autoSyncTimer = null;
let syncInFlight = false;
let bridgeSyncTimer = null;
let hydrawiseModalState = { status: null, controllers: null, pendingKey: '', code: '', error: '' };
let mapClickSuppressionUntil = 0;
let mapViewCleanup = null;
const MAP_VIEW_PREFS_KEY = 'surco.map.prefs.v1';
const MAP_ZOOM_MIN = 0.3;
const MAP_ZOOM_MAX = 2;
const MAP_ZOOM_STEP = 0.1;
const MAP_FILTER_DEFAULTS = {
  showPlantings: true,
  showCovers: true,
  showEmpty: true,
  attentionOnly: false,
  date: '',
  family: '',
  crop: '',
  status: 'all',
  parcelId: 'all',
};
const SURCO_CONTROL_CHANNEL = 'surco.control.v1';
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
        <span class="sidebar-copyright">${esc(t('nav.licenseLine'))}</span>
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
  if (route.id !== 'mapa' && (ui.map.polygonEdit || ui.map.bgAdjust)) {
    ui.map.polygonEdit = null;
    ui.map.bgAdjust = false;
  }
  const focus = captureFocus();
  const mainHtml = route.render(state, ui);
  const readOnlyBanner = state.settings.accessMode === 'viewer'
    ? `<div class="readonly-banner" role="status">${icon('info', 16)} <span>${esc(t('settings.access.banner'))}</span></div>`
    : '';
  app.innerHTML = `
    <div class="app-shell ${ui.mobileNav ? 'nav-open' : ''}">
      <button type="button" class="skip-link" data-action="skip-to-content">${esc(t('nav.skip'))}</button>
      ${renderSidebar(state)}
      <div class="nav-backdrop" data-action="close-mobile-nav"></div>
      <div class="main">
        ${renderTopbar(state)}
        <main class="view" id="view" tabindex="-1">${readOnlyBanner}${mainHtml}</main>
        ${renderBottomNav()}
      </div>
    </div>
  `;
  document.title = `${t(`nav.titles.${route.id}`)} · ${APP_NAME}`;
  document.body.classList.toggle('modal-open', modalRoot.classList.contains('is-open'));
  document.body.classList.toggle('nav-open', ui.mobileNav);
  restoreFocus(focus);
  if (route.id === 'mapa') wireMapInteractions();
  if (route.id === 'tareas') wireTaskWorkloadInteractions();
  if (route.id === 'plan') wirePlanOrderingInteractions();
  if (lastRenderedRoute !== route.id) {
    lastRenderedRoute = route.id;
    window.scrollTo(0, 0);
  }
}

function wireTaskWorkloadInteractions() {
  const board = document.querySelector('.workload-board');
  if (!board) return;
  let draggingId = '';
  const clearOver = () => board.querySelectorAll('.is-drag-over').forEach((col) => col.classList.remove('is-drag-over'));
  board.querySelectorAll('[data-workload-task-id]').forEach((card) => {
    if (card.getAttribute('draggable') !== 'true') return;
    card.addEventListener('dragstart', (event) => {
      draggingId = card.dataset.workloadTaskId;
      card.classList.add('is-dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        try { event.dataTransfer.setData('text/plain', draggingId); } catch { /* Algunos navegadores no permiten escribir el portapapeles. */ }
      }
    });
    card.addEventListener('dragend', () => {
      draggingId = '';
      card.classList.remove('is-dragging');
      clearOver();
    });
  });
  board.querySelectorAll('[data-workload-date]').forEach((column) => {
    column.addEventListener('dragover', (event) => {
      if (!draggingId) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      column.classList.add('is-drag-over');
    });
    column.addEventListener('dragleave', (event) => {
      if (!column.contains(event.relatedTarget)) column.classList.remove('is-drag-over');
    });
    column.addEventListener('drop', (event) => {
      if (!draggingId) return;
      event.preventDefault();
      clearOver();
      const task = findTask(draggingId);
      draggingId = '';
      if (!task || task.done) return;
      const targetDate = column.dataset.workloadDate;
      const diff = Math.round((Date.parse(`${targetDate}T12:00:00`) - Date.parse(`${task.dueDate}T12:00:00`)) / 86400000);
      if (!diff) return;
      try {
        actions.postponeTask(task, diff);
        showToast(t('toast.taskMovedTo', { date: formatDate(targetDate, { year: true }) }));
        renderApp();
      } catch (error) {
        showToast(error.message || t('toast.postponeTaskFailed'), 'danger');
      }
    });
  });
}

function wirePlanOrderingInteractions() {
  const rows = [...document.querySelectorAll('[data-plan-row-id]')];
  if (!rows.length) return;
  let draggingIds = [];
  const clearRows = () => rows.forEach((row) => row.classList.remove('is-plan-dragging', 'is-plan-drop-before', 'is-plan-drop-after'));
  document.querySelectorAll('[data-plan-drag-id]').forEach((handle) => {
    handle.addEventListener('dragstart', (event) => {
      const id = handle.dataset.planDragId;
      const selected = ui.plan.selectionMode ? (ui.plan.selected || []) : [];
      draggingIds = selected.includes(id) && selected.length ? [...selected] : [id];
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        try { event.dataTransfer.setData('text/plain', id); } catch { /* Sin portapapeles para el arrastre. */ }
      }
      handle.closest('[data-plan-row-id]')?.classList.add('is-plan-dragging');
      document.body.classList.add('is-plan-reordering');
    });
    handle.addEventListener('dragend', () => {
      draggingIds = [];
      clearRows();
      document.body.classList.remove('is-plan-reordering');
    });
  });
  rows.forEach((row) => {
    row.addEventListener('dragover', (event) => {
      if (!draggingIds.length) return;
      event.preventDefault();
      const rect = row.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      row.classList.toggle('is-plan-drop-before', !after);
      row.classList.toggle('is-plan-drop-after', after);
    });
    row.addEventListener('dragleave', (event) => {
      if (!row.contains(event.relatedTarget)) row.classList.remove('is-plan-drop-before', 'is-plan-drop-after');
    });
    row.addEventListener('drop', (event) => {
      if (!draggingIds.length) return;
      event.preventDefault();
      const ids = [...draggingIds];
      draggingIds = [];
      const targetId = row.dataset.planRowId;
      const rect = row.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      clearRows();
      document.body.classList.remove('is-plan-reordering');
      if (!targetId || ids.includes(targetId)) return;
      try {
        const moved = actions.reorderPlantingsBlock(ids, targetId, after ? 'after' : 'before');
        if (moved) {
          showToast(t(ids.length > 1 ? 'toast.planBlockReordered' : 'toast.planReordered'));
          renderApp();
        }
      } catch (error) {
        showToast(error.message || t('toast.reorderFailed'), 'danger');
      }
    });
  });
}

function selectMapTargetFromElement(target) {
  if (!target || typeof target.closest !== 'function') return false;
  const chip = target.closest('[data-map-drag-planting]');
  if (chip) {
    const id = chip.dataset.id;
    if (!id || !getState().plantings.some((planting) => planting.id === id)) return false;
    if (ui.map.selection?.type !== 'planting' || ui.map.selection?.id !== id) {
      ui.map.selection = { type: 'planting', id };
      renderApp();
    }
    return true;
  }
  if (target.closest('button, a, input, select, textarea')) return false;
  const bed = target.closest('.map-bed');
  if (bed) {
    const id = bed.dataset.bedId;
    if (!id || !getState().beds.some((item) => item.id === id)) return false;
    if (ui.map.selection?.type !== 'bed' || ui.map.selection?.id !== id) {
      ui.map.selection = { type: 'bed', id };
      renderApp();
    }
    return true;
  }
  if (target.closest('.map-parcel')) return false;
  if (target.closest('.map-viewport') && ui.map.selection) {
    ui.map.selection = null;
    renderApp();
    return true;
  }
  return false;
}

function handleMapSurfaceClick(event) {
  if (ui.map.polygonEdit || ui.map.bgAdjust) return;
  if (performance.now() < mapClickSuppressionUntil) return;
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  if (selectMapTargetFromElement(target)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

function wireMapInteractions() {
  if (mapViewCleanup) {
    mapViewCleanup();
    mapViewCleanup = null;
  }
  const layersPanel = document.getElementById('map-layers-panel');
  if (layersPanel) {
    layersPanel.addEventListener('change', (event) => {
      const input = event.target.closest?.('[data-map-filter]');
      if (!input) return;
      setMapFilter(input.dataset.mapFilter, input.type === 'checkbox' ? input.checked : input.value);
      renderApp();
    });
  }
  const board = document.querySelector('.map-board');
  document.querySelectorAll('[data-map-reorder-parcel]').forEach((handle) => {
    handle.addEventListener('pointerdown', (event) => startBedsParcelReorderDrag(event, handle));
    handle.addEventListener('keydown', moveBedsParcelByKeyboard);
  });
  document.querySelectorAll('[data-map-drag-bed-to-parcel]').forEach((handle) => {
    handle.addEventListener('pointerdown', (event) => startBedsBedMoveDrag(event, handle));
    handle.addEventListener('click', () => {
      if (performance.now() < mapClickSuppressionUntil) return;
      const bedId = handle.closest('.beds-bed')?.dataset.bedId;
      if (bedId) openMapMoveBedModal(bedId);
    });
  });
  if (board) {
    board.querySelectorAll('[data-map-drag-parcel]').forEach((handle) => {
      handle.addEventListener('pointerdown', (event) => startMapParcelDrag(event, handle, board));
    });
    board.querySelectorAll('[data-map-drag-planting]').forEach((chip) => {
      chip.addEventListener('pointerdown', (event) => startMapPlantingDrag(event, chip));
    });
  }
  const viewport = document.querySelector('.map-viewport');
  if (viewport) {
    viewport.addEventListener('click', handleMapSurfaceClick);
    mapViewCleanup = wireMapViewport(viewport, board);
  }
  const polygonLayer = document.querySelector('.map-polygon-draw-layer');
  if (polygonLayer) {
    polygonLayer.addEventListener('click', (event) => {
      if (!ui.map?.polygonEdit) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = board.getBoundingClientRect();
      const zoom = Number(board.dataset.mapZoom) || 1;
      const x = Math.max(0, Math.min(board.clientWidth, (event.clientX - rect.left) / zoom));
      const y = Math.max(0, Math.min(board.clientHeight, (event.clientY - rect.top) / zoom));
      ui.map.polygonEdit.points.push([Math.round(x), Math.round(y)]);
      renderApp();
    });
  }
  const bgLayer = document.querySelector('.map-bg-drag-layer');
  if (bgLayer) {
    let drag = null;
    const bgImage = document.querySelector('.map-real-background');
    const onBgDown = (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!ui.map?.bgAdjust) return;
      event.preventDefault();
      event.stopPropagation();
      const plan = getState().settings.mapPlan || {};
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        bgX: Number(plan.bgX) || 0,
        bgY: Number(plan.bgY) || 0,
        scale: Number(plan.bgScale) || 1,
        rotate: Number(plan.bgRotate) || 0,
      };
      try { bgLayer.setPointerCapture(event.pointerId); } catch { /* Opcional en navegadores antiguos. */ }
      bgLayer.classList.add('is-dragging');
    };
    const onBgMove = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      event.preventDefault();
      event.stopPropagation();
      const zoom = Number(board.dataset.mapZoom) || 1;
      drag.x = drag.bgX + (event.clientX - drag.startX) / zoom;
      drag.y = drag.bgY + (event.clientY - drag.startY) / zoom;
      if (bgImage) bgImage.style.transform = `translate(${drag.x}px, ${drag.y}px) rotate(${drag.rotate}deg) scale(${drag.scale})`;
    };
    const onBgUp = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      event.preventDefault();
      event.stopPropagation();
      const done = drag;
      drag = null;
      bgLayer.classList.remove('is-dragging');
      try { bgLayer.releasePointerCapture(done.id); } catch { /* Ya liberado. */ }
      const plan = getState().settings.mapPlan || {};
      actions.updateSettings({
        mapPlan: {
          ...plan,
          bgX: Math.round(done.x ?? done.bgX),
          bgY: Math.round(done.y ?? done.bgY),
        },
      });
      renderApp();
    };
    bgLayer.addEventListener('pointerdown', onBgDown);
    bgLayer.addEventListener('pointermove', onBgMove);
    bgLayer.addEventListener('pointerup', onBgUp);
    bgLayer.addEventListener('pointercancel', onBgUp);
    bgLayer.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
  }
}

function readMapViewPrefs() {
  try {
    const stored = JSON.parse(localStorage.getItem(MAP_VIEW_PREFS_KEY) || 'null');
    if (!stored || typeof stored !== 'object') return null;
    const zoom = Number(stored.zoom);
    const panX = Number(stored.panX);
    const panY = Number(stored.panY);
    const viewportW = Number(stored.viewportW);
    const viewportH = Number(stored.viewportH);
    if (!Number.isFinite(zoom) || zoom < MAP_ZOOM_MIN || zoom > MAP_ZOOM_MAX) return null;
    if (!Number.isFinite(panX) || !Number.isFinite(panY)) return null;
    return {
      zoom,
      panX,
      panY,
      viewVersion: Number(stored.viewVersion) || 0,
      viewportW: Number.isFinite(viewportW) ? viewportW : 0,
      viewportH: Number.isFinite(viewportH) ? viewportH : 0,
    };
  } catch {
    return null;
  }
}

function saveMapViewPrefs(view) {
  try {
    let current = {};
    try { current = JSON.parse(localStorage.getItem(MAP_VIEW_PREFS_KEY) || '{}') || {}; } catch { current = {}; }
    if (typeof current !== 'object' || Array.isArray(current)) current = {};
    localStorage.setItem(MAP_VIEW_PREFS_KEY, JSON.stringify({
      ...current,
      zoom: view.zoom,
      panX: view.panX,
      panY: view.panY,
      viewVersion: Number(view.viewVersion) || 0,
      ...(Number.isFinite(Number(view.viewportW)) && Number(view.viewportW) > 0
        ? { viewportW: Number(view.viewportW), viewportH: Number(view.viewportH) }
        : {}),
    }));
  } catch {
    // Sin almacenamiento, el mapa sigue funcionando con la vista en memoria.
  }
}

function saveMapMode(mode) {
  try {
    let current = {};
    try { current = JSON.parse(localStorage.getItem(MAP_VIEW_PREFS_KEY) || '{}') || {}; } catch { current = {}; }
    if (typeof current !== 'object' || Array.isArray(current)) current = {};
    localStorage.setItem(MAP_VIEW_PREFS_KEY, JSON.stringify({
      ...current,
    mode: mode === 'plan' ? 'plan' : mode === 'real' ? 'real' : mode === 'beds' ? 'beds' : mode === 'fruits' ? 'fruits' : mode === 'hydraulic' ? 'hydraulic' : 'cards',
    }));
  } catch {
    // Sin almacenamiento, el modo sigue funcionando en memoria.
  }
}

function readMapFilters() {
  const defaults = { ...MAP_FILTER_DEFAULTS };
  try {
    const stored = JSON.parse(localStorage.getItem(MAP_VIEW_PREFS_KEY) || 'null');
    const raw = stored?.filters;
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      showPlantings: raw.showPlantings !== false,
      showCovers: raw.showCovers !== false,
      showEmpty: raw.showEmpty !== false,
      attentionOnly: raw.attentionOnly === true,
      date: typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : '',
      family: typeof raw.family === 'string' ? raw.family : '',
      crop: typeof raw.crop === 'string' ? raw.crop : '',
      status: ['all', 'empty', 'planted', 'soon'].includes(raw.status) ? raw.status : 'all',
      parcelId: typeof raw.parcelId === 'string' ? raw.parcelId : 'all',
    };
  } catch {
    return defaults;
  }
}

function saveMapFilters(filters) {
  try {
    let current = {};
    try { current = JSON.parse(localStorage.getItem(MAP_VIEW_PREFS_KEY) || '{}') || {}; } catch { current = {}; }
    if (typeof current !== 'object' || Array.isArray(current)) current = {};
    localStorage.setItem(MAP_VIEW_PREFS_KEY, JSON.stringify({ ...current, filters }));
  } catch {
    // Sin almacenamiento, los filtros siguen funcionando durante la sesión.
  }
}

function setMapFilter(name, value) {
  if (!Object.prototype.hasOwnProperty.call(MAP_FILTER_DEFAULTS, name)) return;
  const filters = readMapFilters();
  if (typeof MAP_FILTER_DEFAULTS[name] === 'boolean') {
    filters[name] = Boolean(value);
  } else if (name === 'status') {
    filters.status = ['all', 'empty', 'planted', 'soon'].includes(value) ? value : 'all';
  } else {
    if (name === 'date' && value && !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return;
    filters[name] = String(value || '');
    if (name === 'family') {
      const state = getState();
      const crop = state.crops.find((item) => item.id === filters.crop);
      if (crop && filters.family && crop.family !== filters.family) filters.crop = '';
    }
  }
  saveMapFilters(filters);
}

/**
 * Refluye las fichas de parcela en vertical cuando su contenido crece.
 * Las posiciones guardadas se respetan si no hay solape; si dos fichas se
 * pisan, la inferior baja solo lo necesario. El tablero crece con ellas para
 * que ninguna quede cortada. Se usa en Plano y Tarjetas; Real y las vistas de
 * tarjetas ordenadas no tienen fichas absolutas y la función no hace nada.
 */
function layoutMapCards(board) {
  const cards = [...board.querySelectorAll('.map-parcel')];
  if (!cards.length) return;
  const gap = 20;
  const ordered = cards.slice().sort((a, b) => (
    (Number(a.dataset.mapY) || 0) - (Number(b.dataset.mapY) || 0)
    || (Number(a.dataset.mapX) || 0) - (Number(b.dataset.mapX) || 0)
  ));
  const placed = [];
  let bottom = 0;

  for (const card of ordered) {
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    if (!width || !height) continue;
    let x = Math.max(0, Number(card.dataset.mapX) || 0);
    let y = Math.max(0, Number(card.dataset.mapY) || 0);
    let checked = 0;
    while (checked < placed.length) {
      const other = placed[checked];
      const overlapsX = x < other.x + other.width && x + width > other.x;
      const overlapsY = y < other.y + other.height && y + height > other.y;
      if (overlapsX && overlapsY) {
        y = other.y + other.height + gap;
        checked = 0;
        continue;
      }
      checked += 1;
    }
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    card.dataset.mapX = String(x);
    card.dataset.mapY = String(y);
    placed.push({ x, y, width, height });
    bottom = Math.max(bottom, y + height);
  }

  board.style.height = `${Math.max(MAP_BOARD_MIN_HEIGHT, Math.ceil(bottom + 40))}px`;
}

function wireMapViewport(viewport, board) {
  if (board) layoutMapCards(board);
  const zoomLabel = document.querySelector('[data-map-zoom-value]');
  const zoomInButton = document.querySelector('[data-map-zoom-in]');
  const zoomOutButton = document.querySelector('[data-map-zoom-out]');
  const zoomFitButton = document.querySelector('[data-map-zoom-fit]');
  const storedView = readMapViewPrefs();
  const view = storedView || { zoom: 1, panX: 0, panY: 0 };
  let saveTimer = null;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const persistView = () => {
    saveMapViewPrefs({
      ...view,
      viewVersion: 3,
      viewportW: viewport.clientWidth,
      viewportH: viewport.clientHeight,
    });
  };
  const schedulePersist = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistView, 80);
  };
  const viewportRect = () => viewport.getBoundingClientRect();
  const constrain = () => {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (!width || !height) return;
    const scaledWidth = board.offsetWidth * view.zoom;
    const scaledHeight = board.offsetHeight * view.zoom;
    const pad = 24;
    view.panX = scaledWidth <= width - pad * 2
      ? (width - scaledWidth) / 2
      : clamp(view.panX, width - scaledWidth - pad, pad);
    view.panY = scaledHeight <= height - pad * 2
      ? (height - scaledHeight) / 2
      : clamp(view.panY, height - scaledHeight - pad, pad);
  };
  const apply = () => {
    board.style.transform = `translate(${view.panX}px, ${view.panY}px) scale(${view.zoom})`;
    board.dataset.mapZoom = String(view.zoom);
    if (zoomLabel) zoomLabel.textContent = `${Math.round(view.zoom * 100)}%`;
    if (zoomOutButton) zoomOutButton.disabled = view.zoom <= MAP_ZOOM_MIN + 0.0001;
    if (zoomInButton) zoomInButton.disabled = view.zoom >= MAP_ZOOM_MAX - 0.0001;
  };
  const zoomAtPoint = (clientX, clientY, nextZoom) => {
    const rect = viewportRect();
    const x = clamp(clientX - rect.left, 0, rect.width);
    const y = clamp(clientY - rect.top, 0, rect.height);
    const target = clamp(nextZoom, MAP_ZOOM_MIN, MAP_ZOOM_MAX);
    const worldX = (x - view.panX) / view.zoom;
    const worldY = (y - view.panY) / view.zoom;
    view.zoom = target;
    view.panX = x - worldX * target;
    view.panY = y - worldY * target;
    constrain();
    apply();
    schedulePersist();
  };
  const zoomByStep = (delta) => {
    const rect = viewportRect();
    zoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, view.zoom + delta);
  };
  const panBy = (dx, dy) => {
    view.panX += dx;
    view.panY += dy;
    constrain();
    apply();
    schedulePersist();
  };
  const fit = () => {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (!width || !height) return;
    const pad = clamp(Math.min(width, height) * 0.03, 16, 28);
    // Ajustar al ancho mantiene las fichas legibles aunque haya muchas filas.
    // Si el tablero no cabe a lo alto, empieza arriba y se recorre con paneo.
    view.zoom = clamp((width - pad * 2) / board.offsetWidth, MAP_ZOOM_MIN, MAP_ZOOM_MAX);
    view.panX = (width - board.offsetWidth * view.zoom) / 2;
    const scaledHeight = board.offsetHeight * view.zoom;
    view.panY = scaledHeight <= height - pad * 2
      ? (height - scaledHeight) / 2
      : pad;
    constrain();
    apply();
    schedulePersist();
  };

  const sameViewport = Boolean(storedView)
    && storedView.viewVersion === 3
    && Math.abs(storedView.viewportW - viewport.clientWidth) <= 2
    && Math.abs(storedView.viewportH - viewport.clientHeight) <= 2;
  if (sameViewport) {
    constrain();
    apply();
  } else if (storedView && storedView.viewVersion === 3 && storedView.viewportW > 0 && storedView.viewportH > 0) {
    // Al girar el iPad cambia el marco, pero no el zoom elegido por la persona.
    // Conservamos la escala y solo recolocamos el tablero dentro del nuevo marco.
    constrain();
    apply();
    schedulePersist();
  } else {
    fit();
  }

  const onZoomIn = () => zoomByStep(MAP_ZOOM_STEP);
  const onZoomOut = () => zoomByStep(-MAP_ZOOM_STEP);
  const onZoomFit = () => fit();
  if (zoomInButton) zoomInButton.addEventListener('click', onZoomIn);
  if (zoomOutButton) zoomOutButton.addEventListener('click', onZoomOut);
  if (zoomFitButton) zoomFitButton.addEventListener('click', onZoomFit);

  const onWheel = (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoomAtPoint(event.clientX, event.clientY, view.zoom * Math.exp(-event.deltaY * 0.0015));
  };
  viewport.addEventListener('wheel', onWheel, { passive: false });

  const onKeyDown = (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target?.closest?.('button, a, input, select, textarea')) return;
    let handled = true;
    if (event.key === '+' || event.key === '=') zoomByStep(MAP_ZOOM_STEP);
    else if (event.key === '-' || event.key === '_') zoomByStep(-MAP_ZOOM_STEP);
    else if (event.key === '0') fit();
    else if (event.key === 'ArrowLeft') panBy(60, 0);
    else if (event.key === 'ArrowRight') panBy(-60, 0);
    else if (event.key === 'ArrowUp') panBy(0, 60);
    else if (event.key === 'ArrowDown') panBy(0, -60);
    else handled = false;
    if (handled) event.preventDefault();
  };
  viewport.addEventListener('keydown', onKeyDown);

  const pointers = new Map();
  let panStart = null;
  let pinch = null;
  let moved = false;
  let tapTarget = null;
  let maxPointers = 0;
  const beginPinch = () => {
    const [a, b] = [...pointers.values()];
    if (!a || !b) return;
    pinch = {
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
      zoom: view.zoom,
      panX: view.panX,
      panY: view.panY,
    };
  };
  const onPointerDown = (event) => {
    if (ui.map?.polygonEdit || ui.map?.bgAdjust) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target?.closest?.('button, a, input, select, textarea, [data-map-drag-parcel], [data-map-drag-planting]')) return;
    event.preventDefault();
    if (pointers.size === 0) {
      tapTarget = event.target instanceof Element ? event.target : null;
      maxPointers = 0;
    }
    viewport.focus({ preventScroll: true });
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { viewport.setPointerCapture(event.pointerId); } catch { /* Algunos navegadores no lo permiten. */ }
    viewport.classList.add('is-panning');
    if (pointers.size === 1) {
      moved = false;
      panStart = { x: event.clientX, y: event.clientY, panX: view.panX, panY: view.panY };
      pinch = null;
    } else if (pointers.size === 2) {
      panStart = null;
      beginPinch();
    }
    maxPointers = Math.max(maxPointers, pointers.size);
  };
  const onPointerMove = (event) => {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    point.x = event.clientX;
    point.y = event.clientY;
    if (pointers.size >= 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const rect = viewportRect();
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const nextZoom = clamp(pinch.zoom * distance / pinch.distance, MAP_ZOOM_MIN, MAP_ZOOM_MAX);
      const worldX = (pinch.midX - rect.left - pinch.panX) / pinch.zoom;
      const worldY = (pinch.midY - rect.top - pinch.panY) / pinch.zoom;
      view.zoom = nextZoom;
      view.panX = midX - rect.left - worldX * nextZoom;
      view.panY = midY - rect.top - worldY * nextZoom;
      constrain();
      apply();
      moved = true;
      event.preventDefault();
    } else if (pointers.size === 1 && panStart) {
      const dx = event.clientX - panStart.x;
      const dy = event.clientY - panStart.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
      view.panX = panStart.panX + dx;
      view.panY = panStart.panY + dy;
      constrain();
      apply();
      event.preventDefault();
    }
  };
  const finishPointer = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    try { viewport.releasePointerCapture(event.pointerId); } catch { /* Ya no está capturado. */ }
    if (pointers.size === 1) {
      const remaining = [...pointers.values()][0];
      panStart = { x: remaining.x, y: remaining.y, panX: view.panX, panY: view.panY };
      pinch = null;
    } else if (pointers.size === 0) {
      viewport.classList.remove('is-panning');
      panStart = null;
      pinch = null;
      if (moved) {
        mapClickSuppressionUntil = performance.now() + 300;
        schedulePersist();
      } else if (maxPointers === 1 && tapTarget) {
        event.preventDefault();
        selectMapTargetFromElement(tapTarget);
      }
      tapTarget = null;
      maxPointers = 0;
    }
  };
  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('pointermove', onPointerMove, { passive: false });
  viewport.addEventListener('pointerup', finishPointer);
  viewport.addEventListener('pointercancel', finishPointer);
  viewport.addEventListener('lostpointercapture', finishPointer);

  const onResize = () => {
    constrain();
    apply();
    schedulePersist();
  };
  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(viewport);
  } else {
    window.addEventListener('resize', onResize);
  }

  return () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      persistView();
    }
    if (resizeObserver) resizeObserver.disconnect();
    else window.removeEventListener('resize', onResize);
    if (zoomInButton) zoomInButton.removeEventListener('click', onZoomIn);
    if (zoomOutButton) zoomOutButton.removeEventListener('click', onZoomOut);
    if (zoomFitButton) zoomFitButton.removeEventListener('click', onZoomFit);
    viewport.removeEventListener('wheel', onWheel);
    viewport.removeEventListener('keydown', onKeyDown);
    viewport.removeEventListener('pointerdown', onPointerDown);
    viewport.removeEventListener('pointermove', onPointerMove);
    viewport.removeEventListener('pointerup', finishPointer);
    viewport.removeEventListener('pointercancel', finishPointer);
    viewport.removeEventListener('lostpointercapture', finishPointer);
  };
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
  const boardZoom = Number(board.dataset.mapZoom) || 1;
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
    const dx = (moveEvent.clientX - startX) / boardZoom;
    const dy = (moveEvent.clientY - startY) / boardZoom;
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

function startBedsParcelReorderDrag(event, handle) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const card = handle.closest('.beds-parcel');
  if (!card) return;
  const parcelId = card.dataset.parcelId;
  const startX = event.clientX;
  const startY = event.clientY;
  const pointerId = event.pointerId;
  const initialRect = card.getBoundingClientRect();
  const grabX = startX - initialRect.left;
  const grabY = startY - initialRect.top;
  let dragging = false;
  let ghost = null;
  let targetCard = null;
  let activeTarget = null;

  const clearTarget = () => {
    if (activeTarget) {
      activeTarget.classList.remove('is-reorder-target');
      activeTarget = null;
    }
    targetCard = null;
  };
  const cleanup = () => {
    clearTarget();
    card.classList.remove('is-reorder-origin');
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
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
    if (!dragging && Math.hypot(dx, dy) > 6) {
      dragging = true;
      ghost = card.cloneNode(true);
      ghost.classList.add('beds-parcel-ghost');
      ghost.classList.remove('is-reorder-origin', 'is-reorder-target');
      ghost.removeAttribute('data-parcel-id');
      ghost.removeAttribute('data-map-reorder-parcel');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.inert = true;
      ghost.style.width = `${initialRect.width}px`;
      ghost.style.height = `${initialRect.height}px`;
      document.body.appendChild(ghost);
      card.classList.add('is-reorder-origin');
    }
    if (!dragging) return;
    moveEvent.preventDefault();
    ghost.style.left = `${moveEvent.clientX - grabX}px`;
    ghost.style.top = `${moveEvent.clientY - grabY}px`;
    const under = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
    const over = under?.closest?.('.beds-parcel') || null;
    const candidate = over && over !== card ? over : null;
    if (candidate !== targetCard) {
      if (activeTarget) activeTarget.classList.remove('is-reorder-target');
      targetCard = candidate;
      activeTarget = targetCard;
      if (activeTarget) activeTarget.classList.add('is-reorder-target');
    }
  };
  const onUp = () => {
    const dropTarget = targetCard;
    const wasDragging = dragging;
    cleanup();
    if (!wasDragging) return;
    mapClickSuppressionUntil = performance.now() + 450;
    if (!dropTarget) return;
    actions.reorderMapParcel(parcelId, dropTarget.dataset.parcelId);
  };
  const onCancel = () => {
    cleanup();
  };

  event.preventDefault();
  event.stopPropagation();
  try {
    handle.setPointerCapture(pointerId);
  } catch {
    // Algunos navegadores antiguos no implementan la captura de puntero.
  }
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('blur', onCancel);
}

function moveBedsParcelByKeyboard(event) {
  const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
  if (!direction) return;
  const handle = event.currentTarget;
  const card = handle.closest('.beds-parcel');
  if (!card) return;
  event.preventDefault();
  const state = getState();
  const ordered = state.parcels.slice().sort(compareParcelMapPosition);
  const index = ordered.findIndex((parcel) => parcel.id === card.dataset.parcelId);
  const target = ordered[index + direction];
  if (!target) return;
  const movedId = card.dataset.parcelId;
  if (!actions.reorderMapParcel(movedId, target.id)) return;
  requestAnimationFrame(() => {
    const next = [...document.querySelectorAll('[data-map-reorder-parcel]')]
      .find((button) => button.closest('.beds-parcel')?.dataset.parcelId === movedId);
    next?.focus();
  });
}

function startBedsBedMoveDrag(event, handle) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const bed = handle.closest('.beds-bed');
  const originParcel = bed?.closest('.beds-parcel');
  if (!bed || !originParcel) return;
  const bedId = bed.dataset.bedId;
  const startX = event.clientX;
  const startY = event.clientY;
  const pointerId = event.pointerId;
  const initialRect = bed.getBoundingClientRect();
  const grabX = startX - initialRect.left;
  const grabY = startY - initialRect.top;
  let dragging = false;
  let ghost = null;
  let targetParcel = null;
  let activeTarget = null;

  const clearTarget = () => {
    if (activeTarget) {
      activeTarget.classList.remove('is-bed-drop-target');
      activeTarget = null;
    }
    targetParcel = null;
  };
  const cleanup = () => {
    clearTarget();
    bed.classList.remove('is-move-origin');
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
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
    if (!dragging && Math.hypot(dx, dy) > 6) {
      dragging = true;
      ghost = bed.cloneNode(true);
      ghost.classList.add('beds-bed-ghost');
      ghost.classList.remove('is-move-origin');
      ghost.removeAttribute('data-bed-id');
      ghost.removeAttribute('data-map-drag-bed-to-parcel');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.inert = true;
      ghost.style.width = `${initialRect.width}px`;
      document.body.appendChild(ghost);
      bed.classList.add('is-move-origin');
    }
    if (!dragging) return;
    moveEvent.preventDefault();
    ghost.style.left = `${moveEvent.clientX - grabX}px`;
    ghost.style.top = `${moveEvent.clientY - grabY}px`;
    const under = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
    const over = under?.closest?.('.beds-parcel') || null;
    const candidate = over && over !== originParcel ? over : null;
    if (candidate !== targetParcel) {
      if (activeTarget) activeTarget.classList.remove('is-bed-drop-target');
      targetParcel = candidate;
      activeTarget = targetParcel;
      if (activeTarget) activeTarget.classList.add('is-bed-drop-target');
    }
  };
  const onUp = () => {
    const dropParcel = targetParcel;
    const wasDragging = dragging;
    cleanup();
    if (!wasDragging) return;
    mapClickSuppressionUntil = performance.now() + 600;
    if (dropParcel?.dataset.parcelId) moveBedWithUndo(bedId, dropParcel.dataset.parcelId);
  };
  const onCancel = () => {
    cleanup();
  };

  event.preventDefault();
  event.stopPropagation();
  try {
    handle.setPointerCapture(pointerId);
  } catch {
    // Algunos navegadores antiguos no implementan la captura de puntero.
  }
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
    movePlantingWithUndo(plantingId, dropBed.dataset.bedId, dropBed.dataset.bedName || t('toast.otherBed'));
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

function movePlantingWithUndo(plantingId, bedId, bedName) {
  const state = getState();
  const planting = state.plantings.find((item) => item.id === plantingId);
  if (!planting || planting.bedId === bedId) return;
  const previousBedId = planting.bedId;
  try {
    actions.movePlanting(plantingId, bedId);
    showToast(t('toast.plantingMovedTo', { bed: bedName || t('toast.otherBed') }), 'success', {
      label: t('map.undo'),
      onClick: () => {
        try {
          actions.movePlanting(plantingId, previousBedId);
          showToast(t('map.undoDone'));
        } catch (error) {
          showToast(error.message || t('toast.movePlantingFailed'), 'danger');
        }
      },
    });
  } catch (error) {
    showToast(error.message || t('toast.movePlantingFailed'), 'danger');
  }
}

function moveBedWithUndo(bedId, parcelId) {
  const state = getState();
  const bed = state.beds.find((item) => item.id === bedId);
  const parcel = state.parcels.find((item) => item.id === parcelId);
  if (!bed || !parcel || bed.parcelId === parcelId) return;
  const previousParcelId = bed.parcelId;
  try {
    actions.updateBed(bedId, { ...bed, parcelId });
    showToast(t('map.move.bedDone', { parcel: parcel.name }), 'success', {
      label: t('map.undo'),
      onClick: () => {
        const current = getState().beds.find((item) => item.id === bedId);
        if (!current) return;
        actions.updateBed(bedId, { ...current, parcelId: previousParcelId });
        showToast(t('map.undoDone'));
      },
    });
  } catch (error) {
    showToast(error.message || t('map.move.bedDone', { parcel: parcel.name }), 'danger');
  }
}

function showToast(message, tone = 'success', action = null) {
  const toast = document.createElement('div');
  toast.className = `toast toast-${tone}`;
  toast.innerHTML = `${icon(tone === 'danger' ? 'alert' : tone === 'info' ? 'info' : 'check', 16)}<span>${esc(message)}</span>${action ? `<button type="button" class="toast-action">${esc(action.label)}</button>` : ''}`;
  if (action?.onClick) {
    toast.querySelector('.toast-action')?.addEventListener('click', () => {
      toast.remove();
      action.onClick();
    });
  }
  toastRoot.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 250);
  }, action ? 6500 : 3400);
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
  requestAnimationFrame(syncKeyboardInset);
}

function closeModal() {
  if (!modalRoot.classList.contains('is-open')) return;
  if (onboardingActive) return;
  modalRoot.classList.remove('is-open');
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  app.removeAttribute('inert');
  syncKeyboardInset();
  pendingConfirm = null;
  hydrawiseModalState.pendingKey = '';
  hydrawiseModalState.controllers = null;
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

function openStructureModal(structureId = null, parcelId = null) {
  const state = getState();
  const structure = structureId ? (state.structures || []).find((item) => item.id === structureId) : null;
  if (!structure && state.parcels.length === 0) {
    showToast(t('toast.auto0'), 'danger');
    return;
  }
  const selectedParcel = structure?.parcelId || parcelId || state.parcels[0]?.id;
  const parcelName = state.parcels.find((parcel) => parcel.id === selectedParcel)?.name || '';
  openModal(formModal({
    form: 'structure',
    eyebrow: t('forms.plotsBeds'),
    title: structure ? t('forms.structure.editTitle') : t('forms.structure.newTitle'),
    subtitle: t('forms.structure.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(structure?.id || '')}">
      ${structure
        ? `<input type="hidden" name="parcelId" value="${esc(structure.parcelId)}"><p class="hint">${esc(t('forms.structure.parcelFixed', { parcel: parcelName }))}</p>`
        : `<label class="field"><span>${esc(t('ui.label.plot'))}</span><select name="parcelId" required>${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === selectedParcel ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}</select></label>`}
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('forms.structure.name'))}</span>
          <input name="name" type="text" value="${esc(structure?.name || '')}" maxlength="60" required autocomplete="off" placeholder="${esc(t('forms.structure.namePlaceholder'))}">
        </label>
        <label class="field">
          <span>${esc(t('forms.structure.type'))}</span>
          <select name="type">
            <option value="tunnel" ${structure?.type !== 'greenhouse' ? 'selected' : ''}>${esc(t('forms.bed.location_tunnel'))}</option>
            <option value="greenhouse" ${structure?.type === 'greenhouse' ? 'selected' : ''}>${esc(t('forms.bed.location_greenhouse'))}</option>
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2">${esc(structure?.notes || '')}</textarea>
      </label>
      <p class="hint">${esc(t('forms.structure.note'))}</p>
    `,
    submitLabel: structure ? t('forms.saveChanges') : t('forms.structure.create'),
  }));
}

function openFruitModal(fruitId = null, parcelId = null) {
  const state = getState();
  const fruit = fruitId ? (state.fruitTrees || []).find((item) => item.id === fruitId) : null;
  if (fruitId && !fruit) {
    showToast(t('errors.fruitMissing'), 'danger');
    return;
  }
  if (!fruit && state.parcels.length === 0) {
    showToast(t('toast.auto0'), 'danger');
    return;
  }
  const selectedParcel = fruit?.parcelId || parcelId || state.parcels[0]?.id;
  const speciesName = fruit ? fruitSpeciesInfo(fruit).name : '';
  const speciesOptions = FRUIT_SPECIES
    .map((item) => getFruitSpecies(item.id)?.name || item.name)
    .filter(Boolean);
  const currentYear = new Date().getFullYear();
  openModal(formModal({
    form: 'fruit',
    eyebrow: t('forms.fruit.eyebrow'),
    title: fruit ? t('forms.fruit.editTitle') : t('forms.fruit.newTitle'),
    subtitle: t('forms.fruit.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(fruit?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.plot'))}</span>
          <select name="parcelId" required>
            ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === selectedParcel ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('forms.fruit.species'))}</span>
          <input name="species" type="text" value="${esc(speciesName)}" list="fruit-species-list" maxlength="60" required autocomplete="off" placeholder="${esc(t('forms.fruit.speciesPlaceholder'))}">
          <datalist id="fruit-species-list">
            ${speciesOptions.map((name) => `<option value="${esc(name)}"></option>`).join('')}
          </datalist>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('forms.fruit.variety'))}</span>
          <input name="variety" type="text" value="${esc(fruit?.variety || '')}" maxlength="80" autocomplete="off" placeholder="${esc(t('forms.fruit.varietyPlaceholder'))}">
          <small class="hint">${esc(t('forms.fruit.varietyHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('forms.fruit.count'))}</span>
          <input name="count" type="number" value="${esc(fruit?.count ?? 1)}" min="1" max="9999" step="1" required>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('forms.fruit.name'))}</span>
        <input name="name" type="text" value="${esc(fruit?.name || '')}" maxlength="80" autocomplete="off" placeholder="${esc(t('forms.fruit.namePlaceholder'))}">
        <small class="hint">${esc(t('forms.fruit.nameHint'))}</small>
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('forms.fruit.spacing'))}</span>
          <input name="spacingM" type="number" value="${esc(fruit?.spacingM ?? '')}" min="0.1" max="100" step="0.1" placeholder="6">
        </label>
        <label class="field">
          <span>${esc(t('forms.fruit.rowSpacing'))}</span>
          <input name="rowSpacingM" type="number" value="${esc(fruit?.rowSpacingM ?? '')}" min="0.1" max="100" step="0.1" placeholder="5">
        </label>
      </div>
      <small class="hint">${esc(t('forms.fruit.frameHint'))}</small>
      <label class="field">
        <span>${esc(t('forms.fruit.plantedYear'))}</span>
        <input name="plantedYear" type="number" value="${esc(fruit?.plantedYear ?? '')}" min="1900" max="${currentYear + 2}" step="1" placeholder="${currentYear - 5}">
        <small class="hint">${esc(t('forms.fruit.plantedYearHint'))}</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('forms.fruit.notesPlaceholder'))}">${esc(fruit?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: fruit ? t('forms.saveChanges') : t('forms.fruit.create'),
  }));
}

function openFruitHarvestModal(harvestId = null, prefillFruitId = null) {
  const state = getState();
  const existing = harvestId ? (state.fruitHarvests || []).find((item) => item.id === harvestId) : null;
  if (harvestId && !existing) {
    showToast(t('errors.fruitHarvestMissing'), 'danger');
    return;
  }
  const fruits = sortedFruitTrees(state);
  if (!fruits.length) {
    showToast(t('errors.fruitHarvestNoFruits'), 'danger');
    return;
  }
  const wanted = existing?.fruitId || prefillFruitId || '';
  const fruitId = fruits.some((fruit) => fruit.id === wanted) ? wanted : fruits[0].id;
  const date = existing?.date || todayISO();
  const kg = existing?.kg ?? '';
  const quality = existing?.quality || '';
  const notes = existing?.notes || '';
  openModal(formModal({
    form: 'fruit-harvest',
    eyebrow: t('fruits.title'),
    title: existing ? t('fruits.harvestFormEditTitle') : t('fruits.harvestFormNewTitle'),
    subtitle: t('fruits.harvestFormSubtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <label class="field">
        <span>${esc(t('fruits.harvestFruit'))}</span>
        <select name="fruitId" required>
          ${fruitOptionRows(state, fruitId)}
        </select>
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.harvestDate'))}</span>
          <input name="date" type="date" value="${esc(date)}" required>
        </label>
        <label class="field">
          <span>${esc(t('fruits.harvestKg'))}</span>
          <input name="kg" type="number" value="${esc(kg)}" min="0.01" max="1000000" step="0.01" placeholder="0" required>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.qualityOptional'))}</span>
        <select name="quality">
          <option value="">${esc(t('harvest.quality.unset'))}</option>
          ${HARVEST_QUALITIES.map((item) => `<option value="${esc(item)}" ${item === quality ? 'selected' : ''}>${esc(harvestQualityLabel(item))}</option>`).join('')}
        </select>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('harvest.notesPlaceholder'))}">${esc(notes)}</textarea>
      </label>
      <p class="hint">${esc(t('fruits.harvestFormHint'))}</p>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('fruits.harvestAdd'),
  }));
}

const FRUIT_HISTORY_TYPES = ['task', 'harvest', 'irrigation', 'note', 'scouting'];

function fruitHistoryEventHtml(event) {
  const typeLabel = t(`fruits.history.type.${event.type}`);
  let iconName = 'checkSquare';
  let color = '#4f8a5b';
  let title = event.title || '';
  const meta = [];
  let photo = '';
  let photoAction = '';
  let photoAlt = '';
  let photoCount = 0;
  let editAction = '';
  switch (event.type) {
    case 'harvest':
      iconName = 'basket';
      color = '#a5762a';
      title = `${formatNumber(event.kg, 1)} kg`;
      if (event.quality) meta.push(harvestQualityLabel(event.quality));
      editAction = 'edit-fruit-harvest';
      break;
    case 'irrigation': {
      iconName = 'water';
      color = '#3f7da5';
      const parts = [];
      if (event.minutes > 0) parts.push(formatMinutes(event.minutes));
      if (event.liters > 0) parts.push(`${formatNumber(event.liters, 1)} L`);
      title = parts.join(' · ') || t('fruits.history.irrigationTitle');
      meta.push(t(`irrigation.methods.${event.method}`));
      editAction = 'edit-irrigation';
      break;
    }
    case 'note':
      iconName = 'notebook';
      color = '#7a6a4f';
      photo = event.photo || (event.photoId ? getPhoto(event.photoId) : '');
      if (photo) {
        photoAction = 'open-note-photo';
        photoAlt = t('notes.photoAlt', { title: event.title });
        photoCount = 1;
      }
      editAction = 'edit-note';
      break;
    case 'task':
      iconName = 'checkSquare';
      color = '#4f8a5b';
      meta.push(event.done ? t('fruits.history.taskDone') : t('fruits.history.taskPending'));
      if (event.recurrence && event.recurrence !== 'none') {
        meta.push(t(`tasks.recurrence.${event.recurrence}`));
      }
      editAction = 'edit-task';
      break;
    case 'scouting': {
      const icons = { pest: 'bug', disease: 'alert', weed: 'leaf', beneficial: 'sprout', otherObservation: 'search' };
      iconName = icons[event.obsType] || 'search';
      color = '#b3563b';
      title = event.unidentified ? t('scouting.unidentified') : (event.title || t('scouting.unidentified'));
      meta.push(t(`scouting.types.${event.obsType}`));
      meta.push(t(`scouting.severity.${event.severity}`));
      meta.push(t(`scouting.status.${event.status}`));
      if (event.nextReview) {
        meta.push(t('fruits.history.nextReview', { date: formatDate(event.nextReview, { year: true }) }));
      }
      const photoList = Array.isArray(event.photos) ? event.photos.filter(Boolean) : [];
      const photoIds = Array.isArray(event.photoIds) ? event.photoIds.filter(Boolean) : [];
      photo = photoList[0] || (photoIds.length ? getPhoto(photoIds[0]) : '');
      photoCount = Math.max(photoList.length, photoIds.length);
      if (photo) {
        photoAction = 'open-scouting-photos';
        photoAlt = t('scouting.form.photoAlt');
      }
      editAction = 'edit-scouting';
      break;
    }
    default:
      break;
  }
  const photoTitle = photoAction === 'open-note-photo' ? t('notes.photoEnlarge') : t('scouting.actions.viewPhotos');
  const photoAria = photoAction === 'open-note-photo'
    ? t('notes.photoEnlargeAria', { title: event.title })
    : t('scouting.actions.viewPhotos');
  return `
    <article class="fruit-history-item" data-history-type="${esc(event.type)}" data-history-id="${esc(event.id)}">
      <span class="fruit-history-item-icon" style="--history-color:${color}" aria-hidden="true">${icon(iconName, 18)}</span>
      <div class="fruit-history-item-main">
        <div class="fruit-history-item-head">
          <span class="fruit-history-type">${esc(typeLabel)}</span>
          <span class="fruit-history-date">${esc(formatDate(event.date, { year: true }))}</span>
          ${editAction ? `<button type="button" class="icon-btn fruit-history-edit" data-action="${editAction}" data-id="${esc(event.id)}" title="${esc(t('fruits.history.edit'))}" aria-label="${esc(t('fruits.history.editAria', { type: typeLabel }))}">${icon('edit', 15)}</button>` : ''}
        </div>
        <strong class="fruit-history-item-title">${esc(title)}</strong>
        ${meta.length ? `<div class="fruit-history-meta">${meta.map((item) => `<span>${esc(item)}</span>`).join('')}</div>` : ''}
        ${event.notes ? `<p class="fruit-history-notes">${esc(event.notes)}</p>` : ''}
        ${photo ? `<button type="button" class="fruit-history-photo" data-action="${photoAction}" data-id="${esc(event.id)}" title="${esc(photoTitle)}" aria-label="${esc(photoAria)}"><img src="${esc(photo)}" alt="${esc(photoAlt)}" loading="lazy">${photoCount > 1 ? `<span>${esc(tc('scouting.photos', photoCount))}</span>` : ''}</button>` : ''}
      </div>
    </article>
  `;
}

function openFruitHistoryModal(fruitId = null) {
  const state = getState();
  const explicit = Boolean(fruitId);
  const wantedId = explicit ? fruitId : (ui.fruits.historyFruitId || '');
  const fruit = wantedId ? (state.fruitTrees || []).find((item) => item.id === wantedId) : null;
  if (!fruit) {
    showToast(t('errors.fruitMissing'), 'danger');
    return;
  }
  if (explicit) {
    ui.fruits.historyFruitId = fruit.id;
    ui.fruits.historyYear = 'all';
    ui.fruits.historyType = 'all';
  } else {
    ui.fruits.historyFruitId = fruit.id;
    ui.fruits.historyYear = ui.fruits.historyYear || 'all';
    ui.fruits.historyType = ui.fruits.historyType || 'all';
  }
  const selectedYear = ui.fruits.historyYear === 'all' ? null : Number(ui.fruits.historyYear);
  const selectedType = FRUIT_HISTORY_TYPES.includes(ui.fruits.historyType) ? ui.fruits.historyType : 'all';
  const report = fruitHistory(state, fruit.id, { year: selectedYear, type: selectedType });
  if (!report) {
    showToast(t('errors.fruitMissing'), 'danger');
    return;
  }
  const parcel = getParcel(state, fruit.parcelId);
  const info = fruitSpeciesInfo(fruit);
  const currentYear = Number(todayISO().slice(0, 4));
  const activeSeason = Number(state.settings?.season) || currentYear;
  const years = new Set([...report.availableYears, currentYear, activeSeason]);
  if (selectedYear) years.add(selectedYear);
  const yearOptions = [...years]
    .filter((value) => Number.isInteger(value) && value > 0)
    .sort((a, b) => b - a);
  const subtitle = [
    info.name,
    fruit.variety,
    parcel?.name,
    tc('units.tree', Math.max(0, Number(fruit.count) || 0)),
  ].filter(Boolean).join(' · ');
  const totals = report.totals;
  const summary = [
    {
      label: t('fruits.history.stat.harvest'),
      value: `${formatNumber(totals.harvestKg, 1)} kg`,
      detail: tc('harvests.record', totals.harvestCount),
    },
    {
      label: t('fruits.history.stat.tasks'),
      value: String(totals.taskCount),
      detail: t('fruits.history.tasksDetail', { done: totals.taskDone, pending: totals.taskPending }),
    },
    {
      label: t('fruits.history.stat.irrigation'),
      value: String(totals.irrigationCount),
      detail: `${formatNumber(totals.irrigationMinutes, 0)} min · ${formatNumber(totals.irrigationLiters, 1)} L`,
    },
    {
      label: t('fruits.history.stat.notes'),
      value: String(totals.noteCount),
      detail: t('fruits.history.notesDetail', { count: totals.notePhotoCount }),
    },
    {
      label: t('fruits.history.stat.scouting'),
      value: String(totals.scoutingCount),
      detail: t('fruits.history.scoutingDetail', { open: totals.scoutingOpenCount }),
    },
  ];
  const typeOptions = [
    ['all', t('fruits.history.types.all')],
    ...FRUIT_HISTORY_TYPES.map((key) => [key, t(`fruits.history.types.${key}`)]),
  ];
  openModal(`
    ${modalHead(t('fruits.historyEyebrow'), fruitLabel(fruit), subtitle)}
    <div class="modal-body fruit-history" data-fruit-history="${esc(fruit.id)}">
      <div class="fruit-history-actions">
        <button type="button" class="btn btn-soft btn-sm" data-action="new-fruit-harvest" data-fruit-id="${esc(fruit.id)}">${icon('basket', 15)} ${esc(t('fruits.harvestAdd'))}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-task" data-fruit-id="${esc(fruit.id)}">${icon('checkSquare', 15)} ${esc(t('fruits.quickTask'))}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-irrigation" data-fruit-id="${esc(fruit.id)}">${icon('water', 15)} ${esc(t('fruits.quickIrrigation'))}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-note" data-fruit-id="${esc(fruit.id)}">${icon('notebook', 15)} ${esc(t('fruits.quickNote'))}</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="new-scouting" data-fruit-id="${esc(fruit.id)}">${icon('bug', 15)} ${esc(t('scouting.new'))}</button>
      </div>
      <div class="fruit-history-summary">
        ${summary.map((item) => `<div class="fruit-history-stat"><span>${esc(item.label)}</span><strong>${esc(item.value)}</strong><small>${esc(item.detail)}</small></div>`).join('')}
      </div>
      <div class="fruit-history-toolbar">
        <label class="field">
          <span>${esc(t('fruits.history.filterYear'))}</span>
          <select data-filter="fruit-history-year">
            <option value="all" ${selectedYear === null ? 'selected' : ''}>${esc(t('fruits.history.allYears'))}</option>
            ${yearOptions.map((year) => `<option value="${year}" ${selectedYear === year ? 'selected' : ''}>${esc(t('fruits.harvestYearOption', { year }))}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('fruits.history.filterType'))}</span>
          <select data-filter="fruit-history-type">
            ${typeOptions.map(([value, label]) => `<option value="${value}" ${selectedType === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}
          </select>
        </label>
        <span class="fruit-history-count">${esc(tc('fruits.history.event', report.events.length))}</span>
      </div>
      ${report.events.length ? `
        <div class="fruit-history-timeline">
          ${report.events.map((event) => fruitHistoryEventHtml(event)).join('')}
        </div>
      ` : `
        <div class="fruit-history-empty">
          <div class="empty-icon">${icon('notebook', 30)}</div>
          <h4>${esc(t('fruits.history.emptyTitle'))}</h4>
          <p>${esc(t('fruits.history.emptyText'))}</p>
        </div>
      `}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
      <button type="button" class="btn btn-soft" data-action="export-fruit-history" data-fruit-id="${esc(fruit.id)}" ${report.events.length ? '' : 'disabled'}>${icon('download', 15)} ${esc(t('fruits.history.export'))}</button>
    </div>
  `);
}

function openFruitProfileModal(speciesId) {
  const profile = getFruitProfile(speciesId);
  if (!profile) {
    showToast(t('errors.fruitProfile'), 'danger');
    return;
  }
  const sections = [
    { title: t('fruitProfile.section.climate'), text: profile.climate },
    { title: t('fruitProfile.section.pollination'), text: profile.pollination },
    { title: t('fruitProfile.section.soil'), text: profile.soil },
    { title: t('fruitProfile.section.irrigation'), text: profile.irrigation },
    { title: t('fruitProfile.section.pruning'), text: profile.pruning },
    { title: t('fruitProfile.section.feeding'), text: profile.feeding },
    { title: t('fruitProfile.section.harvest'), text: profile.harvest },
    { title: t('fruitProfile.section.pests'), text: profile.pests },
  ].filter((section) => section.text);
  const varietyChips = profile.varieties
    .map((name) => `<span class="variety-chip">${esc(name)}</span>`)
    .join('');
  openModal(`
    ${modalHead(t('fruitProfile.eyebrow'), profile.name, `${profile.scientificName} · ${profile.family}`)}
    <div class="modal-body fruit-profile" data-fruit-profile="${esc(profile.id)}">
      <div class="fruit-profile-intro">
        <span class="fruit-species-icon fruit-profile-icon" style="--fruit-color:${esc(profile.color)}" aria-hidden="true">${esc(profile.icon)}</span>
        <div>
          <span class="fruit-profile-type">${esc(profile.type)}</span>
          <p class="fruit-profile-summary">${esc(profile.summary)}</p>
        </div>
      </div>
      <div class="crop-facts fruit-profile-facts">
        <span class="fact"><span class="fact-label">${esc(t('catalog.fruit.fact.sun'))}</span><strong>${esc(profile.sunLabel)}</strong></span>
        <span class="fact"><span class="fact-label">${esc(t('catalog.fruit.fact.spacing'))}</span><strong>${esc(profile.spacing)}</strong></span>
        <span class="fact"><span class="fact-label">${esc(t('catalog.fruit.fact.years'))}</span><strong>${esc(profile.years)}</strong></span>
      </div>
      ${sections.length ? `
        <div class="fruit-profile-sections">
          ${sections.map((section) => `<section class="fruit-profile-section"><h4>${esc(section.title)}</h4><p>${esc(section.text)}</p></section>`).join('')}
        </div>
      ` : ''}
      ${profile.varieties.length || profile.varietyNote ? `
        <section class="fruit-profile-varieties">
          <h4>${esc(t('fruitProfile.section.varieties'))}</h4>
          ${profile.varieties.length ? `<div class="variety-chips">${varietyChips}</div>` : ''}
          ${profile.varietyNote ? `<p class="hint">${esc(profile.varietyNote)}</p>` : ''}
        </section>
      ` : ''}
      ${profile.tip ? `
        <section class="fruit-profile-tip">
          ${icon('sprout', 17)}
          <div>
            <h4>${esc(t('fruitProfile.section.tip'))}</h4>
            <p>${esc(profile.tip)}</p>
          </div>
        </section>
      ` : ''}
      <p class="catalog-note fruit-profile-note">${icon('info', 15)} ${esc(t('fruitProfile.note'))}</p>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-primary" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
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
      <label class="field">
        <span>${esc(t('forms.bed.location'))}</span>
        <select name="structureId">
          <option value="">${esc(t('forms.bed.location_open'))}</option>
          ${(state.structures || []).map((structure) => {
            const parcelName = state.parcels.find((parcel) => parcel.id === structure.parcelId)?.name || '';
            return `<option value="${esc(structure.id)}" ${bed?.structureId === structure.id ? 'selected' : ''}>${esc(t(`forms.bed.location_${structure.type}`))} · ${esc(structure.name)}${parcelName ? ` — ${esc(parcelName)}` : ''}</option>`;
          }).join('')}
        </select>
        <small class="hint">${esc(t('forms.bed.locationHint'))}</small>
      </label>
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
        <span>${esc(t('forms.bed.orientation'))}</span>
        <select name="mapOrientation">
          <option value="horizontal" ${(bed?.mapOrientation || 'horizontal') === 'horizontal' ? 'selected' : ''}>${esc(t('forms.bed.orientationHorizontal'))}</option>
          <option value="vertical" ${bed?.mapOrientation === 'vertical' ? 'selected' : ''}>${esc(t('forms.bed.orientationVertical'))}</option>
        </select>
        <small class="hint">${esc(t('forms.bed.orientationHint'))}</small>
      </label>
      <label class="field">
        <span>${esc(t('forms.bed.mapLines'))}</span>
        <input name="mapLines" type="number" min="1" max="200" step="1" value="${esc(bed?.mapLines ?? '')}" placeholder="${esc(t('forms.bed.mapLinesPlaceholder'))}">
        <small class="hint">${esc(t('forms.bed.mapLinesHint'))}</small>
      </label>
      <label class="check-item">
        <input type="checkbox" name="mapMixed" ${bed?.mapMixed ? 'checked' : ''}>
        <span class="check-item-body">
          <strong>${esc(t('forms.bed.mapMixed'))}</strong>
          <small>${esc(t('forms.bed.mapMixedHint'))}</small>
        </span>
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

function openMapMoveBedModal(bedId) {
  const state = getState();
  const bed = state.beds.find((item) => item.id === bedId);
  if (!bed) return;
  const destinations = state.parcels.filter((parcel) => parcel.id !== bed.parcelId);
  if (!destinations.length) {
    showToast(t('map.move.noParcels'), 'info');
    return;
  }
  openModal(formModal({
    form: 'map-move-bed',
    eyebrow: t('map.inspector.bedKicker'),
    title: t('map.move.bedTitle'),
    subtitle: t('map.move.bedSubtitle', { name: bed.name || t('map.bedFallback') }),
    body: `
      <input type="hidden" name="id" value="${esc(bed.id)}">
      <label class="field">
        <span>${esc(t('map.move.destination'))}</span>
        <select name="parcelId" required>
          ${destinations.map((parcel) => `<option value="${esc(parcel.id)}">${esc(parcel.name)}</option>`).join('')}
        </select>
      </label>
    `,
    submitLabel: t('map.move.confirm'),
  }));
}

function openMapMovePlantingModal(plantingId) {
  const state = getState();
  const planting = state.plantings.find((item) => item.id === plantingId);
  if (!planting) return;
  const destinations = state.beds.filter((bed) => bed.id !== planting.bedId);
  if (!destinations.length) {
    showToast(t('map.move.noBeds'), 'info');
    return;
  }
  openModal(formModal({
    form: 'map-move-planting',
    eyebrow: t('map.inspector.plantingKicker'),
    title: t('map.move.plantingTitle'),
    subtitle: t('map.move.plantingSubtitle', { name: plantingLabel(state, planting) }),
    body: `
      <input type="hidden" name="id" value="${esc(planting.id)}">
      <label class="field">
        <span>${esc(t('map.move.destination'))}</span>
        <select name="bedId" required>
          ${destinations.map((bed) => {
            const parcel = state.parcels.find((item) => item.id === bed.parcelId);
            return `<option value="${esc(bed.id)}">${esc(parcel?.name || '')} · ${esc(bed.name || t('map.bedFallback'))}</option>`;
          }).join('')}
        </select>
      </label>
    `,
    submitLabel: t('map.move.confirm'),
  }));
}

function openMapPlantingTasks(plantingId) {
  const state = getState();
  const planting = state.plantings.find((item) => item.id === plantingId);
  if (!planting) return;
  const crop = getCrop(state, planting.cropId);
  const tasks = allTasks(state, state.settings.season)
    .filter((task) => task.plantingId === plantingId)
    .sort((a, b) => Number(a.done) - Number(b.done) || String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
  const rows = tasks.length
    ? tasks.map((task) => `
        <div class="map-task-row ${task.done ? 'is-done' : ''}">
          <span class="map-task-state" aria-hidden="true">${task.done ? '✓' : '○'}</span>
          <span class="map-task-copy">
            <strong>${esc(task.title)}</strong>
            <small>${esc(task.dueDate ? formatDate(task.dueDate, { year: true }) : '—')}</small>
          </span>
        </div>
      `).join('')
    : `<p class="map-inspector-empty">${esc(t('map.inspector.tasksEmpty'))}</p>`;
  openModal(`
    ${modalHead(
      t('map.inspector.plantingKicker'),
      t('map.inspector.tasksTitle', { crop: crop?.name || t('map.title') }),
      plantingLabel(state, planting),
    )}
    <div class="modal-body"><div class="map-task-list">${rows}</div></div>
    <div class="modal-foot">
      <button type="button" class="btn" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

function openMapOutlinesModal() {
  const state = getState();
  const rows = state.parcels.map((parcel) => {
    const points = Array.isArray(parcel.mapPolygon) ? parcel.mapPolygon.length : 0;
    const drawn = points >= 3;
    return `
      <div class="map-outline-row">
        <span class="map-outline-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
        <div class="map-outline-copy">
          <strong>${esc(parcel.name || t('map.parcelFallback'))}</strong>
          <small>${esc(drawn ? t('map.polygon.pointsSaved', { count: points }) : t('map.polygon.notDrawn'))}</small>
        </div>
        <button type="button" class="btn btn-sm ${drawn ? 'btn-soft' : 'btn-primary'}" data-action="draw-parcel-outline" data-id="${esc(parcel.id)}">${esc(t(drawn ? 'map.polygon.redraw' : 'map.polygon.drawShort'))}</button>
        ${drawn ? `<button type="button" class="btn btn-sm btn-ghost" data-action="clear-parcel-outline" data-id="${esc(parcel.id)}">${esc(t('map.polygon.clear'))}</button>` : ''}
      </div>
    `;
  }).join('');
  openModal(`
    ${modalHead(t('map.eyebrow'), t('map.polygon.modalTitle'), t('map.polygon.modalSubtitle'))}
    <div class="modal-body"><div class="map-outline-list">${rows}</div></div>
    <div class="modal-foot"><button type="button" class="btn" data-action="close-modal">${esc(t('forms.close'))}</button></div>
  `);
}

function openMapPlanModal() {
  const state = getState();
  const plan = state.settings.mapPlan || {};
  const photo = plan.photo || '';
  openModal(formModal({
    form: 'map-plan',
    eyebrow: t('map.eyebrow'),
    title: t('map.plan.title'),
    subtitle: t('map.plan.subtitle'),
    body: `
      ${photo ? `<img class="map-plan-preview" src="${esc(photo)}" alt="${esc(t('map.plan.previewAria'))}">` : ''}
      <label class="field">
        <span>${esc(t('map.plan.photo'))}</span>
        <input type="file" name="mapPhoto" accept="image/*">
        <small class="hint">${esc(t('map.plan.photoHint'))}</small>
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('map.plan.widthM'))}</span>
          <input type="number" name="mapWidthM" min="0" step="0.1" value="${esc(plan.widthM || '')}" placeholder="30">
          <small class="hint">${esc(t('map.plan.widthHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('map.plan.north'))}</span>
          <input type="number" name="mapNorth" min="0" max="359" step="1" value="${esc(plan.northAngle || 0)}">
          <small class="hint">${esc(t('map.plan.northHint'))}</small>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('map.plan.bgScale'))}</span>
          <input type="number" name="bgScale" min="0.25" max="4" step="0.05" value="${esc(plan.bgScale ?? 1)}">
        </label>
        <label class="field">
          <span>${esc(t('map.plan.bgRotate'))}</span>
          <input type="number" name="bgRotate" min="-180" max="180" step="1" value="${esc(plan.bgRotate ?? 0)}">
        </label>
      </div>
      <p class="hint">${esc(t('map.plan.bgAlignHint'))}</p>
      <label class="field">
        <span>${esc(t('map.plan.opacity'))}</span>
        <input type="range" name="mapOpacity" min="0.1" max="0.9" step="0.05" value="${esc(plan.opacity ?? 0.45)}">
      </label>
      <label class="check-item">
        <input type="checkbox" name="mapPlanShow" ${plan.show !== false ? 'checked' : ''}>
        <span class="check-item-body"><strong>${esc(t('map.plan.show'))}</strong></span>
      </label>
      ${photo ? `
      <label class="check-item">
        <input type="checkbox" name="removeMapPhoto">
        <span class="check-item-body"><strong>${esc(t('map.plan.removePhoto'))}</strong></span>
      </label>` : ''}
    `,
    submitLabel: t('map.plan.save'),
  }));
}

async function saveMapPlanForm(form) {
  const state = getState();
  const previous = state.settings.mapPlan || {};
  const remove = Boolean(form.querySelector('[name="removeMapPhoto"]')?.checked);
  const file = form.querySelector('[name="mapPhoto"]')?.files?.[0];
  let photo = previous.photo || '';
  let name = previous.name || '';
  if (remove) {
    photo = '';
    name = '';
  } else if (file) {
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      photo = await compressNotePhoto(file);
      name = file.name;
    } finally {
      if (submit) submit.disabled = false;
    }
  }
  const width = Math.max(0, toNum(form.querySelector('[name="mapWidthM"]')?.value));
  const angleRaw = toNum(form.querySelector('[name="mapNorth"]')?.value);
  const northAngle = ((angleRaw % 360) + 360) % 360;
  const opacityRaw = Number(form.querySelector('[name="mapOpacity"]')?.value);
  const opacity = Number.isFinite(opacityRaw) ? Math.min(0.9, Math.max(0.1, opacityRaw)) : 0.45;
  const scaleRaw = Number(form.querySelector('[name="bgScale"]')?.value);
  const bgScale = Number.isFinite(scaleRaw) ? Math.min(4, Math.max(0.25, scaleRaw)) : previous.bgScale || 1;
  const rotateRaw = toNum(form.querySelector('[name="bgRotate"]')?.value);
  const bgRotate = ((((rotateRaw + 180) % 360) + 360) % 360) - 180;
  const show = Boolean(form.querySelector('[name="mapPlanShow"]')?.checked);
  actions.updateSettings({ mapPlan: { ...previous, photo, name, widthM: width, northAngle, opacity, show, bgScale, bgRotate } });
  closeModal();
  showToast(t('toast.mapPlanSaved'));
  renderApp();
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
    seedsPerGram: 0, seedsPerHole: 1, seedExtraPct: 10, trayCells: 40, nurseryLossPct: 10, water: null,
    rootDepthCm: DEFAULT_ROOT_DEPTH_CM, depletionPct: null,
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
      <div class="form-grid form-grid-2">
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
      <p class="form-section-title">${esc(t('forms.crop.waterTitle'))}</p>
      <p class="form-section-title">${esc(t('forms.crop.kcTitle'))}</p>
      <p class="hint">${esc(t('forms.crop.kcHint'))}</p>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('forms.crop.waterInitial'))}</span>
          <input name="kcInitial" type="number" value="${esc(defaults.kc?.initial ?? '')}" min="0" max="3" step="0.01" inputmode="decimal">
        </label>
        <label class="field">
          <span>${esc(t('forms.crop.waterDevelopment'))}</span>
          <input name="kcDevelopment" type="number" value="${esc(defaults.kc?.development ?? '')}" min="0" max="3" step="0.01" inputmode="decimal">
        </label>
        <label class="field">
          <span>${esc(t('forms.crop.waterMid'))}</span>
          <input name="kcMid" type="number" value="${esc(defaults.kc?.mid ?? '')}" min="0" max="3" step="0.01" inputmode="decimal">
        </label>
        <label class="field">
          <span>${esc(t('forms.crop.waterLate'))}</span>
          <input name="kcLate" type="number" value="${esc(defaults.kc?.late ?? '')}" min="0" max="3" step="0.01" inputmode="decimal">
        </label>
      </div>
      <p class="form-section-title">${esc(t('forms.crop.waterManualTitle'))}</p>
      <p class="hint">${esc(t('forms.crop.waterHint'))}</p>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('forms.crop.waterInitial'))}</span>
          <input name="waterInitial" type="number" value="${esc(defaults.water?.initial ?? '')}" min="0" max="30" step="0.1" inputmode="decimal">
        </label>
        <label class="field">
          <span>${esc(t('forms.crop.waterDevelopment'))}</span>
          <input name="waterDevelopment" type="number" value="${esc(defaults.water?.development ?? '')}" min="0" max="30" step="0.1" inputmode="decimal">
        </label>
        <label class="field">
          <span>${esc(t('forms.crop.waterMid'))}</span>
          <input name="waterMid" type="number" value="${esc(defaults.water?.mid ?? '')}" min="0" max="30" step="0.1" inputmode="decimal">
        </label>
        <label class="field">
          <span>${esc(t('forms.crop.waterLate'))}</span>
          <input name="waterLate" type="number" value="${esc(defaults.water?.late ?? '')}" min="0" max="30" step="0.1" inputmode="decimal">
        </label>
      </div>
      <p class="form-section-title">${esc(t('forms.crop.rootTitle'))}</p>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('forms.crop.rootDepth'))}</span>
          <input name="rootDepthCm" type="number" value="${esc(defaults.rootDepthCm ?? DEFAULT_ROOT_DEPTH_CM)}" min="5" max="300" step="1" inputmode="numeric">
          <small class="hint">${esc(t('forms.crop.rootDepthHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('forms.crop.depletion'))}</span>
          <input name="depletionPct" type="number" value="${esc(defaults.depletionPct ?? '')}" min="10" max="90" step="1" inputmode="numeric" placeholder="${esc(t('forms.crop.depletionPlaceholder'))}">
          <small class="hint">${esc(t('forms.crop.depletionHint'))}</small>
        </label>
      </div>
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

function parsePlantingLineNumbers(value, max = 200) {
  const numbers = new Set();
  String(value || '').split(/[\s,;]+/).filter(Boolean).forEach((token) => {
    const range = token.match(/^(\d+)(?:-(\d+))?$/);
    if (!range) return;
    const from = Number(range[1]);
    const to = Number(range[2] || range[1]);
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    for (let line = Math.max(1, start); line <= Math.min(max, end); line += 1) numbers.add(line);
  });
  return [...numbers].sort((a, b) => a - b);
}

function formatPlantingLineNumbers(numbers) {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const runs = [];
  sorted.forEach((line) => {
    const last = runs[runs.length - 1];
    if (last && line === last.end + 1) last.end = line;
    else runs.push({ start: line, end: line });
  });
  return runs.map((run) => run.start === run.end ? String(run.start) : `${run.start}-${run.end}`).join(',');
}

function openSuccessionModal(plantingId) {
  const state = getState();
  const planting = state.plantings.find((item) => item.id === plantingId);
  if (!planting) {
    showToast(t('errors.plantingMissing'), 'danger');
    return;
  }
  const crop = getCrop(state, planting.cropId);
  const bed = getBed(state, planting.bedId);
  const groupSize = planting.successionId
    ? state.plantings.filter((item) => item.successionId === planting.successionId).length
    : 0;
  openModal(formModal({
    form: 'succession',
    eyebrow: t('ui.label.cropPlan'),
    title: t('forms.succession.title'),
    subtitle: t('forms.succession.subtitle'),
    body: `
      <input type="hidden" name="sourceId" value="${esc(planting.id)}">
      <p class="hint">${esc(t('forms.succession.source', {
        crop: crop?.name || t('plan.cropFallback'),
        bed: bed?.name || t('plan.noBed'),
        date: formatDate(planting.sowDate, { year: true }),
      }))}</p>
      ${groupSize ? `<p class="hint">${esc(t('forms.succession.extends', { count: groupSize }))}</p>` : ''}
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('forms.succession.interval'))}</span>
          <input name="intervalDays" type="number" min="1" max="365" step="1" value="14" required>
          <small class="hint">${esc(t('forms.succession.intervalHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('forms.succession.repetitions'))}</span>
          <input name="repetitions" type="number" min="1" max="52" step="1" value="3" required>
          <small class="hint">${esc(t('forms.succession.repetitionsHint'))}</small>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('forms.succession.destination'))}</span>
        <select name="bedId">
          ${state.beds.map((item) => `<option value="${esc(item.id)}" ${item.id === planting.bedId ? 'selected' : ''}>${esc(item.name)}${item.parcelId ? ` · ${esc(state.parcels.find((parcel) => parcel.id === item.parcelId)?.name || '')}` : ''}</option>`).join('')}
        </select>
        <small class="hint">${esc(t('forms.succession.destinationHint'))}</small>
      </label>
      <p class="hint">${esc(t('forms.succession.note'))}</p>
    `,
    submitLabel: t('forms.succession.submit'),
  }));
}

function openPlantingModal(plantingId = null, { duplicate = false, bedId: preferredBedId = null } = {}) {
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
  const preferredBed = preferredBedId && state.beds.some((item) => item.id === preferredBedId) ? preferredBedId : null;
  const bedId = existing?.bedId || preferredBed || state.beds[0]?.id;
  const bed = getBed(state, bedId);
  const season = existing?.season ?? state.settings.season;
  const varietyId = existing?.varietyId || '';
  const today = todayISO();
  const defaultSowDate = Number(season) === Number(today.slice(0, 4)) ? today : `${season}-03-01`;
  const sowDate = existing?.sowDate || defaultSowDate;
  const lengthM = existing?.lengthM ?? bed?.lengthM ?? 1;
  const rows = existing?.rows ?? suggestRows(bed, crop);
  const existingLines = Array.isArray(existing?.lineNumbers) && existing.lineNumbers.length
    ? existing.lineNumbers
    : Array.from({ length: Math.max(1, Math.round(Number(existing?.rows ?? rows) || 1)) }, (_, index) => Math.max(1, Math.round(Number(existing?.lineStart) || 1)) + index);
  const lineNumbersValue = formatPlantingLineNumbers(existingLines);
  const startType = existing ? getStartType(existing) : (Number(crop?.daysNursery) > 0 ? 'self' : 'direct');
  const rawNursery = existing?.daysNursery ?? crop?.daysNursery ?? 0;
  const daysNursery = startType === 'self'
    ? (Number(rawNursery) > 0 ? Number(rawNursery) : Math.max(1, Number(crop?.daysNursery) || 1))
    : 0;
  const daysToHarvest = existing?.daysToHarvest ?? crop?.daysToHarvest ?? 0;
  const harvestDays = existing?.harvestDays ?? crop?.harvestDays ?? 0;
  const notes = existing?.notes || '';
  const selectedItineraries = new Set(Array.isArray(existing?.itineraryIds) ? existing.itineraryIds : []);
  const title = duplicate ? t('planting.duplicateTitle') : isEdit ? t('planting.editTitle') : t('planting.newTitle');
  const subtitle = duplicate
    ? t('planting.duplicateSubtitle')
    : t('planting.seasonSubtitle', { season });
  const sortedCrops = state.crops.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));

  openModal(formModal({
    form: 'planting',
    eyebrow: t('ui.label.cropPlan'),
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
          <span id="pf-sow-label">${esc(t('ui.label.sowingPlantingDate'))}</span>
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
      <label class="field">
        <span>${esc(t('ui.label.occupiedLines'))}</span>
        <input id="pf-lines" type="text" name="lineNumbers" value="${esc(lineNumbersValue)}" placeholder="${esc(t('planting.occupiedLinesPlaceholder'))}" inputmode="numeric" autocomplete="off">
        <small class="hint">${esc(t('planting.occupiedLinesHint'))}</small>
      </label>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.daysNursery'))}</span>
          <input id="pf-nursery" type="number" name="daysNursery" value="${esc(daysNursery)}" min="${startType === 'self' ? '1' : '0'}" step="1" ${startType === 'self' ? 'required' : 'disabled'}>
          <small class="hint">${esc(t('planting.nurseryHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.daysToHarvest'))}</span>
          <input id="pf-harvest" type="number" name="daysToHarvest" value="${esc(daysToHarvest)}" min="0" step="1" required>
          <small class="hint">${esc(t('planting.harvestDaysHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.harvestDurationDays'))}</span>
          <input id="pf-duration" type="number" name="harvestDays" value="${esc(harvestDays)}" min="0" step="1" required>
        </label>
      </div>
      <p class="hint">${esc(t('planting.explanation'))}</p>
      <div class="planting-preview" id="pf-preview"></div>
      <div class="planting-rotation" id="pf-rotation"></div>
      <div class="planting-climate" id="pf-climate"></div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('planting.notesPlaceholder'))}">${esc(notes)}</textarea>
      </label>
      <fieldset class="itinerary-picker">
        <legend>${esc(t('planting.itinerariesLegend'))}</legend>
        <p class="hint">${esc(t('planting.itinerariesHint'))}</p>
        ${state.itineraries?.length
          ? `<div class="check-list">
              ${state.itineraries.map((itinerary) => `
                <label class="check-item">
                  <input type="checkbox" name="itineraryIds" value="${esc(itinerary.id)}" ${selectedItineraries.has(itinerary.id) ? 'checked' : ''}>
                  <span class="check-item-body">
                    <strong>${esc(itinerary.name)}</strong>
                    <small>${esc(tc('units.task', (itinerary.tasks || []).length))}${itinerary.description ? ` · ${esc(itinerary.description)}` : ''}</small>
                  </span>
                </label>
              `).join('')}
            </div>`
          : `<p class="hint">${esc(t('planting.noItineraries'))}</p>`}
      </fieldset>
    `,
    submitLabel: isEdit ? t('forms.saveChanges') : duplicate ? t('planting.createCopy') : t('planting.add'),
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
  const lineNumbersInput = field('pf-lines');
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
    lineNumbersInput.value = formatPlantingLineNumbers(Array.from({ length: Math.max(1, Math.round(Number(rowsInput.value) || 1)) }, (_, index) => index + 1));
    const currentType = startSelect.value;
    const nextType = currentType === 'bought' ? 'bought' : (Number(crop.daysNursery) > 0 ? 'self' : 'direct');
    startSelect.value = nextType;
    syncStartTypeState({ setDefaultNursery: true });
  }

  function updateSowLabel() {
    const startType = startSelect.value;
    sowLabel.textContent = startType === 'bought'
      ? t('planting.date.planting')
      : startType === 'self'
        ? t('planting.date.nursery')
        : t('planting.date.direct');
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
    const lineNumbers = parsePlantingLineNumbers(lineNumbersInput.value);
    const rows = lineNumbers.length || Math.max(1, Math.round(toNum(rowsInput.value, 1)));
    const lineStart = lineNumbers[0] || 1;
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
      lineStart,
      lineNumbers,
      startType,
      daysNursery,
      daysToHarvest,
      harvestDays,
      ...dates,
    };
    const metrics = plantingMetrics(state, temp);
    if (!crop || !bed || !sowDate) {
      preview.innerHTML = `<span class="hint">${esc(t('planting.preview.choose'))}</span>`;
      rotation.innerHTML = '';
      updateClimateNotice();
      return;
    }
    const seed = seedNeeds(state, temp);
    let seedSummary = '';
    if (seed.startType === 'bought') {
      seedSummary = tn('planting.seed.seedlingsToBuy', seed.plantsToOrder, { count: seed.plantsToOrder });
    } else if (!seed.seedDataComplete) {
      seedSummary = t('planting.seed.missingData');
    } else if (seed.startType === 'self') {
      const trays = seed.trayDataComplete
        ? tc('seeds.tray', seed.traysToStart)
        : t('planting.seed.noTraySize');
      seedSummary = `${formatNumber(seed.seedsToBuy, 0)} ${tn('seeds.seed', seed.seedsToBuy)} · ${trays} · ${formatNumber(seed.grams, 2)} g`;
    } else {
      seedSummary = `${formatNumber(seed.seedsToBuy, 0)} ${tn('seeds.seed', seed.seedsToBuy)} · ${formatNumber(seed.grams, 2)} g`;
    }
    preview.innerHTML = `
      <div class="preview-dates">
        ${startType === 'self'
          ? `<span><strong>${esc(t('planting.preview.nursery'))}</strong> ${formatDate(sowDate, { year: true })}</span>
             <span><strong>${esc(t('planting.preview.transplant'))}</strong> ${formatDate(dates.transplantDate, { year: true })}</span>`
          : startType === 'bought'
            ? `<span><strong>${esc(t('planting.preview.planting'))}</strong> ${formatDate(sowDate, { year: true })}</span>`
            : `<span><strong>${esc(t('planting.preview.direct'))}</strong> ${formatDate(sowDate, { year: true })}</span>`}
        <span><strong>${esc(t('planting.preview.harvest'))}</strong> ${formatDate(dates.harvestStart, { year: true })} → ${formatDate(dates.harvestEnd, { year: true })}</span>
      </div>
      <div class="preview-metrics">
        <span>${metrics.plants} ${tn('units.plant', metrics.plants)}</span>
        <span>${formatNumber(metrics.areaM2, 1)} m²</span>
        <span>${metrics.yieldKg > 0 ? `~${formatNumber(metrics.yieldKg, 1)} kg` : esc(t('planting.preview.noYield'))}</span>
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
          <p>${esc(t('planting.warning.sun', { have: sun.haveLabel, need: sun.needLabel }))}</p>
        </div>
      `);
    }
    if (cover) {
      agronomy.push(`
        <div class="rotation-warning">
          ${icon('leaf', 15)}
          <p>${esc(t('planting.warning.cover', { kind: bedCoverKindLabel(cover.kind).toLowerCase(), species: cover.species ? t('planting.warning.coverSpecies', { species: cover.species }) : '', from: formatDate(cover.fromDate, { year: true }), to: formatDate(cover.toDate, { year: true }) }))}</p>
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
          <p>${esc(t('planting.warning.rotation', {
            family: conflict.family,
            crop: conflict.priorCrop?.name || t('common.crop'),
            date: formatDate(conflict.priorDate, { year: true }),
            years: tc('units.year', Math.max(1, Number(state.settings?.rotationYears) || 3)),
          }))}</p>
        </div>
        ${agronomy.join('')}
      `;
    } else {
      rotation.innerHTML = `
        <div class="rotation-ok">${icon('check', 15)}<p>${esc(t('planting.warning.noRotation'))}</p></div>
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
      climateNotice.innerHTML = `<p class="hint climate-ok">${icon('check', 14)} ${esc(t('planting.climate.ok', { crop: crop.name }))}</p>`;
      return;
    }
    const items = advice.warnings.map((warning) => `
      <li>${esc(warning.message)} ${esc(t('planting.climate.window', { start: formatDate(isoFromDate(warning.window.start)), end: formatDate(isoFromDate(warning.window.end)) }))}</li>
    `).join('');
    climateNotice.innerHTML = `
      <div class="callout warn">
        <div class="callout-title">${esc(t('planting.climate.title'))}</div>
        <ul>${items}</ul>
        <p class="hint">${esc(t('planting.climate.dismiss'))}</p>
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
    lineNumbersInput.value = formatPlantingLineNumbers(Array.from({ length: Math.max(1, Math.round(Number(rowsInput.value) || 1)) }, (_, index) => index + 1));
    updatePreview();
  });
  startSelect.addEventListener('change', () => {
    syncStartTypeState();
    updatePreview();
  });
  lineNumbersInput.addEventListener('input', () => {
    const lines = parsePlantingLineNumbers(lineNumbersInput.value);
    if (lines.length) rowsInput.value = String(lines.length);
  });
  rowsInput.addEventListener('input', () => {
    const count = Math.max(1, Math.min(200, Math.round(toNum(rowsInput.value, 1) || 1)));
    const currentLines = parsePlantingLineNumbers(lineNumbersInput.value);
    const firstLine = currentLines[0] || 1;
    const lines = Array.from({ length: count }, (_, index) => firstLine + index).filter((line) => line <= 200);
    lineNumbersInput.value = formatPlantingLineNumbers(lines);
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
    /* En iPad, Intro envía el formulario y cerraría la ficha mientras se editan
       filas, medidas o fechas. Evitamos el envío, pero cerramos el teclado. */
    event.preventDefault();
    target.blur();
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
      <optgroup label="${esc(t('ui.label.season'))} ${esc(season)}">
        ${items.map((planting) => {
          const crop = getCrop(state, planting.cropId);
          const variety = getVariety(state, planting.varietyId);
          const bed = getBed(state, planting.bedId);
          const label = `${crop?.icon || '🌱'} ${crop?.name || t('harvests.cropFallback')}${variety ? ` · ${variety.name}` : ''} · ${bed?.name || t('harvests.noBed')}`;
          return `<option value="${esc(planting.id)}" ${planting.id === selectedId ? 'selected' : ''}>${esc(label)}</option>`;
        }).join('')}
      </optgroup>
    `)
    .join('');
}

function focusHarvestListSeason(record) {
  const saved = Array.isArray(record) ? record[0] : record;
  const year = Number(String(saved?.date || '').slice(0, 4));
  if (!Number.isInteger(year) || year <= 0) return;
  if (ui.harvests.season === 'all') return;
  ui.harvests.season = String(year);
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
  const existingHarvestBedId = existing?.bedId && state.beds.some((bed) => bed.id === existing.bedId) ? existing.bedId : '';
  const harvestBedId = existingHarvestBedId
    || state.plantings.find((planting) => planting.id === plantingId)?.bedId
    || state.beds[0]?.id
    || '';
  const plantingSelectHtml = `<select id="hf-planting" name="plantingId" required>
            ${harvestPlantingOptions(state, plantings, plantingId)}
          </select>`;
  const harvestBedOptions = state.beds
    .slice()
    .sort((a, b) => {
      const parcelA = getParcel(state, a.parcelId)?.name || '';
      const parcelB = getParcel(state, b.parcelId)?.name || '';
      return parcelA.localeCompare(parcelB, 'es') || String(a.name || '').localeCompare(String(b.name || ''), 'es');
    })
    .map((bed) => {
      const bedName = bed.name || t('map.bedFallback');
      const parcel = getParcel(state, bed.parcelId);
      return `<label class="harvest-bed-option">
        <input type="checkbox" name="harvestBedIds" value="${esc(bed.id)}" ${bed.id === harvestBedId ? 'checked' : ''}>
        <span><strong>${esc(bedName)}</strong>${parcel?.name ? `<small>${esc(parcel.name)}</small>` : ''}</span>
      </label>`;
    })
    .join('');

  openModal(formModal({
    form: 'harvest',
    eyebrow: t('harvests.title'),
    title: existing ? t('harvests.edit') : t('harvests.new'),
    subtitle: t('harvest.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      ${existing ? `
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.sowing'))}</span>
          ${plantingSelectHtml}
        </label>
        <label class="field">
          <span>${esc(t('harvest.bedLabel'))}</span>
          <select id="hf-bed" name="bedId" required>
            ${bedOptions(state, harvestBedId)}
          </select>
          <small class="hint">${esc(t('harvest.bedHint'))}</small>
        </label>
      </div>
      ` : `
      <label class="field">
        <span>${esc(t('ui.label.sowing'))}</span>
        ${plantingSelectHtml}
      </label>
      <fieldset class="field harvest-bed-field">
        <legend>${esc(t('harvest.bedsLabel'))}</legend>
        <div class="harvest-bed-options" id="hf-beds">${harvestBedOptions}</div>
        <small class="hint">${esc(t('harvest.bedsHint'))}</small>
      </fieldset>
      `}
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('ui.label.harvestDate'))}</span>
          <input id="hf-date" type="date" name="date" value="${esc(date)}" required>
        </label>
        <label class="field">
          <span id="hf-quantity-label">${esc(t('ui.label.quantity'))}</span>
          <input id="hf-quantity" type="number" name="quantity" value="${esc(quantity)}" min="0.01" step="0.01" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.unit'))}</span>
          <select id="hf-unit" name="unit" required>
            ${HARVEST_UNITS.map((item) => `<option value="${item.id}" ${item.id === unit ? 'selected' : ''}>${esc(harvestUnitLabel(item.id))}</option>`).join('')}
          </select>
        </label>
      </div>
      ${existing ? '' : '<div class="harvest-allocations" id="hf-allocations" hidden></div>'}
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.qualityOptional'))}</span>
          <select name="quality">
            <option value="">${esc(t('harvest.quality.unset'))}</option>
            ${HARVEST_QUALITIES.map((item) => `<option value="${esc(item)}" ${item === quality ? 'selected' : ''}>${esc(harvestQualityLabel(item))}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.workTimeMin'))}</span>
          <input id="hf-minutes" type="number" name="workMinutes" value="${esc(workMinutes)}" min="0" step="5">
        </label>
      </div>
      <label class="field">
        <span id="hf-price-label">${esc(t('harvest.pricePerKg'))}</span>
        <input id="hf-price" type="number" name="price" value="${esc(price)}" min="0" step="0.01" placeholder="${esc(t('forms.optional'))}">
        <small class="hint">${esc(t('harvest.priceHint'))}</small>
      </label>
      <p class="hint">${esc(t('harvest.unitsHint'))}</p>
      <div class="planting-preview" id="hf-preview"></div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('harvest.notesPlaceholder'))}">${esc(notes)}</textarea>
      </label>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('harvest.form.record'),
  }));
  wireHarvestForm();
}

function wireHarvestForm() {
  const form = modalRoot.querySelector('form[data-form="harvest"]');
  if (!form) return;
  const plantingSelect = form.querySelector('#hf-planting');
  const dateInput = form.querySelector('#hf-date');
  const hiddenId = form.querySelector('input[name="id"]');
  const newHarvest = !hiddenId.value;
  const bedSelect = form.querySelector('#hf-bed');
  const bedChecks = newHarvest ? [...form.querySelectorAll('input[name="harvestBedIds"]')] : [];
  const allocationsBox = form.querySelector('#hf-allocations');
  const quantityInput = form.querySelector('#hf-quantity');
  const quantityLabel = form.querySelector('#hf-quantity-label');
  const preview = form.querySelector('#hf-preview');
  const unitSelect = form.querySelector('#hf-unit');
  const priceLabel = form.querySelector('#hf-price-label');
  const state = getState();

  function updatePriceLabel() {
    if (!priceLabel) return;
    const unit = HARVEST_UNITS.find((item) => item.id === unitSelect.value);
    priceLabel.textContent = unit && unit.toKg != null
      ? t('harvest.pricePerKg')
      : t('harvest.pricePerUnit');
    if (allocationsBox) {
      allocationsBox.querySelectorAll('.hf-bed-unit').forEach((label) => {
        label.textContent = harvestUnitLabel(unitSelect.value);
      });
    }
  }

  function checkedHarvestBedIds() {
    return bedChecks.filter((input) => input.checked).map((input) => input.value);
  }

  function harvestBedOptionLabel(bedId) {
    const bed = state.beds.find((item) => item.id === bedId);
    if (!bed) return t('map.bedFallback');
    const parcel = getParcel(state, bed.parcelId);
    return [bed.name || t('map.bedFallback'), parcel?.name].filter(Boolean).join(' · ');
  }

  function splitHarvestQuantity(total, count) {
    const cents = Math.max(0, Math.round((Number(total) || 0) * 100));
    if (!count || cents <= 0) return Array.from({ length: count }, () => '');
    const base = Math.floor(cents / count);
    const remainder = cents - base * count;
    return Array.from({ length: count }, (_, index) => (
      (base + (index >= count - remainder ? 1 : 0)) / 100
    ).toFixed(2));
  }

  function renderAllocations(values = null) {
    if (!newHarvest || !allocationsBox) return;
    const ids = checkedHarvestBedIds();
    const multiple = ids.length > 1;
    if (quantityLabel) quantityLabel.textContent = multiple ? t('harvest.totalQuantity') : t('ui.label.quantity');
    if (!multiple) {
      allocationsBox.hidden = true;
      allocationsBox.innerHTML = '';
      return;
    }
    const amounts = values || ids.map(() => '');
    allocationsBox.hidden = false;
    allocationsBox.innerHTML = `
      <p class="hint">${esc(t('harvest.splitHint'))}</p>
      <div class="harvest-allocation-list">
        ${ids.map((id, index) => `
          <label class="harvest-allocation-row">
            <span class="harvest-allocation-bed">${esc(harvestBedOptionLabel(id))}</span>
            <span class="harvest-allocation-qty">
              <input type="number" class="hf-bed-qty" data-bed-id="${esc(id)}" value="${esc(amounts[index] ?? '')}" min="0.01" step="0.01" required aria-label="${esc(`${t('ui.label.quantity')} · ${harvestBedOptionLabel(id)}`)}">
              <span class="hf-bed-unit">${esc(harvestUnitLabel(unitSelect.value))}</span>
            </span>
          </label>
        `).join('')}
      </div>
    `;
  }

  function updatePreview() {
    updatePriceLabel();
    const planting = state.plantings.find((item) => item.id === plantingSelect.value);
    if (!planting) {
      preview.innerHTML = `<span class="hint">${esc(t('harvest.preview.choose'))}</span>`;
      return;
    }
    const metrics = plantingMetrics(state, planting);
    const totals = plantingHarvestTotals(state, planting.id, hiddenId.value || null);
    const otherUnits = HARVEST_UNITS
      .filter((unit) => unit.toKg == null && totals.units[unit.id] > 0)
      .map((unit) => `${formatNumber(totals.units[unit.id], 2)} ${harvestUnitLabel(unit.id)}`)
      .join(' · ');
    const date = dateInput.value;
    const end = planting.harvestEnd || planting.harvestStart;
    const outside = Boolean(date && planting.harvestStart && (date < planting.harvestStart || date > end));
    preview.innerHTML = `
      <div class="preview-dates">
        <span><strong>${esc(t('harvest.preview.window'))}</strong> ${formatDate(planting.harvestStart, { year: true })} → ${formatDate(end, { year: true })}</span>
        <span><strong>${esc(t('harvest.preview.estimate'))}</strong> ${metrics.yieldKg > 0 ? `${formatNumber(metrics.yieldKg, 1)} kg` : esc(t('harvest.preview.noEstimate'))}</span>
        <span><strong>${esc(t('harvest.preview.harvested'))}</strong> ${formatNumber(totals.kg, 1)} kg</span>
        ${outside ? `<span class="badge badge-warn">${esc(t('harvest.preview.outside'))}</span>` : ''}
      </div>
      <div class="preview-metrics">
        <span>${metrics.plants} ${tn('units.plant', metrics.plants)}</span>
        <span>${formatNumber(metrics.areaM2, 1)} m²</span>
        <span>${esc(t('harvest.preview.worked', { time: formatMinutes(totals.workMinutes) }))}</span>
        ${otherUnits ? `<span>${otherUnits}</span>` : ''}
      </div>
    `;
  }

  plantingSelect.addEventListener('change', () => {
    const planting = state.plantings.find((item) => item.id === plantingSelect.value);
    if (newHarvest) {
      bedChecks.forEach((input) => { input.checked = input.value === planting?.bedId; });
      renderAllocations();
    } else if (planting && bedSelect && state.beds.some((bed) => bed.id === planting.bedId)) {
      bedSelect.value = planting.bedId;
    }
    updatePreview();
  });
  if (newHarvest) {
    bedChecks.forEach((input) => input.addEventListener('change', () => {
      const previous = {};
      allocationsBox?.querySelectorAll('.hf-bed-qty').forEach((amountInput) => {
        previous[amountInput.dataset.bedId] = amountInput.value;
      });
      const ids = checkedHarvestBedIds();
      if (ids.length > 1) renderAllocations(splitHarvestQuantity(quantityInput.value, ids.length));
      else {
        if (ids.length === 1 && previous[ids[0]] !== undefined) quantityInput.value = previous[ids[0]];
        renderAllocations();
      }
      updatePreview();
    }));
    quantityInput.addEventListener('input', () => {
      if (checkedHarvestBedIds().length > 1) renderAllocations(splitHarvestQuantity(quantityInput.value, checkedHarvestBedIds().length));
    });
    allocationsBox?.addEventListener('input', (event) => {
      if (!event.target.classList.contains('hf-bed-qty')) return;
      const total = [...allocationsBox.querySelectorAll('.hf-bed-qty')]
        .reduce((sum, input) => sum + (Number(input.value) || 0), 0);
      quantityInput.value = total > 0 ? String(Math.round(total * 100) / 100) : '';
    });
    renderAllocations();
  }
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
    eyebrow: t('costs.work.title'),
    title: existing ? t('costs.laborEdit') : t('costs.newLabor'),
    subtitle: t('labor.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <input type="hidden" name="season" value="${esc(season)}">
      <label class="field">
        <span>${esc(t('ui.label.description'))}</span>
        <input id="lf-description" type="text" name="description" value="${esc(description)}" maxlength="120" placeholder="${esc(t('labor.descriptionPlaceholder'))}" required autocomplete="off">
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input id="lf-date" type="date" name="date" value="${esc(date)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.sowingOptional'))}</span>
          <select id="lf-planting" name="plantingId">
            <option value="">${esc(t('labor.unlinked'))}</option>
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
        <textarea name="notes" rows="2" placeholder="${esc(t('labor.notesPlaceholder'))}">${esc(notes)}</textarea>
      </label>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('labor.save'),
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
    preview.textContent = t('labor.estimatedCost', { amount: formatMoney((minutes / 60) * rate) });
  };
  form.addEventListener('input', update);
  update();
}

function openPurchaseModal(purchaseId = null, fromSupply = null) {
  const state = getState();
  const existing = purchaseId ? (state.purchases || []).find((item) => item.id === purchaseId) : null;
  if (purchaseId && !existing) {
    showToast(t('errors.purchaseMissing'), 'danger');
    return;
  }
  const supplyCategory = fromSupply?.category && fromSupply.category !== 'otherMaterial' ? fromSupply.category : null;
  const suggestedQuantity = fromSupply
    ? Math.max(Number(fromSupply.minStock) * 2 - Number(fromSupply.quantity), Number(fromSupply.minStock) - Number(fromSupply.quantity), 0.01)
    : '';
  const category = existing?.category || supplyCategory || 'seeds';
  openModal(formModal({
    form: 'purchase',
    eyebrow: t('purchases.eyebrow'),
    title: existing ? t('purchases.form.editTitle') : t('purchases.form.newTitle'),
    subtitle: t('purchases.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('purchases.form.name'))}</span>
          <input name="name" type="text" value="${esc(existing?.name || fromSupply?.name || '')}" maxlength="100" required autocomplete="off" placeholder="${esc(t('purchases.form.namePlaceholder'))}">
        </label>
        <label class="field">
          <span>${esc(t('purchases.form.category'))}</span>
          <select name="category">
            ${PURCHASE_CATEGORIES.map((key) => `<option value="${key}" ${category === key ? 'selected' : ''}>${esc(t(`purchases.categories.${key}`))}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('purchases.form.quantity'))}</span>
          <input name="quantity" type="number" value="${esc(existing?.quantity ?? suggestedQuantity)}" min="0.01" step="0.01" required>
        </label>
        <label class="field">
          <span>${esc(t('purchases.form.unit'))}</span>
          <input name="unit" type="text" value="${esc(existing?.unit || fromSupply?.unit || 'ud')}" maxlength="20" required>
          <small class="hint">${esc(t('purchases.form.unitHint'))}</small>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('purchases.form.supplier'))}</span>
          <input name="supplier" type="text" value="${esc(existing?.supplier || fromSupply?.provider || '')}" maxlength="80" autocomplete="off">
        </label>
        <label class="field">
          <span>${esc(t('purchases.form.estimatedPrice'))}</span>
          <input name="estimatedPrice" type="number" value="${esc(existing?.estimatedPrice ?? fromSupply?.unitCost ?? '')}" min="0" step="0.01">
        </label>
      </div>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('purchases.form.neededBy'))}</span>
          <input name="neededBy" type="date" value="${esc(existing?.neededBy || '')}">
        </label>
        <label class="field">
          <span>${esc(t('purchases.form.priority'))}</span>
          <select name="priority">
            ${PURCHASE_PRIORITIES.map((key) => `<option value="${key}" ${(existing?.priority || 'normal') === key ? 'selected' : ''}>${esc(t(`purchases.priority.${key}`))}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('purchases.form.status'))}</span>
          <select name="status">
            ${PURCHASE_STATUSES.map((key) => `<option value="${key}" ${(existing?.status || 'pending') === key ? 'selected' : ''}>${esc(t(`purchases.status.${key}`))}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2">${esc(existing?.notes || (fromSupply ? t('purchases.form.fromSupplyNote') : ''))}</textarea>
      </label>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('purchases.form.save'),
  }));
}

function scoutingPhotoTileHtml(photo) {
  return `<div class="scouting-photo-item">
    <img src="${esc(photo)}" alt="${esc(t('scouting.form.photoAlt'))}">
    <button class="scouting-photo-remove" type="button" data-remove-scouting-photo aria-label="${esc(t('scouting.form.removePhoto'))}">${icon('x', 14)}</button>
    <input type="hidden" name="photos" value="${esc(photo)}">
  </div>`;
}

function openScoutingModal(scoutingId = null, prefill = null) {
  const state = getState();
  const existing = scoutingId ? (state.scouting || []).find((item) => item.id === scoutingId) : null;
  if (scoutingId && !existing) {
    showToast(t('errors.scoutingMissing'), 'danger');
    return;
  }
  const initial = prefill || {};
  const unidentified = existing ? (Boolean(existing.unidentified) || !existing.name) : Boolean(initial.unidentified);
  const nameValue = unidentified ? '' : (existing?.name || initial.name || '');
  const fruitIdCandidate = existing ? (existing.fruitId || '') : (initial.fruitId || '');
  const selectedFruit = fruitIdCandidate ? (state.fruitTrees || []).find((item) => item.id === fruitIdCandidate) : null;
  const fruitId = selectedFruit ? selectedFruit.id : '';
  const plantingIdCandidate = selectedFruit ? '' : (existing ? (existing.plantingId || '') : (initial.plantingId || ''));
  const selectedPlanting = plantingIdCandidate ? state.plantings.find((item) => item.id === plantingIdCandidate) : null;
  const plantingId = selectedPlanting ? selectedPlanting.id : '';
  const plantedBed = selectedPlanting ? state.beds.find((item) => item.id === selectedPlanting.bedId) : null;
  const parcelId = selectedFruit?.parcelId || plantedBed?.parcelId || existing?.parcelId || state.parcels[0]?.id || '';
  const bedId = selectedFruit ? '' : (plantedBed?.id || existing?.bedId || '');
  const photos = existing
    ? (Array.isArray(existing.photos) && existing.photos.some(Boolean)
      ? existing.photos.filter(Boolean)
      : (existing.photoIds || []).map(getPhoto).filter(Boolean))
    : [];
  const symptoms = Array.isArray(existing?.symptoms) ? existing.symptoms : (Array.isArray(initial.symptoms) ? initial.symptoms : []);
  const parts = Array.isArray(existing?.parts) ? existing.parts : (Array.isArray(initial.parts) ? initial.parts : []);
  const type = existing?.type || initial.type || 'pest';
  const severity = existing?.severity || initial.severity || 'low';
  const status = existing?.status || initial.status || 'observing';
  const nextReview = existing?.nextReview ?? initial.nextReview ?? addDays(todayISO(), 3);
  const notes = existing?.notes || initial.notes || '';
  const locationLocked = Boolean(fruitId || plantingId);
  openModal(formModal({
    form: 'scouting',
    eyebrow: t('scouting.eyebrow'),
    title: existing ? t('scouting.form.editTitle') : t('scouting.form.newTitle'),
    subtitle: t('scouting.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <div class="scouting-form">
        <section class="scouting-form-step">
          <div class="scouting-step-head">
            <span class="scouting-step-number">1</span>
            <div><h4>${esc(t('scouting.form.step1'))}</h4><p>${esc(t('scouting.form.step1Help'))}</p></div>
          </div>
          <div class="form-grid form-grid-2">
            <label class="field">
              <span>${esc(t('ui.label.date'))}</span>
              <input name="date" type="date" value="${esc(existing?.date || todayISO())}" required>
            </label>
            <label class="field">
              <span>${esc(t('scouting.form.type'))}</span>
              <select name="type">
                ${SCOUTING_TYPES.map((key) => `<option value="${key}" ${type === key ? 'selected' : ''}>${esc(t(`scouting.types.${key}`))}</option>`).join('')}
              </select>
            </label>
          </div>
          <label class="field">
            <span>${esc(t('scouting.form.fruit'))}</span>
            <select name="fruitId" id="scouting-fruit">
              <option value="">${esc(t('scouting.form.fruitNone'))}</option>
              ${fruitOptionRows(state, fruitId)}
            </select>
            <small class="hint">${esc(t('scouting.form.fruitHint'))}</small>
          </label>
          <label class="field">
            <span>${esc(t('scouting.form.planting'))}</span>
            <select name="plantingId" id="scouting-planting" ${fruitId ? 'disabled' : ''}>
              <option value="">${esc(t('scouting.form.plantingNone'))}</option>
              ${notePlantingOptions(state, plantingId)}
            </select>
          </label>
          <p class="hint">${esc(t('scouting.form.plantingHint'))}</p>
          <div class="form-grid form-grid-2">
            <label class="field">
              <span>${esc(t('ui.label.plot'))}</span>
              <select name="parcelId" id="scouting-parcel" required ${locationLocked ? 'disabled' : ''}>
                ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
              </select>
            </label>
            <label class="field">
              <span>${esc(t('scouting.form.bed'))}</span>
              <select name="bedId" id="scouting-bed" ${locationLocked ? 'disabled' : ''}>
                <option value="">${esc(t('irrigation.wholeParcel'))}</option>
                ${state.beds.map((bed) => {
                  const parcelName = state.parcels.find((parcel) => parcel.id === bed.parcelId)?.name || '';
                  return `<option value="${esc(bed.id)}" ${bedId === bed.id ? 'selected' : ''}>${esc(bed.name)}${parcelName ? ` — ${esc(parcelName)}` : ''}</option>`;
                }).join('')}
              </select>
            </label>
          </div>
        </section>

        <section class="scouting-form-step">
          <div class="scouting-step-head">
            <span class="scouting-step-number">2</span>
            <div><h4>${esc(t('scouting.form.step2'))}</h4><p>${esc(t('scouting.form.step2Help'))}</p></div>
          </div>
          <p class="scouting-choice-label">${esc(t('scouting.form.signals'))}</p>
          <div class="scouting-choice-row">
            ${SCOUTING_SYMPTOMS.map((key) => `<label class="scouting-choice"><input type="checkbox" name="symptoms" value="${key}" ${symptoms.includes(key) ? 'checked' : ''}><span>${esc(t(`scouting.symptoms.${key}`))}</span></label>`).join('')}
          </div>
          <p class="scouting-choice-label">${esc(t('scouting.form.parts'))}</p>
          <div class="scouting-choice-row">
            ${SCOUTING_PLANT_PARTS.map((key) => `<label class="scouting-choice"><input type="checkbox" name="parts" value="${key}" ${parts.includes(key) ? 'checked' : ''}><span>${esc(t(`scouting.parts.${key}`))}</span></label>`).join('')}
          </div>
        </section>

        <section class="scouting-form-step">
          <div class="scouting-step-head">
            <span class="scouting-step-number">3</span>
            <div><h4>${esc(t('scouting.form.step3'))}</h4><p>${esc(t('scouting.form.step3Help'))}</p></div>
          </div>
          <div class="scouting-name-row">
            <label class="field">
              <span>${esc(t('scouting.form.nameOptional'))}</span>
              <input id="scouting-name" name="name" type="text" value="${esc(nameValue)}" maxlength="100" autocomplete="off" placeholder="${esc(t('scouting.form.namePlaceholder'))}" ${unidentified ? 'disabled' : ''}>
            </label>
            <label class="scouting-check"><input id="scouting-unidentified" name="unidentified" type="checkbox" value="1" ${unidentified ? 'checked' : ''}><span>${esc(t('scouting.form.unidentified'))}</span></label>
          </div>
          <p class="hint">${esc(t('scouting.form.unidentifiedHelp'))}</p>

          <p class="scouting-choice-label">${esc(t('scouting.form.photos'))}</p>
          <div class="scouting-photo-editor">
            <div class="scouting-photo-list" id="scouting-photo-list">${photos.map(scoutingPhotoTileHtml).join('')}</div>
            <label class="scouting-photo-add" id="scouting-photo-add" ${photos.length >= 3 ? 'hidden' : ''}>
              <input id="scouting-photo-file" type="file" accept="image/*" multiple>
              ${icon('image', 21)}
              <span>${esc(t('scouting.form.photoAdd'))}</span>
            </label>
          </div>
          <p class="hint" id="scouting-photo-status">${photos.length >= 3 ? esc(t('scouting.form.photoLimit')) : ''}</p>
          <p class="hint">${esc(t('scouting.form.photosHelp'))}</p>

          <p class="scouting-choice-label">${esc(t('scouting.form.severity'))}</p>
          <div class="scouting-scope-grid">
            ${SCOUTING_SEVERITIES.map((key) => `<label class="scouting-scope">
              <input type="radio" name="severity" value="${key}" ${severity === key ? 'checked' : ''}>
              <strong>${esc(t(`scouting.severity.${key}`))}</strong>
              <small>${esc(t(`scouting.severityHelp.${key}`))}</small>
            </label>`).join('')}
          </div>

          <div class="form-grid form-grid-2 scouting-followup-grid">
            <label class="field">
              <span>${esc(t('scouting.form.status'))}</span>
              <select name="status">
                ${SCOUTING_STATUSES.map((key) => `<option value="${key}" ${status === key ? 'selected' : ''}>${esc(t(`scouting.status.${key}`))}</option>`).join('')}
              </select>
            </label>
            <label class="field">
              <span>${esc(t('scouting.form.nextReview'))}</span>
              <input id="scouting-next-review" name="nextReview" type="date" value="${esc(nextReview)}">
            </label>
          </div>
          <div class="scouting-review-quick">
            <button class="scouting-quick" type="button" data-scouting-review-days="2">${esc(t('scouting.form.review2'))}</button>
            <button class="scouting-quick" type="button" data-scouting-review-days="3">${esc(t('scouting.form.review3'))}</button>
            <button class="scouting-quick" type="button" data-scouting-review-days="7">${esc(t('scouting.form.reviewWeek'))}</button>
            <button class="scouting-quick" type="button" data-scouting-review-clear>${esc(t('scouting.form.reviewNone'))}</button>
          </div>

          <label class="field">
            <span>${esc(t('ui.label.notes'))}</span>
            <textarea name="notes" rows="3" maxlength="1000" placeholder="${esc(t('scouting.form.notesPlaceholder'))}">${esc(notes)}</textarea>
          </label>
          <p class="hint scouting-save-note">${esc(t('scouting.form.saveNote'))}</p>
        </section>
      </div>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('scouting.form.save'),
  }));
  wireScoutingForm();
}

function wireScoutingForm() {
  const form = modalRoot.querySelector('form[data-form="scouting"]');
  if (!form) return;
  const state = getState();
  const fruitSelect = form.querySelector('#scouting-fruit');
  const plantingSelect = form.querySelector('#scouting-planting');
  const parcelSelect = form.querySelector('#scouting-parcel');
  const bedSelect = form.querySelector('#scouting-bed');
  const syncLocation = () => {
    if (!plantingSelect || !parcelSelect || !bedSelect) return;
    const fruit = fruitSelect ? (state.fruitTrees || []).find((item) => item.id === fruitSelect.value) : null;
    if (fruit) {
      plantingSelect.value = '';
      plantingSelect.disabled = true;
      parcelSelect.value = fruit.parcelId;
      bedSelect.value = '';
      parcelSelect.disabled = true;
      bedSelect.disabled = true;
      return;
    }
    plantingSelect.disabled = false;
    const planting = state.plantings.find((item) => item.id === plantingSelect.value);
    if (planting) {
      const bed = state.beds.find((item) => item.id === planting.bedId);
      if (bed) {
        parcelSelect.value = bed.parcelId;
        bedSelect.value = bed.id;
      }
      parcelSelect.disabled = true;
      bedSelect.disabled = true;
    } else {
      parcelSelect.disabled = false;
      bedSelect.disabled = false;
    }
  };
  fruitSelect?.addEventListener('change', syncLocation);
  plantingSelect?.addEventListener('change', syncLocation);
  syncLocation();

  const nameInput = form.querySelector('#scouting-name');
  const unidentifiedCheck = form.querySelector('#scouting-unidentified');
  if (nameInput && unidentifiedCheck) {
    let rememberedName = nameInput.value;
    unidentifiedCheck.addEventListener('change', () => {
      if (unidentifiedCheck.checked) {
        rememberedName = nameInput.value;
        nameInput.value = '';
        nameInput.disabled = true;
      } else {
        nameInput.disabled = false;
        nameInput.value = rememberedName;
        nameInput.focus();
      }
    });
  }

  const nextReview = form.querySelector('#scouting-next-review');
  form.querySelectorAll('[data-scouting-review-days]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!nextReview) return;
      nextReview.value = addDays(todayISO(), Number(button.dataset.scoutingReviewDays) || 3);
    });
  });
  form.querySelector('[data-scouting-review-clear]')?.addEventListener('click', () => {
    if (nextReview) nextReview.value = '';
  });

  const photoList = form.querySelector('#scouting-photo-list');
  const addTile = form.querySelector('#scouting-photo-add');
  const fileInput = form.querySelector('#scouting-photo-file');
  const photoStatus = form.querySelector('#scouting-photo-status');
  const submit = form.querySelector('button[type="submit"]');
  if (!photoList || !addTile || !fileInput || !submit) return;
  let photoBusy = 0;
  const setPhotoBusy = (busy) => {
    photoBusy += busy ? 1 : -1;
    if (photoBusy < 0) photoBusy = 0;
    submit.disabled = photoBusy > 0;
  };
  const updatePhotoLimit = () => {
    const count = photoList.querySelectorAll('.scouting-photo-item').length;
    addTile.hidden = count >= 3;
    if (photoStatus) photoStatus.textContent = count >= 3 ? t('scouting.form.photoLimit') : '';
  };
  updatePhotoLimit();
  photoList.addEventListener('click', (event) => {
    const removeButton = event.target.closest('[data-remove-scouting-photo]');
    if (!removeButton) return;
    removeButton.closest('.scouting-photo-item')?.remove();
    updatePhotoLimit();
  });
  fileInput.addEventListener('change', async () => {
    const files = [...(fileInput.files || [])];
    if (!files.length) return;
    const count = photoList.querySelectorAll('.scouting-photo-item').length;
    const freeSlots = Math.max(0, 3 - count);
    if (files.length > freeSlots) showToast(t('scouting.form.photoLimit'), 'info');
    const selected = files.slice(0, freeSlots);
    for (const file of selected) {
      if (!form.isConnected) break;
      if (photoStatus) photoStatus.textContent = t('notes.form.photoPreparing');
      setPhotoBusy(true);
      try {
        const compressed = await compressNotePhoto(file);
        if (!form.isConnected) break;
        photoList.insertAdjacentHTML('beforeend', scoutingPhotoTileHtml(compressed));
      } catch (error) {
        showToast(error.message || t('form.photoRequired'), 'danger');
      } finally {
        setPhotoBusy(false);
      }
    }
    updatePhotoLimit();
    fileInput.value = '';
    if (photoStatus && photoList.querySelectorAll('.scouting-photo-item').length < 3) photoStatus.textContent = '';
  });
}

function openScoutingGuideModal(guideId = 'aphid') {
  const guide = getScoutingGuide(guideId);
  if (!guide) return;
  openModal(`
    ${modalHead(t('scouting.guides.eyebrow'), t(`scouting.guides.${guide.id}.name`), t(`scouting.guides.${guide.id}.summary`))}
    <div class="modal-body scouting-guide-modal">${renderScoutingGuide(guide.id)}</div>
    <div class="modal-foot">
      <button class="btn btn-ghost" type="button" data-action="close-modal">${esc(t('forms.close'))}</button>
      <button class="btn btn-primary" type="button" data-action="new-scouting-from-guide" data-guide="${esc(guide.id)}">${icon('plus', 16)} ${esc(t('scouting.guides.use'))}</button>
    </div>
  `);
}

function openScoutingPhotoModal(scoutingId) {
  const state = getState();
  const entry = (state.scouting || []).find((item) => item.id === scoutingId);
  if (!entry) return;
  const photos = (Array.isArray(entry.photos) && entry.photos.some(Boolean)
    ? entry.photos.filter(Boolean)
    : (entry.photoIds || []).map(getPhoto).filter(Boolean));
  if (!photos.length) return;
  const title = entry.unidentified || !entry.name ? t('scouting.unidentified') : entry.name;
  const crop = entry.cropId ? getCrop(state, entry.cropId) : null;
  const bed = entry.bedId ? getBed(state, entry.bedId) : null;
  const place = [crop?.name, bed?.name].filter(Boolean).join(' · ');
  openModal(`
    ${modalHead(t('scouting.eyebrow'), title, `${formatDate(entry.date, { year: true })}${place ? ` · ${place}` : ''}`)}
    <div class="modal-body">
      <div class="scouting-photo-gallery">
        ${photos.map((photo) => `<figure><img src="${esc(photo)}" alt="${esc(t('scouting.form.photoAlt'))}"></figure>`).join('')}
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" type="button" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

function sortedFruitTrees(state) {
  return (state.fruitTrees || []).slice().sort((a, b) => {
    const parcelA = getParcel(state, a.parcelId)?.name || '';
    const parcelB = getParcel(state, b.parcelId)?.name || '';
    return parcelA.localeCompare(parcelB, getLocaleTag())
      || fruitLabel(a).localeCompare(fruitLabel(b), getLocaleTag())
      || String(a.id).localeCompare(String(b.id));
  });
}

function fruitOptionRows(state, selectedId = '') {
  return sortedFruitTrees(state).map((fruit) => {
    const parcel = getParcel(state, fruit.parcelId);
    return `<option value="${esc(fruit.id)}" ${fruit.id === selectedId ? 'selected' : ''}>${esc(fruitLabel(fruit))}${parcel?.name ? ` — ${esc(parcel.name)}` : ''}</option>`;
  }).join('');
}

function openIrrigationModal(irrigationId = null, prefillFruitId = null) {
  const state = getState();
  const existing = irrigationId ? (state.irrigations || []).find((item) => item.id === irrigationId) : null;
  if (irrigationId && !existing) {
    showToast(t('errors.irrigationMissing'), 'danger');
    return;
  }
  const wantedFruitId = existing?.fruitId || prefillFruitId || '';
  const fruitId = wantedFruitId && (state.fruitTrees || []).some((fruit) => fruit.id === wantedFruitId)
    ? wantedFruitId
    : '';
  const selectedFruit = fruitId ? (state.fruitTrees || []).find((fruit) => fruit.id === fruitId) : null;
  const parcelId = selectedFruit?.parcelId || existing?.parcelId || state.parcels[0]?.id || '';
  openModal(formModal({
    form: 'irrigation',
    eyebrow: t('irrigation.eyebrow'),
    title: existing ? t('irrigation.form.editTitle') : t('irrigation.form.newTitle'),
    subtitle: t('irrigation.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input name="date" type="date" value="${esc(existing?.date || todayISO())}" required>
        </label>
        <label class="field">
          <span>${esc(t('irrigation.form.method'))}</span>
          <select name="method">
            ${IRRIGATION_METHODS.map((key) => `<option value="${key}" ${(existing?.method || 'drip') === key ? 'selected' : ''}>${esc(t(`irrigation.methods.${key}`))}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('irrigation.form.fruit'))}</span>
        <select id="if-fruit" name="fruitId">
          <option value="">${esc(t('irrigation.form.fruitNone'))}</option>
          ${fruitOptionRows(state, fruitId)}
        </select>
        <small class="hint">${esc(t('irrigation.form.fruitHint'))}</small>
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.plot'))}</span>
          <select id="if-parcel" name="parcelId" required>
            ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('irrigation.form.bed'))}</span>
          <select id="if-bed" name="bedId">
            <option value="">${esc(t('irrigation.wholeParcel'))}</option>
            ${state.beds.map((bed) => {
              const parcelName = state.parcels.find((parcel) => parcel.id === bed.parcelId)?.name || '';
              return `<option value="${esc(bed.id)}" ${existing?.bedId === bed.id ? 'selected' : ''}>${esc(bed.name)}${parcelName ? ` — ${esc(parcelName)}` : ''}</option>`;
            }).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('irrigation.form.minutes'))}</span>
          <input name="minutes" type="number" value="${esc(existing?.minutes ?? '')}" min="0" step="1" placeholder="0">
        </label>
        <label class="field">
          <span>${esc(t('irrigation.form.liters'))}</span>
          <input name="liters" type="number" value="${esc(existing?.liters ?? '')}" min="0" step="0.1" placeholder="0">
        </label>
      </div>
      <p class="hint">${esc(t('irrigation.form.amountHint'))}</p>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2">${esc(existing?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('irrigation.form.save'),
  }));
  wireIrrigationForm();
}

function wireIrrigationForm() {
  const form = modalRoot.querySelector('form[data-form="irrigation"]');
  if (!form) return;
  const fruitSelect = form.querySelector('#if-fruit');
  const parcelSelect = form.querySelector('#if-parcel');
  const bedSelect = form.querySelector('#if-bed');
  if (!fruitSelect || !parcelSelect || !bedSelect) return;
  const state = getState();
  const update = () => {
    const fruit = (state.fruitTrees || []).find((item) => item.id === fruitSelect.value);
    if (fruit) {
      parcelSelect.value = fruit.parcelId;
      bedSelect.value = '';
    }
    parcelSelect.disabled = Boolean(fruit);
    bedSelect.disabled = Boolean(fruit);
  };
  fruitSelect.addEventListener('change', update);
  update();
}

function hydraulicLineEditRowHtml(line = {}, index = 1) {
  return `<div class="hydraulic-line-edit-row" data-line-id="${esc(line.id || '')}">
    <span class="hydraulic-line-edit-number" aria-hidden="true">${index}</span>
    <label class="field">
      <span class="sr-only">${esc(t('hydraulic.spacing'))}</span>
      <input class="hy-spacing" type="number" inputmode="decimal" min="0.1" max="2000" step="0.1" value="${esc(line.spacingCm ?? '')}" placeholder="33" required autocomplete="off" aria-label="${esc(t('hydraulic.spacingAria', { line: index }))}">
    </label>
    <label class="field">
      <span class="sr-only">${esc(t('hydraulic.flowPerEmitter'))}</span>
      <input class="hy-flow" type="number" inputmode="decimal" min="0.01" max="1000" step="0.01" value="${esc(line.flowLh ?? '')}" placeholder="${esc(t('forms.optional'))}" autocomplete="off" aria-label="${esc(t('hydraulic.flowAria', { line: index }))}">
    </label>
    <button type="button" class="icon-btn danger hydraulic-line-remove" data-hydraulic-remove-line title="${esc(t('hydraulic.removeLine'))}" aria-label="${esc(t('hydraulic.removeLineAria', { line: index }))}">${icon('trash', 15)}</button>
  </div>`;
}

function openBedHydraulicModal(bedId) {
  const state = getState();
  const bed = state.beds.find((item) => item.id === bedId);
  if (!bed) {
    showToast(t('errors.bedRequired'), 'danger');
    return;
  }
  const parcel = getParcel(state, bed.parcelId);
  const existingLines = Array.isArray(bed.hydraulic?.lines) ? bed.hydraulic.lines : [];
  const rows = existingLines.length ? existingLines : [{ id: '', spacingCm: '', flowLh: null }];
  const efficiencyPct = Math.round((bed.hydraulic?.efficiency ?? DEFAULT_DRIP_EFFICIENCY) * 100);
  const localFactorPct = Math.round((bed.hydraulic?.localFactor ?? DEFAULT_IRRIGATION_FACTOR) * 100);
  const rainFactorPct = Math.round((bed.hydraulic?.rainFactor ?? DEFAULT_RAIN_FACTOR) * 100);
  const soilTexture = bed.hydraulic?.soilTexture ?? DEFAULT_SOIL_TEXTURE;
  const depletionPct = Math.round(bed.hydraulic?.depletionPct ?? DEFAULT_DEPLETION_PCT);
  const name = bed.name || t('map.bedFallback');
  openModal(formModal({
    form: 'hydraulic',
    eyebrow: t('hydraulic.eyebrow'),
    title: existingLines.length ? t('hydraulic.editTitle') : t('hydraulic.createTitle'),
    subtitle: t('hydraulic.formSubtitle', {
      bed: name,
      parcel: parcel?.name || t('map.parcelFallback'),
      size: `${formatNumber(Number(bed.lengthM) || 0, 1)} × ${formatNumber(Number(bed.widthM) || 0, 1)} m`,
    }),
    body: `
      <input type="hidden" name="id" value="${esc(bed.id)}">
      <div class="hydraulic-line-editor">
        <div class="hydraulic-line-edit-head" aria-hidden="true">
          <span>${esc(t('hydraulic.line'))}</span>
          <span>${esc(t('hydraulic.spacingCm'))}</span>
          <span>${esc(t('hydraulic.flowLhShort'))}</span>
          <span></span>
        </div>
        <div id="hy-lines">${rows.map((line, index) => hydraulicLineEditRowHtml(line, index + 1)).join('')}</div>
        <div class="hydraulic-line-tools">
          <button type="button" class="btn btn-soft btn-sm" id="hy-add-line">${icon('plus', 14)} ${esc(t('hydraulic.addLine'))}</button>
          <button type="button" class="btn btn-soft btn-sm" id="hy-duplicate-line">${icon('copy', 14)} ${esc(t('hydraulic.duplicateLine'))}</button>
        </div>
      </div>
      <p class="hint" id="hy-preview"></p>
      <p class="form-section-title">${esc(t('hydraulic.settingsTitle'))}</p>
      <div class="form-grid form-grid-3">
        <label class="field">
          <span>${esc(t('hydraulic.efficiencyPct'))}</span>
          <input name="efficiencyPct" type="number" value="${esc(efficiencyPct)}" min="30" max="100" step="1" required>
          <small class="hint">${esc(t('hydraulic.efficiencyHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('hydraulic.localFactorPct'))}</span>
          <input name="localFactorPct" type="number" value="${esc(localFactorPct)}" min="50" max="200" step="5" required>
          <small class="hint">${esc(t('hydraulic.localFactorHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('hydraulic.rainFactorPct'))}</span>
          <input name="rainFactorPct" type="number" value="${esc(rainFactorPct)}" min="0" max="100" step="5" required>
          <small class="hint">${esc(t('hydraulic.rainFactorHint'))}</small>
        </label>
      </div>
      <p class="form-section-title">${esc(t('hydraulic.soilTitle'))}</p>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('hydraulic.soilTexture'))}</span>
          <select name="soilTexture">
            ${SOIL_TEXTURES.map((item) => `<option value="${esc(item.id)}" ${item.id === soilTexture ? 'selected' : ''}>${esc(t(`irrigation.soil.${item.id}`))}</option>`).join('')}
          </select>
          <small class="hint">${esc(t('hydraulic.soilHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('hydraulic.depletionPct'))}</span>
          <input name="depletionPct" type="number" value="${esc(depletionPct)}" min="10" max="90" step="5" required>
          <small class="hint">${esc(t('hydraulic.depletionHint'))}</small>
        </label>
      </div>
      <p class="hint">${esc(t('hydraulic.formHint'))}</p>
    `,
    submitLabel: existingLines.length ? t('hydraulic.save') : t('hydraulic.create'),
  }));
  wireBedHydraulicForm();
}

function wireBedHydraulicForm() {
  const form = modalRoot.querySelector('form[data-form="hydraulic"]');
  if (!form) return;
  const bedId = form.querySelector('input[name="id"]').value;
  const state = getState();
  const bed = state.beds.find((item) => item.id === bedId);
  const linesRoot = form.querySelector('#hy-lines');
  const preview = form.querySelector('#hy-preview');
  if (!bed || !linesRoot || !preview) return;

  const currentRows = () => [...linesRoot.querySelectorAll('.hydraulic-line-edit-row')];
  const readRow = (row) => ({
    spacingCm: row.querySelector('.hy-spacing').value,
    flowLh: row.querySelector('.hy-flow').value,
  });
  const updatePreview = () => {
    const rows = currentRows();
    rows.forEach((row, index) => {
      const number = row.querySelector('.hydraulic-line-edit-number');
      if (number) number.textContent = String(index + 1);
      const remove = row.querySelector('[data-hydraulic-remove-line]');
      if (remove) remove.disabled = rows.length <= 1;
    });
    const validLines = rows.map(readRow).filter((line) => Number(line.spacingCm) > 0);
    if (!validLines.length) {
      preview.textContent = t('hydraulic.previewEmpty');
      return;
    }
    const summary = bedHydraulicSummary({ ...bed, hydraulic: { type: 'drip', lines: validLines } });
    const parts = [tc('units.dripline', summary.lineCount), tc('units.emitter', summary.totalEmitters)];
    if (summary.flowKnownCount > 0) {
      parts.push(`${summary.allFlowsKnown ? '' : `${t('hydraulic.partial')}: `}${formatNumber(summary.totalFlowLh, summary.totalFlowLh % 1 ? 1 : 0)} L/h`);
    }
    preview.textContent = `${t('hydraulic.preview')}: ${parts.join(' · ')}`;
  };

  form.addEventListener('input', (event) => {
    if (event.target.classList.contains('hy-spacing') || event.target.classList.contains('hy-flow')) updatePreview();
  });
  linesRoot.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-hydraulic-remove-line]');
    if (!remove) return;
    const rows = currentRows();
    if (rows.length <= 1) return;
    remove.closest('.hydraulic-line-edit-row')?.remove();
    updatePreview();
  });
  form.querySelector('#hy-add-line')?.addEventListener('click', () => {
    const next = currentRows().length + 1;
    linesRoot.insertAdjacentHTML('beforeend', hydraulicLineEditRowHtml({}, next));
    updatePreview();
    linesRoot.querySelector('.hydraulic-line-edit-row:last-child .hy-spacing')?.focus();
  });
  form.querySelector('#hy-duplicate-line')?.addEventListener('click', () => {
    const rows = currentRows();
    const last = rows[rows.length - 1];
    const values = last ? readRow(last) : { spacingCm: '', flowLh: '' };
    linesRoot.insertAdjacentHTML('beforeend', hydraulicLineEditRowHtml(values, rows.length + 1));
    updatePreview();
    linesRoot.querySelector('.hydraulic-line-edit-row:last-child .hy-spacing')?.focus();
  });
  updatePreview();
}

function openSupplyModal(supplyId = null) {
  const state = getState();
  const existing = supplyId ? (state.supplies || []).find((item) => item.id === supplyId) : null;
  if (supplyId && !existing) {
    showToast(t('errors.supplyMissing'), 'danger');
    return;
  }
  openModal(formModal({
    form: 'supply',
    eyebrow: t('inventory.eyebrow'),
    title: existing ? t('inventory.form.editTitle') : t('inventory.form.newTitle'),
    subtitle: t('inventory.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('inventory.form.name'))}</span>
          <input name="name" type="text" value="${esc(existing?.name || '')}" maxlength="80" required autocomplete="off" placeholder="${esc(t('inventory.form.namePlaceholder'))}">
        </label>
        <label class="field">
          <span>${esc(t('inventory.form.category'))}</span>
          <select name="category">
            ${SUPPLY_CATEGORIES.map((key) => `<option value="${key}" ${(existing?.category || 'fertilizer') === key ? 'selected' : ''}>${esc(t(`inventory.categories.${key}`))}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('inventory.form.quantity'))}</span>
          <input name="quantity" type="number" value="${esc(existing?.quantity ?? '')}" min="0" step="0.01" required>
        </label>
        <label class="field">
          <span>${esc(t('inventory.form.unit'))}</span>
          <select name="unit">
            ${SUPPLY_UNITS.map((unit) => `<option value="${unit}" ${(existing?.unit || 'kg') === unit ? 'selected' : ''}>${esc(t(`inventory.units.${unit}`))}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('inventory.form.minStock'))}</span>
          <input name="minStock" type="number" value="${esc(existing?.minStock ?? 0)}" min="0" step="0.01" required>
          <small class="hint">${esc(t('inventory.form.minStockHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('inventory.form.unitCost'))}</span>
          <input name="unitCost" type="number" value="${esc(existing?.unitCost ?? '')}" min="0" step="0.01">
          <small class="hint">${esc(t('inventory.form.unitCostHint'))}</small>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('inventory.form.provider'))}</span>
          <input name="provider" type="text" value="${esc(existing?.provider || '')}" maxlength="80" autocomplete="off">
        </label>
        <label class="field">
          <span>${esc(t('inventory.form.expiryDate'))}</span>
          <input name="expiryDate" type="date" value="${esc(existing?.expiryDate || '')}">
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2">${esc(existing?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('inventory.form.save'),
  }));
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
    eyebrow: t('cost.form.eyebrow'),
    title: existing ? t('costs.costEdit') : t('costs.newCost'),
    subtitle: t('cost.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <input type="hidden" name="season" value="${esc(season)}">
      <label class="field">
        <span>${esc(t('ui.label.description'))}</span>
        <input id="cf-description" type="text" name="description" value="${esc(description)}" maxlength="120" placeholder="${esc(t('cost.descriptionPlaceholder'))}" required autocomplete="off">
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input id="cf-date" type="date" name="date" value="${esc(date)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.category'))}</span>
          <select id="cf-category" name="category" required>
            ${COST_CATEGORIES.map((item) => `<option value="${esc(item.id)}" ${item.id === category ? 'selected' : ''}>${esc(costCategoryLabel(item.id))}</option>`).join('')}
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
            <option value="">${esc(t('cost.unlinked'))}</option>
            ${harvestPlantingOptions(state, state.plantings, plantingId)}
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('cost.notesPlaceholder'))}">${esc(notes)}</textarea>
      </label>
    `,
    submitLabel: existing ? t('forms.saveChanges') : t('cost.save'),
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
    eyebrow: t('batch.eyebrow'),
    title: t('batch.moveTitle'),
    subtitle: t('batch.moveSubtitle', { selected: tn('batch.selectedPlantings', selected.length, { count: selected.length }) }),
    body: `
      <label class="field">
        <span>${esc(t('ui.label.destinationBed'))}</span>
        <select id="bm-bed" name="bedId" required>${bedOptions(state, '')}</select>
      </label>
      <p class="hint">${esc(t('batch.moveHint'))}</p>
    `,
    submitLabel: t('batch.moveSubmit'),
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
    eyebrow: t('batch.eyebrow'),
    title: t('batch.seasonTitle'),
    subtitle: t('batch.seasonSubtitle', { selected: tn('batch.selectedPlantings', selected.length, { count: selected.length }) }),
    body: `
      <label class="field">
        <span>${esc(t('ui.label.targetSeason'))}</span>
        <input id="bs-season" type="number" name="season" value="${target}" min="1900" max="2200" step="1" required>
      </label>
      <p class="hint">${esc(t('batch.seasonHint'))}</p>
    `,
    submitLabel: t('batch.seasonSubmit'),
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
    eyebrow: t('batch.eyebrow'),
    title: t('batch.shiftTitle'),
    subtitle: t('batch.shiftSubtitle', { selected: tn('batch.selectedPlantings', selected.length, { count: selected.length }) }),
    body: `
      <label class="field">
        <span>${esc(t('ui.label.shiftDays'))}</span>
        <input id="bd-days" type="number" name="days" value="7" min="-3650" max="3650" step="1" required>
      </label>
      <p class="hint">${esc(t('batch.shiftHint'))}</p>
    `,
    submitLabel: t('batch.shiftSubmit'),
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
    eyebrow: t('ui.label.season'),
    title: t('batch.duplicateTitle'),
    subtitle: tn('batch.duplicateSubtitle', count, { count, season: sourceSeason }),
    body: `
      <label class="field">
        <span>${esc(t('ui.label.targetSeason'))}</span>
        <input id="ds-season" type="number" name="toSeason" value="${target}" min="1900" max="2200" step="1" required>
      </label>
      <p class="hint">${esc(t('batch.duplicateHint'))}</p>
    `,
    submitLabel: t('batch.duplicateSubmit'),
  }));
}

function openTaskModal(prefillDate = todayISO(), taskId = null, prefillFruitId = null) {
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
  const fruitId = existing?.fruitId || (prefillFruitId && (state.fruitTrees || []).some((fruit) => fruit.id === prefillFruitId) ? prefillFruitId : '');
  openModal(formModal({
    form: 'task',
    eyebrow: t('tasks.title'),
    title: isEdit ? t('task.form.editTitle') : t('tasks.new'),
    subtitle: isEdit ? t('task.form.editSubtitle') : t('task.form.newSubtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(existing?.id || '')}">
      <label class="field">
        <span>${esc(t('ui.label.taskTitle'))}</span>
        <input name="title" type="text" maxlength="80" required autocomplete="off" placeholder="${esc(t('task.form.titlePlaceholder'))}" value="${esc(existing?.title || '')}">
      </label>
      <label class="field">
        <span>${esc(t('task.form.fruit'))}</span>
        <select name="fruitId">
          <option value="">${esc(t('task.form.fruitNone'))}</option>
          ${fruitOptionRows(state, fruitId)}
        </select>
        <small class="hint">${esc(t('task.form.fruitHint'))}</small>
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.date'))}</span>
          <input name="dueDate" type="date" value="${esc(dueDate)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.repeat'))}</span>
          <select id="tf-recurrence" name="recurrence">
            ${TASK_RECURRENCES.map((item) => `<option value="${item.id}" ${item.id === recurrence ? 'selected' : ''}>${esc(t(`tasks.recurrence.${item.id}`))}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field" id="tf-until-field">
        <span>${esc(t('ui.label.repeatUntil'))}</span>
        <input id="tf-until" name="repeatUntil" type="date" value="${esc(repeatUntil)}">
        <small class="hint">${esc(t('task.form.repeatHint'))}</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('task.form.notesPlaceholder'))}">${esc(existing?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: isEdit ? t('forms.saveChanges') : t('tasks.new'),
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
    eyebrow: t('seedStock.eyebrow'),
    title: isEdit ? t('seedStock.editTitle') : t('seeds.addSeed'),
    subtitle: t('seedStock.subtitle'),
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
          <input name="label" type="text" maxlength="60" value="${esc(existing?.label || '')}" placeholder="${esc(t('seedStock.labelPlaceholder'))}">
        </label>
        <label class="field">
          <span>${esc(t('ui.label.quantity'))}</span>
          <input name="quantity" type="number" min="0.01" step="0.01" value="${esc(existing?.quantity ?? 1)}" required>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.unit'))}</span>
          <select name="unit">
            ${SEED_STOCK_UNITS.map((unit) => `<option value="${unit.id}" ${unit.id === (existing?.unit || 'g') ? 'selected' : ''}>${esc(t(`seeds.unit.${unit.id}`))}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.supplier'))}</span>
          <input name="provider" type="text" maxlength="60" value="${esc(existing?.provider || '')}" placeholder="${esc(t('forms.optional'))}">
        </label>
        <label class="field">
          <span>${esc(t('ui.label.expires'))}</span>
          <input name="expiresOn" type="date" value="${esc(existing?.expiresOn || '')}">
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.notes'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('task.form.notesPlaceholder'))}">${esc(existing?.notes || '')}</textarea>
      </label>
    `,
    submitLabel: isEdit ? t('forms.saveChanges') : t('seeds.addSeed'),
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
    eyebrow: t('nursery.form.eyebrow'),
    title: isEdit ? t('nursery.form.editTitle') : t('seeds.registerNursery'),
    subtitle: t('nursery.form.subtitle'),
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
          <small class="hint">${esc(t('nursery.form.transplantDateHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.notes'))}</span>
          <textarea name="notes" rows="2" placeholder="${esc(t('nursery.form.notesPlaceholder'))}">${esc(notes)}</textarea>
        </label>
      </div>
    `,
    submitLabel: isEdit ? t('forms.saveChanges') : t('seeds.registerNursery'),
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
    preview.textContent = `${tc('seeds.tray', trays)} × ${t('catalog.crop.cells', { count: cells })} = ${t('catalog.crop.cells', { count: trays * cells })}.`
      + `${expected ? t('nursery.form.expectedTransplant', { date: formatDate(expected, { year: true }) }) : ''}`
      + t('nursery.form.suggestedSeeds', { count: suggestedSeeds() });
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
    eyebrow: t('itineraries.eyebrow'),
    title: isEdit ? t('itineraries.edit') : t('itineraries.new'),
    subtitle: t('itinerary.form.subtitle'),
    body: `
      <input type="hidden" name="id" value="${esc(isEdit ? existing.id : '')}">
      <label class="field">
        <span>${esc(t('ui.label.itineraryName'))}</span>
        <input id="itf-name" name="name" type="text" maxlength="80" required autocomplete="off" value="${esc(existing?.name || '')}" placeholder="${esc(t('itinerary.form.namePlaceholder'))}">
      </label>
      <label class="field">
        <span>${esc(t('ui.label.descriptionOptional'))}</span>
        <textarea name="description" rows="2" placeholder="${esc(t('itinerary.form.descriptionPlaceholder'))}">${esc(existing?.description || '')}</textarea>
      </label>
    `,
    submitLabel: isEdit ? t('forms.saveChanges') : t('itinerary.form.create'),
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
    eyebrow: t('itineraries.card.eyebrow'),
    title: isEdit ? t('itineraryTask.titleEdit') : t('itineraryTask.titleAdd'),
    subtitle: t('itineraryTask.subtitle', { name: itinerary.name }),
    body: `
      <input type="hidden" name="id" value="${esc(isEdit ? existing.id : '')}">
      <input type="hidden" name="itineraryId" value="${esc(itinerary.id)}">
      <label class="field">
        <span>${esc(t('ui.label.taskTitle'))}</span>
        <input name="title" type="text" list="itinerary-task-titles" maxlength="80" required autocomplete="off" value="${esc(existing?.title || '')}" placeholder="${esc(t('itineraryTask.placeholder'))}">
        <datalist id="itinerary-task-titles">
          <option value="${esc(t('itineraryTask.suggestion.water'))}"></option>
          <option value="${esc(t('itineraryTask.suggestion.weed'))}"></option>
          <option value="${esc(t('itineraryTask.suggestion.mulch'))}"></option>
          <option value="${esc(t('itineraryTask.suggestion.stake'))}"></option>
          <option value="${esc(t('itineraryTask.suggestion.prune'))}"></option>
          <option value="${esc(t('itineraryTask.suggestion.fertilize'))}"></option>
          <option value="${esc(t('itineraryTask.suggestion.pests'))}"></option>
          <option value="${esc(t('itineraryTask.suggestion.hoeing'))}"></option>
        </datalist>
      </label>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('ui.label.plantingMilestone'))}</span>
          <select name="anchor" required>
            ${ITINERARY_ANCHORS.map((anchor) => `<option value="${esc(anchor.id)}" ${anchor.id === (existing?.anchor || 'planting') ? 'selected' : ''}>${esc(t(`itineraries.anchor.${anchor.id}`))}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('ui.label.milestoneRelation'))}</span>
          <select name="direction">
            <option value="after" ${direction === 'after' ? 'selected' : ''}>${esc(t('itineraryTask.directionAfter'))}</option>
            <option value="before" ${direction === 'before' ? 'selected' : ''}>${esc(t('itineraryTask.directionBefore'))}</option>
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('ui.label.daysDifference'))}</span>
        <input name="days" type="number" min="0" max="365" step="1" value="${esc(days)}" required>
        <small class="hint">${esc(t('itineraryTask.daysHint'))}</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.notesOptional'))}</span>
        <textarea name="notes" rows="2" placeholder="${esc(t('itineraryTask.notesPlaceholder'))}">${esc(existing?.notes || '')}</textarea>
      </label>
      <p class="hint">${esc(t('itineraryTask.omitHint'))}</p>
    `,
    submitLabel: isEdit ? t('itineraryTask.save') : t('itineraryTask.titleAdd'),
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
      ${modalHead(t('itineraries.card.eyebrow'), itinerary.name, `${t('ui.label.season')} ${season}`)}
      <div class="modal-body">
        <p class="muted">${esc(t('itineraryApply.empty', { season }))}</p>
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
    eyebrow: t('itineraries.card.eyebrow'),
    title: t('itineraryApply.title', { name: itinerary.name }),
    subtitle: t('itineraryApply.subtitle', { season }),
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
                <strong>${cropIconContent(crop, 16)} ${esc(crop?.name || t('itineraryApply.plantingFallback'))}${variety ? ` · ${esc(variety.name)}` : ''}</strong>
                <small>${esc(bed?.name || t('itineraryApply.noBed'))} · ${esc(t('itineraryApply.sowingDate', { date: formatDate(planting.sowDate, { year: true }) }))}</small>
              </span>
            </label>
          `;
        }).join('')}
      </div>
      <p class="hint">${esc(t('itineraryApply.hint'))}</p>
    `,
    submitLabel: t('itineraryApply.save'),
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
      return options ? `<optgroup label="${esc(t('ui.label.season'))} ${esc(season)}">${options}</optgroup>` : '';
    })
    .join('');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(t('notes.form.readPhotoFailed')));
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
    img.onerror = () => reject(new Error(t('notes.form.interpretPhotoFailed')));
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

function openNoteModal(noteId = null, prefillFruitId = null) {
  const state = getState();
  const existing = noteId ? (state.notes || []).find((note) => note.id === noteId) : null;
  if (noteId && !existing) {
    showToast(t('toast.auto19'), 'danger');
    return;
  }
  const isEdit = Boolean(existing);
  const photo = existing?.photo || '';
  const wantedFruitId = existing?.fruitId || prefillFruitId || '';
  const fruitId = wantedFruitId && (state.fruitTrees || []).some((fruit) => fruit.id === wantedFruitId)
    ? wantedFruitId
    : '';
  openModal(formModal({
    form: 'note',
    eyebrow: t('notes.title'),
    title: isEdit ? t('notes.edit') : t('notes.new'),
    subtitle: t('notes.form.subtitle'),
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
            <option value="">${esc(t('notes.general'))}</option>
            ${notePlantingOptions(state, existing?.plantingId || '')}
          </select>
        </label>
      </div>
      <div class="form-grid form-grid-2">
        <label class="field">
          <span>${esc(t('notes.form.bedLink'))}</span>
          <select name="bedId">
            <option value="">${esc(t('notes.form.noBedLink'))}</option>
            ${state.beds.map((bed) => {
              const parcelName = state.parcels.find((parcel) => parcel.id === bed.parcelId)?.name || '';
              return `<option value="${esc(bed.id)}" ${existing?.bedId === bed.id ? 'selected' : ''}>${esc(bed.name)}${parcelName ? ` · ${esc(parcelName)}` : ''}</option>`;
            }).join('')}
          </select>
        </label>
        <label class="field">
          <span>${esc(t('notes.form.taskLink'))}</span>
          <select name="taskId">
            <option value="">${esc(t('notes.form.noTaskLink'))}</option>
            ${allTasks(state, state.settings.season).map((task) => `<option value="${esc(task.id)}" ${existing?.taskId === task.id ? 'selected' : ''}>${esc(task.title)} · ${esc(formatDate(task.dueDate))}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field">
        <span>${esc(t('notes.form.fruit'))}</span>
        <select name="fruitId">
          <option value="">${esc(t('notes.form.fruitNone'))}</option>
          ${fruitOptionRows(state, fruitId)}
        </select>
        <small class="hint">${esc(t('notes.form.fruitHint'))}</small>
      </label>
      <label class="field">
        <span>${esc(t('ui.label.title'))}</span>
        <input name="title" type="text" maxlength="100" required autocomplete="off" value="${esc(existing?.title || '')}" placeholder="${esc(t('notes.form.titlePlaceholder'))}">
      </label>
      <label class="field">
        <span>${esc(t('ui.label.text'))}</span>
        <textarea name="text" rows="3" maxlength="4000" placeholder="${esc(t('notes.form.textPlaceholder'))}">${esc(existing?.text || '')}</textarea>
      </label>
      <div class="note-photo-field">
        <span class="field-label">${esc(t('notes.form.photoOptional'))}</span>
        <input id="note-photo-file" type="file" accept="image/*">
        <small class="hint">${esc(t('notes.form.photoHint', { size: NOTE_PHOTO_MAX_SIDE }))}</small>
        <input type="hidden" name="photo" value="${esc(photo)}">
        <div id="note-photo-preview" class="note-photo-preview">${photo ? `<img src="${esc(photo)}" alt="${esc(t('notes.form.photoAlt'))}">` : `<span class="hint">${esc(t('notes.form.noPhoto'))}</span>`}</div>
        <button type="button" class="btn btn-sm btn-soft" id="note-photo-clear" ${photo ? '' : 'hidden'}>${esc(t('notes.form.removePhoto'))}</button>
        <p class="hint" id="note-photo-status"></p>
      </div>
    `,
    submitLabel: isEdit ? t('forms.saveChanges') : t('notes.form.save'),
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
      preview.innerHTML = `<img src="${esc(value)}" alt="${esc(t('notes.form.photoAlt'))}">`;
      clearButton.hidden = false;
    } else {
      preview.innerHTML = `<span class="hint">${esc(t('notes.form.noPhoto'))}</span>`;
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
    status.textContent = t('notes.form.photoPreparing');
    submit.disabled = true;
    try {
      const compressed = await compressNotePhoto(file);
      if (serial !== photoSerial || !form.isConnected) return;
      hiddenPhoto.value = compressed;
      renderPreview(compressed);
      status.textContent = t('notes.form.photoReady', { kilobytes: Math.round(compressed.length / 1024) });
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
  const bed = note.bedId ? state.beds.find((item) => item.id === note.bedId) : null;
  const task = note.taskId ? allTasks(state, state.settings.season).find((item) => item.id === note.taskId) : null;
  const fruit = note.fruitId ? (state.fruitTrees || []).find((item) => item.id === note.fruitId) : null;
  const label = [
    planting ? plantingLabel(state, planting) : '',
    bed ? bed.name : '',
    task?.title || note.taskLabel || '',
    fruit ? t('fruits.linkedName', { name: fruitLabel(fruit) }) : '',
  ].filter(Boolean).join(' · ');
  openModal(`
    ${modalHead(t('notes.title'), note.title, `${formatDate(note.date, { year: true })}${label ? ` · ${label}` : ''}`)}
    <div class="modal-body">
      <div class="note-photo-full">
        <img src="${esc(note.photo)}" alt="${esc(t('notes.photoAlt', { title: note.title }))}">
      </div>
      ${note.text ? `<p class="note-photo-caption">${esc(note.text)}</p>` : ''}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-soft" data-action="edit-note" data-id="${esc(note.id)}">${icon('edit', 16)} ${esc(t('notes.edit'))}</button>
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
              <div class="day-event-title">${esc(event.title)}${event.done ? esc(t('day.doneSuffix')) : ''}</div>
              <div class="day-event-meta">${esc(t('day.itinerary'))} · ${esc(event.itineraryName || t('day.personalTask'))}${event.bedName ? ` · ${esc(event.bedName)}` : ''}</div>
            </div>
            <button type="button" class="btn btn-sm btn-soft" data-action="edit-planting" data-id="${esc(event.plantingId)}">${esc(t('day.edit'))}</button>
          </li>
        `;
      }
      return `
        <li class="day-event type-tarea">
          <span class="day-event-icon">${icon('checkSquare', 16)}</span>
          <div class="day-event-body">
            <div class="day-event-title">${esc(event.title)}</div>
            <div class="day-event-meta">${esc(t('day.manualTask'))}${event.done ? esc(t('day.doneSuffix')) : ''}</div>
          </div>
        </li>
      `;
    }
    return `
      <li class="day-event type-${event.type}">
        <span class="day-event-icon">${cropIconContent(getCrop(state, event.cropId), 16)}</span>
        <div class="day-event-body">
          <div class="day-event-title">${esc(event.label)} · ${esc(event.cropName || t('day.cropFallback'))}${event.varietyName ? ` <span class="muted">(${esc(event.varietyName)})</span>` : ''}</div>
          <div class="day-event-meta">${esc(event.bedName || t('day.noBed'))}</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-action="edit-planting" data-id="${esc(event.plantingId)}">${esc(t('day.edit'))}</button>
      </li>
    `;
  }).join('');
  const harvestItems = harvests.map((planting) => {
    const crop = getCrop(state, planting.cropId);
    return `
      <li class="day-harvest-item">
        <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 28)}</span>
        <div>
          <div>${esc(crop?.name || t('day.cropFallback'))}</div>
          <div class="muted small">${esc(getBed(state, planting.bedId)?.name || t('day.noBed'))}</div>
        </div>
      </li>
    `;
  }).join('');
  openModal(`
    ${modalHead(t('calendar.title'), formatLongDate(date), t('day.subtitle', { season: state.settings.season, events: `${events.length} ${tn('calendar.events', events.length)}`, harvests: harvests.length ? t('day.inHarvest', { count: harvests.length }) : '' }))}
    <div class="modal-body">
      ${events.length === 0 && harvests.length === 0 ? `<p class="muted">${esc(t('day.empty'))}</p>` : ''}
      ${eventItems ? `<ul class="day-event-list">${eventItems}</ul>` : ''}
      ${harvests.length ? `<h4 class="day-subtitle">${esc(t('day.harvestSection'))}</h4><ul class="day-harvest-list">${harvestItems}</ul>` : ''}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-soft" data-action="new-task-day" data-date="${esc(date)}">${icon('plus', 15)} ${esc(t('day.addTask'))}</button>
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button>
    </div>
  `);
}

function openKeyboardHelp() {
  openModal(`
    ${modalHead(t('keyboardHelp.eyebrow'), t('keyboardHelp.title'), t('keyboardHelp.subtitle'))}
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
        <li><kbd>Tab</kbd> / <kbd>${esc(t('keyboardHelp.shift'))}</kbd> + <kbd>Tab</kbd><span>${esc(t('ui.label.moveDialog'))}</span></li>
        <li><kbd>Esc</kbd><span>${esc(t('ui.label.closeDialogMenu'))}</span></li>
      </ul>
      <p class="hint">${esc(t('keyboardHelp.focusHint'))}</p>
    </div>
    <div class="modal-foot"><button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.close'))}</button></div>
  `);
}

function openInstallHelp() {
  const canInstall = Boolean(installPrompt) && !ui.installed;
  openModal(`
    ${modalHead(t('installHelp.eyebrow'), t('installHelp.title'), t('installHelp.subtitle'))}
    <div class="modal-body">
      ${canInstall ? `<button type="button" class="btn btn-primary" data-action="install-app">${icon('install', 16)} ${esc(t('installHelp.now'))}</button>` : ''}
      <div class="install-help-grid">
        <div>
          <h4>${esc(t('installHelp.desktopTitle'))}</h4>
          <p>${esc(t('installHelp.desktopText'))}</p>
        </div>
        <div>
          <h4>Android</h4>
          <p>${esc(t('installHelp.androidText'))}</p>
        </div>
        <div>
          <h4>iPhone o iPad</h4>
          <p>${esc(t('installHelp.iosText'))}</p>
        </div>
        <div>
          <h4>${esc(t('installHelp.offlineTitle'))}</h4>
          <p>${esc(t('installHelp.offlineText'))}</p>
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
      ${modalHead(t('backups.eyebrow'), t('backups.title'), t('backups.unavailable'))}
      <div class="modal-body"><p class="muted">${esc(t('backups.manualNote'))}</p></div>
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
    ${modalHead(t('backups.eyebrow'), t('backups.title'), t('backups.hint'))}
    <div class="modal-body">
      ${backups.length === 0 ? `<p class="muted">${esc(t('backups.empty'))}</p>` : `
        <ul class="backup-list">
          ${backups.map((backup) => `
            <li class="backup-item">
              <div>
                <strong>${formatDateTime(backup.createdAt)}</strong>
                <span class="table-sub">${formatBytes(backup.size)} · ${esc(backup.reason || t('backups.reasonAuto'))}</span>
              </div>
              <div class="row-actions">
                <button type="button" class="btn btn-soft btn-sm" data-action="restore-backup" data-id="${esc(backup.id)}">${esc(t('backups.restore'))}</button>
                <button type="button" class="icon-btn danger" data-action="delete-backup" data-id="${esc(backup.id)}" title="${esc(t('backups.delete'))}" aria-label="${esc(t('backups.deleteAria', { date: formatDateTime(backup.createdAt) }))}">${icon('trash', 15)}</button>
              </div>
            </li>
          `).join('')}
        </ul>
      `}
    </div>
    <div class="modal-foot">
      ${backups.length > 0 ? `<button type="button" class="btn btn-ghost danger" data-action="clear-backups">${esc(t('backups.clearAll'))}</button>` : ''}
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
    title: t('backups.restoreTitle'),
    message: t('backups.restoreMessage', { date: formatDateTime(record.createdAt) }),
    confirmLabel: t('backups.restoreConfirm'),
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
    title: t('backups.deleteTitle'),
    message: t('backups.deleteMessage', { date: formatDateTime(record.createdAt) }),
    confirmLabel: t('backups.deleteConfirm'),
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
    title: t('backups.clearTitle'),
    message: t('backups.clearMessage'),
    confirmLabel: t('backups.clearConfirm'),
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
    saveSyncConfig({ lastError: error.message || t('toast.cloudSyncFailed') });
    if (!silent) showToast(error.message || t('toast.cloudSyncFailed'), 'danger');
  } finally {
    syncInFlight = false;
  }
}

async function createSurcoCloud() {
  const passphrase = String(document.getElementById('cloud-passphrase')?.value || '');
  if (passphrase.length < 8) {
    showToast(t('errors.cloudPassphrase'), 'danger');
    return;
  }
  const code = generateCloudCode();
  saveSyncConfig({
    provider: 'cloud',
    cloudCode: code,
    cloudUrl: SURCO_CLOUD_URL,
    passphrase,
    userName: String(document.getElementById('cloud-user-name')?.value || '').trim() || t('settings.cloud.thisDevice'),
    auto: Boolean(document.getElementById('cloud-auto')?.checked),
    lastError: '',
  });
  configureAutoSync();
  renderApp();
  showToast(t('toast.cloudCreated'));
  await syncMergeNow({ silent: true });
}

async function joinSurcoCloud() {
  const code = String(document.getElementById('cloud-code')?.value || '').trim().toUpperCase();
  const passphrase = String(document.getElementById('cloud-passphrase')?.value || '');
  if (!/^SURCO-[A-Z0-9]{16}$/.test(code)) {
    showToast(t('errors.cloudCode'), 'danger');
    return;
  }
  if (passphrase.length < 8) {
    showToast(t('errors.cloudPassphrase'), 'danger');
    return;
  }
  try {
    const remote = await cloudState({ cloudCode: code, cloudUrl: SURCO_CLOUD_URL });
    if (!Number(remote.revision)) throw new Error(t('errors.cloudNotFound'));
    saveSyncConfig({
      provider: 'cloud',
      cloudCode: code,
      cloudUrl: SURCO_CLOUD_URL,
      passphrase,
      userName: String(document.getElementById('cloud-user-name')?.value || '').trim() || t('settings.cloud.thisDevice'),
      auto: Boolean(document.getElementById('cloud-auto')?.checked),
      lastError: '',
    });
    configureAutoSync();
    renderApp();
    showToast(t('toast.cloudJoined'));
    await syncMergeNow({ silent: true });
  } catch (error) {
    showToast(error.message || t('toast.cloudJoinFailed'), 'danger');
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

function applySalesBridgeRaw(raw, { silent = false } = {}) {
  try {
    const result = actions.syncHuertoMercadilloBridge(raw);
    // En iPad, Huerto Mercadillo y Surco pueden ser dos PWAs con
    // almacenamiento aislado. Al pegar las ventas guardamos la última copia
    // recibida para que la tarjeta muestre la conexión y sus contadores.
    try {
      localStorage.setItem(HUERTO_MERCADILLO_BRIDGE_KEY, typeof raw === 'string' ? raw : JSON.stringify(raw));
    } catch {
      // La importación ya se ha aplicado aunque el almacenamiento esté lleno.
    }
    const parts = [];
    if (result.imported) parts.push(tn('toast.newLines', result.imported, { count: result.imported }));
    if (result.updated) parts.push(tn('toast.updatedLines', result.updated, { count: result.updated }));
    if (result.removed) parts.push(tn('toast.removedLines', result.removed, { count: result.removed }));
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

function syncSalesBridgeNow({ silent = false } = {}) {
  const bridge = readHuertoMercadilloBridge();
  if (!bridge) {
    if (!silent) showToast(t('toast.auto37'), 'danger');
    return null;
  }
  return applySalesBridgeRaw(bridge.raw, { silent });
}

function importSalesBridgeText(raw) {
  const text = String(raw || '').trim();
  if (!text) {
    showToast(t('toast.clipboardEmpty'), 'danger');
    return null;
  }
  const result = applySalesBridgeRaw(text);
  if (result && modalRoot.classList.contains('is-open')) closeModal();
  return result;
}

function openSalesBridgePasteModal() {
  openModal(`
    ${modalHead(t('sales.local.eyebrow'), t('sales.local.pasteTitle'), t('sales.local.pasteHelp'))}
    <div class="modal-body">
      <label class="field">
        <span>${esc(t('sales.local.pasteLabel'))}</span>
        <textarea id="sales-bridge-paste-text" rows="6" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('sales.local.pastePlaceholder'))}"></textarea>
      </label>
      <p class="hint">${esc(t('sales.local.pastePrivacy'))}</p>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('forms.cancel'))}</button>
      <button type="button" class="btn btn-primary" data-action="sales-bridge-import-text">${esc(t('sales.local.pasteImport'))}</button>
    </div>
  `);
  const area = modalRoot.querySelector('#sales-bridge-paste-text');
  if (!area) return;
  area.addEventListener('paste', (event) => {
    const pasted = event.clipboardData?.getData('text/plain') || event.clipboardData?.getData('text') || '';
    if (pasted.trim()) {
      event.preventDefault();
      area.value = pasted;
      importSalesBridgeText(pasted);
    } else {
      setTimeout(() => {
        if (area.value.trim()) importSalesBridgeText(area.value);
      }, 0);
    }
  });
}

async function pasteSalesBridgeFromClipboard() {
  if (!navigator.clipboard?.readText) {
    openSalesBridgePasteModal();
    return null;
  }
  try {
    const raw = (await navigator.clipboard.readText()).trim();
    if (!raw) {
      openSalesBridgePasteModal();
      return null;
    }
    return applySalesBridgeRaw(raw);
  } catch {
    openSalesBridgePasteModal();
    return null;
  }
}

function listenForHuertoMercadilloOpen() {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(SURCO_CONTROL_CHANNEL);
    channel.addEventListener('message', (event) => {
      const data = event.data || {};
      if (data.type !== 'surco:focus-sales' || data.source !== 'huerto-mercadillo') return;
      const marker = onboardingMarker();
      const hasGarden = hadStoredState() || ['existing', 'empty', 'demo'].includes(marker);
      if (!hasGarden) return;
      channel.postMessage({ type: 'surco:pong', nonce: data.nonce });
      if (ui.route !== 'ventas') {
        ui.route = 'ventas';
        try { history.replaceState(null, '', '#/ventas'); } catch { location.hash = '#/ventas'; }
        renderApp();
      }
      try { window.focus(); } catch { /* Safari puede ignorar el foco de una pestaña en segundo plano. */ }
      setTimeout(() => {
        if (!document.querySelector('.modal') && readHuertoMercadilloBridge()) {
          syncSalesBridgeNow({ silent: true });
        }
      }, 250);
    });
  } catch {
    // BroadcastChannel es opcional; sin él, Huerto Mercadillo abre Surco en la misma pestaña.
  }
}

async function persistStorageNow() {
  await refreshStorageStatus({ request: true, notify: true });
}

function hydrawiseConfigFromState() {
  const state = getState();
  return normalizeHydrawiseConfig(state.settings?.hydrawise, state);
}

function hydrawiseStatusText(zone) {
  if (zone.running) {
    return zone.timeLeftSeconds != null
      ? t('hydrawise.runningLeft', { minutes: formatMinutes(zone.timeLeftSeconds / 60) })
      : t('hydrawise.running');
  }
  if (zone.nextRunAt) return t('hydrawise.next', { date: formatDateTime(zone.nextRunAt) });
  return t('hydrawise.noNext');
}

function renderHydrawiseModal() {
  const state = getState();
  const config = normalizeHydrawiseConfig(state.settings?.hydrawise, state);
  const status = hydrawiseModalState.status;
  const controllers = hydrawiseModalState.controllers;
  const code = hydrawiseModalState.code || config.code || generateHydrawiseCode();
  hydrawiseModalState.code = code;
  const connected = Boolean(config.code && config.controllerId);
  const selectedController = config.controllerId || '';
  const controllerOptions = (controllers || []).map((controller) => `<option value="${esc(controller.id)}" ${String(controller.id) === String(selectedController) ? 'selected' : ''}>${esc(controller.name)}${controller.status ? ` · ${esc(controller.status)}` : ''}</option>`).join('');
  const availableControllers = Array.isArray(status?.controllers) ? status.controllers : [];
  const switchControllerOptions = availableControllers.map((controller) => `<option value="${esc(controller.id)}" ${String(controller.id) === String(config.controllerId) ? 'selected' : ''}>${esc(controller.name)}${controller.status ? ` · ${esc(controller.status)}` : ''}</option>`).join('');
  const parcelOptions = (selected) => [
    `<option value="">${esc(t('hydrawise.noParcel'))}</option>`,
    ...(state.parcels || [])
      .slice()
      .sort((left, right) => String(left.name || '').localeCompare(String(right.name || '')))
      .map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === selected ? 'selected' : ''}>${esc(parcel.name)}</option>`),
  ].join('');
  const zones = Array.isArray(status?.zones) ? status.zones : [];
  const mapping = new Map(config.zones.map((zone) => [zone.relayId, zone]));
  const zoneRows = zones.map((zone) => {
    const map = mapping.get(String(zone.relayId));
    return `<tr>
      <td><strong>${esc(zone.name)}</strong><span class="table-sub">${esc(hydrawiseStatusText(zone))}</span></td>
      <td><select name="parcel:${esc(zone.relayId)}" aria-label="${esc(t('hydrawise.parcel'))}">${parcelOptions(map?.parcelId || '')}</select></td>
      <td><input name="flow:${esc(zone.relayId)}" type="number" min="0" step="1" inputmode="decimal" value="${esc(map?.flowLh ?? '')}" placeholder="${esc(t('hydrawise.flowPlaceholder'))}" aria-label="${esc(t('hydrawise.flow'))}"></td>
    </tr>`;
  }).join('');
  const controller = status?.controller;
  const statusLine = status
    ? `<p class="hint">${esc(`${controller?.name || config.controllerName || ''}${controller?.status ? ` · ${controller.status}` : ''}${status.updatedAt ? ` · ${t('hydrawise.statusUpdated', { date: formatDateTime(status.updatedAt) })}` : ''}`)}</p>`
    : '';
  const statusWarning = status?.error
    ? `<p class="water-need-warning">${esc(t('hydrawise.statusError', { error: status.error }))}</p>`
    : '';
  const lastSync = config.lastSyncAt
    ? t('hydrawise.lastSync', { date: formatDateTime(config.lastSyncAt) })
    : t('hydrawise.never');
  return `${modalHead(t('hydrawise.eyebrow'), t('hydrawise.title'), t('hydrawise.subtitle'))}
    <div class="modal-body">
      ${hydrawiseModalState.error ? `<p class="water-need-warning">${esc(hydrawiseModalState.error)}</p>` : ''}
      <form class="settings-form" data-form="hydrawise-setup" autocomplete="off">
        <p class="settings-text">${esc(t('hydrawise.intro'))}</p>
        <label class="field">
          <span>${esc(t('hydrawise.code'))}</span>
          <input name="code" type="text" value="${esc(code)}" pattern="[A-Za-z0-9_-]{8,80}" maxlength="80" required autocomplete="off" spellcheck="false">
          <small class="hint">${esc(t('hydrawise.codeHint'))}</small>
        </label>
        <label class="field">
          <span>${esc(t('hydrawise.apiKey'))}</span>
          <input name="apiKey" type="password" value="" autocomplete="off" spellcheck="false" placeholder="${esc(t('hydrawise.apiKeyPlaceholder'))}">
          <small class="hint">${esc(t('hydrawise.apiKeyHint'))} <a href="${HYDRAWISE_API_KEY_URL}" target="_blank" rel="noopener">${esc(t('hydrawise.apiKeyLink'))}</a></small>
        </label>
        ${controllers
          ? `<label class="field"><span>${esc(t('hydrawise.controllerSelect'))}</span><select name="controllerId" required>${controllerOptions}</select></label>`
          : ''}
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('check', 16)} ${esc(t('hydrawise.connect'))}</button>
        </div>
      </form>
      ${connected ? `<p class="hint">${esc(t('hydrawise.connectedTo', { controller: config.controllerName || config.controllerId }))}</p>` : ''}
      ${statusLine}
      ${statusWarning}
      ${status ? `<p class="hint">${esc(lastSync)}</p>` : ''}
      ${connected && availableControllers.length > 1 ? `<form class="settings-form" data-form="hydrawise-switch">
        <p class="form-section-title">${esc(t('hydrawise.controllerSwitchTitle'))}</p>
        <p class="hint">${esc(t('hydrawise.controllerSwitchHint'))}</p>
        <label class="field">
          <span>${esc(t('hydrawise.controllerSelect'))}</span>
          <select name="controllerId" required>${switchControllerOptions}</select>
        </label>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button type="submit" class="btn btn-soft">${icon('refresh', 16)} ${esc(t('hydrawise.controllerSwitch'))}</button>
        </div>
      </form>` : ''}
      ${connected && zones.length ? `<p class="form-section-title">${esc(t('hydrawise.zonesTitle'))}</p>
        <p class="hint">${esc(t('hydrawise.zonesHint'))}</p>
        <form class="settings-form" data-form="hydrawise-map">
          <div class="table-wrap">
            <table class="table">
              <thead><tr>
                <th>${esc(t('hydrawise.zone'))}</th>
                <th>${esc(t('hydrawise.parcel'))}</th>
                <th>${esc(t('hydrawise.flow'))}</th>
              </tr></thead>
              <tbody>${zoneRows}</tbody>
            </table>
          </div>
          <p class="form-error" role="alert" hidden></p>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">${icon('check', 16)} ${esc(t('hydrawise.saveMapping'))}</button>
          </div>
        </form>` : ''}
      ${connected && !zones.length ? `<p class="hint">${esc(t('hydrawise.needZones'))}</p>` : ''}
      ${connected ? `<div class="form-actions">
        <button type="button" class="btn btn-soft" data-action="hydrawise-refresh">${icon('refresh', 16)} ${esc(t('hydrawise.refresh'))}</button>
        <button type="button" class="btn btn-primary" data-action="hydrawise-sync">${icon('download', 16)} ${esc(t('hydrawise.sync'))}</button>
      </div>` : ''}
      <p class="hint">${esc(t('hydrawise.baseHelp'))}</p>
    </div>`;
}

async function openHydrawiseModal() {
  const config = hydrawiseConfigFromState();
  hydrawiseModalState.controllers = null;
  hydrawiseModalState.pendingKey = '';
  hydrawiseModalState.code = config.code || hydrawiseModalState.code || generateHydrawiseCode();
  hydrawiseModalState.status = null;
  hydrawiseModalState.error = '';
  if (config.code && config.controllerId) {
    try {
      hydrawiseModalState.status = await fetchHydrawiseStatus(config);
    } catch (error) {
      hydrawiseModalState.error = error.message;
    }
  }
  openModal(renderHydrawiseModal());
}

async function refreshHydrawiseStatus() {
  const config = hydrawiseConfigFromState();
  if (!config.code || !config.controllerId) {
    showToast(t('hydrawise.notConfigured'), 'info');
    return;
  }
  try {
    hydrawiseModalState.status = await fetchHydrawiseStatus(config);
    hydrawiseModalState.error = '';
  } catch (error) {
    hydrawiseModalState.error = error.message;
  }
  openModal(renderHydrawiseModal());
}

async function hydrawiseSetupFromForm(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  const current = hydrawiseConfigFromState();
  const code = String(data.code || '').trim();
  if (!HYDRAWISE_CODE_PATTERN.test(code)) throw new Error(t('hydrawise.invalidCode'));
  const typedKey = String(data.apiKey || '').trim();
  const apiKey = typedKey || hydrawiseModalState.pendingKey || '';
  const controllerId = String(data.controllerId || '').trim();
  if (!apiKey) {
    if (current.code === code && current.controllerId) {
      await refreshHydrawiseStatus();
      return;
    }
    throw new Error(t('hydrawise.needApiKey'));
  }
  const result = await setupHydrawise({ code, apiKey, controllerId });
  hydrawiseModalState.code = code;
  if (result.needsController) {
    hydrawiseModalState.controllers = Array.isArray(result.controllers) ? result.controllers : [];
    hydrawiseModalState.pendingKey = apiKey;
    hydrawiseModalState.status = null;
    hydrawiseModalState.error = '';
    openModal(renderHydrawiseModal());
    return;
  }
  const controller = result.controller || {};
  const next = normalizeHydrawiseConfig({
    ...current,
    code,
    controllerId: String(controller.id || controllerId),
    controllerName: String(controller.name || ''),
    zones: current.controllerId && String(controller.id || '') && current.controllerId !== String(controller.id) ? [] : current.zones,
  });
  actions.updateSettings({ hydrawise: next });
  hydrawiseModalState.controllers = null;
  hydrawiseModalState.pendingKey = '';
  hydrawiseModalState.status = {
    configured: true,
    controller: result.controller || null,
    controllers: Array.isArray(result.controllers) ? result.controllers : [],
    zones: Array.isArray(result.zones) ? result.zones : [],
    updatedAt: result.updatedAt || '',
    error: result.error || '',
    eventCount: 0,
  };
  hydrawiseModalState.error = result.error || '';
  showToast(t('hydrawise.connectedToast'));
  renderApp();
  openModal(renderHydrawiseModal());
}

async function hydrawiseSwitchControllerFromForm(form) {
  const config = hydrawiseConfigFromState();
  if (!config.code || !config.controllerId) throw new Error(t('hydrawise.notConfigured'));
  const controllerId = String(new FormData(form).get('controllerId') || '').trim();
  if (!controllerId) throw new Error(t('hydrawise.invalidController'));
  const result = await switchHydrawiseController({ code: config.code, controllerId });
  const next = normalizeHydrawiseConfig({
    ...config,
    controllerId: String(result.controller?.id || controllerId),
    controllerName: String(result.controller?.name || ''),
    zones: [],
  });
  actions.updateSettings({ hydrawise: next });
  hydrawiseModalState.status = {
    configured: true,
    controller: result.controller || null,
    controllers: Array.isArray(result.controllers) ? result.controllers : [],
    zones: Array.isArray(result.zones) ? result.zones : [],
    updatedAt: result.updatedAt || '',
    error: result.error || '',
    eventCount: 0,
  };
  hydrawiseModalState.error = result.error || '';
  showToast(t('hydrawise.controllerChanged'));
  renderApp();
  openModal(renderHydrawiseModal());
}

function hydrawiseSaveMappingFromForm(form) {
  const config = hydrawiseConfigFromState();
  const status = hydrawiseModalState.status;
  if (!status || !Array.isArray(status.zones) || !status.zones.length) throw new Error(t('hydrawise.needZones'));
  const formData = new FormData(form);
  const zones = [];
  for (const zone of status.zones) {
    const parcelId = String(formData.get(`parcel:${zone.relayId}`) || '');
    if (!parcelId) continue;
    const rawFlow = String(formData.get(`flow:${zone.relayId}`) || '').trim();
    const flowLh = rawFlow === '' ? null : Number(rawFlow);
    if (flowLh !== null && (!Number.isFinite(flowLh) || flowLh < 0)) throw new Error(t('hydrawise.invalidFlow'));
    zones.push({ relayId: zone.relayId, parcelId, flowLh });
  }
  actions.updateSettings({ hydrawise: normalizeHydrawiseConfig({ ...config, zones }) });
  showToast(t('hydrawise.mappingSaved'));
  openModal(renderHydrawiseModal());
}

async function hydrawiseSyncNow() {
  const config = hydrawiseConfigFromState();
  if (!config.code || !config.controllerId) {
    showToast(t('hydrawise.notConfigured'), 'info');
    return;
  }
  try {
    const data = await fetchHydrawiseEvents(config);
    const result = actions.importHydrawiseEvents(data.events || []);
    const next = normalizeHydrawiseConfig({ ...config, lastSyncAt: new Date().toISOString() });
    actions.updateSettings({ hydrawise: next });
    let message = result.added > 0
      ? t('hydrawise.imported', { count: result.added })
      : t('hydrawise.none');
    if (result.skippedUnmapped > 0) message += ` · ${t('hydrawise.unmapped', { count: result.skippedUnmapped })}`;
    showToast(message, result.added > 0 ? 'success' : 'info');
    hydrawiseModalState.error = '';
    if (document.querySelector('.modal')) openModal(renderHydrawiseModal());
  } catch (error) {
    hydrawiseModalState.error = error.message;
    showToast(error.message, 'danger');
    if (document.querySelector('.modal')) openModal(renderHydrawiseModal());
  }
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
  ui.catalog.fruitQuery = '';
  ui.seeds.query = '';
  ui.harvests.query = '';
  ui.harvests.season = today.slice(0, 4);
  ui.fruits = ui.fruits || {};
  ui.fruits.harvestSeason = today.slice(0, 4);
  ui.fruits.historyFruitId = null;
  ui.fruits.historyYear = 'all';
  ui.fruits.historyType = 'all';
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
        title: t('confirm.bedCover.title'),
        message: t('confirm.bedCover.message'),
        confirmLabel: t('confirm.delete'),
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
    case 'catalog-tab':
      ui.catalog.tab = element.dataset.tab === 'fruits' ? 'fruits' : 'crops';
      renderApp();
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
        title: t('confirm.association.title'),
        message: t('confirm.association.message'),
        confirmLabel: t('confirm.delete'),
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
    case 'set-irrigation-tab':
      ui.irrigation.tab = element.dataset.tab === 'design' ? 'design' : 'records';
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
    case 'export-comparison-csv':
      downloadCsv(actions.seasonComparisonCsv());
      showToast(t('toast.analyticsExported'));
      return;
    case 'export-variance-csv':
      downloadCsv(actions.seasonPlanActualCsv(ui.report?.season || state.settings.season));
      showToast(t('toast.analyticsExported'));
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
    case 'batch-duplicate': {
      const ids = [...(ui.plan.selected || [])];
      if (!ids.length) return;
      try {
        const copyIds = actions.duplicatePlantings(ids);
        ui.plan.selected = copyIds;
        ui.plan.selectionMode = true;
        showToast(tn('toast.plantingsDuplicated', copyIds.length, { count: copyIds.length }));
        renderApp();
      } catch (error) {
        showToast(error.message || t('toast.duplicatePlantingsFailed'), 'danger');
      }
      return;
    }
    case 'batch-delete': {
      const ids = [...(ui.plan.selected || [])];
      if (!ids.length) {
        showToast(t('toast.auto12'), 'danger');
        return;
      }
      askConfirm({
        title: t('confirm.batchDelete.title'),
        message: t('confirm.batchDelete.message', { selected: tn('batch.selectedPlantings', ids.length, { count: ids.length }) }),
        confirmLabel: t('confirm.batchDelete.title'),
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
      ui.tasks.view = ['week', 'workload'].includes(element.dataset.view) ? element.dataset.view : 'list';
      if (['week', 'workload'].includes(ui.tasks.view) && ['today', 'overdue', 'week'].includes(ui.tasks.filter)) {
        ui.tasks.filter = 'pending';
      }
      renderApp();
      return;
    case 'add-worker': {
      const input = document.getElementById('workload-worker-name');
      const capacityInput = document.getElementById('workload-worker-capacity');
      try {
        const worker = actions.addWorker(input?.value || '', capacityInput ? Number(capacityInput.value) : 40);
        showToast(t('toast.workerAdded', { name: worker.name }));
        renderApp();
      } catch (error) {
        showToast(error.message || t('toast.workerAddFailed'), 'danger');
      }
      return;
    }
    case 'remove-worker': {
      const worker = (getState().workers || []).find((item) => item.id === element.dataset.id);
      if (!worker) return;
      actions.removeWorker(worker.id);
      showToast(t('toast.workerRemoved', { name: worker.name }));
      renderApp();
      return;
    }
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
        title: t('confirm.seedStock.title'),
        message: t('confirm.seedStock.message', { name: item.label || crop?.name || t('seeds.stock.fallbackSeed') }),
        confirmLabel: t('confirm.seedStock.title'),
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
        title: t('confirm.nursery.title'),
        message: t('confirm.nursery.message', { crop: crop?.name || t('confirm.cropFallback'), date: formatDate(batch.sowDate, { year: true }) }),
        confirmLabel: t('confirm.nursery.title'),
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
        title: t('confirm.harvest.title'),
        message: t('confirm.harvest.message', { crop: crop?.name || t('confirm.cropFallback'), date: formatDate(harvest.date, { year: true }), quantity: formatNumber(harvest.quantity, 2), unit: harvestUnitLabel(harvest.unit) }),
        confirmLabel: t('confirm.harvest.title'),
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
        season: ui.harvests.season === 'all'
          ? 'all'
          : (Number(ui.harvests.season) || Number(todayISO().slice(0, 4))),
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
        title: t('confirm.labor.title'),
        message: t('confirm.labor.message', { description: labor.description, date: formatDate(labor.date, { year: true }), minutes: formatMinutes(labor.minutes) }),
        confirmLabel: t('confirm.labor.title'),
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
    case 'new-supply':
      openSupplyModal();
      return;
    case 'new-irrigation':
      openIrrigationModal(null, element.dataset.fruitId || null);
      return;
    case 'new-scouting':
      openScoutingModal(null, element.dataset.fruitId ? { fruitId: element.dataset.fruitId } : null);
      return;
    case 'open-scouting-guide':
      openScoutingGuideModal(element.dataset.guide || 'aphid');
      return;
    case 'new-scouting-from-guide': {
      const guide = getScoutingGuide(element.dataset.guide);
      if (guide) {
        openScoutingModal(null, {
          name: t(`scouting.guides.${guide.id}.name`),
          type: guide.type,
          symptoms: guide.defaults?.symptoms || [],
          parts: guide.defaults?.parts || [],
        });
      }
      return;
    }
    case 'open-scouting-photos':
      openScoutingPhotoModal(element.dataset.id);
      return;
    case 'new-purchase':
      openPurchaseModal();
      return;
    case 'new-purchase-from-supply': {
      const supply = (state.supplies || []).find((item) => item.id === element.dataset.id);
      if (supply) openPurchaseModal(null, supply);
      return;
    }
    case 'edit-purchase':
      openPurchaseModal(element.dataset.id);
      return;
    case 'delete-purchase': {
      const entry = (state.purchases || []).find((item) => item.id === element.dataset.id);
      if (!entry) return;
      askConfirm({
        title: t('confirm.purchase.title'),
        message: t('confirm.purchase.message', { name: entry.name }),
        confirmLabel: t('confirm.purchase.title'),
        onConfirm: () => {
          actions.deletePurchase(entry.id);
          showToast(t('toast.purchaseDeleted'));
        },
      });
      return;
    }
    case 'edit-scouting':
      openScoutingModal(element.dataset.id);
      return;
    case 'delete-scouting': {
      const entry = (state.scouting || []).find((item) => item.id === element.dataset.id);
      if (!entry) return;
      askConfirm({
        title: t('confirm.scouting.title'),
        message: t('confirm.scouting.message', { name: entry.unidentified || !entry.name ? t('scouting.unidentified') : entry.name, date: formatDate(entry.date, { year: true }) }),
        confirmLabel: t('confirm.scouting.title'),
        onConfirm: () => {
          actions.deleteScouting(entry.id);
          showToast(t('toast.scoutingDeleted'));
        },
      });
      return;
    }
    case 'edit-irrigation':
      openIrrigationModal(element.dataset.id);
      return;
    case 'edit-bed-hydraulic':
      openBedHydraulicModal(element.dataset.id);
      return;
    case 'delete-bed-hydraulic': {
      const bed = state.beds.find((item) => item.id === element.dataset.id);
      if (!bed) return;
      askConfirm({
        title: t('confirm.hydraulic.title'),
        message: t('confirm.hydraulic.message', { name: bed.name || t('map.bedFallback') }),
        confirmLabel: t('confirm.hydraulic.title'),
        onConfirm: () => {
          actions.deleteBedHydraulic(bed.id);
          showToast(t('toast.hydraulicDeleted'));
        },
      });
      return;
    }
    case 'delete-irrigation': {
      const entry = (state.irrigations || []).find((item) => item.id === element.dataset.id);
      if (!entry) return;
      askConfirm({
        title: t('confirm.irrigation.title'),
        message: t('confirm.irrigation.message', { date: formatDate(entry.date, { year: true }) }),
        confirmLabel: t('confirm.irrigation.title'),
        onConfirm: () => {
          actions.deleteIrrigation(entry.id);
          showToast(t('toast.irrigationDeleted'));
        },
      });
      return;
    }
    case 'edit-supply':
      openSupplyModal(element.dataset.id);
      return;
    case 'delete-supply': {
      const supply = (state.supplies || []).find((item) => item.id === element.dataset.id);
      if (!supply) return;
      askConfirm({
        title: t('confirm.supply.title'),
        message: t('confirm.supply.message', { name: supply.name }),
        confirmLabel: t('confirm.supply.title'),
        onConfirm: () => {
          actions.deleteSupply(supply.id);
          showToast(t('toast.supplyDeleted', { name: supply.name }));
        },
      });
      return;
    }
    case 'edit-cost':
      openCostModal(element.dataset.id);
      return;
    case 'delete-cost': {
      const cost = (state.costs || []).find((item) => item.id === element.dataset.id);
      if (!cost) return;
      askConfirm({
        title: t('confirm.cost.title'),
        message: t('confirm.cost.message', { description: cost.description, date: formatDate(cost.date, { year: true }), amount: formatMoney(cost.amount) }),
        confirmLabel: t('confirm.cost.title'),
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
    case 'goto-workload-week':
      if (element.dataset.date) ui.tasks.weekStart = element.dataset.date;
      renderApp();
      return;
    case 'new-planting':
      openPlantingModal();
      return;
    case 'auto-layout-map':
      actions.autoLayoutMap();
      showToast(t('toast.auto49'));
      return;
    case 'set-map-mode':
      saveMapMode(element.dataset.mode);
      if (element.dataset.mode !== 'real') {
        ui.map.bgAdjust = false;
        ui.map.polygonEdit = null;
      }
      renderApp();
      return;
    case 'toggle-map-layers':
      ui.map.layersOpen = !ui.map.layersOpen;
      renderApp();
      return;
    case 'clear-map-filters':
      saveMapFilters({ ...MAP_FILTER_DEFAULTS });
      renderApp();
      return;
    case 'print-map':
      window.print();
      return;
    case 'open-map-plan':
      openMapPlanModal();
      return;
    case 'open-map-outlines':
      openMapOutlinesModal();
      return;
    case 'toggle-bg-adjust':
      ui.map.bgAdjust = !ui.map.bgAdjust;
      if (ui.map.bgAdjust) ui.map.polygonEdit = null;
      renderApp();
      return;
    case 'map-bg-scale': {
      const plan = getState().settings.mapPlan || {};
      const scale = Math.min(4, Math.max(0.25, (Number(plan.bgScale) || 1) + (Number(element.dataset.delta) || 0)));
      actions.updateSettings({ mapPlan: { ...plan, bgScale: scale } });
      renderApp();
      return;
    }
    case 'map-bg-rotate': {
      const plan = getState().settings.mapPlan || {};
      const delta = Number(element.dataset.delta) || 0;
      const rotate = ((((Number(plan.bgRotate) || 0) + delta + 180) % 360) + 360) % 360 - 180;
      actions.updateSettings({ mapPlan: { ...plan, bgRotate: rotate } });
      renderApp();
      return;
    }
    case 'map-bg-reset': {
      const plan = getState().settings.mapPlan || {};
      actions.updateSettings({ mapPlan: { ...plan, bgScale: 1, bgX: 0, bgY: 0, bgRotate: 0 } });
      renderApp();
      return;
    }
    case 'draw-parcel-outline':
      closeModal();
      ui.map.bgAdjust = false;
      ui.map.polygonEdit = { parcelId: element.dataset.id, points: [] };
      ui.map.selection = null;
      renderApp();
      return;
    case 'undo-map-polygon-point':
      if (ui.map.polygonEdit?.points?.length) {
        ui.map.polygonEdit.points.pop();
        renderApp();
      }
      return;
    case 'finish-map-polygon': {
      const editing = ui.map.polygonEdit;
      if (!editing || editing.points.length < 3) return;
      actions.saveParcelPolygon(editing.parcelId, editing.points.map(([x, y]) => ({ x, y })));
      ui.map.polygonEdit = null;
      showToast(t('toast.mapPolygonSaved'));
      renderApp();
      return;
    }
    case 'cancel-map-polygon':
      ui.map.polygonEdit = null;
      renderApp();
      return;
    case 'clear-parcel-outline':
      closeModal();
      actions.saveParcelPolygon(element.dataset.id, []);
      showToast(t('toast.mapPolygonCleared'));
      renderApp();
      return;
    case 'map-close-inspector':
      ui.map.selection = null;
      renderApp();
      return;
    case 'map-select-bed':
      if (state.beds.some((bed) => bed.id === element.dataset.id)) {
        ui.map.selection = { type: 'bed', id: element.dataset.id };
        renderApp();
      }
      return;
    case 'map-select-planting':
      if (state.plantings.some((planting) => planting.id === element.dataset.id)) {
        ui.map.selection = { type: 'planting', id: element.dataset.id };
        renderApp();
      }
      return;
    case 'map-add-planting':
      openPlantingModal(null, { bedId: element.dataset.bedId });
      return;
    case 'map-move-bed':
      openMapMoveBedModal(element.dataset.id);
      return;
    case 'map-move-planting':
      openMapMovePlantingModal(element.dataset.id);
      return;
    case 'map-planting-tasks':
      openMapPlantingTasks(element.dataset.id);
      return;
    case 'edit-planting':
      // En tablet la ficha del mapa es un panel fijo: al abrir la edición se
      // retira para que no quede superpuesta ni vuelva a aparecer al guardar.
      if (ui.route === 'mapa' && ui.map?.selection) {
        ui.map.selection = null;
        renderApp();
      }
      openPlantingModal(element.dataset.id);
      return;
    case 'duplicate-planting':
      if (ui.route === 'mapa' && ui.map?.selection) {
        ui.map.selection = null;
        renderApp();
      }
      openPlantingModal(element.dataset.id, { duplicate: true });
      return;
    case 'succession-planting':
      openSuccessionModal(element.dataset.id);
      return;
    case 'remove-succession': {
      const removed = actions.removeFromSuccession(element.dataset.id);
      if (removed) showToast(t('toast.successionRemoved'));
      renderApp();
      return;
    }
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
        title: t('confirm.planting.title'),
        message: t('confirm.planting.message', { crop: crop?.name || t('confirm.cropFallback'), bed: bed ? t('confirm.inBed', { bed: bed.name }) : '' }),
        confirmLabel: t('confirm.planting.title'),
        onConfirm: () => {
          actions.deletePlanting(planting.id);
          showToast(t('toast.auto50'));
        },
      });
      return;
    }
    case 'set-access-mode': {
      const mode = element.dataset.mode === 'viewer' ? 'viewer' : 'editor';
      actions.setAccessMode(mode);
      showToast(t(mode === 'viewer' ? 'toast.viewerEnabled' : 'toast.editorEnabled'));
      renderApp();
      return;
    }
    case 'new-task':
      openTaskModal(todayISO(), null, element.dataset.fruitId || null);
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
        title: t('confirm.task.title'),
        message: t('confirm.task.message', { title: task.title }),
        confirmLabel: t('confirm.task.title'),
        onConfirm: () => {
          actions.deleteManualTask(task.id);
          showToast(t('toast.auto53'));
        },
      });
      return;
    }
    case 'new-note':
      openNoteModal(null, element.dataset.fruitId || null);
      return;
    case 'edit-note':
      openNoteModal(element.dataset.id);
      return;
    case 'delete-note': {
      const note = (state.notes || []).find((item) => item.id === element.dataset.id);
      if (!note) return;
      askConfirm({
        title: t('confirm.note.title'),
        message: t('confirm.note.message', { title: note.title, photo: note.photo ? t('confirm.note.photoSuffix') : '' }),
        confirmLabel: t('confirm.note.title'),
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
        title: t('confirm.itinerary.title'),
        message: t('confirm.itinerary.message', { name: itinerary.name }),
        confirmLabel: t('confirm.itinerary.title'),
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
        title: t('confirm.itineraryTask.title'),
        message: t('confirm.itineraryTask.message', { title: task.title, name: itinerary.name }),
        confirmLabel: t('confirm.task.title'),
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
    case 'new-structure':
      openStructureModal(null, element.dataset.parcelId);
      return;
    case 'new-fruit':
      openFruitModal(null, element.dataset.parcelId || null);
      return;
    case 'edit-fruit':
      openFruitModal(element.dataset.id);
      return;
    case 'open-fruit-history':
      openFruitHistoryModal(element.dataset.fruitId || null);
      return;
    case 'export-fruit-history': {
      try {
        downloadCsv(actions.fruitHistoryCsv(element.dataset.fruitId || ui.fruits.historyFruitId, {
          year: ui.fruits.historyYear === 'all' ? null : ui.fruits.historyYear,
          type: ui.fruits.historyType || 'all',
        }));
        showToast(t('toast.fruitHistoryExported'));
      } catch (error) {
        showToast(error.message || t('errors.fruitHistoryEmpty'), 'danger');
      }
      return;
    }
    case 'new-fruit-harvest':
      openFruitHarvestModal(null, element.dataset.fruitId || null);
      return;
    case 'edit-fruit-harvest':
      openFruitHarvestModal(element.dataset.id);
      return;
    case 'delete-fruit-harvest': {
      const harvest = (state.fruitHarvests || []).find((item) => item.id === element.dataset.id);
      if (!harvest) return;
      const fruit = (state.fruitTrees || []).find((item) => item.id === harvest.fruitId);
      askConfirm({
        title: t('confirm.fruitHarvest.title'),
        message: t('confirm.fruitHarvest.message', {
          name: fruit ? fruitLabel(fruit) : t('fruits.fallback'),
          date: formatDate(harvest.date, { year: true }),
        }),
        confirmLabel: t('confirm.delete'),
        onConfirm: () => {
          actions.deleteFruitHarvest(harvest.id);
          showToast(t('toast.fruitHarvestDeleted'));
        },
      });
      return;
    }
    case 'delete-fruit': {
      const fruit = (state.fruitTrees || []).find((item) => item.id === element.dataset.id);
      if (!fruit) return;
      const title = fruitLabel(fruit);
      askConfirm({
        title: t('confirm.fruit.title'),
        message: t('confirm.fruit.message', { name: title }),
        confirmLabel: t('confirm.delete'),
        onConfirm: () => {
          actions.deleteFruitTree(fruit.id);
          showToast(t('toast.fruitDeleted', { name: title }));
        },
      });
      return;
    }
    case 'open-fruit-profile':
      openFruitProfileModal(element.dataset.speciesId);
      return;
    case 'open-fruits-map':
      saveMapMode('fruits');
      ui.map.selection = null;
      if (location.hash === '#/mapa') renderApp();
      else location.hash = '#/mapa';
      return;
    case 'edit-structure':
      openStructureModal(element.dataset.id);
      return;
    case 'delete-structure': {
      const structure = (state.structures || []).find((item) => item.id === element.dataset.id);
      if (!structure) return;
      const count = state.beds.filter((bed) => bed.structureId === structure.id).length;
      askConfirm({
        title: t('confirm.structure.title'),
        message: t('confirm.structure.message', { name: structure.name, count }),
        confirmLabel: t('confirm.structure.title'),
        onConfirm: () => {
          actions.deleteStructure(structure.id);
          showToast(t('toast.structureDeleted', { name: structure.name, count }));
        },
      });
      return;
    }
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
        title: t('confirm.parcel.title'),
        message: t('confirm.parcel.message', { name: parcel.name }),
        confirmLabel: t('confirm.parcel.title'),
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
        title: t('confirm.bed.title'),
        message: t('confirm.bed.message', { name: bed.name }),
        confirmLabel: t('confirm.bed.title'),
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
        title: t('confirm.crop.title'),
        message: t('confirm.crop.message', { name: crop.name }),
        confirmLabel: t('confirm.crop.title'),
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
      askConfirm({
        title: t('confirm.variety.title'),
        message: t('confirm.variety.message', { name: variety.name }),
        confirmLabel: t('confirm.variety.title'),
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
        title: t('confirm.clearSales.title'),
        message: t('confirm.clearSales.message'),
        confirmLabel: t('confirm.clearSales.title'),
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
    case 'hydrawise-open':
      openHydrawiseModal().catch((error) => showToast(error.message, 'danger'));
      return;
    case 'hydrawise-refresh':
      refreshHydrawiseStatus();
      return;
    case 'hydrawise-sync':
      hydrawiseSyncNow();
      return;
    case 'sales-bridge-paste':
      pasteSalesBridgeFromClipboard();
      return;
    case 'sales-bridge-import-text': {
      const area = document.getElementById('sales-bridge-paste-text');
      importSalesBridgeText(area?.value || '');
      return;
    }
    case 'clear-backups':
      clearBackupsNow();
      return;
    case 'persist-storage':
      persistStorageNow();
      return;
    case 'sync-merge':
      syncMergeNow();
      return;
    case 'cloud-create':
      createSurcoCloud();
      return;
    case 'cloud-join':
      joinSurcoCloud();
      return;
    case 'climate-refresh':
      refreshClimateNow();
      return;
    case 'sync-upload':
      syncUploadNow();
      return;
    case 'sync-download':
      askConfirm({
        title: t('confirm.downloadBackup.title'),
        message: t('confirm.downloadBackup.message'),
        confirmLabel: t('confirm.downloadBackup.label'),
        onConfirm: () => {
          syncDownloadNow();
        },
      });
      return;
    case 'sync-clear':
      askConfirm({
        title: t('confirm.clearSync.title'),
        message: t('confirm.clearSync.message'),
        confirmLabel: t('confirm.clearSync.label'),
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
        title: t('confirm.restoreDemo.title'),
        message: t('confirm.restoreDemo.message'),
        confirmLabel: t('confirm.restoreDemo.label'),
        onConfirm: () => {
          resetFilters();
          actions.restoreDemo();
          showToast(t('toast.auto65'));
        },
      });
      return;
    case 'clear-plan':
      askConfirm({
        title: t('confirm.clearPlan.title'),
        message: t('confirm.clearPlan.message'),
        confirmLabel: t('confirm.clearPlan.label'),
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
  if (type === 'harvest') data.harvestBedIds = formData.getAll('harvestBedIds').map(String);
  try {
    if (type === 'map-plan') {
      saveMapPlanForm(form).catch((error) => formError(form, error.message));
      return;
    }
    if (type === 'map-move-bed') {
      const current = getState();
      const bed = current.beds.find((item) => item.id === data.id);
      const parcel = current.parcels.find((item) => item.id === data.parcelId);
      if (!bed) throw new Error(t('map.inspector.bedKicker'));
      if (!parcel) throw new Error(t('map.move.noParcels'));
      closeModal();
      moveBedWithUndo(bed.id, parcel.id);
      return;
    }
    if (type === 'map-move-planting') {
      const current = getState();
      const planting = current.plantings.find((item) => item.id === data.id);
      const bed = current.beds.find((item) => item.id === data.bedId);
      if (!planting) throw new Error(t('map.inspector.plantingKicker'));
      if (!bed) throw new Error(t('map.move.noBeds'));
      closeModal();
      movePlantingWithUndo(planting.id, bed.id, bed.name || t('map.bedFallback'));
      return;
    }
    if (type === 'hydrawise-setup') {
      hydrawiseSetupFromForm(form).catch((error) => formError(form, error.message));
      return;
    }
    if (type === 'hydrawise-switch') {
      hydrawiseSwitchControllerFromForm(form).catch((error) => formError(form, error.message));
      return;
    }
    if (type === 'hydrawise-map') {
      hydrawiseSaveMappingFromForm(form);
      return;
    }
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
      provider: 'webdav',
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
    if (type === 'purchase') {
      actions.savePurchase({
        name: data.name,
        category: data.category,
        quantity: toNum(data.quantity),
        unit: data.unit,
        supplier: data.supplier,
        estimatedPrice: toNum(data.estimatedPrice),
        priority: data.priority,
        status: data.status,
        neededBy: data.neededBy,
        notes: data.notes,
      }, data.id || null);
      showToast(t(data.id ? 'toast.purchaseUpdated' : 'toast.purchaseAdded', { name: data.name }));
      closeModal();
      return;
    }
    if (type === 'scouting') {
      data.symptoms = formData.getAll('symptoms').map(String);
      data.parts = formData.getAll('parts').map(String);
      data.photos = formData.getAll('photos').map(String);
      actions.saveScouting({
        date: data.date,
        parcelId: data.parcelId,
        bedId: data.bedId || null,
        plantingId: data.plantingId || null,
        fruitId: data.fruitId || null,
        type: data.type,
        name: data.name,
        unidentified: data.unidentified === '1',
        severity: data.severity,
        status: data.status,
        symptoms: data.symptoms,
        parts: data.parts,
        nextReview: data.nextReview || '',
        photos: data.photos,
        notes: data.notes,
      }, data.id || null);
      showToast(t(data.id ? 'toast.scoutingUpdated' : 'toast.scoutingAdded', { name: data.name || t('scouting.unidentified') }));
      closeModal();
      return;
    }
    if (type === 'hydraulic') {
      if (!data.id) throw new Error(t('errors.bedRequired'));
      const rows = [...form.querySelectorAll('.hydraulic-line-edit-row')];
      if (!rows.length) throw new Error(t('errors.hydraulicLinesRequired'));
      const lines = rows.map((row) => ({
        id: row.dataset.lineId || '',
        spacingCm: toNum(row.querySelector('.hy-spacing')?.value),
        flowLh: row.querySelector('.hy-flow')?.value === '' ? null : toNum(row.querySelector('.hy-flow')?.value),
      }));
      actions.saveBedHydraulic(data.id, {
        type: 'drip',
        lines,
        efficiency: toNum(data.efficiencyPct, 90) / 100,
        localFactor: toNum(data.localFactorPct, 100) / 100,
        rainFactor: toNum(data.rainFactorPct, 80) / 100,
        soilTexture: data.soilTexture || DEFAULT_SOIL_TEXTURE,
        depletionPct: toNum(data.depletionPct, DEFAULT_DEPLETION_PCT),
      });
      ui.irrigation.tab = 'design';
      showToast(t('toast.hydraulicSaved'));
      closeModal();
      return;
    }
    if (type === 'irrigation') {
      actions.saveIrrigation({
        date: data.date,
        parcelId: data.parcelId || null,
        bedId: data.bedId || null,
        fruitId: data.fruitId || null,
        method: data.method,
        minutes: toNum(data.minutes),
        liters: toNum(data.liters),
        notes: data.notes,
      }, data.id || null);
      showToast(t(data.id ? 'toast.irrigationUpdated' : 'toast.irrigationAdded'));
      closeModal();
      return;
    }
    if (type === 'supply') {
      const payload = {
        name: data.name,
        category: data.category,
        quantity: toNum(data.quantity),
        unit: data.unit,
        minStock: toNum(data.minStock),
        unitCost: toNum(data.unitCost),
        provider: data.provider,
        expiryDate: data.expiryDate,
        notes: data.notes,
      };
      actions.saveSupply(payload, data.id || null);
      showToast(t(data.id ? 'toast.supplyUpdated' : 'toast.supplyAdded', { name: data.name }));
      closeModal();
      return;
    }
    if (type === 'structure') {
      if (!String(data.name || '').trim()) throw new Error(t('errors.structureName'));
      actions.saveStructure({
        parcelId: data.parcelId,
        name: data.name,
        type: data.type,
        notes: data.notes,
      }, data.id || null);
      showToast(t(data.id ? 'toast.structureUpdated' : 'toast.structureAdded', { name: data.name }));
      closeModal();
      return;
    }
    if (type === 'fruit-harvest') {
      const saved = actions.saveFruitHarvest({
        fruitId: data.fruitId,
        date: data.date,
        kg: toNum(data.kg),
        quality: data.quality || '',
        notes: data.notes,
      }, data.id || null);
      ui.fruits = ui.fruits || {};
      ui.fruits.harvestSeason = String(saved.date.slice(0, 4));
      closeModal();
      showToast(t(data.id ? 'toast.fruitHarvestUpdated' : 'toast.fruitHarvestAdded'));
      renderApp();
      return;
    }
    if (type === 'fruit') {
      const saved = actions.saveFruitTree({
        parcelId: data.parcelId,
        species: data.species,
        variety: data.variety,
        count: data.count,
        spacingM: data.spacingM,
        rowSpacingM: data.rowSpacingM,
        plantedYear: data.plantedYear,
        name: data.name,
        notes: data.notes,
      }, data.id || null);
      closeModal();
      showToast(t(data.id ? 'toast.fruitUpdated' : 'toast.fruitAdded', { name: fruitLabel(saved) }));
      return;
    }
    if (type === 'succession') {
      const result = actions.createSuccession(data.sourceId, {
        intervalDays: toNum(data.intervalDays),
        repetitions: toNum(data.repetitions),
        bedId: data.bedId,
      });
      closeModal();
      showToast(tn('toast.successionCreated', result.count, {
        count: result.count,
        interval: Math.round(toNum(data.intervalDays)),
      }));
      return;
    }
    if (type === 'bed') {
      if (!String(data.name || '').trim()) throw new Error(t('form.bedName'));
      if (toNum(data.lengthM) <= 0 || toNum(data.widthM) <= 0) throw new Error(t('form.dimensionsPositive'));
      if (data.id) {
        actions.updateBed(data.id, { parcelId: data.parcelId, name: data.name, lengthM: toNum(data.lengthM), widthM: toNum(data.widthM), notes: data.notes, sunExposure: data.sunExposure, mapOrientation: data.mapOrientation, mapMixed: Boolean(data.mapMixed), mapLines: toNum(data.mapLines), structureId: data.structureId });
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
            mapOrientation: data.mapOrientation,
            mapMixed: Boolean(data.mapMixed),
            mapLines: toNum(data.mapLines),
            structureId: data.structureId,
          });
          showToast(tn('toast.bedsCreated', names.length, { count: names.length }));
        } else {
          actions.addBed({ parcelId: data.parcelId, name: data.name, lengthM: toNum(data.lengthM), widthM: toNum(data.widthM), notes: data.notes, sunExposure: data.sunExposure, mapOrientation: data.mapOrientation, mapMixed: Boolean(data.mapMixed), mapLines: toNum(data.mapLines), structureId: data.structureId });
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
        water: {
          initial: data.waterInitial,
          development: data.waterDevelopment,
          mid: data.waterMid,
          late: data.waterLate,
        },
        kc: {
          initial: data.kcInitial,
          development: data.kcDevelopment,
          mid: data.kcMid,
          late: data.kcLate,
        },
        rootDepthCm: toNum(data.rootDepthCm, DEFAULT_ROOT_DEPTH_CM),
        depletionPct: data.depletionPct,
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
      const plantingLineNumbers = parsePlantingLineNumbers(data.lineNumbers);
      const payload = {
        cropId: data.cropId,
        varietyId: data.varietyId || null,
        bedId: data.bedId,
        season: Number(data.season) || getState().settings.season,
        sowDate: data.sowDate,
        lengthM: toNum(data.lengthM),
        rows: plantingLineNumbers.length || toNum(data.rows),
        lineStart: plantingLineNumbers[0] || 1,
        lineNumbers: plantingLineNumbers,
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
        bedId: data.bedId,
        date: data.date,
        quantity: toNum(data.quantity),
        unit: data.unit,
        price: data.price === '' || data.price == null ? null : toNum(data.price),
        quality: data.quality || '',
        workMinutes: toNum(data.workMinutes),
        notes: data.notes,
      };
      if (data.id) {
        const saved = actions.saveHarvest(payload, data.id);
        showToast(t('toast.auto83'));
        focusHarvestListSeason(saved);
      } else if (data.harvestBedIds.length > 1) {
        const bedInputs = [...form.querySelectorAll('.hf-bed-qty')];
        const allocations = data.harvestBedIds.map((bedId) => ({
          bedId,
          quantity: toNum(bedInputs.find((input) => input.dataset.bedId === bedId)?.value),
        }));
        const saved = actions.saveHarvests(payload, allocations);
        showToast(t('toast.harvestMultiSaved', { count: allocations.length }));
        focusHarvestListSeason(saved);
      } else {
        if (!data.harvestBedIds.length) throw new Error(t('errors.harvestBedsRequired'));
        payload.bedId = data.harvestBedIds[0];
        const saved = actions.saveHarvest(payload);
        showToast(t('toast.auto84'));
        focusHarvestListSeason(saved);
      }
      closeModal();
      renderApp();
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
        fruitId: data.fruitId || null,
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
    fruitId: data.fruitId || null,
    bedId: data.bedId || null,
    taskId: data.taskId || null,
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
  else if (search === 'catalog-fruits') ui.catalog.fruitQuery = target.value;
  else if (search === 'seeds') ui.seeds.query = target.value;
  else if (search === 'harvests') ui.harvests.query = target.value;
  else if (search === 'sales') ui.sales.query = target.value;
  else if (search === 'notes') ui.notes.query = target.value;
  else if (search === 'inventory') ui.inventory.query = target.value;
  else if (search === 'irrigation') ui.irrigation.query = target.value;
  else if (search === 'scouting') ui.scouting.query = target.value;
  else if (search === 'purchases') ui.purchases.query = target.value;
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
        title: t('confirm.import.title'),
        message: t('confirm.import.message', { name: file.name }),
        confirmLabel: t('confirm.import.label'),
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
  if (target.matches?.('[data-workload-minutes]')) {
    const taskId = target.dataset.taskId;
    const hours = Number(target.value);
    if (!taskId || !Number.isFinite(hours)) return;
    actions.setTaskWorkload(taskId, { minutes: Math.round(Math.min(24, Math.max(0, hours)) * 60) });
    renderApp();
    return;
  }
  if (target.matches?.('[data-worker-capacity]')) {
    const workerId = target.dataset.workerId;
    if (!workerId) return;
    actions.setWorkerCapacity(workerId, Number(target.value));
    renderApp();
    return;
  }
  if (target.matches?.('[data-task-default-kind]')) {
    const kind = target.dataset.taskDefaultKind;
    const hours = Number(target.value);
    if (!kind || !Number.isFinite(hours)) return;
    actions.setTaskDefault(kind, Math.round(Math.max(0, Math.min(24, hours)) * 60));
    renderApp();
    return;
  }
  if (target.matches?.('[data-workload-person]')) {
    const taskId = target.dataset.taskId;
    if (!taskId) return;
    const card = target.closest('[data-workload-task-id]');
    const hoursInput = card?.querySelector('[data-workload-minutes]');
    const hours = Number(hoursInput?.value);
    const saved = getState().taskWorkload?.[taskId];
    const minutes = Number.isFinite(hours)
      ? Math.round(Math.max(0, Math.min(24, hours)) * 60)
      : Number(saved?.minutes || 0);
    actions.setTaskWorkload(taskId, { minutes, personId: target.value || '' });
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
  if (target.matches?.('select[data-filter="fruit-history-year"]')) {
    ui.fruits.historyYear = target.value === 'all' ? 'all' : String(target.value);
    openFruitHistoryModal();
    return;
  }
  if (target.matches?.('select[data-filter="fruit-history-type"]')) {
    ui.fruits.historyType = FRUIT_HISTORY_TYPES.includes(target.value) ? target.value : 'all';
    openFruitHistoryModal();
    return;
  }
  const filter = target.dataset?.filter;
  if (!filter) return;
  if (filter === 'plan-parcel') {
    ui.plan.parcelId = target.value;
    ui.plan.structureId = 'all';
    ui.plan.selected = [];
  }
  else if (filter === 'plan-structure') {
    ui.plan.structureId = target.value;
    ui.plan.selected = [];
  }
  else if (filter === 'catalog-family') ui.catalog.family = target.value;
  else if (filter === 'fruit-harvest-season') ui.fruits.harvestSeason = target.value === 'all' ? 'all' : String(target.value);
  else if (filter === 'calendar-parcel') ui.calendar.parcelId = target.value;
  else if (filter === 'calendar-type') ui.calendar.type = target.value;
  else if (filter === 'harvest-season') ui.harvests.season = target.value === 'all' ? 'all' : String(target.value);
  else if (filter === 'sales-season') ui.sales.season = target.value === 'all' ? 'all' : 'current';
  else if (filter === 'report-season') ui.report.season = Number(target.value) || getState().settings.season;
  else if (filter === 'note-photo') ui.notes.photo = target.value;
  else if (filter === 'inventory-category') ui.inventory.category = target.value;
  else if (filter === 'inventory-alert') ui.inventory.alert = target.value;
  else if (filter === 'irrigation-parcel') ui.irrigation.parcelId = target.value;
  else if (filter === 'irrigation-method') ui.irrigation.method = target.value;
  else if (filter === 'scouting-type') ui.scouting.type = target.value;
  else if (filter === 'scouting-status') ui.scouting.status = target.value;
  else if (filter === 'scouting-parcel') ui.scouting.parcelId = target.value;
  else if (filter === 'purchases-category') ui.purchases.category = target.value;
  else if (filter === 'purchases-status') ui.purchases.status = target.value;
  else if (filter === 'purchases-priority') ui.purchases.priority = target.value;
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
    } else if (ui.route === 'mapa' && ui.map.polygonEdit) {
      ui.map.polygonEdit = null;
      renderApp();
    } else if (ui.route === 'mapa' && ui.map.bgAdjust) {
      ui.map.bgAdjust = false;
      renderApp();
    } else if (ui.route === 'mapa' && ui.map.selection) {
      ui.map.selection = null;
      renderApp();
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
  listenForHuertoMercadilloOpen();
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
