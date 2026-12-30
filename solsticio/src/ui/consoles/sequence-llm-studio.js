// Consola 9: Estudio de Secuencias y LLM — RNN/LSTM, voz, embeddings, beam, BLEU, atención, Transformer, BPE y muestreo
import {
  simulateSequenceMemory,
  wakeWordDetect,
  embeddingArithmetic,
  beamSearchTree,
  computeBLEU,
  computeAttentionQKV,
  transformerOrderMask,
  bpeTokenize,
  sampleNextToken,
} from '../../engine/math-ia.js';
import { mulberry32, randNorm } from '../../engine/rng.js';
import {
  escapeHTML,
  fmtNum,
  renderLineChartSVG,
  renderBarChartSVG,
  renderScatterLineSVG,
  renderHeatmapSVG,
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
  memory: { cell: 'rnn', length: 36 },
  voice: { bidirectional: true, wakeWordWindow: false },
  embeddings: { dimMode: '2d-storage', op: 'rey-hombre+mujer' },
  beam: { beamWidth: 1 },
  bleu: { evalChoice: 'trust-bleu' },
  attention: { queryToken: 6, heads: 1 },
  transformer: { usePosEnc: false, maskMode: 'bidirectional' },
  tokens: { merges: 0 },
  sampling: { temperature: 1.8, topK: 8, topP: 1.0 },
};

function getMode(mission) {
  return mission?.config?.mode || 'memory';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  return { ...(MODE_DEFAULTS[mode] || MODE_DEFAULTS.memory), ...(mission?.defaults || {}) };
}

function evalMemory(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 19);
  const cell = String(state.cell || 'rnn');
  const length = clamp(Math.round(num(state.length, 36)), 6, 80);

  const res = simulateSequenceMemory({ length, cell, seed });
  const minLength = num(cfg.minLength, 24);
  const minRetention = num(cfg.minRetention, 0.20);
  const minGrad = num(cfg.minGrad, 0.16);

  const passed = length >= minLength && res.finalRetention >= minRetention && res.gradientDecay >= minGrad;
  const score = clamp(
    Math.round(res.finalRetention * 55 + res.gradientDecay * 35 + (length >= minLength ? 10 : 0)),
    0,
    100
  );

  const feedback = `Celda ${cell.toUpperCase()} en secuencia de ${length} pasos: retención final de señal ${fmtNum(res.finalRetention * 100, 1)}% y gradiente residual ${fmtNum(res.gradientDecay * 100, 1)}%. ${passed ? 'Las compuertas mantienen el estado y el gradiente a largo plazo.' : cell === 'rnn' ? 'La RNN simple multiplica derivadas < 1 en cada paso y olvida el inicio de la secuencia.' : 'Prueba LSTM o reduce si excediste el horizonte.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Celda', value: cell.toUpperCase(), good: cell === 'lstm' || cell === 'gru' },
      { label: 'Retención', value: `${fmtNum(res.finalRetention * 100, 1)}%`, good: res.finalRetention >= minRetention },
      { label: 'Gradiente', value: `${fmtNum(res.gradientDecay * 100, 1)}%`, good: res.gradientDecay >= minGrad },
      { label: 'Longitud', value: `${length} pasos`, good: length >= minLength },
    ],
    feedback,
    hint: 'Cambia de RNN clásica a GRU o LSTM para que la compuerta de olvido deje pasar memoria y gradiente sin desvanecerse.',
    data: { mode: 'memory', cell, length, signalRetention: res.signalRetention },
  };
}

function evalVoice(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 23);
  const bidirectional = bool(state.bidirectional, false);
  const rawWindow = state.wakeWordWindow;
  const hasWindow = typeof rawWindow === 'number' ? rawWindow > 0 : bool(rawWindow, false);
  const lookahead = typeof rawWindow === 'number' ? clamp(Math.round(rawWindow), 0, 12) : (hasWindow ? 6 : 0);

  const res = wakeWordDetect({ bidirectional, lookahead, seed });
  const goal = cfg.goal || 'wakeword'; // 'wakeword' | 'offline'
  const maxDelayMs = num(cfg.maxDelayMs, 220);

  let passed = false;
  if (goal === 'offline') {
    passed = bidirectional && res.precision >= 0.85 && res.recall >= 0.85;
  } else {
    passed = !bidirectional && hasWindow && res.delayMs <= maxDelayMs && res.precision >= 0.78 && res.recall >= 0.78;
  }

  const score = clamp(
    Math.round(res.precision * 40 + res.recall * 40 + (goal === 'wakeword' ? (res.delayMs <= maxDelayMs ? 20 : 0) : (bidirectional ? 20 : 0))),
    0,
    100
  );

  const feedback = `Modo ${bidirectional ? 'bidireccional (espera frase entera)' : 'unidireccional'}, ventana corta=${hasWindow ? `${lookahead} marcos` : 'no'}: precisión ${fmtNum(res.precision * 100, 0)}%, recall ${fmtNum(res.recall * 100, 0)}%, latencia ${res.delayMs} ms. ${passed ? 'Despierta rápido y descarta distractores parciales ("sol...").' : bidirectional ? 'Esperar al final de la frase (400 ms) rompe la respuesta en tiempo real de la palabra de activación.' : 'Sin una breve ventana de anticipación, una sílaba parecida ("sol...") dispara falsas alarmas.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Latencia', value: `${res.delayMs} ms`, good: goal === 'offline' ? null : res.delayMs <= maxDelayMs },
      { label: 'Precisión', value: `${fmtNum(res.precision * 100, 0)}%`, good: res.precision >= 0.78 },
      { label: 'Recall', value: `${fmtNum(res.recall * 100, 0)}%`, good: res.recall >= 0.78 },
    ],
    feedback,
    hint: goal === 'offline'
      ? 'Si procesas audio ya grabado, activa bidireccional para usar contexto pasado y futuro.'
      : 'Para wake-word en vivo: desactiva bidireccional (latencia baja) y activa la ventana corta para filtrar falsos comienzos.',
    data: { mode: 'voice', scores: res.scores, bidirectional, hasWindow, delayMs: res.delayMs },
  };
}

function buildEmbeddingVocab(seed) {
  const rng = mulberry32(seed + 101);
  const D = 128;
  const randUnit = () => {
    const v = Array.from({ length: D }, () => randNorm(rng, 0, 1));
    const n = Math.hypot(...v) || 1;
    return v.map(x => x / n);
  };
  const axisRoyalty = randUnit();
  const axisGender = randUnit();
  const axisSea = randUnit();
  const add = (a, b, wA = 1, wB = 1) => a.map((x, i) => x * wA + b[i] * wB);

  const mk = (roy, gen, sea, noiseScale = 0.04) => {
    const base = Array.from({ length: D }, (_, i) =>
      roy * axisRoyalty[i] + gen * axisGender[i] + sea * axisSea[i] + randNorm(rng, 0, noiseScale)
    );
    return base;
  };

  // Vectores 128D reales + proyección 2D artificial que colapsa ejes y genera colisión
  const words = {
    rey:      { hd: mk(1.0,  1.0, 0.0), d2: [0.85,  0.40] },
    reina:    { hd: mk(1.0, -1.0, 0.0), d2: [0.60, -0.75] },
    hombre:   { hd: mk(0.0,  1.0, 0.0), d2: [0.20,  0.55] },
    mujer:    { hd: mk(0.0, -1.0, 0.0), d2: [0.45, -0.25] },
    capitana: { hd: mk(0.3, -1.0, 1.0), d2: [0.95, -0.45] },
    capitan:  { hd: mk(0.3,  1.0, 1.0), d2: [0.90,  0.30] },
    faro:     { hd: mk(0.0,  0.0, 1.2), d2: [1.10, -0.40] },
  };
  void add;
  return words;
}

function evalEmbeddings(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 41);
  const dimMode = String(state.dimMode || '2d-storage');
  const op = String(state.op || 'rey-hombre+mujer');
  const words = buildEmbeddingVocab(seed);

  const ops = {
    'rey-hombre+mujer': { a: 'rey', b: 'hombre', c: 'mujer', expected: 'reina', exclude: ['rey', 'hombre', 'mujer'] },
    'capitan-hombre+mujer': { a: 'capitan', b: 'hombre', c: 'mujer', expected: 'capitana', exclude: ['capitan', 'hombre', 'mujer'] },
  };
  const spec = ops[op] || ops['rey-hombre+mujer'];

  const key = dimMode === 'full-dim' ? 'hd' : 'd2';
  const vocab = Object.entries(words)
    .filter(([w]) => !spec.exclude.includes(w))
    .map(([word, obj]) => ({ word, vec: obj[key] }));

  const res = embeddingArithmetic(words[spec.a][key], words[spec.b][key], words[spec.c][key], vocab);
  const top = res.nearest[0] || { word: '?', sim: 0 };
  const targetOp = cfg.targetOp || null;
  const opOk = targetOp ? op === targetOp : true;
  const passed = dimMode === 'full-dim' && top.word === spec.expected && opOk;

  const feedback = `Aritmética (${spec.a} − ${spec.b} + ${spec.c}) en ${res.dimCount} dimensiones: vecino más cercano "${top.word}" (coseno ${fmtNum(top.sim, 3)}). ${dimMode === '2d-storage' ? 'Al guardar/operar en 2D se colapsan cientos de dimensiones semánticas y aparecen falsos vecinos; bajar a 2D sirve solo para dibujar.' : 'En alta dimensión (128D/300D) la relación vectorial se conserva con precisión.'}`;

  return {
    passed,
    score: clamp(Math.round((dimMode === 'full-dim' ? 60 : 15) + (top.word === spec.expected ? 40 : 0)), 0, 100),
    metrics: [
      { label: 'Espacio', value: `${res.dimCount}D`, good: dimMode === 'full-dim' },
      { label: 'Resultado', value: top.word, good: top.word === spec.expected },
      { label: 'Similitud', value: fmtNum(top.sim, 3), good: null },
    ],
    feedback,
    hint: 'Opera siempre en alta dimensión (cientos/miles de dims); la reducción a 2D es únicamente para visualizar puntos en pantalla.',
    data: { mode: 'embeddings', words, nearest: res.nearest, dimMode, spec },
  };
}

const DEFAULT_GRAPH = {
  __start: { El: 0.55, Un: 0.45 },
  El: { faro: 0.40, barco: 0.60 },
  Un: { puerto: 0.85, remo: 0.15 },
  faro: { guia: 0.90, cae: 0.10 },
  barco: { llega: 0.42, espera: 0.58 },
  puerto: { seguro: 0.92, lejano: 0.08 },
  remo: { roto: 0.80, nuevo: 0.20 },
};

function evalBeam(mission, state) {
  const cfg = mission?.config || {};
  const graph = cfg.tokenGraph || DEFAULT_GRAPH;
  const depth = num(cfg.depth, 3);
  const beamWidth = clamp(Math.round(num(state.beamWidth, 1)), 1, 5);

  const res = beamSearchTree(graph, { beamWidth, depth });
  const optimal = beamSearchTree(graph, { beamWidth: 10, depth });
  const bestProb = Math.exp(res.bestLogProb);
  const optProb = Math.exp(optimal.bestLogProb);

  const minBeam = num(cfg.minBeam, 3);
  const passed = beamWidth >= minBeam && res.bestLogProb >= optimal.bestLogProb - 1e-6;
  const score = clamp(Math.round((bestProb / Math.max(1e-6, optProb)) * 80 + (beamWidth >= minBeam ? 20 : 0)), 0, 100);

  const seqText = res.bestSeq.join(' ');
  const optText = optimal.bestSeq.join(' ');
  const feedback = `Beam width = ${beamWidth}: mejor secuencia "${seqText}" con probabilidad ${fmtNum(bestProb * 100, 1)}% (logP ${fmtNum(res.bestLogProb, 3)}). ${passed ? 'Explorar varias hipótesis en paralelo supera la miopía greedy y halla la frase más probable.' : `Con beam=${beamWidth} se queda atrapado en una rama inicial (${seqText}) y pierde la secuencia global óptima "${optText}" (${fmtNum(optProb * 100, 1)}%).`}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Ancho haz', value: String(beamWidth), good: beamWidth >= minBeam },
      { label: 'Prob. secuencia', value: `${fmtNum(bestProb * 100, 1)}%`, good: res.bestLogProb >= optimal.bestLogProb - 1e-6 },
      { label: 'Óptima global', value: `${fmtNum(optProb * 100, 1)}%`, good: null },
    ],
    feedback,
    hint: 'Aumenta el ancho de búsqueda (beam width ≥ 3) para no descartar caminos cuyo segundo token es mucho más probable.',
    data: { mode: 'beam', candidates: res.candidates, beamWidth, bestSeq: res.bestSeq },
  };
}

function evalBleu(mission, state) {
  const cfg = mission?.config || {};
  const candidate = cfg.candidate || 'El barco cruzo el canal con niebla';
  const references = cfg.references || ['El barco no cruzo el canal con niebla'];
  const evalChoice = String(state.evalChoice || 'trust-bleu');

  const res = computeBLEU(candidate, references, 4);
  const expectedChoice = cfg.expectedChoice || 'bleu-plus-human';
  const passed = evalChoice === expectedChoice;

  const feedback = `BLEU=${fmtNum(res.bleu * 100, 1)}% (1-gram=${fmtNum(res.precisions[0] * 100, 0)}%, BP=${fmtNum(res.bp, 2)}). ${res.warning} ${passed ? 'Correcto: hay que complementar BLEU con evaluación humana o semántica.' : 'Confiar ciegamente en BLEU aprobaría una traducción con el sentido opuesto (falta "no").'}`;

  return {
    passed,
    score: passed ? 100 : 25,
    metrics: [
      { label: 'BLEU', value: `${fmtNum(res.bleu * 100, 1)}%`, good: null },
      { label: '1-grama', value: `${fmtNum((res.precisions[0] ?? 0) * 100, 0)}%`, good: null },
      { label: 'Criterio', value: evalChoice === 'bleu-plus-human' ? 'BLEU + sentido' : 'Solo BLEU', good: passed },
    ],
    feedback,
    hint: 'BLEU solo cuenta coincidencias superficiales de n-gramas: no detecta negaciones perdidas ni coherencia.',
    data: { mode: 'bleu', candidate, reference: references[0], ...res },
  };
}

function evalAttention(mission, state) {
  const cfg = mission?.config || {};
  const tokens = Array.isArray(cfg.tokens) ? cfg.tokens : ['El', 'faro', 'guia', 'al', 'barco', 'porque', 'brilla'];
  const n = tokens.length;
  const defaultQuery = cfg.targetQuery !== undefined ? num(cfg.targetQuery, n - 1) : (cfg.targetQueryToken !== undefined ? num(cfg.targetQueryToken, n - 1) : n - 1);
  const queryToken = clamp(Math.round(num(state.queryToken, defaultQuery)), 0, n - 1);
  const heads = clamp(Math.round(num(state.heads, 1)), 1, 4);
  const minHeads = num(cfg.minHeads, 2);

  let Q, K, V;
  if (Array.isArray(cfg.Q) && Array.isArray(cfg.K) && cfg.Q.length === n && cfg.K.length === n) {
    // Múltiples cabezas enfocan con mayor nitidez la clave relevante frente a una cabeza promediada
    const gain = heads >= minHeads ? 1.85 : 0.65;
    Q = cfg.Q.map(r => r.map(v => v * gain));
    K = cfg.K;
    V = Array.isArray(cfg.V) && cfg.V.length === n ? cfg.V : tokens.map((_, i) => [i / n, 1 - i / n]);
  } else {
    Q = tokens.map((_, i) => {
      if (i === n - 1) return heads >= 2 ? [2.8, 0.2, 0.1, 0.1] : [0.9, 0.8, 0.8, 0.5];
      return [0.4, 0.3 * (i % 3), 0.2, 0.2];
    });
    K = tokens.map((tok, i) => {
      if (tok.toLowerCase() === 'faro' || i === 1) return heads >= 2 ? [2.7, 0.1, 0.1, 0.1] : [0.8, 0.6, 0.4, 0.2];
      if (tok.toLowerCase() === 'barco' || i === 4) return heads >= 2 ? [0.2, 1.4, 0.1, 0.1] : [0.9, 0.8, 0.7, 0.4];
      return [0.2, 0.4, 0.3, 0.2];
    });
    V = tokens.map((_, i) => [i === 1 ? 1 : 0, i === 4 ? 1 : 0]);
  }

  const res = computeAttentionQKV(tokens, Q, K, V);
  const row = res.weights[queryToken] || [];
  const targetQuery = defaultQuery;
  const targetRow = res.weights[targetQuery] || [];
  const targetIdx = cfg.targetKeyIndex !== undefined
    ? num(cfg.targetKeyIndex, 1)
    : (Array.isArray(cfg.Q) ? targetRow.reduce((best, val, idx, arr) => (val > arr[best] ? idx : best), 0) : 1);
  const focusOnTarget = row[targetIdx] ?? 0;

  const passed = heads >= minHeads && queryToken === targetQuery && focusOnTarget >= 0.45;
  const score = clamp(Math.round((heads >= minHeads ? 45 : 15) + (queryToken === targetQuery ? 25 : 5) + focusOnTarget * 35), 0, 100);

  const topIdx = row.reduce((best, val, idx, arr) => (val > arr[best] ? idx : best), 0);
  const feedback = `Consulta "${tokens[queryToken]}" con ${heads} cabeza(s): máxima atención hacia "${tokens[topIdx]}" (${fmtNum((row[topIdx] ?? 0) * 100, 1)}%), peso en "${tokens[targetIdx]}" = ${fmtNum(focusOnTarget * 100, 1)}%. ${passed ? 'Múltiples cabezas permiten capturar sintaxis y correferencia a distancia a la vez.' : heads < minHeads ? 'Con 1 sola cabeza se mezclan relaciones y se diluye la referencia.' : `Selecciona la palabra consulta "${tokens[targetQuery]}" para comprobar qué antecedente atiende.`}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Cabezas', value: String(heads), good: heads >= minHeads },
      { label: 'Consulta', value: tokens[queryToken], good: queryToken === targetQuery },
      { label: `Peso "${tokens[targetIdx]}"`, value: `${fmtNum(focusOnTarget * 100, 1)}%`, good: focusOnTarget >= 0.45 },
    ],
    feedback,
    hint: `Usa al menos ${minHeads} cabezas de atención y selecciona "${tokens[targetQuery]}" como token consulta para verificar su enlace con "${tokens[targetIdx]}".`,
    data: { mode: 'attention', tokens, weights: res.weights, queryToken, heads },
  };
}

function evalTransformer(mission, state) {
  const cfg = mission?.config || {};
  const usePosEnc = bool(state.usePosEnc, false);
  const maskMode = String(state.maskMode || 'causal');
  const sentence = Array.isArray(cfg.sentence) ? cfg.sentence : ['perro', 'muerde', 'hombre'];

  const res = transformerOrderMask({ usePosEnc, maskMode, sentence });
  const goal = cfg.goal || 'gpt'; // 'gpt'|'generate' vs 'bert'|'understand'
  const wantCausal = goal === 'gpt' || goal === 'generate';
  const maskOk = wantCausal ? maskMode === 'causal' : maskMode === 'bidirectional';
  const passed = usePosEnc && maskOk && !res.permInvariant;

  const score = clamp((usePosEnc ? 50 : 10) + (maskOk ? 50 : 10) - (passed ? 0 : 15), 0, 100);
  const feedback = `${res.modeLabel} — Invariante al orden: ${res.permInvariant ? 'Sí (no distingue "perro muerde hombre" de "hombre muerde perro")' : 'No'}, ve futuro: ${res.seesFuture ? 'Sí' : 'No'}. ${passed ? 'Configuración exacta para la arquitectura objetivo.' : !usePosEnc ? 'Sin codificación posicional, la autoatención es una bolsa de tokens sin orden.' : wantCausal ? 'Para generar texto (GPT) hace falta máscara causal que tape tokens futuros.' : 'Para comprender contexto completo (BERT) hace falta atención bidireccional.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'PosEnc', value: usePosEnc ? 'Activo' : 'Off', good: usePosEnc },
      { label: 'Máscara', value: maskMode === 'causal' ? 'Causal' : 'Bidireccional', good: maskOk },
      { label: 'Orden', value: res.permInvariant ? 'Ciego al orden' : 'Con orden', good: !res.permInvariant },
    ],
    feedback,
    hint: wantCausal
      ? 'Activa codificación posicional y usa máscara causal (GPT) para no hacer trampas mirando el futuro.'
      : 'Activa codificación posicional y atención bidireccional (BERT) para leer contexto a ambos lados.',
    data: { mode: 'transformer', sentence, attnMatrix: res.attnMatrix, usePosEnc, maskMode },
  };
}

const DEFAULT_MERGES = [
  ['i', 'o'],
  ['c', 'io'],
  ['cio', 'n'],
  ['m', 'a'],
  ['t', 'i'],
  ['d', 'a'],
];

function evalTokens(mission, state) {
  const cfg = mission?.config || {};
  const text = cfg.text || 'navegacion maritima automatizada';
  const rules = Array.isArray(cfg.mergeRules) ? cfg.mergeRules : DEFAULT_MERGES;
  const merges = clamp(Math.round(num(state.merges, 0)), 0, rules.length);

  const res = bpeTokenize(text, rules.slice(0, merges));
  const minMerges = num(cfg.minMerges, 4);
  const maxTokens = num(cfg.maxTokens, 24);
  const passed = merges >= minMerges && res.count <= maxTokens;

  const baseCount = bpeTokenize(text, []).count;
  const reduction = baseCount > 0 ? ((baseCount - res.count) / baseCount) * 100 : 0;
  const score = clamp(Math.round((merges / Math.max(1, minMerges)) * 70 + (res.count <= maxTokens ? 30 : 0)), 0, 100);

  const feedback = `Con ${merges} fusiones BPE sobre "${text}": ${res.count} tokens (${fmtNum(res.charsPerToken, 2)} caracteres/token, −${fmtNum(reduction, 0)}% respecto a caracteres sueltos). ${passed ? 'El modelo trabaja con subpalabras frecuentes, equilibrando vocabulario y longitud.' : 'Aplica más fusiones BPE para agrupar sílabas y sufijos frecuentes en subpalabras.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Fusiones BPE', value: `${merges}/${rules.length}`, good: merges >= minMerges },
      { label: 'Tokens', value: String(res.count), good: res.count <= maxTokens },
      { label: 'Chars/token', value: fmtNum(res.charsPerToken, 2), good: null },
    ],
    feedback,
    hint: 'Aplica al menos 4 fusiones BPE para convertir letras sueltas en subpalabras útiles.',
    data: { mode: 'tokens', text, tokens: res.tokens, merges, maxMerges: rules.length, baseCount, count: res.count },
  };
}

const DEFAULT_VOCAB_SAMPLING = [
  { token: 'puerto', logit: 3.8 },
  { token: 'faro', logit: 3.2 },
  { token: 'isla', logit: 2.5 },
  { token: 'marea', logit: 1.8 },
  { token: 'bruma', logit: 1.1 },
  { token: 'ancla', logit: 0.3 },
  { token: 'coral', logit: -0.6 },
  { token: 'queso', logit: -2.4 },
];

function evalSampling(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 53);
  const vocab = Array.isArray(cfg.vocab) ? cfg.vocab : DEFAULT_VOCAB_SAMPLING;
  const logits = vocab.map(v => v.logit);

  const temperature = clamp(num(state.temperature, 1.0), 0.05, 2.5);
  const topK = clamp(Math.round(num(state.topK, vocab.length)), 1, vocab.length);
  const topP = clamp(num(state.topP, 1.0), 0.1, 1.0);

  const res = sampleNextToken(logits, { temperature, topK, topP, seed });
  const goal = cfg.goal || 'balanced'; // 'factual' | 'balanced'
  let passed = false;

  if (goal === 'factual') {
    passed = temperature <= 0.45 && res.keptCount <= 3 && res.entropy <= 0.95;
  } else {
    const minEntropy = num(cfg.minEntropy, 0.55);
    const maxEntropy = num(cfg.maxEntropy, 1.60);
    passed = res.keptCount >= 2 && res.keptCount <= 6 && res.entropy >= minEntropy && res.entropy <= maxEntropy && topP < 1.0;
  }

  const chosen = vocab[res.sampledIndex]?.token || '?';
  const score = clamp(
    Math.round(passed ? 95 : Math.max(15, 70 - Math.abs(res.entropy - (goal === 'factual' ? 0.4 : 1.1)) * 35)),
    0,
    100
  );

  const feedback = `Temperatura=${fmtNum(temperature, 2)}, top-k=${topK}, top-p=${fmtNum(topP, 2)} → ${res.keptCount} candidatos activos, entropía ${fmtNum(res.entropy, 2)} nats, muestra: "${chosen}". ${passed ? 'Distribución bien acotada.' : temperature > 1.3 ? 'Temperatura muy alta aplana la cola y da peso a tokens absurdos.' : res.keptCount <= 1 ? 'Colapsa a un solo token (demasiado rígido).' : 'Corta la cola larga con top-p (< 1) y ajusta temperatura/top-k.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Candidatos', value: `${res.keptCount}/${vocab.length}`, good: goal === 'factual' ? res.keptCount <= 3 : (res.keptCount >= 2 && res.keptCount <= 6) },
      { label: 'Entropía', value: fmtNum(res.entropy, 2), good: passed },
      { label: 'Muestra', value: chosen, good: null },
    ],
    feedback,
    hint: goal === 'factual'
      ? 'Para respuestas precisas, baja la temperatura (≤ 0.4) y recorta candidatos.'
      : 'Usa temperatura moderada (0.6–0.9), top-k (3–5) y top-p (0.8–0.92) para dar variedad sin alucinar la cola.',
    data: { mode: 'sampling', vocab, probs: res.probs, sampledIndex: res.sampledIndex },
  };
}

function evaluate(mission, state) {
  const mode = getMode(mission);
  const st = { ...getDefaults(mission), ...(state || {}) };
  switch (mode) {
    case 'memory': return evalMemory(mission, st);
    case 'voice': return evalVoice(mission, st);
    case 'embeddings': return evalEmbeddings(mission, st);
    case 'beam': return evalBeam(mission, st);
    case 'bleu': return evalBleu(mission, st);
    case 'attention': return evalAttention(mission, st);
    case 'transformer': return evalTransformer(mission, st);
    case 'tokens': return evalTokens(mission, st);
    case 'sampling': return evalSampling(mission, st);
    default: return evalMemory(mission, st);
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

  if (mode === 'memory') {
    const cells = [['rnn', 'RNN simple'], ['gru', 'GRU (2 compuertas)'], ['lstm', 'LSTM (memoria + olvido)']];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Longitud de secuencia</span><span class="control-value" id="sl-len-val">${st.length}</span></div>
          <div class="slider-row"><input id="sl-len" type="range" min="10" max="60" step="2" value="${st.length}" aria-label="Longitud de secuencia"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Tipo de celda recurrente</span></div>
        <div class="choice-grid">
          ${cells.map(([v, lbl]) => `<button type="button" class="choice-btn sl-cell ${st.cell === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderLineChartSVG({
      series: [{ name: `Retención (${String(st.cell).toUpperCase()})`, values: data.signalRetention || [], color: 'var(--ia)' }],
      yMin: 0,
      yMax: 1.05,
      yLabel: 'Señal retenida',
    })}</div>`;
  } else if (mode === 'voice') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Dirección de lectura</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.bidirectional ? 'btn-primary' : 'btn-secondary'}" id="sl-bidi">${st.bidirectional ? 'Bidireccional (espera fin)' : 'Unidireccional (streaming)'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Ventana corta de confirmación</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.wakeWordWindow ? 'btn-primary' : 'btn-secondary'}" id="sl-win">${st.wakeWordWindow ? 'Ventana corta: Sí' : 'Sin ventana (instantánea)'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderLineChartSVG({
      series: [{ name: 'Activación wake-word', values: data.scores || [], color: 'var(--bi)' }],
      markers: [
        { index: 5, label: 'Distractor', color: 'var(--bad)' },
        { index: 18, label: 'Palabra clave', color: 'var(--ok)' },
      ],
      yMin: 0,
      yMax: 1,
      yLabel: 'Score',
    })}</div>`;
  } else if (mode === 'embeddings') {
    const ops = [
      ['rey-hombre+mujer', 'rey − hombre + mujer'],
      ['capitan-hombre+mujer', 'capitan − hombre + mujer'],
    ];
    controlsHTML = `
      <div class="split-2">
        <div class="control-group">
          <div class="control-label"><span>Dimensionalidad del espacio</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn sl-dim ${st.dimMode === '2d-storage' ? 'active' : ''}" data-val="2d-storage">2D (comprimido)</button>
            <button type="button" class="choice-btn sl-dim ${st.dimMode === 'full-dim' ? 'active' : ''}" data-val="full-dim">128D (alta dimensión)</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Analogía vectorial</span></div>
          <div class="choice-grid">
            ${ops.map(([v, lbl]) => `<button type="button" class="choice-btn sl-op ${st.op === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
    const words = data.words || {};
    const pts2d = Object.entries(words).map(([w, obj]) => ({
      x: obj.d2[0],
      y: obj.d2[1],
      label: w === data.spec?.expected ? 2 : 0,
    }));
    const nearest = data.nearest || [];
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">
          <div class="control-label"><span>Proyección 2D (solo para visualizar)</span></div>
          ${renderScatterLineSVG({ points: pts2d, xDomain: [-0.1, 1.3], yDomain: [-1.0, 0.8], colorByLabel: true })}
        </div>
        <div class="chart-frame">
          <div class="control-label"><span>Vecinos en espacio activo (${st.dimMode === 'full-dim' ? '128D' : '2D'})</span></div>
          ${renderBarChartSVG({ items: nearest.map((n, i) => ({ label: n.word, value: n.sim, highlight: i === 0, color: i === 0 ? 'var(--ia)' : 'var(--bi)' })), yMin: -0.5, yMax: 1 })}
        </div>
      </div>
    `;
  } else if (mode === 'beam') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Ancho del haz (Beam width)</span><span class="control-value" id="sl-bw-val">${st.beamWidth}</span></div>
          <div class="slider-row"><input id="sl-bw" type="range" min="1" max="5" step="1" value="${st.beamWidth}" aria-label="Ancho de haz"></div>
        </div>
      </div>
    `;
    const rows = (data.candidates || []).map((c, idx) => ({
      '#': idx + 1,
      Secuencia: c.seq.join(' '),
      Probabilidad: `${fmtNum(c.prob * 100, 1)}%`,
      LogProb: fmtNum(c.logProb, 3),
    }));
    chartHTML = `<div class="chart-frame">${renderDataTableHTML(rows)}</div>`;
  } else if (mode === 'bleu') {
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Criterio de aceptación de traducciones</span></div>
        <div class="choice-grid">
          <button type="button" class="choice-btn sl-bleu ${st.evalChoice === 'trust-bleu' ? 'active' : ''}" data-val="trust-bleu">Aprobar solo por BLEU alto (&gt;60%)</button>
          <button type="button" class="choice-btn sl-bleu ${st.evalChoice === 'bleu-plus-human' ? 'active' : ''}" data-val="bleu-plus-human">BLEU + revisión de sentido/negación</button>
        </div>
      </div>
    `;
    const precs = data.precisions || [0, 0, 0, 0];
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">
          ${renderDataTableHTML([
            { Rol: 'Referencia', Texto: data.reference || '' },
            { Rol: 'Candidata', Texto: data.candidate || '' },
          ])}
        </div>
        <div class="chart-frame">${renderBarChartSVG({
          items: precs.map((p, i) => ({ label: `${i + 1}-grama`, value: p * 100, color: i === 0 ? 'var(--brass)' : 'var(--bi)' })),
          unit: '%',
          yMax: 105,
        })}</div>
      </div>
    `;
  } else if (mode === 'attention') {
    const tokens = data.tokens || [];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Cabezas de atención</span><span class="control-value" id="sl-hd-val">${st.heads}</span></div>
          <div class="slider-row"><input id="sl-hd" type="range" min="1" max="4" step="1" value="${st.heads}" aria-label="Cabezas de atención"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Token consulta (Q)</span></div>
          <div class="toggle-group">
            ${tokens.map((t, i) => `<button type="button" class="btn btn-sm sl-qt ${Number(st.queryToken) === i ? 'btn-primary' : 'btn-secondary'}" data-val="${i}">${escapeHTML(t)}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
    const row = (data.weights || [])[st.queryToken] || [];
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">${renderHeatmapSVG({ matrix: data.weights || [], rowLabels: tokens, colLabels: tokens, title: 'Matriz Softmax(Q·Kᵀ/√d)', min: 0, max: 1 })}</div>
        <div class="chart-frame">${renderBarChartSVG({ items: tokens.map((t, i) => ({ label: t, value: (row[i] ?? 0) * 100, color: 'var(--ia)' })), unit: '%', yMax: 100 })}</div>
      </div>
    `;
  } else if (mode === 'transformer') {
    const sent = data.sentence || ['perro', 'muerde', 'hombre'];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Codificación posicional (PosEnc)</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.usePosEnc ? 'btn-primary' : 'btn-secondary'}" id="sl-pos">${st.usePosEnc ? 'PosEnc: Activa' : 'PosEnc: Desactivada'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Máscara de atención</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn sl-mask ${st.maskMode === 'causal' ? 'active' : ''}" data-val="causal">Causal (solo pasado · GPT)</button>
            <button type="button" class="choice-btn sl-mask ${st.maskMode === 'bidirectional' ? 'active' : ''}" data-val="bidirectional">Bidireccional (BERT)</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderHeatmapSVG({ matrix: data.attnMatrix || [], rowLabels: sent, colLabels: sent, title: 'Pesos de autoatención', min: 0, max: 1 })}</div>`;
  } else if (mode === 'tokens') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Fusiones BPE aplicadas</span><span class="control-value" id="sl-bpe-val">${st.merges}</span></div>
          <div class="slider-row"><input id="sl-bpe" type="range" min="0" max="${data.maxMerges ?? 6}" step="1" value="${st.merges}" aria-label="Fusiones BPE"></div>
        </div>
      </div>
    `;
    const chips = (data.tokens || []).map(tok => `<span class="tag" style="margin:2px;">${escapeHTML(tok)}</span>`).join('');
    chartHTML = `
      <div class="chart-frame">
        <div class="control-label"><span>Troceado resultante (${data.count || 0} tokens)</span></div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;">${chips}</div>
      </div>
    `;
  } else if (mode === 'sampling') {
    const vocab = data.vocab || DEFAULT_VOCAB_SAMPLING;
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Temperatura</span><span class="control-value" id="sl-tmp-val">${fmtNum(st.temperature, 2)}</span></div>
          <div class="slider-row"><input id="sl-tmp" type="range" min="0.1" max="2.0" step="0.05" value="${st.temperature}" aria-label="Temperatura"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Top-k</span><span class="control-value" id="sl-topk-val">${st.topK}</span></div>
          <div class="slider-row"><input id="sl-topk" type="range" min="1" max="${vocab.length}" step="1" value="${st.topK}" aria-label="Top K"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Top-p (núcleo)</span><span class="control-value" id="sl-topp-val">${fmtNum(st.topP, 2)}</span></div>
          <div class="slider-row"><input id="sl-topp" type="range" min="0.2" max="1.0" step="0.05" value="${st.topP}" aria-label="Top P"></div>
        </div>
      </div>
    `;
    const probs = data.probs || [];
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: vocab.map((v, i) => ({
        label: v.token,
        value: (probs[i] ?? 0) * 100,
        highlight: i === data.sampledIndex,
        color: i === data.sampledIndex ? 'var(--ia)' : 'var(--bi)',
      })),
      unit: '%',
      yMax: 100,
    })}</div>`;
  }

  container.innerHTML = `${controlsHTML}${chartHTML}`;

  if (mode === 'memory') {
    bindSlider(container, 'sl-len', 'length', onChange);
    container.querySelectorAll('.sl-cell').forEach(b => b.addEventListener('click', () => onChange({ cell: b.dataset.val })));
  } else if (mode === 'voice') {
    container.querySelector('#sl-bidi')?.addEventListener('click', () => onChange({ bidirectional: !st.bidirectional }));
    container.querySelector('#sl-win')?.addEventListener('click', () => onChange({ wakeWordWindow: !st.wakeWordWindow }));
  } else if (mode === 'embeddings') {
    container.querySelectorAll('.sl-dim').forEach(b => b.addEventListener('click', () => onChange({ dimMode: b.dataset.val })));
    container.querySelectorAll('.sl-op').forEach(b => b.addEventListener('click', () => onChange({ op: b.dataset.val })));
  } else if (mode === 'beam') {
    bindSlider(container, 'sl-bw', 'beamWidth', onChange);
  } else if (mode === 'bleu') {
    container.querySelectorAll('.sl-bleu').forEach(b => b.addEventListener('click', () => onChange({ evalChoice: b.dataset.val })));
  } else if (mode === 'attention') {
    bindSlider(container, 'sl-hd', 'heads', onChange);
    container.querySelectorAll('.sl-qt').forEach(b => b.addEventListener('click', () => onChange({ queryToken: Number(b.dataset.val) })));
  } else if (mode === 'transformer') {
    container.querySelector('#sl-pos')?.addEventListener('click', () => onChange({ usePosEnc: !st.usePosEnc }));
    container.querySelectorAll('.sl-mask').forEach(b => b.addEventListener('click', () => onChange({ maskMode: b.dataset.val })));
  } else if (mode === 'tokens') {
    bindSlider(container, 'sl-bpe', 'merges', onChange);
  } else if (mode === 'sampling') {
    bindSlider(container, 'sl-tmp', 'temperature', onChange, 2);
    bindSlider(container, 'sl-topk', 'topK', onChange);
    bindSlider(container, 'sl-topp', 'topP', onChange, 2);
  }
}

export default {
  id: 'sequence-llm-studio',
  label: 'Estudio de Secuencias y LLM',
  getDefaults,
  evaluate,
  render,
};
