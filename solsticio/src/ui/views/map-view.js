import { ISLANDS, CREW } from '../../content/islands.js';
import { renderArchipelagoMapSVG, renderPortraitSVG } from '../portraits.js';
import { escapeHTML } from '../charts.js';

export function renderMapView(container, ctx) {
  const { stats, state, onOpenIsland, onOpenCrisisList, onOpenCodex, onToggleExplorer, onContinue } = ctx;
  const crewList = Object.values(CREW);

  const islandCards = ISLANDS.map(isl => {
    const s = stats.byIsland[isl.id] || { done: 0, total: 0, stars: 0 };
    const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
    const captain = CREW[isl.captain];
    return `
      <article class="island-card" data-open-island="${isl.id}" style="--island-accent:${isl.color};">
        <div class="island-card-head">
          <div>
            <span class="tag" style="border-color:${isl.color};color:${isl.color};">${escapeHTML(isl.badge)}</span>
            <h3>${escapeHTML(isl.name)}</h3>
            <p class="muted">${escapeHTML(isl.subtitle)}</p>
          </div>
          <div class="mini-portrait" title="${escapeHTML(captain.name)}">${renderPortraitSVG(captain.id, 46)}</div>
        </div>
        <p class="island-desc">${escapeHTML(isl.description)}</p>
        <div class="progress-meta">
          <span>${s.done} / ${s.total} calibrados</span>
          <strong>${pct}%</strong>
        </div>
        <div class="progress-bar"><span style="width:${pct}%;background:${isl.color};"></span></div>
        <button class="btn btn-primary btn-sm" data-open-island="${isl.id}">Entrar en la isla →</button>
      </article>
    `;
  }).join('');

  container.innerHTML = `
    <section class="hero-band">
      <div class="hero-copy">
        <p class="eyebrow">Expedición cartográfica · 126 instrumentos reales</p>
        <h1>SOLSTICIO</h1>
        <p class="hero-lead">
          El archipiélago se sostiene con datos, modelos y redes que han empezado a derivar.
          Ajusta cada instrumento, provoca errores para entender por qué ocurren y recupera la estabilidad de las tres islas.
        </p>
        <div class="hero-actions">
          <button class="btn btn-primary" id="btn-continue-expedition">
            ${stats.completedCount > 0 ? 'Continuar calibración →' : 'Iniciar en Puerto Tabular →'}
          </button>
          <button class="btn btn-secondary" id="btn-hero-crises">Expediciones de crisis (${stats.crisesDone}/${stats.totalCrises})</button>
          <button class="btn btn-ghost" id="btn-hero-codex">Códice (${stats.completedCount}/${stats.totalMissions})</button>
        </div>
      </div>
      <div class="stability-meter">
        <div class="stability-head">
          <span>Estabilidad de Solsticio</span>
          <strong>${stats.stabilityPct}%</strong>
        </div>
        <div class="stability-bar"><span style="width:${stats.stabilityPct}%;"></span></div>
        <div class="stability-sub">
          <span>★ ${stats.totalStars}/${stats.maxStars} estrellas</span>
          <span>⚡ ${stats.crisesDone}/${stats.totalCrises} crisis</span>
        </div>
        <label class="explorer-switch">
          <input type="checkbox" id="chk-explorer-map" ${state.explorerMode ? 'checked' : ''}>
          <span>Modo explorador (desbloquear todo)</span>
        </label>
      </div>
    </section>

    <section class="map-frame">
      <div class="map-frame-head">
        <h2>Carta aérea del archipiélago</h2>
        <span class="muted">Pulsa una isla para abrir sus sectores</span>
      </div>
      <div class="map-svg-wrap">
        ${renderArchipelagoMapSVG(stats)}
      </div>
    </section>

    <section class="island-grid">${islandCards}</section>

    <section class="crew-strip">
      <h2>La tripulación</h2>
      <div class="crew-row">
        ${crewList.map(c => `
          <div class="crew-chip">
            ${renderPortraitSVG(c.id, 42)}
            <div>
              <strong>${escapeHTML(c.name)}</strong>
              <span class="muted">${escapeHTML(c.role)}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;

  container.querySelectorAll('[data-open-island], .island-node[data-island]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-open-island') || el.getAttribute('data-island');
      if (id) onOpenIsland(id);
    });
  });

  container.querySelector('#btn-continue-expedition')?.addEventListener('click', onContinue);
  container.querySelector('#btn-hero-crises')?.addEventListener('click', onOpenCrisisList);
  container.querySelector('#btn-hero-codex')?.addEventListener('click', onOpenCodex);
  container.querySelector('#chk-explorer-map')?.addEventListener('change', (e) => {
    onToggleExplorer(Boolean(e.target.checked));
  });
}
