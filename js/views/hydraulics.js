import { bedHydraulicSummary, compareParcelMapPosition } from '../model.js';
import { t, tc } from '../i18n.js';
import { esc, formatNumber, icon } from '../utils.js';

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
      ${hydraulicLineDetails(summary)}
    ` : `<div class="drip-bed-empty">${icon('water', 24)}<span>${esc(t('hydraulic.noDesign'))}</span></div>`}
  </article>`;
}

export function renderHydraulicDesignPage(state, ui) {
  const parcels = state.parcels
    .map((parcel) => ({ parcel, beds: state.beds.filter((bed) => bed.parcelId === parcel.id) }))
    .filter((entry) => entry.beds.length)
    .slice()
    .sort((a, b) => String(a.parcel.name || '').localeCompare(String(b.parcel.name || ''), 'es'));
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
    .slice()
    .sort((a, b) => b.configuredCount - a.configuredCount || compareParcelMapPosition(a.parcel, b.parcel));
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
