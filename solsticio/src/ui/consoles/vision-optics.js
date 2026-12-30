// Consola 8: Óptica de Drones — Convolución, tamaños/MobileNet, NMS, YOLO, U-Net, Siamesa y Estilo
import {
  conv2D,
  calcConvOutputAndParams,
  computeIoU,
  runNMS,
  computeSegmentationIoU,
  tripletLossEval,
  styleTransferSim,
} from '../../engine/math-ia.js';
import { mulberry32, randNorm } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
  renderBarChartSVG,
  renderPixelGridSVG,
  renderBoxesSVG,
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
  conv: { kernel: 'identity' },
  sizes: { padding: 0, stride: 2, pool: 1 },
  light: { conv1x1: false, separable: false },
  nms: { iouThreshold: 0.9, scoreThreshold: 0.1, useNMS: false },
  grid: { detector: 'sliding', anchorBoxes: false },
  segment: { arch: 'bbox', threshold: 0.3 },
  siamese: { margin: 0, loss: 'softmax' },
  style: { contentLayer: 1, styleWeight: 1, multiStyleLayers: false },
};

function getMode(mission) {
  return mission?.config?.mode || 'conv';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  return { ...(MODE_DEFAULTS[mode] || MODE_DEFAULTS.conv), ...(mission?.defaults || {}) };
}

const KERNELS = {
  identity: [[0, 0, 0], [0, 1, 0], [0, 0, 0]],
  blur: [[0.11, 0.11, 0.11], [0.11, 0.12, 0.11], [0.11, 0.11, 0.11]],
  'vertical-edge': [[1, 0, -1], [2, 0, -2], [1, 0, -1]],
  'horizontal-edge': [[1, 2, 1], [0, 0, 0], [-1, -2, -1]],
};

const DEFAULT_IMG = [
  [1, 1, 9, 9, 1, 1],
  [1, 1, 9, 9, 1, 1],
  [1, 1, 9, 9, 1, 1],
  [1, 1, 9, 9, 1, 1],
  [1, 1, 9, 9, 1, 1],
  [1, 1, 9, 9, 1, 1],
];

function evalConv(mission, state) {
  const cfg = mission?.config || {};
  const kernelKey = String(state.kernel || 'identity');
  const kernel = KERNELS[kernelKey] || KERNELS.identity;
  const img = Array.isArray(cfg.image) ? cfg.image : DEFAULT_IMG;
  const res = conv2D(img, kernel, { stride: 1, padding: cfg.padding ?? 0 });

  let maxAbs = 0;
  let energy = 0;
  for (const row of res.output) {
    for (const v of row) {
      if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
      energy += Math.abs(v);
    }
  }
  const targetKernel = cfg.targetKernel || 'vertical-edge';
  const passed = kernelKey === targetKernel;

  const feedback = `Filtro "${kernelKey}": mapa de salida ${res.outSize}×${res.outSize}, pico de respuesta ${fmtNum(maxAbs, 1)} y energía total ${fmtNum(energy, 1)}. ${passed ? 'El filtro resalta exactamente el rasgo buscado.' : `Este filtro no aísla el patrón requerido (${targetKernel}).`}`;

  return {
    passed,
    score: passed ? 100 : kernelKey === 'blur' ? 20 : 35,
    metrics: [
      { label: 'Filtro', value: kernelKey, good: passed },
      { label: 'Salida', value: `${res.outSize}×${res.outSize}`, good: null },
      { label: 'Pico |val|', value: fmtNum(maxAbs, 1), good: passed ? true : null },
      { label: 'Energía', value: fmtNum(energy, 1), good: null },
    ],
    feedback,
    hint: 'Un detector de bordes verticales resta columnas vecinas [1,0,-1]; uno horizontal resta filas [1;0;-1].',
    data: { mode: 'conv', img, kernel, output: res.output, kernelKey },
  };
}

function evalSizes(mission, state) {
  const cfg = mission?.config || {};
  const inSize = num(cfg.inSize, 32);
  const k = num(cfg.k, 3);
  const inCh = num(cfg.inCh, 3);
  const outCh = num(cfg.outCh, 16);
  const padding = clamp(Math.round(num(state.padding, 0)), 0, 4);
  const stride = clamp(Math.round(num(state.stride, 1)), 1, 4);
  const pool = clamp(Math.round(num(state.pool, 1)), 1, 4);

  const res = calcConvOutputAndParams({ inSize, k, padding, stride, inCh, outCh, pool });
  const targetOut = cfg.targetOutSize !== undefined ? num(cfg.targetOutSize, inSize) : inSize;
  const targetPooled = cfg.targetPooledSize !== undefined ? num(cfg.targetPooledSize, Math.floor(targetOut / 2)) : Math.floor(targetOut / 2);

  const outOk = res.outSize === targetOut;
  const poolOk = res.pooledSize === targetPooled;
  const passed = res.outSize > 0 && res.pooledSize > 0 && outOk && poolOk;

  const score = clamp((outOk ? 50 : 15) + (poolOk ? 50 : 15) - (passed ? 0 : 15), 0, 100);
  const feedback = `Entrada ${inSize}×${inSize}×${inCh} con k=${k}, padding=${padding}, stride=${stride} → salida conv ${res.outSize}×${res.outSize}×${outCh} (${res.params.toLocaleString('es-ES')} parámetros) y tras pool ${pool}×${pool}: ${res.pooledSize}×${res.pooledSize}. ${passed ? 'Dimensiones exactas.' : `Buscamos conv ${targetOut}×${targetOut} y pool ${targetPooled}×${targetPooled}.`}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Conv out', value: `${res.outSize}×${res.outSize}`, good: outOk },
      { label: 'Tras pool', value: `${res.pooledSize}×${res.pooledSize}`, good: poolOk },
      { label: 'Parámetros', value: res.params.toLocaleString('es-ES'), good: null },
    ],
    feedback,
    hint: `Fórmula: ⌊(N + 2p − k)/s⌋ + 1. Con k=${k}, usa padding=${Math.floor((k - 1) / 2)} y stride=1 para mantener ${inSize}×${inSize}, y luego pool=2.`,
    data: { mode: 'sizes', inSize, k, inCh, outCh, padding, stride, pool, ...res },
  };
}

function evalLight(mission, state) {
  const cfg = mission?.config || {};
  const inSize = num(cfg.inSize, 28);
  const k = num(cfg.k, 3);
  const inCh = num(cfg.inCh, 64);
  const outCh = num(cfg.outCh, 128);
  const conv1x1 = bool(state.conv1x1, false);
  const separable = bool(state.separable, false);

  const base = calcConvOutputAndParams({ inSize, k, padding: 1, stride: 1, inCh, outCh, separable: false });
  const sepRes = calcConvOutputAndParams({ inSize, k, padding: 1, stride: 1, inCh, outCh, separable });

  // Si conv1x1 está activo como cuello de botella (reduce inCh -> inCh/4 antes de conv), calcula coste real
  let actualParams = sepRes.params;
  if (conv1x1) {
    const midCh = Math.max(8, Math.round(inCh / 4));
    const p1 = 1 * 1 * inCh * midCh + midCh;
    const p2 = separable
      ? k * k * midCh + midCh * outCh + outCh
      : k * k * midCh * outCh + outCh;
    actualParams = p1 + p2;
  }

  const savingsPct = base.standardParams > 0
    ? Math.max(0, ((base.standardParams - actualParams) / base.standardParams) * 100)
    : 0;
  const maxParams = num(cfg.maxParams, 15000);
  const minSavings = num(cfg.minSavingsPct, 80);
  const needSep = cfg.requireSeparable !== false ? separable : true;
  const need1x1 = cfg.require1x1 === true ? conv1x1 : true;
  const passed = actualParams <= maxParams && savingsPct >= minSavings && needSep && need1x1;

  const score = clamp(Math.round(savingsPct + (passed ? 10 : -15)), 0, 100);
  const feedback = `Estándar ${k}×${k}: ${base.standardParams.toLocaleString('es-ES')} parámetros. Configuración actual (separable=${separable ? 'sí' : 'no'}, cuello 1×1=${conv1x1 ? 'sí' : 'no'}): ${actualParams.toLocaleString('es-ES')} parámetros (${fmtNum(savingsPct, 1)}% de ahorro).`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Estándar', value: base.standardParams.toLocaleString('es-ES'), good: null },
      { label: 'Actual', value: actualParams.toLocaleString('es-ES'), good: actualParams <= maxParams },
      { label: 'Ahorro', value: `${fmtNum(savingsPct, 1)}%`, good: savingsPct >= minSavings },
    ],
    feedback,
    hint: 'La convolución separable en profundidad (MobileNet) parte el filtro en espacial por canal + mezcla 1×1, recortando >85% los parámetros.',
    data: { mode: 'light', standardParams: base.standardParams, actualParams, savingsPct, conv1x1, separable },
  };
}

const DEFAULT_NMS_BOXES = [
  { id: 'B1', label: 'Barco', x: 36, y: 44, w: 112, h: 74, score: 0.94 },
  { id: 'B2', label: 'Barco', x: 48, y: 52, w: 108, h: 70, score: 0.81 },
  { id: 'B3', label: 'Barco', x: 26, y: 38, w: 118, h: 78, score: 0.68 },
  { id: 'Y1', label: 'Boya', x: 205, y: 88, w: 54, h: 58, score: 0.89 },
  { id: 'Y2', label: 'Boya', x: 214, y: 94, w: 50, h: 54, score: 0.64 },
  { id: 'N1', label: 'Espuma', x: 140, y: 142, w: 40, h: 30, score: 0.19 },
];

function evalNMS(mission, state) {
  const cfg = mission?.config || {};
  const boxes = Array.isArray(cfg.boxes) && cfg.boxes.length ? cfg.boxes : DEFAULT_NMS_BOXES;
  const iouThreshold = clamp(num(state.iouThreshold, 0.5), 0.1, 0.95);
  const scoreThreshold = clamp(num(state.scoreThreshold, 0.25), 0.05, 0.95);
  const useNMS = bool(state.useNMS, true);

  let kept = [];
  let suppressed = [];
  if (useNMS) {
    const res = runNMS(boxes, iouThreshold, scoreThreshold);
    kept = res.kept;
    suppressed = res.suppressed;
  } else {
    for (const b of boxes) {
      if (b.score >= scoreThreshold) kept.push(b);
      else suppressed.push({ ...b, reason: 'score' });
    }
  }

  const targetKept = num(cfg.targetKept, 2);
  const topScoreKept = kept.length > 0 ? Math.max(...kept.map(b => b.score)) : 0;
  const highestBox = boxes.reduce((a, b) => (b.score > a.score ? b : a), boxes[0]);
  const keptBest = kept.some(b => b.id === highestBox.id);
  const pairIoU = boxes.length >= 2 ? computeIoU(boxes[0], boxes[1]) : 0;

  const passed = useNMS && kept.length === targetKept && keptBest;
  const score = clamp(
    Math.round((useNMS ? 35 : 0) + (keptBest ? 30 : 0) + (kept.length === targetKept ? 35 : Math.max(0, 30 - Math.abs(kept.length - targetKept) * 12))),
    0,
    100
  );

  const feedback = `Cajas activas: ${kept.length} de ${boxes.length} (suprimidas ${suppressed.length}; IoU entre B1 y B2 = ${fmtNum(pairIoU, 2)}). NMS ordena por confianza y conserva siempre la caja de mayor confianza (${highestBox.id}: ${fmtNum(topScoreKept, 2)}), eliminando las que la solapan por encima de IoU ${fmtNum(iouThreshold, 2)}.`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Conservadas', value: `${kept.length}/${targetKept}`, good: kept.length === targetKept },
      { label: 'Suprimidas', value: String(suppressed.length), good: null },
      { label: 'Mayor conf.', value: keptBest ? `${highestBox.id} (${fmtNum(highestBox.score, 2)})` : 'Perdida', good: keptBest },
      { label: 'Umbral IoU', value: fmtNum(iouThreshold, 2), good: iouThreshold >= 0.35 && iouThreshold <= 0.65 },
    ],
    feedback,
    hint: 'Activa NMS, filtra ruido con umbral de confianza (0.3–0.6) y ajusta IoU (0.45–0.55) para dejar una caja por objeto.',
    data: {
      mode: 'nms',
      boxes,
      keptIds: kept.map(b => b.id),
      suppressedIds: suppressed.map(b => b.id),
      iouThreshold,
      scoreThreshold,
      useNMS,
    },
  };
}

function evalGrid(mission, state) {
  const cfg = mission?.config || {};
  const detector = String(state.detector || 'sliding');
  const anchorBoxes = bool(state.anchorBoxes, false);

  let latencyMs = 410;
  let recall = 0.82;
  let multiObjectCell = false;

  if (detector === 'yolo' && !anchorBoxes) {
    latencyMs = 18;
    recall = 0.64;
    multiObjectCell = false;
  } else if (detector === 'yolo' && anchorBoxes) {
    latencyMs = 22;
    recall = 0.94;
    multiObjectCell = true;
  } else if (detector === 'sliding' && anchorBoxes) {
    latencyMs = 430;
    recall = 0.85;
    multiObjectCell = false;
  }

  const maxLatency = num(cfg.maxLatencyMs, 45);
  const passed = detector === 'yolo' && anchorBoxes && latencyMs <= maxLatency;
  const score = clamp(Math.round((detector === 'yolo' ? 50 : 10) + (anchorBoxes ? 50 : 10) - (passed ? 0 : 15)), 0, 100);

  const feedback = `Detector "${detector}" con cajas ancla=${anchorBoxes ? 'sí' : 'no'}: latencia ${latencyMs} ms (límite ${maxLatency} ms), recall ${fmtNum(recall * 100, 0)}%. ${passed ? 'Una sola pasada en rejilla (YOLO) + cajas ancla detecta objetos superpuestos de distinta proporción en tiempo real.' : detector === 'sliding' ? 'La ventana deslizante repite la CNN miles de veces y supera el presupuesto de tiempo real.' : 'Sin cajas ancla, cada celda solo predice un objeto y pierde el segundo cuando coinciden en la misma celda.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Latencia', value: `${latencyMs} ms`, good: latencyMs <= maxLatency },
      { label: 'Recall', value: `${fmtNum(recall * 100, 0)}%`, good: recall >= 0.88 },
      { label: 'Múltiple/celda', value: multiObjectCell ? 'Sí' : 'No', good: multiObjectCell },
    ],
    feedback,
    hint: 'Elige YOLO (una pasada sobre la rejilla) y activa cajas ancla para detectar más de una forma/objeto por celda.',
    data: { mode: 'grid', detector, anchorBoxes, latencyMs, recall },
  };
}

const GT_MASK = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 1, 1, 0, 0, 0, 0],
  [0, 1, 1, 1, 1, 0, 0, 0],
  [0, 1, 1, 1, 1, 1, 0, 0],
  [0, 0, 1, 1, 1, 1, 1, 0],
  [0, 0, 0, 1, 1, 1, 0, 0],
  [0, 0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

function evalSegment(mission, state) {
  const cfg = mission?.config || {};
  const arch = String(state.arch || 'bbox');
  const threshold = clamp(num(state.threshold, 0.5), 0.1, 0.9);
  const gt = Array.isArray(cfg.gtMask) ? cfg.gtMask : GT_MASK;

  const predProb = gt.map((row, r) => row.map((v, c) => {
    if (arch === 'bbox') {
      const inBox = r >= 1 && r <= 6 && c >= 1 && c <= 6;
      return inBox ? 0.85 : 0.08;
    }
    if (arch === 'lowres') {
      const dist = Math.hypot(r - 3.3, c - 3.2);
      return clamp(1 - dist / 3.8, 0, 1);
    }
    // unet-skip: fiel al borde real con ligera caída en frontera
    if (v === 1) return 0.9;
    const touches = [gt[r - 1]?.[c], gt[r + 1]?.[c], gt[r]?.[c - 1], gt[r]?.[c + 1]].some(x => x === 1);
    return touches ? 0.25 : 0.04;
  }));

  const predBin = predProb.map(row => row.map(p => (p >= threshold ? 1 : 0)));
  const res = computeSegmentationIoU(predBin, gt);
  const minIoU = num(cfg.minIoU, 0.80);
  const passed = arch === 'unet-skip' && res.iou >= minIoU;

  const score = clamp(Math.round(res.iou * 85 + (arch === 'unet-skip' ? 15 : 0)), 0, 100);
  const feedback = `Arquitectura "${arch}" con umbral ${fmtNum(threshold, 2)}: IoU=${fmtNum(res.iou, 3)}, Dice=${fmtNum(res.dice, 3)}, exactitud píxel=${fmtNum(res.pixelAcc * 100, 1)}%. ${passed ? 'Las conexiones de salto de U-Net devuelven el detalle fino al decodificador.' : arch === 'bbox' ? 'Una caja rectangular incluye demasiada agua alrededor de la mancha.' : arch === 'lowres' ? 'Sin skip connections, el cuello de botella borra las esquinas del contorno.' : 'Ajusta el umbral para no recortar ni ensanchar la máscara.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'IoU máscara', value: fmtNum(res.iou, 3), good: res.iou >= minIoU },
      { label: 'Dice', value: fmtNum(res.dice, 3), good: res.dice >= 0.88 },
      { label: 'Píxel acc', value: `${fmtNum(res.pixelAcc * 100, 1)}%`, good: null },
    ],
    feedback,
    hint: 'Elige U-Net con skip connections y deja el umbral alrededor de 0.45–0.65.',
    data: { mode: 'segment', gt, predBin, arch, ...res },
  };
}

function evalSiamese(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 67);
  const rng = mulberry32(seed);
  const margin = clamp(num(state.margin, 0.3), 0, 1.5);
  const lossType = String(state.loss || 'softmax');

  const pairs = [
    { dPos: 0.36 + randNorm(rng, 0, 0.02), dNeg: 0.62 + randNorm(rng, 0, 0.02) },
    { dPos: 0.42 + randNorm(rng, 0, 0.02), dNeg: 0.58 + randNorm(rng, 0, 0.02) },
    { dPos: 0.30 + randNorm(rng, 0, 0.02), dNeg: 0.88 + randNorm(rng, 0, 0.02) },
  ];

  const evals = pairs.map(p => tripletLossEval({ dPos: p.dPos, dNeg: p.dNeg, margin }));
  const avgLoss = evals.reduce((s, e) => s + e.loss, 0) / evals.length;

  // Simulación de acierto open-set según margen y función de pérdida
  let openSetAcc = 0.28;
  if (lossType === 'triplet') {
    if (margin < 0.12) openSetAcc = 0.59;
    else if (margin <= 0.75) openSetAcc = 0.93;
    else openSetAcc = 0.71; // margen excesivo provoca inestabilidad
  }

  const minMargin = num(cfg.minMargin, 0.2);
  const maxMargin = num(cfg.maxMargin, 0.75);
  const passed = lossType === 'triplet' && margin >= minMargin && margin <= maxMargin && openSetAcc >= 0.85;
  const score = clamp(Math.round((lossType === 'triplet' ? 40 : 10) + openSetAcc * 60), 0, 100);

  const feedback = `Pérdida "${lossType}", margen α=${fmtNum(margin, 2)}: pérdida triplet media ${fmtNum(avgLoss, 3)}, acierto en individuos nunca vistos (open-set) ${fmtNum(openSetAcc * 100, 1)}%. ${passed ? 'El margen separa el par positivo del negativo sin colapsar los embeddings.' : lossType === 'softmax' ? 'Softmax clasifica solo IDs cerrados vistos al entrenar; falla con caras o ballenas nuevas.' : margin < minMargin ? 'Margen demasiado pequeño: positivos y negativos quedan casi pegados.' : 'Margen demasiado grande: fuerza separaciones imposibles.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Pérdida', value: lossType.toUpperCase(), good: lossType === 'triplet' },
      { label: 'Margen α', value: fmtNum(margin, 2), good: margin >= minMargin && margin <= maxMargin },
      { label: 'Loss triplet', value: fmtNum(avgLoss, 3), good: null },
      { label: 'Acierto nuevo', value: `${fmtNum(openSetAcc * 100, 1)}%`, good: openSetAcc >= 0.85 },
    ],
    feedback,
    hint: 'Usa Triplet Loss con red siamesa (mismos pesos para comparar distancias) y un margen α entre 0.25 y 0.65.',
    data: { mode: 'siamese', pairs, evals, avgLoss, openSetAcc, margin, lossType },
  };
}

function evalStyle(mission, state) {
  const cfg = mission?.config || {};
  const contentLayer = clamp(Math.round(num(state.contentLayer, 1)), 1, 5);
  const styleWeight = clamp(num(state.styleWeight, 1), 1, 5000);
  const multiStyleLayers = bool(state.multiStyleLayers, false);
  const styleLayers = multiStyleLayers ? [1, 2, 3, 4, 5] : [contentLayer];

  const res = styleTransferSim({
    contentLayer,
    styleLayers,
    contentWeight: 1,
    styleWeight,
  });

  const minBalance = num(cfg.minBalance, 0.72);
  const passed = contentLayer >= 4 && multiStyleLayers && res.balance >= minBalance;
  const score = clamp(Math.round(((res.contentScore + res.styleScore + res.balance) / 3) * 100), 0, 100);

  const feedback = `Capa de contenido=${contentLayer}, estilo=${multiStyleLayers ? '5 capas (1..5)' : '1 sola capa'}, peso estilo/contenido=${styleWeight}: contenido ${fmtNum(res.contentScore * 100, 0)}%, estilo ${fmtNum(res.styleScore * 100, 0)}%, equilibrio ${fmtNum(res.balance * 100, 0)}%. ${res.diagnosis}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Contenido', value: `${fmtNum(res.contentScore * 100, 0)}%`, good: contentLayer >= 4 },
      { label: 'Estilo (Gram)', value: `${fmtNum(res.styleScore * 100, 0)}%`, good: multiStyleLayers },
      { label: 'Equilibrio', value: `${fmtNum(res.balance * 100, 0)}%`, good: res.balance >= minBalance },
    ],
    feedback,
    hint: 'El contenido viene de una capa profunda (4 o 5); el estilo se extrae de múltiples capas (de la 1 a la 5) con peso β/α alrededor de 50–300.',
    data: { mode: 'style', contentLayer, multiStyleLayers, styleWeight, ...res },
  };
}

function evaluate(mission, state) {
  const mode = getMode(mission);
  const st = { ...getDefaults(mission), ...(state || {}) };
  switch (mode) {
    case 'conv': return evalConv(mission, st);
    case 'sizes': return evalSizes(mission, st);
    case 'light': return evalLight(mission, st);
    case 'nms': return evalNMS(mission, st);
    case 'grid': return evalGrid(mission, st);
    case 'segment': return evalSegment(mission, st);
    case 'siamese': return evalSiamese(mission, st);
    case 'style': return evalStyle(mission, st);
    default: return evalConv(mission, st);
  }
}

function bindSlider(container, id, field, onChange, decimals = 0) {
  const el = container.querySelector(`#${id}`);
  const valEl = container.querySelector(`#${id}-val`);
  if (!el) return;
  el.addEventListener('input', () => {
    if (valEl) valEl.textContent = decimals > 0 ? Number(el.value).toFixed(decimals) : el.value;
  });
  el.addEventListener('change', () => onChange({ [field]: Number(el.value) }));
}

function render(container, mission, state, evalResult, onChange) {
  const mode = getMode(mission);
  const st = { ...getDefaults(mission), ...(state || {}) };
  const data = evalResult?.data || {};
  let controlsHTML = '';
  let chartHTML = '';

  if (mode === 'conv') {
    const kernels = [
      ['identity', 'Identidad (sin cambios)'],
      ['blur', 'Suavizado (Blur)'],
      ['vertical-edge', 'Bordes verticales (Sobel X)'],
      ['horizontal-edge', 'Bordes horizontales (Sobel Y)'],
    ];
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Núcleo de convolución 3×3</span></div>
        <div class="choice-grid">
          ${kernels.map(([v, lbl]) => `<button type="button" class="choice-btn vo-kern ${st.kernel === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">
          <div class="control-label"><span>Imagen de entrada (6×6)</span></div>
          ${renderPixelGridSVG(data.img || DEFAULT_IMG, { cellSize: 30, palette: 'mono' })}
        </div>
        <div class="chart-frame">
          <div class="control-label"><span>Mapa activado (${data.output?.length || 0}×${data.output?.[0]?.length || 0})</span></div>
          ${renderPixelGridSVG(data.output || [], { cellSize: 36, palette: 'diverging' })}
        </div>
      </div>
    `;
  } else if (mode === 'sizes') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Padding (relleno)</span><span class="control-value" id="vo-pad-val">${st.padding}</span></div>
          <div class="slider-row"><input id="vo-pad" type="range" min="0" max="3" step="1" value="${st.padding}" aria-label="Padding"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Stride (salto)</span><span class="control-value" id="vo-str-val">${st.stride}</span></div>
          <div class="slider-row"><input id="vo-str" type="range" min="1" max="4" step="1" value="${st.stride}" aria-label="Stride"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Max Pooling</span><span class="control-value" id="vo-pool-val">${st.pool}</span></div>
          <div class="slider-row"><input id="vo-pool" type="range" min="1" max="4" step="1" value="${st.pool}" aria-label="Pool"></div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Entrada', value: data.inSize ?? 32, color: 'var(--brass)' },
        { label: 'Tras Conv', value: data.outSize ?? 0, color: 'var(--bi)' },
        { label: 'Tras Pool', value: data.pooledSize ?? 0, color: 'var(--ia)', highlight: true },
      ],
      unit: ' px',
    })}</div>`;
  } else if (mode === 'light') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Convolución separable (MobileNet)</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.separable ? 'btn-primary' : 'btn-secondary'}" id="vo-sep">${st.separable ? 'Separable: Sí' : 'Separable: No'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Cuello de botella 1×1</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.conv1x1 ? 'btn-primary' : 'btn-secondary'}" id="vo-1x1">${st.conv1x1 ? 'Conv 1×1: Sí' : 'Conv 1×1: No'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Conv estándar', value: data.standardParams ?? 0, color: 'var(--ml)' },
        { label: 'Config. actual', value: data.actualParams ?? 0, color: 'var(--ok)', highlight: true },
      ],
    })}</div>`;
  } else if (mode === 'nms') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Activar NMS</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.useNMS ? 'btn-primary' : 'btn-secondary'}" id="vo-nms-on">${st.useNMS ? 'NMS activo: Sí' : 'NMS desactivado'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Umbral IoU</span><span class="control-value" id="vo-iou-val">${fmtNum(st.iouThreshold, 2)}</span></div>
          <div class="slider-row"><input id="vo-iou" type="range" min="0.1" max="0.95" step="0.05" value="${st.iouThreshold}" aria-label="Umbral IoU"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Umbral de confianza</span><span class="control-value" id="vo-sc-val">${fmtNum(st.scoreThreshold, 2)}</span></div>
          <div class="slider-row"><input id="vo-sc" type="range" min="0.05" max="0.95" step="0.05" value="${st.scoreThreshold}" aria-label="Umbral de confianza"></div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBoxesSVG({
      width: 320,
      height: 195,
      boxes: data.boxes || [],
      keptIds: new Set(data.keptIds || []),
      suppressedIds: new Set(data.suppressedIds || []),
    })}</div>`;
  } else if (mode === 'grid') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Detector</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn vo-det ${st.detector === 'sliding' ? 'active' : ''}" data-val="sliding">Ventana deslizante</button>
            <button type="button" class="choice-btn vo-det ${st.detector === 'yolo' ? 'active' : ''}" data-val="yolo">Rejilla única (YOLO)</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Cajas ancla (Anchor Boxes)</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.anchorBoxes ? 'btn-primary' : 'btn-secondary'}" id="vo-anc">${st.anchorBoxes ? 'Cajas ancla: Sí' : 'Sin cajas ancla'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Latencia (ms)', value: data.latencyMs ?? 0, color: data.latencyMs <= 45 ? 'var(--ok)' : 'var(--bad)' },
        { label: 'Recall (%)', value: (data.recall ?? 0) * 100, color: 'var(--bi)', highlight: true },
      ],
    })}</div>`;
  } else if (mode === 'segment') {
    const archs = [
      ['bbox', 'Solo caja (BBox)'],
      ['lowres', 'Bottleneck sin skip'],
      ['unet-skip', 'U-Net + skip connections'],
    ];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Umbral de máscara</span><span class="control-value" id="vo-sthr-val">${fmtNum(st.threshold, 2)}</span></div>
          <div class="slider-row"><input id="vo-sthr" type="range" min="0.1" max="0.9" step="0.05" value="${st.threshold}" aria-label="Umbral de máscara"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Arquitectura de segmentación</span></div>
        <div class="choice-grid">
          ${archs.map(([v, lbl]) => `<button type="button" class="choice-btn vo-seg ${st.arch === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">
          <div class="control-label"><span>Máscara real (Ground Truth)</span></div>
          ${renderPixelGridSVG(data.gt || GT_MASK, { cellSize: 26, showNumbers: false, palette: 'teal' })}
        </div>
        <div class="chart-frame">
          <div class="control-label"><span>Predicción (${escapeHTML(st.arch)})</span></div>
          ${renderPixelGridSVG(data.predBin || GT_MASK, { cellSize: 26, showNumbers: false, palette: 'ia' })}
        </div>
      </div>
    `;
  } else if (mode === 'siamese') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Margen α (Triplet)</span><span class="control-value" id="vo-mar-val">${fmtNum(st.margin, 2)}</span></div>
          <div class="slider-row"><input id="vo-mar" type="range" min="0" max="1.2" step="0.05" value="${st.margin}" aria-label="Margen triplet"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Función de pérdida</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn vo-siam ${st.loss === 'softmax' ? 'active' : ''}" data-val="softmax">Softmax (clases fijas)</button>
            <button type="button" class="choice-btn vo-siam ${st.loss === 'triplet' ? 'active' : ''}" data-val="triplet">Triplet Loss (Siamesa)</button>
          </div>
        </div>
      </div>
    `;
    const p0 = data.pairs?.[0] || { dPos: 0.36, dNeg: 0.62 };
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'd(A, Positivo)', value: p0.dPos, color: 'var(--ok)' },
        { label: 'd(A, Pos) + α', value: p0.dPos + num(st.margin, 0), color: 'var(--brass)' },
        { label: 'd(A, Negativo)', value: p0.dNeg, color: 'var(--bi)' },
        { label: 'Acierto nuevo %', value: (data.openSetAcc ?? 0) * 100, color: 'var(--ia)', highlight: true },
      ],
    })}</div>`;
  } else if (mode === 'style') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Capa para contenido (1=inicial..5=profunda)</span><span class="control-value" id="vo-cl-val">${st.contentLayer}</span></div>
          <div class="slider-row"><input id="vo-cl" type="range" min="1" max="5" step="1" value="${st.contentLayer}" aria-label="Capa de contenido"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Peso del estilo (β)</span><span class="control-value" id="vo-sw-val">${st.styleWeight}</span></div>
          <div class="slider-row"><input id="vo-sw" type="range" min="1" max="1000" step="10" value="${st.styleWeight}" aria-label="Peso de estilo"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Capas para estilo (Gram)</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.multiStyleLayers ? 'btn-primary' : 'btn-secondary'}" id="vo-ms">${st.multiStyleLayers ? '5 capas (1 a 5): Sí' : 'Solo 1 capa'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Contenido', value: (data.contentScore ?? 0) * 100, color: 'var(--bi)' },
        { label: 'Estilo (Gram)', value: (data.styleScore ?? 0) * 100, color: 'var(--ia)' },
        { label: 'Equilibrio', value: (data.balance ?? 0) * 100, color: 'var(--ok)', highlight: true },
      ],
      unit: '%',
      yMax: 105,
    })}</div>`;
  }

  container.innerHTML = `${controlsHTML}${chartHTML}`;

  if (mode === 'conv') {
    container.querySelectorAll('.vo-kern').forEach(b => b.addEventListener('click', () => onChange({ kernel: b.dataset.val })));
  } else if (mode === 'sizes') {
    bindSlider(container, 'vo-pad', 'padding', onChange);
    bindSlider(container, 'vo-str', 'stride', onChange);
    bindSlider(container, 'vo-pool', 'pool', onChange);
  } else if (mode === 'light') {
    container.querySelector('#vo-sep')?.addEventListener('click', () => onChange({ separable: !st.separable }));
    container.querySelector('#vo-1x1')?.addEventListener('click', () => onChange({ conv1x1: !st.conv1x1 }));
  } else if (mode === 'nms') {
    container.querySelector('#vo-nms-on')?.addEventListener('click', () => onChange({ useNMS: !st.useNMS }));
    bindSlider(container, 'vo-iou', 'iouThreshold', onChange, 2);
    bindSlider(container, 'vo-sc', 'scoreThreshold', onChange, 2);
  } else if (mode === 'grid') {
    container.querySelectorAll('.vo-det').forEach(b => b.addEventListener('click', () => onChange({ detector: b.dataset.val })));
    container.querySelector('#vo-anc')?.addEventListener('click', () => onChange({ anchorBoxes: !st.anchorBoxes }));
  } else if (mode === 'segment') {
    bindSlider(container, 'vo-sthr', 'threshold', onChange, 2);
    container.querySelectorAll('.vo-seg').forEach(b => b.addEventListener('click', () => onChange({ arch: b.dataset.val })));
  } else if (mode === 'siamese') {
    bindSlider(container, 'vo-mar', 'margin', onChange, 2);
    container.querySelectorAll('.vo-siam').forEach(b => b.addEventListener('click', () => onChange({ loss: b.dataset.val })));
  } else if (mode === 'style') {
    bindSlider(container, 'vo-cl', 'contentLayer', onChange);
    bindSlider(container, 'vo-sw', 'styleWeight', onChange);
    container.querySelector('#vo-ms')?.addEventListener('click', () => onChange({ multiStyleLayers: !st.multiStyleLayers }));
  }
  void renderDataTableHTML;
}

export default {
  id: 'vision-optics',
  label: 'Óptica de Drones',
  getDefaults,
  evaluate,
  render,
};
