import { createInitialState, normalizeState } from './seed.js';
import { queueAutoBackup } from './backups.js';
import {
  ensurePhotoIds,
  hydrateStatePhotos,
  persistStatePhotos,
  stripStatePhotos,
} from './photos.js';
import { captureSyncFingerprints, recordSyncChanges } from './sync.js';

export const STORAGE_KEY = 'surco.state.v1';

const HAD_STORED_STATE = (() => {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
})();

let state = null;
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeState(JSON.parse(raw));
    }
  } catch (error) {
    console.warn('No se pudo leer el estado guardado:', error);
  }
  return createInitialState({ demo: true });
}

function persist() {
  try {
    const previousRaw = localStorage.getItem(STORAGE_KEY);
    ensurePhotoIds(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stripStatePhotos(state)));
    if (previousRaw) queueAutoBackup(previousRaw);
    persistStatePhotos(state).catch((error) => {
      console.warn('No se pudieron guardar las fotos en IndexedDB:', error);
    });
  } catch (error) {
    console.warn('No se pudo guardar el estado:', error);
  }
}

function notify() {
  for (const listener of listeners) {
    try {
      listener(state);
    } catch (error) {
      console.error('Error en un listener del store:', error);
    }
  }
}

export function getState() {
  if (!state) {
    state = load();
    try {
      if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // El estado en memoria sigue funcionando aunque el navegador bloquee el almacenamiento.
    }
  }
  return state;
}

export function hadStoredState() {
  return HAD_STORED_STATE;
}

export async function hydratePhotos() {
  const current = getState();
  try {
    await hydrateStatePhotos(current);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stripStatePhotos(current)));
    } catch {
      // El almacenamiento local puede estar lleno o bloqueado.
    }
  } catch (error) {
    console.warn('No se pudieron cargar las fotos de IndexedDB:', error);
  }
  return current;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function update(mutator) {
  const current = getState();
  const syncBefore = captureSyncFingerprints(current);
  const result = mutator(current);
  recordSyncChanges(syncBefore, current);
  persist();
  notify();
  return result;
}

export function replaceState(nextState) {
  state = normalizeState(nextState);
  persist();
  notify();
  return state;
}

export function resetToInitial({ demo = true } = {}) {
  state = createInitialState({ demo });
  persist();
  notify();
  return state;
}
