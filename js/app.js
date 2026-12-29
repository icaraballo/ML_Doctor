// Pinta la partida y recoge los toques. Las reglas están en partida.js y los números, en la red.
import { PRUEBAS, TRATAMIENTOS, DIAGNOSTICOS, DEV_ALTA, LUZ, OREJAS, frontera, medir } from './caso.js';
import { MONEDAS, crearPartida, puedeProbar, puedeTratar, pagables, hacerPrueba, firmar, empezarTratamiento, terminarTratamiento, informe } from './partida.js';
import { SEMILLAS } from './pacientes.js';
import * as T from './textos.js';

const app = document.getElementById('app');
const parametros = new URLSearchParams(location.search);
const DURACION = 4500; // ms que dura el reentreno a la vista; el cálculo ocupa mucho menos
const TOPE_BARRA = 30; // % de fallo con la barra llena
const CLAVE = 'ml-doctor';

let partida, ui, reloj = 0;

const pc = v => `${Math.round(v)}\u00a0%`;
const plural = n => `${n} moneda${n === 1 ? '' : 's'}`;

// ---------- Fichas ganadas ----------
function leerFichas() {
  try { return JSON.parse(localStorage.getItem(CLAVE))?.fichas?.filter(f => f in T.FICHAS) ?? []; } catch { return []; }
}
function guardarFicha(f) {
  const fichas = [...new Set([...leerFichas(), f])];
  try { localStorage.setItem(CLAVE, JSON.stringify({ fichas })); return true; } catch { return false; }
}

// ---------- Paciente nuevo ----------
function elegirPaciente() {
  // ?paciente=varianza-523 trae siempre al mismo, para poder repetir una visita.
  const [enf, sem] = (parametros.get('paciente') ?? '').split('-');
  if (SEMILLAS[enf]?.includes(+sem)) return [enf, +sem];
  const e = Math.random() < 0.5 ? 'varianza' : 'desajuste';
  const otras = SEMILLAS[e].filter(s => s !== partida?.paciente.semilla);
  return [e, otras[Math.floor(Math.random() * otras.length)]];
}
function nuevaVisita() {
  partida = crearPartida(...elegirPaciente());
  const nombres = T.NOMBRES.filter(n => n !== ui?.nombre);
  ui = { nombre: nombres[Math.floor(Math.random() * nombres.length)], paso: 'pruebas', elegido: null, frase: T.FRASES.llega, nueva: null, visto: null, calculo: 0 };
  pintar();
}

// ---------- Piezas ----------
function robot(cara) {
  const color = cara === 'bien' ? '#5DBB8A' : '#8FB8B2';
  const boca = { mal: 'M36 66 Q50 56 64 66', bien: 'M36 60 Q50 74 64 60', serio: 'M40 64 H60' }[cara];
  const tirita = cara === 'mal' ? '<path d="M64 14 L88 38" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M64 14 L88 38" stroke="#16302E" stroke-dasharray="2 3"/>' : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 34 L20 8 L42 24Z M78 34 L80 8 L58 24Z" fill="${color}" stroke="#16302E" stroke-width="3" stroke-linejoin="round"/><rect x="14" y="22" width="72" height="62" rx="20" fill="${color}" stroke="#16302E" stroke-width="3"/><rect x="24" y="34" width="52" height="38" rx="12" fill="#F4FBF9"/><circle cx="38" cy="48" r="4.5" fill="#16302E"/><circle cx="62" cy="48" r="4.5" fill="#16302E"/><path d="${boca}" fill="none" stroke="#16302E" stroke-width="3" stroke-linecap="round"/>${tirita}</svg>`;
}
const cabecera = () => `<header><b>ML Doctor</b><span>Caso 1</span><div class="monedas" role="img" aria-label="Te queda${partida.monedas === 1 ? '' : 'n'} ${plural(partida.monedas)}">${
  Array.from({ length: MONEDAS }, (_, i) => `<i${i < partida.monedas ? '' : ' class="no"'}></i>`).join('')}</div></header>`;
const paciente = (cara, html) => `<section class="paciente">${robot(cara)}<div class="globo" aria-live="polite">${html}</div></section>`;
const ancho = v => Math.min(100, 100 * v / TOPE_BARRA);
function signo(id, valor, { sub, nuevo } = {}) {
  const [nombre, texto] = T.SIGNOS[id];
  return `<div class="signo${nuevo ? ' nuevo' : ''}" data-signo="${id}"><div><b>${nombre}</b><small>${sub ?? texto}</small></div>
    <div class="pista"><i class="${valor > DEV_ALTA ? 'alto' : ''}" style="width:${ancho(valor)}%"></i><u style="left:${ancho(DEV_ALTA)}%"></u></div><output>${pc(valor)}</output></div>`;
}
function signos() {
  const orden = ['humano', 'train', 'trainDev', 'dev', 'otroDev'];
  const v = { ...partida.inicial, ...partida.pruebas };
  return `<section class="caja"><h2>Fallos <span>alta si el dev baja del ${DEV_ALTA} %</span></h2>${
    orden.filter(id => id in v).map(id => signo(id, v[id], { nuevo: id === ui.nueva })).join('')}</section>`;
}
const opcion = (id, [nombre, sub], { coste, puede = true }) =>
  `<button class="opcion" data-elegir="${id}" aria-pressed="${ui.elegido === id}"${puede ? '' : ' disabled'}><span><b>${nombre}</b><small>${sub}</small></span>${coste ? `<em>${plural(coste)}</em>` : ''}</button>`;
const pie = (accion, texto, { suave, aviso } = {}) =>
  `<footer>${aviso ? `<p class="aviso">${aviso}</p>` : ''}<button class="boton${suave ? ' suave' : ''}" data-accion="${accion}">${texto}</button></footer>`;
const LEYENDA = '<div class="leyenda"><span>◐ poca luz</span><span><b class="g">● gato</b> <b class="p">● perro</b></span><span>mucha luz ☀</span></div>';

/** Aviso antes de gastar: con lo que quede, ¿se podrá pagar algo? */
function avisoDeGasto(coste) {
  const quedan = pagables(partida, partida.monedas - coste);
  if (quedan.length === 0) return 'Con esto te quedas sin monedas para tratar: se acaba la visita.';
  if (quedan.length < pagables(partida).length && quedan.length === 1) return `Después solo te llegará para «${T.TRATAMIENTOS[quedan[0]][0]}».`;
  return '';
}

// ---------- Pantallas ----------
function pantallaConsulta() {
  const { paso, elegido } = ui, p = partida;
  const pestañas = [['pruebas', 'Pruebas'], ['diagnostico', 'Diagnóstico'], ['tratamiento', 'Tratamiento']]
    .map(([id, t]) => `<button data-paso="${id}"${paso === id ? ' aria-current="step"' : ''}${id === 'tratamiento' && !p.diagnostico ? ' disabled' : ''}>${t}</button>`).join('');
  let lista, boton;
  if (paso === 'pruebas') {
    const quedan = Object.keys(PRUEBAS).filter(id => !(id in p.pruebas));
    lista = quedan.map(id => opcion(id, T.PRUEBAS[id], { coste: PRUEBAS[id].coste, puede: puedeProbar(p, id) })).join('') || '<p class="nota">Ya has hecho todas las pruebas.</p>';
    boton = elegido
      ? pie('probar', `Pagar ${plural(PRUEBAS[elegido].coste)} y hacer la prueba`, { aviso: avisoDeGasto(PRUEBAS[elegido].coste) })
      : pie('a-diagnostico', 'Pasar al diagnóstico', { suave: !Object.keys(p.pruebas).length });
  } else if (paso === 'diagnostico') {
    lista = DIAGNOSTICOS.map(id => opcion(id, T.DIAGNOSTICOS[id], {})).join('');
    boton = elegido ? pie('firmar', 'Firmar el diagnóstico') : `<footer><p class="nota">¿Qué tiene ${ui.nombre}? Elige un diagnóstico.</p></footer>`;
  } else {
    lista = `<p class="nota">Has firmado: <b>${T.DIAGNOSTICOS[p.diagnostico][0]}</b>.</p>` + Object.keys(TRATAMIENTOS).map(id => {
      const antes = p.intentos.find(i => i.id === id);
      const [n, s] = T.TRATAMIENTOS[id];
      return opcion(id, [n, antes ? `Ya probado: el dev se quedó en ${pc(antes.dev)}` : s], { coste: antes ? 0 : TRATAMIENTOS[id].coste, puede: puedeTratar(p, id) });
    }).join('');
    boton = elegido ? pie('tratar', `Pagar ${plural(TRATAMIENTOS[elegido].coste)} y reentrenar`, { aviso: pagables(p, p.monedas - TRATAMIENTOS[elegido].coste).some(id => id !== elegido) ? '' : 'Si no funciona, no te llegará para otro tratamiento.' }) : `<footer><p class="nota">Si no funciona, se retira y ${ui.nombre} vuelve a estar como al llegar.</p></footer>`;
  }
  const presentacion = ui.frase === T.FRASES.llega ? `<b>${ui.nombre}</b>, ${T.OFICIO}.<br>` : '';
  return cabecera() + `<main>${paciente('mal', presentacion + ui.frase)}${signos()}<nav aria-label="Pasos">${pestañas}</nav><div class="lista">${lista}</div></main>` + boton;
}

function pantallaReentreno() {
  const t = T.TRATAMIENTOS[partida.enCurso.id];
  return cabecera() + `<main>${paciente('serio', `Reentrenando con ${t[2]}…`)}
    <section class="caja"><h2>Lo que ha aprendido <span>la raya es la verdad</span></h2><canvas id="mapa"></canvas>${LEYENDA}</section>
    <section class="caja"><h2>Fallos <span id="vuelta"></span></h2>${signo('train', partida.inicial.train, { sub: `antes ${pc(partida.inicial.train)}` })}${signo('dev', partida.inicial.dev, { sub: `antes ${pc(partida.inicial.dev)}` })}</section></main>`
    + pie('saltar', 'Saltar', { suave: true });
}

function pantallaIntento() {
  const i = ui.visto, dev0 = partida.inicial.dev;
  const frase = i.cura ? `<h1 class="bien">¡Funciona!</h1>El dev baja de ${pc(dev0)} a ${pc(i.dev)}.`
    : `<h1 class="mal">No está curado</h1>El dev estaba en ${pc(dev0)} y ahora, en ${pc(i.dev)}.`;
  return cabecera() + `<main>${paciente(i.cura ? 'bien' : 'mal', frase)}
    <section class="caja"><h2>Lo que ha aprendido <span>la raya es la verdad</span></h2><canvas id="mapa"></canvas>${LEYENDA}</section>
    <section class="caja"><h2>Fallos <span>alta si el dev baja del ${DEV_ALTA} %</span></h2>${signo('train', i.train, { sub: `antes ${pc(partida.inicial.train)}` })}${signo('dev', i.dev, { sub: `antes ${pc(dev0)}` })}</section></main>`
    + (partida.estado === 'consulta' ? pie('volver', 'Retirarlo y seguir') : pie('cerrar', partida.estado === 'alta' ? 'Dar el alta' : 'Ver qué tenía'));
}

function pantallaFinal() {
  const p = partida, enf = p.paciente.enfermedad, r = informe(p), [titulo, texto] = T.NOTAS[r.nota];
  const gana = p.estado === 'alta', ultimo = p.intentos.at(-1);
  // El train-dev se mide aquí aunque no se pagara: al cerrar el caso se enseña lo que habría dicho.
  const td = PRUEBAS.trainDev.medir(p.red, p.paciente.conjuntos), { train, dev } = p.inicial;
  const li = (c, t) => `<li class="${c}">${t}</li>`;
  const lineas = [
    p.diagnostico
      ? li(r.aciertaDiagnostico ? 'si' : 'no', `Firmaste <b>${T.DIAGNOSTICOS[p.diagnostico][0]}</b>${r.aciertaDiagnostico ? '' : `, y era <b>${T.DIAGNOSTICOS[enf][0]}</b>`}.`)
      : li('no', `No llegaste a firmar. Era <b>${T.DIAGNOSTICOS[enf][0]}</b>.`),
    li(r.conPrueba ? 'si' : 'no', `${r.conPrueba ? 'El train-dev lo decía' : 'No pagaste el train-dev, que lo habría dicho'}: train ${pc(train)}, train-dev <b>${pc(td)}</b>, dev ${pc(dev)}.`),
    ...p.intentos.map(i => li(i.cura ? 'si' : 'no', `${T.TRATAMIENTOS[i.id][0]}: dev de ${pc(dev)} a <b>${pc(i.dev)}</b>.${i.cura ? '' : ` ${T.POR_QUE_NO[enf][i.id] ?? ''}`}`)),
  ];
  if (!gana) lineas.push(li('ojo', `Lo habría curado: ${Object.keys(TRATAMIENTOS).filter(t => TRATAMIENTOS[t].cura === enf).map(t => `«${T.TRATAMIENTOS[t][0]}»`).join(' o ')}.`));
  const f = T.FICHAS[enf], fichas = leerFichas(), total = Object.keys(T.FICHAS).length;
  const mapas = ultimo ? `<section class="caja"><h2>El mapa, antes y después</h2><div class="par"><div><p>Al llegar</p><canvas id="antes"></canvas></div><div><p>${gana ? 'Curado' : 'Último intento'}</p><canvas id="mapa"></canvas></div></div>${LEYENDA}</section>` : '';
  return cabecera() + `<main>${paciente(gana ? 'bien' : 'mal', `<h1 class="${gana ? 'bien' : 'mal'}">${titulo}</h1>${texto}`)}
    <section class="caja"><h2>Tu informe</h2><ul class="informe">${lineas.join('')}</ul></section>${mapas}
    ${gana ? `<section class="ficha"><h2>Ficha ganada: ${f.titulo}</h2>${f.parrafos.map(t => `<p>${t}</p>`).join('')}</section>` : fichas.includes(enf) ? '' : '<p class="nota">La ficha de esta enfermedad se gana curándola.</p>'}
    <p class="nota">Fichas: ${fichas.length} de ${total}.${ui.sinGuardar ? ' No se ha podido guardar en este navegador.' : ''}${parametros.has('medir') ? ` · Cálculo del último reentreno: ${Math.round(ui.calculo)} ms.` : ''}</p></main>`
    + pie('siguiente', 'Que pase el siguiente');
}

function pintar() {
  const arriba = app.querySelector('main')?.scrollTop ?? 0, pantalla = ui.final ? 'final' : ui.visto ? 'intento' : partida.enCurso ? 'reentreno' : 'consulta';
  app.innerHTML = { final: pantallaFinal, intento: pantallaIntento, reentreno: pantallaReentreno, consulta: pantallaConsulta }[pantalla]();
  if (pantalla === ui.pantalla) app.querySelector('main').scrollTop = arriba;
  ui.pantalla = pantalla;
  const ultimo = ui.visto ?? partida.enCurso ?? partida.intentos.at(-1);
  const mapa = document.getElementById('mapa'), antes = document.getElementById('antes');
  if (mapa) dibujarMapa(mapa, ultimo.red, ultimo.datos);
  if (antes) dibujarMapa(antes, partida.red, partida.datos);
}

// ---------- El mapa ----------
const NX = 60, NY = 40, fondo = document.createElement('canvas');
fondo.width = NX; fondo.height = NY;
function dibujarMapa(lienzo, red, datos) {
  const w = lienzo.clientWidth, h = lienzo.clientHeight, e = Math.min(3, devicePixelRatio || 1);
  if (!w) return;
  lienzo.width = Math.round(w * e); lienzo.height = Math.round(h * e);
  const c = lienzo.getContext('2d'), f = fondo.getContext('2d'), img = f.createImageData(NX, NY);
  for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const p = red.probabilidad(LUZ[0] + (LUZ[1] - LUZ[0]) * (i + .5) / NX, OREJAS[1] - (OREJAS[1] - OREJAS[0]) * (j + .5) / NY);
    // Naranja si dice gato, azul si dice perro; más pálido cuanto más duda.
    const s = Math.abs(p - .5) * 2, tono = p > .5 ? [246, 190, 150] : [165, 200, 234];
    for (const t of tono) img.data[k++] = 244 + (t - 244) * (.45 + .55 * s);
    img.data[k++] = 255;
  }
  f.putImageData(img, 0, 0);
  c.scale(e, e); c.imageSmoothingEnabled = true; c.drawImage(fondo, 0, 0, w, h);
  const X = x => (x - LUZ[0]) / (LUZ[1] - LUZ[0]) * w, Y = y => (OREJAS[1] - y) / (OREJAS[1] - OREJAS[0]) * h;
  const r = (datos.length > 200 ? 2 : 2.8) * (w < 200 ? .75 : 1);
  datos.forEach((d, i) => {
    c.beginPath(); c.arc(X(d.x), Y(d.y), r, 0, 7); c.fillStyle = d.c ? '#D9541E' : '#1F6FB2'; c.fill();
    c.lineWidth = .8; c.strokeStyle = i >= partida.datos.length ? '#16302E' : '#fff'; c.stroke(); // las fotos nuevas, con borde oscuro
  });
  c.beginPath(); c.setLineDash([5, 4]); c.lineWidth = 1.8; c.strokeStyle = '#16302E';
  for (let i = 0; i <= 40; i++) { const x = LUZ[0] + (LUZ[1] - LUZ[0]) * i / 40; c[i ? 'lineTo' : 'moveTo'](X(x), Y(frontera(x))); }
  c.stroke();
}

// ---------- El reentreno a la vista ----------
function reentrenar() {
  const { red, datos } = partida.enCurso, inicio = performance.now();
  let cuadro = 0;
  const seguir = ahora => {
    const meta = Math.min(red.pasos, Math.ceil(red.pasos * (ahora - inicio) / DURACION));
    const t0 = performance.now();
    while (red.hechos < meta && performance.now() - t0 < 12) red.paso(); // en un móvil lento tarda más, pero no se congela
    ui.calculo += performance.now() - t0;
    if (red.acabada) return terminar();
    if (cuadro++ % 4 === 0) {
      dibujarMapa(document.getElementById('mapa'), red, datos);
      const m = medir(red, datos, partida.paciente.conjuntos);
      for (const id of ['train', 'dev']) {
        const s = app.querySelector(`[data-signo="${id}"]`), barra = s.querySelector('i');
        barra.style.width = `${ancho(m[id])}%`; barra.className = m[id] > DEV_ALTA ? 'alto' : '';
        s.querySelector('output').textContent = pc(m[id]);
      }
      document.getElementById('vuelta').textContent = `vuelta ${red.hechos} de ${red.pasos.toLocaleString('es', { useGrouping: 'always' })}`;
    }
    reloj = requestAnimationFrame(seguir);
  };
  reloj = requestAnimationFrame(seguir);
}
function terminar() {
  cancelAnimationFrame(reloj);
  ui.visto = terminarTratamiento(partida);
  if (partida.estado === 'alta') ui.sinGuardar = !guardarFicha(partida.paciente.enfermedad);
  pintar();
}

// ---------- Toques ----------
const irA = (paso, frase) => { ui.paso = paso; ui.elegido = null; ui.nueva = null; ui.frase = frase ?? ui.frase; };
const ACCIONES = {
  probar() {
    const id = ui.elegido;
    hacerPrueba(partida, id);
    ui.elegido = null; ui.nueva = id; ui.frase = T.FRASES[id];
    if (partida.estado === 'perdida') ui.final = true;
  },
  'a-diagnostico'() { irA('diagnostico', T.FRASES.diagnostico); },
  firmar() { firmar(partida, ui.elegido); irA('tratamiento', T.FRASES.tratamiento); },
  tratar() { ui.calculo = 0; empezarTratamiento(partida, ui.elegido); pintar(); reentrenar(); return true; },
  saltar() { const t0 = performance.now(); partida.enCurso.red.entrenar(); ui.calculo += performance.now() - t0; terminar(); return true; },
  volver() { ui.visto = null; irA('pruebas', T.FRASES.fallo); },
  cerrar() { ui.visto = null; ui.final = true; },
  siguiente() { nuevaVisita(); return true; },
};
app.addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b || b.disabled) return;
  const { elegir, paso, accion } = b.dataset;
  if (elegir) ui.elegido = ui.elegido === elegir ? null : elegir;
  else if (paso) irA(paso);
  else if (accion && ACCIONES[accion]()) return;
  pintar();
  if (elegir) app.querySelector(`[data-elegir="${elegir}"]`)?.focus({ preventScroll: true });
});
addEventListener('resize', () => { if (!partida.enCurso) pintar(); });

nuevaVisita();
