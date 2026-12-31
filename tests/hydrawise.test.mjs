import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHydrawiseIrrigationRecords,
  generateHydrawiseCode,
  HYDRAWISE_CODE_PATTERN,
  normalizeHydrawiseConfig,
} from '../js/hydrawise.js';

const NOW = '2026-12-31T12:00:00.000Z';

function fixtureState() {
  return {
    settings: { season: 2026 },
    parcels: [{ id: 'p1', name: 'Parcela 1' }],
    beds: [{ id: 'b1', parcelId: 'p1', name: 'Bancal 1', hydraulic: { efficiency: 0.9, lines: [{ spacingCm: 100, flowLh: 10 }] } }],
    irrigations: [],
  };
}

test('normaliza la configuración de Hydrawise y sus zonas mapeadas', () => {
  const config = normalizeHydrawiseConfig({
    code: 'HYD-ABC12345',
    controllerId: 123,
    controllerName: 'Pro-HC',
    zones: [
      { relayId: 101, parcelId: 'p1', flowLh: '100' },
      { relayId: '102', parcelId: '' },
      { relayId: '103', parcelId: 'p2', flowLh: 0 },
      { relayId: '101', parcelId: 'p3', flowLh: 50 },
    ],
  });
  assert.equal(config.code, 'HYD-ABC12345');
  assert.equal(config.controllerId, '123');
  assert.deepEqual(config.zones, [
    { relayId: '101', parcelId: 'p1', flowLh: 100 },
    { relayId: '103', parcelId: 'p2', flowLh: null },
  ]);
  const legacy = normalizeHydrawiseConfig({
    code: 'HYD-ABC12345',
    zones: [{ relayId: '101', bedId: 'b1', flowLh: 50 }],
  }, fixtureState());
  assert.deepEqual(legacy.zones, [{ relayId: '101', parcelId: 'p1', flowLh: 50 }]);
  assert.equal(normalizeHydrawiseConfig({ code: 'mal' }).code, '');
  assert.match(generateHydrawiseCode(), HYDRAWISE_CODE_PATTERN);
});

test('convierte la duración de Hydrawise en registros de riego de la parcela', () => {
  const state = fixtureState();
  const config = {
    code: 'HYD-ABC12345',
    controllerId: '123',
    zones: [{ relayId: '101', parcelId: 'p1', flowLh: 100 }],
  };
  const events = [
    {
      id: 'ev-1', relayId: '101', relay: 1, zoneName: 'Zona 1',
      startedAt: '2026-12-31T10:00:00.000Z', minutes: 7, estimated: true,
    },
    {
      id: 'ev-unmapped', relayId: '102', relay: 2, zoneName: 'Zona 2',
      startedAt: '2026-12-31T10:00:00.000Z', minutes: 5, estimated: true,
    },
    {
      id: 'ev-invalid', relayId: '101', relay: 1, zoneName: 'Zona 1',
      startedAt: '2026-12-31T10:00:00.000Z', minutes: 0, estimated: true,
    },
  ];
  const result = buildHydrawiseIrrigationRecords(events, config, state, NOW);
  assert.equal(result.records.length, 1);
  assert.equal(result.skippedUnmapped, 1);
  assert.equal(result.skippedInvalid, 1);
  const record = result.records[0];
  assert.equal(record.date, '2026-12-31');
  assert.equal(record.parcelId, 'p1');
  assert.equal(record.bedId, null);
  assert.equal(record.method, 'drip');
  assert.equal(record.minutes, 7);
  assert.ok(Math.abs(record.liters - 10.5) < 1e-9);
  assert.equal(record.source, 'hydrawise');
  assert.equal(record.externalId, 'ev-1');
  assert.equal(record.zoneId, '101');
  assert.equal(record.estimated, true);
  assert.match(record.notes, /Hydrawise · Zona 1 · duración estimada/);

  state.irrigations.push(record);
  const again = buildHydrawiseIrrigationRecords([...events, { ...events[0], id: 'ev-2' }], config, state, NOW);
  assert.equal(again.records.length, 1);
  assert.equal(again.skippedDuplicate, 1);
  assert.equal(again.skippedUnmapped, 1);
  assert.equal(again.skippedInvalid, 1);

  const noFlow = buildHydrawiseIrrigationRecords(events.slice(0, 1), {
    ...config,
    zones: [{ relayId: '101', parcelId: 'p1', flowLh: null }],
  }, fixtureState(), NOW);
  assert.equal(noFlow.records.length, 1);
  assert.equal(noFlow.records[0].liters, 0);
});
