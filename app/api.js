/* La api que reciben las lecciones y los pintores. Ver CONTRATO.md §5. No sabe nada del juego. */
import * as motor from './motor.js';
export const COLOR = { a:'#ee7500', b:'#1f78c8', c:'#8b46c9', d:'#0f8f83', e:'#b8860b', acento:'#e0245e', bien:'#17803f', mal:'#c22718', tinta:'#2b1b3d', suave:'#8d83a0' };
export const quieto = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';
export function color(n, alfa) {
  const h = COLOR[n] || (String(n).startsWith('#') ? n : COLOR.tinta);
  if (alfa === undefined) return h;
  return `rgba(${parseInt(h.slice(1,3),16)},${parseInt(h.slice(3,5),16)},${parseInt(h.slice(5,7),16)},${alfa})`;
}
export const num = (v, d = 1) => v === Infinity ? '∞' : v === -Infinity ? '−∞' : !Number.isFinite(+v) ? '—' : (+v).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }).replace(/^-(0(,0+)?)$/, '$1').replace('-', '−');
export const euros = v => num(Math.round(v), 0) + ' €';
export const pct = (v, d = 0) => num(v * 100, d) + ' %';
/** Que «10 %» o «3 mil €» no se partan a final de línea. */
export const junto = h => typeof h === 'string' ? h.replace(/(\d) (?=(?:mil )?[%€])/g, '$1\u00a0').replace(/\u00a0mil €/g, '\u00a0mil\u00a0€') : h;
export const crea = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = junto(html); return e; };
const pon = (el, x) => (el && el.append(x), x);
let serie = 0;

/** vida: {viva:true}. Cuando el jugador sale, viva=false y las esperas ya no vuelven. */
export function crearApi({ gana = () => {}, falla = () => {}, decir = () => {}, vida = { viva: true, fin: [] } } = {}) {
  vida.fin = vida.fin || [];
  const sigue = f => new Promise(r => f(() => vida.viva && r()));
  const seguro = f => (...a) => { if (vida.viva) return f(...a); };
  const api = {
    gana: seguro(gana), falla: seguro(falla), decir: seguro(decir),
    num, euros, pct, color, quieto, azar: motor.azar, mate: motor,
    espera: ms => sigue(r => setTimeout(r, quieto ? Math.min(ms, 30) : ms)),
    fotograma: () => sigue(r => document.hidden ? setTimeout(r, 16) : requestAnimationFrame(r)),
    alSalir: f => vida.fin.push(f),

    texto(el, html) { const e = pon(el, crea('p', 'x-texto', html)); return { el: e, poner: h => { e.innerHTML = junto(h); } }; },

    deslizador(el, { etiqueta, min, max, paso = 1, valor = min, formato = v => num(v, Number.isInteger(paso) ? 0 : Math.min(4, (String(paso).split('.')[1] || '').length)), cambia = () => {} }) {
      const id = 'c' + ++serie, e = pon(el, crea('div', 'x-fila', `<label for="${id}"><span>${etiqueta}</span><output></output></label><input type="range" id="${id}" min="${min}" max="${max}" step="${paso}">`));
      e.dataset.etiqueta = etiqueta; const i = e.querySelector('input'), o = e.querySelector('output');
      const pinta = () => { o.innerHTML = formato(+i.value); i.setAttribute('aria-valuetext', o.textContent); i.style.setProperty('--p', (max > min ? (i.value - min) / (max - min) * 100 : 0) + '%'); };
      i.value = valor; pinta(); i.addEventListener('input', () => { pinta(); cambia(+i.value); });
      return { el: e, get valor() { return +i.value; }, poner(v) { i.value = v; pinta(); }, activo(b) { i.disabled = !b; } };
    },

    opciones(el, { etiqueta = '', opciones, valor, cambia = () => {} }) {
      const e = pon(el, crea('div', 'x-fila', `${etiqueta ? `<b>${etiqueta}</b>` : ''}<div class="x-chips" role="group"></div>`)); e.dataset.etiqueta = etiqueta;
      const c = e.querySelector('.x-chips'); c.setAttribute('aria-label', e.querySelector('b')?.textContent || 'Opciones'); let v = valor;
      const bs = opciones.map(([k, t]) => { const b = crea('button', '', t); b.type = 'button'; b.dataset.v = k; b.onclick = () => { v = k; marca(); cambia(k); }; c.append(b); return [k, b]; });
      const marca = () => bs.forEach(([k, b]) => b.setAttribute('aria-pressed', k === v)); marca();
      return { el: e, get valor() { return v; }, poner(k) { v = k; marca(); }, activo(b) { bs.forEach(x => { x[1].disabled = !b; }); } };
    },

    interruptor(el, { etiqueta, valor = false, cambia = () => {} }) {
      const b = pon(el, crea('button', 'x-inter', `<span>${etiqueta}</span><i></i>`)); b.type = 'button'; b.setAttribute('role', 'switch'); b.dataset.etiqueta = etiqueta; let v = !!valor;
      const m = () => b.setAttribute('aria-checked', v); m(); b.onclick = () => { v = !v; m(); cambia(v); };
      return { el: b, get valor() { return v; }, poner(x) { v = !!x; m(); }, activo(x) { b.disabled = !x; } };
    },

    boton(el, { texto, pulsa = () => {}, suave = false }) {
      const b = pon(el, crea('button', 'bot' + (suave ? ' suave' : ''), texto)); b.type = 'button'; let ocupado = false, activo = true;
      const m = () => { b.disabled = ocupado || !activo; };
      b.onclick = async () => { ocupado = true; m(); try { await pulsa(); } finally { ocupado = false; m(); } };
      // un pulsa() que no espera nada debe dejar el botón libre al momento
      return { el: b, activo(x) { activo = !!x; m(); }, texto(t) { b.innerHTML = t; } };
    },

    cifras(el, lista) {
      const e = pon(el, crea('dl', 'x-cifras')), m = {};
      lista.forEach((c, i) => { const d = crea('div', '', `<dt>${c.etiqueta}</dt><dd></dd>`); e.append(d); m[c.id ?? i] = d; });
      const poner = (id, valor, estado = '') => { const d = m[id]; if (!d) return; d.dataset.estado = estado || ''; d.querySelector('dd').innerHTML = junto(valor ?? '—'); };
      lista.forEach((c, i) => poner(c.id ?? i, c.valor, c.estado)); return { el: e, poner };
    },

    tabla(el, { columnas, filas, toca, marca }) {
      const e = pon(el, crea('div', 'x-tabla')); let C = columnas, F = filas;
      const pintar = () => {
        const foco = e.contains(document.activeElement) ? document.activeElement.dataset.k : null;
        const n = v => typeof v === 'number' || /^[−-]?[\d.,]+(\s?(%|€|mil\s€))?$/.test(v), N = C.map((_, j) => F.some(f => n(f[j])) && F.every(f => n(f[j]) || f[j] === '' || f[j] === '—'));
        e.innerHTML = `<table><thead><tr>${C.map((c, j) => `<th scope="col" class="${N[j] ? 'n' : ''}">${c}</th>`).join('')}</tr></thead><tbody>${F.map((f, i) => `<tr>${f.map((v, j) => { const k = marca?.(i, j) || ''; return `<td class="${k ? 'm-' + k : ''}${N[j] ? ' n' : ''}">${toca ? `<button type="button" data-k="${i},${j}">${v}</button>` : v}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
        if (foco) e.querySelector(`[data-k="${foco}"]`)?.focus({ preventScroll: true });
      };
      if (toca) { e.classList.add('toca'); e.onclick = ev => { const b = ev.target.closest('button[data-k]'); if (!b) return; const [i, j] = b.dataset.k.split(',').map(Number); toca(i, j); pintar(); }; }
      pintar(); return { el: e, pintar, poner(o) { C = o.columnas || C; F = o.filas || F; pintar(); } };
    },

    ordenar(el, { etiqueta = '', elementos, cambia = () => {} }) {
      const e = pon(el, crea('div', 'x-fila x-orden', `${etiqueta ? `<b>${etiqueta}</b>` : ''}<ol></ol>`)); e.dataset.etiqueta = etiqueta; const L = [...elementos], ol = e.querySelector('ol');
      const pinta = foco => {
        ol.innerHTML = L.map(([k, t], i) => `<li><span>${t}</span><button type="button" data-i="${i}" data-d="-1" aria-label="Subir" ${i ? '' : 'disabled'}></button><button type="button" data-i="${i}" data-d="1" aria-label="Bajar" ${i < L.length - 1 ? '' : 'disabled'}></button></li>`).join('');
        if (foco) (ol.querySelector(`[data-i="${foco[0]}"][data-d="${foco[1]}"]:not(:disabled)`) || ol.querySelector(`[data-i="${foco[0]}"]:not(:disabled)`))?.focus({ preventScroll: true });
      };
      ol.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const i = +b.dataset.i, d = +b.dataset.d; [L[i], L[i + d]] = [L[i + d], L[i]]; pinta([i + d, d]); cambia(L.map(x => x[0])); };
      e._claves = () => L.map(x => x[0]); pinta(); return { el: e, get orden() { return L.map(x => x[0]); }, poner(o) { L.sort((a, b) => o.indexOf(a[0]) - o.indexOf(b[0])); pinta(); cambia(L.map(x => x[0])); } };
    },

    clasificar(el, { etiqueta = '', fichas, cajas, cambia = () => {} }) {
      const e = pon(el, crea('div', 'x-fila x-clas', `${etiqueta ? `<b>${etiqueta}</b>` : ''}<div class="x-suelta"></div><div class="x-cajas"></div>`)); e.dataset.etiqueta = etiqueta;
      const R = {}, M = {}; let sel = null;
      const ficha = ([k, t]) => `<button type="button" class="x-ficha ${M[k] ? 'm-' + M[k] : ''}" data-f="${k}" aria-pressed="${sel === String(k)}">${t}</button>`;
      const pinta = () => {
        const s = fichas.filter(f => R[f[0]] === undefined);
        e.querySelector('.x-suelta').innerHTML = s.length ? s.map(ficha).join('') : '<small>Todo colocado. Toca una ficha para moverla.</small>';
        e.querySelector('.x-cajas').innerHTML = cajas.map(([c, t]) => `<div class="x-caja ${sel !== null ? 'abierta' : ''}" data-c="${c}"><button type="button" class="x-pon" data-c="${c}">${t}</button>${fichas.filter(f => R[f[0]] === c).map(ficha).join('')}</div>`).join('');
      };
      e.onclick = ev => {
        const f = ev.target.closest('[data-f]'), c = ev.target.closest('[data-c]');
        if (f && !(sel !== null && c && f.dataset.f !== sel)) { sel = sel === f.dataset.f ? null : f.dataset.f; pinta(); return; }
        if (c && sel !== null) { const k = fichas.find(x => String(x[0]) === sel)[0]; R[k] = cajas.find(x => String(x[0]) === c.dataset.c)[0]; delete M[k]; sel = null; pinta(); cambia({ ...R }); }
      };
      pinta(); return { el: e, get reparto() { return { ...R }; }, marcar(k, t) { M[k] = t; pinta(); }, poner(o) { Object.assign(R, o); pinta(); cambia({ ...R }); } };
    },

    fichas(el, { etiqueta = '', fichas, varias = false, cambia = () => {} }) {
      const e = pon(el, crea('div', 'x-fila x-fichas', `${etiqueta ? `<b>${etiqueta}</b>` : ''}<div class="x-suelta"></div>`)); e.dataset.etiqueta = etiqueta; let S = []; const M = {}, z = e.querySelector('.x-suelta');
      const pinta = () => { z.innerHTML = fichas.map(([k, t]) => `<button type="button" class="x-ficha ${M[k] ? 'm-' + M[k] : ''}" data-f="${k}" aria-pressed="${S.includes(k)}">${t}</button>`).join(''); };
      z.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const k = fichas.find(x => String(x[0]) === b.dataset.f)[0]; S = varias ? (S.includes(k) ? S.filter(x => x !== k) : [...S, k]) : [k]; pinta(); z.querySelector(`[data-f="${CSS.escape(String(k))}"]`)?.focus({ preventScroll: true }); cambia([...S]); };
      pinta(); return { el: e, get elegidas() { return [...S]; }, marcar(k, t) { M[k] = t; pinta(); }, poner(l) { S = [...l]; pinta(); } };
    },

    grafico(el, { x: [x0, x1], y: [y0, y1], ejeX = '', ejeY = '', alto = 270, titulo = '', marcasX, sinMarcasY = ejeY === null }) {
      const caja = pon(el, crea('div', 'x-graf')), W = Math.max(280, Math.min(640, Math.round(caja.clientWidth || 340))), H = alto, iz = 44, de = 12, ar = 26, ab = 40;
      const X = v => iz + (v - x0) / (x1 - x0 || 1) * (W - iz - de), Y = v => H - ab - (v - y0) / (y1 - y0 || 1) * (H - ar - ab);
      const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('role', 'group'); s.setAttribute('aria-label', (titulo || `${ejeY} según ${ejeX}`).replace(/<[^>]+>/g, '')); caja.append(s);
      const h = (tag, at, padre) => { const n = document.createElementNS(NS, tag); for (const k in at) if (at[k] !== undefined) n.setAttribute(k, at[k]); padre.append(n); return n; };
      const marcas = (a, b, n) => { const br = (b - a) / n, p = 10 ** Math.floor(Math.log10(br || 1)), q = [1, 2, 5, 10].map(k => k * p).find(k => k >= br) || p * 10, r = []; for (let v = Math.ceil(a / q - 1e-9) * q; v <= b + q * 1e-6; v += q) r.push(+v.toFixed(8)); return [r, Math.max(0, -Math.floor(Math.log10(q) + 1e-9))]; };
      const corta = (v, d) => Math.abs(v) >= 1e6 ? num(v / 1e6, 1).replace(',0', '') + ' M' : num(v, d);
      const base = h('g', {}, s); const [mx, dx] = marcas(x0, x1, W < 420 ? 4 : 6), [my, dy] = marcas(y0, y1, 4);
      if (!sinMarcasY) my.forEach(v => { h('path', { d: `M${iz} ${Y(v)}H${W - de}`, class: 'x-reja' }, base); h('text', { x: iz - 6, y: Y(v) + 4, 'text-anchor': 'end' }, base).textContent = corta(v, dy); });
      if (marcasX) { const salto = Math.ceil(marcasX.length / (W < 420 ? 6 : 10)); marcasX.forEach(([v, t], i) => { if (i % salto === 0) h('text', { x: X(v), y: H - ab + 17, 'text-anchor': 'middle' }, base).textContent = t; }); }
      else mx.forEach(v => { h('text', { x: X(v), y: H - ab + 17, 'text-anchor': 'middle' }, base).textContent = corta(v, dx); });
      h('path', { d: `M${iz} ${H - ab}H${W - de}`, class: 'x-eje' }, base);
      h('text', { x: W - de, y: H - 5, 'text-anchor': 'end', class: 'x-nom' }, base).innerHTML = ejeX; h('text', { x: 4, y: 14, class: 'x-nom' }, base).innerHTML = ejeY || '';
      const clip = 'k' + ++serie; h('rect', { x: iz - 8, y: ar - 12, width: W - iz - de + 16, height: H - ar - ab + 20 }, h('clipPath', { id: clip }, s));
      const capa = h('g', { 'clip-path': `url(#${clip})` }, s), rot = h('g', {}, s), asas = h('g', {}, s);
      const aDatos = ev => { const r = s.getBoundingClientRect(), a = (ev.clientX - r.left) / r.width * W, b = (ev.clientY - r.top) / r.height * H; return [Math.max(x0, Math.min(x1, x0 + (a - iz) / (W - iz - de) * (x1 - x0))), Math.max(y0, Math.min(y1, y0 + (H - ab - b) / (H - ar - ab) * (y1 - y0)))]; };
      const F = v => Number.isFinite(v) ? v : 0, P = p => p.filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1])).map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Math.max(-2000, Math.min(4000, Y(q[1]))).toFixed(1)).join('');
      const g = {
        el: caja, X, Y,
        limpiar() { capa.replaceChildren(); rot.replaceChildren(); return g; },
        puntos(ps, { c = 'b', r = 6, toca } = {}) { ps.forEach((p, i) => { const n = h('circle', { cx: X(F(p[0])), cy: Y(F(p[1])), r, fill: color(p[2] || c), class: 'x-pt' + (toca ? ' toca' : '') }, capa); if (toca) { n.setAttribute('tabindex', 0); n.setAttribute('role', 'button'); n.setAttribute('aria-label', `punto ${i + 1}`); const z = h('circle', { cx: X(F(p[0])), cy: Y(F(p[1])), r: Math.max(16, r), fill: 'transparent', class: 'toca', 'data-p': i }, capa); z.onclick = ev => { ev.stopPropagation(); toca(i); }; n.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toca(i); } }; } }); return g; },
        linea(ps, { c = 'tinta', ancho = 2.5, discontinua } = {}) { h('path', { d: P(ps), fill: 'none', stroke: color(c), 'stroke-width': ancho, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': discontinua ? '6 6' : undefined }, capa); return g; },
        area(ps, { c = 'a' } = {}) { if (ps.length) h('path', { d: P([[ps[0][0], Math.max(0, y0)], ...ps, [ps.at(-1)[0], Math.max(0, y0)]]) + 'Z', fill: color(c, .22) }, capa); return g; },
        texto(x, y, t, { c = 'tinta', ancla = 'start' } = {}) { const n = h('text', { x: X(x), y: Y(y), 'text-anchor': { izquierda: 'start', centro: 'middle', derecha: 'end' }[ancla] || ancla, fill: color(c), class: 'x-rot' }, rot); n.innerHTML = t; n.style.fill = color(c === 'suave' ? 'tinta' : c); return g; },
        rect(a, b, c1, d, { c = 'a', relleno = true } = {}) { h('rect', { x: Math.min(X(a), X(c1)), y: Math.min(Y(b), Y(d)), width: Math.abs(X(c1) - X(a)), height: Math.abs(Y(d) - Y(b)), fill: relleno ? color(c, .2) : 'none', stroke: color(c), 'stroke-width': 2 }, capa); return g; },
        arrastrable(x, y, { c = 'acento', r = 11, etiqueta = 'punto', mueve = () => {} } = {}) {
          let px = x, py = y; const gr = h('g', { class: 'x-asa', tabindex: 0, role: 'slider', 'aria-label': etiqueta, 'aria-valuenow': 0 }, asas); gr.dataset.etiqueta = etiqueta; h('circle', { r: 24, fill: color(c, .16) }, gr); h('circle', { r, fill: color(c), stroke: '#fff', 'stroke-width': 3 }, gr);
          const pinta = () => { gr.setAttribute('transform', `translate(${X(px)} ${Y(py)})`); gr.setAttribute('aria-valuetext', `${num(px, 2)}, ${num(py, 2)}`); }; pinta();
          const ir = (a, b) => { px = Math.max(x0, Math.min(x1, a)); py = Math.max(y0, Math.min(y1, b)); pinta(); mueve(px, py); };
          gr.onpointerdown = ev => { gr.setPointerCapture?.(ev.pointerId); gr.dataset.on = 1; ev.preventDefault(); }; gr.onpointermove = ev => { if (gr.dataset.on) ir(...aDatos(ev)); }; gr.onpointerup = gr.onpointercancel = () => { delete gr.dataset.on; }; gr.onclick = ev => ev.stopPropagation();
          gr.onkeydown = ev => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]; if (k) { ev.preventDefault(); ir(px + k[0] * (x1 - x0) / 40, py + k[1] * (y1 - y0) / 40); } };
          gr._ir = ir; return { el: gr, get x() { return px; }, get y() { return py; }, poner(a, b) { px = a; py = b; pinta(); } };
        },
        alTocar(f) { s.classList.add('toca'); s.addEventListener('click', ev => { const [a, b] = aDatos(ev); f(a, b); }); return g; },
      };
      caja._g = { X, Y, W, H, s }; return g;
    },

    barras(el, { datos, max, formato = v => num(v), toca }) {
      const e = pon(el, crea('div', 'x-barras' + (toca ? ' toca' : ''))); let D = datos;
      const pinta = () => {
        const v = D.map(d => +d[1] || 0), neg = Math.max(0, ...v.map(x => -x)), M = max || Math.max(...v.map(Math.abs), 1e-9), tot = neg ? M + Math.min(M, neg) : M, cero = neg ? Math.min(M, neg) / tot * 100 : 0;
        if (e.children.length !== D.length) e.replaceChildren(...D.map((_, i) => { const f = crea(toca ? 'button' : 'div', 'x-b', '<span></span><i><u></u></i><b></b>'); if (toca) { f.type = 'button'; f.onclick = () => toca(i); } return f; }));
        D.forEach((d, i) => { const f = e.children[i], u = f.querySelector('u'), w = Math.min(100, Math.abs(v[i]) / tot * 100); f.children[0].innerHTML = d[0]; u.style.width = w + '%'; u.style.marginLeft = (v[i] < 0 ? Math.max(0, cero - w) : cero) + '%'; u.style.background = color(d[2] || 'b'); f.children[2].innerHTML = formato(d[1]); });
      };
      pinta(); return { el: e, poner(d) { D = d; pinta(); } };
    },

    lienzo(el, { ancho = 400, alto = 300, pinta, toca, titulo = '' }) {
      const c = pon(el, crea('canvas', 'x-lienzo')), d = Math.min(2, devicePixelRatio || 1); c.width = ancho * d; c.height = alto * d; c.style.aspectRatio = `${ancho}/${alto}`; c.setAttribute('role', 'img'); c.setAttribute('aria-label', titulo || 'dibujo');
      const g = c.getContext('2d'), pintar = () => { g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, ancho, alto); pinta(g, ancho, alto); };
      if (toca) { c.classList.add('toca'); c.onclick = ev => { const r = c.getBoundingClientRect(); toca((ev.clientX - r.left) / r.width * ancho, (ev.clientY - r.top) / r.height * alto); }; }
      c._t = [ancho, alto]; pintar(); return { el: c, pintar };
    },

    mapa(el, { x: [x0, x1], y: [y0, y1], f, puntos = [], ejeX, ejeY }) {
      let F = f, P = puntos; const mez = (k, b) => { const n = parseInt(COLOR[b].slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(255 - (255 - v) * k)).join()})`; };
      const l = api.lienzo(el, { titulo: 'lo que contesta el modelo en cada zona', pinta(g, w, h) {
        const q = 8; for (let a = 0; a < w; a += q) for (let b = 0; b < h; b += q) { const p = Math.max(0, Math.min(1, +F([x0 + (a + q / 2) / w * (x1 - x0), y1 - (b + q / 2) / h * (y1 - y0)]) || 0)); g.fillStyle = mez(Math.abs(p - .5) * .9 + .1, p > .5 ? 'a' : 'b'); g.fillRect(a, b, q, q); }
        P.forEach(p => { g.beginPath(); g.arc((p[0] - x0) / (x1 - x0) * w, (y1 - p[1]) / (y1 - y0) * h, 5, 0, 7); g.fillStyle = color(p[2] ? 'a' : 'b'); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }); } });
      if (ejeX || ejeY) api.texto(el, `<small>En horizontal, ${ejeX}. En vertical, ${ejeY}.</small>`);
      return { el: l.el, poner(o) { F = o.f || F; P = o.puntos || P; l.pintar(); } };
    },
  };
  return api;
}

/** Manejador de pruebas: hace lo que haría un jugador. raiz: donde está montada la pieza. estado: {gana:[], falla:[]} */
export function crearPrueba(raiz, estado) {
  const lim = s => String(s).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(), esp = ms => new Promise(r => setTimeout(r, ms));
  const error = m => { throw new Error(m); };
  const donde = (sel, et) => { const l = [...raiz.querySelectorAll(sel)].filter(e => e.dataset.etiqueta !== undefined), b = lim(et); return l.find(e => lim(e.dataset.etiqueta) === b) || l.find(e => lim(e.dataset.etiqueta).includes(b)) || error(`no hay ningún control «${et}». Hay: ${l.map(e => lim(e.dataset.etiqueta)).join(' · ')}`); };
  const clic = b => { if (b.disabled) error(`«${lim(b.textContent)}» está desactivado`); b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return esp(15); };
  const enPunto = (el, x, y) => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y })); return esp(15); };
  const vistos = { gana: 0, falla: 0 };
  const espera_a = async k => { for (let t = 0; t < 20000; t += 20) { if (estado[k].length > vistos[k]) { vistos[k] = estado[k].length; return; } await esp(20); } error(`esperaba api.${k}() y no ha llegado en 20 s. Último: ${JSON.stringify(estado.ultimo || null)}`); };
  return {
    espera: esp, espera_gana: () => espera_a('gana'), espera_falla: () => espera_a('falla'),
    async desliza(et, v) { const i = donde('.x-fila', et).querySelector('input') || error(`«${et}» no es un deslizador`); i.value = v; if (Math.abs(i.value - v) > (+i.step || 1)) error(`«${et}» no admite ${v}`); i.dispatchEvent(new Event('input', { bubbles: true })); await esp(15); },
    async elige(et, v) { const f = donde('.x-fila', et), b = [...f.querySelectorAll('.x-chips button')].find(b => b.dataset.v === String(v)) || error(`«${et}» no tiene la opción ${v}`); await clic(b); },
    async pulsa(t) { const l = [...raiz.querySelectorAll('.bot')], b = l.find(b => lim(b.textContent) === lim(t)) || l.find(b => lim(b.textContent).includes(lim(t))) || error(`no hay botón «${t}». Hay: ${l.map(b => lim(b.textContent)).join(' · ')}`); for (let i = 0; i < 500 && b.disabled; i++) await esp(20); await clic(b); },
    async cambia(et) { await clic(donde('.x-inter', et)); },
    async ordena(o, et = '') { const f = et ? donde('.x-orden', et) : raiz.querySelector('.x-orden') || error('no hay nada que ordenar'); const n = f.querySelectorAll('li').length; const act = () => [...f.querySelectorAll('li')]; if (o.length !== n) error(`ordena: hay ${n} elementos`); 
      const tx = f._claves(); for (let i = 0; i < n; i++) { let p = f._claves().findIndex(k => String(k) === String(o[i])); if (p < 0) error(`ordena: no existe ${o[i]}. Hay ${tx}`); while (p > i) { await clic(act()[p].querySelector('[data-d="-1"]')); p--; } } },
    async clasifica(r) { for (const k in r) { const f = raiz.querySelector(`.x-clas [data-f="${CSS.escape(k)}"]`) || error(`no hay ficha ${k}`); if (f.getAttribute('aria-pressed') !== 'true') await clic(f); await clic(raiz.querySelector(`.x-clas .x-pon[data-c="${CSS.escape(String(r[k]))}"]`) || error(`no hay caja ${r[k]}`)); } },
    async ficha(v) { await clic(raiz.querySelector(`.x-fichas [data-f="${CSS.escape(String(v))}"]`) || error(`no hay ficha ${v}`)); },
    async toca_celda(i, j, n = 0) { await clic(raiz.querySelectorAll('.x-tabla.toca')[n]?.querySelector(`[data-k="${i},${j}"]`) || error(`no hay celda ${i},${j}`)); },
    async toca_punto(i, n = 0) { await clic([...raiz.querySelectorAll('.x-graf')].filter(g => g.querySelector('[data-p]'))[n]?.querySelector(`[data-p="${i}"]`) || error(`no hay punto ${i}`)); },
    async toca_barra(i, n = 0) { await clic(raiz.querySelectorAll('.x-barras.toca')[n]?.children[i] || error(`no hay barra ${i}`)); },
    async toca_grafico(x, y, n = 0) { const c = [...raiz.querySelectorAll('.x-graf')].filter(g => g.querySelector('svg.toca'))[n] || error('ningún gráfico se puede tocar'), { X, Y, W, H, s } = c._g, r = s.getBoundingClientRect(); await enPunto(s, r.left + X(x) / W * r.width, r.top + Y(y) / H * r.height); },
    async arrastra(et, x, y) { donde('.x-asa', et)._ir(x, y); await esp(15); },
    async toca_lienzo(x, y, n = 0) { const c = raiz.querySelectorAll('.x-lienzo.toca')[n] || error('ningún lienzo se puede tocar'), r = c.getBoundingClientRect(); await enPunto(c, r.left + x / c._t[0] * r.width, r.top + y / c._t[1] * r.height); },
  };
}
