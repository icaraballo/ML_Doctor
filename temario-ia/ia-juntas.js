import { crearRed } from './_comun.js';
const r2 = (a, b) => Math.hypot(a, b);
const TAR = { coche: ['¿Hay un coche?', (a, b) => r2(a, b) < 1.3 ? 1 : 0], peaton: ['¿Hay un peatón?', (a, b) => r2(a, b) < 1 ? 1 : 0], senal: ['¿Hay una señal?', (a, b) => r2(a, b) > 1.6 ? 1 : 0], humor: ['¿Está de buen humor el conductor?', (a, b) => Math.sin(3 * a) * Math.sin(3 * b) > 0 ? 1 : 0] };
const fotos = (azar, s, n) => { const u = azar(s); return Array.from({ length: n }, () => [-2 + 4 * u(), -2 + 4 * u()]); };
/** Entrena una sola red con varias preguntas. Cada foto solo trae contestada una: las demás van como «no se sabe». */
export function juntas(azar, ids) {
  const P = fotos(azar, 33, 500), K = Object.keys(TAR), s = ids.map(() => 0);
  for (let q = 1; q <= 3; q++) { const X = [], Y = []; ids.forEach((id, j) => fotos(azar, q * 10 + K.indexOf(id), 18).forEach(x => { X.push(x); Y.push(ids.map((_, k) => k === j ? TAR[id][1](...x) : null)); }));
    const r = crearRed({ capas: [2, 16, 8, ids.length], azar: azar(q), alfa: .02 }); for (let i = 0; i < 250; i++) r.paso(X, Y); const Yp = P.map(x => ids.map(id => TAR[id][1](...x))); ids.forEach((_, j) => { s[j] += r.fallo(P, Yp, j) / 3; }); }
  return Object.fromEntries(ids.map((id, j) => [id, s[j]]));
}
export default {
  id: 'ia-juntas', titulo: 'Una red para todo', nivel: 3, requisitos: ['ia-neurona', 'ml-multiclase'],
  persona: { nombre: 'Candela', oficio: 'profesora de autoescuela', aspecto: { pelo: 'moño', gafas: true } },
  gancho: 'La cámara del coche tiene que contestar varias preguntas de la misma foto: si hay un coche, un peatón, una señal. Solo tengo 18 fotos para cada una. ¿Una red por pregunta o una para todas?',
  explicacion: [
    'Una foto puede tener coche <b>y</b> peatón a la vez, así que cada pregunta lleva su propio sí o no.',
    'Si varias preguntas comparten red, lo que aprende una para «ver» les sirve a las otras. Pero solo si miran <b>cosas parecidas</b>.',
  ],
  reto: { texto: 'Que coche, peatón y señal fallen, de media, menos de 11 de cada 100', pista: 'Mira qué pasa al juntar dos, luego tres y luego las cuatro. No todas ayudan.' },
  montar(el, api) {
    let grupo = []; const K = Object.keys(TAR), solas = {}; K.forEach(k => { solas[k] = juntas(api.azar, [k])[k]; });
    api.texto(el, '<b>Cuánto falla cada pregunta</b>'); const n = { coche: 'Coche', peaton: 'Peatón', senal: 'Señal', humor: 'Humor' }, F = v => api.num(v) + ' %';
    const b = api.barras(el, { datos: K.map(k => [n[k], solas[k], 'suave']), max: 50, formato: F });
    const f = api.fichas(el, { etiqueta: 'Las que comparten red', varias: true, fichas: K.map(k => [k, TAR[k][0]]), cambia: v => { grupo = v; } });
    api.boton(el, { texto: 'Entrenar', pulsa: async () => {
      if (grupo.length < 2) return api.falla('Con menos de dos preguntas no se comparte nada.');
      await api.espera(50); const o = K.filter(k => grupo.includes(k)), r = { ...solas, ...juntas(api.azar, o) }, m = (r.coche + r.peaton + r.senal) / 3, m0 = (solas.coche + solas.peaton + solas.senal) / 3;
      b.poner(K.map(k => [n[k], r[k], o.includes(k) ? r[k] < solas[k] ? 'bien' : 'mal' : 'suave']));
      if (m < 11) return api.gana(`Coche, peatón y señal fallan ${api.num(m)} de media. Cada una con su red, ${api.num(m0)}. Con las mismas fotos: cada pregunta ha aprendido también de las otras dos.`);
      api.falla(o.includes('humor') ? `Fallan ${api.num(m)} de media. El humor del conductor no tiene nada que ver con lo que hay en la calle y ocupa sitio en la red.` : `Fallan ${api.num(m)} de media. ${o.length === 2 ? 'Dos ya se ayudan, pero queda otra fuera que mira lo mismo.' : ''}`);
    } });
  },
  nombre: { es: 'Aprendizaje multitarea', en: 'multi-task learning', texto: 'Una sola red con varias salidas, una por pregunta. Las primeras capas se comparten.' },
  mas: 'Funciona cuando las tareas se parecen, cuando tienes una cantidad parecida de datos de cada una y cuando la red es lo bastante grande. Si en una foto no se sabe si hay señal, se deja en blanco y ese hueco no cuenta: la foto sigue sirviendo para las demás preguntas.',
  resumen: 'Si varias preguntas miran lo mismo, que compartan red y se ayuden.',
  llamadas: [{ texto: 'De cada foto de un piso quiero saber si hay terraza, si está reformado y si entra luz. Tengo pocas fotos de cada cosa. ¿Tres programas?', porque: 'Las tres preguntas miran la misma foto y pueden compartir lo que aprenden.' }],
  origen: ['c3-03'],
};
export async function prueba(t) {
  for (const k of ['coche', 'peaton', 'senal', 'humor']) await t.ficha(k); await t.pulsa('Entrenar'); await t.espera_falla();
  await t.ficha('humor'); await t.pulsa('Entrenar'); await t.espera_gana();
}
