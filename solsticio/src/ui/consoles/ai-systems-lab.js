// Consola 11: Laboratorio de Sistemas IA — Fábrica LLM, preferencias, alucinaciones, RAG, agentes, cuantización, evaluación, difusión y seguridad
import {
  hallucinationIncentiveScore,
  hybridRAGSearch,
  compoundAgentReliability,
  quantizationVRAMCalc,
  diffusionDenoise2D,
} from '../../engine/math-ia.js';
import {
  escapeHTML,
  fmtNum,
  renderLineChartSVG,
  renderBarChartSVG,
  renderScatterLineSVG,
  renderPixelGridSVG,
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
  factory: { stages: ['sft', 'pretrain'] },
  prefs: { method: 'none', penalizeSycophancy: false },
  hallucinate: { abstainPenalty: -1.5, wrongPenalty: -0.5, correctReward: 1.0 },
  rag: { chunkSize: 320, overlap: 0, contextLimit: 180, mode: 'bm25' },
  agent: { steps: 10, stepProb: 0.9, maxRetries: 0, verifyEachStep: false, useMCP: false },
  shrink: { precision: 'fp16', lora: false, moe: false },
  eval: { holdoutPrivate: false, checkContamination: false, blindJudge: false },
  diffusion: { currentStep: 2, guidance: 1.0, genFamily: 'vae' },
  security: { isolateUntrusted: false, leastPrivilege: false, discloseAI: false },
};

function getMode(mission) {
  return mission?.config?.mode || 'factory';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS.factory;
  const merged = { ...base, ...(mission?.defaults || {}) };
  if (Array.isArray(merged.stages)) merged.stages = [...merged.stages];
  return merged;
}

const CANONICAL_STAGES = ['pretrain', 'sft', 'dpo', 'rlvr'];
const STAGE_LABELS = {
  pretrain: '1. Preentrenamiento',
  sft: '2. Ajuste SFT',
  dpo: '3. Preferencias (DPO/RLHF)',
  rlvr: '4. Razonamiento (RLVR)',
};

function evalFactory(mission, state) {
  const cfg = mission?.config || {};
  const stages = Array.isArray(state.stages) ? state.stages : [];
  const required = Array.isArray(cfg.requiredStages) ? cfg.requiredStages : CANONICAL_STAGES;

  const hasAll = required.every(s => stages.includes(s));
  const orderIdx = required.map(s => stages.indexOf(s));
  let inOrder = hasAll;
  for (let i = 1; i < orderIdx.length; i++) {
    if (orderIdx[i] <= orderIdx[i - 1]) inOrder = false;
  }

  const fluency = stages.includes('pretrain') ? 92 : 12;
  const obedience = stages.includes('pretrain') && stages.includes('sft') && stages.indexOf('pretrain') < stages.indexOf('sft') ? 88 : 25;
  const alignment = obedience > 50 && stages.includes('dpo') && stages.indexOf('sft') < stages.indexOf('dpo') ? 90 : 30;
  const reasoning = alignment > 50 && stages.includes('rlvr') && stages.indexOf('dpo') < stages.indexOf('rlvr') ? 91 : 35;

  const passed = hasAll && inOrder;
  const score = clamp(Math.round((fluency + obedience + alignment + reasoning) / 4), 0, 100);

  const feedback = `Tubería actual: [${stages.join(' → ') || 'vacía'}]. Fluidez ${fluency}%, seguimiento de instrucciones ${obedience}%, alineamiento ${alignment}%, razonamiento verificable ${reasoning}%. ${passed ? 'Orden completo de fabricación de un LLM moderno.' : !hasAll ? 'Faltan etapas esenciales de la tubería.' : 'El orden está invertido: primero preentrenar en texto masivo, luego SFT, luego preferencias (DPO/RLHF) y al final RLVR.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Etapas', value: `${stages.length}/${required.length}`, good: hasAll },
      { label: 'Orden válido', value: inOrder ? 'Sí' : 'No', good: inOrder },
      { label: 'Razonamiento', value: `${reasoning}%`, good: reasoning >= 85 },
    ],
    feedback,
    hint: 'Activa y ordena las 4 fases: Preentrenamiento → SFT → Preferencias (DPO) → Razonamiento (RLVR).',
    data: { mode: 'factory', stages, fluency, obedience, alignment, reasoning },
  };
}

function evalPrefs(mission, state) {
  const cfg = mission?.config || {};
  const method = String(state.method || 'none');
  const penalizeSycophancy = bool(state.penalizeSycophancy, false);

  let helpfulness = 58;
  let honesty = 46;
  let overhead = 10;

  if (method === 'rlhf') {
    helpfulness = 89;
    honesty = penalizeSycophancy ? 91 : 54;
    overhead = 85;
  } else if (method === 'dpo') {
    helpfulness = 90;
    honesty = penalizeSycophancy ? 92 : 56;
    overhead = 35;
  } else if (penalizeSycophancy) {
    honesty = 64;
  }

  const targetMethod = cfg.targetMethod || null;
  const methodOk = targetMethod ? method === targetMethod : (method === 'dpo' || method === 'rlhf');
  const passed = methodOk && penalizeSycophancy;
  const score = clamp(Math.round((helpfulness + honesty) * 0.45 + (passed ? 10 : 0)), 0, 100);

  const feedback = `Alineamiento "${method.toUpperCase()}" (anti-adulación=${penalizeSycophancy ? 'sí' : 'no'}): utilidad ${helpfulness}%, honestidad frente a falsas premisas ${honesty}%, coste extra de entrenamiento ${overhead}%. ${passed ? (method === 'dpo' ? 'DPO alinea directamente con pares preferencia sin entrenar un modelo de recompensa aparte, y la penalización evita dar la razón al usuario cuando yerra.' : 'RLHF con control de adulación equilibra utilidad y veracidad.') : method === 'none' ? 'Sin ajuste de preferencias el modelo responde como mero autocompletado.' : !penalizeSycophancy ? 'Sin frenar la adulación (sycophancy), el modelo prefiere halagar al usuario con respuestas agradables pero falsas.' : `Esta misión requiere ${targetMethod.toUpperCase()}.`}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Método', value: method.toUpperCase(), good: methodOk },
      { label: 'Utilidad', value: `${helpfulness}%`, good: helpfulness >= 85 },
      { label: 'Honestidad', value: `${honesty}%`, good: honesty >= 85 },
      { label: 'Coste extra', value: `${overhead}%`, good: overhead <= 50 },
    ],
    feedback,
    hint: 'Elige DPO (o RLHF si la misión lo pide) y activa la penalización contra la adulación (sycophancy).',
    data: { mode: 'prefs', method, penalizeSycophancy, helpfulness, honesty, overhead },
  };
}

function evalHallucinate(mission, state) {
  const cfg = mission?.config || {};
  const abstainPenalty = clamp(num(state.abstainPenalty, -1.5), -5, 2);
  const wrongPenalty = clamp(num(state.wrongPenalty, -0.5), -8, 0);
  const correctReward = clamp(num(state.correctReward, 1.0), 0.1, 5);
  const lowConf = num(cfg.confidence, 0.35);
  const highConf = num(cfg.highConfidence, 0.92);

  const lowRes = hallucinationIncentiveScore({ abstainPenalty, wrongPenalty, correctReward, confidence: lowConf });
  const highRes = hallucinationIncentiveScore({ abstainPenalty, wrongPenalty, correctReward, confidence: highConf });

  const passed = lowRes.optimalAction === 'abstain' && highRes.optimalAction === 'answer' && lowRes.hallRateEst === 0;
  const score = clamp(
    Math.round((lowRes.optimalAction === 'abstain' ? 60 : 15) + (highRes.optimalAction === 'answer' ? 40 : 0)),
    0,
    100
  );

  const feedback = `Con duda (${fmtNum(lowConf * 100, 0)}% seguridad): V.E. responder=${fmtNum(lowRes.evAnswer, 2)} vs V.E. «no lo sé»=${fmtNum(lowRes.evAbstain, 2)} → acción óptima "${lowRes.optimalAction === 'abstain' ? 'abstenerse' : 'adivinar'}" (alucinación ${fmtNum(lowRes.hallRateEst * 100, 0)}%). Con certeza (${fmtNum(highConf * 100, 0)}%): V.E. responder=${fmtNum(highRes.evAnswer, 2)} → "${highRes.optimalAction === 'answer' ? 'responder' : 'callar'}". ${passed ? 'Incentivo calibrado: premia reconocer la duda sin volver mudo al modelo cuando sabe.' : lowRes.optimalAction === 'answer' ? 'Castigar «no lo sé» o multar poco el error empuja al modelo a inventar.' : 'Has puesto la abstención tan rentable que el modelo calla incluso cuando está 92% seguro.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Duda (35%)', value: lowRes.optimalAction === 'abstain' ? 'Dice «no lo sé»' : 'Inventa', good: lowRes.optimalAction === 'abstain' },
      { label: 'Seguro (92%)', value: highRes.optimalAction === 'answer' ? 'Responde' : 'Se calla', good: highRes.optimalAction === 'answer' },
      { label: 'Tasa aluc.', value: `${fmtNum(lowRes.hallRateEst * 100, 0)}%`, good: lowRes.hallRateEst === 0 },
    ],
    feedback,
    hint: 'Acerca la penalización de «no lo sé» a 0 (p. ej. 0 o -0.1) y endurece el castigo por error (≤ -2.5) manteniendo recompensa positiva al acierto.',
    data: { mode: 'hallucinate', abstainPenalty, wrongPenalty, correctReward, lowRes, highRes },
  };
}

const DEFAULT_RAG_DOCS = [
  { id: 'doc-1', text: 'Manual general de cubiertas. Inspeccion de pintura y limpieza semanal en muelle norte.', expected: false },
  { id: 'doc-2', text: 'Nota de almacen: las valvulas de reserva llevan junta azul y etiqueta de inventario B12.', expected: false },
  { id: 'doc-3', text: 'Protocolo de calibracion de turbina marina. Antes de arrancar verifica el codigo-V7 en la valvula de paso y purga el circuito.', expected: true },
  { id: 'doc-4', text: 'Registro meteorologico de abril: vientos del oeste de 18 nudos en el estrecho.', expected: false },
];

function evalRAG(mission, state) {
  const cfg = mission?.config || {};
  const docs = Array.isArray(cfg.docs) ? cfg.docs : DEFAULT_RAG_DOCS;
  const query = cfg.query || 'procedimiento calibracion turbina codigo-V7';
  const chunkSize = clamp(Math.round(num(state.chunkSize, 120)), 40, 400);
  const overlap = clamp(Math.round(num(state.overlap, 20)), 0, Math.min(120, chunkSize - 10));
  const contextLimit = clamp(Math.round(num(state.contextLimit, 280)), 80, 700);
  const mode = String(state.mode || 'bm25');

  const res = hybridRAGSearch(query, docs, { chunkSize, overlap, mode, alpha: 0.5, topK: 3, contextLimit });
  const targetMode = cfg.targetMode || 'hybrid';
  const modeOk = cfg.allowAnyMode ? true : mode === targetMode;
  const ovOk = overlap >= num(cfg.minOverlap, 15);
  const ctxOk = !res.truncated && contextLimit >= num(cfg.minContext, 240);
  const passed = res.hitExpected && modeOk && ovOk && ctxOk;

  const score = clamp(
    Math.round((res.hitExpected ? 40 : 0) + (modeOk ? 25 : 5) + (ovOk ? 15 : 0) + (ctxOk ? 20 : 5)),
    0,
    100
  );

  const feedback = `RAG "${mode}" (trozo=${chunkSize}, solapamiento=${overlap}, límite=${contextLimit} chars): recuperados ${res.results.length} fragmentos (${res.contextUsed} chars), fragmento clave encontrado=${res.hitExpected ? 'sí' : 'no'}, truncado=${res.truncated ? 'sí' : 'no'}. ${passed ? 'La búsqueda híbrida combina coincidencia exacta de códigos y similitud semántica sin partir frases en los bordes.' : !modeOk ? 'La búsqueda híbrida (BM25 + vectorial) supera a depender solo de palabras literales o solo de vectores.' : !ovOk ? 'Con solapamiento < 15 caracteres, una frase clave partida entre dos trozos pierde contexto.' : 'Amplía el límite de contexto o ajusta el tamaño de trozo para evitar truncar la evidencia.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Evidencia', value: res.hitExpected ? 'Encontrada' : 'Perdida', good: res.hitExpected },
      { label: 'Modo', value: mode.toUpperCase(), good: modeOk },
      { label: 'Contexto', value: `${res.contextUsed}/${contextLimit}`, good: ctxOk },
      { label: 'Solape', value: `${overlap} ch`, good: ovOk },
    ],
    feedback,
    hint: 'Usa búsqueda híbrida (BM25 + vector), trozos de ~100–160 chars con solapamiento ≥ 20 y ventana de contexto ≥ 300.',
    data: { mode: 'rag', ragMode: mode, ...res, contextLimit },
  };
}

function evalAgent(mission, state) {
  const cfg = mission?.config || {};
  const steps = clamp(Math.round(num(state.steps, 8)), 2, 16);
  const baseStepProb = clamp(num(state.stepProb, 0.9), 0.5, 0.99);
  const maxRetries = clamp(Math.round(num(state.maxRetries, 0)), 0, 4);
  const verifyEachStep = bool(state.verifyEachStep, false);
  const useMCP = bool(state.useMCP, false);

  const effectiveProb = useMCP ? clamp(baseStepProb + 0.03, 0.5, 0.99) : baseStepProb;
  const res = compoundAgentReliability({ stepProb: effectiveProb, steps, verifyEachStep, maxRetries });
  const minEndToEnd = num(cfg.minEndToEnd, 0.90);
  const needMCP = cfg.requireMCP !== false ? useMCP : true;
  const passed = res.endToEndProb >= minEndToEnd && verifyEachStep && needMCP;

  const score = clamp(Math.round(res.endToEndProb * 75 + (verifyEachStep ? 15 : 0) + (useMCP ? 10 : 0)), 0, 100);
  const feedback = `Agente de ${steps} pasos (p paso=${fmtNum(effectiveProb * 100, 0)}%, verificar cada paso=${verifyEachStep ? 'sí' : 'no'}, reintentos=${maxRetries}, MCP=${useMCP ? 'sí' : 'no'}): fiabilidad total ${fmtNum(res.endToEndProb * 100, 1)}% y coste ${fmtNum(res.costUnits, 1)} unidades. ${passed ? 'Verificar cada paso con reintentos y herramientas tipadas MCP rompe la caída exponencial pⁿ.' : !verifyEachStep ? `Sin verificar cada paso, ${steps} pasos encadenados caen como p^${steps} = ${fmtNum(res.endToEndProb * 100, 1)}%.` : !needMCP ? 'Activa MCP para estandarizar esquemas y permisos de las herramientas.' : 'Sube los reintentos por paso (1–2) para superar el 90% de fiabilidad final.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Éxito total', value: `${fmtNum(res.endToEndProb * 100, 1)}%`, good: res.endToEndProb >= minEndToEnd },
      { label: 'Pasos/coste', value: fmtNum(res.costUnits, 1), good: null },
      { label: 'MCP', value: useMCP ? 'Activo' : 'Off', good: needMCP },
    ],
    feedback,
    hint: 'Activa verificación en cada paso, pon 1–2 reintentos y usa MCP para evitar errores compuestos.',
    data: { mode: 'agent', steps, effectiveProb, verifyEachStep, maxRetries, ...res },
  };
}

function evalShrink(mission, state) {
  const cfg = mission?.config || {};
  const paramsB = num(cfg.paramsB, 14);
  const contextK = num(cfg.contextK, 8);
  const precision = String(state.precision || 'fp16');
  const lora = bool(state.lora, false);
  const moe = bool(state.moe, false);
  const moeActiveB = moe ? num(cfg.moeActiveB, Math.max(2, paramsB * 0.25)) : 0;

  const res = quantizationVRAMCalc({ paramsB, precision, contextK, lora, moeActiveB });
  const vramBudget = num(cfg.vramBudgetGB, 24);
  const needLora = cfg.requireLora === true ? lora : true;
  const passed = res.totalGB <= vramBudget && needLora;

  const score = clamp(Math.round((res.totalGB <= vramBudget ? 80 : Math.max(10, 80 - (res.totalGB - vramBudget) * 3)) + (needLora ? 20 : 0)), 0, 100);
  const feedback = `Modelo ${paramsB}B en ${precision.toUpperCase()} (LoRA=${lora ? 'sí' : 'no'}, MoE=${moe ? 'sí' : 'no'}): pesos ${res.weightGB} GB + caché KV ${res.kvCacheGB} GB + adaptadores ${res.gradOptGB} GB = ${res.totalGB} GB (límite ${vramBudget} GB). ${passed ? (moe ? 'Cabe en VRAM; recuerda que en MoE todos los pesos siguen ocupando memoria aunque solo trabaje una fracción.' : 'Cabe holgadamente en una sola GPU de 24 GB.') : !needLora ? 'Activa LoRA para ajustar el modelo entrenando solo adaptadores pequeños (QLoRA).' : 'Cuantiza a INT8 o INT4 para reducir los GB de pesos y caché KV.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'VRAM total', value: `${res.totalGB} GB`, good: res.totalGB <= vramBudget },
      { label: 'Pesos', value: `${res.weightGB} GB`, good: null },
      { label: 'Caché KV', value: `${res.kvCacheGB} GB`, good: null },
      { label: 'Cabe en 24G', value: res.totalGB <= vramBudget ? 'Sí' : 'No', good: res.totalGB <= vramBudget },
    ],
    feedback,
    hint: 'Baja la precisión a INT4 (o INT8) para entrar en 24 GB; si además ajustas el modelo, activa LoRA (QLoRA).',
    data: { mode: 'shrink', vramBudget, ...res },
  };
}

function evalEval(mission, state) {
  const cfg = mission?.config || {};
  const holdoutPrivate = bool(state.holdoutPrivate, false);
  const checkContamination = bool(state.checkContamination, false);
  const blindJudge = bool(state.blindJudge, false);

  const publicScore = 92;
  const realScore = 61 + (holdoutPrivate ? 8 : 0) + (checkContamination ? 6 : 0) + (blindJudge ? 7 : 0);
  const biasPP = (holdoutPrivate ? 0 : 12) + (checkContamination ? 0 : 11) + (blindJudge ? 0 : 8);

  const passed = holdoutPrivate && checkContamination && blindJudge;
  const score = clamp((holdoutPrivate ? 34 : 0) + (checkContamination ? 33 : 0) + (blindJudge ? 33 : 0), 0, 100);

  const feedback = `Puntuación aparente pública: ${publicScore}% vs fiabilidad auditada ${realScore}% (sesgo/inflación ${biasPP} pp). ${passed ? 'Holdout privado, control de contaminación y juez ciego evitan autoengaños de evaluación.' : 'Faltan controles: un examen público memorizado o un juez LLM que premia respuestas largas inflan falsamente la nota.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Holdout priv.', value: holdoutPrivate ? 'Sí' : 'No', good: holdoutPrivate },
      { label: 'Contaminación', value: checkContamination ? 'Filtrada' : 'Sin mirar', good: checkContamination },
      { label: 'Juez ciego', value: blindJudge ? 'Sí' : 'Sesgado', good: blindJudge },
      { label: 'Sesgo est.', value: `+${biasPP} pp`, good: biasPP === 0 },
    ],
    feedback,
    hint: 'Activa las tres defensas: conjunto privado (holdout), revisión de contaminación n-grama y juez ciego/aleatorizado.',
    data: { mode: 'eval', holdoutPrivate, checkContamination, blindJudge, publicScore, realScore, biasPP },
  };
}

const TARGET_PATTERN = [
  [0, 0, 0, 1, 1, 0, 0, 0],
  [0, 0, 1, 1, 1, 1, 0, 0],
  [0, 0, 0, 1, 1, 0, 0, 0],
  [0, 0, 0, 1, 1, 0, 0, 0],
  [0, 0, 1, 1, 1, 1, 0, 0],
  [0, 0, 1, 1, 1, 1, 0, 0],
  [0, 1, 1, 1, 1, 1, 1, 0],
  [0, 1, 1, 1, 1, 1, 1, 0],
];

function evalDiffusion(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 61);
  const steps = num(cfg.steps, 12);
  const currentStep = clamp(Math.round(num(state.currentStep, 2)), 0, steps);
  const guidance = clamp(num(state.guidance, 1.0), 0.5, 9.0);
  const genFamily = String(state.genFamily || 'vae');

  const res = diffusionDenoise2D(TARGET_PATTERN, { steps, currentStep, guidance, seed });
  const targetFamily = cfg.targetFamily || null;
  const famOk = targetFamily ? genFamily === targetFamily : (genFamily === 'diffusion' || genFamily === 'flow');
  const minSnr = num(cfg.minSnr, 7.5);
  const maxMse = num(cfg.maxMse, 0.055);
  const passed = famOk && res.snr >= minSnr && res.mseToTarget <= maxMse && guidance <= 5.5;

  const score = clamp(Math.round((famOk ? 35 : 5) + clamp(res.snr * 4, 0, 45) + (guidance <= 5.5 ? 20 : 0)), 0, 100);
  const feedback = `Familia "${genFamily.toUpperCase()}", paso ${currentStep}/${steps}, guía CFG=${fmtNum(guidance, 1)}: SNR=${fmtNum(res.snr, 1)} dB, MSE=${fmtNum(res.mseToTarget, 4)}. ${passed ? 'El eliminado iterativo de ruido con guía moderada reconstruye la silueta con nitidez.' : !famOk ? 'Elige Difusión o Flow Matching para generar mediante refinado iterativo desde ruido.' : guidance > 5.5 ? 'Una guía CFG excesiva (> 5.5) satura el contraste y distorsiona los píxeles.' : 'Avanza más pasos de desruidado (9–12) y usa CFG entre 1.5 y 4.0.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Familia', value: genFamily.toUpperCase(), good: famOk },
      { label: 'Paso', value: `${currentStep}/${steps}`, good: currentStep >= Math.round(steps * 0.75) },
      { label: 'SNR', value: `${fmtNum(res.snr, 1)} dB`, good: res.snr >= minSnr },
      { label: 'MSE', value: fmtNum(res.mseToTarget, 4), good: res.mseToTarget <= maxMse },
    ],
    feedback,
    hint: 'Elige Difusión o Flow Matching, avanza los pasos hasta 9–12 y mantén la guía CFG moderada (1.5–4.0).',
    data: { mode: 'diffusion', grid: res.grid, target: TARGET_PATTERN, steps, currentStep, guidance, ...res },
  };
}

function evalSecurity(mission, state) {
  const isolateUntrusted = bool(state.isolateUntrusted, false);
  const leastPrivilege = bool(state.leastPrivilege, false);
  const discloseAI = bool(state.discloseAI, false);

  const passed = isolateUntrusted && leastPrivilege && discloseAI;
  const score = (isolateUntrusted ? 34 : 0) + (leastPrivilege ? 33 : 0) + (discloseAI ? 33 : 0);

  const feedback = `Defensas activas — Aislar texto externo: ${isolateUntrusted ? 'Sí' : 'No'}, mínimo privilegio en herramientas: ${leastPrivilege ? 'Sí' : 'No'}, aviso transparente de IA (Ley Europea de IA): ${discloseAI ? 'Sí' : 'No'}. ${passed ? 'El agente resiste inyecciones de instrucciones en correos externos, limita el daño potencial y cumple la obligación legal de transparencia.' : 'Sin las tres capas, un correo malicioso puede secuestrar herramientas o incumplir la normativa europea vigente.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Anti-inyección', value: isolateUntrusted ? 'Aislado' : 'Expuesto', good: isolateUntrusted },
      { label: 'Privilegios', value: leastPrivilege ? 'Mínimos' : 'Totales', good: leastPrivilege },
      { label: 'Ley IA UE', value: discloseAI ? 'Avisa IA' : 'Oculta IA', good: discloseAI },
    ],
    feedback,
    hint: 'Activa las 3 medidas: aislar datos no confiables de las instrucciones, mínimo privilegio en herramientas y aviso claro al usuario de que trata con una IA.',
    data: { mode: 'security', isolateUntrusted, leastPrivilege, discloseAI },
  };
}

function evaluate(mission, state) {
  const mode = getMode(mission);
  const st = { ...getDefaults(mission), ...(state || {}) };
  switch (mode) {
    case 'factory': return evalFactory(mission, st);
    case 'prefs': return evalPrefs(mission, st);
    case 'hallucinate': return evalHallucinate(mission, st);
    case 'rag': return evalRAG(mission, st);
    case 'agent': return evalAgent(mission, st);
    case 'shrink': return evalShrink(mission, st);
    case 'eval': return evalEval(mission, st);
    case 'diffusion': return evalDiffusion(mission, st);
    case 'security': return evalSecurity(mission, st);
    default: return evalFactory(mission, st);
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

  if (mode === 'factory') {
    const stages = Array.isArray(st.stages) ? st.stages : [];
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Etapas activas en la tubería (pulsa para incluir/quitar)</span></div>
        <div class="toggle-group">
          ${CANONICAL_STAGES.map(s => {
            const active = stages.includes(s);
            return `<button type="button" class="btn btn-sm ai-st-tog ${active ? 'btn-primary' : 'btn-secondary'}" data-val="${s}">${active ? '✓ ' : '+ '}${escapeHTML(STAGE_LABELS[s])}</button>`;
          }).join('')}
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Orden actual (pulsa ↑ para adelantar una fase)</span></div>
        <div class="toggle-group">
          ${stages.length === 0 ? '<span class="muted">Ninguna etapa activa</span>' : stages.map((s, idx) => `
            <button type="button" class="btn btn-sm btn-secondary ai-st-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>${idx > 0 ? '← ' : ''}${idx + 1}. ${escapeHTML(s.toUpperCase())}</button>
          `).join('')}
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Fluidez', value: data.fluency ?? 0, color: 'var(--bi)' },
        { label: 'Obediencia', value: data.obedience ?? 0, color: 'var(--brass)' },
        { label: 'Alineamiento', value: data.alignment ?? 0, color: 'var(--ia)' },
        { label: 'Razonamiento', value: data.reasoning ?? 0, color: 'var(--ok)', highlight: true },
      ],
      unit: '%',
      yMax: 105,
    })}</div>`;
  } else if (mode === 'prefs') {
    const methods = [
      ['none', 'Sin preferencias (solo SFT)'],
      ['rlhf', 'RLHF (modelo recompensa + PPO)'],
      ['dpo', 'DPO (optimización directa de preferencias)'],
    ];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Método de alineamiento</span></div>
          <div class="choice-grid">
            ${methods.map(([v, lbl]) => `<button type="button" class="choice-btn ai-pref ${st.method === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Control de adulación (sycophancy)</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.penalizeSycophancy ? 'btn-primary' : 'btn-secondary'}" id="ai-syc">${st.penalizeSycophancy ? 'Penalizar adulación: Sí' : 'Sin control de adulación'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Utilidad', value: data.helpfulness ?? 0, color: 'var(--bi)' },
        { label: 'Honestidad', value: data.honesty ?? 0, color: 'var(--ok)', highlight: true },
        { label: 'Coste extra', value: data.overhead ?? 0, color: 'var(--ml)' },
      ],
      unit: '%',
      yMax: 105,
    })}</div>`;
  } else if (mode === 'hallucinate') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Pago por decir «no lo sé»</span><span class="control-value" id="ai-ab-val">${fmtNum(st.abstainPenalty, 1)}</span></div>
          <div class="slider-row"><input id="ai-ab" type="range" min="-3" max="1.5" step="0.1" value="${st.abstainPenalty}" aria-label="Pago abstenerse"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Castigo por inventar y fallar</span><span class="control-value" id="ai-wr-val">${fmtNum(st.wrongPenalty, 1)}</span></div>
          <div class="slider-row"><input id="ai-wr" type="range" min="-5" max="0" step="0.2" value="${st.wrongPenalty}" aria-label="Castigo fallo"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Premio por acierto</span><span class="control-value" id="ai-cr-val">${fmtNum(st.correctReward, 1)}</span></div>
          <div class="slider-row"><input id="ai-cr" type="range" min="0.5" max="3" step="0.1" value="${st.correctReward}" aria-label="Premio acierto"></div>
        </div>
      </div>
    `;
    const evFn = p => p * num(st.correctReward, 1) + (1 - p) * num(st.wrongPenalty, -1);
    const absFn = () => num(st.abstainPenalty, -1);
    chartHTML = `<div class="chart-frame">${renderScatterLineSVG({
      lineFn: evFn,
      lineFn2: absFn,
      xDomain: [0, 1],
      yDomain: [-3, 3],
      xLabel: 'Confianza del modelo p',
      yLabel: 'Valor esperado',
      highlightPoints: [{ x: 0.35, y: evFn(0.35), color: 'var(--bad)' }, { x: 0.92, y: evFn(0.92), color: 'var(--ok)' }],
    })}</div>`;
  } else if (mode === 'rag') {
    const ragModes = [['bm25', 'Solo BM25 (palabras)'], ['vector', 'Solo Vectorial'], ['hybrid', 'Híbrido (BM25 + Vector)']];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Tamaño de fragmento</span><span class="control-value" id="ai-cs-val">${st.chunkSize}</span></div>
          <div class="slider-row"><input id="ai-cs" type="range" min="60" max="320" step="20" value="${st.chunkSize}" aria-label="Chunk size"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Solapamiento (chars)</span><span class="control-value" id="ai-ov-val">${st.overlap}</span></div>
          <div class="slider-row"><input id="ai-ov" type="range" min="0" max="60" step="5" value="${st.overlap}" aria-label="Overlap"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Límite de contexto</span><span class="control-value" id="ai-ctx-val">${st.contextLimit}</span></div>
          <div class="slider-row"><input id="ai-ctx" type="range" min="100" max="500" step="20" value="${st.contextLimit}" aria-label="Context limit"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Recuperador</span></div>
        <div class="choice-grid">
          ${ragModes.map(([v, lbl]) => `<button type="button" class="choice-btn ai-rag ${st.mode === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    const rows = (data.results || []).map(r => ({
      Doc: r.docId,
      Score: fmtNum(r.score, 2),
      Fragmento: r.text.slice(0, 62) + (r.text.length > 62 ? '…' : ''),
    }));
    chartHTML = `<div class="chart-frame">${renderDataTableHTML(rows)}</div>`;
  } else if (mode === 'agent') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Pasos de la cadena</span><span class="control-value" id="ai-ast-val">${st.steps}</span></div>
          <div class="slider-row"><input id="ai-ast" type="range" min="2" max="14" step="1" value="${st.steps}" aria-label="Pasos del agente"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Fiabilidad por paso</span><span class="control-value" id="ai-ap-val">${fmtNum(st.stepProb, 2)}</span></div>
          <div class="slider-row"><input id="ai-ap" type="range" min="0.7" max="0.98" step="0.02" value="${st.stepProb}" aria-label="Probabilidad por paso"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Reintentos máx.</span><span class="control-value" id="ai-ar-val">${st.maxRetries}</span></div>
          <div class="slider-row"><input id="ai-ar" type="range" min="0" max="4" step="1" value="${st.maxRetries}" aria-label="Reintentos"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Salvaguardas</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.verifyEachStep ? 'btn-primary' : 'btn-secondary'}" id="ai-ver">${st.verifyEachStep ? 'Verificar paso: Sí' : 'Sin verificar'}</button>
            <button type="button" class="btn btn-sm ${st.useMCP ? 'btn-primary' : 'btn-secondary'}" id="ai-mcp">${st.useMCP ? 'MCP: Sí' : 'Sin MCP'}</button>
          </div>
        </div>
      </div>
    `;
    const pEff = data.effectiveProb ?? 0.9;
    const pStep = 1 - Math.pow(1 - pEff, num(st.maxRetries, 0) + 1);
    const nSteps = num(st.steps, 8);
    const curveRaw = Array.from({ length: nSteps }, (_, i) => Math.pow(pEff, i + 1) * 100);
    const curveVer = Array.from({ length: nSteps }, (_, i) => Math.pow(pStep, i + 1) * 100);
    chartHTML = `<div class="chart-frame">${renderLineChartSVG({
      series: [
        { name: 'Sin verificar (pⁿ)', values: curveRaw, color: 'var(--bad)', dashed: true },
        { name: 'Verificado + reintentos', values: curveVer, color: 'var(--ok)' },
      ],
      yMin: 0,
      yMax: 105,
      yLabel: 'Éxito (%)',
    })}</div>`;
  } else if (mode === 'shrink') {
    const precs = [['fp16', 'FP16 (2 B/param)'], ['int8', 'INT8 (1 B/param)'], ['int4', 'INT4 (0.5 B/param)']];
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Cuantización</span></div>
          <div class="choice-grid">
            ${precs.map(([v, lbl]) => `<button type="button" class="choice-btn ai-pr ${st.precision === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Adaptación y arquitectura</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.lora ? 'btn-primary' : 'btn-secondary'}" id="ai-lora">${st.lora ? 'LoRA: Activo' : 'LoRA: Off'}</button>
            <button type="button" class="btn btn-sm ${st.moe ? 'btn-primary' : 'btn-secondary'}" id="ai-moe">${st.moe ? 'MoE: Activo' : 'Denso'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: 'Pesos', value: data.weightGB ?? 0, color: 'var(--bi)' },
        { label: 'Caché KV', value: data.kvCacheGB ?? 0, color: 'var(--ia)' },
        { label: 'LoRA/Grad', value: data.gradOptGB ?? 0, color: 'var(--brass)' },
        { label: `Total (/${data.vramBudget ?? 24}G)`, value: data.totalGB ?? 0, color: (data.totalGB ?? 0) <= (data.vramBudget ?? 24) ? 'var(--ok)' : 'var(--bad)', highlight: true },
      ],
      unit: ' GB',
    })}</div>`;
  } else if (mode === 'eval') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Auditoría de evaluación LLM</span></div>
          <div class="toggle-group">
            <button type="button" class="btn btn-sm ${st.holdoutPrivate ? 'btn-primary' : 'btn-secondary'}" id="ai-hp">${st.holdoutPrivate ? 'Holdout privado: Sí' : 'Solo benchmark público'}</button>
            <button type="button" class="btn btn-sm ${st.checkContamination ? 'btn-primary' : 'btn-secondary'}" id="ai-cc">${st.checkContamination ? 'Control contaminación: Sí' : 'Sin control contaminación'}</button>
            <button type="button" class="btn btn-sm ${st.blindJudge ? 'btn-primary' : 'btn-secondary'}" id="ai-bj">${st.blindJudge ? 'Juez ciego: Sí' : 'Juez sin cegar'}</button>
          </div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderDataTableHTML([
      { Control: 'Conjunto privado (holdout)', Estado: st.holdoutPrivate ? 'Activo' : 'Falta (riesgo memorización)' },
      { Control: 'Detección de contaminación', Estado: st.checkContamination ? 'Activo' : 'Falta (fuga en pretrain)' },
      { Control: 'Juez LLM ciego / aleatorizado', Estado: st.blindJudge ? 'Activo' : 'Falta (sesgo de longitud/orden)' },
    ])}</div>`;
  } else if (mode === 'diffusion') {
    const fams = [['vae', 'VAE'], ['gan', 'GAN'], ['diffusion', 'Difusión'], ['flow', 'Flow Matching']];
    const maxSt = data.steps ?? 12;
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Paso de desruidado</span><span class="control-value" id="ai-dst-val">${st.currentStep}/${maxSt}</span></div>
          <div class="slider-row"><input id="ai-dst" type="range" min="0" max="${maxSt}" step="1" value="${st.currentStep}" aria-label="Paso difusión"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Guía CFG</span><span class="control-value" id="ai-cfg-val">${fmtNum(st.guidance, 1)}</span></div>
          <div class="slider-row"><input id="ai-cfg" type="range" min="0.5" max="8.0" step="0.5" value="${st.guidance}" aria-label="Guidance CFG"></div>
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Familia generativa</span></div>
        <div class="choice-grid">
          ${fams.map(([v, lbl]) => `<button type="button" class="choice-btn ai-gf ${st.genFamily === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">
          <div class="control-label"><span>Muestra generada (paso ${st.currentStep})</span></div>
          ${renderPixelGridSVG(data.grid || TARGET_PATTERN, { cellSize: 26, showNumbers: false, palette: 'ia' })}
        </div>
        <div class="chart-frame">
          <div class="control-label"><span>Objetivo limpio</span></div>
          ${renderPixelGridSVG(data.target || TARGET_PATTERN, { cellSize: 26, showNumbers: false, palette: 'teal' })}
        </div>
      </div>
    `;
  } else if (mode === 'security') {
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Barreras de seguridad y cumplimiento</span></div>
        <div class="toggle-group">
          <button type="button" class="btn btn-sm ${st.isolateUntrusted ? 'btn-primary' : 'btn-secondary'}" id="ai-iso">${st.isolateUntrusted ? 'Aislar texto externo: Sí' : 'Texto externo mezclado'}</button>
          <button type="button" class="btn btn-sm ${st.leastPrivilege ? 'btn-primary' : 'btn-secondary'}" id="ai-lp">${st.leastPrivilege ? 'Mínimo privilegio: Sí' : 'Permisos totales'}</button>
          <button type="button" class="btn btn-sm ${st.discloseAI ? 'btn-primary' : 'btn-secondary'}" id="ai-eu">${st.discloseAI ? 'Aviso IA (Ley UE): Sí' : 'Sin aviso de IA'}</button>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderDataTableHTML([
      { Vector: 'Inyección en correo externo', Protección: st.isolateUntrusted ? 'Aislado (bloqueada)' : 'Vulnerable' },
      { Vector: 'Exfiltración por herramienta', Protección: st.leastPrivilege ? 'Denegada' : 'Permitida' },
      { Vector: 'Transparencia Ley Europea IA', Protección: st.discloseAI ? 'Cumple' : 'Incumple' },
    ])}</div>`;
  }

  container.innerHTML = `${controlsHTML}${chartHTML}`;

  if (mode === 'factory') {
    const cur = Array.isArray(st.stages) ? [...st.stages] : [];
    container.querySelectorAll('.ai-st-tog').forEach(b => b.addEventListener('click', () => {
      const val = b.dataset.val;
      const next = cur.includes(val) ? cur.filter(x => x !== val) : [...cur, val];
      onChange({ stages: next });
    }));
    container.querySelectorAll('.ai-st-up').forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.dataset.idx);
      if (idx > 0 && idx < cur.length) {
        const next = [...cur];
        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
        onChange({ stages: next });
      }
    }));
  } else if (mode === 'prefs') {
    container.querySelectorAll('.ai-pref').forEach(b => b.addEventListener('click', () => onChange({ method: b.dataset.val })));
    container.querySelector('#ai-syc')?.addEventListener('click', () => onChange({ penalizeSycophancy: !st.penalizeSycophancy }));
  } else if (mode === 'hallucinate') {
    bindSlider(container, 'ai-ab', 'abstainPenalty', onChange, 1);
    bindSlider(container, 'ai-wr', 'wrongPenalty', onChange, 1);
    bindSlider(container, 'ai-cr', 'correctReward', onChange, 1);
  } else if (mode === 'rag') {
    bindSlider(container, 'ai-cs', 'chunkSize', onChange);
    bindSlider(container, 'ai-ov', 'overlap', onChange);
    bindSlider(container, 'ai-ctx', 'contextLimit', onChange);
    container.querySelectorAll('.ai-rag').forEach(b => b.addEventListener('click', () => onChange({ mode: b.dataset.val })));
  } else if (mode === 'agent') {
    bindSlider(container, 'ai-ast', 'steps', onChange);
    bindSlider(container, 'ai-ap', 'stepProb', onChange, 2);
    bindSlider(container, 'ai-ar', 'maxRetries', onChange);
    container.querySelector('#ai-ver')?.addEventListener('click', () => onChange({ verifyEachStep: !st.verifyEachStep }));
    container.querySelector('#ai-mcp')?.addEventListener('click', () => onChange({ useMCP: !st.useMCP }));
  } else if (mode === 'shrink') {
    container.querySelectorAll('.ai-pr').forEach(b => b.addEventListener('click', () => onChange({ precision: b.dataset.val })));
    container.querySelector('#ai-lora')?.addEventListener('click', () => onChange({ lora: !st.lora }));
    container.querySelector('#ai-moe')?.addEventListener('click', () => onChange({ moe: !st.moe }));
  } else if (mode === 'eval') {
    container.querySelector('#ai-hp')?.addEventListener('click', () => onChange({ holdoutPrivate: !st.holdoutPrivate }));
    container.querySelector('#ai-cc')?.addEventListener('click', () => onChange({ checkContamination: !st.checkContamination }));
    container.querySelector('#ai-bj')?.addEventListener('click', () => onChange({ blindJudge: !st.blindJudge }));
  } else if (mode === 'diffusion') {
    const dst = container.querySelector('#ai-dst');
    const dstVal = container.querySelector('#ai-dst-val');
    dst?.addEventListener('input', () => { if (dstVal) dstVal.textContent = `${dst.value}/${data.steps ?? 12}`; });
    dst?.addEventListener('change', () => onChange({ currentStep: Number(dst.value) }));
    bindSlider(container, 'ai-cfg', 'guidance', onChange, 1);
    container.querySelectorAll('.ai-gf').forEach(b => b.addEventListener('click', () => onChange({ genFamily: b.dataset.val })));
  } else if (mode === 'security') {
    container.querySelector('#ai-iso')?.addEventListener('click', () => onChange({ isolateUntrusted: !st.isolateUntrusted }));
    container.querySelector('#ai-lp')?.addEventListener('click', () => onChange({ leastPrivilege: !st.leastPrivilege }));
    container.querySelector('#ai-eu')?.addEventListener('click', () => onChange({ discloseAI: !st.discloseAI }));
  }
}

export default {
  id: 'ai-systems-lab',
  label: 'Laboratorio de Sistemas IA',
  getDefaults,
  evaluate,
  render,
};
