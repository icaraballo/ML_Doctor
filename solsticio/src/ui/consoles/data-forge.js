import {
  evaluateLeakageExperiment,
  kFoldEval,
  fitEnsemble,
  makeMoons2D,
} from '../../engine/math-ml.js';
import {
  profileTable,
  transformTextDate,
  runPowerQuerySteps,
  unpivotTable,
  appendTables,
  mergeTables,
} from '../../engine/math-bi.js';
import { mulberry32, randNorm } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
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

const DEFAULT_CLASSIFY_ITEMS = [
  {
    prompt: 'Predecir el consumo eléctrico en kWh de mañana',
    options: [
      { value: 'reg', label: 'Supervisado · Regresión' },
      { value: 'class', label: 'Supervisado · Clasificación' },
      { value: 'cluster', label: 'No supervisado · Clustering' },
    ],
    answer: 'reg',
  },
  {
    prompt: 'Detectar si una turbina fallará o no esta semana',
    options: [
      { value: 'reg', label: 'Supervisado · Regresión' },
      { value: 'class', label: 'Supervisado · Clasificación' },
      { value: 'cluster', label: 'No supervisado · Clustering' },
    ],
    answer: 'class',
  },
  {
    prompt: 'Agrupar sensores por comportamiento similar sin etiquetas',
    options: [
      { value: 'reg', label: 'Supervisado · Regresión' },
      { value: 'class', label: 'Supervisado · Clasificación' },
      { value: 'cluster', label: 'No supervisado · Clustering' },
    ],
    answer: 'cluster',
  },
];

const MODE_DEFAULTS = {
  'classify-tasks': { answers: {} },
  vectorize: { approach: 'loop', transpose: false },
  clean: { steps: [] },
  encode: { method: 'integer-id' },
  split: { trainPct: 95, devPct: 2, testPct: 3, sameDistribution: false },
  leakage: { splitBeforePrep: false, featureSelectInsideCV: false },
  kfold: { cvMode: 'random', k: 5 },
  hyper: { searchMode: 'grid', budget: 12 },
  ensemble: { mode: 'single', members: ['tree'] },
  'bi-profile': { inspectNulls: false, inspectDuplicates: false, inspectOutliers: false, targetIssue: '' },
  'bi-textdate': { op: 'left', start: 0, len: 3 },
  'bi-steps': { steps: [] },
  'bi-unpivot': { unpivot: false, attrName: 'Columna' },
  'bi-append-merge': { op: 'merge', matchByName: false },
  'bi-join': { joinType: 'inner', dedupeRight: false },
};

function getMode(mission) {
  return mission?.config?.mode || 'clean';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS.clean;
  return clone({ ...base, ...(mission?.defaults || {}) });
}

function evaluateClassifyTasks(mission, s) {
  const cfg = mission?.config || {};
  const items = Array.isArray(cfg.items) && cfg.items.length ? cfg.items : DEFAULT_CLASSIFY_ITEMS;
  const answers = s.answers && typeof s.answers === 'object' ? s.answers : {};
  let correct = 0;
  let answered = 0;
  const reviewRows = items.map((it, idx) => {
    const picked = answers[idx] ?? answers[String(idx)] ?? '';
    if (picked !== '') answered++;
    const ok = picked === (it.answer ?? it.expected);
    if (ok) correct++;
    const opts = Array.isArray(it.options) && it.options.length ? it.options : (Array.isArray(cfg.options) ? cfg.options : []);
    const optLabel = opts.find((o) => o.value === picked)?.label || 'Sin elegir';
    return {
      '#': idx + 1,
      Caso: it.prompt ?? it.text ?? '',
      'Tu elección': optLabel,
      Estado: picked === '' ? 'Pendiente' : ok ? '✓ Correcto' : '✕ Revisar',
    };
  });

  const minCorrect = cfg.minCorrect ?? items.length;
  const passed = correct >= minCorrect;
  const score = clamp(Math.round((correct / Math.max(1, items.length)) * 100), 0, 100);

  return {
    passed,
    score,
    metrics: [
      { label: 'Aciertos', value: `${correct}/${items.length}`, good: passed },
      { label: 'Respondidas', value: `${answered}/${items.length}`, good: answered === items.length },
    ],
    feedback: passed
      ? `Todas las asignaciones (${correct}/${items.length}) encajan con el problema real y sus restricciones.`
      : `Llevas ${correct} de ${items.length} aciertos (${answered} respondidas). Revisa los casos marcados con "✕ Revisar".`,
    hint: `Fíjate en si la salida es numérica continua, categoría discreta, grupos sin etiqueta o en la estructura real del problema.`,
    data: { mode: 'classify-tasks', items, answers, reviewRows },
  };
}

function evaluateVectorize(mission, s) {
  const cfg = mission?.config || {};
  const m = cfg.mSamples ?? 10000;
  const nFeat = cfg.nFeatures ?? 128;
  const approach = s.approach || 'loop';
  const transpose = Boolean(s.transpose);

  // Costes deterministas de cálculo matricial frente a bucles JS
  const loopMs = (m * nFeat) / 3800; // ~336 ms para 10k x 128
  const vecMs = (m * nFeat) / 145000 + (transpose ? 0 : 4.2); // ~8.8 ms vectorizado con W^T · X
  const actualMs = approach === 'vectorized' ? vecMs : loopMs;
  const speedup = loopMs / Math.max(0.1, actualMs);

  const reqTranspose = cfg.requireTranspose !== false;
  const passed = approach === 'vectorized' && (!reqTranspose || transpose);

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((approach === 'vectorized' ? 55 : 15) + (transpose ? 25 : 0)), 10, 80),
    metrics: [
      { label: 'Tiempo por época', value: `${fmtNum(actualMs, 1)} ms`, good: actualMs < 25 },
      { label: 'Aceleración', value: `${fmtNum(speedup, 1)}×`, good: speedup >= 20 },
      { label: 'Operación', value: transpose ? 'z = wᵀX + b' : 'Forma sin alinear', good: !reqTranspose || transpose },
    ],
    feedback: passed
      ? `Vectorización matricial con wᵀX + b (${nFeat}×${m}): ${fmtNum(actualMs, 1)} ms (${fmtNum(speedup, 0)}× más rápido que el bucle explícito de ${fmtNum(loopMs, 0)} ms).`
      : `${approach !== 'vectorized' ? `El bucle elemento a elemento tarda ${fmtNum(loopMs, 0)} ms en ${m}×${nFeat} operaciones. ` : ''}${reqTranspose && !transpose ? 'Falta trasponer los pesos wᵀ para alinear dimensiones (1×n)·(n×m).' : ''}`,
    hint: `Elimina el bucle sobre las ${m} muestras usando producto matricial vectorizado y asegúrate de alinear wᵀ (${nFeat}×1 → 1×${nFeat}) con X (${nFeat}×${m}).`,
    data: { mode: 'vectorize', approach, transpose, loopMs, vecMs, actualMs, m, nFeat },
  };
}

function evaluateClean(mission, s) {
  const cfg = mission?.config || {};
  const baseRows = cfg.rows || [
    { id: 1, ciudad: 'Madrid', kwh: 120, nota: 'ok' },
    { id: 1, ciudad: 'Madrid', kwh: 120, nota: 'ok' }, // duplicado
    { id: 2, ciudad: 'Sevilla', kwh: null, nota: 'sensor' }, // nulo
    { id: 3, ciudad: 'Valencia', kwh: '0.45 MWh', nota: 'unidad distinta' }, // unidad
    { id: 4, ciudad: 'Bilbao', kwh: 99999, nota: 'pico imposible' }, // outlier
    { id: 5, ciudad: 'Barcelona', kwh: 145, nota: 'ok' },
  ];

  const steps = Array.isArray(s.steps) ? s.steps : [];
  const stepSet = new Set(steps);

  let rows = baseRows.map((r) => ({ ...r }));
  if (stepSet.has('dedupe')) {
    const seen = new Set();
    rows = rows.filter((r) => {
      const k = JSON.stringify(r);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  if (stepSet.has('units')) {
    rows = rows.map((r) => (typeof r.kwh === 'string' && r.kwh.includes('MWh')
      ? { ...r, kwh: 450 }
      : r));
  }
  if (stepSet.has('outliers')) {
    rows = rows.filter((r) => typeof r.kwh !== 'number' || r.kwh <= 2000);
  }
  if (stepSet.has('impute')) {
    const nums = rows.map((r) => r.kwh).filter((v) => typeof v === 'number' && Number.isFinite(v));
    const med = nums.length ? nums.slice().sort((a, b) => a - b)[Math.floor(nums.length / 2)] : 130;
    rows = rows.map((r) => (r.kwh === null || r.kwh === undefined ? { ...r, kwh: med } : r));
  }

  const prof = profileTable(rows);
  const kwhCol = prof.columns.find((c) => c.name === 'kwh');
  const req = cfg.requiredSteps || ['dedupe', 'impute', 'units', 'outliers'];
  const missing = req.filter((r) => !stepSet.has(r));
  const passed = missing.length === 0;

  return {
    passed,
    score: clamp(Math.round(((req.length - missing.length) / Math.max(1, req.length)) * 100), 0, 100),
    metrics: [
      { label: 'Pasos aplicados', value: `${req.length - missing.length}/${req.length}`, good: passed },
      { label: 'Filas resultantes', value: String(prof.rowCount), good: null },
      { label: 'Nulos en kwh', value: String(kwhCol?.nullCount ?? 0), good: (kwhCol?.nullCount ?? 0) === 0 },
      { label: 'Tipo kwh', value: kwhCol?.type || '—', good: kwhCol?.type === 'number' },
    ],
    feedback: passed
      ? `Tabla saneada: ${prof.rowCount} filas válidas, 0 nulos, columna kwh homogénea de tipo numérico sin duplicados ni picos imposibles.`
      : `Aún quedan problemas sin corregir (${missing.join(', ')}): tipo kwh = ${kwhCol?.type}, nulos = ${kwhCol?.nullCount ?? 0}.`,
    hint: `Activa las 4 limpiezas en conjunto: quitar duplicados, homogeneizar unidades (MWh→kWh), filtrar outliers extremos e imputar nulos.`,
    data: { mode: 'clean', rows, prof, steps, req },
  };
}

function evaluateEncode(mission, s) {
  const cfg = mission?.config || {};
  const varType = cfg.varType || 'nominal'; // 'nominal' | 'ordinal' | 'high-card'
  const method = s.method || 'integer-id';
  const expected = cfg.expectedMethod || (varType === 'ordinal' ? 'ordinal' : varType === 'high-card' ? 'target' : 'onehot');

  const sampleInput = varType === 'ordinal'
    ? ['Bajo', 'Medio', 'Alto']
    : varType === 'high-card'
      ? ['CP-28001', 'CP-08002', 'CP-41003', '... (450 códigos)']
      : ['Solar', 'Eólica', 'Hidro'];

  const colsCreated = method === 'onehot' ? (varType === 'high-card' ? 450 : 3) : 1;
  const falseOrderRisk = method === 'integer-id' && varType !== 'ordinal';
  const rawStringBlocked = method === 'raw-text';

  const previewRows = sampleInput.slice(0, 3).map((val, idx) => {
    if (method === 'onehot') {
      return { Original: val, col_0: idx === 0 ? 1 : 0, col_1: idx === 1 ? 1 : 0, col_2: idx === 2 ? 1 : 0 };
    }
    if (method === 'ordinal') {
      return { Original: val, Codificado: idx + 1 };
    }
    if (method === 'target') {
      return { Original: val, Media_objetivo: fmtNum(0.18 + idx * 0.14, 2) };
    }
    if (method === 'integer-id') {
      return { Original: val, ID_entero: idx + 1 };
    }
    return { Original: val, Error: 'No numérico' };
  });

  const passed = method === expected;

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Codificación', value: method, good: passed },
      { label: 'Columnas nuevas', value: String(colsCreated), good: !(method === 'onehot' && varType === 'high-card') },
      { label: 'Orden artificial', value: falseOrderRisk ? 'Sí (peligro)' : 'No', good: !falseOrderRisk },
    ],
    feedback: passed
      ? `Codificación "${method}" adecuada para variable ${varType}: ${method === 'onehot' ? 'evita inventar un orden numérico entre categorías nominales' : method === 'ordinal' ? 'conserva la jerarquía real Bajo < Medio < Alto' : 'resume 450 categorías sin explotar en 450 columnas'}.`
      : rawStringBlocked
        ? `Los modelos matemáticos no operan directamente sobre texto crudo ("raw-text").`
        : falseOrderRisk
          ? `Asignar enteros (1, 2, 3) a una variable nominal hace creer al modelo que "Hidro > Eólica > Solar" o que "(Solar+Hidro)/2 = Eólica".`
          : method === 'onehot' && varType === 'high-card'
            ? `One-Hot con 450 categorías genera 450 columnas dispersas (maldición de dimensionalidad); usa Target Encoding (calculado solo en train!).`
            : `Para una variable de tipo "${varType}", "${method}" no es la codificación óptima.`,
    hint: varType === 'nominal'
      ? `Categorías sin orden y pocas clases → One-Hot Encoding.`
      : varType === 'ordinal'
        ? `Categorías con jerarquía natural (Bajo < Medio < Alto) → Codificación ordinal.`
        : `Alta cardinalidad (cientos de categorías) → Target Encoding (siempre dentro de train/CV para no filtrar).`,
    data: { mode: 'encode', previewRows, method, varType },
  };
}

function evaluateSplit(mission, s) {
  const cfg = mission?.config || {};
  const trainPct = Math.round(clamp(s.trainPct, 10, 98));
  const devPct = Math.round(clamp(s.devPct, 0, 50));
  const testPct = Math.round(clamp(s.testPct, 0, 50));
  const sameDistribution = Boolean(s.sameDistribution);
  const sum = trainPct + devPct + testPct;

  const minTrain = cfg.minTrainPct ?? 55;
  const maxTrain = cfg.maxTrainPct ?? 85;
  const minDev = cfg.minDevPct ?? 10;
  const minTest = cfg.minTestPct ?? 10;

  const sumOk = sum === 100;
  const balanceOk = trainPct >= minTrain && trainPct <= maxTrain && devPct >= minDev && testPct >= minTest;
  const passed = sumOk && balanceOk && sameDistribution;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((sumOk ? 35 : 0) + (balanceOk ? 35 : 0) + (sameDistribution ? 20 : 0)), 10, 80),
    metrics: [
      { label: 'Suma total', value: `${sum}%`, good: sumOk },
      { label: 'Train / Dev / Test', value: `${trainPct}/${devPct}/${testPct}`, good: balanceOk },
      { label: 'Misma distribución', value: sameDistribution ? 'Sí (estratificado)' : 'No garantizada', good: sameDistribution },
    ],
    feedback: passed
      ? `Reparto ${trainPct}% / ${devPct}% / ${testPct}% (suma 100%) con validación y prueba estratificadas de la misma distribución.`
      : `${!sumOk ? `La suma es ${sum}% y debe ser exactamente 100%. ` : ''}${!balanceOk ? `El reparto ${trainPct}/${devPct}/${testPct} deja algún bloque insuficiente o descompensado (esperado Train ${minTrain}–${maxTrain}%, Dev ≥ ${minDev}%, Test ≥ ${minTest}%). ` : ''}${!sameDistribution ? 'Dev y Test deben venir de la misma distribución objetivo (estratificados).' : ''}`,
    hint: `Ajusta los porcentajes para sumar 100% (p. ej. 60/20/20 o 70/15/15) y garantiza que Dev y Test compartan distribución.`,
    data: { mode: 'split', trainPct, devPct, testPct, sameDistribution, sum },
  };
}

function evaluateLeakage(mission, s, seed) {
  const splitBeforePrep = Boolean(s.splitBeforePrep);
  const featureSelectInsideCV = Boolean(s.featureSelectInsideCV);
  const leaky = !(splitBeforePrep && featureSelectInsideCV);
  const res = evaluateLeakageExperiment(seed, { n: 80, p: 200, topK: 12, leaky });

  const passed = splitBeforePrep && featureSelectInsideCV;
  const gap = (res.cvAcc - res.trueAcc) * 100;

  return {
    passed,
    score: passed ? 98 : 20,
    metrics: [
      { label: 'Acc en CV interna', value: `${fmtNum(res.cvAcc * 100, 1)}%`, good: null },
      { label: 'Acc Test virgen real', value: `${fmtNum(res.trueAcc * 100, 1)}%`, good: null },
      { label: 'Espejismo por fuga', value: `${gap >= 0 ? '+' : ''}${fmtNum(gap, 1)} pp`, good: !leaky },
      { label: 'Estado flujo', value: leaky ? 'Con fuga de datos' : 'Limpio', good: !leaky },
    ],
    feedback: passed
      ? `Al separar antes de escalar y seleccionar variables dentro de cada pliegue de CV, desaparece la ilusión: CV (${fmtNum(res.cvAcc * 100, 1)}%) coincide honestamente con el test externo (${fmtNum(res.trueAcc * 100, 1)}%, puro azar).`
      : `¡Espejismo detectado! Con fuga de datos tu CV interna presume de ${fmtNum(res.cvAcc * 100, 1)}%, pero en datos vírgenes cae a ${fmtNum(res.trueAcc * 100, 1)}% (una diferencia de +${fmtNum(gap, 1)} pp sobre ruido puro).`,
    hint: `Separa train/test ANTES de imputar/escalar, y haz cualquier selección de variables estrictamente dentro de cada pliegue de entrenamiento.`,
    data: { mode: 'leakage', res, splitBeforePrep, featureSelectInsideCV },
  };
}

function evaluateKFold(mission, s, seed) {
  const cfg = mission?.config || {};
  const dataType = cfg.dataType || 'temporal'; // 'temporal' | 'group'
  const rng = mulberry32(seed);
  const points = [];
  for (let i = 0; i < 40; i++) {
    if (dataType === 'temporal') {
      const prev = i > 0 ? points[i - 1].y : 10;
      const y = 0.85 * prev + 0.15 * (10 + 0.3 * i) + randNorm(rng, 0, 0.8);
      points.push({ x: i, y, t: i });
    } else {
      const group = `G${Math.floor(i / 4)}`;
      const gOff = (Math.floor(i / 4) - 4.5) * 1.6;
      const x = randNorm(rng, 0, 1);
      const y = 2.0 * x + gOff + randNorm(rng, 0, 0.5);
      points.push({ x, y, group });
    }
  }

  const cvMode = s.cvMode || 'random';
  const k = Math.round(clamp(s.k, 2, 10));
  const res = kFoldEval(points, { k, mode: cvMode, seed });

  const expectedMode = cfg.expectedMode || (dataType === 'temporal' ? 'temporal' : 'group');
  const minK = cfg.minK ?? 3;
  const maxK = cfg.maxK ?? 10;
  const passed = !res.leakageDetected && cvMode === expectedMode && k >= minK && k <= maxK;

  return {
    passed,
    score: passed ? 97 : clamp(Math.round((!res.leakageDetected ? 55 : 15) + (cvMode === expectedMode ? 30 : 0)), 10, 80),
    metrics: [
      { label: 'RMSE medio CV', value: fmtNum(res.meanRmse, 2), good: null },
      { label: 'Desv. entre pliegues', value: fmtNum(res.stdRmse, 2), good: null },
      { label: 'Fuga detectada', value: res.leakageDetected ? 'SÍ (mezcla futuro/grupo)' : 'No', good: !res.leakageDetected },
      { label: 'Pliegues (k)', value: String(res.folds.length), good: k >= minK && k <= maxK },
    ],
    feedback: passed
      ? `Validación "${cvMode}" con k = ${res.folds.length} pliegues evita mezclar ${dataType === 'temporal' ? 'datos futuros en el entrenamiento' : 'registros del mismo grupo entre train y val'} (RMSE = ${fmtNum(res.meanRmse, 2)} ± ${fmtNum(res.stdRmse, 2)}).`
      : `Con modo "${cvMode}" sobre datos ${dataType === 'temporal' ? 'temporales' : 'agrupados'}: ${res.leakageDetected ? 'se filtran observaciones correlacionadas entre train y validación!' : `cambia a "${expectedMode}" con k entre ${minK} y ${maxK}.`}`,
    hint: dataType === 'temporal'
      ? `En series temporales nunca barajes al azar: usa validación temporal (expanding/sliding window) con k = 4–6.`
      : `Cuando hay múltiples filas por cliente/sensor, usa Group K-Fold para que un grupo entero caiga en train o en val.`,
    data: { mode: 'kfold', res, cvMode, k, dataType },
  };
}

function evaluateHyper(mission, s, seed) {
  const cfg = mission?.config || {};
  const searchMode = s.searchMode || 'grid';
  const budget = Math.round(clamp(s.budget, 4, 36));
  const rng = mulberry32(seed);

  // Función de validación con 1 parámetro muy sensible (x) y 1 casi plano (y)
  const scoreAt = (x, y) => {
    const peak = Math.exp(-((x - 0.68) ** 2) / 0.008) * 0.94 + 0.04 * Math.exp(-((y - 0.5) ** 2) / 0.5);
    return clamp(peak + randNorm(rng, 0, 0.005), 0.4, 0.98);
  };

  const trials = [];
  if (searchMode === 'manual') {
    const fixed = [[0.2, 0.2], [0.5, 0.5], [0.8, 0.8], [0.35, 0.65], [0.9, 0.2]];
    for (let i = 0; i < Math.min(budget, fixed.length); i++) {
      trials.push({ x: fixed[i][0], y: fixed[i][1], score: scoreAt(fixed[i][0], fixed[i][1]) });
    }
  } else if (searchMode === 'grid') {
    const side = Math.max(2, Math.floor(Math.sqrt(budget)));
    for (let i = 0; i < side; i++) {
      for (let j = 0; j < side && trials.length < budget; j++) {
        // Rejilla repite los mismos pocos valores de x
        const x = (i + 0.5) / side;
        const y = (j + 0.5) / side;
        trials.push({ x, y, score: scoreAt(x, y) });
      }
    }
  } else if (searchMode === 'random') {
    for (let i = 0; i < budget; i++) {
      const x = rng();
      const y = rng();
      trials.push({ x, y, score: scoreAt(x, y) });
    }
  } else {
    // Bayes: exploración inicial + explotación cerca del mejor punto
    let bestX = 0.5;
    let bestS = -1;
    const initN = Math.max(3, Math.floor(budget * 0.35));
    for (let i = 0; i < budget; i++) {
      const x = i < initN ? rng() : clamp(bestX + randNorm(rng, 0, 0.07), 0, 1);
      const y = rng();
      const sc = scoreAt(x, y);
      if (sc > bestS) { bestS = sc; bestX = x; }
      trials.push({ x, y, score: sc });
    }
  }

  const bestScore = trials.reduce((m, t) => Math.max(m, t.score), 0);
  const distinctX = new Set(trials.map((t) => Math.round(t.x * 100))).size;
  const minScore = cfg.minScore ?? 0.87;
  const maxBudget = cfg.maxBudget ?? 24;
  const validModes = cfg.validModes || ['random', 'bayes'];
  const passed = validModes.includes(searchMode) && bestScore >= minScore && budget <= maxBudget;

  return {
    passed,
    score: passed ? Math.round(84 + bestScore * 16) : clamp(Math.round(bestScore * 75), 10, 80),
    metrics: [
      { label: 'Mejor puntuación', value: `${fmtNum(bestScore * 100, 1)}%`, good: bestScore >= minScore },
      { label: 'Valores únicos probados', value: String(distinctX), good: distinctX >= 10 },
      { label: 'Presupuesto', value: `${trials.length} pruebas`, good: budget <= maxBudget },
      { label: 'Estrategia', value: searchMode, good: validModes.includes(searchMode) },
    ],
    feedback: passed
      ? `Con "${searchMode}" probaste ${distinctX} valores distintos del hiperparámetro crítico en ${trials.length} ensayos, alcanzando ${fmtNum(bestScore * 100, 1)}% sin desperdiciar presupuesto.`
      : `Con "${searchMode}" (${trials.length} ensayos, ${distinctX} valores únicos en el eje crítico) solo alcanzas ${fmtNum(bestScore * 100, 1)}%. La rejilla repite los mismos puntos en el eje clave.`,
    hint: `Cuando unos hiperparámetros importan mucho más que otros, usa Búsqueda Aleatoria o Bayesiana con presupuesto moderado (12–20).`,
    data: { mode: 'hyper', trials, bestScore, searchMode },
  };
}

function evaluateEnsemble(mission, s, seed) {
  const cfg = mission?.config || {};
  const { points } = makeMoons2D(seed, 84, 0.24);
  const split = Math.round(points.length * 0.7);
  const train = points.slice(0, split);
  const dev = points.slice(split);

  const mode = s.mode || 'single';
  const members = Array.isArray(s.members) && s.members.length ? s.members : ['tree'];
  const res = fitEnsemble(train, dev, { mode, members });

  const minMembers = cfg.minMembers ?? 3;
  const minAcc = cfg.minAcc ?? 0.82;
  const reqMode = cfg.requireMode;
  const passed =
    mode !== 'single' &&
    (!reqMode || mode === reqMode) &&
    members.length >= minMembers &&
    res.devAcc >= minAcc;

  return {
    passed,
    score: passed ? Math.round(85 + res.devAcc * 15) : clamp(Math.round(res.devAcc * 72), 10, 80),
    metrics: [
      { label: 'Exactitud Ensamble', value: `${fmtNum(res.devAcc * 100, 1)}%`, good: res.devAcc >= minAcc },
      { label: 'Familias activas', value: String(members.length), good: members.length >= minMembers },
      { label: 'Combinación', value: mode, good: mode !== 'single' && (!reqMode || mode === reqMode) },
    ],
    feedback: passed
      ? `Ensamble "${mode}" combinando ${members.length} familias distintas alcanza ${fmtNum(res.devAcc * 100, 1)}% en validación, superando la fragilidad de un modelo único.`
      : `Modo "${mode}" con ${members.length} miembro(s) logra ${fmtNum(res.devAcc * 100, 1)}% en validación. Combina al menos ${minMembers} familias diversas (árbol, kNN, NB, logística, SVM, bosque) mediante votación o stacking.`,
    hint: `Selecciona al menos ${minMembers} modelos de distinta naturaleza (p. ej. Árbol + k-NN + Logística/SVM) y combina por Votación o Stacking.`,
    data: { mode: 'ensemble', res, ensMode: mode, members },
  };
}

function evaluateBiProfile(mission, s) {
  const cfg = mission?.config || {};
  const rows = cfg.rows || [
    { id_cliente: 101, region: 'Norte', consumo_kwh: 310 },
    { id_cliente: 102, region: 'Sur', consumo_kwh: 280 },
    { id_cliente: 102, region: 'Sur', consumo_kwh: 295 }, // clave duplicada en dimensión!
    { id_cliente: 103, region: null, consumo_kwh: 305 },
    { id_cliente: 104, region: 'Este', consumo_kwh: 410 },
    { id_cliente: 105, region: 'Oeste', consumo_kwh: 9850 },
  ];

  const prof = profileTable(rows);
  const inspectNulls = Boolean(s.inspectNulls);
  const inspectDuplicates = Boolean(s.inspectDuplicates);
  const inspectOutliers = Boolean(s.inspectOutliers);
  const targetIssue = s.targetIssue || '';
  const expectedIssue = cfg.expectedIssue || cfg.targetIssue || 'duplicate-keys';

  const passed =
    inspectNulls &&
    inspectDuplicates &&
    inspectOutliers &&
    targetIssue === expectedIssue;

  const keyCol = prof.columns[0]?.name || 'clave';
  const outlierCol = prof.columns.find((c) => c.outliers > 0)?.name || prof.columns[2]?.name || 'valor';
  const outlierCount = prof.columns.reduce((a, c) => a + (c.outliers || 0), 0);

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((inspectNulls ? 20 : 0) + (inspectDuplicates ? 20 : 0) + (inspectOutliers ? 20 : 0) + (targetIssue === expectedIssue ? 30 : 0)), 10, 78),
    metrics: [
      { label: 'Filas perfiladas', value: String(prof.rowCount), good: null },
      { label: `Claves dup. ${keyCol}`, value: String(prof.columns[0]?.duplicateKeys ?? 0), good: inspectDuplicates },
      { label: 'Nulos totales', value: String(prof.columns.reduce((a, c) => a + c.nullCount, 0)), good: inspectNulls },
      { label: `Atípicos (${outlierCol})`, value: String(outlierCount), good: inspectOutliers },
    ],
    feedback: passed
      ? `Perfilado completo de las ${prof.colCount} columnas: identificaste correctamente "${targetIssue}" como el fallo estructural prioritario antes de modelar.`
      : `Activa todas las sondas del perfilador (nulos, duplicados, atípicos) para ver las estadísticas reales de cada columna y señala el problema principal.`,
    hint: `En Power Query activa Calidad de columnas, Distribución y Perfil para revisar nulos, claves únicas y valores extremos antes de pasar al modelo.`,
    data: { mode: 'bi-profile', rows, prof, targetIssue },
  };
}

function evaluateBiTextDate(mission, s) {
  const cfg = mission?.config || {};
  const sampleRows = cfg.rows || [
    { codigo: 'SOL-2026-NOR', fecha_raw: '28/04/2026' },
    { codigo: 'EOL-2026-SUR', fecha_raw: '03/11/2026' },
    { codigo: 'HID-2026-EST', fecha_raw: '15/01/2026' },
  ];
  const op = s.op || 'left';
  const start = Math.round(clamp(s.start, 0, 12));
  const len = Math.round(clamp(s.len, 1, 12));
  const col = op === 'date' ? 'fecha_raw' : (cfg.textCol || 'codigo');

  const outRows = transformTextDate(sampleRows, { op, col, start, len, outCol: 'resultado' });
  const expectedOp = cfg.expectedOp || 'mid';
  const expectedStart = cfg.expectedStart ?? 4;
  const expectedLen = cfg.expectedLen ?? 4;

  const passed = op === expectedOp && (op === 'date' || (start === expectedStart && (op === 'left' || op === 'right' || len === expectedLen)));

  return {
    passed,
    score: passed ? 98 : 30,
    metrics: [
      { label: 'Operación', value: op, good: op === expectedOp },
      { label: 'Inicio (0-idx)', value: String(start), good: op === 'date' || start === expectedStart },
      { label: 'Longitud', value: String(len), good: op === 'date' || len === expectedLen },
      { label: 'Ejemplo 1', value: String(outRows[0]?.resultado ?? '—'), good: passed },
    ],
    feedback: passed
      ? `Transformación "${op}" aplicada con precisión: fila 1 produce "${outRows[0]?.resultado}".`
      : `Con "${op}" (inicio=${start}, longitud=${len}) obtienes "${outRows[0]?.resultado}". Revisa el patrón de entrada (${col}: "${sampleRows[0]?.[col]}") para extraer exactamente el bloque deseado.`,
    hint: expectedOp === 'date'
      ? `Usa el analizador de fecha ("date") para normalizar DD/MM/AAAA a ISO YYYY-MM-DD.`
      : `Cuenta la posición inicial (empezando en 0) y el número de caracteres exacto en "${sampleRows[0]?.codigo}".`,
    data: { mode: 'bi-textdate', outRows, op, start, len },
  };
}

function evaluateBiSteps(mission, s) {
  const cfg = mission?.config || {};
  const rawRows = cfg.rows || [
    { cliente: '  Ana   Pérez ', ciudad: 'madird', ventas: 240 },
    { cliente: '  Ana   Pérez ', ciudad: 'madird', ventas: 240 },
    { cliente: 'Luis Gómez', ciudad: 'bacerlona', ventas: -90 },
    { cliente: 'Clara Ruiz', ciudad: 'sevilaa', ventas: 310 },
    { cliente: 'Mateo Díaz', ciudad: 'valnecia', ventas: 185 },
  ];
  const steps = Array.isArray(s.steps) ? s.steps : [];
  const res = runPowerQuerySteps(rawRows, steps);

  const minCleanScore = cfg.minCleanScore ?? 95;
  const minRows = cfg.minRows ?? 3;
  const passed = res.cleanScore >= minCleanScore && res.rows.length >= minRows;

  return {
    passed,
    score: clamp(res.cleanScore, 0, 100),
    metrics: [
      { label: 'Limpieza tabla', value: `${res.cleanScore}/100`, good: res.cleanScore >= minCleanScore },
      { label: 'Filas válidas', value: String(res.rows.length), good: res.rows.length >= minRows },
      { label: 'Pasos activos', value: String(steps.length), good: null },
    ],
    feedback: passed
      ? `Pipeline Power Query (${steps.join(' → ')}) alcanza ${res.cleanScore}/100 de limpieza dejando ${res.rows.length} filas válidas sin espacios dobles, erratas, duplicados ni importes negativos.`
      : `Limpieza actual: ${res.cleanScore}/100 con ${res.rows.length} filas. Combina recortar espacios (trim), corregir erratas (replace-typos), quitar duplicados (dedupe) y filtrar inválidos (filter-valid).`,
    hint: `Activa "Recortar espacios", "Corregir erratas", "Quitar duplicados" y "Filtrar valores inválidos" para sanear la tabla sin perder registros válidos.`,
    data: { mode: 'bi-steps', res, steps },
  };
}

function evaluateBiUnpivot(mission, s) {
  const cfg = mission?.config || {};
  const wideRows = cfg.rows || [
    { Producto: 'Panel Solar', Ene: 120, Feb: 145, Mar: 160 },
    { Producto: 'Batería Litio', Ene: 80, Feb: 95, Mar: 110 },
  ];
  const unpivot = Boolean(s.unpivot);
  const attrName = s.attrName || 'Columna';
  const res = unpivot
    ? unpivotTable(wideRows, ['Producto'], ['Ene', 'Feb', 'Mar'], { attrName, valName: 'Ventas' })
    : { rows: wideRows, rowCount: wideRows.length, colCount: 4 };

  const expectedAttr = cfg.expectedAttrName || 'Mes';
  const passed = unpivot && attrName === expectedAttr;

  return {
    passed,
    score: passed ? 98 : (unpivot ? 65 : 15),
    metrics: [
      { label: 'Anulación dinamización', value: unpivot ? 'Aplicada (larga)' : 'Tabla ancha', good: unpivot },
      { label: 'Filas × Columnas', value: `${res.rowCount} × ${res.colCount}`, good: unpivot },
      { label: 'Nombre atributo', value: attrName, good: attrName === expectedAttr },
    ],
    feedback: passed
      ? `Unpivot transforma 2×4 (meses en columnas) en una tabla tabular limpia de ${res.rowCount}×${res.colCount} con columna "${attrName}" y "Ventas", lista para medidas DAX.`
      : `${!unpivot ? 'Con los meses repartidos en columnas horizontales (tabla ancha) no puedes crear un eje temporal ni sumar dinámicamente. Activa Anular dinamización (Unpivot). ' : ''}${attrName !== expectedAttr ? `Renombra la columna de atributo a "${expectedAttr}" en lugar de "${attrName}".` : ''}`,
    hint: `Activa "Anular dinamización de columnas" sobre los meses y nombra la columna resultante "${expectedAttr}".`,
    data: { mode: 'bi-unpivot', res, unpivot, attrName },
  };
}

function evaluateBiAppendMerge(mission, s) {
  const cfg = mission?.config || {};
  // Regla MD-Apuntes.md §3: Anexar NO exige mismo número de columnas (empareja por nombre y rellena null)
  const tableA = cfg.tableA || [
    { id: 'S-01', mes: 'Ene', importe: 420 },
    { id: 'S-02', mes: 'Ene', importe: 380 },
  ];
  const tableB = cfg.tableB || [
    { id: 'S-03', mes: 'Feb', importe: 510, turno: 'Noche' },
    { id: 'S-04', mes: 'Feb', importe: 460, turno: 'Día' },
  ];

  const op = s.op || 'merge';
  const matchByName = Boolean(s.matchByName);

  const res = op === 'append'
    ? appendTables(tableA, tableB)
    : mergeTables(tableA, tableB, 'id', 'left');

  const expectedOp = cfg.expectedOp || 'append';
  const passed = op === expectedOp && (op !== 'append' || matchByName);

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Operación', value: op === 'append' ? 'Anexar (filas debajo)' : 'Combinar (columnas)', good: op === expectedOp },
      { label: 'Cols Tabla A / B', value: '3 vs 4 (distintas)', good: null },
      { label: 'Filas resultado', value: String(op === 'append' ? res.rows.length : res.rowCount), good: passed },
      { label: 'Nulos rellenados', value: op === 'append' ? String(res.filledNulls) : '—', good: null },
    ],
    feedback: passed
      ? op === 'append'
        ? `Anexar apila las ${tableA.length} + ${tableB.length} = ${res.rows.length} filas emparejando por nombre aunque tengan distinto nº de columnas (3 vs 4); la columna extra "turno" queda con ${res.filledNulls} null en las filas de la Tabla A.`
        : `Combinar une columnas lateralmente por la clave "id" (en lugar de apilar filas abajo).`
      : op !== expectedOp
        ? expectedOp === 'append'
          ? `Para poner los registros de Febrero debajo de Enero debes usar ANEXAR (Append), no Combinar. Y no importa que Febrero tenga 4 columnas y Enero 3: Power Query empareja por nombre y rellena null.`
          : `Para enriquecer columnas usando una clave común debes usar COMBINAR (Merge), no Anexar.`
        : `Activa "Emparejar por nombre (rellenar faltantes con null)": Anexar NO exige igual número de columnas.`,
    hint: expectedOp === 'append'
      ? `Recuerda: Anexar = filas debajo (empareja por nombre, admite distinto nº de columnas); Combinar = columnas al lado por clave.`
      : `Usa Combinar (Merge) para traer columnas de otra tabla mediante clave común.`,
    data: { mode: 'bi-append-merge', op, matchByName, res, tableA, tableB },
  };
}

function evaluateBiJoin(mission, s) {
  const cfg = mission?.config || {};
  const left = cfg.left || [
    { id_tienda: 'T1', pedido: 'P-100', importe: 500 },
    { id_tienda: 'T2', pedido: 'P-101', importe: 300 },
    { id_tienda: 'T3', pedido: 'P-102', importe: 200 },
  ];
  const rawRight = cfg.right || [
    { id_tienda: 'T1', gerente: 'Vera' },
    { id_tienda: 'T1', gerente: 'Vera (copia)' }, // clave duplicada -> fan-out 2x!
    { id_tienda: 'T2', gerente: 'Nilo' },
  ];

  const dedupeRight = Boolean(s.dedupeRight);
  const joinType = s.joinType || 'left';
  const effectiveRight = dedupeRight
    ? rawRight.filter((r, i, arr) => arr.findIndex((x) => x.id_tienda === r.id_tienda) === i)
    : rawRight;

  const res = mergeTables(left, effectiveRight, 'id_tienda', joinType);
  const expectedJoin = cfg.expectedJoin || 'left';
  const passed = !res.duplicateExplosion && joinType === expectedJoin && (cfg.requireDedupe === false || dedupeRight);

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((!res.duplicateExplosion ? 50 : 10) + (joinType === expectedJoin ? 30 : 0)), 10, 80),
    metrics: [
      { label: 'Explosión filas', value: res.duplicateExplosion ? `SÍ (${res.fanOutFactor}×)` : 'No (1×)', good: !res.duplicateExplosion },
      { label: 'Suma esperada', value: `${fmtNum(res.expectedSum, 0)} €`, good: null },
      { label: 'Suma tras cruce', value: `${fmtNum(res.actualSum, 0)} €`, good: Math.abs(res.actualSum - res.expectedSum) < 0.01 },
      { label: 'Tipo cruce', value: joinType.toUpperCase(), good: joinType === expectedJoin },
    ],
    feedback: passed
      ? `Con "Quitar duplicados" en la tabla derecha y cruce ${joinType.toUpperCase()} se conservan ${res.rowCount} filas y el total exacto de ${fmtNum(res.actualSum, 0)} € sin duplicar pedidos.`
      : `${res.duplicateExplosion ? `¡Explosión de filas (${res.fanOutFactor}×)! El duplicado en "T1" infló el total de ${fmtNum(res.expectedSum, 0)} € a ${fmtNum(res.actualSum, 0)} €. ` : ''}${joinType !== expectedJoin ? `El tipo de unión requerido es ${expectedJoin.toUpperCase()} (actual: ${joinType.toUpperCase()}).` : ''}`,
    hint: `Elimina primero las claves duplicadas en la tabla derecha y usa Left Join para conservar todas las ventas sin perder T3 ni inflar la suma.`,
    data: { mode: 'bi-join', res, joinType, dedupeRight },
  };
}

function renderVisual(vizEl, mission, state, evalResult) {
  const mode = getMode(mission);
  const d = evalResult?.data || {};

  if (mode === 'classify-tasks') {
    vizEl.innerHTML = renderDataTableHTML(d.reviewRows, { maxRows: 12, badNulls: false });
    return;
  }

  if (mode === 'vectorize') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'Bucle for', value: d.loopMs, color: 'var(--bad)' },
        { label: 'Vectorizado', value: d.vecMs, color: 'var(--ok)', highlight: d.approach === 'vectorized' },
      ],
      unit: ' ms',
      height: 205,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'clean') {
    vizEl.innerHTML = renderDataTableHTML(d.rows, { maxRows: 10, highlightCols: ['kwh'] });
    return;
  }

  if (mode === 'encode') {
    vizEl.innerHTML = renderDataTableHTML(d.previewRows, { maxRows: 8 });
    return;
  }

  if (mode === 'split') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'Train', value: d.trainPct, color: 'var(--bi)' },
        { label: 'Dev (Val)', value: d.devPct, color: 'var(--ml)' },
        { label: 'Test', value: d.testPct, color: 'var(--ok)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 210,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'leakage') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'CV interna', value: d.res.cvAcc * 100, color: d.res.leaky ? 'var(--bad)' : 'var(--bi)' },
        { label: 'Test virgen', value: d.res.trueAcc * 100, color: 'var(--ok)' },
      ],
      yMin: 0,
      yMax: 100,
      unit: '%',
      height: 215,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'kfold') {
    const bars = renderBarChartSVG({
      items: (d.res.folds || []).map((f) => ({
        label: `Fold ${f.fold + 1}`,
        value: f.rmse,
        color: d.res.leakageDetected ? 'var(--bad)' : 'var(--bi)',
      })),
      height: 215,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'hyper') {
    const pts = (d.trials || []).map((t) => ({
      x: t.x,
      y: t.y,
      label: t.score >= 0.87 ? 0 : 1,
    }));
    const scatter = renderScatterLineSVG({
      points: pts,
      colorByLabel: true,
      xDomain: [0, 1],
      yDomain: [0, 1],
      xLabel: 'Hiperparámetro crítico (α)',
      yLabel: 'Hiperparámetro secundario',
      height: 230,
    });
    vizEl.innerHTML = `<div class="chart-frame">${scatter}</div>`;
    return;
  }

  if (mode === 'ensemble') {
    const items = Object.entries(d.res.memberAccs || {}).map(([name, acc]) => ({
      label: name,
      value: acc * 100,
      color: 'var(--bi)',
    }));
    items.push({
      label: `Ensamble (${d.ensMode})`,
      value: d.res.devAcc * 100,
      color: evalResult.passed ? 'var(--ok)' : 'var(--ml)',
      highlight: true,
    });
    const bars = renderBarChartSVG({ items, yMin: 0, yMax: 100, unit: '%', height: 220 });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'bi-profile') {
    const profRows = (d.prof.columns || []).map((c) => ({
      Columna: c.name,
      Tipo: c.type,
      Nulos: `${c.nullCount} (${c.nullPct}%)`,
      Duplicados: c.duplicateKeys,
      Atípicos: c.outliers,
    }));
    vizEl.innerHTML = `
      <div class="split-2">
        <div>${renderDataTableHTML(profRows, { badNulls: false })}</div>
        <div>${renderDataTableHTML(d.rows, { maxRows: 8 })}</div>
      </div>
    `;
    return;
  }

  if (mode === 'bi-textdate') {
    vizEl.innerHTML = renderDataTableHTML(d.outRows, { highlightCols: ['resultado'] });
    return;
  }

  if (mode === 'bi-steps') {
    vizEl.innerHTML = renderDataTableHTML(d.res.rows, { maxRows: 10 });
    return;
  }

  if (mode === 'bi-unpivot') {
    vizEl.innerHTML = renderDataTableHTML(d.res.rows, { maxRows: 10 });
    return;
  }

  if (mode === 'bi-append-merge') {
    vizEl.innerHTML = `
      <div class="split-2">
        <div>${renderDataTableHTML(d.tableA, { maxRows: 4 })}</div>
        <div>${renderDataTableHTML(d.tableB, { maxRows: 4 })}</div>
      </div>
      ${renderDataTableHTML(d.res.rows, { maxRows: 10 })}
    `;
    return;
  }

  // bi-join
  const bars = renderBarChartSVG({
    items: [
      { label: 'Suma esperada', value: d.res.expectedSum, color: 'var(--bi)' },
      { label: 'Suma tras join', value: d.res.actualSum, color: d.res.duplicateExplosion ? 'var(--bad)' : 'var(--ok)' },
    ],
    unit: ' €',
    height: 195,
  });
  vizEl.innerHTML = `
    <div class="split-2">
      <div>${renderDataTableHTML(d.res.rows, { maxRows: 8 })}</div>
      <div class="chart-frame">${bars}</div>
    </div>
  `;
}

function renderControlsHTML(mission, state) {
  const mode = getMode(mission);
  const cfg = mission?.config || {};

  if (mode === 'classify-tasks') {
    const items = Array.isArray(cfg.items) && cfg.items.length ? cfg.items : DEFAULT_CLASSIFY_ITEMS;
    const answers = state.answers || {};
    return `
      <div class="controls-grid">
        ${items.map((it, idx) => {
          const opts = Array.isArray(it.options) && it.options.length ? it.options : (Array.isArray(cfg.options) ? cfg.options : []);
          return `
          <div class="control-group">
            <div class="control-label"><span>${idx + 1}. ${escapeHTML(it.prompt ?? it.text ?? '')}</span></div>
            <div class="choice-grid">
              ${opts.map((opt) => `
                <button type="button" class="choice-btn ${answers[idx] === opt.value ? 'active' : ''}" data-answer-idx="${idx}" data-answer-val="${escapeHTML(opt.value)}">
                  <strong>${escapeHTML(opt.label)}</strong>
                </button>
              `).join('')}
            </div>
          </div>
        `;
        }).join('')}
      </div>
    `;
  }

  if (mode === 'vectorize') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Implementación</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn ${state.approach === 'loop' ? 'active' : ''}" data-choice="approach" data-value="loop"><strong>Bucle for clásico</strong><span class="muted">1 muestra por iteración</span></button>
            <button type="button" class="choice-btn ${state.approach === 'vectorized' ? 'active' : ''}" data-choice="approach" data-value="vectorized"><strong>Vectorizado (matricial)</strong><span class="muted">Bloque completo en paralelo</span></button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Dimensiones de pesos</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.transpose ? 'active' : ''}" data-toggle="transpose">
              ${state.transpose ? '✓ Trasponer wᵀ para wᵀX + b' : '○ Sin trasponer (dimensiones desalineadas)'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'clean') {
    const active = new Set(Array.isArray(state.steps) ? state.steps : []);
    const opts = [
      { id: 'dedupe', t: 'Eliminar duplicados' },
      { id: 'units', t: 'Unificar unidades (MWh → kWh)' },
      { id: 'outliers', t: 'Filtrar picos imposibles' },
      { id: 'impute', t: 'Imputar valores nulos' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Pasos de depuración</span></div>
        <div class="choice-grid">
          ${opts.map((o) => `
            <button type="button" class="choice-btn ${active.has(o.id) ? 'active' : ''}" data-step-toggle="${o.id}">
              <strong>${active.has(o.id) ? '☑' : '☐'} ${o.t}</strong>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'encode') {
    const opts = [
      { v: 'raw-text', t: 'Texto crudo', d: 'Sin codificar' },
      { v: 'integer-id', t: 'Entero arbitrario (1, 2, 3)', d: 'Introduce orden falso' },
      { v: 'onehot', t: 'One-Hot Encoding', d: '1 columna binaria por categoría' },
      { v: 'ordinal', t: 'Ordinal (1 < 2 < 3)', d: 'Solo si hay orden real' },
      { v: 'target', t: 'Target Encoding', d: 'Media objetivo (alta cardinalidad)' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Estrategia de codificación</span></div>
        <div class="choice-grid">
          ${opts.map((o) => `<button type="button" class="choice-btn ${state.method === o.v ? 'active' : ''}" data-choice="method" data-value="${o.v}"><strong>${o.t}</strong><span class="muted">${o.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'split') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Train %</span><span class="control-value" data-val-for="trainPct">${Math.round(state.trainPct)}%</span></div>
          <div class="slider-row"><input type="range" data-field="trainPct" min="30" max="96" step="1" value="${state.trainPct}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Dev (Validación) %</span><span class="control-value" data-val-for="devPct">${Math.round(state.devPct)}%</span></div>
          <div class="slider-row"><input type="range" data-field="devPct" min="0" max="40" step="1" value="${state.devPct}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Test (Examen final) %</span><span class="control-value" data-val-for="testPct">${Math.round(state.testPct)}%</span></div>
          <div class="slider-row"><input type="range" data-field="testPct" min="0" max="40" step="1" value="${state.testPct}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Distribución Dev / Test</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.sameDistribution ? 'active' : ''}" data-toggle="sameDistribution">
              ${state.sameDistribution ? '✓ Misma distribución (estratificado)' : '○ Distribuciones mezcladas'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'leakage') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Orden de preprocesado</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.splitBeforePrep ? 'active' : ''}" data-toggle="splitBeforePrep">
              ${state.splitBeforePrep ? '✓ Separar Train/Test ANTES de escalar' : '○ Escalar todo junto antes de dividir'}
            </button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Selección de variables en CV</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.featureSelectInsideCV ? 'active' : ''}" data-toggle="featureSelectInsideCV">
              ${state.featureSelectInsideCV ? '✓ Seleccionar dentro de cada pliegue' : '○ Seleccionar sobre todo el dataset'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'kfold') {
    const modes = [
      { v: 'random', t: 'K-Fold Aleatorio', d: 'Baraja todas las filas' },
      { v: 'group', t: 'Group K-Fold', d: 'Respeta grupos enteros' },
      { v: 'temporal', t: 'Validación Temporal', d: 'Pasado → Futuro' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Esquema de partición</span></div>
          <div class="choice-grid">
            ${modes.map((m) => `<button type="button" class="choice-btn ${state.cvMode === m.v ? 'active' : ''}" data-choice="cvMode" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Número de pliegues (k)</span><span class="control-value" data-val-for="k">${Math.round(state.k)}</span></div>
          <div class="slider-row"><input type="range" data-field="k" min="2" max="10" step="1" value="${state.k}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'hyper') {
    const modes = [
      { v: 'manual', t: 'A mano', d: 'Pocas pruebas fijas' },
      { v: 'grid', t: 'Rejilla (Grid)', d: 'Repite ejes poco útiles' },
      { v: 'random', t: 'Aleatoria (Random)', d: 'Explora más valores clave' },
      { v: 'bayes', t: 'Bayesiana', d: 'Aprende de ensayos previos' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Estrategia de búsqueda</span></div>
          <div class="choice-grid">
            ${modes.map((m) => `<button type="button" class="choice-btn ${state.searchMode === m.v ? 'active' : ''}" data-choice="searchMode" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Presupuesto (ensayos)</span><span class="control-value" data-val-for="budget">${Math.round(state.budget)}</span></div>
          <div class="slider-row"><input type="range" data-field="budget" min="4" max="30" step="2" value="${state.budget}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'ensemble') {
    const active = new Set(Array.isArray(state.members) ? state.members : []);
    const fam = [
      { id: 'tree', t: 'Árbol' },
      { id: 'knn', t: 'k-NN' },
      { id: 'nb', t: 'Naive Bayes' },
      { id: 'logreg', t: 'Logística' },
      { id: 'svm', t: 'SVM RBF' },
      { id: 'rf', t: 'Random Forest' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Modo de ensamble</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn ${state.mode === 'single' ? 'active' : ''}" data-choice="mode" data-value="single"><strong>Modelo único</strong></button>
            <button type="button" class="choice-btn ${state.mode === 'voting' ? 'active' : ''}" data-choice="mode" data-value="voting"><strong>Votación (Voting)</strong></button>
            <button type="button" class="choice-btn ${state.mode === 'stacking' ? 'active' : ''}" data-choice="mode" data-value="stacking"><strong>Stacking (Meta-aprendiz)</strong></button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Miembros del comité</span></div>
          <div class="choice-grid">
            ${fam.map((f) => `<button type="button" class="choice-btn ${active.has(f.id) ? 'active' : ''}" data-member-toggle="${f.id}"><strong>${active.has(f.id) ? '☑' : '☐'} ${f.t}</strong></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'bi-profile') {
    const sampleRows = mission?.config?.rows || [];
    const keyCol = sampleRows.length ? Object.keys(sampleRows[0])[0] : 'id_cliente';
    const issues = [
      { v: 'duplicate-keys', t: `Claves duplicadas en ${keyCol}` },
      { v: 'all-empty', t: 'Tabla vacía sin filas' },
      { v: 'wrong-currency', t: 'Moneda en yenes' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Sondas de perfilado Power Query</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.inspectNulls ? 'active' : ''}" data-toggle="inspectNulls">${state.inspectNulls ? '✓ Calidad (nulos)' : '○ Calidad (nulos)'}</button>
            <button type="button" class="choice-btn ${state.inspectDuplicates ? 'active' : ''}" data-toggle="inspectDuplicates">${state.inspectDuplicates ? '✓ Distribución (duplicados)' : '○ Distribución (duplicados)'}</button>
            <button type="button" class="choice-btn ${state.inspectOutliers ? 'active' : ''}" data-toggle="inspectOutliers">${state.inspectOutliers ? '✓ Perfil (atípicos)' : '○ Perfil (atípicos)'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Diagnóstico principal</span></div>
          <div class="choice-grid">
            ${issues.map((i) => `<button type="button" class="choice-btn ${state.targetIssue === i.v ? 'active' : ''}" data-choice="targetIssue" data-value="${i.v}"><strong>${i.t}</strong></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'bi-textdate') {
    const ops = [
      { v: 'left', t: 'Izquierda (LEFT)' },
      { v: 'mid', t: 'Medio / Rango (MID)' },
      { v: 'right', t: 'Derecha (RIGHT)' },
      { v: 'date', t: 'Fecha ISO (DD/MM/AAAA)' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Función Power Query</span></div>
          <div class="choice-grid">
            ${ops.map((o) => `<button type="button" class="choice-btn ${state.op === o.v ? 'active' : ''}" data-choice="op" data-value="${o.v}"><strong>${o.t}</strong></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Índice inicio (start)</span><span class="control-value" data-val-for="start">${Math.round(state.start)}</span></div>
          <div class="slider-row"><input type="range" data-field="start" min="0" max="10" step="1" value="${state.start}"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Longitud (len)</span><span class="control-value" data-val-for="len">${Math.round(state.len)}</span></div>
          <div class="slider-row"><input type="range" data-field="len" min="1" max="10" step="1" value="${state.len}"></div>
        </div>
      </div>
    `;
  }

  if (mode === 'bi-steps') {
    const active = new Set(Array.isArray(state.steps) ? state.steps : []);
    const opts = [
      { id: 'trim', t: 'Recortar espacios (trim)' },
      { id: 'replace-typos', t: 'Corregir erratas (replace-typos)' },
      { id: 'title', t: 'Formato Título (title)' },
      { id: 'dedupe', t: 'Quitar duplicados (dedupe)' },
      { id: 'filter-valid', t: 'Filtrar inválidos (<0)' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Pasos aplicados (Power Query)</span></div>
        <div class="choice-grid">
          ${opts.map((o) => `<button type="button" class="choice-btn ${active.has(o.id) ? 'active' : ''}" data-step-toggle="${o.id}"><strong>${active.has(o.id) ? '☑' : '☐'} ${o.t}</strong></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'bi-unpivot') {
    const names = ['Columna', 'Mes', 'Categoría'];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Transformación de estructura</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.unpivot ? 'active' : ''}" data-toggle="unpivot">
              ${state.unpivot ? '✓ Anular dinamización (Unpivot)' : '○ Mantener columnas anchas'}
            </button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Nombre de columna de atributo</span></div>
          <div class="choice-grid">
            ${names.map((n) => `<button type="button" class="choice-btn ${state.attrName === n ? 'active' : ''}" data-choice="attrName" data-value="${n}"><strong>${n}</strong></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'bi-append-merge') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Operación entre Tabla A (3 cols) y Tabla B (4 cols)</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn ${state.op === 'append' ? 'active' : ''}" data-choice="op" data-value="append"><strong>Anexar (Append)</strong><span class="muted">Pone filas debajo</span></button>
            <button type="button" class="choice-btn ${state.op === 'merge' ? 'active' : ''}" data-choice="op" data-value="merge"><strong>Combinar (Merge)</strong><span class="muted">Une columnas por clave</span></button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Emparejamiento de columnas</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.matchByName ? 'active' : ''}" data-toggle="matchByName">
              ${state.matchByName ? '✓ Emparejar por nombre (rellenar null si faltan)' : '○ Exigir igual nº de columnas'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // bi-join
  const joins = [
    { v: 'left', t: 'Left Outer' },
    { v: 'inner', t: 'Inner' },
    { v: 'right', t: 'Right Outer' },
    { v: 'full', t: 'Full Outer' },
    { v: 'anti', t: 'Left Anti' },
  ];
  return `
    <div class="controls-grid">
      <div class="control-group">
        <div class="control-label"><span>Tipo de combinación (Join)</span></div>
        <div class="choice-grid">
          ${joins.map((j) => `<button type="button" class="choice-btn ${state.joinType === j.v ? 'active' : ''}" data-choice="joinType" data-value="${j.v}"><strong>${j.t}</strong></button>`).join('')}
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Integridad tabla derecha</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.dedupeRight ? 'active' : ''}" data-toggle="dedupeRight">
            ${state.dedupeRight ? '✓ Quitar duplicados en dimensión' : '○ Mantener claves repetidas'}
          </button>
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
      if (badge) badge.textContent = field.endsWith('Pct') ? `${Math.round(val)}%` : String(Math.round(val));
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

  container.querySelectorAll('[data-step-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.stepToggle;
      const cur = Array.isArray(container._latestState?.steps) ? container._latestState.steps.slice() : [];
      const idx = cur.indexOf(id);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(id);
      container._onChange?.({ steps: cur });
    });
  });

  container.querySelectorAll('[data-member-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.memberToggle;
      const cur = Array.isArray(container._latestState?.members) ? container._latestState.members.slice() : [];
      const idx = cur.indexOf(id);
      if (idx >= 0 && cur.length > 1) cur.splice(idx, 1);
      else if (idx < 0) cur.push(id);
      container._onChange?.({ members: cur });
    });
  });

  container.querySelectorAll('[data-answer-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = btn.dataset.answerIdx;
      const val = btn.dataset.answerVal;
      const next = { ...(container._latestState?.answers || {}), [idx]: val };
      container._onChange?.({ answers: next });
    });
  });
}

function syncControls(container, state) {
  container.querySelectorAll('input[type="range"][data-field]').forEach((inp) => {
    const field = inp.dataset.field;
    if (state[field] !== undefined) {
      inp.value = String(state[field]);
      const badge = container.querySelector(`[data-val-for="${field}"]`);
      if (badge) badge.textContent = field.endsWith('Pct') ? `${Math.round(state[field])}%` : String(Math.round(state[field]));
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
      transpose: on ? '✓ Trasponer wᵀ para wᵀX + b' : '○ Sin trasponer (dimensiones desalineadas)',
      sameDistribution: on ? '✓ Misma distribución (estratificado)' : '○ Distribuciones mezcladas',
      splitBeforePrep: on ? '✓ Separar Train/Test ANTES de escalar' : '○ Escalar todo junto antes de dividir',
      featureSelectInsideCV: on ? '✓ Seleccionar dentro de cada pliegue' : '○ Seleccionar sobre todo el dataset',
      inspectNulls: on ? '✓ Calidad (nulos)' : '○ Calidad (nulos)',
      inspectDuplicates: on ? '✓ Distribución (duplicados)' : '○ Distribución (duplicados)',
      inspectOutliers: on ? '✓ Perfil (atípicos)' : '○ Perfil (atípicos)',
      unpivot: on ? '✓ Anular dinamización (Unpivot)' : '○ Mantener columnas anchas',
      matchByName: on ? '✓ Emparejar por nombre (rellenar null si faltan)' : '○ Exigir igual nº de columnas',
      dedupeRight: on ? '✓ Quitar duplicados en dimensión' : '○ Mantener claves repetidas',
    };
    if (map[field]) btn.textContent = map[field];
  });
  const activeSteps = new Set(Array.isArray(state.steps) ? state.steps : []);
  container.querySelectorAll('[data-step-toggle]').forEach((btn) => {
    const on = activeSteps.has(btn.dataset.stepToggle);
    btn.classList.toggle('active', on);
    const strong = btn.querySelector('strong');
    if (strong) strong.textContent = `${on ? '☑' : '☐'} ${strong.textContent.replace(/^[☑☐]\s*/, '')}`;
  });
  const activeMembers = new Set(Array.isArray(state.members) ? state.members : []);
  container.querySelectorAll('[data-member-toggle]').forEach((btn) => {
    const on = activeMembers.has(btn.dataset.memberToggle);
    btn.classList.toggle('active', on);
    const strong = btn.querySelector('strong');
    if (strong) strong.textContent = `${on ? '☑' : '☐'} ${strong.textContent.replace(/^[☑☐]\s*/, '')}`;
  });
  const ans = state.answers || {};
  container.querySelectorAll('[data-answer-idx]').forEach((btn) => {
    btn.classList.toggle('active', ans[btn.dataset.answerIdx] === btn.dataset.answerVal);
  });
}

export default {
  id: 'data-forge',
  label: 'Forja de Datos y Power Query',
  getDefaults,
  evaluate(mission, state) {
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    const seed = Number(mission?.seed) || 404;
    switch (mode) {
      case 'classify-tasks': return evaluateClassifyTasks(mission, merged);
      case 'vectorize': return evaluateVectorize(mission, merged);
      case 'encode': return evaluateEncode(mission, merged);
      case 'split': return evaluateSplit(mission, merged);
      case 'leakage': return evaluateLeakage(mission, merged, seed);
      case 'kfold': return evaluateKFold(mission, merged, seed);
      case 'hyper': return evaluateHyper(mission, merged, seed);
      case 'ensemble': return evaluateEnsemble(mission, merged, seed);
      case 'bi-profile': return evaluateBiProfile(mission, merged);
      case 'bi-textdate': return evaluateBiTextDate(mission, merged);
      case 'bi-steps': return evaluateBiSteps(mission, merged);
      case 'bi-unpivot': return evaluateBiUnpivot(mission, merged);
      case 'bi-append-merge': return evaluateBiAppendMerge(mission, merged);
      case 'bi-join': return evaluateBiJoin(mission, merged);
      default: return evaluateClean(mission, merged);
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
