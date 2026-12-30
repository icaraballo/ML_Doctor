/* El juego: estado, calle, chapuzas, encargos, periódico, llamadas, maletín y oficina. */
import { crearApi, crea, junto, euros, quieto, num } from './api.js';
import { azar } from './motor.js';
import * as D from './dibujo.js';
import { pintaVista } from './vistas.js';

const CLAVE = 'consultora-v1', HORAS = ['manana', 'tarde', 'noche'], NHORA = ['Por la mañana', 'Por la tarde', 'De noche'];
const CALLES = ['Calle del Mercado', 'Avenida Mayor', 'El Polígono', 'Paseo del Puerto', 'Distrito Alto'];
const FAM = { ml: ['Modelos', 'ml'], ia: ['Redes e IA', 'ia'], bi: ['Datos y paneles', 'bi'] }, fam = id => id.split('-')[0];
const VERA = { nombre: 'Vera', aspecto: { pelo: 'moño', gafas: true } };
const MEJORAS = [['Un rótulo que se vea', 800, 'Se paran cuatro personas en la acera en vez de tres.'], ['Cafetera y otra planta', 2000, 'Los clientes esperan un poco más: 4 intentos por encargo.'], ['Antena en el tejado', 4000, 'Investigar cuesta la mitad.'], ['Una planta para Vera', 8000, 'Las opiniones de Vera salen gratis.']];
let L = [], C = [], LM = {}, CM = {}, G, puedeGuardar = true;
const NUEVA = () => ({ v: 1, dia: 1, hora: 0, caja: 1000, her: {}, cli: {}, ofi: 0, opi: {}, calle: 1, todo: false, son: true, racha: 0, gente: [], hoy: { gana: 0, her: [] }, ayer: null, intro: false, volver: null });
const leer = () => { try { const g = JSON.parse(localStorage.getItem(CLAVE)); return g?.v === 1 ? { ...NUEVA(), ...g } : NUEVA(); } catch { puedeGuardar = false; return NUEVA(); } };
const salva = () => { try { localStorage.setItem(CLAVE, JSON.stringify(G)); } catch { puedeGuardar = false; } };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lista = x => Array.isArray(x) ? x : x ? [x] : [];
const plano = s => String(s).replace(/<[^>]+>/g, '');

/* ---------- Reglas ---------- */
const tengo = id => !!G.her[id], existe = id => !!LM[id];
const reqs = l => (l.requisitos || []).filter(existe), pideC = c => (c.lecciones || []).filter(existe);
const clientesDe = n => C.filter(c => c.nivel === n), ganado = c => (G.cli[c.id]?.e || 0) > 0;
const meta = n => Math.min(3, clientesDe(n).length), abierta = n => { if (G.todo) return true; for (let k = 1; k < n; k++) if (clientesDe(k).filter(ganado).length < meta(k)) return false; return true; };
const ultimaCalle = () => { let n = 1; while (n < 5 && abierta(n + 1) && clientesDe(n + 1).length) n++; return n; };
const estrellasTot = () => Object.values(G.cli).reduce((s, x) => s + (x.e || 0), 0);
const intentos = c => (c.intentos || 3) + (G.ofi >= 2 ? 1 : 0), coste = p => Math.round((p.coste || 0) * (G.ofi >= 3 ? .5 : 1)), cPista = n => G.ofi >= 4 ? 0 : [50, 100, 150][n] ?? 150;
const paga = l => 40 + 20 * l.nivel;
/** Lo que falta por aprender para llegar a una herramienta, en orden. */
function cadena(id, vistos = new Set()) { if (tengo(id) || !existe(id) || vistos.has(id)) return []; vistos.add(id); return [...reqs(LM[id]).flatMap(r => cadena(r, vistos)), id]; }
/** Quién te para hoy en la acera. Primero, lo que hace falta para los clientes de las calles abiertas. */
function rellenaGente() {
  const max = G.ofi >= 1 ? 4 : 3, u = ultimaCalle(), tope = clientesDe(u + 1).length ? u : 5; // sin calles por abrir, sale todo lo que quede
G.gente = G.gente.filter(id => existe(id) && !tengo(id)).slice(0, max);
  const falta = new Set(C.filter(c => c.nivel <= tope && !ganado(c)).sort((a, b) => a.nivel - b.nivel).flatMap(c => pideC(c).flatMap(id => cadena(id))));
  const orden = id => { const k = [...falta].indexOf(id); return (k < 0 ? 1000 : k) + LM[id].nivel * 5; };
  const cand = L.filter(l => !tengo(l.id) && !G.gente.includes(l.id) && reqs(l).every(tengo) && (l.nivel <= tope + 1 || falta.has(l.id))).sort((a, b) => orden(a.id) - orden(b.id));
  while (G.gente.length < max && cand.length) { const f = G.gente.map(fam), i = Math.max(0, cand.findIndex(l => f.filter(x => x === fam(l.id)).length < 2 && !(f.length === 2 && f[0] === f[1] && f[0] === fam(l.id)))); G.gente.push(cand.splice(i, 1)[0].id); }
}
const dinero = v => { G.caja += v; if (v > 0) G.hoy.gana += v; salva(); hud(); };

/* ---------- Sonido ---------- */
let ac; function suena(tipo) {
  if (!G.son) return; try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); const N = { bien: [523, 659, 784, 1047], mal: [294, 247, 196], moneda: [988, 1319], paso: [520], telefono: [880, 698, 880, 698, 880, 698], carta: [392, 523, 659] }[tipo] || [440];
    N.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * (tipo === 'telefono' ? .07 : .09); o.type = tipo === 'mal' ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(tipo === 'mal' ? .035 : .075, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + .2); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .22); }); } catch { /* sin sonido */ }
}

/* ---------- Marco ---------- */
const app = () => $('#app'); let vida = { viva: true, fin: [] };
const nuevaVida = () => { vida.viva = false; vida.fin.forEach(f => { try { f(); } catch { /* da igual */ } }); return vida = { viva: true, fin: [] }; };
function hud() {
  const h = $('#hud'); if (!h) return; const n = estrellasTot();
  h.innerHTML = `<span class="dia"><b>Día ${G.dia}</b><i class="h${G.hora}" role="img" aria-label="${NHORA[Math.min(2, G.hora)]}"><u></u><u></u><u></u></i></span><span class="bolsa"><span role="img" aria-label="Reputación: ${n} estrellas">${D.icoEstrella}<b>${n}</b></span><span id="caja" role="img" aria-label="Caja: ${euros(G.caja)}">${D.moneda}<b>${euros(G.caja)}</b></span></span>`;
}
function marco(html, { nav = '', clase = '', atras = '' } = {}) {
  nuevaVida(); $$('dialog').forEach(d => d.remove());
  app().className = clase; app().innerHTML = `<header class="top">${atras ? `<a class="atras" href="#${atras === true ? 'calle' : atras}">Salir</a>` : ''}<div id="hud"></div></header><main id="m">${junto(html)}</main>${nav ? `<nav class="nav">${[['calle', 'Calle'], ['maletin', 'Maletín'], ['oficina', 'Oficina']].map(([k, t]) => `<a href="#${k}" ${k === nav ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>` : ''}`;
  hud(); scrollTo(0, 0); return $('#m');
}
const globo = (quien, html, { animo = '', lado = 'izq', nombre } = {}) => `<div class="globo ${lado}">${D.retrato(quien, animo)}<div><b>${esc(nombre || quien.nombre)}</b><p>${html}</p></div></div>`;
function ventana(html, cls = '') { const d = crea('dialog', cls, html); document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-cierra]')) d.close(); }); d.showModal(); return d; }
const ir = h => { if (location.hash === '#' + h) ruta(); else location.hash = h; };

/* ---------- Calle ---------- */
function vCalle() {
  if (!abierta(G.calle) || !clientesDe(G.calle).length) G.calle = Math.min(G.calle, ultimaCalle()) || 1;
  rellenaGente(); salva(); const n = G.calle, cs = clientesDe(n).map(c => ({ c, estado: ganado(c) ? 'bien' : G.cli[c.id]?.mal ? 'peor' : '', estrellas: G.cli[c.id]?.e || 0 })), hora = HORAS[Math.min(2, G.hora)];
  const dibujo = D.calle({ clientes: cs, gente: G.gente.map(id => ({ id, persona: LM[id].persona })), hora, oficina: G.ofi, primera: n === 1, sem: n, proporcion: innerWidth / Math.max(330, Math.min(540, innerHeight * .56)) });
  const NC = [1, 2, 3, 4, 5].filter(k => clientesDe(k).length), faltan = meta(n) - cs.filter(x => x.estado === 'bien').length;
  const m = marco(`<div class="escenario ${hora}"><div class="tira" id="tira" tabindex="0" aria-label="${CALLES[n - 1]}">${dibujo.svg}</div><h1 class="placa">${CALLES[n - 1]}</h1></div>
    <div class="cols"><section><h2>Te paran por la calle</h2><ul class="filas">${G.gente.map(id => { const l = LM[id]; return `<li><a href="#${id}">${D.retrato(l.persona)}<span><b>${l.titulo}</b><small>${esc(l.persona.nombre)}, ${esc(l.persona.oficio)}</small></span><em>${euros(paga(l))}</em></a></li>`; }).join('') || '<li class="nada">Hoy no te para nadie. Ya tienes todas las herramientas de estas calles.</li>'}</ul></section>
    <section><h2>Negocios que no levantan cabeza</h2><ul class="filas">${cs.map(({ c, estado, estrellas }) => { const p = pideC(c), t = p.filter(tengo).length; return `<li><a href="#${c.id}">${D.icono(c.edificio)}<span><b>${esc(c.negocio)}</b><small>${estado === 'bien' ? c.titulo : p.length - t ? `Te ${p.length - t === 1 ? 'falta 1 herramienta' : `faltan ${p.length - t} herramientas`} de ${p.length}` : estado === 'peor' ? 'Sigue enfadado. Puedes volver a intentarlo.' : 'Tienes todo lo que hace falta'}</small></span>${estado === 'bien' ? D.estrellas(estrellas) : `<em>${euros(cobro(c))}</em>`}</a></li>`; }).join('')}</ul></section></div>
    ${NC.length > 1 ? `<section class="barrios"><h2>Otras calles</h2><div>${NC.map(k => abierta(k) ? `<button data-calle="${k}" ${k === n ? 'aria-current="true"' : ''}>${CALLES[k - 1]}<small>${clientesDe(k).filter(ganado).length} de ${clientesDe(k).length} en marcha</small></button>` : `<button disabled>${CALLES[k - 1]}<small>${k === ultimaCalle() + 1 ? `Levanta ${Math.max(1, meta(k - 1) - clientesDe(k - 1).filter(ganado).length)} más en ${CALLES[k - 2]}` : 'Todavía no te conocen'}</small></button>`).join('')}</div></section>` : ''}`, { nav: 'calle' });
  const tira = $('#tira'); tira.addEventListener('click', e => { const g = e.target.closest('[data-id]'); if (g) ir(g.dataset.id); });
  $$('[data-calle]', m).forEach(b => b.onclick = () => { G.calle = +b.dataset.calle; salva(); vCalle(); });
  if (!G.intro) intro();
}
function intro() {
  const d = ventana(`<h2>Has abierto una consultora</h2>${globo(VERA, 'Soy Vera, tu socia. Media calle usa programas que predicen, recomiendan o pintan gráficos, y casi todos los usan mal.')}${globo(VERA, 'La gente te parará por la acera con líos pequeños. De cada uno te llevas una <b>herramienta</b>. Con ellas levantamos los negocios que van mal.')}<button class="bot" data-cierra>Salir a la calle</button>`, 'baja');
  d.addEventListener('close', () => { G.intro = true; salva(); });
}

/* ---------- Chapuza ---------- */
function vLeccion(l) {
  const p = l.persona, ya = tengo(l.id), trozos = [globo(p, l.gancho, { nombre: `${p.nombre}, ${p.oficio}` }), ...l.explicacion.map(t => globo(VERA, t, { lado: 'der' }))];
  const m = marco(`<div class="taller"><section class="charla ${fam(l.id)}"><h1>${l.titulo}</h1><div id="gl" aria-live="polite"></div><button class="bot am" id="sig"></button></section><section class="mesa" id="mesa" hidden><p class="reto"><b>${esc(p.nombre)} necesita esto:</b> ${l.reto.texto}</p><div class="exp" id="exp"></div></section></div><div class="pie" id="pie" hidden></div>`, { clase: 'enchapuza', atras: G.volver && CM[G.volver] ? G.volver : true });
  let k = 0, montado = false, hecho = false; const gl = $('#gl'), sig = $('#sig'), pie = $('#pie');
  const dice = (html, tipo = '') => { pie.className = 'pie ' + tipo; pie.innerHTML = `${D.retrato(p, tipo)}<p aria-live="polite">${junto(html)}</p><div>${hecho ? `<button class="bot" id="rec">${ya ? 'Ver la herramienta' : 'Recoger la herramienta'}</button>` : '<button class="bot suave" id="pis">Pista</button>'}</div>`; const r = $('#rec'), q = $('#pis'); if (r) r.onclick = () => carta(l, ya); if (q) q.onclick = () => dice(`<b>Vera:</b> ${l.reto.pista}`); };
  const monta = () => { if (montado) return; montado = true; sig.remove(); $('#mesa').hidden = false; pie.hidden = false; app().classList.add('jugando'); dice('A ver qué puedes hacer. Yo miro.');
    const ev = globalThis.__ev = { gana: [], falla: [] }; // lo lee partida.mjs
    const api = crearApi({ vida, gana: h => { ev.gana.push(h); const pr = !hecho; hecho = true; dice(h, 'bien'); if (pr) suena('bien'); }, falla: h => { ev.falla.push(h); dice(h, 'mal'); suena('mal'); }, decir: (h, t) => dice(h, t || '') });
    l.montar($('#exp'), api); if (innerWidth < 900) $('#mesa').scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }); };
  const pasa = () => { if (k < trozos.length) { const e = crea('div', 'entra', trozos[k++]); gl.append(e); suena('paso'); if (k > 1 && innerWidth < 900) sig.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'end' }); } else return monta(); sig.textContent = k < trozos.length ? 'Sigue' : 'Ponerme con ello'; };
  if (ya) { while (k < trozos.length) gl.append(crea('div', '', trozos[k++])); monta(); } else { pasa(); sig.onclick = pasa; }
}
const CARAS = [['si', 'Sí'], ['medias', 'A medias'], ['no', 'No']];
const opinar = id => `<div class="opi" data-opi="${id}"><b>¿Se ha entendido?</b><div class="x-chips">${CARAS.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${G.opi[id]?.v === v}">${t}</button>`).join('')}</div><textarea id="nota-${id}" rows="2" aria-label="Qué no se ha entendido" placeholder="¿Qué parte te ha costado?" ${G.opi[id] && G.opi[id].v !== 'si' ? '' : 'hidden'}>${esc(G.opi[id]?.n || '')}</textarea></div>`;
function conOpinar(raiz) { $$('[data-opi]', raiz).forEach(o => { const id = o.dataset.opi, t = $('textarea', o); $$('button', o).forEach(b => b.onclick = () => { G.opi[id] = { ...G.opi[id], v: b.dataset.v }; salva(); $$('button', o).forEach(x => x.setAttribute('aria-pressed', x === b)); t.hidden = b.dataset.v === 'si'; }); t.oninput = () => { G.opi[id] = { ...G.opi[id], n: t.value }; salva(); }; }); }
const cartaHtml = l => `<article class="carta ${fam(l.id)}"><small>${FAM[fam(l.id)][0]}</small><h2>${l.nombre.es}</h2><i lang="en">${l.nombre.en}</i><p class="frase">${l.resumen}</p></article><p>${l.nombre.texto}</p>${l.formula ? `<p class="formula">${l.formula}</p>` : ''}${l.mas ? `<details><summary>Un poco más</summary><p>${l.mas}</p></details>` : ''}`;
function carta(l, ya) {
  suena('carta'); const d = ventana(`<div class="nuevacarta">${cartaHtml(l)}</div>${opinar(l.id)}<button class="bot" data-cierra>${ya ? 'Cerrar' : `Guardar y cobrar ${euros(paga(l))}`}</button>`, 'gira'); conOpinar(d);
  d.addEventListener('close', () => { if (ya) return ir(G.volver && CM[G.volver] ? G.volver : 'maletin'); if (tengo(l.id)) return;
    G.her[l.id] = { d: G.dia, r: G.dia + 1, k: 0 }; G.gente = G.gente.filter(x => x !== l.id); G.hoy.her.push(l.id); suena('moneda'); dinero(paga(l)); G.hora++; salva();
    if (G.hora >= 3) return finDia({ tipo: 'chapuzas' }); sigue(); });
}
const sigue = () => { const v = G.volver; if (v && CM[v] && !ganado(CM[v])) return ir(v); G.volver = null; salva(); ir('calle'); };

/* ---------- Encargo ---------- */
const cobro = c => G.cli[c.id]?.mal ? Math.round(c.pago / 20) * 10 : c.pago;
const abiertos = {}; // encargos a medias, en memoria
function vCliente(c) { const E = abiertos[c.id]; if (E && !E.fin) return trabajo(c, E); llegada(c); }
function llegada(c) {
  const p = pideC(c), faltan = p.filter(id => !tengo(id)), camino = [...new Set(faltan.flatMap(id => cadena(id)))], g = ganado(c), est = g ? 'bien' : G.cli[c.id]?.mal ? 'peor' : '';
  const m = marco(`<div class="escena">${D.escena(c, est, HORAS[Math.min(2, G.hora)])}<div class="visita">${D.cuerpo(c.persona, g ? 'bien' : 'mal')}</div></div>
    <div class="hoja"><section><h1>${esc(c.negocio)}</h1><div class="dichos">${lista(c.gancho).map(t => `<p>${t}</p>`).join('')}<small>${esc(c.persona.nombre)}, ${esc(c.persona.cargo || c.persona.oficio || '')}</small></div><p>${c.problema}</p></section>
    <section class="trato"><h2>${g ? 'Ya lo levantaste' : 'El trato'}</h2><p><b>${c.objetivo}</b></p><p class="linea">${D.moneda}<b>${g ? 'Ya cobrado' : euros(cobro(c))}</b><span class="vidas" role="img" aria-label="${intentos(c)} intentos">${Array.from({ length: intentos(c) }, () => D.corazon(true)).join('')}</span></p>
    <h3>Lo que te hará falta</h3><ul class="huecos">${p.map(id => tengo(id) ? `<li><button data-carta="${id}" class="mini ${fam(id)}">${LM[id].nombre.es}</button></li>` : `<li><span class="mini hueco">${LM[id].titulo}</span></li>`).join('')}</ul>
    ${faltan.length ? `<p>${camino.length === 1 ? 'Te falta una herramienta.' : `Te faltan herramientas: son ${camino.length} chapuzas.`} Hay gente en la calle que te la puede enseñar.</p><button class="bot" id="falta">Ir con ${esc(LM[camino[0]].persona.nombre)}, ${esc(LM[camino[0]].persona.oficio)}</button><button class="bot suave" id="coge">Entrar sin ${faltan.length === 1 ? 'ella' : 'ellas'}</button>` : `<button class="bot" id="coge">${g ? 'Repetirlo con otros datos' : 'Coger el encargo'}</button>`}</section></div>`, { atras: true, clase: 'encliente' });
  cartas(m); if ($('#falta')) $('#falta').onclick = () => { G.volver = c.id; salva(); ir(camino[0]); };
  $('#coge').onclick = () => { const s = c.semillas || [1, 2, 3], v = G.cli[c.id]?.v || 0, sem = s[v % s.length], dat = c.crear(sem); const base = c.inicial?.(dat) || Object.fromEntries(c.decisiones.map(d => [d.id, d.inicial ?? d.opciones[0].v]));
    abiertos[c.id] = { D: dat, base, cfg: { ...base }, vistas: {}, pista: 0, n: 0, hist: [], gratis: g }; G.cli[c.id] = { ...G.cli[c.id], v: v + 1 }; G.volver = null; salva(); suena('paso'); trabajo(c, abiertos[c.id]); };
}
const cartas = r => $$('[data-carta]', r).forEach(b => b.onclick = () => ventana(cartaHtml(LM[b.dataset.carta]) + '<button class="bot suave" data-cierra>Cerrar</button>'));
const visibles = (c, cfg) => { const r = {}; for (const d of c.decisiones) if (!d.si || d.si(r)) r[d.id] = cfg[d.id] ?? d.inicial ?? d.opciones[0].v; return r; };
function trabajo(c, E) {
  const q = intentos(c) - E.n, m = marco(`<div class="banda"><div class="quien">${D.retrato(c.persona, E.n ? 'mal' : '')}<div><h1>${c.titulo}</h1><p>${c.objetivo}</p></div></div><span class="vidas" role="img" aria-label="Te quedan ${q} intentos">${Array.from({ length: intentos(c) }, (_, i) => D.corazon(i < q)).join('')}</span></div>
    <div class="obra"><section class="mirar"><h2>Echa un vistazo</h2><div id="muestra"></div><div class="pruebas">${c.pruebas.map(p => `<div class="prueba" data-p="${p.id}"><button><span>${p.titulo}</span><em>${E.gratis || !coste(p) ? 'Gratis' : euros(coste(p))}</em></button><div class="exp"></div></div>`).join('')}</div></section>
    <section class="cambiar"><h2>Qué cambias</h2><p><small>Está marcado lo que hay puesto ahora mismo, que no funciona.</small></p><div id="dec"></div><div class="mano">${pideC(c).filter(tengo).map(id => `<button data-carta="${id}" class="mini ${fam(id)}">${LM[id].nombre.es}</button>`).join('')}</div>${lista(c.pistas).length ? '<button class="bot suave" id="vera"></button><div id="opv"></div>' : ''}
    <button class="bot" id="marcha">Ponerlo en marcha</button></section></div>`, { atras: true, clase: 'encliente' });
  const api = crearApi({ vida }); cartas(m); const mu = c.muestra?.(E.D); if (mu) pintaVista($('#muestra'), { tipo: 'tabla', titulo: mu.titulo || 'Los datos que te pasan', ...mu }, api);
  const abre = (p, z) => { const r = E.vistas[p.id] = E.vistas[p.id] || p.hacer(E.D); const caja = $('.exp', z); caja.innerHTML = ''; caja.append(crea('p', '', r.texto)); z.classList.add('vista-ya'); (r.vistas || []).forEach(v => pintaVista(caja, v, api)); };
  $$('.prueba', m).forEach(z => { const p = c.pruebas.find(x => x.id === z.dataset.p), b = $('button', z); if (E.vistas[p.id]) { abre(p, z); $('em', b).textContent = 'Visto'; }
    b.onclick = () => { if (E.vistas[p.id]) { z.classList.toggle('vista-ya'); return; } const k = E.gratis ? 0 : coste(p); if (k > G.caja) { $('em', b).textContent = 'No te llega'; return; } if (k) dinero(-k); suena('paso'); abre(p, z); $('em', b).textContent = 'Visto'; }; });
  const pintaDec = () => { const vis = visibles(c, E.cfg); $('#dec').innerHTML = c.decisiones.filter(d => d.id in vis).map(d => `<fieldset data-d="${d.id}"><legend>${d.titulo}</legend><div class="${d.opciones.some(o => o.ayuda) || d.opciones.some(o => plano(o.t).length > 22) ? 'ops' : 'x-chips'}">${d.opciones.map((o, i) => `<button type="button" data-i="${i}" aria-pressed="${o.v === vis[d.id]}">${o.t}${o.ayuda ? `<small>${o.ayuda}</small>` : ''}</button>`).join('')}</div></fieldset>`).join(''); };
  $('#dec').onclick = e => { const b = e.target.closest('button'); if (!b) return; const id = b.closest('fieldset').dataset.d; E.cfg[id] = c.decisiones.find(d => d.id === id).opciones[+b.dataset.i].v; pintaDec(); $(`[data-d="${id}"] [data-i="${b.dataset.i}"]`)?.focus({ preventScroll: true }); }; pintaDec();
  const P = lista(c.pistas), vera = $('#vera'); if (vera) { const pv = () => { $('#opv').innerHTML = P.slice(0, E.pista).map(t => globo(VERA, t, { lado: 'der' })).join(''); const k = E.gratis ? 0 : cPista(E.pista); vera.hidden = E.pista >= P.length; vera.disabled = k > G.caja; vera.textContent = `Preguntar a Vera${k ? ` (${euros(k)})` : ''}`; }; pv(); vera.onclick = () => { const k = E.gratis ? 0 : cPista(E.pista); if (k) dinero(-k); E.pista++; suena('paso'); pv(); }; }
  $('#marcha').onclick = async e => { e.target.disabled = true; e.target.textContent = 'En marcha…'; await api.espera(60); const cfg = visibles(c, E.cfg), r = await c.probar(E.D, cfg); E.n++; E.hist.push(cfg); resultado(c, E, r); };
}
async function resultado(c, E, r) {
  const q = intentos(c) - E.n, fin = r.ok || q <= 0, est = r.ok ? 'bien' : fin ? 'peor' : '', n = E.n === 1 ? 3 : E.n === 2 ? 2 : 1; if (fin) E.fin = true;
  let texto = ''; if (fin && !E.gratis) { // se apunta ya, por si cierra la página antes de tocar el botón
    if (r.ok) { const p = cobro(c); G.cli[c.id] = { ...G.cli[c.id], e: n, mal: false }; G.caja += p; G.hoy.gana += p; texto = `Guardar los ${euros(p)} y cerrar el día`; } else { G.cli[c.id] = { ...G.cli[c.id], mal: true }; texto = 'Volver a la calle'; } salva(); } else if (r.ok) { G.cli[c.id].e = Math.max(G.cli[c.id].e || 0, n); salva(); }
  const dichos = lista(r.cliente), viejo = G.cli[c.id]?.mal && !fin ? 'peor' : '';
  const m = marco(`<div class="escena"><div id="esc">${D.escena(c, viejo, 'tarde')}</div><div class="visita" id="vis">${D.cuerpo(c.persona)}</div><p class="luego" id="luego">Una semana después…</p></div>
    <div class="hoja" id="hoja" hidden><section><h1>${r.ok ? 'Funciona' : fin ? 'Se ha hartado de esperar' : 'Sigue sin ir bien'}</h1>${r.ok ? `<div class="premio">${D.estrellas(n)}</div>` : `<span class="vidas" role="img" aria-label="Te quedan ${Math.max(0, q)} intentos">${Array.from({ length: intentos(c) }, (_, i) => D.corazon(i < q)).join('')}</span>`}
    <div class="dichos">${dichos.slice(0, 1).map(t => `<p>${t}</p>`).join('')}</div>${dichos.slice(1).concat(lista(r.consecuencia)).map(t => `<p>${t}</p>`).join('')}
    <dl class="x-cifras">${r.medidas.map(x => `<div data-estado="${x.ok ? 'bien' : 'mal'}"><dt>${x.t}</dt><dd>${x.valor}</dd><dt>Pide: ${x.meta}</dt></div>`).join('')}</dl>${r.ok && c.fin ? globo(VERA, c.fin, { lado: 'der' }) : ''}</section>
    <section><h2>${r.ok ? 'Por qué ha salido' : 'Qué ha pasado'}</h2><ul class="porque">${r.porque.map(x => `<li class="${x.tono}">${x.texto}${x.leccion && LM[x.leccion] ? ` <button data-rep="${x.leccion}">${tengo(x.leccion) ? 'Mirar' : 'Conseguir'}: ${tengo(x.leccion) ? LM[x.leccion].nombre.es : LM[x.leccion].titulo}</button>` : ''}</li>`).join('')}</ul>
    ${fin ? (r.ok ? opinar(c.id) : '') + `<button class="bot" id="sale">${texto || 'Volver a la calle'}</button>` : `<button class="bot" id="otra">Cambiar algo y probar otra vez</button>`}<div class="exp" id="vs"></div></section></div>`, { clase: 'encliente' });
  const api = crearApi({ vida }); await api.espera(1100); $('#esc').innerHTML = D.escena(c, est || (r.ok ? 'bien' : ''), 'manana'); $('#vis').innerHTML = D.cuerpo(c.persona, r.ok ? 'bien' : 'mal'); $('#esc').className = r.ok ? 'pop' : 'tiembla'; $('#luego').remove(); $('#hoja').hidden = false; suena(r.ok ? 'bien' : 'mal'); if (r.ok && !E.gratis) { suena('moneda'); hud(); $('#caja')?.classList.add('sube'); }
  (r.vistas || []).forEach(v => pintaVista($('#vs'), v, api)); conOpinar(m);
  $$('[data-rep]', m).forEach(b => b.onclick = () => { const id = b.dataset.rep; if (tengo(id)) return ventana(cartaHtml(LM[id]) + '<button class="bot suave" data-cierra>Cerrar</button>'); G.volver = c.id; salva(); ir(cadena(id)[0]); });
  if ($('#otra')) $('#otra').onclick = () => trabajo(c, E); if ($('#sale')) $('#sale').onclick = () => { delete abiertos[c.id]; if (E.gratis) return ir('calle'); finDia({ tipo: 'encargo', id: c.id, ok: r.ok }); };
}

/* ---------- Periódico y teléfono ---------- */
function finDia(que) { const antes = G.abiertas || 1; G.ayer = { ...que, dia: G.dia, gana: G.hoy.gana, her: G.hoy.her }; G.dia++; G.hora = 0; G.hoy = { gana: 0, her: [] }; const u = G.todo ? antes : ultimaCalle(); if (u > antes) { G.ayer.nueva = u; G.calle = u; } G.abiertas = Math.max(u, antes); salva(); ir('periodico'); }
function vPeriodico() {
  const a = G.ayer; if (!a) return ir('calle'); const c = CM[a.id], hs = a.her.filter(existe).map(id => LM[id]);
  const tit = c ? c.titulares?.[a.ok ? 'bien' : 'mal'] || (a.ok ? `${c.negocio} levanta cabeza` : `${c.negocio} sigue igual`) : hs[0] ? `${hs[0].persona.nombre} ya duerme tranquilo` : 'Un día sin noticias';
  const T = c ? tit : hs.length ? `La consultora de la esquina arregla ${hs.length === 1 ? 'un lío' : hs.length + ' líos'} en un día` : tit;
  const otros = C.filter(x => x.nivel <= ultimaCalle() && !ganado(x) && x.id !== a.id), o = otros[G.dia % (otros.length || 1)];
  const m = marco(`<article class="diario"><header><h2>El Vecino</h2><p>Día ${a.dia}. Edición de la mañana</p></header><h1>${T}</h1><div class="foto">${c ? D.escena(c, a.ok ? 'bien' : 'peor') : `<div class="grupo">${hs.slice(0, 3).map(l => D.cuerpo(l.persona, 'bien')).join('')}</div>`}</div>
    <div class="col">${c ? `<p>${a.ok ? `${esc(c.persona.nombre)} no da crédito. ${c.fin || ''}` : `«No entiendo qué ha fallado», dice ${esc(c.persona.nombre)}. La consultora podrá volver a intentarlo, pero cobrará la mitad.`}</p>` : `<p>${hs.map(l => `${esc(l.persona.nombre)}, ${esc(l.persona.oficio)}, se lo resume así a sus vecinos: «${plano(l.resumen)}»`).join('</p><p>')}</p>`}${a.nueva ? `<p class="aviso"><b>Ya te conocen en ${CALLES[a.nueva - 1]}.</b> Hay negocios nuevos esperando.</p>` : ''}${o ? `<p><b>Mientras tanto, en ${esc(o.negocio)}:</b> «${plano(lista(o.gancho)[0])}»</p>` : ''}</div>
    <footer>Ayer ingresaste <b>${euros(a.gana)}</b>${hs.length ? ` y ganaste ${hs.length === 1 ? '1 herramienta' : hs.length + ' herramientas'}` : ''}.</footer></article><button class="bot" id="ya">Empezar el día ${G.dia}</button>`, { clase: 'enpapel' });
  $('#ya').onclick = () => eligeLlamada() ? ir('llamada') : sigue();
}
function eligeLlamada() { const m = Object.keys(G.her).filter(id => LM[id]?.llamadas?.length); if (m.length < 4) return null; const l = m.filter(id => G.her[id].r <= G.dia).sort((a, b) => G.her[a].r - G.her[b].r || G.her[a].k - G.her[b].k); return l[0] || null; }
function vLlamada() {
  const id = eligeLlamada(); if (!id) return sigue(); const l = LM[id], h = G.her[id], u = azar(G.dia * 31 + id.length), q = l.llamadas[h.k % l.llamadas.length], quien = { nombre: ['Carmen', 'Hugo', 'Aitana', 'Ramón', 'Lucía', 'Óscar', 'Marta', 'Pablo'][Math.floor(u() * 8)] };
  const mezcla = a => a.map(x => [u(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), otras = Object.keys(G.her).filter(x => x !== id && LM[x]), cerca = mezcla(otras.filter(x => fam(x) === fam(id))), lejos = mezcla(otras.filter(x => fam(x) !== fam(id)));
  const ops = mezcla([id, ...[...cerca, ...lejos].slice(0, 2)]), premio = 40 + Math.min(5, G.racha) * 20;
  marco(`<div class="tel"><h1>Suena el teléfono</h1>${globo(quien, q.texto, { animo: 'mal' })}<p>¿Qué sacas del maletín? Si aciertas, ${euros(premio)}.${G.racha > 1 ? ` Llevas ${G.racha} seguidas.` : ''}</p><div class="abanico">${ops.map(x => `<button data-x="${x}" class="carta ${fam(x)}"><h2>${LM[x].nombre.es}</h2><i lang="en">${LM[x].nombre.en}</i><p class="frase">${LM[x].resumen}</p></button>`).join('')}</div><div id="res" aria-live="polite"></div></div>`, { clase: 'entel' }); suena('telefono');
  $$('.abanico button').forEach(b => b.onclick = () => { const ok = b.dataset.x === id; $$('.abanico button').forEach(x => { x.disabled = true; x.classList.add(x.dataset.x === id ? 'era' : 'noera'); }); h.k++; h.r = G.dia + (ok ? [2, 4, 8, 15][Math.min(3, h.b || 0)] : 1); h.b = ok ? (h.b || 0) + 1 : 0; G.racha = ok ? G.racha + 1 : 0; salva(); suena(ok ? 'moneda' : 'mal'); if (ok) dinero(premio);
    $('#res').innerHTML = `${globo(quien, ok ? 'Eso es justo lo que me pasaba. Te lo apunto.' : `Pues no era eso. Me lo han arreglado con «${LM[id].nombre.es}».`, { animo: ok ? 'bien' : 'mal' })}${globo(VERA, q.porque, { lado: 'der' })}<button class="bot" id="cu">Colgar</button>`; $('#cu').onclick = sigue; $('#cu').scrollIntoView({ block: 'end', behavior: quieto ? 'auto' : 'smooth' }); });
}

/* ---------- Maletín y oficina ---------- */
function vMaletin() {
  const n = Object.keys(G.her).filter(existe).length, m = marco(`<div class="pag"><h1>Tu maletín</h1><p>${n ? `Llevas ${n} de ${L.length} herramientas. Toca una para releerla o volver a probarla.` : 'Está vacío. Habla con la gente que te para por la calle: cada lío que arregles te deja una herramienta.'}</p>${Object.keys(FAM).map(f => { const t = L.filter(l => fam(l.id) === f), s = t.filter(l => tengo(l.id)); return t.length ? `<section><h2>${FAM[f][0]} <small>${s.length} de ${t.length}</small></h2><div class="barra ${f}"><i style="width:${s.length / t.length * 100}%"></i></div><div class="cajon">${s.map(l => `<button class="carta ${f}" data-x="${l.id}"><h3>${l.nombre.es}</h3><p class="frase">${l.resumen}</p></button>`).join('')}</div></section>` : ''; }).join('')}</div>`, { nav: 'maletin' });
  $$('[data-x]', m).forEach(b => b.onclick = () => { const l = LM[b.dataset.x], d = ventana(`${cartaHtml(l)}${opinar(l.id)}<a class="bot suave" href="#${l.id}">Volver a probarla</a><button class="bot" data-cierra>Cerrar</button>`); conOpinar(d); });
}
function vOficina() {
  const s = MEJORAS[G.ofi], todo = [...L, ...C], ops = todo.filter(x => G.opi[x.id]);
  const m = marco(`<div class="ofi"><svg viewBox="-20 -390 250 400" aria-hidden="true">${D.oficinaSvg(G.ofi, true)}</svg><div><h1>Tu oficina</h1>${s ? `<p>Lo siguiente: <b>${s[0]}</b>. ${s[2]}</p><button class="bot am" id="mej" ${G.caja < s[1] ? 'disabled' : ''}>${G.caja < s[1] ? `Te faltan ${euros(s[1] - G.caja)}` : `Comprar por ${euros(s[1])}`}</button>` : '<p>No le cabe ni una planta más.</p>'}${G.ofi ? `<ul class="hecho">${MEJORAS.slice(0, G.ofi).map(x => `<li><b>${x[0]}.</b> ${x[2]}</li>`).join('')}</ul>` : ''}</div></div>
    <div class="pag"><section><h2>Lo que se entiende y lo que no</h2><p>Aquí se junta lo que marcas en «¿Se ha entendido?». Cópialo y pégalo en el hilo del proyecto para que se corrija.</p><textarea id="todo" rows="7" readonly aria-label="Tus opiniones"></textarea><button class="bot suave" id="cop">Copiar</button></section>
    <section><h2>Ajustes</h2><div class="exp" id="aj"></div><p><small>${puedeGuardar ? 'La partida se guarda sola en este navegador.' : 'Este navegador no deja guardar: al cerrar se pierde la partida.'} Los negocios y los datos son inventados. Casi todos los resultados se calculan de verdad en tu navegador; en los asistentes de IA, las respuestas están escritas de antemano.</small></p></section>
    ${G.todo ? `<section><h2>Todo lo que hay</h2>${[1, 2, 3, 4, 5].map(k => `<h3>${CALLES[k - 1]}</h3><ul class="indice">${[...clientesDe(k), ...L.filter(l => l.nivel === k)].map(x => `<li><a href="#${x.id}">${x.tipo === 'cliente' ? `<b>${esc(x.negocio)}:</b> ` : ''}${x.titulo}</a>${tengo(x.id) || G.cli[x.id]?.e ? ' ✓' : ''}</li>`).join('')}</ul>`).join('')}</section>` : ''}</div>`, { nav: 'oficina' });
  if ($('#mej')) $('#mej').onclick = () => { if (G.caja < s[1]) return; G.ofi++; dinero(-s[1]); suena('bien'); vOficina(); };
  $('#todo').value = ops.length ? ['La consultora: qué se entiende', ...ops.map(x => `- ${plano(x.titulo)} (${x.id}): ${CARAS.find(k => k[0] === G.opi[x.id].v)?.[1] || 'sin marcar'}.${G.opi[x.id].n ? ' ' + G.opi[x.id].n.trim() : ''}`)].join('\n') : 'Todavía no has marcado nada.';
  $('#cop').onclick = async () => { try { await navigator.clipboard.writeText($('#todo').value); $('#cop').textContent = 'Copiado'; } catch { $('#todo').select(); $('#cop').textContent = 'Está seleccionado: cópialo a mano'; } };
  const api = crearApi({ vida }), z = $('#aj'); api.interruptor(z, { etiqueta: 'Sonido', valor: G.son, cambia: v => { G.son = v; salva(); suena('paso'); } }); api.interruptor(z, { etiqueta: 'Abrir todas las calles y ver la lista completa', valor: G.todo, cambia: v => { G.todo = v; salva(); vOficina(); } });
  let seguro = false; const b = api.boton(z, { texto: 'Empezar una partida nueva', suave: true, pulsa: () => { if (!seguro) { seguro = true; b.texto('¿Seguro? Se borra todo menos tus opiniones'); return; } const o = G.opi, son = G.son; G = { ...NUEVA(), opi: o, son }; for (const k in abiertos) delete abiertos[k]; salva(); ir('calle'); } });
}

/* ---------- Arranque ---------- */
let pintada = null; // dos cambios de dirección seguidos no deben pintar dos veces la misma pantalla
function ruta() { const h = pintada = location.hash.slice(1); if (LM[h]) return vLeccion(LM[h]); if (CM[h]) return vCliente(CM[h]); ({ maletin: vMaletin, oficina: vOficina, periodico: vPeriodico, llamada: vLlamada }[h] || vCalle)(); }
export function arranca(lecciones, clientes) {
  L = lecciones.sort((a, b) => a.nivel - b.nivel); C = clientes.sort((a, b) => a.nivel - b.nivel); L.forEach(l => { LM[l.id] = l; }); C.forEach(c => { CM[c.id] = c; });
  G = leer(); addEventListener('hashchange', () => { if (location.hash.slice(1) !== pintada) ruta(); }); ruta(); Object.assign(globalThis, { __juego: { get G() { return G; }, L, C, LM, CM, abiertos, cadena, salva } });
}
