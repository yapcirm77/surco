import { getLocaleTag, t, tn } from './i18n.js';

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8Z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2"/><path d="M3 12a9 9 0 0 1 15.5-6.2"/><path d="M21 3v6h-6"/><path d="M3 21v-6h6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkSquare: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>',
  sliders: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  upload: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  alert: '<path d="M10.3 3.8 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 4 13c0-5 4-9 16-10-1 12-5 17-9 17Z"/><path d="M4 21c3-5 7-8 12-10"/>',
  sprout: '<path d="M12 22V10"/><path d="M12 10C12 6 9 4 5 4c0 4 3 6 7 6Z"/><path d="M12 13c0-3.5 2.5-5.5 7-5.5 0 3.5-2.5 5.5-7 5.5Z"/>',
  tree: '<path d="M12 22v-6"/><path d="M8.5 16h7l3.5-4.8-2.4-2.7L18 4.5H6l1.4 4-2.4 2.7L8.5 16Z"/><path d="M9.5 22h5"/>',
  install: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  mapPin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/>',
  grip: '<circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/>',
  ruler: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7h.01"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  seed: '<path d="M12 22c0-8 3-14 9-17-1 8-4 14-9 17Z"/><path d="M3 15c4-1 8-3 11-7"/><path d="M3 21h18"/>',
  tray: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16M15 4v16"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 13h12v8H6z"/>',
  basket: '<path d="M4 9h16l-1.7 10H5.7L4 9Z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/><path d="M9 13v3M15 13v3"/>',
  package: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/><path d="m8 5.2 8 4.6"/>',
  water: '<path d="M12 2.5S5 9.2 5 14.5a7 7 0 0 0 14 0C19 9.2 12 2.5 12 2.5Z"/><path d="M8.5 15.2a3.7 3.7 0 0 0 3.5 3.2"/>',
  bug: '<rect x="8" y="7" width="8" height="12" rx="4"/><path d="M9 4 7 2M15 4l2-2M4 10l4 1M4 15l4-1M20 10l-4 1M20 15l-4-1M12 7v12"/>',
  cart: '<circle cx="9" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L21 8H6"/>',
  notebook: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/><path d="M3 7h2M3 12h2M3 17h2"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12v4"/><path d="M16 13h3"/>',
  receipt: '<path d="M5 3h14v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  coins: '<circle cx="8" cy="8" r="5"/><circle cx="16" cy="16" r="5"/><path d="M6.5 8h3M8 6.5v3M14.5 16h3"/>',
  week: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M4 4v-1M20 4v-1M8 13h2M14 13h2M8 17h2M14 17h2"/>',
  timeline: '<path d="M3 6h10M7 12h13M4 18h9"/><circle cx="17" cy="6" r="2"/><circle cx="4" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};

export function icon(name, size = 18, extraClass = '') {
  const body = ICONS[name] || ICONS.leaf;
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

export function cropIconContent(crop, size = 18) {
  if (crop?.iconFile) {
    return `<img class="crop-icon-img" src="${esc(crop.iconFile)}" width="${size}" height="${size}" alt="" loading="lazy">`;
  }
  return esc(crop?.icon || '🌱');
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

let uidSeq = 0;
export function uid(prefix = 'id') {
  uidSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidSeq.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function parseISO(value) {
  if (value instanceof Date) return value;
  if (!value || typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isoFromDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO() {
  return isoFromDate(new Date());
}

export function addDays(dateStr, days) {
  const date = parseISO(dateStr);
  if (!date) return null;
  date.setDate(date.getDate() + Number(days || 0));
  return isoFromDate(date);
}

export function addMonths(dateStr, months) {
  const date = parseISO(dateStr);
  if (!date) return null;
  const day = date.getDate();
  const target = new Date(date.getFullYear(), date.getMonth() + Number(months || 0), 1, 12);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate();
  target.setDate(Math.min(day, lastDay));
  return isoFromDate(target);
}

export function diffDays(fromStr, toStr) {
  const from = parseISO(fromStr);
  const to = parseISO(toStr);
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}

export function startOfWeekISO(dateStr) {
  const date = parseISO(dateStr);
  if (!date) return null;
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return isoFromDate(date);
}

export function endOfWeekISO(dateStr) {
  const start = startOfWeekISO(dateStr);
  return start ? addDays(start, 6) : null;
}

export function monthBounds(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const first = new Date(year, month - 1, 1, 12);
  const last = new Date(year, month, 0, 12);
  return { start: isoFromDate(first), end: isoFromDate(last) };
}

export function dayOfYear(dateStr) {
  const date = parseISO(dateStr);
  if (!date) return 1;
  const start = new Date(date.getFullYear(), 0, 1, 12);
  return Math.floor((date.getTime() - start.getTime()) / 86400000) + 1;
}

export function daysInYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

export function weekdayIndexMondayFirst(dateStr) {
  const date = parseISO(dateStr);
  if (!date) return 0;
  return (date.getDay() + 6) % 7;
}

const formatterCache = new Map();

function getFormatter(options) {
  const key = JSON.stringify([getLocaleTag(), options]);
  if (!formatterCache.has(key)) {
    formatterCache.set(key, new Intl.DateTimeFormat(getLocaleTag(), options));
  }
  return formatterCache.get(key);
}

export function formatDate(dateStr, { year = false, weekday = false } = {}) {
  const date = parseISO(dateStr);
  if (!date) return '—';
  const options = { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), ...(weekday ? { weekday: 'short' } : {}) };
  return getFormatter(options).format(date).replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

export function formatLongDate(dateStr) {
  const date = parseISO(dateStr);
  if (!date) return '—';
  return capitalize(getFormatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date));
}

export function formatDateTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return getFormatter({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date).replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${formatNumber(value / 1024, 1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${formatNumber(value / (1024 * 1024), 2)} MB`;
  return `${formatNumber(value / (1024 * 1024 * 1024), 2)} GB`;
}

export function formatMonthYear(monthKey) {
  const date = parseISO(`${monthKey}-01`);
  if (!date) return monthKey;
  return capitalize(getFormatter({ month: 'long', year: 'numeric' }).format(date));
}

export function formatRelative(dateStr, today = todayISO()) {
  const days = diffDays(today, dateStr);
  if (days === 0) return t('date.today');
  if (days === 1) return t('date.tomorrow');
  if (days === -1) return t('date.yesterday');
  if (days > 1 && days <= 7) return tn('date.inDays', days, { count: days });
  if (days < -1 && days >= -7) return tn('date.daysAgo', -days, { count: -days });
  return formatDate(dateStr, { year: parseISO(dateStr)?.getFullYear() !== parseISO(today)?.getFullYear() });
}

export function capitalize(value) {
  const text = String(value ?? '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function toNum(value, fallback = 0) {
  const number = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(number) ? number : fallback;
}

export function clamp(number, min, max) {
  return Math.min(Math.max(number, min), max);
}

export function sum(values) {
  return values.reduce((total, value) => total + (Number(value) || 0), 0);
}

export function pluralize(count, singular, plural) {
  return Number(count) === 1 ? singular : plural;
}

export function formatNumber(value, digits = 1) {
  return new Intl.NumberFormat(getLocaleTag(), { maximumFractionDigits: digits }).format(Number(value) || 0);
}

export function formatMoney(value) {
  return new Intl.NumberFormat(getLocaleTag(), {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function toCsv(rows, delimiter = ';') {
  const escapeCell = (value) => {
    const text = String(value ?? '');
    if (text.includes('"') || text.includes(delimiter) || /[\r\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };
  return rows.map((row) => row.map(escapeCell).join(delimiter)).join('\r\n');
}

export function formatMinutes(value) {
  const total = Math.max(0, Math.round(Number(value) || 0));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
}

export function safeColor(value, fallback = '#4f8a5b') {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? String(value) : fallback;
}

export function downloadFile(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export function debounce(fn, delay = 150) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function bedNameSequence(baseName, count, existingNames = []) {
  const total = Math.max(1, Math.min(200, Math.round(Number(count) || 1)));
  const raw = String(baseName ?? '').trim() || 'Bancal';
  const used = new Set((existingNames || []).map((name) => String(name ?? '').trim()).filter(Boolean));
  const match = raw.match(/^(.*?)(\d+)$/);
  let prefix;
  let number;
  let width;
  if (match) {
    prefix = match[1];
    number = Number(match[2]);
    width = match[2].length;
  } else {
    prefix = raw.endsWith(' ') ? raw : `${raw} `;
    number = 1;
    width = 0;
  }
  const names = [];
  let guard = 0;
  while (names.length < total && guard < 10000) {
    const suffix = width ? String(number).padStart(width, '0') : String(number);
    const name = `${prefix}${suffix}`;
    if (!used.has(name)) {
      names.push(name);
      used.add(name);
    }
    number += 1;
    guard += 1;
  }
  return names;
}
