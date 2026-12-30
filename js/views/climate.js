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
import { t } from '../i18n.js';
import { esc, formatDate, formatDateTime, icon, isoFromDate } from '../utils.js';

function formatTemperature(value) {
  if (value == null) return '—';
  return `${Math.round(Number(value))} °C`;
}

function formatRain(value) {
  if (value == null) return '—';
  return `${Number(value).toFixed(1)} mm`;
}

function formatEt0(value) {
  if (value == null) return '—';
  return Number(value).toFixed(1);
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
  return t(`climate.alert.${['frost', 'heat', 'rain'].includes(type) ? type : 'rain'}`);
}

function sensitivityLabel(value) {
  return t(`climate.sensitivity.${['high', 'low'].includes(value) ? value : 'medium'}`);
}

function locationSummary(climate) {
  const parts = [];
  if (climate.latitude != null && climate.longitude != null) {
    parts.push(`${Number(climate.latitude).toFixed(2)}, ${Number(climate.longitude).toFixed(2)}`);
  }
  if (climate.altitude != null) parts.push(`${Math.round(Number(climate.altitude))} m`);
  return parts.join(' · ') || t('climate.location.noCoords');
}

function shortPlaceName(name) {
  return String(name || '').split(',')[0].trim() || t('climate.location.noName');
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
        <div class="card-head"><div><p class="eyebrow">${esc(t('climate.windows.eyebrow'))}</p><h3>${esc(t('climate.windows.title'))}</h3></div></div>
        <p class="hint">${esc(t('climate.windows.empty', { season }))}</p>
      </section>
    `;
  }
  const rows = crops.map((crop) => {
    const windows = cropClimateWindows(crop, climate, season);
    if (!windows) return '';
    return `
      <tr>
        <td><strong>${esc(crop.name)}</strong><br><span class="table-sub">${esc(sensitivityLabel(windows.sensitivity))}${esc(t('climate.sensitivity.suffix'))}</span></td>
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
          <p class="eyebrow">${esc(t('climate.windows.eyebrowOrientation'))}</p>
          <h3>${esc(t('climate.windows.title'))}</h3>
          <p class="hint">${esc(t('climate.windows.hint', { season }))}</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table table-compact climate-windows">
          <thead>
            <tr>
              <th>${esc(t('climate.windows.crop'))}</th>
              <th>${esc(t('climate.windows.nursery'))}</th>
              <th>${esc(t('climate.windows.transplant'))}</th>
              <th>${esc(t('climate.windows.direct'))}</th>
              <th>${esc(t('climate.windows.autumn'))}</th>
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
        <div class="callout-title">${esc(t('climate.alerts.noneTitle'))}</div>
        <p>${esc(t('climate.alerts.noneText'))}</p>
      </div>
    `;
  }
  const items = alerts.slice(0, 5).map((alert) => `
    <li>
      <strong>${esc(alertTitle(alert.type))}:</strong>
      ${esc(alert.message)}
      <span class="hint">· ${esc(formatDate(alert.date, { weekday: true }))}</span>
    </li>
  `).join('');
  const sensitive = sensitiveCrops(state);
  const sensitiveText = sensitive.length
    ? `<p>${esc(t('climate.alerts.sensitive', { crops: sensitive.map((crop) => crop.name).join(', ') }))}</p>`
    : '';
  return `
    <div class="callout warn climate-alerts">
      <div class="callout-title">${esc(t('climate.alerts.title'))}</div>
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
        <div class="card-head"><div><p class="eyebrow">${esc(t('climate.forecast.eyebrow'))}</p><h3>${esc(t('climate.forecast.title'))}</h3></div></div>
        <p class="hint">${esc(t('climate.forecast.noData'))}</p>
      </section>
    `;
  }
  const rows = forecast.map((day) => `
    <tr>
      <td>${esc(forecastDateLabel(day.date))}</td>
      <td>${formatTemperature(day.tMin)}</td>
      <td>${formatTemperature(day.tMax)}</td>
      <td>${formatRain(day.precipitation)}</td>
      <td>${formatEt0(day.et0)}</td>
      <td>${formatWind(day.wind)}</td>
    </tr>
  `).join('');
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('climate.forecast.eyebrow'))}</p>
          <h3>${esc(t('climate.forecast.title'))}</h3>
          <p class="hint">${esc(t('climate.forecast.note'))}</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table table-compact climate-forecast">
          <thead><tr><th>${esc(t('climate.forecast.day'))}</th><th>${esc(t('climate.forecast.min'))}</th><th>${esc(t('climate.forecast.max'))}</th><th>${esc(t('climate.forecast.rain'))}</th><th>${esc(t('climate.forecast.et0'))}</th><th>${esc(t('climate.forecast.wind'))}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function summaryCards(climate) {
  const noFrost = Boolean(climate.noFrost);
  const lastSafe = noFrost
    ? t('climate.noFrost')
    : climate.lastFrostSafe && climate.lastFrostSafe !== climate.lastFrost
      ? t('climate.safe', { date: formatMonthDay(climate.lastFrostSafe) })
      : t('climate.lowRiskAfter');
  const firstSafe = noFrost
    ? t('climate.noFrost')
    : climate.firstFrostSafe && climate.firstFrostSafe !== climate.firstFrost
      ? t('climate.safe', { date: formatMonthDay(climate.firstFrostSafe) })
      : t('climate.lowRiskBefore');
  return `
    <div class="stat-grid climate-summary">
      ${climateStat('calendar', esc(t('climate.stat.lastFrost')), noFrost ? esc(t('climate.noFrostShort')) : formatMonthDay(climate.lastFrost), esc(lastSafe))}
      ${climateStat('calendar', esc(t('climate.stat.firstFrost')), noFrost ? esc(t('climate.noFrostShort')) : formatMonthDay(climate.firstFrost), esc(firstSafe))}
      ${climateStat('sun', esc(t('climate.stat.frostFreeDays')), noFrost ? '365' : String(frostFreeDays(climate) ?? '—'), noFrost ? esc(t('climate.noFrost')) : esc(t('climate.betweenDates')))}
      ${climateStat('mapPin', esc(t('climate.stat.location')), esc(shortPlaceName(climate.name)), `${esc(locationSummary(climate))} · ${esc(climate.provider === 'open-meteo' ? 'Open-Meteo' : t('climate.manual'))}`)}
    </div>
  `;
}

function configCard(climate) {
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('climate.config.eyebrow'))}</p>
          <h3>${esc(t('climate.config.title'))}</h3>
          <p class="hint">${esc(t('climate.config.hint'))}</p>
        </div>
      </div>
      <form class="settings-form" data-form="climate-search" autocomplete="off">
        <label class="field">
          <span>${esc(t('climate.config.search'))}</span>
          <input name="query" type="text" placeholder="La Orotava" value="">
          <small class="hint">${esc(t('climate.config.searchHint'))}</small>
        </label>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">${icon('search', 16)} ${esc(t('climate.config.searchButton'))}</button>
        </div>
      </form>
      <form class="settings-form" data-form="climate-manual" autocomplete="off">
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>${esc(t('climate.config.placeName'))}</span>
            <input name="name" type="text" value="${esc(climate.name)}" placeholder="${esc(t('climate.config.placePlaceholder'))}">
          </label>
          <label class="field">
            <span>${esc(t('climate.config.provider'))}</span>
            <input type="text" value="${climate.provider === 'open-meteo' ? 'Open-Meteo' : esc(t('climate.manual'))}" disabled>
          </label>
        </div>
        <label class="check-item">
          <input type="checkbox" name="noFrost" ${climate.noFrost ? 'checked' : ''}>
          <span class="check-item-body">
            <strong>${esc(t('climate.config.noFrost'))}</strong>
            <small>${esc(t('climate.config.noFrostHint'))}</small>
          </span>
        </label>
        <div class="form-grid form-grid-2">
          <label class="field">
            <span>${esc(t('climate.config.lastFrost'))}</span>
            <input name="lastFrost" type="text" value="${esc(climate.lastFrost)}" placeholder="03-15" pattern="[0-9]{2}-[0-9]{2}">
          </label>
          <label class="field">
            <span>${esc(t('climate.config.firstFrost'))}</span>
            <input name="firstFrost" type="text" value="${esc(climate.firstFrost)}" placeholder="11-20" pattern="[0-9]{2}-[0-9]{2}">
          </label>
          <label class="field">
            <span>${esc(t('climate.config.seasonStart'))}</span>
            <input name="seasonStart" type="text" value="${esc(climate.seasonStart)}" placeholder="03-01" pattern="[0-9]{2}-[0-9]{2}">
          </label>
          <label class="field">
            <span>${esc(t('climate.config.seasonEnd'))}</span>
            <input name="seasonEnd" type="text" value="${esc(climate.seasonEnd)}" placeholder="11-30" pattern="[0-9]{2}-[0-9]{2}">
          </label>
        </div>
        <p class="hint">${esc(t('climate.config.dateHint'))}</p>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">${icon('check', 16)} ${esc(t('climate.config.save'))}</button>
        </div>
      </form>
      <div class="data-note">
        ${icon('info', 15)}
        <p>${esc(t('climate.config.openMeteoNote'))}</p>
      </div>
    </section>
  `;
}

export function renderClimate(state) {
  const climate = normalizeClimate(state.climate);
  const configured = climateConfigured(climate);
  const updated = climate.updatedAt ? formatDateTime(climate.updatedAt) : t('climate.updatedNever');
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('climate.eyebrow'))}</p>
        <h2>${esc(t('climate.title'))}</h2>
        <p class="page-sub">${esc(t('climate.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-soft" data-action="climate-refresh">${icon('refresh', 16)} ${esc(t('climate.refresh'))}</button>
      </div>
    </section>
    <p class="hint climate-updated">${esc(t('climate.updated', { date: updated }))}</p>
    ${configured ? `
      ${summaryCards(climate)}
      ${alertsCard(state, climate)}
      <div class="climate-grid">
        ${forecastCard(climate)}
        ${cropWindowsTable(state, climate)}
      </div>
    ` : `
      <div class="callout info">
        <div class="callout-title">${esc(t('climate.noConfig.title'))}</div>
        <p>${esc(t('climate.noConfig.text'))}</p>
      </div>
    `}
    ${configCard(climate)}
  `;
}
