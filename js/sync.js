import { uid } from './utils.js';

const CONFIG_KEY = 'surco.sync.v1';
const MAGIC = new TextEncoder().encode('SURCO1');
const SALT_BYTES = 16;
const IV_BYTES = 12;
const ITERATIONS = 120000;

function defaultConfig() {
  return {
    url: '',
    username: '',
    password: '',
    passphrase: '',
    userName: '',
    deviceId: '',
    auto: false,
    lastUploadAt: '',
    lastDownloadAt: '',
    lastSyncAt: '',
    lastError: '',
  };
}

export function readSyncConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return { ...defaultConfig(), ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return defaultConfig();
  }
}

export function saveSyncConfig(patch) {
  const next = { ...readSyncConfig(), ...patch };
  if (!next.deviceId) next.deviceId = uid('device');
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
  } catch {
    throw new Error('No se pudo guardar la configuración de sincronización.');
  }
  return next;
}

export function clearSyncConfig() {
  try {
    localStorage.removeItem(CONFIG_KEY);
  } catch {
    // Sin configuración guardada.
  }
}

export function syncConfigured(config = readSyncConfig()) {
  return Boolean(String(config.url || '').trim() && String(config.passphrase || '').trim());
}

function cryptoAvailable() {
  return typeof crypto !== 'undefined' && Boolean(crypto.subtle);
}

async function deriveKey(passphrase, salt) {
  if (!cryptoAvailable()) {
    throw new Error('Este navegador no permite cifrar. Abre Surco con HTTPS o desde localhost.');
  }
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptJson(data, passphrase) {
  if (!String(passphrase || '').trim()) throw new Error('Escribe una frase de cifrado.');
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(data)),
  );
  const out = new Uint8Array(MAGIC.length + SALT_BYTES + IV_BYTES + cipher.byteLength);
  out.set(MAGIC, 0);
  out.set(salt, MAGIC.length);
  out.set(iv, MAGIC.length + SALT_BYTES);
  out.set(new Uint8Array(cipher), MAGIC.length + SALT_BYTES + IV_BYTES);
  return out;
}

export async function decryptJson(bytes, passphrase) {
  if (!String(passphrase || '').trim()) throw new Error('Escribe la frase de cifrado.');
  if (!cryptoAvailable()) {
    throw new Error('Este navegador no permite descifrar. Abre Surco con HTTPS o desde localhost.');
  }
  const all = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const magic = all.slice(0, MAGIC.length);
  if (magic.length !== MAGIC.length || magic.some((value, index) => value !== MAGIC[index])) {
    throw new Error('La copia remota no tiene el formato de Surco.');
  }
  const salt = all.slice(MAGIC.length, MAGIC.length + SALT_BYTES);
  const iv = all.slice(MAGIC.length + SALT_BYTES, MAGIC.length + SALT_BYTES + IV_BYTES);
  const cipher = all.slice(MAGIC.length + SALT_BYTES + IV_BYTES);
  try {
    const key = await deriveKey(passphrase, salt);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new Error('La frase de cifrado no es correcta o la copia remota está dañada.');
  }
}

function base64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function authHeader(config) {
  if (!config.username && !config.password) return {};
  return { Authorization: `Basic ${base64Utf8(`${config.username || ''}:${config.password || ''}`)}` };
}

async function request(config, method, body, options = {}) {
  const url = String(config.url || '').trim();
  if (!url) throw new Error('Indica la URL del archivo remoto.');
  const headers = {
    ...authHeader(config),
    ...(options.headers || {}),
  };
  if (body) headers['Content-Type'] = 'application/octet-stream';
  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body,
      cache: 'no-store',
      credentials: 'omit',
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor WebDAV. Comprueba la URL y que permita CORS.');
  }
  if (!response.ok) {
    const error = new Error(
      response.status === 404
        ? 'No existe todavía una copia remota en esa URL.'
        : response.status === 401 || response.status === 403
          ? 'El servidor WebDAV rechazó las credenciales.'
          : response.status === 409 || response.status === 412
            ? 'Otro dispositivo cambió la copia remota. Vuelve a sincronizar para fusionar los cambios.'
            : `El servidor WebDAV respondió con error ${response.status}.`,
    );
    error.status = response.status;
    if (response.status === 409 || response.status === 412) error.code = 'conflict';
    throw error;
  }
  return response;
}

export async function uploadSnapshot(config, snapshot, options = {}) {
  if (!syncConfigured(config)) throw new Error('Completa la URL y la frase de cifrado antes de subir.');
  const encrypted = await encryptJson(snapshot, config.passphrase);
  const headers = {};
  if (options.ifMatch) headers['If-Match'] = options.ifMatch;
  await request(config, 'PUT', encrypted, { headers });
  return { bytes: encrypted.byteLength };
}

export async function downloadSnapshot(config) {
  const { data } = await downloadSnapshotWithMeta(config);
  return data;
}

export async function downloadSnapshotWithMeta(config) {
  if (!syncConfigured(config)) throw new Error('Completa la URL y la frase de cifrado antes de descargar.');
  const response = await request(config, 'GET');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const data = await decryptJson(bytes, config.passphrase);
  if (!data || data.app !== 'surco' || !data.state || typeof data.state !== 'object') {
    throw new Error('La copia remota no contiene datos válidos de Surco.');
  }
  return {
    data,
    etag: response.headers.get('etag') || '',
    lastModified: response.headers.get('last-modified') || '',
  };
}

export const SYNC_COLLECTIONS = [
  'parcels',
  'beds',
  'crops',
  'varieties',
  'itineraries',
  'plantings',
  'harvests',
  'labor',
  'costs',
  'notes',
  'manualTasks',
  'seedStock',
  'nurseryBatches',
  'bedCovers',
  'associations',
  'sales',
];

export const SYNC_OBJECTS = ['taskProgress', 'saleMappings'];

function syncMap(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function syncTimestamp(value) {
  if (!value) return 0;
  const parsed = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function laterTimestamp(left, right) {
  return syncTimestamp(left) >= syncTimestamp(right) ? left : right;
}

function entityTimestamp(entity) {
  return entity?.updatedAt || entity?.createdAt || entity?.date || '';
}

export function captureSyncFingerprints(state) {
  const collections = {};
  const objects = {};
  for (const name of SYNC_COLLECTIONS) {
    const map = new Map();
    for (const item of Array.isArray(state?.[name]) ? state[name] : []) {
      if (item && item.id != null) map.set(String(item.id), JSON.stringify(item));
    }
    collections[name] = map;
  }
  for (const name of SYNC_OBJECTS) {
    const map = new Map();
    for (const [key, value] of Object.entries(syncMap(state?.[name]))) {
      map.set(String(key), JSON.stringify(value));
    }
    objects[name] = map;
  }
  return {
    settings: JSON.stringify(state?.settings || {}),
    climate: JSON.stringify(state?.climate || {}),
    collections,
    objects,
  };
}

export function recordSyncChanges(before, state, now = new Date().toISOString()) {
  const meta = syncMap(state.syncMeta);
  const tombstones = syncMap(state.syncTombstones);
  state.syncMeta = meta;
  state.syncTombstones = tombstones;
  if (before.settings !== JSON.stringify(state.settings || {})) meta.settings = now;
  if (before.climate !== JSON.stringify(state.climate || {})) meta.climate = now;
  for (const name of SYNC_COLLECTIONS) {
    const beforeMap = before.collections[name] || new Map();
    const afterMap = new Map();
    for (const item of Array.isArray(state[name]) ? state[name] : []) {
      if (!item || !item.id) continue;
      const id = String(item.id);
      afterMap.set(id, JSON.stringify(item));
    }
    const collectionMeta = meta[name] && typeof meta[name] === 'object' ? meta[name] : {};
    const collectionTombstones = tombstones[name] && typeof tombstones[name] === 'object' ? tombstones[name] : {};
    meta[name] = collectionMeta;
    tombstones[name] = collectionTombstones;
    for (const [id, fingerprint] of afterMap) {
      if (beforeMap.get(id) !== fingerprint) collectionMeta[id] = now;
    }
    for (const id of beforeMap.keys()) {
      if (!afterMap.has(id)) {
        collectionTombstones[id] = now;
        delete collectionMeta[id];
      }
    }
  }
  for (const name of SYNC_OBJECTS) {
    const beforeMap = before.objects[name] || new Map();
    const afterMap = new Map();
    for (const [key, value] of Object.entries(syncMap(state[name]))) {
      afterMap.set(String(key), JSON.stringify(value));
    }
    const objectMeta = meta[name] && typeof meta[name] === 'object' ? meta[name] : {};
    const objectTombstones = tombstones[name] && typeof tombstones[name] === 'object' ? tombstones[name] : {};
    meta[name] = objectMeta;
    tombstones[name] = objectTombstones;
    for (const [key, fingerprint] of afterMap) {
      if (beforeMap.get(key) !== fingerprint) objectMeta[key] = now;
    }
    for (const key of beforeMap.keys()) {
      if (!afterMap.has(key)) {
        objectTombstones[key] = now;
        delete objectMeta[key];
      }
    }
  }
}

export function mergeStates(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  const merged = { ...local };
  const localMeta = syncMap(local.syncMeta);
  const remoteMeta = syncMap(remote.syncMeta);
  const localTombstones = syncMap(local.syncTombstones);
  const remoteTombstones = syncMap(remote.syncTombstones);
  const mergedMeta = {
    settings: laterTimestamp(localMeta.settings, remoteMeta.settings),
    climate: laterTimestamp(localMeta.climate, remoteMeta.climate),
  };
  const mergedTombstones = {};
  merged.settings = syncTimestamp(remoteMeta.settings) > syncTimestamp(localMeta.settings)
    ? remote.settings
    : local.settings;
  merged.climate = syncTimestamp(remoteMeta.climate) > syncTimestamp(localMeta.climate)
    ? remote.climate
    : local.climate;
  for (const name of SYNC_COLLECTIONS) {
    const localList = Array.isArray(local[name]) ? local[name] : [];
    const remoteList = Array.isArray(remote[name]) ? remote[name] : [];
    const localMap = new Map(localList.filter((item) => item?.id).map((item) => [String(item.id), item]));
    const remoteMap = new Map(remoteList.filter((item) => item?.id).map((item) => [String(item.id), item]));
    const localCollectionMeta = syncMap(localMeta[name]);
    const remoteCollectionMeta = syncMap(remoteMeta[name]);
    const localCollectionTombstones = syncMap(localTombstones[name]);
    const remoteCollectionTombstones = syncMap(remoteTombstones[name]);
    const mergedCollectionMeta = {};
    const mergedCollectionTombstones = {};
    const order = [
      ...localMap.keys(),
      ...[...remoteMap.keys()].filter((id) => !localMap.has(id)),
    ];
    const result = [];
    for (const id of order) {
      const localEntity = localMap.get(id);
      const remoteEntity = remoteMap.get(id);
      const localTs = syncTimestamp(localCollectionMeta[id] || entityTimestamp(localEntity));
      const remoteTs = syncTimestamp(remoteCollectionMeta[id] || entityTimestamp(remoteEntity));
      const tombstone = laterTimestamp(localCollectionTombstones[id], remoteCollectionTombstones[id]);
      const tombstoneTs = syncTimestamp(tombstone);
      if (tombstone) mergedCollectionTombstones[id] = tombstone;
      if (tombstone && tombstoneTs > Math.max(localTs, remoteTs)) continue;
      const chosen = localEntity && remoteEntity
        ? (remoteTs > localTs ? remoteEntity : localEntity)
        : localEntity || remoteEntity;
      if (!chosen) continue;
      result.push(chosen);
      mergedCollectionMeta[id] = laterTimestamp(
        localCollectionMeta[id] || entityTimestamp(localEntity),
        remoteCollectionMeta[id] || entityTimestamp(remoteEntity),
      );
    }
    merged[name] = result;
    mergedMeta[name] = mergedCollectionMeta;
    mergedTombstones[name] = mergedCollectionTombstones;
  }
  for (const name of SYNC_OBJECTS) {
    const localObject = syncMap(local[name]);
    const remoteObject = syncMap(remote[name]);
    const localObjectMeta = syncMap(localMeta[name]);
    const remoteObjectMeta = syncMap(remoteMeta[name]);
    const localObjectTombstones = syncMap(localTombstones[name]);
    const remoteObjectTombstones = syncMap(remoteTombstones[name]);
    const mergedObject = {};
    const mergedObjectMeta = {};
    const mergedObjectTombstones = {};
    const keys = new Set([...Object.keys(localObject), ...Object.keys(remoteObject)]);
    for (const key of keys) {
      const localTs = syncTimestamp(localObjectMeta[key]);
      const remoteTs = syncTimestamp(remoteObjectMeta[key]);
      const tombstone = laterTimestamp(localObjectTombstones[key], remoteObjectTombstones[key]);
      const tombstoneTs = syncTimestamp(tombstone);
      if (tombstone) mergedObjectTombstones[key] = tombstone;
      if (tombstone && tombstoneTs > Math.max(localTs, remoteTs)) continue;
      const hasLocal = Object.prototype.hasOwnProperty.call(localObject, key);
      const hasRemote = Object.prototype.hasOwnProperty.call(remoteObject, key);
      if (!hasLocal && !hasRemote) continue;
      if (hasLocal && hasRemote) {
        mergedObject[key] = remoteTs > localTs ? remoteObject[key] : localObject[key];
      } else {
        mergedObject[key] = hasLocal ? localObject[key] : remoteObject[key];
      }
      mergedObjectMeta[key] = laterTimestamp(localObjectMeta[key], remoteObjectMeta[key]);
    }
    merged[name] = mergedObject;
    mergedMeta[name] = mergedObjectMeta;
    mergedTombstones[name] = mergedObjectTombstones;
  }
  merged.version = Math.max(Number(local.version) || 0, Number(remote.version) || 0) || 1;
  merged.catalogVersion = Math.max(Number(local.catalogVersion) || 0, Number(remote.catalogVersion) || 0);
  merged.syncMeta = mergedMeta;
  merged.syncTombstones = mergedTombstones;
  return merged;
}
