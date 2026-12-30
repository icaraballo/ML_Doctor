import {
  rollingAverage,
  detectAnomalies,
  histogramBins,
  iqrOutliers,
  pearsonCorr,
  decompositionTree,
  simpsonParadoxBreakdown,
  evalDashboardLoad,
  evalConnectionMode,
  evalIncrementalFolding,
  applyRLS,
  perfAnalyzerBreakdown,
} from '../../engine/math-bi.js';
import { mulberry32, randNorm } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
  renderLineChartSVG,
  renderBarChartSVG,
  renderScatterLineSVG,
  renderDataTableHTML,
} from '../charts.js';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj ?? {}));
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

const MODE_DEFAULTS = {
  'moving-avg': { window: 1 },
  anomaly: { sensitivity: 15, window: 5 },
  histogram: { bins: 3 },
  outliers: { excludeOutliers: false, showMedian: false },
  correlation: { removeOutlierPoint: false },
  decomp: { splitDim: 'region' },
  visual: { visualType: 'radar' },
  kpi: { showTarget: false, showTrend: false, showContext: false },
  misleading: { zeroBaseline: false, fullPeriod: false },
  clutter: { visualCount: 11, removeRadar: false, remove3D: false, clearHierarchy: false },
  filters: { filterScope: 'visual' },
  panel: { format: 'dashboard' },
  bookmarks: { keepDataState: false, clearUnwantedFilter: false, buttonAction: false },
  simpson: { view: 'total', decision: 'Norte' },
  connection: { mode: 'directquery' },
  incremental: { incremental: false, preserveFolding: false },
  rls: { role: 'none' },
  perf: { starSchema: false, dropUnusedCols: false, optimizeDax: false },
};

function getMode(mission) {
  return mission?.config?.mode || 'moving-avg';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS['moving-avg'];
  return clone({ ...base, ...(mission?.defaults || {}) });
}

function evaluateMovingAvg(mission, s, seed) {
  const cfg = mission?.config || {};
  const rng = mulberry32(seed);
  const n = 28;
  const values = [];
  for (let t = 0; t < n; t++) {
    const trend = 50 + 0.8 * t + 6 * Math.sin((2 * Math.PI * t) / 14);
    values.push(trend + randNorm(rng, 0, 5.2));
  }
  const window = Math.round(clamp(s.window, 1, 12));
  const ma = rollingAverage(values, window);

  // Rugosidad (desviación de diferencias consecutivas)
  const diffs = [];
  for (let i = 1; i < ma.length; i++) {
    if (ma[i] !== null && ma[i - 1] !== null) diffs.push(Math.abs(ma[i] - ma[i - 1]));
  }
  const avgDiff = diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 0;

  const minW = cfg.minWindow ?? 3;
  const maxW = cfg.maxWindow ?? 6;
  const passed = window >= minW && window <= maxW;

  return {
    passed,
    score: passed ? 97 : clamp(Math.round(75 - Math.abs(window - (minW + maxW) * 0.5) * 10), 15, 78),
    metrics: [
      { label: 'Ventana (días)', value: String(window), good: passed },
      { label: 'Variación media paso', value: fmtNum(avgDiff, 2), good: avgDiff <= 3.6 && window <= maxW },
    ],
    feedback: passed
      ? `Ventana de ${window} periodos suaviza los picos aleatorios (salto medio ${fmtNum(avgDiff, 2)}) sin ocultar los cambios de tendencia.`
      : window < minW
        ? `Con ventana = ${window} el ruido diario sigue intacto (salto medio ${fmtNum(avgDiff, 2)}). Amplía la ventana entre ${minW} y ${maxW}.`
        : `Con ventana = ${window} la curva se aplana y retrasa demasiado la señal real. Reduce la ventana a ${minW}–${maxW}.`,
    hint: `Busca una ventana intermedia (${minW}–${maxW}) que amortigüe los altibajos diarios sin quedarse atrás en los giros de tendencia.`,
    data: { mode: 'moving-avg', values, ma, window },
  };
}

function evaluateAnomaly(mission, s, seed) {
  const cfg = mission?.config || {};
  const rng = mulberry32(seed);
  let values = [];
  let planted = [];
  if (Array.isArray(cfg.series) && cfg.series.length >= 8) {
    values = cfg.series.slice();
    // Calcula los índices reales que se desvían claramente de la mediana local
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const med = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    const devs = values.map((v, i) => ({ i, d: Math.abs(v - med) })).sort((a, b) => b.d - a.d);
    const expectedCount = cfg.expectedAnomalies ?? 2;
    planted = devs.slice(0, expectedCount).map((x) => x.i);
  } else {
    planted = Array.isArray(cfg.plantedAnomalies) ? cfg.plantedAnomalies : [8, 18, 26];
    const plantedSetGen = new Set(planted);
    for (let i = 0; i < 32; i++) {
      let v = 100 + 8 * Math.sin(i / 4) + randNorm(rng, 0, 2.5);
      if (plantedSetGen.has(i)) v += i % 2 === 0 ? 10 : -10;
      values.push(v);
    }
  }
  const plantedSet = new Set(planted);

  const sensitivity = Math.round(clamp(s.sensitivity, 10, 95));
  const window = Math.round(clamp(s.window, 3, 11));
  const det = detectAnomalies(values, { sensitivity, window });

  const detSet = new Set(det.anomalyIndices);
  let tp = 0;
  let fp = 0;
  for (const idx of detSet) {
    if (plantedSet.has(idx)) tp++;
    else fp++;
  }
  const recall = tp / Math.max(1, planted.length);
  const minRecall = cfg.minRecall ?? 0.8;
  const maxFP = cfg.maxFalseAlarms ?? 2;
  const minSensOk = cfg.minSensitivity === undefined || sensitivity >= cfg.minSensitivity;
  const maxSensOk = cfg.maxSensitivity === undefined || sensitivity <= cfg.maxSensitivity;
  const passed = recall >= minRecall && fp <= maxFP && minSensOk && maxSensOk;

  return {
    passed,
    score: passed ? 97 : clamp(Math.round(recall * 60 + Math.max(0, 30 - fp * 10)), 10, 80),
    metrics: [
      { label: 'Sensibilidad', value: `${sensitivity}%`, good: null },
      { label: 'Anomalías marcadas', value: String(det.count), good: null },
      { label: 'Picos reales captados', value: `${tp}/${planted.length}`, good: recall >= minRecall },
      { label: 'Falsas alarmas', value: String(fp), good: fp <= maxFP },
    ],
    feedback: passed
      ? `Con sensibilidad ${sensitivity}% (y ventana ${window}) la banda se ajusta justo para capturar ${tp}/${planted.length} picos anómalos con solo ${fp} falsa(s) alarma(s). Recuerda: mayor sensibilidad = banda más estrecha = más anomalías.`
      : `Sensibilidad ${sensitivity}% marca ${det.count} punto(s) (${tp}/${planted.length} picos reales y ${fp} falsas alarmas). ${tp < planted.length ? 'Aumenta la sensibilidad para estrechar la banda y detectar los picos reales.' : 'Demasiada sensibilidad estrechó tanto la banda que dispara falsas alarmas; bájala un poco.'}`,
    hint: `Más sensibilidad estrecha la banda esperada y marca MÁS anomalías. Prueba sensibilidad entre 55% y 80%.`,
    data: { mode: 'anomaly', values, det, sensitivity, window, planted },
  };
}

function evaluateHistogram(mission, s, seed) {
  const cfg = mission?.config || {};
  const rng = mulberry32(seed);
  const values = [];
  for (let i = 0; i < 65; i++) values.push(randNorm(rng, 22, 3.2));
  for (let i = 0; i < 65; i++) values.push(randNorm(rng, 44, 3.4));

  const bins = Math.round(clamp(s.bins, 2, 20));
  const res = histogramBins(values, bins);

  const minBins = cfg.minBins ?? 7;
  const maxBins = cfg.maxBins ?? 15;
  const expectedModality = cfg.expectedModality || 'bimodal';
  const passed = bins >= minBins && bins <= maxBins && res.modalityHint === expectedModality;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((res.modalityHint === expectedModality ? 55 : 15) + (bins >= minBins && bins <= maxBins ? 30 : 0)), 10, 78),
    metrics: [
      { label: 'Intervalos (bins)', value: String(bins), good: bins >= minBins && bins <= maxBins },
      { label: 'Forma detectada', value: res.modalityHint, good: res.modalityHint === expectedModality },
    ],
    feedback: passed
      ? `Con ${bins} barras se distinguen claramente dos campanas separadas (${res.modalityHint}): dos grupos operativos distintos mezclados en la media.`
      : `Con ${bins} barras la distribución parece "${res.modalityHint}". ${bins < minBins ? 'Muy pocas barras funden dos picos reales en uno solo.' : bins > maxBins ? 'Demasiadas barras fragmentan el histograma en dientes ruidosos.' : ''}`,
    hint: `Ajusta entre ${minBins} y ${maxBins} intervalos para revelar los dos picos (distribución bimodal) sin fragmentar los datos.`,
    data: { mode: 'histogram', res, bins },
  };
}

function evaluateOutliers(mission, s, seed) {
  const rng = mulberry32(seed);
  const values = [];
  for (let i = 0; i < 30; i++) values.push(Math.round(45 + randNorm(rng, 0, 5)));
  values.push(420, 510); // valores atípicos extremos

  const res = iqrOutliers(values);
  const excludeOutliers = Boolean(s.excludeOutliers);
  const showMedian = Boolean(s.showMedian);
  const passed = excludeOutliers && showMedian;

  return {
    passed,
    score: passed ? 98 : (excludeOutliers || showMedian ? 50 : 15),
    metrics: [
      { label: 'Media con atípicos', value: fmtNum(res.meanWith, 1), good: null },
      { label: 'Media sin atípicos', value: fmtNum(res.meanWithout, 1), good: excludeOutliers },
      { label: 'Mediana (Q2)', value: fmtNum(res.median, 1), good: showMedian },
      { label: 'Atípicos IQR (> ' + fmtNum(res.upperFence, 0) + ')', value: String(res.outliers.length), good: null },
    ],
    feedback: passed
      ? `La regla IQR (Q3 + 1.5·IQR = ${fmtNum(res.upperFence, 1)}) aísla ${res.outliers.length} extremos (${res.outliers.join(', ')}): la media cae de ${fmtNum(res.meanWith, 1)} a ${fmtNum(res.meanWithout, 1)}, alineada con la mediana (${fmtNum(res.median, 1)}).`
      : `Sin filtrar atípicos o mostrar la mediana, los ${res.outliers.length} valores extremos arrastran la media a ${fmtNum(res.meanWith, 1)} cuando el valor típico (mediana) es ${fmtNum(res.median, 1)}.`,
    hint: `Activa el filtro de atípicos por regla IQR y muestra la mediana junto a la media para no distorsionar el resumen.`,
    data: { mode: 'outliers', res, excludeOutliers, showMedian },
  };
}

function evaluateCorrelation(mission, s, seed) {
  const rng = mulberry32(seed);
  const xs = [];
  const ys = [];
  for (let i = 0; i < 24; i++) {
    xs.push(10 + i * 1.1 + randNorm(rng, 0, 1.5));
    ys.push(40 + randNorm(rng, 0, 6));
  }
  // 1 punto palanca extremo que fabrica falsa correlación lineal alta
  xs.push(95);
  ys.push(155);

  const removeOutlierPoint = Boolean(s.removeOutlierPoint);
  const fullCorr = pearsonCorr(xs, ys);
  const cleanCorr = pearsonCorr(xs.slice(0, -1), ys.slice(0, -1));
  const active = removeOutlierPoint ? cleanCorr : fullCorr;
  const passed = removeOutlierPoint;

  return {
    passed,
    score: passed ? 98 : 20,
    metrics: [
      { label: 'Pearson r', value: fmtNum(active.r, 3), good: passed },
      { label: 'r² explicado', value: `${fmtNum(active.r2 * 100, 1)}%`, good: null },
      { label: 'r con el punto extremo', value: fmtNum(fullCorr.r, 3), good: null },
    ],
    feedback: passed
      ? `Al quitar el único punto extremo (95, 155), la correlación se desploma de r = ${fmtNum(fullCorr.r, 3)} (r²=${fmtNum(fullCorr.r2 * 100, 0)}%) a r = ${fmtNum(cleanCorr.r, 3)} (sin relación real).`
      : `Ese r = ${fmtNum(fullCorr.r, 3)} es un espejismo fabricado por un único punto lejano (95, 155). Quítalo para ver si el resto de la nube guarda relación real.`,
    hint: `Nunca te fíes de r / r² sin mirar el diagrama de dispersión: un solo punto extremo puede fingir una fuerte correlación.`,
    data: { mode: 'correlation', xs, ys, removeOutlierPoint, active, fullCorr, cleanCorr },
  };
}

function evaluateDecomp(mission, s) {
  const cfg = mission?.config || {};
  const rows = cfg.rows || [
    { plan: 'Mensual', canal: 'Web', region: 'Norte', churn: 42 },
    { plan: 'Mensual', canal: 'App', region: 'Sur', churn: 38 },
    { plan: 'Mensual', canal: 'Tienda', region: 'Norte', churn: 29 },
    { plan: 'Anual', canal: 'Web', region: 'Sur', churn: 8 },
    { plan: 'Anual', canal: 'Tienda', region: 'Norte', churn: 6 },
    { plan: 'Trimestral', canal: 'App', region: 'Sur', churn: 17 },
  ];
  const dims = Array.isArray(cfg.dimensions) && cfg.dimensions.length ? cfg.dimensions : ['plan', 'canal', 'region'];
  const valueCol = cfg.valueCol || 'churn';
  const res = decompositionTree(rows, dims, valueCol);
  const splitDim = s.splitDim || dims[0] || 'region';
  const expectedDim = cfg.targetDim || res.topDriver?.dim || dims[0];
  const passed = splitDim === expectedDim;

  const chosenLevel = res.levels.find((l) => l.dim === splitDim) || res.levels[0];

  return {
    passed,
    score: passed ? 98 : 30,
    metrics: [
      { label: 'Total fugas', value: String(res.rootTotal), good: null },
      { label: 'Causa #1 real', value: `${res.topDriver?.dim}: ${res.topDriver?.key} (${res.topDriver?.share}%)`, good: passed },
      { label: 'Dimensión elegida', value: splitDim, good: passed },
    ],
    feedback: passed
      ? `El árbol de descomposición señala "${res.topDriver?.dim} = ${res.topDriver?.key}" como el mayor foco de fuga (${res.topDriver?.value} casos, ${res.topDriver?.share}% del total).`
      : `Desglosar por "${splitDim}" reparte las fugas de forma más uniforme (máximo ${chosenLevel?.branches[0]?.share}%). Explora las otras dimensiones para encontrar el impulsor dominante.`,
    hint: `Compara el porcentaje de la rama principal en cada dimensión: la de mayor peso concentrado es el impulsor principal de la fuga.`,
    data: { mode: 'decomp', res, chosenLevel, splitDim },
  };
}

function evaluateVisual(mission, s) {
  const cfg = mission?.config || {};
  const goal = cfg.goal || 'compare'; // 'trend'|'compare'|'relation'|'part-to-whole'|'single-kpi'|'exact-lookup'
  const visualType = s.visualType || 'radar';

  const expectedByGoal = {
    trend: 'line',
    compare: 'bar',
    relation: 'scatter',
    'part-to-whole': 'pie',
    'single-kpi': 'kpi',
    'exact-lookup': 'table',
  };
  const expected = cfg.expectedVisual || expectedByGoal[goal] || 'bar';
  const passed = visualType === expected;

  return {
    passed,
    score: passed ? 98 : (visualType === 'radar' ? 10 : 30),
    metrics: [
      { label: 'Visual elegido', value: visualType, good: passed },
      { label: 'Objetivo analítico', value: goal, good: null },
    ],
    feedback: passed
      ? `Elección limpia: "${visualType}" transmite con máxima precisión el objetivo "${goal}".`
      : visualType === 'radar'
        ? `Los gráficos de radar distorsionan áreas y dificultan comparar magnitudes entre ejes. Mejor barras ordenadas o líneas según el objetivo.`
        : `"${visualType}" no es el visual más eficaz para "${goal}". Piensa qué codificación visual (longitud, posición, línea temporal, cifra exacta) lee mejor el ojo humano.`,
    hint: goal === 'trend'
      ? `Evolución en el tiempo → Gráfico de líneas.`
      : goal === 'compare'
        ? `Comparar categorías por magnitud → Gráfico de barras (ordenadas).`
        : goal === 'relation'
          ? `Relación entre dos variables numéricas → Gráfico de dispersión (scatter).`
          : goal === 'single-kpi'
            ? `Un indicador clave con objetivo → Tarjeta KPI.`
            : `Consulta de valores exactos fila a fila → Tabla / Matriz.`,
    data: { mode: 'visual', visualType, goal },
  };
}

function evaluateKPI(mission, s) {
  const showTarget = Boolean(s.showTarget);
  const showTrend = Boolean(s.showTrend);
  const showContext = Boolean(s.showContext);
  const res = evalDashboardLoad({
    visualCount: 4,
    kpiHasTarget: showTarget,
    hasActionContext: showTrend && showContext,
  });
  const passed = showTarget && showTrend && showContext;

  return {
    passed,
    score: res.clarityScore,
    metrics: [
      { label: 'Claridad KPI', value: `${res.clarityScore}/100`, good: passed },
      { label: 'Objetivo / Meta', value: showTarget ? 'Visible ✓' : 'Falta', good: showTarget },
      { label: 'Tendencia + Contexto', value: showTrend && showContext ? 'Completos ✓' : 'Incompletos', good: showTrend && showContext },
    ],
    feedback: passed
      ? `KPI accionable (claridad ${res.clarityScore}/100): muestra cifra actual, meta objetivo, tendencia reciente y contexto para decidir.`
      : res.issues.join(' '),
    hint: `Un número aislado no dice si vas bien o mal: añade meta objetivo, variación/tendencia y contexto comparativo.`,
    data: { mode: 'kpi', res, showTarget, showTrend, showContext },
  };
}

function evaluateMisleading(mission, s) {
  const zeroBaseline = Boolean(s.zeroBaseline);
  const fullPeriod = Boolean(s.fullPeriod);
  const res = evalDashboardLoad({
    visualCount: 3,
    truncatedAxis: !zeroBaseline,
    hasActionContext: fullPeriod,
  });
  const passed = zeroBaseline && fullPeriod;

  return {
    passed,
    score: passed ? 98 : clamp(res.clarityScore, 10, 75),
    metrics: [
      { label: 'Eje Y desde cero', value: zeroBaseline ? 'Honesto (0)' : 'Truncado (94–100)', good: zeroBaseline },
      { label: 'Ventana temporal', value: fullPeriod ? 'Completa (12 meses)' : 'Recortada (cherry-pick)', good: fullPeriod },
      { label: 'Engaño visual', value: res.misleading || !fullPeriod ? 'Sí' : 'No', good: passed },
    ],
    feedback: passed
      ? `Gráfico honesto: eje desde 0 y serie completa muestran la variación real sin exagerar diferencias de apenas 2%.`
      : `${!zeroBaseline ? 'El eje truncado en 94 hace que una diferencia de 2 puntos parezca el triple. ' : ''}${!fullPeriod ? 'Recortar la ventana oculta la caída de los meses previos (cherry-picking).' : ''}`,
    hint: `En gráficos de barras empieza siempre el eje en 0 y muestra el periodo completo sin recortar meses incómodos.`,
    data: { mode: 'misleading', res, zeroBaseline, fullPeriod },
  };
}

function evaluateClutter(mission, s) {
  const cfg = mission?.config || {};
  const visualCount = Math.round(clamp(s.visualCount, 1, 14));
  const removeRadar = Boolean(s.removeRadar);
  const remove3D = Boolean(s.remove3D);
  const clearHierarchy = Boolean(s.clearHierarchy);

  const res = evalDashboardLoad({
    visualCount,
    hasRadar: !removeRadar,
    kpiHasTarget: clearHierarchy,
    hasActionContext: !remove3D,
  });

  const maxV = cfg.maxVisuals ?? 6;
  const minV = cfg.minVisuals ?? 2;
  const passed = visualCount <= maxV && visualCount >= minV && removeRadar && remove3D && clearHierarchy;

  return {
    passed,
    score: passed ? 98 : clamp(res.clarityScore, 10, 78),
    metrics: [
      { label: 'Visuales página', value: String(visualCount), good: visualCount <= maxV && visualCount >= minV },
      { label: 'Tiempo lectura est.', value: `${fmtNum(res.cognitiveLoadSec, 1)} s`, good: res.cognitiveLoadSec <= 6 },
      { label: 'Claridad diseño', value: `${res.clarityScore}/100`, good: passed },
    ],
    feedback: passed
      ? `Menos es más: ${visualCount} visuales limpios (sin radar ni 3D, con jerarquía visual clara) se entienden en ${fmtNum(res.cognitiveLoadSec, 1)} s.`
      : res.issues.length ? res.issues.join(' ') : `Ajusta los visuales entre ${minV} y ${maxV} y limpia ruido decorativo.`,
    hint: `Aplica la regla de los 5 segundos: ≤ ${maxV} visuales por página, sin efectos 3D ni radares, y jerarquía clara arriba-izquierda.`,
    data: { mode: 'clutter', res, visualCount, removeRadar, remove3D, clearHierarchy },
  };
}

function evaluateFilters(mission, s) {
  const cfg = mission?.config || {};
  const filterScope = s.filterScope || 'visual';
  const expectedScope = cfg.expectedScope || cfg.targetScope || 'page';
  const passed = filterScope === expectedScope;

  return {
    passed,
    score: passed ? 98 : 30,
    metrics: [
      { label: 'Alcance filtro', value: filterScope, good: passed },
      { label: 'Gráficos afectados', value: filterScope === 'visual' ? '1 de 4 (esta pág.)' : filterScope === 'page' ? '4 de 4 (esta pág.)' : '12 de 12 (todas págs.)', good: passed },
    ],
    feedback: passed
      ? `Alcance "${filterScope}" configurado: aplica el filtro exactamente donde se necesita sin desincronizar el resto.`
      : `Con alcance "${filterScope}", ${filterScope === 'visual' ? 'solo cambia 1 gráfico y los demás de la misma página contradicen la cifra' : filterScope === 'report' ? 'filtras también páginas históricas que debían permanecer globales' : 'no coincide con el alcance pedido (' + expectedScope + ')'}.`,
    hint: `En el panel de Filtros: "Este visual" afecta a 1 gráfico, "Esta página" coordina toda la vista actual y "Todas las páginas" recorre el informe entero.`,
    data: { mode: 'filters', filterScope, expectedScope },
  };
}

function evaluatePanel(mission, s) {
  const cfg = mission?.config || {};
  const format = s.format || 'dashboard';
  const expected = cfg.expectedFormat || 'report-drillthrough';
  const passed = format === expected;

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Artefacto elegido', value: format, good: passed },
      { label: 'Objetivo', value: expected, good: null },
    ],
    feedback: passed
      ? `Formato "${format}" correcto para la necesidad operativa planteada.`
      : `Elegiste "${format}", pero ${expected === 'dashboard' ? 'necesitas un Panel ejecutivo de 1 sola página con pines de varios informes y alertas' : expected === 'report-drillthrough' ? 'necesitas un Informe multipágina con obtención de detalles (drillthrough) para investigar por fila' : 'necesitas una Página de información sobre herramientas (Tooltip) al pasar el ratón'}.`,
    hint: `Panel (Dashboard) = resumen 1 página + alertas en Servicio; Informe + Drillthrough = exploración detallada; Tooltip = tarjeta emergente al pasar el cursor.`,
    data: { mode: 'panel', format, expected },
  };
}

function evaluateBookmarks(mission, s) {
  const keepDataState = Boolean(s.keepDataState);
  const clearUnwantedFilter = Boolean(s.clearUnwantedFilter);
  const buttonAction = Boolean(s.buttonAction);
  const passed = keepDataState && clearUnwantedFilter && buttonAction;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((keepDataState ? 30 : 0) + (clearUnwantedFilter ? 30 : 0) + (buttonAction ? 30 : 0)), 10, 75),
    metrics: [
      { label: 'Estado Datos', value: keepDataState ? 'Capturado ✓' : 'Sin marcar', good: keepDataState },
      { label: 'Filtro residual', value: clearUnwantedFilter ? 'Limpio ✓' : 'Atascado', good: clearUnwantedFilter },
      { label: 'Botón enlazado', value: buttonAction ? 'Acción Marcador ✓' : 'Sin acción', good: buttonAction },
    ],
    feedback: passed
      ? `Marcador operativo: limpia filtros no deseados, guarda la propiedad "Datos" y está conectado al botón de navegación.`
      : `Falta calibrar el marcador: ${!clearUnwantedFilter ? 'limpia el filtro residual antes de actualizar, ' : ''}${!keepDataState ? 'activa la captura de Datos, ' : ''}${!buttonAction ? 'asigna el marcador a la acción del botón.' : ''}`,
    hint: `Para que un marcador funcione como vista guardada: limpia filtros sobrantes antes de guardar, marca "Datos" y vincula la acción del botón al marcador.`,
    data: { mode: 'bookmarks', keepDataState, clearUnwantedFilter, buttonAction },
  };
}

function evaluateSimpson(mission, s) {
  const cfg = mission?.config || {};
  const data = cfg.data || [
    { city: 'Norte', segment: 'Hogar', lost: 12, total: 100 },     // 12%
    { city: 'Sur', segment: 'Hogar', lost: 36, total: 400 },       // 9% -> Norte peor en Hogar
    { city: 'Norte', segment: 'Empresa', lost: 140, total: 500 },  // 28%
    { city: 'Sur', segment: 'Empresa', lost: 24, total: 100 },     // 24% -> Norte peor en Empresa
  ];
  const res = simpsonParadoxBreakdown(data);
  const view = s.view || 'total';
  const decision = s.decision || 'Sur';
  const expectedDecision = cfg.expectedDecision || (Array.isArray(cfg.decisions) ? 'inspect-segments' : res.segmentLeader) || 'Norte';
  const passed = view === 'segmented' && decision === expectedDecision;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((view === 'segmented' ? 45 : 10) + (decision === expectedDecision ? 40 : 0)), 10, 78),
    metrics: [
      { label: 'Líder fuga agregado', value: res.aggregatedLeader || '—', good: null },
      { label: 'Líder fuga por segmento', value: res.segmentLeader || '—', good: passed },
      { label: 'Paradoja Simpson', value: res.paradoxDetected ? 'Detectada!' : 'No', good: null },
      { label: 'Vista actual', value: view === 'segmented' ? 'Segmentada ✓' : 'Total agregada', good: view === 'segmented' },
    ],
    feedback: passed
      ? `¡Paradoja de Simpson resuelta! En agregado "${res.aggregatedLeader}" parecía tener mayor tasa de fuga, pero al desagregar por segmento "${res.segmentLeader}" lidera la fuga tanto en Hogar como en Empresa.`
      : `${view !== 'segmented' ? 'La vista total agregada invierte la tendencia real por distinto peso de segmentos. Cambia a vista segmentada. ' : ''}Revisa las tasas dentro de cada segmento para elegir correctamente dónde actuar.`,
    hint: `Cambia a vista segmentada y comprueba qué ciudad tiene mayor tasa de fuga dentro de CADA segmento por separado.`,
    data: { mode: 'simpson', res, view, decision },
  };
}

function evaluateConnection(mission, s) {
  const cfg = mission?.config || {};
  const needsRealTime = Boolean(cfg.needsRealTime);
  const inFabric = Boolean(cfg.inFabric);
  const datasetGB = cfg.datasetGB ?? 1.5;
  const mode = s.mode || 'directquery';

  const res = evalConnectionMode(mode, { datasetGB, needsRealTime, inFabric });
  const expectedMode = cfg.expectedMode || (inFabric ? 'directlake' : needsRealTime ? 'directquery' : 'import');
  const passed = mode === expectedMode;

  return {
    passed,
    score: passed ? 98 : 30,
    metrics: [
      { label: 'Modo elegido', value: mode, good: passed },
      { label: 'Latencia clic', value: `${res.clickLatencyMs} ms`, good: res.fastInteraction },
      { label: 'Peso archivo .pbix', value: `${res.fileSizeMB} MB`, good: null },
      { label: 'Frescura datos', value: res.freshnessMin === 0 ? 'Tiempo real' : `Cada ${res.freshnessMin} min`, good: null },
    ],
    feedback: passed
      ? res.note
      : `${res.note} Para este escenario (${inFabric ? 'entorno Fabric' : needsRealTime ? 'requiere tiempo real estricto' : 'interacción ultrarrápida'}), el modo adecuado es "${expectedMode}".`,
    hint: `Recuerda: Import comprime en VertiPaq y es el más rápido al interactuar; DirectQuery pesa poco y da tiempo real pero consulta al origen en cada clic; Direct Lake une lo mejor en Microsoft Fabric.`,
    data: { mode: 'connection', res, connMode: mode, needsRealTime, inFabric, datasetGB },
  };
}

function evaluateIncremental(mission, s) {
  const cfg = mission?.config || {};
  const incremental = Boolean(s.incremental);
  const preserveFolding = Boolean(s.preserveFolding);
  const res = evalIncrementalFolding({
    totalYears: cfg.totalYears ?? 5,
    refreshDays: cfg.refreshDays ?? 7,
    foldingBroken: !preserveFolding,
    incremental,
  });

  const passed = incremental && preserveFolding;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((incremental ? 40 : 10) + (preserveFolding ? 40 : 10)), 10, 78),
    metrics: [
      { label: 'Filas escaneadas', value: `${res.rowsScannedPct}%`, good: res.rowsScannedPct < 5 },
      { label: 'Tiempo refresco', value: `${res.refreshMinutes} min`, good: res.refreshMinutes < 2 },
      { label: 'Query Folding', value: res.foldsToDB ? 'Intacto (SQL) ✓' : 'Roto (en memoria)', good: res.foldsToDB },
    ],
    feedback: passed
      ? `Con actualización incremental (últimos ${cfg.refreshDays ?? 7} días) y Query Folding intacto, solo se escanea el ${res.rowsScannedPct}% del histórico en ${res.refreshMinutes} min.`
      : `${!preserveFolding ? 'Rompiste el Query Folding: el filtro RangeStart/RangeEnd no baja al origen y escanea el 100%. ' : ''}${!incremental ? 'Sin actualización incremental recargas todos los años completos cada vez.' : ''}`,
    hint: `Activa la actualización incremental y mantén pasos compatibles con Query Folding para delegar el filtro de fechas al motor SQL origen.`,
    data: { mode: 'incremental', res, incremental, preserveFolding },
  };
}

function evaluateRLS(mission, s) {
  const cfg = mission?.config || {};
  const userRegion = cfg.userRegion || 'Norte';
  const rows = cfg.rows || [
    { id: 1, region: 'Norte', ventas: 420 },
    { id: 2, region: 'Norte', ventas: 310 },
    { id: 3, region: 'Sur', ventas: 540 },
    { id: 4, region: 'Este', ventas: 280 },
  ];
  const role = s.role || 'none';
  const roleRules = {
    [userRegion]: role === 'region-only' ? userRegion : role === 'all' ? '*' : 'NO_FILTER',
  };
  const res = applyRLS(rows, userRegion, roleRules);
  const leakedForeign = res.visibleRows.filter((r) => r.region !== userRegion).length;
  const passed = role === 'region-only' && leakedForeign === 0;

  return {
    passed,
    score: passed ? 98 : 15,
    metrics: [
      { label: 'Regla RLS', value: role === 'region-only' ? `[Region] = "${userRegion}"` : role === 'all' ? 'Sin restricción (*)' : 'Sin filtro', good: passed },
      { label: 'Filas visibles', value: `${res.visibleRows.length}/${res.totalRows}`, good: passed },
      { label: 'Fuga otras regiones', value: String(leakedForeign), good: leakedForeign === 0 },
    ],
    feedback: passed
      ? `RLS blindado para la dirección ${userRegion}: ve exactamente sus ${res.visibleRows.length} filas y 0 filas de otras regiones.`
      : `Fuga de seguridad: la directora de ${userRegion} está viendo ${leakedForeign} filas de otras regiones (${res.visibleRows.length}/${res.totalRows}). Aplica la regla restrictiva por región.`,
    hint: `Configura el rol RLS filtrando por la región del usuario ([Region] = "${userRegion}" o USERPRINCIPALNAME()) para garantizar 0 fugas.`,
    data: { mode: 'rls', res, userRegion, role, leakedForeign },
  };
}

function evaluatePerf(mission, s) {
  const cfg = mission?.config || {};
  const starSchema = Boolean(s.starSchema);
  const dropUnusedCols = Boolean(s.dropUnusedCols);
  const optimizeDax = Boolean(s.optimizeDax);

  const res = perfAnalyzerBreakdown({
    visualCount: cfg.visualCount ?? 6,
    measuresComplex: !optimizeDax,
    starSchema,
    unusedCols: !dropUnusedCols,
  });

  const maxMs = cfg.maxTotalMs ?? cfg.targetTotalMs ?? 1500;
  const passed = starSchema && dropUnusedCols && optimizeDax && res.totalMs <= maxMs;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round(100 - (res.totalMs - 1100) / 35), 10, 78),
    metrics: [
      { label: 'Tiempo total página', value: `${res.totalMs} ms`, good: res.totalMs <= maxMs },
      { label: 'Consulta DAX', value: `${res.daxMs} ms`, good: res.daxMs <= 450 },
      { label: 'Render visual', value: `${res.visualMs} ms`, good: null },
      { label: 'Cuello principal', value: res.bottleneck.toUpperCase(), good: passed },
    ],
    feedback: passed
      ? `Analizador de rendimiento optimizado: tiempo total = ${res.totalMs} ms (DAX ${res.daxMs} ms, Visual ${res.visualMs} ms, Otros ${res.otherMs} ms) gracias al esquema estrella, eliminación de columnas sobrantes y DAX limpio.`
      : `Carga lenta (${res.totalMs} ms, cuello en "${res.bottleneck}"). ${!optimizeDax ? 'Optimiza medidas DAX lentas (sin iteradores innecesarios). ' : ''}${!starSchema ? 'Pasa a esquema estrella. ' : ''}${!dropUnusedCols ? 'Quita columnas de alta cardinalidad sin usar.' : ''}`,
    hint: `Ataca los tres frentes del Analizador de rendimiento: modelo en estrella, quitar columnas inútiles y optimizar medidas DAX costosas.`,
    data: { mode: 'perf', res, starSchema, dropUnusedCols, optimizeDax },
  };
}

function renderVisual(vizEl, mission, state, evalResult) {
  const mode = getMode(mission);
  const d = evalResult?.data || {};

  if (mode === 'moving-avg') {
    const svg = renderLineChartSVG({
      series: [
        { name: 'Serie original', values: d.values, color: 'var(--bi)' },
        { name: `Media móvil (${d.window})`, values: d.ma, color: 'var(--ml)' },
      ],
      labels: d.values.map((_, i) => String(i + 1)),
      height: 235,
    });
    vizEl.innerHTML = `<div class="chart-frame">${svg}</div>`;
    return;
  }

  if (mode === 'anomaly') {
    const svg = renderLineChartSVG({
      series: [
        { name: 'Lectura real', values: d.values, color: 'var(--bi)' },
        { name: 'Esperado', values: d.det.expected, color: 'var(--brass)', dashed: true },
      ],
      band: { upper: d.det.upper, lower: d.det.lower, color: 'var(--bi-soft)' },
      markers: d.det.anomalyIndices.map((idx) => ({ index: idx, label: '!', color: 'var(--bad)' })),
      labels: d.values.map((_, i) => `t${i + 1}`),
      height: 245,
    });
    vizEl.innerHTML = `<div class="chart-frame">${svg}</div>`;
    return;
  }

  if (mode === 'histogram') {
    const bars = renderBarChartSVG({
      items: d.res.bins.map((b) => ({
        label: `${fmtNum(b.lo, 0)}–${fmtNum(b.hi, 0)}`,
        value: b.count,
        color: 'var(--bi)',
      })),
      height: 225,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'outliers') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'Media c/ atípicos', value: d.res.meanWith, color: 'var(--bad)' },
        { label: 'Media s/ atípicos', value: d.res.meanWithout, color: 'var(--ok)', highlight: d.excludeOutliers },
        { label: 'Mediana (Q2)', value: d.res.median, color: 'var(--bi)', highlight: d.showMedian },
      ],
      height: 215,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'correlation') {
    const n = d.removeOutlierPoint ? d.xs.length - 1 : d.xs.length;
    const pts = [];
    for (let i = 0; i < n; i++) pts.push({ x: d.xs[i], y: d.ys[i], label: 0 });
    const hi = d.removeOutlierPoint ? [] : [{ x: d.xs[d.xs.length - 1], y: d.ys[d.ys.length - 1], color: 'var(--bad)' }];
    const scatter = renderScatterLineSVG({
      points: pts,
      highlightPoints: hi,
      xLabel: 'Variable X',
      yLabel: 'Variable Y',
      height: 235,
    });
    vizEl.innerHTML = `<div class="chart-frame">${scatter}</div>`;
    return;
  }

  if (mode === 'decomp') {
    const bars = renderBarChartSVG({
      horizontal: true,
      items: (d.chosenLevel?.branches || []).map((b, i) => ({
        label: b.key,
        value: b.value,
        color: i === 0 ? 'var(--ml)' : 'var(--bi)',
      })),
      height: 210,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'visual') {
    const sample = [
      { label: 'Ene', value: 120 },
      { label: 'Feb', value: 145 },
      { label: 'Mar', value: 162 },
      { label: 'Abr', value: 190 },
    ];
    let preview = '';
    if (d.visualType === 'line') {
      preview = renderLineChartSVG({ series: [{ name: 'Evolución', values: sample.map((x) => x.value), color: 'var(--bi)' }], labels: sample.map((x) => x.label), height: 210 });
    } else if (d.visualType === 'scatter') {
      preview = renderScatterLineSVG({ points: [{ x: 1, y: 12 }, { x: 2, y: 19 }, { x: 3, y: 24 }, { x: 4, y: 31 }], xLabel: 'X', yLabel: 'Y', height: 210 });
    } else if (d.visualType === 'table') {
      preview = renderDataTableHTML(sample.map((s) => ({ Mes: s.label, Importe: `${s.value} €` })), { badNulls: false });
    } else if (d.visualType === 'kpi') {
      preview = `<div class="telemetry-panel pass"><strong>Ventas totales</strong><span style="font-size:1.8rem;font-weight:700;">617 €</span><span class="muted">Meta: 600 € (+2.8%)</span></div>`;
    } else {
      preview = renderBarChartSVG({ items: sample.map((x) => ({ ...x, color: d.visualType === 'radar' || d.visualType === 'pie' ? 'var(--brass)' : 'var(--bi)' })), height: 210 });
    }
    vizEl.innerHTML = `<div class="chart-frame">${preview}</div>`;
    return;
  }

  if (mode === 'kpi') {
    vizEl.innerHTML = `
      <div class="telemetry-panel ${evalResult.passed ? 'pass' : ''}">
        <div class="telemetry-head"><strong>Producción Solar</strong><span class="tag">${d.showTarget ? 'Meta: 1.000 MWh' : 'Sin meta'}</span></div>
        <div style="font-size:1.9rem;font-weight:700;font-family:var(--font-mono);">940 MWh</div>
        <div class="muted">${d.showTrend ? '↗ +6.2% respecto al mes pasado' : 'Sin tendencia'} · ${d.showContext ? 'Faltan 60 MWh para objetivo Q2' : 'Sin contexto de acción'}</div>
      </div>
    `;
    return;
  }

  if (mode === 'misleading') {
    const items = d.fullPeriod
      ? [
          { label: 'Ene', value: 100, color: 'var(--bi)' },
          { label: 'Feb', value: 94, color: 'var(--bi)' },
          { label: 'Mar', value: 96, color: 'var(--ml)' },
          { label: 'Abr', value: 98, color: 'var(--ml)' },
        ]
      : [
          { label: 'Mar', value: 96, color: 'var(--ml)' },
          { label: 'Abr', value: 98, color: 'var(--ml)' },
        ];
    const bars = renderBarChartSVG({
      items,
      yMin: d.zeroBaseline ? 0 : 94,
      yMax: 102,
      height: 220,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'clutter') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'Tiempo lectura (s)', value: d.res.cognitiveLoadSec, color: d.res.cognitiveLoadSec <= 6 ? 'var(--ok)' : 'var(--bad)' },
        { label: 'Claridad / 10', value: d.res.clarityScore / 10, color: 'var(--bi)' },
      ],
      height: 205,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'filters') {
    const rows = [
      { Elemento: 'Gráfico principal (Pág. 1)', Filtrado: 'Sí ✓' },
      { Elemento: 'Tarjetas restantes (Pág. 1)', Filtrado: d.filterScope === 'page' || d.filterScope === 'report' ? 'Sí ✓' : 'No (desincronizado)' },
      { Elemento: 'Páginas 2 y 3 del informe', Filtrado: d.filterScope === 'report' ? 'Sí ✓' : 'No' },
    ];
    vizEl.innerHTML = renderDataTableHTML(rows, { badNulls: false });
    return;
  }

  if (mode === 'panel') {
    const rows = [
      { Propiedad: 'Páginas', Valor: d.format === 'dashboard' ? '1 lienzo único (Servicio)' : d.format === 'report-drillthrough' ? 'Varias páginas + Drillthrough' : 'Ventana al pasar ratón' },
      { Propiedad: 'Alertas por umbral', Valor: d.format === 'dashboard' ? 'Sí (nativo en tarjetas)' : 'No' },
      { Propiedad: 'Exploración detalle por fila', Valor: d.format === 'report-drillthrough' ? 'Sí ✓' : 'Limitada' },
    ];
    vizEl.innerHTML = renderDataTableHTML(rows, { badNulls: false });
    return;
  }

  if (mode === 'bookmarks') {
    const rows = [
      { Estado: 'Filtros activos tras pulsar', Resultado: d.clearUnwantedFilter ? 'Solo vista limpia' : 'Arrastra filtro viejo de región' },
      { Estado: 'Propiedad Datos', Resultado: d.keepDataState ? 'Restaura filtros y orden' : 'Ignora datos al volver' },
      { Estado: 'Interacción usuario', Resultado: d.buttonAction ? 'Botón ejecuta marcador ✓' : 'Botón inerte' },
    ];
    vizEl.innerHTML = renderDataTableHTML(rows, { badNulls: false });
    return;
  }

  if (mode === 'simpson') {
    const items = d.view === 'total'
      ? d.res.byCity.map((c) => ({ label: `${c.city} (Total)`, value: c.rate, color: 'var(--ml)' }))
      : d.res.bySegment.flatMap((seg) =>
          seg.byCity.map((c) => ({
            label: `${seg.segment.slice(0, 3)}·${c.city}`,
            value: c.rate,
            color: c.city === seg.leader ? 'var(--bad)' : 'var(--ok)',
          }))
        );
    const bars = renderBarChartSVG({ items, unit: '%', height: 225 });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'connection') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'Latencia (ms)', value: d.res.clickLatencyMs, color: d.res.fastInteraction ? 'var(--ok)' : 'var(--bad)' },
        { label: 'Tamaño (MB)', value: d.res.fileSizeMB, color: 'var(--bi)' },
      ],
      height: 210,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'incremental') {
    const bars = renderBarChartSVG({
      items: [
        { label: '% Escaneado', value: d.res.rowsScannedPct, color: d.res.rowsScannedPct < 5 ? 'var(--ok)' : 'var(--bad)' },
        { label: 'Refresco (min)', value: d.res.refreshMinutes, color: d.res.refreshMinutes < 2 ? 'var(--bi)' : 'var(--ml)' },
      ],
      height: 210,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'rls') {
    vizEl.innerHTML = renderDataTableHTML(d.res.visibleRows, { maxRows: 10, highlightCols: ['region'] });
    return;
  }

  // perf
  const bars = renderBarChartSVG({
    horizontal: true,
    items: [
      { label: 'Consulta DAX', value: d.res.daxMs, color: d.res.daxMs > 450 ? 'var(--bad)' : 'var(--ok)' },
      { label: 'Render visual', value: d.res.visualMs, color: 'var(--bi)' },
      { label: 'Otros / Modelo', value: d.res.otherMs, color: 'var(--brass)' },
    ],
    unit: ' ms',
    height: 195,
  });
  vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
}

function renderControlsHTML(mission, state) {
  const mode = getMode(mission);

  if (mode === 'moving-avg') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Ventana de media móvil</span><span class="control-value" data-val-for="window">${Math.round(state.window)}</span></div>
        <div class="slider-row"><input type="range" data-field="window" min="1" max="12" step="1" value="${state.window}"></div>
      </div>
    `;
  }

  if (mode === 'anomaly') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Sensibilidad de detección</span><span class="control-value" data-val-for="sensitivity">${Math.round(state.sensitivity)}%</span></div>
          <div class="slider-row"><input type="range" data-field="sensitivity" min="10" max="95" step="5" value="${state.sensitivity}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Ventana de contexto</span><span class="control-value" data-val-for="window">${Math.round(state.window)}</span></div>
          <div class="slider-row"><input type="range" data-field="window" min="3" max="11" step="2" value="${state.window}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'histogram') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Número de intervalos (bins)</span><span class="control-value" data-val-for="bins">${Math.round(state.bins)}</span></div>
        <div class="slider-row"><input type="range" data-field="bins" min="2" max="20" step="1" value="${state.bins}"></div>
      </div>
    `;
  }

  if (mode === 'outliers') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Tratamiento de valores extremos (IQR)</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.excludeOutliers ? 'active' : ''}" data-toggle="excludeOutliers">${state.excludeOutliers ? '✓ Excluir atípicos fuera de cercas IQR' : '○ Incluir todos los extremos'}</button>
          <button type="button" class="choice-btn ${state.showMedian ? 'active' : ''}" data-toggle="showMedian">${state.showMedian ? '✓ Mostrar mediana (robusta)' : '○ Solo media aritmética'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'correlation') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Inspección de punto palanca</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.removeOutlierPoint ? 'active' : ''}" data-toggle="removeOutlierPoint">${state.removeOutlierPoint ? '✓ Retirar punto atípico (95, 155) y recalcular r' : '○ Mantener punto atípico en el cálculo de r'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'decomp') {
    const dims = Array.isArray(cfg.dimensions) && cfg.dimensions.length
      ? cfg.dimensions.map((d) => ({ v: d, t: d.charAt(0).toUpperCase() + d.slice(1) }))
      : [
          { v: 'plan', t: 'Plan de contrato' },
          { v: 'canal', t: 'Canal de alta' },
          { v: 'region', t: 'Región' },
        ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Dimensión para abrir el árbol de descomposición</span></div>
        <div class="choice-grid">
          ${dims.map((d) => `<button type="button" class="choice-btn ${state.splitDim === d.v ? 'active' : ''}" data-choice="splitDim" data-value="${escapeHTML(d.v)}"><strong>${escapeHTML(d.t)}</strong></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'visual') {
    const opts = [
      { v: 'bar', t: 'Barras' },
      { v: 'line', t: 'Líneas' },
      { v: 'scatter', t: 'Dispersión' },
      { v: 'pie', t: 'Circular (Tarta)' },
      { v: 'radar', t: 'Radar' },
      { v: 'kpi', t: 'Tarjeta KPI' },
      { v: 'table', t: 'Tabla exacta' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Visual nativo de Power BI</span></div>
        <div class="choice-grid">
          ${opts.map((o) => `<button type="button" class="choice-btn ${state.visualType === o.v ? 'active' : ''}" data-choice="visualType" data-value="${o.v}"><strong>${o.t}</strong></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'kpi') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Elementos del KPI ejecutivo</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.showTarget ? 'active' : ''}" data-toggle="showTarget">${state.showTarget ? '✓ Mostrar meta objetivo' : '○ Sin objetivo'}</button>
          <button type="button" class="choice-btn ${state.showTrend ? 'active' : ''}" data-toggle="showTrend">${state.showTrend ? '✓ Mostrar tendencia temporal' : '○ Sin tendencia'}</button>
          <button type="button" class="choice-btn ${state.showContext ? 'active' : ''}" data-toggle="showContext">${state.showContext ? '✓ Contexto accionable' : '○ Número aislado'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'misleading') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Auditoría de honestidad visual</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.zeroBaseline ? 'active' : ''}" data-toggle="zeroBaseline">${state.zeroBaseline ? '✓ Eje Y empieza en 0' : '○ Eje truncado (desde 94)'}</button>
          <button type="button" class="choice-btn ${state.fullPeriod ? 'active' : ''}" data-toggle="fullPeriod">${state.fullPeriod ? '✓ Periodo completo (Ene–Abr)' : '○ Recortado (solo Mar–Abr)'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'clutter') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Visuales por página</span><span class="control-value" data-val-for="visualCount">${Math.round(state.visualCount)}</span></div>
          <div class="slider-row"><input type="range" data-field="visualCount" min="1" max="12" step="1" value="${state.visualCount}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Higiene visual (menos es más)</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.removeRadar ? 'active' : ''}" data-toggle="removeRadar">${state.removeRadar ? '✓ Quitar radar (usar barras)' : '○ Mantener radar'}</button>
            <button type="button" class="choice-btn ${state.remove3D ? 'active' : ''}" data-toggle="remove3D">${state.remove3D ? '✓ Quitar adornos 3D/sombras' : '○ Mantener efectos 3D'}</button>
            <button type="button" class="choice-btn ${state.clearHierarchy ? 'active' : ''}" data-toggle="clearHierarchy">${state.clearHierarchy ? '✓ Jerarquía visual limpia' : '○ Todo al mismo tamaño'}</button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'filters') {
    const scopes = [
      { v: 'visual', t: 'Solo este visual' },
      { v: 'page', t: 'Toda esta página' },
      { v: 'report', t: 'Todas las páginas del informe' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Alcance del filtro en el panel lateral</span></div>
        <div class="choice-grid">
          ${scopes.map((sc) => `<button type="button" class="choice-btn ${state.filterScope === sc.v ? 'active' : ''}" data-choice="filterScope" data-value="${sc.v}"><strong>${sc.t}</strong></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'panel') {
    const formats = [
      { v: 'dashboard', t: 'Panel (Dashboard)', d: '1 página + alertas en Servicio' },
      { v: 'report-drillthrough', t: 'Informe con Drillthrough', d: 'Exploración detalle multipágina' },
      { v: 'tooltip', t: 'Página Tooltip', d: 'Detalle al pasar el cursor' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Formato en el Servicio Power BI</span></div>
        <div class="choice-grid">
          ${formats.map((f) => `<button type="button" class="choice-btn ${state.format === f.v ? 'active' : ''}" data-choice="format" data-value="${f.v}"><strong>${f.t}</strong><span class="muted">${f.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'bookmarks') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Configuración del marcador</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.clearUnwantedFilter ? 'active' : ''}" data-toggle="clearUnwantedFilter">${state.clearUnwantedFilter ? '✓ Limpiar filtros residuales' : '○ Guardar con filtro residual'}</button>
          <button type="button" class="choice-btn ${state.keepDataState ? 'active' : ''}" data-toggle="keepDataState">${state.keepDataState ? '✓ Marcar propiedad "Datos"' : '○ Sin guardar "Datos"'}</button>
          <button type="button" class="choice-btn ${state.buttonAction ? 'active' : ''}" data-toggle="buttonAction">${state.buttonAction ? '✓ Enlazar botón al marcador' : '○ Botón sin acción'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'simpson') {
    const decisionBtns = Array.isArray(cfg.decisions) && cfg.decisions.length
      ? cfg.decisions.map((d) => `<button type="button" class="choice-btn ${state.decision === d.value ? 'active' : ''}" data-choice="decision" data-value="${escapeHTML(d.value)}"><strong>${escapeHTML(d.label)}</strong></button>`).join('')
      : `<button type="button" class="choice-btn ${state.decision === 'Norte' ? 'active' : ''}" data-choice="decision" data-value="Norte"><strong>Norte</strong></button>
         <button type="button" class="choice-btn ${state.decision === 'Sur' ? 'active' : ''}" data-choice="decision" data-value="Sur"><strong>Sur</strong></button>`;
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Desglose del análisis</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn ${state.view === 'total' ? 'active' : ''}" data-choice="view" data-value="total"><strong>Total agregado</strong></button>
            <button type="button" class="choice-btn ${state.view === 'segmented' ? 'active' : ''}" data-choice="view" data-value="segmented"><strong>Segmentado por grupo</strong></button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Decisión tras revisar los datos</span></div>
          <div class="choice-grid">${decisionBtns}</div>
        </div>
      </div>
    `;
  }

  if (mode === 'connection') {
    const modes = [
      { v: 'import', t: 'Import (VertiPaq)', d: 'Más rápido al interactuar' },
      { v: 'directquery', t: 'DirectQuery', d: 'Tiempo real, archivo ligero' },
      { v: 'live', t: 'Live Connection', d: 'Reutiliza modelo publicado' },
      { v: 'directlake', t: 'Direct Lake', d: 'Velocidad en Microsoft Fabric' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Modo de almacenamiento / conexión</span></div>
        <div class="choice-grid">
          ${modes.map((m) => `<button type="button" class="choice-btn ${state.mode === m.v ? 'active' : ''}" data-choice="mode" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'incremental') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Actualización incremental y Query Folding</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.incremental ? 'active' : ''}" data-toggle="incremental">${state.incremental ? '✓ Activar partición incremental (7 días)' : '○ Refresco completo (5 años)'}</button>
          <button type="button" class="choice-btn ${state.preserveFolding ? 'active' : ''}" data-toggle="preserveFolding">${state.preserveFolding ? '✓ Preservar Query Folding en SQL' : '○ Paso rompe Query Folding'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'rls') {
    const roles = [
      { v: 'none', t: 'Sin filtro (NO_FILTER)', d: 'Expone toda la tabla' },
      { v: 'all', t: 'Comodín (*)', d: 'Ve todas las regiones' },
      { v: 'region-only', t: 'Filtro por región asignada', d: 'Solo filas de su región' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Regla RLS para la directora regional</span></div>
        <div class="choice-grid">
          ${roles.map((r) => `<button type="button" class="choice-btn ${state.role === r.v ? 'active' : ''}" data-choice="role" data-value="${r.v}"><strong>${r.t}</strong><span class="muted">${r.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  // perf
  return `
    <div class="control-group">
      <div class="control-label"><span>Acciones tras leer el Analizador de rendimiento</span></div>
      <div class="toggle-group">
        <button type="button" class="choice-btn ${state.starSchema ? 'active' : ''}" data-toggle="starSchema">${state.starSchema ? '✓ Usar esquema en estrella' : '○ Tablas planas pesadas'}</button>
        <button type="button" class="choice-btn ${state.dropUnusedCols ? 'active' : ''}" data-toggle="dropUnusedCols">${state.dropUnusedCols ? '✓ Eliminar columnas sin usar' : '○ Cargar todas las columnas'}</button>
        <button type="button" class="choice-btn ${state.optimizeDax ? 'active' : ''}" data-toggle="optimizeDax">${state.optimizeDax ? '✓ Optimizar medidas DAX' : '○ DAX con iteradores costosos'}</button>
      </div>
    </div>
  `;
}

function bindEvents(container) {
  container.querySelectorAll('input[type="range"][data-field]').forEach((inp) => {
    const field = inp.dataset.field;
    inp.addEventListener('input', () => {
      const val = Number(inp.value);
      const badge = container.querySelector(`[data-val-for="${field}"]`);
      if (badge) badge.textContent = field === 'sensitivity' ? `${Math.round(val)}%` : String(Math.round(val));
      container._onChange?.({ [field]: val });
    });
    inp.addEventListener('change', () => {
      container._onChange?.({ [field]: Number(inp.value) });
    });
  });

  container.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      container._onChange?.({ [btn.dataset.choice]: btn.dataset.value });
    });
  });

  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const field = btn.dataset.toggle;
      container._onChange?.({ [field]: !container._latestState?.[field] });
    });
  });
}

function syncControls(container, state) {
  container.querySelectorAll('input[type="range"][data-field]').forEach((inp) => {
    const field = inp.dataset.field;
    if (state[field] !== undefined) {
      inp.value = String(state[field]);
      const badge = container.querySelector(`[data-val-for="${field}"]`);
      if (badge) badge.textContent = field === 'sensitivity' ? `${Math.round(state[field])}%` : String(Math.round(state[field]));
    }
  });
  container.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.classList.toggle('active', state[btn.dataset.choice] === btn.dataset.value);
  });
  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    const field = btn.dataset.toggle;
    const on = Boolean(state[field]);
    btn.classList.toggle('active', on);
    const map = {
      excludeOutliers: on ? '✓ Excluir atípicos fuera de cercas IQR' : '○ Incluir todos los extremos',
      showMedian: on ? '✓ Mostrar mediana (robusta)' : '○ Solo media aritmética',
      removeOutlierPoint: on ? '✓ Retirar punto atípico (95, 155) y recalcular r' : '○ Mantener punto atípico en el cálculo de r',
      showTarget: on ? '✓ Mostrar meta objetivo' : '○ Sin objetivo',
      showTrend: on ? '✓ Mostrar tendencia temporal' : '○ Sin tendencia',
      showContext: on ? '✓ Contexto accionable' : '○ Número aislado',
      zeroBaseline: on ? '✓ Eje Y empieza en 0' : '○ Eje truncado (desde 94)',
      fullPeriod: on ? '✓ Periodo completo (Ene–Abr)' : '○ Recortado (solo Mar–Abr)',
      removeRadar: on ? '✓ Quitar radar (usar barras)' : '○ Mantener radar',
      remove3D: on ? '✓ Quitar adornos 3D/sombras' : '○ Mantener efectos 3D',
      clearHierarchy: on ? '✓ Jerarquía visual limpia' : '○ Todo al mismo tamaño',
      clearUnwantedFilter: on ? '✓ Limpiar filtros residuales' : '○ Guardar con filtro residual',
      keepDataState: on ? '✓ Marcar propiedad "Datos"' : '○ Sin guardar "Datos"',
      buttonAction: on ? '✓ Enlazar botón al marcador' : '○ Botón sin acción',
      incremental: on ? '✓ Activar partición incremental (7 días)' : '○ Refresco completo (5 años)',
      preserveFolding: on ? '✓ Preservar Query Folding en SQL' : '○ Paso rompe Query Folding',
      starSchema: on ? '✓ Usar esquema en estrella' : '○ Tablas planas pesadas',
      dropUnusedCols: on ? '✓ Eliminar columnas sin usar' : '○ Cargar todas las columnas',
      optimizeDax: on ? '✓ Optimizar medidas DAX' : '○ DAX con iteradores costosos',
    };
    if (map[field]) btn.textContent = map[field];
  });
}

export default {
  id: 'bi-canvas-studio',
  label: 'Lienzo Analítico y Gobierno BI',
  getDefaults,
  evaluate(mission, state) {
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    const seed = Number(mission?.seed) || 606;
    switch (mode) {
      case 'anomaly': return evaluateAnomaly(mission, merged, seed);
      case 'histogram': return evaluateHistogram(mission, merged, seed);
      case 'outliers': return evaluateOutliers(mission, merged, seed);
      case 'correlation': return evaluateCorrelation(mission, merged, seed);
      case 'decomp': return evaluateDecomp(mission, merged);
      case 'visual': return evaluateVisual(mission, merged);
      case 'kpi': return evaluateKPI(mission, merged);
      case 'misleading': return evaluateMisleading(mission, merged);
      case 'clutter': return evaluateClutter(mission, merged);
      case 'filters': return evaluateFilters(mission, merged);
      case 'panel': return evaluatePanel(mission, merged);
      case 'bookmarks': return evaluateBookmarks(mission, merged);
      case 'simpson': return evaluateSimpson(mission, merged);
      case 'connection': return evaluateConnection(mission, merged);
      case 'incremental': return evaluateIncremental(mission, merged);
      case 'rls': return evaluateRLS(mission, merged);
      case 'perf': return evaluatePerf(mission, merged);
      default: return evaluateMovingAvg(mission, merged, seed);
    }
  },
  render(container, mission, state, evalResult, onChange) {
    if (!container) return;
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    const renderKey = `${mission?.id || 'default'}::${mode}`;
    container._onChange = onChange;
    container._latestState = merged;

    if (container.dataset.renderKey !== renderKey) {
      container.dataset.renderKey = renderKey;
      container.innerHTML = `
        <div data-role="controls">${renderControlsHTML(mission, merged)}</div>
        <div data-role="viz"></div>
      `;
      bindEvents(container);
    } else {
      syncControls(container, merged);
    }

    const vizEl = container.querySelector('[data-role="viz"]');
    if (vizEl) renderVisual(vizEl, mission, merged, evalResult);
  },
};
