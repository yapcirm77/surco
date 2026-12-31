import { DEFAULT_DRIP_EFFICIENCY } from './model.js';
import { uid } from './utils.js';

export const HYDRAWISE_BRIDGE_URL = 'https://surco-hydrawise.yapcirm77.workers.dev';
export const HYDRAWISE_CODE_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;
export const HYDRAWISE_API_KEY_URL = 'https://app.hydrawise.com/config/account-details';

function localDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function normalizeHydrawiseConfig(value, state = null) {
  const source = value && typeof value === 'object' ? value : {};
  const zones = [];
  const seen = new Set();
  for (const entry of Array.isArray(source.zones) ? source.zones : []) {
    if (!entry || typeof entry !== 'object') continue;
    const relayId = entry.relayId !== null && entry.relayId !== undefined ? String(entry.relayId).trim() : '';
    let parcelId = entry.parcelId ? String(entry.parcelId) : '';
    if (!parcelId && entry.bedId && Array.isArray(state?.beds)) {
      const legacyBed = state.beds.find((bed) => String(bed?.id) === String(entry.bedId));
      parcelId = legacyBed?.parcelId ? String(legacyBed.parcelId) : '';
    }
    if (!relayId || !parcelId || seen.has(relayId)) continue;
    const rawFlow = entry.flowLh;
    const flowLh = rawFlow === null || rawFlow === undefined || rawFlow === '' ? null : Number(rawFlow);
    zones.push({
      relayId,
      parcelId,
      flowLh: Number.isFinite(flowLh) && flowLh > 0 ? Math.min(100000, Math.round(flowLh * 100) / 100) : null,
    });
    seen.add(relayId);
  }
  return {
    code: HYDRAWISE_CODE_PATTERN.test(String(source.code || '')) ? String(source.code) : '',
    controllerId: source.controllerId !== null && source.controllerId !== undefined ? String(source.controllerId) : '',
    controllerName: String(source.controllerName || '').slice(0, 100),
    zones,
    lastSyncAt: typeof source.lastSyncAt === 'string' ? source.lastSyncAt : '',
    lastStatusAt: typeof source.lastStatusAt === 'string' ? source.lastStatusAt : '',
  };
}

export function generateHydrawiseCode() {
  const bytes = new Uint8Array(14);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  return `HYD-${Array.from(bytes, (byte) => byte.toString(36).padStart(2, '0')).join('').toUpperCase().slice(0, 28)}`;
}

async function requestBridge(path, { method = 'GET', config, body, fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('No hay conexión disponible.');
  const url = new URL(`${HYDRAWISE_BRIDGE_URL}${path}`);
  if (method === 'GET' && config?.code) url.searchParams.set('code', config.code);
  let response;
  try {
    response = await fetchImpl(url.toString(), {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new Error('No se pudo conectar con el puente de Hydrawise.');
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok || !data) {
    const error = new Error(data?.message || `El puente de Hydrawise respondió con error ${response.status}.`);
    error.code = data?.error || '';
    error.status = response.status;
    throw error;
  }
  return data;
}

export function setupHydrawise({ code, apiKey, controllerId = '', fetchImpl = globalThis.fetch } = {}) {
  return requestBridge('/setup', {
    method: 'POST',
    fetchImpl,
    body: { code, apiKey, controllerId },
  });
}

export function fetchHydrawiseStatus(config, fetchImpl = globalThis.fetch) {
  return requestBridge('/status', { config, fetchImpl });
}

export function fetchHydrawiseEvents(config, fetchImpl = globalThis.fetch) {
  return requestBridge('/events', { config, fetchImpl });
}

export function switchHydrawiseController({ code, controllerId, fetchImpl = globalThis.fetch } = {}) {
  return requestBridge('/select', {
    method: 'POST',
    fetchImpl,
    body: { code, controllerId },
  });
}

/**
 * Convierte los riegos completados que llegan del puente en registros de
 * irrigación de Surco. La duración es la que aporta Hydrawise; los litros solo
 * se guardan cuando el mapeo indica un caudal de zona. Si no, se dejan en 0 para
 * que el balance use el caudal total del bancal y su eficiencia. El riego de una
 * parcela se guarda sin bancal: el balance lo trata como recarga completa de
 * todos los bancales de esa parcela.
 */
export function buildHydrawiseIrrigationRecords(events, configInput, state, now = new Date().toISOString()) {
  const config = normalizeHydrawiseConfig(configInput, state);
  const zones = new Map(config.zones.map((zone) => [zone.relayId, zone]));
  const existingIds = new Set((state?.irrigations || []).map((entry) => entry.externalId).filter(Boolean));
  const seen = new Set();
  const records = [];
  const result = { records, skippedUnmapped: 0, skippedDuplicate: 0, skippedInvalid: 0 };
  for (const event of Array.isArray(events) ? events : []) {
    if (!event || typeof event !== 'object') {
      result.skippedInvalid += 1;
      continue;
    }
    const relayId = event.relayId !== null && event.relayId !== undefined ? String(event.relayId) : '';
    const externalId = event.id ? String(event.id) : '';
    const minutes = Math.max(0, Number(event.minutes) || 0);
    const date = localDate(event.startedAt);
    if (!relayId || !externalId || !date || minutes <= 0) {
      result.skippedInvalid += 1;
      continue;
    }
    if (existingIds.has(externalId) || seen.has(externalId)) {
      result.skippedDuplicate += 1;
      continue;
    }
    const mapping = zones.get(relayId);
    if (!mapping) {
      result.skippedUnmapped += 1;
      continue;
    }
    const parcel = (state?.parcels || []).find((item) => item.id === mapping.parcelId);
    if (!parcel) {
      result.skippedUnmapped += 1;
      continue;
    }
    const liters = mapping.flowLh != null
      ? Math.max(0, minutes / 60 * mapping.flowLh * DEFAULT_DRIP_EFFICIENCY)
      : 0;
    const zoneName = String(event.zoneName || `Zona ${event.relay || relayId}`).slice(0, 80);
    const notes = `Hydrawise · ${zoneName}${event.estimated ? ' · duración estimada' : ''}`.slice(0, 500);
    records.push({
      id: uid('irrigation'),
      date,
      season: Number(date.slice(0, 4)) || Number(state?.settings?.season) || new Date().getFullYear(),
      parcelId: parcel.id,
      bedId: null,
      method: 'drip',
      minutes: Math.round(minutes * 100) / 100,
      liters: Math.round(liters * 100) / 100,
      notes,
      source: 'hydrawise',
      externalId,
      zoneId: relayId,
      estimated: Boolean(event.estimated),
      createdAt: now,
      updatedAt: now,
    });
    seen.add(externalId);
  }
  return result;
}
