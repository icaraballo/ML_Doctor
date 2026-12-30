import {
  makeImbalancedScores,
  makeLinearData,
  makeBlobs2D,
  makeFairnessData,
  makeConfoundedABData,
  confusionMetrics,
  computeROC,
  computeCalibrationBins,
  fitLinearOLS,
  fitRandomForest,
  permutationImportance,
} from '../../engine/math-ml.js';
import { mulberry32, randNorm } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
  renderConfusionMatrixSVG,
  renderROCSVG,
  renderScatterLineSVG,
  renderBarChartSVG,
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

function sigmoid(z) {
  const c = clamp(z, -30, 30);
  return 1 / (1 + Math.exp(-c));
}

function logit(p) {
  const c = clamp(p, 1e-5, 1 - 1e-5);
  return Math.log(c / (1 - c));
}

function computePRAUC(samples) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const thr = i / 40;
    const m = confusionMetrics(samples, thr);
    if (m.tp + m.fp > 0) pts.push({ r: m.recall, p: m.precision });
  }
  pts.push({ r: 0, p: 1 });
  pts.sort((a, b) => a.r - b.r);
  let area = 0;
  for (let i = 1; i < pts.length; i++) {
    area += (pts[i].r - pts[i - 1].r) * (pts[i].p + pts[i - 1].p) * 0.5;
  }
  return clamp(area, 0, 1);
}

const MODE_DEFAULTS = {
  threshold: { threshold: 0.75 },
  roc: { pick: 'B', threshold: 0.5 },
  imbalanced: { metric: 'accuracy', remedy: 'none', threshold: 0.5 },
  calibration: { method: 'none' },
  'reg-metrics': { pick: 'dummy', metric: 'mae' },
  fairness: { thrA: 0.5, thrB: 0.5, equalizeOpportunity: false },
  explain: { topFeature: 'y', method: 'permutation' },
  causal: { decision: 'abandon', view: 'aggregate' },
};

function getMode(mission) {
  return mission?.config?.mode || 'threshold';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS.threshold;
  return clone({ ...base, ...(mission?.defaults || {}) });
}

function evaluateThreshold(mission, s, seed) {
  const cfg = mission?.config || {};
  const { samples } = makeImbalancedScores(seed, cfg.n ?? 320, {
    posRate: cfg.posRate ?? 0.22,
    separation: cfg.separation ?? 2.0,
  });
  const threshold = clamp(s.threshold, 0.05, 0.95);
  const costFP = cfg.costFP ?? 1;
  const costFN = cfg.costFN ?? 10;
  const m = confusionMetrics(samples, threshold, { costFP, costFN });

  const minRecall = cfg.minRecall ?? 0.80;
  const minPrecision = cfg.minPrecision ?? 0.50;
  const maxCost = cfg.maxCost;
  const passed =
    m.recall >= minRecall &&
    m.precision >= minPrecision &&
    (maxCost === undefined || m.totalCost <= maxCost);

  const score = passed
    ? clamp(Math.round(84 + m.f1 * 16), 85, 100)
    : clamp(Math.round((m.recall * 45) + (m.precision * 35)), 10, 81);

  return {
    passed,
    score,
    metrics: [
      { label: 'Recall (Sensib.)', value: `${fmtNum(m.recall * 100, 1)}%`, good: m.recall >= minRecall },
      { label: 'Precisión', value: `${fmtNum(m.precision * 100, 1)}%`, good: m.precision >= minPrecision },
      { label: 'F1-Score', value: fmtNum(m.f1, 3), good: null },
      { label: 'Coste total', value: `${fmtNum(m.totalCost, 0)} u.`, good: maxCost !== undefined ? m.totalCost <= maxCost : null },
    ],
    feedback: passed
      ? `Con umbral ${fmtNum(threshold, 2)} (costes FP=${costFP}, FN=${costFN}) logras Recall = ${fmtNum(m.recall * 100, 1)}% y Precisión = ${fmtNum(m.precision * 100, 1)}% con coste total ${m.totalCost} u. (VP=${m.tp}, FN=${m.fn}, FP=${m.fp}).`
      : `Con umbral ${fmtNum(threshold, 2)}: Recall = ${fmtNum(m.recall * 100, 1)}% (meta ≥ ${fmtNum(minRecall * 100, 0)}%), Precisión = ${fmtNum(m.precision * 100, 1)}% (meta ≥ ${fmtNum(minPrecision * 100, 0)}%), coste = ${m.totalCost} u. (${m.fn} fugas × ${costFN} + ${m.fp} falsas alarmas × ${costFP}).`,
    hint: costFN > costFP
      ? `Cada falso negativo cuesta ${costFN}× frente a ${costFP}× de un falso positivo: baja el umbral por debajo de 0.50 para reducir fugas sin disparar falsas alarmas.`
      : `Ajusta el umbral para equilibrar Recall y Precisión dentro de los límites pedidos.`,
    data: { mode: 'threshold', m, threshold, costFP, costFN },
  };
}

function evaluateROC(mission, s, seed) {
  const cfg = mission?.config || {};
  const better = cfg.betterModel || 'A';
  const sepHigh = cfg.sepHigh ?? 2.35;
  const sepLow = cfg.sepLow ?? 1.15;

  const sampA = makeImbalancedScores(seed, 350, {
    posRate: 0.3,
    separation: better === 'A' ? sepHigh : sepLow,
  }).samples;
  const sampB = makeImbalancedScores(seed + 11, 350, {
    posRate: 0.3,
    separation: better === 'B' ? sepHigh : sepLow,
  }).samples;

  const rocA = computeROC(sampA, 40);
  const rocB = computeROC(sampB, 40);
  const pick = s.pick === 'B' ? 'B' : 'A';
  const threshold = clamp(s.threshold, 0.05, 0.95);

  const mA = confusionMetrics(sampA, threshold);
  const mB = confusionMetrics(sampB, threshold);
  const pickedM = pick === 'A' ? mA : mB;
  const pickedRoc = pick === 'A' ? rocA : rocB;
  const winner = rocA.auc >= rocB.auc ? 'A' : 'B';

  const minRecall = cfg.minRecall ?? 0.65;
  const maxFpr = cfg.maxFpr ?? 0.35;
  const passed = pick === winner && pickedM.tpr >= minRecall && pickedM.fpr <= maxFpr;

  return {
    passed,
    score: passed ? 96 : clamp(Math.round((pick === winner ? 55 : 20) + pickedRoc.auc * 25), 10, 80),
    metrics: [
      { label: 'AUC Modelo A', value: fmtNum(rocA.auc, 3), good: winner === 'A' ? pick === 'A' : null },
      { label: 'AUC Modelo B', value: fmtNum(rocB.auc, 3), good: winner === 'B' ? pick === 'B' : null },
      { label: `TPR (${pick})`, value: `${fmtNum(pickedM.tpr * 100, 1)}%`, good: pickedM.tpr >= minRecall },
      { label: `FPR (${pick})`, value: `${fmtNum(pickedM.fpr * 100, 1)}%`, good: pickedM.fpr <= maxFpr },
    ],
    feedback: passed
      ? `Elegiste el Modelo ${pick} (AUC = ${fmtNum(pickedRoc.auc, 3)} frente a ${fmtNum(pick === 'A' ? rocB.auc : rocA.auc, 3)}) y en el umbral ${fmtNum(threshold, 2)} opera con TPR = ${fmtNum(pickedM.tpr * 100, 1)}% y FPR = ${fmtNum(pickedM.fpr * 100, 1)}%.`
      : `${pick !== winner ? `El Modelo ${winner} tiene mayor área bajo la curva (AUC = ${fmtNum(winner === 'A' ? rocA.auc : rocB.auc, 3)} vs ${fmtNum(pickedRoc.auc, 3)}). ` : ''}En el punto de operación (umbral ${fmtNum(threshold, 2)}): TPR = ${fmtNum(pickedM.tpr * 100, 1)}% (meta ≥ ${fmtNum(minRecall * 100, 0)}%) y FPR = ${fmtNum(pickedM.fpr * 100, 1)}% (meta ≤ ${fmtNum(maxFpr * 100, 0)}%).`,
    hint: `Elige la curva más pegada a la esquina superior izquierda (mayor AUC) y mueve el umbral para conseguir alto TPR manteniendo bajo FPR.`,
    data: { mode: 'roc', rocA, rocB, mA, mB, pick, threshold },
  };
}

function evaluateImbalanced(mission, s, seed) {
  const cfg = mission?.config || {};
  const posRate = cfg.posRate ?? 0.05;
  const { samples } = makeImbalancedScores(seed, 450, { posRate, separation: cfg.separation ?? 2.5 });

  const remedy = s.remedy || 'none';
  const metric = s.metric || 'accuracy';
  const threshold = clamp(s.threshold, 0.05, 0.95);

  const shiftLogit = remedy === 'class-weight' ? 2.4 : remedy === 'oversample' ? 2.8 : 0;
  const effectiveSamples = samples.map((sp) => ({
    y: sp.y,
    p: shiftLogit === 0 ? sp.p : sigmoid(logit(sp.p) + shiftLogit),
  }));

  const m = confusionMetrics(effectiveSamples, threshold);
  const prAuc = computePRAUC(effectiveSamples);
  const minF1 = cfg.minF1 ?? 0.42;
  const minRecall = cfg.minRecall ?? 0.45;

  const passed =
    metric !== 'accuracy' &&
    remedy !== 'none' &&
    m.f1 >= minF1 &&
    m.recall >= minRecall;

  return {
    passed,
    score: passed ? clamp(Math.round(84 + m.f1 * 16), 85, 100) : clamp(Math.round(m.f1 * 65 + (metric !== 'accuracy' ? 15 : 0)), 10, 80),
    metrics: [
      { label: 'Exactitud (trampa)', value: `${fmtNum(m.accuracy * 100, 1)}%`, good: null },
      { label: 'Recall positivos', value: `${fmtNum(m.recall * 100, 1)}%`, good: m.recall >= minRecall },
      { label: 'F1-Score', value: fmtNum(m.f1, 3), good: m.f1 >= minF1 },
      { label: 'PR-AUC', value: fmtNum(prAuc, 3), good: null },
    ],
    feedback: passed
      ? `Evitaste la trampa de la exactitud (${fmtNum(m.accuracy * 100, 1)}%) eligiendo "${metric}" y aplicando "${remedy}": el modelo captura ${fmtNum(m.recall * 100, 1)}% de los casos raros con F1 = ${fmtNum(m.f1, 3)}.`
      : `Con solo ${fmtNum(posRate * 100, 1)}% de positivos, hasta un modelo mudo saca ~${fmtNum((1 - posRate) * 100, 0)}% de exactitud. ${metric === 'accuracy' ? 'Cambia la métrica guía a F1 o PR-AUC. ' : ''}${remedy === 'none' ? 'Aplica pesos de clase o sobremuestreo para rescatar la clase minoritaria. ' : ''}Ahora mismo: Recall = ${fmtNum(m.recall * 100, 1)}%, F1 = ${fmtNum(m.f1, 3)}.`,
    hint: `Con clases muy desequilibradas, abandona Accuracy, evalúa con F1 o PR-AUC y aplica pesos de clase (o sobremuestreo en train) ajustando el umbral.`,
    data: { mode: 'imbalanced', m, prAuc, metric, remedy, threshold },
  };
}

function evaluateCalibration(mission, s, seed) {
  const cfg = mission?.config || {};
  const { samples } = makeImbalancedScores(seed, 360, {
    posRate: 0.32,
    separation: 1.8,
    miscalib: cfg.miscalib ?? 1.4,
  });
  const method = s.method || 'none';
  const raw = computeCalibrationBins(samples, 6, 'none');
  const cal = computeCalibrationBins(samples, 6, method);

  const maxEce = cfg.maxEce ?? 0.06;
  const maxBrier = cfg.maxBrier ?? 0.22;
  const passed = method !== 'none' && cal.ece <= maxEce && cal.brier <= maxBrier;

  return {
    passed,
    score: passed ? 96 : clamp(Math.round((1 - cal.ece * 3) * 65), 10, 78),
    metrics: [
      { label: 'ECE actual', value: fmtNum(cal.ece, 4), good: cal.ece <= maxEce },
      { label: 'Brier Score', value: fmtNum(cal.brier, 4), good: cal.brier <= maxBrier },
      { label: 'ECE sin calibrar', value: fmtNum(raw.ece, 4), good: null },
      { label: 'Método', value: method === 'none' ? 'Sin calibrar' : method === 'platt' ? 'Platt Scaling' : 'Temperatura', good: method !== 'none' },
    ],
    feedback: passed
      ? `La calibración (${method === 'platt' ? 'Platt Scaling' : 'Temperature Scaling'}) alinea las probabilidades predichas con la frecuencia real: ECE baja de ${fmtNum(raw.ece, 4)} a ${fmtNum(cal.ece, 4)} y Brier queda en ${fmtNum(cal.brier, 4)}.`
      : `Sin calibración efectiva las probabilidades están demasiado extremas: ECE = ${fmtNum(cal.ece, 4)} (objetivo ≤ ${fmtNum(maxEce, 2)}) y Brier = ${fmtNum(cal.brier, 4)}. Activa Platt Scaling o Temperature Scaling.`,
    hint: `Cuando un modelo ordena bien pero da probabilidades infladas o encogidas, aplica Platt Scaling o Temperature Scaling sobre los logits.`,
    data: { mode: 'calibration', raw, cal, method },
  };
}

function evaluateRegMetrics(mission, s, seed) {
  const cfg = mission?.config || {};
  const { points } = makeLinearData(seed, 36, { slope: 2.2, intercept: 4, noise: 1.8, xRange: [0, 10] });
  if (cfg.hasOutliers) {
    points[5] = { x: points[5].x, y: points[5].y + 16 };
    points[22] = { x: points[22].x, y: points[22].y - 14 };
  }
  const ols = fitLinearOLS(points);
  const ys = points.map((p) => p.y);
  const yMean = ys.reduce((a, b) => a + b, 0) / ys.length;

  const evalPreds = (fn) => {
    let sae = 0;
    let sse = 0;
    let sst = 0;
    for (let i = 0; i < points.length; i++) {
      const err = points[i].y - fn(points[i].x);
      sae += Math.abs(err);
      sse += err * err;
      sst += (points[i].y - yMean) ** 2;
    }
    const mae = sae / points.length;
    const rmse = Math.sqrt(sse / points.length);
    const r2 = sst > 1e-12 ? 1 - sse / sst : 0;
    return { mae, rmse, r2 };
  };

  const bIsBetter = cfg.betterModel === 'B';
  const models = bIsBetter
    ? {
        A: { name: cfg.models?.A?.label || 'Modelo A (Sesgado / con picos)', fn: (x) => (ols.w * 0.55) * x + (ols.b + 4.5) },
        B: { name: cfg.models?.B?.label || 'Modelo B (Lineal ajustado)', fn: (x) => ols.w * x + ols.b },
        dummy: { name: cfg.models?.dummy?.label || 'Modelo Tonto (Media constante)', fn: () => yMean },
      }
    : {
        A: { name: cfg.models?.A?.label || 'Modelo A (Lineal ajustado)', fn: (x) => ols.w * x + ols.b },
        B: { name: cfg.models?.B?.label || 'Modelo B (Sesgado)', fn: (x) => (ols.w * 0.55) * x + (ols.b + 4.5) },
        dummy: { name: cfg.models?.dummy?.label || 'Modelo Tonto (Media constante)', fn: () => yMean },
      };

  const stats = {
    A: evalPreds(models.A.fn),
    B: evalPreds(models.B.fn),
    dummy: evalPreds(models.dummy.fn),
  };

  const pick = models[s.pick] ? s.pick : 'dummy';
  const metric = s.metric || 'rmse';
  const expectedPick = cfg.expectedPick || cfg.betterModel || 'A';
  const expectedMetric = cfg.expectedMetric;
  const passed = pick === expectedPick && (!expectedMetric || metric === expectedMetric);

  const cur = stats[pick];
  return {
    passed,
    score: passed ? 96 : clamp(Math.round(cur.r2 * 70), 10, 78),
    metrics: [
      { label: 'MAE', value: fmtNum(cur.mae, 2), good: null },
      { label: 'RMSE', value: fmtNum(cur.rmse, 2), good: pick === expectedPick },
      { label: 'R² vs media', value: fmtNum(cur.r2, 3), good: cur.r2 > 0.6 },
      { label: 'R² Tonto', value: fmtNum(stats.dummy.r2, 3), good: null },
    ],
    feedback: passed
      ? `El Modelo ${pick} supera ampliamente al modelo tonto de la media (R² = ${fmtNum(cur.r2, 3)} vs 0, RMSE = ${fmtNum(cur.rmse, 2)}, MAE = ${fmtNum(cur.mae, 2)}).`
      : `El Modelo ${pick} obtiene MAE = ${fmtNum(cur.mae, 2)}, RMSE = ${fmtNum(cur.rmse, 2)} y R² = ${fmtNum(cur.r2, 3)}. ${pick === 'dummy' ? 'Predecir la media siempre da R² = 0.' : ''}${expectedMetric && metric !== expectedMetric ? ` Revisa también la métrica adecuada (${expectedMetric.toUpperCase()}).` : ''}`,
    hint: `Compara contra la línea base tonta (R² = 0). RMSE penaliza más los errores grandes que MAE.`,
    data: { mode: 'reg-metrics', points, models, stats, pick, metric, yMean },
  };
}

function evaluateFairness(mission, s, seed) {
  const cfg = mission?.config || {};
  const { groupA, groupB } = makeFairnessData(seed, 320);
  const thrA = clamp(s.thrA, 0.1, 0.9);
  const thrB = clamp(s.thrB, 0.1, 0.9);
  const equalizeOpportunity = Boolean(s.equalizeOpportunity);

  const mA = confusionMetrics(groupA, thrA);
  const mB = confusionMetrics(groupB, thrB);
  const selA = (mA.tp + mA.fp) / Math.max(1, groupA.length);
  const selB = (mB.tp + mB.fp) / Math.max(1, groupB.length);
  const tprGap = Math.abs(mA.tpr - mB.tpr);
  const maxTprGap = cfg.maxTprGap ?? 0.08;
  const minTpr = cfg.minTpr ?? 0.55;

  const passed =
    equalizeOpportunity &&
    tprGap <= maxTprGap &&
    mA.tpr >= minTpr &&
    mB.tpr >= minTpr;

  return {
    passed,
    score: passed ? Math.round(98 - tprGap * 100) : clamp(Math.round(70 - tprGap * 120 + (equalizeOpportunity ? 15 : 0)), 10, 80),
    metrics: [
      { label: 'TPR Grupo A', value: `${fmtNum(mA.tpr * 100, 1)}%`, good: mA.tpr >= minTpr },
      { label: 'TPR Grupo B', value: `${fmtNum(mB.tpr * 100, 1)}%`, good: mB.tpr >= minTpr },
      { label: 'Brecha TPR', value: `${fmtNum(tprGap * 100, 1)} pp`, good: tprGap <= maxTprGap },
      { label: 'Selección A / B', value: `${fmtNum(selA * 100, 0)}% / ${fmtNum(selB * 100, 0)}%`, good: null },
    ],
    feedback: passed
      ? `Con umbrales A = ${fmtNum(thrA, 2)} y B = ${fmtNum(thrB, 2)} cumples Igualdad de Oportunidad: los positivos reales de A (${fmtNum(mA.tpr * 100, 1)}%) y B (${fmtNum(mB.tpr * 100, 1)}%) tienen casi la misma tasa de acierto (brecha ${fmtNum(tprGap * 100, 1)} pp).`
      : `Con umbrales A = ${fmtNum(thrA, 2)} (TPR ${fmtNum(mA.tpr * 100, 1)}%) y B = ${fmtNum(thrB, 2)} (TPR ${fmtNum(mB.tpr * 100, 1)}%) hay una brecha de ${fmtNum(tprGap * 100, 1)} pp (meta ≤ ${fmtNum(maxTprGap * 100, 0)} pp). ${!equalizeOpportunity ? 'Activa el criterio de Igualdad de Oportunidad.' : ''}`,
    hint: `Ajusta el umbral del grupo B hacia abajo (p. ej. 0.30–0.40) o sube el de A hasta igualar ambas barras de TPR y activa el criterio.`,
    data: { mode: 'fairness', mA, mB, selA, selB, thrA, thrB, equalizeOpportunity },
  };
}

function evaluateExplain(mission, s, seed) {
  const cfg = mission?.config || {};
  const rng = mulberry32(seed);
  const featXName = cfg.featXName || 'presion_caldera';
  const featYName = cfg.featYName || 'humedad_ambiente';
  const strongIsX = cfg.strongAxis !== 'y';

  const points = [];
  for (let i = 0; i < 80; i++) {
    const x = randNorm(rng, 0, 1.2);
    const y = randNorm(rng, 0, 1.2);
    const signal = strongIsX ? (1.8 * x + 0.25 * y) : (0.25 * x + 1.8 * y);
    const label = signal + randNorm(rng, 0, 0.35) > 0 ? 1 : 0;
    points.push({ x, y, label });
  }

  const rf = fitRandomForest(points, { nTrees: 11, maxDepth: 4, seed, task: 'class' });
  const perm = permutationImportance(points, rf.predict, seed + 3, 'acc');
  const mapName = (f) => (f === 'x' ? featXName : f === 'y' ? featYName : f);

  // Atribución SHAP aproximada global (media |φ_i| por coaliciones exactas de 2 variables)
  const baseRate = points.reduce((a, p) => a + rf.predict(p.x, p.y), 0) / points.length;
  let shapX = 0;
  let shapY = 0;
  const meanX = 0;
  const meanY = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const fXY = rf.predict(p.x, p.y);
    const fX0 = rf.predict(p.x, meanY);
    const f0Y = rf.predict(meanX, p.y);
    const phiX = 0.5 * ((fX0 - baseRate) + (fXY - f0Y));
    const phiY = 0.5 * ((f0Y - baseRate) + (fXY - fX0));
    shapX += Math.abs(phiX);
    shapY += Math.abs(phiY);
  }
  shapX /= points.length;
  shapY /= points.length;

  const method = s.method || 'permutation';
  const items = method === 'shap'
    ? [
        { feature: featXName, score: shapX },
        { feature: featYName, score: shapY },
      ].sort((a, b) => b.score - a.score)
    : perm.map((p) => ({ feature: mapName(p.feature), score: Math.max(0, p.importance) }));

  const realTop = perm[0] ? mapName(perm[0].feature) : featXName;
  const topFeature = s.topFeature || '';
  const passed = topFeature === realTop;

  return {
    passed,
    score: passed ? 97 : 25,
    metrics: [
      { label: 'Variable #1 real', value: realTop, good: passed },
      { label: 'Tu selección', value: topFeature || '—', good: passed },
      { label: 'Método activo', value: method === 'shap' ? 'SHAP (Shapley)' : 'Permutación', good: null },
    ],
    feedback: passed
      ? `Correcto: al permutar "${realTop}" la exactitud cae más (${fmtNum((perm[0]?.importance || 0) * 100, 1)} pp) y su atribución SHAP media es mayor.`
      : `Seleccionaste "${topFeature || 'ninguna'}", pero observa la caída real al permutar cada columna: "${realTop}" provoca el mayor desplome de exactitud.`,
    hint: `Compara cuánto cae la métrica del modelo al barajar aleatoriamente cada variable: la caída más grande señala la variable dominante.`,
    data: { mode: 'explain', items, realTop, topFeature, method, featXName, featYName },
  };
}

function evaluateCausal(mission, s, seed) {
  const cfg = mission?.config || {};
  const ab = makeConfoundedABData(seed);
  const view = s.view || 'aggregate';
  const decision = s.decision || 'abandon';
  const expectedDecision = cfg.expectedDecision || 'ab-test';
  const passed = view === 'segmented' && decision === expectedDecision;

  const obsDiffPp = ab.observational.diff * 100;
  const rndDiffPp = ab.randomized.diff * 100;
  const seg0 = ab.observational.segments[0];
  const seg1 = ab.observational.segments[1];

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((view === 'segmented' ? 45 : 10) + (decision === expectedDecision ? 35 : 0)), 10, 78),
    metrics: [
      { label: 'Efecto agregado obs.', value: `${fmtNum(obsDiffPp, 1)} pp`, good: null },
      { label: `Seg. ${seg0.name}`, value: `+${fmtNum(seg0.diff * 100, 1)} pp`, good: true },
      { label: `Seg. ${seg1.name}`, value: `+${fmtNum(seg1.diff * 100, 1)} pp`, good: true },
      { label: 'Test A/B aleatorio', value: `+${fmtNum(rndDiffPp, 1)} pp`, good: passed },
    ],
    feedback: passed
      ? `Al desagregar por segmento descubriste la paradoja de Simpson: en "${seg0.name}" (+${fmtNum(seg0.diff * 100, 1)} pp) y "${seg1.name}" (+${fmtNum(seg1.diff * 100, 1)} pp) el tratamiento mejora la conversión aunque el agregado observacional (${fmtNum(obsDiffPp, 1)} pp) parezca negativo por el sesgo de asignación.`
      : `${view !== 'segmented' ? 'En la vista agregada ves la trampa de la paradoja de Simpson (' + fmtNum(obsDiffPp, 1) + ' pp): cambia a vista segmentada para ver la variable de confusión. ' : ''}Decisión "${decision}": recuerda que sin aleatorización o confirmación experimental (A/B) los datos observacionales tienen sesgo de selección.`,
    hint: `Cambia primero a la vista "Segmentado" para descubrir la variable confusora y elige "${expectedDecision === 'ab-test' ? 'Lanzar test A/B aleatorio' : 'Desplegar'}" para confirmar causalidad.`,
    data: { mode: 'causal', ab, view, decision },
  };
}

function renderVisual(vizEl, mission, state, evalResult) {
  const mode = getMode(mission);
  const d = evalResult?.data || {};

  if (mode === 'threshold') {
    const cm = renderConfusionMatrixSVG(d.m);
    const bars = renderBarChartSVG({
      items: [
        { label: 'Recall', value: d.m.recall * 100, color: 'var(--bi)' },
        { label: 'Precisión', value: d.m.precision * 100, color: 'var(--ml)' },
        { label: 'F1', value: d.m.f1 * 100, color: 'var(--ok)' },
        { label: 'Exactitud', value: d.m.accuracy * 100, color: 'var(--brass)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 215,
    });
    vizEl.innerHTML = `<div class="split-2"><div class="chart-frame">${cm}</div><div class="chart-frame">${bars}</div></div>`;
    return;
  }

  if (mode === 'roc') {
    const svgA = renderROCSVG({
      points: d.rocA.points,
      auc: d.rocA.auc,
      currentPoint: { fpr: d.mA.fpr, tpr: d.mA.tpr },
    });
    const svgB = renderROCSVG({
      points: d.rocB.points,
      auc: d.rocB.auc,
      currentPoint: { fpr: d.mB.fpr, tpr: d.mB.tpr },
    });
    vizEl.innerHTML = `
      <div class="split-2">
        <div class="chart-frame"><strong>Modelo A</strong>${svgA}</div>
        <div class="chart-frame"><strong>Modelo B</strong>${svgB}</div>
      </div>
    `;
    return;
  }

  if (mode === 'imbalanced') {
    const cm = renderConfusionMatrixSVG(d.m);
    const bars = renderBarChartSVG({
      items: [
        { label: 'Exactitud', value: d.m.accuracy * 100, color: 'var(--brass)' },
        { label: 'Recall', value: d.m.recall * 100, color: 'var(--bi)' },
        { label: 'Precisión', value: d.m.precision * 100, color: 'var(--ml)' },
        { label: 'F1', value: d.m.f1 * 100, color: 'var(--ok)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 215,
    });
    vizEl.innerHTML = `<div class="split-2"><div class="chart-frame">${cm}</div><div class="chart-frame">${bars}</div></div>`;
    return;
  }

  if (mode === 'calibration') {
    const pts = d.cal.bins.filter((b) => b.count > 0).map((b) => ({
      x: b.meanPred,
      y: b.fracPos,
      label: 0,
    }));
    const reliability = renderScatterLineSVG({
      points: pts,
      lineFn: (x) => x,
      xDomain: [0, 1],
      yDomain: [0, 1],
      xLabel: 'Probabilidad predicha media',
      yLabel: 'Frecuencia positiva real',
      height: 235,
    });
    const bars = renderBarChartSVG({
      items: [
        { label: 'ECE sin cal.', value: d.raw.ece, color: 'var(--brass)' },
        { label: 'ECE actual', value: d.cal.ece, color: evalResult.passed ? 'var(--ok)' : 'var(--ml)' },
        { label: 'Brier actual', value: d.cal.brier, color: 'var(--bi)' },
      ],
      height: 235,
    });
    vizEl.innerHTML = `<div class="split-2"><div class="chart-frame">${reliability}</div><div class="chart-frame">${bars}</div></div>`;
    return;
  }

  if (mode === 'reg-metrics') {
    const scatter = renderScatterLineSVG({
      points: d.points,
      lineFn: d.models[d.pick].fn,
      lineFn2: d.models.dummy.fn,
      xLabel: 'x (discontinua = Media tonta)',
      yLabel: 'y',
      height: 235,
    });
    const mKey = d.metric === 'mae' ? 'mae' : d.metric === 'r2' ? 'r2' : 'rmse';
    const bars = renderBarChartSVG({
      items: [
        { label: 'Modelo A', value: d.stats.A[mKey], color: 'var(--ok)', highlight: d.pick === 'A' },
        { label: 'Modelo B', value: d.stats.B[mKey], color: 'var(--ml)', highlight: d.pick === 'B' },
        { label: 'Tonto (media)', value: d.stats.dummy[mKey], color: 'var(--brass)', highlight: d.pick === 'dummy' },
      ],
      height: 235,
    });
    vizEl.innerHTML = `<div class="split-2"><div class="chart-frame">${scatter}</div><div class="chart-frame">${bars}</div></div>`;
    return;
  }

  if (mode === 'fairness') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'TPR A', value: d.mA.tpr * 100, color: 'var(--bi)' },
        { label: 'TPR B', value: d.mB.tpr * 100, color: 'var(--ml)' },
        { label: 'FPR A', value: d.mA.fpr * 100, color: 'var(--brass)' },
        { label: 'FPR B', value: d.mB.fpr * 100, color: 'var(--ia)' },
        { label: 'Sel. A', value: d.selA * 100, color: 'var(--bi)' },
        { label: 'Sel. B', value: d.selB * 100, color: 'var(--ml)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 235,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'explain') {
    const bars = renderBarChartSVG({
      horizontal: true,
      items: d.items.map((it, i) => ({
        label: it.feature,
        value: it.score,
        color: i === 0 ? 'var(--ml)' : 'var(--bi)',
        highlight: it.feature === d.topFeature,
      })),
      height: 200,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  // causal
  const obs = d.ab.observational;
  const items = d.view === 'aggregate'
    ? [
        { label: 'Tratamiento (Agreg.)', value: obs.treatRate * 100, color: 'var(--ml)' },
        { label: 'Control (Agreg.)', value: obs.controlRate * 100, color: 'var(--bi)' },
      ]
    : [
        { label: `${obs.segments[0].name} Trat.`, value: obs.segments[0].treatRate * 100, color: 'var(--ok)' },
        { label: `${obs.segments[0].name} Ctrl`, value: obs.segments[0].controlRate * 100, color: 'var(--bi)' },
        { label: `${obs.segments[1].name} Trat.`, value: obs.segments[1].treatRate * 100, color: 'var(--ok)' },
        { label: `${obs.segments[1].name} Ctrl`, value: obs.segments[1].controlRate * 100, color: 'var(--bi)' },
      ];
  const chart = renderBarChartSVG({ items, yMin: 0, yMax: 100, unit: '%', height: 225 });
  const tbl = renderDataTableHTML(
    obs.segments.map((sg) => ({
      Segmento: sg.name,
      'N Trat.': sg.treatN,
      'Conv. Trat.': `${fmtNum(sg.treatRate * 100, 1)}%`,
      'N Ctrl': sg.controlN,
      'Conv. Ctrl': `${fmtNum(sg.controlRate * 100, 1)}%`,
      Diferencia: `+${fmtNum(sg.diff * 100, 1)} pp`,
    })),
    { badNulls: false }
  );
  vizEl.innerHTML = `<div class="split-2"><div class="chart-frame">${chart}</div><div>${tbl}</div></div>`;
}

function renderControlsHTML(mission, state) {
  const mode = getMode(mission);

  if (mode === 'threshold') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Umbral de decisión (p ≥ umbral → Positivo)</span><span class="control-value" data-val-for="threshold">${fmtNum(state.threshold, 2)}</span></div>
        <div class="slider-row"><input type="range" data-field="threshold" min="0.05" max="0.95" step="0.05" value="${state.threshold}"></div>
      </div>
    `;
  }

  if (mode === 'roc') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Elegir modelo</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn ${state.pick === 'A' ? 'active' : ''}" data-choice="pick" data-value="A"><strong>Modelo A</strong><span class="muted">Comparar curva ROC</span></button>
            <button type="button" class="choice-btn ${state.pick === 'B' ? 'active' : ''}" data-choice="pick" data-value="B"><strong>Modelo B</strong><span class="muted">Comparar curva ROC</span></button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Umbral de operación</span><span class="control-value" data-val-for="threshold">${fmtNum(state.threshold, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="threshold" min="0.05" max="0.95" step="0.05" value="${state.threshold}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'imbalanced') {
    const metrics = [
      { v: 'accuracy', t: 'Accuracy (exactitud)', d: '% aciertos totales' },
      { v: 'f1', t: 'F1-Score', d: 'Media armónica P y R' },
      { v: 'pr-auc', t: 'PR-AUC', d: 'Curva Precisión-Recall' },
    ];
    const remedies = [
      { v: 'none', t: 'Sin ajuste', d: 'Pesos iguales' },
      { v: 'class-weight', t: 'Pesos de clase', d: 'Penaliza más los FN' },
      { v: 'oversample', t: 'Sobremuestreo', d: 'Balancear minoría' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Métrica guía</span></div>
          <div class="choice-grid">
            ${metrics.map((m) => `<button type="button" class="choice-btn ${state.metric === m.v ? 'active' : ''}" data-choice="metric" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Remedio de desequilibrio</span></div>
          <div class="choice-grid">
            ${remedies.map((r) => `<button type="button" class="choice-btn ${state.remedy === r.v ? 'active' : ''}" data-choice="remedy" data-value="${r.v}"><strong>${r.t}</strong><span class="muted">${r.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Umbral de corte</span><span class="control-value" data-val-for="threshold">${fmtNum(state.threshold, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="threshold" min="0.05" max="0.95" step="0.05" value="${state.threshold}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'calibration') {
    const methods = [
      { v: 'none', t: 'Sin calibrar', d: 'Probabilidades crudas' },
      { v: 'platt', t: 'Platt Scaling', d: 'Ajuste logístico 2 parámetros' },
      { v: 'temp', t: 'Temperature Scaling', d: 'Escala logits por T' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Método de calibración</span></div>
        <div class="choice-grid">
          ${methods.map((m) => `<button type="button" class="choice-btn ${state.method === m.v ? 'active' : ''}" data-choice="method" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'reg-metrics') {
    const picks = [
      { v: 'A', t: 'Modelo A', d: 'Ajuste lineal' },
      { v: 'B', t: 'Modelo B', d: 'Alternativo' },
      { v: 'dummy', t: 'Modelo tonto', d: 'Media constante' },
    ];
    const metrics = [
      { v: 'mae', t: 'MAE', d: 'Error absoluto medio' },
      { v: 'rmse', t: 'RMSE', d: 'Castiga errores grandes' },
      { v: 'r2', t: 'R²', d: 'Varianza explicada' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Seleccionar modelo</span></div>
          <div class="choice-grid">
            ${picks.map((p) => `<button type="button" class="choice-btn ${state.pick === p.v ? 'active' : ''}" data-choice="pick" data-value="${p.v}"><strong>${p.t}</strong><span class="muted">${p.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Métrica a inspeccionar</span></div>
          <div class="choice-grid">
            ${metrics.map((m) => `<button type="button" class="choice-btn ${state.metric === m.v ? 'active' : ''}" data-choice="metric" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'fairness') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Umbral Grupo A</span><span class="control-value" data-val-for="thrA">${fmtNum(state.thrA, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="thrA" min="0.1" max="0.9" step="0.02" value="${state.thrA}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Umbral Grupo B</span><span class="control-value" data-val-for="thrB">${fmtNum(state.thrB, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="thrB" min="0.1" max="0.9" step="0.02" value="${state.thrB}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Criterio ético</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.equalizeOpportunity ? 'active' : ''}" data-toggle="equalizeOpportunity">
              ${state.equalizeOpportunity ? '✓ Igualar oportunidad (TPR_A ≈ TPR_B)' : '○ Umbral único sin corrección'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'explain') {
    const cfg = mission?.config || {};
    const fX = cfg.featXName || 'presion_caldera';
    const fY = cfg.featYName || 'humedad_ambiente';
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Método de explicación</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.method === 'permutation' ? 'active' : ''}" data-choice="method" data-value="permutation"><strong>Permutación</strong><span class="muted">Caída al barajar</span></button>
            <button type="button" class="choice-btn ${state.method === 'shap' ? 'active' : ''}" data-choice="method" data-value="shap"><strong>SHAP</strong><span class="muted">Valor de Shapley</span></button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>¿Cuál es la variable más influyente?</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn ${state.topFeature === fX ? 'active' : ''}" data-choice="topFeature" data-value="${escapeHTML(fX)}"><strong>${escapeHTML(fX)}</strong></button>
            <button type="button" class="choice-btn ${state.topFeature === fY ? 'active' : ''}" data-choice="topFeature" data-value="${escapeHTML(fY)}"><strong>${escapeHTML(fY)}</strong></button>
          </div>
        </div>
      </div>
    `;
  }

  // causal
  const views = [
    { v: 'aggregate', t: 'Vista agregada', d: 'Mezcla todos los casos' },
    { v: 'segmented', t: 'Vista segmentada', d: 'Separa por complejidad' },
  ];
  const decs = [
    { v: 'abandon', t: 'Descartar cambio', d: 'Parece perjudicar' },
    { v: 'ab-test', t: 'Lanzar test A/B aleatorio', d: 'Medir efecto causal limpio' },
    { v: 'rollout', t: 'Desplegar sin probar', d: 'Asumir resultado directo' },
  ];
  return `
    <div class="controls-grid">
      <div class="control-group">
        <div class="control-label"><span>Nivel de análisis</span></div>
        <div class="choice-grid">
          ${views.map((v) => `<button type="button" class="choice-btn ${state.view === v.v ? 'active' : ''}" data-choice="view" data-value="${v.v}"><strong>${v.t}</strong><span class="muted">${v.d}</span></button>`).join('')}
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Decisión técnica</span></div>
        <div class="choice-grid">
          ${decs.map((d) => `<button type="button" class="choice-btn ${state.decision === d.v ? 'active' : ''}" data-choice="decision" data-value="${d.v}"><strong>${d.t}</strong><span class="muted">${d.d}</span></button>`).join('')}
        </div>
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
      if (badge) badge.textContent = fmtNum(val, 2);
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
      if (badge) badge.textContent = fmtNum(state[field], 2);
    }
  });
  container.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.classList.toggle('active', state[btn.dataset.choice] === btn.dataset.value);
  });
  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    const field = btn.dataset.toggle;
    const on = Boolean(state[field]);
    btn.classList.toggle('active', on);
    if (field === 'equalizeOpportunity') {
      btn.textContent = on ? '✓ Igualar oportunidad (TPR_A ≈ TPR_B)' : '○ Umbral único sin corrección';
    }
  });
}

export default {
  id: 'threshold-metrics',
  label: 'Umbrales, Métricas y Causa',
  getDefaults,
  evaluate(mission, state) {
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    const seed = Number(mission?.seed) || 303;
    switch (mode) {
      case 'roc': return evaluateROC(mission, merged, seed);
      case 'imbalanced': return evaluateImbalanced(mission, merged, seed);
      case 'calibration': return evaluateCalibration(mission, merged, seed);
      case 'reg-metrics': return evaluateRegMetrics(mission, merged, seed);
      case 'fairness': return evaluateFairness(mission, merged, seed);
      case 'explain': return evaluateExplain(mission, merged, seed);
      case 'causal': return evaluateCausal(mission, merged, seed);
      default: return evaluateThreshold(mission, merged, seed);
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
