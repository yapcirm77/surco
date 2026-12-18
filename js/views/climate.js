import {
  climateConfigured,
  cropClimateWindows,
  cropFrostSensitivity,
  formatMonthDay,
  forecastAlerts,
  forecastDateLabel,
  frostFreeDays,
  normalizeClimate,
} from '../climate.js';
import { esc, formatDate, formatDateTime, icon, isoFromDate } from '../utils.js';

function formatTemperature(value) {
  if (value == null) return '—';
  return `${Math.round(Number(value))} °C`;
}

function formatRain(value) {
  if (value == null) return '—';
  return `${Number(value).toFixed(1)} mm`;
}

function formatWind(value) {
  if (value == null) return '—';
  return `${Math.round(Number(value))} km/h`;
}

function formatWindow(window) {
  if (!window) return '—';
  return `${formatDate(isoFromDate(window.start))}–${formatDate(isoFromDate(window.end))}`;
}

function climateStat(iconName, label, value, sub) {
  return `
    <article class="stat-card">
      <div class="stat-icon">${icon(iconName, 20)}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-value">${value}</div>
      <div class="stat-sub">${sub}</div>
    </article>
  `;
}

function alertTitle(type) {
  if (type === 'frost') return 'Helada';
  if (type === 'heat') return 'Calor';
  return 'Lluvia';
}

function sensitivityLabel(value) {
  if (value === 'high') return 'Alta';
  if (value === 'low') return 'Baja';
  return 'Media';
}

function locationSummary(climate) {
  const parts = [];
  if (climate.latitude != null && climate.longitude != null) {
    parts.push(`${Number(climate.latitude).toFixed(2)}, ${Number(climate.longitude).toFixed(2)}`);
  }
  if (climate.altitude != null) parts.push(`${Math.round(Number(climate.altitude))} m`);
  return parts.join(' · ') || 'Sin coordenadas';
}

function shortPlaceName(name) {
  return String(name || '').split(',')[0].trim() || 'Sin nombre';
}

function sensitiveCrops(state) {
  const season = Number(state.settings.season) || new Date().getFullYear();
  const cropIds = new Set(
    state.plantings
      .filter((planting) => Number(planting.season) === season)
      .map((planting) => planting.cropId),
  );
  return state.crops
    .filter((crop) => cropIds.has(crop.id))
    .filter((crop) => cropFrostSensitivity(crop) !== 'low')
    .sort((left, right) => String(left.name).localeCompare(String(right.name), 'es'));
}

function cropWindowsTable(state, climate) {
  if (!climateConfigured(climate)) return '';
  const season = Number(state.settings.season) || new Date().getFullYear();
  const cropIds = [...new Set(
    state.plantings
      .filter((planting) => Number(planting.season) === season)
      .map((planting) => planting.cropId),
  )];
  const crops = state.crops
    .filter((crop) => cropIds.includes(crop.id))
    .sort((left, right) => String(left.name).localeCompare(String(right.name), 'es'));
  if (!crops.length) {
    return `
      <section class="card">
        <div class="card-head"><div><p class="eyebrow">Calendario</p><h3>Ventanas de cultivo</h3></div></div>
        <p class="hint">No hay siembras en la temporada ${season}. Crea una siembra para ver su ventana climática.</p>
      </section>
    `;
  }
  const rows = crops.map((crop) => {
    const windows = cropClimateWindows(crop, climate, season);
    if (!windows) return '';
    return `
      <tr>
        <td><strong>${esc(crop.name)}</strong><br><span class="table-sub">${esc(sensitivityLabel(windows.sensitivity))} sensibilidad</span></td>
        <td>${formatWindow(windows.main.nursery)}</td>
        <td>${formatWindow(windows.main.transplant)}</td>
        <td>${formatWindow(windows.main.direct)}</td>
        <td>${formatWindow(windows.fall.direct || windows.fall.transplant)}</td>
      </tr>
    `;
  }).join('');
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Calendario orientativo</p>
          <h3>Ventanas de cultivo</h3>
          <p class="hint">Fechas orientativas para la temporada ${season}, calculadas con la última y la primera helada y con la duración del cultivo. Surco no cambia tus siembras: solo te avisa.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table table-compact climate-windows">
          <thead>
            <tr>
              <th>Cultivo</th>
              <th>Semillero</th>
              <th>Trasplante</th>
              <th>Siembra directa</th>
              <th>Otoño</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function alertsCard(state, climate) {
  const alerts = forecastAlerts(climate);
  if (!alerts.length) {
    if (!Array.isArray(climate.forecast) || !climate.forecast.length) return '';
    return `
      <div class="callout info">
        <div class="callout-title">Sin alertas para los próximos 7 días</div>
        <p>La previsión no muestra heladas, calor intenso ni lluvia fuerte con los umbrales actuales.</p>
      </div>
    `;
  }
  const items = alerts.slice(0, 5).map((alert) => `
    <li>
      <strong>${alertTitle(alert.type)}:</strong>
      ${esc(alert.message)}
      <span class="hint">· ${esc(formatDate(alert.date, { weekday: true }))}</span>
    </li>
  `).join('');
  const sensitive = sensitiveCrops(state);
  const sensitiveText = sensitive.length
    ? `<p>Cultivos sensibles de la temporada: ${sensitive.map((crop) => esc(crop.name)).join(', ')}.</p>`
    : '';
  return `
    <div class="callout warn climate-alerts">
      <div class="callout-title">Avisos de clima</div>
      <ul>${items}</ul>
      ${sensitiveText}
    </div>
  `;
}

function forecastCard(climate) {
  const forecast = Array.isArray(climate.forecast) ? climate.forecast : [];
  if (!forecast.length) {
    return `
      <section class="card">
        <div class="card-head"><div><p class="eyebrow">Previsión</p><h3>Próximos 7 días</h3></div></div>
        <p class="hint">Todavía no hay previsión descargada. Pulsa <strong>Actualizar previsión</strong> si ya has configurado una ubicación con Open-Meteo.</p>
      </section>
    `;
  }
  const rows = forecast.map((day) => `
    <tr>
      <td>${esc(forecastDateLabel(day.date))}</td>
      <td>${formatTemperature(day.tMin)}</td>
      <td>${formatTemperature(day.tMax)}</td>
      <td>${formatRain(day.precipitation)}</td>
      <td>${formatWind(day.wind)}</td>
    </tr>
  `).join('');
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Previsión</p>
          <h3>Próximos 7 días</h3>
          <p class="hint">Datos de Open-Meteo. Se guardan en el huerto para consultarlos sin conexión.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table table-compact climate-forecast">
          <thead><tr><th>Día</th><th>Mínima</th><th>Máxima</th><th>Lluvia</th><th>Viento</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function summaryCards(climate) {
  const noFrost = Boolean(climate.noFrost);
  const lastSafe = noFrost
    ? 'Clima sin heladas'
    : climate.lastFrostSafe && climate.lastFrostSafe !== climate.lastFrost
      ? `Segura: ${formatMonthDay(climate.lastFrostSafe)}`
      : 'Riesgo bajo después de esa fecha';
  const firstSafe = noFrost
    ? 'Clima sin heladas'
    : climate.firstFrostSafe && climate.firstFrostSafe !== climate.firstFrost
      ? `Segura: ${formatMonthDay(climate.firstFrostSafe)}`
      : 'Riesgo bajo hasta esa fecha';
  return `
    <div class="stat-grid climate-summary">
      ${climateStat('calendar', 'Última helada', noFrost ? 'Sin heladas' : formatMonthDay(climate.lastFrost), lastSafe)}
      ${climateStat('calendar', 'Primera helada', noFrost ? 'Sin heladas' : formatMonthDay(climate.firstFrost), firstSafe)}
      ${climateStat('sun', 'Días libres de heladas', noFrost ? '365' : String(frostFreeDays(climate) ?? '—'), noFrost ? 'Clima sin heladas' : 'Entre ambas fechas')}
      ${climateStat('mapPin', 'Ubicación', esc(shortPlaceName(climate.name)), `${esc(locationSummary(climate))} · ${esc(climate.provider === 'open-meteo' ? 'Open-Meteo' : 'Manual')}`)}
    </div>
  `;
}

function configCard(climate) {
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Configuración</p>
          <h3>Ubicación y heladas</h3>
          <p class="hint">Puedes calcular el clima con Open-Meteo o introducir las fechas a mano. El perfil se guarda en el huerto y se sincroniza si usas la nube.</p>
        </div>
      </div>
      <form class="settings-form" data-form="climate-search" autocomplete="off">
        <label class="field">
          <span>Buscar municipio con Open-Meteo</span>
          <input name="query" type="text" placeholder="La Orotava" value="">
          <small class="hint">Usa el nombre del municipio. Se elegirá el primer resultado; si añades provincia con coma, Surco usará el nombre anterior a la coma.</small>
        </label>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">${icon('search', 16)} Buscar y calcular</button>
        </div>
      </form>
      <form class="settings-form" data-form="climate-manual" autocomplete="off">
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>Nombre del lugar</span>
            <input name="name" type="text" value="${esc(climate.name)}" placeholder="Mi huerto">
          </label>
          <label class="field">
            <span>Proveedor</span>
            <input type="text" value="${climate.provider === 'open-meteo' ? 'Open-Meteo' : 'Manual'}" disabled>
          </label>
        </div>
        <label class="check-item">
          <input type="checkbox" name="noFrost" ${climate.noFrost ? 'checked' : ''}>
          <span class="check-item-body">
            <strong>Sin heladas</strong>
            <small>Marca esta opción si tu zona no tiene heladas. Se usarán las fechas de inicio y fin de temporada.</small>
          </span>
        </label>
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>Última helada (MM-DD)</span>
            <input name="lastFrost" type="text" value="${esc(climate.lastFrost)}" placeholder="03-15" pattern="[0-9]{2}-[0-9]{2}">
          </label>
          <label class="field">
            <span>Primera helada (MM-DD)</span>
            <input name="firstFrost" type="text" value="${esc(climate.firstFrost)}" placeholder="11-20" pattern="[0-9]{2}-[0-9]{2}">
          </label>
          <label class="field">
            <span>Inicio de temporada (MM-DD)</span>
            <input name="seasonStart" type="text" value="${esc(climate.seasonStart)}" placeholder="03-01" pattern="[0-9]{2}-[0-9]{2}">
          </label>
          <label class="field">
            <span>Fin de temporada (MM-DD)</span>
            <input name="seasonEnd" type="text" value="${esc(climate.seasonEnd)}" placeholder="11-30" pattern="[0-9]{2}-[0-9]{2}">
          </label>
        </div>
        <p class="hint">Las fechas se escriben como mes-día: 03-15 es el 15 de marzo. El modo manual no hace peticiones a Internet.</p>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">${icon('check', 16)} Guardar clima manual</button>
        </div>
      </form>
      <div class="data-note">
        ${icon('info', 15)}
        <p>Open-Meteo calcula las heladas con datos históricos y la previsión de 7 días. Al buscar o actualizar, la ubicación se envía a Open-Meteo. El resto del tiempo Surco funciona con los datos guardados.</p>
      </div>
    </section>
  `;
}

export function renderClimate(state) {
  const climate = normalizeClimate(state.climate);
  const configured = climateConfigured(climate);
  const updated = climate.updatedAt ? formatDateTime(climate.updatedAt) : 'Sin actualizar';
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Sistema</p>
        <h2>Clima local</h2>
        <p class="page-sub">Ajusta Surco a las heladas, la previsión y la temporada de tu zona. Las ventanas son orientativas y nunca cambian tus siembras sin avisarte.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-soft" data-action="climate-refresh">${icon('refresh', 16)} Actualizar previsión</button>
      </div>
    </section>
    <p class="hint climate-updated">Última actualización: ${esc(updated)}</p>
    ${configured ? `
      ${summaryCards(climate)}
      ${alertsCard(state, climate)}
      <div class="climate-grid">
        ${forecastCard(climate)}
        ${cropWindowsTable(state, climate)}
      </div>
    ` : `
      <div class="callout info">
        <div class="callout-title">Todavía no hay un clima configurado</div>
        <p>Busca tu municipio o escribe las fechas de helada a mano. Con eso Surco podrá mostrarte avisos y ventanas de cultivo.</p>
      </div>
    `}
    ${configCard(climate)}
  `;
}
