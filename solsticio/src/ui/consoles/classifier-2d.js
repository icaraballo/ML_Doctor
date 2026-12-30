import {
  makeMoons2D,
  makeBlobs2D,
  fitLogistic2D,
  fitDecisionTree,
  fitRandomForest,
  fitGradientBoosting,
  predictKNN,
  fitNaiveBayes,
  fitSVM2D,
  runKMeans,
  runDBSCAN,
  runPCA2D,
  detectGaussianAnomalies,
  normalizeFeatures,
} from '../../engine/math-ml.js';
import { mulberry32, randNorm, randRange } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
  renderDecisionGridCanvas,
  renderScatterLineSVG,
  renderBarChartSVG,
  renderLineChartSVG,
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

function splitTrainVal(points, valRatio = 0.3) {
  const n = points.length;
  const valCount = Math.max(6, Math.round(n * valRatio));
  const train = [];
  const val = [];
  for (let i = 0; i < n; i++) {
    if (i < n - valCount) train.push(points[i]);
    else val.push(points[i]);
  }
  return { train, val };
}

function calcAcc(points, predictFn) {
  if (!points.length) return 0;
  let ok = 0;
  for (let i = 0; i < points.length; i++) {
    if (predictFn(points[i].x, points[i].y) === points[i].label) ok++;
  }
  return ok / points.length;
}

function fitLogisticMSE(points, { steps = 120, alpha = 0.25, l2 = 0 } = {}) {
  const n = points.length || 1;
  let w1 = 0;
  let w2 = 0;
  let b = 0;
  const lossHistory = [];
  const sig = (z) => {
    const cz = clamp(z, -35, 35);
    return 1 / (1 + Math.exp(-cz));
  };
  for (let step = 0; step < steps; step++) {
    let dw1 = 0;
    let dw2 = 0;
    let db = 0;
    let loss = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const y = p.label ? 1 : 0;
      const a = sig(w1 * p.x + w2 * p.y + b);
      const err = a - y;
      // Gradiente MSE sobre sigmoide: sufre saturación (a*(1-a)) y mínimos locales
      const grad = err * a * (1 - a);
      dw1 += grad * p.x;
      dw2 += grad * p.y;
      db += grad;
      loss += 0.5 * err * err;
    }
    loss = loss / n + (l2 / (2 * n)) * (w1 * w1 + w2 * w2);
    lossHistory.push(loss);
    w1 = clamp(w1 - alpha * (dw1 / n + (l2 / n) * w1), -30, 30);
    w2 = clamp(w2 - alpha * (dw2 / n + (l2 / n) * w2), -30, 30);
    b = clamp(b - alpha * (db / n), -30, 30);
  }
  const predictProb = (x, y) => sig(w1 * x + w2 * y + b);
  return { w1, w2, b, lossHistory, predictProb };
}

const MODE_DEFAULTS = {
  logistic: { l2: 0, alpha: 0.05, loss: 'mse' },
  multiclass: { outputMode: 'binary' },
  tree: { maxDepth: 1, minSamples: 12, criterion: 'variance' },
  forest: { nTrees: 1, maxDepth: 6 },
  boosting: { nTrees: 1, lr: 0.05, maxDepth: 1 },
  knn: { k: 1, normalize: false },
  naivebayes: { useLogProb: false, laplaceSmoothing: false },
  svm: { kernel: 'linear', C: 0.1, gamma: 0.5 },
  kmeans: { k: 2 },
  dbscan: { eps: 0.15, minPts: 8 },
  pca: { components: 1, purpose: 'compress' },
  anomalies: { method: 'gaussian', eps: 0.22 },
};

function getMode(mission) {
  return mission?.config?.mode || 'logistic';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS.logistic;
  const merged = { ...base, ...(mission?.defaults || {}) };
  if (mode === 'tree' && mission?.config?.task === 'reg' && !mission?.defaults?.criterion) {
    merged.criterion = 'entropy';
  }
  return clone(merged);
}

function evaluateLogistic(mission, s, seed) {
  const cfg = mission?.config || {};
  const { points } = makeBlobs2D(seed, 90, {
    centers: [[-1.3, -1.0], [1.4, 1.1]],
    std: cfg.std ?? 0.85,
  });
  const { train, val } = splitTrainVal(points, 0.3);
  const alpha = clamp(s.alpha, 0.01, 1.5);
  const l2 = clamp(s.l2, 0, 15);
  const loss = s.loss || 'crossentropy';

  const model = loss === 'mse'
    ? fitLogisticMSE(train, { steps: 90, alpha, l2 })
    : fitLogistic2D(train, { steps: 120, alpha, l2 });

  const trainAcc = calcAcc(train, (x, y) => (model.predictProb(x, y) >= 0.5 ? 1 : 0));
  const valAcc = calcAcc(val, (x, y) => (model.predictProb(x, y) >= 0.5 ? 1 : 0));
  const minAcc = cfg.minAcc ?? 0.84;
  const passed = loss === 'crossentropy' && valAcc >= minAcc && l2 <= (cfg.maxL2 ?? 8);

  return {
    passed,
    score: passed ? Math.round(85 + valAcc * 15) : clamp(Math.round(valAcc * 70 + (loss === 'crossentropy' ? 15 : 0)), 10, 82),
    metrics: [
      { label: 'Exactitud Val', value: `${fmtNum(valAcc * 100, 1)}%`, good: valAcc >= minAcc },
      { label: 'Exactitud Train', value: `${fmtNum(trainAcc * 100, 1)}%`, good: null },
      { label: 'Pérdida', value: loss === 'crossentropy' ? 'Entropía cruzada' : 'MSE', good: loss === 'crossentropy' },
      { label: 'L2', value: fmtNum(l2, 1), good: null },
    ],
    feedback: passed
      ? `Con entropía cruzada, α = ${fmtNum(alpha, 2)} y L2 = ${fmtNum(l2, 1)}, la frontera lineal separa con ${fmtNum(valAcc * 100, 1)}% en validación.`
      : `${loss === 'mse' ? 'MSE sobre sigmoide crea mesetas no convexas donde el gradiente se frena. Cambia a entropía cruzada. ' : ''}Exactitud en validación: ${fmtNum(valAcc * 100, 1)}% (meta ≥ ${fmtNum(minAcc * 100, 0)}%).`,
    hint: `Usa entropía cruzada (función convexa para regresión logística), α alrededor de 0.3–0.6 y L2 suave (0.1–2.0).`,
    data: { mode: 'logistic', points, val, lossHistory: model.lossHistory, w1: model.w1, w2: model.w2, b: model.b },
  };
}

function evaluateMulticlass(mission, s, seed) {
  const cfg = mission?.config || {};
  const targetMode = cfg.targetMode || 'softmax';
  const outputMode = s.outputMode || 'binary';

  const logits = [2.2, 0.7, -1.1];
  const exps = logits.map((z) => Math.exp(z));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const softmaxProbs = exps.map((e) => e / sumExp);
  const sigProbs = logits.map((z) => 1 / (1 + Math.exp(-z)));

  const probs = outputMode === 'softmax'
    ? softmaxProbs
    : outputMode === 'multilabel'
      ? sigProbs
      : [sigProbs[0], 1 - sigProbs[0], 0];
  const probSum = probs.reduce((a, b) => a + b, 0);

  const { points } = makeBlobs2D(seed, 90, {
    centers: [[-1.5, -1.1], [1.5, -1.0], [0, 1.5]],
    std: 0.72,
  });

  const passed = outputMode === targetMode;

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Capa salida', value: outputMode, good: passed },
      { label: 'Suma salidas', value: `${fmtNum(probSum * 100, 1)}%`, good: targetMode === 'softmax' ? Math.abs(probSum - 1) < 0.01 && outputMode === 'softmax' : outputMode === 'multilabel' },
      { label: 'Clases', value: targetMode === 'softmax' ? 'Excluyentes (1 de 3)' : 'Simultáneas (≥1)', good: null },
    ],
    feedback: passed
      ? targetMode === 'softmax'
        ? `Softmax reparte exactamente el 100% entre las 3 clases excluyentes (${probs.map((p) => fmtNum(p * 100, 0) + '%').join(' / ')}).`
        : `Multietiqueta con sigmoides independientes permite detectar varios atributos a la vez (suma = ${fmtNum(probSum * 100, 0)}%, no forzada a 100%).`
      : targetMode === 'softmax'
        ? `Elegiste "${outputMode}", pero las clases son mutuamente excluyentes (solo una es cierta a la vez). Con "${outputMode}" la suma da ${fmtNum(probSum * 100, 0)}% en vez de repartir el 100% con Softmax.`
        : `Elegiste "${outputMode}", pero un mismo registro puede llevar varias etiquetas a la vez. Necesitas salidas sigmoide independientes (multietiqueta), no una distribución que sume 100%.`,
    hint: targetMode === 'softmax'
      ? `Si una muestra pertenece a exactamente 1 clase entre K (>2), la capa de salida es Softmax.`
      : `Si una muestra puede tener 0, 1 o varias etiquetas simultáneas, usa una sigmoide independiente por etiqueta (multietiqueta).`,
    data: { mode: 'multiclass', points, probs, outputMode, targetMode },
  };
}

function evaluateTree(mission, s, seed) {
  const cfg = mission?.config || {};
  const task = cfg.task || 'class';
  const criterion = s.criterion || 'entropy';
  const maxDepth = Math.round(clamp(s.maxDepth, 1, 10));
  const minSamples = Math.round(clamp(s.minSamples, 1, 25));

  if (task === 'reg') {
    const rng = mulberry32(seed);
    const pts = [];
    for (let i = 0; i < 45; i++) {
      const x = randRange(rng, -3, 3);
      const y = 1.5 * Math.sin(x * 1.4) + 0.5 * x + randNorm(rng, 0, 0.35);
      pts.push({ x, y });
    }
    const { train, val } = splitTrainVal(pts, 0.3);
    const fit = fitDecisionTree(train, { maxDepth, minSamples, criterion, task: 'reg' });
    let sse = 0;
    for (let i = 0; i < val.length; i++) {
      const e = val[i].y - fit.predict(val[i].x, 0);
      sse += e * e;
    }
    const valRmse = Math.sqrt(sse / Math.max(1, val.length));
    const maxRmse = cfg.maxRmse ?? 0.72;
    const passed = criterion === 'variance' && valRmse <= maxRmse;

    return {
      passed,
      score: passed ? 95 : clamp(Math.round(90 - valRmse * 40), 10, 80),
      metrics: [
        { label: 'RMSE Val', value: fmtNum(valRmse, 3), good: valRmse <= maxRmse },
        { label: 'Varianza pond. raíz', value: fmtNum(fit.rootWeightedImpurity, 3), good: null },
        { label: 'Reducción var.', value: fmtNum(fit.rootSplitGain, 3), good: null },
        { label: 'Hojas', value: String(fit.leaves), good: null },
      ],
      feedback: passed
        ? `Árbol de regresión (profundidad ${fit.depth}, ${fit.leaves} hojas) minimiza la varianza ponderada (${fmtNum(fit.rootWeightedImpurity, 3)}) y logra RMSE Val = ${fmtNum(valRmse, 3)}.`
        : `${criterion !== 'variance' ? 'En regresión el criterio debe ser varianza ponderada (no entropía/Gini). ' : ''}RMSE Val = ${fmtNum(valRmse, 3)} (meta ≤ ${fmtNum(maxRmse, 2)}). Ajusta profundidad (${maxDepth}) y minSamples (${minSamples}) para evitar sobreajuste o subajuste.`,
      hint: `Para regresión usa criterio "variance" y busca profundidad moderada (3–5) con minSamples ≥ 3.`,
      data: { mode: 'tree', task: 'reg', pts, train, val, fit, criterion, maxDepth, minSamples },
    };
  }

  const { points } = makeMoons2D(seed, 100, cfg.noise ?? 0.2);
  const { train, val } = splitTrainVal(points, 0.3);
  const validCrit = criterion === 'entropy' || criterion === 'gini';
  const fit = fitDecisionTree(train, {
    maxDepth,
    minSamples,
    criterion: validCrit ? criterion : 'gini',
    task: 'class',
  });
  const trainAcc = calcAcc(train, fit.predict);
  const valAcc = calcAcc(val, fit.predict);
  const minAcc = cfg.minAcc ?? 0.84;
  const passed = validCrit && valAcc >= minAcc && maxDepth <= (cfg.maxAllowedDepth ?? 6);

  return {
    passed,
    score: passed ? Math.round(85 + valAcc * 15) : clamp(Math.round(valAcc * 75), 10, 80),
    metrics: [
      { label: 'Exactitud Val', value: `${fmtNum(valAcc * 100, 1)}%`, good: valAcc >= minAcc },
      { label: 'Exactitud Train', value: `${fmtNum(trainAcc * 100, 1)}%`, good: null },
      { label: 'Ganancia raíz', value: fmtNum(fit.rootSplitGain, 3), good: null },
      { label: 'Impureza pond.', value: fmtNum(fit.rootWeightedImpurity, 3), good: null },
    ],
    feedback: passed
      ? `Con criterio "${criterion}" (ganancia ${fmtNum(fit.rootSplitGain, 3)}, impureza ponderada ${fmtNum(fit.rootWeightedImpurity, 3)}), profundidad ${maxDepth} y minSamples ${minSamples} logra ${fmtNum(valAcc * 100, 1)}% en validación.`
      : `${!validCrit ? 'La varianza es para regresión; en clasificación usa Entropía o Gini (mayor ganancia = menor impureza ponderada). ' : ''}Train = ${fmtNum(trainAcc * 100, 1)}% vs Val = ${fmtNum(valAcc * 100, 1)}% (meta ≥ ${fmtNum(minAcc * 100, 0)}%). Controla la profundidad (≤ ${cfg.maxAllowedDepth ?? 6}) y minSamples.`,
    hint: `Elige Entropía o Gini (maximiza ganancia de información / minimiza impureza ponderada) y poda con profundidad 3–5 y minSamples ≥ 3.`,
    data: { mode: 'tree', task: 'class', points, train, val, fitArgs: { maxDepth, minSamples, criterion: validCrit ? criterion : 'gini' } },
  };
}

function evaluateForest(mission, s, seed) {
  const cfg = mission?.config || {};
  const { points } = makeMoons2D(seed, 100, cfg.noise ?? 0.24);
  const { train, val } = splitTrainVal(points, 0.3);
  const nTrees = Math.round(clamp(s.nTrees, 1, 35));
  const maxDepth = Math.round(clamp(s.maxDepth, 1, 8));

  const single = fitDecisionTree(train, { maxDepth, minSamples: 2, criterion: 'gini', task: 'class' });
  const singleValAcc = calcAcc(val, single.predict);

  const rf = fitRandomForest(train, { nTrees, maxDepth, seed, task: 'class' });
  const rfTrainAcc = calcAcc(train, rf.predict);
  const rfValAcc = calcAcc(val, rf.predict);

  const minAcc = cfg.minAcc ?? 0.85;
  const minTrees = cfg.minTrees ?? 7;
  const passed = nTrees >= minTrees && rfValAcc >= minAcc;

  return {
    passed,
    score: passed ? Math.round(86 + rfValAcc * 14) : clamp(Math.round(rfValAcc * 75), 10, 80),
    metrics: [
      { label: 'Val Bosque', value: `${fmtNum(rfValAcc * 100, 1)}%`, good: rfValAcc >= minAcc },
      { label: 'Val 1 Árbol', value: `${fmtNum(singleValAcc * 100, 1)}%`, good: null },
      { label: 'Train Bosque', value: `${fmtNum(rfTrainAcc * 100, 1)}%`, good: null },
      { label: 'Árboles (bagging)', value: String(nTrees), good: nTrees >= minTrees },
    ],
    feedback: passed
      ? `Random Forest con ${nTrees} árboles bootstrap (profundidad ${maxDepth}) reduce la varianza y sube la validación a ${fmtNum(rfValAcc * 100, 1)}% frente a ${fmtNum(singleValAcc * 100, 1)}% de un solo árbol.`
      : `Con ${nTrees} árbol(es) y profundidad ${maxDepth}, la validación queda en ${fmtNum(rfValAcc * 100, 1)}% (meta ≥ ${fmtNum(minAcc * 100, 0)}% con ≥ ${minTrees} árboles). Promedia más árboles con bootstrap.`,
    hint: `Combina ≥ ${minTrees} árboles (p. ej. 15–25) con profundidad 4–6 para suavizar la frontera sin sobreajustar ruido.`,
    data: { mode: 'forest', points, train, val, nTrees, maxDepth, singleValAcc, rfTrainAcc, rfValAcc },
  };
}

function evaluateBoosting(mission, s, seed) {
  const cfg = mission?.config || {};
  const { points } = makeMoons2D(seed, 100, cfg.noise ?? 0.2);
  const { train, val } = splitTrainVal(points, 0.3);
  const nTrees = Math.round(clamp(s.nTrees, 1, 30));
  const lr = clamp(s.lr, 0.02, 1.0);
  const maxDepth = Math.round(clamp(s.maxDepth, 1, 5));

  const gb = fitGradientBoosting(train, { nTrees, lr, maxDepth, task: 'class' });
  const trainAcc = calcAcc(train, gb.predict);
  const valAcc = calcAcc(val, gb.predict);

  const hist = gb.residualsNormHistory;
  const initRes = hist[0] || 0;
  const finalRes = hist[hist.length - 1] || 0;
  const minAcc = cfg.minAcc ?? 0.85;
  const minTrees = cfg.minTrees ?? 5;
  const passed = nTrees >= minTrees && valAcc >= minAcc && finalRes < initRes * 0.85;

  return {
    passed,
    score: passed ? Math.round(86 + valAcc * 14) : clamp(Math.round(valAcc * 72), 10, 80),
    metrics: [
      { label: 'Val Boosting', value: `${fmtNum(valAcc * 100, 1)}%`, good: valAcc >= minAcc },
      { label: 'Norma residuos', value: `${fmtNum(initRes, 1)} → ${fmtNum(finalRes, 1)}`, good: finalRes < initRes * 0.85 },
      { label: 'Árboles secuenciales', value: String(nTrees), good: nTrees >= minTrees },
      { label: 'Tasa (lr)', value: fmtNum(lr, 2), good: null },
    ],
    feedback: passed
      ? `Cada nuevo árbol se ajustó a los gradientes/residuos de error (norma ${fmtNum(initRes, 2)} → ${fmtNum(finalRes, 2)}), alcanzando ${fmtNum(valAcc * 100, 1)}% en validación.`
      : `Con ${nTrees} árboles (lr=${fmtNum(lr, 2)}, prof=${maxDepth}), la norma de residuos pasa de ${fmtNum(initRes, 2)} a ${fmtNum(finalRes, 2)} y validación queda en ${fmtNum(valAcc * 100, 1)}%. Sube el número de árboles o ajusta lr/profundidad.`,
    hint: `En Gradient Boosting / XGBoost cada árbol corrige los residuos (gradientes del error) del anterior. Usa 10–20 árboles débiles (profundidad 2–3) con lr ~0.25–0.45.`,
    data: { mode: 'boosting', points, train, val, nTrees, lr, maxDepth, residualsNormHistory: hist, trainAcc, valAcc },
  };
}

function evaluateKNN(mission, s, seed) {
  const cfg = mission?.config || {};
  const scaleY = cfg.scaleY ?? 25;
  const { points: rawPts } = makeMoons2D(seed, 90, 0.16);
  // Escalar eje Y para demostrar por qué k-NN sin normalizar falla
  const points = rawPts.map((p) => ({ x: p.x, y: p.y * scaleY, label: p.label }));
  const { train, val } = splitTrainVal(points, 0.3);
  const k = Math.round(clamp(s.k, 1, 25));
  const normalize = Boolean(s.normalize);

  let trainForKnn = train;
  let valForKnn = val;
  if (normalize) {
    const trScaled = normalizeFeatures(train.map((p) => [p.x, p.y]), 'zscore');
    const st0 = trScaled.stats[0];
    const st1 = trScaled.stats[1];
    trainForKnn = train.map((p, i) => ({ x: trScaled.rows[i][0], y: trScaled.rows[i][1], label: p.label }));
    valForKnn = val.map((p) => ({
      x: (p.x - st0.mean) / st0.std,
      y: (p.y - st1.mean) / st1.std,
      label: p.label,
    }));
  }

  const valAcc = calcAcc(valForKnn, (x, y) => predictKNN(trainForKnn, x, y, k).label);
  const trainAcc = calcAcc(trainForKnn, (x, y) => predictKNN(trainForKnn, x, y, k).label);

  const minAcc = cfg.minAcc ?? 0.85;
  const passed = normalize && valAcc >= minAcc && k >= (cfg.minK ?? 3);

  return {
    passed,
    score: passed ? Math.round(86 + valAcc * 14) : clamp(Math.round(valAcc * 70 + (normalize ? 15 : 0)), 10, 80),
    metrics: [
      { label: 'Exactitud Val', value: `${fmtNum(valAcc * 100, 1)}%`, good: valAcc >= minAcc },
      { label: 'Normalizado', value: normalize ? 'Sí (Z-score)' : 'No (eje Y ×' + scaleY + ')', good: normalize },
      { label: 'Vecinos k', value: String(k), good: k >= (cfg.minK ?? 3) },
      { label: 'Exactitud Train', value: `${fmtNum(trainAcc * 100, 1)}%`, good: null },
    ],
    feedback: passed
      ? `Al normalizar las distancias euclídeas y usar k = ${k} vecinos, ambos ejes pesan por igual y la validación sube a ${fmtNum(valAcc * 100, 1)}%.`
      : `${!normalize ? `El eje Y está en escala ×${scaleY}: la distancia euclídea ignora el eje X por completo. Activa normalización. ` : ''}${k < (cfg.minK ?? 3) ? `Con k = ${k} el modelo memoriza ruido local; prueba k entre 3 y 9. ` : ''}Exactitud en validación: ${fmtNum(valAcc * 100, 1)}%.`,
    hint: `k-NN depende de distancias geométricas: normaliza primero las variables y elige un k impar moderado (p. ej. 5 o 7).`,
    data: { mode: 'knn', points, train, val, trainForKnn, k, normalize, scaleY },
  };
}

function evaluateNaiveBayes(mission, s, seed) {
  const cfg = mission?.config || {};
  const useLogProb = Boolean(s.useLogProb);
  const laplaceSmoothing = Boolean(s.laplaceSmoothing);

  // Mensaje sospechoso con palabras clave y 1 palabra nueva no vista en spam
  const vocabTokens = [
    { token: 'urgente', pSpam: 0.14, pHam: 0.015 },
    { token: 'premio', pSpam: 0.11, pHam: 0.008 },
    { token: 'clave', pSpam: 0.09, pHam: 0.02 },
    { token: 'transferencia', pSpam: 0.08, pHam: 0.012 },
    { token: 'criptomoneda_x9', pSpam: 0.0, pHam: 0.005 }, // palabra nueva en spam!
  ];
  const nSpamDocs = 50;
  const vocabSize = 40;
  const alpha = laplaceSmoothing ? 1 : 0;

  let prodSpam = 0.4;
  let prodHam = 0.6;
  let logSpam = Math.log(0.4);
  let logHam = Math.log(0.6);

  const tokenRows = vocabTokens.map((tk) => {
    const rawS = tk.pSpam;
    const rawH = tk.pHam;
    const effS = laplaceSmoothing ? (rawS * nSpamDocs + alpha) / (nSpamDocs + alpha * vocabSize) : rawS;
    const effH = laplaceSmoothing ? (rawH * nSpamDocs + alpha) / (nSpamDocs + alpha * vocabSize) : rawH;
    prodSpam *= effS;
    prodHam *= effH;
    logSpam += Math.log(Math.max(effS, 1e-12));
    logHam += Math.log(Math.max(effH, 1e-12));
    return {
      Palabra: tk.token,
      'P(w|Spam)': fmtNum(effS, 4),
      'P(w|Legítimo)': fmtNum(effH, 4),
    };
  });

  // Simular underflow de multiplicación directa de 35 palabras en punto flotante
  const underflowed = !useLogProb;
  const zeroOutByUnseen = !laplaceSmoothing;
  let posteriorSpam = 0;
  if (zeroOutByUnseen) {
    posteriorSpam = 0;
  } else if (underflowed) {
    // Multiplicación directa de 30 tokens pequeños cae por debajo de precisión/rango -> NaN/0
    posteriorSpam = 0;
  } else {
    const maxL = Math.max(logSpam, logHam);
    const eS = Math.exp(logSpam - maxL);
    const eH = Math.exp(logHam - maxL);
    posteriorSpam = eS / (eS + eH);
  }

  const { points } = makeBlobs2D(seed, 80, { centers: [[-1.3, -0.8], [1.3, 1.0]], std: 0.9 });
  const passed = useLogProb && laplaceSmoothing;

  return {
    passed,
    score: passed ? 98 : (useLogProb || laplaceSmoothing ? 48 : 10),
    metrics: [
      { label: 'P(Spam | msg)', value: `${fmtNum(posteriorSpam * 100, 1)}%`, good: passed },
      { label: 'Suma de logs', value: useLogProb ? 'Activa' : 'Producto directo (underflow)', good: useLogProb },
      { label: 'Suavizado Laplace', value: laplaceSmoothing ? 'Activo (+1)' : 'Apagado (cero fatal)', good: laplaceSmoothing },
    ],
    feedback: passed
      ? `Con suavizado de Laplace (+1) ninguna palabra nueva anula la probabilidad (P(criptomoneda_x9|Spam) > 0), y sumando log-probabilidades evitamos el desbordamiento a cero: P(Spam) = ${fmtNum(posteriorSpam * 100, 1)}%.`
      : `${!laplaceSmoothing ? 'Sin suavizado de Laplace, la palabra inédita "criptomoneda_x9" tiene P=0 y multiplica toda la probabilidad de Spam a 0%. ' : ''}${!useLogProb ? 'Multiplicar decenas de probabilidades pequeñas sin logaritmos provoca underflow numérico.' : ''}`,
    hint: `Activa ambas defensas de Naive Bayes en texto: suavizado de Laplace (evita ceros por palabras no vistas) y suma de logaritmos (evita underflow).`,
    data: { mode: 'naivebayes', points, tokenRows, posteriorSpam, useLogProb, laplaceSmoothing },
  };
}

function evaluateSVM(mission, s, seed) {
  const cfg = mission?.config || {};
  const isNonlinear = cfg.dataset !== 'blobs';
  const { points } = isNonlinear
    ? makeMoons2D(seed, 80, cfg.noise ?? 0.14)
    : makeBlobs2D(seed, 80, { centers: [[-1.4, -1.0], [1.4, 1.1]], std: 0.8 });
  const { train, val } = splitTrainVal(points, 0.3);

  const kernel = s.kernel || 'linear';
  const C = clamp(s.C, 0.05, 50);
  const gamma = clamp(s.gamma, 0.05, 15);

  const svm = fitSVM2D(train, { C, kernel, gamma });
  const trainAcc = svm.accuracy;
  const valAcc = calcAcc(val, svm.predict);
  const gap = Math.max(0, trainAcc - valAcc);

  const minAcc = cfg.minAcc ?? 0.84;
  const maxGap = cfg.maxGap ?? 0.15;
  const reqKernel = cfg.requireKernel || (isNonlinear ? 'rbf' : null);
  const passed =
    valAcc >= minAcc &&
    gap <= maxGap &&
    (!reqKernel || kernel === reqKernel) &&
    gamma <= (cfg.maxGamma ?? 8);

  return {
    passed,
    score: passed ? Math.round(86 + valAcc * 14) : clamp(Math.round(valAcc * 74), 10, 80),
    metrics: [
      { label: 'Exactitud Val', value: `${fmtNum(valAcc * 100, 1)}%`, good: valAcc >= minAcc },
      { label: 'Exactitud Train', value: `${fmtNum(trainAcc * 100, 1)}%`, good: null },
      { label: 'Vectores soporte', value: `${svm.supportCount}/${train.length}`, good: null },
      { label: 'Margen', value: fmtNum(svm.margin, 2), good: svm.margin > 0.2 },
    ],
    feedback: passed
      ? `SVM con kernel ${kernel.toUpperCase()} (C = ${fmtNum(C, 1)}${kernel === 'rbf' ? `, γ = ${fmtNum(gamma, 2)}` : ''}) usa ${svm.supportCount} vectores de soporte y logra ${fmtNum(valAcc * 100, 1)}% en validación sin sobreajuste.`
      : `${reqKernel && kernel !== reqKernel ? `Las dos lunas no son linealmente separables: cambia el kernel a RBF. ` : ''}Validación = ${fmtNum(valAcc * 100, 1)}% (Train = ${fmtNum(trainAcc * 100, 1)}%, brecha = ${fmtNum(gap * 100, 1)} pp). ${gamma > (cfg.maxGamma ?? 8) ? 'γ demasiado alto crea islas alrededor de cada punto (sobreajuste).' : 'Ajusta C y γ para equilibrar margen y frontera.'}`,
    hint: isNonlinear
      ? `Elige kernel RBF con C entre 1 y 10 y γ moderado (0.5–3.0) para doblar la frontera sin memorizar puntos aislados.`
      : `Ajusta C para mantener un margen amplio con alta exactitud en validación.`,
    data: { mode: 'svm', points, train, val, kernel, C, gamma, supportCount: svm.supportCount, margin: svm.margin },
  };
}

function evaluateKMeans(mission, s, seed) {
  const cfg = mission?.config || {};
  const targetK = cfg.targetK ?? 3;
  const centers = targetK === 4
    ? [[-1.8, -1.6], [1.8, -1.5], [-1.7, 1.6], [1.7, 1.7]]
    : [[-1.8, -1.2], [1.8, -1.1], [0, 1.7]];
  const { points } = makeBlobs2D(seed, 90, { centers, std: cfg.std ?? 0.55 });
  const k = Math.round(clamp(s.k, 1, 6));

  const res = runKMeans(points, { k, seed });
  const passed = k === targetK;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round(50 + res.silhouette * 40), 10, 78),
    metrics: [
      { label: 'Clústeres k', value: String(k), good: passed },
      { label: 'Silueta media', value: fmtNum(res.silhouette, 3), good: res.silhouette >= 0.45 },
      { label: 'Inercia (SSE)', value: fmtNum(res.inertia, 1), good: null },
    ],
    feedback: passed
      ? `k = ${k} coincide con el codo de inercia (${fmtNum(res.inertia, 1)}) y maximiza la cohesión/separación (silueta = ${fmtNum(res.silhouette, 3)}).`
      : `Con k = ${k}, la silueta es ${fmtNum(res.silhouette, 3)} y la inercia ${fmtNum(res.inertia, 1)}. Observa en la curva del codo dónde deja de caer bruscamente la inercia y dónde alcanza su pico la silueta.`,
    hint: `Recuerda: la inercia siempre baja al subir k, pero el codo y el máximo del coeficiente de silueta revelan el número natural de grupos.`,
    data: { mode: 'kmeans', points, res, k, targetK },
  };
}

function evaluateDBSCAN(mission, s, seed) {
  const cfg = mission?.config || {};
  const { points: moonPts } = makeMoons2D(seed, 84, cfg.noise ?? 0.06);
  const points = moonPts.slice();
  if (cfg.withNoise !== false) {
    points.push({ x: -1.8, y: 1.9, label: -1 });
    points.push({ x: 2.6, y: 1.8, label: -1 });
    points.push({ x: 2.7, y: -1.4, label: -1 });
    points.push({ x: -1.6, y: -1.4, label: -1 });
  }

  const eps = clamp(s.eps, 0.1, 1.5);
  const minPts = Math.round(clamp(s.minPts, 2, 12));
  const res = runDBSCAN(points, { eps, minPts });

  const targetClusters = cfg.targetClusters ?? 2;
  const maxNoise = cfg.maxNoise ?? 12;
  const minNoise = cfg.withNoise !== false ? 2 : 0;
  const passed = res.clusters === targetClusters && res.noiseCount >= minNoise && res.noiseCount <= maxNoise;

  return {
    passed,
    score: passed ? 96 : clamp(Math.round(40 + (res.clusters === targetClusters ? 35 : 0)), 15, 78),
    metrics: [
      { label: 'Clústeres densos', value: String(res.clusters), good: res.clusters === targetClusters },
      { label: 'Puntos de ruido', value: String(res.noiseCount), good: res.noiseCount >= minNoise && res.noiseCount <= maxNoise },
      { label: 'Radio ε', value: fmtNum(eps, 2), good: null },
      { label: 'MinPts', value: String(minPts), good: null },
    ],
    feedback: passed
      ? `DBSCAN (ε = ${fmtNum(eps, 2)}, MinPts = ${minPts}) separa exactamente ${res.clusters} formas no esféricas y aísla ${res.noiseCount} valores atípicos como ruido.`
      : `Con ε = ${fmtNum(eps, 2)} y MinPts = ${minPts} aparecen ${res.clusters} clúster(es) y ${res.noiseCount} puntos marcados como ruido (objetivo: ${targetClusters} grupos y ${minNoise}–${maxNoise} atípicos). ${res.clusters < targetClusters ? 'Si ε es muy grande fusiona ambas lunas (o si es muy pequeño todo es ruido).' : 'Ajusta ε para conectar cada luna sin unirlas entre sí.'}`,
    hint: `Prueba ε entre 0.30 y 0.50 con MinPts entre 3 y 5 para seguir las dos lunas dejando fuera los 4 puntos aislados.`,
    data: { mode: 'dbscan', points, res, eps, minPts },
  };
}

function evaluatePCA(mission, s, seed) {
  const cfg = mission?.config || {};
  const rng = mulberry32(seed);
  const n = 70;
  const matrix = [];
  for (let i = 0; i < n; i++) {
    const z1 = randNorm(rng, 0, 2.2);
    const z2 = randNorm(rng, 0, 1.0);
    const x1 = z1 + randNorm(rng, 0, 0.25);
    const x2 = 0.85 * z1 + 0.4 * z2 + randNorm(rng, 0, 0.25);
    const x3 = -0.6 * z1 + 0.9 * z2 + randNorm(rng, 0, 0.2);
    const x4 = 0.3 * z1 - 0.5 * z2 + randNorm(rng, 0, 0.2);
    matrix.push([x1, x2, x3, x4]);
  }

  const pca = runPCA2D(matrix);
  const components = Math.round(clamp(s.components, 1, 2));
  const purpose = s.purpose || 'plot2d';

  const var1 = pca.explainedVarRatio[0] || 0;
  const var2 = (pca.explainedVarRatio[0] || 0) + (pca.explainedVarRatio[1] || 0);
  const retained = components === 1 ? var1 : var2;

  const targetPurpose = cfg.targetPurpose || 'plot2d';
  const minVar = cfg.minVar ?? 0.88;
  const passed = purpose === targetPurpose && retained >= minVar && (targetPurpose !== 'plot2d' || components === 2);

  return {
    passed,
    score: passed ? 97 : clamp(Math.round(retained * 60 + (purpose === targetPurpose ? 25 : 0)), 15, 78),
    metrics: [
      { label: 'Varianza retenida', value: `${fmtNum(retained * 100, 1)}%`, good: retained >= minVar },
      { label: 'PC1', value: `${fmtNum(var1 * 100, 1)}%`, good: null },
      { label: 'PC1 + PC2', value: `${fmtNum(var2 * 100, 1)}%`, good: null },
      { label: 'Uso elegido', value: purpose === 'plot2d' ? 'Visualizar 2D' : 'Comprimir', good: purpose === targetPurpose },
    ],
    feedback: passed
      ? `Con ${components} componentes se retiene el ${fmtNum(retained * 100, 1)}% de la varianza de 4D→${components}D${purpose === 'plot2d' ? ', ideal para visualizar la nube en pantalla (mientras los embeddings reales trabajan en cientos de dimensiones).' : '.'}`
      : `Con ${components} componente(s) retienes ${fmtNum(retained * 100, 1)}% (meta ≥ ${fmtNum(minVar * 100, 0)}%)${purpose !== targetPurpose ? ` y el propósito adecuado aquí es "${targetPurpose === 'plot2d' ? 'Visualizar en 2D' : 'Comprimir'}".` : '.'}`,
    hint: `Subir a 2 componentes pasa de ${fmtNum(var1 * 100, 0)}% a ${fmtNum(var2 * 100, 0)}% de varianza explicada. Recuerda: 2D se usa para visualizar, no para comprimir embeddings de producción.`,
    data: { mode: 'pca', pca, components, purpose, retained },
  };
}

function evaluateAnomalies(mission, s, seed) {
  const cfg = mission?.config || {};
  const rng = mulberry32(seed);
  const points = [];
  const isAnomalyTrue = [];

  for (let i = 0; i < 64; i++) {
    points.push({ x: randNorm(rng, 0, 0.75), y: randNorm(rng, 0, 0.75) });
    isAnomalyTrue.push(false);
  }
  const anomCoords = [
    [2.8, 2.5], [-2.7, 2.4], [2.6, -2.6], [-2.5, -2.5], [3.0, 0.2], [-0.2, 2.9],
  ];
  for (let i = 0; i < anomCoords.length; i++) {
    points.push({ x: anomCoords[i][0], y: anomCoords[i][1] });
    isAnomalyTrue.push(true);
  }

  const method = s.method || 'gaussian';
  const eps = clamp(s.eps, 0.002, 0.25);
  const det = detectGaussianAnomalies(points, { eps, mode: method });

  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (let i = 0; i < points.length; i++) {
    if (det.flags[i] && isAnomalyTrue[i]) tp++;
    else if (det.flags[i] && !isAnomalyTrue[i]) fp++;
    else if (!det.flags[i] && isAnomalyTrue[i]) fn++;
  }
  const recall = tp / Math.max(1, anomCoords.length);
  const fpr = fp / 64;
  const precision = tp + fp ? tp / (tp + fp) : 0;

  const minRecall = cfg.minRecall ?? 0.8;
  const maxFpr = cfg.maxFpr ?? 0.1;
  const reqMethod = cfg.requireMethod;
  const passed = recall >= minRecall && fpr <= maxFpr && (!reqMethod || method === reqMethod);

  return {
    passed,
    score: passed ? Math.round(85 + precision * 15) : clamp(Math.round(recall * 55 + (1 - fpr) * 25), 10, 80),
    metrics: [
      { label: 'Recall anomalías', value: `${fmtNum(recall * 100, 0)}% (${tp}/${anomCoords.length})`, good: recall >= minRecall },
      { label: 'Falsas alarmas', value: `${fp} (${fmtNum(fpr * 100, 1)}%)`, good: fpr <= maxFpr },
      { label: 'Precisión', value: `${fmtNum(precision * 100, 1)}%`, good: precision >= 0.65 },
      { label: 'Marcadas', value: String(det.anomalyCount), good: null },
    ],
    feedback: passed
      ? `Método "${method}" con ε = ${fmtNum(eps, 3)} detecta ${tp}/${anomCoords.length} anomalías reales (${fmtNum(recall * 100, 0)}% recall) con solo ${fp} falsa(s) alarma(s).`
      : `Con "${method}" y ε = ${fmtNum(eps, 3)} marcas ${det.anomalyCount} puntos: capturas ${tp}/${anomCoords.length} anomalías pero con ${fp} falsas alarmas. Ajusta ε para separar la cola anómala sin invadir la nube normal.`,
    hint: method === 'isolation'
      ? `En Isolation Forest, ε < 0.25 actúa como proporción esperada de anomalías (~0.08–0.11 para 6 de 70 puntos).`
      : `En Gaussiana, ε es el umbral mínimo de densidad p(x): prueba valores entre 0.015 y 0.05.`,
    data: { mode: 'anomalies', points, isAnomalyTrue, flags: det.flags, method, eps },
  };
}

function renderVisual(vizEl, mission, state, evalResult) {
  const mode = getMode(mission);
  const d = evalResult?.data || {};

  if (mode === 'pca') {
    const pts = d.pca.projected.map((p) => ({
      x: p[0],
      y: d.components === 1 ? 0 : p[1],
      label: 0,
    }));
    const scatter = renderScatterLineSVG({
      points: pts,
      xLabel: 'Componente Principal 1 (PC1)',
      yLabel: d.components === 1 ? 'Proyección 1D (y=0)' : 'Componente Principal 2 (PC2)',
      height: 235,
    });
    const varBars = renderBarChartSVG({
      items: d.pca.explainedVarRatio.slice(0, 4).map((v, i) => ({
        label: `PC${i + 1}`,
        value: v * 100,
        color: i < d.components ? 'var(--ok)' : 'var(--border-strong)',
      })),
      unit: '%',
      height: 235,
    });
    vizEl.innerHTML = `
      <div class="split-2">
        <div class="chart-frame">${scatter}</div>
        <div class="chart-frame">${varBars}</div>
      </div>
    `;
    return;
  }

  if (mode === 'naivebayes') {
    const tableHtml = renderDataTableHTML(d.tokenRows, { maxRows: 8, badNulls: false });
    const bars = renderBarChartSVG({
      items: [
        { label: 'P(Spam | msg)', value: d.posteriorSpam * 100, color: d.posteriorSpam > 0.5 ? 'var(--ok)' : 'var(--bad)' },
        { label: 'P(Legítimo | msg)', value: (1 - d.posteriorSpam) * 100, color: 'var(--bi)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 205,
    });
    vizEl.innerHTML = `
      <div class="split-2">
        <div>${tableHtml}</div>
        <div class="chart-frame">${bars}</div>
      </div>
    `;
    return;
  }

  if (mode === 'tree' && d.task === 'reg') {
    const model = fitDecisionTree(d.train, {
      maxDepth: d.maxDepth,
      minSamples: d.minSamples,
      criterion: d.criterion,
      task: 'reg',
    });
    const pts = [
      ...d.train.map((p) => ({ x: p.x, y: p.y, label: 0 })),
      ...d.val.map((p) => ({ x: p.x, y: p.y, label: 1 })),
    ];
    const scatter = renderScatterLineSVG({
      points: pts,
      colorByLabel: true,
      lineFn: (x) => model.predict(x, 0),
      xLabel: 'x (azul: Train · terracota: Val)',
      yLabel: 'y',
      height: 245,
    });
    vizEl.innerHTML = `<div class="chart-frame">${scatter}</div>`;
    return;
  }

  // Modos con mapa 2D en <canvas> via renderDecisionGridCanvas
  let sideChartHTML = '';
  let ptsToDraw = d.points || [];
  let predictFn = () => 0.5;
  let centroids = null;
  let supportPoints = null;
  let xRange = [-3.2, 3.2];
  let yRange = [-3.2, 3.2];

  if (mode === 'logistic') {
    const sig = (z) => 1 / (1 + Math.exp(-clamp(z, -35, 35)));
    predictFn = (x, y) => sig(d.w1 * x + d.w2 * y + d.b);
    sideChartHTML = renderLineChartSVG({
      series: [{ name: 'Pérdida entrenamiento', values: d.lossHistory || [0], color: 'var(--ml)' }],
      labels: (d.lossHistory || []).map((_, i) => String(i + 1)),
      yLabel: 'Loss',
      height: 235,
    });
  } else if (mode === 'multiclass') {
    const model = fitRandomForest(d.points, { nTrees: 9, maxDepth: 4, seed: Number(mission?.seed) || 1, task: 'class' });
    predictFn = (x, y) => model.predict(x, y);
    sideChartHTML = renderBarChartSVG({
      items: d.probs.map((p, i) => ({
        label: `Clase ${i + 1}`,
        value: p * 100,
        color: i === 0 ? 'var(--bi)' : i === 1 ? 'var(--ml)' : 'var(--ia)',
      })),
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 235,
    });
  } else if (mode === 'tree') {
    const model = fitDecisionTree(d.train, { ...d.fitArgs, task: 'class' });
    predictFn = (x, y) => model.predict(x, y);
    xRange = [-1.6, 2.6];
    yRange = [-1.4, 1.8];
  } else if (mode === 'forest') {
    const rf = fitRandomForest(d.train, { nTrees: d.nTrees, maxDepth: d.maxDepth, seed: Number(mission?.seed) || 1, task: 'class' });
    predictFn = (x, y) => rf.predict(x, y);
    xRange = [-1.6, 2.6];
    yRange = [-1.4, 1.8];
    sideChartHTML = renderBarChartSVG({
      items: [
        { label: '1 Árbol (Val)', value: d.singleValAcc * 100, color: 'var(--brass)' },
        { label: `Bosque (${d.nTrees}) Val`, value: d.rfValAcc * 100, color: 'var(--ok)' },
        { label: `Bosque Train`, value: d.rfTrainAcc * 100, color: 'var(--bi)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 235,
    });
  } else if (mode === 'boosting') {
    const gb = fitGradientBoosting(d.train, { nTrees: d.nTrees, lr: d.lr, maxDepth: d.maxDepth, task: 'class' });
    predictFn = (x, y) => gb.predict(x, y);
    xRange = [-1.6, 2.6];
    yRange = [-1.4, 1.8];
    sideChartHTML = renderLineChartSVG({
      series: [{ name: 'Norma residuos ||r||', values: d.residualsNormHistory, color: 'var(--ml)' }],
      labels: d.residualsNormHistory.map((_, i) => `T${i}`),
      yLabel: '||y − p||',
      height: 235,
    });
  } else if (mode === 'knn') {
    const scaleY = d.scaleY || 25;
    xRange = [-1.6, 2.6];
    yRange = [-1.4 * scaleY, 1.8 * scaleY];
    if (d.normalize) {
      const trScaled = normalizeFeatures(d.train.map((p) => [p.x, p.y]), 'zscore');
      const st0 = trScaled.stats[0];
      const st1 = trScaled.stats[1];
      predictFn = (x, y) => predictKNN(d.trainForKnn, (x - st0.mean) / st0.std, (y - st1.mean) / st1.std, d.k).label;
    } else {
      predictFn = (x, y) => predictKNN(d.train, x, y, d.k).label;
    }
    sideChartHTML = renderBarChartSVG({
      items: [
        { label: 'Val', value: calcAcc(d.normalize ? d.val.map((p) => { const trS = normalizeFeatures(d.train.map((q) => [q.x, q.y]), 'zscore'); return { x: (p.x - trS.stats[0].mean) / trS.stats[0].std, y: (p.y - trS.stats[1].mean) / trS.stats[1].std, label: p.label }; }) : d.val, (x, y) => predictKNN(d.normalize ? d.trainForKnn : d.train, x, y, d.k).label) * 100, color: d.normalize ? 'var(--ok)' : 'var(--bad)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 235,
    });
  } else if (mode === 'svm') {
    const svm = fitSVM2D(d.train, { C: d.C, kernel: d.kernel, gamma: d.gamma });
    predictFn = (x, y) => svm.predict(x, y);
    xRange = [-2.6, 2.8];
    yRange = [-2.4, 2.6];
    // Resaltar algunos puntos de margen cercanos a la frontera
    supportPoints = d.train.slice(0, Math.min(8, d.supportCount));
  } else if (mode === 'kmeans') {
    centroids = d.res.centroids;
    ptsToDraw = d.points.map((p, i) => ({ x: p.x, y: p.y, label: d.res.assignments[i] }));
    predictFn = (x, y) => {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < centroids.length; i++) {
        const dist = (x - centroids[i].x) ** 2 + (y - centroids[i].y) ** 2;
        if (dist < bestD) { bestD = dist; best = i; }
      }
      return best;
    };
    sideChartHTML = renderLineChartSVG({
      series: [
        { name: 'Inercia', values: d.res.elbow.map((e) => e.inertia), color: 'var(--bi)' },
        { name: 'Silueta ×100', values: d.res.elbow.map((e) => e.silhouette * 100), color: 'var(--ml)' },
      ],
      labels: d.res.elbow.map((e) => `k=${e.k}`),
      markers: [{ index: Math.max(0, d.k - 1), label: `k=${d.k}`, color: 'var(--brass)' }],
      height: 235,
    });
  } else if (mode === 'dbscan') {
    xRange = [-2.4, 3.1];
    yRange = [-1.9, 2.4];
    ptsToDraw = d.points.map((p, i) => {
      const lbl = d.res.labels[i];
      return {
        x: p.x,
        y: p.y,
        label: lbl < 0 ? 3 : lbl,
        color: lbl < 0 ? '#B9443A' : undefined,
      };
    });
    predictFn = () => 0.5;
  } else if (mode === 'anomalies') {
    xRange = [-3.4, 3.4];
    yRange = [-3.4, 3.4];
    ptsToDraw = d.points.map((p, i) => ({
      x: p.x,
      y: p.y,
      label: d.flags[i] ? 1 : 0,
      color: d.flags[i] ? '#B9443A' : '#2A7B7C',
    }));
    supportPoints = d.points.filter((_, i) => d.flags[i]);
    predictFn = () => 0.5;
  }

  vizEl.innerHTML = sideChartHTML
    ? `<div class="split-2"><div class="chart-frame"><canvas width="360" height="240" data-role="grid-canvas"></canvas></div><div class="chart-frame">${sideChartHTML}</div></div>`
    : `<div class="chart-frame"><canvas width="420" height="260" data-role="grid-canvas"></canvas></div>`;

  const canvas = vizEl.querySelector('[data-role="grid-canvas"]');
  if (canvas) {
    renderDecisionGridCanvas(canvas, {
      points: ptsToDraw,
      predictFn,
      xRange,
      yRange,
      centroids,
      supportPoints,
    });
  }
}

function renderControlsHTML(mission, state) {
  const mode = getMode(mission);

  if (mode === 'logistic') {
    const losses = [
      { v: 'mse', t: 'MSE (error cuadrático)', d: 'No convexa con sigmoide' },
      { v: 'crossentropy', t: 'Entropía cruzada (Log-Loss)', d: 'Convexa y estable' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Función de pérdida</span></div>
          <div class="choice-grid">
            ${losses.map((l) => `<button type="button" class="choice-btn ${state.loss === l.v ? 'active' : ''}" data-choice="loss" data-value="${l.v}"><strong>${l.t}</strong><span class="muted">${l.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Tasa de aprendizaje (α)</span><span class="control-value" data-val-for="alpha">${fmtNum(state.alpha, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="alpha" min="0.02" max="1.0" step="0.02" value="${state.alpha}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Regularización L2</span><span class="control-value" data-val-for="l2">${fmtNum(state.l2, 1)}</span></div>
          <div class="slider-row"><input type="range" data-field="l2" min="0" max="10" step="0.5" value="${state.l2}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'multiclass') {
    const opts = [
      { v: 'binary', t: 'Binaria (1 sigmoide)', d: 'Solo 2 clases (sí/no)' },
      { v: 'softmax', t: 'Softmax (K excluyentes)', d: 'Probabilidades suman 100%' },
      { v: 'multilabel', t: 'Multietiqueta (K sigmoides)', d: 'Varias etiquetas a la vez' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Arquitectura de capa de salida</span></div>
        <div class="choice-grid">
          ${opts.map((o) => `<button type="button" class="choice-btn ${state.outputMode === o.v ? 'active' : ''}" data-choice="outputMode" data-value="${o.v}"><strong>${o.t}</strong><span class="muted">${o.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'tree') {
    const crits = [
      { v: 'entropy', t: 'Entropía (Ganancia inf.)', d: 'Clasificación' },
      { v: 'gini', t: 'Impureza Gini', d: 'Clasificación' },
      { v: 'variance', t: 'Varianza ponderada', d: 'Regresión' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Criterio de división</span></div>
          <div class="choice-grid">
            ${crits.map((c) => `<button type="button" class="choice-btn ${state.criterion === c.v ? 'active' : ''}" data-choice="criterion" data-value="${c.v}"><strong>${c.t}</strong><span class="muted">${c.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Profundidad máxima</span><span class="control-value" data-val-for="maxDepth">${Math.round(state.maxDepth)}</span></div>
          <div class="slider-row"><input type="range" data-field="maxDepth" min="1" max="10" step="1" value="${state.maxDepth}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Mínimo muestras por hoja</span><span class="control-value" data-val-for="minSamples">${Math.round(state.minSamples)}</span></div>
          <div class="slider-row"><input type="range" data-field="minSamples" min="1" max="20" step="1" value="${state.minSamples}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'forest') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Número de árboles (nTrees)</span><span class="control-value" data-val-for="nTrees">${Math.round(state.nTrees)}</span></div>
          <div class="slider-row"><input type="range" data-field="nTrees" min="1" max="30" step="2" value="${state.nTrees}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Profundidad máxima</span><span class="control-value" data-val-for="maxDepth">${Math.round(state.maxDepth)}</span></div>
          <div class="slider-row"><input type="range" data-field="maxDepth" min="1" max="8" step="1" value="${state.maxDepth}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'boosting') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Árboles secuenciales (residuos)</span><span class="control-value" data-val-for="nTrees">${Math.round(state.nTrees)}</span></div>
          <div class="slider-row"><input type="range" data-field="nTrees" min="1" max="25" step="1" value="${state.nTrees}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Tasa de aprendizaje (lr)</span><span class="control-value" data-val-for="lr">${fmtNum(state.lr, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="lr" min="0.05" max="0.8" step="0.05" value="${state.lr}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Profundidad por árbol</span><span class="control-value" data-val-for="maxDepth">${Math.round(state.maxDepth)}</span></div>
          <div class="slider-row"><input type="range" data-field="maxDepth" min="1" max="5" step="1" value="${state.maxDepth}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'knn') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Vecinos (k)</span><span class="control-value" data-val-for="k">${Math.round(state.k)}</span></div>
          <div class="slider-row"><input type="range" data-field="k" min="1" max="21" step="2" value="${state.k}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Escala de distancias</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.normalize ? 'active' : ''}" data-toggle="normalize">
              ${state.normalize ? '✓ Normalizar variables (Z-score)' : '○ Sin normalizar'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'naivebayes') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Estabilidad numérica</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.useLogProb ? 'active' : ''}" data-toggle="useLogProb">
              ${state.useLogProb ? '✓ Sumar log-probabilidades' : '○ Multiplicar probabilidades directas'}
            </button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Palabras inéditas</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.laplaceSmoothing ? 'active' : ''}" data-toggle="laplaceSmoothing">
              ${state.laplaceSmoothing ? '✓ Suavizado de Laplace (+1)' : '○ Sin suavizado (cero fatal)'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'svm') {
    const kernels = [
      { v: 'linear', t: 'Kernel Lineal', d: 'Hiperplano recto' },
      { v: 'rbf', t: 'Kernel RBF (Gaussiano)', d: 'Frontera curva' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Kernel SVM</span></div>
          <div class="choice-grid">
            ${kernels.map((k) => `<button type="button" class="choice-btn ${state.kernel === k.v ? 'active' : ''}" data-choice="kernel" data-value="${k.v}"><strong>${k.t}</strong><span class="muted">${k.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Margen suave (C)</span><span class="control-value" data-val-for="C">${fmtNum(state.C, 1)}</span></div>
          <div class="slider-row"><input type="range" data-field="C" min="0.1" max="20" step="0.5" value="${state.C}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Alcance RBF (γ)</span><span class="control-value" data-val-for="gamma">${fmtNum(state.gamma, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="gamma" min="0.1" max="12" step="0.2" value="${state.gamma}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'kmeans') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Número de centroides (k)</span><span class="control-value" data-val-for="k">${Math.round(state.k)}</span></div>
        <div class="slider-row"><input type="range" data-field="k" min="1" max="6" step="1" value="${state.k}"></div>
      </div>
    `;
  }

  if (mode === 'dbscan') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Radio vecindad (ε)</span><span class="control-value" data-val-for="eps">${fmtNum(state.eps, 2)}</span></div>
          <div class="slider-row"><input type="range" data-field="eps" min="0.1" max="1.2" step="0.05" value="${state.eps}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Mínimo puntos núcleo (MinPts)</span><span class="control-value" data-val-for="minPts">${Math.round(state.minPts)}</span></div>
          <div class="slider-row"><input type="range" data-field="minPts" min="2" max="10" step="1" value="${state.minPts}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'pca') {
    const opts = [
      { v: 'plot2d', t: 'Visualizar nube en 2D', d: 'Dibujar ejes principales' },
      { v: 'compress', t: 'Comprimir reteniendo varianza', d: 'Reducir redundancia' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Componentes retenidos</span><span class="control-value" data-val-for="components">${Math.round(state.components)}</span></div>
          <div class="slider-row"><input type="range" data-field="components" min="1" max="2" step="1" value="${state.components}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Propósito</span></div>
          <div class="choice-grid">
            ${opts.map((o) => `<button type="button" class="choice-btn ${state.purpose === o.v ? 'active' : ''}" data-choice="purpose" data-value="${o.v}"><strong>${o.t}</strong><span class="muted">${o.d}</span></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  const methods = [
    { v: 'gaussian', t: 'Densidad Gaussiana', d: 'p(x) < ε' },
    { v: 'isolation', t: 'Isolation Forest', d: 'Aísla en pocos cortes' },
  ];
  return `
    <div class="controls-grid">
      <div class="control-group">
        <div class="control-label"><span>Detector</span></div>
        <div class="choice-grid">
          ${methods.map((m) => `<button type="button" class="choice-btn ${state.method === m.v ? 'active' : ''}" data-choice="method" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Umbral (ε)</span><span class="control-value" data-val-for="eps">${fmtNum(state.eps, 3)}</span></div>
        <div class="slider-row"><input type="range" data-field="eps" min="0.005" max="0.25" step="0.005" value="${state.eps}"></div>
      </div>
    </div>
  `;
}

function bindEvents(container) {
  container.querySelectorAll('input[type="range"][data-field]').forEach((inp) => {
    const field = inp.dataset.field;
    const digits = inp.step && inp.step.includes('.') ? inp.step.split('.')[1].length : 0;
    inp.addEventListener('input', () => {
      const val = Number(inp.value);
      const badge = container.querySelector(`[data-val-for="${field}"]`);
      if (badge) badge.textContent = digits > 0 ? fmtNum(val, digits) : String(Math.round(val));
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
      const next = !container._latestState?.[field];
      container._onChange?.({ [field]: next });
    });
  });
}

function syncControls(container, state) {
  container.querySelectorAll('input[type="range"][data-field]').forEach((inp) => {
    const field = inp.dataset.field;
    if (state[field] !== undefined) {
      inp.value = String(state[field]);
      const digits = inp.step && inp.step.includes('.') ? inp.step.split('.')[1].length : 0;
      const badge = container.querySelector(`[data-val-for="${field}"]`);
      if (badge) badge.textContent = digits > 0 ? fmtNum(state[field], digits) : String(Math.round(state[field]));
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
      normalize: on ? '✓ Normalizar variables (Z-score)' : '○ Sin normalizar',
      useLogProb: on ? '✓ Sumar log-probabilidades' : '○ Multiplicar probabilidades directas',
      laplaceSmoothing: on ? '✓ Suavizado de Laplace (+1)' : '○ Sin suavizado (cero fatal)',
    };
    if (map[field]) btn.textContent = map[field];
  });
}

export default {
  id: 'classifier-2d',
  label: 'Fronteras 2D y Clasificadores',
  getDefaults,
  evaluate(mission, state) {
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    const seed = Number(mission?.seed) || 202;
    switch (mode) {
      case 'multiclass': return evaluateMulticlass(mission, merged, seed);
      case 'tree': return evaluateTree(mission, merged, seed);
      case 'forest': return evaluateForest(mission, merged, seed);
      case 'boosting': return evaluateBoosting(mission, merged, seed);
      case 'knn': return evaluateKNN(mission, merged, seed);
      case 'naivebayes': return evaluateNaiveBayes(mission, merged, seed);
      case 'svm': return evaluateSVM(mission, merged, seed);
      case 'kmeans': return evaluateKMeans(mission, merged, seed);
      case 'dbscan': return evaluateDBSCAN(mission, merged, seed);
      case 'pca': return evaluatePCA(mission, merged, seed);
      case 'anomalies': return evaluateAnomalies(mission, merged, seed);
      default: return evaluateLogistic(mission, merged, seed);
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
