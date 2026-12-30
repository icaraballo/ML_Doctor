// Consola 7: Forja Neural — Redes neuronales, backprop, flujo profundo, optimizadores y arquitectura
import {
  trainMLP2D,
  backpropTrace,
  simulateDeepFlow,
  runOptimizerRace,
  simulateLRSchedule,
  simulateMiniBatch,
} from '../../engine/math-ia.js';
import { makeMoons2D, makeBlobs2D } from '../../engine/math-ml.js';
import { mulberry32, randNorm } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
  renderLineChartSVG,
  renderBarChartSVG,
  renderScatterLineSVG,
  renderDecisionGridCanvas,
  renderDataTableHTML,
} from '../charts.js';

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return n < lo ? lo : n > hi ? hi : n;
}

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function bool(v, fallback = false) {
  return typeof v === 'boolean' ? v : fallback;
}

const MODE_DEFAULTS = {
  mlp: { hidden: 4, layers: 1, activation: 'linear' },
  backprop: { action: 'keep-bug', eps: 0.01 },
  deep: { init: 'zeros', norm: 'none', residual: false, depth: 12 },
  minibatch: { batchSize: 1 },
  optimizer: { optimizer: 'sgd', lr: 0.14 },
  lrschedule: { mode: 'constant', clipNorm: 0, baseLr: 0.12 },
  regularize: { dropout: 0, l2: 0, earlyStop: false, augment: false },
  mismatch: { diagnosis: 'bias', action: 'bigger-model' },
  transfer: { strategy: 'from-scratch' },
  multitask: { sharedBackbone: false, balanceLoss: false },
  endtoend: { architecture: 'end-to-end' },
};

function getMode(mission) {
  return mission?.config?.mode || 'mlp';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS.mlp;
  return { ...base, ...(mission?.defaults || {}) };
}

function evalMLP(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 42);
  const hidden = clamp(Math.round(num(state.hidden, 4)), 2, 24);
  const layers = clamp(Math.round(num(state.layers, 1)), 1, 4);
  const activation = String(state.activation || 'linear');

  let pts;
  let range = [-2.6, 2.6];
  if (cfg.dataset === 'moons') {
    pts = makeMoons2D(seed, cfg.n ?? 100, cfg.noise ?? 0.14).points;
    range = [-1.8, 2.6];
  } else if (cfg.dataset === 'blobs') {
    pts = makeBlobs2D(seed, cfg.n ?? 100, { std: cfg.std ?? 0.9 }).points;
    range = [-3.2, 3.2];
  } else {
    const raw = makeBlobs2D(seed, cfg.n ?? 100, {
      centers: [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]],
      std: cfg.std ?? 0.55,
    }).points;
    pts = raw.map(p => ({ x: p.x, y: p.y, label: p.label % 2 }));
  }

  const res = trainMLP2D(pts, {
    hidden,
    layers,
    activation,
    lr: cfg.lr ?? 0.12,
    epochs: cfg.epochs ?? 100,
    seed,
  });

  const minValAcc = num(cfg.minValAcc ?? cfg.minAcc, 0.85);
  const needNonLinear = cfg.dataset !== 'blobs' && !cfg.allowLinear;
  const nonLinearOk = !needNonLinear || activation !== 'linear';
  const passed = res.valAcc >= minValAcc && nonLinearOk;
  const score = clamp(
    Math.round(res.valAcc * 85 + (nonLinearOk ? 15 : 0) - (!passed && res.valAcc >= minValAcc ? 25 : 0)),
    0,
    100
  );

  const valPct = fmtNum(res.valAcc * 100, 1);
  const trPct = fmtNum(res.trainAcc * 100, 1);
  const finalLoss = res.valLossHistory[res.valLossHistory.length - 1] ?? 0;

  let feedback = `Con ${layers} capa(s) de ${hidden} neuronas y activación "${activation}", la red logra ${valPct}% de acierto en validación (${trPct}% en entrenamiento, pérdida ${fmtNum(finalLoss, 3)}).`;
  if (!nonLinearOk) {
    feedback += ' Sin una activación no lineal (ReLU, Tanh o GELU), componer capas lineales equivale a una sola recta y no dobla la frontera.';
  } else if (!passed) {
    feedback += ` Necesitas al menos ${fmtNum(minValAcc * 100, 0)}% en validación; prueba a aumentar neuronas ocultas o usar ReLU/GELU.`;
  }

  return {
    passed,
    score,
    metrics: [
      { label: 'Acierto val', value: `${valPct}%`, good: res.valAcc >= minValAcc },
      { label: 'Acierto train', value: `${trPct}%`, good: null },
      { label: 'Activación', value: activation.toUpperCase(), good: nonLinearOk },
      { label: 'Pérdida val', value: fmtNum(finalLoss, 3), good: finalLoss < 0.35 },
    ],
    feedback,
    hint: 'Una capa oculta con activación lineal solo traza una recta; cambia a ReLU/GELU y ajusta el ancho y capas para doblar la frontera.',
    data: {
      mode: 'mlp',
      points: pts,
      range,
      predictProb: res.predictProb,
      lossHistory: res.lossHistory,
      valLossHistory: res.valLossHistory,
      hidden,
      layers,
      activation,
    },
  };
}

function evalBackprop(mission, state) {
  const cfg = mission?.config || {};
  const action = String(state.action || 'keep-bug');
  const eps = clamp(num(state.eps, 0.01), 1e-6, 0.1);

  const trace = backpropTrace({
    x: cfg.x ?? 1.2,
    w1: cfg.w1 ?? 0.6,
    b1: cfg.b1 ?? 0.1,
    w2: cfg.w2 ?? -0.8,
    b2: cfg.b2 ?? 0.2,
    y: cfg.y ?? 1,
    eps,
  });

  // Si mantiene el bug, dw1 y db1 tienen el signo invertido en el código del modelo
  const shownAnalytic = action === 'keep-bug'
    ? {
        dw1: -trace.gradAnalytic.dw1,
        db1: -trace.gradAnalytic.db1,
        dw2: trace.gradAnalytic.dw2,
        db2: trace.gradAnalytic.db2,
      }
    : trace.gradAnalytic;

  let maxRelErr = 0;
  for (const k of ['dw1', 'db1', 'dw2', 'db2']) {
    const a = shownAnalytic[k];
    const n = trace.gradNumeric[k];
    const err = Math.abs(a - n) / Math.max(1e-8, Math.abs(a) + Math.abs(n));
    if (err > maxRelErr) maxRelErr = err;
  }

  const targetAction = cfg.targetAction || 'fix-sign';
  const maxEps = num(cfg.maxEps, 0.005);
  const epsOk = eps <= maxEps && eps >= 1e-6;
  const actionOk = cfg.acceptCheckGrad
    ? (action === 'fix-sign' || action === 'check-grad')
    : action === targetAction;

  const passed = actionOk && epsOk && maxRelErr < 1e-3;
  const score = clamp(
    Math.round((action !== 'keep-bug' ? 50 : 5) + (actionOk ? 25 : 0) + (epsOk ? 25 : 0)),
    0,
    100
  );

  let feedback = `Con paso ε = ${eps.toExponential(1)}, el error relativo entre gradiente analítico y numérico es ${maxRelErr.toExponential(2)} (pérdida ${fmtNum(trace.loss, 4)}).`;
  if (action === 'keep-bug') {
    feedback = `Signo invertido en ∂L/∂w1 (${fmtNum(shownAnalytic.dw1, 4)} frente al numérico ${fmtNum(trace.gradNumeric.dw1, 4)}): error relativo ${fmtNum(maxRelErr * 100, 1)}%. La red sube por la pendiente en lugar de bajar.`;
  } else if (!epsOk) {
    feedback += ` El paso ε = ${eps} es demasiado grande para una diferencia finita precisa (bájalo a ≤ ${maxEps}).`;
  } else if (action === 'check-grad' && targetAction === 'fix-sign') {
    feedback += ' El gradient check ha detectado el desajuste numéricamente; ahora aplica «Corregir signo» para reparar la regla de la cadena.';
  } else {
    feedback += ' La regla de la cadena coincide con la diferencia finita centrada (L(θ+ε) − L(θ−ε)) / (2ε).';
  }

  return {
    passed,
    score,
    metrics: [
      { label: 'Error rel.', value: maxRelErr.toExponential(1), good: maxRelErr < 1e-3 },
      { label: '∂L/∂w1 anal.', value: fmtNum(shownAnalytic.dw1, 4), good: action !== 'keep-bug' },
      { label: '∂L/∂w1 num.', value: fmtNum(trace.gradNumeric.dw1, 4), good: null },
      { label: 'Paso ε', value: eps.toExponential(0), good: epsOk },
    ],
    feedback,
    hint: 'Compara el gradiente analítico con (L(w+ε)−L(w−ε))/(2ε) usando ε pequeño (≤ 1e-3) y corrige el signo en la retropropagación.',
    data: {
      mode: 'backprop',
      gradAnalytic: shownAnalytic,
      gradNumeric: trace.gradNumeric,
      relError: maxRelErr,
      eps,
      action,
    },
  };
}

function evalDeep(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 17);
  const depth = clamp(Math.round(num(state.depth, 10)), 2, 24);
  const init = String(state.init || 'random');
  const norm = String(state.norm || 'none');
  const residual = bool(state.residual, false);
  const activation = cfg.activation || 'tanh';

  const flow = simulateDeepFlow({ depth, init, norm, residual, activation, seed });
  const minDepth = num(cfg.minDepth, 6);
  const needRes = cfg.requireResidual === true ? residual : true;
  const needNorm = cfg.requireNorm ? norm === cfg.requireNorm || (cfg.requireNorm === 'any' && norm !== 'none') : true;
  const passed = flow.status === 'healthy' && depth >= minDepth && needRes && needNorm;

  const firstGrad = flow.gradNorms[0] ?? 0;
  const lastGrad = flow.gradNorms[flow.gradNorms.length - 1] ?? 1;
  const ratio = lastGrad > 1e-12 ? firstGrad / lastGrad : 0;
  const lastStd = flow.layerStds[flow.layerStds.length - 1] ?? 0;

  const statusLabels = {
    healthy: 'Saludable',
    dead: 'Muerta (0)',
    exploding: 'Explosión',
    vanishing: 'Desvanecimiento',
  };

  let score = flow.status === 'healthy' ? 75 : flow.status === 'vanishing' ? 35 : 15;
  if (init === 'he') score += 10;
  if (norm !== 'none') score += 8;
  if (residual) score += 7;
  if (depth < minDepth) score = Math.min(score, 45);
  score = clamp(score, 0, 100);

  let feedback = `Con ${depth} capas, init "${init}", norm "${norm}" y residual=${residual ? 'sí' : 'no'}, el flujo termina en estado ${statusLabels[flow.status] || flow.status} (σ última capa ${fmtNum(lastStd, 3)}, ratio gradiente entrada/salida ${fmtNum(ratio, 3)}).`;
  if (flow.status === 'dead') {
    feedback += ' Inicializar en ceros rompe la simetría y apaga todas las neuronas.';
  } else if (flow.status === 'exploding') {
    feedback += ' Los pesos iniciales sin escalar amplifican la señal exponencialmente; usa init He y normalización.';
  } else if (flow.status === 'vanishing') {
    feedback += ' El gradiente se encoge al cruzar tantas capas; añade atajos residuales o normalización.';
  } else if (depth < minDepth) {
    feedback += ` La red necesita al menos ${minDepth} capas para modelar esta tarea.`;
  }

  return {
    passed,
    score,
    metrics: [
      { label: 'Estado', value: statusLabels[flow.status] || flow.status, good: flow.status === 'healthy' },
      { label: 'σ salida', value: fmtNum(lastStd, 3), good: lastStd >= 0.05 && lastStd <= 15 },
      { label: 'Ratio grad.', value: fmtNum(ratio, 3), good: ratio >= 0.05 && ratio <= 20 },
      { label: 'Profundidad', value: `${depth} capas`, good: depth >= minDepth },
    ],
    feedback,
    hint: 'Evita pesos a cero o aleatorios grandes; combina inicialización He, normalización (Batch/Layer) y conexiones residuales.',
    data: {
      mode: 'deep',
      layerStds: flow.layerStds,
      gradNorms: flow.gradNorms,
      status: flow.status,
      depth,
    },
  };
}

function evalMiniBatch(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 31);
  const batchSize = clamp(Math.round(num(state.batchSize, 1)), 1, 256);
  const total = num(cfg.total, 256);
  const epochs = num(cfg.epochs, 6);

  const res = simulateMiniBatch({ batchSize, total, epochs, seed });
  const finalLoss = res.lossHistory[res.lossHistory.length - 1] ?? 1;
  const maxNoise = num(cfg.maxNoise, 0.12);
  const maxTime = num(cfg.maxTime, 120);
  const maxFinalLoss = num(cfg.maxFinalLoss, 0.30);

  const noiseOk = res.stepNoise <= maxNoise;
  const timeOk = res.timeEstimate <= maxTime;
  const lossOk = finalLoss <= maxFinalLoss;
  const passed = noiseOk && timeOk && lossOk;

  const score = clamp(
    Math.round((noiseOk ? 35 : 10) + (timeOk ? 35 : 10) + (lossOk ? 30 : Math.max(0, 25 - finalLoss * 30))),
    0,
    100
  );

  let feedback = `Lote de tamaño ${batchSize}: ${res.steps} actualizaciones en ${epochs} épocas, ruido por paso σ=${fmtNum(res.stepNoise, 4)}, tiempo ${fmtNum(res.timeEstimate, 1)} ms y pérdida final ${fmtNum(finalLoss, 3)}.`;
  if (batchSize <= 4) {
    feedback += ' Con lote 1 (SGD estocástico puro), cada paso zigzaguea con ruido alto y pierde eficiencia vectorizada.';
  } else if (batchSize >= 128) {
    feedback += ` Con lote ${batchSize}, haces muy pocos pasos (${res.steps}) y la pérdida apenas ha bajado (${fmtNum(finalLoss, 3)}).`;
  } else if (passed) {
    feedback += ' El mini-lote equilibra convergencia rápida en GPU/CPU y gradiente estable.';
  }

  return {
    passed,
    score,
    metrics: [
      { label: 'Lote', value: String(batchSize), good: batchSize >= 8 && batchSize <= 64 },
      { label: 'Ruido paso', value: fmtNum(res.stepNoise, 4), good: noiseOk },
      { label: 'Tiempo est.', value: `${fmtNum(res.timeEstimate, 1)} ms`, good: timeOk },
      { label: 'Pérdida final', value: fmtNum(finalLoss, 3), good: lossOk },
    ],
    feedback,
    hint: 'Un mini-lote intermedio (16 a 64) evita el zigzagueo extremo del lote 1 y da suficientes pasos por época frente al lote completo.',
    data: {
      mode: 'minibatch',
      batchSize,
      lossHistory: res.lossHistory,
      stepNoise: res.stepNoise,
      timeEstimate: res.timeEstimate,
      steps: res.steps,
    },
  };
}

function evalOptimizer(mission, state) {
  const cfg = mission?.config || {};
  const optimizer = String(state.optimizer || 'sgd');
  const lr = clamp(num(state.lr, 0.08), 0.001, 1.0);
  const steps = num(cfg.steps, 60);
  const weightDecay = num(cfg.weightDecay, 0.02);

  const res = runOptimizerRace({ optimizer, lr, steps, weightDecay });
  const maxLoss = num(cfg.maxFinalLoss, 0.05);
  const targetOpt = cfg.targetOptimizer || null;
  const optOk = targetOpt ? optimizer === targetOpt : true;
  const passed = !res.diverged && res.finalLoss <= maxLoss && optOk;

  const score = res.diverged
    ? 5
    : clamp(Math.round((res.finalLoss <= maxLoss ? 75 : Math.max(10, 70 - res.finalLoss * 25)) + (optOk ? 25 : 0)), 0, 100);

  let feedback = `Optimizador ${optimizer.toUpperCase()} con α=${fmtNum(lr, 3)} tras ${steps} pasos: pérdida final ${res.diverged ? 'DIVERGIÓ' : fmtNum(res.finalLoss, 4)}.`;
  if (res.diverged) {
    feedback += ' El paso es demasiado grande para la curvatura estrecha del barranco y los pesos salen disparados.';
  } else if (optimizer === 'sgd' && !passed) {
    feedback += ' SGD simple oscila en el eje empinado (y) y avanza lento por el valle plano (x).';
  } else if (targetOpt && !optOk) {
    feedback += ` Para este ajuste con decaimiento de pesos desacoplado necesitas ${targetOpt.toUpperCase()}.`;
  } else if (!passed) {
    feedback += ' Ajusta la tasa de aprendizaje α o usa momento adaptativo (Adam/AdamW) para cruzar el barranco.';
  }

  return {
    passed,
    score,
    metrics: [
      { label: 'Optimizador', value: optimizer.toUpperCase(), good: optOk && (optimizer !== 'sgd' || passed) },
      { label: 'α (lr)', value: fmtNum(lr, 3), good: !res.diverged },
      { label: 'Pérdida final', value: res.diverged ? '∞' : fmtNum(res.finalLoss, 4), good: !res.diverged && res.finalLoss <= maxLoss },
      { label: 'Estado', value: res.diverged ? 'Divergió' : res.converged ? 'Converge' : 'Lento', good: !res.diverged && res.converged },
    ],
    feedback,
    hint: 'En valles alargados, Adam o AdamW escalan cada eje por separado; regula α para no rebotar ni quedarte corto.',
    data: {
      mode: 'optimizer',
      optimizer,
      lr,
      path: res.path,
      finalLoss: res.finalLoss,
      diverged: res.diverged,
    },
  };
}

function evalLRSchedule(mission, state) {
  const cfg = mission?.config || {};
  const mode = String(state.mode || 'constant');
  const clipNorm = clamp(num(state.clipNorm, 0), 0, 20);
  const baseLr = clamp(num(state.baseLr, 0.08), 0.005, 0.5);
  const spikeStep = num(cfg.spikeStep, 42);
  const totalSteps = num(cfg.totalSteps, 80);

  const res = simulateLRSchedule({
    mode,
    baseLr,
    warmupSteps: num(cfg.warmupSteps, 10),
    totalSteps,
    clipNorm,
    spikeStep,
  });

  const finalLoss = res.losses[res.losses.length - 1] ?? 100;
  const maxLoss = num(cfg.maxFinalLoss, 0.35);
  const maxClip = num(cfg.maxClipNorm, 6);
  const clipOk = clipNorm > 0 && clipNorm <= maxClip;
  const schedOk = cfg.requireWarmupCosine !== false ? mode === 'warmup-cosine' : mode !== 'constant';
  const passed = !res.exploded && finalLoss <= maxLoss && clipOk && schedOk;

  const score = clamp(
    Math.round((!res.exploded ? 30 : 0) + (schedOk ? 30 : 10) + (clipOk ? 20 : 0) + (finalLoss <= maxLoss ? 20 : 0)),
    0,
    100
  );

  let feedback = `Plan "${mode}", α base=${fmtNum(baseLr, 3)}, recorte=${clipNorm > 0 ? fmtNum(clipNorm, 1) : 'sin recorte'}: pérdida final ${fmtNum(finalLoss, 4)}${res.exploded ? ' (¡explosión en lote anómalo!)' : ''}.`;
  if (!clipOk) {
    feedback += clipNorm === 0
      ? ` En el paso ${spikeStep} entra un gradiente anómalo gigante; activa el recorte de norma (gradient clipping ≤ ${maxClip}).`
      : ` El límite de recorte (${fmtNum(clipNorm, 1)}) es demasiado permisivo ante picos.`;
  } else if (!schedOk) {
    feedback += ' Hoy el estándar en Transformers es calentamiento inicial (warmup) + bajada en coseno para afinar el mínimo.';
  } else if (!passed) {
    feedback += ' Ajusta α base para que converja sin perder estabilidad.';
  }

  return {
    passed,
    score,
    metrics: [
      { label: 'Plan α', value: mode, good: schedOk },
      { label: 'Clip norma', value: clipNorm > 0 ? fmtNum(clipNorm, 1) : 'Off', good: clipOk },
      { label: 'Pérdida final', value: fmtNum(finalLoss, 3), good: finalLoss <= maxLoss },
      { label: 'Explosión', value: res.exploded ? 'Sí' : 'No', good: !res.exploded },
    ],
    feedback,
    hint: 'Activa warmup + bajada en coseno (práctica estándar actual) y recorte de gradiente (1–4) para absorber picos anómalos.',
    data: {
      mode: 'lrschedule',
      lrs: res.lrs,
      losses: res.losses,
      gradNorms: res.gradNorms,
      spikeStep,
      exploded: res.exploded,
    },
  };
}

function evalRegularize(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 55);
  const dropout = clamp(num(state.dropout, 0), 0, 0.7);
  const l2 = clamp(num(state.l2, 0), 0, 0.1);
  const earlyStop = bool(state.earlyStop, false);
  const augment = bool(state.augment, false);

  const pts = makeMoons2D(seed, cfg.n ?? 120, cfg.noise ?? 0.19).points;
  const res = trainMLP2D(pts, {
    hidden: cfg.hidden ?? 14,
    layers: cfg.layers ?? 2,
    activation: 'relu',
    lr: cfg.lr ?? 0.11,
    epochs: cfg.epochs ?? 120,
    dropout,
    l2,
    earlyStop,
    augment,
    seed,
  });

  const gap = res.trainAcc - res.valAcc;
  const minValAcc = num(cfg.minValAcc, 0.80);
  const maxGap = num(cfg.maxGap, 0.12);
  const hasReg = dropout > 0 || l2 > 0 || earlyStop || augment;
  const passed = res.valAcc >= minValAcc && gap <= maxGap && hasReg;

  const score = clamp(
    Math.round(res.valAcc * 70 + (gap <= maxGap ? 20 : Math.max(0, 20 - (gap - maxGap) * 100)) + (hasReg ? 10 : 0)),
    0,
    100
  );

  let feedback = `Train ${fmtNum(res.trainAcc * 100, 1)}% vs Val ${fmtNum(res.valAcc * 100, 1)}% (brecha ${fmtNum(gap * 100, 1)} pp, parada en época ${res.stoppedEpoch}).`;
  if (res.trainAcc < res.valAcc && dropout > 0) {
    feedback += ' Nota: que train quede algo por debajo de validación puede pasar con dropout activo durante entrenamiento, aunque en producción conviene revisar siempre que el test no sea fácil ni tenga fugas.';
  } else if (!hasReg) {
    feedback += ' Sin ninguna regularización (dropout, L2, parada temprana o aumento de datos), la red memoriza el ruido.';
  } else if (!passed) {
    feedback += ' Ajusta el equilibrio: demasiado dropout/L2 causa subajuste y ninguno deja sobreajuste.';
  }

  return {
    passed,
    score,
    metrics: [
      { label: 'Acierto val', value: `${fmtNum(res.valAcc * 100, 1)}%`, good: res.valAcc >= minValAcc },
      { label: 'Acierto train', value: `${fmtNum(res.trainAcc * 100, 1)}%`, good: null },
      { label: 'Brecha', value: `${fmtNum(gap * 100, 1)} pp`, good: gap <= maxGap },
      { label: 'Época fin', value: String(res.stoppedEpoch), good: earlyStop ? true : null },
    ],
    feedback,
    hint: 'Combina algo de dropout (0.15–0.3) o L2 suave con parada temprana y/o aumento de datos para cerrar la brecha sin hundir la validación.',
    data: {
      mode: 'regularize',
      points: pts,
      predictProb: res.predictProb,
      lossHistory: res.lossHistory,
      valLossHistory: res.valLossHistory,
      stoppedEpoch: res.stoppedEpoch,
    },
  };
}

const MISMATCH_SCENARIOS = {
  bias: {
    errors: { human: 1.0, train: 12.4, trainDev: 12.8, dev: 13.2 },
    expectedDiag: 'bias',
    expectedAction: 'bigger-model',
  },
  variance: {
    errors: { human: 1.0, train: 1.4, trainDev: 11.2, dev: 11.6 },
    expectedDiag: 'variance',
    expectedAction: 'regularize',
  },
  mismatch: {
    errors: { human: 1.0, train: 1.4, trainDev: 1.9, dev: 11.8 },
    expectedDiag: 'mismatch',
    expectedAction: 'match-dev-data',
  },
  'label-noise': {
    errors: { human: 8.5, train: 8.8, trainDev: 9.0, dev: 9.2 },
    expectedDiag: 'label-noise',
    expectedAction: 'clean-labels',
  },
};

function evalMismatch(mission, state) {
  const cfg = mission?.config || {};
  const scenKey = cfg.scenario || 'mismatch';
  const scen = MISMATCH_SCENARIOS[scenKey] || MISMATCH_SCENARIOS.mismatch;
  const errs = { ...scen.errors, ...(cfg.errors || {}) };

  const avoidableBias = Math.max(0, errs.train - errs.human);
  const variance = Math.max(0, errs.trainDev - errs.train);
  const mismatch = Math.max(0, errs.dev - errs.trainDev);

  const diagnosis = String(state.diagnosis || 'bias');
  const action = String(state.action || 'bigger-model');
  const expectedDiag = cfg.expectedDiag || scen.expectedDiag;
  const expectedAction = cfg.expectedAction || scen.expectedAction;

  const diagOk = diagnosis === expectedDiag;
  const actionOk = action === expectedAction;
  const passed = diagOk && actionOk;
  const score = (diagOk ? 50 : 10) + (actionOk ? 50 : 10) - (passed ? 0 : 10);

  const feedback = `Errores observados — Humano: ${errs.human}%, Train: ${errs.train}%, Train-Dev: ${errs.trainDev}%, Dev: ${errs.dev}%. Descomposición: sesgo evitable ${fmtNum(avoidableBias, 1)} pp, varianza ${fmtNum(variance, 1)} pp, desajuste de dominio (mismatch) ${fmtNum(mismatch, 1)} pp. ${passed ? 'Diagnóstico y remedio exactos.' : 'Revisa qué salto entre conjuntos concentra el mayor error.'}`;

  return {
    passed,
    score: clamp(score, 0, 100),
    metrics: [
      { label: 'Sesgo evit.', value: `${fmtNum(avoidableBias, 1)} pp`, good: avoidableBias < 3 },
      { label: 'Varianza', value: `${fmtNum(variance, 1)} pp`, good: variance < 3 },
      { label: 'Mismatch', value: `${fmtNum(mismatch, 1)} pp`, good: mismatch < 3 },
      { label: 'Diagnóstico', value: diagnosis, good: diagOk },
    ],
    feedback,
    hint: 'Compara Train-Dev (misma distribución que Train) contra Dev: si el salto está entre Train-Dev y Dev, el problema es cambio de dominio (mismatch).',
    data: {
      mode: 'mismatch',
      errs,
      avoidableBias,
      variance,
      mismatch,
    },
  };
}

function evalTransfer(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 71);
  const rng = mulberry32(seed);
  const jitter = randNorm(rng, 0, 0.008);

  const strategy = String(state.strategy || 'from-scratch');
  const dataSize = cfg.dataSize || 'small'; // 'small' | 'large'
  const domainShift = cfg.domainShift || 'close'; // 'close' | 'far'

  const table = {
    small: {
      close: {
        'from-scratch': { valAcc: 0.61 + jitter, trainAcc: 0.96, trainablePct: 100, best: false },
        'freeze-base': { valAcc: 0.91 + jitter, trainAcc: 0.93, trainablePct: 4, best: true },
        'full-finetune': { valAcc: 0.78 + jitter, trainAcc: 0.99, trainablePct: 100, best: false },
      },
      far: {
        'from-scratch': { valAcc: 0.58 + jitter, trainAcc: 0.95, trainablePct: 100, best: false },
        'freeze-base': { valAcc: 0.84 + jitter, trainAcc: 0.88, trainablePct: 8, best: true },
        'full-finetune': { valAcc: 0.74 + jitter, trainAcc: 0.98, trainablePct: 100, best: false },
      },
    },
    large: {
      close: {
        'from-scratch': { valAcc: 0.86 + jitter, trainAcc: 0.91, trainablePct: 100, best: false },
        'freeze-base': { valAcc: 0.88 + jitter, trainAcc: 0.89, trainablePct: 4, best: false },
        'full-finetune': { valAcc: 0.95 + jitter, trainAcc: 0.97, trainablePct: 100, best: true },
      },
      far: {
        'from-scratch': { valAcc: 0.85 + jitter, trainAcc: 0.90, trainablePct: 100, best: false },
        'freeze-base': { valAcc: 0.79 + jitter, trainAcc: 0.81, trainablePct: 8, best: false },
        'full-finetune': { valAcc: 0.93 + jitter, trainAcc: 0.96, trainablePct: 100, best: true },
      },
    },
  };

  const rows = (table[dataSize] || table.small)[domainShift] || table.small.close;
  const cur = rows[strategy] || rows['from-scratch'];
  const expected = cfg.expectedStrategy || Object.keys(rows).find(k => rows[k].best) || 'freeze-base';
  const passed = strategy === expected;

  const feedback = `Dataset ${dataSize === 'small' ? 'pequeño (~150 fotos)' : 'grande (~80.000 fotos)'} y dominio ${domainShift === 'close' ? 'cercano' : 'distinto'}: con "${strategy}" entrenas el ${cur.trainablePct}% de los pesos y logras ${fmtNum(cur.valAcc * 100, 1)}% en validación (${fmtNum(cur.trainAcc * 100, 1)}% train).`;

  return {
    passed,
    score: passed ? 100 : clamp(Math.round(cur.valAcc * 65), 15, 70),
    metrics: [
      { label: 'Acierto val', value: `${fmtNum(cur.valAcc * 100, 1)}%`, good: passed },
      { label: 'Acierto train', value: `${fmtNum(cur.trainAcc * 100, 1)}%`, good: null },
      { label: 'Pesos entren.', value: `${cur.trainablePct}%`, good: null },
      { label: 'Estrategia', value: strategy, good: passed },
    ],
    feedback,
    hint: dataSize === 'small'
      ? 'Con pocos datos, descongelar toda la red sobreajusta millones de pesos; congela el tronco preentrenado y entrena solo la cabeza.'
      : 'Con muchos datos, ajustar todo el modelo (fine-tuning completo) adapta los filtros al nuevo dominio sin memorizar.',
    data: { mode: 'transfer', rows, strategy, dataSize, domainShift },
  };
}

function evalMultitask(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 83);
  const rng = mulberry32(seed);
  const noise = randNorm(rng, 0, 0.005);

  const sharedBackbone = bool(state.sharedBackbone, false);
  const balanceLoss = bool(state.balanceLoss, false);

  let taskA = 0.87 + noise;
  let taskB = 0.85 + noise;
  let taskC = 0.62 + noise; // tarea rara
  let latencyMs = 68;

  if (sharedBackbone && !balanceLoss) {
    taskA = 0.90 + noise;
    taskB = 0.88 + noise;
    taskC = 0.56 + noise; // dominada por las tareas frecuentes
    latencyMs = 26;
  } else if (!sharedBackbone && balanceLoss) {
    taskA = 0.87 + noise;
    taskB = 0.86 + noise;
    taskC = 0.72 + noise;
    latencyMs = 68;
  } else if (sharedBackbone && balanceLoss) {
    taskA = 0.91 + noise;
    taskB = 0.90 + noise;
    taskC = 0.88 + noise;
    latencyMs = 26;
  }

  const avgAcc = (taskA + taskB + taskC) / 3;
  const passed = sharedBackbone && balanceLoss;
  const score = clamp(Math.round((sharedBackbone ? 40 : 10) + (balanceLoss ? 40 : 10) + (passed ? 20 : 0)), 0, 100);

  const feedback = `Latencia ${latencyMs} ms; acierto por tarea — Barcos ${fmtNum(taskA * 100, 1)}%, Boyas ${fmtNum(taskB * 100, 1)}%, Vertidos (rara) ${fmtNum(taskC * 100, 1)}%. ${passed ? 'El tronco compartido reduce cómputo a menos de la mitad y el equilibrado de pérdidas protege la tarea rara.' : !sharedBackbone ? 'Tres redes independientes triplican el cómputo en el dron.' : 'Sin equilibrar las pérdidas, las tareas frecuentes aplastan el gradiente de la tarea rara.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Tarea rara', value: `${fmtNum(taskC * 100, 1)}%`, good: taskC >= 0.82 },
      { label: 'Media 3 tareas', value: `${fmtNum(avgAcc * 100, 1)}%`, good: avgAcc >= 0.86 },
      { label: 'Latencia', value: `${latencyMs} ms`, good: latencyMs <= 35 },
    ],
    feedback,
    hint: 'Comparte el tronco visual para ahorrar tiempo/memoria y equilibra los pesos de cada pérdida para no olvidar la clase rara.',
    data: { mode: 'multitask', taskA, taskB, taskC, latencyMs },
  };
}

function evalEndToEnd(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 91);
  const rng = mulberry32(seed);
  const jit = randNorm(rng, 0, 0.005);

  const architecture = String(state.architecture || 'end-to-end');
  const dataSize = cfg.dataSize || 'small'; // 'small' | 'large'
  const expected = cfg.expectedArch || (dataSize === 'small' ? 'pipeline' : 'end-to-end');

  const scores = dataSize === 'small'
    ? {
        pipeline: { valAcc: 0.90 + jit, interpretability: 92, dataReq: '1.5k' },
        'end-to-end': { valAcc: 0.67 + jit, interpretability: 28, dataReq: '150k' },
      }
    : {
        pipeline: { valAcc: 0.88 + jit, interpretability: 90, dataReq: '1.5k' },
        'end-to-end': { valAcc: 0.95 + jit, interpretability: 35, dataReq: '150k' },
      };

  const cur = scores[architecture] || scores['end-to-end'];
  const passed = architecture === expected;

  const feedback = `Con dataset ${dataSize === 'small' ? 'escaso (1.800 ejemplos)' : 'masivo (250.000 ejemplos)'}, "${architecture}" obtiene ${fmtNum(cur.valAcc * 100, 1)}% en validación (interpretabilidad ${cur.interpretability}/100). ${passed ? 'Elección óptima para este volumen de datos.' : dataSize === 'small' ? 'Un extremo a extremo puro necesita muchísimos datos; dividir en etapas con módulos intermedios aprovecha conocimiento previo.' : 'Con datos masivos, el pipeline manual introduce cuellos de botella frente al aprendizaje directo de extremo a extremo.'}`;

  return {
    passed,
    score: passed ? 100 : 40,
    metrics: [
      { label: 'Acierto val', value: `${fmtNum(cur.valAcc * 100, 1)}%`, good: passed },
      { label: 'Datos típicos', value: cur.dataReq, good: null },
      { label: 'Arquitectura', value: architecture, good: passed },
    ],
    feedback,
    hint: dataSize === 'small'
      ? 'Con pocos datos etiquetados, una tubería por etapas (detectar → alinear → clasificar) rinde mucho mejor que end-to-end.'
      : 'Cuando sobran los datos etiquetados, end-to-end optimiza todo el sistema directo hacia la meta final.',
    data: { mode: 'endtoend', scores, architecture, dataSize },
  };
}

function evaluate(mission, state) {
  const mode = getMode(mission);
  const st = { ...getDefaults(mission), ...(state || {}) };
  switch (mode) {
    case 'mlp': return evalMLP(mission, st);
    case 'backprop': return evalBackprop(mission, st);
    case 'deep': return evalDeep(mission, st);
    case 'minibatch': return evalMiniBatch(mission, st);
    case 'optimizer': return evalOptimizer(mission, st);
    case 'lrschedule': return evalLRSchedule(mission, st);
    case 'regularize': return evalRegularize(mission, st);
    case 'mismatch': return evalMismatch(mission, st);
    case 'transfer': return evalTransfer(mission, st);
    case 'multitask': return evalMultitask(mission, st);
    case 'endtoend': return evalEndToEnd(mission, st);
    default: return evalMLP(mission, st);
  }
}

function bindSlider(container, id, field, onChange, decimals = 0) {
  const el = container.querySelector(`#${id}`);
  const valEl = container.querySelector(`#${id}-val`);
  if (!el) return;
  el.addEventListener('input', () => {
    if (valEl) valEl.textContent = decimals > 0 ? Number(el.value).toFixed(decimals) : el.value;
  });
  el.addEventListener('change', () => {
    onChange({ [field]: Number(el.value) });
  });
}

function bindChoiceButtons(container, selector, field, onChange) {
  container.querySelectorAll(selector).forEach(btn => {
    btn.addEventListener('click', () => {
      onChange({ [field]: btn.dataset.val });
    });
  });
}

function render(container, mission, state, evalResult, onChange) {
  const mode = getMode(mission);
  const st = { ...getDefaults(mission), ...(state || {}) };
  const data = evalResult?.data || {};
  let controlsHTML = '';
  let chartHTML = '';

  if (mode === 'mlp') {
    const acts = [
      ['linear', 'Lineal (sin curva)'],
      ['relu', 'ReLU'],
      ['tanh', 'Tanh'],
      ['sigmoid', 'Sigmoide'],
      ['gelu', 'GELU'],
    ];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Neuronas por capa oculta</span><span class="control-value" id="nf-hidden-val">${st.hidden}</span></div>
          <div class="slider-row"><input id="nf-hidden" type="range" min="2" max="20" step="1" value="${st.hidden}" aria-label="Neuronas por capa oculta"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Capas ocultas</span><span class="control-value" id="nf-layers-val">${st.layers}</span></div>
          <div class="slider-row"><input id="nf-layers" type="range" min="1" max="4" step="1" value="${st.layers}" aria-label="Capas ocultas"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Función de activación</span></div>
        <div class="choice-grid">
          ${acts.map(([v, lbl]) => `<button type="button" class="choice-btn nf-act ${st.activation === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    const lossSvg = renderLineChartSVG({
      series: [
        { name: 'Train', values: data.lossHistory || [], color: 'var(--bi)' },
        { name: 'Validación', values: data.valLossHistory || [], color: 'var(--ml)', dashed: true },
      ],
      yLabel: 'Pérdida BCE',
    });
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">
          <canvas id="nf-mlp-canvas" width="360" height="240"></canvas>
          <div class="chart-legend"><span class="muted">Frontera aprendida en 2D</span></div>
        </div>
        <div class="chart-frame">${lossSvg}</div>
      </div>
    `;
  } else if (mode === 'backprop') {
    const epsLog = Math.round(Math.log10(clamp(num(st.eps, 0.01), 1e-6, 0.1)));
    const opts = [
      ['keep-bug', 'Mantener signo actual', '∂L/∂w1 con signo invertido'],
      ['check-grad', 'Ejecutar gradient check', 'Compara analítico vs diferencia finita'],
      ['fix-sign', 'Corregir signo en cadena', 'Alinea regla de la cadena con ∂L/∂w'],
    ];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Paso ε (10^k)</span><span class="control-value" id="nf-eps-val">1e${epsLog}</span></div>
          <div class="slider-row"><input id="nf-eps" type="range" min="-6" max="-1" step="1" value="${epsLog}" aria-label="Exponente de epsilon"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Intervención sobre retropropagación</span></div>
        <div class="choice-grid">
          ${opts.map(([v, title, sub]) => `
            <button type="button" class="choice-btn nf-bp ${st.action === v ? 'active' : ''}" data-val="${v}">
              <span>${escapeHTML(title)}</span>
              <span class="muted">${escapeHTML(sub)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    const ga = data.gradAnalytic || {};
    const gn = data.gradNumeric || {};
    const barItems = [
      { label: 'dw1 anal.', value: ga.dw1 ?? 0, color: 'var(--ml)' },
      { label: 'dw1 num.', value: gn.dw1 ?? 0, color: 'var(--bi)' },
      { label: 'db1 anal.', value: ga.db1 ?? 0, color: 'var(--ml)' },
      { label: 'db1 num.', value: gn.db1 ?? 0, color: 'var(--bi)' },
      { label: 'dw2 anal.', value: ga.dw2 ?? 0, color: 'var(--ml)' },
      { label: 'dw2 num.', value: gn.dw2 ?? 0, color: 'var(--bi)' },
    ];
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({ items: barItems, height: 220 })}</div>`;
  } else if (mode === 'deep') {
    const inits = [['zeros', 'Ceros (0)'], ['random', 'Aleatorio alto (σ=1.2)'], ['he', 'He / Xavier escalado']];
    const norms = [['none', 'Sin norm'], ['batch', 'BatchNorm'], ['layer', 'LayerNorm']];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Profundidad (capas)</span><span class="control-value" id="nf-depth-val">${st.depth}</span></div>
          <div class="slider-row"><input id="nf-depth" type="range" min="4" max="20" step="1" value="${st.depth}" aria-label="Profundidad"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Atajos residuales (ResNet)</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.residual ? 'btn-primary' : 'btn-secondary'}" id="nf-res-toggle">${st.residual ? 'Activados (+x)' : 'Desactivados'}</button>
          </div>
        </div>
      </div>
      <div class="split-2">
        <div class="control-group">
          <div class="control-label"><span>Inicialización</span></div>
          <div class="choice-grid">
            ${inits.map(([v, lbl]) => `<button type="button" class="choice-btn nf-init ${st.init === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Normalización</span></div>
          <div class="choice-grid">
            ${norms.map(([v, lbl]) => `<button type="button" class="choice-btn nf-norm ${st.norm === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
    const labels = (data.layerStds || []).map((_, i) => `C${i + 1}`);
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">${renderLineChartSVG({ series: [{ name: 'σ activación', values: data.layerStds || [], color: 'var(--bi)' }], labels, yLabel: 'Desv. típica' })}</div>
        <div class="chart-frame">${renderLineChartSVG({ series: [{ name: 'Norma gradiente', values: data.gradNorms || [], color: 'var(--ia)' }], labels, yLabel: '||∇||' })}</div>
      </div>
    `;
  } else if (mode === 'minibatch') {
    const sizes = [1, 8, 32, 256];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Tamaño de mini-lote</span><span class="control-value" id="nf-bs-val">${st.batchSize}</span></div>
          <div class="slider-row"><input id="nf-bs" type="range" min="1" max="256" step="1" value="${st.batchSize}" aria-label="Tamaño de lote"></div>
          <div class="toggle-group">
            ${sizes.map(s => `<button type="button" class="btn btn-sm nf-bs-preset ${Number(st.batchSize) === s ? 'btn-primary' : 'btn-secondary'}" data-val="${s}">Lote ${s}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderLineChartSVG({
      series: [{ name: `Pérdida por paso (lote=${st.batchSize})`, values: data.lossHistory || [], color: 'var(--ml)' }],
      yLabel: 'Pérdida',
    })}</div>`;
  } else if (mode === 'optimizer') {
    const opts = [
      ['sgd', 'SGD'],
      ['momentum', 'Momentum'],
      ['rmsprop', 'RMSprop'],
      ['adam', 'Adam'],
      ['adamw', 'AdamW'],
    ];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Tasa de aprendizaje α</span><span class="control-value" id="nf-lr-val">${fmtNum(st.lr, 3)}</span></div>
          <div class="slider-row"><input id="nf-lr" type="range" min="0.005" max="0.35" step="0.005" value="${st.lr}" aria-label="Tasa de aprendizaje"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Optimizador</span></div>
        <div class="choice-grid">
          ${opts.map(([v, lbl]) => `<button type="button" class="choice-btn nf-opt ${st.optimizer === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    const pathPts = (data.path || []).map((p, idx) => ({
      x: p.x,
      y: p.y,
      color: idx === 0 ? 'var(--brass)' : idx === (data.path.length - 1) ? 'var(--ok)' : 'var(--bi)',
      r: idx === (data.path.length - 1) ? 5.5 : 3.2,
    }));
    const losses = (data.path || []).map(p => Math.min(50, p.loss));
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">${renderScatterLineSVG({ points: pathPts, xDomain: [-5, 5], yDomain: [-2.5, 2.5], xLabel: 'Eje plano (w1)', yLabel: 'Eje estrecho (w2)' })}</div>
        <div class="chart-frame">${renderLineChartSVG({ series: [{ name: 'Pérdida en barranco', values: losses, color: 'var(--ml)' }], yLabel: 'J(w)' })}</div>
      </div>
    `;
  } else if (mode === 'lrschedule') {
    const modes = [
      ['constant', 'Constante', 'α fija todo el entrenamiento'],
      ['decay', 'Decaimiento', 'Baja exponencial desde el inicio'],
      ['warmup-cosine', 'Warmup + Coseno', 'Sube suave y desciende en coseno'],
    ];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>α base</span><span class="control-value" id="nf-blr-val">${fmtNum(st.baseLr, 3)}</span></div>
          <div class="slider-row"><input id="nf-blr" type="range" min="0.01" max="0.25" step="0.01" value="${st.baseLr}" aria-label="Alpha base"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Recorte de gradiente (clip)</span><span class="control-value" id="nf-clip-val">${fmtNum(st.clipNorm, 1)}</span></div>
          <div class="slider-row"><input id="nf-clip" type="range" min="0" max="10" step="0.5" value="${st.clipNorm}" aria-label="Recorte de gradiente"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Planificación de α</span></div>
        <div class="choice-grid">
          ${modes.map(([v, t, s]) => `<button type="button" class="choice-btn nf-lrm ${st.mode === v ? 'active' : ''}" data-val="${v}"><span>${escapeHTML(t)}</span><span class="muted">${escapeHTML(s)}</span></button>`).join('')}
        </div>
      </div>
    `;
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">${renderLineChartSVG({
          series: [{ name: 'Pérdida (pico en paso 42)', values: data.losses || [], color: 'var(--ml)' }],
          markers: [{ index: data.spikeStep ?? 42, label: 'Pico', color: 'var(--bad)' }],
          yLabel: 'Pérdida',
        })}</div>
        <div class="chart-frame">${renderLineChartSVG({
          series: [{ name: 'Tasa α(t)', values: data.lrs || [], color: 'var(--bi)' }],
          yLabel: 'α',
        })}</div>
      </div>
    `;
  } else if (mode === 'regularize') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Dropout</span><span class="control-value" id="nf-drop-val">${fmtNum(st.dropout, 2)}</span></div>
          <div class="slider-row"><input id="nf-drop" type="range" min="0" max="0.6" step="0.05" value="${st.dropout}" aria-label="Dropout"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Penalización L2</span><span class="control-value" id="nf-l2-val">${fmtNum(st.l2, 3)}</span></div>
          <div class="slider-row"><input id="nf-l2" type="range" min="0" max="0.05" step="0.005" value="${st.l2}" aria-label="Regularización L2"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Técnicas extra</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.earlyStop ? 'btn-primary' : 'btn-secondary'}" id="nf-early">${st.earlyStop ? 'Parada temprana: Sí' : 'Parada temprana: No'}</button>
            <button type="button" class="btn btn-sm ${st.augment ? 'btn-primary' : 'btn-secondary'}" id="nf-aug">${st.augment ? 'Aumento datos: Sí' : 'Aumento datos: No'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame"><canvas id="nf-reg-canvas" width="360" height="240"></canvas></div>
        <div class="chart-frame">${renderLineChartSVG({
          series: [
            { name: 'Train', values: data.lossHistory || [], color: 'var(--bi)' },
            { name: 'Val', values: data.valLossHistory || [], color: 'var(--ml)', dashed: true },
          ],
          yLabel: 'Pérdida',
        })}</div>
      </div>
    `;
  } else if (mode === 'mismatch') {
    const diags = [
      ['bias', 'Sesgo alto (subajuste)'],
      ['variance', 'Varianza alta (sobreajuste)'],
      ['mismatch', 'Desajuste de dominio (mismatch)'],
      ['label-noise', 'Ruido en etiquetas / suelo humano'],
    ];
    const actions = [
      ['bigger-model', 'Red más capaz / entrenar más'],
      ['regularize', 'Regularizar o más datos de train'],
      ['match-dev-data', 'Sintetizar / captar datos del dominio Dev'],
      ['clean-labels', 'Depurar etiquetas ruidosas'],
    ];
    controlsHTML = `
      <div class="split-2">
        <div class="control-group">
          <div class="control-label"><span>1. ¿Dónde está el fallo principal?</span></div>
          <div class="choice-grid">
            ${diags.map(([v, lbl]) => `<button type="button" class="choice-btn nf-mm-diag ${st.diagnosis === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>2. Acción correctora</span></div>
          <div class="choice-grid">
            ${actions.map(([v, lbl]) => `<button type="button" class="choice-btn nf-mm-act ${st.action === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
    const e = data.errs || {};
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Humano', value: e.human ?? 0, color: 'var(--ok)' },
        { label: 'Train', value: e.train ?? 0, color: 'var(--bi)' },
        { label: 'Train-Dev', value: e.trainDev ?? 0, color: 'var(--brass)' },
        { label: 'Dev real', value: e.dev ?? 0, color: 'var(--ml)' },
      ],
      unit: '%',
    })}</div>`;
  } else if (mode === 'transfer') {
    const strats = [
      ['from-scratch', 'Desde cero', 'Pesos aleatorios, entrena todo'],
      ['freeze-base', 'Congelar tronco', 'Mantiene filtros preentrenados y ajusta cabeza'],
      ['full-finetune', 'Fine-tuning total', 'Descongela toda la red con α bajo'],
    ];
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Estrategia de aprendizaje por transferencia</span></div>
        <div class="choice-grid">
          ${strats.map(([v, t, s]) => `<button type="button" class="choice-btn nf-tr ${st.strategy === v ? 'active' : ''}" data-val="${v}"><span>${escapeHTML(t)}</span><span class="muted">${escapeHTML(s)}</span></button>`).join('')}
        </div>
      </div>
    `;
    const rows = data.rows || {};
    const cur = rows[st.strategy] || {};
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Train', value: (cur.trainAcc ?? 0) * 100, color: 'var(--bi)' },
        { label: 'Validación', value: (cur.valAcc ?? 0) * 100, color: 'var(--ok)', highlight: true },
        { label: '% Pesos entr.', value: cur.trainablePct ?? 0, color: 'var(--brass)' },
      ],
      unit: '%',
      yMax: 105,
    })}</div>`;
  } else if (mode === 'multitask') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Arquitectura compartida</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.sharedBackbone ? 'btn-primary' : 'btn-secondary'}" id="nf-mt-shared">${st.sharedBackbone ? 'Tronco compartido: Sí' : '3 redes separadas'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Balanceo de pérdidas</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.balanceLoss ? 'btn-primary' : 'btn-secondary'}" id="nf-mt-bal">${st.balanceLoss ? 'Pérdidas equilibradas: Sí' : 'Sin equilibrar'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Barcos', value: (data.taskA ?? 0) * 100, color: 'var(--bi)' },
        { label: 'Boyas', value: (data.taskB ?? 0) * 100, color: 'var(--bi)' },
        { label: 'Vertidos (rara)', value: (data.taskC ?? 0) * 100, color: 'var(--ia)', highlight: true },
      ],
      unit: '%',
      yMax: 105,
    })}</div>`;
  } else if (mode === 'endtoend') {
    const opts = [
      ['pipeline', 'Tubería por etapas (modular)', 'Detecta piezas por separado con pasos intermedios'],
      ['end-to-end', 'Extremo a extremo (directo)', 'De entrada cruda a salida final en una sola red'],
    ];
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Diseño del sistema (datos: ${data.dataSize === 'large' ? 'masivos' : 'escasos'})</span></div>
        <div class="choice-grid">
          ${opts.map(([v, t, s]) => `<button type="button" class="choice-btn nf-e2e ${st.architecture === v ? 'active' : ''}" data-val="${v}"><span>${escapeHTML(t)}</span><span class="muted">${escapeHTML(s)}</span></button>`).join('')}
        </div>
      </div>
    `;
    const sc = data.scores || {};
    const cur = sc[st.architecture] || {};
    chartHTML = `<div class="chart-frame">${renderDataTableHTML([
      { Enfoque: 'Tubería por etapas', 'Acierto val': `${fmtNum((sc.pipeline?.valAcc ?? 0) * 100, 1)}%`, Interpretabilidad: `${sc.pipeline?.interpretability ?? 0}/100` },
      { Enfoque: 'Extremo a extremo', 'Acierto val': `${fmtNum((sc['end-to-end']?.valAcc ?? 0) * 100, 1)}%`, Interpretabilidad: `${sc['end-to-end']?.interpretability ?? 0}/100` },
    ])}</div>`;
    void cur;
  }

  container.innerHTML = `${controlsHTML}${chartHTML}`;

  // Listeners
  if (mode === 'mlp') {
    bindSlider(container, 'nf-hidden', 'hidden', onChange);
    bindSlider(container, 'nf-layers', 'layers', onChange);
    bindChoiceButtons(container, '.nf-act', 'activation', onChange);
    const canvas = container.querySelector('#nf-mlp-canvas');
    if (canvas && typeof data.predictProb === 'function') {
      const r = Array.isArray(data.range) ? data.range : [-2.6, 2.6];
      renderDecisionGridCanvas(canvas, {
        points: data.points || [],
        predictFn: data.predictProb,
        xRange: r,
        yRange: r,
      });
    }
  } else if (mode === 'backprop') {
    const epsEl = container.querySelector('#nf-eps');
    const valEl = container.querySelector('#nf-eps-val');
    epsEl?.addEventListener('input', () => { if (valEl) valEl.textContent = `1e${epsEl.value}`; });
    epsEl?.addEventListener('change', () => onChange({ eps: Math.pow(10, Number(epsEl.value)) }));
    bindChoiceButtons(container, '.nf-bp', 'action', onChange);
  } else if (mode === 'deep') {
    bindSlider(container, 'nf-depth', 'depth', onChange);
    bindChoiceButtons(container, '.nf-init', 'init', onChange);
    bindChoiceButtons(container, '.nf-norm', 'norm', onChange);
    container.querySelector('#nf-res-toggle')?.addEventListener('click', () => onChange({ residual: !st.residual }));
  } else if (mode === 'minibatch') {
    bindSlider(container, 'nf-bs', 'batchSize', onChange);
    container.querySelectorAll('.nf-bs-preset').forEach(b => b.addEventListener('click', () => onChange({ batchSize: Number(b.dataset.val) })));
  } else if (mode === 'optimizer') {
    bindSlider(container, 'nf-lr', 'lr', onChange, 3);
    bindChoiceButtons(container, '.nf-opt', 'optimizer', onChange);
  } else if (mode === 'lrschedule') {
    bindSlider(container, 'nf-blr', 'baseLr', onChange, 3);
    bindSlider(container, 'nf-clip', 'clipNorm', onChange, 1);
    bindChoiceButtons(container, '.nf-lrm', 'mode', onChange);
  } else if (mode === 'regularize') {
    bindSlider(container, 'nf-drop', 'dropout', onChange, 2);
    bindSlider(container, 'nf-l2', 'l2', onChange, 3);
    container.querySelector('#nf-early')?.addEventListener('click', () => onChange({ earlyStop: !st.earlyStop }));
    container.querySelector('#nf-aug')?.addEventListener('click', () => onChange({ augment: !st.augment }));
    const canvas = container.querySelector('#nf-reg-canvas');
    if (canvas && typeof data.predictProb === 'function') {
      renderDecisionGridCanvas(canvas, {
        points: data.points || [],
        predictFn: data.predictProb,
        xRange: [-1.8, 2.6],
        yRange: [-1.4, 1.6],
      });
    }
  } else if (mode === 'mismatch') {
    bindChoiceButtons(container, '.nf-mm-diag', 'diagnosis', onChange);
    bindChoiceButtons(container, '.nf-mm-act', 'action', onChange);
  } else if (mode === 'transfer') {
    bindChoiceButtons(container, '.nf-tr', 'strategy', onChange);
  } else if (mode === 'multitask') {
    container.querySelector('#nf-mt-shared')?.addEventListener('click', () => onChange({ sharedBackbone: !st.sharedBackbone }));
    container.querySelector('#nf-mt-bal')?.addEventListener('click', () => onChange({ balanceLoss: !st.balanceLoss }));
  } else if (mode === 'endtoend') {
    bindChoiceButtons(container, '.nf-e2e', 'architecture', onChange);
  }
}

export default {
  id: 'neural-forge',
  label: 'Forja Neural',
  getDefaults,
  evaluate,
  render,
};
