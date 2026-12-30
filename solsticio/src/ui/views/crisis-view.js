import { CREW } from '../../content/islands.js';
import { recordCrisisResult } from '../../engine/state.js';
import { renderPortraitSVG } from '../portraits.js';
import { escapeHTML } from '../charts.js';

export function renderCrisisListView(container, ctx) {
  const { crises, state, onBackMap, onOpenCrisis } = ctx;
  const solvedCount = crises.filter(c => state.crises?.[c.id]?.solved).length;

  container.innerHTML = `
    <div class="view-breadcrumb">
      <button class="btn btn-ghost btn-sm" id="btn-crisis-back">← Archipiélago</button>
      <span class="muted">${solvedCount}/${crises.length} expediciones superadas</span>
    </div>

    <section class="codex-header">
      <h1>Expediciones de Crisis</h1>
      <p class="muted">Emergencias multi-etapa donde se cruzan Power BI, Machine Learning e IA. Cada maniobra fallida consume presupuesto.</p>
    </section>

    <section class="crisis-grid">
      ${crises.map((c, idx) => {
        const solved = Boolean(state.crises?.[c.id]?.solved);
        const crew = CREW[c.crew] || CREW.vera;
        return `
          <article class="crisis-card ${solved ? 'done' : ''}">
            <div class="crisis-card-head">
              <span class="tag">Crisis ${idx + 1} · ${c.phases.length} fases</span>
              ${solved ? '<span class="tag tag-success">Superada</span>' : `<span class="tag">⚡ ${c.budget} maniobras</span>`}
            </div>
            <h3>${escapeHTML(c.title)}</h3>
            <p>${escapeHTML(c.summary)}</p>
            <div class="mission-card-foot">
              <span class="crew-mini">${renderPortraitSVG(crew.id, 28)} ${escapeHTML(crew.name)}</span>
              <button class="btn ${solved ? 'btn-secondary' : 'btn-primary'} btn-sm" data-open-crisis="${c.id}">
                ${solved ? 'Repetir' : 'Atender →'}
              </button>
            </div>
          </article>
        `;
      }).join('')}
    </section>
  `;

  container.querySelector('#btn-crisis-back')?.addEventListener('click', onBackMap);
  container.querySelectorAll('[data-open-crisis]').forEach(btn => {
    btn.addEventListener('click', () => onOpenCrisis(btn.getAttribute('data-open-crisis')));
  });
}

export function renderCrisisPlayView(container, ctx) {
  const { crisis, state, onBackList, onStateUpdated } = ctx;
  const crew = CREW[crisis.crew] || CREW.vera;

  let phaseIdx = 0;
  let budgetLeft = crisis.budget || 5;
  let lastFeedback = null;
  let failedOut = false;
  let won = false;
  let log = [];

  function draw() {
    const phase = crisis.phases[phaseIdx];
    const progressPct = Math.round(((won ? crisis.phases.length : phaseIdx) / crisis.phases.length) * 100);

    container.innerHTML = `
      <div class="view-breadcrumb">
        <button class="btn btn-ghost btn-sm" id="btn-crisis-play-back">← Expediciones de Crisis</button>
        <span class="tag">Presupuesto restante: ⚡ ${budgetLeft}/${crisis.budget}</span>
      </div>

      <article class="mission-layout">
        <header class="mission-header">
          <div class="mission-title-block">
            <div class="mission-tags">
              <span class="tag">Crisis multi-etapa</span>
              <span class="tag">${won ? 'Resuelta' : `Fase ${phaseIdx + 1} de ${crisis.phases.length}`}</span>
            </div>
            <h1>${escapeHTML(crisis.title)}</h1>
            <div class="progress-bar"><span style="width:${progressPct}%;"></span></div>
          </div>
          <div class="crew-alert">
            ${renderPortraitSVG(crew.id, 56)}
            <div>
              <strong>${escapeHTML(crew.name)}</strong>
              <p>${escapeHTML(won ? crisis.resolution : crisis.summary)}</p>
            </div>
          </div>
        </header>

        ${won ? `
          <div class="telemetry-panel pass">
            <div class="telemetry-head">
              <strong>✓ Crisis contenida</strong>
              <span class="tag">Maniobras sobrantes: ${budgetLeft}</span>
            </div>
            <p class="telemetry-feedback">${escapeHTML(crisis.resolution)}</p>
            <div class="action-bar">
              <button class="btn btn-primary" id="btn-crisis-done">Volver a expediciones</button>
              <button class="btn btn-secondary" id="btn-crisis-replay">Jugar otra vez</button>
            </div>
          </div>
        ` : failedOut ? `
          <div class="telemetry-panel fail">
            <div class="telemetry-head">
              <strong>✕ Presupuesto agotado</strong>
              <span class="tag">Fase ${phaseIdx + 1}</span>
            </div>
            <p class="telemetry-feedback">${escapeHTML(lastFeedback?.text || 'Las maniobras erróneas dejaron el sistema fuera de tolerancia. Revisa el diagnóstico y vuelve a intentarlo.')}</p>
            <div class="action-bar">
              <button class="btn btn-primary" id="btn-crisis-replay">Reiniciar expedición</button>
            </div>
          </div>
        ` : `
          <section class="console-shell">
            <h2>${escapeHTML(phase.title)}</h2>
            <p>${escapeHTML(phase.situation)}</p>
            ${phase.evidence ? `<div class="crisis-evidence">${phase.evidence.map(ev => `<div class="metric-chip"><span>${escapeHTML(ev.label)}</span><strong>${escapeHTML(ev.value)}</strong></div>`).join('')}</div>` : ''}
            <div class="choice-grid crisis-options">
              ${phase.options.map((opt, i) => `
                <button class="choice-btn crisis-opt" data-opt="${i}">
                  <strong>${escapeHTML(opt.label)}</strong>
                  ${opt.cost ? `<span class="muted">Coste: ${opt.cost} maniobra(s)</span>` : ''}
                </button>
              `).join('')}
            </div>
          </section>

          ${lastFeedback ? `
            <div class="telemetry-panel ${lastFeedback.ok ? 'pass' : 'fail'}">
              <div class="telemetry-head"><strong>${lastFeedback.ok ? '✓ Maniobra acertada' : '⚠ Consecuencia adversa'}</strong></div>
              <p class="telemetry-feedback">${escapeHTML(lastFeedback.text)}</p>
            </div>
          ` : ''}
        `}

        ${log.length ? `
          <section class="crisis-log">
            <h3>Registro de maniobras</h3>
            <ul>
              ${log.map(item => `<li class="${item.ok ? 'ok' : 'err'}"><strong>${escapeHTML(item.phase)}:</strong> ${escapeHTML(item.label)} — ${escapeHTML(item.outcome)}</li>`).join('')}
            </ul>
          </section>
        ` : ''}
      </article>
    `;

    container.querySelector('#btn-crisis-play-back')?.addEventListener('click', onBackList);
    container.querySelector('#btn-crisis-done')?.addEventListener('click', onBackList);
    container.querySelector('#btn-crisis-replay')?.addEventListener('click', () => {
      phaseIdx = 0;
      budgetLeft = crisis.budget || 5;
      lastFeedback = null;
      failedOut = false;
      won = false;
      log = [];
      draw();
    });

    container.querySelectorAll('[data-opt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const opt = phase.options[Number(btn.getAttribute('data-opt'))];
        if (!opt) return;
        const cost = Number(opt.cost || 1);
        budgetLeft = Math.max(0, budgetLeft - cost);
        log.push({ phase: phase.title, label: opt.label, ok: Boolean(opt.correct), outcome: opt.feedback });
        if (opt.correct) {
          lastFeedback = { ok: true, text: opt.feedback };
          if (phaseIdx + 1 >= crisis.phases.length) {
            won = true;
            recordCrisisResult(state, crisis.id, { solved: true, budgetLeft });
            onStateUpdated();
          } else {
            phaseIdx += 1;
          }
        } else {
          lastFeedback = { ok: false, text: opt.feedback };
          if (budgetLeft <= 0) {
            failedOut = true;
            recordCrisisResult(state, crisis.id, { solved: false, budgetLeft: 0 });
            onStateUpdated();
          }
        }
        draw();
      });
    });
  }

  draw();
}
