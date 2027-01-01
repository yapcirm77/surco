import { bedHydraulicSummary, bedWaterEstimate, bedWaterSchedule, compareParcelMapPosition, parcelWaterSummary } from '../model.js';
import { t, tc, tn } from '../i18n.js';
import { esc, formatDate, formatMinutes, formatNumber, icon, todayISO } from '../utils.js';

export const DRIP_COLORS = ['#16899b', '#c27b28', '#658a3f', '#775a9e', '#a84f77'];

function spacingText(spacingCm) {
  return `${formatNumber(spacingCm, Number(spacingCm) % 1 ? 2 : 0)} cm`;
}

function flowText(flowLh, digits = 2) {
  return flowLh == null ? '—' : `${formatNumber(flowLh, Number(flowLh) % 1 ? digits : 0)} L/h`;
}

function spacingColor(summary, spacingCm) {
  const index = summary.groups.findIndex((group) => group.spacingCm === spacingCm);
  return DRIP_COLORS[(index < 0 ? 0 : index) % DRIP_COLORS.length];
}

export function irrigationTabsHtml(active = 'records') {
  return `
    <div class="irrigation-tabs">
      <div class="segmented" role="group" aria-label="${esc(t('irrigation.tabs.aria'))}">
        <button type="button" class="seg-btn ${active === 'records' ? 'is-active' : ''}" data-action="set-irrigation-tab" data-tab="records" aria-pressed="${active === 'records'}">${icon('calendar', 16)} ${esc(t('irrigation.tabs.records'))}</button>
        <button type="button" class="seg-btn ${active === 'design' ? 'is-active' : ''}" data-action="set-irrigation-tab" data-tab="design" aria-pressed="${active === 'design'}">${icon('water', 16)} ${esc(t('irrigation.tabs.design'))}</button>
      </div>
    </div>
  `;
}

export function dripBedGraphicHtml(bed, summary = bedHydraulicSummary(bed)) {
  const bedName = bed?.name || t('map.bedFallback');
  if (!summary.configured) {
    return `<div class="drip-bed-empty">${icon('water', 24)}<span>${esc(t('hydraulic.noDesign'))}</span></div>`;
  }
  const widthM = Math.max(0.1, Number(bed.widthM) || 1.2);
  const lengthM = Math.max(0.1, Number(bed.lengthM) || 0);
  const viewWidth = 940;
  const boxX = 20;
  const boxWidth = 770;
  const padY = 14;
  const innerHeight = Math.max(76, Math.min(280, Math.round(boxWidth * widthM / lengthM)));
  const height = innerHeight + padY * 2;
  const boxY = padY;
  const labels = [];
  const marks = [];

  summary.lines.forEach((line, index) => {
    const color = spacingColor(summary, line.spacingCm);
    const y = summary.lineCount === 1
      ? boxY + innerHeight / 2
      : boxY + 18 + ((innerHeight - 36) * index / (summary.lineCount - 1));
    const gapPx = boxWidth * line.spacingCm / (lengthM * 100);
    let dots = '';
    if (line.emitters > 0) {
      if (line.emitters <= 120 && gapPx >= 7) {
        dots = Array.from({ length: line.emitters }, (_, emitterIndex) => {
          const x = boxX + (emitterIndex + 1) * gapPx;
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${line.emitters > 60 ? 2.1 : 2.6}" fill="${color}"/>`;
        }).join('');
      } else {
        dots = `<line class="drip-pattern-dots" x1="${boxX}" y1="${y.toFixed(1)}" x2="${boxX + boxWidth}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 ${Math.max(2, gapPx - 1).toFixed(2)}"/>`;
      }
    }
    marks.push(`<g class="drip-line" style="--drip-color:${color}">
      <title>${esc(`${t('hydraulic.line')} ${line.index} · ${t('hydraulic.spacing')} ${spacingText(line.spacingCm)} · ${line.flowLh == null ? t('hydraulic.flowUnknown') : `${t('hydraulic.flowPerEmitter')} ${flowText(line.flowLh)}`} · ${tc('units.emitter', line.emitters)}`)}</title>
      <line x1="${boxX}" y1="${y.toFixed(1)}" x2="${boxX + boxWidth}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>
      ${dots}
    </g>`);
    labels.push(`<text x="${boxX + boxWidth + 15}" y="${(y + 5).toFixed(1)}" fill="${color}" font-size="18" font-weight="750">${esc(spacingText(line.spacingCm))}</text>`);
  });

  return `<svg class="drip-bed-graphic" viewBox="0 0 ${viewWidth} ${height}" role="img" aria-label="${esc(t('hydraulic.graphicAria', { name: bedName, lines: summary.lineCount, emitters: summary.totalEmitters }))}">
    <rect x="${boxX}" y="${boxY}" width="${boxWidth}" height="${innerHeight}" rx="16" fill="#f3ecdd" stroke="#cfc3a9" stroke-width="2"/>
    ${marks.join('')}
    ${labels.join('')}
  </svg>`;
}

export function hydraulicLegendHtml(summary) {
  if (!summary.configured) return '';
  return `<div class="drip-legend" aria-label="${esc(t('hydraulic.legendAria'))}">
    ${summary.groups.map((group) => `<span class="drip-legend-item" style="--drip-color:${spacingColor(summary, group.spacingCm)}"><i aria-hidden="true"></i>${esc(t('hydraulic.legendSpacing', { spacing: spacingText(group.spacingCm) }))} · ${esc(tc('units.dripline', group.count))}</span>`).join('')}
  </div>`;
}

function hydraulicBedMeta(summary) {
  const flow = summary.flowKnownCount > 0
    ? `<span>${flowText(summary.totalFlowLh, 1)}${summary.allFlowsKnown ? '' : ` · ${t('hydraulic.knownLines', { known: summary.flowKnownCount, total: summary.lineCount })}`}</span>`
    : `<span>${esc(t('hydraulic.flowUnknown'))}</span>`;
  return `<div class="hydraulic-bed-meta">
    <span>${icon('layers', 14)} ${esc(tc('units.dripline', summary.lineCount))}</span>
    <span>${icon('water', 14)} ${esc(tc('units.emitter', summary.totalEmitters))}</span>
    ${flow}
  </div>`;
}

function hydraulicLineDetails(summary) {
  if (!summary.configured) return '';
  return `<details class="hydraulic-lines-details">
    <summary>${esc(t('hydraulic.viewLines', { count: summary.lineCount }))}</summary>
    <div class="table-wrap">
      <table class="table hydraulic-lines-table">
        <thead><tr>
          <th>${esc(t('hydraulic.line'))}</th>
          <th>${esc(t('hydraulic.spacing'))}</th>
          <th>${esc(t('hydraulic.flowPerEmitter'))}</th>
          <th>${esc(t('hydraulic.emitters'))}</th>
          <th>${esc(t('hydraulic.lineFlow'))}</th>
        </tr></thead>
        <tbody>
          ${summary.lines.map((line) => `<tr>
            <td><span class="drip-line-number" style="--drip-color:${spacingColor(summary, line.spacingCm)}">${line.index}</span></td>
            <td>${esc(spacingText(line.spacingCm))}</td>
            <td>${flowText(line.flowLh)}</td>
            <td>${line.emitters}</td>
            <td>${flowText(line.flowPerLine, 1)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </details>`;
}

function waterNeedHtml(state, bed) {
  const estimate = bedWaterEstimate(state, bed.id);
  if (!estimate) return '';
  if (!estimate.hasActiveCrops) {
    if (!estimate.configured) return '';
    return `<section class="water-need water-need-empty">
      ${icon('water', 16)}
      <span>${esc(t('irrigation.need.noActive'))}</span>
    </section>`;
  }

  const warnings = [];
  if (estimate.missingLines) warnings.push(t('irrigation.need.missingLines'));
  if (!estimate.configured) warnings.push(t('irrigation.need.noDesign'));
  else if (!estimate.allFlowsKnown) warnings.push(t('irrigation.need.missingFlow'));
  if (!estimate.hasData) warnings.push(t('irrigation.need.noData'));
  else if (estimate.incompleteCrops > 0) warnings.push(t('irrigation.need.missingProfiles'));
  if (estimate.weather?.et0 != null && estimate.usesManual) warnings.push(t('irrigation.need.weatherPartial'));
  if (estimate.usesEt0 && estimate.weather?.precipitationMm == null) warnings.push(t('irrigation.need.rainMissing'));

  const rows = estimate.crops.map((crop) => {
    const area = crop.areaM2 > 0 ? `${formatNumber(crop.areaM2, 1)} m²` : '—';
    const need = crop.hasData ? `${formatNumber(crop.needMmDay, 1)} ${t('irrigation.need.unitNeed')}` : t('irrigation.need.unknown');
    const liters = crop.hasData ? `${formatNumber(crop.litersDay, 1)} ${t('irrigation.need.unitLiters')}` : '—';
    const method = crop.source === 'et0' && crop.kc != null
      ? t('irrigation.need.kc', { kc: formatNumber(crop.kc, 2) })
      : crop.source === 'et0' && crop.kcVariable && crop.kcMin != null && crop.kcMax != null
        ? t('irrigation.need.kcVariable', {
          min: formatNumber(crop.kcMin, 2),
          max: formatNumber(crop.kcMax, 2),
        })
      : crop.source === 'manual'
        ? t('irrigation.need.manualBadge')
        : '';
    return `<tr>
      <td>
        <button type="button" class="link-btn water-need-crop" data-action="edit-crop" data-id="${esc(crop.cropId)}" title="${esc(t('irrigation.need.editCrop'))}" aria-label="${esc(t('irrigation.need.editCropAria', { crop: crop.cropName }))}">
          ${esc(crop.cropName)} ${icon('edit', 12)}
        </button>
        ${method ? `<small class="water-need-crop-meta">${esc(method)}</small>` : ''}
      </td>
      <td>${esc(area)}</td>
      <td>${esc(need)}</td>
      <td>${esc(liters)}</td>
    </tr>`;
  }).join('');

  const meta = t('irrigation.need.meta', {
    flow: estimate.configured ? `${formatNumber(estimate.flowLh, 1)} L/h` : '—',
    efficiency: formatNumber(estimate.efficiency * 100, 0),
    factor: formatNumber(estimate.localFactor * 100, 0),
  });
  const planted = estimate.areaResolved
    ? t('irrigation.need.plantedMeta', {
      planted: formatNumber(estimate.plantedArea, 1),
      total: formatNumber(estimate.bedArea, 1),
    })
    : '';
  const weather = estimate.weather;
  const weatherMeta = weather?.et0 != null
    ? weather.precipitationMm != null
      ? t('irrigation.need.weatherMeta', {
        et0: formatNumber(weather.et0, 1),
        rain: formatNumber(weather.precipitationMm, 1),
        effective: formatNumber(weather.effectiveRainMm ?? 0, 1),
        factor: formatNumber(estimate.rainFactor * 100, 0),
      })
      : t('irrigation.need.weatherMetaNoRain', { et0: formatNumber(weather.et0, 1) })
    : t('irrigation.need.weatherMissing');

  return `<section class="water-need">
    <header class="water-need-head">
      <div>
        <strong class="water-need-title">${icon('water', 15)} ${esc(t('irrigation.need.title'))}</strong>
        <p class="water-need-sub">${esc(t('irrigation.need.subtitle', { date: formatDate(todayISO(), { year: true }) }))}</p>
      </div>
    </header>
    <p class="water-need-meta">${esc(`${meta}${planted ? ` · ${planted}` : ''}`)}</p>
    <p class="water-need-meta water-need-weather">${esc(weatherMeta)}</p>
    ${warnings.map((warning) => `<p class="water-need-warning">${esc(warning)}</p>`).join('')}
    ${estimate.areaResolved ? `<div class="table-wrap">
      <table class="table water-need-table">
        <thead><tr>
          <th>${esc(t('irrigation.need.crop'))}</th>
          <th>${esc(t('irrigation.need.area'))}</th>
          <th>${esc(t('irrigation.need.need'))}</th>
          <th>${esc(t('irrigation.need.liters'))}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>` : ''}
    ${estimate.hasData ? `<div class="water-need-summary">
      <div class="water-need-result">
        <span>${esc(t('irrigation.need.total'))}</span>
        <strong>${formatNumber(estimate.totalLitersDay, 1)} ${esc(t('irrigation.need.unitLiters'))}</strong>
      </div>
      ${estimate.canComputeTime ? `<div class="water-need-result">
        <span>${esc(estimate.hasMixedCrops ? t('irrigation.need.jointTime') : t('irrigation.need.dailyTime'))}</span>
        <strong>${formatMinutes(estimate.maxMinutesDay)}</strong>
        ${estimate.maxCropName ? `<small>${esc(t('irrigation.need.toCover', { crop: estimate.maxCropName }))}</small>` : ''}
      </div>` : ''}
      ${estimate.hasMixedCrops && estimate.canComputeTime ? `<div class="water-need-result water-need-result-secondary">
        <span>${esc(t('irrigation.need.averageTime'))}</span>
        <strong>${formatMinutes(estimate.averageMinutesDay)}</strong>
      </div>` : ''}
    </div>` : ''}
    ${estimate.hasMixedCrops ? `<p class="water-need-note">${esc(t('irrigation.need.mixedNote'))}</p>` : ''}
    ${estimate.hasFreeArea ? `<p class="water-need-note">${esc(t('irrigation.need.freeArea'))}</p>` : ''}
    <details class="water-need-details">
      <summary>${esc(t('irrigation.need.howTitle'))}</summary>
      <p>${esc(t('irrigation.need.howNeed'))}</p>
      <p>${esc(t('irrigation.need.howWeather'))}</p>
      <p>${esc(t('irrigation.need.howTime'))}</p>
      <p>${esc(t('irrigation.need.howMixed'))}</p>
      <p>${esc(t('irrigation.need.howEdit'))}</p>
      <p>${esc(t('irrigation.need.howLimits'))}</p>
    </details>
  </section>`;
}

function waterScheduleHtml(state, bed) {
  const schedule = bedWaterSchedule(state, bed.id);
  if (!schedule) return '';
  if (!schedule.available) {
    if (schedule.reason === 'no-recent-weather') {
      return `<section class="water-need-empty water-balance">
        ${icon('calendar', 16)}
        <span>${esc(t('irrigation.schedule.warningNoRecent'))}</span>
      </section>`;
    }
    return '';
  }
  const nextLabel = schedule.dueNow
    ? t('irrigation.schedule.today')
    : schedule.nextIrrigationDate
      ? formatDate(schedule.nextIrrigationDate, { weekday: true, year: true })
      : schedule.rainCovers
        ? t('irrigation.schedule.noNeed')
        : t('irrigation.schedule.noDate');
  const frequency = schedule.intervalDays != null
    ? tn('irrigation.schedule.every', schedule.intervalDays)
    : t('irrigation.schedule.frequencyUnknown');
  const dose = schedule.doseMm != null
    ? t('irrigation.schedule.doseValue', {
      mm: formatNumber(schedule.doseMm, 1),
      liters: schedule.doseLiters != null ? formatNumber(schedule.doseLiters, 0) : '—',
    })
    : '—';
  const time = schedule.canComputeTime ? formatMinutes(schedule.doseMinutes) : '—';
  const meta = t('irrigation.schedule.meta', {
    soil: t(`irrigation.soil.${schedule.soilTexture}`),
    roots: formatNumber(schedule.rootDepthCm, 0),
    depletion: formatNumber(schedule.depletionPct, 0),
    total: formatNumber(schedule.totalAvailableMm, 1),
    usable: formatNumber(schedule.usableReserveMm, 1),
  });
  const reserveState = t('irrigation.schedule.reserveState', {
    depleted: formatNumber(schedule.depletionMm, 1),
    remaining: formatNumber(schedule.remainingUsefulMm, 1),
  });
  const dailyReference = schedule.dailyLitersDay != null
    ? (schedule.dailyMinutesDay != null
      ? t(schedule.hasMixedCrops ? 'irrigation.schedule.dailyRefMixed' : 'irrigation.schedule.dailyRef', {
        liters: formatNumber(schedule.dailyLitersDay, 1),
        minutes: formatMinutes(schedule.dailyMinutesDay),
      })
      : t('irrigation.schedule.dailyRefLiters', {
        liters: formatNumber(schedule.dailyLitersDay, 1),
      }))
    : '';
  const warnings = [];
  if (schedule.initialReserveAssumed) {
    if (schedule.noIrrigationRecord) {
      warnings.push(t('irrigation.schedule.warningAssumedFull', { days: schedule.recentDays }));
    } else if (schedule.irrigationOlderThanWindow) {
      warnings.push(t('irrigation.schedule.warningOldIrrigation', { days: schedule.recentDays }));
    } else {
      warnings.push(t('irrigation.schedule.warningPartialOnly', { days: schedule.recentDays }));
    }
  }
  if (schedule.parcelRecordCount > 0) warnings.push(t('irrigation.schedule.warningParcelRecords'));
  if (schedule.unmeasuredRecordCount > 0) warnings.push(t('irrigation.schedule.warningUnmeasuredRecords'));
  if (schedule.partialArea) {
    warnings.push(t('irrigation.schedule.warningPartialArea', {
      planted: formatNumber(schedule.plantedArea, 1),
      total: formatNumber(schedule.bedArea, 1),
    }));
  }
  if (schedule.shallowCycle) {
    warnings.push(t('irrigation.schedule.warningShallowCycle', {
      roots: formatNumber(schedule.rootDepthCm, 0),
      days: schedule.intervalDays,
    }));
  }
  if (schedule.overwatered) {
    warnings.push(t('irrigation.schedule.warningOverwater', {
      days: schedule.appliedPeriodDays,
      applied: formatNumber(schedule.appliedLitersWindow, 0),
      demand: formatNumber(schedule.demandLitersPeriod, 0),
      needed: formatNumber(schedule.requiredLitersPeriod, 0),
    }));
  }
  if (!schedule.dataComplete) warnings.push(t('irrigation.schedule.warningIncomplete'));
  if (schedule.projected) warnings.push(t('irrigation.schedule.warningProjected'));
  if (schedule.usedManual) warnings.push(t('irrigation.schedule.warningManual'));
  if (schedule.rainCovers) warnings.push(t('irrigation.schedule.rainCovers'));
  if (schedule.doseMm != null && !schedule.canComputeTime) warnings.push(t('irrigation.schedule.noFlow'));

  return `<section class="water-balance">
    <header class="water-need-head">
      <div>
        <strong class="water-need-title">${icon('calendar', 15)} ${esc(t('irrigation.schedule.title'))}</strong>
        <p class="water-need-sub">${esc(t('irrigation.schedule.subtitle'))}</p>
      </div>
    </header>
    <p class="water-need-meta">${esc(meta)}</p>
    ${warnings.map((warning) => `<p class="water-need-warning">${esc(warning)}</p>`).join('')}
    ${schedule.dueNow ? `<p class="water-need-note">${esc(t('irrigation.schedule.todayNote'))}</p>` : ''}
    <div class="water-need-summary">
      <div class="water-need-result">
        <span>${esc(t('irrigation.schedule.next'))}</span>
        <strong>${esc(nextLabel)}</strong>
        <small>${esc(reserveState)}</small>
      </div>
      <div class="water-need-result">
        <span>${esc(t('irrigation.schedule.frequency'))}</span>
        <strong>${esc(frequency)}</strong>
      </div>
      <div class="water-need-result">
        <span>${esc(t('irrigation.schedule.dose'))}</span>
        <strong>${esc(dose)}</strong>
        <small>${esc(`${t('irrigation.schedule.time')}: ${time}`)}</small>
      </div>
    </div>
    ${dailyReference ? `<p class="water-need-note water-daily-ref">${icon('water', 14)} ${esc(dailyReference)}</p>` : ''}
    <details class="water-need-details">
      <summary>${esc(t('irrigation.schedule.howTitle'))}</summary>
      <p>${esc(t('irrigation.schedule.how', { days: schedule.recentDays }))}</p>
      <p>${esc(t('irrigation.schedule.howDose'))}</p>
    </details>
  </section>`;
}

function hydraulicBedCard(state, parcel, bed) {
  const summary = bedHydraulicSummary(bed);
  const name = bed.name || t('map.bedFallback');
  const parcelName = parcel?.name || t('map.parcelFallback');
  const size = `${formatNumber(Number(bed.lengthM) || 0, 1)} × ${formatNumber(Number(bed.widthM) || 0, 1)} m`;
  return `<article class="hydraulic-bed-card ${summary.configured ? '' : 'is-empty'}" data-hydraulic-bed="${esc(bed.id)}">
    <header class="hydraulic-bed-head">
      <div>
        <h4>${esc(name)}</h4>
        <p>${esc(`${size} · ${parcelName}`)}</p>
      </div>
      <div class="hydraulic-bed-actions">
        ${summary.configured ? `
          <button type="button" class="icon-btn" data-action="edit-bed-hydraulic" data-id="${esc(bed.id)}" title="${esc(t('hydraulic.edit'))}" aria-label="${esc(t('hydraulic.editAria', { name }))}">${icon('edit', 16)}</button>
          <button type="button" class="icon-btn danger" data-action="delete-bed-hydraulic" data-id="${esc(bed.id)}" title="${esc(t('hydraulic.remove'))}" aria-label="${esc(t('hydraulic.removeAria', { name }))}">${icon('trash', 16)}</button>
        ` : `
          <button type="button" class="btn btn-soft btn-sm" data-action="edit-bed-hydraulic" data-id="${esc(bed.id)}">${icon('plus', 14)} ${esc(t('hydraulic.configure'))}</button>
        `}
      </div>
    </header>
    ${summary.configured ? `
      ${dripBedGraphicHtml(bed, summary)}
      ${hydraulicLegendHtml(summary)}
      ${hydraulicBedMeta(summary)}
      ${waterNeedHtml(state, bed)}
      ${waterScheduleHtml(state, bed)}
      ${hydraulicLineDetails(summary)}
    ` : `<div class="drip-bed-empty">${icon('water', 24)}<span>${esc(t('hydraulic.noDesign'))}</span></div>`}
  </article>`;
}

function hydraulicParcelWaterHtml(state, parcel) {
  const water = parcelWaterSummary(state, parcel.id);
  if (!water.hasActiveCrops) {
    return `<div class="hydraulic-parcel-summary is-empty">
      ${icon('water', 16)}
      <span>${esc(t('hydraulic.parcel.noActive'))}</span>
    </div>`;
  }
  const demandValue = water.demandLitersDay != null
    ? `${formatNumber(water.demandLitersDay, 1)} ${t('irrigation.need.unitLiters')}`
    : '—';
  const demandNote = water.demandComplete
    ? t('hydraulic.parcel.demandNote', { beds: tc('units.bed', water.activeCount) })
    : t('hydraulic.parcel.demandPartial', { known: water.activeWithDataCount, total: water.activeCount });
  const flowValue = water.flowLh != null
    ? `${formatNumber(water.flowLh, water.flowLh % 1 ? 1 : 0)} L/h`
    : '—';
  const flowNote = t('hydraulic.parcel.flowNote', { known: water.activeWithFlowCount, total: water.activeCount });
  return `<div class="hydraulic-parcel-summary">
    <div class="hydraulic-parcel-metric">
      <span>${esc(t('hydraulic.parcel.demand'))}</span>
      <strong>${esc(demandValue)}</strong>
      <small>${esc(demandNote)}</small>
    </div>
    <div class="hydraulic-parcel-metric is-flow">
      <span>${esc(t('hydraulic.parcel.flow'))}</span>
      <strong>${esc(flowValue)}</strong>
      <small>${esc(flowNote)}</small>
    </div>
  </div>`;
}

export function renderHydraulicDesignPage(state, ui) {
  const parcels = state.parcels
    .map((parcel) => ({ parcel, beds: state.beds.filter((bed) => bed.parcelId === parcel.id) }))
    .filter((entry) => entry.beds.length)
    .sort((a, b) => compareParcelMapPosition(a.parcel, b.parcel));
  const allBeds = parcels.flatMap((entry) => entry.beds);
  const summaries = allBeds.map((bed) => bedHydraulicSummary(bed));
  const configured = summaries.filter((summary) => summary.configured);
  const totalLines = configured.reduce((total, summary) => total + summary.lineCount, 0);
  const totalEmitters = configured.reduce((total, summary) => total + summary.totalEmitters, 0);
  const totalFlow = configured.reduce((total, summary) => total + summary.totalFlowLh, 0);
  const stats = [
    { label: t('hydraulic.summary.beds'), value: `${configured.length} / ${allBeds.length}`, iconName: 'water', tone: 'tone-blue' },
    { label: t('hydraulic.summary.lines'), value: formatNumber(totalLines, 0), iconName: 'layers', tone: 'tone-green' },
    { label: t('hydraulic.summary.emitters'), value: formatNumber(totalEmitters, 0), iconName: 'water', tone: 'tone-green' },
    { label: t('hydraulic.summary.flowKnown'), value: totalFlow > 0 ? `${formatNumber(totalFlow, totalFlow % 1 ? 1 : 0)} L/h` : '—', iconName: 'chart', tone: 'tone-amber' },
  ];
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('irrigation.eyebrow'))}</p>
        <h2>${esc(t('irrigation.title'))}</h2>
        <p class="page-sub">${esc(t('hydraulic.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-soft" data-action="set-irrigation-tab" data-tab="records">${icon('calendar', 16)} ${esc(t('hydraulic.goRecords'))}</button>
      </div>
    </section>
    ${irrigationTabsHtml('design')}
    <div class="stat-grid irrigation-stats hydraulic-stats">
      ${stats.map((item) => `<article class="stat-card ${item.tone}">
        <div class="stat-icon">${icon(item.iconName, 20)}</div>
        <div class="stat-label">${esc(item.label)}</div>
        <div class="stat-value">${esc(item.value)}</div>
      </article>`).join('')}
    </div>
    <div class="hydraulic-intro card">
      <div>${icon('info', 18)}</div>
      <p>${esc(t('hydraulic.intro'))}</p>
    </div>
    ${parcels.length === 0 ? `
      <section class="empty-state card">
        <div class="empty-icon">${icon('water', 34)}</div>
        <h3>${esc(t('hydraulic.noBedsTitle'))}</h3>
        <p>${esc(t('hydraulic.noBedsText'))}</p>
      </section>
    ` : parcels.map(({ parcel, beds }) => {
      const configuredCount = beds.filter((bed) => bedHydraulicSummary(bed).configured).length;
      return `<section class="card hydraulic-parcel-card" data-parcel-id="${esc(parcel.id)}">
        <header class="hydraulic-parcel-head">
          <span class="parcel-dot" style="background:${esc(parcel.color || '#4f8a5b')}"></span>
          <div><h3>${esc(parcel.name || t('map.parcelFallback'))}</h3><p>${esc(`${tc('units.bed', beds.length)} · ${t('hydraulic.configuredCount', { count: configuredCount })}`)}</p></div>
        </header>
        ${hydraulicParcelWaterHtml(state, parcel)}
        <div class="hydraulic-bed-grid">
          ${beds.map((bed) => hydraulicBedCard(state, parcel, bed)).join('')}
        </div>
      </section>`;
    }).join('')}
  `;
}

export function hydraulicMapHtml(state) {
  const entries = state.parcels
    .map((parcel) => ({ parcel, beds: state.beds.filter((bed) => bed.parcelId === parcel.id) }))
    .filter((entry) => entry.beds.length)
    .map((entry) => ({
      ...entry,
      configuredCount: entry.beds.filter((bed) => bedHydraulicSummary(bed).configured).length,
    }))
    .sort((a, b) => compareParcelMapPosition(a.parcel, b.parcel));
  return `<div class="beds-grid hydraulic-grid">
    ${entries.map(({ parcel, beds, configuredCount }) => {
      return `<section class="beds-parcel hydraulic-parcel" data-parcel-id="${esc(parcel.id)}" style="--parcel-color:${esc(parcel.color || '#4f8a5b')}">
        <header class="beds-parcel-head">
          <span class="beds-parcel-dot" aria-hidden="true"></span>
          <div>
            <h3>${esc(parcel.name || t('map.parcelFallback'))}</h3>
            <p>${esc(`${tc('units.bed', beds.length)} · ${t('hydraulic.configuredCount', { count: configuredCount })}`)}</p>
          </div>
        </header>
        <div class="hydraulic-map-beds">
          ${beds.map((bed) => {
            const summary = bedHydraulicSummary(bed);
            return `<article class="hydraulic-map-bed ${summary.configured ? '' : 'is-empty'}" data-hydraulic-bed="${esc(bed.id)}">
              <header class="hydraulic-map-bed-head">
                <div><strong>${esc(bed.name || t('map.bedFallback'))}</strong><span>${esc(`${formatNumber(Number(bed.lengthM) || 0, 1)} × ${formatNumber(Number(bed.widthM) || 0, 1)} m`)}</span></div>
                ${summary.configured ? `<span class="badge badge-neutral">${esc(tc('units.dripline', summary.lineCount))}</span>` : ''}
              </header>
              ${summary.configured ? `
                ${dripBedGraphicHtml(bed, summary)}
                ${hydraulicLegendHtml(summary)}
                ${hydraulicBedMeta(summary)}
              ` : `<div class="drip-bed-empty">${icon('water', 22)}<span>${esc(t('hydraulic.noDesign'))}</span></div>`}
            </article>`;
          }).join('')}
        </div>
      </section>`;
    }).join('')}
  </div>`;
}
