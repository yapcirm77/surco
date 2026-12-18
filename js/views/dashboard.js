import { familyColor } from '../constants.js';
import { forecastAlerts, normalizeClimate } from '../climate.js';
import { getBed, getCrop, getVariety, seasonSummary, taskStatus } from '../model.js';
import { addDays, cropIconContent, esc, formatDate, formatNumber, formatRelative, icon, pluralize, todayISO } from '../utils.js';

function taskMeta(state, task) {
  if (task.auto) {
    const bed = getBed(state, task.bedId);
    const relative = formatRelative(task.dueDate);
    return `${bed ? esc(bed.name) : 'Sin bancal'} · ${relative}`;
  }
  return `Tarea manual · ${formatRelative(task.dueDate)}`;
}

function statCard({ iconName, label, value, sub, tone = '' }) {
  return `
    <article class="stat-card ${tone}">
      <div class="stat-icon">${icon(iconName, 20)}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-value">${value}</div>
      <div class="stat-sub">${sub}</div>
    </article>
  `;
}

export function renderDashboard(state, ui) {
  const season = state.settings.season;
  const summary = seasonSummary(state, season);
  const today = todayISO();
  const upcomingTasks = summary.pendingTasks
    .filter((task) => task.dueDate <= addDays(today, 14))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 6);
  const upcomingHarvests = summary.plantings
    .filter((planting) => (planting.harvestEnd || planting.harvestStart) >= today)
    .sort((a, b) => String(a.harvestStart).localeCompare(String(b.harvestStart)))
    .slice(0, 5);
  const stats = [
    {
      iconName: 'layers',
      label: 'Parcelas y bancales',
      value: state.beds.length,
      sub: `${state.parcels.length} ${pluralize(state.parcels.length, 'parcela', 'parcelas')} · ${formatNumber(summary.totalBedArea, 1)} m² disponibles`,
      tone: 'tone-green',
    },
    {
      iconName: 'sprout',
      label: 'Cultivos planificados',
      value: summary.plantings.length,
      sub: `${summary.uniqueCrops} ${pluralize(summary.uniqueCrops, 'cultivo', 'cultivos')} · ${summary.uniqueVarieties} ${pluralize(summary.uniqueVarieties, 'variedad', 'variedades')}`,
      tone: 'tone-amber',
    },
    {
      iconName: 'ruler',
      label: 'Superficie planificada',
      value: `${formatNumber(summary.plannedArea, 1)} m²`,
      sub: summary.totalBedArea > 0 ? `${Math.min(100, Math.round((summary.plannedArea / summary.totalBedArea) * 100))}% de los bancales` : 'Crea bancales para empezar',
      tone: 'tone-blue',
    },
    {
      iconName: 'checkSquare',
      label: 'Tareas pendientes',
      value: summary.pendingTasks.length,
      sub: summary.overdueTasks.length > 0
        ? `${summary.overdueTasks.length} ${pluralize(summary.overdueTasks.length, 'vencida', 'vencidas')}`
        : summary.weekTasks.length > 0
          ? `${summary.weekTasks.length} esta semana`
          : 'Todo al día',
      tone: summary.overdueTasks.length > 0 ? 'tone-red' : 'tone-terra',
    },
  ];

  const onboarding = summary.plantings.length === 0 ? `
    <section class="empty-state card onboarding-card">
      <div class="empty-icon">${icon('sprout', 34)}</div>
      <h3>Aún no hay cultivos en la temporada ${season}</h3>
      <p>Empieza por crear tus parcelas y bancales. Después podrás planificar siembras, trasplantes y cosechas, y Surco generará las tareas por ti.</p>
      <div class="empty-actions">
        ${state.beds.length > 0
          ? '<button class="btn btn-primary" data-action="new-planting">Nueva siembra</button>'
          : '<a class="btn btn-primary" href="#/parcelas">Crear parcela y bancal</a>'}
        <a class="btn btn-soft" href="#/parcelas">Parcelas y bancales</a>
        <a class="btn btn-soft" href="#/catalogo">Ver catálogo</a>
      </div>
      ${state.beds.length === 0 ? '<p class="hint">Aún no tienes bancales. Créalos en <strong>Parcelas</strong> para poder plantar.</p>' : ''}
    </section>
  ` : '';

  const climate = normalizeClimate(state.climate);
  const climateAlerts = forecastAlerts(climate);
  const climateNotice = climateAlerts.length > 0 ? `
    <div class="callout warn climate-dashboard-alert">
      <div class="callout-title">Aviso de clima</div>
      <p><strong>${esc(climateAlerts[0].message)}</strong>${climateAlerts[0].type === 'frost' ? ' · Protege los cultivos sensibles.' : ''}</p>
      <a class="text-link" href="#/clima">Ver clima ${icon('arrowRight', 14)}</a>
    </div>
  ` : '';

  const tasksCard = `
    <section class="card card-list">
      <div class="card-head">
        <div>
          <p class="eyebrow">Próximos 14 días</p>
          <h3>Tareas que vienen</h3>
        </div>
        <a class="text-link" href="#/tareas">Ver todas ${icon('arrowRight', 14)}</a>
      </div>
      ${upcomingTasks.length === 0 ? `
        <div class="mini-empty">
          ${icon('checkSquare', 24)}
          <p>No hay tareas próximas.</p>
          <button class="btn btn-sm btn-soft" data-action="new-task">Añadir una tarea</button>
        </div>
      ` : `
        <ul class="task-mini-list">
          ${upcomingTasks.map((task) => {
            const status = taskStatus(task, today);
            const title = task.auto
              ? `<button class="link-btn" data-action="edit-planting" data-id="${esc(task.plantingId)}">${esc(task.title)}</button>`
              : `<span>${esc(task.title)}</span>`;
            return `
              <li class="task-mini-item ${status === 'overdue' ? 'is-overdue' : ''}">
                <button class="task-check" data-action="toggle-task" data-task-id="${esc(task.id)}" aria-label="Marcar como hecha: ${esc(task.title)}" title="Marcar como hecha"></button>
                <div class="task-mini-body">
                  <div class="task-mini-title">${title}</div>
                  <div class="task-mini-meta">${taskMeta(state, task)}</div>
                </div>
                <span class="badge ${status === 'overdue' ? 'badge-danger' : status === 'today' ? 'badge-warn' : 'badge-neutral'}">${formatRelative(task.dueDate, today)}</span>
              </li>
            `;
          }).join('')}
        </ul>
      `}
    </section>
  `;

  const harvestsCard = `
    <section class="card card-list">
      <div class="card-head">
        <div>
          <p class="eyebrow">Próximas recolecciones</p>
          <h3>Cosechas a la vista</h3>
        </div>
        <a class="text-link" href="#/plan">Ver plan ${icon('arrowRight', 14)}</a>
      </div>
      ${upcomingHarvests.length === 0 ? `
        <div class="mini-empty">
          ${icon('leaf', 24)}
          <p>No hay cosechas previstas en la temporada.</p>
        </div>
      ` : `
        <ul class="harvest-list">
          ${upcomingHarvests.map((planting) => {
            const crop = getCrop(state, planting.cropId);
            const variety = getVariety(state, planting.varietyId);
            const end = planting.harvestEnd || planting.harvestStart;
            const active = planting.harvestStart <= today && end >= today;
            const label = active
              ? `En cosecha hasta ${formatDate(end, { year: true })}`
              : `Inicio ${formatDate(planting.harvestStart, { year: true })} · ${formatRelative(planting.harvestStart, today)}`;
            return `
              <li class="harvest-item">
          <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 28)}</span>
                <div class="harvest-body">
                  <div class="harvest-name">${esc(crop?.name || 'Cultivo')}</div>
                  <div class="harvest-meta">${getBed(state, planting.bedId)?.name ? esc(getBed(state, planting.bedId).name) : 'Sin bancal'}${variety?.name ? ` · ${esc(variety.name)}` : ''}</div>
                </div>
                <span class="badge ${active ? 'badge-harvest' : 'badge-neutral'}">${active ? 'En cosecha' : formatRelative(planting.harvestStart, today)}</span>
              </li>
            `;
          }).join('')}
        </ul>
      `}
    </section>
  `;

  const familyMax = Math.max(1, ...summary.families.map((family) => family.areaM2));
  const familiesCard = `
    <section class="card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Diversidad</p>
          <h3>Familias en la temporada</h3>
        </div>
      </div>
      ${summary.families.length === 0 ? `
        <div class="mini-empty">
          ${icon('leaf', 24)}
          <p>Añade cultivos para ver la distribución por familias.</p>
        </div>
      ` : `
        <div class="family-bars">
          ${summary.families.map((family) => `
            <div class="family-bar-row">
              <div class="family-bar-label">
                <span class="family-dot" style="--fc:${familyColor(family.family)}"></span>
                <span>${esc(family.family)}</span>
                <span class="family-bar-count">${family.count} ${pluralize(family.count, 'siembra', 'siembras')}</span>
              </div>
              <div class="family-bar-track">
                <div class="family-bar-fill" style="width:${Math.max(4, Math.round((family.areaM2 / familyMax) * 100))}%; background:${familyColor(family.family)}"></div>
                <span class="family-bar-value">${formatNumber(family.areaM2, 1)} m²</span>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </section>
  `;

  const rotationCard = `
    <section class="card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Rotaciones</p>
          <h3>${summary.rotationAlerts.length > 0 ? 'Revisa estas repeticiones' : 'Rotación al día'}</h3>
        </div>
        <a class="text-link" href="#/rotaciones">Ver rotaciones ${icon('arrowRight', 14)}</a>
      </div>
      ${summary.rotationAlerts.length === 0 ? `
        <div class="rotation-ok">
          ${icon('check', 18)}
          <p>No hay familias repetidas en el mismo bancal dentro de los últimos ${state.settings.rotationYears} ${pluralize(state.settings.rotationYears, 'año', 'años')}.</p>
        </div>
      ` : `
        <ul class="alert-list">
          ${summary.rotationAlerts.slice(0, 4).map(({ planting, conflict }) => `
            <li class="alert-item">
              <span class="alert-icon">${icon('alert', 16)}</span>
              <div>
                <strong>${esc(getCrop(state, planting.cropId)?.name || 'Cultivo')}</strong>
                <p>${esc(conflict.family)} ya estuvo en ${esc(getBed(state, planting.bedId)?.name || 'este bancal')} en ${conflict.prior.season} (hace ${conflict.gapYears} ${pluralize(conflict.gapYears, 'año', 'años')}).</p>
              </div>
            </li>
          `).join('')}
        </ul>
      `}
    </section>
  `;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Resumen</p>
        <h2>Tu temporada ${season}</h2>
        <p class="page-sub">${esc(state.settings.farmName)} · un vistazo a lo que hay planificado y a lo que viene.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/informe">${icon('chart', 16)} Informe</a>
        <button class="btn btn-primary" data-action="new-planting" aria-keyshortcuts="Alt+N">${icon('plus', 16)} Nueva siembra</button>
        <button class="btn btn-soft" data-action="new-task" aria-keyshortcuts="Alt+T">${icon('plus', 16)} Nueva tarea</button>
        <button class="btn btn-soft" data-action="new-harvest">${icon('basket', 16)} Registrar cosecha</button>
      </div>
    </section>

    ${climateNotice}
    ${onboarding}

    <section class="stat-grid" aria-label="Resumen de la temporada">
      ${stats.map(statCard).join('')}
    </section>

    ${summary.plantings.length > 0 ? `
      <div class="dash-grid">
        ${tasksCard}
        ${harvestsCard}
        ${familiesCard}
        ${rotationCard}
      </div>
    ` : ''}
  `;
}
