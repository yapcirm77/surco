import { familyColor } from '../constants.js';
import { forecastAlerts, normalizeClimate } from '../climate.js';
import { t, tc } from '../i18n.js';
import { getBed, getCrop, getVariety, seasonSummary, taskStatus } from '../model.js';
import { addDays, cropIconContent, esc, formatDate, formatNumber, formatRelative, icon, todayISO } from '../utils.js';

function taskMeta(state, task) {
  if (task.auto) {
    const bed = getBed(state, task.bedId);
    const relative = formatRelative(task.dueDate);
    return `${bed ? esc(bed.name) : esc(t('common.noBed'))} · ${relative}`;
  }
  return `${t('common.manualTask')} · ${formatRelative(task.dueDate)}`;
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
      label: t('dashboard.stats.plots'),
      value: state.beds.length,
      sub: t('dashboard.stats.plotsSub', {
        parcels: tc('units.parcel', state.parcels.length),
        area: formatNumber(summary.totalBedArea, 1),
      }),
      tone: 'tone-green',
    },
    {
      iconName: 'sprout',
      label: t('dashboard.stats.crops'),
      value: summary.plantings.length,
      sub: t('dashboard.stats.cropsSub', {
        crops: tc('units.crop', summary.uniqueCrops),
        varieties: tc('units.variety', summary.uniqueVarieties),
      }),
      tone: 'tone-amber',
    },
    {
      iconName: 'ruler',
      label: t('dashboard.stats.planned'),
      value: `${formatNumber(summary.plannedArea, 1)} m²`,
      sub: summary.totalBedArea > 0
        ? t('dashboard.stats.plannedSub', { pct: Math.min(100, Math.round((summary.plannedArea / summary.totalBedArea) * 100)) })
        : t('dashboard.stats.createBeds'),
      tone: 'tone-blue',
    },
    {
      iconName: 'checkSquare',
      label: t('dashboard.stats.tasks'),
      value: summary.pendingTasks.length,
      sub: summary.overdueTasks.length > 0
        ? tc('units.overdue', summary.overdueTasks.length)
        : summary.weekTasks.length > 0
          ? t('dashboard.stats.weekTasks', { count: summary.weekTasks.length })
          : t('dashboard.stats.todo'),
      tone: summary.overdueTasks.length > 0 ? 'tone-red' : 'tone-terra',
    },
  ];

  const onboarding = summary.plantings.length === 0 ? `
    <section class="empty-state card onboarding-card">
      <div class="empty-icon">${icon('sprout', 34)}</div>
      <h3>${esc(t('dashboard.onboarding.noCrops', { season }))}</h3>
      <p>${esc(t('dashboard.onboarding.intro'))}</p>
      <div class="empty-actions">
        ${state.beds.length > 0
          ? `<button class="btn btn-primary" data-action="new-planting">${esc(t('dashboard.actions.newPlanting'))}</button>`
          : `<a class="btn btn-primary" href="#/parcelas">${esc(t('dashboard.actions.createParcels'))}</a>`}
        <a class="btn btn-soft" href="#/parcelas">${esc(t('dashboard.actions.plots'))}</a>
        <a class="btn btn-soft" href="#/catalogo">${esc(t('dashboard.actions.viewCatalog'))}</a>
      </div>
      ${state.beds.length === 0 ? `<p class="hint">${esc(t('dashboard.onboarding.noBeds'))}</p>` : ''}
    </section>
  ` : '';

  const climate = normalizeClimate(state.climate);
  const climateAlerts = forecastAlerts(climate);
  const climateNotice = climateAlerts.length > 0 ? `
    <div class="callout warn climate-dashboard-alert">
      <div class="callout-title">${esc(t('dashboard.climate.alert'))}</div>
      <p><strong>${esc(climateAlerts[0].message)}</strong>${climateAlerts[0].type === 'frost' ? ` · ${esc(t('dashboard.climate.protect'))}` : ''}</p>
      <a class="text-link" href="#/clima">${esc(t('dashboard.climate.view'))} ${icon('arrowRight', 14)}</a>
    </div>
  ` : '';

  const tasksCard = `
    <section class="card card-list">
      <div class="card-head">
        <div>
          <p class="eyebrow">${esc(t('dashboard.tasks.eyebrow'))}</p>
          <h3>${esc(t('dashboard.tasks.title'))}</h3>
        </div>
        <a class="text-link" href="#/tareas">${esc(t('dashboard.tasks.viewAll'))} ${icon('arrowRight', 14)}</a>
      </div>
      ${upcomingTasks.length === 0 ? `
        <div class="mini-empty">
          ${icon('checkSquare', 24)}
          <p>${esc(t('dashboard.tasks.empty'))}</p>
          <button class="btn btn-sm btn-soft" data-action="new-task">${esc(t('dashboard.tasks.add'))}</button>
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
                <button class="task-check" data-action="toggle-task" data-task-id="${esc(task.id)}" aria-label="${esc(t('dashboard.tasks.markDoneAria', { title: task.title }))}" title="${esc(t('dashboard.tasks.markDone'))}"></button>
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
          <p class="eyebrow">${esc(t('dashboard.harvests.eyebrow'))}</p>
          <h3>${esc(t('dashboard.harvests.title'))}</h3>
        </div>
        <a class="text-link" href="#/plan">${esc(t('dashboard.harvests.viewPlan'))} ${icon('arrowRight', 14)}</a>
      </div>
      ${upcomingHarvests.length === 0 ? `
        <div class="mini-empty">
          ${icon('leaf', 24)}
          <p>${esc(t('dashboard.harvests.empty'))}</p>
        </div>
      ` : `
        <ul class="harvest-list">
          ${upcomingHarvests.map((planting) => {
            const crop = getCrop(state, planting.cropId);
            const variety = getVariety(state, planting.varietyId);
            const end = planting.harvestEnd || planting.harvestStart;
            const active = planting.harvestStart <= today && end >= today;
            const label = active
              ? t('dashboard.harvests.until', { date: formatDate(end, { year: true }) })
              : t('dashboard.harvests.start', {
                date: formatDate(planting.harvestStart, { year: true }),
                relative: formatRelative(planting.harvestStart, today),
              });
            return `
              <li class="harvest-item">
          <span class="crop-emoji" style="--crop-color:${esc(crop?.color || '#4f8a5b')}">${cropIconContent(crop, 28)}</span>
                <div class="harvest-body">
                  <div class="harvest-name">${esc(crop?.name || t('common.crop'))}</div>
                  <div class="harvest-meta">${getBed(state, planting.bedId)?.name ? esc(getBed(state, planting.bedId).name) : esc(t('common.noBed'))}${variety?.name ? ` · ${esc(variety.name)}` : ''}</div>
                </div>
                <span class="badge ${active ? 'badge-harvest' : 'badge-neutral'}">${active ? esc(t('dashboard.harvests.active')) : formatRelative(planting.harvestStart, today)}</span>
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
          <p class="eyebrow">${esc(t('dashboard.families.eyebrow'))}</p>
          <h3>${esc(t('dashboard.families.title'))}</h3>
        </div>
      </div>
      ${summary.families.length === 0 ? `
        <div class="mini-empty">
          ${icon('leaf', 24)}
          <p>${esc(t('dashboard.families.empty'))}</p>
        </div>
      ` : `
        <div class="family-bars">
          ${summary.families.map((family) => `
            <div class="family-bar-row">
              <div class="family-bar-label">
                <span class="family-dot" style="--fc:${familyColor(family.family)}"></span>
                <span>${esc(family.family)}</span>
                <span class="family-bar-count">${tc('units.planting', family.count)}</span>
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
          <p class="eyebrow">${esc(t('dashboard.rotation.eyebrow'))}</p>
          <h3>${esc(summary.rotationAlerts.length > 0 ? t('dashboard.rotation.review') : t('dashboard.rotation.ok'))}</h3>
        </div>
        <a class="text-link" href="#/rotaciones">${esc(t('dashboard.rotation.view'))} ${icon('arrowRight', 14)}</a>
      </div>
      ${summary.rotationAlerts.length === 0 ? `
        <div class="rotation-ok">
          ${icon('check', 18)}
          <p>${esc(t('dashboard.rotation.noRepeat', { years: tc('units.year', state.settings.rotationYears) }))}</p>
        </div>
      ` : `
        <ul class="alert-list">
          ${summary.rotationAlerts.slice(0, 4).map(({ planting, conflict }) => `
            <li class="alert-item">
              <span class="alert-icon">${icon('alert', 16)}</span>
              <div>
                <strong>${esc(getCrop(state, planting.cropId)?.name || t('common.crop'))}</strong>
                <p>${t('dashboard.rotation.alert', {
                  family: esc(conflict.family),
                  bed: getBed(state, planting.bedId)?.name ? esc(getBed(state, planting.bedId).name) : esc(t('dashboard.rotation.thisBed')),
                  crop: esc(conflict.priorCrop?.name || t('common.crop')),
                  date: esc(formatDate(conflict.priorDate, { year: true })),
                })}</p>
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
        <p class="eyebrow">${esc(t('dashboard.page.eyebrow'))}</p>
        <h2>${esc(t('dashboard.page.title', { season }))}</h2>
        <p class="page-sub">${esc(t('dashboard.page.subtitle', { farm: state.settings.farmName }))}</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-soft" href="#/informe">${icon('chart', 16)} ${esc(t('dashboard.actions.report'))}</a>
        <button class="btn btn-primary" data-action="new-planting" aria-keyshortcuts="Alt+N">${icon('plus', 16)} ${esc(t('dashboard.actions.newPlanting'))}</button>
        <button class="btn btn-soft" data-action="new-task" aria-keyshortcuts="Alt+T">${icon('plus', 16)} ${esc(t('dashboard.actions.newTask'))}</button>
        <button class="btn btn-soft" data-action="new-harvest">${icon('basket', 16)} ${esc(t('dashboard.actions.newHarvest'))}</button>
      </div>
    </section>

    ${climateNotice}
    ${onboarding}

    <section class="stat-grid" aria-label="${esc(t('dashboard.page.summaryAria'))}">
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
