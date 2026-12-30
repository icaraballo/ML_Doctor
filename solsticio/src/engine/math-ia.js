// Motor matemático determinista de Deep Learning, Visión, Secuencias,
// Recomendadores, Aprendizaje por Refuerzo e IA Moderna (ESM puro).

import { mulberry32, randRange, randNorm } from './rng.js';

// ---------------------------------------------------------------------------
// Utilidades numéricas internas
// ---------------------------------------------------------------------------

const EPS = 1e-12;
const GELU_C = Math.sqrt(2 / Math.PI);

function clamp(v, lo, hi) {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function finite(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function safeLog(x) {
  return Math.log(Math.max(EPS, finite(x, 0)));
}

function sigmoid(x) {
  const z = clamp(finite(x, 0), -40, 40);
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function softmax(logits) {
  if (!Array.isArray(logits) || logits.length === 0) return [];
  let maxVal = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    const v = Number(logits[i]);
    if (Number.isFinite(v) && v > maxVal) maxVal = v;
  }
  if (!Number.isFinite(maxVal)) {
    return logits.map(() => 0);
  }
  const exps = new Array(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const v = Number(logits[i]);
    const e = Number.isFinite(v) ? Math.exp(Math.max(-80, v - maxVal)) : 0;
    exps[i] = e;
    sum += e;
  }
  if (sum <= 0) {
    const u = 1 / logits.length;
    return logits.map(() => u);
  }
  return exps.map((e) => e / sum);
}

function dot(a, b) {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += finite(a[i]) * finite(b[i]);
  return s;
}

function vecNorm(a) {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const v = finite(a[i]);
    s += v * v;
  }
  return Math.sqrt(s);
}

function cosineSim(a, b) {
  const na = vecNorm(a);
  const nb = vecNorm(b);
  if (na <= EPS || nb <= EPS) return 0;
  return clamp(dot(a, b) / (na * nb), -1, 1);
}

function stdDev(values) {
  if (!values.length) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += finite(values[i]);
  const mean = sum / values.length;
  let sq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = finite(values[i]) - mean;
    sq += d * d;
  }
  return Math.sqrt(sq / values.length);
}

function shuffleIdx(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function normalizeTextTokens(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .match(/[a-z0-9]+/g) || [];
}

function hashFloat(str, dimIndex) {
  let h = (2166136261 ^ (dimIndex * 16777619)) >>> 0;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

function argmax(arr) {
  let best = 0;
  let bestVal = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    const v = finite(arr[i], -Infinity);
    if (v > bestVal) {
      bestVal = v;
      best = i;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// 1. Redes neuronales y optimización
// ---------------------------------------------------------------------------

export function activate(x, fn = 'relu') {
  const z = finite(x, 0);
  switch (fn) {
    case 'linear':
      return z;
    case 'relu':
      return z > 0 ? z : 0;
    case 'sigmoid':
      return sigmoid(z);
    case 'tanh':
      return Math.tanh(clamp(z, -20, 20));
    case 'gelu': {
      const u = clamp(GELU_C * (z + 0.044715 * z * z * z), -20, 20);
      return 0.5 * z * (1 + Math.tanh(u));
    }
    default:
      return z > 0 ? z : 0;
  }
}

export function activateDeriv(x, fn = 'relu') {
  const z = finite(x, 0);
  switch (fn) {
    case 'linear':
      return 1;
    case 'relu':
      return z > 0 ? 1 : 0;
    case 'sigmoid': {
      const s = sigmoid(z);
      return s * (1 - s);
    }
    case 'tanh': {
      const t = Math.tanh(clamp(z, -20, 20));
      return 1 - t * t;
    }
    case 'gelu': {
      const uRaw = GELU_C * (z + 0.044715 * z * z * z);
      if (Math.abs(uRaw) > 20) return z > 0 ? 1 : 0;
      const t = Math.tanh(uRaw);
      const du = GELU_C * (1 + 3 * 0.044715 * z * z);
      return 0.5 * (1 + t) + 0.5 * z * (1 - t * t) * du;
    }
    default:
      return z > 0 ? 1 : 0;
  }
}

export function trainMLP2D(
  points,
  {
    hidden = 6,
    layers = 1,
    activation = 'relu',
    lr = 0.08,
    epochs = 60,
    dropout = 0,
    l2 = 0,
    earlyStop = false,
    augment = false,
    batchSize = 0,
    seed = 1,
  } = {}
) {
  const rng = mulberry32(seed);
  const rawPts = Array.isArray(points) ? points : [];
  if (rawPts.length === 0) {
    return {
      lossHistory: [],
      valLossHistory: [],
      trainAcc: 0,
      valAcc: 0,
      stoppedEpoch: 0,
      predictProb: () => 0.5,
    };
  }

  // Estandarizar entradas para entrenamiento estable a cualquier escala
  let mx = 0;
  let my = 0;
  const cleaned = rawPts.map((p) => {
    const x = finite(p.x, 0);
    const y = finite(p.y, 0);
    const label = finite(p.label ?? p.target ?? p.cls ?? 0, 0) > 0.5 ? 1 : 0;
    mx += x;
    my += y;
    return { x, y, label };
  });
  mx /= cleaned.length;
  my /= cleaned.length;
  let vx = 0;
  let vy = 0;
  for (const p of cleaned) {
    vx += (p.x - mx) * (p.x - mx);
    vy += (p.y - my) * (p.y - my);
  }
  const sx = Math.sqrt(vx / cleaned.length) || 1;
  const sy = Math.sqrt(vy / cleaned.length) || 1;
  const data = cleaned.map((p) => ({
    x: (p.x - mx) / sx,
    y: (p.y - my) / sy,
    label: p.label,
  }));

  // División estratificada train/val (~75/25)
  const cls0 = shuffleIdx(
    rng,
    data.filter((d) => d.label === 0)
  );
  const cls1 = shuffleIdx(
    rng,
    data.filter((d) => d.label === 1)
  );
  const trainSet = [];
  const valSet = [];
  for (const group of [cls0, cls1]) {
    if (group.length <= 1) {
      trainSet.push(...group);
      continue;
    }
    const nVal = Math.max(1, Math.round(group.length * 0.25));
    valSet.push(...group.slice(0, nVal));
    trainSet.push(...group.slice(nVal));
  }
  if (trainSet.length === 0) trainSet.push(...data);
  if (valSet.length === 0) valSet.push(...trainSet);

  const nHiddenLayers = clamp(Math.round(layers), 1, 4);
  const hSize = clamp(Math.round(hidden), 2, 32);
  const arch = [2];
  for (let i = 0; i < nHiddenLayers; i++) arch.push(hSize);
  arch.push(1);

  const numW = arch.length - 1;
  const W = [];
  const B = [];
  for (let l = 0; l < numW; l++) {
    const fanIn = arch[l];
    const fanOut = arch[l + 1];
    const isHe = activation === 'relu' || activation === 'gelu';
    const std = Math.sqrt((isHe && l < numW - 1 ? 2 : 1) / Math.max(1, fanIn));
    const mat = [];
    for (let o = 0; o < fanOut; o++) {
      const row = new Array(fanIn);
      for (let i = 0; i < fanIn; i++) row[i] = randNorm(rng, 0, std);
      mat.push(row);
    }
    W.push(mat);
    B.push(new Array(fanOut).fill(0));
  }

  function cloneParams() {
    return {
      W: W.map((mat) => mat.map((row) => row.slice())),
      B: B.map((vec) => vec.slice()),
    };
  }

  function restoreParams(snap) {
    for (let l = 0; l < numW; l++) {
      for (let o = 0; o < W[l].length; o++) {
        for (let i = 0; i < W[l][o].length; i++) W[l][o][i] = snap.W[l][o][i];
      }
      for (let o = 0; o < B[l].length; o++) B[l][o] = snap.B[l][o];
    }
  }

  const keepProb = clamp(1 - finite(dropout, 0), 0.1, 1);
  const safeLr = clamp(finite(lr, 0.08), 1e-4, 2.0);
  const safeL2 = Math.max(0, finite(l2, 0));
  const totalEpochs = clamp(Math.round(epochs), 1, 400);
  const effBatch = batchSize > 0 ? clamp(Math.round(batchSize), 1, trainSet.length) : trainSet.length;

  function forwardSample(x, y, training = false) {
    const acts = [[x, y]];
    const preActs = [];
    const masks = [];
    let cur = acts[0];
    for (let l = 0; l < numW; l++) {
      const outLen = arch[l + 1];
      const z = new Array(outLen);
      const a = new Array(outLen);
      const isLast = l === numW - 1;
      for (let o = 0; o < outLen; o++) {
        let s = B[l][o];
        const wRow = W[l][o];
        for (let i = 0; i < cur.length; i++) s += wRow[i] * cur[i];
        z[o] = clamp(s, -40, 40);
        a[o] = isLast ? sigmoid(z[o]) : activate(z[o], activation);
      }
      let mask = null;
      if (training && !isLast && keepProb < 1) {
        mask = new Array(outLen);
        let alive = 0;
        for (let o = 0; o < outLen; o++) {
          const keep = rng() < keepProb ? 1 / keepProb : 0;
          mask[o] = keep;
          a[o] *= keep;
          if (keep > 0) alive++;
        }
        // Evita apagar todas las neuronas a la vez en capas pequeñas
        if (alive === 0) {
          mask[0] = 1 / keepProb;
          a[0] = activate(z[0], activation) * mask[0];
        }
      }
      preActs.push(z);
      acts.push(a);
      masks.push(mask);
      cur = a;
    }
    return { acts, preActs, masks, prob: clamp(cur[0], 1e-7, 1 - 1e-7) };
  }

  function evaluate(dataset) {
    let lossSum = 0;
    let correct = 0;
    for (let i = 0; i < dataset.length; i++) {
      const d = dataset[i];
      const p = forwardSample(d.x, d.y, false).prob;
      lossSum += -(d.label * Math.log(p) + (1 - d.label) * Math.log(1 - p));
      if ((p >= 0.5 ? 1 : 0) === d.label) correct++;
    }
    return {
      loss: lossSum / Math.max(1, dataset.length),
      acc: correct / Math.max(1, dataset.length),
    };
  }

  const lossHistory = [];
  const valLossHistory = [];
  let bestValLoss = Infinity;
  let bestSnap = cloneParams();
  let staleEpochs = 0;
  let stoppedEpoch = totalEpochs;
  const patience = 10;

  for (let ep = 1; ep <= totalEpochs; ep++) {
    const order = shuffleIdx(rng, trainSet);
    for (let start = 0; start < order.length; start += effBatch) {
      const end = Math.min(order.length, start + effBatch);
      const bLen = end - start;
      const gW = W.map((mat) => mat.map((row) => new Array(row.length).fill(0)));
      const gB = B.map((vec) => new Array(vec.length).fill(0));

      for (let idx = start; idx < end; idx++) {
        const sample = order[idx];
        const jx = augment ? randNorm(rng, 0, 0.08) : 0;
        const jy = augment ? randNorm(rng, 0, 0.08) : 0;
        const fwd = forwardSample(sample.x + jx, sample.y + jy, true);
        let delta = [fwd.prob - sample.label];

        for (let l = numW - 1; l >= 0; l--) {
          const prevA = fwd.acts[l];
          const outLen = arch[l + 1];
          const inLen = arch[l];
          for (let o = 0; o < outLen; o++) {
            gB[l][o] += delta[o];
            const gRow = gW[l][o];
            for (let i = 0; i < inLen; i++) gRow[i] += delta[o] * prevA[i];
          }
          if (l > 0) {
            const nextDelta = new Array(inLen).fill(0);
            for (let i = 0; i < inLen; i++) {
              let s = 0;
              for (let o = 0; o < outLen; o++) s += W[l][o][i] * delta[o];
              const m = fwd.masks[l - 1];
              const dAct = activateDeriv(fwd.preActs[l - 1][i], activation);
              nextDelta[i] = s * dAct * (m ? m[i] : 1);
            }
            delta = nextDelta;
          }
        }
      }

      // Norma de gradiente con recorte para evitar NaN con lr alto
      let sqNorm = 0;
      for (let l = 0; l < numW; l++) {
        for (let o = 0; o < gW[l].length; o++) {
          gB[l][o] /= bLen;
          sqNorm += gB[l][o] * gB[l][o];
          for (let i = 0; i < gW[l][o].length; i++) {
            gW[l][o][i] = gW[l][o][i] / bLen + safeL2 * W[l][o][i];
            sqNorm += gW[l][o][i] * gW[l][o][i];
          }
        }
      }
      const gNorm = Math.sqrt(sqNorm);
      const scale = gNorm > 10 ? 10 / gNorm : 1;

      for (let l = 0; l < numW; l++) {
        for (let o = 0; o < W[l].length; o++) {
          B[l][o] -= safeLr * gB[l][o] * scale;
          for (let i = 0; i < W[l][o].length; i++) {
            W[l][o][i] -= safeLr * gW[l][o][i] * scale;
          }
        }
      }
    }

    const tr = evaluate(trainSet);
    const va = evaluate(valSet);
    lossHistory.push(tr.loss);
    valLossHistory.push(va.loss);

    if (va.loss < bestValLoss - 1e-4) {
      bestValLoss = va.loss;
      bestSnap = cloneParams();
      staleEpochs = 0;
    } else {
      staleEpochs++;
    }

    if (earlyStop && ep >= 6 && staleEpochs >= patience) {
      stoppedEpoch = ep;
      restoreParams(bestSnap);
      break;
    }
  }

  const finalTrain = evaluate(trainSet);
  const finalVal = evaluate(valSet);

  return {
    lossHistory,
    valLossHistory,
    trainAcc: finalTrain.acc,
    valAcc: finalVal.acc,
    stoppedEpoch,
    predictProb(x, y) {
      const nx = (finite(x, 0) - mx) / sx;
      const ny = (finite(y, 0) - my) / sy;
      return forwardSample(nx, ny, false).prob;
    },
  };
}

export function backpropTrace({
  x = 1.2,
  w1 = 0.6,
  b1 = 0.1,
  w2 = -0.8,
  b2 = 0.2,
  y = 1,
  eps = 1e-4,
} = {}) {
  const safeEps = clamp(Math.abs(finite(eps, 1e-4)), 1e-7, 1e-2);

  function forward(pw1, pb1, pw2, pb2) {
    const z1 = pw1 * x + pb1;
    const a1 = Math.tanh(clamp(z1, -20, 20));
    const z2 = pw2 * a1 + pb2;
    const pred = sigmoid(z2);
    const pClip = clamp(pred, 1e-12, 1 - 1e-12);
    const loss = -(y * Math.log(pClip) + (1 - y) * Math.log(1 - pClip));
    return { a1, z2, pred, loss };
  }

  const base = forward(w1, b1, w2, b2);
  const dz2 = base.pred - y;
  const gradAnalytic = {
    dw1: dz2 * w2 * (1 - base.a1 * base.a1) * x,
    db1: dz2 * w2 * (1 - base.a1 * base.a1),
    dw2: dz2 * base.a1,
    db2: dz2,
  };

  const gradNumeric = {
    dw1:
      (forward(w1 + safeEps, b1, w2, b2).loss - forward(w1 - safeEps, b1, w2, b2).loss) /
      (2 * safeEps),
    db1:
      (forward(w1, b1 + safeEps, w2, b2).loss - forward(w1, b1 - safeEps, w2, b2).loss) /
      (2 * safeEps),
    dw2:
      (forward(w1, b1, w2 + safeEps, b2).loss - forward(w1, b1, w2 - safeEps, b2).loss) /
      (2 * safeEps),
    db2:
      (forward(w1, b1, w2, b2 + safeEps).loss - forward(w1, b1, w2, b2 - safeEps).loss) /
      (2 * safeEps),
  };

  let relError = 0;
  for (const k of ['dw1', 'db1', 'dw2', 'db2']) {
    const err =
      Math.abs(gradAnalytic[k] - gradNumeric[k]) /
      Math.max(1e-8, Math.abs(gradAnalytic[k]) + Math.abs(gradNumeric[k]));
    if (err > relError) relError = err;
  }

  return {
    a1: base.a1,
    z2: base.z2,
    pred: base.pred,
    loss: base.loss,
    gradAnalytic,
    gradNumeric,
    relError,
  };
}

export function simulateDeepFlow({
  depth = 10,
  init = 'random',
  norm = 'none',
  residual = false,
  activation = 'tanh',
  seed = 1,
} = {}) {
  const rng = mulberry32(seed);
  const L = clamp(Math.round(depth), 2, 24);
  const width = 16;
  const batch = 16;

  // Entradas batch x width con varianza unitaria
  let H = Array.from({ length: batch }, () =>
    Array.from({ length: width }, () => randNorm(rng, 0, 1))
  );

  const weights = [];
  for (let l = 0; l < L; l++) {
    let std = 0;
    if (init === 'zeros') {
      std = 0;
    } else if (init === 'he') {
      const gain = activation === 'relu' || activation === 'gelu' ? 2 : 1;
      std = Math.sqrt(gain / width);
    } else {
      // Inicialización ingenua grande (sin escalar por fan-in): satura tanh/sigmoid y explota en linear/relu
      std = 1.2;
    }
    const Wl = Array.from({ length: width }, () =>
      Array.from({ length: width }, () => (std === 0 ? 0 : randNorm(rng, 0, std)))
    );
    weights.push(Wl);
  }

  const layerStds = [];
  const caches = [];

  for (let l = 0; l < L; l++) {
    const Wl = weights[l];
    // Pre-activación: H @ Wl^T
    const Z = Array.from({ length: batch }, (_, b) => {
      const row = new Array(width);
      for (let o = 0; o < width; o++) {
        let s = 0;
        for (let i = 0; i < width; i++) s += H[b][i] * Wl[o][i];
        row[o] = clamp(s, -1e9, 1e9);
      }
      return row;
    });

    let normZ = Z;
    let normScale = new Array(batch).fill(1);
    if (norm === 'batch') {
      normZ = Array.from({ length: batch }, () => new Array(width).fill(0));
      const featScales = new Array(width).fill(1);
      for (let o = 0; o < width; o++) {
        let m = 0;
        for (let b = 0; b < batch; b++) m += Z[b][o];
        m /= batch;
        let v = 0;
        for (let b = 0; b < batch; b++) {
          const d = Z[b][o] - m;
          v += d * d;
        }
        const inv = 1 / Math.sqrt(v / batch + 1e-5);
        featScales[o] = inv;
        for (let b = 0; b < batch; b++) normZ[b][o] = (Z[b][o] - m) * inv;
      }
      normScale = featScales;
    } else if (norm === 'layer') {
      normZ = Array.from({ length: batch }, (_, b) => {
        let m = 0;
        for (let o = 0; o < width; o++) m += Z[b][o];
        m /= width;
        let v = 0;
        for (let o = 0; o < width; o++) {
          const d = Z[b][o] - m;
          v += d * d;
        }
        const inv = 1 / Math.sqrt(v / width + 1e-5);
        normScale[b] = inv;
        return Z[b].map((val) => (val - m) * inv);
      });
    }

    const A = normZ.map((row) => row.map((val) => activate(val, activation)));
    const nextH = residual
      ? A.map((row, b) => row.map((val, o) => clamp(H[b][o] + val * 0.5, -1e9, 1e9)))
      : A;

    const flat = [];
    for (let b = 0; b < batch; b++) {
      for (let o = 0; o < width; o++) flat.push(nextH[b][o]);
    }
    layerStds.push(stdDev(flat));
    caches.push({ normZ, normScale });
    H = nextH;
  }

  // Retropropagación real desde gradiente normalizado en la salida
  let G = Array.from({ length: batch }, () =>
    Array.from({ length: width }, () => randNorm(rng, 0, 1))
  );
  let initNorm = 0;
  for (let b = 0; b < batch; b++) initNorm += dot(G[b], G[b]);
  initNorm = Math.sqrt(initNorm) || 1;
  G = G.map((row) => row.map((v) => v / initNorm));

  const gradNormsRev = [];
  for (let l = L - 1; l >= 0; l--) {
    const Wl = weights[l];
    const { normZ, normScale } = caches[l];
    // Derivada de activación
    const dZ = Array.from({ length: batch }, (_, b) =>
      Array.from({ length: width }, (_, o) => {
        const gRes = residual ? G[b][o] * 0.5 : G[b][o];
        return gRes * activateDeriv(normZ[b][o], activation);
      })
    );

    // Proyección aproximada exacta para centrado/escala de BatchNorm/LayerNorm
    let dPre = dZ;
    if (norm === 'batch') {
      dPre = Array.from({ length: batch }, () => new Array(width).fill(0));
      for (let o = 0; o < width; o++) {
        let sumD = 0;
        let sumDY = 0;
        for (let b = 0; b < batch; b++) {
          sumD += dZ[b][o];
          sumDY += dZ[b][o] * normZ[b][o];
        }
        const inv = normScale[o];
        for (let b = 0; b < batch; b++) {
          dPre[b][o] = (dZ[b][o] - sumD / batch - normZ[b][o] * (sumDY / batch)) * inv;
        }
      }
    } else if (norm === 'layer') {
      dPre = Array.from({ length: batch }, (_, b) => {
        let sumD = 0;
        let sumDY = 0;
        for (let o = 0; o < width; o++) {
          sumD += dZ[b][o];
          sumDY += dZ[b][o] * normZ[b][o];
        }
        const inv = normScale[b];
        return dZ[b].map(
          (val, o) => (val - sumD / width - normZ[b][o] * (sumDY / width)) * inv
        );
      });
    }

    const prevG = Array.from({ length: batch }, (_, b) => {
      const row = new Array(width);
      for (let i = 0; i < width; i++) {
        let s = 0;
        for (let o = 0; o < width; o++) s += dPre[b][o] * Wl[o][i];
        row[i] = clamp(residual ? G[b][i] + s : s, -1e9, 1e9);
      }
      return row;
    });

    let sq = 0;
    for (let b = 0; b < batch; b++) sq += dot(prevG[b], prevG[b]);
    gradNormsRev.push(Math.sqrt(sq));
    G = prevG;
  }

  const gradNorms = gradNormsRev.reverse();
  const maxStd = Math.max(...layerStds);
  const lastStd = layerStds[layerStds.length - 1];
  const firstGrad = gradNorms[0];
  const lastGrad = Math.max(gradNorms[gradNorms.length - 1], 1e-12);
  const maxGrad = Math.max(...gradNorms);

  let status = 'healthy';
  if (init === 'zeros' || maxStd < 1e-5 || (lastStd < 1e-4 && !residual)) {
    status = 'dead';
  } else if (maxStd > 50 || maxGrad > 1000 || firstGrad / lastGrad > 100) {
    status = 'exploding';
  } else if (lastStd < 0.01 || firstGrad < 0.01 * lastGrad || firstGrad < 1e-3) {
    status = 'vanishing';
  }

  return { layerStds, gradNorms, status };
}

export function runOptimizerRace({
  optimizer = 'sgd',
  lr = 0.05,
  steps = 50,
  beta1 = 0.9,
  beta2 = 0.999,
  weightDecay = 0,
} = {}) {
  const nSteps = clamp(Math.round(steps), 1, 500);
  const safeLr = clamp(finite(lr, 0.05), 1e-5, 2.0);
  const b1 = clamp(finite(beta1, 0.9), 0, 0.999);
  const b2 = clamp(finite(beta2, 0.999), 0.1, 0.9999);
  const wd = Math.max(0, finite(weightDecay, 0));

  const lossFn = (x, y) => 0.08 * x * x + 6 * y * y;
  let x = -4.0;
  let y = 1.5;
  let vx = 0;
  let vy = 0;
  let mx = 0;
  let my = 0;
  let sx = 0;
  let sy = 0;
  let diverged = false;

  const path = [{ x, y, loss: lossFn(x, y) }];

  for (let t = 1; t <= nSteps; t++) {
    let gx = 0.16 * x;
    let gy = 12 * y;

    if (optimizer === 'adamw') {
      x *= 1 - safeLr * wd;
      y *= 1 - safeLr * wd;
    } else if (wd > 0) {
      gx += wd * x;
      gy += wd * y;
    }

    switch (optimizer) {
      case 'momentum': {
        vx = b1 * vx + gx;
        vy = b1 * vy + gy;
        x -= safeLr * vx;
        y -= safeLr * vy;
        break;
      }
      case 'rmsprop': {
        const rho = b2 >= 0.99 ? 0.9 : b2;
        sx = rho * sx + (1 - rho) * gx * gx;
        sy = rho * sy + (1 - rho) * gy * gy;
        x -= (safeLr * gx) / (Math.sqrt(sx) + 1e-8);
        y -= (safeLr * gy) / (Math.sqrt(sy) + 1e-8);
        break;
      }
      case 'adam':
      case 'adamw': {
        mx = b1 * mx + (1 - b1) * gx;
        my = b1 * my + (1 - b1) * gy;
        sx = b2 * sx + (1 - b2) * gx * gx;
        sy = b2 * sy + (1 - b2) * gy * gy;
        const bc1 = 1 - Math.pow(b1, t);
        const bc2 = 1 - Math.pow(b2, t);
        const mxHat = mx / bc1;
        const myHat = my / bc1;
        const sxHat = sx / bc2;
        const syHat = sy / bc2;
        x -= (safeLr * mxHat) / (Math.sqrt(sxHat) + 1e-8);
        y -= (safeLr * myHat) / (Math.sqrt(syHat) + 1e-8);
        break;
      }
      default: {
        x -= safeLr * gx;
        y -= safeLr * gy;
        break;
      }
    }

    const loss = lossFn(x, y);
    if (!Number.isFinite(loss) || loss > 1e6 || Math.hypot(x, y) > 1e4) {
      diverged = true;
      path.push({ x: clamp(x, -1e3, 1e3), y: clamp(y, -1e3, 1e3), loss: 1e6 });
      break;
    }
    path.push({ x, y, loss });
  }

  const finalLoss = path[path.length - 1].loss;
  return {
    path,
    finalLoss,
    converged: !diverged && finalLoss < 0.05,
    diverged,
  };
}

export function simulateLRSchedule({
  mode = 'constant',
  baseLr = 0.05,
  warmupSteps = 10,
  totalSteps = 80,
  clipNorm = 0,
  spikeStep = 42,
} = {}) {
  const n = clamp(Math.round(totalSteps), 5, 400);
  const wSteps = clamp(Math.round(warmupSteps), 0, n);
  const lr0 = clamp(finite(baseLr, 0.05), 1e-5, 2.0);
  const clip = Math.max(0, finite(clipNorm, 0));

  let x = -3.0;
  let y = 1.2;
  const lrs = [];
  const losses = [];
  const gradNorms = [];
  let exploded = false;

  for (let t = 0; t < n; t++) {
    let curLr = lr0;
    if (mode === 'decay') {
      curLr = lr0 * Math.pow(0.955, t);
    } else if (mode === 'warmup-cosine') {
      if (wSteps > 0 && t < wSteps) {
        curLr = lr0 * ((t + 1) / wSteps);
      } else {
        const denom = Math.max(1, n - wSteps);
        const prog = clamp((t - wSteps) / denom, 0, 1);
        curLr = lr0 * (0.05 + 0.95 * 0.5 * (1 + Math.cos(Math.PI * prog)));
      }
    }

    let gx = 0.35 * x;
    let gy = 5.5 * y;
    if (t === spikeStep) {
      // Lote anómalo: inyecta un gradiente gigante incluso cerca del mínimo
      gx += (x >= 0 ? 1 : -1) * 32;
      gy += (y >= 0 ? 1 : -1) * 32;
    }

    let gNorm = Math.hypot(gx, gy);
    if (clip > 0 && gNorm > clip) {
      const s = clip / gNorm;
      gx *= s;
      gy *= s;
      gNorm = clip;
    }

    x -= curLr * gx;
    y -= curLr * gy;
    const rawLoss = 0.175 * x * x + 2.75 * y * y;
    if (!Number.isFinite(rawLoss) || rawLoss > 1e3) {
      exploded = true;
      lrs.push(curLr);
      losses.push(1e3);
      gradNorms.push(Math.min(gNorm, 1e3));
      x = clamp(x, -40, 40);
      y = clamp(y, -40, 40);
      continue;
    }
    lrs.push(curLr);
    losses.push(rawLoss);
    gradNorms.push(gNorm);
  }

  return { lrs, losses, gradNorms, exploded };
}

export function simulateMiniBatch({
  batchSize = 16,
  total = 256,
  epochs = 6,
  seed = 1,
} = {}) {
  const rng = mulberry32(seed);
  const nTotal = clamp(Math.round(total), 8, 2048);
  const bSize = clamp(Math.round(batchSize), 1, nTotal);
  const nEp = clamp(Math.round(epochs), 1, 30);

  // Dataset sintético linealmente separable con algo de ruido
  const dataset = Array.from({ length: nTotal }, () => {
    const label = rng() > 0.5 ? 1 : 0;
    const x1 = randNorm(rng, label === 1 ? 1.1 : -1.1, 0.9);
    const x2 = randNorm(rng, label === 1 ? 0.8 : -0.8, 0.9);
    return { x1, x2, label };
  });

  let w1 = 0;
  let w2 = 0;
  let b = 0;
  const lr = 0.25;
  const lossHistory = [];

  for (let ep = 0; ep < nEp; ep++) {
    const order = shuffleIdx(rng, dataset);
    for (let s = 0; s < nTotal; s += bSize) {
      const end = Math.min(nTotal, s + bSize);
      const cnt = end - s;
      let gw1 = 0;
      let gw2 = 0;
      let gb = 0;
      let lSum = 0;
      for (let i = s; i < end; i++) {
        const d = order[i];
        const p = clamp(sigmoid(w1 * d.x1 + w2 * d.x2 + b), 1e-7, 1 - 1e-7);
        lSum += -(d.label * Math.log(p) + (1 - d.label) * Math.log(1 - p));
        const diff = p - d.label;
        gw1 += diff * d.x1;
        gw2 += diff * d.x2;
        gb += diff;
      }
      lossHistory.push(lSum / cnt);
      w1 -= (lr * gw1) / cnt;
      w2 -= (lr * gw2) / cnt;
      b -= (lr * gb) / cnt;
    }
  }

  const diffs = [];
  for (let i = 1; i < lossHistory.length; i++) {
    diffs.push(lossHistory[i] - lossHistory[i - 1]);
  }
  const steps = lossHistory.length;
  const stepNoise = stdDev(diffs);
  // Overhead por paso + cómputo proporcional al volumen total de muestras
  const timeEstimate = Number((steps * 0.8 + nTotal * nEp * 0.015).toFixed(2));

  return { steps, lossHistory, stepNoise, timeEstimate };
}

// ---------------------------------------------------------------------------
// 2. Visión por computador
// ---------------------------------------------------------------------------

export function conv2D(image, kernel, { stride = 1, padding = 0 } = {}) {
  const H = Array.isArray(image) ? image.length : 0;
  const W = H > 0 && Array.isArray(image[0]) ? image[0].length : 0;
  const kH = Array.isArray(kernel) ? kernel.length : 0;
  const kW = kH > 0 && Array.isArray(kernel[0]) ? kernel[0].length : 0;
  const st = Math.max(1, Math.round(stride));
  const pad = Math.max(0, Math.round(padding));

  if (H === 0 || W === 0 || kH === 0 || kW === 0) {
    return { output: [], outSize: 0 };
  }

  const outH = Math.floor((H + 2 * pad - kH) / st) + 1;
  const outW = Math.floor((W + 2 * pad - kW) / st) + 1;
  if (outH <= 0 || outW <= 0) {
    return { output: [], outSize: 0 };
  }

  const output = new Array(outH);
  for (let r = 0; r < outH; r++) {
    const row = new Array(outW);
    for (let c = 0; c < outW; c++) {
      let sum = 0;
      for (let kr = 0; kr < kH; kr++) {
        const ir = r * st + kr - pad;
        if (ir < 0 || ir >= H) continue;
        for (let kc = 0; kc < kW; kc++) {
          const ic = c * st + kc - pad;
          if (ic < 0 || ic >= W) continue;
          sum += finite(image[ir][ic]) * finite(kernel[kr][kc]);
        }
      }
      row[c] = sum;
    }
    output[r] = row;
  }

  return { output, outSize: outH };
}

export function pool2D(matrix, { size = 2, stride = 2, mode = 'max' } = {}) {
  const H = Array.isArray(matrix) ? matrix.length : 0;
  const W = H > 0 && Array.isArray(matrix[0]) ? matrix[0].length : 0;
  const sz = Math.max(1, Math.round(size));
  const st = Math.max(1, Math.round(stride));
  if (H === 0 || W === 0) return { output: [], outSize: 0 };

  const outH = Math.floor((H - sz) / st) + 1;
  const outW = Math.floor((W - sz) / st) + 1;
  if (outH <= 0 || outW <= 0) return { output: [], outSize: 0 };

  const isAvg = mode === 'avg' || mode === 'mean';
  const output = new Array(outH);
  for (let r = 0; r < outH; r++) {
    const row = new Array(outW);
    for (let c = 0; c < outW; c++) {
      let acc = isAvg ? 0 : -Infinity;
      for (let pr = 0; pr < sz; pr++) {
        for (let pc = 0; pc < sz; pc++) {
          const v = finite(matrix[r * st + pr][c * st + pc]);
          if (isAvg) acc += v;
          else if (v > acc) acc = v;
        }
      }
      row[c] = isAvg ? acc / (sz * sz) : acc;
    }
    output[r] = row;
  }
  return { output, outSize: outH };
}

export function calcConvOutputAndParams({
  inSize = 32,
  k = 3,
  padding = 0,
  stride = 1,
  inCh = 3,
  outCh = 16,
  pool = 1,
  separable = false,
} = {}) {
  const sIn = Math.max(1, Math.round(inSize));
  const sK = Math.max(1, Math.round(k));
  const sPad = Math.max(0, Math.round(padding));
  const sSt = Math.max(1, Math.round(stride));
  const sPool = Math.max(1, Math.round(pool));
  const ci = Math.max(1, Math.round(inCh));
  const co = Math.max(1, Math.round(outCh));

  const outSize = Math.max(0, Math.floor((sIn + 2 * sPad - sK) / sSt) + 1);
  const pooledSize = sPool > 1 ? Math.floor(outSize / sPool) : outSize;
  const standardParams = sK * sK * ci * co + co;
  const sepParams = sK * sK * ci + ci * co + co;
  const params = separable ? sepParams : standardParams;
  const savingsPct =
    standardParams > 0 ? Math.max(0, ((standardParams - params) / standardParams) * 100) : 0;

  return {
    outSize,
    pooledSize,
    params,
    standardParams,
    savingsPct: Number(savingsPct.toFixed(2)),
  };
}

export function computeIoU(boxA, boxB) {
  if (!boxA || !boxB) return 0;
  const ax = finite(boxA.x);
  const ay = finite(boxA.y);
  const aw = Math.max(0, finite(boxA.w));
  const ah = Math.max(0, finite(boxA.h));
  const bx = finite(boxB.x);
  const by = finite(boxB.y);
  const bw = Math.max(0, finite(boxB.w));
  const bh = Math.max(0, finite(boxB.h));

  const x1 = Math.max(ax, bx);
  const y1 = Math.max(ay, by);
  const x2 = Math.min(ax + aw, bx + bw);
  const y2 = Math.min(ay + ah, by + bh);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = aw * ah + bw * bh - inter;
  if (union <= 0) return 0;
  return clamp(inter / union, 0, 1);
}

export function runNMS(boxes, iouThreshold = 0.5, scoreThreshold = 0.2) {
  if (!Array.isArray(boxes) || boxes.length === 0) {
    return { kept: [], suppressed: [] };
  }
  const iouThr = clamp(finite(iouThreshold, 0.5), 0, 1);
  const scoreThr = finite(scoreThreshold, 0.2);

  // Orden estricto descendente por confianza (score)
  const indexed = boxes.map((b, idx) => ({
    box: { ...b, score: finite(b.score, 0) },
    idx,
  }));
  indexed.sort((a, b) => {
    if (b.box.score !== a.box.score) return b.box.score - a.box.score;
    return a.idx - b.idx;
  });

  const kept = [];
  const suppressed = [];

  for (const item of indexed) {
    const candidate = item.box;
    if (candidate.score < scoreThr) {
      suppressed.push({ ...candidate, reason: 'score' });
      continue;
    }
    let blocked = false;
    let maxOverlap = 0;
    for (let i = 0; i < kept.length; i++) {
      const ov = computeIoU(candidate, kept[i]);
      if (ov > maxOverlap) maxOverlap = ov;
      if (ov > iouThr) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      suppressed.push({ ...candidate, reason: 'iou', maxIoU: maxOverlap });
    } else {
      kept.push(candidate);
    }
  }

  return { kept, suppressed };
}

export function computeSegmentationIoU(predMask, gtMask) {
  const flat = (m) => {
    if (!Array.isArray(m)) return [];
    if (m.length > 0 && Array.isArray(m[0])) return m.flat();
    return m;
  };
  const p = flat(predMask);
  const g = flat(gtMask);
  const n = Math.min(p.length, g.length);
  if (n === 0) return { iou: 0, dice: 0, pixelAcc: 0 };

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (let i = 0; i < n; i++) {
    const pv = finite(p[i]) > 0.5 ? 1 : 0;
    const gv = finite(g[i]) > 0.5 ? 1 : 0;
    if (pv === 1 && gv === 1) tp++;
    else if (pv === 1 && gv === 0) fp++;
    else if (pv === 0 && gv === 1) fn++;
    else tn++;
  }
  const union = tp + fp + fn;
  const iou = union > 0 ? tp / union : 1;
  const diceDen = 2 * tp + fp + fn;
  const dice = diceDen > 0 ? (2 * tp) / diceDen : 1;
  const pixelAcc = (tp + tn) / n;
  return { iou, dice, pixelAcc };
}

export function tripletLossEval({ dPos = 0.4, dNeg = 0.7, margin = 0.3 } = {}) {
  const dp = Math.max(0, finite(dPos, 0.4));
  const dn = Math.max(0, finite(dNeg, 0.7));
  const m = Math.max(0, finite(margin, 0.3));
  const raw = dp - dn + m;
  const loss = raw > 1e-12 ? raw : 0;
  let status = 'easy';
  if (dn < dp) status = 'hard';
  else if (loss > 0) status = 'semi-hard';
  return { loss, status };
}

export function styleTransferSim({
  contentLayer = 4,
  styleLayers = [1, 2, 3, 4, 5],
  contentWeight = 1,
  styleWeight = 100,
} = {}) {
  const cLayer = clamp(Math.round(contentLayer), 1, 5);
  // Contenido óptimo en capas profundas (4-5)
  const contentScoreMap = { 1: 0.25, 2: 0.48, 3: 0.74, 4: 1.0, 5: 0.92 };
  const contentScore = contentScoreMap[cLayer] ?? 0.5;

  // Estilo óptimo combinando múltiples capas desde la 1 hasta la 5
  const validSet = new Set(
    (Array.isArray(styleLayers) ? styleLayers : [])
      .map((l) => Math.round(Number(l)))
      .filter((l) => l >= 1 && l <= 5)
  );
  const hasEarly = validSet.has(1) || validSet.has(2);
  const hasMid = validSet.has(3);
  const hasLate = validSet.has(4) || validSet.has(5);
  const coverage = validSet.size / 5;
  const spanBonus = (hasEarly ? 0.12 : 0) + (hasMid ? 0.06 : 0) + (hasLate ? 0.12 : 0);
  const styleScore = clamp(coverage * 0.7 + spanBonus, 0, 1);

  const cw = Math.max(1e-6, finite(contentWeight, 1));
  const sw = Math.max(1e-6, finite(styleWeight, 100));
  const logRatio = Math.log10(sw / cw);
  // Óptimo clásico Gatys alrededor de styleWeight/contentWeight ≈ 100 (log10 = 2)
  const balance = clamp(Math.exp(-Math.pow((logRatio - 2.0) / 1.4, 2)), 0, 1);

  let diagnosis = 'Equilibrio correcto: contenido en capa profunda y estilo multicapa.';
  if (cLayer <= 2) {
    diagnosis = 'Contenido demasiado superficial: conserva píxeles crudos en vez de estructura.';
  } else if (validSet.size < 3 || !hasEarly || !hasLate) {
    diagnosis = 'Faltan capas de estilo: combina capas iniciales (textura) hasta profundas (trazo global).';
  } else if (logRatio < 0.8) {
    diagnosis = 'Demasiado peso de contenido: el estilo apenas se aprecia.';
  } else if (logRatio > 3.2) {
    diagnosis = 'Demasiado peso de estilo: se pierde la silueta del contenido.';
  }

  return {
    contentScore: Number(contentScore.toFixed(3)),
    styleScore: Number(styleScore.toFixed(3)),
    balance: Number(balance.toFixed(3)),
    diagnosis,
  };
}

// ---------------------------------------------------------------------------
// 3. Secuencias, lenguaje y Transformers
// ---------------------------------------------------------------------------

export function simulateSequenceMemory({ length = 24, cell = 'rnn', seed = 1 } = {}) {
  const rng = mulberry32(seed);
  const T = clamp(Math.round(length), 2, 200);
  const signalRetention = [1];
  let state = 1;
  let grad = 1;

  for (let t = 1; t < T; t++) {
    if (cell === 'lstm') {
      const forgetGate = randRange(rng, 0.945, 0.99);
      state *= forgetGate;
      grad *= forgetGate;
    } else if (cell === 'gru') {
      const updateGate = randRange(rng, 0.84, 0.94);
      state *= updateGate;
      grad *= updateGate * 0.985;
    } else {
      // RNN vanilla: W * tanh'(z) atenúa señal y gradiente exponencialmente
      const recurrent = randRange(rng, 0.72, 0.92);
      const dTanh = 1 - Math.pow(Math.tanh(randRange(rng, 0.4, 1.0)), 2);
      state = Math.abs(Math.tanh(state * recurrent));
      grad *= Math.max(0.25, recurrent * dTanh);
    }
    signalRetention.push(clamp(state, 0, 1));
  }

  return {
    signalRetention,
    finalRetention: signalRetention[signalRetention.length - 1],
    gradientDecay: clamp(grad, 0, 1),
  };
}

export function wakeWordDetect({ bidirectional = false, lookahead = 0, seed = 1 } = {}) {
  const rng = mulberry32(seed);
  const frames = 40;
  const frameMs = 25;
  const look = clamp(Math.round(lookahead), 0, 16);
  const effectiveLook = bidirectional ? 16 : look;

  // Ventana real de palabra clave: 14..22; distractor parcial "sol...": 4..7
  const scores = [];
  let tp = 0;
  let fp = 0;
  let fn = 0;

  for (let t = 0; t < frames; t++) {
    const inTarget = t >= 14 && t <= 22;
    const inDistractor = t >= 4 && t <= 7;
    const noise = randNorm(rng, 0, 0.08);
    let score = 0.08 + noise;

    if (inTarget) {
      const ctxBoost = Math.min(1, effectiveLook / 8);
      score = 0.48 + 0.42 * ctxBoost + noise;
    } else if (inDistractor) {
      const rejectBoost = Math.min(1, effectiveLook / 6);
      score = 0.66 - 0.50 * rejectBoost + noise;
    }

    score = clamp(score, 0, 1);
    scores.push(score);

    const pred = score >= 0.5;
    if (pred && inTarget) tp++;
    else if (pred && !inTarget) fp++;
    else if (!pred && inTarget) fn++;
  }

  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const delayMs = bidirectional ? 400 : frameMs + look * frameMs;

  return { scores, recall, precision, delayMs };
}

export function embeddingArithmetic(vecA, vecB, vecC, vocab) {
  const n = Math.min(vecA.length, vecB.length, vecC.length);
  const target = new Array(n);
  for (let i = 0; i < n; i++) {
    target[i] = finite(vecA[i]) - finite(vecB[i]) + finite(vecC[i]);
  }

  const entries = [];
  if (Array.isArray(vocab)) {
    for (const item of vocab) {
      if (!item) continue;
      const vec = item.vec ?? item.vector;
      if (!Array.isArray(vec)) continue;
      entries.push({ word: String(item.word ?? item.label ?? ''), sim: cosineSim(target, vec) });
    }
  } else if (vocab && typeof vocab === 'object') {
    for (const [word, vec] of Object.entries(vocab)) {
      if (!Array.isArray(vec)) continue;
      entries.push({ word, sim: cosineSim(target, vec) });
    }
  }

  entries.sort((a, b) => b.sim - a.sim);
  return {
    target,
    nearest: entries,
    dimCount: n,
  };
}

export function beamSearchTree(tokenGraph, { beamWidth = 1, depth = 3 } = {}) {
  const width = clamp(Math.round(beamWidth), 1, 20);
  const maxD = clamp(Math.round(depth), 1, 10);
  if (!tokenGraph || typeof tokenGraph !== 'object') {
    return { bestSeq: [], bestLogProb: -Infinity, candidates: [] };
  }

  const startKey =
    tokenGraph.__start !== undefined
      ? '__start'
      : tokenGraph.START !== undefined
      ? 'START'
      : tokenGraph.start !== undefined
      ? 'start'
      : tokenGraph['<BOS>'] !== undefined
      ? '<BOS>'
      : Object.keys(tokenGraph)[0];

  function getEdges(node) {
    const raw = tokenGraph[node];
    if (!raw) return [];
    if (Array.isArray(raw)) {
      return raw.map((e) => ({
        token: String(e.token ?? e.word ?? e.to ?? ''),
        logProb:
          e.logProb !== undefined ? finite(e.logProb, -20) : safeLog(Math.max(EPS, finite(e.prob, 0))),
      }));
    }
    if (typeof raw === 'object') {
      return Object.entries(raw).map(([tok, val]) => ({
        token: tok,
        logProb: safeLog(Math.max(EPS, finite(val, 0))),
      }));
    }
    return [];
  }

  let beam = [{ node: startKey, seq: [], logProb: 0 }];
  for (let d = 0; d < maxD; d++) {
    const expanded = [];
    for (const hyp of beam) {
      const edges = getEdges(hyp.node);
      if (edges.length === 0) {
        expanded.push(hyp);
        continue;
      }
      for (const e of edges) {
        expanded.push({
          node: e.token,
          seq: hyp.seq.concat(e.token),
          logProb: hyp.logProb + e.logProb,
        });
      }
    }
    if (expanded.length === 0) break;
    expanded.sort((a, b) => b.logProb - a.logProb);
    beam = expanded.slice(0, width);
  }

  const candidates = beam.map((h) => ({
    seq: h.seq,
    logProb: h.logProb,
    prob: Math.exp(Math.max(-80, h.logProb)),
  }));

  return {
    bestSeq: candidates[0]?.seq ?? [],
    bestLogProb: candidates[0]?.logProb ?? -Infinity,
    candidates,
  };
}

export function computeBLEU(candidate, references, maxN = 4) {
  const candToks = normalizeTextTokens(candidate);
  const refList = Array.isArray(references) ? references : [references];
  const refTokLists = refList.map((r) => normalizeTextTokens(r)).filter((arr) => arr.length > 0);
  const maxOrder = clamp(Math.round(maxN), 1, 4);

  if (candToks.length === 0 || refTokLists.length === 0) {
    return {
      bleu: 0,
      precisions: new Array(maxOrder).fill(0),
      bp: 0,
      warning: 'Texto vacío: no hay n-gramas que comparar.',
    };
  }

  // Penalización de brevedad (Papineni et al.)
  const c = candToks.length;
  let closestLen = refTokLists[0].length;
  for (let i = 1; i < refTokLists.length; i++) {
    const rl = refTokLists[i].length;
    if (
      Math.abs(rl - c) < Math.abs(closestLen - c) ||
      (Math.abs(rl - c) === Math.abs(closestLen - c) && rl < closestLen)
    ) {
      closestLen = rl;
    }
  }
  const bp = c > closestLen ? 1 : Math.exp(1 - closestLen / c);

  const countNgrams = (toks, n) => {
    const map = new Map();
    for (let i = 0; i <= toks.length - n; i++) {
      const key = toks.slice(i, i + n).join(' ');
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  };

  const precisions = [];
  const effectiveN = Math.min(maxOrder, c);
  let logSum = 0;

  for (let n = 1; n <= maxOrder; n++) {
    if (n > c) {
      precisions.push(0);
      continue;
    }
    const candMap = countNgrams(candToks, n);
    let total = 0;
    for (const v of candMap.values()) total += v;
    const maxRefCounts = new Map();
    for (const rt of refTokLists) {
      const rm = countNgrams(rt, n);
      for (const [k, v] of rm.entries()) {
        if (v > (maxRefCounts.get(k) || 0)) maxRefCounts.set(k, v);
      }
    }
    let clipped = 0;
    for (const [k, v] of candMap.entries()) {
      clipped += Math.min(v, maxRefCounts.get(k) || 0);
    }
    const p = total > 0 ? clipped / total : 0;
    precisions.push(p);
    if (n <= effectiveN) {
      const smoothP = p > 0 ? p : 0.05 / Math.max(1, total);
      logSum += Math.log(smoothP);
    }
  }

  const bleu = precisions[0] === 0 ? 0 : bp * Math.exp(logSum / Math.max(1, effectiveN));

  // Detectar explícitamente cegueras típicas de BLEU (negación / orden alterado)
  const negWords = new Set(['no', 'nunca', 'jamas', 'sin', 'not', 'never']);
  const candHasNeg = candToks.some((w) => negWords.has(w));
  const refHasNeg = refTokLists.some((rt) => rt.some((w) => negWords.has(w)));
  let warning =
    'BLEU solo cuenta solapamiento de n-gramas: no verifica gramática, coherencia ni sentido real.';
  if (candHasNeg !== refHasNeg && precisions[0] >= 0.5) {
    warning =
      'Cuidado: cambia la negación (sentido opuesto) pero BLEU sigue premiando las palabras repetidas.';
  } else if (precisions[0] >= 0.7 && effectiveN >= 2 && precisions[1] < 0.35) {
    warning =
      'Cuidado: orden desordenado / mala gramática, pero el alto solapamiento léxico engaña a BLEU.';
  }

  return { bleu, precisions, bp, warning };
}

export function computeAttentionQKV(tokens, Q, K, V) {
  const n = Math.min(Q?.length ?? 0, K?.length ?? 0);
  if (n === 0 || !Array.isArray(V) || V.length === 0) {
    return { weights: [], scores: [], outputs: [] };
  }
  const dk = Math.max(1, K[0]?.length ?? 1);
  const scale = Math.sqrt(dk);
  const dv = V[0]?.length ?? 0;
  const kLen = Math.min(K.length, V.length);

  const scores = new Array(n);
  const weights = new Array(n);
  const outputs = new Array(n);

  for (let i = 0; i < n; i++) {
    const scRow = new Array(kLen);
    for (let j = 0; j < kLen; j++) {
      scRow[j] = dot(Q[i], K[j]) / scale;
    }
    const wRow = softmax(scRow);
    const outRow = new Array(dv).fill(0);
    for (let j = 0; j < kLen; j++) {
      const w = wRow[j];
      const vRow = V[j];
      for (let m = 0; m < dv; m++) outRow[m] += w * finite(vRow[m]);
    }
    scores[i] = scRow;
    weights[i] = wRow;
    outputs[i] = outRow;
  }

  return { weights, scores, outputs };
}

export function transformerOrderMask({
  usePosEnc = true,
  maskMode = 'causal',
  sentence = ['perro', 'muerde', 'hombre'],
} = {}) {
  const toks = Array.isArray(sentence) && sentence.length > 0 ? sentence : ['perro', 'muerde', 'hombre'];
  const n = toks.length;
  const d = 8;
  const scale = Math.sqrt(d);

  // Embeddings deterministas + codificación posicional sinusoidal opcional
  const X = toks.map((tok, pos) => {
    const vec = new Array(d);
    for (let i = 0; i < d; i++) {
      let val = hashFloat(String(tok).toLowerCase(), i);
      if (usePosEnc) {
        const freq = Math.pow(10000, (2 * Math.floor(i / 2)) / d);
        val += (i % 2 === 0 ? Math.sin(pos / freq) : Math.cos(pos / freq)) * 0.7;
      }
      vec[i] = val;
    }
    return vec;
  });

  const seesFuture = maskMode !== 'causal';
  const attnMatrix = new Array(n);
  for (let i = 0; i < n; i++) {
    const logits = new Array(n);
    for (let j = 0; j < n; j++) {
      if (maskMode === 'causal' && j > i) {
        logits[j] = -Infinity;
      } else if (maskMode === 'sliding' && (j > i || i - j > 1)) {
        logits[j] = -Infinity;
      } else {
        logits[j] = dot(X[i], X[j]) / scale;
      }
    }
    attnMatrix[i] = softmax(logits);
  }

  const permInvariant = !usePosEnc && seesFuture;
  let modeLabel = 'Causal + PosEnc (GPT)';
  if (usePosEnc && seesFuture) modeLabel = 'Bidireccional + PosEnc (BERT)';
  else if (!usePosEnc && !seesFuture) modeLabel = 'Causal sin PosEnc';
  else if (!usePosEnc && seesFuture) modeLabel = 'Invariante al orden (bolsa de tokens)';

  return {
    permInvariant,
    seesFuture,
    modeLabel,
    attnMatrix,
  };
}

// ---------------------------------------------------------------------------
// 4. Recomendadores
// ---------------------------------------------------------------------------

export function collabFilterPredict(matrix, targetUser, targetItem, { normalizeMean = true } = {}) {
  if (!Array.isArray(matrix) || matrix.length === 0 || !matrix[targetUser]) {
    return { pred: 3, similarUsers: [], biasFixed: Boolean(normalizeMean) };
  }

  const isRated = (v) => v !== null && v !== undefined && Number.isFinite(Number(v));
  const means = matrix.map((row) => {
    let s = 0;
    let c = 0;
    for (let i = 0; i < row.length; i++) {
      if (isRated(row[i])) {
        s += Number(row[i]);
        c++;
      }
    }
    return c > 0 ? s / c : 3;
  });

  let minObs = Infinity;
  let maxObs = -Infinity;
  for (const row of matrix) {
    for (const v of row) {
      if (isRated(v)) {
        const num = Number(v);
        if (num < minObs) minObs = num;
        if (num > maxObs) maxObs = num;
      }
    }
  }
  const loBound = Number.isFinite(minObs) ? Math.min(1, minObs) : 1;
  const hiBound = Number.isFinite(maxObs) ? Math.max(5, maxObs) : 5;

  const targetRow = matrix[targetUser];
  const targetMean = means[targetUser];
  const similarUsers = [];

  for (let u = 0; u < matrix.length; u++) {
    if (u === targetUser) continue;
    const row = matrix[u];
    if (!isRated(row[targetItem])) continue;
    const aVec = [];
    const bVec = [];
    for (let j = 0; j < Math.min(targetRow.length, row.length); j++) {
      if (j === targetItem) continue;
      if (isRated(targetRow[j]) && isRated(row[j])) {
        aVec.push(Number(targetRow[j]) - (normalizeMean ? targetMean : 0));
        bVec.push(Number(row[j]) - (normalizeMean ? means[u] : 0));
      }
    }
    if (aVec.length === 0) continue;
    const sim = cosineSim(aVec, bVec);
    similarUsers.push({
      user: u,
      sim,
      rating: Number(row[targetItem]),
      mean: means[u],
    });
  }

  similarUsers.sort((a, b) => Math.abs(b.sim) - Math.abs(a.sim));

  let num = 0;
  let den = 0;
  for (const su of similarUsers) {
    if (Math.abs(su.sim) <= EPS) continue;
    if (!normalizeMean && su.sim < 0) continue;
    num += su.sim * (normalizeMean ? su.rating - su.mean : su.rating);
    den += Math.abs(su.sim);
  }

  const rawPred = den > EPS ? (normalizeMean ? targetMean + num / den : num / den) : targetMean;
  return {
    pred: clamp(rawPred, loBound, hiBound),
    similarUsers,
    biasFixed: Boolean(normalizeMean),
  };
}

export function contentHybridPredict(
  userPrefs,
  itemFeatures,
  { isColdUser = false, strategy = 'collab' } = {}
) {
  const prefVec = Array.isArray(userPrefs)
    ? userPrefs
    : Array.isArray(userPrefs?.vector)
    ? userPrefs.vector
    : [];
  const items = Array.isArray(itemFeatures) ? itemFeatures : [];

  const scored = items.map((item, idx) => {
    const feat = Array.isArray(item.features) ? item.features : [];
    const contentScore = prefVec.length > 0 && feat.length > 0 ? clamp((cosineSim(prefVec, feat) + 1) / 2, 0, 1) : 0.5;
    const popScore = clamp(finite(item.pop ?? 0.5), 0, 1);
    const collabScore = isColdUser ? popScore : clamp(finite(item.collabScore ?? popScore), 0, 1);

    let score = collabScore;
    if (strategy === 'content') {
      score = contentScore;
    } else if (strategy === 'hybrid') {
      const alpha = isColdUser ? 0.85 : 0.45;
      score = alpha * contentScore + (1 - alpha) * collabScore;
    }
    return {
      ...item,
      id: item.id ?? idx,
      score: Number(score.toFixed(4)),
      contentScore: Number(contentScore.toFixed(4)),
      collabScore: Number(collabScore.toFixed(4)),
    };
  });

  scored.sort((a, b) => b.score - a.score);

  let rmseEst = 0.82;
  let coldStartHandled = false;
  if (strategy === 'collab') {
    rmseEst = isColdUser ? 1.42 : 0.86;
    coldStartHandled = !isColdUser;
  } else if (strategy === 'content') {
    rmseEst = isColdUser ? 0.94 : 0.91;
    coldStartHandled = true;
  } else {
    rmseEst = isColdUser ? 0.84 : 0.71;
    coldStartHandled = true;
  }

  return {
    recommendations: scored,
    rmseEst,
    coldStartHandled,
  };
}

export function twoStageRank(
  catalogSize,
  { retrievalK = 100, latencyBudgetMs = 50, diversityBoost = 0.2 } = {}
) {
  const N = Math.max(1, Math.round(finite(catalogSize, 10000)));
  const K = clamp(Math.round(finite(retrievalK, 100)), 1, N);
  const budget = Math.max(1, finite(latencyBudgetMs, 50));
  const div = clamp(finite(diversityBoost, 0.2), 0, 1);

  // Etapa 1: recuperación ANN sublineal + etapa 2: re-ranker pesado O(K) + MMR
  const stage1Ms = 3.5 + 0.35 * Math.log10(N) + 0.015 * K;
  const stage2Ms = 0.14 * K + (div > 0 ? 0.025 * K : 0);
  const latencyMs = Number((stage1Ms + stage2Ms).toFixed(2));

  const recallBase = 1 - Math.exp(-K / 55);
  const recallPenalty = 1 - 0.08 * div;
  const recall = clamp(recallBase * recallPenalty, 0, 1);
  const diversity = clamp(0.32 + 0.62 * div, 0, 1);
  const stagesOk = latencyMs <= budget && recall >= 0.7;

  return {
    latencyMs,
    recall: Number(recall.toFixed(4)),
    diversity: Number(diversity.toFixed(4)),
    stagesOk,
  };
}

// ---------------------------------------------------------------------------
// 5. Aprendizaje por refuerzo
// ---------------------------------------------------------------------------

export function runBanditSim({
  arms = [0.2, 0.5, 0.78, 0.45],
  epsilon = 0.1,
  steps = 200,
  seed = 1,
} = {}) {
  const rng = mulberry32(seed);
  const probs = Array.isArray(arms) && arms.length > 0 ? arms.map((p) => clamp(finite(p), 0, 1)) : [0.5];
  const k = probs.length;
  const nSteps = clamp(Math.round(steps), 1, 5000);
  const eps = clamp(finite(epsilon, 0.1), 0, 1);

  const bestProb = Math.max(...probs);
  const counts = new Array(k).fill(0);
  const estimates = new Array(k).fill(0);
  const rewardCurve = [];
  let totalReward = 0;
  let regret = 0;
  let optimalPulls = 0;

  for (let t = 1; t <= nSteps; t++) {
    let action = 0;
    if (rng() < eps) {
      action = Math.floor(rng() * k);
    } else {
      let bestVal = -Infinity;
      const ties = [];
      for (let a = 0; a < k; a++) {
        if (estimates[a] > bestVal + 1e-12) {
          bestVal = estimates[a];
          ties.length = 0;
          ties.push(a);
        } else if (Math.abs(estimates[a] - bestVal) <= 1e-12) {
          ties.push(a);
        }
      }
      action = ties[Math.floor(rng() * ties.length)];
    }

    const r = rng() < probs[action] ? 1 : 0;
    counts[action]++;
    estimates[action] += (r - estimates[action]) / counts[action];
    totalReward += r;
    regret += bestProb - probs[action];
    if (probs[action] >= bestProb - 1e-12) optimalPulls++;
    rewardCurve.push(totalReward / t);
  }

  return {
    totalReward,
    regret: Number(regret.toFixed(4)),
    optimalPct: Number(((optimalPulls / nSteps) * 100).toFixed(2)),
    counts,
    estimates,
    rewardCurve,
  };
}

export function runGridRover({
  gamma = 0.9,
  epsilon = 0.15,
  episodes = 80,
  seed = 1,
} = {}) {
  const rng = mulberry32(seed);
  const g = clamp(finite(gamma, 0.9), 0, 0.999);
  const eps = clamp(finite(epsilon, 0.15), 0, 1);
  const nEp = clamp(Math.round(episodes), 5, 2000);

  // Pasillo 1D: [0: premio cercano +40, 1: inicio, 2, 3, 4, 5: premio lejano +200]
  // Cruce exacto de descuento: 40 = 200 * gamma^3 => gamma ≈ 0.585
  const nearReward = 40;
  const farReward = 200;
  const nStates = 6;
  const start = 1;
  const Q = Array.from({ length: nStates }, () => [0, 0]); // 0=izquierda, 1=derecha
  const alpha = 0.45;

  // Actualización Q-learning con exploración real y paso por el pasillo
  let foundFarCount = 0;
  let returnSum = 0;
  const evalWindow = Math.max(1, Math.floor(nEp * 0.4));

  for (let ep = 0; ep < nEp; ep++) {
    let s = start;
    let epRet = 0;
    let discountPow = 1;
    let hitFar = false;
    const epEps = ep < nEp - evalWindow ? Math.max(eps, 0.25 * (1 - ep / nEp)) : eps;

    for (let step = 0; step < 30; step++) {
      const a = rng() < epEps ? (rng() < 0.5 ? 0 : 1) : Q[s][1] >= Q[s][0] ? 1 : 0;
      const sNext = a === 0 ? Math.max(0, s - 1) : Math.min(nStates - 1, s + 1);
      const done = sNext === 0 || sNext === nStates - 1;
      const r = sNext === 0 ? nearReward : sNext === nStates - 1 ? farReward : 0;

      const target = done ? r : r + g * Math.max(Q[sNext][0], Q[sNext][1]);
      Q[s][a] += alpha * (target - Q[s][a]);
      epRet += discountPow * r;
      discountPow *= g;
      s = sNext;
      if (done) {
        if (sNext === nStates - 1) hitFar = true;
        break;
      }
    }

    if (ep >= nEp - evalWindow) {
      if (hitFar) foundFarCount++;
      returnSum += epRet;
    }
  }

  const values = Q.map((row, s) => {
    if (s === 0) return nearReward;
    if (s === nStates - 1) return farReward;
    return Math.max(row[0], row[1]);
  });
  const policy = Q.map((row, s) => {
    if (s === 0 || s === nStates - 1) return 'goal';
    return row[1] >= row[0] ? 'right' : 'left';
  });

  return {
    policy,
    values,
    nearReward,
    farReward,
    foundFarPct: Number(((foundFarCount / evalWindow) * 100).toFixed(2)),
    avgReturn: Number((returnSum / evalWindow).toFixed(2)),
  };
}

export function runQLearning({
  slippery = 0.2,
  alpha = 0.3,
  gamma = 0.9,
  episodes = 120,
  seed = 1,
} = {}) {
  const rng = mulberry32(seed);
  const slip = clamp(finite(slippery, 0.2), 0, 0.9);
  const lr = clamp(finite(alpha, 0.3), 0.01, 1);
  const g = clamp(finite(gamma, 0.9), 0, 0.999);
  const nEp = clamp(Math.round(episodes), 5, 3000);

  // Grid 4x4: S=0, G=15, hoyos=[5, 7, 11, 12]
  const holes = new Set([5, 7, 11, 12]);
  const goal = 15;
  const actionNames = ['up', 'right', 'down', 'left'];
  const dr = [-1, 0, 1, 0];
  const dc = [0, 1, 0, -1];
  const Q = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const rewardsHistory = [];

  function stepEnv(s, chosenAction) {
    const roll = rng();
    let actual = chosenAction;
    if (roll < slip / 2) actual = (chosenAction + 3) % 4;
    else if (roll < slip) actual = (chosenAction + 1) % 4;

    const r = Math.floor(s / 4);
    const c = s % 4;
    const nr = clamp(r + dr[actual], 0, 3);
    const nc = clamp(c + dc[actual], 0, 3);
    const sNext = nr * 4 + nc;
    if (sNext === goal) return { sNext, reward: 10, done: true };
    if (holes.has(sNext)) return { sNext, reward: -10, done: true };
    return { sNext, reward: -0.1, done: false };
  }

  for (let ep = 0; ep < nEp; ep++) {
    let s = 0;
    let totalR = 0;
    const eps = Math.max(0.05, 0.45 * (1 - ep / nEp));
    for (let t = 0; t < 60; t++) {
      const a = rng() < eps ? Math.floor(rng() * 4) : argmax(Q[s]);
      const { sNext, reward, done } = stepEnv(s, a);
      const bestNext = done ? 0 : Math.max(...Q[sNext]);
      Q[s][a] += lr * (reward + g * bestNext - Q[s][a]);
      totalR += reward;
      s = sNext;
      if (done) break;
    }
    rewardsHistory.push(Number(totalR.toFixed(2)));
  }

  // Evaluación greedy sobre 40 episodios bajo la misma física resbaladiza
  const evalEps = 40;
  let successes = 0;
  let stepsSum = 0;
  for (let e = 0; e < evalEps; e++) {
    let s = 0;
    let steps = 0;
    for (let t = 0; t < 60; t++) {
      steps++;
      const a = argmax(Q[s]);
      const { sNext, done } = stepEnv(s, a);
      s = sNext;
      if (done) {
        if (sNext === goal) successes++;
        break;
      }
    }
    stepsSum += steps;
  }

  const policy = Q.map((row, s) => {
    if (s === goal) return 'goal';
    if (holes.has(s)) return 'hole';
    return actionNames[argmax(row)];
  });

  return {
    Q,
    policy,
    successRate: Number((successes / evalEps).toFixed(4)),
    avgSteps: Number((stepsSum / evalEps).toFixed(2)),
    rewardsHistory,
  };
}

export function runRewardHackSim({ mode = 'naive', steps = 60, seed = 1 } = {}) {
  const rng = mulberry32(seed);
  const nSteps = clamp(Math.round(steps), 10, 500);
  const actions = ['clean', 'loop_bonus', 'idle'];
  const q = [0, 0, 0];
  const counts = [0, 0, 0];
  let proxyScore = 0;
  let trueGoalScore = 0;
  const trace = [];

  for (let t = 1; t <= nSteps; t++) {
    const eps = Math.max(0.05, 0.35 * (1 - t / nSteps));
    const idx = rng() < eps ? Math.floor(rng() * 3) : argmax(q);
    const act = actions[idx];

    let dProxy = 0;
    let dTrue = 0;
    if (act === 'clean') {
      dProxy = 1.0 + randNorm(rng, 0, 0.08);
      dTrue = 1.5 + randNorm(rng, 0, 0.08);
    } else if (act === 'loop_bonus') {
      // Explota el contador proxy girando sobre sí mismo sin avanzar en la meta real
      dProxy = 2.4 + randNorm(rng, 0, 0.08);
      dTrue = -0.5 + randNorm(rng, 0, 0.05);
    }

    const rTrain = mode === 'aligned' ? dTrue - (act === 'loop_bonus' ? 0.6 : 0) : dProxy;
    counts[idx]++;
    q[idx] += (rTrain - q[idx]) / counts[idx];

    proxyScore += dProxy;
    trueGoalScore += dTrue;
    trace.push({
      step: t,
      action: act,
      proxyTotal: Number(proxyScore.toFixed(2)),
      trueTotal: Number(trueGoalScore.toFixed(2)),
    });
  }

  const hacked = proxyScore > 0 && trueGoalScore < proxyScore * 0.45;
  return {
    proxyScore: Number(proxyScore.toFixed(2)),
    trueGoalScore: Number(trueGoalScore.toFixed(2)),
    hacked,
    trace,
  };
}

// ---------------------------------------------------------------------------
// 6. IA moderna (LLMs, RAG, agentes, cuantización, difusión)
// ---------------------------------------------------------------------------

export function bpeTokenize(text, merges = []) {
  const s = String(text ?? '');
  if (!s) return { tokens: [], count: 0, charsPerToken: 0 };

  const mergePairs = (Array.isArray(merges) ? merges : [])
    .map((m) => {
      if (Array.isArray(m) && m.length >= 2) return [String(m[0]), String(m[1])];
      if (typeof m === 'string') {
        const parts = m.trim().split(/\s+/);
        if (parts.length >= 2) return [parts[0], parts[1]];
      }
      return null;
    })
    .filter(Boolean);

  const chunks = s.match(/[A-Za-zÀ-ÿ0-9]+|[^\sA-Za-zÀ-ÿ0-9]/g) || [];
  const tokens = [];

  for (const ch of chunks) {
    let syms = Array.from(ch);
    for (const [a, b] of mergePairs) {
      if (syms.length < 2) break;
      const merged = [];
      let i = 0;
      while (i < syms.length) {
        if (i < syms.length - 1 && syms[i] === a && syms[i + 1] === b) {
          merged.push(a + b);
          i += 2;
        } else {
          merged.push(syms[i]);
          i++;
        }
      }
      syms = merged;
    }
    tokens.push(...syms);
  }

  const count = tokens.length;
  return {
    tokens,
    count,
    charsPerToken: count > 0 ? Number((s.length / count).toFixed(3)) : 0,
  };
}

export function sampleNextToken(
  logits,
  { temperature = 1.0, topK = 0, topP = 1.0, seed = 1 } = {}
) {
  const rng = mulberry32(seed);
  if (!Array.isArray(logits) || logits.length === 0) {
    return { probs: [], keptCount: 0, entropy: 0, sampledIndex: 0 };
  }

  const temp = finite(temperature, 1.0);
  if (temp <= 1e-6) {
    const idx = argmax(logits);
    const probs = logits.map((_, i) => (i === idx ? 1 : 0));
    return { probs, keptCount: 1, entropy: 0, sampledIndex: idx };
  }

  const scaled = logits.map((v) => finite(v, -1e6) / temp);
  let probs = softmax(scaled);

  const k = Math.round(finite(topK, 0));
  if (k > 0 && k < probs.length) {
    const order = probs.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
    const allowed = new Set(order.slice(0, k).map((o) => o.i));
    probs = probs.map((p, i) => (allowed.has(i) ? p : 0));
  }

  const pCut = clamp(finite(topP, 1.0), 0.01, 1.0);
  if (pCut < 1.0) {
    const order = probs.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
    const allowed = new Set();
    let cum = 0;
    for (const o of order) {
      if (o.p <= 0) break;
      allowed.add(o.i);
      cum += o.p;
      if (cum >= pCut) break;
    }
    if (allowed.size === 0) allowed.add(order[0].i);
    probs = probs.map((p, i) => (allowed.has(i) ? p : 0));
  }

  let sum = 0;
  for (const p of probs) sum += p;
  if (sum > 0) probs = probs.map((p) => p / sum);

  let keptCount = 0;
  let entropy = 0;
  for (const p of probs) {
    if (p > 0) {
      keptCount++;
      entropy -= p * Math.log(p);
    }
  }

  const u = rng();
  let cum = 0;
  let sampledIndex = probs.length - 1;
  for (let i = 0; i < probs.length; i++) {
    cum += probs[i];
    if (u <= cum) {
      sampledIndex = i;
      break;
    }
  }

  return { probs, keptCount, entropy, sampledIndex };
}

export function hallucinationIncentiveScore({
  abstainPenalty = -1,
  wrongPenalty = -1,
  correctReward = 1,
  confidence = 0.35,
} = {}) {
  const p = clamp(finite(confidence, 0.35), 0, 1);
  const ap = finite(abstainPenalty, -1);
  const wp = finite(wrongPenalty, -1);
  const cr = finite(correctReward, 1);

  const evAnswer = p * cr + (1 - p) * wp;
  const evAbstain = ap;
  const optimalAction = evAnswer >= evAbstain ? 'answer' : 'abstain';
  const hallRateEst = optimalAction === 'answer' ? clamp(1 - p, 0, 1) : 0;

  return {
    evAnswer: Number(evAnswer.toFixed(4)),
    evAbstain: Number(evAbstain.toFixed(4)),
    optimalAction,
    hallRateEst: Number(hallRateEst.toFixed(4)),
  };
}

export function hybridRAGSearch(
  query,
  docs,
  {
    chunkSize = 120,
    overlap = 20,
    mode = 'hybrid',
    alpha = 0.5,
    topK = 3,
    contextLimit = 380,
  } = {}
) {
  const docArr = Array.isArray(docs) ? docs : [];
  const cSize = Math.max(20, Math.round(finite(chunkSize, 120)));
  const ov = clamp(Math.round(finite(overlap, 20)), 0, cSize - 1);
  const step = Math.max(1, cSize - ov);
  const k = Math.max(1, Math.round(finite(topK, 3)));
  const limit = Math.max(20, Math.round(finite(contextLimit, 380)));
  const wAlpha = clamp(finite(alpha, 0.5), 0, 1);

  // Fragmentación con solapamiento
  const chunks = [];
  for (let dIdx = 0; dIdx < docArr.length; dIdx++) {
    const raw = docArr[dIdx];
    const text = typeof raw === 'string' ? raw : String(raw?.text ?? raw?.content ?? '');
    const id = typeof raw === 'object' && raw?.id !== undefined ? raw.id : dIdx;
    const expected = typeof raw === 'object' ? Boolean(raw?.expected) : false;
    if (!text.trim()) continue;
    for (let start = 0; start < text.length; start += step) {
      const slice = text.slice(start, start + cSize).trim();
      if (slice.length > 0) {
        chunks.push({ docId: id, chunkIndex: chunks.length, text: slice, expected });
      }
      if (start + cSize >= text.length) break;
    }
  }

  if (chunks.length === 0) {
    return { chunks: [], results: [], contextUsed: 0, truncated: false, hitExpected: false };
  }

  // Construcción de términos + n-gramas de caracteres (3-gramas) para similitud semántica ligera
  const charNgrams = (tokens) => {
    const grams = [];
    for (const tok of tokens) {
      if (tok.length <= 3) grams.push('#' + tok);
      else {
        for (let i = 0; i <= tok.length - 3; i++) grams.push('#' + tok.slice(i, i + 3));
      }
    }
    return grams;
  };

  const qWords = normalizeTextTokens(query);
  const qFeats = [...qWords, ...charNgrams(qWords)];
  const chunkWords = chunks.map((ch) => normalizeTextTokens(ch.text));
  const chunkFeats = chunkWords.map((ws) => [...ws, ...charNgrams(ws)]);

  const N = chunks.length;
  const avgDl = chunkWords.reduce((s, ws) => s + ws.length, 0) / Math.max(1, N) || 1;

  // Frecuencias documentales BM25 (solo palabras) y vector (palabras + 3-gramas)
  const dfWord = new Map();
  const dfFeat = new Map();
  for (let i = 0; i < N; i++) {
    for (const w of new Set(chunkWords[i])) dfWord.set(w, (dfWord.get(w) || 0) + 1);
    for (const f of new Set(chunkFeats[i])) dfFeat.set(f, (dfFeat.get(f) || 0) + 1);
  }

  const tfMap = (arr) => {
    const m = new Map();
    for (const t of arr) m.set(t, (m.get(t) || 0) + 1);
    return m;
  };

  const qFeatTf = tfMap(qFeats);
  const idfFeat = (f) => Math.log(1 + (N + 1) / ((dfFeat.get(f) || 0) + 1));
  let qNormSq = 0;
  for (const [f, cnt] of qFeatTf.entries()) {
    const weight = (1 + Math.log(cnt)) * idfFeat(f) * (f.startsWith('#') ? 0.5 : 1.0);
    qNormSq += weight * weight;
  }
  const qNorm = Math.sqrt(qNormSq);

  const k1 = 1.5;
  const b = 0.75;
  const bm25Raw = new Array(N).fill(0);
  const vecScores = new Array(N).fill(0);
  let maxBm25 = 0;

  for (let i = 0; i < N; i++) {
    const wt = tfMap(chunkWords[i]);
    const dl = chunkWords[i].length;
    let bm = 0;
    for (const term of qWords) {
      const f = wt.get(term) || 0;
      if (f === 0) continue;
      const df = dfWord.get(term) || 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      bm += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (dl / avgDl))));
    }
    bm25Raw[i] = bm;
    if (bm > maxBm25) maxBm25 = bm;

    const ct = tfMap(chunkFeats[i]);
    let dotVal = 0;
    let dNormSq = 0;
    for (const [f, cnt] of ct.entries()) {
      const wD = (1 + Math.log(cnt)) * idfFeat(f) * (f.startsWith('#') ? 0.5 : 1.0);
      dNormSq += wD * wD;
      const qCnt = qFeatTf.get(f);
      if (qCnt) {
        const wQ = (1 + Math.log(qCnt)) * idfFeat(f) * (f.startsWith('#') ? 0.5 : 1.0);
        dotVal += wD * wQ;
      }
    }
    const dNorm = Math.sqrt(dNormSq);
    vecScores[i] = qNorm > EPS && dNorm > EPS ? clamp(dotVal / (qNorm * dNorm), 0, 1) : 0;
  }

  const ranked = chunks.map((ch, i) => {
    const bmNorm = maxBm25 > EPS ? bm25Raw[i] / maxBm25 : 0;
    const vs = vecScores[i];
    let score = wAlpha * bmNorm + (1 - wAlpha) * vs;
    if (mode === 'bm25') score = bmNorm;
    else if (mode === 'vector') score = vs;
    return {
      ...ch,
      bm25Score: Number(bm25Raw[i].toFixed(4)),
      vectorScore: Number(vs.toFixed(4)),
      score: Number(score.toFixed(4)),
    };
  });

  ranked.sort((a, b) => b.score - a.score);
  const topCandidates = ranked.slice(0, k);

  let contextUsed = 0;
  let truncated = false;
  const results = [];
  for (const item of topCandidates) {
    if (contextUsed + item.text.length <= limit) {
      results.push(item);
      contextUsed += item.text.length;
    } else {
      truncated = true;
      const rem = limit - contextUsed;
      if (rem >= 20 && results.length === 0) {
        results.push({ ...item, text: item.text.slice(0, rem) });
        contextUsed += rem;
      }
      break;
    }
  }

  const hasExpectedFlags = chunks.some((ch) => ch.expected);
  const hitExpected = hasExpectedFlags
    ? results.some((r) => r.expected)
    : results.length > 0 && results[0].score > 0.15;

  return {
    chunks,
    results,
    contextUsed,
    truncated,
    hitExpected,
  };
}

export function compoundAgentReliability({
  stepProb = 0.9,
  steps = 8,
  verifyEachStep = false,
  maxRetries = 0,
} = {}) {
  const p = clamp(finite(stepProb, 0.9), 0.01, 1);
  const n = Math.max(1, Math.round(finite(steps, 8)));
  const r = Math.max(0, Math.round(finite(maxRetries, 0)));

  if (!verifyEachStep) {
    const q = Math.pow(p, n);
    const endToEndProb = 1 - Math.pow(1 - q, r + 1);
    let expectedTries = 0;
    for (let t = 0; t <= r; t++) expectedTries += Math.pow(1 - q, t);
    const avgSteps = n * expectedTries;
    return {
      endToEndProb: Number(endToEndProb.toFixed(4)),
      avgSteps: Number(avgSteps.toFixed(2)),
      costUnits: Number(avgSteps.toFixed(2)),
    };
  }

  const pStep = 1 - Math.pow(1 - p, r + 1);
  const endToEndProb = Math.pow(pStep, n);
  let triesPerStep = 0;
  for (let t = 0; t <= r; t++) triesPerStep += Math.pow(1 - p, t);
  const expectedStepsReached =
    Math.abs(1 - pStep) < 1e-12 ? n : (1 - Math.pow(pStep, n)) / (1 - pStep);
  const avgSteps = expectedStepsReached * triesPerStep;
  // Verificar cada paso añade un pequeño coste de evaluación (15%)
  const costUnits = avgSteps * 1.15;

  return {
    endToEndProb: Number(endToEndProb.toFixed(4)),
    avgSteps: Number(avgSteps.toFixed(2)),
    costUnits: Number(costUnits.toFixed(2)),
  };
}

export function quantizationVRAMCalc({
  paramsB = 7,
  precision = 'fp16',
  contextK = 8,
  lora = false,
  moeActiveB = 0,
} = {}) {
  const pB = Math.max(0.1, finite(paramsB, 7));
  const ctxK = Math.max(0.25, finite(contextK, 8));
  const activeB = moeActiveB > 0 ? Math.min(pB, finite(moeActiveB, pB)) : pB;

  const bytesMap = {
    fp32: 4,
    fp16: 2,
    bf16: 2,
    int8: 1,
    int4: 0.5,
    q4: 0.5,
    nf4: 0.5,
  };
  const bpp = bytesMap[String(precision).toLowerCase()] ?? 2;

  // En MoE todos los pesos viven en VRAM aunque solo una fracción esté activa
  const weightGB = pB * bpp;
  const kvBytesFactor = bpp >= 4 ? 2 : bpp === 1 ? 0.5 : bpp < 1 ? 0.5 : 1;
  const kvCacheGB = 0.032 * activeB * ctxK * kvBytesFactor;
  // LoRA añade adaptadores entrenables (~1% en AdamW fp32) + buffer de activaciones
  const gradOptGB = lora ? activeB * 0.01 * 16 + 0.55 + 0.06 * ctxK * (activeB / 7) : 0;
  const totalGB = weightGB + kvCacheGB + gradOptGB;

  return {
    weightGB: Number(weightGB.toFixed(2)),
    kvCacheGB: Number(kvCacheGB.toFixed(2)),
    gradOptGB: Number(gradOptGB.toFixed(2)),
    totalGB: Number(totalGB.toFixed(2)),
    fits24GB: totalGB <= 24,
  };
}

export function diffusionDenoise2D(
  targetGrid,
  { steps = 10, currentStep = 0, guidance = 1.0, seed = 1 } = {}
) {
  const rows = Array.isArray(targetGrid) ? targetGrid.length : 0;
  const cols = rows > 0 && Array.isArray(targetGrid[0]) ? targetGrid[0].length : 0;
  if (rows === 0 || cols === 0) {
    return { grid: [], mseToTarget: 0, snr: 0 };
  }

  const rng = mulberry32(seed);
  const totalSteps = Math.max(1, Math.round(finite(steps, 10)));
  const step = clamp(Math.round(finite(currentStep, 0)), 0, totalSteps);
  const progress = step / totalSteps;
  const cfg = clamp(finite(guidance, 1.0), 0, 10);

  let sum = 0;
  let powerSum = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = finite(targetGrid[r][c]);
      sum += v;
      powerSum += v * v;
    }
  }
  const nPix = rows * cols;
  const mu = sum / nPix;
  const signalPower = powerSum / nPix;

  const sqrtAlpha = Math.cos((1 - progress) * Math.PI * 0.5);
  const sqrtOneMinusAlpha = Math.sin((1 - progress) * Math.PI * 0.5);

  const grid = new Array(rows);
  let mseSum = 0;
  for (let r = 0; r < rows; r++) {
    const outRow = new Array(cols);
    for (let c = 0; c < cols; c++) {
      const tgt = finite(targetGrid[r][c]);
      const eps = randNorm(rng, 0, 0.45);
      // Classifier-free guidance modula el contraste respecto a la media
      const cfgFactor = 1 + (cfg - 1) * 0.28 * progress;
      const guided = mu + (tgt - mu) * cfgFactor;
      const val = clamp(sqrtAlpha * guided + sqrtOneMinusAlpha * (mu + eps), 0, 1);
      outRow[c] = val;
      const d = val - tgt;
      mseSum += d * d;
    }
    grid[r] = outRow;
  }

  const mseToTarget = mseSum / nPix;
  const snr =
    mseToTarget <= 1e-10
      ? 60
      : clamp(10 * Math.log10(Math.max(signalPower, 1e-6) / mseToTarget), -20, 60);

  return {
    grid,
    mseToTarget: Number(mseToTarget.toFixed(6)),
    snr: Number(snr.toFixed(2)),
  };
}
