import { ALL_MISSIONS, MISSION_BY_ID, ALL_CRISES, CRISIS_BY_ID } from '../content/index.js';
import {
  loadState,
  saveState,
  computeStabilityStats,
  exportStateJSON,
  importStateJSON,
  resetState,
  isMissionCompleted,
} from '../engine/state.js';
import { renderMapView } from './views/map-view.js';
import { renderIslandView } from './views/island-view.js';
import { renderMissionView } from './views/mission-view.js';
import { renderCodexView } from './views/codex-view.js';
import { renderCrisisListView, renderCrisisPlayView } from './views/crisis-view.js';
import { escapeHTML } from './charts.js';

let state = loadState();
let settingsOpen = false;
let toastMsg = null;
let toastTimer = null;

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme === 'night' ? 'night' : 'day');
}

function showToast(msg) {
  toastMsg = msg;
  if (toastTimer) clearTimeout(toastTimer);
  renderToast();
  toastTimer = setTimeout(() => {
    toastMsg = null;
    renderToast();
  }, 3200);
}

function renderToast() {
  const existing = document.querySelector('#toast-banner');
  if (!toastMsg) {
    existing?.remove();
    return;
  }
  const el = existing || document.createElement('div');
  el.id = 'toast-banner';
  el.className = 'toast-banner';
  el.textContent = toastMsg;
  if (!existing) document.body.appendChild(el);
}

function navigate(patch) {
  state.lastLocation = { ...state.lastLocation, ...patch };
  saveState(state);
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function findNextUncompleted() {
  for (const m of ALL_MISSIONS) {
    if (!isMissionCompleted(state, m.id)) return m;
  }
  return ALL_MISSIONS[0];
}

function renderSettingsModal() {
  const old = document.querySelector('#settings-modal');
  if (old) old.remove();
  if (!settingsOpen) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'settings-modal';
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Ajustes de partida">
      <div class="modal-head">
        <h2>Ajustes de la expedición</h2>
        <button class="btn btn-ghost btn-sm" id="btn-close-settings">✕</button>
      </div>
      <div class="modal-body">
        <label class="setting-row">
          <div>
            <strong>Modo explorador</strong>
            <p class="muted">Desbloquea los 126 instrumentos y revela sus fichas del Códice para probar libremente.</p>
          </div>
          <input type="checkbox" id="chk-explorer-modal" ${state.explorerMode ? 'checked' : ''}>
        </label>
        <label class="setting-row">
          <div>
            <strong>Tema visual</strong>
            <p class="muted">Alterna entre carta solar de día y observatorio nocturno.</p>
          </div>
          <button class="btn btn-secondary btn-sm" id="btn-theme-modal">${state.theme === 'night' ? 'Cambiar a Día' : 'Cambiar a Noche'}</button>
        </label>
        <div class="setting-actions">
          <button class="btn btn-secondary btn-sm" id="btn-export-save">Exportar partida (JSON)</button>
          <label class="btn btn-secondary btn-sm file-btn">
            Importar partida
            <input type="file" id="input-import-save" accept="application/json" hidden>
          </label>
          <button class="btn btn-danger btn-sm" id="btn-reset-save">Reiniciar progreso</button>
        </div>
        ${state.storageError ? `<p class="storage-warn">${escapeHTML(state.storageError)}</p>` : ''}
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) { settingsOpen = false; renderSettingsModal(); }
  });
  backdrop.querySelector('#btn-close-settings')?.addEventListener('click', () => {
    settingsOpen = false;
    renderSettingsModal();
  });
  backdrop.querySelector('#chk-explorer-modal')?.addEventListener('change', (e) => {
    state.explorerMode = Boolean(e.target.checked);
    saveState(state);
    showToast(state.explorerMode ? 'Modo explorador activado.' : 'Progresión guiada activada.');
    renderApp();
  });
  backdrop.querySelector('#btn-theme-modal')?.addEventListener('click', () => {
    state.theme = state.theme === 'night' ? 'day' : 'night';
    saveState(state);
    applyTheme();
    renderSettingsModal();
    renderApp();
  });
  backdrop.querySelector('#btn-export-save')?.addEventListener('click', () => {
    const blob = new Blob([exportStateJSON(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'solsticio-partida.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    showToast('Partida exportada.');
  });
  backdrop.querySelector('#input-import-save')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      state = importStateJSON(txt);
      applyTheme();
      settingsOpen = false;
      renderSettingsModal();
      showToast('Partida importada correctamente.');
      renderApp();
    } catch {
      showToast('Archivo de partida no válido.');
    }
  });
  backdrop.querySelector('#btn-reset-save')?.addEventListener('click', () => {
    state = resetState();
    applyTheme();
    settingsOpen = false;
    renderSettingsModal();
    showToast('Progreso reiniciado.');
    navigate({ view: 'map', islandId: null, sectorId: null, missionId: null, crisisId: null });
  });
}

function renderApp() {
  applyTheme();
  const root = document.querySelector('#app');
  if (!root) return;

  const stats = computeStabilityStats(state, ALL_MISSIONS, ALL_CRISES);
  const loc = state.lastLocation || { view: 'map' };
  const currentView = loc.view || 'map';

  root.innerHTML = `
    <header class="topbar">
      <button class="topbar-brand" id="nav-brand" type="button">
        <span class="brand-glyph" aria-hidden="true">☼</span>
        <span class="brand-text">
          <strong>SOLSTICIO</strong>
          <small>Archipiélago de Datos</small>
        </span>
      </button>
      <nav class="topbar-nav" aria-label="Navegación principal">
        <button class="topbar-pill ${currentView === 'map' || currentView === 'island' ? 'active' : ''}" id="nav-map" type="button">Mapa</button>
        <button class="topbar-pill ${currentView === 'crises' || currentView === 'crisis' ? 'active' : ''}" id="nav-crises" type="button">Crisis</button>
        <button class="topbar-pill ${currentView === 'codex' ? 'active' : ''}" id="nav-codex" type="button">Códice</button>
        <button class="topbar-pill" id="nav-stability" type="button" title="Progreso total">${stats.stabilityPct}%</button>
        <button class="topbar-pill ${state.explorerMode ? 'active' : ''}" id="nav-explorer" type="button" title="Desbloquear todo">${state.explorerMode ? 'Libre' : 'Guiado'}</button>
        <button class="topbar-pill" id="nav-theme" type="button" title="Cambiar tema">${state.theme === 'night' ? '☀' : '☾'}</button>
        <button class="topbar-pill" id="nav-settings" type="button" title="Ajustes y guardado">⚙</button>
      </nav>
    </header>
    ${state.storageError ? `<div class="storage-banner">${escapeHTML(state.storageError)}</div>` : ''}
    <main class="main-content" id="view-mount"></main>
    <footer class="app-footer">
      <span>SOLSTICIO · Archipiélago de Datos · 100% local en navegador · Sin servidor</span>
    </footer>
  `;

  root.querySelector('#nav-brand')?.addEventListener('click', () => navigate({ view: 'map', missionId: null, crisisId: null }));
  root.querySelector('#nav-map')?.addEventListener('click', () => navigate({ view: 'map', missionId: null, crisisId: null }));
  root.querySelector('#nav-crises')?.addEventListener('click', () => navigate({ view: 'crises', crisisId: null, missionId: null }));
  root.querySelector('#nav-codex')?.addEventListener('click', () => navigate({ view: 'codex', missionId: null, crisisId: null }));
  root.querySelector('#nav-stability')?.addEventListener('click', () => navigate({ view: 'map' }));
  root.querySelector('#nav-explorer')?.addEventListener('click', () => {
    state.explorerMode = !state.explorerMode;
    saveState(state);
    showToast(state.explorerMode ? 'Modo explorador activado: los 126 instrumentos abiertos.' : 'Modo guiado activado.');
    renderApp();
  });
  root.querySelector('#nav-theme')?.addEventListener('click', () => {
    state.theme = state.theme === 'night' ? 'day' : 'night';
    saveState(state);
    applyTheme();
    renderApp();
  });
  root.querySelector('#nav-settings')?.addEventListener('click', () => {
    settingsOpen = true;
    renderSettingsModal();
  });

  const mount = root.querySelector('#view-mount');
  if (!mount) return;

  if (currentView === 'island' && loc.islandId) {
    renderIslandView(mount, {
      islandId: loc.islandId,
      activeSectorId: loc.sectorId,
      missions: ALL_MISSIONS,
      state,
      onBackMap: () => navigate({ view: 'map', missionId: null, crisisId: null }),
      onSelectSector: (sectorId) => navigate({ view: 'island', islandId: loc.islandId, sectorId }),
      onOpenMission: (missionId) => {
        const m = MISSION_BY_ID[missionId];
        if (m) navigate({ view: 'mission', islandId: m.islandId, sectorId: m.sectorId, missionId });
      },
    });
  } else if (currentView === 'mission' && loc.missionId && MISSION_BY_ID[loc.missionId]) {
    renderMissionView(mount, {
      mission: MISSION_BY_ID[loc.missionId],
      allMissions: ALL_MISSIONS,
      state,
      onBackIsland: (islandId, sectorId) => navigate({ view: 'island', islandId, sectorId, missionId: null }),
      onOpenMission: (missionId) => {
        const m = MISSION_BY_ID[missionId];
        if (m) navigate({ view: 'mission', islandId: m.islandId, sectorId: m.sectorId, missionId });
      },
      onStateUpdated: () => {
        const nextStats = computeStabilityStats(state, ALL_MISSIONS, ALL_CRISES);
        const pill = document.querySelector('#nav-stability');
        if (pill) pill.textContent = `${nextStats.stabilityPct}%`;
      },
    });
  } else if (currentView === 'codex') {
    renderCodexView(mount, {
      missions: ALL_MISSIONS,
      state,
      onBackMap: () => navigate({ view: 'map' }),
      onOpenMission: (missionId) => {
        const m = MISSION_BY_ID[missionId];
        if (m) navigate({ view: 'mission', islandId: m.islandId, sectorId: m.sectorId, missionId });
      },
    });
  } else if (currentView === 'crises') {
    renderCrisisListView(mount, {
      crises: ALL_CRISES,
      state,
      onBackMap: () => navigate({ view: 'map' }),
      onOpenCrisis: (crisisId) => navigate({ view: 'crisis', crisisId }),
    });
  } else if (currentView === 'crisis' && loc.crisisId && CRISIS_BY_ID[loc.crisisId]) {
    renderCrisisPlayView(mount, {
      crisis: CRISIS_BY_ID[loc.crisisId],
      state,
      onBackList: () => navigate({ view: 'crises', crisisId: null }),
      onStateUpdated: () => {
        const nextStats = computeStabilityStats(state, ALL_MISSIONS, ALL_CRISES);
        const pill = document.querySelector('#nav-stability');
        if (pill) pill.textContent = `${nextStats.stabilityPct}%`;
      },
    });
  } else {
    renderMapView(mount, {
      stats,
      state,
      onOpenIsland: (islandId) => navigate({ view: 'island', islandId, sectorId: null, missionId: null }),
      onOpenCrisisList: () => navigate({ view: 'crises', crisisId: null }),
      onOpenCodex: () => navigate({ view: 'codex' }),
      onToggleExplorer: (val) => {
        state.explorerMode = val;
        saveState(state);
        showToast(val ? 'Modo explorador activado.' : 'Progresión guiada activada.');
        renderApp();
      },
      onContinue: () => {
        const m = findNextUncompleted();
        navigate({ view: 'mission', islandId: m.islandId, sectorId: m.sectorId, missionId: m.id });
      },
    });
  }
}

document.addEventListener('DOMContentLoaded', renderApp);
if (document.readyState !== 'loading') renderApp();
