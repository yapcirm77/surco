import { uid } from './utils.js';

const DB_NAME = 'surco-photos';
const DB_VERSION = 1;
const STORE_NAME = 'photos';

const photoCache = new Map();
const persistedPhotos = new Map();
let dbPromise = null;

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
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('No se pudo abrir el almacén de fotos.'));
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
    transaction.onerror = () => reject(transaction.error || new Error('Error al guardar una foto.'));
    transaction.onabort = () => reject(transaction.error || new Error('Operación de foto cancelada.'));
  });
}

export function photosAvailable() {
  return hasIndexedDb();
}

export function getPhoto(id) {
  return id ? (photoCache.get(id) || '') : '';
}

export async function savePhoto(id, dataUrl) {
  if (!id || !dataUrl) return false;
  photoCache.set(id, dataUrl);
  if (!hasIndexedDb()) return false;
  if (persistedPhotos.get(id) === dataUrl) return true;
  await run('readwrite', (store) => {
    store.put({ id, data: dataUrl, updatedAt: new Date().toISOString() });
    return null;
  });
  persistedPhotos.set(id, dataUrl);
  return true;
}

export async function deletePhoto(id) {
  if (!id) return false;
  photoCache.delete(id);
  persistedPhotos.delete(id);
  if (!hasIndexedDb()) return false;
  await run('readwrite', (store) => {
    store.delete(id);
    return null;
  });
  return true;
}

export async function loadPhotos() {
  if (!hasIndexedDb()) return photoCache;
  const records = await run('readonly', (store) => {
    const request = store.getAll();
    let value = [];
    request.onsuccess = () => { value = request.result; };
    return { get value() { return value; } };
  });
  photoCache.clear();
  persistedPhotos.clear();
  for (const record of records.value || []) {
    if (!record?.id || !record?.data) continue;
    photoCache.set(record.id, record.data);
    persistedPhotos.set(record.id, record.data);
  }
  return photoCache;
}

export function ensurePhotoIds(state) {
  for (const note of state?.notes || []) {
    if (note.photo && !note.photoId) note.photoId = uid('photo');
  }
  for (const entry of state?.scouting || []) {
    if (!Array.isArray(entry.photos)) entry.photos = [];
    if (!Array.isArray(entry.photoIds)) entry.photoIds = [];
    for (let index = 0; index < entry.photos.length; index += 1) {
      if (entry.photos[index] && !entry.photoIds[index]) entry.photoIds[index] = uid('photo');
    }
  }
}

export async function persistStatePhotos(state) {
  const notes = Array.isArray(state?.notes) ? state.notes : [];
  const jobs = [];
  for (const note of notes) {
    if (!note.photo) continue;
    if (!note.photoId) note.photoId = uid('photo');
    jobs.push(savePhoto(note.photoId, note.photo));
  }
  for (const entry of state?.scouting || []) {
    if (!Array.isArray(entry.photos)) entry.photos = [];
    if (!Array.isArray(entry.photoIds)) entry.photoIds = [];
    for (let index = 0; index < entry.photos.length; index += 1) {
      if (!entry.photos[index]) continue;
      if (!entry.photoIds[index]) entry.photoIds[index] = uid('photo');
      jobs.push(savePhoto(entry.photoIds[index], entry.photos[index]));
    }
  }
  await Promise.all(jobs);
}

export async function hydrateStatePhotos(state) {
  await loadPhotos();
  for (const note of state?.notes || []) {
    if (note.photoId && !note.photo) {
      const data = photoCache.get(note.photoId);
      if (data) note.photo = data;
    }
    if (note.photo && !note.photoId) note.photoId = uid('photo');
  }
  for (const entry of state?.scouting || []) {
    if (!Array.isArray(entry.photoIds)) entry.photoIds = [];
    if (!Array.isArray(entry.photos)) entry.photos = [];
    if (entry.photoIds.length) {
      entry.photos = entry.photoIds.map((id, index) => photoCache.get(id) || entry.photos[index] || '');
    }
  }
  await persistStatePhotos(state);
  return state;
}

/**
 * Devuelve una copia del estado sin las imágenes. El localStorage guarda solo
 * las referencias (photoId); las fotos viven en IndexedDB.
 */
export function stripStatePhotos(state) {
  return {
    ...state,
    notes: (state?.notes || []).map((note) => ({ ...note, photo: '' })),
    scouting: (state?.scouting || []).map((entry) => ({ ...entry, photos: [] })),
  };
}
