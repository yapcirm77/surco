import test from 'node:test';
import assert from 'node:assert/strict';

const {
  cropClimateWindows,
  cropFrostSensitivity,
  fetchForecast,
  forecastAlerts,
  forecastWaterForDate,
  frostDatesFromDaily,
  normalizeClimate,
  plantingClimateAdvice,
  seasonDates,
} = await import('../js/climate.js');

test('normaliza el clima y calcula la temporada sin heladas', () => {
  const climate = normalizeClimate({
    name: '  La Orotava  ',
    noFrost: true,
    seasonStart: '01-15',
    seasonEnd: '12-15',
    provider: 'open-meteo',
    forecast: [{ date: '2027-01-01', tMin: 12, tMax: 22 }],
  });
  assert.equal(climate.name, 'La Orotava');
  assert.equal(climate.provider, 'open-meteo');
  assert.equal(climate.noFrost, true);
  assert.equal(climate.forecast.length, 1);
  const season = seasonDates(climate, 2027);
  assert.equal(season.start.getMonth(), 0);
  assert.equal(season.start.getDate(), 15);
  assert.equal(season.end.getMonth(), 11);
});

test('calcula fechas de helada a partir de temperaturas diarias', () => {
  const times = [];
  const mins = [];
  for (let year = 2016; year <= 2025; year += 1) {
    for (let day = 0; day < 365; day += 1) {
      const date = new Date(year, 0, day + 1, 12);
      times.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`);
      const md = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      mins.push(md === '03-15' || md === '11-20' ? 0 : 6);
    }
  }
  const frost = frostDatesFromDaily(times, mins);
  assert.equal(frost.noFrost, false);
  assert.equal(frost.lastFrost, '03-15');
  assert.equal(frost.firstFrost, '11-20');

  const noFrost = frostDatesFromDaily(times, mins.map(() => 8));
  assert.equal(noFrost.noFrost, true);
  assert.equal(noFrost.lastFrost, '');
});

test('detecta alertas de helada, calor y lluvia', () => {
  const today = '2027-03-10';
  const climate = normalizeClimate({
    lastFrost: '03-15',
    firstFrost: '11-20',
    forecast: [
      { date: '2027-03-10', tMin: 1, tMax: 38, precipitation: 25, wind: 30 },
      { date: '2027-03-11', tMin: 8, tMax: 20, precipitation: 0, wind: 10 },
    ],
  });
  const alerts = forecastAlerts(climate, new Date(`${today}T12:00:00`));
  assert.deepEqual(alerts.map((alert) => alert.type), ['frost', 'heat', 'rain']);
  assert.equal(alerts[0].severity, 'warning');
});

test('las ventanas de cultivo respetan la sensibilidad a heladas', () => {
  const climate = normalizeClimate({
    lastFrost: '03-15',
    firstFrost: '11-20',
  });
  const tomato = { id: 'tomate', name: 'Tomate', daysNursery: 45, daysToHarvest: 65, harvestDays: 90 };
  const lettuce = { id: 'lechuga', name: 'Lechuga', daysNursery: 30, daysToHarvest: 35, harvestDays: 25 };
  assert.equal(cropFrostSensitivity(tomato), 'high');
  assert.equal(cropFrostSensitivity(lettuce), 'medium');
  const tomatoWindows = cropClimateWindows(tomato, climate, 2027);
  const lettuceWindows = cropClimateWindows(lettuce, climate, 2027);
  assert.ok(tomatoWindows.main.nursery.start < tomatoWindows.main.nursery.end);
  assert.ok(tomatoWindows.main.transplant.start.getMonth() === 2);
  assert.ok(lettuceWindows.fall.direct);

  const lateTomato = plantingClimateAdvice({
    cropId: 'tomate',
    startType: 'direct',
    sowDate: '2027-07-01',
    season: 2027,
  }, tomato, climate);
  assert.equal(lateTomato.warnings.length, 1);
  const inWindowTomato = plantingClimateAdvice({
    cropId: 'tomate',
    startType: 'direct',
    sowDate: '2027-04-01',
    season: 2027,
  }, tomato, climate);
  assert.equal(inWindowTomato.warnings.length, 0);
});

test('la ET0 se normaliza en la previsión y se consulta solo para su fecha', () => {
  const climate = normalizeClimate({
    provider: 'open-meteo',
    forecast: [
      { date: '2027-03-10', tMin: 10, tMax: 25, precipitation: 3.4, et0: 4.8, wind: 12 },
      { date: '2027-03-11', tMin: 10, tMax: 25, precipitation: 0 },
    ],
  });
  assert.equal(climate.forecast[0].et0, 4.8);
  assert.equal(climate.forecast[1].et0, null);
  const today = forecastWaterForDate(climate, '2027-03-10');
  assert.equal(today.et0, 4.8);
  assert.equal(today.precipitationMm, 3.4);
  assert.equal(today.provider, 'open-meteo');
  const missing = forecastWaterForDate(climate, '2027-03-20');
  assert.equal(missing.et0, null);
  assert.equal(missing.precipitationMm, null);
  const negative = forecastWaterForDate(
    normalizeClimate({ forecast: [{ date: '2027-03-12', et0: -1, precipitation: -3 }] }),
    '2027-03-12',
  );
  assert.equal(negative.et0, null);
  assert.equal(negative.precipitationMm, null);
});

test('la previsión diaria pide la ET0 a Open-Meteo', async () => {
  const originalFetch = globalThis.fetch;
  let requested = '';
  globalThis.fetch = async (url) => {
    requested = String(url);
    return {
      ok: true,
      json: async () => ({
        daily: {
          time: ['2027-03-10'],
          temperature_2m_min: [10],
          temperature_2m_max: [25],
          precipitation_sum: [3],
          wind_speed_10m_max: [12],
          et0_fao_evapotranspiration: [4.8],
        },
      }),
    };
  };
  try {
    const forecast = await fetchForecast(39.9, -16.6);
    assert.match(requested, /et0_fao_evapotranspiration/);
    assert.match(requested, /past_days=14/);
    assert.equal(forecast[0].et0, 4.8);
    assert.equal(forecast[0].precipitation, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('los datos recientes se normalizan aparte de la previsión', () => {
  const climate = normalizeClimate({
    provider: 'open-meteo',
    forecast: [{ date: '2027-03-10', tMin: 10, tMax: 25, precipitation: 3.4, et0: 4.8, wind: 12 }],
    recent: [{ date: '2027-03-09', tMin: 9, tMax: 21, precipitation: 1.5, et0: 4.2, wind: 8 }],
  });
  assert.equal(climate.recent.length, 1);
  assert.equal(climate.recent[0].date, '2027-03-09');
  assert.equal(climate.recent[0].et0, 4.2);
  assert.equal(climate.forecast.length, 1);
  const weather = forecastWaterForDate(climate, '2027-03-09');
  assert.equal(weather.et0, 4.2);
  assert.equal(weather.precipitationMm, 1.5);
});
