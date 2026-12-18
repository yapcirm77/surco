const DB_NAME = 'surco-backups';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const META_KEY = 'surco.backup.meta.v1';
const MAX_BACKUPS = 8;
const MIN_INTERVAL_MS = 2 * 60 * 1000;

let dbPromise = null;
let lastQueuedAt = 0;
let lastQueuedRaw = '';

function hasIndexedDb() {
  return typeof indexedDB !== 'undefined';
}

function openDb() {
  if (!hasIndexedDb()) return Promise.reject(new Error('IndexedDB no está disponible.'));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('No se pudo abrir la base de copias.'));
    });
  }
  return dbPromise;
}

async function run(mode, operation) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    let result;
    try {
      result = operation(store);
    } catch (error) {
      reject(error);
      return;
    }
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error || new Error('Error en la copia automática.'));
    transaction.onabort = () => reject(transaction.error || new Error('Copia automática cancelada.'));
  });
}

function readMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMeta(patch) {
  const next = { ...readMeta(), ...patch };
  try {
    localStorage.setItem(META_KEY, JSON.stringify(next));
  } catch {
    // La copia automática no debe impedir guardar el estado principal.
  }
  return next;
}

export function getBackupMeta() {
  return readMeta();
}

export function markManualExport() {
  return writeMeta({ lastManualExportAt: new Date().toISOString() });
}

export function backupStorageAvailable() {
  return hasIndexedDb();
}

async function saveSnapshot(state, reason) {
  if (!hasIndexedDb() || !state) return null;
  const payload = JSON.stringify(state);
  const createdAt = new Date().toISOString();
  const record = {
    createdAt,
    reason,
    size: payload.length,
    state: payload,
  };
  await run('readwrite', (store) => {
    store.add(record);
    const request = store.getAll();
    request.onsuccess = () => {
      const all = request.result
        .map((item) => ({ id: item.id, createdAt: item.createdAt }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      for (const extra of all.slice(MAX_BACKUPS)) store.delete(extra.id);
    };
    return null;
  });
  writeMeta({ lastAutoBackupAt: createdAt });
  return record;
}

export function queueAutoBackup(previousRaw) {
  if (!hasIndexedDb() || !previousRaw || previousRaw === lastQueuedRaw) return Promise.resolve(null);
  const now = Date.now();
  if (now - lastQueuedAt < MIN_INTERVAL_MS) return Promise.resolve(null);
  let previous;
  try {
    previous = JSON.parse(previousRaw);
  } catch {
    return Promise.resolve(null);
  }
  lastQueuedAt = now;
  lastQueuedRaw = previousRaw;
  return saveSnapshot(previous, 'automática').catch((error) => {
    console.warn('No se pudo guardar la copia automática:', error);
    return null;
  });
}

export async function listBackups() {
  if (!hasIndexedDb()) return [];
  const records = await run('readonly', (store) => {
    const request = store.getAll();
    let value = [];
    request.onsuccess = () => {
      value = request.result.map(({ state, ...meta }) => meta);
    };
    return { get value() { return value; } };
  });
  return records.value
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((item) => ({ ...item, size: Number(item.size) || 0 }));
}

export async function getBackup(id) {
  if (!hasIndexedDb()) return null;
  const record = await new Promise((resolve, reject) => {
    openDb().then((db) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(Number(id));
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('No se pudo leer la copia.'));
    }).catch(reject);
  });
  return record;
}

export async function deleteBackup(id) {
  if (!hasIndexedDb()) return false;
  await run('readwrite', (store) => {
    store.delete(Number(id));
    return null;
  });
  return true;
}

export async function clearBackups() {
  if (!hasIndexedDb()) return false;
  await run('readwrite', (store) => {
    store.clear();
    return null;
  });
  return true;
}

export async function storageStatus() {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, persisted: false, usage: 0, quota: 0 };
  }
  let persisted = false;
  let estimate = {};
  try {
    persisted = await navigator.storage.persisted();
    estimate = await navigator.storage.estimate();
  } catch {
    // Algunos navegadores limitan la API de almacenamiento.
  }
  return {
    supported: true,
    persisted: Boolean(persisted),
    usage: Number(estimate.usage) || 0,
    quota: Number(estimate.quota) || 0,
  };
}

export async function requestPersistentStorage() {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
