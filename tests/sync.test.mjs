import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
const mockStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
  clear: () => memory.clear(),
};
Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true, writable: true });

const actions = await import('../js/actions.js');
const store = await import('../js/store.js');
const { createInitialState } = await import('../js/seed.js');
const { SYNC_COLLECTIONS, decryptJson, encryptJson, mergeStates } = await import('../js/sync.js');

test('cifra y descifra un estado con AES-GCM', async () => {
  const payload = { app: 'surco', state: { settings: { farmName: 'Huerto cifrado' } } };
  const bytes = await encryptJson(payload, 'frase-de-prueba-123');
  const decoded = await decryptJson(bytes, 'frase-de-prueba-123');
  assert.deepEqual(decoded, payload);
  await assert.rejects(() => decryptJson(bytes, 'frase-incorrecta'), /frase de cifrado no es correcta/i);
});

test('fusiona estados por entidad, respeta el más reciente y los borrados', () => {
  const local = createInitialState({ demo: false });
  const remote = createInitialState({ demo: false });
  local.settings.farmName = 'Huerto local';
  remote.settings.farmName = 'Huerto remoto';
  local.syncMeta = { settings: '2027-01-02T10:00:00.000Z' };
  remote.syncMeta = { settings: '2027-01-01T10:00:00.000Z' };
  local.climate = { name: 'Clima local' };
  remote.climate = { name: 'Clima remoto' };
  local.syncMeta.climate = '2027-01-02T10:00:00.000Z';
  remote.syncMeta.climate = '2027-01-01T10:00:00.000Z';
  local.parcels = [{ id: 'p1', name: 'Parcela local', color: '#4f8a5b', notes: '' }];
  remote.parcels = [
    { id: 'p1', name: 'Parcela remota', color: '#4f8a5b', notes: '' },
    { id: 'p2', name: 'Parcela remota 2', color: '#c46a3a', notes: '' },
  ];
  local.syncMeta.parcels = { p1: '2027-01-02T10:00:00.000Z' };
  remote.syncMeta.parcels = {
    p1: '2027-01-01T10:00:00.000Z',
    p2: '2027-01-03T10:00:00.000Z',
  };
  local.taskProgress = { t1: true };
  remote.taskProgress = { t2: true };
  const merged = mergeStates(local, remote);
  assert.equal(merged.settings.farmName, 'Huerto local');
  assert.equal(merged.climate.name, 'Clima local');
  assert.equal(merged.parcels.find((parcel) => parcel.id === 'p1').name, 'Parcela local');
  assert.ok(merged.parcels.some((parcel) => parcel.id === 'p2'));
  assert.equal(merged.taskProgress.t1, true);
  assert.equal(merged.taskProgress.t2, true);

  local.syncTombstones = { parcels: { p2: '2027-01-04T10:00:00.000Z' } };
  const withTombstone = mergeStates(local, remote);
  assert.ok(!withTombstone.parcels.some((parcel) => parcel.id === 'p2'));
  assert.equal(withTombstone.syncTombstones.parcels.p2, '2027-01-04T10:00:00.000Z');
});

test('los frutales se fusionan por entidad como el resto de colecciones', () => {
  assert.ok(SYNC_COLLECTIONS.includes('fruitTrees'));
  const local = createInitialState({ demo: false });
  const remote = createInitialState({ demo: false });
  local.fruitTrees = [{
    id: 'fruit-local', parcelId: 'p1', speciesId: 'aguacate', species: 'Aguacate',
    count: 2, updatedAt: '2027-01-02T10:00:00.000Z',
  }];
  remote.fruitTrees = [{
    id: 'fruit-remoto', parcelId: 'p1', speciesId: 'guayaba', species: 'Guayaba',
    count: 1, updatedAt: '2027-01-02T10:00:00.000Z',
  }];
  const merged = mergeStates(local, remote);
  assert.deepEqual(merged.fruitTrees.map((fruit) => fruit.id).sort(), ['fruit-local', 'fruit-remoto']);
});

test('las cosechas de frutales se sincronizan y fusionan como el resto de colecciones', () => {
  assert.ok(SYNC_COLLECTIONS.includes('fruitHarvests'));
  const local = createInitialState({ demo: false });
  const remote = createInitialState({ demo: false });
  local.fruitHarvests = [{
    id: 'harvest-local', fruitId: 'fruit-local', date: '2030-11-01', kg: 2, updatedAt: '2031-01-02T10:00:00.000Z',
  }];
  remote.fruitHarvests = [{
    id: 'harvest-remoto', fruitId: 'fruit-remoto', date: '2030-11-02', kg: 3, updatedAt: '2031-01-02T10:00:00.000Z',
  }];
  const merged = mergeStates(local, remote);
  assert.deepEqual(merged.fruitHarvests.map((item) => item.id).sort(), ['harvest-local', 'harvest-remoto']);
});

test('el store registra cambios y borrados para la sincronización', () => {
  memory.clear();
  store.resetToInitial({ demo: false });
  const parcel = actions.addParcel({ name: 'Parcela sync', color: '#4f8a5b', notes: '' });
  let state = store.getState();
  assert.ok(state.syncMeta.parcels[parcel.id]);
  actions.updateParcel(parcel.id, { name: 'Parcela sync 2', color: '#4f8a5b', notes: '' });
  state = store.getState();
  assert.ok(state.syncMeta.parcels[parcel.id]);
  actions.deleteParcel(parcel.id);
  state = store.getState();
  assert.ok(state.syncTombstones.parcels[parcel.id]);
  assert.equal(state.syncMeta.parcels[parcel.id], undefined);
  actions.updateClimate({ name: 'Clima de prueba', noFrost: true });
  state = store.getState();
  assert.ok(state.syncMeta.climate);
});
