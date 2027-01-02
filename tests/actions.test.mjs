import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Entorno mínimo para el store (localStorage) antes de usar las acciones.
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
const model = await import('../js/model.js');
const { BUILTIN_CROPS } = await import('../js/seed.js');
const { MAP_BOARD_WIDTH, MAP_CARD_WIDTH, NOTE_PHOTO_MAX_CHARS } = await import('../js/constants.js');

function fresh() {
  memory.clear();
  store.resetToInitial({ demo: false });
  const state = store.getState();
  state.settings.season = 2030;
  return state;
}

function addBasicFarm() {
  const parcel = actions.addParcel({ name: 'Huerto', color: '#4f8a5b', notes: '' });
  const bed = actions.addBed({ parcelId: parcel.id, name: 'Bancal 1', lengthM: 8, widthM: 1.2, notes: '' });
  return { parcel, bed };
}

beforeEach(() => {
  fresh();
});

test('crear y editar parcela y bancal', () => {
  const { parcel, bed } = addBasicFarm();
  assert.equal(store.getState().parcels.length, 1);
  assert.equal(store.getState().beds.length, 1);
  actions.updateParcel(parcel.id, { name: 'Huerto grande', color: '#c46a3a', notes: 'Nota' });
  actions.updateBed(bed.id, { parcelId: parcel.id, name: 'Bancal A', lengthM: 10, widthM: 1.5, notes: 'Sol' });
  const state = store.getState();
  assert.equal(state.parcels[0].name, 'Huerto grande');
  assert.equal(state.beds[0].name, 'Bancal A');
  assert.equal(state.beds[0].lengthM, 10);
});

test('crear varios bancales iguales a la vez', () => {
  const parcel = actions.addParcel({ name: 'Parcela', color: '#4f8a5b', notes: '' });
  const created = actions.addBeds({
    parcelId: parcel.id,
    names: ['Bancal 1', 'Bancal 2', 'Bancal 3'],
    lengthM: 10,
    widthM: 1,
    notes: 'Mismo riego',
    sunExposure: 'full',
  });
  assert.equal(created.length, 3);
  const state = store.getState();
  assert.equal(state.beds.length, 3);
  assert.ok(state.beds.every((bed) => bed.parcelId === parcel.id));
  assert.ok(state.beds.every((bed) => bed.lengthM === 10 && bed.widthM === 1));
  assert.deepEqual(state.beds.map((bed) => bed.name), ['Bancal 1', 'Bancal 2', 'Bancal 3']);
});

test('mover y reorganizar parcelas en el mapa', () => {
  const first = actions.addParcel({ name: 'Parcela A', color: '#4f8a5b', notes: '' });
  const second = actions.addParcel({ name: 'Parcela B', color: '#c98a4b', notes: '' });
  actions.addBed({ parcelId: first.id, name: 'Bancal A', lengthM: 4, widthM: 1, notes: '', sunExposure: 'full' });
  assert.deepEqual({ x: first.mapX, y: first.mapY }, { x: 60, y: 60 });
  assert.deepEqual({ x: second.mapX, y: second.mapY }, { x: 460, y: 60 });

  actions.moveParcelMap(first.id, 500, 320);
  let state = store.getState();
  assert.equal(state.parcels.find((parcel) => parcel.id === first.id).mapX, 500);
  assert.equal(state.parcels.find((parcel) => parcel.id === first.id).mapY, 320);

  actions.moveParcelMap(first.id, 9999, -20);
  state = store.getState();
  const clamped = state.parcels.find((parcel) => parcel.id === first.id);
  assert.equal(clamped.mapX, MAP_BOARD_WIDTH - MAP_CARD_WIDTH);
  assert.equal(clamped.mapY, 0);

  actions.autoLayoutMap();
  state = store.getState();
  assert.deepEqual({ x: state.parcels[0].mapX, y: state.parcels[0].mapY }, { x: 60, y: 60 });
  assert.deepEqual({ x: state.parcels[1].mapX, y: state.parcels[1].mapY }, { x: 460, y: 60 });

  actions.deleteParcel(first.id);
  state = store.getState();
  assert.equal(state.beds.some((bed) => bed.parcelId === first.id), false);
  const third = actions.addParcel({ name: 'Parcela C', color: '#3f8f8a', notes: '' });
  assert.deepEqual({ x: third.mapX, y: third.mapY }, { x: 60, y: 60 });
});

test('guardar una siembra calcula fechas y métricas', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate',
    varietyId: 'var-tomate-cherry',
    bedId: bed.id,
    season: 2030,
    sowDate: '2030-02-20',
    lengthM: 8,
    rows: 2,
    daysNursery: 45,
    daysToHarvest: 65,
    harvestDays: 90,
    notes: 'Prueba',
  });
  assert.equal(planting.transplantDate, '2030-04-06');
  assert.equal(planting.harvestStart, '2030-06-10');
  assert.equal(planting.harvestEnd, '2030-09-08');
  const metrics = model.plantingMetrics(store.getState(), planting);
  assert.equal(metrics.plants, 32);
  assert.equal(metrics.areaM2, 9.6);
});

test('mover una siembra a otro bancal actualiza su ubicación', () => {
  const { parcel, bed } = addBasicFarm();
  const secondBed = actions.addBed({ parcelId: parcel.id, name: 'Bancal 2', lengthM: 6, widthM: 1.2, notes: '' });
  const planting = actions.savePlanting({
    cropId: 'lechuga', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, daysNursery: 30, daysToHarvest: 35, harvestDays: 25, notes: '',
  });

  actions.movePlanting(planting.id, secondBed.id);
  assert.equal(store.getState().plantings.find((item) => item.id === planting.id).bedId, secondBed.id);
  assert.throws(() => actions.movePlanting(planting.id, 'bed-inexistente'), /bancal de destino/);
});

test('registrar, editar y eliminar labores y costes', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const labor = actions.saveLabor({
    date: '2030-03-02', description: 'Preparar el bancal', plantingId: planting.id,
    minutes: 30, hourlyRate: 15, notes: 'Con azada',
  });
  assert.equal(labor.cropId, 'tomate');
  assert.equal(labor.cropName, 'Tomate');
  assert.ok(labor.plantingLabel.includes('Tomate'));
  assert.equal(labor.minutes, 30);

  actions.saveLabor({
    date: '2030-03-02', description: 'Preparar el bancal', plantingId: planting.id,
    minutes: 45, hourlyRate: 18, notes: '',
  }, labor.id);
  let state = store.getState();
  assert.equal(state.labor.find((entry) => entry.id === labor.id).minutes, 45);
  assert.equal(state.labor.find((entry) => entry.id === labor.id).hourlyRate, 18);

  const cost = actions.saveCost({
    date: '2030-03-03', description: 'Semillas de tomate', plantingId: planting.id,
    category: 'seeds', amount: 9.5, notes: '',
  });
  assert.equal(cost.cropId, 'tomate');
  assert.ok(cost.plantingLabel.includes('Tomate'));
  assert.equal(cost.amount, 9.5);

  actions.saveCost({
    date: '2030-03-03', description: 'Semillas de tomate', plantingId: null,
    category: 'seeds', amount: 12, notes: '',
  }, cost.id);
  state = store.getState();
  assert.equal(state.costs.find((entry) => entry.id === cost.id).amount, 12);
  assert.equal(state.costs.find((entry) => entry.id === cost.id).plantingId, null);

  actions.deleteLabor(labor.id);
  actions.deleteCost(cost.id);
  state = store.getState();
  assert.equal(state.labor.length, 0);
  assert.equal(state.costs.length, 0);
  assert.throws(() => actions.saveLabor({
    date: '2030-03-02', description: 'Sin tiempo', plantingId: null, minutes: 0, hourlyRate: 12, notes: '',
  }), /tiempo/);
  assert.throws(() => actions.saveCost({
    date: '2030-03-02', description: 'Categoría mala', plantingId: null, category: 'inventada', amount: 5, notes: '',
  }), /categoría/);
});

test('eliminar una siembra conserva labores y costes como históricos', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'lechuga', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, daysNursery: 30, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  const labor = actions.saveLabor({
    date: '2030-03-02', description: 'Sembrar', plantingId: planting.id,
    minutes: 20, hourlyRate: 12, notes: '',
  });
  const cost = actions.saveCost({
    date: '2030-03-02', description: 'Semillas', plantingId: planting.id,
    category: 'seeds', amount: 4, notes: '',
  });
  actions.deletePlanting(planting.id);
  const state = store.getState();
  const savedLabor = state.labor.find((entry) => entry.id === labor.id);
  const savedCost = state.costs.find((entry) => entry.id === cost.id);
  assert.equal(savedLabor.plantingId, null);
  assert.equal(savedLabor.cropId, 'lechuga');
  assert.ok(savedLabor.plantingLabel.includes('Lechuga'));
  assert.equal(savedCost.plantingId, null);
  assert.equal(savedCost.cropId, 'lechuga');
  assert.ok(savedCost.plantingLabel.includes('Lechuga'));
});

test('edición por lotes: mover, desplazar fechas, cambiar temporada y eliminar', () => {
  const { parcel, bed } = addBasicFarm();
  const secondBed = actions.addBed({ parcelId: parcel.id, name: 'Bancal 2', lengthM: 6, widthM: 1.2, notes: '' });
  const first = actions.savePlanting({
    cropId: 'lechuga', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, daysNursery: 30, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  const second = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });

  assert.equal(actions.batchMovePlantings([first.id, second.id], secondBed.id), 2);
  let state = store.getState();
  assert.ok(state.plantings.every((planting) => planting.bedId === secondBed.id));

  actions.batchShiftPlantings([first.id], 10);
  state = store.getState();
  let moved = state.plantings.find((planting) => planting.id === first.id);
  assert.equal(moved.sowDate, '2030-03-11');
  assert.equal(moved.harvestStart, '2030-05-15');

  const labor = actions.saveLabor({
    date: '2030-03-11', description: 'Labor de lote', plantingId: first.id,
    minutes: 20, hourlyRate: 12, notes: '',
  });
  const cost = actions.saveCost({
    date: '2030-03-11', description: 'Coste de lote', plantingId: first.id,
    category: 'seeds', amount: 3, notes: '',
  });
  actions.batchSetPlantingSeason([first.id], 2031);
  state = store.getState();
  moved = state.plantings.find((planting) => planting.id === first.id);
  assert.equal(moved.season, 2031);
  assert.equal(moved.sowDate, '2031-03-11');
  assert.equal(moved.harvestStart, '2031-05-15');
  assert.equal(state.labor.find((entry) => entry.id === labor.id).season, 2031);
  assert.equal(state.costs.find((entry) => entry.id === cost.id).season, 2031);

  assert.equal(actions.deletePlantings([second.id]), 1);
  state = store.getState();
  assert.ok(!state.plantings.some((planting) => planting.id === second.id));
  assert.throws(() => actions.batchShiftPlantings([first.id], 0), /distinto de cero/);
});

test('duplicar temporada copia siembras e itinerarios sin copiar registros', () => {
  const { bed } = addBasicFarm();
  const itinerary = actions.addItinerary({ name: 'Rutina duplicada', description: '' });
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: 'Nota de cultivo',
    itineraryIds: [itinerary.id],
  });
  actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 2, unit: 'kg',
    quality: 'Buena', workMinutes: 30, notes: '',
  });
  actions.saveNote({ date: '2030-05-01', title: 'Nota de temporada', text: '', plantingId: planting.id, photo: '' });
  actions.saveLabor({
    date: '2030-03-01', description: 'Labor de temporada', plantingId: planting.id,
    minutes: 30, hourlyRate: 12, notes: '',
  });
  actions.saveCost({
    date: '2030-03-01', description: 'Coste de temporada', plantingId: planting.id,
    category: 'seeds', amount: 5, notes: '',
  });
  const before = store.getState();

  assert.equal(actions.duplicateSeason({ fromSeason: 2030, toSeason: 2031 }), 1);
  const state = store.getState();
  const copy = state.plantings.find((item) => item.season === 2031);
  assert.ok(copy);
  assert.notEqual(copy.id, planting.id);
  assert.equal(copy.cropId, planting.cropId);
  assert.equal(copy.bedId, bed.id);
  assert.equal(copy.sowDate, '2031-02-20');
  assert.deepEqual(copy.itineraryIds, [itinerary.id]);
  assert.equal(state.harvests.length, before.harvests.length);
  assert.equal(state.notes.length, before.notes.length);
  assert.equal(state.labor.length, before.labor.length);
  assert.equal(state.costs.length, before.costs.length);
  assert.throws(() => actions.duplicateSeason({ fromSeason: 2030, toSeason: 2030 }), /distinta/);
});

test('exportar CSV del plan, las cosechas y los costes', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 2.5, unit: 'kg',
    quality: 'Buena', workMinutes: 30, notes: 'Cosecha CSV',
  });
  actions.saveHarvest({
    plantingId: planting.id, date: '2029-12-31', quantity: 1, unit: 'kg',
    quality: 'Buena', workMinutes: 15, notes: 'Cosecha 2029',
  });
  actions.saveLabor({
    date: '2030-03-01', description: 'Labor CSV', plantingId: planting.id,
    minutes: 30, hourlyRate: 12, notes: '',
  });
  actions.saveCost({
    date: '2030-03-02', description: 'Coste CSV', plantingId: planting.id,
    category: 'seeds', amount: 5, notes: '',
  });

  const plan = actions.planCsv({ season: 2030 });
  assert.equal(plan.filename, 'surco-plan-2030.csv');
  assert.ok(plan.content.startsWith('Temporada;Cultivo;'));
  assert.ok(plan.content.includes('Tomate'));

  const allHarvests = actions.harvestsCsv({ season: 'all' });
  assert.equal(allHarvests.filename, 'surco-cosechas-todas.csv');
  assert.ok(allHarvests.content.startsWith('Temporada;Fecha;Cultivo;'));
  assert.ok(allHarvests.content.includes('Cosecha CSV'));
  assert.ok(allHarvests.content.includes('2029;2029-12-31;'));
  assert.ok(allHarvests.content.includes('2,5'));

  const harvests2029 = actions.harvestsCsv({ season: 2029 });
  assert.equal(harvests2029.filename, 'surco-cosechas-2029.csv');
  assert.ok(harvests2029.content.includes('2029;2029-12-31;'));
  assert.ok(harvests2029.content.includes('Cosecha 2029'));
  assert.ok(!harvests2029.content.includes('Cosecha CSV'));
  const harvests2030 = actions.harvestsCsv({ season: 2030 });
  assert.equal(harvests2030.filename, 'surco-cosechas-2030.csv');
  assert.ok(harvests2030.content.includes('2030;2030-06-15;'));
  assert.ok(!harvests2030.content.includes('Cosecha 2029'));

  const costs = actions.costsCsv(2030);
  assert.equal(costs.filename, 'surco-costes-2030.csv');
  assert.ok(costs.content.startsWith('Temporada;Fecha;Tipo;'));
  assert.ok(costs.content.includes('Labor CSV'));
  assert.ok(costs.content.includes('Coste CSV'));
  assert.ok(costs.content.includes('Trabajo en cosechas'));
});

test('guardar una siembra de plántula comprada no usa semillero', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, startType: 'bought', daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  assert.equal(planting.startType, 'bought');
  assert.equal(planting.daysNursery, 0);
  assert.equal(planting.transplantDate, null);
  assert.ok(model.allTasks(store.getState(), 2030).some((task) => task.kind === 'planting'));
});

test('una plántula hecha en casa exige días de semillero', () => {
  const { bed } = addBasicFarm();
  assert.throws(() => actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, startType: 'self', daysNursery: 0, daysToHarvest: 65, harvestDays: 90, notes: '',
  }), /día en semillero/);
});

test('el catálogo guarda los parámetros de semillas', () => {
  const crop = actions.addCrop({
    name: 'Cultivo semilla', family: 'Otras', icon: '🌱', color: '#4f8a5b',
    daysNursery: 0, daysToHarvest: 50, harvestDays: 20, spacingCm: 20, rowSpacingCm: 30, yieldKgM2: 1,
    seedsPerGram: 123.4, seedsPerHole: 2, seedExtraPct: 15, trayCells: 104, nurseryLossPct: 12, notes: '',
    water: { initial: 2.5, development: 3.2, mid: 4, late: 3.2 },
    kc: { initial: 0.7, development: 0.85, mid: 1.05, late: 0.9 },
    rootDepthCm: 45, depletionPct: '35',
  });
  assert.equal(crop.seedsPerGram, 123.4);
  assert.equal(crop.seedsPerHole, 2);
  assert.equal(crop.seedExtraPct, 15);
  assert.equal(crop.trayCells, 104);
  assert.equal(crop.nurseryLossPct, 12);
  assert.equal(crop.water.mid, 4);
  assert.equal(crop.water.initial, 2.5);
  assert.equal(crop.kc.mid, 1.05);
  assert.equal(crop.kc.initial, 0.7);
  assert.equal(crop.rootDepthCm, 45);
  assert.equal(crop.depletionPct, 35);

  // Vacío significa "hereda el agotamiento por defecto del bancal".
  const inherited = actions.addCrop({
    name: 'Cultivo sin agotamiento', family: 'Otras', icon: '🌱', color: '#4f8a5b',
    daysNursery: 0, daysToHarvest: 50, harvestDays: 20, spacingCm: 20, rowSpacingCm: 30, yieldKgM2: 1,
    rootDepthCm: 30, depletionPct: '',
  });
  assert.equal(inherited.depletionPct, null);
  actions.updateCrop(crop.id, { ...crop, depletionPct: 5 });
  assert.equal(store.getState().crops.find((item) => item.id === crop.id).depletionPct, 10);
});

test('duplicar una siembra crea un registro nuevo', () => {
  const { bed } = addBasicFarm();
  const first = actions.savePlanting({
    cropId: 'lechuga', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, daysNursery: 30, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  const second = actions.savePlanting({
    cropId: first.cropId, varietyId: first.varietyId, bedId: first.bedId, season: first.season,
    sowDate: first.sowDate, lengthM: first.lengthM, rows: first.rows,
    daysNursery: first.daysNursery, daysToHarvest: first.daysToHarvest, harvestDays: first.harvestDays, notes: first.notes,
  });
  assert.notEqual(first.id, second.id);
  assert.equal(store.getState().plantings.length, 2);
});

test('registrar, editar y eliminar una cosecha', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const harvest = actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 2.5, unit: 'kg',
    quality: 'Buena', workMinutes: 30, notes: 'Primera recolección',
  });
  assert.equal(harvest.quantity, 2.5);
  assert.equal(harvest.unit, 'kg');
  assert.equal(store.getState().harvests.length, 1);
  const edited = actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-16', quantity: 3.25, unit: 'kg',
    quality: 'Excelente', workMinutes: 45, notes: 'Actualizada',
  }, harvest.id);
  assert.equal(edited.quantity, 3.25);
  assert.equal(edited.quality, 'Excelente');
  assert.equal(edited.workMinutes, 45);
  assert.equal(actions.deleteHarvest(harvest.id), true);
  assert.equal(store.getState().harvests.length, 0);
});

test('validar los datos de una cosecha', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  assert.throws(() => actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 0, unit: 'kg',
  }), /mayor que cero/);
  assert.throws(() => actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 1, unit: 'cestas',
  }), /unidad válida/);
  assert.throws(() => actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 1, unit: 'kg', quality: 'Mala',
  }), /calidad/);
  assert.throws(() => actions.saveHarvest({
    plantingId: 'no-existe', date: '2030-06-15', quantity: 1, unit: 'kg',
  }), /siembra válida/);
});

test('marcar tareas automáticas y manuales como hechas', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  actions.addManualTask({ title: 'Comprar semillas', dueDate: '2030-02-01', notes: '' });
  const tasks = model.allTasks(store.getState(), 2030);
  const autoSow = tasks.find((task) => task.id === model.autoTaskId('sow', planting.id));
  const manual = tasks.find((task) => task.title === 'Comprar semillas');
  actions.toggleTask(autoSow);
  actions.toggleTask(manual);
  const updated = model.allTasks(store.getState(), 2030);
  assert.equal(updated.find((task) => task.id === autoSow.id).done, true);
  assert.equal(updated.find((task) => task.id === manual.id).done, true);
  actions.toggleTask(updated.find((task) => task.id === autoSow.id));
  assert.equal(model.allTasks(store.getState(), 2030).find((task) => task.id === autoSow.id).done, false);
});

test('eliminar un bancal elimina sus siembras y el progreso de sus tareas', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  store.update((state) => {
    state.taskProgress[model.autoTaskId('sow', planting.id)] = { done: true, doneAt: 'x' };
  });
  actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 1, unit: 'kg',
    quality: 'Buena', workMinutes: 10, notes: '',
  });
  const result = actions.deleteBed(bed.id);
  assert.equal(result.plantings, 1);
  assert.equal(result.harvests, 1);
  assert.equal(store.getState().plantings.length, 0);
  assert.equal(store.getState().harvests.length, 0);
  assert.deepEqual(store.getState().taskProgress, {});
});

test('eliminar un cultivo elimina variedades y siembras asociadas', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 2, unit: 'kg', quality: 'Buena', workMinutes: 20, notes: '',
  });
  const result = actions.deleteCrop('tomate');
  assert.equal(result.plantings, 1);
  assert.equal(result.harvests, 1);
  assert.ok(result.varieties >= 1);
  const state = store.getState();
  assert.ok(!state.crops.some((crop) => crop.id === 'tomate'));
  assert.ok(!state.varieties.some((variety) => variety.cropId === 'tomate'));
  assert.ok(!state.plantings.some((planting) => planting.cropId === 'tomate'));
  assert.equal(state.harvests.length, 0);
});

test('variedades: añadir y eliminar dejando las siembras sin variedad', () => {
  const { bed } = addBasicFarm();
  const variety = actions.addVariety('lechuga', 'Hoja de roble');
  const planting = actions.savePlanting({
    cropId: 'lechuga', varietyId: variety.id, bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, daysNursery: 30, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  const result = actions.deleteVariety(variety.id);
  assert.equal(result.cleared, 1);
  assert.equal(store.getState().plantings.find((item) => item.id === planting.id).varietyId, null);
});

test('ajustes: nombre de finca, años de rotación y coste de la hora', () => {
  actions.updateSettings({ farmName: '  La Huerta  ', rotationYears: 5, laborRate: 18.5 });
  assert.equal(store.getState().settings.farmName, 'La Huerta');
  assert.equal(store.getState().settings.rotationYears, 5);
  assert.equal(store.getState().settings.laborRate, 18.5);
  actions.updateSettings({ rotationYears: 0 });
  assert.equal(store.getState().settings.rotationYears, 1);
  actions.updateSettings({ laborRate: -4 });
  assert.equal(store.getState().settings.laborRate, 0);
  actions.setSeason(2032);
  assert.equal(store.getState().settings.season, 2032);
});

test('vaciar planificación conserva catálogo, itinerarios y ajustes', () => {
  const { bed } = addBasicFarm();
  actions.addItinerary({ name: 'Rutina' });
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  actions.saveHarvest({
    plantingId: planting.id, date: '2030-06-15', quantity: 1.5, unit: 'kg', quality: 'Buena', workMinutes: 15, notes: '',
  });
  actions.saveNote({ date: '2030-04-01', title: 'Nota de prueba', text: '', plantingId: planting.id, photo: '' });
  actions.saveLabor({ date: '2030-03-01', description: 'Labor', plantingId: planting.id, minutes: 30, hourlyRate: 12, notes: '' });
  actions.saveCost({ date: '2030-03-01', description: 'Semillas', plantingId: planting.id, category: 'seeds', amount: 5, notes: '' });
  actions.addManualTask({ title: 'Tarea', dueDate: '2030-01-01', notes: '' });
  actions.clearPlan();
  const state = store.getState();
  assert.equal(state.parcels.length, 0);
  assert.equal(state.beds.length, 0);
  assert.equal(state.plantings.length, 0);
  assert.equal(state.harvests.length, 0);
  assert.equal(state.labor.length, 0);
  assert.equal(state.costs.length, 0);
  assert.equal(state.notes.length, 0);
  assert.equal(state.manualTasks.length, 0);
  assert.ok(state.crops.length > 0);
  assert.ok(state.itineraries.length === 1);
  assert.equal(state.settings.farmName, 'Mi huerto');
});

test('exportar e importar una copia', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'lechuga', varietyId: null, bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, daysNursery: 30, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  actions.saveHarvest({
    plantingId: planting.id, date: '2030-05-20', quantity: 1, unit: 'kg', quality: 'Buena', workMinutes: 20, notes: '',
  });
  const snapshot = actions.exportSnapshot();
  const serialized = JSON.stringify(snapshot);
  fresh();
  const imported = actions.parseImport(serialized);
  assert.equal(imported.plantings.length, 1);
  assert.equal(imported.harvests.length, 1);
  actions.importState(imported);
  assert.equal(store.getState().plantings.length, 1);
  assert.equal(store.getState().parcels.length, 1);
});

test('importar un archivo inválido lanza un error', () => {
  assert.throws(() => actions.parseImport('{no es json'), SyntaxError);
  assert.throws(() => actions.parseImport('{"foo":1}'), /copia de seguridad/);
});

test('restaurar datos de ejemplo', () => {
  fresh();
  actions.restoreDemo();
  const state = store.getState();
  assert.ok(state.parcels.length >= 2);
  assert.ok(state.plantings.length >= 8);
});

test('crear, editar, duplicar y eliminar itinerarios y tareas', () => {
  const itinerary = actions.addItinerary({ name: 'Rutina', description: 'Descripción' });
  assert.equal(itinerary.name, 'Rutina');
  assert.deepEqual(itinerary.tasks, []);
  assert.throws(() => actions.addItinerary({ name: '   ' }), /nombre/);

  const task = actions.saveItineraryTask(itinerary.id, {
    title: 'Tutorar', anchor: 'planting', offsetDays: 21, notes: 'Con tutores',
  });
  assert.equal(task.title, 'Tutorar');
  assert.equal(task.offsetDays, 21);
  actions.saveItineraryTask(itinerary.id, {
    title: 'Podar', anchor: 'harvest-start', offsetDays: -3, notes: '',
  }, task.id);
  let saved = store.getState().itineraries.find((item) => item.id === itinerary.id);
  assert.equal(saved.tasks[0].title, 'Podar');
  assert.equal(saved.tasks[0].offsetDays, -3);
  assert.throws(
    () => actions.saveItineraryTask(itinerary.id, { title: 'X', anchor: 'inventado', offsetDays: 0, notes: '' }),
    /hito válido/,
  );
  assert.throws(
    () => actions.saveItineraryTask(itinerary.id, { title: '   ', anchor: 'planting', offsetDays: 0, notes: '' }),
    /título/,
  );
  actions.updateItinerary(itinerary.id, { name: 'Rutina editada', description: 'Nueva' });
  saved = store.getState().itineraries.find((item) => item.id === itinerary.id);
  assert.equal(saved.name, 'Rutina editada');
  assert.equal(saved.description, 'Nueva');

  const copy = actions.duplicateItinerary(itinerary.id);
  assert.notEqual(copy.id, itinerary.id);
  assert.match(copy.name, /\(copia\)$/);
  assert.equal(copy.tasks.length, 1);
  assert.notEqual(copy.tasks[0].id, task.id);
  actions.deleteItineraryTask(copy.id, copy.tasks[0].id);
  assert.equal(store.getState().itineraries.find((item) => item.id === copy.id).tasks.length, 0);
  actions.deleteItinerary(itinerary.id);
  assert.ok(!store.getState().itineraries.some((item) => item.id === itinerary.id));
});

test('aplicar y retirar un itinerario a siembras de una temporada', () => {
  const { bed } = addBasicFarm();
  const itinerary = actions.addItinerary({ name: 'Rutina' });
  const task = actions.saveItineraryTask(itinerary.id, {
    title: 'Tutorar', anchor: 'planting', offsetDays: 21, notes: '',
  });
  const p1 = actions.savePlanting({
    cropId: 'tomate', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const p2 = actions.savePlanting({
    cropId: 'lechuga', bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, startType: 'direct', daysNursery: 0, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  const p3 = actions.savePlanting({
    cropId: 'lechuga', bedId: bed.id, season: 2031, sowDate: '2031-03-01',
    lengthM: 8, rows: 3, startType: 'direct', daysNursery: 0, daysToHarvest: 35, harvestDays: 25, notes: '',
  });

  actions.setItineraryPlantings(itinerary.id, [p1.id, p2.id]);
  let state = store.getState();
  assert.ok(state.plantings.find((item) => item.id === p1.id).itineraryIds.includes(itinerary.id));
  assert.ok(state.plantings.find((item) => item.id === p2.id).itineraryIds.includes(itinerary.id));
  assert.ok(!state.plantings.find((item) => item.id === p3.id).itineraryIds.includes(itinerary.id));

  const t1Id = model.autoItineraryTaskId(itinerary.id, task.id, p1.id);
  const t2Id = model.autoItineraryTaskId(itinerary.id, task.id, p2.id);
  actions.toggleTask(model.allTasks(state, 2030).find((item) => item.id === t1Id));
  actions.toggleTask(model.allTasks(state, 2030).find((item) => item.id === t2Id));
  assert.equal(store.getState().taskProgress[t1Id].done, true);
  assert.equal(store.getState().taskProgress[t2Id].done, true);

  actions.setItineraryPlantings(itinerary.id, [p1.id]);
  state = store.getState();
  assert.ok(state.plantings.find((item) => item.id === p1.id).itineraryIds.includes(itinerary.id));
  assert.ok(!state.plantings.find((item) => item.id === p2.id).itineraryIds.includes(itinerary.id));
  assert.equal(state.taskProgress[t2Id], undefined);
  assert.equal(state.taskProgress[t1Id].done, true);

  actions.setItineraryPlantings(itinerary.id, []);
  state = store.getState();
  assert.ok(!state.plantings.find((item) => item.id === p1.id).itineraryIds.includes(itinerary.id));
  assert.equal(state.taskProgress[t1Id], undefined);
  actions.setItineraryPlantings(itinerary.id, [p3.id], 2031);
  assert.ok(store.getState().plantings.find((item) => item.id === p3.id).itineraryIds.includes(itinerary.id));
});

test('guardar una siembra conserva o retira sus itinerarios', () => {
  const { bed } = addBasicFarm();
  const itinerary = actions.addItinerary({ name: 'Rutina' });
  actions.saveItineraryTask(itinerary.id, { title: 'Tutorar', anchor: 'planting', offsetDays: 21, notes: '' });
  const payload = {
    cropId: 'tomate', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
    itineraryIds: [itinerary.id],
  };
  const planting = actions.savePlanting(payload);
  assert.deepEqual(planting.itineraryIds, [itinerary.id]);
  const task = model.allTasks(store.getState(), 2030).find((item) => item.kind === 'itinerary');
  assert.ok(task);
  actions.toggleTask(task);
  actions.savePlanting({ ...payload, itineraryIds: undefined }, planting.id);
  let saved = store.getState().plantings.find((item) => item.id === planting.id);
  assert.deepEqual(saved.itineraryIds, [itinerary.id]);
  assert.equal(store.getState().taskProgress[task.id].done, true);
  actions.savePlanting({ ...payload, itineraryIds: [] }, planting.id);
  saved = store.getState().plantings.find((item) => item.id === planting.id);
  assert.deepEqual(saved.itineraryIds, []);
  assert.equal(store.getState().taskProgress[task.id], undefined);
});

test('eliminar un itinerario retira sus tareas y marcas de progreso', () => {
  const { bed } = addBasicFarm();
  const itinerary = actions.addItinerary({ name: 'Rutina' });
  actions.saveItineraryTask(itinerary.id, { title: 'Tutorar', anchor: 'planting', offsetDays: 21, notes: '' });
  const planting = actions.savePlanting({
    cropId: 'tomate', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
    itineraryIds: [itinerary.id],
  });
  const task = model.allTasks(store.getState(), 2030).find((item) => item.kind === 'itinerary');
  actions.toggleTask(task);
  assert.ok(store.getState().taskProgress[task.id]);
  actions.deleteItinerary(itinerary.id);
  const state = store.getState();
  assert.ok(!state.itineraries.some((item) => item.id === itinerary.id));
  assert.deepEqual(state.plantings.find((item) => item.id === planting.id).itineraryIds, []);
  assert.equal(state.taskProgress[task.id], undefined);
  assert.ok(!model.allTasks(state, 2030).some((item) => item.kind === 'itinerary'));
});

test('la copia JSON conserva los itinerarios y sus asignaciones', () => {
  const { bed } = addBasicFarm();
  const itinerary = actions.addItinerary({ name: 'Rutina' });
  actions.saveItineraryTask(itinerary.id, { title: 'Tutorar', anchor: 'planting', offsetDays: 21, notes: '' });
  const planting = actions.savePlanting({
    cropId: 'tomate', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
    itineraryIds: [itinerary.id],
  });
  const snapshot = actions.exportSnapshot();
  fresh();
  const imported = actions.parseImport(JSON.stringify(snapshot));
  assert.equal(imported.itineraries.length, 1);
  assert.equal(imported.itineraries[0].tasks.length, 1);
  assert.deepEqual(imported.plantings.find((item) => item.id === planting.id).itineraryIds, [itinerary.id]);
});

test('crear, editar y eliminar notas vinculadas o generales', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const photo = 'data:image/jpeg;base64,AAAA';
  const note = actions.saveNote({
    date: '2030-04-01', title: 'Primera nota', text: 'Texto', plantingId: planting.id, photo,
  });
  assert.equal(note.plantingId, planting.id);
  assert.ok(note.plantingLabel.includes('Tomate'));
  const edited = actions.saveNote({
    date: '2030-04-02', title: 'Nota editada', text: 'Otro texto',
  }, note.id);
  assert.equal(edited.title, 'Nota editada');
  assert.equal(edited.plantingId, planting.id);
  assert.equal(edited.photo, photo);
  const general = actions.saveNote({
    date: '2030-04-03', title: 'Nota general', text: '', plantingId: null, photo: '',
  }, note.id);
  assert.equal(general.plantingId, null);
  assert.equal(general.plantingLabel, edited.plantingLabel);
  assert.throws(() => actions.saveNote({ date: '2030-04-04', title: '   ', text: '' }), /título/);
  assert.throws(() => actions.saveNote({ date: '', title: 'Sin fecha' }), /fecha/);
  assert.throws(() => actions.saveNote({
    date: '2030-04-04', title: 'Siembra inexistente', plantingId: 'no-existe',
  }), /siembra/);
  assert.equal(actions.deleteNote(note.id), true);
  assert.equal(store.getState().notes.length, 0);
  assert.equal(actions.deleteNote('no-existe'), false);
});

test('las fotos del cuaderno tienen formato y tamaño limitados', () => {
  const huge = `data:image/jpeg;base64,${'A'.repeat(NOTE_PHOTO_MAX_CHARS)}`;
  assert.throws(() => actions.saveNote({
    date: '2030-04-01', title: 'Foto grande', photo: huge,
  }), /demasiado grande/);
  assert.throws(() => actions.saveNote({
    date: '2030-04-01', title: 'Archivo raro', photo: 'data:text/plain;base64,AAAA',
  }), /formato válido/);
});

test('registrar una observación guiada con siembra, síntomas y fotos', () => {
  const { parcel, bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const photos = ['data:image/jpeg;base64,AAAA', 'data:image/jpeg;base64,BBBB'];
  const entry = actions.saveScouting({
    date: '2030-04-01', plantingId: planting.id, type: 'pest', severity: 'medium',
    symptoms: ['insects', 'honeydew'], parts: ['underside'], nextReview: '2030-04-04', photos,
  });
  assert.equal(entry.unidentified, true);
  assert.equal(entry.name, '');
  assert.equal(entry.status, 'observing');
  assert.equal(entry.parcelId, parcel.id);
  assert.equal(entry.bedId, bed.id);
  assert.equal(entry.plantingId, planting.id);
  assert.equal(entry.cropId, 'tomate');
  assert.equal(entry.varietyId, 'var-tomate-cherry');
  assert.deepEqual(entry.symptoms, ['insects', 'honeydew']);
  assert.deepEqual(entry.parts, ['underside']);
  assert.equal(entry.nextReview, '2030-04-04');
  assert.equal(entry.photos.length, 2);
  assert.equal(entry.photoIds.length, 2);
  assert.ok(entry.photoIds.every((id) => /^photo-/.test(id)));
  const firstPhotoId = entry.photoIds[0];
  const edited = actions.saveScouting({
    date: '2030-04-02', plantingId: planting.id, name: 'Pulgón', unidentified: false,
    type: 'pest', severity: 'high', status: 'treated', symptoms: ['insects'], parts: ['underside'],
    photos: [photos[0]], nextReview: '',
  }, entry.id);
  assert.equal(edited.name, 'Pulgón');
  assert.equal(edited.unidentified, false);
  assert.equal(edited.status, 'treated');
  assert.equal(edited.severity, 'high');
  assert.equal(edited.photos.length, 1);
  assert.equal(edited.photoIds[0], firstPhotoId);
  assert.equal(store.getState().scouting.length, 1);
});

test('una observación sin nombre queda sin identificar y las fotos se limitan', () => {
  const { parcel, bed } = addBasicFarm();
  const entry = actions.saveScouting({
    date: '2030-04-01', parcelId: parcel.id, bedId: bed.id, type: 'otherObservation',
    severity: 'unsure', status: 'open',
  });
  assert.equal(entry.name, '');
  assert.equal(entry.unidentified, true);
  assert.equal(entry.severity, 'unsure');
  const base = { date: '2030-04-01', parcelId: parcel.id, bedId: bed.id };
  assert.throws(() => actions.saveScouting({
    ...base,
    photos: ['data:image/jpeg;base64,A', 'data:image/jpeg;base64,B', 'data:image/jpeg;base64,C', 'data:image/jpeg;base64,D'],
  }), /3 fotos/);
  assert.throws(() => actions.saveScouting({
    ...base, photos: ['data:text/plain;base64,A'],
  }), /formato válido/);
});

test('eliminar una siembra conserva sus notas como históricas', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', bedId: bed.id, season: 2030, sowDate: '2030-02-20',
    lengthM: 8, rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  actions.saveNote({
    date: '2030-04-01', title: 'Nota de siembra', text: '', plantingId: planting.id, photo: '',
  });
  actions.deletePlanting(planting.id);
  const state = store.getState();
  assert.equal(state.notes.length, 1);
  assert.equal(state.notes[0].plantingId, null);
  assert.ok(state.notes[0].plantingLabel.includes('Tomate'));
  assert.ok(state.notes[0].plantingLabel.includes('Bancal 1'));
});

test('la copia JSON conserva notas, fotos y vínculos', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'lechuga', bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, startType: 'direct', daysNursery: 0, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  const photo = 'data:image/jpeg;base64,AAAA';
  actions.saveNote({
    date: '2030-04-01', title: 'Nota exportada', text: 'Con foto', plantingId: planting.id, photo,
  });
  const snapshot = actions.exportSnapshot();
  fresh();
  const imported = actions.parseImport(JSON.stringify(snapshot));
  assert.equal(imported.notes.length, 1);
  assert.equal(imported.notes[0].title, 'Nota exportada');
  assert.equal(imported.notes[0].photo, photo);
  assert.equal(imported.notes[0].plantingId, planting.id);
});

test('stock de semillas y semilleros: alta, edición, límites y borrado', () => {
  const stock = actions.saveSeedStock({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', label: 'Sobre 2030',
    quantity: 0.5, unit: 'g', provider: 'Cooperativa', expiresOn: '2031-12-31', notes: '',
  });
  assert.equal(store.getState().seedStock.length, 1);
  assert.equal(stock.label, 'Sobre 2030');
  assert.throws(() => actions.saveSeedStock({ cropId: 'tomate', quantity: 0 }), /mayor que cero/);

  actions.saveSeedStock({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', label: 'Sobre abierto',
    quantity: 120, unit: 'seeds', provider: '', expiresOn: '', notes: '',
  }, stock.id);
  const edited = store.getState().seedStock.find((item) => item.id === stock.id);
  assert.equal(edited.quantity, 120);
  assert.equal(edited.unit, 'seeds');

  const batch = actions.saveNurseryBatch({
    cropId: 'lechuga', varietyId: 'var-lechuga-batavia', season: 2030,
    sowDate: '2030-03-01', trays: 1, trayCells: 104, sownSeeds: 104,
    germinated: 150, transplanted: 200, transplantDate: '', notes: '',
  });
  let savedBatch = store.getState().nurseryBatches.find((item) => item.id === batch.id);
  assert.equal(savedBatch.germinated, 104);
  assert.equal(savedBatch.transplanted, 104);
  actions.saveNurseryBatch({
    cropId: 'lechuga', varietyId: 'var-lechuga-batavia', season: 2030,
    sowDate: '2030-03-01', trays: 2, trayCells: 104, sownSeeds: 208,
    germinated: 190, transplanted: 170, transplantDate: '2030-04-02', notes: 'Revisado',
  }, batch.id);
  savedBatch = store.getState().nurseryBatches.find((item) => item.id === batch.id);
  assert.equal(savedBatch.trays, 2);
  assert.equal(savedBatch.germinated, 190);
  assert.equal(savedBatch.transplantDate, '2030-04-02');
  assert.equal(actions.deleteNurseryBatch(batch.id), 1);
  assert.equal(actions.deleteSeedStock(stock.id), 1);
  assert.equal(store.getState().seedStock.length, 0);
  assert.equal(store.getState().nurseryBatches.length, 0);
});

test('eliminar cultivo o variedad limpia el stock y los semilleros', () => {
  const stock = actions.saveSeedStock({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', label: 'Sobre',
    quantity: 0.5, unit: 'g', provider: '', expiresOn: '', notes: '',
  });
  const batch = actions.saveNurseryBatch({
    cropId: 'tomate', varietyId: 'var-tomate-cherry', season: 2030,
    sowDate: '2030-02-20', trays: 1, trayCells: 40, sownSeeds: 40,
    germinated: 36, transplanted: 30, transplantDate: '', notes: '',
  });
  actions.deleteVariety('var-tomate-cherry');
  assert.equal(store.getState().seedStock.find((item) => item.id === stock.id).varietyId, null);
  assert.equal(store.getState().nurseryBatches.find((item) => item.id === batch.id).varietyId, null);
  actions.deleteCrop('tomate');
  assert.equal(store.getState().seedStock.length, 0);
  assert.equal(store.getState().nurseryBatches.length, 0);
});

test('tareas repetidas: siguiente aparición, reapertura, fecha límite y posponer', () => {
  const recurring = actions.addManualTask({
    title: 'Riego semanal', dueDate: '2030-01-01', notes: '', recurrence: 'weekly', repeatUntil: '2030-02-01',
  });
  actions.toggleTask(model.allTasks(store.getState(), 2030).find((task) => task.id === recurring.id));
  let state = store.getState();
  let occurrences = state.manualTasks.filter((task) => task.title === 'Riego semanal');
  assert.equal(occurrences.length, 2);
  const next = occurrences.find((task) => !task.done);
  assert.equal(next.dueDate, '2030-01-08');
  assert.equal(next.previousId, recurring.id);
  assert.equal(state.manualTasks.find((task) => task.id === recurring.id).nextTaskId, next.id);

  actions.postponeTask(model.allTasks(state, 2030).find((task) => task.id === next.id), 1);
  state = store.getState();
  assert.equal(state.manualTasks.find((task) => task.id === next.id).dueDate, '2030-01-09');

  actions.toggleTask(model.allTasks(state, 2030).find((task) => task.id === recurring.id));
  state = store.getState();
  occurrences = state.manualTasks.filter((task) => task.title === 'Riego semanal');
  assert.equal(occurrences.length, 1);
  assert.equal(occurrences[0].done, false);

  const short = actions.addManualTask({
    title: 'Tarea corta', dueDate: '2030-01-01', notes: '', recurrence: 'weekly', repeatUntil: '2030-01-05',
  });
  actions.toggleTask(model.allTasks(store.getState(), 2030).find((task) => task.id === short.id));
  assert.equal(store.getState().manualTasks.filter((task) => task.title === 'Tarea corta').length, 1);
});

test('posponer una tarea automática cambia su fecha sin tocar la siembra', () => {
  const { bed } = addBasicFarm();
  const planting = actions.savePlanting({
    cropId: 'lechuga', bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 8, rows: 3, startType: 'direct', daysNursery: 0, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  const task = model.allTasks(store.getState(), 2030).find((item) => item.id === model.autoTaskId('sow', planting.id));
  actions.postponeTask(task, 1);
  const updated = model.allTasks(store.getState(), 2030).find((item) => item.id === task.id);
  assert.equal(updated.dueDate, '2030-03-02');
  assert.equal(store.getState().plantings.find((item) => item.id === planting.id).sowDate, '2030-03-01');
});

test('exportar tareas a .ics incluye las pendientes y omite las hechas', () => {
  actions.addManualTask({ title: 'Tarea ICS', dueDate: '2030-01-15', notes: 'Revisar riego' });
  const done = actions.addManualTask({ title: 'Tarea hecha ICS', dueDate: '2030-01-16', notes: '' });
  actions.toggleTask(done);
  const ics = actions.tasksIcs(2030);
  assert.equal(ics.filename, 'surco-tareas-2030.ics');
  assert.ok(ics.content.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.content.includes('DTSTART;VALUE=DATE:20300115'));
  assert.ok(ics.content.includes('DTEND;VALUE=DATE:20300116'));
  assert.ok(ics.content.includes('SUMMARY:Tarea ICS'));
  assert.ok(ics.content.includes('Revisar riego'));
  assert.ok(!ics.content.includes('Tarea hecha ICS'));
  assert.ok(ics.content.trimEnd().endsWith('END:VCALENDAR'));
});

test('vaciar planificación elimina stock y semilleros', () => {
  actions.saveSeedStock({ cropId: 'tomate', quantity: 0.5, unit: 'g' });
  actions.saveNurseryBatch({
    cropId: 'lechuga', season: 2030, sowDate: '2030-03-01', trays: 1, trayCells: 104,
    sownSeeds: 104, germinated: 90, transplanted: 80, transplantDate: '', notes: '',
  });
  actions.clearPlan();
  const state = store.getState();
  assert.equal(state.seedStock.length, 0);
  assert.equal(state.nurseryBatches.length, 0);
});

test('precios de venta: cultivo, cosecha e importación CSV', () => {
  fresh();
  const { bed } = addBasicFarm();
  actions.updateCrop('tomate', { salePrice: 3.2 });
  assert.equal(store.getState().crops.find((crop) => crop.id === 'tomate').salePrice, 3.2);
  const planting = actions.savePlanting({
    cropId: 'tomate', bedId: bed.id, season: 2030, sowDate: '2030-03-15',
    lengthM: 4, rows: 2, startType: 'self', daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const withPrice = actions.saveHarvest({
    plantingId: planting.id, date: '2030-07-01', quantity: 6, unit: 'kg',
    price: 3.7, quality: 'Buena', workMinutes: 30, notes: '',
  });
  assert.equal(withPrice.price, 3.7);
  const noPrice = actions.saveHarvest({
    plantingId: planting.id, date: '2030-07-02', quantity: 2, unit: 'kg',
    price: '', quality: 'Buena', workMinutes: 10, notes: '',
  });
  assert.equal(noPrice.price, null);

  const result = actions.importPricesCsv([
    'cultivo;precio',
    'Tomate;3,5',
    'Lechuga;2',
    'Cultivo inexistente;9',
  ].join('\n'));
  assert.equal(result.updated, 2);
  assert.deepEqual(result.missing, ['Cultivo inexistente']);
  assert.equal(store.getState().crops.find((crop) => crop.id === 'tomate').salePrice, 3.5);
  assert.equal(store.getState().crops.find((crop) => crop.id === 'lechuga').salePrice, 2);
  assert.throws(() => actions.importPricesCsv('cultivo;precio\nNo existe;3'), /No se encontró/);
});

test('empezar vacío conserva el catálogo y elimina la planificación', () => {
  fresh();
  const { bed } = addBasicFarm();
  actions.savePlanting({
    cropId: 'lechuga', bedId: bed.id, season: 2030, sowDate: '2030-03-01',
    lengthM: 4, rows: 1, startType: 'direct', daysNursery: 0, daysToHarvest: 35, harvestDays: 25, notes: '',
  });
  actions.restoreEmpty();
  const state = store.getState();
  assert.equal(state.parcels.length, 0);
  assert.equal(state.beds.length, 0);
  assert.equal(state.plantings.length, 0);
  assert.equal(state.crops.length, BUILTIN_CROPS.length);
  assert.equal(state.settings.farmName, 'Mi huerto');
});

test('descansos, abonos verdes y asociaciones: alta, edición y cascadas', () => {
  fresh();
  const { bed } = addBasicFarm();
  const cover = actions.saveBedCover({
    bedId: bed.id, season: 2030, kind: 'green-manure', species: 'Veza',
    fromDate: '2030-05-01', toDate: '2030-07-01', notes: 'Para incorporar.',
  });
  assert.equal(store.getState().bedCovers.length, 1);
  assert.equal(cover.species, 'Veza');
  assert.throws(() => actions.saveBedCover({
    bedId: bed.id, season: 2030, kind: 'green-manure', species: '',
    fromDate: '2030-05-01', toDate: '2030-07-01', notes: '',
  }), /especie/);
  assert.equal(actions.deleteBedCover(cover.id), 1);
  const rest = actions.saveBedCover({
    bedId: bed.id, season: 2030, kind: 'rest', species: '',
    fromDate: '2030-08-01', toDate: '2030-09-01', notes: '',
  });
  assert.equal(rest.kind, 'rest');
  actions.deleteBed(bed.id);
  assert.equal(store.getState().bedCovers.length, 0);

  const associationCount = store.getState().associations.length;
  const good = actions.saveAssociation({ cropA: 'tomate', cropB: 'albahaca', type: 'good', notes: 'Buena pareja.' });
  assert.equal(good.type, 'good');
  const updated = actions.saveAssociation({ cropA: 'albahaca', cropB: 'tomate', type: 'bad', notes: 'Cambiada.' });
  assert.equal(updated.id, good.id);
  assert.equal(store.getState().associations.length, associationCount);
  assert.equal(actions.deleteAssociation(good.id), 1);
  actions.saveAssociation({ cropA: 'tomate', cropB: 'albahaca', type: 'good', notes: '' });
  actions.deleteCrop('tomate');
  assert.ok(!store.getState().associations.some((item) => item.cropA === 'tomate' || item.cropB === 'tomate'));
});

test('importar ventas de Huerto Mercadillo y llevarlas al informe', () => {
  fresh();
  const backup = {
    settings: { modo: 'mercadillo' },
    documentos: [
      {
        id: 'doc-1', tipo: 'factura', simplificada: true, estado: 'pagada', numero: 'TIC-1',
        fecha: '2030-03-05', metodoPago: 'efectivo', cliente: { nombre: 'Cliente A' },
        lineas: [
          { id: 'l1', productoId: 'p1', descripcion: 'Tomate', cantidad: 2, unidad: 'kg', precio: 3, descuento: 0, impuesto: 0 },
          { id: 'l2', productoId: 'p2', descripcion: 'Lechuga Hoja de Roble', cantidad: 3, unidad: 'ud', precio: 1.2, descuento: 0, impuesto: 0 },
        ],
      },
      {
        id: 'doc-2', tipo: 'factura', simplificada: true, estado: 'pagada', numero: 'TIC-2',
        fecha: '2030-04-10', metodoPago: 'bizum', cliente: { nombre: 'Cliente B' },
        lineas: [
          { id: 'l3', productoId: 'p3', descripcion: 'Huevos', cantidad: 1, unidad: 'docena', precio: 4, descuento: 0, impuesto: 0 },
          { id: 'l4', productoId: 'p4', descripcion: 'Tomate cherry', cantidad: 1, unidad: 'kg', precio: 5, descuento: 0, impuesto: 0 },
        ],
      },
    ],
    productos: [],
  };
  const imported = actions.importHuertoMercadilloSales(JSON.stringify(backup));
  assert.equal(imported.imported, 4);
  assert.equal(imported.tickets, 2);
  assert.equal(imported.unmapped, 1);
  const state = store.getState();
  assert.equal(state.sales.length, 4);
  const tomate = state.sales.find((sale) => sale.productName === 'Tomate');
  assert.equal(tomate.cropId, 'tomate');
  assert.equal(tomate.unitPrice, 3);
  const lechuga = state.sales.find((sale) => sale.productName === 'Lechuga Hoja de Roble');
  assert.equal(lechuga.cropId, 'lechuga');
  assert.equal(lechuga.varietyId, 'var-lechuga-roble');
  const cherry = state.sales.find((sale) => sale.productName === 'Tomate cherry');
  assert.equal(cherry.cropId, 'tomate');
  assert.equal(cherry.varietyId, 'var-tomate-cherry');
  assert.equal(state.sales.find((sale) => sale.productName === 'Huevos').cropId, null);
  const report = model.profitReport(state, 2030);
  assert.equal(report.sales.revenue, 18.6);
  assert.equal(report.revenue, 18.6);
  assert.ok(report.sales.byCrop.some((entry) => entry.name === 'Tomate' && entry.revenue === 11));
  assert.ok(report.sales.byCrop.some((entry) => !entry.cropId && entry.name === 'Sin asignar'));
  const again = actions.importHuertoMercadilloSales(JSON.stringify(backup));
  assert.equal(again.imported, 0);
  assert.equal(again.skipped, 4);
  const mapped = actions.setSaleProductMapping('huevos', 'tomate', null);
  assert.equal(mapped.updated, 1);
  assert.equal(store.getState().sales.find((sale) => sale.productName === 'Huevos').cropId, 'tomate');
  assert.equal(actions.clearSales().count, 4);
  assert.equal(store.getState().sales.length, 0);
});

test('sincroniza el puente local de Huerto Mercadillo y reconcilia anulaciones', () => {
  fresh();
  const bridge = {
    schema: 'hm-surco/v1',
    generatedAt: '2030-05-01T10:00:00.000Z',
    productos: [
      { id: 'p1', nombre: 'Tomate', unidad: 'kg' },
      { id: 'p2', nombre: 'Lechuga', unidad: 'ud' },
    ],
    documentos: [
      {
        id: 'doc-bridge', tipo: 'factura', simplificada: true, estado: 'pagada', numero: 'TIC-10',
        fecha: '2030-05-01', metodoPago: 'efectivo', cliente: { nombre: 'Cliente puente' },
        lineas: [
          { id: 'l1', productoId: 'p1', descripcion: 'Tomate', cantidad: 2, unidad: 'kg', precio: 3, descuento: 0, impuesto: 0 },
          { id: 'l2', productoId: 'p2', descripcion: 'Lechuga', cantidad: 1, unidad: 'ud', precio: 1.2, descuento: 0, impuesto: 0 },
        ],
      },
      {
        id: 'doc-normal', tipo: 'factura', simplificada: false, estado: 'emitida', numero: 'FAC-10',
        fecha: '2030-05-02', metodoPago: 'transferencia', cliente: { nombre: 'Empresa normal' },
        lineas: [
          { id: 'l3', productoId: 'p2', descripcion: 'Lechuga', cantidad: 1, unidad: 'ud', precio: 1.2, descuento: 0, impuesto: 0 },
        ],
      },
    ],
  };
  let result = actions.syncHuertoMercadilloBridge(JSON.stringify(bridge));
  assert.equal(result.imported, 3);
  assert.equal(result.tickets, 2);
  let state = store.getState();
  assert.equal(state.sales.length, 3);
  assert.ok(state.sales.every((sale) => sale.sourceChannel === 'bridge'));
  assert.equal(state.sales.find((sale) => sale.ticketNumber === 'FAC-10').clientName, 'Empresa normal');

  bridge.documentos[0].lineas[0].cantidad = 3;
  result = actions.syncHuertoMercadilloBridge(JSON.stringify(bridge));
  assert.equal(result.updated, 3);
  assert.equal(result.imported, 0);
  state = store.getState();
  assert.equal(state.sales.length, 3);
  assert.equal(state.sales.find((sale) => sale.productName === 'Tomate').quantity, 3);
  assert.ok(state.sales.some((sale) => sale.ticketNumber === 'FAC-10'));

  bridge.documentos[0].estado = 'anulada';
  result = actions.syncHuertoMercadilloBridge(JSON.stringify(bridge));
  assert.equal(result.cancelled, 1);
  assert.equal(result.removed, 2);
  assert.equal(store.getState().sales.length, 1);
  assert.equal(store.getState().sales[0].ticketNumber, 'FAC-10');
});

test('deduplica ventas con el mismo sourceId al normalizar y fusionar dispositivos', () => {
  fresh();
  const base = store.getState();
  const line = {
    source: 'huerto-mercadillo', sourceId: 'hm:doc-21:l1',
    ticketId: 'doc-21', ticketNumber: 'FAC-793-2026-0005', date: '2026-12-21', season: 2026,
    productId: 'p1', productName: 'Fresa', productKey: 'fresa', quantity: 3, unit: 'kg', unitPrice: 9.5, total: 28.5,
    paymentMethod: 'efectivo', paymentLabel: 'Efectivo', clientName: 'MILENRAMA Herbario',
    sourceChannel: 'bridge', importedAt: '2026-12-21T10:00:00.000Z', cropId: null, varietyId: null,
  };
  const original = {
    ...structuredClone(base),
    sales: [
      { ...line, id: 'sale-z' },
      { ...line, id: 'sale-a', sourceChannel: 'backup', cropId: 'fresa' },
    ],
    saleMappings: {},
    syncMeta: {},
    syncTombstones: {},
  };
  const deduped = store.replaceState(structuredClone(original));
  assert.equal(deduped.sales.length, 1);
  assert.equal(deduped.sales[0].id, 'sale-a');
  assert.equal(deduped.sales[0].cropId, 'fresa');
  assert.equal(deduped.sales[0].sourceChannel, 'bridge');
  assert.ok(deduped.syncTombstones.sales['sale-z']);
  assert.equal(deduped.syncMeta.sales['sale-z'], undefined);

  // La copia remota antigua aún trae las dos ventas: la fusión debe conservar
  // una sola y propagar la lápida al siguiente archivo que se suba.
  const merged = actions.mergeSyncState(structuredClone(original));
  assert.equal(merged.sales.length, 1);
  assert.equal(merged.sales[0].id, 'sale-a');
  assert.ok(merged.syncTombstones.sales['sale-z']);

  // Dos líneas realmente distintas de la misma factura siguen siendo dos ventas.
  const legit = store.replaceState({
    ...structuredClone(base), sales: [
      { ...line, id: 'sale-a', sourceId: 'hm:doc-21:l1' },
      { ...line, id: 'sale-b', sourceId: 'hm:doc-21:l2' },
    ], syncMeta: {}, syncTombstones: {},
  });
  assert.equal(legit.sales.length, 2);
});

test('amplía las líneas del bancal cuando una siembra ocupa más líneas de las declaradas', () => {
  fresh();
  const parcel = actions.addParcel({ name: 'Huerto naranjos', color: '#4f8a5b', notes: '' });
  const bed = actions.addBed({ parcelId: parcel.id, name: 'Bancal 16', lengthM: 15, widthM: 1.2, notes: '', mapLines: 1 });
  const planting = actions.savePlanting({
    cropId: 'fresa', bedId: bed.id, season: 2030, sowDate: '2030-03-01', lengthM: 15,
    rows: 3, lineStart: 1, lineNumbers: [1, 2, 3], startType: 'direct', daysNursery: 0,
    daysToHarvest: 90, harvestDays: 60, notes: '',
  });
  assert.equal(planting.rows, 3);
  assert.deepEqual(planting.lineNumbers, [1, 2, 3]);
  assert.equal(store.getState().beds.find((item) => item.id === bed.id).mapLines, 3);

  // Un estado antiguo guardado con el bancal a 1 línea debe repararse al cargar.
  const legacy = structuredClone(store.getState());
  legacy.beds.find((item) => item.id === bed.id).mapLines = 1;
  const repaired = store.replaceState(legacy);
  assert.equal(repaired.beds.find((item) => item.id === bed.id).mapLines, 3);
  assert.deepEqual(repaired.plantings.find((item) => item.id === planting.id).lineNumbers, [1, 2, 3]);
});

test('mover una siembra conserva el bancal histórico de sus cosechas', () => {
  const { parcel, bed: origin } = addBasicFarm();
  const destination = actions.addBed({ parcelId: parcel.id, name: 'Bancal 2', lengthM: 8, widthM: 1.2, notes: '' });
  const planting = actions.savePlanting({
    cropId: 'tomate', bedId: origin.id, season: 2030, sowDate: '2030-02-20', lengthM: 8,
    rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const first = actions.saveHarvest({ plantingId: planting.id, date: '2030-06-01', quantity: 10, unit: 'kg', price: 2, workMinutes: 60, notes: 'Origen' });
  const second = actions.saveHarvest({ plantingId: planting.id, date: '2030-06-05', quantity: 5, unit: 'kg', price: 2, workMinutes: 30, notes: 'Origen 2' });
  assert.equal(first.bedId, origin.id);
  assert.equal(second.bedId, origin.id);

  actions.movePlanting(planting.id, destination.id);
  let state = store.getState();
  assert.equal(state.plantings.find((item) => item.id === planting.id).bedId, destination.id);
  assert.deepEqual(state.harvests.map((item) => item.bedId), [origin.id, origin.id]);
  let report = model.harvestReport(state, { season: 2030 });
  assert.equal(report.records.length, 2);
  assert.deepEqual(report.records.map((item) => item.bed.id), [origin.id, origin.id]);
  assert.equal(model.harvestReport(state, { query: 'Bancal 1' }).records.length, 2);
  assert.equal(model.harvestReport(state, { query: 'Bancal 2' }).records.length, 0);
  let profit = model.profitReport(state, 2030);
  assert.equal(profit.byBed.find((item) => item.bed.id === origin.id).revenue, 30);

  const afterMove = actions.saveHarvest({ plantingId: planting.id, date: '2030-06-10', quantity: 4, unit: 'kg', price: 2, notes: 'Destino' });
  assert.equal(afterMove.bedId, destination.id);
  actions.saveHarvest({ plantingId: planting.id, date: '2030-06-10', quantity: 4.5, unit: 'kg', price: 2, notes: 'Destino editado' }, afterMove.id);
  state = store.getState();
  assert.equal(state.harvests.find((item) => item.id === afterMove.id).bedId, destination.id);
  assert.deepEqual(state.harvests.map((item) => item.bedId), [origin.id, origin.id, destination.id]);
  profit = model.profitReport(state, 2030);
  assert.equal(profit.byBed.find((item) => item.bed.id === origin.id).revenue, 30);
  assert.equal(profit.byBed.find((item) => item.bed.id === destination.id).revenue, 9);

  // Un estado antiguo sin bedId en las cosechas se sella al cargar y ya no
  // cambia de bancal si posteriormente se mueve la siembra.
  const legacy = structuredClone(state);
  legacy.beds.push(actions.addBed({ parcelId: parcel.id, name: 'Bancal 3', lengthM: 8, widthM: 1.2, notes: '' }));
  legacy.harvests.forEach((item) => { delete item.bedId; });
  let restored = store.replaceState(legacy);
  assert.ok(restored.harvests.every((item) => item.bedId === destination.id));
  actions.movePlanting(planting.id, origin.id);
  restored = store.getState();
  assert.ok(restored.harvests.every((item) => item.bedId === destination.id));
});

test('reordenar parcelas desde Bancales conserva los huecos y sincroniza el orden de Tarjetas', () => {
  fresh();
  const created = ['A', 'B', 'C', 'D'].map((name) => actions.addParcel({ name, color: '#4f8a5b', notes: '' }));
  const initialSlots = store.getState().parcels.map((parcel) => ({ mapX: parcel.mapX, mapY: parcel.mapY }));
  const mapOrder = () => store.getState().parcels.slice()
    .sort(model.compareParcelMapPosition).map((parcel) => parcel.name);
  assert.deepEqual(mapOrder(), ['A', 'B', 'C', 'D']);

  // Desde abajo a arriba: C ocupa el hueco de A y las demás se desplazan.
  assert.equal(actions.reorderMapParcel(created[2].id, created[0].id), true);
  assert.deepEqual(mapOrder(), ['C', 'A', 'B', 'D']);
  const slotSignature = (parcels) => parcels.map((parcel) => `${parcel.mapX},${parcel.mapY}`).sort();
  assert.deepEqual(
    slotSignature(store.getState().parcels),
    slotSignature(initialSlots),
  );
  const afterFirstMove = store.getState().parcels;
  assert.equal(afterFirstMove.find((parcel) => parcel.id === created[2].id).mapX, initialSlots[0].mapX);
  assert.equal(afterFirstMove.find((parcel) => parcel.id === created[2].id).mapY, initialSlots[0].mapY);

  // Desde arriba hacia abajo: C vuelve al último hueco.
  assert.equal(actions.reorderMapParcel(created[2].id, created[3].id), true);
  assert.deepEqual(mapOrder(), ['A', 'B', 'D', 'C']);
  assert.equal(actions.reorderMapParcel(created[0].id, created[0].id), false);
  assert.equal(actions.reorderMapParcel(created[0].id, 'parcel-inexistente'), false);
  assert.deepEqual(mapOrder(), ['A', 'B', 'D', 'C']);
});

test('registrar una cosecha en varios bancales reparte cantidad y minutos con su bancal histórico', () => {
  const { parcel, bed: first } = addBasicFarm();
  const second = actions.addBed({ parcelId: parcel.id, name: 'Bancal 2', lengthM: 8, widthM: 1.2, notes: '' });
  const planting = actions.savePlanting({
    cropId: 'tomate', bedId: first.id, season: 2030, sowDate: '2030-02-20', lengthM: 8,
    rows: 2, daysNursery: 45, daysToHarvest: 65, harvestDays: 90, notes: '',
  });
  const created = actions.saveHarvests({
    plantingId: planting.id, date: '2030-06-15', unit: 'kg', price: 2, quality: 'Buena', workMinutes: 30,
    notes: 'Recolección repartida',
  }, [
    { bedId: first.id, quantity: 3 },
    { bedId: second.id, quantity: 2 },
  ]);
  assert.equal(created.length, 2);
  assert.ok(created[0].harvestGroupId);
  assert.equal(created[0].harvestGroupId, created[1].harvestGroupId);
  assert.deepEqual(created.map((item) => item.bedId), [first.id, second.id]);
  assert.deepEqual(created.map((item) => item.quantity), [3, 2]);
  assert.deepEqual(created.map((item) => item.workMinutes), [18, 12]);
  assert.equal(created.reduce((sum, item) => sum + item.quantity, 0), 5);
  assert.equal(created.reduce((sum, item) => sum + item.workMinutes, 0), 30);
  const state = store.getState();
  assert.equal(state.harvests.length, 2);
  const report = model.harvestReport(state, { season: 2030 });
  assert.equal(report.totals.kg, 5);
  assert.equal(report.totals.count, 2);
  assert.deepEqual(report.records.map((item) => item.bed.name).sort(), ['Bancal 1', 'Bancal 2']);
  const profit = model.profitReport(state, 2030);
  assert.equal(profit.byBed.find((item) => item.bed.id === first.id).revenue, 6);
  assert.equal(profit.byBed.find((item) => item.bed.id === second.id).revenue, 4);
  assert.throws(() => actions.saveHarvests({
    plantingId: planting.id, date: '2030-06-15', unit: 'kg', workMinutes: 10,
  }, [{ bedId: first.id, quantity: 1 }, { bedId: first.id, quantity: 2 }]), /dos veces/);
  assert.throws(() => actions.saveHarvests({
    plantingId: planting.id, date: '2030-06-15', unit: 'kg', workMinutes: 10,
  }, [{ bedId: first.id, quantity: 1 }, { bedId: second.id, quantity: 0 }]), /mayor que cero/);
});

test('guardar, sanear y eliminar el diseño hidráulico de goteo de un bancal', () => {
  const { bed } = addBasicFarm();
  actions.updateBed(bed.id, { ...bed, lengthM: 8, widthM: 1.2 });
  const design = actions.saveBedHydraulic(bed.id, {
    type: 'drip',
    lines: [
      { spacingCm: 33, flowLh: 2 },
      { spacingCm: 33, flowLh: 2 },
      { spacingCm: 33, flowLh: 2 },
      { spacingCm: 50, flowLh: 2 },
    ],
    efficiency: 0.85,
    localFactor: 1.15,
    soilTexture: 'clay-loam',
    depletionPct: 60,
  });
  assert.equal(design.type, 'drip');
  assert.equal(design.lines.length, 4);
  assert.ok(design.lines.every((line) => line.id));
  const state = store.getState();
  const saved = state.beds.find((item) => item.id === bed.id);
  assert.equal(saved.hydraulic.lines[0].spacingCm, 33);
  assert.equal(saved.hydraulic.efficiency, 0.85);
  assert.equal(saved.hydraulic.localFactor, 1.15);
  assert.equal(saved.hydraulic.rainFactor, 0.8);
  assert.equal(saved.hydraulic.soilTexture, 'clay-loam');
  assert.equal(saved.hydraulic.depletionPct, 60);
  assert.equal(model.bedHydraulicSummary(saved).totalFlowLh, 176);
  assert.equal(state.irrigations.length, 0);

  // El caudal vacío se guarda como desconocido, no como cero ni como error.
  const partial = actions.saveBedHydraulic(bed.id, {
    type: 'drip', lines: [{ id: design.lines[3].id, spacingCm: 50, flowLh: '' }], rainFactor: 0.65,
  });
  assert.equal(partial.lines[0].flowLh, null);
  assert.equal(partial.lines[0].id, design.lines[3].id);
  assert.equal(partial.rainFactor, 0.65);
  assert.equal(partial.soilTexture, 'clay-loam');
  assert.equal(partial.depletionPct, 60);
  assert.equal(store.getState().beds.find((item) => item.id === bed.id).hydraulic.rainFactor, 0.65);

  assert.throws(() => actions.saveBedHydraulic(bed.id, { lines: [] }), /entre 1 y 100/);
  assert.throws(() => actions.saveBedHydraulic(bed.id, { lines: [{ spacingCm: 0 }] }), /separación/);
  assert.throws(() => actions.saveBedHydraulic(bed.id, { lines: [{ spacingCm: 33, flowLh: 0 }] }), /caudal/);
  assert.equal(actions.deleteBedHydraulic(bed.id), true);
  assert.equal(store.getState().beds.find((item) => item.id === bed.id).hydraulic, undefined);
  assert.equal(actions.deleteBedHydraulic(bed.id), false);
});

test('crear, editar y eliminar frutales dentro de una parcela', () => {
  const { parcel } = addBasicFarm();
  assert.deepEqual(store.getState().fruitTrees, []);
  const created = actions.saveFruitTree({
    parcelId: parcel.id,
    species: 'Aguacate',
    variety: 'Hass',
    count: 4,
    spacingM: 6,
    rowSpacingM: 5,
    plantedYear: 2020,
    name: 'Aguacates del fondo',
    notes: 'Podar en febrero.',
  });
  assert.equal(created.speciesId, 'aguacate');
  assert.equal(created.count, 4);
  assert.equal(created.spacingM, 6);
  assert.equal(created.rowSpacingM, 5);
  assert.equal(created.plantedYear, 2020);
  assert.equal(created.name, 'Aguacates del fondo');
  assert.equal(model.fruitLabel(created), 'Aguacates del fondo');
  assert.equal(model.fruitSpeciesInfo(created).name, 'Aguacate');
  assert.equal(model.fruitSpeciesInfo(created).icon, '🥑');
  assert.equal(store.getState().fruitTrees.length, 1);

  const updated = actions.saveFruitTree({
    parcelId: parcel.id,
    species: 'Aguacate',
    variety: 'Fuerte',
    count: 3,
    spacingM: 6,
    rowSpacingM: 4,
    plantedYear: 2021,
    name: 'Aguacates',
  }, created.id);
  assert.equal(updated.id, created.id);
  assert.equal(updated.variety, 'Fuerte');
  assert.equal(updated.count, 3);
  assert.equal(store.getState().fruitTrees.length, 1);

  const custom = actions.saveFruitTree({ parcelId: parcel.id, species: 'Chirimoya', count: 2 });
  assert.equal(custom.speciesId, 'custom');
  assert.equal(custom.species, 'Chirimoya');
  assert.equal(model.fruitSpeciesInfo(custom).name, 'Chirimoya');
  assert.equal(custom.spacingM, null);

  assert.equal(model.findFruitSpecies('Mangas')?.id, 'mango');
  assert.equal(model.findFruitSpecies('Naranjos')?.id, 'naranjo');
  assert.equal(model.findFruitSpecies('Guanábana')?.id, 'guanabana');
  assert.equal(model.findFruitSpecies('Lima')?.id, 'lima');
  assert.throws(() => actions.saveFruitTree({ parcelId: 'no-existe', species: 'Aguacate', count: 1 }), /parcela válida/i);
  assert.throws(() => actions.saveFruitTree({ parcelId: parcel.id, species: '', count: 1 }), /especie/i);
  assert.throws(() => actions.saveFruitTree({ parcelId: parcel.id, species: 'Aguacate', count: 0 }), /número de árboles/i);
  assert.throws(() => actions.saveFruitTree({ parcelId: parcel.id, species: 'Aguacate', count: 1, spacingM: 200 }), /distancias/i);

  actions.deleteFruitTree(created.id);
  assert.equal(store.getState().fruitTrees.length, 1);
  assert.equal(store.getState().fruitTrees[0].id, custom.id);
  assert.throws(() => actions.deleteFruitTree(created.id), /ya no existe/i);
});

test('eliminar una parcela o vaciar el plan elimina sus frutales', () => {
  const first = actions.addParcel({ name: 'Con frutales', color: '#4f8a5b', notes: '' });
  const second = actions.addParcel({ name: 'Sin frutales', color: '#c98a4b', notes: '' });
  actions.saveFruitTree({ parcelId: first.id, species: 'Mango', count: 2 });
  actions.saveFruitTree({ parcelId: second.id, species: 'Peral', count: 1 });
  assert.equal(store.getState().fruitTrees.length, 2);
  const result = actions.deleteParcel(first.id);
  assert.equal(result.fruits, 1);
  assert.deepEqual(store.getState().fruitTrees.map((fruit) => fruit.speciesId), ['peral']);
  actions.clearPlan();
  assert.deepEqual(store.getState().fruitTrees, []);
});

test('registrar, editar y eliminar cosechas de frutales sin mezclarlas con las hortalizas', () => {
  const { parcel } = addBasicFarm();
  const fruit = actions.saveFruitTree({ parcelId: parcel.id, species: 'Naranjo', variety: 'Navel', count: 2 });
  const other = actions.saveFruitTree({ parcelId: parcel.id, species: 'Peral', count: 1 });
  const created = actions.saveFruitHarvest({
    fruitId: fruit.id, date: '2030-11-12', kg: '12.346', quality: 'Buena', notes: 'Primera cesta',
  });
  assert.equal(created.fruitId, fruit.id);
  assert.equal(created.kg, 12.35);
  assert.equal(created.quality, 'Buena');
  assert.equal(created.notes, 'Primera cesta');
  let state = store.getState();
  assert.equal(state.fruitHarvests.length, 1);
  assert.equal(state.harvests.length, 0);
  assert.ok(state.syncMeta.fruitHarvests[created.id]);

  const report = model.fruitHarvestReport(state, { season: 2030 });
  assert.equal(report.records.length, 1);
  assert.equal(report.records[0].fruitName, model.fruitLabel(fruit));
  assert.equal(report.totals.kg, 12.35);

  const updated = actions.saveFruitHarvest({
    fruitId: other.id, date: '2031-01-08', kg: 3, quality: 'Inventada', notes: 'x'.repeat(1200),
  }, created.id);
  assert.equal(updated.id, created.id);
  assert.equal(updated.fruitId, other.id);
  assert.equal(updated.kg, 3);
  assert.equal(updated.quality, '');
  assert.equal(updated.notes.length, 1000);
  state = store.getState();
  assert.equal(model.fruitHarvestReport(state, { season: 2030 }).records.length, 0);
  assert.equal(model.fruitHarvestReport(state, { season: 2031 }).totals.kg, 3);

  assert.throws(() => actions.saveFruitHarvest({ fruitId: 'no-existe', date: '2030-01-01', kg: 1 }), /frutal/i);
  assert.throws(() => actions.saveFruitHarvest({ fruitId: fruit.id, date: '04/07/2030', kg: 1 }), /fecha de la cosecha no es válida/i);
  assert.throws(() => actions.saveFruitHarvest({ fruitId: fruit.id, date: '2030-01-01', kg: 0 }), /mayor que cero/i);
  assert.throws(() => actions.saveFruitHarvest({ fruitId: fruit.id, date: '2030-01-01', kg: 1000001 }), /mayor que cero/i);
  assert.throws(() => actions.saveFruitHarvest({ fruitId: fruit.id, date: '2030-01-01', kg: 1 }, 'no-existe'), /no existe/i);

  const removed = actions.deleteFruitHarvest(created.id);
  assert.equal(removed.id, created.id);
  assert.deepEqual(store.getState().fruitHarvests, []);
  assert.throws(() => actions.deleteFruitHarvest(created.id), /no existe/i);
});

test('las tareas manuales pueden vincularse a un frutal y la recurrencia conserva el vínculo', () => {
  const { parcel } = addBasicFarm();
  const fruit = actions.saveFruitTree({ parcelId: parcel.id, species: 'Limonero', variety: 'Verna', count: 1 });
  const info = model.fruitSpeciesInfo(fruit);
  const task = actions.addManualTask({
    title: 'Podar limonero', dueDate: '2030-02-10', notes: '', recurrence: 'weekly', repeatUntil: '2030-03-31', fruitId: fruit.id,
  });
  assert.equal(task.fruitId, fruit.id);
  const listed = model.allTasks(store.getState(), 2030).find((item) => item.id === task.id);
  assert.equal(listed.fruitId, fruit.id);
  assert.equal(listed.fruitName, model.fruitLabel(fruit));
  assert.equal(listed.fruitIcon, info.icon);
  assert.equal(listed.fruitColor, info.color);
  assert.equal(listed.manual, true);

  actions.toggleTask(listed);
  const state = store.getState();
  const occurrences = state.manualTasks.filter((item) => item.title === 'Podar limonero');
  assert.equal(occurrences.length, 2);
  const next = occurrences.find((item) => item.id !== task.id);
  assert.equal(next.fruitId, fruit.id);
  assert.equal(next.dueDate, '2030-02-17');
  assert.equal(next.previousId, task.id);

  const plain = actions.addManualTask({ title: 'Regar', dueDate: '2030-02-11', notes: '' });
  assert.equal(plain.fruitId, null);
  assert.equal(actions.updateManualTask(plain.id, { fruitId: fruit.id }).fruitId, fruit.id);
  assert.equal(actions.updateManualTask(plain.id, { fruitId: null }).fruitId, null);
  assert.throws(() => actions.updateManualTask(plain.id, { fruitId: 'no-existe' }), /no existe/i);
  assert.throws(() => actions.addManualTask({ title: 'Otra', dueDate: '2030-02-11', fruitId: 'no-existe' }), /no existe/i);
});

test('los riegos de frutales toman la parcela del frutal y se guardan sin bancal', () => {
  const { parcel, bed } = addBasicFarm();
  const second = actions.addParcel({ name: 'Fruta', color: '#c98a4b', notes: '' });
  const fruit = actions.saveFruitTree({ parcelId: second.id, species: 'Aguacate', count: 2 });
  const entry = actions.saveIrrigation({
    date: '2030-07-04', parcelId: parcel.id, bedId: bed.id, fruitId: fruit.id, method: 'drip', minutes: 45, liters: 0, notes: 'Aguacate',
  });
  assert.equal(entry.fruitId, fruit.id);
  assert.equal(entry.parcelId, second.id);
  assert.equal(entry.bedId, null);
  assert.equal(entry.minutes, 45);
  assert.equal(entry.source, 'manual');

  const moved = actions.saveFruitTree({
    parcelId: parcel.id, species: fruit.species, variety: fruit.variety, count: fruit.count,
  }, fruit.id);
  assert.equal(moved.parcelId, parcel.id);
  assert.equal(store.getState().irrigations.find((item) => item.id === entry.id).parcelId, parcel.id);
  assert.equal(store.getState().irrigations.find((item) => item.id === entry.id).bedId, null);

  const relinked = actions.saveIrrigation({
    date: '2030-07-05', parcelId: parcel.id, bedId: bed.id, fruitId: null, method: 'hose', minutes: 20, liters: 100,
  }, entry.id);
  assert.equal(relinked.fruitId, null);
  assert.equal(relinked.bedId, bed.id);
  assert.equal(relinked.parcelId, parcel.id);

  const regular = actions.saveIrrigation({
    date: '2030-07-06', parcelId: parcel.id, bedId: bed.id, method: 'drip', minutes: 15, liters: 80,
  });
  assert.equal(regular.fruitId, null);
  assert.equal(regular.bedId, bed.id);
  assert.throws(() => actions.saveIrrigation({ date: '2030-07-06', fruitId: 'no-existe', minutes: 10 }), /frutal/i);
  assert.throws(() => actions.saveIrrigation({ date: '2030-07-06', fruitId: fruit.id, minutes: 0, liters: 0 }), /duración|litros/i);
});

test('borrar un frutal, su parcela o vaciar el plan limpia cosechas, riegos y vínculos sin borrar tareas', () => {
  const first = actions.addParcel({ name: 'Parcela A', color: '#4f8a5b', notes: '' });
  const second = actions.addParcel({ name: 'Parcela B', color: '#c98a4b', notes: '' });
  const fruitA = actions.saveFruitTree({ parcelId: first.id, species: 'Naranjo', count: 1 });
  const fruitB = actions.saveFruitTree({ parcelId: second.id, species: 'Peral', count: 1 });
  actions.saveFruitHarvest({ fruitId: fruitA.id, date: '2030-11-01', kg: 10 });
  const harvestB = actions.saveFruitHarvest({ fruitId: fruitB.id, date: '2030-11-02', kg: 4 });
  actions.saveIrrigation({ date: '2030-07-01', fruitId: fruitA.id, method: 'drip', minutes: 30 });
  actions.saveIrrigation({ date: '2030-07-02', fruitId: fruitB.id, method: 'drip', minutes: 30 });
  const bedIrrigation = actions.saveIrrigation({ date: '2030-07-03', parcelId: first.id, method: 'hose', minutes: 10 });
  const taskA = actions.addManualTask({ title: 'Revisar naranjo', dueDate: '2030-03-01', notes: '', fruitId: fruitA.id });
  const taskB = actions.addManualTask({ title: 'Revisar peral', dueDate: '2030-03-01', notes: '', fruitId: fruitB.id });

  actions.deleteFruitTree(fruitA.id);
  let state = store.getState();
  assert.deepEqual(state.fruitHarvests.map((item) => item.id), [harvestB.id]);
  assert.ok(!state.irrigations.some((item) => item.fruitId === fruitA.id));
  assert.ok(state.irrigations.some((item) => item.fruitId === fruitB.id));
  assert.ok(state.irrigations.some((item) => item.id === bedIrrigation.id));
  assert.equal(state.manualTasks.find((item) => item.id === taskA.id).fruitId, null);
  assert.equal(state.manualTasks.find((item) => item.id === taskB.id).fruitId, fruitB.id);

  const result = actions.deleteParcel(second.id);
  assert.equal(result.fruits, 1);
  state = store.getState();
  assert.deepEqual(state.fruitHarvests, []);
  assert.ok(!state.irrigations.some((item) => item.fruitId === fruitB.id));
  assert.equal(state.manualTasks.find((item) => item.id === taskB.id).fruitId, null);
  assert.equal(state.manualTasks.length, 2);
  assert.ok(state.irrigations.some((item) => item.id === bedIrrigation.id));

  const fruitC = actions.saveFruitTree({ parcelId: first.id, species: 'Mango', count: 1 });
  actions.saveFruitHarvest({ fruitId: fruitC.id, date: '2030-11-03', kg: 2 });
  actions.saveIrrigation({ date: '2030-07-04', fruitId: fruitC.id, method: 'drip', minutes: 30 });
  actions.clearPlan();
  state = store.getState();
  assert.deepEqual(state.fruitTrees, []);
  assert.deepEqual(state.fruitHarvests, []);
  assert.deepEqual(state.manualTasks, []);
  assert.ok(!state.irrigations.some((item) => item.fruitId === fruitC.id));
});

test('vincular notas y observaciones a un frutal con ubicación derivada', () => {
  const { parcel, bed } = addBasicFarm();
  const second = actions.addParcel({ name: 'Fruta', color: '#c98a4b', notes: '' });
  actions.addBed({ parcelId: second.id, name: 'Bancal fruta', lengthM: 6, widthM: 1.2, notes: '' });
  const fruit = actions.saveFruitTree({ parcelId: second.id, species: 'Aguacate', count: 2 });

  const note = actions.saveNote({
    title: 'Hojas amarillas', date: '2030-05-01', text: 'Revisar riego', fruitId: fruit.id,
  });
  assert.equal(note.fruitId, fruit.id);
  assert.equal(actions.saveNote({ title: 'Hojas amarillas', date: '2030-05-01', text: 'Revisar riego', fruitId: null }, note.id).fruitId, null);
  assert.throws(() => actions.saveNote({ title: 'Mala', date: '2030-05-01', fruitId: 'no-existe' }), /frutal seleccionado no existe/i);
  const linkedNote = actions.saveNote({
    title: 'Nota del frutal', date: '2030-05-02', text: 'Con foto', fruitId: fruit.id, photo: 'data:image/png;base64,AAA',
  });
  assert.equal(linkedNote.fruitId, fruit.id);

  const observation = actions.saveScouting({
    date: '2030-06-01', fruitId: fruit.id, parcelId: parcel.id, bedId: bed.id,
    name: 'Pulgón', type: 'pest', severity: 'high', status: 'observing',
  });
  assert.equal(observation.fruitId, fruit.id);
  assert.equal(observation.parcelId, second.id);
  assert.equal(observation.bedId, null);
  assert.equal(observation.plantingId, null);
  assert.equal(observation.cropId, null);
  assert.throws(() => actions.saveScouting({ date: '2030-06-01', fruitId: 'no-existe', name: 'Falsa' }), /frutal seleccionado no existe/i);

  actions.saveFruitTree({
    parcelId: parcel.id, species: fruit.species, variety: fruit.variety, count: fruit.count,
  }, fruit.id);
  const state = store.getState();
  assert.equal(state.scouting.find((entry) => entry.id === observation.id).parcelId, parcel.id);
  const history = model.fruitHistory(state, fruit.id, { year: 2030 });
  assert.equal(history.totals.noteCount, 1);
  assert.equal(history.totals.notePhotoCount, 1);
  assert.equal(history.totals.scoutingCount, 1);
  assert.equal(history.totals.scoutingOpenCount, 1);
});

test('borrar un frutal o su parcela conserva notas y observaciones sin el vínculo', () => {
  const first = actions.addParcel({ name: 'Frutales A', color: '#4f8a5b', notes: '' });
  const second = actions.addParcel({ name: 'Frutales B', color: '#c98a4b', notes: '' });
  const fruitA = actions.saveFruitTree({ parcelId: first.id, species: 'Naranjo', count: 1 });
  const fruitB = actions.saveFruitTree({ parcelId: second.id, species: 'Peral', count: 1 });
  const noteA = actions.saveNote({ title: 'Nota A', date: '2030-05-01', fruitId: fruitA.id });
  const noteB = actions.saveNote({ title: 'Nota B', date: '2030-05-02', fruitId: fruitB.id });
  const observationA = actions.saveScouting({ date: '2030-06-01', name: 'Obs A', fruitId: fruitA.id, type: 'pest' });
  const observationB = actions.saveScouting({ date: '2030-06-02', name: 'Obs B', fruitId: fruitB.id, type: 'disease' });

  actions.deleteFruitTree(fruitA.id);
  let state = store.getState();
  assert.equal(state.notes.length, 2);
  assert.equal(state.notes.find((entry) => entry.id === noteA.id).fruitId, null);
  assert.equal(state.notes.find((entry) => entry.id === noteB.id).fruitId, fruitB.id);
  assert.equal(state.scouting.find((entry) => entry.id === observationA.id).fruitId, null);
  assert.equal(state.scouting.find((entry) => entry.id === observationB.id).fruitId, fruitB.id);

  actions.deleteParcel(second.id);
  state = store.getState();
  assert.equal(state.notes.find((entry) => entry.id === noteB.id).fruitId, null);
  assert.equal(state.scouting.find((entry) => entry.id === observationB.id).fruitId, null);
  assert.equal(state.notes.length, 2);
  assert.equal(state.scouting.length, 2);

  const fruitC = actions.saveFruitTree({ parcelId: first.id, species: 'Mango', count: 1 });
  actions.saveNote({ title: 'Nota C', date: '2030-07-01', fruitId: fruitC.id });
  const observationC = actions.saveScouting({ date: '2030-07-02', name: 'Obs C', fruitId: fruitC.id, type: 'weed' });
  actions.clearPlan();
  state = store.getState();
  assert.deepEqual(state.notes, []);
  assert.equal(state.scouting.find((entry) => entry.id === observationC.id).fruitId, null);
  assert.equal(state.scouting.length, 3);
});

test('exportar el historial del frutal a CSV respeta filtros y falla si no hay actividad', () => {
  const { parcel } = addBasicFarm();
  const fruit = actions.saveFruitTree({ parcelId: parcel.id, species: 'Aguacate', count: 2 });
  actions.saveFruitHarvest({ fruitId: fruit.id, date: '2030-11-01', kg: 2.5, quality: 'Buena' });
  actions.saveFruitHarvest({ fruitId: fruit.id, date: '2031-01-01', kg: 1 });
  actions.saveNote({ title: 'Nota del frutal', date: '2030-05-01', fruitId: fruit.id });
  actions.saveScouting({ date: '2030-06-01', fruitId: fruit.id, name: 'Pulgón', type: 'pest', severity: 'high' });

  const all = actions.fruitHistoryCsv(fruit.id);
  assert.match(all.filename, /^surco-frutal-fruit-.*-todo\.csv$/);
  assert.ok(all.content.startsWith('Fecha;Tipo;Detalle;Kg;Calidad;Minutos;Litros;Estado;Notas\r\n'));
  assert.ok(all.content.includes('2030-11-01;Cosecha;'));
  assert.ok(all.content.includes('Nota del frutal'));
  assert.ok(all.content.includes('Observación'));

  const year2030 = actions.fruitHistoryCsv(fruit.id, { year: 2030 });
  assert.match(year2030.filename, /-2030\.csv$/);
  assert.ok(year2030.content.includes('2030-11-01'));
  assert.ok(!year2030.content.includes('2031-01-01'));

  const notes = actions.fruitHistoryCsv(fruit.id, { type: 'note' });
  assert.ok(notes.content.includes('Nota del frutal'));
  assert.ok(!notes.content.includes('Cosecha'));
  assert.throws(() => actions.fruitHistoryCsv(fruit.id, { year: 2020 }), /no hay actividad/i);
  assert.throws(() => actions.fruitHistoryCsv('no-existe'), /no existe/i);
});
