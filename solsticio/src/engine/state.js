// Estado persistente del juego en localStorage con manejo seguro de errores

const STORAGE_KEY = 'solsticio_save_v1';

export function freshState() {
  return {
    version: 1,
    completed: {}, // { [missionId]: { stars: 1|2|3, attempts: number, bestScore: number } }
    crises: {},    // { [crisisId]: { solved: boolean, attempts: number, bestBudgetLeft: number } }
    explorerMode: false,
    theme: 'day',
    lastLocation: {
      view: 'map',
      islandId: null,
      sectorId: null,
      missionId: null,
      crisisId: null,
    },
    storageError: null,
  };
}

function normalizeState(raw) {
  const base = freshState();
  if (!raw || typeof raw !== 'object') return base;
  base.completed = raw.completed && typeof raw.completed === 'object' ? { ...raw.completed } : {};
  base.crises = raw.crises && typeof raw.crises === 'object' ? { ...raw.crises } : {};
  base.explorerMode = Boolean(raw.explorerMode);
  base.theme = raw.theme === 'night' ? 'night' : 'day';
  if (raw.lastLocation && typeof raw.lastLocation === 'object') {
    base.lastLocation = {
      view: typeof raw.lastLocation.view === 'string' ? raw.lastLocation.view : 'map',
      islandId: raw.lastLocation.islandId || null,
      sectorId: raw.lastLocation.sectorId || null,
      missionId: raw.lastLocation.missionId || null,
      crisisId: raw.lastLocation.crisisId || null,
    };
  }
  return base;
}

export function loadState() {
  try {
    if (typeof localStorage === 'undefined') return freshState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshState();
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch (err) {
    const st = freshState();
    st.storageError = `No se pudo leer la partida guardada (${err?.message || 'error'}).`;
    return st;
  }
}

export function saveState(state) {
  try {
    if (typeof localStorage === 'undefined') return { ok: false, error: 'localStorage no disponible' };
    const payload = {
      version: 1,
      completed: state.completed || {},
      crises: state.crises || {},
      explorerMode: Boolean(state.explorerMode),
      theme: state.theme === 'night' ? 'night' : 'day',
      lastLocation: state.lastLocation || { view: 'map' },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    state.storageError = null;
    return { ok: true, error: null };
  } catch (err) {
    const msg = `No se pudo guardar en este navegador (${err?.message || 'almacenamiento bloqueado'}).`;
    state.storageError = msg;
    return { ok: false, error: msg };
  }
}

export function recordMissionResult(state, missionId, { passed, score = 0 }) {
  const prev = state.completed[missionId] || { stars: 0, attempts: 0, bestScore: 0, solved: false };
  const attempts = (prev.attempts || 0) + 1;
  const numericScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  if (passed) {
    const stars = attempts === 1 ? 3 : attempts <= 3 ? 2 : 1;
    state.completed[missionId] = {
      solved: true,
      stars: Math.max(prev.stars || 0, stars),
      attempts,
      bestScore: Math.max(prev.bestScore || 0, numericScore || 100),
    };
  } else {
    state.completed[missionId] = {
      solved: Boolean(prev.solved),
      stars: prev.stars || 0,
      attempts,
      bestScore: Math.max(prev.bestScore || 0, numericScore),
    };
  }
  return saveState(state);
}

export function recordCrisisResult(state, crisisId, { solved, budgetLeft = 0 }) {
  const prev = state.crises[crisisId] || { solved: false, attempts: 0, bestBudgetLeft: 0 };
  state.crises[crisisId] = {
    solved: Boolean(prev.solved || solved),
    attempts: (prev.attempts || 0) + 1,
    bestBudgetLeft: solved ? Math.max(prev.bestBudgetLeft || 0, budgetLeft) : prev.bestBudgetLeft || 0,
  };
  return saveState(state);
}

export function isMissionCompleted(state, missionId) {
  const entry = state.completed?.[missionId];
  return Boolean(entry && (entry.solved || entry.stars > 0));
}

export function isMissionUnlocked(state, mission, sectorMissions, islandMissions) {
  if (state.explorerMode) return true;
  if (!sectorMissions || !sectorMissions.length) return true;
  const idxInSector = sectorMissions.findIndex(m => m.id === mission.id);
  if (idxInSector <= 0) return true;
  // Desbloqueo suave: basta haber completado la misión anterior del sector o llevar >=1 en ese sector + haber visto la previa
  const prevMission = sectorMissions[idxInSector - 1];
  if (isMissionCompleted(state, prevMission.id)) return true;
  // Si el usuario tiene al menos el 50% de las previas del sector, también puede avanzar
  const prevCompleted = sectorMissions.slice(0, idxInSector).filter(m => isMissionCompleted(state, m.id)).length;
  if (prevCompleted >= Math.max(1, idxInSector - 1)) return true;
  void islandMissions;
  return false;
}

export function computeStabilityStats(state, allMissions, allCrises) {
  const totalMissions = allMissions.length || 1;
  let completedCount = 0;
  let totalStars = 0;
  const byIsland = {};
  for (const m of allMissions) {
    if (!byIsland[m.islandId]) byIsland[m.islandId] = { done: 0, total: 0, stars: 0 };
    byIsland[m.islandId].total += 1;
    const entry = state.completed?.[m.id];
    if (entry && (entry.solved || entry.stars > 0)) {
      completedCount += 1;
      totalStars += entry.stars || 1;
      byIsland[m.islandId].done += 1;
      byIsland[m.islandId].stars += entry.stars || 1;
    }
  }
  const totalCrises = allCrises.length;
  const crisesDone = allCrises.filter(c => state.crises?.[c.id]?.solved).length;
  const pct = Math.round(((completedCount + crisesDone * 2) / (totalMissions + totalCrises * 2)) * 100);
  return {
    completedCount,
    totalMissions: allMissions.length,
    totalStars,
    maxStars: allMissions.length * 3,
    crisesDone,
    totalCrises,
    stabilityPct: Math.max(0, Math.min(100, pct)),
    byIsland,
  };
}

export function exportStateJSON(state) {
  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    completed: state.completed || {},
    crises: state.crises || {},
    explorerMode: Boolean(state.explorerMode),
    theme: state.theme || 'day',
  }, null, 2);
}

export function importStateJSON(jsonText) {
  const parsed = JSON.parse(jsonText);
  const next = normalizeState(parsed);
  saveState(next);
  return next;
}

export function resetState() {
  const st = freshState();
  saveState(st);
  return st;
}
