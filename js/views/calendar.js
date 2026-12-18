import { WEEKDAYS_SHORT } from '../constants.js';
import { climateConfigured, forecastAlerts, formatMonthDay, normalizeClimate } from '../climate.js';
import { eventsBetween, getBed, getCrop, harvestsOnDate } from '../model.js';
import {
  addDays,
  cropIconContent,
  diffDays,
  esc,
  formatMonthYear,
  icon,
  isoFromDate,
  monthBounds,
  parseISO,
  startOfWeekISO,
  todayISO,
  weekdayIndexMondayFirst,
} from '../utils.js';

function matchesType(event, typeFilter) {
  if (typeFilter === 'all') return true;
  if (typeFilter === 'siembra') return event.type === 'siembra' || event.type === 'semillero';
  return event.type === typeFilter;
}

function matchesParcel(state, event, parcelId) {
  if (parcelId === 'all') return true;
  const bed = event.bedId ? getBed(state, event.bedId) : null;
  return Boolean(bed && bed.parcelId === parcelId);
}

function eventLabel(event) {
  if (event.type === 'tarea') return event.title || 'Tarea';
  return `${event.label} · ${event.cropName || 'Cultivo'}`;
}

function renderDayCell(state, date, monthKey, eventsByDate, harvestsByDate, today, frostForecastDates) {
  const dateObj = parseISO(date);
  const inMonth = date.slice(0, 7) === monthKey;
  const isToday = date === today;
  const forecastFrost = frostForecastDates.has(date);
  const events = eventsByDate.get(date) || [];
  const harvests = harvestsByDate.get(date) || [];
  return `
    <button type="button" class="cal-day ${inMonth ? '' : 'is-other'} ${isToday ? 'is-today' : ''} ${forecastFrost ? 'is-frost-forecast' : ''}" data-action="open-day" data-date="${date}" aria-label="${esc(formatMonthYear(date.slice(0, 7)))} ${dateObj.getDate()}, ${events.length} ${events.length === 1 ? 'evento' : 'eventos'}${forecastFrost ? ', riesgo de helada' : ''}">
      <span class="cal-day-head">
        <span class="cal-day-num">${dateObj.getDate()}</span>
        ${forecastFrost ? '<span class="cal-frost" title="Riesgo de helada">❄</span>' : ''}
        ${isToday ? '<span class="cal-today">Hoy</span>' : ''}
      </span>
      <span class="cal-events">
        ${events.slice(0, 3).map((event) => `
          <span class="cal-event type-${event.type} ${event.done ? 'is-done' : ''}" title="${esc(eventLabel(event))}">
            ${event.cropIcon ? `<span class="cal-event-icon">${cropIconContent({ icon: event.cropIcon, iconFile: event.cropIconFile }, 16)}</span>` : icon(event.type === 'tarea' ? 'checkSquare' : 'leaf', 12)}
            <span class="cal-event-text">${esc(eventLabel(event))}</span>
          </span>
        `).join('')}
        ${events.length > 3 ? `<span class="cal-more">+${events.length - 3} más</span>` : ''}
      </span>
      <span class="cal-harvests" aria-hidden="true">
        ${harvests.slice(0, 3).map((harvest) => `<span class="cal-harvest-strip" style="background:${esc(harvest.color)}" title="En cosecha: ${esc(harvest.name)}"></span>`).join('')}
        ${harvests.length > 3 ? '<span class="cal-harvest-more">+' + (harvests.length - 3) + '</span>' : ''}
      </span>
    </button>
  `;
}

export function renderCalendar(state, ui) {
  const monthKey = ui.calendar.month;
  const parcelId = ui.calendar.parcelId || 'all';
  const typeFilter = ui.calendar.type || 'all';
  const today = todayISO();
  const { start, end } = monthBounds(monthKey);
  const gridStart = startOfWeekISO(start);
  const trailingDays = 6 - weekdayIndexMondayFirst(end);
  const gridEnd = addDays(end, trailingDays);
  const dayCount = diffDays(gridStart, gridEnd) + 1;

  const events = eventsBetween(state, gridStart, gridEnd)
    .filter((event) => matchesType(event, typeFilter))
    .filter((event) => matchesParcel(state, event, parcelId));
  const eventsByDate = new Map();
  for (const event of events) {
    if (!eventsByDate.has(event.date)) eventsByDate.set(event.date, []);
    eventsByDate.get(event.date).push(event);
  }

  const harvestsByDate = new Map();
  if (typeFilter === 'all' || typeFilter === 'cosecha') {
    for (let offset = 0; offset < dayCount; offset += 1) {
      const date = addDays(gridStart, offset);
      const harvests = harvestsOnDate(state, date)
        .filter((planting) => {
          if (parcelId === 'all') return true;
          const bed = getBed(state, planting.bedId);
          return Boolean(bed && bed.parcelId === parcelId);
        })
        .map((planting) => {
          const crop = getCrop(state, planting.cropId);
          return { color: crop?.color || '#4f8a5b', name: crop?.name || 'Cultivo' };
        });
      if (harvests.length) harvestsByDate.set(date, harvests);
    }
  }

  const days = [];
  const climate = normalizeClimate(state.climate);
  const frostForecastDates = new Set(
    (climate.forecast || [])
      .filter((day) => day.tMin != null && day.tMin <= 2)
      .map((day) => day.date),
  );
  for (let offset = 0; offset < dayCount; offset += 1) {
    const date = addDays(gridStart, offset);
    days.push(renderDayCell(state, date, monthKey, eventsByDate, harvestsByDate, today, frostForecastDates));
  }
  const climateAlerts = forecastAlerts(climate);

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Tiempo</p>
        <h2>Calendario</h2>
        <p class="page-sub">Siembras, trasplantes, plantaciones, cosechas y tareas del mes. Pulsa un día para ver el detalle.</p>
      </div>
    </section>

    ${climateConfigured(climate) ? `
      <div class="callout info calendar-climate">
        <div class="callout-title">Clima local</div>
        <p>
          Última helada: ${esc(climate.noFrost ? 'sin heladas' : formatMonthDay(climate.lastFrost))}
          · Primera helada: ${esc(climate.noFrost ? 'sin heladas' : formatMonthDay(climate.firstFrost))}
          ${climateAlerts.length > 0 ? `· <strong>${esc(climateAlerts[0].message)}</strong>` : ''}
        </p>
        <a class="text-link" href="#/clima">Ver clima ${icon('arrowRight', 14)}</a>
      </div>
    ` : ''}

    <div class="toolbar toolbar-calendar">
      <div class="month-nav">
        <button class="icon-btn" data-action="calendar-prev" aria-label="Mes anterior">${icon('chevronLeft', 18)}</button>
        <strong class="month-label">${esc(formatMonthYear(monthKey))}</strong>
        <button class="icon-btn" data-action="calendar-next" aria-label="Mes siguiente">${icon('chevronRight', 18)}</button>
        <button class="btn btn-sm btn-soft" data-action="calendar-today">Hoy</button>
      </div>
      <label class="select-box">
        <span class="sr-only">Filtrar por parcela</span>
        <select data-filter="calendar-parcel" aria-label="Filtrar por parcela">
          <option value="all">Todas las parcelas</option>
          ${state.parcels.map((parcel) => `<option value="${esc(parcel.id)}" ${parcel.id === parcelId ? 'selected' : ''}>${esc(parcel.name)}</option>`).join('')}
        </select>
      </label>
      <label class="select-box">
        <span class="sr-only">Filtrar por tipo</span>
        <select data-filter="calendar-type" aria-label="Filtrar por tipo de evento">
          <option value="all" ${typeFilter === 'all' ? 'selected' : ''}>Todo</option>
          <option value="siembra" ${typeFilter === 'siembra' ? 'selected' : ''}>Siembras</option>
          <option value="trasplante" ${typeFilter === 'trasplante' ? 'selected' : ''}>Trasplantes</option>
          <option value="plantacion" ${typeFilter === 'plantacion' ? 'selected' : ''}>Plantaciones</option>
          <option value="cosecha" ${typeFilter === 'cosecha' ? 'selected' : ''}>Cosechas</option>
          <option value="tarea" ${typeFilter === 'tarea' ? 'selected' : ''}>Tareas</option>
        </select>
      </label>
    </div>

    <div class="calendar-card card">
      <div class="cal-weekdays">
        ${WEEKDAYS_SHORT.map((day) => `<span>${day}</span>`).join('')}
      </div>
      <div class="cal-grid">
        ${days.join('')}
      </div>
    </div>

    <div class="calendar-legend">
      <span><i class="legend-dot type-semillero"></i> Semillero</span>
      <span><i class="legend-dot type-siembra"></i> Siembra</span>
      <span><i class="legend-dot type-trasplante"></i> Trasplante</span>
      <span><i class="legend-dot type-plantacion"></i> Plantación</span>
      <span><i class="legend-dot type-cosecha"></i> Cosecha</span>
      <span><i class="legend-dot type-tarea"></i> Tarea</span>
    </div>
  `;
}
