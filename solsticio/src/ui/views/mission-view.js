import { ISLAND_BY_ID, SECTOR_BY_ID, CREW } from '../../content/islands.js';
import { getConsole } from '../consoles/index.js';
import { recordMissionResult, isMissionCompleted } from '../../engine/state.js';
import { renderPortraitSVG, renderStars } from '../portraits.js';
import { escapeHTML } from '../charts.js';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj ?? {}));
}

export function renderMissionView(container, ctx) {
  const { mission, allMissions, state, onBackIsland, onOpenMission, onStateUpdated } = ctx;
  const island = ISLAND_BY_ID[mission.islandId];
  const sector = SECTOR_BY_ID[mission.sectorId];
  const crew = CREW[mission.crew] || CREW[island.captain];
  const mod = getConsole(mission.console);

  const sectorMissions = allMissions.filter(m => m.sectorId === mission.sectorId);
  const idx = sectorMissions.findIndex(m => m.id === mission.id);
  const nextMission = idx >= 0 && idx + 1 < sectorMissions.length ? sectorMissions[idx + 1] : null;
  const prevMission = idx > 0 ? sectorMissions[idx - 1] : null;

  let controlState = clone(mod.getDefaults(mission));
  let lastEval = mod.evaluate(mission, controlState);
  let submitted = isMissionCompleted(state, mission.id);
  let lastAttemptPassed = submitted && lastEval.passed;

  function renderFrame() {
    const saved = state.completed?.[mission.id];
    const done = isMissionCompleted(state, mission.id);
    const stars = saved?.stars || 0;
    const attempts = saved?.attempts || 0;

    container.innerHTML = `
      <div class="view-breadcrumb">
        <button class="btn btn-ghost btn-sm" id="btn-back-island">← ${escapeHTML(island.name)} · ${escapeHTML(sector?.name || '')}</button>
        <div class="breadcrumb-nav">
          ${prevMission ? `<button class="btn btn-ghost btn-sm" id="btn-prev-mission">‹ Anterior</button>` : ''}
          ${nextMission ? `<button class="btn btn-ghost btn-sm" id="btn-next-mission">Siguiente ›</button>` : ''}
        </div>
      </div>

      <article class="mission-layout" style="--island-accent:${island.color};">
        <header class="mission-header">
          <div class="mission-title-block">
            <div class="mission-tags">
              <span class="tag" style="border-color:${island.color};color:${island.color};">${escapeHTML(sector?.icon || '')} ${escapeHTML(sector?.name || '')}</span>
              <span class="tag">${escapeHTML(mod.label)}</span>
              ${done ? `<span class="tag tag-success">Calibrado ${renderStars(stars, 3)}</span>` : ''}
            </div>
            <h1>${escapeHTML(mission.title)}</h1>
            <p class="mission-objective"><strong>Objetivo:</strong> ${escapeHTML(mission.objective)}</p>
          </div>
          <div class="crew-alert">
            ${renderPortraitSVG(crew.id, 56)}
            <div>
              <strong>${escapeHTML(crew.name)}</strong>
              <p>${escapeHTML(mission.alert)}</p>
            </div>
          </div>
        </header>

        ${mission.transparentSim ? `
          <div class="transparent-badge">
            <strong>Transparencia de simulación:</strong>
            <span>${escapeHTML(mission.transparentNote || 'Parte de las respuestas de texto, fiabilidades o notas de este escenario están precalibradas en el navegador; las métricas y combinaciones se calculan en vivo.')}</span>
          </div>
        ` : ''}

        <section class="console-shell" id="console-mount"></section>

        <section class="action-bar">
          <button class="btn btn-primary" id="btn-calibrate">Ejecutar calibración</button>
          <button class="btn btn-secondary" id="btn-reset-controls">Restablecer mandos</button>
          <button class="btn btn-ghost" id="btn-toggle-hint">Ver pista</button>
          ${attempts > 0 ? `<span class="muted">Intentos: ${attempts}</span>` : ''}
        </section>

        <div id="hint-box" class="hint-box" hidden>
          <strong>Pista de ${escapeHTML(crew.name)}:</strong> ${escapeHTML(lastEval.hint || 'Observa cómo cambian las métricas al mover los mandos y evita soluciones extremas.')}
        </div>

        <section class="telemetry-panel ${submitted ? (lastAttemptPassed ? 'pass' : 'fail') : ''}" id="telemetry-panel">
          <div class="telemetry-head">
            <strong>${submitted ? (lastAttemptPassed ? '✓ Instrumento calibrado' : '⚠ Desajuste detectado') : 'Telemetría en vivo'}</strong>
            <span class="tag">${Math.round(lastEval.score || 0)}/100</span>
          </div>
          <div class="metrics-strip">
            ${(lastEval.metrics || []).map(mt => `
              <div class="metric-chip ${mt.good === true ? 'good' : mt.good === false ? 'bad' : ''}">
                <span>${escapeHTML(mt.label)}</span>
                <strong>${escapeHTML(String(mt.value))}</strong>
              </div>
            `).join('')}
          </div>
          <p class="telemetry-feedback">${escapeHTML(lastEval.feedback || '')}</p>
        </section>

        <section id="codex-reward-mount"></section>
      </article>
    `;

    const consoleMount = container.querySelector('#console-mount');
    mod.render(consoleMount, mission, controlState, lastEval, (partial) => {
      controlState = { ...controlState, ...partial };
      lastEval = mod.evaluate(mission, controlState);
      lastAttemptPassed = lastEval.passed;
      // Actualizar solo telemetría y re-renderizar consola de forma segura
      updateConsoleAndTelemetry();
    });

    if (done || (submitted && lastAttemptPassed)) {
      renderCodexReward();
    }

    container.querySelector('#btn-back-island')?.addEventListener('click', () => onBackIsland(mission.islandId, mission.sectorId));
    container.querySelector('#btn-prev-mission')?.addEventListener('click', () => prevMission && onOpenMission(prevMission.id));
    container.querySelector('#btn-next-mission')?.addEventListener('click', () => nextMission && onOpenMission(nextMission.id));

    container.querySelector('#btn-reset-controls')?.addEventListener('click', () => {
      controlState = clone(mod.getDefaults(mission));
      lastEval = mod.evaluate(mission, controlState);
      submitted = false;
      lastAttemptPassed = false;
      renderFrame();
    });

    container.querySelector('#btn-toggle-hint')?.addEventListener('click', () => {
      const box = container.querySelector('#hint-box');
      if (box) box.hidden = !box.hidden;
    });

    container.querySelector('#btn-calibrate')?.addEventListener('click', () => {
      lastEval = mod.evaluate(mission, controlState);
      submitted = true;
      lastAttemptPassed = Boolean(lastEval.passed);
      recordMissionResult(state, mission.id, { passed: lastAttemptPassed, score: lastEval.score || 0 });
      onStateUpdated();
      renderFrame();
      if (lastAttemptPassed) {
        container.querySelector('#codex-reward-mount')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  function updateConsoleAndTelemetry() {
    const consoleMount = container.querySelector('#console-mount');
    if (consoleMount) {
      mod.render(consoleMount, mission, controlState, lastEval, (partial) => {
        controlState = { ...controlState, ...partial };
        lastEval = mod.evaluate(mission, controlState);
        lastAttemptPassed = lastEval.passed;
        updateConsoleAndTelemetry();
      });
    }
    const tp = container.querySelector('#telemetry-panel');
    if (tp) {
      tp.className = `telemetry-panel ${submitted ? (lastEval.passed ? 'pass' : 'fail') : ''}`;
      tp.innerHTML = `
        <div class="telemetry-head">
          <strong>${lastEval.passed ? '● Parámetros en rango — pulsa «Ejecutar calibración»' : 'Telemetría en vivo'}</strong>
          <span class="tag">${Math.round(lastEval.score || 0)}/100</span>
        </div>
        <div class="metrics-strip">
          ${(lastEval.metrics || []).map(mt => `
            <div class="metric-chip ${mt.good === true ? 'good' : mt.good === false ? 'bad' : ''}">
              <span>${escapeHTML(mt.label)}</span>
              <strong>${escapeHTML(String(mt.value))}</strong>
            </div>
          `).join('')}
        </div>
        <p class="telemetry-feedback">${escapeHTML(lastEval.feedback || '')}</p>
      `;
    }
    const hintBox = container.querySelector('#hint-box');
    if (hintBox && !hintBox.hidden) {
      hintBox.innerHTML = `<strong>Pista de ${escapeHTML(crew.name)}:</strong> ${escapeHTML(lastEval.hint || '')}`;
    }
  }

  function renderCodexReward() {
    const mount = container.querySelector('#codex-reward-mount');
    if (!mount || !mission.codex) return;
    const c = mission.codex;
    const srcLabel = c.sourceTag === 'A' ? 'Apuntes' : c.sourceTag === 'N' ? 'Teoría ampliada' : 'Apuntes + ampliación';
    mount.innerHTML = `
      <div class="codex-reward">
        <div class="codex-reward-head">
          <span class="tag tag-success">Códice desbloqueado · ${escapeHTML(srcLabel)}</span>
          ${nextMission ? `<button class="btn btn-primary btn-sm" id="btn-reward-next">Siguiente instrumento →</button>` : `<button class="btn btn-primary btn-sm" id="btn-reward-island">Volver al sector</button>`}
        </div>
        <h2>${escapeHTML(c.term)}</h2>
        <p class="codex-tagline">${escapeHTML(c.tagline)}</p>
        <p>${escapeHTML(c.explanation)}</p>
        ${c.formulaOrRule ? `<div class="codex-formula"><code>${escapeHTML(c.formulaOrRule)}</code></div>` : ''}
        <p class="codex-remember"><strong>Regla para recordar:</strong> ${escapeHTML(c.remember)}</p>
        ${Array.isArray(c.moreTerms) && c.moreTerms.length ? `
          <div class="codex-more">
            <span class="muted">Relacionado:</span>
            ${c.moreTerms.map(t => `<span class="tag">${escapeHTML(t)}</span>`).join(' ')}
          </div>
        ` : ''}
      </div>
    `;
    mount.querySelector('#btn-reward-next')?.addEventListener('click', () => nextMission && onOpenMission(nextMission.id));
    mount.querySelector('#btn-reward-island')?.addEventListener('click', () => onBackIsland(mission.islandId, mission.sectorId));
  }

  renderFrame();
}
