import { getLocaleTag, shortMonthNames, t } from './i18n.js';
import { todayISO } from './utils.js';

export const FROST_THRESHOLD_C = 0;
export const FROST_ALERT_THRESHOLD_C = 2;
export const HEAT_ALERT_THRESHOLD_C = 35;
export const RAIN_ALERT_MM = 20;

const HIGH_FROST = new Set([
  'tomate', 'pimiento', 'berenjena', 'calabacin', 'pepino', 'calabaza', 'judia',
  'maiz', 'albahaca', 'girasol', 'alquejenje', 'batata', 'caigua', 'chayota',
  'melon', 'sandia', 'okra', 'jengibre', 'yuca', 'pina', 'curcuma',
]);
const LOW_FROST = new Set([
  'ajo', 'espinaca', 'acelga', 'rabano', 'berros', 'canonigos', 'mizuna', 'nabo',
  'pak-choi', 'tatsoi', 'pastinaca', 'guisante', 'habas', 'col', 'col-bruselas',
  'col-china', 'colinabo', 'ruibarbo', 'achicoria',
]);

const WINDOW_OFFSETS = {
  high: {
    nurseryLead: 7,
    transplantStart: 0,
    transplantEnd: 28,
    directStart: 0,
    directEnd: 56,
  },
  medium: {
    nurseryLead: 14,
    transplantStart: -14,
    transplantEnd: 21,
    directStart: -28,
    directEnd: 28,
  },
  low: {
    nurseryLead: 21,
    transplantStart: -28,
    transplantEnd: 28,
    directStart: -42,
    directEnd: 42,
  },
};

export function defaultClimate() {
  return {
    name: '',
    latitude: null,
    longitude: null,
    altitude: null,
    provider: 'manual',
    noFrost: false,
    lastFrost: '',
    lastFrostSafe: '',
    firstFrost: '',
    firstFrostSafe: '',
    seasonStart: '03-01',
    seasonEnd: '11-30',
    forecast: [],
    recent: [],
    timezone: '',
    updatedAt: '',
  };
}

function numberOrNull(value) {
  if (value === '' || value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseMonthDay(value) {
  const match = /^(\d{2})-(\d{2})$/.exec(String(value || '').trim());
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(2000, month - 1, day, 12);
  if (check.getMonth() !== month - 1 || check.getDate() !== day) return null;
  return { month, day };
}

export function normalizeMonthDay(value) {
  return parseMonthDay(value) ? String(value).trim() : '';
}

function normalizeForecastDays(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && item.date)
    .map((item) => ({
      date: String(item.date),
      tMin: numberOrNull(item.tMin),
      tMax: numberOrNull(item.tMax),
      precipitation: numberOrNull(item.precipitation),
      wind: numberOrNull(item.wind),
      et0: numberOrNull(item.et0),
    }));
}

export function normalizeClimate(input) {
  const base = defaultClimate();
  const source = input && typeof input === 'object' ? input : {};
  const forecast = normalizeForecastDays(source.forecast);
  const recent = normalizeForecastDays(source.recent);
  const lastFrost = normalizeMonthDay(source.lastFrost);
  const firstFrost = normalizeMonthDay(source.firstFrost);
  return {
    ...base,
    ...source,
    name: String(source.name || '').trim(),
    latitude: numberOrNull(source.latitude),
    longitude: numberOrNull(source.longitude),
    altitude: numberOrNull(source.altitude),
    provider: source.provider === 'open-meteo' ? 'open-meteo' : 'manual',
    noFrost: Boolean(source.noFrost),
    lastFrost,
    lastFrostSafe: normalizeMonthDay(source.lastFrostSafe) || lastFrost,
    firstFrost,
    firstFrostSafe: normalizeMonthDay(source.firstFrostSafe) || firstFrost,
    seasonStart: normalizeMonthDay(source.seasonStart) || base.seasonStart,
    seasonEnd: normalizeMonthDay(source.seasonEnd) || base.seasonEnd,
    forecast,
    recent,
    timezone: String(source.timezone || ''),
    updatedAt: String(source.updatedAt || ''),
  };
}

export function climateConfigured(climate) {
  if (!climate) return false;
  return Boolean(climate.noFrost || (climate.lastFrost && climate.firstFrost));
}

export function formatMonthDay(value) {
  const parsed = parseMonthDay(value);
  if (!parsed) return '—';
  return `${parsed.day} ${shortMonthNames()[parsed.month - 1]}`;
}

function dateFromMonthDay(year, value) {
  const parsed = parseMonthDay(value);
  if (!parsed) return null;
  return new Date(year, parsed.month - 1, parsed.day, 12);
}

function monthDayFromDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shiftDate(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  next.setDate(next.getDate() + Number(days || 0));
  return next;
}

function addDayOfYear(year, dayOfYear) {
  return new Date(year, 0, dayOfYear, 12);
}

function dayOfYear(date) {
  return Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12) - new Date(date.getFullYear(), 0, 1, 12)) / 86400000) + 1;
}

function percentile(sorted, factor) {
  if (!sorted.length) return null;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(factor * sorted.length) - 1));
  return sorted[index];
}

export function seasonDates(climate, year) {
  if (!climate) return null;
  const startMd = climate.noFrost ? climate.seasonStart : climate.lastFrost;
  const endMd = climate.noFrost ? climate.seasonEnd : climate.firstFrost;
  const start = dateFromMonthDay(year, startMd);
  let end = dateFromMonthDay(year, endMd);
  if (!start || !end) return null;
  if (end < start) end = dateFromMonthDay(year + 1, endMd);
  return { start, end };
}

export function safeSeasonDates(climate, year) {
  if (!climate) return null;
  const startMd = climate.noFrost ? climate.seasonStart : (climate.lastFrostSafe || climate.lastFrost);
  const endMd = climate.noFrost ? climate.seasonEnd : (climate.firstFrostSafe || climate.firstFrost);
  const start = dateFromMonthDay(year, startMd);
  let end = dateFromMonthDay(year, endMd);
  if (!start || !end) return null;
  if (end < start) end = dateFromMonthDay(year + 1, endMd);
  return { start, end };
}

export function frostFreeDays(climate) {
  if (!climate) return null;
  if (climate.noFrost) return 365;
  const season = seasonDates(climate, 2000);
  if (!season) return null;
  return Math.max(0, Math.round((season.end - season.start) / 86400000));
}

export function isFrostRiskDate(date, climate) {
  if (!climate || climate.noFrost) return false;
  const safe = safeSeasonDates(climate, date.getFullYear());
  if (!safe) return false;
  return date < safe.start || date > safe.end;
}

export function forecastAlerts(climate, today = new Date()) {
  if (!climate || !Array.isArray(climate.forecast)) return [];
  const alerts = [];
  for (const day of climate.forecast) {
    if (!day.date) continue;
    const date = new Date(`${day.date}T12:00:00`);
    if (Number.isNaN(date.getTime())) continue;
    if (date < new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12)) continue;
    if (day.tMin != null && day.tMin <= FROST_ALERT_THRESHOLD_C) {
      alerts.push({
        type: 'frost',
        severity: day.tMin <= FROST_THRESHOLD_C ? 'danger' : 'warning',
        date: day.date,
        message: day.tMin <= FROST_THRESHOLD_C
          ? t('climate.alert.frostLikely', { temp: day.tMin })
          : t('climate.alert.frostRisk', { temp: day.tMin }),
      });
    }
    if (day.tMax != null && day.tMax >= HEAT_ALERT_THRESHOLD_C) {
      alerts.push({
        type: 'heat',
        severity: 'warning',
        date: day.date,
        message: t('climate.alert.heatMessage', { temp: day.tMax }),
      });
    }
    if (day.precipitation != null && day.precipitation >= RAIN_ALERT_MM) {
      alerts.push({
        type: 'rain',
        severity: 'warning',
        date: day.date,
        message: t('climate.alert.rainMessage', { mm: day.precipitation }),
      });
    }
  }
  return alerts.sort((left, right) => left.date.localeCompare(right.date));
}

export function cropFrostSensitivity(crop) {
  if (!crop) return 'medium';
  if (['high', 'medium', 'low'].includes(crop.frostSensitivity)) return crop.frostSensitivity;
  if (HIGH_FROST.has(crop.id)) return 'high';
  if (LOW_FROST.has(crop.id)) return 'low';
  return 'medium';
}

export function cropClimateWindows(crop, climate, year) {
  if (!crop || !climateConfigured(climate)) return null;
  const season = seasonDates(climate, year);
  if (!season) return null;
  const sensitivity = cropFrostSensitivity(crop);
  const offsets = WINDOW_OFFSETS[sensitivity] || WINDOW_OFFSETS.medium;
  const daysNursery = Number(crop.daysNursery) || 0;
  const daysToHarvest = Number(crop.daysToHarvest) || 0;
  const main = {
    nursery: daysNursery > 0
      ? {
        start: shiftDate(season.start, -(daysNursery + offsets.nurseryLead)),
        end: shiftDate(season.start, -offsets.nurseryLead),
      }
      : null,
    transplant: {
      start: shiftDate(season.start, offsets.transplantStart),
      end: shiftDate(season.start, offsets.transplantEnd),
    },
    direct: {
      start: shiftDate(season.start, offsets.directStart),
      end: shiftDate(season.start, offsets.directEnd),
    },
  };
  const canFall = sensitivity !== 'high' || climate.noFrost;
  let fall = { nursery: null, transplant: null, direct: null };
  if (canFall) {
    const fallTransplantEnd = shiftDate(season.end, -(daysToHarvest + 14));
    const fallTransplantStart = shiftDate(fallTransplantEnd, -14);
    const fallDirectEnd = fallTransplantEnd;
    const fallDirectStart = shiftDate(fallDirectEnd, -14);
    fall = {
      nursery: daysNursery > 0
        ? {
          start: shiftDate(fallTransplantStart, -(daysNursery + 7)),
          end: shiftDate(fallTransplantStart, -7),
        }
        : null,
      transplant: { start: fallTransplantStart, end: fallTransplantEnd },
      direct: { start: fallDirectStart, end: fallDirectEnd },
    };
    if (fall.transplant.start < season.start) fall.transplant = null;
    if (fall.direct.start < season.start) fall.direct = null;
    if (fall.nursery && fall.nursery.start < season.start) fall.nursery = null;
  }
  return { season, sensitivity, main, fall };
}

function inWindow(date, window) {
  return Boolean(window && date >= window.start && date <= window.end);
}

function inAnyWindow(date, windows) {
  return windows.some((window) => inWindow(date, window));
}

function windowForMethod(windows, method, fall = false) {
  const source = fall ? windows.fall : windows.main;
  if (method === 'self') return source.nursery;
  if (method === 'bought') return source.transplant;
  return source.direct;
}

export function plantingClimateAdvice(planting, crop, climate) {
  if (!planting || !crop || !climateConfigured(climate)) return null;
  const year = Number(planting.season) || Number(String(planting.sowDate || '').slice(0, 4)) || new Date().getFullYear();
  const windows = cropClimateWindows(crop, climate, year);
  if (!windows) return null;
  const method = ['direct', 'self', 'bought'].includes(planting.startType) ? planting.startType : 'direct';
  const warnings = [];
  const checkDate = (dateValue, label, methodForWindow) => {
    if (!dateValue) return;
    const date = new Date(`${dateValue}T12:00:00`);
    if (Number.isNaN(date.getTime())) return;
    const mainWindow = windowForMethod(windows, methodForWindow, false);
    const fallWindow = windowForMethod(windows, methodForWindow, true);
    if (inAnyWindow(date, [mainWindow, fallWindow])) return;
    const visibleWindow = mainWindow || fallWindow;
    if (!visibleWindow) return;
    warnings.push({
      label,
      date: dateValue,
      window: visibleWindow,
      message: t('climate.advice.outside', { label }),
    });
  };
  if (method === 'self') {
    checkDate(planting.sowDate, t('tasks.auto.sowNursery'), 'self');
    checkDate(planting.transplantDate, t('tasks.auto.transplant'), 'bought');
  } else if (method === 'bought') {
    checkDate(planting.sowDate, t('tasks.auto.planting'), 'bought');
  } else {
    checkDate(planting.sowDate, t('tasks.auto.directSow'), 'direct');
  }
  return {
    checked: true,
    method,
    sensitivity: windows.sensitivity,
    windows,
    warnings,
  };
}

async function fetchJson(url) {
  let response;
  try {
    response = await fetch(url, { cache: 'no-store' });
  } catch {
    throw new Error('No se pudo conectar con el servicio de clima.');
  }
  if (!response.ok) {
    throw new Error(`El servicio de clima respondió con error ${response.status}.`);
  }
  return response.json();
}

export async function geocodePlace(query) {
  const value = String(query || '').trim();
  if (value.length < 2) throw new Error('Escribe al menos dos letras del municipio.');
  const search = async (name) => {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.searchParams.set('name', name);
    url.searchParams.set('count', '1');
    url.searchParams.set('language', 'es');
    url.searchParams.set('format', 'json');
    const data = await fetchJson(url);
    return Array.isArray(data.results) ? data.results[0] : null;
  };
  let result = await search(value);
  if (!result && value.includes(',')) {
    result = await search(value.split(',')[0].trim());
  }
  if (!result) throw new Error('No se encontró ese municipio. Prueba con el nombre sin provincia, por ejemplo «La Orotava».');
  return {
    name: [result.name, result.admin1, result.country].filter(Boolean).join(', '),
    latitude: Number(result.latitude),
    longitude: Number(result.longitude),
    altitude: result.elevation == null ? null : Number(result.elevation),
    timezone: result.timezone || '',
  };
}

export function frostDatesFromDaily(times, mins) {
  const byYear = new Map();
  for (let index = 0; index < times.length; index += 1) {
    const date = new Date(`${times[index]}T12:00:00`);
    const value = Number(mins[index]);
    if (Number.isNaN(date.getTime()) || !Number.isFinite(value)) continue;
    const year = date.getFullYear();
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push({ date, tMin: value });
  }
  const lastSpring = [];
  const firstAutumn = [];
  for (const entries of byYear.values()) {
    if (entries.length < 300) continue;
    const spring = entries.filter((entry) => entry.date.getMonth() < 6 && entry.tMin <= FROST_THRESHOLD_C);
    const autumn = entries.filter((entry) => entry.date.getMonth() >= 6 && entry.tMin <= FROST_THRESHOLD_C);
    if (spring.length) {
      const last = spring[spring.length - 1].date;
      lastSpring.push({ day: dayOfYear(last), md: monthDayFromDate(last) });
    }
    if (autumn.length) {
      const first = autumn[0].date;
      firstAutumn.push({ day: dayOfYear(first), md: monthDayFromDate(first) });
    }
  }
  if (!lastSpring.length && !firstAutumn.length) {
    return {
      noFrost: true,
      lastFrost: '',
      lastFrostSafe: '',
      firstFrost: '',
      firstFrostSafe: '',
    };
  }
  lastSpring.sort((left, right) => left.day - right.day);
  firstAutumn.sort((left, right) => left.day - right.day);
  const lastHalf = percentile(lastSpring, 0.5);
  const lastSafe = percentile(lastSpring, 0.9);
  const firstHalf = percentile(firstAutumn, 0.5);
  const firstSafe = percentile(firstAutumn, 0.1);
  return {
    noFrost: false,
    lastFrost: lastHalf?.md || '',
    lastFrostSafe: lastSafe?.md || lastHalf?.md || '',
    firstFrost: firstHalf?.md || '',
    firstFrostSafe: firstSafe?.md || firstHalf?.md || '',
  };
}

export async function fetchHistoricalFrost(latitude, longitude) {
  const endYear = new Date().getFullYear() - 1;
  const startYear = endYear - 9;
  const url = new URL('https://archive-api.open-meteo.com/v1/archive');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('start_date', `${startYear}-01-01`);
  url.searchParams.set('end_date', `${endYear}-12-31`);
  url.searchParams.set('daily', 'temperature_2m_min');
  url.searchParams.set('timezone', 'auto');
  const data = await fetchJson(url);
  const times = data.daily?.time;
  const mins = data.daily?.temperature_2m_min;
  if (!Array.isArray(times) || !Array.isArray(mins)) {
    throw new Error('El servicio de clima no devolvió temperaturas históricas.');
  }
  return frostDatesFromDaily(times, mins);
}

export async function fetchForecast(latitude, longitude) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('daily', 'temperature_2m_min,temperature_2m_max,precipitation_sum,wind_speed_10m_max,et0_fao_evapotranspiration');
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '7');
  url.searchParams.set('past_days', '14');
  const data = await fetchJson(url);
  const times = data.daily?.time || [];
  const mins = data.daily?.temperature_2m_min || [];
  const maxs = data.daily?.temperature_2m_max || [];
  const rains = data.daily?.precipitation_sum || [];
  const winds = data.daily?.wind_speed_10m_max || [];
  const et0s = data.daily?.et0_fao_evapotranspiration || [];
  return times.map((date, index) => ({
    date,
    tMin: mins[index] == null ? null : Number(mins[index]),
    tMax: maxs[index] == null ? null : Number(maxs[index]),
    precipitation: rains[index] == null ? null : Number(rains[index]),
    wind: winds[index] == null ? null : Number(winds[index]),
    et0: et0s[index] == null ? null : Number(et0s[index]),
  }));
}

function splitRecentForecast(days) {
  const today = todayISO();
  const recent = [];
  const forecast = [];
  for (const day of days || []) {
    if (!day || !day.date) continue;
    (day.date < today ? recent : forecast).push(day);
  }
  recent.sort((left, right) => left.date.localeCompare(right.date));
  forecast.sort((left, right) => left.date.localeCompare(right.date));
  return { recent, forecast };
}

/**
 * Devuelve la ET0 y la lluvia previstas para una fecha concreta. No inventa
 * valores: si la fecha no está en la previsión, ambos quedan en null y el
 * modelo de riego puede recurrir al perfil manual del cultivo.
 */
export function forecastWaterForDate(climate, date) {
  const forecast = Array.isArray(climate?.forecast) ? climate.forecast : [];
  const recent = Array.isArray(climate?.recent) ? climate.recent : [];
  const day = [...recent, ...forecast].find((item) => item && item.date === date) || null;
  const et0 = numberOrNull(day?.et0);
  const precipitation = numberOrNull(day?.precipitation);
  return {
    date,
    et0: et0 != null && et0 >= 0 ? et0 : null,
    precipitationMm: precipitation != null && precipitation >= 0 ? precipitation : null,
    provider: climate?.provider || 'manual',
    updatedAt: climate?.updatedAt || '',
  };
}

export async function fetchOpenMeteoClimate({ latitude, longitude, name, altitude, timezone = '' }) {
  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) {
    throw new Error('La ubicación no tiene coordenadas válidas.');
  }
  const [frost, days] = await Promise.all([
    fetchHistoricalFrost(latitude, longitude),
    fetchForecast(latitude, longitude),
  ]);
  const { recent, forecast } = splitRecentForecast(days);
  return normalizeClimate({
    name,
    latitude,
    longitude,
    altitude,
    provider: 'open-meteo',
    timezone,
    forecast,
    recent,
    updatedAt: new Date().toISOString(),
    ...frost,
  });
}

export async function refreshClimateForecast(climate) {
  if (!climate || climate.latitude == null || climate.longitude == null) {
    throw new Error('Configura primero una ubicación con coordenadas.');
  }
  const days = await fetchForecast(climate.latitude, climate.longitude);
  const { recent, forecast } = splitRecentForecast(days);
  return normalizeClimate({ ...climate, forecast, recent, updatedAt: new Date().toISOString() });
}

export function forecastDateLabel(dateValue) {
  const date = new Date(`${dateValue}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(getLocaleTag(), { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}
