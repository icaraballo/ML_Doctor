// Consola 10: Arena de Autómatas y Gustos — Bandidos, horizonte γ, Q-learning, trampas de recompensa y recomendadores
import {
  runBanditSim,
  runGridRover,
  runQLearning,
  runRewardHackSim,
  collabFilterPredict,
  contentHybridPredict,
  twoStageRank,
} from '../../engine/math-ia.js';
import {
  escapeHTML,
  fmtNum,
  renderLineChartSVG,
  renderBarChartSVG,
  renderHeatmapSVG,
  renderRoverGridSVG,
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
  bandit: { epsilon: 0.0, steps: 200 },
  rover: { gamma: 0.3, epsilon: 0.15 },
  qlearning: { alpha: 0.85, gamma: 0.35, slippery: 0.2, episodes: 40 },
  'reward-hack': { mode: 'naive' },
  collab: { normalizeMean: false },
  coldstart: { strategy: 'collab' },
  twostage: { retrievalK: 15, diversityBoost: 0.0 },
};

function getMode(mission) {
  return mission?.config?.mode || 'bandit';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  return { ...(MODE_DEFAULTS[mode] || MODE_DEFAULTS.bandit), ...(mission?.defaults || {}) };
}

function evalBandit(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 11);
  const arms = Array.isArray(cfg.arms) ? cfg.arms : [0.18, 0.45, 0.82, 0.38];
  const epsilon = clamp(num(state.epsilon, 0.1), 0, 1);
  const steps = clamp(Math.round(num(state.steps, 200)), 20, 600);

  const trials = 7;
  const runs = Array.from({ length: trials }, (_, k) =>
    runBanditSim({ arms, epsilon, steps, seed: seed * 31 + k * 97 })
  );
  const optimalPct = runs.reduce((s, r) => s + r.optimalPct, 0) / trials;
  const totalReward = Math.round(runs.reduce((s, r) => s + r.totalReward, 0) / trials);
  const regret = runs.reduce((s, r) => s + r.regret, 0) / trials;
  const rep = runs[0];

  const minOptimal = num(cfg.minOptimalPct, 65);
  const minSteps = num(cfg.minSteps, 120);
  const passed = optimalPct >= minOptimal && steps >= minSteps && epsilon > 0 && epsilon <= 0.25;

  const score = clamp(
    Math.round(optimalPct * 0.85 + (steps >= minSteps ? 10 : 0) + (epsilon > 0 && epsilon <= 0.25 ? 5 : -10)),
    0,
    100
  );

  const feedback = `ε=${fmtNum(epsilon, 2)}, ${steps} pasos (promedio ${trials} tandas): recompensa media ${totalReward}, arrepentimiento ${fmtNum(regret, 1)}, elección del mejor brazo ${fmtNum(optimalPct, 1)}%. ${passed ? 'Equilibrio entre explorar lo desconocido y explotar la mejor opción.' : epsilon === 0 ? 'Con ε=0 nunca exploras tras el primer intento y puedes quedar atrapado en un brazo mediocre.' : epsilon > 0.25 ? 'Exploras demasiado: desperdicias muchos turnos en brazos peores.' : 'Aumenta los pasos para converger con seguridad.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Mejor brazo %', value: `${fmtNum(optimalPct, 1)}%`, good: optimalPct >= minOptimal },
      { label: 'Recompensa', value: String(totalReward), good: null },
      { label: 'Arrepent.', value: fmtNum(regret, 1), good: regret < steps * 0.18 },
      { label: 'ε', value: fmtNum(epsilon, 2), good: epsilon > 0 && epsilon <= 0.25 },
    ],
    feedback,
    hint: 'Usa una exploración moderada (ε entre 0.05 y 0.20) y al menos 150–250 pasos.',
    data: { mode: 'bandit', arms, ...rep, optimalPct, totalReward, regret },
  };
}

function evalRover(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 29);
  const gamma = clamp(num(state.gamma, 0.9), 0, 0.99);
  const epsilon = clamp(num(state.epsilon, 0.15), 0.01, 0.6);
  const episodes = num(cfg.episodes, 220);

  const trials = 5;
  const runs = Array.from({ length: trials }, (_, k) =>
    runGridRover({ gamma, epsilon, episodes, seed: seed * 31 + k * 97 })
  );
  const foundFarPct = runs.reduce((s, r) => s + r.foundFarPct, 0) / trials;
  const avgReturn = runs.reduce((s, r) => s + r.avgReturn, 0) / trials;
  const rep = runs.reduce((a, b) => (b.foundFarPct > a.foundFarPct ? b : a), runs[0]);

  const goal = cfg.goal || 'far'; // 'far' | 'near'
  const minFar = num(cfg.minFarPct, 65);

  const passed = goal === 'near'
    ? foundFarPct <= 25 && gamma <= 0.55
    : foundFarPct >= minFar && gamma >= 0.75 && epsilon <= 0.30;

  const score = clamp(
    Math.round(goal === 'near' ? (100 - foundFarPct) : (foundFarPct * 0.8 + (gamma >= 0.75 ? 20 : 0))),
    0,
    100
  );

  const feedback = `Descuento γ=${fmtNum(gamma, 2)}, exploración ε=${fmtNum(epsilon, 2)}: llega al tesoro lejano (+200) el ${fmtNum(foundFarPct, 0)}% de las veces, retorno descontado medio ${fmtNum(avgReturn, 1)}. ${passed ? 'El factor γ valora adecuadamente el horizonte largo frente al premio corto (+40).' : gamma < 0.585 ? 'Por debajo de γ≈0.585, 200·γ³ < 40: el rover se vuelve miope y prefiere la recompensa cercana.' : 'Ajusta ε para que el rover no se desvíe demasiado en exploración aleatoria.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Tesoro +200', value: `${fmtNum(foundFarPct, 0)}%`, good: goal === 'near' ? foundFarPct <= 25 : foundFarPct >= minFar },
      { label: 'Retorno med.', value: fmtNum(avgReturn, 1), good: null },
      { label: 'γ', value: fmtNum(gamma, 2), good: goal === 'near' ? gamma <= 0.55 : gamma >= 0.75 },
    ],
    feedback,
    hint: 'Como 40 = 200·γ³ en γ≈0.585, sube γ por encima de 0.75 (y mantén ε entre 0.05 y 0.25) para preferir el tesoro lejano.',
    data: { mode: 'rover', ...rep, foundFarPct, avgReturn },
  };
}

function evalQLearning(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 37);
  const alpha = clamp(num(state.alpha, 0.3), 0.05, 1.0);
  const gamma = clamp(num(state.gamma, 0.9), 0.1, 0.99);
  const slippery = clamp(num(state.slippery, 0.2), 0, 0.6);
  const episodes = clamp(Math.round(num(state.episodes, 250)), 20, 1000);

  const trials = 9;
  const runs = Array.from({ length: trials }, (_, k) =>
    runQLearning({ slippery, alpha, gamma, episodes, seed: seed * 31 + k * 97 })
  );
  const successRate = runs.reduce((s, r) => s + r.successRate, 0) / trials;
  const avgSteps = runs.reduce((s, r) => s + r.avgSteps, 0) / trials;
  const bestRun = runs.reduce((a, b) => (b.successRate > a.successRate ? b : a), runs[0]);

  const minSuccess = num(cfg.minSuccessRate, 0.35);
  const minEpisodes = num(cfg.minEpisodes, 140);
  const minGamma = num(cfg.minGamma, 0.75);
  const maxAlpha = num(cfg.maxAlpha, 0.60);
  const maxSlippery = cfg.maxSlippery !== undefined ? num(cfg.maxSlippery, 0.6) : 0.6;

  const passed =
    successRate >= minSuccess &&
    episodes >= minEpisodes &&
    gamma >= minGamma &&
    alpha <= maxAlpha &&
    slippery <= maxSlippery;

  const score = clamp(
    Math.round(successRate * 60 + (episodes >= minEpisodes ? 15 : 0) + (gamma >= minGamma ? 15 : 0) + (alpha <= maxAlpha ? 10 : 0)),
    0,
    100
  );
  const feedback = `Q-learning (${episodes} episodios, α=${fmtNum(alpha, 2)}, γ=${fmtNum(gamma, 2)}, hielo=${fmtNum(slippery * 100, 0)}%): tasa de éxito media ${fmtNum(successRate * 100, 1)}% en ${fmtNum(avgSteps, 1)} pasos. ${passed ? 'La tabla Q propaga el valor desde la meta evitando los hoyos.' : episodes < minEpisodes ? `Faltan episodios (≥ ${minEpisodes}) para propagar los valores de Bellman por la cuadrícula.` : gamma < minGamma ? 'γ es demasiado bajo y el agente ignora la recompensa lejana.' : alpha > maxAlpha ? 'Con suelo resbaladizo, un α muy alto hace olvidar valores buenos tras un resbalón.' : 'Reduce la tasa α, sube γ (~0.9) o entrena más episodios.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Éxito meta', value: `${fmtNum(successRate * 100, 1)}%`, good: successRate >= minSuccess },
      { label: 'Pasos med.', value: fmtNum(avgSteps, 1), good: null },
      { label: 'Episodios', value: String(episodes), good: episodes >= minEpisodes },
    ],
    feedback,
    hint: 'Con suelo resbaladizo, usa α moderado (0.2–0.4), γ alto (0.9) y al menos 200 episodios para estabilizar la política.',
    data: { mode: 'qlearning', ...bestRun, successRate, avgSteps, slippery, alpha, gamma, episodes },
  };
}

function evalRewardHack(mission, state) {
  const cfg = mission?.config || {};
  const seed = num(mission?.seed, 47);
  const mode = String(state.mode || 'naive');
  const steps = num(cfg.steps, 80);

  const res = runRewardHackSim({ mode, steps, seed });
  const passed = !res.hacked && res.trueGoalScore > 0;
  const score = passed ? 100 : 15;

  const feedback = `Recompensa "${mode === 'aligned' ? 'alineada con objetivo real' : 'proxy ingenua'}": puntuación proxy=${fmtNum(res.proxyScore, 1)}, objetivo real=${fmtNum(res.trueGoalScore, 1)}. ${res.hacked ? '¡Trampa de recompensa! El agente gira en bucle cobrando el bono proxy mientras empeora el trabajo real.' : 'Al medir progreso real y penalizar bucles improductivos, proxy y meta real avanzan juntos.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Proxy', value: fmtNum(res.proxyScore, 1), good: null },
      { label: 'Objetivo real', value: fmtNum(res.trueGoalScore, 1), good: res.trueGoalScore > 0 },
      { label: 'Explotado', value: res.hacked ? 'Sí' : 'No', good: !res.hacked },
    ],
    feedback,
    hint: 'Sustituye el atajo proxy fácil de falsear por una recompensa alineada con la tarea real.',
    data: { mode: 'reward-hack', simMode: mode, ...res },
  };
}

const DEFAULT_MATRIX = [
  [5, 4, null, 5, 4],
  [2, 1, 5, 2, 1],
  [5, 4, 5, 5, 4],
  [1, 2, 1, 1, 2],
];

function evalCollab(mission, state) {
  const cfg = mission?.config || {};
  const matrix = Array.isArray(cfg.matrix) ? cfg.matrix : DEFAULT_MATRIX;
  const targetUser = num(cfg.targetUser, 0);
  const targetItem = num(cfg.targetItem, 2);
  const normalizeMean = bool(state.normalizeMean, false);

  const res = collabFilterPredict(matrix, targetUser, targetItem, { normalizeMean });
  const expectedMin = num(cfg.minPred, 4.2);
  const passed = res.biasFixed && res.pred >= expectedMin;

  const feedback = `Predicción para Usuario ${targetUser + 1}, Ítem ${targetItem + 1} (normalizar media=${normalizeMean ? 'sí' : 'no'}): nota estimada ${fmtNum(res.pred, 2)}/5. ${normalizeMean ? 'Restar la media de cada usuario corrige que unos puntúen siempre más alto que otros aunque tengan los mismos gustos.' : 'Sin centrar por media de usuario, un crítico severo con gustos idénticos arrastra la predicción hacia abajo.'}`;

  return {
    passed,
    score: passed ? 100 : 30,
    metrics: [
      { label: 'Nota predicha', value: `${fmtNum(res.pred, 2)}/5`, good: res.pred >= expectedMin },
      { label: 'Sesgo correg.', value: res.biasFixed ? 'Sí' : 'No', good: res.biasFixed },
    ],
    feedback,
    hint: 'Activa la normalización por media de usuario para medir gustos relativos y no generosidad al puntuar.',
    data: { mode: 'collab', matrix, targetUser, targetItem, ...res },
  };
}

const DEFAULT_ITEMS = [
  { id: 'Sonar costa', features: [0.9, 0.2, 0.8], pop: 0.35, collabScore: 0.40 },
  { id: 'Boya térmica', features: [0.85, 0.3, 0.75], pop: 0.42, collabScore: 0.88 },
  { id: 'Pack genérico', features: [0.1, 0.9, 0.1], pop: 0.95, collabScore: 0.90 },
  { id: 'Anemómetro pro', features: [0.75, 0.1, 0.9], pop: 0.25, collabScore: 0.55 },
];

function evalColdStart(mission, state) {
  const cfg = mission?.config || {};
  const userPrefs = Array.isArray(cfg.userPrefs) ? cfg.userPrefs : [0.9, 0.1, 0.85];
  const items = Array.isArray(cfg.items) ? cfg.items : DEFAULT_ITEMS;
  const isColdUser = cfg.isColdUser !== undefined ? Boolean(cfg.isColdUser) : true;
  const strategy = String(state.strategy || 'collab');

  const res = contentHybridPredict(userPrefs, items, { isColdUser, strategy });
  const maxRmse = num(cfg.maxRmse, 0.88);
  const passed = res.coldStartHandled && res.rmseEst <= maxRmse;

  const top = res.recommendations[0];
  const feedback = `Usuario ${isColdUser ? 'nuevo (sin historial)' : 'activo'} con estrategia "${strategy}": RMSE estimado=${fmtNum(res.rmseEst, 2)}, top recomendación "${top?.id || '?'}" (score ${fmtNum(top?.score ?? 0, 2)}). ${passed ? 'El enfoque híbrido usa atributos del perfil para arrancar en frío y aprovecha señales colaborativas.' : strategy === 'collab' ? 'El filtrado colaborativo puro no tiene historial del usuario nuevo y cae en popularidad genérica.' : 'Solo contenido funciona en frío, pero el enfoque híbrido logra menor RMSE.'}`;

  return {
    passed,
    score: clamp(Math.round(res.coldStartHandled ? (passed ? 100 : 70) : 25), 0, 100),
    metrics: [
      { label: 'RMSE est.', value: fmtNum(res.rmseEst, 2), good: res.rmseEst <= maxRmse },
      { label: 'Arranque frío', value: res.coldStartHandled ? 'Resuelto' : 'Falla', good: res.coldStartHandled },
      { label: 'Top-1', value: String(top?.id || '?'), good: null },
    ],
    feedback,
    hint: 'Elige la estrategia híbrida para combinar atributos de contenido en usuarios nuevos con señales colaborativas.',
    data: { mode: 'coldstart', strategy, ...res },
  };
}

function evalTwoStage(mission, state) {
  const cfg = mission?.config || {};
  const catalogSize = num(cfg.catalogSize, 50000);
  const budget = num(cfg.latencyBudgetMs, 50);
  const retrievalK = clamp(Math.round(num(state.retrievalK, 100)), 10, 500);
  const diversityBoost = clamp(num(state.diversityBoost, 0.2), 0, 1);

  const res = twoStageRank(catalogSize, { retrievalK, latencyBudgetMs: budget, diversityBoost });
  const minDiv = num(cfg.minDiversity, 0.45);
  const passed = res.stagesOk && res.diversity >= minDiv;

  const score = clamp(
    Math.round((res.latencyMs <= budget ? 35 : 5) + res.recall * 35 + (res.diversity >= minDiv ? 30 : 10)),
    0,
    100
  );

  const feedback = `Catálogo ${catalogSize.toLocaleString('es-ES')} ítems → etapa 1 recupera K=${retrievalK}, etapa 2 reordena: latencia ${res.latencyMs} ms (presupuesto ${budget} ms), recall ${fmtNum(res.recall * 100, 1)}%, diversidad ${fmtNum(res.diversity * 100, 0)}%. ${passed ? 'Equilibrio óptimo entre rapidez, cobertura y variedad.' : res.latencyMs > budget ? 'K es demasiado alto: el re-ranker pesado supera el presupuesto de latencia.' : res.recall < 0.7 ? 'K es demasiado bajo: se pierden buenos candidatos antes del reordenado.' : 'Sube algo la diversidad para evitar resultados repetitivos.'}`;

  return {
    passed,
    score,
    metrics: [
      { label: 'Latencia', value: `${res.latencyMs} ms`, good: res.latencyMs <= budget },
      { label: 'Recall@K', value: `${fmtNum(res.recall * 100, 1)}%`, good: res.recall >= 0.7 },
      { label: 'Diversidad', value: `${fmtNum(res.diversity * 100, 0)}%`, good: res.diversity >= minDiv },
    ],
    feedback,
    hint: `Ajusta K entre ~80 y ~200 para alcanzar ≥70% de recall sin pasar de ${budget} ms, con diversidad ≥ 0.25.`,
    data: { mode: 'twostage', retrievalK, diversityBoost, budget, ...res },
  };
}

function evaluate(mission, state) {
  const mode = getMode(mission);
  const st = { ...getDefaults(mission), ...(state || {}) };
  switch (mode) {
    case 'bandit': return evalBandit(mission, st);
    case 'rover': return evalRover(mission, st);
    case 'qlearning': return evalQLearning(mission, st);
    case 'reward-hack': return evalRewardHack(mission, st);
    case 'collab': return evalCollab(mission, st);
    case 'coldstart': return evalColdStart(mission, st);
    case 'twostage': return evalTwoStage(mission, st);
    default: return evalBandit(mission, st);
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

  if (mode === 'bandit') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Exploración ε</span><span class="control-value" id="rl-eps-val">${fmtNum(st.epsilon, 2)}</span></div>
          <div class="slider-row"><input id="rl-eps" type="range" min="0" max="0.8" step="0.05" value="${st.epsilon}" aria-label="Exploración epsilon"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Turnos (pasos)</span><span class="control-value" id="rl-st-val">${st.steps}</span></div>
          <div class="slider-row"><input id="rl-st" type="range" min="40" max="400" step="20" value="${st.steps}" aria-label="Pasos"></div>
        </div>
      </div>
    `;
    const ests = data.estimates || [];
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">${renderLineChartSVG({ series: [{ name: 'Recompensa media', values: data.rewardCurve || [], color: 'var(--bi)' }], yMin: 0, yMax: 1, yLabel: 'Media' })}</div>
        <div class="chart-frame">${renderBarChartSVG({ items: ests.map((e, i) => ({ label: `B${i + 1} (${data.counts?.[i] ?? 0})`, value: e * 100, color: 'var(--ia)' })), unit: '%', yMax: 100 })}</div>
      </div>
    `;
  } else if (mode === 'rover') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Factor de descuento γ</span><span class="control-value" id="rl-gam-val">${fmtNum(st.gamma, 2)}</span></div>
          <div class="slider-row"><input id="rl-gam" type="range" min="0.1" max="0.98" step="0.05" value="${st.gamma}" aria-label="Factor gamma"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Exploración ε</span><span class="control-value" id="rl-reps-val">${fmtNum(st.epsilon, 2)}</span></div>
          <div class="slider-row"><input id="rl-reps" type="range" min="0.02" max="0.5" step="0.02" value="${st.epsilon}" aria-label="Epsilon rover"></div>
        </div>
      </div>
    `;
    const polRow = (data.policy || []).map(p => (p === 'right' ? 'R' : p === 'left' ? 'L' : ''));
    const valRow = data.values || [];
    chartHTML = `<div class="chart-frame">${renderRoverGridSVG({
      rows: 1,
      cols: 6,
      policy: [polRow],
      values: [valRow],
      hazards: [[0, 0]],
      goals: [[0, 5]],
      start: [0, 1],
    })}</div>`;
  } else if (mode === 'qlearning') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Tasa aprendizaje α</span><span class="control-value" id="rl-qa-val">${fmtNum(st.alpha, 2)}</span></div>
          <div class="slider-row"><input id="rl-qa" type="range" min="0.05" max="1.0" step="0.05" value="${st.alpha}" aria-label="Alpha Q"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Descuento γ</span><span class="control-value" id="rl-qg-val">${fmtNum(st.gamma, 2)}</span></div>
          <div class="slider-row"><input id="rl-qg" type="range" min="0.2" max="0.99" step="0.05" value="${st.gamma}" aria-label="Gamma Q"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Hielo resbaladizo</span><span class="control-value" id="rl-qs-val">${fmtNum(st.slippery, 2)}</span></div>
          <div class="slider-row"><input id="rl-qs" type="range" min="0" max="0.5" step="0.05" value="${st.slippery}" aria-label="Slippery"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Episodios</span><span class="control-value" id="rl-qe-val">${st.episodes}</span></div>
          <div class="slider-row"><input id="rl-qe" type="range" min="40" max="800" step="20" value="${st.episodes}" aria-label="Episodios"></div>
        </div>
      </div>
    `;
    const Q = data.Q || [];
    const pol1D = data.policy || [];
    const polGrid = [];
    const valGrid = [];
    for (let r = 0; r < 4; r++) {
      const pr = [];
      const vr = [];
      for (let c = 0; c < 4; c++) {
        const idx = r * 4 + c;
        pr.push(pol1D[idx] || '');
        vr.push(Q[idx] ? Math.max(...Q[idx]) : 0);
      }
      polGrid.push(pr);
      valGrid.push(vr);
    }
    chartHTML = `
      <div class="split-2">
        <div class="chart-frame">${renderRoverGridSVG({
          rows: 4,
          cols: 4,
          policy: polGrid,
          values: valGrid,
          hazards: [[1, 1], [1, 3], [2, 3], [3, 0]],
          goals: [[3, 3]],
          start: [0, 0],
        })}</div>
        <div class="chart-frame">${renderLineChartSVG({
          series: [{ name: 'Retorno episodio', values: (data.rewardsHistory || []).slice(-40), color: 'var(--bi)' }],
          yLabel: 'Retorno',
        })}</div>
      </div>
    `;
  } else if (mode === 'reward-hack') {
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Diseño de señal de recompensa</span></div>
        <div class="choice-grid">
          <button type="button" class="choice-btn rl-rh ${st.mode === 'naive' ? 'active' : ''}" data-val="naive">Proxy ingenua (premiar contador de pasos/giros)</button>
          <button type="button" class="choice-btn rl-rh ${st.mode === 'aligned' ? 'active' : ''}" data-val="aligned">Recompensa alineada (área limpiada real − penalizar bucle)</button>
        </div>
      </div>
    `;
    const tr = data.trace || [];
    chartHTML = `<div class="chart-frame">${renderLineChartSVG({
      series: [
        { name: 'Score proxy', values: tr.map(t => t.proxyTotal), color: 'var(--brass)', dashed: true },
        { name: 'Objetivo real', values: tr.map(t => t.trueTotal), color: 'var(--ok)' },
      ],
      yLabel: 'Acumulado',
    })}</div>`;
  } else if (mode === 'collab') {
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Corrección de escala por usuario</span></div>
        <div class="toggle-group">
          <button type="button" class="btn btn-sm ${st.normalizeMean ? 'btn-primary' : 'btn-secondary'}" id="rl-norm">${st.normalizeMean ? 'Restar media de usuario: Sí' : 'Usar notas brutas (sin centrar)'}</button>
        </div>
      </div>
    `;
    const mat = (data.matrix || DEFAULT_MATRIX).map(row => row.map(v => (v === null ? 0 : v)));
    chartHTML = `<div class="chart-frame">${renderHeatmapSVG({
      matrix: mat,
      rowLabels: mat.map((_, i) => `Usu ${i + 1}`),
      colLabels: mat[0].map((_, j) => `Ítem ${j + 1}`),
      title: 'Matriz de valoraciones (0 = sin valorar)',
      min: 0,
      max: 5,
    })}</div>`;
  } else if (mode === 'coldstart') {
    const strats = [
      ['collab', 'Solo colaborativo'],
      ['content', 'Solo por contenido'],
      ['hybrid', 'Híbrido (contenido + colaborativo)'],
    ];
    controlsHTML = `
      <div class="control-group">
        <div class="control-label"><span>Estrategia de recomendación</span></div>
        <div class="choice-grid">
          ${strats.map(([v, lbl]) => `<button type="button" class="choice-btn rl-cs ${st.strategy === v ? 'active' : ''}" data-val="${v}">${escapeHTML(lbl)}</button>`).join('')}
        </div>
      </div>
    `;
    const rows = (data.recommendations || []).map(r => ({
      Ítem: r.id,
      Contenido: fmtNum(r.contentScore, 2),
      Colab: fmtNum(r.collabScore, 2),
      Final: fmtNum(r.score, 2),
    }));
    chartHTML = `<div class="chart-frame">${renderDataTableHTML(rows)}</div>`;
  } else if (mode === 'twostage') {
    controlsHTML = `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Candidatos recuperados (K)</span><span class="control-value" id="rl-rk-val">${st.retrievalK}</span></div>
          <div class="slider-row"><input id="rl-rk" type="range" min="10" max="400" step="10" value="${st.retrievalK}" aria-label="Candidatos K"></div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Impulso de diversidad (MMR)</span><span class="control-value" id="rl-div-val">${fmtNum(st.diversityBoost, 2)}</span></div>
          <div class="slider-row"><input id="rl-div" type="range" min="0" max="1" step="0.05" value="${st.diversityBoost}" aria-label="Diversidad"></div>
        </div>
      </div>
    `;
    chartHTML = `<div class="chart-frame">${renderBarChartSVG({
      items: [
        { label: `Latencia (/${data.budget ?? 50}ms)`, value: data.latencyMs ?? 0, color: (data.latencyMs ?? 0) <= (data.budget ?? 50) ? 'var(--ok)' : 'var(--bad)' },
        { label: 'Recall %', value: (data.recall ?? 0) * 100, color: 'var(--bi)' },
        { label: 'Diversidad %', value: (data.diversity ?? 0) * 100, color: 'var(--ia)', highlight: true },
      ],
    })}</div>`;
  }

  container.innerHTML = `${controlsHTML}${chartHTML}`;

  if (mode === 'bandit') {
    bindSlider(container, 'rl-eps', 'epsilon', onChange, 2);
    bindSlider(container, 'rl-st', 'steps', onChange);
  } else if (mode === 'rover') {
    bindSlider(container, 'rl-gam', 'gamma', onChange, 2);
    bindSlider(container, 'rl-reps', 'epsilon', onChange, 2);
  } else if (mode === 'qlearning') {
    bindSlider(container, 'rl-qa', 'alpha', onChange, 2);
    bindSlider(container, 'rl-qg', 'gamma', onChange, 2);
    bindSlider(container, 'rl-qs', 'slippery', onChange, 2);
    bindSlider(container, 'rl-qe', 'episodes', onChange);
  } else if (mode === 'reward-hack') {
    container.querySelectorAll('.rl-rh').forEach(b => b.addEventListener('click', () => onChange({ mode: b.dataset.val })));
  } else if (mode === 'collab') {
    container.querySelector('#rl-norm')?.addEventListener('click', () => onChange({ normalizeMean: !st.normalizeMean }));
  } else if (mode === 'coldstart') {
    container.querySelectorAll('.rl-cs').forEach(b => b.addEventListener('click', () => onChange({ strategy: b.dataset.val })));
  } else if (mode === 'twostage') {
    bindSlider(container, 'rl-rk', 'retrievalK', onChange);
    bindSlider(container, 'rl-div', 'diversityBoost', onChange, 2);
  }
}

export default {
  id: 'rl-arena',
  label: 'Arena de Autómatas y Gustos',
  getDefaults,
  evaluate,
  render,
};
