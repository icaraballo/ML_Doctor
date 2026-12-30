import { ISLANDS, SECTOR_BY_ID, MYTHS_DEBUNKED } from '../../content/islands.js';
import { isMissionCompleted } from '../../engine/state.js';
import { escapeHTML } from '../charts.js';

export function renderCodexView(container, ctx) {
  const { missions, state, onOpenMission, onBackMap } = ctx;
  let activeTab = 'concepts';
  let filterIsland = 'all';
  let query = '';
  let onlyDone = false;

  function draw() {
    const q = query.trim().toLowerCase();
    const filtered = missions.filter(m => {
      if (filterIsland !== 'all' && m.islandId !== filterIsland) return false;
      if (onlyDone && !isMissionCompleted(state, m.id)) return false;
      if (!q) return true;
      const hay = [
        m.id,
        m.title,
        m.codex?.term,
        m.codex?.tagline,
        m.codex?.explanation,
        ...(m.codex?.moreTerms || []),
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });

    const unlockedCount = missions.filter(m => isMissionCompleted(state, m.id)).length;

    container.innerHTML = `
      <div class="view-breadcrumb">
        <button class="btn btn-ghost btn-sm" id="btn-codex-back">← Archipiélago</button>
        <span class="muted">${unlockedCount}/${missions.length} entradas desbloqueadas</span>
      </div>

      <section class="codex-header">
        <h1>Códice de Solsticio</h1>
        <p class="muted">Consulta los 126 conceptos del temario o repasa los 15 mitos frecuentes desmentidos.</p>
        <div class="tab-bar">
          <button class="btn ${activeTab === 'concepts' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-tab="concepts">Conceptos (${missions.length})</button>
          <button class="btn ${activeTab === 'myths' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-tab="myths">Mitos desmentidos (${MYTHS_DEBUNKED.length})</button>
        </div>
      </section>

      ${activeTab === 'concepts' ? `
        <section class="codex-filters">
          <input type="search" id="codex-search" class="text-input" placeholder="Buscar concepto, fórmula o tema..." value="${escapeHTML(query)}">
          <div class="filter-pills">
            <button class="btn ${filterIsland === 'all' ? 'btn-primary' : 'btn-ghost'} btn-sm" data-fi="all">Todo</button>
            ${ISLANDS.map(isl => `<button class="btn ${filterIsland === isl.id ? 'btn-primary' : 'btn-ghost'} btn-sm" data-fi="${isl.id}">${escapeHTML(isl.name)}</button>`).join('')}
            <label class="inline-check"><input type="checkbox" id="codex-only-done" ${onlyDone ? 'checked' : ''}> Solo calibrados</label>
          </div>
        </section>

        <section class="codex-grid">
          ${filtered.length ? filtered.map(m => {
            const done = isMissionCompleted(state, m.id);
            const showFull = done || state.explorerMode;
            const sec = SECTOR_BY_ID[m.sectorId];
            return `
              <article class="codex-card ${done ? 'unlocked' : 'sealed'}">
                <div class="codex-card-top">
                  <span class="tag">${escapeHTML(sec?.name || m.islandId.toUpperCase())}</span>
                  <span class="muted">${done ? 'Calibrado' : showFull ? 'Visible (explorador)' : 'Sellado'}</span>
                </div>
                <h3>${escapeHTML(showFull ? (m.codex?.term || m.title) : m.title)}</h3>
                ${showFull ? `
                  <p class="codex-tagline">${escapeHTML(m.codex?.tagline || '')}</p>
                  <p>${escapeHTML(m.codex?.explanation || '')}</p>
                  ${m.codex?.formulaOrRule ? `<div class="codex-formula"><code>${escapeHTML(m.codex.formulaOrRule)}</code></div>` : ''}
                  <p class="muted"><strong>Regla:</strong> ${escapeHTML(m.codex?.remember || '')}</p>
                ` : `
                  <p class="muted">Calibra el instrumento «${escapeHTML(m.title)}» para desbloquear la ficha técnica.</p>
                `}
                <button class="btn btn-secondary btn-sm" data-go-mission="${m.id}">${done ? 'Volver a probar' : 'Ir al instrumento →'}</button>
              </article>
            `;
          }).join('') : `<div class="empty-state">No hay conceptos que coincidan con «${escapeHTML(query)}».</div>`}
        </section>
      ` : `
        <section class="codex-grid">
          ${MYTHS_DEBUNKED.map(item => `
            <article class="codex-card myth-card">
              <span class="tag">${escapeHTML(item.area)}</span>
              <p class="myth-wrong"><strong>✕ Mito:</strong> ${escapeHTML(item.myth)}</p>
              <p class="myth-right"><strong>✓ Realidad:</strong> ${escapeHTML(item.truth)}</p>
            </article>
          `).join('')}
        </section>
      `}
    `;

    container.querySelector('#btn-codex-back')?.addEventListener('click', onBackMap);
    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => { activeTab = btn.getAttribute('data-tab'); draw(); });
    });
    container.querySelectorAll('[data-fi]').forEach(btn => {
      btn.addEventListener('click', () => { filterIsland = btn.getAttribute('data-fi'); draw(); });
    });
    container.querySelector('#codex-only-done')?.addEventListener('change', (e) => {
      onlyDone = Boolean(e.target.checked);
      draw();
    });
    const searchEl = container.querySelector('#codex-search');
    searchEl?.addEventListener('input', (e) => {
      query = e.target.value;
      const pos = e.target.selectionStart;
      draw();
      const nextInput = container.querySelector('#codex-search');
      if (nextInput) {
        nextInput.focus();
        try { nextInput.setSelectionRange(pos, pos); } catch {}
      }
    });
    container.querySelectorAll('[data-go-mission]').forEach(btn => {
      btn.addEventListener('click', () => onOpenMission(btn.getAttribute('data-go-mission')));
    });
  }

  draw();
}
