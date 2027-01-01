import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BUILTIN_ASSOCIATIONS, BUILTIN_CROPS, BUILTIN_VARIETIES, CATALOG_VERSION, createInitialState, normalizeState } from '../js/seed.js';
import { defaultParcelMapPosition, rotationConflict, seasonSummary } from '../js/model.js';
import { DEFAULT_LABOR_RATE, MAP_BOARD_WIDTH, MAP_CARD_WIDTH } from '../js/constants.js';

test('el catálogo tiene ids únicos y datos completos', () => {
  const cropIds = new Set();
  for (const crop of BUILTIN_CROPS) {
    assert.ok(crop.id);
    assert.ok(crop.name);
    assert.ok(crop.family);
    assert.ok(!cropIds.has(crop.id), `id repetido: ${crop.id}`);
    cropIds.add(crop.id);
    assert.ok(Number.isFinite(Number(crop.daysNursery)));
    assert.ok(Number.isFinite(Number(crop.daysToHarvest)));
    assert.ok(Number.isFinite(Number(crop.spacingCm)));
    assert.ok(Number.isFinite(Number(crop.rowSpacingCm)));
    assert.ok(Number(crop.yieldKgM2) >= 0);
    assert.ok(Number.isFinite(Number(crop.seedsPerGram)));
    assert.ok(Number(crop.seedsPerHole) >= 1);
    assert.ok(Number(crop.seedExtraPct) >= 0);
    assert.ok(Number(crop.trayCells) >= 0);
    assert.ok(Number(crop.nurseryLossPct) >= 0 && Number(crop.nurseryLossPct) <= 95);
  }
  const varietyIds = new Set();
  for (const variety of BUILTIN_VARIETIES) {
    assert.ok(variety.id);
    assert.ok(variety.name);
    assert.ok(cropIds.has(variety.cropId));
    assert.ok(!varietyIds.has(variety.id));
    varietyIds.add(variety.id);
  }
});

test('cada cultivo tiene un icono ilustrado propio y disponible', () => {
  const files = new Set();
  for (const crop of BUILTIN_CROPS) {
    assert.ok(crop.iconFile, `falta iconFile en ${crop.id}`);
    assert.ok(existsSync(`icons/crops/${crop.id}.svg`), `falta icons/crops/${crop.id}.svg`);
    assert.ok(!files.has(crop.iconFile), `icono repetido: ${crop.iconFile}`);
    files.add(crop.iconFile);
  }
});

test('cada cultivo del catálogo tiene un perfil hídrico por fases', () => {
  for (const crop of BUILTIN_CROPS) {
    assert.ok(crop.water, `falta el perfil hídrico de ${crop.id}`);
    for (const stage of ['initial', 'development', 'mid', 'late']) {
      assert.ok(
        Number.isFinite(crop.water[stage]) && crop.water[stage] > 0,
        `${crop.id}: falta la necesidad de la fase ${stage}`,
      );
    }
  }
});

test('el catálogo incorpora los cultivos hortícolas del catálogo de fotos', () => {
  const ids = [
    'alcachofa', 'alquejenje', 'apio-nabo', 'batata', 'berros', 'caigua', 'canonigos',
    'cebolleta', 'cebollino', 'chayota', 'col-bruselas', 'col-china', 'colinabo',
    'habas', 'hinojo', 'jengibre', 'melon', 'mizuna', 'nabo', 'okra', 'pak-choi',
    'pastinaca', 'pina', 'curcuma', 'achicoria', 'ruibarbo', 'sandia', 'tatsoi', 'yuca',
  ];
  for (const id of ids) {
    const crop = BUILTIN_CROPS.find((item) => item.id === id);
    assert.ok(crop, `falta el cultivo ${id}`);
    assert.ok(Number.isFinite(Number(crop.seedsPerGram)));
    assert.ok(Number(crop.seedsPerGram) >= 0);
  }
  const colinabo = BUILTIN_CROPS.find((crop) => crop.id === 'colinabo');
  const col = BUILTIN_CROPS.find((crop) => crop.id === 'col');
  assert.ok(colinabo.spacingCm < col.spacingCm);
  assert.ok(colinabo.rowSpacingCm < col.rowSpacingCm);
});

test('los iconos del catálogo evitan emojis nuevos que iPadOS antiguo no pinta', () => {
  const forbidden = ['🥬', '🧅', '🧄', '🫑', '🟠', '🫛', '🫚'];
  for (const crop of BUILTIN_CROPS) {
    assert.ok(
      !forbidden.some((emoji) => String(crop.icon || '').includes(emoji)),
      `${crop.id} usa un icono no compatible: ${crop.icon}`,
    );
  }
});

test('el estado de ejemplo incluye datos coherentes', () => {
  const state = createInitialState({ demo: true });
  const season = state.settings.season;
  assert.ok(state.parcels.length >= 2);
  assert.ok(state.parcels.every((parcel) => Number.isFinite(parcel.mapX) && Number.isFinite(parcel.mapY)));
  assert.ok(state.beds.length >= 4);
  assert.ok(state.plantings.some((planting) => planting.season === season));
  assert.ok(state.plantings.some((planting) => planting.season === season - 1));
  assert.ok(state.harvests.length >= 5);
  assert.ok(state.manualTasks.length >= 3);
  assert.ok(state.itineraries.length >= 2);
  assert.ok(state.itineraries.some((itinerary) => itinerary.tasks.length >= 3));
  assert.ok(state.plantings.some((planting) => planting.itineraryIds.length > 0));
  assert.ok(state.notes.length >= 4);
  assert.ok(state.notes.some((note) => note.plantingId));
  assert.ok(state.notes.some((note) => !note.plantingId));
  assert.ok(state.labor.length >= 4);
  assert.ok(state.costs.length >= 5);
  assert.ok(state.seedStock.length >= 3);
  assert.ok(state.nurseryBatches.length >= 1);
  assert.equal(state.crops.find((crop) => crop.id === 'tomate').salePrice, 2.8);
  assert.equal(state.crops.find((crop) => crop.id === 'lechuga').sunNeed, 'partial');
  assert.equal(state.harvests.find((harvest) => harvest.id === 'harvest-lechuga-prev2-1').price, 1.1);
  assert.ok(state.associations.length >= 5);
  assert.equal(state.bedCovers.length, 2);
  assert.equal(state.beds.find((bed) => bed.id === 'bed-3').sunExposure, 'partial');
  assert.equal(state.settings.laborRate, DEFAULT_LABOR_RATE);
  const summary = seasonSummary(state, season);
  assert.ok(summary.plantings.length >= 4);
  assert.ok(summary.rotationAlerts.length >= 1);
  assert.ok(summary.tasks.some((task) => task.kind === 'itinerary'));
  const tomato = summary.plantings.find((planting) => planting.cropId === 'tomate');
  const conflict = rotationConflict(state, tomato);
  assert.equal(conflict.family, 'Solanáceas');
});

test('el estado vacío conserva el catálogo y no tiene datos de ejemplo', () => {
  const state = createInitialState({ demo: false });
  assert.equal(state.parcels.length, 0);
  assert.equal(state.beds.length, 0);
  assert.equal(state.plantings.length, 0);
  assert.equal(state.harvests.length, 0);
  assert.equal(state.manualTasks.length, 0);
  assert.equal(state.itineraries.length, 0);
  assert.equal(state.notes.length, 0);
  assert.equal(state.seedStock.length, 0);
  assert.equal(state.nurseryBatches.length, 0);
  assert.equal(state.crops.length, BUILTIN_CROPS.length);
  assert.equal(state.varieties.length, BUILTIN_VARIETIES.length);
  assert.equal(state.catalogVersion, CATALOG_VERSION);
});

test('normalizar estado añade los cultivos nuevos sin sobrescribir los del usuario', () => {
  const base = createInitialState({ demo: false });
  const tomato = { ...base.crops.find((crop) => crop.id === 'tomate'), name: 'Tomate propio' };
  const imported = {
    version: 1,
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    crops: [tomato],
    varieties: [],
    plantings: [],
  };
  const state = normalizeState(imported);
  assert.equal(state.catalogVersion, CATALOG_VERSION);
  assert.equal(state.crops.find((crop) => crop.id === 'tomate').name, 'Tomate propio');
  assert.ok(state.crops.some((crop) => crop.id === 'colinabo'));
  assert.ok(state.crops.some((crop) => crop.id === 'pina'));
  assert.equal(state.crops.filter((crop) => crop.id === 'colinabo').length, 1);
});

test('normalizar estado añade la piña tropical a un catálogo de la versión 2', () => {
  const base = createInitialState({ demo: false });
  const crops = base.crops.filter((crop) => ['tomate', 'colinabo'].includes(crop.id));
  const imported = {
    version: 1,
    catalogVersion: 2,
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    crops,
    varieties: [],
    plantings: [],
  };
  const state = normalizeState(imported);
  assert.equal(state.catalogVersion, CATALOG_VERSION);
  assert.ok(state.crops.some((crop) => crop.id === 'pina'));
  assert.equal(state.crops.filter((crop) => crop.id === 'colinabo').length, 1);
});

test('normalizar estado añade cúrcuma y achicoria a un catálogo de la versión 3', () => {
  const base = createInitialState({ demo: false });
  const crops = base.crops.filter((crop) => ['tomate', 'pina'].includes(crop.id));
  const imported = {
    version: 1,
    catalogVersion: 3,
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    crops,
    varieties: [],
    plantings: [],
  };
  const state = normalizeState(imported);
  assert.equal(state.catalogVersion, CATALOG_VERSION);
  assert.ok(state.crops.some((crop) => crop.id === 'curcuma'));
  assert.ok(state.crops.some((crop) => crop.id === 'achicoria'));
  assert.equal(state.crops.filter((crop) => crop.id === 'pina').length, 1);
});

test('normalizar estado añade espárrago a un catálogo de la versión 8', () => {
  const base = createInitialState({ demo: false });
  const crops = base.crops.filter((crop) => crop.id !== 'esparrago');
  const imported = {
    version: 1,
    catalogVersion: 8,
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    crops,
    varieties: [],
    plantings: [],
  };
  const state = normalizeState(imported);
  const asparagus = state.crops.find((crop) => crop.id === 'esparrago');
  assert.equal(state.catalogVersion, CATALOG_VERSION);
  assert.ok(asparagus);
  assert.equal(asparagus.name, 'Espárrago');
  assert.equal(asparagus.family, 'Asparagáceas');
  assert.equal(asparagus.iconFile, 'icons/crops/esparrago.svg');
  assert.equal(asparagus.daysToHarvest, 730);
  assert.equal(asparagus.salePrice, 5);
  assert.equal(asparagus.seedsPerGram, 25);
  assert.equal(state.crops.length, crops.length + 1);
  assert.equal(state.crops.filter((crop) => crop.id === 'esparrago').length, 1);
});

test('normalizar estado actualiza los iconos antiguos de cultivos del catálogo', () => {
  const base = createInitialState({ demo: false });
  const lechuga = base.crops.find((crop) => crop.id === 'lechuga');
  const colinabo = base.crops.find((crop) => crop.id === 'colinabo');
  const custom = {
    ...base.crops.find((crop) => crop.id === 'tomate'),
    id: 'crop-personalizado',
    name: 'Personalizado',
    icon: '🥬',
  };
  lechuga.icon = '🥬';
  colinabo.icon = '🥬';
  const imported = {
    version: 1,
    catalogVersion: 4,
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    crops: [lechuga, colinabo, custom],
    varieties: [{ id: 'var-lechuga-roble', cropId: 'lechuga', name: 'Hoja de roble' }],
    plantings: [],
  };
  const state = normalizeState(imported);
  assert.equal(state.crops.find((crop) => crop.id === 'lechuga').icon, '🍃');
  assert.equal(state.crops.find((crop) => crop.id === 'colinabo').icon, '🍃');
  assert.equal(state.crops.find((crop) => crop.id === 'crop-personalizado').icon, '🌱');
  assert.equal(state.varieties.find((variety) => variety.id === 'var-lechuga-roble').iconFile, 'icons/crops/lechuga-roble.svg');
  assert.ok(state.varieties.some((variety) => variety.id === 'var-lechuga-lollo-rosa'));
});

test('normalizar estado rellena partes que faltan', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 4, season: 2031 },
    parcels: [{ id: 'p1', name: 'P', color: '#4f8a5b' }],
    beds: [],
    crops: [],
    varieties: [],
    plantings: [],
    manualTasks: [],
  };
  const state = normalizeState(imported);
  assert.equal(state.settings.season, 2031);
  assert.equal(state.settings.rotationYears, 4);
  assert.deepEqual(state.taskProgress, {});
  assert.equal(state.parcels.length, 1);
  assert.deepEqual(
    { x: state.parcels[0].mapX, y: state.parcels[0].mapY },
    defaultParcelMapPosition(0),
  );
  assert.equal(state.crops.length, 0);
  assert.deepEqual(state.harvests, []);
  assert.deepEqual(state.itineraries, []);
  assert.deepEqual(state.notes, []);
  assert.deepEqual(state.labor, []);
  assert.deepEqual(state.costs, []);
  assert.equal(state.settings.laborRate, DEFAULT_LABOR_RATE);
});

test('normalizar estado conserva el seguimiento guiado y las fotos referenciadas', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    parcels: [{ id: 'p1', name: 'P', color: '#4f8a5b' }],
    beds: [],
    plantings: [],
    scouting: [{
      id: 's1', date: '2031-04-01', parcelId: 'p1', bedId: null, plantingId: 'planting-1',
      cropId: 'tomate', type: 'pest', name: '', unidentified: true, severity: 'unsure',
      status: 'observing', symptoms: ['insects', 'unknown', 'no-existe'], parts: ['underside', 'raiz'],
      nextReview: '2031-04-04', photos: ['data:image/jpeg;base64,AAAA'], photoIds: ['photo-1'], notes: 'Seguimiento',
    }],
  };
  const state = normalizeState(imported);
  const entry = state.scouting[0];
  assert.equal(entry.unidentified, true);
  assert.equal(entry.name, '');
  assert.equal(entry.severity, 'unsure');
  assert.equal(entry.status, 'observing');
  assert.deepEqual(entry.symptoms, ['insects', 'unknown']);
  assert.deepEqual(entry.parts, ['underside']);
  assert.equal(entry.nextReview, '2031-04-04');
  assert.equal(entry.plantingId, 'planting-1');
  assert.equal(entry.cropId, 'tomate');
  assert.deepEqual(entry.photos, ['data:image/jpeg;base64,AAAA']);
  assert.deepEqual(entry.photoIds, ['photo-1']);
});

test('normalizar estado conserva stock, semilleros y repetición de tareas', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2030 },
    crops: [],
    varieties: [],
    plantings: [],
    manualTasks: [
      {
        id: 't1', title: 'Riego semanal', dueDate: '2030-01-01', done: false,
        recurrence: 'weekly', repeatUntil: '2030-03-01', seriesId: 't1', nextTaskId: null,
      },
    ],
    seedStock: [
      { id: 's1', cropId: 'tomate', varietyId: 'var-tomate-cherry', quantity: 25, unit: 'seeds', label: 'Sobre' },
      { id: 's2', cropId: 'lechuga', varietyId: 'variedad-inexistente', quantity: 1, unit: 'g' },
    ],
    nurseryBatches: [
      {
        id: 'n1', cropId: 'lechuga', varietyId: 'var-lechuga-batavia', season: 2030,
        sowDate: '2030-03-01', trays: 1, trayCells: 104, sownSeeds: 104,
        germinated: 96, transplanted: 90,
      },
    ],
  };
  const state = normalizeState(imported);
  assert.equal(state.seedStock.length, 2);
  assert.equal(state.seedStock[0].unit, 'seeds');
  assert.equal(state.seedStock[0].quantity, 25);
  assert.equal(state.seedStock[1].varietyId, null);
  assert.equal(state.nurseryBatches.length, 1);
  assert.equal(state.nurseryBatches[0].season, 2030);
  assert.equal(state.manualTasks[0].recurrence, 'weekly');
  assert.equal(state.manualTasks[0].repeatUntil, '2030-03-01');
  assert.equal(state.manualTasks[0].seriesId, 't1');
});

test('normalizar estado conserva descansos, asociaciones y asoleamiento', () => {
  const imported = {
    catalogVersion: 8,
    settings: { farmName: 'Mi huerto', season: 2030 },
    parcels: [{ id: 'p1', name: 'Parcela', color: '#4f8a5b', notes: '' }],
    beds: [{ id: 'b1', parcelId: 'p1', name: 'Bancal', lengthM: 8, widthM: 1.2, sunExposure: 'partial' }],
    plantings: [],
    associations: [
      { id: 'a1', cropA: 'tomate', cropB: 'albahaca', type: 'good', notes: 'Buena.' },
      { id: 'a2', cropA: 'tomate', cropB: 'tomate', type: 'bad', notes: '' },
    ],
    bedCovers: [
      { id: 'c1', bedId: 'b1', season: 2030, kind: 'green-manure', species: 'Veza', fromDate: '2030-05-01', toDate: '2030-07-01', notes: '' },
      { id: 'c2', bedId: 'no-existe', season: 2030, kind: 'rest', fromDate: '2030-05-01', toDate: '2030-07-01' },
    ],
  };
  const state = normalizeState(imported);
  assert.equal(state.beds[0].sunExposure, 'partial');
  assert.equal(state.crops.find((crop) => crop.id === 'lechuga').sunNeed, 'partial');
  assert.equal(state.associations.length, 1);
  assert.equal(state.associations[0].cropA, 'tomate');
  assert.equal(state.bedCovers.length, 1);
  assert.equal(state.bedCovers[0].kind, 'green-manure');
});

test('catálogo antiguo deja las 5 asociaciones de ejemplo y conserva las personalizadas', () => {
  const imported = {
    catalogVersion: 7,
    settings: { farmName: 'Mi huerto', season: 2030 },
    parcels: [],
    beds: [],
    plantings: [],
    associations: [
      { id: 'assoc-tomate-albahaca', cropA: 'tomate', cropB: 'albahaca', type: 'good', notes: 'La albahaca ayuda a repeler plagas y acompaña bien al tomate.' },
      { id: 'assoc-zanahoria-cebolla', cropA: 'zanahoria', cropB: 'cebolla', type: 'good', notes: '' },
      { id: 'assoc-lechuga-rabano', cropA: 'lechuga', cropB: 'rabano', type: 'good', notes: '' },
      { id: 'assoc-patata-tomate', cropA: 'patata', cropB: 'tomate', type: 'bad', notes: '' },
      { id: 'assoc-cebolla-judia', cropA: 'cebolla', cropB: 'judia', type: 'bad', notes: '' },
      { id: 'assoc-acelga-col', cropA: 'acelga', cropB: 'col', type: 'good', notes: '' },
      { id: 'assoc-tomate-judia', cropA: 'tomate', cropB: 'judia', type: 'bad', notes: '' },
      { id: 'association-custom', cropA: 'tomate', cropB: 'apio', type: 'good', notes: 'Personalizada.' },
    ],
  };
  const state = normalizeState(imported);
  assert.equal(state.associations.length, 6);
  assert.equal(state.associations.find((entry) => entry.id === 'association-custom').notes, 'Personalizada.');
  assert.ok(!state.associations.some((entry) => entry.id === 'assoc-acelga-col'));
  assert.ok(!state.associations.some((entry) => entry.id === 'assoc-tomate-judia'));
  assert.ok(state.associations.find((entry) => entry.id === 'assoc-cebolla-judia').notes);
  assert.ok(state.associations.some((entry) => entry.id === 'assoc-zanahoria-cebolla'));
  assert.equal(BUILTIN_ASSOCIATIONS.length, 5);
  assert.ok(BUILTIN_ASSOCIATIONS.every((entry) => entry.notes));
});

test('normalizar estado conserva y limita las posiciones del mapa', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    parcels: [
      { id: 'p1', name: 'Parcela fuera', color: '#4f8a5b', mapX: 9999, mapY: -40 },
      { id: 'p2', name: 'Parcela sin posición', color: '#c98a4b', mapX: 'no', mapY: null },
    ],
  };
  const state = normalizeState(imported);
  assert.equal(state.parcels[0].mapX, MAP_BOARD_WIDTH - MAP_CARD_WIDTH);
  assert.equal(state.parcels[0].mapY, 0);
  assert.deepEqual(
    { x: state.parcels[1].mapX, y: state.parcels[1].mapY },
    defaultParcelMapPosition(1),
  );
});

test('normalizar estado conserva labores y costes y corrige sus datos', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031, laborRate: 15 },
    parcels: [],
    beds: [],
    crops: [],
    varieties: [],
    plantings: [],
    labor: [
      {
        id: 'labor-importada', date: '2031-03-01', season: 2031, plantingId: 'no-existe',
        description: 'Labor importada', minutes: 30, hourlyRate: null, notes: '',
      },
    ],
    costs: [
      {
        id: 'coste-importado', date: '2031-03-01', season: 2031, plantingId: 'no-existe',
        description: 'Coste importado', category: 'inventada', amount: 12, notes: '',
      },
    ],
  };
  const state = normalizeState(imported);
  assert.equal(state.labor.length, 1);
  assert.equal(state.labor[0].plantingId, null);
  assert.equal(state.labor[0].hourlyRate, 15);
  assert.equal(state.labor[0].minutes, 30);
  assert.equal(state.costs.length, 1);
  assert.equal(state.costs[0].plantingId, null);
  assert.equal(state.costs[0].category, 'other');
  assert.equal(state.costs[0].amount, 12);
});

test('normalizar estado completa semillas y tipo de inicio en datos antiguos', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    parcels: [],
    beds: [],
    crops: [{ id: 'tomate', name: 'Tomate', family: 'Solanáceas' }],
    varieties: [],
    plantings: [
      { id: 'p1', cropId: 'tomate', daysNursery: 45 },
      { id: 'p2', cropId: 'tomate', daysNursery: 0 },
    ],
  };
  const state = normalizeState(imported);
  const tomato = state.crops[0];
  assert.equal(tomato.seedsPerGram, 300);
  assert.equal(tomato.seedsPerHole, 1);
  assert.equal(tomato.seedExtraPct, 10);
  assert.equal(tomato.trayCells, 40);
  assert.equal(tomato.nurseryLossPct, 10);
  assert.equal(state.plantings[0].startType, 'self');
  assert.equal(state.plantings[1].startType, 'direct');
  assert.deepEqual(state.plantings[0].itineraryIds, []);
});

test('normalizar estado conserva itinerarios y descarta asignaciones inválidas', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    plantings: [{ id: 'p1', cropId: 'tomate', season: 2031, itineraryIds: ['it-1', 'it-inexistente'] }],
    itineraries: [{
      id: 'it-1', name: 'Rutina', description: '',
      tasks: [{ id: 't1', title: 'Tutorar', anchor: 'planting', offsetDays: 21, notes: '' }],
    }],
  };
  const state = normalizeState(imported);
  assert.equal(state.itineraries.length, 1);
  assert.equal(state.itineraries[0].tasks[0].title, 'Tutorar');
  assert.deepEqual(state.plantings[0].itineraryIds, ['it-1']);
});

test('normalizar estado conserva notas válidas y limpia vínculos y fotos inválidos', () => {
  const imported = {
    settings: { farmName: 'Mi huerto', rotationYears: 3, season: 2031 },
    plantings: [{ id: 'p1', cropId: 'tomate', season: 2031 }],
    notes: [
      {
        id: 'n1', date: '2031-05-01', title: 'Nota válida', text: 'Texto',
        plantingId: 'p1', photo: 'data:image/jpeg;base64,AAAA',
      },
      {
        id: 'n2', date: '2031-05-02', title: 'Sin siembra', text: '',
        plantingId: 'p-inexistente', photo: 'javascript:alert(1)',
      },
    ],
  };
  const state = normalizeState(imported);
  assert.equal(state.notes.length, 2);
  assert.equal(state.notes[0].plantingId, 'p1');
  assert.ok(state.notes[0].plantingLabel.includes('Tomate'));
  assert.ok(state.notes[0].photo.startsWith('data:image/jpeg'));
  assert.equal(state.notes[1].plantingId, null);
  assert.equal(state.notes[1].photo, '');
});
