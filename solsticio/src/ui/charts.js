// Utilidades puras de gráficos SVG / Canvas y formato tabular para SOLSTICIO

let clipCounter = 0;
function nextClipId(prefix = 'clip') {
  clipCounter += 1;
  return `sol-${prefix}-${clipCounter}`;
}

export function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtNum(n, digits = 2) {
  if (n === null || n === undefined || n === '') return '—';
  const num = Number(n);
  if (!Number.isFinite(num)) return '—';
  const d = Math.max(0, Math.min(8, Math.round(Number(digits) || 0)));
  const clean = Math.abs(num) < 1e-12 ? 0 : num;
  const fixed = clean.toFixed(d);
  const trimmed = fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
  return trimmed === '-0' ? '0' : trimmed;
}

const LABEL_PALETTE = [
  'var(--bi)',
  'var(--ml)',
  'var(--ia)',
  'var(--brass)',
  'var(--ok)',
];

function colorForLabel(label) {
  if (typeof label === 'boolean') return label ? 'var(--bi)' : 'var(--ml)';
  if (typeof label === 'number' && Number.isFinite(label)) {
    const idx = ((Math.round(label) % LABEL_PALETTE.length) + LABEL_PALETTE.length) % LABEL_PALETTE.length;
    return LABEL_PALETTE[idx];
  }
  const s = String(label ?? '0');
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0;
  return LABEL_PALETTE[Math.abs(hash) % LABEL_PALETTE.length];
}

function niceDomain(values, fallback = [0, 1], padRatio = 0.08) {
  const finite = values.filter(v => Number.isFinite(v));
  if (!finite.length) return fallback;
  let min = Math.min(...finite);
  let max = Math.max(...finite);
  if (min === max) {
    const delta = Math.abs(min) > 1 ? Math.abs(min) * 0.2 : 1;
    return [min - delta, max + delta];
  }
  const pad = (max - min) * padRatio;
  return [min - pad, max + pad];
}

function sampleFunctionPath(fn, xDom, mapX, mapY, steps = 84) {
  if (typeof fn !== 'function') return '';
  const [x0, x1] = xDom;
  const segments = [];
  let current = [];
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    let y;
    try {
      y = Number(fn(x));
    } catch {
      y = NaN;
    }
    if (Number.isFinite(y)) {
      current.push(`${i === 0 || current.length === 0 ? 'M' : 'L'}${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`);
    } else if (current.length) {
      segments.push(current.join(' '));
      current = [];
    }
  }
  if (current.length) segments.push(current.join(' '));
  return segments.join(' ');
}

export function renderScatterLineSVG({
  points = [],
  lineFn = null,
  lineFn2 = null,
  xDomain = null,
  yDomain = null,
  xLabel = '',
  yLabel = '',
  width = 440,
  height = 240,
  colorByLabel = false,
  highlightPoints = [],
} = {}) {
  const w = Math.max(240, Number(width) || 440);
  const h = Math.max(150, Number(height) || 240);
  const pad = { top: 18, right: 18, bottom: xLabel ? 38 : 28, left: yLabel ? 48 : 38 };
  const pw = w - pad.left - pad.right;
  const ph = h - pad.top - pad.bottom;

  const normPts = (points || []).map(p =>
    Array.isArray(p) ? { x: Number(p[0]), y: Number(p[1]) } : { ...p, x: Number(p?.x), y: Number(p?.y) }
  ).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));

  const normHi = (highlightPoints || []).map(p =>
    Array.isArray(p) ? { x: Number(p[0]), y: Number(p[1]) } : { ...p, x: Number(p?.x), y: Number(p?.y) }
  ).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));

  const allPts = [...normPts, ...normHi];
  const xDom = Array.isArray(xDomain) && xDomain.length === 2 ? xDomain.map(Number) : niceDomain(allPts.map(p => p.x), [-3, 3]);
  const ysFromPts = allPts.map(p => p.y);
  if (typeof lineFn === 'function' && (!yDomain || yDomain.length !== 2)) {
    for (let i = 0; i <= 20; i++) {
      const tx = xDom[0] + ((xDom[1] - xDom[0]) * i) / 20;
      const ty = Number(lineFn(tx));
      if (Number.isFinite(ty)) ysFromPts.push(ty);
    }
  }
  const yDom = Array.isArray(yDomain) && yDomain.length === 2 ? yDomain.map(Number) : niceDomain(ysFromPts, [-3, 3]);

  const xSpan = xDom[1] - xDom[0] || 1;
  const ySpan = yDom[1] - yDom[0] || 1;
  const mapX = x => pad.left + ((x - xDom[0]) / xSpan) * pw;
  const mapY = y => pad.top + ph - ((y - yDom[0]) / ySpan) * ph;

  const clipId = nextClipId('scatter');
  const ticks = 4;
  const gridLines = [];
  for (let i = 0; i <= ticks; i++) {
    const t = i / ticks;
    const gx = pad.left + pw * t;
    const gy = pad.top + ph * t;
    const xVal = xDom[0] + xSpan * t;
    const yVal = yDom[1] - ySpan * t;
    gridLines.push(`<line x1="${gx.toFixed(1)}" y1="${pad.top}" x2="${gx.toFixed(1)}" y2="${pad.top + ph}" stroke="var(--chart-grid)" stroke-width="1"/>`);
    gridLines.push(`<line x1="${pad.left}" y1="${gy.toFixed(1)}" x2="${pad.left + pw}" y2="${gy.toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1"/>`);
    gridLines.push(`<text x="${gx.toFixed(1)}" y="${pad.top + ph + 14}" text-anchor="middle" fill="var(--chart-axis)" font-family="ui-monospace, monospace" font-size="10">${fmtNum(xVal, 1)}</text>`);
    gridLines.push(`<text x="${pad.left - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" fill="var(--chart-axis)" font-family="ui-monospace, monospace" font-size="10">${fmtNum(yVal, 1)}</text>`);
  }

  const zeroX = xDom[0] < 0 && xDom[1] > 0
    ? `<line x1="${mapX(0).toFixed(1)}" y1="${pad.top}" x2="${mapX(0).toFixed(1)}" y2="${pad.top + ph}" stroke="var(--border-strong)" stroke-width="1.2" stroke-dasharray="3 3"/>`
    : '';
  const zeroY = yDom[0] < 0 && yDom[1] > 0
    ? `<line x1="${pad.left}" y1="${mapY(0).toFixed(1)}" x2="${pad.left + pw}" y2="${mapY(0).toFixed(1)}" stroke="var(--border-strong)" stroke-width="1.2" stroke-dasharray="3 3"/>`
    : '';

  const path1 = sampleFunctionPath(lineFn, xDom, mapX, mapY);
  const path2 = sampleFunctionPath(lineFn2, xDom, mapX, mapY);

  const dots = normPts.map(p => {
    const cx = mapX(p.x).toFixed(1);
    const cy = mapY(p.y).toFixed(1);
    const fill = p.color || (colorByLabel ? colorForLabel(p.label) : 'var(--bi)');
    const r = Number(p.r) || 4.2;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="var(--surface)" stroke-width="1.2" opacity="0.9"/>`;
  }).join('');

  const hiDots = normHi.map(p => {
    const cx = mapX(p.x).toFixed(1);
    const cy = mapY(p.y).toFixed(1);
    const fill = p.color || 'var(--brass)';
    return `
      <circle cx="${cx}" cy="${cy}" r="8.5" fill="none" stroke="${fill}" stroke-width="2" stroke-dasharray="2.5 2"/>
      <circle cx="${cx}" cy="${cy}" r="4.6" fill="${fill}" stroke="var(--surface)" stroke-width="1.3"/>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Gráfico de dispersión y ajuste">
      <defs>
        <clipPath id="${clipId}">
          <rect x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}"/>
        </clipPath>
      </defs>
      <rect x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>
      ${gridLines.join('')}
      ${zeroX}${zeroY}
      <g clip-path="url(#${clipId})">
        ${path2 ? `<path d="${path2}" fill="none" stroke="var(--brass)" stroke-width="2.2" stroke-dasharray="6 4"/>` : ''}
        ${path1 ? `<path d="${path1}" fill="none" stroke="var(--ml)" stroke-width="2.6" stroke-linecap="round"/>` : ''}
        ${dots}
        ${hiDots}
      </g>
      ${xLabel ? `<text x="${pad.left + pw / 2}" y="${h - 5}" text-anchor="middle" fill="var(--ink-muted)" font-size="11" font-weight="600">${escapeHTML(xLabel)}</text>` : ''}
      ${yLabel ? `<text x="13" y="${pad.top + ph / 2}" text-anchor="middle" transform="rotate(-90 13 ${pad.top + ph / 2})" fill="var(--ink-muted)" font-size="11" font-weight="600">${escapeHTML(yLabel)}</text>` : ''}
    </svg>
  `.trim();
}

export function renderBarChartSVG({
  items = [],
  width = 440,
  height = 210,
  horizontal = false,
  yMin = null,
  yMax = null,
  unit = '',
  showValues = true,
} = {}) {
  const safeItems = Array.isArray(items) ? items : [];
  if (!safeItems.length) {
    return `<svg viewBox="0 0 320 90" width="100%" preserveAspectRatio="xMidYMid meet"><text x="160" y="48" text-anchor="middle" fill="var(--ink-muted)" font-size="12">Sin datos para graficar</text></svg>`;
  }

  const w = Math.max(240, Number(width) || 440);
  const h = Math.max(140, Number(height) || 210);
  const vals = safeItems.map(it => Number(it?.value) || 0);
  const rawMin = yMin !== null && Number.isFinite(Number(yMin)) ? Number(yMin) : Math.min(0, ...vals);
  const rawMax = yMax !== null && Number.isFinite(Number(yMax)) ? Number(yMax) : Math.max(0, ...vals);
  const minVal = rawMin === rawMax ? rawMin - 1 : rawMin;
  const maxVal = rawMax === rawMin ? rawMax + 1 : rawMax * (rawMax > 0 && yMax === null ? 1.12 : 1);
  const span = maxVal - minVal || 1;

  if (horizontal) {
    const pad = { top: 14, right: 48, bottom: 24, left: 108 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;
    const step = ph / safeItems.length;
    const barH = Math.max(10, Math.min(28, step * 0.68));
    const mapX = v => pad.left + ((v - minVal) / span) * pw;
    const zeroX = mapX(Math.max(minVal, Math.min(maxVal, 0)));

    const bars = safeItems.map((it, idx) => {
      const val = Number(it?.value) || 0;
      const clamped = Math.max(minVal, Math.min(maxVal, val));
      const xStart = Math.min(zeroX, mapX(clamped));
      const bw = Math.max(2, Math.abs(mapX(clamped) - zeroX));
      const cy = pad.top + idx * step + step / 2;
      const y = cy - barH / 2;
      const fill = it?.color || (it?.highlight ? 'var(--ml)' : 'var(--bi)');
      const labelTxt = String(it?.label ?? '').slice(0, 16);
      const valTxt = `${fmtNum(val, 2)}${unit ? ` ${unit}` : ''}`;
      return `
        <text x="${pad.left - 8}" y="${(cy + 4).toFixed(1)}" text-anchor="end" fill="var(--ink)" font-size="11" font-weight="${it?.highlight ? '700' : '500'}">${escapeHTML(labelTxt)}</text>
        <rect x="${xStart.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH.toFixed(1)}" rx="4" fill="${fill}" ${it?.highlight ? 'stroke="var(--ink)" stroke-width="1.5"' : ''}/>
        ${showValues ? `<text x="${(Math.max(zeroX, mapX(clamped)) + 6).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="var(--ink-muted)" font-family="ui-monospace, monospace" font-size="10.5">${escapeHTML(valTxt)}</text>` : ''}
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Gráfico de barras horizontal">
        <line x1="${zeroX.toFixed(1)}" y1="${pad.top}" x2="${zeroX.toFixed(1)}" y2="${pad.top + ph}" stroke="var(--border-strong)" stroke-width="1.3"/>
        ${bars}
      </svg>
    `.trim();
  }

  const pad = { top: 20, right: 16, bottom: 38, left: 44 };
  const pw = w - pad.left - pad.right;
  const ph = h - pad.top - pad.bottom;
  const step = pw / safeItems.length;
  const barW = Math.max(10, Math.min(44, step * 0.64));
  const mapY = v => pad.top + ph - ((v - minVal) / span) * ph;
  const zeroY = mapY(Math.max(minVal, Math.min(maxVal, 0)));

  const grid = [0, 0.5, 1].map(t => {
    const gy = pad.top + ph * (1 - t);
    const gv = minVal + span * t;
    return `
      <line x1="${pad.left}" y1="${gy.toFixed(1)}" x2="${pad.left + pw}" y2="${gy.toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1"/>
      <text x="${pad.left - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" fill="var(--chart-axis)" font-family="ui-monospace, monospace" font-size="10">${fmtNum(gv, 1)}</text>
    `;
  }).join('');

  const bars = safeItems.map((it, idx) => {
    const val = Number(it?.value) || 0;
    const clamped = Math.max(minVal, Math.min(maxVal, val));
    const yPos = mapY(clamped);
    const yTop = Math.min(yPos, zeroY);
    const bh = Math.max(2, Math.abs(zeroY - yPos));
    const cx = pad.left + idx * step + step / 2;
    const x = cx - barW / 2;
    const fill = it?.color || (it?.highlight ? 'var(--ml)' : 'var(--bi)');
    const labelTxt = String(it?.label ?? '').slice(0, 12);
    const valTxt = `${fmtNum(val, 2)}${unit ? unit : ''}`;
    return `
      <rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${fill}" ${it?.highlight ? 'stroke="var(--ink)" stroke-width="1.5"' : ''}/>
      ${showValues ? `<text x="${cx.toFixed(1)}" y="${(val >= 0 ? yTop - 5 : yTop + bh + 12).toFixed(1)}" text-anchor="middle" fill="var(--ink-muted)" font-family="ui-monospace, monospace" font-size="10">${escapeHTML(valTxt)}</text>` : ''}
      <text x="${cx.toFixed(1)}" y="${pad.top + ph + 15}" text-anchor="middle" fill="var(--ink)" font-size="10.5" font-weight="${it?.highlight ? '700' : '500'}">${escapeHTML(labelTxt)}</text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Gráfico de barras">
      ${grid}
      <line x1="${pad.left}" y1="${zeroY.toFixed(1)}" x2="${pad.left + pw}" y2="${zeroY.toFixed(1)}" stroke="var(--border-strong)" stroke-width="1.3"/>
      ${bars}
    </svg>
  `.trim();
}

export function renderLineChartSVG({
  series = [],
  labels = [],
  width = 440,
  height = 210,
  band = null,
  yLabel = '',
  yMin = null,
  yMax = null,
  markers = [],
} = {}) {
  const safeSeries = Array.isArray(series) ? series : [];
  const maxLen = Math.max(
    Array.isArray(labels) ? labels.length : 0,
    ...safeSeries.map(s => (Array.isArray(s?.values) ? s.values.length : 0)),
    band?.upper?.length || 0,
    band?.lower?.length || 0
  );

  if (maxLen === 0) {
    return `<svg viewBox="0 0 320 90" width="100%" preserveAspectRatio="xMidYMid meet"><text x="160" y="48" text-anchor="middle" fill="var(--ink-muted)" font-size="12">Sin serie temporal</text></svg>`;
  }

  const w = Math.max(240, Number(width) || 440);
  const h = Math.max(150, Number(height) || 210);
  const hasLegend = safeSeries.some(s => s?.name);
  const pad = { top: hasLegend ? 28 : 16, right: 16, bottom: 30, left: yLabel ? 48 : 40 };
  const pw = w - pad.left - pad.right;
  const ph = h - pad.top - pad.bottom;

  const allVals = [];
  for (const s of safeSeries) {
    for (const v of s?.values || []) {
      if (Number.isFinite(Number(v))) allVals.push(Number(v));
    }
  }
  if (band) {
    for (const v of [...(band.upper || []), ...(band.lower || [])]) {
      if (Number.isFinite(Number(v))) allVals.push(Number(v));
    }
  }

  const autoDom = niceDomain(allVals, [0, 1], 0.1);
  const minY = yMin !== null && Number.isFinite(Number(yMin)) ? Number(yMin) : autoDom[0];
  const maxY = yMax !== null && Number.isFinite(Number(yMax)) ? Number(yMax) : autoDom[1];
  const spanY = maxY - minY || 1;

  const mapX = i => pad.left + (maxLen === 1 ? pw / 2 : (i / (maxLen - 1)) * pw);
  const mapY = v => pad.top + ph - ((v - minY) / spanY) * ph;

  // Grid y etiquetas eje Y
  const grid = [0, 0.33, 0.67, 1].map(t => {
    const gy = pad.top + ph * (1 - t);
    const gv = minY + spanY * t;
    return `
      <line x1="${pad.left}" y1="${gy.toFixed(1)}" x2="${pad.left + pw}" y2="${gy.toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1"/>
      <text x="${pad.left - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" fill="var(--chart-axis)" font-family="ui-monospace, monospace" font-size="10">${fmtNum(gv, 1)}</text>
    `;
  }).join('');

  // Etiquetas X espaciadas sin solape
  const xStep = Math.max(1, Math.ceil(maxLen / 6));
  const xTicks = [];
  for (let i = 0; i < maxLen; i += xStep) {
    const lbl = labels?.[i] !== undefined ? labels[i] : String(i + 1);
    xTicks.push(`<text x="${mapX(i).toFixed(1)}" y="${pad.top + ph + 16}" text-anchor="middle" fill="var(--chart-axis)" font-family="ui-monospace, monospace" font-size="10">${escapeHTML(lbl)}</text>`);
  }

  // Banda de confianza/anomalía
  let bandSvg = '';
  if (band && Array.isArray(band.upper) && Array.isArray(band.lower)) {
    const topPts = [];
    const botPts = [];
    const n = Math.min(band.upper.length, band.lower.length);
    for (let i = 0; i < n; i++) {
      const u = Number(band.upper[i]);
      const l = Number(band.lower[i]);
      if (Number.isFinite(u) && Number.isFinite(l)) {
        topPts.push(`${mapX(i).toFixed(1)},${mapY(u).toFixed(1)}`);
        botPts.unshift(`${mapX(i).toFixed(1)},${mapY(l).toFixed(1)}`);
      }
    }
    if (topPts.length > 1) {
      bandSvg = `<polygon points="${[...topPts, ...botPts].join(' ')}" fill="${band.color || 'var(--bi-soft)'}" opacity="0.7"/>`;
    }
  }

  // Líneas de series
  const seriesSvg = safeSeries.map((s, sIdx) => {
    const color = s?.color || LABEL_PALETTE[sIdx % LABEL_PALETTE.length];
    const vals = s?.values || [];
    const cmds = [];
    let open = false;
    const ptsDots = [];
    for (let i = 0; i < vals.length; i++) {
      const v = Number(vals[i]);
      if (Number.isFinite(v)) {
        const px = mapX(i).toFixed(1);
        const py = mapY(v).toFixed(1);
        cmds.push(`${open ? 'L' : 'M'}${px},${py}`);
        open = true;
        if (vals.length <= 24) {
          ptsDots.push(`<circle cx="${px}" cy="${py}" r="3" fill="${color}" stroke="var(--surface)" stroke-width="1"/>`);
        }
      } else {
        open = false;
      }
    }
    return `
      <path d="${cmds.join(' ')}" fill="none" stroke="${color}" stroke-width="2.4" ${s?.dashed ? 'stroke-dasharray="6 4"' : ''} stroke-linecap="round" stroke-linejoin="round"/>
      ${ptsDots.join('')}
    `;
  }).join('');

  // Marcadores (anomalías o hitos)
  const markersSvg = (markers || []).map(m => {
    const idx = typeof m === 'number' ? m : (Number.isFinite(Number(m?.index)) ? Number(m.index) : Number(m?.x));
    if (!Number.isFinite(idx)) return '';
    const mx = mapX(idx);
    const col = m?.color || 'var(--bad)';
    const yVal = Number.isFinite(Number(m?.y)) ? Number(m.y) : Number(safeSeries[0]?.values?.[idx]);
    const my = Number.isFinite(yVal) ? mapY(yVal) : pad.top + 10;
    return `
      <line x1="${mx.toFixed(1)}" y1="${pad.top}" x2="${mx.toFixed(1)}" y2="${pad.top + ph}" stroke="${col}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.7"/>
      <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="5" fill="${col}" stroke="var(--surface)" stroke-width="1.5"/>
      ${m?.label ? `<text x="${mx.toFixed(1)}" y="${Math.max(pad.top + 10, my - 8).toFixed(1)}" text-anchor="middle" fill="${col}" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">${escapeHTML(m.label)}</text>` : ''}
    `;
  }).join('');

  const legendSvg = hasLegend
    ? safeSeries.filter(s => s?.name).slice(0, 4).map((s, idx) => {
        const lx = pad.left + idx * 102;
        const col = s.color || LABEL_PALETTE[idx % LABEL_PALETTE.length];
        return `
          <g transform="translate(${lx}, 10)">
            <line x1="0" y1="4" x2="14" y2="4" stroke="${col}" stroke-width="2.5" ${s.dashed ? 'stroke-dasharray="4 2"' : ''}/>
            <text x="18" y="8" fill="var(--ink-muted)" font-size="10.5" font-weight="600">${escapeHTML(String(s.name).slice(0, 14))}</text>
          </g>
        `;
      }).join('')
    : '';

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Gráfico de líneas">
      ${legendSvg}
      <rect x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>
      ${grid}
      ${xTicks.join('')}
      ${bandSvg}
      ${seriesSvg}
      ${markersSvg}
      ${yLabel ? `<text x="12" y="${pad.top + ph / 2}" text-anchor="middle" transform="rotate(-90 12 ${pad.top + ph / 2})" fill="var(--ink-muted)" font-size="10.5" font-weight="600">${escapeHTML(yLabel)}</text>` : ''}
    </svg>
  `.trim();
}

export function renderConfusionMatrixSVG({ tp = 0, fp = 0, tn = 0, fn = 0 } = {}) {
  const nTP = Math.max(0, Number(tp) || 0);
  const nFP = Math.max(0, Number(fp) || 0);
  const nTN = Math.max(0, Number(tn) || 0);
  const nFN = Math.max(0, Number(fn) || 0);
  const total = Math.max(1, nTP + nFP + nTN + nFN);

  const cell = (x, y, val, title, isGood) => {
    const pct = Math.round((val / total) * 100);
    const fill = isGood ? 'var(--ok-soft)' : 'var(--bad-soft)';
    const stroke = isGood ? 'var(--ok)' : 'var(--bad)';
    return `
      <rect x="${x}" y="${y}" width="112" height="70" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
      <text x="${x + 56}" y="${y + 20}" text-anchor="middle" fill="${stroke}" font-family="ui-monospace, monospace" font-size="11" font-weight="700">${title}</text>
      <text x="${x + 56}" y="${y + 44}" text-anchor="middle" fill="var(--ink)" font-family="ui-monospace, monospace" font-size="20" font-weight="700">${val}</text>
      <text x="${x + 56}" y="${y + 60}" text-anchor="middle" fill="var(--ink-muted)" font-family="ui-monospace, monospace" font-size="10.5">${pct}%</text>
    `;
  };

  return `
    <svg viewBox="0 0 340 205" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Matriz de confusión">
      <text x="208" y="16" text-anchor="middle" fill="var(--ink-muted)" font-size="11" font-weight="700">Predicción del modelo</text>
      <text x="150" y="34" text-anchor="middle" fill="var(--ink)" font-size="11" font-weight="700">Pred +</text>
      <text x="268" y="34" text-anchor="middle" fill="var(--ink)" font-size="11" font-weight="700">Pred −</text>

      <text x="18" y="114" text-anchor="middle" transform="rotate(-90 18 114)" fill="var(--ink-muted)" font-size="11" font-weight="700">Realidad</text>
      <text x="84" y="82" text-anchor="end" fill="var(--ink)" font-size="11" font-weight="700">Real +</text>
      <text x="84" y="158" text-anchor="end" fill="var(--ink)" font-size="11" font-weight="700">Real −</text>

      ${cell(94, 42, nTP, 'VP (TP)', true)}
      ${cell(212, 42, nFN, 'FN (Fuga)', false)}
      ${cell(94, 118, nFP, 'FP (Falsa)', false)}
      ${cell(212, 118, nTN, 'VN (TN)', true)}
    </svg>
  `.trim();
}

export function renderROCSVG({ points = [], auc = 0, currentPoint = null } = {}) {
  const w = 320;
  const h = 256;
  const pad = { top: 20, right: 20, bottom: 38, left: 46 };
  const pw = w - pad.left - pad.right;
  const ph = h - pad.top - pad.bottom;

  const normPts = (points || [])
    .map(p => (Array.isArray(p) ? { fpr: Number(p[0]), tpr: Number(p[1]) } : { fpr: Number(p?.fpr), tpr: Number(p?.tpr) }))
    .filter(p => Number.isFinite(p.fpr) && Number.isFinite(p.tpr));

  const sorted = normPts.length
    ? normPts
    : [{ fpr: 0, tpr: 0 }, { fpr: 1, tpr: 1 }];

  const mapX = fpr => pad.left + Math.max(0, Math.min(1, fpr)) * pw;
  const mapY = tpr => pad.top + ph - Math.max(0, Math.min(1, tpr)) * ph;

  const lineCmds = sorted.map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.fpr).toFixed(1)},${mapY(p.tpr).toFixed(1)}`).join(' ');
  const areaCmds = `${lineCmds} L${mapX(sorted[sorted.length - 1].fpr).toFixed(1)},${mapY(0).toFixed(1)} L${mapX(sorted[0].fpr).toFixed(1)},${mapY(0).toFixed(1)} Z`;

  let markerSvg = '';
  if (currentPoint && Number.isFinite(Number(currentPoint.fpr)) && Number.isFinite(Number(currentPoint.tpr))) {
    const cx = mapX(Number(currentPoint.fpr)).toFixed(1);
    const cy = mapY(Number(currentPoint.tpr)).toFixed(1);
    markerSvg = `
      <line x1="${cx}" y1="${pad.top}" x2="${cx}" y2="${pad.top + ph}" stroke="var(--ml)" stroke-width="1" stroke-dasharray="3 3"/>
      <line x1="${pad.left}" y1="${cy}" x2="${pad.left + pw}" y2="${cy}" stroke="var(--ml)" stroke-width="1" stroke-dasharray="3 3"/>
      <circle cx="${cx}" cy="${cy}" r="6" fill="var(--ml)" stroke="var(--surface)" stroke-width="2"/>
    `;
  }

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Curva ROC y área bajo la curva">
      <rect x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>
      <line x1="${mapX(0)}" y1="${mapY(0)}" x2="${mapX(1)}" y2="${mapY(1)}" stroke="var(--border-strong)" stroke-width="1.4" stroke-dasharray="5 4"/>
      <path d="${areaCmds}" fill="var(--bi-soft)"/>
      <path d="${lineCmds}" fill="none" stroke="var(--bi)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      ${markerSvg}
      <rect x="${pad.left + pw - 96}" y="${pad.top + ph - 32}" width="88" height="24" rx="6" fill="var(--surface)" stroke="var(--bi)" stroke-width="1.2"/>
      <text x="${pad.left + pw - 52}" y="${pad.top + ph - 16}" text-anchor="middle" fill="var(--bi)" font-family="ui-monospace, monospace" font-size="11.5" font-weight="700">AUC ${fmtNum(auc, 3)}</text>
      <text x="${pad.left + pw / 2}" y="${h - 8}" text-anchor="middle" fill="var(--ink-muted)" font-size="11" font-weight="600">FPR (Falsos positivos)</text>
      <text x="14" y="${pad.top + ph / 2}" text-anchor="middle" transform="rotate(-90 14 ${pad.top + ph / 2})" fill="var(--ink-muted)" font-size="11" font-weight="600">TPR (Sensibilidad)</text>
    </svg>
  `.trim();
}

export function renderDecisionGridCanvas(canvas, {
  points = [],
  predictFn,
  xRange = [-3, 3],
  yRange = [-3, 3],
  showLabel = true,
  centroids = null,
  supportPoints = null,
} = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width || 360;
  const h = canvas.height || 240;
  const [x0, x1] = xRange;
  const [y0, y1] = yRange;
  const xSpan = x1 - x0 || 1;
  const ySpan = y1 - y0 || 1;

  // Malla de baja resolución escalada suavemente para fluidez en móvil
  const gw = 64;
  const gh = 48;
  const classRGB = [
    [42, 123, 124],  // teal BI
    [199, 93, 58],   // terracota ML
    [108, 79, 130],  // amatista IA
    [201, 138, 58],  // bronce
  ];

  const writeBuffer = (imgData) => {
    const data = imgData.data;
    for (let py = 0; py < gh; py++) {
      const wy = y1 - ((py + 0.5) / gh) * ySpan;
      for (let px = 0; px < gw; px++) {
        const wx = x0 + ((px + 0.5) / gw) * xSpan;
        let pred = 0.5;
        if (typeof predictFn === 'function') {
          try {
            pred = predictFn(wx, wy);
          } catch {
            pred = 0.5;
          }
        }
        let r = 235;
        let g = 228;
        let b = 212;
        if (typeof pred === 'number' && Number.isFinite(pred)) {
          if (pred > 1 && Number.isInteger(pred)) {
            const c = classRGB[Math.abs(pred) % classRGB.length];
            r = c[0]; g = c[1]; b = c[2];
          } else {
            // Probabilidad continua [0, 1] -> transición suave terracota <-> pergamino <-> teal
            const p = Math.max(0, Math.min(1, pred));
            if (p >= 0.5) {
              const t = (p - 0.5) * 2;
              r = Math.round(240 + (42 - 240) * t);
              g = Math.round(234 + (123 - 234) * t);
              b = Math.round(220 + (124 - 220) * t);
            } else {
              const t = (0.5 - p) * 2;
              r = Math.round(240 + (199 - 240) * t);
              g = Math.round(234 + (93 - 234) * t);
              b = Math.round(220 + (58 - 220) * t);
            }
          }
        }
        const idx = (py * gw + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 178;
      }
    }
  };

  ctx.clearRect(0, 0, w, h);
  if (typeof document !== 'undefined') {
    const off = document.createElement('canvas');
    off.width = gw;
    off.height = gh;
    const octx = off.getContext('2d');
    const img = octx.createImageData(gw, gh);
    writeBuffer(img);
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, w, h);
  }

  const mapX = x => ((x - x0) / xSpan) * w;
  const mapY = y => h - ((y - y0) / ySpan) * h;

  // Ejes de referencia sutiles
  ctx.strokeStyle = 'rgba(27, 42, 48, 0.28)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  if (x0 < 0 && x1 > 0) {
    const zx = mapX(0);
    ctx.beginPath(); ctx.moveTo(zx, 0); ctx.lineTo(zx, h); ctx.stroke();
  }
  if (y0 < 0 && y1 > 0) {
    const zy = mapY(0);
    ctx.beginPath(); ctx.moveTo(0, zy); ctx.lineTo(w, zy); ctx.stroke();
  }
  ctx.setLineDash([]);

  const ptPalette = ['#1F6F70', '#B94A2A', '#6C4F82', '#C98A3A'];

  // Vectores de soporte opcionales
  if (Array.isArray(supportPoints)) {
    for (const sp of supportPoints) {
      const sx = mapX(Number(sp?.x ?? sp?.[0]));
      const sy = mapY(Number(sp?.y ?? sp?.[1]));
      if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 8.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#1B2A30';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Puntos de entrenamiento
  for (const pt of points || []) {
    const px = mapX(Number(pt?.x ?? pt?.[0]));
    const py = mapY(Number(pt?.y ?? pt?.[1]));
    if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
    const lbl = Number(pt?.label ?? 0);
    const fill = pt?.color || ptPalette[Math.abs(Math.round(lbl)) % ptPalette.length];
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#FFFDF8';
    ctx.stroke();
  }

  // Centroides (K-Means)
  if (Array.isArray(centroids)) {
    centroids.forEach((c, idx) => {
      const cx = mapX(Number(c?.x ?? c?.[0]));
      const cy = mapY(Number(c?.y ?? c?.[1]));
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = c?.color || ptPalette[idx % ptPalette.length];
      ctx.strokeStyle = '#1B2A30';
      ctx.lineWidth = 2;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
    });
  }

  if (showLabel) {
    const labelText = `x: [${fmtNum(x0, 1)}, ${fmtNum(x1, 1)}] · y: [${fmtNum(y0, 1)}, ${fmtNum(y1, 1)}]`;
    ctx.font = '600 11px ui-monospace, monospace';
    const textW = ctx.measureText ? ctx.measureText(labelText).width : labelText.length * 6.5;
    ctx.fillStyle = 'rgba(255, 253, 248, 0.86)';
    ctx.fillRect(5, h - 22, textW + 8, 17);
    ctx.fillStyle = '#1B2A30';
    ctx.fillText(labelText, 9, h - 9);
  }
}

export function renderHeatmapSVG({
  matrix = [],
  rowLabels = [],
  colLabels = [],
  title = '',
  min = 0,
  max = 1,
} = {}) {
  const rows = Array.isArray(matrix) ? matrix.length : 0;
  const cols = rows > 0 && Array.isArray(matrix[0]) ? matrix[0].length : 0;
  if (!rows || !cols) {
    return `<svg viewBox="0 0 280 80" width="100%" preserveAspectRatio="xMidYMid meet"><text x="140" y="44" text-anchor="middle" fill="var(--ink-muted)" font-size="12">Matriz vacía</text></svg>`;
  }

  const flat = matrix.flat().map(Number).filter(Number.isFinite);
  const lo = min !== null && Number.isFinite(Number(min)) ? Number(min) : (flat.length ? Math.min(...flat) : 0);
  const hi = max !== null && Number.isFinite(Number(max)) ? Number(max) : (flat.length ? Math.max(...flat) : 1);
  const span = hi - lo || 1;
  const diverging = lo < 0 && hi > 0;

  const cellW = Math.max(24, Math.min(44, Math.floor(320 / cols)));
  const cellH = Math.max(24, Math.min(38, Math.floor(220 / rows)));
  const padLeft = rowLabels.length ? 76 : 14;
  const padTop = (title ? 24 : 8) + (colLabels.length ? 26 : 0);
  const w = padLeft + cols * cellW + 14;
  const h = padTop + rows * cellH + 14;

  const colorForVal = (val) => {
    if (!Number.isFinite(val)) return 'var(--surface-2)';
    if (diverging) {
      if (val >= 0) {
        const t = Math.min(1, val / (hi || 1));
        return `rgba(42, 123, 124, ${(0.12 + 0.78 * t).toFixed(2)})`;
      }
      const t = Math.min(1, Math.abs(val) / (Math.abs(lo) || 1));
      return `rgba(199, 93, 58, ${(0.12 + 0.78 * t).toFixed(2)})`;
    }
    const t = Math.max(0, Math.min(1, (val - lo) / span));
    return `rgba(42, 123, 124, ${(0.08 + 0.82 * t).toFixed(2)})`;
  };

  const cells = [];
  for (let r = 0; r < rows; r++) {
    if (rowLabels[r] !== undefined) {
      cells.push(`<text x="${padLeft - 8}" y="${padTop + r * cellH + cellH / 2 + 4}" text-anchor="end" fill="var(--ink)" font-size="10.5" font-weight="600">${escapeHTML(String(rowLabels[r]).slice(0, 11))}</text>`);
    }
    for (let c = 0; c < cols; c++) {
      const val = Number(matrix[r]?.[c]);
      const x = padLeft + c * cellW;
      const y = padTop + r * cellH;
      const fill = colorForVal(val);
      const tNorm = diverging ? Math.abs(val) / Math.max(Math.abs(hi), Math.abs(lo), 1) : (val - lo) / span;
      const textCol = tNorm > 0.58 ? '#FFFDF8' : 'var(--ink)';
      cells.push(`<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="3" fill="${fill}" stroke="var(--surface)" stroke-width="1.2"/>`);
      if (cols <= 10 && rows <= 10) {
        cells.push(`<text x="${x + cellW / 2}" y="${y + cellH / 2 + 3.5}" text-anchor="middle" fill="${textCol}" font-family="ui-monospace, monospace" font-size="10" font-weight="700">${fmtNum(val, 2)}</text>`);
      }
    }
  }

  for (let c = 0; c < cols; c++) {
    if (colLabels[c] !== undefined) {
      cells.push(`<text x="${padLeft + c * cellW + cellW / 2}" y="${padTop - 8}" text-anchor="middle" fill="var(--ink)" font-size="10.5" font-weight="600">${escapeHTML(String(colLabels[c]).slice(0, 9))}</text>`);
    }
  }

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHTML(title || 'Mapa de calor')}">
      ${title ? `<text x="${w / 2}" y="16" text-anchor="middle" fill="var(--ink)" font-family="Georgia, serif" font-size="12.5" font-weight="700">${escapeHTML(title)}</text>` : ''}
      ${cells.join('')}
    </svg>
  `.trim();
}

export function renderPixelGridSVG(matrix = [], {
  highlight = null,
  cellSize = 28,
  showNumbers = true,
  palette = 'teal',
} = {}) {
  const rows = Array.isArray(matrix) ? matrix.length : 0;
  const cols = rows > 0 && Array.isArray(matrix[0]) ? matrix[0].length : 0;
  if (!rows || !cols) return '';

  const cs = Math.max(14, Number(cellSize) || 28);
  const pad = 6;
  const w = cols * cs + pad * 2;
  const h = rows * cs + pad * 2;
  const flat = matrix.flat().map(Number).filter(Number.isFinite);
  const minV = flat.length ? Math.min(...flat) : 0;
  const maxV = flat.length ? Math.max(...flat) : 1;
  const span = maxV - minV || 1;

  const cellColor = (v) => {
    const t = Math.max(0, Math.min(1, (v - minV) / span));
    if (palette === 'mono') {
      const lum = Math.round(245 - t * 200);
      return `rgb(${lum}, ${lum}, ${lum})`;
    }
    if (palette === 'amber') {
      return `rgba(201, 138, 58, ${(0.1 + 0.85 * t).toFixed(2)})`;
    }
    if (palette === 'ia') {
      return `rgba(108, 79, 130, ${(0.1 + 0.85 * t).toFixed(2)})`;
    }
    if (palette === 'diverging' && minV < 0 && maxV > 0) {
      if (v >= 0) return `rgba(42, 123, 124, ${(0.12 + 0.82 * (v / maxV)).toFixed(2)})`;
      return `rgba(199, 93, 58, ${(0.12 + 0.82 * (Math.abs(v) / Math.abs(minV))).toFixed(2)})`;
    }
    return `rgba(42, 123, 124, ${(0.08 + 0.86 * t).toFixed(2)})`;
  };

  const rects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = Number(matrix[r]?.[c]) || 0;
      const x = pad + c * cs;
      const y = pad + r * cs;
      const t = (v - minV) / span;
      const txtCol = t > 0.62 ? '#FFFDF8' : 'var(--ink)';
      rects.push(`<rect x="${x}" y="${y}" width="${cs}" height="${cs}" rx="3" fill="${cellColor(v)}" stroke="var(--border)" stroke-width="1"/>`);
      if (showNumbers) {
        rects.push(`<text x="${x + cs / 2}" y="${y + cs / 2 + 3.5}" text-anchor="middle" fill="${txtCol}" font-family="ui-monospace, monospace" font-size="${Math.max(8.5, Math.min(11, cs * 0.36)).toFixed(1)}" font-weight="700">${fmtNum(v, 1)}</text>`);
      }
    }
  }

  let hiSvg = '';
  if (highlight) {
    const hr = Number(highlight.row ?? highlight.r ?? highlight.y ?? 0);
    const hc = Number(highlight.col ?? highlight.c ?? highlight.x ?? 0);
    const hRows = Number(highlight.rows ?? highlight.h ?? 1);
    const hCols = Number(highlight.cols ?? highlight.w ?? 1);
    hiSvg = `<rect x="${pad + hc * cs}" y="${pad + hr * cs}" width="${hCols * cs}" height="${hRows * cs}" rx="4" fill="none" stroke="var(--ml)" stroke-width="2.6"/>`;
  }

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Rejilla de píxeles o convolución">
      ${rects.join('')}
      ${hiSvg}
    </svg>
  `.trim();
}

export function renderBoxesSVG({
  width = 320,
  height = 200,
  boxes = [],
  keptIds = new Set(),
  suppressedIds = new Set(),
} = {}) {
  const w = Math.max(160, Number(width) || 320);
  const h = Math.max(120, Number(height) || 200);
  const kept = keptIds instanceof Set ? keptIds : new Set(keptIds || []);
  const supp = suppressedIds instanceof Set ? suppressedIds : new Set(suppressedIds || []);

  const boxSvg = (boxes || []).map(b => {
    const id = b?.id ?? '';
    const isKept = kept.has(id);
    const isSupp = supp.has(id);
    const stroke = isKept ? 'var(--ok)' : isSupp ? 'var(--bad)' : (b?.color || 'var(--bi)');
    const dash = isSupp ? 'stroke-dasharray="5 4"' : '';
    const op = isSupp ? '0.48' : '0.95';
    const x = Number(b?.x) || 0;
    const y = Number(b?.y) || 0;
    const bw = Math.max(8, Number(b?.w) || 20);
    const bh = Math.max(8, Number(b?.h) || 20);
    const conf = b?.score ?? b?.confidence;
    const tagText = `${b?.label || id}${conf !== undefined ? ` ${fmtNum(conf, 2)}` : ''}`;

    return `
      <g opacity="${op}">
        <rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="4" fill="${isKept ? 'var(--ok-soft)' : 'none'}" stroke="${stroke}" stroke-width="${isKept ? 2.8 : 2}" ${dash}/>
        <rect x="${x}" y="${Math.max(2, y - 16)}" width="${Math.min(w - x - 2, Math.max(46, tagText.length * 6.8 + 10))}" height="15" rx="3" fill="${stroke}"/>
        <text x="${x + 5}" y="${Math.max(12.5, y - 5)}" fill="var(--on-accent)" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">${escapeHTML(tagText)}</text>
      </g>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Cajas de detección de objetos">
      <rect x="0" y="0" width="${w}" height="${h}" rx="8" fill="var(--sea-1)" stroke="var(--border-strong)" stroke-width="1.4"/>
      <g stroke="var(--sea-grid)" stroke-width="1">
        <line x1="0" y1="${h * 0.25}" x2="${w}" y2="${h * 0.25}"/>
        <line x1="0" y1="${h * 0.5}" x2="${w}" y2="${h * 0.5}"/>
        <line x1="0" y1="${h * 0.75}" x2="${w}" y2="${h * 0.75}"/>
        <line x1="${w * 0.25}" y1="0" x2="${w * 0.25}" y2="${h}"/>
        <line x1="${w * 0.5}" y1="0" x2="${w * 0.5}" y2="${h}"/>
        <line x1="${w * 0.75}" y1="0" x2="${w * 0.75}" y2="${h}"/>
      </g>
      ${boxSvg}
    </svg>
  `.trim();
}

export function renderRoverGridSVG({
  rows = 4,
  cols = 5,
  policy = {},
  values = {},
  hazards = [],
  goals = [],
  start = [3, 0],
} = {}) {
  const R = Math.max(1, Number(rows) || 4);
  const C = Math.max(1, Number(cols) || 5);
  const cs = 54;
  const pad = 10;
  const w = C * cs + pad * 2;
  const h = R * cs + pad * 2;

  const toKeySet = (arr) => {
    const s = new Set();
    for (const item of arr || []) {
      if (typeof item === 'string') s.add(item);
      else if (Array.isArray(item)) s.add(`${item[0]},${item[1]}`);
      else if (item && typeof item === 'object') s.add(`${item.r ?? item.row},${item.c ?? item.col}`);
    }
    return s;
  };

  const hazardSet = toKeySet(hazards);
  const goalSet = toKeySet(goals);
  const startKey = Array.isArray(start) ? `${start[0]},${start[1]}` : `${start?.r ?? 3},${start?.c ?? 0}`;

  const getVal = (r, c) => {
    if (Array.isArray(values)) return Number(values[r]?.[c]);
    return Number(values?.[`${r},${c}`]);
  };
  const getPol = (r, c) => {
    if (Array.isArray(policy)) return policy[r]?.[c];
    return policy?.[`${r},${c}`];
  };

  const arrowMap = {
    U: '↑', N: '↑', up: '↑', '↑': '↑',
    D: '↓', S: '↓', down: '↓', '↓': '↓',
    L: '←', W: '←', left: '←', '←': '←',
    R: '→', E: '→', right: '→', '→': '→',
  };

  const cells = [];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const key = `${r},${c}`;
      const x = pad + c * cs;
      const y = pad + r * cs;
      const isHazard = hazardSet.has(key);
      const isGoal = goalSet.has(key);
      const isStart = key === startKey;
      const v = getVal(r, c);
      const pol = arrowMap[getPol(r, c)] || '';

      let fill = 'var(--surface)';
      let stroke = 'var(--border-strong)';
      if (isGoal) {
        fill = 'var(--ok-soft)';
        stroke = 'var(--ok)';
      } else if (isHazard) {
        fill = 'var(--bad-soft)';
        stroke = 'var(--bad)';
      } else if (Number.isFinite(v) && v !== 0) {
        fill = v > 0 ? 'var(--bi-soft)' : 'var(--ml-soft)';
      }

      cells.push(`<rect x="${x}" y="${y}" width="${cs - 4}" height="${cs - 4}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`);
      if (isGoal) {
        cells.push(`<text x="${x + (cs - 4) / 2}" y="${y + 24}" text-anchor="middle" fill="var(--ok)" font-size="16" font-weight="700">★</text>`);
      } else if (isHazard) {
        cells.push(`<text x="${x + (cs - 4) / 2}" y="${y + 24}" text-anchor="middle" fill="var(--bad)" font-size="15" font-weight="700">▲</text>`);
      } else if (pol) {
        cells.push(`<text x="${x + (cs - 4) / 2}" y="${y + 24}" text-anchor="middle" fill="var(--bi)" font-size="17" font-weight="700">${pol}</text>`);
      }
      if (Number.isFinite(v)) {
        cells.push(`<text x="${x + (cs - 4) / 2}" y="${y + cs - 11}" text-anchor="middle" fill="var(--ink-muted)" font-family="ui-monospace, monospace" font-size="9.5">${fmtNum(v, 2)}</text>`);
      }
      if (isStart) {
        cells.push(`<circle cx="${x + 10}" cy="${y + 10}" r="5.5" fill="var(--brass)" stroke="var(--surface)" stroke-width="1.3"/>`);
      }
    }
  }

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Cuadrícula del autómata por refuerzo">
      ${cells.join('')}
    </svg>
  `.trim();
}

export function renderDataTableHTML(rows = [], {
  maxRows = 12,
  highlightCols = [],
  badNulls = true,
} = {}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return '<div class="empty-state">Sin filas para mostrar en esta tabla.</div>';
  }

  const colSet = new Set();
  for (const row of rows) {
    if (row && typeof row === 'object') {
      for (const k of Object.keys(row)) colSet.add(k);
    }
  }
  const cols = [...colSet];
  const hiSet = new Set(highlightCols || []);
  const slice = rows.slice(0, Math.max(1, Number(maxRows) || 12));

  const isNullish = (v) =>
    v === null || v === undefined || v === '' || v === 'NULL' || v === 'NaN' || v === 'N/A' || (typeof v === 'number' && Number.isNaN(v));

  const headerHTML = cols.map(col =>
    `<th class="${hiSet.has(col) ? 'col-highlight' : ''}">${escapeHTML(col)}</th>`
  ).join('');

  const bodyHTML = slice.map(row => {
    const tds = cols.map(col => {
      const val = row?.[col];
      const nullFlag = badNulls && isNullish(val);
      const hiClass = hiSet.has(col) ? 'col-highlight' : '';
      const cls = [hiClass, nullFlag ? 'cell-null' : ''].filter(Boolean).join(' ');
      const display = nullFlag ? (val === '' || val === null || val === undefined ? 'NULL' : escapeHTML(val)) : escapeHTML(val);
      return `<td${cls ? ` class="${cls}"` : ''}>${display}</td>`;
    }).join('');
    return `<tr>${tds}</tr>`;
  }).join('');

  const footer = rows.length > slice.length
    ? `<div class="table-meta-note">Mostrando ${slice.length} de ${rows.length} filas</div>`
    : '';

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead><tr>${headerHTML}</tr></thead>
        <tbody>${bodyHTML}</tbody>
      </table>
      ${footer}
    </div>
  `.trim();
}

export function renderStarDiagramSVG({
  center = 'Ventas',
  dims = ['Producto', 'Tienda', 'Fecha', 'Cliente'],
  activeLinks = {},
  bidi = false,
  broken = false,
} = {}) {
  const w = 440;
  const h = 250;
  const cx = w / 2;
  const cy = h / 2;
  const safeDims = Array.isArray(dims) && dims.length ? dims : ['Dimensión'];
  const hasExplicitLinks = activeLinks && Object.keys(activeLinks).length > 0;

  const positions = safeDims.map((name, idx) => {
    if (safeDims.length <= 4) {
      const corners = [
        [82, 46],
        [w - 82, 46],
        [82, h - 46],
        [w - 82, h - 46],
      ];
      return { name, x: corners[idx][0], y: corners[idx][1] };
    }
    const angle = (idx / safeDims.length) * Math.PI * 2 - Math.PI / 2;
    return {
      name,
      x: cx + Math.cos(angle) * 150,
      y: cy + Math.sin(angle) * 86,
    };
  });

  const linksSvg = positions.map(p => {
    const linkVal = hasExplicitLinks ? activeLinks[p.name] : true;
    const isBroken = broken || linkVal === 'broken';
    const isInactive = linkVal === false || linkVal === 'inactive';
    const isBidi = bidi || linkVal === 'bidi';
    const stroke = isBroken ? 'var(--bad)' : isInactive ? 'var(--border-strong)' : isBidi ? 'var(--warn)' : 'var(--bi)';
    const dash = isInactive || isBroken ? 'stroke-dasharray="5 4"' : '';

    const mx = (cx + p.x) / 2;
    const my = (cy + p.y) / 2;
    const badgeText = isBroken ? '✕' : isBidi ? '1 ↔ *' : isInactive ? 'inactiva' : '1 → *';

    return `
      <g>
        <line x1="${p.x}" y1="${p.y}" x2="${cx}" y2="${cy}" stroke="${stroke}" stroke-width="2.4" ${dash}/>
        <rect x="${mx - 24}" y="${my - 10}" width="48" height="18" rx="9" fill="var(--surface)" stroke="${stroke}" stroke-width="1.2"/>
        <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="${stroke}" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">${badgeText}</text>
      </g>
    `;
  }).join('');

  const dimBoxes = positions.map(p => `
    <g transform="translate(${p.x}, ${p.y})">
      <rect x="-58" y="-20" width="116" height="40" rx="8" fill="var(--surface)" stroke="var(--bi)" stroke-width="1.6"/>
      <text x="0" y="-2" text-anchor="middle" fill="var(--ink-muted)" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">DIM (1)</text>
      <text x="0" y="12" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${escapeHTML(String(p.name).slice(0, 14))}</text>
    </g>
  `).join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Diagrama en estrella del modelo tabular">
      ${linksSvg}
      ${dimBoxes}
      <g transform="translate(${cx}, ${cy})">
        <rect x="-66" y="-26" width="132" height="52" rx="10" fill="${broken ? 'var(--bad-soft)' : 'var(--brass-soft)'}" stroke="${broken ? 'var(--bad)' : 'var(--brass)'}" stroke-width="2.2"/>
        <text x="0" y="-5" text-anchor="middle" fill="${broken ? 'var(--bad)' : 'var(--ink-muted)'}" font-family="ui-monospace, monospace" font-size="9" font-weight="700">HECHOS (*)</text>
        <text x="0" y="13" text-anchor="middle" fill="var(--ink)" font-family="Georgia, serif" font-size="13.5" font-weight="700">${escapeHTML(String(center).slice(0, 16))}</text>
      </g>
    </svg>
  `.trim();
}
