import {
  makeLinearData,
  makePolyData,
  makeTimeSeries,
  makeDriftData,
  fitLinearOLS,
  runGradientDescent,
  normalizeFeatures,
  fitPolyRidgeLasso,
  forecastSeries,
} from '../../engine/math-ml.js';
import { mulberry32, randNorm } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
  renderScatterLineSVG,
  renderBarChartSVG,
  renderLineChartSVG,
} from '../charts.js';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj ?? {}));
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function mean(arr) {
  if (!arr.length) return 0;
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s / arr.length;
}

const MODE_DEFAULTS = {
  cost: { w: 0, b: 0 },
  gradient: { alpha: 0.45, steps: 25, simultaneous: false, normalize: false },
  scale: { normMode: 'none', alpha: 0.05 },
  poly: { degree: 9, lambda: 0, regType: 'none' },
  curves: { action: 'more-data' },
  series: { method: 'naive', alpha: 0.35 },
  drift: { retrain: false, monitorPsi: false, alertThreshold: 0.8 },
};

function getMode(mission) {
  return mission?.config?.mode || 'cost';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS.cost;
  const merged = { ...base, ...(mission?.defaults || {}) };
  if (mode === 'curves' && !mission?.defaults?.action) {
    merged.action = mission?.config?.scenario === 'high-bias' ? 'regularize' : 'bigger-model';
  }
  return clone(merged);
}

function runMultiScaleGD(rowsX, ys, alpha, steps = 40) {
  const n = rowsX.length;
  if (!n) return { history: [0], diverged: false, finalCost: 0 };
  let w1 = 0;
  let w2 = 0;
  let b = 0;
  const costOf = (a1, a2, bias) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      const err = a1 * rowsX[i][0] + a2 * rowsX[i][1] + bias - ys[i];
      s += err * err;
    }
    return s / (2 * n);
  };
  let cost = costOf(w1, w2, b);
  const history = [Number.isFinite(cost) ? cost : 1e12];
  let diverged = !Number.isFinite(cost) || cost > 1e10;

  for (let step = 1; step <= steps && !diverged; step++) {
    let g1 = 0;
    let g2 = 0;
    let gb = 0;
    for (let i = 0; i < n; i++) {
      const err = w1 * rowsX[i][0] + w2 * rowsX[i][1] + b - ys[i];
      g1 += err * rowsX[i][0];
      g2 += err * rowsX[i][1];
      gb += err;
    }
    w1 -= alpha * (g1 / n);
    w2 -= alpha * (g2 / n);
    b -= alpha * (gb / n);
    cost = costOf(w1, w2, b);
    if (!Number.isFinite(cost) || cost > 1e10) {
      diverged = true;
      history.push(1e6);
      break;
    }
    history.push(cost);
  }
  return { history, diverged, finalCost: diverged ? Infinity : cost };
}

function evaluateCost(mission, s, seed) {
  const cfg = mission?.config || {};
  const n = cfg.n ?? 36;
  const slope = cfg.slope ?? 2.2;
  const intercept = cfg.intercept ?? 4;
  const noise = cfg.noise ?? 2.2;
  const xRange = cfg.xRange || [0, 10];
  const { points } = makeLinearData(seed, n, { slope, intercept, noise, xRange });
  const ols = fitLinearOLS(points);

  const w = Number(s.w) || 0;
  const b = Number(s.b) || 0;
  let sse = 0;
  let sae = 0;
  for (let i = 0; i < points.length; i++) {
    const err = points[i].y - (w * points[i].x + b);
    sse += err * err;
    sae += Math.abs(err);
  }
  const mse = sse / Math.max(1, points.length);
  const rmse = Math.sqrt(mse);
  const mae = sae / Math.max(1, points.length);
  const r2 = ols.dummyMse > 1e-12 ? 1 - mse / ols.dummyMse : 1;

  const targetR2 = cfg.targetR2;
  const maxMse = cfg.maxMse ?? Math.max(ols.mse * 1.6 + 2.5, ols.mse + 4);
  const passed = targetR2 !== undefined ? r2 >= targetR2 : mse <= maxMse && r2 >= 0.75;

  const relScore = ols.dummyMse > 1e-9
    ? clamp(Math.round(100 * (1 - Math.max(0, mse - ols.mse) / Math.max(ols.dummyMse, 1))), 0, 100)
    : 100;

  return {
    passed,
    score: passed ? Math.max(85, relScore) : Math.min(82, relScore),
    metrics: [
      { label: 'MSE actual', value: fmtNum(mse, 2), good: mse <= maxMse },
      { label: 'RMSE', value: fmtNum(rmse, 2), good: null },
      { label: 'R²', value: fmtNum(r2, 3), good: r2 >= (targetR2 ?? 0.75) },
      { label: 'Mínimo OLS', value: fmtNum(ols.mse, 2), good: null },
    ],
    feedback: passed
      ? `Recta y = ${fmtNum(w, 2)}·x + ${fmtNum(b, 2)} calibrada: el MSE baja a ${fmtNum(mse, 2)} (R² = ${fmtNum(r2, 3)}), muy cerca del óptimo analítico (${fmtNum(ols.mse, 2)}).`
      : `Tu recta y = ${fmtNum(w, 2)}·x + ${fmtNum(b, 2)} arroja MSE = ${fmtNum(mse, 2)} (R² = ${fmtNum(r2, 3)}), lejos del mínimo OLS (${fmtNum(ols.mse, 2)}). Ajusta pendiente w y ordenada b para reducir los residuos al cuadrado.`,
    hint: `Prueba acercar la pendiente w hacia ${fmtNum(slope, 1)} y ajustar b para centrar la recta en la nube de puntos.`,
    data: { mode: 'cost', points, w, b, ols, mse, mae, r2, xRange },
  };
}

function evaluateGradient(mission, s, seed) {
  const cfg = mission?.config || {};
  const n = cfg.n ?? 36;
  const slope = cfg.slope ?? 2.1;
  const intercept = cfg.intercept ?? 5;
  const noise = cfg.noise ?? 2.0;
  const xRange = cfg.xRange || (cfg.requireNormalize ? [10, 40] : [0, 10]);
  const { points } = makeLinearData(seed, n, { slope, intercept, noise, xRange });
  const ols = fitLinearOLS(points);
  const olsCost = ols.mse * 0.5;

  const alpha = clamp(s.alpha, 0.005, 1.2);
  const steps = Math.round(clamp(s.steps, 5, 120));
  const simultaneous = Boolean(s.simultaneous);
  const normalize = Boolean(s.normalize);

  const res = runGradientDescent(points, {
    alpha,
    steps,
    initW: cfg.initW ?? 0,
    initB: cfg.initB ?? 0,
    simultaneous,
    normalize,
  });

  const maxCost = cfg.maxCost ?? Math.max(olsCost * 1.65 + 1.5, olsCost + 3.5);
  const reqSim = cfg.requireSimultaneous !== false;
  const reqNorm = Boolean(cfg.requireNormalize);
  const convergedOk = !res.diverged && res.finalCost <= maxCost;
  const passed = convergedOk && (!reqSim || simultaneous) && (!reqNorm || normalize);

  const costRatio = res.diverged ? 10 : res.finalCost / Math.max(olsCost, 0.5);
  const score = res.diverged
    ? 5
    : clamp(Math.round(100 - Math.max(0, costRatio - 1) * 28 - (!simultaneous && reqSim ? 20 : 0)), 10, 100);

  return {
    passed,
    score: passed ? Math.max(85, score) : Math.min(82, score),
    metrics: [
      { label: 'Coste J final', value: res.diverged ? '∞ (diverge)' : fmtNum(res.finalCost, 2), good: !res.diverged && res.finalCost <= maxCost },
      { label: 'Óptimo J*', value: fmtNum(olsCost, 2), good: null },
      { label: 'Simultáneo', value: simultaneous ? 'Sí' : 'No', good: !reqSim || simultaneous },
      { label: 'Pasos', value: String(res.history.length - 1), good: null },
    ],
    feedback: res.diverged
      ? `Con α = ${fmtNum(alpha, 3)}${normalize ? ' (normalizado)' : ' (sin normalizar)'} el gradiente rebota y diverge a ∞. Reduce α o activa la normalización.`
      : passed
        ? `Descenso estable en ${steps} pasos con actualización simultánea: J baja de ${fmtNum(res.history[0]?.cost, 1)} a ${fmtNum(res.finalCost, 2)} (óptimo ${fmtNum(olsCost, 2)}).`
        : `El coste queda en J = ${fmtNum(res.finalCost, 2)} (objetivo ≤ ${fmtNum(maxCost, 2)})${reqSim && !simultaneous ? ' y falta activar la actualización simultánea de w y b' : ''}${reqNorm && !normalize ? ' y normalizar X' : ''}.`,
    hint: `Si la curva sube o explota, baja α (p. ej. 0.05–0.15) o activa normalizar X. Usa actualización simultánea y suficientes pasos para llegar al valle.`,
    data: { mode: 'gradient', points, res, ols, olsCost, alpha, steps, simultaneous, normalize, xRange },
  };
}

function evaluateScale(mission, s, seed) {
  const cfg = mission?.config || {};
  const n = cfg.n ?? 35;
  const { points, x2 } = makeLinearData(seed, n, {
    slope: 2.0,
    intercept: 5,
    noise: 2.0,
    xRange: [1, 10],
    multiScale: true,
  });

  const rawRows = points.map((p, i) => [p.x, x2[i]]);
  const ys = points.map((p) => p.y);
  const normMode = s.normMode || 'none';
  const alpha = clamp(s.alpha, 0.001, 0.6);

  const rawNorm = normalizeFeatures(rawRows, 'none');
  const scaled = normalizeFeatures(rawRows, normMode);
  const gd = runMultiScaleGD(scaled.rows, ys, alpha, 45);

  const maxSpread = cfg.maxSpreadRatio ?? 5;
  const maxCost = cfg.maxCost ?? 14;
  const passed = normMode !== 'none' && scaled.spreadRatio <= maxSpread && !gd.diverged && gd.finalCost <= maxCost;

  const score = passed
    ? 96
    : clamp(Math.round((normMode !== 'none' ? 35 : 5) + (!gd.diverged ? 35 : 0) + (scaled.spreadRatio <= maxSpread ? 20 : 0)), 5, 82);

  return {
    passed,
    score,
    metrics: [
      { label: 'Desbalance escala', value: `${fmtNum(scaled.spreadRatio, 1)}×`, good: scaled.spreadRatio <= maxSpread },
      { label: 'Coste 45 pasos', value: gd.diverged ? '∞ (diverge)' : fmtNum(gd.finalCost, 2), good: !gd.diverged && gd.finalCost <= maxCost },
      { label: 'Escalado', value: normMode, good: normMode !== 'none' },
    ],
    feedback: normMode === 'none'
      ? `Sin escalar, x₂ es ${fmtNum(rawNorm.spreadRatio, 0)}× más ancha que x₁: el valle del coste está tan estirado que el gradiente ${gd.diverged ? 'explota a ∞' : `se atasca en J = ${fmtNum(gd.finalCost, 1)}`}.`
      : passed
        ? `Con escalado "${normMode}" la proporción entre ejes cae de ${fmtNum(rawNorm.spreadRatio, 0)}× a ${fmtNum(scaled.spreadRatio, 2)}× y el gradiente desciende suavemente hasta J = ${fmtNum(gd.finalCost, 2)}.`
        : `Con "${normMode}" (proporción ${fmtNum(scaled.spreadRatio, 2)}×) y α = ${fmtNum(alpha, 3)}, el coste queda en ${gd.diverged ? '∞' : fmtNum(gd.finalCost, 2)}. Ajusta α en rango estable (0.05–0.25).`,
    hint: `Elige Z-score o escalado por media/máximo para igualar los rangos de x₁ y x₂, y usa un α moderado (0.08–0.25).`,
    data: { mode: 'scale', rawNorm, scaled, gd, normMode, alpha },
  };
}

function evaluatePoly(mission, s, seed) {
  const cfg = mission?.config || {};
  const trueDegree = cfg.trueDegree ?? cfg.dataDegree ?? 3;
  const noise = cfg.noise ?? 1.4;
  const n = cfg.n ?? 28;
  const { train, dev } = makePolyData(seed, n, { noise, degree: trueDegree });

  const degree = Math.round(clamp(s.degree, 1, 10));
  const regType = s.regType || 'none';
  const lambda = clamp(s.lambda, 0, 25);

  const fit = fitPolyRidgeLasso(train, dev, { degree, regType, lambda });
  const maxDevMse = cfg.maxDevMse ?? 3.6;
  const minZeroed = cfg.minZeroed ?? 0;
  const reqRegType = cfg.requireRegType;

  const passed =
    fit.devMse <= maxDevMse &&
    fit.zeroedCount >= minZeroed &&
    (!reqRegType || regType === reqRegType);

  const gap = Math.max(0, fit.devMse - fit.trainMse);
  const rawScore = clamp(Math.round(100 - Math.max(0, fit.devMse - maxDevMse * 0.7) * 14 - (minZeroed > fit.zeroedCount ? 20 : 0)), 10, 100);

  return {
    passed,
    score: passed ? Math.max(86, rawScore) : Math.min(82, rawScore),
    metrics: [
      { label: 'MSE Train', value: fmtNum(fit.trainMse, 2), good: null },
      { label: 'MSE Dev', value: fmtNum(fit.devMse, 2), good: fit.devMse <= maxDevMse },
      { label: 'Pesos a 0', value: `${fit.zeroedCount}/${degree}`, good: minZeroed > 0 ? fit.zeroedCount >= minZeroed : null },
      { label: 'Brecha Dev−Train', value: fmtNum(gap, 2), good: gap <= 2.2 },
    ],
    feedback: passed
      ? `Grado ${degree} con ${regType === 'none' ? 'sin regularización' : `${regType.toUpperCase()} (λ=${fmtNum(lambda, 1)})`} logra MSE Dev = ${fmtNum(fit.devMse, 2)} (umbral ≤ ${fmtNum(maxDevMse, 2)}) y anula ${fit.zeroedCount} términos.`
      : `Grado ${degree} (${regType}, λ=${fmtNum(lambda, 1)}): MSE Train = ${fmtNum(fit.trainMse, 2)} vs MSE Dev = ${fmtNum(fit.devMse, 2)}. ${fit.devMse > maxDevMse ? (fit.trainMse > maxDevMse ? 'Subajuste: sube el grado o baja λ.' : 'Sobreajuste: baja el grado o sube λ.') : ''}${reqRegType && regType !== reqRegType ? ` Se requiere regularización ${reqRegType.toUpperCase()}.` : ''}${minZeroed > fit.zeroedCount ? ` Faltan pesos anulados a 0 (tienes ${fit.zeroedCount}, necesitas ≥ ${minZeroed}, típico de Lasso L1).` : ''}`,
    hint: minZeroed > 0
      ? `Lasso (L1) empuja coeficientes irrelevantes exactamente a 0. Sube λ gradualmente hasta limpiar el ruido sin subir el MSE de validación.`
      : `Busca el punto dulce entre sesgo y varianza: grado ~${trueDegree} o grado alto domado con regularización L2/L1.`,
    data: { mode: 'poly', train, dev, fit, degree, regType, lambda },
  };
}

function evaluateCurves(mission, s, seed) {
  const cfg = mission?.config || {};
  const scenario = cfg.scenario || 'high-variance';
  const action = s.action || 'more-data';
  const { train, dev } = makePolyData(seed, 44, { noise: 1.2, degree: 3 });

  const sizes = [8, 14, 20, 28, 36, 44];
  const baseDeg = scenario === 'high-bias' ? 1 : 9;
  const baseLam = scenario === 'high-bias' ? 0 : 0.001;

  const trainCurve = [];
  const devCurve = [];
  for (const m of sizes) {
    const sub = train.slice(0, m);
    const f = fitPolyRidgeLasso(sub, dev, { degree: baseDeg, regType: 'l2', lambda: baseLam });
    trainCurve.push(f.trainMse);
    devCurve.push(f.devMse);
  }

  // Curva tras aplicar la acción elegida
  const afterTrain = [];
  const afterDev = [];
  for (const m of sizes) {
    const effM = action === 'more-data' ? Math.min(44, Math.round(m * 1.4)) : m;
    const sub = train.slice(0, effM);
    const deg = scenario === 'high-bias' && (action === 'bigger-model' || action === 'more-features') ? 3 : baseDeg;
    const lam = action === 'regularize' ? 4.5 : baseLam;
    const f = fitPolyRidgeLasso(sub, dev, { degree: deg, regType: 'l2', lambda: lam });
    afterTrain.push(f.trainMse);
    afterDev.push(f.devMse);
  }

  const humanError = 1.4;
  const finalTrain = trainCurve[trainCurve.length - 1];
  const finalDev = devCurve[devCurve.length - 1];
  const afterFinalDev = afterDev[afterDev.length - 1];

  const validSet = cfg.validActions
    ? cfg.validActions
    : scenario === 'high-bias'
      ? ['bigger-model', 'more-features']
      : ['more-data', 'regularize'];
  const expectedAction = cfg.expectedAction;
  const passed = expectedAction ? action === expectedAction : validSet.includes(action);

  return {
    passed,
    score: passed ? 95 : 30,
    metrics: [
      { label: 'Error humano base', value: fmtNum(humanError, 2), good: null },
      { label: 'MSE Train actual', value: fmtNum(finalTrain, 2), good: finalTrain <= humanError * 2 },
      { label: 'MSE Dev actual', value: fmtNum(finalDev, 2), good: null },
      { label: 'MSE Dev tras acción', value: fmtNum(afterFinalDev, 2), good: passed },
    ],
    feedback: passed
      ? `Diagnóstico correcto (${scenario === 'high-bias' ? 'sesgo alto' : 'varianza alta'}): aplicar "${action}" reduce el error de validación a ${fmtNum(afterFinalDev, 2)}.`
      : scenario === 'high-bias'
        ? `Train (${fmtNum(finalTrain, 2)}) y Dev (${fmtNum(finalDev, 2)}) están ambos muy por encima del nivel humano (${fmtNum(humanError, 2)}): hay sesgo alto (subajuste). Con "${action}" el error queda en ${fmtNum(afterFinalDev, 2)}; más datos o regularizar no arreglan un modelo demasiado simple.`
        : `Train (${fmtNum(finalTrain, 2)}) está muy bajo frente a Dev (${fmtNum(finalDev, 2)}): hay varianza alta (sobreajuste). Con "${action}" el modelo sigue sobreajustando (Dev = ${fmtNum(afterFinalDev, 2)}).`,
    hint: scenario === 'high-bias'
      ? `Cuando Train y Dev son igual de malos y altos, necesitas más capacidad (modelo más grande o mejores variables).`
      : `Cuando Train es muy bueno pero Dev es mucho peor (brecha grande), necesitas regularizar o conseguir más datos.`,
    data: { mode: 'curves', scenario, action, sizes, trainCurve, devCurve, afterTrain, afterDev, humanError },
  };
}

function evaluateSeries(mission, s, seed) {
  const cfg = mission?.config || {};
  const n = cfg.n ?? 48;
  const period = cfg.period ?? 12;
  const trend = cfg.trend ?? 0.3;
  const noise = cfg.noise ?? 1.4;
  const level = cfg.level ?? 40;
  const { values, trainLen } = makeTimeSeries(seed, n, { period, trend, noise, level });

  const method = s.method || 'naive';
  const alpha = clamp(s.alpha, 0.05, 0.95);
  const res = forecastSeries(values, trainLen, { method, alpha, period });

  const maxRmse = cfg.maxRmse ?? 4.2;
  const reqMethod = cfg.requireMethod;
  const passed = res.rmse <= maxRmse && (!reqMethod || method === reqMethod);

  const score = clamp(Math.round(100 - Math.max(0, res.rmse - maxRmse * 0.6) * 10), 10, 100);

  return {
    passed,
    score: passed ? Math.max(88, score) : Math.min(80, score),
    metrics: [
      { label: 'RMSE horizonte', value: fmtNum(res.rmse, 2), good: res.rmse <= maxRmse },
      { label: 'MAE', value: fmtNum(res.mae, 2), good: null },
      { label: 'MAPE', value: `${fmtNum(res.mape, 1)}%`, good: null },
      { label: 'Método', value: method, good: passed },
    ],
    feedback: passed
      ? `Pronóstico "${method}" captura el ciclo de ${period} pasos con RMSE = ${fmtNum(res.rmse, 2)} (umbral ≤ ${fmtNum(maxRmse, 2)}).`
      : `Con "${method}" el error en los ${values.length - trainLen} pasos futuros es RMSE = ${fmtNum(res.rmse, 2)} (objetivo ≤ ${fmtNum(maxRmse, 2)}). Una serie con estacionalidad clara necesita repetir el ciclo anterior (naive estacional).`,
    hint: `Observa la onda periódica de la serie cada ${period} meses: el método naive estacional copia el valor del mismo punto del ciclo anterior.`,
    data: { mode: 'series', values, trainLen, res, method, alpha, period },
  };
}

function evaluateDrift(mission, s, seed) {
  const cfg = mission?.config || {};
  const shift = cfg.shift ?? 1.65;
  const n = cfg.n ?? 200;
  const base = makeDriftData(seed, n, { shift });
  const after = s.retrain ? makeDriftData(seed + 17, n, { shift: 0 }) : base;

  const monitorPsi = Boolean(s.monitorPsi);
  const retrain = Boolean(s.retrain);
  const alertThreshold = clamp(s.alertThreshold, 0.05, 1.0);

  const alertTriggered = monitorPsi && base.psi >= alertThreshold;
  const effectivePsi = retrain ? after.psi : base.psi;
  const maxPostPsi = cfg.maxPostPsi ?? 0.25;
  const sensibleThreshold = alertThreshold >= 0.08 && alertThreshold <= Math.min(0.45, base.psi);

  // Error de clasificación/predicción inducido por el desplazamiento de umbral
  const rng = mulberry32(seed + 99);
  let errsBefore = 0;
  let errsAfter = 0;
  for (let i = 0; i < 120; i++) {
    const xLive = base.live[i % base.live.length];
    const trueY = xLive - shift + randNorm(rng, 0, 0.3) > 0 ? 1 : 0;
    const predOld = xLive > 0 ? 1 : 0;
    const predNew = xLive - (retrain ? shift : 0) > 0 ? 1 : 0;
    if (predOld !== trueY) errsBefore++;
    if (predNew !== trueY) errsAfter++;
  }
  const errRateBefore = errsBefore / 120;
  const errRateAfter = errsAfter / 120;

  const passed =
    monitorPsi &&
    sensibleThreshold &&
    alertTriggered &&
    (Math.abs(shift) < 0.4 || retrain) &&
    effectivePsi <= maxPostPsi;

  const score = clamp(
    Math.round(
      (monitorPsi ? 25 : 0) +
      (sensibleThreshold && alertTriggered ? 30 : 0) +
      (retrain ? 45 : 0)
    ),
    0,
    100
  );

  return {
    passed,
    score: passed ? Math.max(92, score) : Math.min(78, score),
    metrics: [
      { label: 'PSI en vivo', value: fmtNum(base.psi, 3), good: null },
      { label: 'PSI tras acción', value: fmtNum(effectivePsi, 3), good: effectivePsi <= maxPostPsi },
      { label: 'Alerta PSI', value: alertTriggered ? 'Disparada' : 'Sin alerta', good: alertTriggered },
      { label: 'Error predicción', value: `${fmtNum(errRateAfter * 100, 1)}%`, good: errRateAfter <= 0.18 },
    ],
    feedback: passed
      ? `Monitor PSI detecta deriva real (PSI = ${fmtNum(base.psi, 3)} ≥ umbral ${fmtNum(alertThreshold, 2)}), dispara alerta y el reentrenamiento con datos recientes baja el desfase a PSI = ${fmtNum(effectivePsi, 3)} (error de ${fmtNum(errRateBefore * 100, 1)}% a ${fmtNum(errRateAfter * 100, 1)}%).`
      : `PSI actual = ${fmtNum(base.psi, 3)} (desplazamiento de media de ${fmtNum(base.trainMean, 2)} a ${fmtNum(base.liveMean, 2)}). ${!monitorPsi ? 'Activa el monitor PSI.' : !sensibleThreshold ? `Ajusta el umbral de alerta entre 0.10 y 0.35 (actual ${fmtNum(alertThreshold, 2)}).` : !retrain ? 'La deriva está detectada; falta reentrenar el modelo con la ventana reciente.' : ''}`,
    hint: `En producción, PSI > 0.20–0.25 indica deriva severa. Activa el monitor con umbral ~0.20 y reentrena con los datos actuales.`,
    data: { mode: 'drift', base, after, shift, monitorPsi, retrain, alertThreshold, errRateBefore, errRateAfter },
  };
}

function buildHistogramBins(arr, refSorted, nBins = 10) {
  const edges = [];
  for (let b = 0; b <= nBins; b++) {
    const idx = Math.min(refSorted.length - 1, Math.floor((b / nBins) * (refSorted.length - 1)));
    edges.push(refSorted[idx]);
  }
  const counts = new Array(nBins).fill(0);
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    let placed = false;
    for (let b = 0; b < nBins; b++) {
      if (b === nBins - 1 || v <= edges[b + 1]) {
        counts[b]++;
        placed = true;
        break;
      }
    }
    if (!placed) counts[nBins - 1]++;
  }
  return counts;
}

function renderVisual(vizEl, mission, state, evalResult) {
  const d = evalResult?.data || {};
  const mode = getMode(mission);

  if (mode === 'cost') {
    const scatter = renderScatterLineSVG({
      points: d.points,
      lineFn: (x) => d.w * x + d.b,
      xLabel: 'x (entrada)',
      yLabel: 'y (objetivo)',
      width: 440,
      height: 235,
    });
    const bars = renderBarChartSVG({
      items: [
        { label: 'Tu MSE', value: d.mse, color: evalResult.passed ? 'var(--ok)' : 'var(--ml)', highlight: true },
        { label: 'Óptimo OLS', value: d.ols.mse, color: 'var(--bi)' },
        { label: 'Media (nulo)', value: d.ols.dummyMse, color: 'var(--brass)' },
      ],
      height: 210,
    });
    vizEl.innerHTML = `
      <div class="split-2">
        <div class="chart-frame">${scatter}</div>
        <div class="chart-frame">${bars}</div>
      </div>
    `;
    return;
  }

  if (mode === 'gradient') {
    const sc = d.res.scale;
    const lineFn = (x) => {
      const xn = sc.normalized ? (x - sc.mean) / sc.std : x;
      return d.res.finalW * xn + d.res.finalB;
    };
    const scatter = renderScatterLineSVG({
      points: d.points,
      lineFn,
      xLabel: 'x',
      yLabel: 'y',
      width: 440,
      height: 230,
    });
    const costs = (d.res.history || []).map((h) => (Number.isFinite(h.cost) ? Math.min(h.cost, 5000) : 5000));
    const labels = (d.res.history || []).map((h) => String(h.step));
    const curve = renderLineChartSVG({
      series: [{ name: 'Coste J(w,b)', values: costs, color: d.res.diverged ? 'var(--bad)' : 'var(--ml)' }],
      labels,
      yLabel: 'Coste J',
      width: 440,
      height: 230,
    });
    vizEl.innerHTML = `
      <div class="split-2">
        <div class="chart-frame">${scatter}</div>
        <div class="chart-frame">${curve}</div>
      </div>
    `;
    return;
  }

  if (mode === 'scale') {
    const s1 = d.scaled.stats[0]?.range || 1;
    const s2 = d.scaled.stats[1]?.range || 1;
    const normFactor1 = d.normMode === 'none' ? 1 : d.normMode === 'max' ? d.scaled.stats[0].maxAbs : d.normMode === 'mean' ? s1 : d.scaled.stats[0].std;
    const normFactor2 = d.normMode === 'none' ? 1 : d.normMode === 'max' ? d.scaled.stats[1].maxAbs : d.normMode === 'mean' ? s2 : d.scaled.stats[1].std;
    const span1 = s1 / (normFactor1 || 1);
    const span2 = s2 / (normFactor2 || 1);

    const bars = renderBarChartSVG({
      items: [
        { label: 'Rango x₁', value: span1, color: 'var(--bi)' },
        { label: 'Rango x₂', value: span2, color: 'var(--ml)' },
      ],
      height: 220,
    });
    const curve = renderLineChartSVG({
      series: [{ name: 'Coste J', values: d.gd.history.map((v) => Math.min(v, 5000)), color: d.gd.diverged ? 'var(--bad)' : 'var(--ok)' }],
      labels: d.gd.history.map((_, i) => String(i)),
      yLabel: 'Coste J',
      height: 220,
    });
    vizEl.innerHTML = `
      <div class="split-2">
        <div class="chart-frame">${bars}</div>
        <div class="chart-frame">${curve}</div>
      </div>
    `;
    return;
  }

  if (mode === 'poly') {
    const pts = [
      ...d.train.map((p) => ({ x: p.x, y: p.y, label: 0 })),
      ...d.dev.map((p) => ({ x: p.x, y: p.y, label: 1 })),
    ];
    const scatter = renderScatterLineSVG({
      points: pts,
      colorByLabel: true,
      lineFn: d.fit.predict,
      xDomain: [-3.2, 3.2],
      xLabel: 'x (azul: Train · terracota: Dev)',
      yLabel: 'y',
      height: 235,
    });
    const weights = d.fit.coeffs.slice(1).map((c, idx) => ({
      label: `x^${idx + 1}`,
      value: Math.abs(c),
      color: Math.abs(c) < 1e-6 ? 'var(--border-strong)' : 'var(--ml)',
    }));
    const wChart = renderBarChartSVG({ items: weights, height: 235 });
    vizEl.innerHTML = `
      <div class="split-2">
        <div class="chart-frame">${scatter}</div>
        <div class="chart-frame">${wChart}</div>
      </div>
    `;
    return;
  }

  if (mode === 'curves') {
    const curve = renderLineChartSVG({
      series: [
        { name: 'Train actual', values: d.trainCurve, color: 'var(--bi)' },
        { name: 'Dev actual', values: d.devCurve, color: 'var(--ml)' },
        { name: 'Dev tras acción', values: d.afterDev, color: 'var(--ok)', dashed: true },
        { name: 'Error humano', values: d.sizes.map(() => d.humanError), color: 'var(--brass)', dashed: true },
      ],
      labels: d.sizes.map((m) => `n=${m}`),
      yLabel: 'MSE',
      height: 245,
    });
    vizEl.innerHTML = `<div class="chart-frame">${curve}</div>`;
    return;
  }

  if (mode === 'series') {
    const n = d.values.length;
    const forecastFull = new Array(n).fill(null);
    for (let i = 0; i < d.res.preds.length; i++) {
      forecastFull[d.trainLen + i] = d.res.preds[i];
    }
    const labels = d.values.map((_, i) => `t${i + 1}`);
    const chart = renderLineChartSVG({
      series: [
        { name: 'Serie real', values: d.values, color: 'var(--bi)' },
        { name: 'Pronóstico', values: forecastFull, color: 'var(--ml)', dashed: true },
      ],
      labels,
      markers: [{ index: d.trainLen, label: 'Corte', color: 'var(--brass)' }],
      yLabel: 'Demanda',
      height: 245,
    });
    vizEl.innerHTML = `<div class="chart-frame">${chart}</div>`;
    return;
  }

  if (mode === 'drift') {
    const sortedRef = d.base.train.slice().sort((a, b) => a - b);
    const tBins = buildHistogramBins(d.base.train, sortedRef, 8);
    const lBins = buildHistogramBins(d.retrain ? d.after.live : d.base.live, sortedRef, 8);
    const chart = renderLineChartSVG({
      series: [
        { name: 'Entrenamiento', values: tBins, color: 'var(--bi)' },
        { name: d.retrain ? 'Vivo (reentrenado)' : 'Vivo (actual)', values: lBins, color: d.retrain ? 'var(--ok)' : 'var(--ml)' },
      ],
      labels: tBins.map((_, i) => `B${i + 1}`),
      yLabel: 'Frecuencia',
      height: 235,
    });
    vizEl.innerHTML = `<div class="chart-frame">${chart}</div>`;
  }
}

function renderControlsHTML(mission, state) {
  const mode = getMode(mission);

  if (mode === 'cost') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Pendiente (w)</span><span class="control-value" data-val-for="w">${fmtNum(state.w, 2)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="w" min="-2" max="5" step="0.1" value="${state.w}">
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Sesgo / Intercepto (b)</span><span class="control-value" data-val-for="b">${fmtNum(state.b, 2)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="b" min="-5" max="15" step="0.5" value="${state.b}">
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'gradient') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Tasa de aprendizaje (α)</span><span class="control-value" data-val-for="alpha">${fmtNum(state.alpha, 3)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="alpha" min="0.005" max="0.8" step="0.005" value="${state.alpha}">
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Pasos</span><span class="control-value" data-val-for="steps">${Math.round(state.steps)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="steps" min="5" max="100" step="5" value="${state.steps}">
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Reglas de actualización</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.simultaneous ? 'active' : ''}" data-toggle="simultaneous">
              ${state.simultaneous ? '✓ Actualización simultánea' : '○ Actualización secuencial'}
            </button>
            <button type="button" class="choice-btn ${state.normalize ? 'active' : ''}" data-toggle="normalize">
              ${state.normalize ? '✓ Normalizar X' : '○ X sin normalizar'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'scale') {
    const opts = [
      { v: 'none', t: 'Sin escalar', d: 'Rangos dispares' },
      { v: 'max', t: 'Dividir por máx.', d: 'x / |máx|' },
      { v: 'mean', t: 'Normalización media', d: '(x − μ) / rango' },
      { v: 'zscore', t: 'Estandarización Z', d: '(x − μ) / σ' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Escalado de variables</span></div>
          <div class="choice-grid">
            ${opts.map((o) => `
              <button type="button" class="choice-btn ${state.normMode === o.v ? 'active' : ''}" data-choice="normMode" data-value="${o.v}">
                <strong>${o.t}</strong><span class="muted">${o.d}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Tasa de aprendizaje (α)</span><span class="control-value" data-val-for="alpha">${fmtNum(state.alpha, 3)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="alpha" min="0.005" max="0.5" step="0.005" value="${state.alpha}">
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'poly') {
    const regs = [
      { v: 'none', t: 'Ninguna', d: 'Sin penalización' },
      { v: 'l2', t: 'Ridge (L2)', d: 'Encoge pesos' },
      { v: 'l1', t: 'Lasso (L1)', d: 'Anula pesos a 0' },
      { v: 'elastic', t: 'Elastic Net', d: 'L1 + L2' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Grado polinómico</span><span class="control-value" data-val-for="degree">${Math.round(state.degree)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="degree" min="1" max="10" step="1" value="${state.degree}">
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Penalización (λ)</span><span class="control-value" data-val-for="lambda">${fmtNum(state.lambda, 1)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="lambda" min="0" max="20" step="0.5" value="${state.lambda}">
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Regularización</span></div>
          <div class="choice-grid">
            ${regs.map((r) => `
              <button type="button" class="choice-btn ${state.regType === r.v ? 'active' : ''}" data-choice="regType" data-value="${r.v}">
                <strong>${r.t}</strong><span class="muted">${r.d}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'curves') {
    const acts = [
      { v: 'more-data', t: 'Más ejemplos de entrenamiento', d: 'Reduce varianza' },
      { v: 'more-features', t: 'Añadir mejores variables', d: 'Reduce sesgo' },
      { v: 'regularize', t: 'Aumentar regularización (λ)', d: 'Frena sobreajuste' },
      { v: 'bigger-model', t: 'Modelo con mayor capacidad', d: 'Reduce subajuste' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Decisión tras leer la curva de aprendizaje</span></div>
        <div class="choice-grid">
          ${acts.map((a) => `
            <button type="button" class="choice-btn ${state.action === a.v ? 'active' : ''}" data-choice="action" data-value="${a.v}">
              <strong>${a.t}</strong><span class="muted">${a.d}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'series') {
    const methods = [
      { v: 'naive', t: 'Naive (último valor)', d: 'Plano constante' },
      { v: 'seasonal-naive', t: 'Naive estacional', d: 'Copia ciclo previo' },
      { v: 'ma', t: 'Media móvil', d: 'Promedio reciente' },
      { v: 'ets', t: 'Suavizado exponencial', d: 'Nivel ponderado (α)' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Modelo de pronóstico</span></div>
          <div class="choice-grid">
            ${methods.map((m) => `
              <button type="button" class="choice-btn ${state.method === m.v ? 'active' : ''}" data-choice="method" data-value="${m.v}">
                <strong>${m.t}</strong><span class="muted">${m.d}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Factor suavizado ETS (α)</span><span class="control-value" data-val-for="alpha">${fmtNum(state.alpha, 2)}</span></div>
          <div class="slider-row">
            <input type="range" data-field="alpha" min="0.05" max="0.95" step="0.05" value="${state.alpha}">
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="controls-grid">
      <div class="control-group">
        <div class="control-label"><span>Monitorización y respuesta a deriva</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.monitorPsi ? 'active' : ''}" data-toggle="monitorPsi">
            ${state.monitorPsi ? '✓ Monitor PSI activo' : '○ Monitor PSI apagado'}
          </button>
          <button type="button" class="choice-btn ${state.retrain ? 'active' : ''}" data-toggle="retrain">
            ${state.retrain ? '✓ Reentrenar con datos recientes' : '○ Mantener modelo antiguo'}
          </button>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Umbral de alerta PSI</span><span class="control-value" data-val-for="alertThreshold">${fmtNum(state.alertThreshold, 2)}</span></div>
        <div class="slider-row">
          <input type="range" data-field="alertThreshold" min="0.05" max="0.95" step="0.05" value="${state.alertThreshold}">
        </div>
      </div>
    </div>
  `;
}

function bindEvents(container, state) {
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
      const field = btn.dataset.choice;
      const value = btn.dataset.value;
      container._onChange?.({ [field]: value });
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
    const active = state[btn.dataset.choice] === btn.dataset.value;
    btn.classList.toggle('active', active);
  });
  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    const field = btn.dataset.toggle;
    const on = Boolean(state[field]);
    btn.classList.toggle('active', on);
    const labelMap = {
      simultaneous: on ? '✓ Actualización simultánea' : '○ Actualización secuencial',
      normalize: on ? '✓ Normalizar X' : '○ X sin normalizar',
      monitorPsi: on ? '✓ Monitor PSI activo' : '○ Monitor PSI apagado',
      retrain: on ? '✓ Reentrenar con datos recientes' : '○ Mantener modelo antiguo',
    };
    if (labelMap[field]) btn.textContent = labelMap[field];
  });
}

export default {
  id: 'regression-lab',
  label: 'Laboratorio de Regresión',
  getDefaults,
  evaluate(mission, state) {
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    const seed = Number(mission?.seed) || 101;
    if (mode === 'gradient') return evaluateGradient(mission, merged, seed);
    if (mode === 'scale') return evaluateScale(mission, merged, seed);
    if (mode === 'poly') return evaluatePoly(mission, merged, seed);
    if (mode === 'curves') return evaluateCurves(mission, merged, seed);
    if (mode === 'series') return evaluateSeries(mission, merged, seed);
    if (mode === 'drift') return evaluateDrift(mission, merged, seed);
    return evaluateCost(mission, merged, seed);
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
      bindEvents(container, merged);
    } else {
      syncControls(container, merged);
    }

    const vizEl = container.querySelector('[data-role="viz"]');
    if (vizEl) renderVisual(vizEl, mission, merged, evalResult);
  },
};
