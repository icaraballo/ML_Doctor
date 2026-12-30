// Motor de Machine Learning clásico determinista (ESM puro, sin dependencias externas)
// Todas las métricas, ajustes y particiones se calculan en tiempo real con datos reales.

import { mulberry32, randRange, randNorm, shuffle } from './rng.js';

// ============================================================================
// Utilidades numéricas internas
// ============================================================================

function clamp(v, lo, hi) {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function safeNum(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function mean(vals) {
  if (!vals.length) return 0;
  let s = 0;
  for (let i = 0; i < vals.length; i++) s += vals[i];
  return s / vals.length;
}

function stdDev(vals, mu = mean(vals)) {
  if (!vals.length) return 0;
  let s = 0;
  for (let i = 0; i < vals.length; i++) {
    const d = vals[i] - mu;
    s += d * d;
  }
  return Math.sqrt(s / vals.length);
}

function sigmoid(z) {
  const cz = clamp(z, -40, 40);
  if (cz >= 0) {
    const e = Math.exp(-cz);
    return 1 / (1 + e);
  }
  const e = Math.exp(cz);
  return e / (1 + e);
}

function logit(p) {
  const cp = clamp(p, 1e-6, 1 - 1e-6);
  return Math.log(cp / (1 - cp));
}

function dot(a, b) {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

function softThreshold(value, gamma) {
  if (value > gamma) return value - gamma;
  if (value < -gamma) return value + gamma;
  return 0;
}

// Eliminación gaussiana con pivoteo parcial para sistemas lineales pequeños
function solveLinearSystem(A, b) {
  const n = b.length;
  if (!n) return [];
  const M = new Array(n);
  const rhs = b.slice();
  for (let i = 0; i < n; i++) M[i] = A[i].slice();

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > pivotAbs) {
        pivotAbs = v;
        pivotRow = r;
      }
    }
    if (pivotAbs < 1e-12) continue;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
      const tr = rhs[col];
      rhs[col] = rhs[pivotRow];
      rhs[pivotRow] = tr;
    }
    const diag = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / diag;
      rhs[r] -= factor * rhs[col];
      for (let c = col; c < n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = rhs[r];
    for (let c = r + 1; c < n; c++) {
      s -= M[r][c] * x[c];
    }
    const diag = M[r][r];
    x[r] = Math.abs(diag) < 1e-12 ? 0 : safeNum(s / diag, 0);
  }
  return x;
}

function getPointTarget(p, task) {
  if (task === 'class') return p.label !== undefined ? p.label : 0;
  if (p.target !== undefined) return p.target;
  if (p.label !== undefined) return p.label;
  return p.y !== undefined ? p.y : 0;
}

function getCountsMap(labels) {
  const counts = new Map();
  for (let i = 0; i < labels.length; i++) {
    const lbl = labels[i];
    counts.set(lbl, (counts.get(lbl) || 0) + 1);
  }
  return counts;
}

function quantileSorted(sorted, q) {
  if (!sorted.length) return 0;
  const pos = clamp(q, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  const frac = pos - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

// ============================================================================
// 1. Generadores de datos deterministas con semilla
// ============================================================================

export function makeLinearData(
  seed,
  n = 40,
  { slope = 2.1, intercept = 5, noise = 2.5, xRange = [0, 10], multiScale = false } = {}
) {
  const rng = mulberry32(seed);
  const [xMin, xMax] = xRange;
  const points = [];
  const x2 = multiScale ? [] : undefined;

  for (let i = 0; i < n; i++) {
    const x = randRange(rng, xMin, xMax);
    if (multiScale) {
      const val2 = randRange(rng, Math.max(500, xMin * 1000), Math.max(5000, xMax * 1000));
      x2.push(val2);
      const y = slope * x + 0.0004 * val2 + intercept + randNorm(rng, 0, noise);
      points.push({ x, y });
    } else {
      const y = slope * x + intercept + randNorm(rng, 0, noise);
      points.push({ x, y });
    }
  }

  return multiScale ? { points, x2 } : { points };
}

function truePolyValue(x, degree) {
  const t = x / 3;
  if (degree <= 1) return 1.8 + 2.6 * t;
  if (degree === 2) return 0.6 + 1.4 * t + 3.4 * (t * t - 0.3);
  if (degree === 3) return 0.4 + 1.6 * t - 2.6 * t * t + 4.2 * t * t * t;
  let val = 0.3 + 1.5 * t - 2.4 * t * t + 3.6 * t * t * t;
  if (degree >= 4) val -= 2.2 * (Math.pow(t, 4) - 0.2);
  if (degree >= 5) val += 1.4 * Math.pow(t, 5);
  if (degree >= 6) val -= 1.0 * Math.pow(t, 6);
  return val;
}

export function makePolyData(seed, n = 36, { noise = 1.4, degree = 3 } = {}) {
  const rng = mulberry32(seed);
  const nVal = Math.max(18, Math.round(n * 0.6));

  const sampleSplit = (size) => {
    const arr = [];
    for (let i = 0; i < size; i++) {
      const x = randRange(rng, -3, 3);
      const y = truePolyValue(x, degree) + randNorm(rng, 0, noise);
      arr.push({ x, y });
    }
    arr.sort((a, b) => a.x - b.x);
    return arr;
  };

  return {
    train: sampleSplit(n),
    dev: sampleSplit(nVal),
    test: sampleSplit(nVal),
  };
}

export function makeMoons2D(seed, n = 90, noise = 0.14) {
  const rng = mulberry32(seed);
  const n0 = Math.floor(n / 2);
  const n1 = n - n0;
  const points = [];

  for (let i = 0; i < n0; i++) {
    const theta = randRange(rng, 0, Math.PI);
    points.push({
      x: Math.cos(theta) + randNorm(rng, 0, noise),
      y: Math.sin(theta) + randNorm(rng, 0, noise),
      label: 0,
    });
  }
  for (let i = 0; i < n1; i++) {
    const theta = randRange(rng, 0, Math.PI);
    points.push({
      x: 1 - Math.cos(theta) + randNorm(rng, 0, noise),
      y: 1 - Math.sin(theta) - 0.5 + randNorm(rng, 0, noise),
      label: 1,
    });
  }

  return { points: shuffle(rng, points) };
}

export function makeBlobs2D(seed, n = 90, { centers, std = 0.9, moonMode = false } = {}) {
  if (moonMode) {
    const moonNoise = std === 0.9 ? 0.14 : clamp(std, 0.02, 0.45);
    return makeMoons2D(seed, n, moonNoise);
  }

  const rng = mulberry32(seed);
  const resolvedCenters =
    Array.isArray(centers) && centers.length > 0
      ? centers.map((c) => (Array.isArray(c) ? [c[0], c[1]] : [c.x, c.y]))
      : [
          [-1.6, -1.2],
          [1.6, 1.2],
        ];

  const k = resolvedCenters.length;
  const points = [];
  for (let i = 0; i < n; i++) {
    const label = i % k;
    const [cx, cy] = resolvedCenters[label];
    points.push({
      x: cx + randNorm(rng, 0, std),
      y: cy + randNorm(rng, 0, std),
      label,
    });
  }

  return { points: shuffle(rng, points) };
}

export function makeImbalancedScores(
  seed,
  n = 400,
  { posRate = 0.04, separation = 2.1, miscalib = 0 } = {}
) {
  const rng = mulberry32(seed);
  const clampedRate = clamp(posRate, 0.005, 0.995);
  const nPos = Math.max(1, Math.min(n - 1, Math.round(n * clampedRate)));
  const priorLogit = Math.log(clampedRate / (1 - clampedRate));
  const samples = [];

  for (let i = 0; i < n; i++) {
    const y = i < nPos ? 1 : 0;
    const s = randNorm(rng, y ? separation * 0.5 : -separation * 0.5, 1);
    const trueLogit = separation * s + priorLogit;
    const rawLogit = trueLogit * (1 + miscalib * 1.4) + miscalib * 0.9;
    const p = clamp(sigmoid(rawLogit), 0.001, 0.999);
    samples.push({ y, p });
  }

  return { samples: shuffle(rng, samples) };
}

export function makeTimeSeries(
  seed,
  n = 48,
  { period = 12, trend = 0.4, noise = 2.0, level = 40 } = {}
) {
  const rng = mulberry32(seed);
  const safePeriod = Math.max(2, period);
  const trainLen = Math.max(Math.min(safePeriod, n - 1), Math.floor(n * 0.75));
  const values = [];

  for (let t = 0; t < n; t++) {
    const seasonal =
      7.5 * Math.sin((2 * Math.PI * t) / safePeriod) +
      2.5 * Math.cos((4 * Math.PI * t) / safePeriod);
    const val = level + trend * t + seasonal + randNorm(rng, 0, noise);
    values.push(val);
  }

  return { values, trainLen };
}

export function makeDriftData(seed, n = 200, { shift = 0 } = {}) {
  const rng = mulberry32(seed);
  const train = [];
  const live = [];

  for (let i = 0; i < n; i++) {
    train.push(randNorm(rng, 0, 1));
    live.push(randNorm(rng, shift, 1));
  }

  const trainMean = mean(train);
  const liveMean = mean(live);

  // PSI real con 10 intervalos basados en cuantiles de train
  const numBins = 10;
  const sortedTrain = train.slice().sort((a, b) => a - b);
  const edges = [-Infinity];
  for (let b = 1; b < numBins; b++) {
    edges.push(quantileSorted(sortedTrain, b / numBins));
  }
  edges.push(Infinity);

  const hist = (arr) => {
    const counts = new Array(numBins).fill(0);
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      for (let b = 0; b < numBins; b++) {
        if (v >= edges[b] && (b === numBins - 1 || v < edges[b + 1])) {
          counts[b]++;
          break;
        }
      }
    }
    const eps = 1e-4;
    const raw = counts.map((c) => Math.max(eps, c / Math.max(1, arr.length)));
    const total = raw.reduce((a, b) => a + b, 0);
    return raw.map((p) => p / total);
  };

  const pTrain = hist(train);
  const pLive = hist(live);
  let psi = 0;
  for (let b = 0; b < numBins; b++) {
    psi += (pLive[b] - pTrain[b]) * Math.log(pLive[b] / pTrain[b]);
  }

  return {
    train,
    live,
    trainMean,
    liveMean,
    psi: Math.max(0, safeNum(psi, 0)),
  };
}

export function makeFairnessData(seed, n = 300) {
  const rng = mulberry32(seed);
  const nA = Math.round(n / 2);
  const nB = Math.max(1, n - nA);

  const buildGroup = (size, posRate, sep, offset) => {
    const arr = [];
    const prior = Math.log(posRate / (1 - posRate));
    for (let i = 0; i < size; i++) {
      const y = rng() < posRate ? 1 : 0;
      const s = randNorm(rng, y ? sep * 0.55 : -sep * 0.45, 1);
      const p = clamp(sigmoid(sep * s + prior + offset), 0.01, 0.99);
      arr.push({ y, p });
    }
    return arr;
  };

  return {
    groupA: buildGroup(nA, 0.55, 2.0, 0.0),
    groupB: buildGroup(nB, 0.3, 1.75, -0.15),
  };
}

export function makeConfoundedABData(seed) {
  const rng = mulberry32(seed);

  const simulateArm = (nCount, trueProb) => {
    let conv = 0;
    for (let i = 0; i < nCount; i++) {
      if (rng() < trueProb) conv++;
    }
    return conv;
  };

  const buildStudy = (alloc) => {
    const segments = alloc.map((s) => {
      const treatConv = simulateArm(s.treatN, s.treatProb);
      const controlConv = simulateArm(s.controlN, s.controlProb);
      const treatRate = treatConv / s.treatN;
      const controlRate = controlConv / s.controlN;
      return {
        name: s.name,
        treatN: s.treatN,
        controlN: s.controlN,
        treatConv,
        controlConv,
        treatRate,
        controlRate,
        diff: treatRate - controlRate,
      };
    });

    const treatCount = segments.reduce((a, s) => a + s.treatN, 0);
    const controlCount = segments.reduce((a, s) => a + s.controlN, 0);
    const treatConvTotal = segments.reduce((a, s) => a + s.treatConv, 0);
    const controlConvTotal = segments.reduce((a, s) => a + s.controlConv, 0);
    const treatRate = treatConvTotal / treatCount;
    const controlRate = controlConvTotal / controlCount;

    return {
      treatRate,
      controlRate,
      diff: treatRate - controlRate,
      effect: treatRate - controlRate,
      treatCount,
      controlCount,
      segments,
    };
  };

  // Paradoja de Simpson real: el tratamiento mejora +13 pp en ambos segmentos,
  // pero en el observacional se asigna mayoritariamente a casos complejos.
  const observational = buildStudy([
    { name: 'Estándar', treatN: 80, controlN: 420, treatProb: 0.78, controlProb: 0.65 },
    { name: 'Complejo', treatN: 420, controlN: 80, treatProb: 0.38, controlProb: 0.25 },
  ]);

  const randomized = buildStudy([
    { name: 'Estándar', treatN: 250, controlN: 250, treatProb: 0.78, controlProb: 0.65 },
    { name: 'Complejo', treatN: 250, controlN: 250, treatProb: 0.38, controlProb: 0.25 },
  ]);

  return { observational, randomized };
}

// ============================================================================
// 2. Regresión lineal, descenso por gradiente y normalización
// ============================================================================

export function fitLinearOLS(points) {
  if (!points || !points.length) {
    return { w: 0, b: 0, mse: 0, rmse: 0, mae: 0, r2: 0, dummyMse: 0, dummyRmse: 0 };
  }
  const n = points.length;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const mx = mean(xs);
  const my = mean(ys);

  let sxx = 0;
  let sxy = 0;
  let dummySse = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxx += dx * dx;
    sxy += dx * dy;
    dummySse += dy * dy;
  }

  const w = sxx > 1e-12 ? sxy / sxx : 0;
  const b = my - w * mx;

  let sse = 0;
  let sae = 0;
  for (let i = 0; i < n; i++) {
    const err = ys[i] - (w * xs[i] + b);
    sse += err * err;
    sae += Math.abs(err);
  }

  const mse = sse / n;
  const rmse = Math.sqrt(mse);
  const mae = sae / n;
  const dummyMse = dummySse / n;
  const dummyRmse = Math.sqrt(dummyMse);
  const r2 = dummyMse > 1e-12 ? 1 - mse / dummyMse : 1;

  return { w, b, mse, rmse, mae, r2, dummyMse, dummyRmse };
}

export function runGradientDescent(
  points,
  { alpha = 0.05, steps = 40, initW = 0, initB = 0, simultaneous = true, normalize = false } = {}
) {
  const n = points ? points.length : 0;
  if (!n) {
    return {
      history: [{ step: 0, w: initW, b: initB, cost: 0 }],
      diverged: false,
      finalCost: 0,
      finalW: initW,
      finalB: initB,
      scale: { mean: 0, std: 1, normalized: Boolean(normalize) },
    };
  }

  const rawX = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xMean = normalize ? mean(rawX) : 0;
  const xStd = normalize ? stdDev(rawX, xMean) || 1 : 1;
  const xs = normalize ? rawX.map((x) => (x - xMean) / xStd) : rawX;
  const scale = { mean: xMean, std: xStd, normalized: Boolean(normalize) };

  const computeCost = (wVal, bVal) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      const e = wVal * xs[i] + bVal - ys[i];
      s += e * e;
    }
    return s / (2 * n);
  };

  let w = initW;
  let b = initB;
  let cost = computeCost(w, b);
  let diverged = !Number.isFinite(cost) || cost > 1e12;
  const history = [{ step: 0, w: safeNum(w, 0), b: safeNum(b, 0), cost: diverged ? 1e12 : cost }];

  if (!diverged) {
    for (let step = 1; step <= steps; step++) {
      let dw = 0;
      let db = 0;
      for (let i = 0; i < n; i++) {
        const e = w * xs[i] + b - ys[i];
        dw += e * xs[i];
        db += e;
      }
      dw /= n;
      db /= n;

      if (simultaneous) {
        w -= alpha * dw;
        b -= alpha * db;
      } else {
        // Actualización secuencial (no simultánea): b usa el w recién modificado
        w -= alpha * dw;
        let dbSeq = 0;
        for (let i = 0; i < n; i++) {
          dbSeq += w * xs[i] + b - ys[i];
        }
        b -= alpha * (dbSeq / n);
      }

      cost = computeCost(w, b);
      if (!Number.isFinite(w) || !Number.isFinite(b) || !Number.isFinite(cost) || cost > 1e12) {
        diverged = true;
        history.push({
          step,
          w: safeNum(clamp(w, -1e6, 1e6), 0),
          b: safeNum(clamp(b, -1e6, 1e6), 0),
          cost: Infinity,
        });
        cost = Infinity;
        break;
      }
      history.push({ step, w, b, cost });
    }
  }

  return {
    history,
    diverged,
    finalCost: diverged ? Infinity : cost,
    finalW: safeNum(clamp(w, -1e6, 1e6), 0),
    finalB: safeNum(clamp(b, -1e6, 1e6), 0),
    scale,
  };
}

export function normalizeFeatures(rows, mode = 'zscore') {
  if (!rows || !rows.length) {
    return { rows: [], stats: [], spreadRatio: 1 };
  }

  const isArrayRow = Array.isArray(rows[0]);
  const keys = isArrayRow
    ? rows[0].map((_, idx) => idx)
    : Object.keys(rows[0]).filter((k) => typeof rows[0][k] === 'number');

  if (!keys.length) {
    return {
      rows: rows.map((r) => (isArrayRow ? r.slice() : { ...r })),
      stats: [],
      spreadRatio: 1,
    };
  }

  const stats = keys.map((key) => {
    const col = rows.map((r) => Number(r[key]) || 0);
    const mu = mean(col);
    const sd = stdDev(col, mu);
    let minV = Infinity;
    let maxV = -Infinity;
    let maxAbs = 0;
    for (let i = 0; i < col.length; i++) {
      const v = col[i];
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
      if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
    }
    return {
      key,
      mean: mu,
      std: sd || 1,
      min: minV,
      max: maxV,
      maxAbs: maxAbs || 1,
      range: maxV - minV || 1,
    };
  });

  const outRows = rows.map((row) => {
    const copy = isArrayRow ? row.slice() : { ...row };
    for (let j = 0; j < stats.length; j++) {
      const st = stats[j];
      const v = Number(row[st.key]) || 0;
      if (mode === 'none') {
        copy[st.key] = v;
      } else if (mode === 'max') {
        copy[st.key] = v / st.maxAbs;
      } else if (mode === 'mean') {
        copy[st.key] = (v - st.mean) / st.range;
      } else {
        copy[st.key] = (v - st.mean) / st.std;
      }
    }
    return copy;
  });

  // Calcular spreadRatio sobre las columnas ya transformadas
  const spreads = stats
    .map((st) => {
      const vals = outRows.map((r) => Number(r[st.key]) || 0);
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < vals.length; i++) {
        if (vals[i] < lo) lo = vals[i];
        if (vals[i] > hi) hi = vals[i];
      }
      return hi - lo;
    })
    .filter((sp) => sp > 1e-12);

  let spreadRatio = 1;
  if (spreads.length >= 2) {
    const maxS = Math.max(...spreads);
    const minS = Math.min(...spreads);
    spreadRatio = minS > 1e-12 ? maxS / minS : 1;
  }

  return { rows: outRows, stats, spreadRatio };
}

// ============================================================================
// 3. Regresión polinómica con regularización (Ridge, Lasso, Elastic Net)
// ============================================================================

export function fitPolyRidgeLasso(
  train,
  dev,
  { degree = 1, regType = 'none', lambda = 0 } = {}
) {
  const n = train ? train.length : 0;
  const d = Math.max(1, Math.min(12, Math.round(degree)));
  if (!n) {
    return {
      coeffs: new Array(d + 1).fill(0),
      trainMse: 0,
      devMse: 0,
      zeroedCount: d,
      predict: () => 0,
    };
  }

  const ys = train.map((p) => p.y);
  const beta0 = mean(ys);
  const yc = ys.map((y) => y - beta0);

  // Construir y estandarizar columnas polinómicas para estabilidad numérica hasta grado 9+
  const xs = train.map((p) => p.x);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const xCenter = (xMin + xMax) * 0.5;
  const xHalf = Math.max((xMax - xMin) * 0.5, 1e-6);

  const rawColMeans = new Array(d).fill(0);
  const rawColStds = new Array(d).fill(1);
  const Z = Array.from({ length: n }, () => new Array(d).fill(0));

  for (let j = 0; j < d; j++) {
    const power = j + 1;
    const col = new Array(n);
    for (let i = 0; i < n; i++) {
      col[i] = Math.pow((xs[i] - xCenter) / xHalf, power);
    }
    const mu = mean(col);
    const sd = stdDev(col, mu) || 1;
    rawColMeans[j] = mu;
    rawColStds[j] = sd;
    for (let i = 0; i < n; i++) {
      Z[i][j] = (col[i] - mu) / sd;
    }
  }

  const lam = Math.max(0, Number(lambda) || 0);
  let w = new Array(d).fill(0);

  if (regType === 'none' || regType === 'l2') {
    const pen = regType === 'l2' ? lam : 1e-8;
    const A = Array.from({ length: d }, () => new Array(d).fill(0));
    const rhs = new Array(d).fill(0);
    for (let j = 0; j < d; j++) {
      let rSum = 0;
      for (let i = 0; i < n; i++) rSum += Z[i][j] * yc[i];
      rhs[j] = rSum;
      for (let k = j; k < d; k++) {
        let s = 0;
        for (let i = 0; i < n; i++) s += Z[i][j] * Z[i][k];
        if (j === k) s += pen;
        A[j][k] = s;
        A[k][j] = s;
      }
    }
    w = solveLinearSystem(A, rhs);
  } else {
    // Descenso por coordenadas exacto para Lasso (L1) y Elastic Net
    const l1Pen = regType === 'l1' ? lam : 0.5 * lam;
    const l2Pen = regType === 'elastic' ? 0.5 * lam : 0;
    const denom = new Array(d).fill(0);
    for (let j = 0; j < d; j++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += Z[i][j] * Z[i][j];
      denom[j] = s + l2Pen;
    }
    const r = yc.slice();
    const maxIter = 350;
    for (let iter = 0; iter < maxIter; iter++) {
      let maxDelta = 0;
      for (let j = 0; j < d; j++) {
        const oldW = w[j];
        let rho = 0;
        for (let i = 0; i < n; i++) {
          rho += Z[i][j] * (r[i] + Z[i][j] * oldW);
        }
        const newW = denom[j] > 1e-12 ? softThreshold(rho, l1Pen) / denom[j] : 0;
        const delta = newW - oldW;
        if (Math.abs(delta) > 1e-12) {
          w[j] = newW;
          for (let i = 0; i < n; i++) r[i] -= Z[i][j] * delta;
          if (Math.abs(delta) > maxDelta) maxDelta = Math.abs(delta);
        }
      }
      if (maxDelta < 1e-7) break;
    }
  }

  const predict = (x) => {
    const t = clamp((x - xCenter) / xHalf, -4, 4);
    let yHat = beta0;
    for (let j = 0; j < d; j++) {
      const zj = (Math.pow(t, j + 1) - rawColMeans[j]) / rawColStds[j];
      yHat += w[j] * zj;
    }
    return safeNum(yHat, beta0);
  };

  const evalMse = (arr) => {
    if (!arr || !arr.length) return 0;
    let s = 0;
    for (let i = 0; i < arr.length; i++) {
      const err = arr[i].y - predict(arr[i].x);
      s += err * err;
    }
    return s / arr.length;
  };

  const trainMse = evalMse(train);
  const devMse = dev && dev.length ? evalMse(dev) : trainMse;
  const zeroedCount = w.filter((c) => Math.abs(c) < 1e-7).length;

  return {
    coeffs: [beta0, ...w],
    trainMse,
    devMse,
    zeroedCount,
    predict,
  };
}

// ============================================================================
// 4. Regresión logística 2D, matriz de confusión, ROC y calibración
// ============================================================================

export function fitLogistic2D(points, { steps = 120, alpha = 0.25, l2 = 0 } = {}) {
  if (!points || !points.length) {
    return {
      w1: 0,
      w2: 0,
      b: 0,
      lossHistory: [Math.log(2)],
      predictProb: () => 0.5,
      accuracy: 0,
    };
  }

  const n = points.length;
  let w1 = 0;
  let w2 = 0;
  let b = 0;
  const lossHistory = [];
  const eps = 1e-9;

  for (let step = 0; step < steps; step++) {
    let dw1 = 0;
    let dw2 = 0;
    let db = 0;
    let loss = 0;

    for (let i = 0; i < n; i++) {
      const p = points[i];
      const y = p.label ? 1 : 0;
      const pHat = sigmoid(w1 * p.x + w2 * p.y + b);
      const diff = pHat - y;
      dw1 += diff * p.x;
      dw2 += diff * p.y;
      db += diff;
      loss += -(y * Math.log(pHat + eps) + (1 - y) * Math.log(1 - pHat + eps));
    }

    loss = loss / n + (l2 / (2 * n)) * (w1 * w1 + w2 * w2);
    lossHistory.push(safeNum(loss, 0));

    w1 -= alpha * (dw1 / n + (l2 / n) * w1);
    w2 -= alpha * (dw2 / n + (l2 / n) * w2);
    b -= alpha * (db / n);

    w1 = clamp(w1, -50, 50);
    w2 = clamp(w2, -50, 50);
    b = clamp(b, -50, 50);
  }

  const predictProb = (x, y) => sigmoid(w1 * x + w2 * y + b);
  let correct = 0;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const pred = predictProb(p.x, p.y) >= 0.5 ? 1 : 0;
    if (pred === (p.label ? 1 : 0)) correct++;
  }

  return { w1, w2, b, lossHistory, predictProb, accuracy: correct / n };
}

export function confusionMetrics(samples, threshold = 0.5, { costFP = 1, costFN = 10 } = {}) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (let i = 0; i < samples.length; i++) {
    const y = samples[i].y ? 1 : 0;
    const pred = samples[i].p >= threshold ? 1 : 0;
    if (pred === 1 && y === 1) tp++;
    else if (pred === 1 && y === 0) fp++;
    else if (pred === 0 && y === 0) tn++;
    else fn++;
  }

  const total = tp + fp + tn + fn;
  const accuracy = total ? (tp + tn) / total : 0;
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const tpr = recall;
  const fpr = fp + tn ? fp / (fp + tn) : 0;
  const totalCost = fp * costFP + fn * costFN;

  return { tp, fp, tn, fn, accuracy, precision, recall, f1, fpr, tpr, totalCost };
}

export function computeROC(samples, steps = 50) {
  if (!samples || !samples.length) {
    return {
      points: [
        { thr: 1, fpr: 0, tpr: 0 },
        { thr: 0, fpr: 1, tpr: 1 },
      ],
      auc: 0.5,
    };
  }

  const nSteps = Math.max(5, steps);
  const points = [{ thr: 1.0001, fpr: 0, tpr: 0 }];
  for (let i = 0; i <= nSteps; i++) {
    const thr = 1 - i / nSteps;
    const m = confusionMetrics(samples, thr);
    points.push({ thr, fpr: m.fpr, tpr: m.tpr });
  }
  points.push({ thr: -0.0001, fpr: 1, tpr: 1 });

  points.sort((a, b) => (a.fpr !== b.fpr ? a.fpr - b.fpr : a.tpr - b.tpr));

  let auc = 0;
  for (let i = 1; i < points.length; i++) {
    const p1 = points[i - 1];
    const p2 = points[i];
    auc += (p2.fpr - p1.fpr) * (p1.tpr + p2.tpr) * 0.5;
  }

  return { points, auc: clamp(auc, 0, 1) };
}

export function computeCalibrationBins(samples, bins = 6, method = 'none') {
  if (!samples || !samples.length) {
    return { bins: [], brier: 0, ece: 0 };
  }

  const n = samples.length;
  const ys = samples.map((s) => (s.y ? 1 : 0));
  const rawLogits = samples.map((s) => logit(s.p));
  let calProbs = samples.map((s) => clamp(s.p, 1e-6, 1 - 1e-6));

  if (method === 'platt') {
    // Platt Scaling mediante Newton-Raphson 2D regularizado (a alrededor de 1, b alrededor de 0)
    let a = 1;
    let b = 0;
    const reg = 0.05;
    for (let it = 0; it < 15; it++) {
      let ga = reg * (a - 1);
      let gb = reg * b;
      let haa = reg;
      let hab = 0;
      let hbb = reg;
      for (let i = 0; i < n; i++) {
        const z = rawLogits[i];
        const p = sigmoid(a * z + b);
        const diff = p - ys[i];
        const w = Math.max(1e-6, p * (1 - p));
        ga += diff * z;
        gb += diff;
        haa += w * z * z;
        hab += w * z;
        hbb += w;
      }
      const det = haa * hbb - hab * hab;
      if (Math.abs(det) < 1e-12) break;
      const da = (hbb * ga - hab * gb) / det;
      const db = (-hab * ga + haa * gb) / det;
      a = clamp(a - da, 0.05, 8);
      b = clamp(b - db, -6, 6);
      if (Math.abs(da) < 1e-6 && Math.abs(db) < 1e-6) break;
    }
    calProbs = rawLogits.map((z) => clamp(sigmoid(a * z + b), 1e-6, 1 - 1e-6));
  } else if (method === 'temp') {
    // Temperature Scaling: minimiza NLL respecto a T en [0.1, 10] por búsqueda áurea
    const nllForT = (T) => {
      let loss = 0;
      for (let i = 0; i < n; i++) {
        const p = clamp(sigmoid(rawLogits[i] / T), 1e-7, 1 - 1e-7);
        loss += -(ys[i] * Math.log(p) + (1 - ys[i]) * Math.log(1 - p));
      }
      return loss;
    };
    let lo = 0.1;
    let hi = 10.0;
    const phi = (Math.sqrt(5) - 1) / 2;
    let x1 = hi - phi * (hi - lo);
    let x2 = lo + phi * (hi - lo);
    let f1 = nllForT(x1);
    let f2 = nllForT(x2);
    for (let it = 0; it < 28; it++) {
      if (f1 > f2) {
        lo = x1;
        x1 = x2;
        f1 = f2;
        x2 = lo + phi * (hi - lo);
        f2 = nllForT(x2);
      } else {
        hi = x2;
        x2 = x1;
        f2 = f1;
        x1 = hi - phi * (hi - lo);
        f1 = nllForT(x1);
      }
    }
    const bestT = (lo + hi) * 0.5;
    calProbs = rawLogits.map((z) => clamp(sigmoid(z / bestT), 1e-6, 1 - 1e-6));
  }

  const numBins = Math.max(2, Math.round(bins));
  const buckets = Array.from({ length: numBins }, (_, i) => ({
    lo: i / numBins,
    hi: (i + 1) / numBins,
    sumPred: 0,
    sumPos: 0,
    count: 0,
  }));

  let brierSum = 0;
  for (let i = 0; i < n; i++) {
    const p = calProbs[i];
    const y = ys[i];
    brierSum += (p - y) * (p - y);
    const idx = Math.min(numBins - 1, Math.floor(p * numBins));
    buckets[idx].sumPred += p;
    buckets[idx].sumPos += y;
    buckets[idx].count++;
  }

  let ece = 0;
  const outBins = buckets.map((bk) => {
    const meanPred = bk.count ? bk.sumPred / bk.count : (bk.lo + bk.hi) * 0.5;
    const fracPos = bk.count ? bk.sumPos / bk.count : 0;
    if (bk.count) {
      ece += (bk.count / n) * Math.abs(fracPos - meanPred);
    }
    return {
      lo: bk.lo,
      hi: bk.hi,
      meanPred,
      fracPos,
      count: bk.count,
    };
  });

  return { bins: outBins, brier: brierSum / n, ece };
}

// ============================================================================
// 5. Fuga de datos (Data Leakage) y validación cruzada
// ============================================================================

export function evaluateLeakageExperiment(
  seed = 42,
  { n = 80, p = 200, topK = 12, leaky = true } = {}
) {
  const rng = mulberry32(seed);
  const k = Math.max(1, Math.min(topK, p));

  const genNoiseSet = (rows) => {
    const y = new Array(rows);
    const half = Math.floor(rows / 2);
    for (let i = 0; i < rows; i++) y[i] = i < half ? 1 : 0;
    const yShuf = shuffle(rng, y);
    const X = Array.from({ length: rows }, () => {
      const row = new Float64Array(p);
      for (let j = 0; j < p; j++) row[j] = randNorm(rng, 0, 1);
      return row;
    });
    return { X, y: yShuf };
  };

  const data = genNoiseSet(n);
  const testSet = genNoiseSet(200);

  const selectTopKCols = (X, y, indices) => {
    const m = indices.length;
    let sumY = 0;
    for (let i = 0; i < m; i++) sumY += y[indices[i]];
    const meanY = sumY / m;
    let varY = 0;
    for (let i = 0; i < m; i++) {
      const dy = y[indices[i]] - meanY;
      varY += dy * dy;
    }
    const denomY = Math.sqrt(varY) || 1;

    const scores = new Array(p);
    for (let j = 0; j < p; j++) {
      let sx = 0;
      for (let i = 0; i < m; i++) sx += X[indices[i]][j];
      const mx = sx / m;
      let cov = 0;
      let vx = 0;
      for (let i = 0; i < m; i++) {
        const idx = indices[i];
        const dx = X[idx][j] - mx;
        cov += dx * (y[idx] - meanY);
        vx += dx * dx;
      }
      const r = Math.abs(cov / ((Math.sqrt(vx) || 1) * denomY));
      scores[j] = { j, r };
    }
    scores.sort((a, b) => b.r - a.r);
    return scores.slice(0, k).map((s) => s.j);
  };

  const fitCentroidAndPredict = (Xtr, ytr, trIdx, cols, Xev, evIdx) => {
    const weights = new Float64Array(cols.length);
    const mids = new Float64Array(cols.length);
    for (let c = 0; c < cols.length; c++) {
      const j = cols[c];
      let s0 = 0;
      let n0 = 0;
      let s1 = 0;
      let n1 = 0;
      for (let i = 0; i < trIdx.length; i++) {
        const idx = trIdx[i];
        if (ytr[idx] === 1) {
          s1 += Xtr[idx][j];
          n1++;
        } else {
          s0 += Xtr[idx][j];
          n0++;
        }
      }
      const m0 = n0 ? s0 / n0 : 0;
      const m1 = n1 ? s1 / n1 : 0;
      weights[c] = m1 - m0;
      mids[c] = (m1 + m0) * 0.5;
    }

    const preds = new Array(evIdx.length);
    for (let i = 0; i < evIdx.length; i++) {
      const row = Xev[evIdx[i]];
      let score = 0;
      for (let c = 0; c < cols.length; c++) {
        score += weights[c] * (row[cols[c]] - mids[c]);
      }
      preds[i] = score >= 0 ? 1 : 0;
    }
    return preds;
  };

  const allIdx = Array.from({ length: n }, (_, i) => i);
  const shuffledIdx = shuffle(rng, allIdx);
  const nFolds = 5;
  const globalCols = leaky ? selectTopKCols(data.X, data.y, allIdx) : null;

  let cvCorrect = 0;
  for (let f = 0; f < nFolds; f++) {
    const start = Math.floor((f * n) / nFolds);
    const end = Math.floor(((f + 1) * n) / nFolds);
    const valIdx = shuffledIdx.slice(start, end);
    const trIdx = shuffledIdx.slice(0, start).concat(shuffledIdx.slice(end));
    const cols = leaky ? globalCols : selectTopKCols(data.X, data.y, trIdx);
    const preds = fitCentroidAndPredict(data.X, data.y, trIdx, cols, data.X, valIdx);
    for (let i = 0; i < valIdx.length; i++) {
      if (preds[i] === data.y[valIdx[i]]) cvCorrect++;
    }
  }

  // Precisión verdadera en conjunto externo completamente virgen (ruido puro => ~50%)
  const fullCols = selectTopKCols(data.X, data.y, allIdx);
  const testIdx = Array.from({ length: testSet.y.length }, (_, i) => i);
  const testPreds = fitCentroidAndPredict(data.X, data.y, allIdx, fullCols, testSet.X, testIdx);
  let trueCorrect = 0;
  for (let i = 0; i < testIdx.length; i++) {
    if (testPreds[i] === testSet.y[i]) trueCorrect++;
  }

  return {
    cvAcc: cvCorrect / n,
    trueAcc: trueCorrect / testSet.y.length,
    leaky: Boolean(leaky),
  };
}

export function kFoldEval(points, { k = 5, mode = 'random', seed = 1 } = {}) {
  const n = points ? points.length : 0;
  if (n < 4) {
    return { folds: [], meanRmse: 0, stdRmse: 0, leakageDetected: false };
  }

  const kEff = Math.max(2, Math.min(k, n - 1));
  const rng = mulberry32(seed);
  const folds = [];

  const hasExplicitGroup = points.some((pt) => pt.group !== undefined);
  const hasExplicitTime = points.some((pt) => pt.t !== undefined);

  // Detección de autocorrelación temporal fuerte si no hay campo t explícito
  let lag1Corr = 0;
  if (n >= 6) {
    const ys = points.map((pt) => pt.y);
    const my = mean(ys);
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      den += (ys[i] - my) * (ys[i] - my);
      if (i > 0) num += (ys[i] - my) * (ys[i - 1] - my);
    }
    lag1Corr = den > 1e-12 ? num / den : 0;
  }

  const evalFold = (foldIdx, trainIdx, valIdx) => {
    const tr = trainIdx.map((i) => points[i]);
    const va = valIdx.map((i) => points[i]);
    const ols = fitLinearOLS(tr);
    let sse = 0;
    for (let i = 0; i < va.length; i++) {
      const err = va[i].y - (ols.w * va[i].x + ols.b);
      sse += err * err;
    }
    const rmse = va.length ? Math.sqrt(sse / va.length) : 0;
    return { fold: foldIdx, trainSize: tr.length, valSize: va.length, rmse, valIndices: valIdx };
  };

  let leakageDetected = false;

  if (mode === 'temporal') {
    const ordered = Array.from({ length: n }, (_, i) => i).sort((a, b) =>
      hasExplicitTime ? points[a].t - points[b].t : a - b
    );
    const chunks = kEff + 1;
    for (let f = 0; f < kEff; f++) {
      const trEnd = Math.max(2, Math.floor(((f + 1) * n) / chunks));
      const vaEnd = Math.min(n, Math.floor(((f + 2) * n) / chunks));
      if (vaEnd <= trEnd) continue;
      folds.push(evalFold(f, ordered.slice(0, trEnd), ordered.slice(trEnd, vaEnd)));
    }
    leakageDetected = false;
  } else if (mode === 'group') {
    const groupMap = new Map();
    if (hasExplicitGroup) {
      for (let i = 0; i < n; i++) {
        const g = points[i].group;
        if (!groupMap.has(g)) groupMap.set(g, []);
        groupMap.get(g).push(i);
      }
    } else {
      const sortedByX = Array.from({ length: n }, (_, i) => i).sort(
        (a, b) => points[a].x - points[b].x
      );
      for (let i = 0; i < n; i++) {
        const g = Math.min(kEff - 1, Math.floor((i * kEff) / n));
        if (!groupMap.has(g)) groupMap.set(g, []);
        groupMap.get(g).push(sortedByX[i]);
      }
    }
    const groups = shuffle(rng, Array.from(groupMap.keys()));
    const kGrp = Math.min(kEff, groups.length);
    for (let f = 0; f < kGrp; f++) {
      const valSet = new Set();
      for (let gi = f; gi < groups.length; gi += kGrp) {
        const members = groupMap.get(groups[gi]);
        for (let m = 0; m < members.length; m++) valSet.add(members[m]);
      }
      const trIdx = [];
      const vaIdx = [];
      for (let i = 0; i < n; i++) {
        if (valSet.has(i)) vaIdx.push(i);
        else trIdx.push(i);
      }
      if (trIdx.length >= 2 && vaIdx.length >= 1) folds.push(evalFold(f, trIdx, vaIdx));
    }
    leakageDetected = false;
  } else {
    const indices = shuffle(
      rng,
      Array.from({ length: n }, (_, i) => i)
    );
    let groupOverlap = false;
    for (let f = 0; f < kEff; f++) {
      const start = Math.floor((f * n) / kEff);
      const end = Math.floor(((f + 1) * n) / kEff);
      const vaIdx = indices.slice(start, end);
      const trIdx = indices.slice(0, start).concat(indices.slice(end));
      if (hasExplicitGroup && !groupOverlap) {
        const trGroups = new Set(trIdx.map((i) => points[i].group));
        if (vaIdx.some((i) => trGroups.has(points[i].group))) groupOverlap = true;
      }
      folds.push(evalFold(f, trIdx, vaIdx));
    }
    leakageDetected = groupOverlap || hasExplicitTime || lag1Corr > 0.65;
  }

  const rmses = folds.map((f) => f.rmse);
  const meanRmse = mean(rmses);
  const stdRmse = stdDev(rmses, meanRmse);

  return { folds, meanRmse, stdRmse, leakageDetected };
}

// ============================================================================
// 6. Funciones de impureza y Árboles de Decisión / Ensembles
// ============================================================================

export function entropy(counts) {
  let total = 0;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] > 0) total += counts[i];
  }
  if (total <= 0) return 0;
  let h = 0;
  for (let i = 0; i < counts.length; i++) {
    const c = counts[i];
    if (c > 0) {
      const p = c / total;
      h -= p * Math.log2(p);
    }
  }
  return Math.max(0, h);
}

export function gini(counts) {
  let total = 0;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] > 0) total += counts[i];
  }
  if (total <= 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < counts.length; i++) {
    const c = counts[i];
    if (c > 0) {
      const p = c / total;
      sumSq += p * p;
    }
  }
  return Math.max(0, 1 - sumSq);
}

export function variance(vals) {
  if (!vals || !vals.length) return 0;
  const mu = mean(vals);
  let s = 0;
  for (let i = 0; i < vals.length; i++) {
    const d = vals[i] - mu;
    s += d * d;
  }
  return s / vals.length;
}

function makeLeafNode(targets, task, impurity) {
  if (task === 'reg') {
    return {
      leaf: true,
      value: mean(targets),
      count: targets.length,
      impurity,
    };
  }
  const map = getCountsMap(targets);
  let bestLabel = 0;
  let bestCount = -1;
  const probs = {};
  for (const [lbl, cnt] of map.entries()) {
    probs[lbl] = cnt / targets.length;
    if (cnt > bestCount || (cnt === bestCount && lbl < bestLabel)) {
      bestCount = cnt;
      bestLabel = lbl;
    }
  }
  return {
    leaf: true,
    value: bestLabel,
    probs,
    count: targets.length,
    impurity,
  };
}

function predictTreeNode(node, x, y) {
  let cur = node;
  while (cur && !cur.leaf) {
    const featVal = cur.feature === 'x' ? x : y;
    cur = featVal <= cur.threshold ? cur.left : cur.right;
  }
  return cur ? cur.value : 0;
}

function predictTreeNodeProbs(node, x, y) {
  let cur = node;
  while (cur && !cur.leaf) {
    const featVal = cur.feature === 'x' ? x : y;
    cur = featVal <= cur.threshold ? cur.left : cur.right;
  }
  return cur && cur.probs ? cur.probs : { [cur ? cur.value : 0]: 1 };
}

export function fitDecisionTree(
  points,
  { maxDepth = 3, minSamples = 3, criterion = 'entropy', task = 'class' } = {}
) {
  if (!points || !points.length) {
    const emptyLeaf = { leaf: true, value: 0, count: 0, impurity: 0, probs: { 0: 1 } };
    return {
      tree: emptyLeaf,
      depth: 0,
      leaves: 1,
      predict: () => 0,
      rootSplitGain: 0,
      rootWeightedImpurity: 0,
    };
  }

  const is1DReg =
    task === 'reg' && points.every((p) => p.target === undefined && p.label === undefined);
  const features = is1DReg ? ['x'] : ['x', 'y'];

  // Codificar etiquetas de clase una sola vez para escaneo O(n) sin crear Maps por umbral
  const classList = [];
  const classToIdx = new Map();
  if (task === 'class') {
    for (let i = 0; i < points.length; i++) {
      const lbl = getPointTarget(points[i], 'class');
      if (!classToIdx.has(lbl)) {
        classToIdx.set(lbl, classList.length);
        classList.push(lbl);
      }
    }
  }
  const nClasses = classList.length;

  const impFromCounts = (counts, total) => {
    if (total <= 0) return 0;
    if (criterion === 'gini') {
      let sumSq = 0;
      for (let c = 0; c < nClasses; c++) {
        const cnt = counts[c];
        if (cnt > 0) {
          const p = cnt / total;
          sumSq += p * p;
        }
      }
      return Math.max(0, 1 - sumSq);
    }
    let h = 0;
    for (let c = 0; c < nClasses; c++) {
      const cnt = counts[c];
      if (cnt > 0) {
        const p = cnt / total;
        h -= p * Math.log2(p);
      }
    }
    return Math.max(0, h);
  };

  let maxActualDepth = 0;
  let leafCount = 0;

  const build = (subset, depth) => {
    const m = subset.length;
    const targets = new Array(m);
    for (let i = 0; i < m; i++) targets[i] = getPointTarget(subset[i], task);

    let parentImp = 0;
    const totalCounts = task === 'class' ? new Int32Array(nClasses) : null;
    let totalSum = 0;
    let totalSumSq = 0;

    if (task === 'class') {
      for (let i = 0; i < m; i++) totalCounts[classToIdx.get(targets[i])]++;
      parentImp = impFromCounts(totalCounts, m);
    } else {
      for (let i = 0; i < m; i++) {
        const v = targets[i];
        totalSum += v;
        totalSumSq += v * v;
      }
      const mu = m ? totalSum / m : 0;
      parentImp = m ? Math.max(0, totalSumSq / m - mu * mu) : 0;
    }

    if (depth >= maxDepth || m < minSamples || parentImp <= 1e-12) {
      if (depth > maxActualDepth) maxActualDepth = depth;
      leafCount++;
      return makeLeafNode(targets, task, parentImp);
    }

    let bestFeat = null;
    let bestThr = 0;
    let bestWeightedImp = Infinity;
    let bestOrder = null;
    let bestSplitPos = 0;

    const baseIdx = Array.from({ length: m }, (_, i) => i);

    for (let fi = 0; fi < features.length; fi++) {
      const feat = features[fi];
      const order = baseIdx.slice().sort((a, b) => subset[a][feat] - subset[b][feat]);

      if (task === 'class') {
        const leftCounts = new Int32Array(nClasses);
        const rightCounts = totalCounts.slice();
        for (let i = 0; i < m - 1; i++) {
          const idx = order[i];
          const cls = classToIdx.get(targets[idx]);
          leftCounts[cls]++;
          rightCounts[cls]--;

          const vCurr = subset[idx][feat];
          const vNext = subset[order[i + 1]][feat];
          if (vNext - vCurr <= 1e-12) continue;

          const nL = i + 1;
          const nR = m - nL;
          const wImp =
            (nL / m) * impFromCounts(leftCounts, nL) +
            (nR / m) * impFromCounts(rightCounts, nR);
          if (wImp < bestWeightedImp - 1e-12) {
            bestWeightedImp = wImp;
            bestFeat = feat;
            bestThr = (vCurr + vNext) * 0.5;
            bestOrder = order;
            bestSplitPos = i + 1;
          }
        }
      } else {
        let sumL = 0;
        let sumSqL = 0;
        for (let i = 0; i < m - 1; i++) {
          const idx = order[i];
          const tVal = targets[idx];
          sumL += tVal;
          sumSqL += tVal * tVal;

          const vCurr = subset[idx][feat];
          const vNext = subset[order[i + 1]][feat];
          if (vNext - vCurr <= 1e-12) continue;

          const nL = i + 1;
          const nR = m - nL;
          const sumR = totalSum - sumL;
          const sumSqR = totalSumSq - sumSqL;
          const muL = sumL / nL;
          const muR = sumR / nR;
          const varL = Math.max(0, sumSqL / nL - muL * muL);
          const varR = Math.max(0, sumSqR / nR - muR * muR);
          const wImp = (nL / m) * varL + (nR / m) * varR;
          if (wImp < bestWeightedImp - 1e-12) {
            bestWeightedImp = wImp;
            bestFeat = feat;
            bestThr = (vCurr + vNext) * 0.5;
            bestOrder = order;
            bestSplitPos = i + 1;
          }
        }
      }
    }

    const gain = bestFeat !== null ? Math.max(0, parentImp - bestWeightedImp) : 0;
    if (bestFeat === null || gain <= 1e-12) {
      if (depth > maxActualDepth) maxActualDepth = depth;
      leafCount++;
      return makeLeafNode(targets, task, parentImp);
    }

    const bestLeft = new Array(bestSplitPos);
    const bestRight = new Array(m - bestSplitPos);
    for (let i = 0; i < bestSplitPos; i++) bestLeft[i] = subset[bestOrder[i]];
    for (let i = bestSplitPos; i < m; i++) bestRight[i - bestSplitPos] = subset[bestOrder[i]];

    return {
      leaf: false,
      feature: bestFeat,
      threshold: bestThr,
      gain,
      weightedImpurity: bestWeightedImp,
      impurity: parentImp,
      count: m,
      left: build(bestLeft, depth + 1),
      right: build(bestRight, depth + 1),
    };
  };

  const tree = build(points, 0);
  const predict = (x, y = 0) => predictTreeNode(tree, x, y);

  return {
    tree,
    depth: maxActualDepth,
    leaves: leafCount,
    predict,
    rootSplitGain: tree.leaf ? 0 : tree.gain,
    rootWeightedImpurity: tree.leaf ? tree.impurity : tree.weightedImpurity,
  };
}

export function fitRandomForest(
  points,
  { nTrees = 15, maxDepth = 3, seed = 1, task = 'class' } = {}
) {
  if (!points || !points.length) {
    return { trees: [], predict: () => 0, accuracy: 0 };
  }

  const rng = mulberry32(seed);
  const n = points.length;
  const trees = [];

  for (let t = 0; t < nTrees; t++) {
    // Bootstrap real con reemplazo
    const boot = new Array(n);
    for (let i = 0; i < n; i++) {
      boot[i] = points[Math.floor(rng() * n)];
    }
    const model = fitDecisionTree(boot, {
      maxDepth,
      minSamples: 2,
      criterion: 'gini',
      task,
    });
    trees.push(model);
  }

  const predict = (x, y = 0) => {
    if (!trees.length) return 0;
    if (task === 'reg') {
      let s = 0;
      for (let i = 0; i < trees.length; i++) s += trees[i].predict(x, y);
      return s / trees.length;
    }
    const votes = new Map();
    for (let i = 0; i < trees.length; i++) {
      const lbl = trees[i].predict(x, y);
      votes.set(lbl, (votes.get(lbl) || 0) + 1);
    }
    let bestLbl = 0;
    let bestCnt = -1;
    for (const [lbl, cnt] of votes.entries()) {
      if (cnt > bestCnt || (cnt === bestCnt && lbl < bestLbl)) {
        bestCnt = cnt;
        bestLbl = lbl;
      }
    }
    return bestLbl;
  };

  let accuracy = 0;
  if (task === 'class') {
    let ok = 0;
    for (let i = 0; i < n; i++) {
      if (predict(points[i].x, points[i].y) === points[i].label) ok++;
    }
    accuracy = ok / n;
  } else {
    const ys = points.map((p) => getPointTarget(p, 'reg'));
    const my = mean(ys);
    let sse = 0;
    let sst = 0;
    for (let i = 0; i < n; i++) {
      const err = ys[i] - predict(points[i].x, points[i].y);
      sse += err * err;
      sst += (ys[i] - my) * (ys[i] - my);
    }
    accuracy = sst > 1e-12 ? Math.max(0, 1 - sse / sst) : 1;
  }

  return { trees, predict, accuracy };
}

function updateClassificationLeafNewton(node, indices, points, residuals, probs) {
  if (!indices.length) return;
  if (node.leaf) {
    let num = 0;
    let den = 0;
    for (let k = 0; k < indices.length; k++) {
      const idx = indices[k];
      num += residuals[idx];
      den += probs[idx] * (1 - probs[idx]);
    }
    // Paso de Newton amortiguado para log-loss usando los residuos y - p
    node.value = clamp(num / (den + 0.5), -3, 3);
    return;
  }
  const leftIdx = [];
  const rightIdx = [];
  for (let k = 0; k < indices.length; k++) {
    const idx = indices[k];
    const fv = node.feature === 'x' ? points[idx].x : points[idx].y;
    if (fv <= node.threshold) leftIdx.push(idx);
    else rightIdx.push(idx);
  }
  updateClassificationLeafNewton(node.left, leftIdx, points, residuals, probs);
  updateClassificationLeafNewton(node.right, rightIdx, points, residuals, probs);
}

export function fitGradientBoosting(
  points,
  { nTrees = 10, lr = 0.35, maxDepth = 2, task = 'class' } = {}
) {
  if (!points || !points.length) {
    return {
      trees: [],
      baseLogit: 0,
      predict: () => 0,
      residualsNormHistory: [0],
      accuracy: 0,
    };
  }

  const n = points.length;
  const ys = points.map((p) => (task === 'class' ? (p.label ? 1 : 0) : getPointTarget(p, 'reg')));
  const is1DReg =
    task === 'reg' && points.every((p) => p.target === undefined && p.label === undefined);

  let baseLogit = 0;
  if (task === 'class') {
    const p0 = clamp(mean(ys), 1e-4, 1 - 1e-4);
    baseLogit = Math.log(p0 / (1 - p0));
  } else {
    baseLogit = mean(ys);
  }

  const F = new Float64Array(n);
  F.fill(baseLogit);
  const trees = [];
  const residualsNormHistory = [];

  const computeResInfo = () => {
    const probs = new Float64Array(n);
    const res = new Float64Array(n);
    let sqSum = 0;
    for (let i = 0; i < n; i++) {
      if (task === 'class') {
        const p = sigmoid(F[i]);
        probs[i] = p;
        res[i] = ys[i] - p;
      } else {
        res[i] = ys[i] - F[i];
      }
      sqSum += res[i] * res[i];
    }
    return { probs, res, norm: Math.sqrt(sqSum) };
  };

  let cur = computeResInfo();
  residualsNormHistory.push(cur.norm);

  for (let t = 0; t < nTrees; t++) {
    // Regla dura: cada árbol se ajusta a los residuos / gradientes negativos (y - p o y - F)
    const resPoints = points.map((pt, i) =>
      is1DReg
        ? { x: pt.x, y: cur.res[i] }
        : { x: pt.x, y: pt.y, target: cur.res[i] }
    );
    const treeModel = fitDecisionTree(resPoints, {
      maxDepth,
      minSamples: 2,
      task: 'reg',
    });

    if (task === 'class') {
      const allIdx = Array.from({ length: n }, (_, i) => i);
      updateClassificationLeafNewton(treeModel.tree, allIdx, points, cur.res, cur.probs);
    }

    for (let i = 0; i < n; i++) {
      F[i] += lr * treeModel.predict(points[i].x, points[i].y);
    }
    trees.push(treeModel);
    cur = computeResInfo();
    residualsNormHistory.push(cur.norm);
  }

  const rawPredict = (x, y = 0) => {
    let score = baseLogit;
    for (let t = 0; t < trees.length; t++) {
      score += lr * trees[t].predict(x, y);
    }
    return score;
  };

  const predict = (x, y = 0) => {
    const score = rawPredict(x, y);
    if (task === 'class') return sigmoid(score) >= 0.5 ? 1 : 0;
    return score;
  };

  let accuracy = 0;
  if (task === 'class') {
    let ok = 0;
    for (let i = 0; i < n; i++) {
      if (predict(points[i].x, points[i].y) === ys[i]) ok++;
    }
    accuracy = ok / n;
  } else {
    const my = mean(ys);
    let sse = 0;
    let sst = 0;
    for (let i = 0; i < n; i++) {
      const e = ys[i] - rawPredict(points[i].x, points[i].y);
      sse += e * e;
      sst += (ys[i] - my) * (ys[i] - my);
    }
    accuracy = sst > 1e-12 ? Math.max(0, 1 - sse / sst) : 1;
  }

  return { trees, baseLogit, predict, residualsNormHistory, accuracy };
}

// ============================================================================
// 7. kNN, Naive Bayes, SVM (SMO lineal y RBF) y Ensemble / Stacking
// ============================================================================

export function predictKNN(train, x, y, k = 5) {
  if (!train || !train.length) {
    return { label: 0, probs: { 0: 1 }, neighbors: [] };
  }

  const dists = train.map((pt) => ({
    x: pt.x,
    y: pt.y,
    label: pt.label,
    dist: Math.hypot(pt.x - x, pt.y - y),
  }));
  dists.sort((a, b) => a.dist - b.dist);

  const kEff = Math.max(1, Math.min(Math.round(k), train.length));
  const neighbors = dists.slice(0, kEff);
  const votes = new Map();
  const distSums = new Map();
  for (let i = 0; i < neighbors.length; i++) {
    const nb = neighbors[i];
    votes.set(nb.label, (votes.get(nb.label) || 0) + 1);
    distSums.set(nb.label, (distSums.get(nb.label) || 0) + nb.dist);
  }

  const probs = {};
  let bestLbl = neighbors[0].label;
  let bestCnt = -1;
  let bestDistSum = Infinity;
  for (const [lbl, cnt] of votes.entries()) {
    probs[lbl] = cnt / kEff;
    const ds = distSums.get(lbl);
    if (cnt > bestCnt || (cnt === bestCnt && ds < bestDistSum)) {
      bestCnt = cnt;
      bestDistSum = ds;
      bestLbl = lbl;
    }
  }

  return { label: bestLbl, probs, neighbors };
}

export function fitNaiveBayes(train) {
  if (!train || !train.length) {
    return {
      predict: () => 0,
      predictProb: () => 0.5,
      priors: { 0: 1 },
      stats: {},
    };
  }

  const groups = new Map();
  for (let i = 0; i < train.length; i++) {
    const pt = train[i];
    if (!groups.has(pt.label)) groups.set(pt.label, []);
    groups.get(pt.label).push(pt);
  }

  const priors = {};
  const stats = {};
  const classes = Array.from(groups.keys()).sort((a, b) => a - b);
  for (let c = 0; c < classes.length; c++) {
    const lbl = classes[c];
    const pts = groups.get(lbl);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const mx = mean(xs);
    const my = mean(ys);
    priors[lbl] = pts.length / train.length;
    stats[lbl] = {
      meanX: mx,
      varX: Math.max(variance(xs), 1e-6),
      meanY: my,
      varY: Math.max(variance(ys), 1e-6),
      count: pts.length,
    };
  }

  const logGauss = (val, mu, v) => -0.5 * (Math.log(2 * Math.PI * v) + ((val - mu) * (val - mu)) / v);

  const posteriors = (x, y) => {
    const logPs = classes.map((lbl) => {
      const st = stats[lbl];
      return Math.log(priors[lbl] + 1e-12) + logGauss(x, st.meanX, st.varX) + logGauss(y, st.meanY, st.varY);
    });
    const maxLog = Math.max(...logPs);
    const exps = logPs.map((lp) => Math.exp(lp - maxLog));
    const sumExp = exps.reduce((a, b) => a + b, 0) || 1;
    const out = {};
    for (let i = 0; i < classes.length; i++) {
      out[classes[i]] = exps[i] / sumExp;
    }
    return out;
  };

  const predictProb = (x, y) => {
    const ps = posteriors(x, y);
    if (ps[1] !== undefined) return ps[1];
    return ps[classes[classes.length - 1]] ?? 0;
  };

  const predict = (x, y) => {
    const ps = posteriors(x, y);
    let bestLbl = classes[0];
    let bestP = -1;
    for (let i = 0; i < classes.length; i++) {
      const lbl = classes[i];
      if (ps[lbl] > bestP) {
        bestP = ps[lbl];
        bestLbl = lbl;
      }
    }
    return bestLbl;
  };

  return { predict, predictProb, priors, stats };
}

export function fitSVM2D(train, { C = 1.0, kernel = 'linear', gamma = 0.5 } = {}) {
  if (!train || !train.length) {
    return { predict: () => 0, margin: 0, supportCount: 0, accuracy: 0 };
  }

  const n = train.length;
  const xs = train.map((p) => p.x);
  const ys = train.map((p) => p.y);
  const t = train.map((p) => (p.label ? 1 : -1));
  const cVal = Math.max(1e-3, Number(C) || 1.0);
  const gVal = Math.max(1e-4, Number(gamma) || 0.5);

  const kFunc = (x1, y1, x2, y2) => {
    if (kernel === 'rbf') {
      const dx = x1 - x2;
      const dy = y1 - y2;
      return Math.exp(-gVal * (dx * dx + dy * dy));
    }
    return x1 * x2 + y1 * y2;
  };

  const K = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const kv = kFunc(xs[i], ys[i], xs[j], ys[j]);
      K[i][j] = kv;
      K[j][i] = kv;
    }
  }

  const alphas = new Float64Array(n);
  const fCache = new Float64Array(n);
  let b = 0;
  const tol = 1e-3;
  let passes = 0;
  const maxPasses = 15;
  let totalIters = 0;
  const maxTotalIters = 150;

  const tryPair = (i, j, Ei) => {
    const ai = alphas[i];
    const aj = alphas[j];
    let L;
    let H;
    if (t[i] !== t[j]) {
      L = Math.max(0, aj - ai);
      H = Math.min(cVal, cVal + aj - ai);
    } else {
      L = Math.max(0, ai + aj - cVal);
      H = Math.min(cVal, ai + aj);
    }
    if (H - L < 1e-10) return false;

    const eta = 2 * K[i][j] - K[i][i] - K[j][j];
    if (eta >= -1e-12) return false;

    const Ej = fCache[j] - t[j];
    let newAj = clamp(aj - (t[j] * (Ei - Ej)) / eta, L, H);
    if (Math.abs(newAj - aj) < 1e-5) return false;

    const newAi = clamp(ai + t[i] * t[j] * (aj - newAj), 0, cVal);
    const actualNewAj = clamp(aj + t[i] * t[j] * (ai - newAi), 0, cVal);
    const oldB = b;
    const dAi = newAi - ai;
    const dAj = actualNewAj - aj;
    const b1 = b - Ei - t[i] * dAi * K[i][i] - t[j] * dAj * K[i][j];
    const b2 = b - Ej - t[i] * dAi * K[i][j] - t[j] * dAj * K[j][j];
    if (newAi > 1e-7 && newAi < cVal - 1e-7) b = b1;
    else if (actualNewAj > 1e-7 && actualNewAj < cVal - 1e-7) b = b2;
    else b = (b1 + b2) * 0.5;

    const dB = b - oldB;
    alphas[i] = newAi;
    alphas[j] = actualNewAj;

    for (let m = 0; m < n; m++) {
      fCache[m] += t[i] * dAi * K[i][m] + t[j] * dAj * K[j][m] + dB;
    }
    return true;
  };

  // Dual SMO determinista con selección de segundo índice factible y respaldo cíclico
  while (passes < maxPasses && totalIters < maxTotalIters) {
    let numChanged = 0;
    totalIters++;

    for (let i = 0; i < n; i++) {
      const Ei = fCache[i] - t[i];
      const ai = alphas[i];
      const r = t[i] * Ei;
      if ((r < -tol && ai < cVal) || (r > tol && ai > 0)) {
        // 1) Elegir j factible (preferentemente no acotado) que maximiza |Ei - Ej|
        let bestJ = -1;
        let maxDiff = -1;
        let bestAnyJ = -1;
        let maxAnyDiff = -1;
        for (let m = 0; m < n; m++) {
          if (m === i) continue;
          const am = alphas[m];
          const L = t[i] !== t[m] ? Math.max(0, am - ai) : Math.max(0, ai + am - cVal);
          const H = t[i] !== t[m] ? Math.min(cVal, cVal + am - ai) : Math.min(cVal, ai + am);
          if (H - L < 1e-8) continue;
          const diff = Math.abs(Ei - (fCache[m] - t[m]));
          if (am > 1e-7 && am < cVal - 1e-7 && diff > maxDiff) {
            maxDiff = diff;
            bestJ = m;
          }
          if (diff > maxAnyDiff) {
            maxAnyDiff = diff;
            bestAnyJ = m;
          }
        }

        let updated = false;
        if (bestJ !== -1) updated = tryPair(i, bestJ, Ei);
        if (!updated && bestAnyJ !== -1 && bestAnyJ !== bestJ) {
          updated = tryPair(i, bestAnyJ, Ei);
        }
        // 2) Respaldo cíclico determinista si el par heurístico no progresó
        if (!updated) {
          for (let offset = 1; offset < n; offset++) {
            const m = (i + offset + totalIters) % n;
            if (m === i) continue;
            if (tryPair(i, m, Ei)) {
              updated = true;
              break;
            }
          }
        }
        if (updated) numChanged++;
      }
    }
    if (numChanged === 0) passes++;
    else passes = 0;
  }

  const svIndices = [];
  for (let i = 0; i < n; i++) {
    if (alphas[i] > 1e-5) svIndices.push(i);
  }

  // Margen geométrico en el espacio RKHS: 2 / ||w||_H
  let wNormSq = 0;
  for (let ii = 0; ii < svIndices.length; ii++) {
    const i = svIndices[ii];
    for (let jj = 0; jj < svIndices.length; jj++) {
      const j = svIndices[jj];
      wNormSq += alphas[i] * t[i] * alphas[j] * t[j] * K[i][j];
    }
  }
  const margin = wNormSq > 1e-10 ? 2 / Math.sqrt(wNormSq) : 0;

  const predict = (x, y) => {
    let score = b;
    for (let k = 0; k < svIndices.length; k++) {
      const i = svIndices[k];
      score += alphas[i] * t[i] * kFunc(xs[i], ys[i], x, y);
    }
    return score >= 0 ? 1 : 0;
  };

  let correct = 0;
  for (let i = 0; i < n; i++) {
    if (predict(xs[i], ys[i]) === (train[i].label ? 1 : 0)) correct++;
  }

  return {
    predict,
    margin,
    supportCount: svIndices.length,
    accuracy: correct / n,
  };
}

function buildBaseMember(name, train) {
  if (name === 'tree') {
    const model = fitDecisionTree(train, { maxDepth: 3, minSamples: 3, criterion: 'gini', task: 'class' });
    return {
      predict: (x, y) => model.predict(x, y),
      predictProb: (x, y) => predictTreeNodeProbs(model.tree, x, y)[1] ?? (model.predict(x, y) ? 1 : 0),
    };
  }
  if (name === 'knn') {
    return {
      predict: (x, y) => predictKNN(train, x, y, 5).label,
      predictProb: (x, y) => predictKNN(train, x, y, 5).probs[1] ?? 0,
    };
  }
  if (name === 'nb') {
    const model = fitNaiveBayes(train);
    return {
      predict: (x, y) => model.predict(x, y),
      predictProb: (x, y) => model.predictProb(x, y),
    };
  }
  if (name === 'logreg') {
    const model = fitLogistic2D(train);
    return {
      predict: (x, y) => (model.predictProb(x, y) >= 0.5 ? 1 : 0),
      predictProb: (x, y) => model.predictProb(x, y),
    };
  }
  if (name === 'svm') {
    const model = fitSVM2D(train, { C: 1.0, kernel: 'rbf', gamma: 0.5 });
    return {
      predict: (x, y) => model.predict(x, y),
      predictProb: (x, y) => (model.predict(x, y) ? 0.85 : 0.15),
    };
  }
  const rf = fitRandomForest(train, { nTrees: 11, maxDepth: 3, seed: 7, task: 'class' });
  return {
    predict: (x, y) => rf.predict(x, y),
    predictProb: (x, y) => {
      let s = 0;
      for (let i = 0; i < rf.trees.length; i++) s += rf.trees[i].predict(x, y) ? 1 : 0;
      return rf.trees.length ? s / rf.trees.length : 0.5;
    },
  };
}

export function fitEnsemble(
  train,
  dev,
  { mode = 'single', members = ['tree', 'knn', 'nb'] } = {}
) {
  const evalSet = dev && dev.length ? dev : train;
  const activeMembers = members && members.length ? members : ['tree', 'knn', 'nb'];
  const fitted = {};
  const memberAccs = {};

  const calcAcc = (predFn, dataset) => {
    if (!dataset.length) return 0;
    let ok = 0;
    for (let i = 0; i < dataset.length; i++) {
      if (predFn(dataset[i].x, dataset[i].y) === dataset[i].label) ok++;
    }
    return ok / dataset.length;
  };

  for (let i = 0; i < activeMembers.length; i++) {
    const name = activeMembers[i];
    const m = buildBaseMember(name, train);
    fitted[name] = m;
    memberAccs[name] = calcAcc(m.predict, evalSet);
  }

  let predict;
  if (mode === 'single') {
    const first = fitted[activeMembers[0]];
    predict = (x, y) => first.predict(x, y);
  } else if (mode === 'voting') {
    predict = (x, y) => {
      let ones = 0;
      let probSum = 0;
      for (let i = 0; i < activeMembers.length; i++) {
        const m = fitted[activeMembers[i]];
        if (m.predict(x, y) ? 1 : 0) ones++;
        probSum += m.predictProb(x, y);
      }
      const zeros = activeMembers.length - ones;
      if (ones !== zeros) return ones > zeros ? 1 : 0;
      return probSum / activeMembers.length >= 0.5 ? 1 : 0;
    };
  } else {
    // Stacking real con meta-features fuera de pliegue (4 folds)
    const M = activeMembers.length;
    const nTr = train.length;
    const oof = Array.from({ length: nTr }, () => new Float64Array(M));
    const useOof = nTr >= 12;

    if (useOof) {
      const kFolds = 4;
      for (let f = 0; f < kFolds; f++) {
        const trFold = [];
        const vaIdx = [];
        for (let i = 0; i < nTr; i++) {
          if (i % kFolds === f) vaIdx.push(i);
          else trFold.push(train[i]);
        }
        const foldModels = activeMembers.map((name) => buildBaseMember(name, trFold));
        for (let vi = 0; vi < vaIdx.length; vi++) {
          const idx = vaIdx[vi];
          for (let mi = 0; mi < M; mi++) {
            oof[idx][mi] = foldModels[mi].predictProb(train[idx].x, train[idx].y);
          }
        }
      }
    } else {
      for (let i = 0; i < nTr; i++) {
        for (let mi = 0; mi < M; mi++) {
          oof[i][mi] = fitted[activeMembers[mi]].predictProb(train[i].x, train[i].y);
        }
      }
    }

    // Meta-aprendiz logístico L2 sobre probabilidades fuera de pliegue
    const mw = new Float64Array(M);
    mw.fill(1 / Math.max(1, M));
    let mb = 0;
    const alphaMeta = 0.35;
    const l2Meta = 0.25;

    for (let step = 0; step < 120; step++) {
      const dw = new Float64Array(M);
      let db = 0;
      for (let i = 0; i < nTr; i++) {
        let z = mb;
        for (let mi = 0; mi < M; mi++) z += mw[mi] * oof[i][mi];
        const pHat = sigmoid(z);
        const diff = pHat - (train[i].label ? 1 : 0);
        for (let mi = 0; mi < M; mi++) dw[mi] += diff * oof[i][mi];
        db += diff;
      }
      for (let mi = 0; mi < M; mi++) {
        mw[mi] -= alphaMeta * (dw[mi] / Math.max(1, nTr) + (l2Meta / Math.max(1, nTr)) * mw[mi]);
      }
      mb -= alphaMeta * (db / Math.max(1, nTr));
    }

    predict = (x, y) => {
      let z = mb;
      for (let mi = 0; mi < M; mi++) {
        z += mw[mi] * fitted[activeMembers[mi]].predictProb(x, y);
      }
      return sigmoid(z) >= 0.5 ? 1 : 0;
    };
  }

  return {
    devAcc: calcAcc(predict, evalSet),
    memberAccs,
    predict,
  };
}

// ============================================================================
// 8. No supervisado: K-Means, DBSCAN, PCA 2D y Anomalías (Gauss + iForest)
// ============================================================================

function computeSilhouette(points, assignments, k) {
  const n = points.length;
  if (k < 2 || n <= k) return 0;

  const groups = Array.from({ length: k }, () => []);
  for (let i = 0; i < n; i++) {
    const c = assignments[i];
    if (c >= 0 && c < k) groups[c].push(i);
  }
  const nonEmpty = groups.filter((g) => g.length > 0);
  if (nonEmpty.length < 2) return 0;

  let silSum = 0;
  for (let i = 0; i < n; i++) {
    const ci = assignments[i];
    const own = groups[ci];
    if (own.length <= 1) continue;

    let aSum = 0;
    for (let j = 0; j < own.length; j++) {
      const idx = own[j];
      if (idx === i) continue;
      aSum += Math.hypot(points[i].x - points[idx].x, points[i].y - points[idx].y);
    }
    const ai = aSum / (own.length - 1);

    let bi = Infinity;
    for (let c = 0; c < k; c++) {
      if (c === ci || !groups[c].length) continue;
      let dSum = 0;
      const other = groups[c];
      for (let j = 0; j < other.length; j++) {
        const idx = other[j];
        dSum += Math.hypot(points[i].x - points[idx].x, points[i].y - points[idx].y);
      }
      const meanD = dSum / other.length;
      if (meanD < bi) bi = meanD;
    }

    const denom = Math.max(ai, bi);
    if (denom > 1e-12 && Number.isFinite(bi)) {
      silSum += (bi - ai) / denom;
    }
  }

  return clamp(silSum / n, -1, 1);
}

function runSingleKMeans(points, k, rng, maxIter) {
  const n = points.length;
  const kEff = Math.max(1, Math.min(k, n));

  // Inicialización K-Means++ determinista
  const centroids = [];
  const firstIdx = Math.floor(rng() * n);
  centroids.push({ x: points[firstIdx].x, y: points[firstIdx].y });

  while (centroids.length < kEff) {
    const d2 = new Array(n);
    let totalD2 = 0;
    for (let i = 0; i < n; i++) {
      let best = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const dx = points[i].x - centroids[c].x;
        const dy = points[i].y - centroids[c].y;
        const distSq = dx * dx + dy * dy;
        if (distSq < best) best = distSq;
      }
      d2[i] = best;
      totalD2 += best;
    }
    if (totalD2 <= 1e-12) {
      const idx = centroids.length % n;
      centroids.push({ x: points[idx].x, y: points[idx].y });
    } else {
      let target = rng() * totalD2;
      let chosen = n - 1;
      for (let i = 0; i < n; i++) {
        target -= d2[i];
        if (target <= 0) {
          chosen = i;
          break;
        }
      }
      centroids.push({ x: points[chosen].x, y: points[chosen].y });
    }
  }

  const assignments = new Array(n).fill(0);
  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD2 = Infinity;
      for (let c = 0; c < kEff; c++) {
        const dx = points[i].x - centroids[c].x;
        const dy = points[i].y - centroids[c].y;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestD2) {
          bestD2 = distSq;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }

    const sumX = new Float64Array(kEff);
    const sumY = new Float64Array(kEff);
    const counts = new Int32Array(kEff);
    for (let i = 0; i < n; i++) {
      const c = assignments[i];
      sumX[c] += points[i].x;
      sumY[c] += points[i].y;
      counts[c]++;
    }
    for (let c = 0; c < kEff; c++) {
      if (counts[c] > 0) {
        centroids[c] = { x: sumX[c] / counts[c], y: sumY[c] / counts[c] };
      } else {
        // Reubicar centroide vacío en el punto más lejano
        let farIdx = 0;
        let farD = -1;
        for (let i = 0; i < n; i++) {
          const ac = assignments[i];
          const dx = points[i].x - centroids[ac].x;
          const dy = points[i].y - centroids[ac].y;
          if (dx * dx + dy * dy > farD) {
            farD = dx * dx + dy * dy;
            farIdx = i;
          }
        }
        centroids[c] = { x: points[farIdx].x, y: points[farIdx].y };
      }
    }

    if (!changed) break;
  }

  let inertia = 0;
  for (let i = 0; i < n; i++) {
    const c = centroids[assignments[i]];
    const dx = points[i].x - c.x;
    const dy = points[i].y - c.y;
    inertia += dx * dx + dy * dy;
  }
  const silhouette = computeSilhouette(points, assignments, kEff);

  return { centroids, assignments, inertia, silhouette };
}

export function runKMeans(points, { k = 3, seed = 1, maxIter = 20 } = {}) {
  if (!points || !points.length) {
    return { centroids: [], assignments: [], inertia: 0, silhouette: 0, elbow: [] };
  }

  const maxElbowK = Math.min(6, points.length);
  const kEff = Math.max(1, Math.min(Math.round(k), points.length));
  const mainRes = runSingleKMeans(points, kEff, mulberry32(seed), maxIter);

  const elbow = [];
  for (let kk = 1; kk <= maxElbowK; kk++) {
    if (kk === kEff) {
      elbow.push({ k: kk, inertia: mainRes.inertia, silhouette: mainRes.silhouette });
    } else {
      const r = runSingleKMeans(points, kk, mulberry32(seed + kk * 31), maxIter);
      elbow.push({ k: kk, inertia: r.inertia, silhouette: r.silhouette });
    }
  }

  return {
    centroids: mainRes.centroids,
    assignments: mainRes.assignments,
    inertia: mainRes.inertia,
    silhouette: mainRes.silhouette,
    elbow,
  };
}

export function runDBSCAN(points, { eps = 0.6, minPts = 4 } = {}) {
  const n = points ? points.length : 0;
  if (!n) return { labels: [], clusters: 0, noiseCount: 0 };

  const epsSq = eps * eps;
  const labels = new Array(n).fill(-2); // -2: no visitado, -1: ruido

  const regionQuery = (idx) => {
    const out = [];
    const px = points[idx].x;
    const py = points[idx].y;
    for (let j = 0; j < n; j++) {
      const dx = points[j].x - px;
      const dy = points[j].y - py;
      if (dx * dx + dy * dy <= epsSq) out.push(j);
    }
    return out;
  };

  let clusterId = 0;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;
    const neighbors = regionQuery(i);
    if (neighbors.length < minPts) {
      labels[i] = -1;
      continue;
    }

    labels[i] = clusterId;
    const queue = neighbors.slice();
    const inQueue = new Uint8Array(n);
    for (let q = 0; q < queue.length; q++) inQueue[queue[q]] = 1;

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      if (labels[cur] === -1) labels[cur] = clusterId;
      if (labels[cur] !== -2) continue;
      labels[cur] = clusterId;
      const curNeighbors = regionQuery(cur);
      if (curNeighbors.length >= minPts) {
        for (let m = 0; m < curNeighbors.length; m++) {
          const nb = curNeighbors[m];
          if (!inQueue[nb] && (labels[nb] === -2 || labels[nb] === -1)) {
            inQueue[nb] = 1;
            queue.push(nb);
          }
        }
      }
    }
    clusterId++;
  }

  let noiseCount = 0;
  for (let i = 0; i < n; i++) {
    if (labels[i] === -1) noiseCount++;
  }

  return { labels, clusters: clusterId, noiseCount };
}

function jacobiEigenSymmetric(A) {
  const d = A.length;
  const M = A.map((row) => row.slice());
  const V = Array.from({ length: d }, (_, i) => {
    const r = new Array(d).fill(0);
    r[i] = 1;
    return r;
  });

  const maxSweeps = Math.max(20, 40 * d * d);
  for (let iter = 0; iter < maxSweeps; iter++) {
    let p = 0;
    let q = d > 1 ? 1 : 0;
    let maxOff = 0;
    for (let i = 0; i < d; i++) {
      for (let j = i + 1; j < d; j++) {
        const av = Math.abs(M[i][j]);
        if (av > maxOff) {
          maxOff = av;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-11 || d < 2) break;

    const app = M[p][p];
    const aqq = M[q][q];
    const apq = M[p][q];
    const phi = 0.5 * Math.atan2(2 * apq, aqq - app);
    const c = Math.cos(phi);
    const s = Math.sin(phi);

    for (let k = 0; k < d; k++) {
      if (k !== p && k !== q) {
        const mkp = M[k][p];
        const mkq = M[k][q];
        M[k][p] = c * mkp - s * mkq;
        M[p][k] = M[k][p];
        M[k][q] = s * mkp + c * mkq;
        M[q][k] = M[k][q];
      }
    }
    M[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    M[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    M[p][q] = 0;
    M[q][p] = 0;

    for (let k = 0; k < d; k++) {
      const vkp = V[k][p];
      const vkq = V[k][q];
      V[k][p] = c * vkp - s * vkq;
      V[k][q] = s * vkp + c * vkq;
    }
  }

  const pairs = [];
  for (let i = 0; i < d; i++) {
    const vec = V.map((row) => row[i]);
    // Convención de signo determinista: mayor componente en valor absoluto positiva
    let maxIdx = 0;
    for (let j = 1; j < d; j++) {
      if (Math.abs(vec[j]) > Math.abs(vec[maxIdx])) maxIdx = j;
    }
    if (vec[maxIdx] < 0) {
      for (let j = 0; j < d; j++) vec[j] = -vec[j];
    }
    pairs.push({ value: Math.max(0, M[i][i]), vector: vec });
  }
  pairs.sort((a, b) => b.value - a.value);
  return pairs;
}

export function runPCA2D(matrix) {
  if (!matrix || !matrix.length) {
    return { projected: [], explainedVarRatio: [0, 0], components: [], mean: [] };
  }

  const isArr = Array.isArray(matrix[0]);
  const keys = isArr ? null : Object.keys(matrix[0]).filter((k) => typeof matrix[0][k] === 'number');
  const rows = matrix.map((r) => (isArr ? r.map(Number) : keys.map((k) => Number(r[k]))));
  const n = rows.length;
  const d = rows[0].length;
  if (!d) return { projected: [], explainedVarRatio: [0, 0], components: [], mean: [] };

  const mu = new Array(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mu[j] += rows[i][j];
  }
  for (let j = 0; j < d; j++) mu[j] /= n;

  const centered = rows.map((r) => r.map((v, j) => v - mu[j]));
  const denom = Math.max(1, n - 1);
  const cov = Array.from({ length: d }, () => new Array(d).fill(0));
  for (let i = 0; i < n; i++) {
    const row = centered[i];
    for (let j = 0; j < d; j++) {
      for (let k = j; k < d; k++) {
        cov[j][k] += row[j] * row[k];
      }
    }
  }
  for (let j = 0; j < d; j++) {
    for (let k = j; k < d; k++) {
      cov[j][k] /= denom;
      cov[k][j] = cov[j][k];
    }
  }

  const eigen = jacobiEigenSymmetric(cov);
  const totalVar = eigen.reduce((a, e) => a + e.value, 0);
  const explainedVarRatio = eigen.map((e) => (totalVar > 1e-12 ? e.value / totalVar : 0));
  if (explainedVarRatio.length === 1) explainedVarRatio.push(0);

  const comp1 = eigen[0].vector;
  const comp2 = eigen.length >= 2 ? eigen[1].vector : new Array(d).fill(0);
  const components = eigen.length >= 2 ? [comp1, comp2] : [comp1];

  const projected = centered.map((row) => [dot(row, comp1), dot(row, comp2)]);

  return {
    projected,
    explainedVarRatio,
    components,
    mean: mu,
  };
}

function toNumericCoords(points) {
  if (!points.length) return { coords: [], kind: 'empty' };
  const first = points[0];
  if (typeof first === 'number') {
    return { coords: points.map((v) => [v]), kind: 'scalar' };
  }
  if (Array.isArray(first)) {
    return { coords: points.map((r) => r.map(Number)), kind: 'array' };
  }
  return { coords: points.map((p) => [Number(p.x) || 0, Number(p.y) || 0]), kind: 'xy' };
}

function cFactor(n) {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;
}

export function isolationScore(points, seed = 1) {
  if (!points || !points.length) return [];
  const { coords } = toNumericCoords(points);
  const n = coords.length;
  const d = coords[0].length;
  if (n <= 1 || !d) return new Array(n).fill(0);

  const rng = mulberry32(seed);
  const nTrees = 40;
  const psi = Math.min(n, 64);
  const heightLimit = Math.ceil(Math.log2(Math.max(2, psi)));
  const cPsi = cFactor(psi) || 1;

  const buildITree = (indices, depth) => {
    if (depth >= heightLimit || indices.length <= 1) {
      return { leaf: true, size: indices.length };
    }
    const dim = Math.floor(rng() * d);
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < indices.length; i++) {
      const v = coords[indices[i]][dim];
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    if (maxV - minV <= 1e-12) {
      return { leaf: true, size: indices.length };
    }
    const split = randRange(rng, minV, maxV);
    const left = [];
    const right = [];
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i];
      if (coords[idx][dim] < split) left.push(idx);
      else right.push(idx);
    }
    if (!left.length || !right.length) {
      return { leaf: true, size: indices.length };
    }
    return {
      leaf: false,
      dim,
      split,
      left: buildITree(left, depth + 1),
      right: buildITree(right, depth + 1),
    };
  };

  const pathLen = (node, row, depth) => {
    if (node.leaf) return depth + cFactor(node.size);
    return row[node.dim] < node.split
      ? pathLen(node.left, row, depth + 1)
      : pathLen(node.right, row, depth + 1);
  };

  const allIndices = Array.from({ length: n }, (_, i) => i);
  const trees = [];
  for (let t = 0; t < nTrees; t++) {
    const sub = psi < n ? shuffle(rng, allIndices).slice(0, psi) : allIndices.slice();
    trees.push(buildITree(sub, 0));
  }

  const scores = new Array(n);
  for (let i = 0; i < n; i++) {
    let totalLen = 0;
    for (let t = 0; t < nTrees; t++) {
      totalLen += pathLen(trees[t], coords[i], 0);
    }
    const avgLen = totalLen / nTrees;
    scores[i] = clamp(Math.pow(2, -avgLen / cPsi), 0, 1);
  }
  return scores;
}

export function detectGaussianAnomalies(points, { eps = 0.04, mode = 'gaussian' } = {}) {
  if (!points || !points.length) {
    return { flags: [], scores: [], anomalyCount: 0, mean: null, var: null };
  }

  const { coords, kind } = toNumericCoords(points);
  const n = coords.length;
  const d = coords[0].length;
  const muArr = new Array(d).fill(0);
  const varArr = new Array(d).fill(0);

  for (let j = 0; j < d; j++) {
    const col = coords.map((r) => r[j]);
    muArr[j] = mean(col);
    varArr[j] = Math.max(variance(col), 1e-6);
  }

  let scores;
  let flags;

  if (mode === 'isolation') {
    scores = isolationScore(points, 1);
    if (eps > 0 && eps < 0.25) {
      // Interpreta eps pequeño como fracción esperada de contaminación (cola superior)
      const sorted = scores.slice().sort((a, b) => b - a);
      const cutIdx = Math.max(0, Math.min(n - 1, Math.round(n * eps) - 1));
      const thr = sorted[cutIdx];
      flags = scores.map((s) => s >= thr);
    } else {
      flags = scores.map((s) => s >= eps);
    }
  } else {
    scores = coords.map((row) => {
      let density = 1;
      for (let j = 0; j < d; j++) {
        const diff = row[j] - muArr[j];
        const v = varArr[j];
        density *= (1 / Math.sqrt(2 * Math.PI * v)) * Math.exp(-(diff * diff) / (2 * v));
      }
      return safeNum(density, 0);
    });
    flags = scores.map((s) => s < eps);
  }

  let anomalyCount = 0;
  for (let i = 0; i < flags.length; i++) if (flags[i]) anomalyCount++;

  const meanOut =
    kind === 'scalar' ? muArr[0] : kind === 'xy' ? { x: muArr[0], y: muArr[1] ?? 0 } : muArr;
  const varOut =
    kind === 'scalar' ? varArr[0] : kind === 'xy' ? { x: varArr[0], y: varArr[1] ?? 0 } : varArr;

  return { flags, scores, anomalyCount, mean: meanOut, var: varOut };
}

// ============================================================================
// 9. Series temporales e importancia por permutación
// ============================================================================

export function forecastSeries(
  values,
  trainLen,
  { method = 'naive', alpha = 0.4, period = 12 } = {}
) {
  if (!values || !values.length || trainLen <= 0 || trainLen >= values.length) {
    return { preds: [], mae: 0, rmse: 0, mape: 0 };
  }

  const train = values.slice(0, trainLen);
  const test = values.slice(trainLen);
  const h = test.length;
  const preds = new Array(h);

  if (method === 'seasonal-naive') {
    const safeP = Math.max(1, Math.min(Math.round(period), trainLen));
    for (let i = 0; i < h; i++) {
      preds[i] = train[trainLen - safeP + (i % safeP)];
    }
  } else if (method === 'ma') {
    const w = Math.max(1, Math.min(Math.round(period / 2) || 4, trainLen));
    const tailMean = mean(train.slice(trainLen - w));
    for (let i = 0; i < h; i++) preds[i] = tailMean;
  } else if (method === 'ets') {
    // Suavizado exponencial simple (SES) controlado por alpha
    const a = clamp(alpha, 0.01, 0.99);
    let level = train[0];
    for (let t = 1; t < trainLen; t++) {
      level = a * train[t] + (1 - a) * level;
    }
    for (let i = 0; i < h; i++) preds[i] = level;
  } else {
    const last = train[trainLen - 1];
    for (let i = 0; i < h; i++) preds[i] = last;
  }

  let sae = 0;
  let sse = 0;
  let sape = 0;
  for (let i = 0; i < h; i++) {
    const err = test[i] - preds[i];
    sae += Math.abs(err);
    sse += err * err;
    sape += Math.abs(err) / Math.max(Math.abs(test[i]), 1e-6);
  }

  return {
    preds,
    mae: sae / h,
    rmse: Math.sqrt(sse / h),
    mape: (sape / h) * 100,
  };
}

export function permutationImportance(points, modelPredict, seed = 1, metric = 'acc') {
  if (!points || !points.length || typeof modelPredict !== 'function') {
    return [];
  }

  const rng = mulberry32(seed);
  const sample = points[0];
  const ignore = new Set(['label', 'target', 'group', 't']);
  const isReg = metric === 'rmse' || metric === 'mse' || metric === 'r2';
  if (isReg && sample.label === undefined && sample.target === undefined) {
    ignore.add('y');
  }

  const features = Object.keys(sample).filter(
    (k) => !ignore.has(k) && typeof sample[k] === 'number'
  );
  if (!features.length) return [];

  const n = points.length;
  const targets = points.map((p) => (isReg ? getPointTarget(p, 'reg') : p.label));
  const targetMean = isReg ? mean(targets) : 0;

  const scorePoints = (pts) => {
    if (metric === 'rmse' || metric === 'mse') {
      let sse = 0;
      for (let i = 0; i < n; i++) {
        const pred = modelPredict(pts[i].x, pts[i].y);
        const err = targets[i] - pred;
        sse += err * err;
      }
      const mse = sse / n;
      return metric === 'rmse' ? Math.sqrt(mse) : mse;
    }
    if (metric === 'r2') {
      let sse = 0;
      let sst = 0;
      for (let i = 0; i < n; i++) {
        const pred = modelPredict(pts[i].x, pts[i].y);
        const err = targets[i] - pred;
        sse += err * err;
        sst += (targets[i] - targetMean) * (targets[i] - targetMean);
      }
      return sst > 1e-12 ? 1 - sse / sst : 0;
    }
    let ok = 0;
    for (let i = 0; i < n; i++) {
      if (modelPredict(pts[i].x, pts[i].y) === targets[i]) ok++;
    }
    return ok / n;
  };

  const baseScore = scorePoints(points);
  const repeats = 5;
  const results = [];

  for (let fi = 0; fi < features.length; fi++) {
    const feat = features[fi];
    const col = points.map((p) => p[feat]);
    let impSum = 0;

    for (let r = 0; r < repeats; r++) {
      const permCol = shuffle(rng, col);
      const permPts = points.map((p, idx) => ({ ...p, [feat]: permCol[idx] }));
      const permScore = scorePoints(permPts);
      const drop =
        metric === 'rmse' || metric === 'mse'
          ? permScore - baseScore
          : baseScore - permScore;
      impSum += drop;
    }

    results.push({ feature: feat, importance: impSum / repeats });
  }

  results.sort((a, b) => b.importance - a.importance);
  return results;
}
