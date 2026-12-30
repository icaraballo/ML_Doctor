const TODOS = 8000, DIA = 400;
/** Ajusta gustos = 3·precio − 2·espera + 1 con ruido. Cada corrección cuesta 1 minuto de preparar y 0,01 por ficha leída. */
export function jornada(azar, lote) {
  const u = azar(3), X = [], Y = []; for (let i = 0; i < TODOS; i++) { const a = u.normal(), b = u.normal(); X.push([a, b]); Y.push(3 * a - 2 * b + 1 + u.normal() * 3); }
  const v = azar(9), w = [0, 0, 0], h = [[0, Math.hypot(3, 2, 1)]]; let t = 0;
  while (t + 1 + .01 * lote <= DIA) { t += 1 + .01 * lote; const g = [0, 0, 0]; for (let k = 0; k < lote; k++) { const i = lote === TODOS ? k : Math.floor(v() * TODOS), e = w[0] * X[i][0] + w[1] * X[i][1] + w[2] - Y[i]; g[0] += e * X[i][0]; g[1] += e * X[i][1]; g[2] += e; } for (let k = 0; k < 3; k++) w[k] -= .1 * g[k] / lote; h.push([t, Math.hypot(w[0] - 3, w[1] + 2, w[2] - 1)]); }
  const fin = h.filter(p => p[0] > DIA * .8); return { h, pasos: h.length - 1, peor: Math.max(...(fin.length ? fin : [h.at(-1)]).map(p => p[1])) };
}
export default {
  id: 'ia-lotes', titulo: '¿Cada cuánto corriges?', nivel: 2, requisitos: ['ml-gradiente'],
  persona: { nombre: 'Matilde', oficio: 'dueña de una cadena de cafeterías', aspecto: { pelo: 'largo', canas: true } },
  gancho: 'Tengo 8.000 fichas de opiniones y una jornada para afinar la receta. Si las leo todas antes de cambiar nada, casi no cambio nada. Si cambio con cada ficha, me vuelvo loca.',
  explicacion: [
    'Cada corrección cuesta <b>1 minuto</b> de prepararse y un poco más por cada ficha leída. La jornada tiene 400 minutos.',
    'Con pocas fichas corriges muchas veces, pero cada opinión suelta te lleva a un lado. Con muchas, corriges con seguridad, pero pocas veces.',
  ],
  reto: { texto: 'Acaba la jornada a menos de 0,2 de la receta ideal, sin dar bandazos', pista: 'Prueba los dos extremos para ver qué les pasa. Lo bueno está en medio.' },
  montar(el, api) {
    const B = [1, 8, 32, 256, 1024, 8000], hechos = {}; let lote = 8000;
    const g = api.grafico(el, { x: [0, DIA], y: [0, 4], ejeX: 'minutos', ejeY: 'distancia a la receta ideal' });
    const marco = () => { g.limpiar(); g.linea([[0, .2], [DIA, .2]], { c: 'bien', ancho: 2, discontinua: true }); Object.entries(hechos).forEach(([k, h]) => +k !== lote && g.linea(h, { c: 'suave', ancho: 1.5 })); };
    marco();
    api.opciones(el, { etiqueta: 'Fichas que lees antes de cada corrección', valor: lote, cambia: v => { lote = v; marco(); }, opciones: B.map(b => [b, b === 8000 ? 'Todas' : api.num(b, 0)]) });
    api.boton(el, { texto: 'Trabajar la jornada', pulsa: async () => {
      const r = jornada(api.azar, lote), n = 20; for (let i = 1; i <= n; i++) { marco(); g.linea(r.h.slice(0, Math.max(2, Math.ceil(r.h.length * i / n))), { c: 'acento' }); await api.espera(35); }
      hechos[lote] = r.h; c.poner('p', api.num(r.pasos, 0)); c.poner('d', api.num(r.peor, 2), r.peor < .2 ? 'bien' : 'mal');
      if (r.peor < .2) api.gana(`${r.pasos} correcciones, y en toda la recta final no te alejas más de ${api.num(r.peor, 2)}.`);
      else if (lote > 512) api.falla(`Solo te ha dado tiempo a ${r.pasos} correcciones. Muy seguras, pero acabas a ${api.num(r.peor, 2)}.`);
      else api.falla(`${r.pasos} correcciones, pero cada una depende de ${lote === 1 ? 'una sola opinión' : `solo ${lote} opiniones`}. Al final aún te vas hasta ${api.num(r.peor, 2)}.`);
    } });
    const c = api.cifras(el, [{ id: 'p', etiqueta: 'Correcciones', valor: '—' }, { id: 'd', etiqueta: 'Lo más lejos al final', valor: '—' }]);
  },
  nombre: { es: 'Mini-lotes', en: 'mini-batch gradient descent', texto: 'Cada puñado de ejemplos es un mini-lote. Con todos a la vez se llama descenso por lotes (batch); con uno solo, estocástico.' },
  formula: 'X<sup>{t}</sup>, Y<sup>{t}</sup> = el mini-lote número t',
  mas: 'Lo normal son potencias de 2: 64, 128, 256 o 512. Leer una ficha suelta también desperdicia la vectorización: el ordenador tarda casi lo mismo en leer una que un puñado. Una vuelta completa a todos los datos se llama <b>época</b>. El minuto de preparar y el tiempo por ficha son inventados; las correcciones están calculadas.',
  resumen: 'Ni todos los datos ni uno: corrige con un puñado, y muchas veces.',
  llamadas: [{ texto: 'Tengo diez millones de fotos y mi modelo solo se corrige una vez al día, cuando acaba de verlas todas.', porque: 'Con mini-lotes se corrige miles de veces en cada vuelta.' }],
  origen: ['c1-04'],
};
export async function prueba(t) {
  await t.pulsa('Trabajar'); await t.espera_falla(); await t.elige('Fichas que lees', 1); await t.pulsa('Trabajar'); await t.espera_falla();
  await t.elige('Fichas que lees', 256); await t.pulsa('Trabajar'); await t.espera_gana();
}
