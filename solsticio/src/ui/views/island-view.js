import { ISLAND_BY_ID, CREW } from '../../content/islands.js';
import { isMissionCompleted, isMissionUnlocked } from '../../engine/state.js';
import { renderPortraitSVG, renderStars } from '../portraits.js';
import { escapeHTML } from '../charts.js';

export function renderIslandView(container, ctx) {
  const { islandId, missions, state, activeSectorId, onBackMap, onSelectSector, onOpenMission } = ctx;
  const island = ISLAND_BY_ID[islandId];
  if (!island) return;

  const islandMissions = missions.filter(m => m.islandId === islandId);
  const doneTotal = islandMissions.filter(m => isMissionCompleted(state, m.id)).length;
  const pct = islandMissions.length ? Math.round((doneTotal / islandMissions.length) * 100) : 0;
  const selectedSector = activeSectorId && island.sectors.some(s => s.id === activeSectorId)
    ? activeSectorId
    : island.sectors[0].id;
  const captain = CREW[island.captain];

  const sectorCards = island.sectors.map(sec => {
    const secMs = islandMissions.filter(m => m.sectorId === sec.id);
    const secDone = secMs.filter(m => isMissionCompleted(state, m.id)).length;
    const isActive = sec.id === selectedSector;
    return `
      <button class="sector-card ${isActive ? 'active' : ''}" data-sector="${sec.id}" style="--island-accent:${island.color};">
        <div class="sector-top">
          <span class="sector-icon">${escapeHTML(sec.icon)}</span>
          <span class="sector-count">${secDone}/${secMs.length}</span>
        </div>
        <strong>${escapeHTML(sec.name)}</strong>
        <span class="muted">${escapeHTML(sec.desc)}</span>
      </button>
    `;
  }).join('');

  const activeSectorObj = island.sectors.find(s => s.id === selectedSector);
  const sectorMissions = islandMissions.filter(m => m.sectorId === selectedSector);

  const missionCards = sectorMissions.map((m, idx) => {
    const entry = state.completed?.[m.id];
    const done = isMissionCompleted(state, m.id);
    const unlocked = isMissionUnlocked(state, m, sectorMissions, islandMissions);
    const stars = entry?.stars || 0;
    const crew = CREW[m.crew] || captain;
    return `
      <article class="mission-card ${done ? 'done' : ''} ${!unlocked ? 'locked' : ''}"
               data-open-mission="${m.id}"
               data-locked="${unlocked ? '0' : '1'}"
               style="--island-accent:${island.color};">
        <div class="mission-card-top">
          <span class="tag">${String(idx + 1).padStart(2, '0')}</span>
          <span class="mission-diff" title="Complejidad">${'◆'.repeat(m.difficulty || 1)}${'◇'.repeat(Math.max(0, 4 - (m.difficulty || 1)))}</span>
          ${done ? renderStars(stars, 3) : (!unlocked ? '<span class="lock-pill">Bloqueado</span>' : '')}
        </div>
        <h3>${escapeHTML(m.title)}</h3>
        <p class="muted">${escapeHTML(done ? m.codex?.term || m.objective : m.objective)}</p>
        <div class="mission-card-foot">
          <span class="crew-mini">${renderPortraitSVG(crew.id, 24)} ${escapeHTML(crew.name.split(' ')[1] || crew.name)}</span>
          <button class="btn ${done ? 'btn-secondary' : 'btn-primary'} btn-sm"
                  data-open-mission="${m.id}"
                  ${!unlocked ? 'disabled' : ''}>
            ${done ? 'Repasar' : unlocked ? 'Calibrar →' : 'Pendiente'}
          </button>
        </div>
      </article>
    `;
  }).join('');

  container.innerHTML = `
    <div class="view-breadcrumb">
      <button class="btn btn-ghost btn-sm" id="btn-back-map">← Archipiélago</button>
      <span class="muted">${escapeHTML(island.name)} · ${doneTotal}/${islandMissions.length} calibrados (${pct}%)</span>
    </div>

    <section class="island-hero" style="--island-accent:${island.color};">
      <div class="island-hero-info">
        <span class="tag" style="border-color:${island.color};color:${island.color};">${escapeHTML(island.subtitle)}</span>
        <h1>${escapeHTML(island.name)}</h1>
        <p>${escapeHTML(island.description)}</p>
        <div class="progress-bar"><span style="width:${pct}%;background:${island.color};"></span></div>
      </div>
      <div class="island-hero-captain">
        ${renderPortraitSVG(captain.id, 72)}
        <strong>${escapeHTML(captain.name)}</strong>
        <p class="muted">«${escapeHTML(captain.motto)}»</p>
      </div>
    </section>

    <section class="sector-section">
      <h2>Sectores de la isla</h2>
      <div class="sector-grid">${sectorCards}</div>
    </section>

    <section class="missions-section">
      <div class="section-head">
        <div>
          <h2>${escapeHTML(activeSectorObj?.icon || '')} ${escapeHTML(activeSectorObj?.name || '')}</h2>
          <p class="muted">${escapeHTML(activeSectorObj?.desc || '')}</p>
        </div>
        ${!state.explorerMode ? '<span class="muted">Completa un instrumento para desbloquear el siguiente (o activa Modo explorador)</span>' : '<span class="tag">Modo explorador activo</span>'}
      </div>
      <div class="mission-grid">${missionCards}</div>
    </section>
  `;

  container.querySelector('#btn-back-map')?.addEventListener('click', onBackMap);
  container.querySelectorAll('[data-sector]').forEach(btn => {
    btn.addEventListener('click', () => onSelectSector(btn.getAttribute('data-sector')));
  });
  container.querySelectorAll('[data-open-mission]').forEach(el => {
    el.addEventListener('click', (e) => {
      if (el.getAttribute('data-locked') === '1' || el.hasAttribute('disabled')) return;
      e.stopPropagation();
      onOpenMission(el.getAttribute('data-open-mission'));
    });
  });
}
