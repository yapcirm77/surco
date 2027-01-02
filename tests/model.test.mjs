import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, normalizeState } from '../js/seed.js';
import { addDays } from '../js/utils.js';
import {
  allTasks,
  associationAdvice,
  autoItineraryTaskId,
  autoTaskId,
  bedCoverKindLabel,
  bedCoverOverlap,
  bedCoversForSeason,
  bedHydraulicSummary,
  bedWaterEstimate,
  bedWaterSchedule,
  buildSeedPlan,
  buildSeedLists,
  compareParcelMapPosition,
  computeDates,
  costCategoryLabel,
  costReport,
  defaultParcelMapPosition,
  eventsBetween,
  familySummary,
  fruitHistory,
  fruitHarvestReport,
  fruitLabel,
  fruitSpeciesInfo,
  getCrop,
  getItinerary,
  getStartType,
  harvestIncome,
  harvestQuantityKg,
  harvestReport,
  harvestSeason,
  harvestSalePrice,
  itineraryOffsetLabel,
  itineraryTaskDueDate,
  itineraryUsage,
  nurseryReport,
  normalizeDepletionPct,
  normalizeEffectiveRainFactor,
  normalizeKcProfile,
  normalizeRootDepth,
  normalizeSoilTexture,
  normalizeWaterProfile,
  parcelWaterSummary,
  plantingLabel,
  plantingHarvestTotals,
  plantingMetrics,
  plantingWaterStage,
  profitReport,
  rotationConflict,
  rotationPlantings,
  seedNeeds,
  seasonPlantings,
  seasonSummary,
  sunCompatibility,
  suggestRows,
  soilTextureAwcMmPerCm,
} from '../js/model.js';

function blankState() {
  const state = createInitialState({ demo: false });
  state.settings.season = 2030;
  state.parcels = [{ id: 'p1', name: 'Parcela', color: '#4f8a5b', notes: '' }];
  state.beds = [{ id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 8, widthM: 1.2, notes: '' }];
  return state;
}

function addPlanting(state, overrides = {}) {
  const crop = getCrop(state, overrides.cropId || 'tomate');
  const startType = overrides.startType || (Number(overrides.daysNursery ?? crop.daysNursery) > 0 ? 'self' : 'direct');
  const daysNursery = startType === 'self' ? (overrides.daysNursery ?? crop.daysNursery) : 0;
  const planting = {
    id: overrides.id || 'planting-1',
    cropId: overrides.cropId || 'tomate',
    varietyId: overrides.varietyId || null,
    bedId: overrides.bedId || 'b1',
    season: overrides.season ?? state.settings.season,
    sowDate: overrides.sowDate || '2030-02-20',
    lengthM: overrides.lengthM ?? 8,
    rows: overrides.rows ?? 2,
    startType,
    daysNursery,
    daysToHarvest: overrides.daysToHarvest ?? crop.daysToHarvest,
    harvestDays: overrides.harvestDays ?? crop.harvestDays,
    notes: '',
    ...computeDates({
      sowDate: overrides.sowDate || '2030-02-20',
      daysNursery,
      daysToHarvest: overrides.daysToHarvest ?? crop.daysToHarvest,
      harvestDays: overrides.harvestDays ?? crop.harvestDays,
    }),
  };
  state.plantings.push(planting);
  return planting;
}

test('normaliza los frutales y descarta los de parcelas inexistentes', () => {
  const normalized = normalizeState({
    parcels: [{ id: 'p1', name: 'Parcela' }],
    fruitTrees: [
      {
        id: 'f1', parcelId: 'p1', speciesId: 'aguacate', species: 'Aguacate', variety: 'Hass',
        count: '4', spacingM: '6', rowSpacingM: '5', plantedYear: 2020, name: 'Aguacates del fondo',
      },
      { id: 'f2', parcelId: 'p1', speciesId: 'custom', species: 'Chirimoya', count: 0, spacingM: '200' },
      { id: 'f3', parcelId: 'no-existe', speciesId: 'mango', count: 2 },
    ],
  });
  assert.equal(normalized.fruitTrees.length, 2);
  assert.equal(normalized.fruitTrees[0].id, 'f1');
  assert.equal(normalized.fruitTrees[0].speciesId, 'aguacate');
  assert.equal(normalized.fruitTrees[0].count, 4);
  assert.equal(normalized.fruitTrees[0].spacingM, 6);
  assert.equal(normalized.fruitTrees[0].plantedYear, 2020);
  assert.equal(normalized.fruitTrees[1].speciesId, 'custom');
  assert.equal(normalized.fruitTrees[1].species, 'Chirimoya');
  assert.equal(normalized.fruitTrees[1].count, 1);
  assert.equal(normalized.fruitTrees[1].spacingM, null);
  assert.equal(createInitialState({ demo: true }).fruitTrees.length, 4);
  assert.deepEqual(normalizeState({}).fruitTrees, []);
});

test('computeDates con semillero', () => {
  const dates = computeDates({ sowDate: '2030-02-20', daysNursery: 45, daysToHarvest: 65, harvestDays: 90 });
  assert.deepEqual(dates, {
    sowDate: '2030-02-20',
    transplantDate: '2030-04-06',
    harvestStart: '2030-06-10',
    harvestEnd: '2030-09-08',
  });
});

test('computeDates con siembra directa', () => {
  const dates = computeDates({ sowDate: '2030-04-01', daysNursery: 0, daysToHarvest: 90, harvestDays: 30 });
  assert.equal(dates.transplantDate, null);
  assert.equal(dates.harvestStart, '2030-06-30');
  assert.equal(dates.harvestEnd, '2030-07-30');
});

test('posiciones por defecto del mapa en cuadrícula de tres columnas', () => {
  assert.deepEqual(defaultParcelMapPosition(0), { x: 60, y: 60 });
  assert.deepEqual(defaultParcelMapPosition(1), { x: 460, y: 60 });
  assert.deepEqual(defaultParcelMapPosition(2), { x: 860, y: 60 });
  assert.deepEqual(defaultParcelMapPosition(3), { x: 60, y: 620 });
  assert.deepEqual(defaultParcelMapPosition(4), { x: 460, y: 620 });
  assert.deepEqual(defaultParcelMapPosition(5), { x: 860, y: 620 });
});

test('el orden de lectura del mapa sigue filas y columnas aunque cambie el orden de alta', () => {
  const unordered = [
    { id: 'd', mapX: 860, mapY: 620 },
    { id: 'b', mapX: 460, mapY: 60 },
    { id: 'c', mapX: 60, mapY: 620 },
    { id: 'a', mapX: 60, mapY: 60 },
  ];
  assert.deepEqual(unordered.slice().sort(compareParcelMapPosition).map((item) => item.id), ['a', 'b', 'c', 'd']);
});

test('normalizar estado migra la cuadrícula automática antigua de 2 a 3 columnas sin mover diseños personalizados', () => {
  const legacyAuto = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    parcels: Array.from({ length: 5 }, (_, index) => ({
      id: `p${index}`, name: `Parcela ${index + 1}`, color: '#4f8a5b',
      mapX: 60 + (index % 2) * 400,
      mapY: 60 + Math.floor(index / 2) * 440,
    })),
  };
  const migrated = normalizeState(legacyAuto);
  migrated.parcels.forEach((parcel, index) => {
    assert.deepEqual({ x: parcel.mapX, y: parcel.mapY }, defaultParcelMapPosition(index));
  });
  assert.deepEqual({ x: migrated.parcels[2].mapX, y: migrated.parcels[2].mapY }, { x: 860, y: 60 });

  const custom = structuredClone(legacyAuto);
  custom.parcels[2].mapX = 137;
  custom.parcels[2].mapY = 211;
  const respected = normalizeState(custom);
  assert.deepEqual(
    respected.parcels.map((parcel) => ({ x: parcel.mapX, y: parcel.mapY })),
    custom.parcels.map((parcel) => ({ x: parcel.mapX, y: parcel.mapY })),
  );
});

test('métricas de una siembra: plantas, superficie y rendimiento', () => {
  const state = blankState();
  const planting = addPlanting(state);
  const metrics = plantingMetrics(state, planting);
  assert.equal(metrics.plantsPerRow, 16); // 800 cm / 50 cm
  assert.equal(metrics.plants, 32);
  assert.equal(metrics.areaM2, 9.6);
  assert.equal(Number(metrics.yieldKg.toFixed(1)), 33.6);
});

test('cálculo de semillas y bandejas según el tipo de inicio', () => {
  const state = blankState();

  const selfPlanting = addPlanting(state, { id: 'tomate-self', startType: 'self', daysNursery: 45 });
  const selfNeeds = seedNeeds(state, selfPlanting);
  assert.equal(selfNeeds.startType, 'self');
  assert.equal(selfNeeds.plantsNeeded, 32);
  assert.equal(selfNeeds.plantsToStart, 36); // 32 / 0,90, redondeado hacia arriba
  assert.equal(selfNeeds.traysToStart, 1); // 36 plantas / 40 celdas
  assert.equal(selfNeeds.seedsToBuy, 40); // 36 semillas + 10 % de reserva
  assert.ok(Math.abs(selfNeeds.grams - 0.1333) < 0.001);

  const direct = addPlanting(state, { id: 'tomate-direct', startType: 'direct', daysNursery: 0 });
  const directNeeds = seedNeeds(state, direct);
  assert.equal(directNeeds.traysToStart, 0);
  assert.equal(directNeeds.seedsToBuy, 36); // 32 semillas + 10 % de reserva
  assert.ok(Math.abs(directNeeds.grams - 0.12) < 0.001);

  const bought = addPlanting(state, { id: 'tomate-bought', startType: 'bought', daysNursery: 45 });
  const boughtNeeds = seedNeeds(state, bought);
  assert.equal(boughtNeeds.plantsToOrder, 32);
  assert.equal(boughtNeeds.seedsToBuy, 0);
  assert.equal(boughtNeeds.grams, null);
  assert.equal(boughtNeeds.plantsToStart, 0);
});

test('colinabo calcula semillas y bandejas con su marco más estrecho', () => {
  const state = blankState();
  const crop = getCrop(state, 'colinabo');
  assert.equal(crop.spacingCm, 25);
  assert.equal(crop.rowSpacingCm, 30);
  const planting = addPlanting(state, {
    id: 'colinabo-self',
    cropId: 'colinabo',
    startType: 'self',
    daysNursery: 30,
  });
  const needs = seedNeeds(state, planting);
  assert.equal(needs.plantsNeeded, 64);
  assert.equal(needs.plantsToStart, 72);
  assert.equal(needs.traysToStart, 2);
  assert.equal(needs.seedsToBuy, 80);
  assert.ok(Math.abs(needs.grams - 0.2667) < 0.001);
});

test('tipo de inicio inferido en datos antiguos', () => {
  assert.equal(getStartType({ daysNursery: 30 }), 'self');
  assert.equal(getStartType({ daysNursery: 0 }), 'direct');
  assert.equal(getStartType({ startType: 'bought', daysNursery: 30 }), 'bought');
});

test('listas de semillas y plantones del plan de ejemplo', () => {
  const state = createInitialState({ demo: true });
  const season = state.settings.season;
  const data = buildSeedLists(state, season);
  assert.equal(data.seeds.length, 4);
  assert.equal(data.self.length, 2);
  assert.equal(data.bought.length, 0);
  assert.equal(data.issues.length, 0);
  assert.equal(data.totals.selfPlants, 123);
  assert.equal(data.totals.selfTrays, 2);
  assert.ok(Math.abs(data.totals.seedGrams - 63.0914) < 0.01);
  const tomato = data.seeds.find((group) => group.cropId === 'tomate');
  assert.equal(tomato.seedsToBuy, 40);
  assert.equal(tomato.grams.toFixed(2), '0.13');
});

test('las listas avisan de datos de semillas incompletos', () => {
  const state = blankState();
  const crop = state.crops.find((item) => item.id === 'tomate');
  crop.seedsPerGram = 0;
  crop.trayCells = 0;
  addPlanting(state, { id: 'tomate-sin-datos', startType: 'self', daysNursery: 45 });
  const data = buildSeedLists(state, state.settings.season);
  assert.equal(data.issues.length, 1);
  assert.ok(data.issues[0].reasons.includes('faltan semillas por gramo'));
  assert.ok(data.issues[0].reasons.includes('falta el tamaño de bandeja'));
  assert.equal(data.seeds[0].seedDataComplete, false);
  assert.equal(data.self[0].trayDataComplete, false);
  assert.equal(data.totals.seedGrams, 0);
});

test('conversión de cantidades de cosecha a kilos', () => {
  assert.equal(harvestQuantityKg({ quantity: 2.5, unit: 'kg' }), 2.5);
  assert.equal(harvestQuantityKg({ quantity: 1250, unit: 'g' }), 1.25);
  assert.equal(harvestQuantityKg({ quantity: 12, unit: 'unidades' }), null);
  assert.equal(harvestQuantityKg({ quantity: 2, unit: 'litros' }), null);
});

test('el estado de ejemplo incluye cosechas históricas', () => {
  const state = createInitialState({ demo: true });
  const season = state.settings.season;
  assert.ok(state.harvests.length >= 7);
  const all = harvestReport(state);
  assert.equal(all.records.length, state.harvests.length);
  assert.equal(all.totals.kg, 47.5);
  assert.equal(all.totals.workMinutes, 480);
  assert.equal(all.totals.otherUnitRecords, 1);
  assert.equal(harvestReport(state, { season }).records.length, 0);
  assert.equal(harvestReport(state, { season: season - 1 }).records.length, 6);
  assert.equal(harvestReport(state, { season: season - 1 }).totals.kg, 47.5);
  assert.equal(harvestReport(state, { season: season - 2 }).records.length, 1);
});

test('informe de cosechas por siembra, cultivo y búsqueda', () => {
  const state = createInitialState({ demo: true });
  const season = state.settings.season;
  const previous = harvestReport(state, { season: season - 1 });
  assert.equal(previous.byPlanting.length, 4);
  assert.equal(previous.byCrop.length, 4);
  const tomato = previous.byPlanting.find((entry) => entry.planting.id === 'planting-b1-tomate-prev');
  assert.equal(tomato.records, 2);
  assert.equal(tomato.actualKg, 19.7);
  assert.equal(tomato.workMinutes, 210);
  assert.ok(tomato.percent > 0);
  const totals = plantingHarvestTotals(state, 'planting-b1-tomate-prev');
  assert.equal(totals.kg, 19.7);
  assert.equal(totals.workMinutes, 210);
  assert.equal(totals.count, 2);
  assert.equal(harvestReport(state, { query: 'tomate' }).records.length, 2);
  assert.equal(harvestReport(state, { query: 'cogollos' }).records.length, 1);
});

test('una cosecha pertenece a la temporada del año de su fecha, no a la de su siembra', () => {
  const state = blankState();
  state.settings.laborRate = 10;
  const planting = addPlanting(state, {
    id: 'tomate-invierno', season: 2030, sowDate: '2029-10-01',
  });
  state.harvests = [
    {
      id: 'h-2029', plantingId: planting.id, date: '2029-12-31', quantity: 2, unit: 'kg',
      price: 3, quality: 'Buena', workMinutes: 60, notes: '',
    },
    {
      id: 'h-2030', plantingId: planting.id, date: '2030-01-02', quantity: 3, unit: 'kg',
      price: 3, quality: 'Buena', workMinutes: 120, notes: '',
    },
  ];

  assert.equal(harvestSeason(state.harvests[0]), 2029);
  assert.equal(harvestSeason({ date: '' }), null);
  const previous = harvestReport(state, { season: 2029 });
  assert.equal(previous.records.length, 1);
  assert.equal(previous.records[0].season, 2029);
  assert.equal(previous.records[0].planting.season, 2030);
  assert.equal(previous.totals.kg, 2);
  const current = harvestReport(state, { season: 2030 });
  assert.equal(current.records.length, 1);
  assert.equal(current.records[0].season, 2030);
  assert.equal(current.totals.kg, 3);
  assert.equal(harvestReport(state).records.length, 2);

  const profitPrevious = profitReport(state, 2029);
  assert.equal(profitPrevious.revenue, 6);
  assert.equal(profitPrevious.harvestKg, 2);
  const profitCurrent = profitReport(state, 2030);
  assert.equal(profitCurrent.revenue, 9);
  assert.equal(profitCurrent.harvestKg, 3);
  assert.equal(costReport(state, 2029).harvestWork.minutes, 60);
  assert.equal(costReport(state, 2030).harvestWork.minutes, 120);
});

test('resumen de mano de obra y costes por cultivo', () => {
  const state = blankState();
  state.settings.laborRate = 10;
  const planting = addPlanting(state, { id: 'tomate-2030', cropId: 'tomate', season: 2030, sowDate: '2030-02-20' });
  state.harvests = [
    {
      id: 'harvest-1', plantingId: planting.id, date: '2030-06-01', quantity: 2, unit: 'kg',
      quality: 'Buena', workMinutes: 90, notes: '',
    },
  ];
  state.labor = [
    {
      id: 'labor-1', date: '2030-03-01', season: 2030, plantingId: planting.id,
      cropId: 'tomate', cropName: 'Tomate', description: 'Tutorar', minutes: 30,
      hourlyRate: 20, notes: '',
    },
  ];
  state.costs = [
    {
      id: 'cost-1', date: '2030-03-01', season: 2030, plantingId: planting.id,
      cropId: 'tomate', cropName: 'Tomate', category: 'seeds', description: 'Semillas', amount: 5, notes: '',
    },
    {
      id: 'cost-2', date: '2030-03-02', season: 2030, plantingId: null,
      cropId: null, cropName: '', category: 'soil', description: 'Mantillo', amount: 7, notes: '',
    },
  ];

  const report = costReport(state, 2030);
  assert.equal(report.harvestWork.minutes, 90);
  assert.equal(report.harvestWork.cost, 15);
  assert.equal(report.totals.explicitMinutes, 30);
  assert.equal(report.totals.explicitLaborCost, 10);
  assert.equal(report.totals.laborMinutes, 120);
  assert.equal(report.totals.laborCost, 25);
  assert.equal(report.totals.inputCost, 12);
  assert.equal(report.totals.totalCost, 37);
  assert.equal(report.totals.harvestKg, 2);
  assert.equal(report.totals.costPerKg, 18.5);
  const tomato = report.groups.find((group) => group.name === 'Tomate');
  assert.equal(tomato.totalCost, 30);
  assert.equal(tomato.harvestKg, 2);
  assert.equal(tomato.costPerKg, 15);
  const general = report.groups.find((group) => group.name === 'General');
  assert.equal(general.inputCost, 7);
  assert.equal(report.categories.length, 2);
  assert.equal(costCategoryLabel('soil'), 'Abonos y sustratos');
});

test('sugerencia de filas según ancho del bancal', () => {
  const state = blankState();
  const bed = state.beds[0];
  const crop = getCrop(state, 'tomate');
  assert.equal(suggestRows(bed, crop), 1); // 120 cm / 70 cm
});

test('aviso de rotación por familia repetida', () => {
  const state = blankState();
  addPlanting(state, { id: 'pimiento-2029', cropId: 'pimiento', season: 2029, sowDate: '2029-03-20' });
  const current = addPlanting(state, { id: 'tomate-2030', cropId: 'tomate', season: 2030, sowDate: '2030-02-20' });
  const conflict = rotationConflict(state, current);
  assert.ok(conflict);
  assert.equal(conflict.family, 'Solanáceas');
  assert.equal(conflict.prior.season, 2029);
  assert.equal(conflict.priorDate, conflict.prior.transplantDate);
  assert.equal(conflict.priorYear, 2029);
  assert.equal(conflict.gapYears, 1);
});

test('sin aviso de rotación cuando la familia descansa lo suficiente', () => {
  const state = blankState();
  addPlanting(state, { id: 'pimiento-2027', cropId: 'pimiento', season: 2027, sowDate: '2027-03-20' });
  const current = addPlanting(state, { id: 'tomate-2030', cropId: 'tomate', season: 2030, sowDate: '2030-02-20' });
  assert.equal(rotationConflict(state, current), null);
});

test('una misma siembra copiada en dos temporadas no cuenta como familia repetida', () => {
  const state = blankState();
  const original = addPlanting(state, {
    id: 'col-2026-copy', cropId: 'col', season: 2026, sowDate: '2026-11-20',
  });
  const copy = addPlanting(state, {
    id: 'col-2027', cropId: 'col', season: 2027, sowDate: '2026-11-20',
  });
  assert.equal(rotationConflict(state, original), null);
  assert.equal(rotationConflict(state, copy), null);
});

test('la rotación usa las fechas reales y no la temporada asignada', () => {
  const state = blankState();
  const prior = addPlanting(state, {
    id: 'coliflor-temporada-2031', cropId: 'coliflor', season: 2031, sowDate: '2029-03-20',
  });
  const current = addPlanting(state, {
    id: 'col-temporada-2029', cropId: 'col', season: 2029, sowDate: '2030-02-20',
  });
  const conflict = rotationConflict(state, current);
  assert.ok(conflict);
  assert.equal(conflict.prior.id, prior.id);
  assert.equal(conflict.priorDate, prior.transplantDate);
  assert.equal(conflict.priorYear, 2029);
  assert.equal(conflict.gapYears, 1);
  assert.equal(rotationConflict(state, prior), null);
});

test('detecta una repetición real dentro de la misma temporada', () => {
  const state = blankState();
  const prior = addPlanting(state, {
    id: 'brocoli-2030', cropId: 'brocoli', season: 2030, sowDate: '2030-01-10',
    startType: 'bought', daysNursery: 0, daysToHarvest: 40, harvestDays: 10,
  });
  const current = addPlanting(state, {
    id: 'rabano-2030', cropId: 'rabano', season: 2030, sowDate: '2030-04-01',
  });
  const conflict = rotationConflict(state, current);
  assert.ok(conflict);
  assert.equal(conflict.prior.id, prior.id);
  assert.equal(conflict.family, 'Brassicáceas');
  assert.equal(conflict.priorYear, 2030);
  assert.equal(conflict.gapYears, 0);
});

test('Rotaciones ordena los cultivos por el inicio real de su ciclo', () => {
  const state = blankState();
  const bought = { season: 2027, startType: 'bought', daysNursery: 0 };
  addPlanting(state, { ...bought, id: 'a-brocoli-nov', cropId: 'brocoli', sowDate: '2026-11-20' });
  addPlanting(state, { ...bought, id: 'b-coliflor-nov', cropId: 'coliflor', sowDate: '2026-11-20' });
  addPlanting(state, { ...bought, id: 'c-brocoli-dic', cropId: 'brocoli', sowDate: '2026-12-08' });
  addPlanting(state, { ...bought, id: 'd-lechuga-mar', cropId: 'lechuga', sowDate: '2027-03-10' });
  addPlanting(state, { ...bought, id: 'e-rabano-mar', cropId: 'rabano', sowDate: '2027-03-10' });
  // Creada en último lugar, pero con fecha anterior al bloque de lechugas y rábanos.
  addPlanting(state, { ...bought, id: 'f-coliflor-dic-tardia', cropId: 'coliflor', sowDate: '2026-12-08' });
  assert.deepEqual(
    rotationPlantings(state, 2027, 'b1').map((planting) => planting.id),
    ['a-brocoli-nov', 'b-coliflor-nov', 'c-brocoli-dic', 'f-coliflor-dic-tardia', 'd-lechuga-mar', 'e-rabano-mar'],
  );
});

test('las tareas automáticas se generan a partir de las siembras', () => {
  const state = blankState();
  addPlanting(state);
  const tasks = allTasks(state, 2030);
  const auto = tasks.filter((task) => task.auto);
  assert.equal(auto.length, 4);
  assert.deepEqual(auto.map((task) => task.kind).sort(), ['harvest', 'harvest-end', 'sow', 'transplant']);
  const sow = auto.find((task) => task.kind === 'sow');
  assert.equal(sow.id, autoTaskId('sow', 'planting-1'));
  assert.equal(sow.done, false);
});

test('una plántula comprada genera una tarea y un evento de plantación', () => {
  const state = blankState();
  addPlanting(state, { startType: 'bought', daysNursery: 45 });
  const auto = allTasks(state, 2030).filter((task) => task.auto);
  assert.ok(auto.some((task) => task.kind === 'planting'));
  assert.ok(!auto.some((task) => task.kind === 'sow' || task.kind === 'transplant'));
  const events = eventsBetween(state, '2030-01-01', '2030-12-31');
  assert.ok(events.some((event) => event.type === 'plantacion'));
  assert.ok(!events.some((event) => event.type === 'semillero' || event.type === 'siembra' || event.type === 'trasplante'));
});

test('las tareas manuales y el estado hecho se combinan', () => {
  const state = blankState();
  addPlanting(state);
  state.manualTasks.push({ id: 'manual-1', title: 'Comprar semillas', dueDate: '2030-02-01', done: false, notes: '' });
  state.taskProgress[autoTaskId('sow', 'planting-1')] = { done: true, doneAt: '2030-02-20T10:00:00Z' };
  const tasks = allTasks(state, 2030);
  assert.equal(tasks.find((task) => task.id === 'manual-1').auto, false);
  assert.equal(tasks.find((task) => task.id === autoTaskId('sow', 'planting-1')).done, true);
});

test('resumen de temporada y familias', () => {
  const state = blankState();
  addPlanting(state, { id: 'tomate-2030', cropId: 'tomate', season: 2030 });
  addPlanting(state, { id: 'lechuga-2030', cropId: 'lechuga', season: 2030 });
  const plantings = seasonPlantings(state, 2030);
  assert.equal(plantings.length, 2);
  const summary = seasonSummary(state, 2030);
  assert.equal(summary.plantings.length, 2);
  assert.equal(summary.uniqueCrops, 2);
  assert.equal(summary.totalBedArea, 9.6);
  const families = familySummary(state, 2030);
  assert.equal(families.length, 2);
  assert.ok(families.every((family) => family.areaM2 === 9.6));
});

test('la función de rotación no se avisa a sí misma', () => {
  const state = blankState();
  const planting = addPlanting(state);
  assert.equal(rotationConflict(state, planting), null);
});

test('las tareas de itinerario se calculan desde los hitos de la siembra', () => {
  const state = blankState();
  state.itineraries = [
    {
      id: 'it-1', name: 'Rutina', description: '', tasks: [
        { id: 't-nursery', title: 'Semillero', anchor: 'nursery', offsetDays: 0, notes: '' },
        { id: 't-preparar', title: 'Preparar', anchor: 'planting', offsetDays: -7, notes: 'Antes' },
        { id: 't-riego', title: 'Regar', anchor: 'harvest-start', offsetDays: 5, notes: '' },
        { id: 't-final', title: 'Cerrar', anchor: 'harvest-end', offsetDays: 3, notes: '' },
      ],
    },
  ];
  const planting = addPlanting(state);
  planting.itineraryIds = ['it-1'];
  const itinerary = getItinerary(state, 'it-1');
  assert.equal(itinerary.name, 'Rutina');
  assert.equal(itineraryTaskDueDate(planting, itinerary.tasks[0]), '2030-02-20');
  assert.equal(itineraryTaskDueDate(planting, itinerary.tasks[1]), '2030-03-30');
  assert.equal(itineraryTaskDueDate(planting, itinerary.tasks[2]), '2030-06-15');
  assert.equal(itineraryTaskDueDate(planting, itinerary.tasks[3]), '2030-09-11');
  const tasks = allTasks(state, 2030).filter((task) => task.kind === 'itinerary');
  assert.equal(tasks.length, 4);
  assert.ok(tasks.some((task) => task.id === autoItineraryTaskId('it-1', 't-preparar', planting.id)));
  assert.ok(tasks.some((task) => task.title === 'Preparar · Tomate' && task.itineraryName === 'Rutina'));
  assert.ok(seasonSummary(state, 2030).tasks.some((task) => task.kind === 'itinerary'));
  const events = eventsBetween(state, '2030-03-30', '2030-06-15').filter((event) => event.kind === 'itinerary');
  assert.equal(events.length, 2);
  assert.ok(events.every((event) => event.type === 'tarea'));
  assert.ok(events.some((event) => event.id === autoItineraryTaskId('it-1', 't-preparar', planting.id)));
  assert.equal(itineraryOffsetLabel(0), 'El mismo día');
  assert.equal(itineraryOffsetLabel(7), '7 días después');
  assert.equal(itineraryOffsetLabel(-1), '1 día antes');
});

test('las tareas de itinerario sin hito se omiten y el uso se cuenta por temporada', () => {
  const state = blankState();
  state.itineraries = [
    {
      id: 'it-2', name: 'Otra rutina', description: '', tasks: [
        { id: 't-nursery', title: 'Semillero', anchor: 'nursery', offsetDays: 0, notes: '' },
        { id: 't-end', title: 'Fin', anchor: 'harvest-end', offsetDays: 0, notes: '' },
        { id: 't-plant', title: 'Paso', anchor: 'planting', offsetDays: 0, notes: '' },
      ],
    },
  ];
  const direct = addPlanting(state, { id: 'planting-direct', startType: 'direct', daysNursery: 0, harvestDays: 0 });
  direct.itineraryIds = ['it-2'];
  const itinerary = getItinerary(state, 'it-2');
  assert.equal(itineraryTaskDueDate(direct, itinerary.tasks[0]), null);
  assert.equal(itineraryTaskDueDate(direct, itinerary.tasks[1]), null);
  const tasks = allTasks(state, 2030).filter((task) => task.kind === 'itinerary');
  assert.deepEqual(tasks.map((task) => task.title), ['Paso · Tomate']);
  const next = addPlanting(state, { id: 'planting-next', season: 2031, startType: 'direct' });
  next.itineraryIds = ['it-2'];
  assert.equal(itineraryUsage(state, 'it-2', 2030), 1);
  assert.equal(itineraryUsage(state, 'it-2', 2031), 1);
  assert.equal(itineraryUsage(state, 'it-2'), 2);
});

test('la etiqueta de una siembra resume cultivo, variedad y bancal', () => {
  const state = blankState();
  const planting = addPlanting(state, { varietyId: 'var-tomate-cherry' });
  assert.equal(plantingLabel(state, planting), 'Tomate · Cherry · Bancal 1');
  assert.equal(plantingLabel(state, null), '');
});

test('el stock de semillas se descuenta de las necesidades de la temporada', () => {
  const state = blankState();
  addPlanting(state, { varietyId: 'var-tomate-cherry', startType: 'self' });
  const withoutStock = buildSeedPlan(state, 2030).seeds.find((group) => group.cropId === 'tomate');
  assert.equal(withoutStock.stockLots, 0);
  assert.ok(Math.abs(withoutStock.gramsToBuy - withoutStock.grams) < 0.0001);

  state.seedStock = [
    { id: 's1', cropId: 'tomate', varietyId: null, quantity: 0.05, unit: 'g' },
    { id: 's2', cropId: 'tomate', varietyId: 'var-tomate-muchamiel', quantity: 1, unit: 'g' },
  ];
  const withStock = buildSeedPlan(state, 2030).seeds.find((group) => group.cropId === 'tomate');
  assert.equal(withStock.stockLots, 1);
  assert.ok(Math.abs(withStock.stockGrams - 0.05) < 0.0001);
  assert.ok(Math.abs(withStock.gramsToBuy - (withStock.grams - 0.05)) < 0.0001);

  state.seedStock.push({ id: 's3', cropId: 'tomate', varietyId: null, quantity: 15, unit: 'seeds' });
  const withSeeds = buildSeedPlan(state, 2030).seeds.find((group) => group.cropId === 'tomate');
  assert.ok(Math.abs(withSeeds.stockSeeds - 30) < 0.0001);
  assert.ok(Math.abs(withSeeds.stockGrams - (0.05 + 15 / 300)) < 0.0001);
});

test('el informe de semillero calcula nacimiento y trasplante previsto', () => {
  const state = blankState();
  state.nurseryBatches = [
    {
      id: 'n1', cropId: 'lechuga', varietyId: 'var-lechuga-batavia', season: 2030,
      sowDate: '2030-03-01', trays: 1, trayCells: 104, sownSeeds: 104,
      germinated: 96, transplanted: 90, transplantDate: '2030-04-02', notes: '',
    },
  ];
  const report = nurseryReport(state, 2030);
  assert.equal(report.length, 1);
  assert.equal(report[0].germinationPct, 92);
  assert.equal(report[0].expectedTransplantDate, '2030-03-31');
  assert.equal(report[0].status, 'transplanted');
  assert.equal(report[0].transplanted, 90);
});

test('precio de venta e ingresos de una cosecha', () => {
  const state = blankState();
  const planting = addPlanting(state);
  const harvest = {
    id: 'h1', plantingId: planting.id, date: '2030-06-01',
    quantity: 10, unit: 'kg', workMinutes: 60,
  };
  state.harvests = [harvest];
  assert.equal(harvestSalePrice(state, harvest), 2.8);
  assert.ok(Math.abs(harvestIncome(state, harvest) - 28) < 0.001);
  harvest.price = 3.5;
  assert.equal(harvestSalePrice(state, harvest), 3.5);
  assert.ok(Math.abs(harvestIncome(state, harvest) - 35) < 0.001);
  const grams = { ...harvest, quantity: 500, unit: 'g', price: 4 };
  assert.ok(Math.abs(harvestIncome(state, grams) - 2) < 0.001);
  const units = { ...harvest, quantity: 12, unit: 'unidades', price: 1.1 };
  assert.ok(Math.abs(harvestIncome(state, units) - 13.2) < 0.001);
});

test('informe de rentabilidad por cultivo y bancal', () => {
  const state = blankState();
  const planting = addPlanting(state);
  state.harvests = [
    { id: 'h1', plantingId: planting.id, date: '2030-06-01', quantity: 10, unit: 'kg', workMinutes: 60 },
  ];
  state.labor = [
    { id: 'l1', date: '2030-05-01', season: 2030, plantingId: planting.id, description: 'Preparar', minutes: 60, hourlyRate: 12 },
  ];
  state.costs = [
    { id: 'c1', date: '2030-05-02', season: 2030, plantingId: planting.id, category: 'seeds', description: 'Semillas', amount: 8.5 },
    { id: 'c2', date: '2030-05-03', season: 2030, plantingId: null, category: 'other', description: 'General', amount: 5 },
  ];
  const report = profitReport(state, 2030);
  assert.ok(Math.abs(report.revenue - 28) < 0.001);
  assert.ok(Math.abs(report.totalCost - 37.5) < 0.001);
  assert.ok(Math.abs(report.margin - -9.5) < 0.001);
  assert.ok(Math.abs(report.generalCost - 5) < 0.001);
  assert.ok(Math.abs(report.unallocatedCost - 5) < 0.001);
  const tomato = report.byCrop.find((entry) => entry.cropId === 'tomate');
  assert.ok(tomato);
  assert.ok(Math.abs(tomato.revenue - 28) < 0.001);
  assert.ok(Math.abs(tomato.totalCost - 32.5) < 0.001);
  assert.ok(Math.abs(tomato.margin - -4.5) < 0.001);
  const bed = report.byBed.find((entry) => entry.bed.id === 'b1');
  assert.ok(bed);
  assert.ok(Math.abs(bed.revenue - 28) < 0.001);
  assert.ok(Math.abs(bed.totalCost - 32.5) < 0.001);
});

test('las ventas del cultivo sustituyen al valor de la cosecha sin duplicar ingresos ni kilos', () => {
  const state = blankState();
  state.beds.push({ id: 'b2', parcelId: 'p1', name: 'Bancal 2', lengthM: 8, widthM: 1.2, notes: '' });
  const tomato1 = addPlanting(state, { id: 'tomate-b1', cropId: 'tomate', bedId: 'b1', season: 2030 });
  const tomato2 = addPlanting(state, { id: 'tomate-b2', cropId: 'tomate', bedId: 'b2', season: 2030 });
  const lettuce = addPlanting(state, { id: 'lechuga-b1', cropId: 'lechuga', bedId: 'b1', season: 2030 });
  state.harvests = [
    { id: 'h1', plantingId: tomato1.id, date: '2030-06-01', quantity: 10, unit: 'kg', price: 3, workMinutes: 60, notes: '' },
    { id: 'h2', plantingId: tomato2.id, date: '2030-06-02', quantity: 4, unit: 'kg', price: 3, workMinutes: 30, notes: '' },
    { id: 'h3', plantingId: lettuce.id, date: '2030-06-03', quantity: 5, unit: 'kg', price: 2, workMinutes: 20, notes: '' },
  ];
  state.sales = [
    {
      id: 's1', season: 2030, date: '2030-06-10', cropId: 'tomate', productName: 'Tomate',
      quantity: 12, unit: 'kg', total: 60, sourceChannel: 'bridge', sourceId: 't1', ticketId: 't1',
    },
    {
      id: 's2', season: 2030, date: '2030-06-11', cropId: null, productName: 'Huevos',
      quantity: 1, unit: 'docena', total: 5, sourceChannel: 'bridge', sourceId: 't2', ticketId: 't2',
    },
  ];

  const report = profitReport(state, 2030);
  assert.equal(report.revenueFromSales, 65);
  assert.ok(Math.abs(report.revenueFromHarvests - 10) < 0.001);
  assert.ok(Math.abs(report.harvestValueReplaced - 42) < 0.001);
  assert.ok(Math.abs(report.revenue - 75) < 0.001);
  assert.ok(Math.abs(report.harvestKg - 19) < 0.001);
  const tomato = report.byCrop.find((entry) => entry.cropId === 'tomate');
  assert.ok(Math.abs(tomato.revenue - 60) < 0.001);
  const lettuceEntry = report.byCrop.find((entry) => entry.cropId === 'lechuga');
  assert.ok(Math.abs(lettuceEntry.revenue - 10) < 0.001);
  const bed1 = report.byBed.find((entry) => entry.bed.id === 'b1');
  const bed2 = report.byBed.find((entry) => entry.bed.id === 'b2');
  assert.ok(Math.abs((bed1.revenue + bed2.revenue) - 70) < 0.001);
  assert.ok(Math.abs(bed1.revenue - (10 + (30 / 42) * 60)) < 0.001);
  assert.ok(Math.abs(bed2.revenue - ((12 / 42) * 60)) < 0.001);
  const planting1 = report.byPlanting.find((entry) => entry.planting.id === tomato1.id);
  assert.ok(Math.abs(planting1.revenue - ((30 / 42) * 60)) < 0.001);
});

test('asoleamiento y asociaciones avisan al planificar una siembra', () => {
  const state = blankState();
  state.beds[0].sunExposure = 'partial';
  const tomato = addPlanting(state, { id: 'p-tomato' });
  addPlanting(state, { id: 'p-basil', cropId: 'albahaca' });
  state.associations = [
    { id: 'a1', cropA: 'tomate', cropB: 'albahaca', type: 'good', notes: 'Buena pareja.' },
    { id: 'a2', cropA: 'tomate', cropB: 'judia', type: 'bad', notes: 'Compiten.' },
  ];
  const sun = sunCompatibility(state, tomato);
  assert.equal(sun.ok, false);
  assert.equal(sun.have, 'partial');
  assert.equal(sun.need, 'full');
  const advice = associationAdvice(state, tomato);
  assert.equal(advice.length, 1);
  assert.equal(advice[0].type, 'good');
  assert.equal(advice[0].crop.id, 'albahaca');
  assert.equal(advice[0].notes, 'Buena pareja.');
  state.beds[0].sunExposure = 'full';
  assert.equal(sunCompatibility(state, tomato).ok, true);
});

test('descanso y abono verde se solapan con una siembra', () => {
  const state = blankState();
  const planting = addPlanting(state);
  state.bedCovers = [
    {
      id: 'cover-1', bedId: 'b1', season: 2030, kind: 'green-manure', species: 'Veza',
      fromDate: '2030-05-01', toDate: '2030-07-01', notes: '',
    },
  ];
  assert.equal(bedCoversForSeason(state, 2030).length, 1);
  assert.equal(bedCoverKindLabel('green-manure'), 'Abono verde');
  const overlap = bedCoverOverlap(state, planting);
  assert.ok(overlap);
  assert.equal(overlap.species, 'Veza');
});

test('el resumen hidráulico calcula goteros y caudal con mezcla de separaciones', () => {
  const bed = {
    id: 'b1', name: 'Bancal mixto', parcelId: 'p1', lengthM: 8, widthM: 1.2,
    hydraulic: {
      type: 'drip',
      lines: [
        { id: 'l1', spacingCm: 33, flowLh: 2 },
        { id: 'l2', spacingCm: 33, flowLh: 2 },
        { id: 'l3', spacingCm: 33, flowLh: 2 },
        { id: 'l4', spacingCm: 50, flowLh: 2 },
      ],
    },
  };
  const summary = bedHydraulicSummary(bed);
  assert.equal(summary.configured, true);
  assert.equal(summary.lineCount, 4);
  assert.deepEqual(summary.lines.map((line) => line.emitters), [24, 24, 24, 16]);
  assert.deepEqual(summary.lines.map((line) => line.flowPerLine), [48, 48, 48, 32]);
  assert.equal(summary.totalEmitters, 88);
  assert.equal(summary.totalFlowLh, 176);
  assert.equal(summary.allFlowsKnown, true);
  assert.deepEqual(summary.groups, [{ spacingCm: 33, count: 3 }, { spacingCm: 50, count: 1 }]);

  bed.hydraulic.lines[3].flowLh = null;
  const partial = bedHydraulicSummary(bed);
  assert.equal(partial.flowKnownCount, 3);
  assert.equal(partial.allFlowsKnown, false);
  assert.equal(partial.totalFlowLh, 144);
  assert.equal(bedHydraulicSummary({ ...bed, hydraulic: null }).configured, false);
});

test('estimación hídrica: litros y tiempo de un cultivo en un bancal', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 10, widthM: 1,
    mapLines: 1, mapMixed: false,
    hydraulic: {
      type: 'drip',
      lines: [{ id: 'l1', spacingCm: 100, flowLh: 10 }],
      efficiency: 0.9,
      localFactor: 1,
    },
  }];
  state.crops.push({
    id: 'prueba-agua', name: 'Cultivo de prueba',
    water: { initial: 4, development: 4, mid: 4, late: 4 },
  });
  const planting = {
    id: 'pl1', bedId: 'b1', cropId: 'prueba-agua', season: 2030,
    sowDate: '2030-01-01', startType: 'direct', daysNursery: 0,
    daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, lineNumbers: [1],
    ...dates,
  };
  state.plantings = [planting];
  const estimate = bedWaterEstimate(state, 'b1', '2030-02-20');

  assert.equal(estimate.hasData, true);
  assert.equal(estimate.bedArea, 10);
  assert.equal(estimate.plantedArea, 10);
  assert.equal(estimate.flowLh, 100);
  assert.equal(estimate.efficiency, 0.9);
  assert.equal(estimate.crops.length, 1);
  assert.equal(estimate.crops[0].areaM2, 10);
  assert.equal(estimate.crops[0].needMmDay, 4);
  assert.equal(estimate.crops[0].litersDay, 40);
  assert.equal(estimate.totalLitersDay, 40);
  assert.equal(estimate.maxNeedMmDay, 4);
  assert.ok(Math.abs(estimate.maxMinutesDay - 26.6667) < 0.01);
  assert.equal(estimate.averageMinutesDay, estimate.maxMinutesDay);
  assert.equal(estimate.hasMixedCrops, false);

  assert.equal(plantingWaterStage(planting, '2030-01-10'), 'initial');
  assert.equal(plantingWaterStage(planting, '2030-02-10'), 'development');
  assert.equal(plantingWaterStage(planting, '2030-02-20'), 'mid');
  assert.equal(plantingWaterStage(planting, '2030-03-15'), 'late');
  assert.equal(plantingWaterStage(planting, '2029-12-31'), null);
  assert.equal(plantingWaterStage(planting, '2030-04-02'), null);
});

test('el resumen hídrico de parcela suma solo los bancales activos', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.beds = [
    {
      id: 'b1', parcelId: 'p1', name: 'Bancal activo', lengthM: 10, widthM: 1,
      mapLines: 1, mapMixed: false,
      hydraulic: {
        type: 'drip', lines: [{ id: 'l1', spacingCm: 100, flowLh: 10 }],
        efficiency: 0.9, localFactor: 1,
      },
    },
    {
      id: 'b2', parcelId: 'p1', name: 'Bancal en descanso', lengthM: 10, widthM: 1,
      mapLines: 1, mapMixed: false,
      hydraulic: { type: 'drip', lines: [{ id: 'l2', spacingCm: 100, flowLh: 2 }] },
    },
  ];
  state.crops.push({
    id: 'prueba-agua', name: 'Cultivo de prueba',
    water: { initial: 4, development: 4, mid: 4, late: 4 },
  });
  state.plantings = [{
    id: 'pl1', bedId: 'b1', cropId: 'prueba-agua', season: 2030,
    sowDate: '2030-01-01', startType: 'direct', daysNursery: 0,
    daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, lineNumbers: [1],
    ...dates,
  }];
  const summary = parcelWaterSummary(state, 'p1', '2030-02-20');
  assert.equal(summary.bedCount, 2);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.activeWithDataCount, 1);
  assert.equal(summary.activeWithFlowCount, 1);
  assert.equal(summary.demandLitersDay, 40);
  assert.equal(summary.flowLh, 100);
  assert.equal(summary.demandComplete, true);
  assert.equal(summary.flowComplete, true);

  state.plantings = [];
  const empty = parcelWaterSummary(state, 'p1', '2030-02-20');
  assert.equal(empty.hasActiveCrops, false);
  assert.equal(empty.demandLitersDay, null);
  assert.equal(empty.flowLh, null);
});

test('estimación hídrica: reparto por líneas y tiempo conjunto en cama mixta', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal mixto', lengthM: 12, widthM: 1,
    mapLines: 3, mapMixed: true,
    hydraulic: {
      type: 'drip',
      lines: [
        { id: 'l1', spacingCm: 100, flowLh: 1 },
        { id: 'l2', spacingCm: 100, flowLh: 1 },
        { id: 'l3', spacingCm: 100, flowLh: 1 },
      ],
      efficiency: 1,
      localFactor: 1,
    },
  }];
  state.crops.push(
    { id: 'cultivo-a', name: 'Cultivo A', water: { initial: 3, development: 3, mid: 3, late: 3 } },
    { id: 'cultivo-b', name: 'Cultivo B', water: { initial: 4, development: 4, mid: 4, late: 4 } },
  );
  const base = {
    bedId: 'b1', season: 2030, sowDate: '2030-01-01', startType: 'direct',
    daysNursery: 0, daysToHarvest: 60, harvestDays: 30, lengthM: 6, rows: 2,
    lineNumbers: [2, 3], ...dates,
  };
  state.plantings = [
    { ...base, id: 'pa', cropId: 'cultivo-a' },
    { ...base, id: 'pb', cropId: 'cultivo-b' },
  ];
  const estimate = bedWaterEstimate(state, 'b1', '2030-02-20');
  const a = estimate.crops.find((crop) => crop.cropId === 'cultivo-a');
  const b = estimate.crops.find((crop) => crop.cropId === 'cultivo-b');

  assert.equal(estimate.bedArea, 12);
  assert.equal(estimate.plantedArea, 8);
  assert.equal(a.areaM2, 4);
  assert.equal(b.areaM2, 4);
  assert.equal(a.litersDay, 12);
  assert.equal(b.litersDay, 16);
  assert.equal(estimate.totalLitersDay, 28);
  assert.equal(estimate.maxNeedMmDay, 4);
  assert.equal(estimate.maxLitersDay, 48);
  assert.equal(estimate.flowLh, 36);
  assert.ok(Math.abs(estimate.averageMinutesDay - 46.6667) < 0.01);
  assert.ok(Math.abs(estimate.maxMinutesDay - 80) < 0.01);
  assert.equal(estimate.hasMixedCrops, true);
  assert.equal(estimate.hasFreeArea, true);
});

test('estimación hídrica: sin caudal no calcula tiempo y sin perfil no inventa datos', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 10, widthM: 1,
    mapLines: 1, mapMixed: false,
    hydraulic: {
      type: 'drip',
      lines: [{ id: 'l1', spacingCm: 100, flowLh: null }],
      efficiency: 0.9,
      localFactor: 1.1,
    },
  }];
  state.crops.push({
    id: 'prueba-agua', name: 'Cultivo de prueba',
    water: { initial: 4, development: 4, mid: 4, late: 4 },
  });
  state.plantings = [{
    id: 'pl1', bedId: 'b1', cropId: 'prueba-agua', season: 2030,
    sowDate: '2030-01-01', startType: 'direct', daysNursery: 0,
    daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, lineNumbers: [1],
    ...dates,
  }];
  const withoutFlow = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(withoutFlow.hasData, true);
  assert.equal(withoutFlow.allFlowsKnown, false);
  assert.equal(withoutFlow.canComputeTime, false);
  assert.equal(withoutFlow.maxMinutesDay, null);
  assert.equal(withoutFlow.maxNeedMmDay, 4.4);

  state.crops.find((crop) => crop.id === 'prueba-agua').water = null;
  const withoutProfile = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(withoutProfile.hasData, false);
  assert.equal(withoutProfile.totalLitersDay, null);
  assert.equal(withoutProfile.incompleteCrops, 1);
});

test('normalizar el perfil hídrico admite decimales con coma y deja vacíos como nulos', () => {
  assert.deepEqual(
    normalizeWaterProfile({ initial: '2,5', development: null, mid: '4', late: '' }),
    { initial: 2.5, development: null, mid: 4, late: null },
  );
  assert.equal(normalizeWaterProfile({ initial: '', development: null, mid: '', late: '' }), null);
  assert.equal(normalizeWaterProfile(null), null);
});

test('estimación hídrica con ET0, Kc y lluvia efectiva', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.climate = {
    ...state.climate,
    provider: 'open-meteo',
    forecast: [{ date: '2030-02-20', tMin: 10, tMax: 24, precipitation: 2, wind: 5, et0: 5 }],
  };
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 10, widthM: 1,
    mapLines: 1, mapMixed: false,
    hydraulic: {
      type: 'drip',
      lines: [{ id: 'l1', spacingCm: 100, flowLh: 10 }],
      efficiency: 0.9,
      localFactor: 1,
      rainFactor: 0.8,
    },
  }];
  state.crops.push({
    id: 'prueba-et0', name: 'Cultivo ET0',
    water: { initial: 6, development: 6, mid: 6, late: 6 },
    kc: { initial: 0.8, development: 0.9, mid: 1, late: 0.9 },
  });
  state.plantings = [{
    id: 'pl1', bedId: 'b1', cropId: 'prueba-et0', season: 2030,
    sowDate: '2030-01-01', startType: 'direct', daysNursery: 0,
    daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, lineNumbers: [1],
    ...dates,
  }];
  const estimate = bedWaterEstimate(state, 'b1', '2030-02-20');
  const crop = estimate.crops[0];

  assert.equal(estimate.weather.et0, 5);
  assert.equal(estimate.weather.precipitationMm, 2);
  assert.equal(estimate.weather.effectiveRainMm, 1.6);
  assert.equal(estimate.weather.rainFactor, 0.8);
  assert.equal(estimate.rainFactor, 0.8);
  assert.equal(estimate.usesEt0, true);
  assert.equal(estimate.usesManual, false);
  assert.equal(crop.source, 'et0');
  assert.equal(crop.kc, 1);
  assert.equal(crop.needMmDay, 3.4);
  assert.equal(crop.litersDay, 34);
  assert.equal(estimate.totalLitersDay, 34);
  assert.ok(Math.abs(estimate.maxMinutesDay - 22.6667) < 0.01);

  const secondDates = computeDates({
    sowDate: '2030-02-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.plantings.push({
    ...state.plantings[0],
    id: 'pl2',
    sowDate: '2030-02-01',
    ...secondDates,
  });
  const mixed = bedWaterEstimate(state, 'b1', '2030-02-20').crops[0];
  assert.equal(mixed.plantingCount, 2);
  assert.equal(mixed.source, 'et0');
  assert.equal(mixed.kc, null);
  assert.equal(mixed.kcVariable, true);
  assert.equal(mixed.kcMin, 0.9);
  assert.equal(mixed.kcMax, 1);
});

test('el ajuste local se aplica antes de la lluvia y la lluvia puede cubrir la demanda', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.climate = {
    ...state.climate,
    forecast: [{ date: '2030-02-20', precipitation: 2, et0: 5 }],
  };
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 10, widthM: 1,
    mapLines: 1, mapMixed: false,
    hydraulic: {
      type: 'drip', lines: [{ id: 'l1', spacingCm: 100, flowLh: 10 }],
      efficiency: 0.9, localFactor: 1.2, rainFactor: 0.8,
    },
  }];
  state.crops.push({
    id: 'prueba-et0', name: 'Cultivo ET0',
    water: { initial: 6, development: 6, mid: 6, late: 6 },
    kc: { initial: 0.8, development: 0.9, mid: 1, late: 0.9 },
  });
  state.plantings = [{
    id: 'pl1', bedId: 'b1', cropId: 'prueba-et0', season: 2030,
    sowDate: '2030-01-01', startType: 'direct', daysNursery: 0,
    daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, lineNumbers: [1],
    ...dates,
  }];
  const adjusted = bedWaterEstimate(state, 'b1', '2030-02-20').crops[0];
  assert.equal(adjusted.needMmDay, 4.4);
  assert.equal(adjusted.needMmDay, Math.max(0, 5 * 1 * 1.2 - 2 * 0.8));

  state.climate.forecast = [{ date: '2030-02-20', precipitation: 20, et0: 5 }];
  state.beds[0].hydraulic.rainFactor = 0.5;
  const covered = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(covered.crops[0].needMmDay, 0);
  assert.equal(covered.crops[0].litersDay, 0);
  assert.equal(covered.totalLitersDay, 0);
});

test('sin ET0 o sin Kc se usa el perfil manual como respaldo', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.climate = {
    ...state.climate,
    forecast: [{ date: '2030-02-20', precipitation: 2, et0: null }],
  };
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 10, widthM: 1,
    mapLines: 1, mapMixed: false,
    hydraulic: {
      type: 'drip', lines: [{ id: 'l1', spacingCm: 100, flowLh: 10 }],
      efficiency: 0.9, localFactor: 1, rainFactor: 0.8,
    },
  }];
  state.crops.push({
    id: 'prueba-et0', name: 'Cultivo ET0',
    water: { initial: 6, development: 6, mid: 6, late: 6 },
    kc: { initial: 0.8, development: 0.9, mid: 1, late: 0.9 },
  });
  state.plantings = [{
    id: 'pl1', bedId: 'b1', cropId: 'prueba-et0', season: 2030,
    sowDate: '2030-01-01', startType: 'direct', daysNursery: 0,
    daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, lineNumbers: [1],
    ...dates,
  }];
  const withoutEt0 = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(withoutEt0.weather.et0, null);
  assert.equal(withoutEt0.usesEt0, false);
  assert.equal(withoutEt0.usesManual, true);
  assert.equal(withoutEt0.crops[0].source, 'manual');
  assert.equal(withoutEt0.crops[0].needMmDay, 6);

  state.climate.forecast = [{ date: '2030-02-20', precipitation: 2, et0: 5 }];
  state.crops.find((crop) => crop.id === 'prueba-et0').kc = null;
  const withoutKc = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(withoutKc.weather.et0, 5);
  assert.equal(withoutKc.usesEt0, false);
  assert.equal(withoutKc.usesManual, true);
  assert.equal(withoutKc.crops[0].source, 'manual');
  assert.equal(withoutKc.crops[0].needMmDay, 6);
});

test('normalizar Kc y el aprovechamiento de lluvia', () => {
  assert.deepEqual(
    normalizeKcProfile({ initial: '0,85', development: null, mid: '1.05', late: '' }),
    { initial: 0.85, development: null, mid: 1.05, late: null },
  );
  assert.equal(normalizeKcProfile({ initial: '4' }), null);
  assert.equal(normalizeKcProfile(null), null);
  assert.equal(normalizeEffectiveRainFactor(0.8), 0.8);
  assert.equal(normalizeEffectiveRainFactor(''), 0.8);
  assert.equal(normalizeEffectiveRainFactor(2), 1);
  assert.equal(normalizeEffectiveRainFactor(-1), 0);
});

function balanceState({
  date = '2030-02-20',
  recentCount = 5,
  forecastCount = 7,
  irrigationDate = '',
  parcelLevel = false,
  soilTexture = 'loam',
  depletionPct = 50,
  rootDepthCm = 30,
} = {}) {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  const recent = Array.from({ length: recentCount }, (_, index) => addDays(date, -(recentCount - index)))
    .map((day) => ({ date: day, tMin: 10, tMax: 24, precipitation: 0, wind: 5, et0: 5 }));
  const forecast = Array.from({ length: forecastCount }, (_, index) => addDays(date, index))
    .map((day) => ({ date: day, tMin: 10, tMax: 24, precipitation: 0, wind: 5, et0: 5 }));
  state.climate = {
    ...state.climate,
    provider: 'open-meteo',
    recent,
    forecast,
    updatedAt: '2030-02-20T12:00:00.000Z',
  };
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 10, widthM: 1,
    mapLines: 1, mapMixed: false,
    hydraulic: {
      type: 'drip', lines: [{ id: 'l1', spacingCm: 100, flowLh: 10 }],
      efficiency: 0.9, localFactor: 1, rainFactor: 0.8, soilTexture, depletionPct,
    },
  }];
  state.crops.push({
    id: 'prueba-balance', name: 'Cultivo balance',
    water: { initial: 6, development: 6, mid: 6, late: 6 },
    kc: { initial: 1, development: 1, mid: 1, late: 1 },
    rootDepthCm,
  });
  state.plantings = [{
    id: 'pl1', bedId: 'b1', cropId: 'prueba-balance', season: 2030,
    sowDate: '2030-01-01', startType: 'direct', daysNursery: 0,
    daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, lineNumbers: [1],
    ...dates,
  }];
  state.irrigations = irrigationDate
    ? [{
      id: 'i1', date: irrigationDate, parcelId: 'p1', bedId: parcelLevel ? null : 'b1',
      method: 'drip', minutes: 60, liters: 200, notes: '',
    }]
    : [];
  return state;
}

test('normalizar textura, agotamiento y profundidad de raíces', () => {
  assert.equal(normalizeSoilTexture('sandy'), 'sandy');
  assert.equal(normalizeSoilTexture('no-existe'), 'loam');
  assert.equal(soilTextureAwcMmPerCm('loam'), 1.7);
  assert.equal(soilTextureAwcMmPerCm('no-existe'), 1.7);
  assert.equal(normalizeDepletionPct('65'), 65);
  assert.equal(normalizeDepletionPct(5), 10);
  assert.equal(normalizeDepletionPct(''), 50);
  assert.equal(normalizeRootDepth('45'), 45);
  assert.equal(normalizeRootDepth(1), 5);
  assert.equal(normalizeRootDepth(''), 30);
});

test('balance de agua del suelo: reserva, frecuencia, próximo riego y dosis', () => {
  const state = balanceState({ irrigationDate: '2030-02-18' });
  const today = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(today.demandLitersDay, 50);
  assert.equal(today.rainCreditLitersDay, 0);
  assert.ok(Math.abs(today.rootDepthCm - 30) < 1e-9);
  assert.equal(today.allData, true);
  assert.equal(today.soilTexture, 'loam');
  assert.equal(today.soilAwcMmPerCm, 1.7);
  assert.equal(today.depletionPct, 50);

  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.equal(schedule.available, true);
  // 200 L sobre 10 m² son 20 mm: una recarga parcial, no reinicia la reserva.
  assert.equal(schedule.anchorSource, 'window-start');
  assert.equal(schedule.anchorDate, '2030-02-15');
  assert.equal(schedule.lastIrrigationDate, '2030-02-18');
  assert.equal(schedule.assumedFullAtStart, true);
  assert.equal(schedule.initialReserveAssumed, true);
  assert.equal(schedule.measuredRecordCount, 1);
  assert.equal(schedule.minutesRecordCount, 0);
  assert.equal(schedule.partialRecordCount, 1);
  assert.equal(schedule.unmeasuredRecordCount, 0);
  assert.equal(schedule.parcelRecordCount, 0);
  assert.equal(schedule.appliedLitersWindow, 200);
  assert.ok(Math.abs(schedule.totalAvailableMm - 51) < 1e-9);
  assert.ok(Math.abs(schedule.usableReserveMm - 25.5) < 1e-9);
  assert.ok(Math.abs(schedule.depletionMm - 15) < 1e-9);
  assert.ok(Math.abs(schedule.remainingUsefulMm - 10.5) < 1e-9);
  assert.equal(schedule.nextIrrigationDate, '2030-02-23');
  assert.equal(schedule.nextIrrigationSource, 'forecast');
  assert.equal(schedule.intervalDays, 5);
  assert.ok(Math.abs(schedule.doseMm - 30) < 1e-9);
  assert.ok(Math.abs(schedule.doseLiters - 300) < 1e-9);
  assert.ok(Math.abs(schedule.doseMinutes - 200) < 1e-9);
  assert.equal(schedule.dueNow, false);
  assert.equal(schedule.projected, false);
  assert.equal(schedule.dataComplete, true);
  assert.equal(schedule.usedManual, false);
  assert.equal(schedule.partialArea, false);
  assert.equal(schedule.shallowCycle, false);
});

test('las recargas parciales descuentan litros o minutos × caudal × eficiencia', () => {
  const liters = balanceState({ irrigationDate: '2030-02-18' });
  liters.irrigations[0].liters = 100;
  const fromLiters = bedWaterSchedule(liters, 'b1', '2030-02-20');
  // 100 L sobre 10 m² = 10 mm; quedan 20 mm agotados.
  assert.ok(Math.abs(fromLiters.depletionMm - 20) < 1e-9);
  assert.equal(fromLiters.measuredRecordCount, 1);
  assert.equal(fromLiters.appliedLitersWindow, 100);
  assert.equal(fromLiters.nextIrrigationDate, '2030-02-22');
  assert.ok(Math.abs(fromLiters.doseLiters - 300) < 1e-9);

  const minutes = balanceState({ irrigationDate: '2030-02-18' });
  minutes.irrigations[0].liters = 0;
  minutes.irrigations[0].minutes = 60;
  // 1 h × 100 L/h × 0,9 = 90 L = 9 mm; quedan 21 mm agotados.
  const fromMinutes = bedWaterSchedule(minutes, 'b1', '2030-02-20');
  assert.equal(fromMinutes.measuredRecordCount, 0);
  assert.equal(fromMinutes.minutesRecordCount, 1);
  assert.ok(Math.abs(fromMinutes.appliedLitersWindow - 90) < 1e-9);
  assert.ok(Math.abs(fromMinutes.depletionMm - 21) < 1e-9);
  assert.equal(fromMinutes.nextIrrigationDate, '2030-02-21');
  assert.ok(Math.abs(fromMinutes.doseMm - 26) < 1e-9);
});

test('el balance descuenta la lluvia prevista y trata la parcela como recarga completa', () => {
  const state = balanceState({ irrigationDate: '2030-02-18', parcelLevel: true });
  const rainDay = state.climate.forecast.find((day) => day.date === '2030-02-22');
  rainDay.precipitation = 10;
  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');

  assert.equal(schedule.anchorSource, 'irrigation');
  assert.equal(schedule.anchorDate, '2030-02-18');
  assert.equal(schedule.initialReserveAssumed, false);
  assert.equal(schedule.lastIrrigationDate, '2030-02-18');
  assert.equal(schedule.parcelRecordCount, 1);
  assert.equal(schedule.measuredRecordCount, 0);
  assert.equal(schedule.partialRecordCount, 0);
  assert.ok(Math.abs(schedule.depletionMm - 15) < 1e-9);
  assert.equal(schedule.nextIrrigationDate, '2030-02-24');
  assert.ok(Math.abs(schedule.doseMm - 27) < 1e-9);
  assert.ok(Math.abs(schedule.doseLiters - 270) < 1e-9);
  assert.ok(Math.abs(schedule.doseMinutes - 180) < 1e-9);
  assert.equal(schedule.intervalDays, 7);
});

test('un riego del bancal sin litros ni caudal conocido se toma como recarga completa', () => {
  const state = balanceState({ irrigationDate: '2030-02-18' });
  state.irrigations[0].minutes = 45;
  state.irrigations[0].liters = 0;
  state.irrigations[0].method = 'hose';
  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.equal(schedule.anchorSource, 'irrigation');
  assert.equal(schedule.anchorDate, '2030-02-18');
  assert.equal(schedule.initialReserveAssumed, false);
  assert.equal(schedule.unmeasuredRecordCount, 1);
  assert.equal(schedule.partialRecordCount, 0);
  assert.equal(schedule.appliedLitersWindow, 0);
  assert.ok(Math.abs(schedule.depletionMm - 15) < 1e-9);

  const noFlow = balanceState({ irrigationDate: '2030-02-18' });
  noFlow.irrigations[0].liters = 0;
  noFlow.irrigations[0].minutes = 60;
  noFlow.beds[0].hydraulic.lines = [{ id: 'l1', spacingCm: 100, flowLh: null }];
  const withoutFlow = bedWaterSchedule(noFlow, 'b1', '2030-02-20');
  assert.equal(withoutFlow.unmeasuredRecordCount, 1);
  assert.equal(withoutFlow.minutesRecordCount, 0);
  assert.equal(withoutFlow.anchorSource, 'irrigation');
});

test('sin datos recientes no hay balance; sin riego se supone reserva llena', () => {
  const noRecent = balanceState({ recentCount: 0 });
  const unavailable = bedWaterSchedule(noRecent, 'b1', '2030-02-20');
  assert.equal(unavailable.available, false);
  assert.equal(unavailable.reason, 'no-recent-weather');

  const assumed = balanceState({ recentCount: 3 });
  const schedule = bedWaterSchedule(assumed, 'b1', '2030-02-20');
  assert.equal(schedule.available, true);
  assert.equal(schedule.anchorSource, 'window-start');
  assert.equal(schedule.assumedFullAtStart, true);
  assert.equal(schedule.noIrrigationRecord, true);
  assert.ok(Math.abs(schedule.depletionMm - 20) < 1e-9);
  assert.equal(schedule.nextIrrigationDate, '2030-02-22');
  assert.ok(Math.abs(schedule.doseMm - 30) < 1e-9);

  const due = balanceState({ recentCount: 5 });
  const dueSchedule = bedWaterSchedule(due, 'b1', '2030-02-20');
  assert.equal(dueSchedule.dueNow, true);
  assert.equal(dueSchedule.nextIrrigationDate, '2030-02-20');
  assert.equal(dueSchedule.nextIrrigationSource, 'now');
  assert.ok(Math.abs(dueSchedule.doseMm - 30) < 1e-9);

  const old = balanceState({ recentCount: 3, irrigationDate: '2030-02-10' });
  const oldSchedule = bedWaterSchedule(old, 'b1', '2030-02-20');
  assert.equal(oldSchedule.anchorSource, 'window-start');
  assert.equal(oldSchedule.irrigationOlderThanWindow, true);
  assert.equal(oldSchedule.noIrrigationRecord, false);
  assert.equal(oldSchedule.assumedFullAtStart, true);
});

test('textura, raíces y agotamiento cambian la reserva y el próximo riego', () => {
  const state = balanceState({
    irrigationDate: '2030-02-18', soilTexture: 'sandy', rootDepthCm: 60, depletionPct: 40,
  });
  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.ok(Math.abs(schedule.totalAvailableMm - 42) < 1e-9);
  assert.ok(Math.abs(schedule.usableReserveMm - 16.8) < 1e-9);
  assert.ok(Math.abs(schedule.depletionMm - 15) < 1e-9);
  assert.equal(schedule.nextIrrigationDate, '2030-02-21');
  assert.ok(Math.abs(schedule.doseMm - 20) < 1e-9);
  assert.equal(schedule.intervalDays, 3);
});

test('avisa cuando el ciclo teórico es largo para raíces superficiales', () => {
  const state = balanceState({ rootDepthCm: 20, depletionPct: 25 });
  for (const day of [...state.climate.recent, ...state.climate.forecast]) day.et0 = 1;
  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.ok(Math.abs(schedule.totalAvailableMm - 34) < 1e-9);
  assert.ok(Math.abs(schedule.usableReserveMm - 8.5) < 1e-9);
  assert.equal(schedule.intervalDays, 9);
  assert.equal(schedule.shallowCycle, true);
  assert.equal(schedule.nextIrrigationDate, '2030-02-23');

  const deep = balanceState({ rootDepthCm: 60, depletionPct: 25 });
  for (const day of [...deep.climate.recent, ...deep.climate.forecast]) day.et0 = 1;
  const deepSchedule = bedWaterSchedule(deep, 'b1', '2030-02-20');
  assert.equal(deepSchedule.intervalDays, 26);
  assert.equal(deepSchedule.shallowCycle, false);
});

test('avisa cuando los riegos parciales aportan más agua que la demanda del periodo', () => {
  const state = balanceState({ irrigationDate: '2030-02-15' });
  state.irrigations[0].liters = 400;
  state.irrigations[0].minutes = 30;
  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.equal(schedule.available, true);
  assert.equal(schedule.overwatered, true);
  assert.equal(schedule.appliedPeriodDays, 6);
  assert.ok(Math.abs(schedule.demandLitersPeriod - 300) < 1e-9);
  assert.ok(Math.abs(schedule.initialDeficitLitersPeriod) < 1e-9);
  assert.ok(Math.abs(schedule.requiredLitersPeriod - 300) < 1e-9);
  assert.ok(Math.abs(schedule.excessLitersPeriod - 100) < 1e-9);
  assert.ok(Math.abs(schedule.appliedLitersWindow - 400) < 1e-9);

  // Un 20 % por encima de la demanda todavía entra dentro del margen del 25 %.
  state.irrigations[0].liters = 350;
  const withinMargin = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.equal(withinMargin.overwatered, false);
  assert.equal(withinMargin.excessLitersPeriod, 0);

  // Si la reserva tiene déficit de días anteriores, ese agua también es necesaria.
  const withDeficit = balanceState({ irrigationDate: '2030-02-20' });
  withDeficit.irrigations[0].liters = 70;
  const deficitSchedule = bedWaterSchedule(withDeficit, 'b1', '2030-02-20');
  assert.ok(Math.abs(deficitSchedule.initialDeficitLitersPeriod - 250) < 1e-9);
  assert.ok(Math.abs(deficitSchedule.requiredLitersPeriod - 300) < 1e-9);
  assert.equal(deficitSchedule.overwatered, false);

  // Los riegos de toda la parcela no tienen litros propios y no generan este aviso.
  const parcelState = balanceState({ irrigationDate: '2030-02-20', parcelLevel: true });
  const parcelSchedule = bedWaterSchedule(parcelState, 'b1', '2030-02-20');
  assert.equal(parcelSchedule.overwatered, false);
  assert.equal(parcelSchedule.demandLitersPeriod, 0);
});

test('en una cama mixta mandan la raíz más superficial y el agotamiento más bajo', () => {
  const state = blankState();
  const dates = computeDates({
    sowDate: '2030-01-01', daysNursery: 0, daysToHarvest: 60, harvestDays: 30,
  });
  state.climate = {
    ...state.climate,
    recent: Array.from({ length: 5 }, (_, index) => ({
      date: addDays('2030-02-20', -(5 - index)),
      tMin: 10, tMax: 24, precipitation: 0, wind: 5, et0: 5,
    })),
    forecast: [{ date: '2030-02-20', tMin: 10, tMax: 24, precipitation: 0, wind: 5, et0: 5 }],
  };
  state.beds = [{
    id: 'b1', parcelId: 'p1', name: 'Bancal mixto', lengthM: 10, widthM: 1,
    mapLines: 2, mapMixed: true,
    hydraulic: {
      type: 'drip',
      lines: [
        { id: 'l1', spacingCm: 100, flowLh: 10 },
        { id: 'l2', spacingCm: 100, flowLh: 10 },
      ],
      efficiency: 1, localFactor: 1, rainFactor: 0.8, soilTexture: 'loam', depletionPct: 50,
    },
  }];
  state.crops.push(
    {
      id: 'cultivo-a', name: 'Cultivo A',
      water: { initial: 6, development: 6, mid: 6, late: 6 },
      kc: { initial: 1, development: 1, mid: 1, late: 1 }, rootDepthCm: 20, depletionPct: 25,
    },
    {
      id: 'cultivo-b', name: 'Cultivo B',
      water: { initial: 6, development: 6, mid: 6, late: 6 },
      kc: { initial: 1, development: 1, mid: 1, late: 1 }, rootDepthCm: 40, depletionPct: 45,
    },
  );
  const base = {
    bedId: 'b1', season: 2030, sowDate: '2030-01-01', startType: 'direct',
    daysNursery: 0, daysToHarvest: 60, harvestDays: 30, lengthM: 10, rows: 1, ...dates,
  };
  state.plantings = [
    { ...base, id: 'pa', cropId: 'cultivo-a', lineNumbers: [1] },
    { ...base, id: 'pb', cropId: 'cultivo-b', lineNumbers: [2] },
  ];
  const estimate = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(estimate.plantedArea, 10);
  assert.ok(Math.abs(estimate.rootDepthCm - 20) < 1e-9);
  assert.equal(estimate.depletionPct, 25);
  assert.equal(estimate.bedDepletionPct, 50);
  assert.equal(estimate.demandLitersDay, 50);
  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.equal(schedule.available, true);
  assert.ok(Math.abs(schedule.totalAvailableMm - 34) < 1e-9);
  assert.ok(Math.abs(schedule.usableReserveMm - 8.5) < 1e-9);
  assert.equal(schedule.depletionPct, 25);
  assert.equal(schedule.intervalDays, 2);
  assert.ok(Math.abs(schedule.doseLiters - 300) < 1e-9);

  // Sin valor propio, cada cultivo hereda el agotamiento por defecto del bancal.
  state.crops.find((crop) => crop.id === 'cultivo-a').depletionPct = undefined;
  assert.equal(bedWaterEstimate(state, 'b1', '2030-02-20').depletionPct, 45);
  state.crops.find((crop) => crop.id === 'cultivo-b').depletionPct = undefined;
  assert.equal(bedWaterEstimate(state, 'b1', '2030-02-20').depletionPct, 50);
});

test('la dosis y el balance usan la superficie total del bancal aunque solo parte esté cultivada', () => {
  const state = balanceState();
  state.beds[0].mapLines = 2;
  state.plantings[0].lineNumbers = [1];
  state.plantings[0].rows = 1;
  const today = bedWaterEstimate(state, 'b1', '2030-02-20');
  assert.equal(today.bedArea, 10);
  assert.equal(today.plantedArea, 5);
  assert.equal(today.demandLitersDay, 25);

  const schedule = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.equal(schedule.partialArea, true);
  assert.equal(schedule.intervalDays, 10);
  assert.equal(schedule.nextIrrigationDate, '2030-02-25');
  assert.ok(Math.abs(schedule.depletionMm - 15) < 1e-9);
  assert.ok(Math.abs(schedule.doseMm - 27.5) < 1e-9);
  assert.ok(Math.abs(schedule.doseLiters - 275) < 1e-9);
  assert.ok(Math.abs(schedule.dailyLitersDay - 25) < 1e-9);
});

test('normalizar estado completa Kc y aprovechamiento de lluvia sin tocar los perfiles manuales', () => {
  const base = blankState();
  const normalized = normalizeState({
    settings: { ...base.settings },
    parcels: base.parcels,
    beds: [{
      id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 8, widthM: 1.2,
      hydraulic: {
        type: 'drip', lines: [{ id: 'l1', spacingCm: 33, flowLh: 2 }],
        efficiency: 0.9, localFactor: 1,
      },
    }],
    crops: [
      { id: 'tomate', name: 'Tomate', water: { initial: 4, development: 4, mid: 4, late: 4 } },
      { id: 'cultivo-propio', name: 'Cultivo propio', water: { initial: 2, development: 2, mid: 2, late: 2 } },
    ],
  });
  const tomato = normalized.crops.find((crop) => crop.id === 'tomate');
  const custom = normalized.crops.find((crop) => crop.id === 'cultivo-propio');
  assert.equal(tomato.water.mid, 4);
  assert.equal(tomato.kc.mid, 1.04);
  assert.equal(tomato.rootDepthCm, 60);
  assert.equal(tomato.depletionPct, 50);
  assert.equal(custom.kc, null);
  assert.equal(custom.rootDepthCm, 30);
  assert.equal(custom.depletionPct, null);
  assert.equal(normalized.beds[0].hydraulic.rainFactor, 0.8);
  assert.equal(normalized.beds[0].hydraulic.soilTexture, 'loam');
  assert.equal(normalized.beds[0].hydraulic.depletionPct, 50);
});

test('normalizar estado conserva el diseño hidráulico válido y descarta líneas corruptas', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', season: 2030 },
    parcels: [{ id: 'p1', name: 'Parcela 1', color: '#4f8a5b', mapX: 60, mapY: 60 }],
    beds: [{
      id: 'b1', parcelId: 'p1', name: 'Bancal 1', lengthM: 8, widthM: 1.2,
      hydraulic: {
        type: 'drip',
        lines: [
          { spacingCm: '33', flowLh: '2' },
          { spacingCm: 50, flowLh: '' },
          { spacingCm: 0, flowLh: 2 },
          { spacingCm: 25, flowLh: -1 },
        ],
      },
    }],
  };
  const state = normalizeState(imported);
  const lines = state.beds[0].hydraulic.lines;
  assert.equal(lines.length, 3);
  assert.equal(lines[0].spacingCm, 33);
  assert.equal(lines[0].flowLh, 2);
  assert.equal(lines[1].spacingCm, 50);
  assert.equal(lines[1].flowLh, null);
  assert.equal(lines[2].flowLh, null);
  assert.equal(bedHydraulicSummary(state.beds[0]).totalEmitters, 24 + 16 + 32);
});

test('el resumen de cosechas de frutales filtra por año y suma solo registros de frutales existentes', () => {
  const state = blankState();
  state.fruitTrees = [
    {
      id: 'f1', parcelId: 'p1', speciesId: 'naranjo', species: 'Naranjo', variety: 'Navel',
      count: 2, name: '', createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z',
    },
    {
      id: 'f2', parcelId: 'p1', speciesId: 'custom', species: 'Chirimoya', count: 1, name: '',
      createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z',
    },
  ];
  state.fruitHarvests = [
    { id: 'h1', fruitId: 'f1', date: '2030-11-20', kg: 12.5, quality: 'Buena', notes: '', createdAt: '2030-11-20T10:00:00.000Z' },
    { id: 'h2', fruitId: 'f1', date: '2031-01-05', kg: 3.5, quality: '', notes: '', createdAt: '2031-01-05T10:00:00.000Z' },
    { id: 'h3', fruitId: 'f2', date: '2030-08-01', kg: 2, quality: 'Excelente', notes: '', createdAt: '2030-08-01T10:00:00.000Z' },
    { id: 'h4', fruitId: 'f-perdido', date: '2030-08-01', kg: 100, quality: '', notes: '', createdAt: '2030-08-01T10:00:00.000Z' },
  ];
  const all = fruitHarvestReport(state);
  assert.equal(all.records.length, 3);
  assert.equal(all.totals.count, 3);
  assert.equal(all.totals.kg, 18);
  assert.deepEqual(all.records.map((record) => record.id), ['h2', 'h1', 'h3']);

  const year2030 = fruitHarvestReport(state, { season: 2030 });
  assert.equal(year2030.records.length, 2);
  assert.equal(year2030.totals.kg, 14.5);
  assert.equal(year2030.records[0].id, 'h1');
  assert.equal(year2030.records[0].fruitName, fruitLabel(state.fruitTrees[0]));
  assert.equal(year2030.records[0].speciesName, 'Naranjo');
  assert.equal(year2030.records[1].speciesName, 'Chirimoya');
  assert.equal(fruitHarvestReport(state, { season: 2029 }).totals.count, 0);
  assert.equal(fruitHarvestReport(state, { season: '2031' }).totals.kg, 3.5);
});

test('las tareas vinculadas a un frutal llevan su nombre, icono y color', () => {
  const state = blankState();
  state.fruitTrees = [{
    id: 'f1', parcelId: 'p1', speciesId: 'limonero', species: 'Limonero', variety: 'Verna',
    count: 1, name: 'Limones del patio', createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z',
  }];
  state.manualTasks = [
    { id: 't1', title: 'Podar', dueDate: '2030-02-10', done: false, recurrence: 'none', fruitId: 'f1' },
    { id: 't2', title: 'Comprar', dueDate: '2030-02-11', done: false, recurrence: 'none', fruitId: null },
    { id: 't3', title: 'Regar', dueDate: '2030-02-12', done: false, recurrence: 'none', fruitId: 'f-perdido' },
  ];
  const tasks = allTasks(state, 2030);
  const linked = tasks.find((task) => task.id === 't1');
  const info = fruitSpeciesInfo(state.fruitTrees[0]);
  assert.equal(linked.fruitId, 'f1');
  assert.equal(linked.fruitName, fruitLabel(state.fruitTrees[0]));
  assert.equal(linked.fruitIcon, info.icon);
  assert.equal(linked.fruitColor, info.color);
  assert.equal(linked.manual, true);
  for (const id of ['t2', 't3']) {
    const task = tasks.find((item) => item.id === id);
    assert.equal(task.fruitId, null);
    assert.equal(task.fruitName, '');
    assert.equal(task.fruitIcon, '');
    assert.equal(task.fruitColor, '');
  }
});

test('los riegos con frutal no recargan la reserva de los bancales', () => {
  const reference = balanceState({ irrigationDate: '2030-02-18' });
  const before = bedWaterSchedule(reference, 'b1', '2030-02-20');
  const state = balanceState({ irrigationDate: '2030-02-18' });
  state.fruitTrees = [{ id: 'f1', parcelId: 'p1', speciesId: 'naranjo', species: 'Naranjo', count: 1 }];
  state.irrigations.push({
    id: 'i-fruit', date: '2030-02-19', parcelId: 'p1', bedId: 'b1', fruitId: 'f1',
    method: 'drip', minutes: 60, liters: 500, notes: '', createdAt: '2030-02-19T10:00:00.000Z',
  });
  const after = bedWaterSchedule(state, 'b1', '2030-02-20');
  assert.equal(after.lastIrrigationDate, before.lastIrrigationDate);
  assert.equal(after.measuredRecordCount, before.measuredRecordCount);
  assert.equal(after.appliedLitersWindow, before.appliedLitersWindow);
  assert.equal(after.depletionMm, before.depletionMm);
  assert.equal(after.nextIrrigationDate, before.nextIrrigationDate);
});

test('normalizar estado conserva cosechas de frutales válidas y limpia vínculos huérfanos', () => {
  const normalized = normalizeState({
    parcels: [{ id: 'p1', name: 'Parcela' }],
    beds: [{ id: 'b1', parcelId: 'p1', name: 'Bancal', lengthM: 5, widthM: 1 }],
    fruitTrees: [{ id: 'f1', parcelId: 'p1', speciesId: 'aguacate', species: 'Aguacate', count: 2 }],
    fruitHarvests: [
      { id: 'h1', fruitId: 'f1', date: '2030-11-02', kg: '12.346', quality: 'Buena', notes: 'Primera' },
      { id: 'h2', fruitId: 'f1', date: '2030-11-02', kg: 0 },
      { id: 'h3', fruitId: 'f1', date: 'mala', kg: 2 },
      { id: 'h4', fruitId: 'f-perdido', date: '2030-11-02', kg: 2 },
      { id: 'h5', fruitId: 'f1', date: '2030-11-03', kg: 2, quality: 'Inventada' },
    ],
    manualTasks: [
      { id: 't1', title: 'Podar', dueDate: '2030-02-01', fruitId: 'f1' },
      { id: 't2', title: 'Regar', dueDate: '2030-02-01', fruitId: 'f-perdido' },
    ],
    irrigations: [
      { id: 'i1', date: '2030-07-01', parcelId: 'p-otra', bedId: 'b1', fruitId: 'f1', method: 'drip', minutes: 30, liters: 0 },
      { id: 'i2', date: '2030-07-02', parcelId: 'p1', bedId: 'b1', fruitId: 'f-perdido', method: 'hose', minutes: 10, liters: 0 },
    ],
  });
  assert.equal(normalized.fruitHarvests.length, 2);
  const h1 = normalized.fruitHarvests.find((item) => item.id === 'h1');
  assert.equal(h1.kg, 12.35);
  assert.equal(h1.quality, 'Buena');
  assert.equal(h1.notes, 'Primera');
  assert.equal(normalized.fruitHarvests.find((item) => item.id === 'h5').quality, '');
  assert.equal(normalized.manualTasks.find((item) => item.id === 't1').fruitId, 'f1');
  assert.equal(normalized.manualTasks.find((item) => item.id === 't2').fruitId, null);
  const i1 = normalized.irrigations.find((item) => item.id === 'i1');
  assert.equal(i1.parcelId, 'p1');
  assert.equal(i1.bedId, null);
  assert.equal(i1.fruitId, 'f1');
  const i2 = normalized.irrigations.find((item) => item.id === 'i2');
  assert.equal(i2.fruitId, null);
  assert.equal(i2.bedId, 'b1');
  assert.equal(i2.parcelId, 'p1');
  assert.equal(normalizeState({}).fruitHarvests.length, 0);
});

test('el historial del frutal reúne sus actividades con filtros por año y tipo y totales', () => {
  const state = blankState();
  state.fruitTrees = [
    {
      id: 'f1', parcelId: 'p1', speciesId: 'aguacate', species: 'Aguacate', variety: 'Hass', count: 2,
      name: 'Aguacates', createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z',
    },
    {
      id: 'f2', parcelId: 'p1', speciesId: 'peral', species: 'Peral', count: 1,
      createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z',
    },
  ];
  state.manualTasks = [
    {
      id: 't1', title: 'Podar', dueDate: '2030-02-10', done: true, recurrence: 'weekly', fruitId: 'f1',
      notes: '', createdAt: '2030-01-01T00:00:00.000Z',
    },
    {
      id: 't2', title: 'Abonar', dueDate: '2031-01-05', done: false, recurrence: 'none', fruitId: 'f1',
      notes: '', createdAt: '2030-12-01T00:00:00.000Z',
    },
    { id: 't-otro', title: 'Regar hortalizas', dueDate: '2030-02-11', done: false, recurrence: 'none', fruitId: null },
  ];
  state.fruitHarvests = [
    {
      id: 'h1', fruitId: 'f1', date: '2030-11-20', kg: 12.5, quality: 'Buena', notes: '',
      createdAt: '2030-11-20T10:00:00.000Z',
    },
    {
      id: 'h2', fruitId: 'f1', date: '2031-01-03', kg: 3, quality: '', notes: '',
      createdAt: '2031-01-03T10:00:00.000Z',
    },
    { id: 'h-otro', fruitId: 'f2', date: '2030-11-21', kg: 99, quality: '', notes: '' },
  ];
  state.irrigations = [
    {
      id: 'i1', fruitId: 'f1', date: '2030-07-01', minutes: 30, liters: 120, method: 'drip', notes: '',
    },
    { id: 'i-otro', fruitId: null, date: '2030-07-02', minutes: 20, liters: 100, method: 'drip', notes: '' },
  ];
  state.notes = [
    {
      id: 'n1', fruitId: 'f1', date: '2030-05-01', title: 'Hojas amarillas', text: 'Revisar riego',
      photo: 'data:image/png;base64,AAA', photoId: 'ph1', createdAt: '2030-05-01T10:00:00.000Z',
    },
    {
      id: 'n2', fruitId: 'f1', date: '2030-05-02', title: 'Sin foto', text: '',
      photo: '', photoId: '', createdAt: '2030-05-02T10:00:00.000Z',
    },
    { id: 'n-otro', fruitId: null, date: '2030-05-03', title: 'General', text: '', photo: '', photoId: '' },
  ];
  state.scouting = [
    {
      id: 's1', fruitId: 'f1', date: '2030-06-01', name: 'Pulgón', unidentified: false, type: 'pest',
      severity: 'high', status: 'observing', nextReview: '2030-06-05', notes: '',
      photos: ['data:image/png;base64,BBB'], photoIds: [], updatedAt: '2030-06-01T10:00:00.000Z',
    },
    {
      id: 's2', fruitId: 'f1', date: '2030-06-02', name: '', unidentified: true, type: 'otherObservation',
      severity: 'low', status: 'resolved', notes: '', photos: [], photoIds: [],
      updatedAt: '2030-06-02T10:00:00.000Z',
    },
    { id: 's-otro', fruitId: null, date: '2030-06-03', name: 'General', type: 'pest', severity: 'low', status: 'open', photos: [], photoIds: [] },
  ];

  const all = fruitHistory(state, 'f1');
  assert.equal(all.events.length, 9);
  assert.deepEqual(all.availableYears, [2031, 2030]);
  assert.deepEqual(all.events.map((event) => event.id), ['t2', 'h2', 'h1', 'i1', 's2', 's1', 'n2', 'n1', 't1']);
  assert.deepEqual(all.totals, {
    harvestKg: 15.5,
    harvestCount: 2,
    taskCount: 2,
    taskDone: 1,
    taskPending: 1,
    irrigationCount: 1,
    irrigationMinutes: 30,
    irrigationLiters: 120,
    noteCount: 2,
    notePhotoCount: 1,
    scoutingCount: 2,
    scoutingOpenCount: 1,
  });

  const year2030 = fruitHistory(state, 'f1', { year: 2030 });
  assert.equal(year2030.events.length, 7);
  assert.equal(year2030.totals.harvestKg, 12.5);
  assert.equal(year2030.totals.harvestCount, 1);
  assert.equal(year2030.totals.taskDone, 1);
  assert.equal(year2030.totals.taskPending, 0);
  assert.deepEqual(year2030.events.map((event) => event.id), ['h1', 'i1', 's2', 's1', 'n2', 'n1', 't1']);

  const tasks = fruitHistory(state, 'f1', { type: 'task' });
  assert.deepEqual(tasks.events.map((event) => event.id), ['t2', 't1']);
  assert.equal(tasks.totals.taskCount, 2);
  assert.equal(tasks.totals.harvestCount, 0);

  const notes2030 = fruitHistory(state, 'f1', { year: '2030', type: 'note' });
  assert.deepEqual(notes2030.events.map((event) => event.id), ['n2', 'n1']);
  assert.equal(notes2030.totals.notePhotoCount, 1);
  assert.equal(fruitHistory(state, 'f1', { type: 'note', year: 2031 }).events.length, 0);
  assert.equal(fruitHistory(state, 'f2').events.length, 1);
  assert.equal(fruitHistory(state, 'no-existe'), null);
});

test('normalizar estado conserva los frutales en notas y observaciones y limpia vínculos huérfanos', () => {
  const normalized = normalizeState({
    parcels: [{ id: 'p1', name: 'Parcela' }, { id: 'p2', name: 'Otra' }],
    beds: [{ id: 'b1', parcelId: 'p1', name: 'Bancal', lengthM: 5, widthM: 1 }],
    fruitTrees: [{ id: 'f1', parcelId: 'p1', speciesId: 'aguacate', species: 'Aguacate', count: 2 }],
    notes: [
      { id: 'n1', date: '2030-05-01', title: 'Nota frutal', text: 'x', fruitId: 'f1' },
      { id: 'n2', date: '2030-05-02', title: 'Nota huérfana', text: '', fruitId: 'f-perdido' },
    ],
    scouting: [
      {
        id: 's1', date: '2030-06-01', name: 'Pulgón', fruitId: 'f1', parcelId: 'p2', bedId: 'b1',
        plantingId: 'no-existe', cropId: 'tomate', varietyId: 'v1', type: 'pest', severity: 'high', status: 'observing',
      },
      {
        id: 's2', date: '2030-06-02', name: 'Mancha', parcelId: 'p1', bedId: 'b1',
        fruitId: 'f-perdido', type: 'disease',
      },
    ],
  });
  assert.equal(normalized.notes.find((note) => note.id === 'n1').fruitId, 'f1');
  assert.equal(normalized.notes.find((note) => note.id === 'n2').fruitId, null);
  const s1 = normalized.scouting.find((entry) => entry.id === 's1');
  assert.equal(s1.fruitId, 'f1');
  assert.equal(s1.parcelId, 'p1');
  assert.equal(s1.bedId, null);
  assert.equal(s1.plantingId, null);
  assert.equal(s1.cropId, null);
  assert.equal(s1.varietyId, null);
  const s2 = normalized.scouting.find((entry) => entry.id === 's2');
  assert.equal(s2.fruitId, null);
  assert.equal(s2.parcelId, 'p1');
  assert.equal(s2.bedId, 'b1');
});
