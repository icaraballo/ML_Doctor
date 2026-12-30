// Retratos vectoriales de la tripulación, mapa del archipiélago y estrellas de calibración

function safeText(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderPortraitSVG(crewId, size = 56) {
  const s = Math.max(24, Number(size) || 56);
  const id = String(crewId || 'vera').toLowerCase();

  const configs = {
    vera: {
      label: 'Capitana Vera',
      bg: '#D7ECEA',
      ring: '#2A7B7C',
      accent: '#C98A3A',
      coat: '#226566',
      skin: '#EBC2A0',
      hair: '#24353D',
    },
    nilo: {
      label: 'Botanista Nilo',
      bg: '#DCEBD9',
      ring: '#3F7D58',
      accent: '#D9A441',
      coat: '#356B4B',
      skin: '#D9A27C',
      hair: '#4B3224',
    },
    taro: {
      label: 'Maquinista Taro',
      bg: '#F3DFD6',
      ring: '#C75D3A',
      accent: '#2B4C59',
      coat: '#B44F2E',
      skin: '#E3B48F',
      hair: '#1E272E',
    },
    alba: {
      label: 'Cronista Alba',
      bg: '#DCE6F2',
      ring: '#38618C',
      accent: '#D97B43',
      coat: '#2E5176',
      skin: '#F1CBB0',
      hair: '#7A3E2A',
    },
    kael: {
      label: 'Piloto Kael',
      bg: '#E6DDF0',
      ring: '#6C4F82',
      accent: '#3F9A8E',
      coat: '#593F6D',
      skin: '#C99372',
      hair: '#262133',
    },
  };

  const c = configs[id] || configs.vera;

  let accessory = '';
  let hairBack = '';
  let hairFront = '';
  let detail = '';

  if (id === 'vera') {
    // Gorra de capitana naval Solarpunk con emblema de brújula
    hairBack = `<path d="M18 32c0-10 6-16 14-16s14 6 14 16v7c-3-2-6-3-14-3s-11 1-14 3v-7z" fill="${c.hair}"/>`;
    hairFront = `<path d="M19 25c2 4 3 9 2 13M45 25c-2 4-3 9-2 13" stroke="${c.hair}" stroke-width="3" stroke-linecap="round"/>`;
    accessory = `
      <path d="M16 22c3-7 10-10 16-10s13 3 16 10l-2 3H18l-2-3z" fill="#1D4B4D" stroke="#132A2E" stroke-width="1.3"/>
      <path d="M17 24c5-2 25-2 30 0l2 3c-7-2-27-2-34 0l2-3z" fill="#16282D"/>
      <rect x="19" y="21.5" width="26" height="2.4" rx="1" fill="${c.accent}"/>
      <circle cx="32" cy="17.5" r="2.8" fill="${c.accent}" stroke="#FFFDF8" stroke-width="0.8"/>
    `;
    detail = `<path d="M26 48l6 5 6-5" fill="none" stroke="${c.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (id === 'nilo') {
    // Gafas botánicas redondas de latón + brote verde
    hairBack = `<circle cx="22" cy="24" r="6" fill="${c.hair}"/><circle cx="42" cy="24" r="6" fill="${c.hair}"/><circle cx="32" cy="20" r="12" fill="${c.hair}"/>`;
    hairFront = `<path d="M21 24c3-5 19-5 22 0" fill="none" stroke="${c.hair}" stroke-width="4" stroke-linecap="round"/>`;
    accessory = `
      <circle cx="26.5" cy="31" r="4.6" fill="rgba(162, 224, 190, 0.35)" stroke="${c.accent}" stroke-width="1.8"/>
      <circle cx="37.5" cy="31" r="4.6" fill="rgba(162, 224, 190, 0.35)" stroke="${c.accent}" stroke-width="1.8"/>
      <line x1="31.1" y1="31" x2="32.9" y2="31" stroke="${c.accent}" stroke-width="1.8"/>
      <path d="M40 16c4-3 7-1 8 2-3 1-6 0-8-2z" fill="#59B375" stroke="#244B32" stroke-width="1"/>
    `;
    detail = `<path d="M24 48c3 3 13 3 16 0" fill="none" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round"/>`;
  } else if (id === 'taro') {
    // Visor mecánico asimétrico con lente cian brillante
    hairBack = `<path d="M19 29c0-9 5-15 13-15s13 6 13 15" fill="${c.hair}"/>`;
    hairFront = `<path d="M20 24l4-5 4 3 4-4 4 4 5-3 3 5" fill="${c.hair}" stroke="${c.hair}" stroke-width="1.5" stroke-linejoin="round"/>`;
    accessory = `
      <rect x="19" y="27.5" width="26" height="3.2" rx="1.5" fill="#3B4952"/>
      <circle cx="38" cy="30.5" r="5.2" fill="#233742" stroke="#D9A441" stroke-width="1.6"/>
      <circle cx="38" cy="30.5" r="3" fill="#52D9DC"/>
      <circle cx="39" cy="29.5" r="1" fill="#FFFFFF"/>
    `;
    detail = `<rect x="26" y="48" width="12" height="5" rx="2" fill="${c.accent}" stroke="#D9A441" stroke-width="1"/>`;
  } else if (id === 'alba') {
    // Pluma de cronista junto a la oreja + broche brújula
    hairBack = `<path d="M18 33c0-11 6-18 14-18s14 7 14 18v11H18V33z" fill="${c.hair}"/>`;
    hairFront = `<path d="M21 25c4-4 18-4 22 0" fill="none" stroke="${c.hair}" stroke-width="3.5" stroke-linecap="round"/>`;
    accessory = `
      <path d="M44 28l9-12c-2 0-5 2-7 5l-3 6z" fill="#F6E6C2" stroke="${c.accent}" stroke-width="1.1"/>
      <line x1="43.5" y1="29" x2="51" y2="18" stroke="${c.accent}" stroke-width="1.2"/>
    `;
    detail = `
      <circle cx="32" cy="50" r="3.4" fill="#F2C879" stroke="#243547" stroke-width="1"/>
      <path d="M32 47.4v5.2M29.4 50h5.2" stroke="#243547" stroke-width="0.9"/>
    `;
  } else {
    // Kael: casco de piloto aeronáutico con gafas subidas y antena
    hairBack = `<path d="M18 31c0-10 6-17 14-17s14 7 14 17z" fill="#3B2B4B"/>`;
    hairFront = `<path d="M21 26c4-2 18-2 22 0" fill="none" stroke="${c.hair}" stroke-width="2.5"/>`;
    accessory = `
      <path d="M17 31c0-11 6-17 15-17s15 6 15 17v4h-3v-4c0-7-5-11-12-11s-12 4-12 11v4h-3v-4z" fill="#463358" stroke="#1E1528" stroke-width="1.2"/>
      <rect x="21" y="19.5" width="9.5" height="6" rx="2.5" fill="#4AC4B8" stroke="#D9A441" stroke-width="1.4"/>
      <rect x="33.5" y="19.5" width="9.5" height="6" rx="2.5" fill="#4AC4B8" stroke="#D9A441" stroke-width="1.4"/>
      <line x1="30.5" y1="22.5" x2="33.5" y2="22.5" stroke="#D9A441" stroke-width="1.6"/>
      <line x1="17" y1="28" x2="17" y2="17" stroke="#D9A441" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="17" cy="16.5" r="1.6" fill="#52D9DC"/>
    `;
    detail = `<path d="M25 47h14" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round"/>`;
  }

  return `
    <svg viewBox="0 0 64 64" width="${s}" height="${s}" role="img" aria-label="${safeText(c.label)}" style="display:block;flex-shrink:0;">
      <circle cx="32" cy="32" r="30" fill="${c.bg}" stroke="${c.ring}" stroke-width="2.4"/>
      <circle cx="32" cy="32" r="26.5" fill="none" stroke="${c.accent}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.65"/>
      <!-- Hombros y abrigo dentro del círculo -->
      <path d="M13 54c3-7 10-10 19-10s16 3 19 10a28 28 0 0 1-38 0z" fill="${c.coat}"/>
      <rect x="28.5" y="39" width="7" height="7" rx="3" fill="${c.skin}"/>
      ${hairBack}
      <!-- Rostro -->
      <circle cx="32" cy="31" r="11" fill="${c.skin}" stroke="#3A2C22" stroke-width="0.9"/>
      <!-- Ojos y expresión -->
      <circle cx="27.5" cy="31" r="1.45" fill="#1B2A30"/>
      <circle cx="36.5" cy="31" r="1.45" fill="#1B2A30"/>
      <path d="M25.2 27.6c1.4-.9 3.2-.9 4.5 0M34.3 27.6c1.3-.9 3.1-.9 4.5 0" fill="none" stroke="#3A2C22" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M28.5 36c2.2 1.8 4.8 1.8 7 0" fill="none" stroke="#6E3B2B" stroke-width="1.4" stroke-linecap="round"/>
      ${hairFront}
      ${accessory}
      ${detail}
      <!-- Aro exterior limpio -->
      <circle cx="32" cy="32" r="30" fill="none" stroke="${c.ring}" stroke-width="2.4"/>
    </svg>
  `.trim();
}

export function renderArchipelagoMapSVG(stats = {}) {
  const byIsland = stats?.byIsland || {};
  const bi = byIsland.bi || { done: 0, total: 40 };
  const ml = byIsland.ml || { done: 0, total: 42 };
  const ia = byIsland.ia || { done: 0, total: 44 };

  const ringRadius = 64;
  const ringCirc = +(2 * Math.PI * ringRadius).toFixed(2);

  function islandNode({ id, x, y, title, sub, stat, colorVar, landPath, landmark }) {
    const done = Number(stat?.done) || 0;
    const total = Math.max(1, Number(stat?.total) || 1);
    const ratio = Math.max(0, Math.min(1, done / total));
    const dashOffset = +(ringCirc * (1 - ratio)).toFixed(2);
    const pct = Math.round(ratio * 100);

    return `
      <g class="island-node" data-island="${id}" tabindex="0" role="button" aria-label="${safeText(title)}: ${done} de ${total} instrumentos calibrados (${pct}%)">
        <!-- Halo de estabilidad -->
        <circle cx="${x}" cy="${y}" r="${ringRadius}" fill="none" stroke="var(--border)" stroke-width="5" opacity="0.45"/>
        <circle cx="${x}" cy="${y}" r="${ringRadius}" fill="none" stroke="${colorVar}" stroke-width="5.5"
          stroke-dasharray="${ringCirc}" stroke-dashoffset="${dashOffset}"
          stroke-linecap="round" transform="rotate(-90 ${x} ${y})"/>
        <!-- Sombra marítima y masa de tierra -->
        <g transform="translate(${x}, ${y})">
          <path d="${landPath}" fill="var(--sea-grid)" transform="translate(4, 5)"/>
          <path d="${landPath}" fill="var(--land-fill)" stroke="var(--land-stroke)" stroke-width="2"/>
          <path d="${landPath}" fill="none" stroke="${colorVar}" stroke-width="1" opacity="0.4" transform="scale(0.76)"/>
          ${landmark}
          <!-- Baliza de pulso -->
          <circle class="map-beacon-ring" cx="0" cy="-38" r="9" fill="${colorVar}" opacity="0.3"/>
          <circle cx="0" cy="-38" r="4.5" fill="${colorVar}" stroke="var(--surface)" stroke-width="1.5"/>
        </g>
        <!-- Cartela cartográfica -->
        <g transform="translate(${x}, ${y + 84})">
          <rect x="-92" y="-16" width="184" height="44" rx="10" fill="var(--surface)" stroke="${colorVar}" stroke-width="1.6"/>
          <text x="0" y="1" text-anchor="middle" fill="var(--ink)" font-family="Georgia, serif" font-weight="700" font-size="14">${safeText(title)}</text>
          <text x="0" y="18" text-anchor="middle" fill="var(--ink-muted)" font-family="ui-monospace, monospace" font-weight="700" font-size="11.5">${done}/${total} · ${pct}% · ${safeText(sub)}</text>
        </g>
      </g>
    `;
  }

  const biNode = islandNode({
    id: 'bi',
    x: 195,
    y: 255,
    title: 'Puerto Tabular',
    sub: 'Power BI',
    stat: bi,
    colorVar: 'var(--bi)',
    landPath: 'M-48,-12 C-50,-34 -18,-46 12,-42 C42,-38 56,-14 48,12 C40,36 8,44 -20,38 C-42,33 -46,10 -48,-12 Z',
    landmark: `
      <rect x="-24" y="-8" width="22" height="16" rx="2" fill="var(--bi)" opacity="0.85"/>
      <line x1="-24" y1="-2" x2="-2" y2="-2" stroke="var(--surface)" stroke-width="1.3"/>
      <line x1="-13" y1="-8" x2="-13" y2="8" stroke="var(--surface)" stroke-width="1.3"/>
      <path d="M10,12 L14,-20 L20,-20 L24,12 Z" fill="var(--brass)" stroke="var(--ink)" stroke-width="1"/>
      <circle cx="17" cy="-22" r="3.5" fill="#FFE08A"/>
    `,
  });

  const mlNode = islandNode({
    id: 'ml',
    x: 475,
    y: 145,
    title: 'Observatorio de Campo',
    sub: 'ML Clásico',
    stat: ml,
    colorVar: 'var(--ml)',
    landPath: 'M-52,-4 C-44,-36 -10,-46 20,-40 C48,-34 54,-8 44,18 C34,40 -4,44 -30,34 C-50,26 -58,16 -52,-4 Z',
    landmark: `
      <path d="M-24,10 C-24,-10 0,-10 0,10 Z" fill="var(--ml)" opacity="0.88"/>
      <line x1="-12" y1="-5" x2="2" y2="-17" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>
      <rect x="8" y="-12" width="18" height="22" rx="9" fill="var(--ok)" opacity="0.85"/>
      <path d="M17,-10 v18 M11,0 h12" stroke="var(--surface)" stroke-width="1.2"/>
    `,
  });

  const iaNode = islandNode({
    id: 'ia',
    x: 715,
    y: 280,
    title: 'Cúpula Neural',
    sub: 'DL e IA',
    stat: ia,
    colorVar: 'var(--ia)',
    landPath: 'M-46,-18 C-26,-44 16,-44 40,-24 C58,-8 52,24 28,36 C2,48 -36,38 -48,14 C-56,-2 -54,-8 -46,-18 Z',
    landmark: `
      <polygon points="0,-24 22,-8 14,16 -14,16 -22,-8" fill="var(--ia)" opacity="0.86" stroke="var(--surface)" stroke-width="1.2"/>
      <circle cx="0" cy="-2" r="5" fill="var(--bi)"/>
      <line x1="0" y1="-2" x2="-13" y2="-8" stroke="var(--surface)" stroke-width="1.1"/>
      <line x1="0" y1="-2" x2="13" y2="-8" stroke="var(--surface)" stroke-width="1.1"/>
      <line x1="0" y1="-2" x2="0" y2="12" stroke="var(--surface)" stroke-width="1.1"/>
    `,
  });

  return `
    <svg viewBox="0 0 900 480" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Carta aérea del archipiélago de Solsticio">
      <!-- Fondo marino cartográfico -->
      <rect x="0" y="0" width="900" height="480" fill="var(--sea-1)"/>
      <circle cx="460" cy="230" r="340" fill="var(--sea-2)" opacity="0.45"/>

      <!-- Retícula de coordenadas y líneas de rumbo -->
      <g stroke="var(--sea-grid)" stroke-width="1">
        <line x1="0" y1="96" x2="900" y2="96"/>
        <line x1="0" y1="192" x2="900" y2="192"/>
        <line x1="0" y1="288" x2="900" y2="288"/>
        <line x1="0" y1="384" x2="900" y2="384"/>
        <line x1="150" y1="0" x2="150" y2="480"/>
        <line x1="300" y1="0" x2="300" y2="480"/>
        <line x1="450" y1="0" x2="450" y2="480"/>
        <line x1="600" y1="0" x2="600" y2="480"/>
        <line x1="750" y1="0" x2="750" y2="480"/>
        <circle cx="450" cy="240" r="145" fill="none" stroke-dasharray="4 6"/>
        <circle cx="450" cy="240" r="265" fill="none" stroke-dasharray="2 8"/>
      </g>

      <!-- Ondas sutiles y corrientes -->
      <g fill="none" stroke="var(--sea-grid)" stroke-width="1.6" stroke-linecap="round">
        <path d="M58 118 q16 -7 32 0 t32 0"/>
        <path d="M750 86 q18 -7 36 0 t36 0"/>
        <path d="M370 408 q18 -6 36 0 t36 0"/>
        <path d="M620 420 q15 -6 30 0 t30 0"/>
      </g>

      <!-- Rutas aéreas punteadas entre las 3 islas -->
      <g fill="none" stroke="var(--route-stroke)" stroke-width="2" stroke-dasharray="7 6" opacity="0.78">
        <path d="M250,222 Q335,155 415,155"/>
        <path d="M532,165 Q635,195 675,235"/>
        <path d="M262,275 Q465,355 648,300"/>
      </g>

      <!-- Pequeño dirigible solar en ruta -->
      <g transform="translate(345, 168) rotate(-14)">
        <ellipse cx="0" cy="0" rx="14" ry="6" fill="var(--brass)" stroke="var(--ink)" stroke-width="1"/>
        <rect x="-5" y="6" width="10" height="3.5" rx="1" fill="var(--surface)" stroke="var(--ink)" stroke-width="0.9"/>
        <line x1="-10" y1="0" x2="10" y2="0" stroke="var(--surface)" stroke-width="0.9" opacity="0.8"/>
      </g>

      <!-- Rosa de los vientos -->
      <g transform="translate(82, 400)" opacity="0.88">
        <circle cx="0" cy="0" r="34" fill="var(--surface)" fill-opacity="0.55" stroke="var(--land-stroke)" stroke-width="1.2"/>
        <circle cx="0" cy="0" r="24" fill="none" stroke="var(--land-stroke)" stroke-width="0.8" stroke-dasharray="2 2"/>
        <polygon points="0,-30 5,-6 0,-10 -5,-6" fill="var(--ml)"/>
        <polygon points="0,30 5,6 0,10 -5,6" fill="var(--ink-muted)"/>
        <polygon points="30,0 6,5 10,0 6,-5" fill="var(--brass)"/>
        <polygon points="-30,0 -6,5 -10,0 -6,-5" fill="var(--bi)"/>
        <circle cx="0" cy="0" r="3.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1"/>
        <text x="0" y="-38" text-anchor="middle" fill="var(--ink)" font-family="Georgia, serif" font-weight="700" font-size="11">N</text>
        <text x="0" y="47" text-anchor="middle" fill="var(--ink-muted)" font-family="Georgia, serif" font-size="10">S</text>
        <text x="42" y="4" text-anchor="middle" fill="var(--ink-muted)" font-family="Georgia, serif" font-size="10">E</text>
        <text x="-42" y="4" text-anchor="middle" fill="var(--ink-muted)" font-family="Georgia, serif" font-size="10">O</text>
      </g>

      <!-- Islas interactivas -->
      ${biNode}
      ${mlNode}
      ${iaNode}

      <!-- Marco cartográfico interior -->
      <rect x="8" y="8" width="884" height="464" rx="10" fill="none" stroke="var(--border-strong)" stroke-width="1.5" pointer-events="none"/>
    </svg>
  `.trim();
}

export function renderStars(count = 0, max = 3) {
  const safeMax = Math.max(1, Math.min(5, Math.round(Number(max) || 3)));
  const safeCount = Math.max(0, Math.min(safeMax, Math.round(Number(count) || 0)));
  const stars = [];
  for (let i = 0; i < safeMax; i++) {
    const filled = i < safeCount;
    stars.push(`
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <path d="M10 1.8l2.45 4.96 5.47.8-3.96 3.86.93 5.45L10 14.3l-4.89 2.57.93-5.45L2.08 7.56l5.47-.8L10 1.8z"
          fill="${filled ? 'var(--brass)' : 'none'}"
          stroke="${filled ? 'var(--brass)' : 'var(--border-strong)'}"
          stroke-width="1.5"
          stroke-linejoin="round"/>
      </svg>
    `.trim());
  }
  return `<span class="stars" aria-label="${safeCount} de ${safeMax} estrellas">${stars.join('')}</span>`;
}
