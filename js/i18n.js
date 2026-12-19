const SUPPORTED = ['es', 'en'];
const DEFAULT_LOCALE = 'es';
const TAGS = { es: 'es-ES', en: 'en-GB' };
const STORAGE_KEY = 'surco.language.v1';

let locale = DEFAULT_LOCALE;
let catalogs = {};

if (typeof window === 'undefined') {
  const { readFileSync } = await import('node:fs');
  catalogs = {
    es: JSON.parse(readFileSync(new URL('./locales/es.json', import.meta.url), 'utf8')),
    en: JSON.parse(readFileSync(new URL('./locales/en.json', import.meta.url), 'utf8')),
  };
}

function savedLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return SUPPORTED.includes(saved) ? saved : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

function interpolate(template, vars) {
  return String(template).replace(/\{(\w+)\}/g, (match, name) => (
    Object.prototype.hasOwnProperty.call(vars, name) && vars[name] != null ? String(vars[name]) : match
  ));
}

export function translate(catalog, key, vars = {}) {
  if (!catalog || typeof catalog[key] !== 'string') return null;
  return interpolate(catalog[key], vars);
}

export function hasTranslation(key) {
  return Boolean(catalogs[locale] && typeof catalogs[locale][key] === 'string');
}

export function t(key, vars = {}) {
  const translated = translate(catalogs[locale], key, vars);
  if (translated != null) return translated;
  if (locale !== DEFAULT_LOCALE) {
    const fallback = translate(catalogs[DEFAULT_LOCALE], key, vars);
    if (fallback != null) return fallback;
  }
  return key;
}

export function tn(key, count, vars = {}) {
  const form = Number(count) === 1 ? 'one' : 'other';
  return t(`${key}.${form}`, { ...vars, count });
}

export function tc(key, count) {
  return `${count} ${tn(key, count)}`;
}

export function currentLocale() {
  return locale;
}

export function getLocaleTag() {
  return TAGS[locale] || TAGS[DEFAULT_LOCALE];
}

export function getSavedLocale() {
  return savedLocale();
}

export async function initI18n() {
  locale = savedLocale();
  const entries = await Promise.all(SUPPORTED.map(async (code) => {
    const response = await fetch(new URL(`./locales/${code}.json`, import.meta.url));
    if (!response.ok) throw new Error(`No se pudo cargar el idioma ${code}.`);
    return [code, await response.json()];
  }));
  catalogs = Object.fromEntries(entries);
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  return locale;
}

export function setLocale(next) {
  if (!SUPPORTED.includes(next)) return locale;
  locale = next;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // La preferencia de idioma puede quedar solo en memoria.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  return locale;
}

export function shortMonthNames() {
  const formatter = new Intl.DateTimeFormat(getLocaleTag(), { month: 'short' });
  return Array.from({ length: 12 }, (_, i) => formatter.format(new Date(2026, i, 15)).replace(/\./g, '').toLowerCase());
}

export function shortWeekdayNames() {
  const formatter = new Intl.DateTimeFormat(getLocaleTag(), { weekday: 'short' });
  return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(2024, 0, 1 + i)).replace(/\./g, '').toLowerCase());
}
