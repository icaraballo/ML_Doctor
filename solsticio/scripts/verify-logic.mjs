import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALL_MISSIONS, ALL_CRISES } from '../src/content/index.js';
import { getConsole } from '../src/ui/consoles/index.js';
import { appendTables, detectAnomalies, evalTimeIntelligence, evalConnectionMode, calcPlacementEval } from '../src/engine/math-bi.js';
import { runNMS, computeBLEU, styleTransferSim } from '../src/engine/math-ia.js';
import { evaluateLeakageExperiment, fitGradientBoosting, makeMoons2D, runKMeans, makeBlobs2D } from '../src/engine/math-ml.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const EXPECTED_ML = [
  'ml-tipos','ml-coste','ml-gradiente','ml-indices','ml-vectorizar','ml-normalizar','ml-curva',
  'ml-limpiar','ml-categorias','ml-reparto','ml-fuga',
  'ml-logistica','ml-umbral','ml-roc','ml-raros','ml-multiclase','ml-calibrar',
  'ml-metricas','ml-sobreajuste','ml-curvas','ml-lasso','ml-cruzada','ml-hiper','ml-errores',
  'ml-arbol','ml-arbol-numero','ml-bosque','ml-boosting','ml-knn','ml-bayes','ml-svm','ml-elegir','ml-equipo',
  'ml-kmeans','ml-densidad','ml-pca','ml-anomalias',
  'ml-series','ml-deriva','ml-explicar','ml-equidad','ml-causa',
];
const EXPECTED_IA = [
  'ia-neurona','ia-atras','ia-profunda','ia-lotes','ia-optimizar','ia-ritmo','ia-apagar',
  'ia-mismatch','ia-transferir','ia-juntas','ia-extremo',
  'ia-filtro','ia-tamanos','ia-ligera','ia-cajas','ia-rejilla','ia-pixel','ia-caras','ia-estilo',
  'ia-memoria','ia-voz','ia-mapa','ia-haz','ia-bleu','ia-atencion','ia-transformer',
  'ia-gustos','ia-frio','ia-escaparate',
  'ia-tragaperras','ia-rover','ia-qtabla','ia-trampa',
  'ia-tokens','ia-siguiente','ia-fabrica','ia-preferencias','ia-alucina','ia-rag','ia-agente','ia-adelgazar','ia-examen','ia-ruido','ia-correo',
];
const EXPECTED_BI = [
  'bi-perfil','bi-recortes','bi-pasos','bi-ancho','bi-combinar','bi-cruce',
  'bi-estrella','bi-relaciones','bi-fechas','bi-grano','bi-dos-fechas','bi-historial',
  'bi-contar','bi-medida','bi-contexto','bi-switch','bi-calculate','bi-pisar','bi-ranking','bi-transicion','bi-donde',
  'bi-tiempo','bi-movil','bi-alarma',
  'bi-tramos','bi-atipicos','bi-correlacion','bi-arbol',
  'bi-visual','bi-kpi','bi-enganos','bi-menos','bi-filtros','bi-panel','bi-informe','bi-simpson',
  'bi-conexion','bi-incremental','bi-permisos','bi-lento',
];
const ALL_EXPECTED = [...EXPECTED_ML, ...EXPECTED_IA, ...EXPECTED_BI];

const errors = [];
const warnings = [];
const assert = (cond, msg) => { if (!cond) errors.push(msg); };

// 1. Cobertura exacta de los 126 IDs
const seenIds = new Set();
for (const m of ALL_MISSIONS) {
  if (seenIds.has(m.id)) errors.push(`ID duplicado: ${m.id}`);
  seenIds.add(m.id);
}
for (const id of ALL_EXPECTED) {
  if (!seenIds.has(id)) errors.push(`Falta misión obligatoria: ${id}`);
}
for (const id of seenIds) {
  if (!ALL_EXPECTED.includes(id)) warnings.push(`Misión extra no esperada: ${id}`);
}
assert(ALL_MISSIONS.length === 126, `Total de misiones = ${ALL_MISSIONS.length}, esperado 126`);
assert(ALL_CRISES.length === 9, `Total de crisis = ${ALL_CRISES.length}, esperado 9`);

// 2. Evaluar las 126 misiones: defaults FALLA, solution PASA, determinista
let passDefaultCount = 0;
let failSolutionCount = 0;
const consoleUsage = {};

for (const m of ALL_MISSIONS) {
  try {
    const mod = getConsole(m.console);
    consoleUsage[m.console] = (consoleUsage[m.console] || 0) + 1;

    const defState = mod.getDefaults(m);
    const resDef = mod.evaluate(m, defState);
    const resDef2 = mod.evaluate(m, defState);

    if (resDef.passed) {
      passDefaultCount++;
      errors.push(`[${m.id}] defaults YA PASA evaluate (score=${resDef.score}) — debería fallar inicialmente`);
    }
    if (!resDef.feedback || !String(resDef.feedback).trim()) {
      errors.push(`[${m.id}] feedback vacío en defaults`);
    }
    if (!Array.isArray(resDef.metrics) || resDef.metrics.length === 0) {
      errors.push(`[${m.id}] metrics vacío en defaults`);
    }
    if (resDef.passed !== resDef2.passed || Math.round(resDef.score) !== Math.round(resDef2.score)) {
      errors.push(`[${m.id}] evaluate NO determinista en defaults`);
    }

    const resSol = mod.evaluate(m, m.solution);
    if (!resSol.passed) {
      failSolutionCount++;
      errors.push(`[${m.id}] solution NO pasa evaluate (score=${resSol.score}, fb=${resSol.feedback})`);
    }
    if (!m.codex || !m.codex.term || !m.codex.explanation || !m.codex.remember) {
      errors.push(`[${m.id}] ficha de códice incompleta`);
    }
    if (Number.isNaN(resDef.score) || Number.isNaN(resSol.score)) {
      errors.push(`[${m.id}] score es NaN`);
    }
  } catch (err) {
    errors.push(`[${m.id}] Excepción en evaluate (${m.console}): ${err.message}`);
  }
}

// 3. Crisis multi-etapa
for (const c of ALL_CRISES) {
  assert(Array.isArray(c.phases) && c.phases.length >= 3, `[${c.id}] debe tener >=3 fases`);
  for (const [pi, p] of (c.phases || []).entries()) {
    const okOpts = (p.options || []).filter(o => o.correct).length;
    assert(okOpts === 1, `[${c.id}] fase ${pi + 1} debe tener exactamente 1 opción correcta (tiene ${okOpts})`);
  }
}

// 4. Invariantes de rigor (MD-Apuntes.md §3)
const appRes = appendTables(
  [{ id: 1, ventas: 10, extraA: 'x' }],
  [{ id: 2, ventas: 20, region: 'Norte', extraB: 'y' }],
);
assert(appRes.rows.length === 2, 'appendTables debe devolver 2 filas');
assert(appRes.columns.includes('extraA') && appRes.columns.includes('extraB'), 'appendTables debe unir columnas por nombre');

const series = [10, 11, 9, 10, 22, 10, 9, 11, 25, 10, 10, 11, 8, 10, 19, 10];
const aLow = detectAnomalies(series, { sensitivity: 20, window: 5 });
const aHigh = detectAnomalies(series, { sensitivity: 90, window: 5 });
assert(aHigh.count > aLow.count, `detectAnomalies: sens=90 (${aHigh.count}) debe detectar MÁS que sens=20 (${aLow.count})`);

const daily = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, value: 100, prevValue: 90 }));
const qtd = evalTimeIntelligence(daily, { fn: 'TOTALQTD', cutoffMonth: 5, hasDateTable: true });
assert(JSON.stringify(qtd.monthsIncluded) === JSON.stringify([4, 5]), `TOTALQTD en mes 5 debe incluir [4,5], dio ${JSON.stringify(qtd.monthsIncluded)}`);
const qtd3 = evalTimeIntelligence(daily, { fn: 'TOTALQTD', cutoffMonth: 3, hasDateTable: true });
assert(JSON.stringify(qtd3.monthsIncluded) === JSON.stringify([1, 2, 3]), `TOTALQTD en mes 3 debe incluir [1,2,3], dio ${JSON.stringify(qtd3.monthsIncluded)}`);

const mImp = evalConnectionMode('import', { datasetGB: 1.2 });
const mDq = evalConnectionMode('directquery', { datasetGB: 1.2 });
assert(mImp.clickLatencyMs < mDq.clickLatencyMs, 'Import debe ser más rápido que DirectQuery al interactuar');
assert(mDq.fileSizeMB < mImp.fileSizeMB, 'DirectQuery debe pesar menos que Import');

const colEval = calcPlacementEval('column');
assert(colEval.evaluatedAt === 'refresh', 'Columna calculada se evalúa al actualizar');

const nmsRes = runNMS([
  { id: 'high', x: 10, y: 10, w: 50, h: 50, score: 0.94 },
  { id: 'low', x: 12, y: 12, w: 50, h: 50, score: 0.62 },
  { id: 'other', x: 150, y: 10, w: 40, h: 40, score: 0.80 },
], 0.5, 0.2);
assert(nmsRes.kept.some(b => b.id === 'high') && nmsRes.suppressed.some(b => b.id === 'low'), 'NMS debe conservar caja de mayor confianza');

const bleuNeg = computeBLEU('no quiero agua fria ahora', ['quiero agua fria ahora']);
assert(bleuNeg.warning && bleuNeg.warning.length > 0, 'BLEU debe advertir que capta mal gramática/negación');

const styleGood = styleTransferSim({ contentLayer: 4, styleLayers: [1, 2, 3, 4, 5], contentWeight: 1, styleWeight: 100 });
const styleBad = styleTransferSim({ contentLayer: 1, styleLayers: [5], contentWeight: 1, styleWeight: 100 });
assert(styleGood.contentScore > styleBad.contentScore || styleGood.styleScore > styleBad.styleScore, 'Estilo multicapa + contenido profundo debe superar la configuración invertida');

const leakOn = evaluateLeakageExperiment(42, { leaky: true });
const leakOff = evaluateLeakageExperiment(42, { leaky: false });
assert(leakOn.cvAcc > leakOff.cvAcc + 0.1, `Leakage debe inflar precisión (${leakOn.cvAcc} vs ${leakOff.cvAcc})`);

const moons = makeMoons2D(7, 80, 0.12).points;
const gbm = fitGradientBoosting(moons, { nTrees: 8, lr: 0.35, maxDepth: 2, task: 'class' });
assert(Array.isArray(gbm.residualsNormHistory) && gbm.residualsNormHistory.at(-1) < gbm.residualsNormHistory[0], 'GBM debe reducir la norma de residuos/gradientes');

const km = runKMeans(makeBlobs2D(5, 60).points, { k: 3, seed: 5 });
assert(km.silhouette >= -1 && km.silhouette <= 1, `Silueta fuera de [-1,1]: ${km.silhouette}`);

// 5. Barrido de temas excluidos (Q&A / visuales R y Python) en src/content
const contentDir = path.join(rootDir, 'src', 'content');
async function scanDir(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await scanDir(full);
    else if (e.name.endsWith('.js')) {
      const txt = await fs.readFile(full, 'utf8');
      if (/\bpreguntas y respuestas\b|power bi q&a|visuales? de r y python|gráficos? con r o python/i.test(txt)) {
        errors.push(`Tema excluido detectado en ${path.relative(rootDir, full)}`);
      }
    }
  }
}
await scanDir(contentDir);

console.log('=== Resumen verify-logic.mjs ===');
console.log(`Misiones: ${ALL_MISSIONS.length}/126 · Crisis: ${ALL_CRISES.length}/9`);
console.log('Uso de consolas:', JSON.stringify(consoleUsage));
console.log(`defaults que ya pasaban: ${passDefaultCount} · solutions que fallaban: ${failSolutionCount}`);
if (warnings.length) {
  console.log('Advertencias:', warnings);
}
if (errors.length) {
  console.error(`\n❌ ${errors.length} errores encontrados:`);
  for (const e of errors.slice(0, 60)) console.error('  -', e);
  if (errors.length > 60) console.error(`  ... y ${errors.length - 60} más`);
  process.exit(1);
}
console.log('\n✅ TODAS las verificaciones lógicas, de cobertura y de rigor han pasado!');
