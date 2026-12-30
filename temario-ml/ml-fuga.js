import { arbitro, logistica, fallo, sigmoide } from './_comun.js';
const C = [['meses', 'Meses de socio'], ['visitas', 'Visitas del último mes'], ['devol', 'Fianza devuelta'], ['cuota', 'Cuota que paga'], ['taquilla', 'Taquilla vaciada'], ['retraso', 'Días que se retrasó en pagar']];
// En el histórico, fianza y taquilla se rellenan DESPUÉS de la baja. Al usar el modelo, nadie la tiene todavía.
function datos(u, n, real) { const X = [], y = []; for (let i = 0; i < n; i++) { const m = 1 + Math.floor(u() * 48), v = Math.floor(u() * 16), c = 25 + Math.floor(u() * 30), r = Math.floor(u() * u() * 20), s = u() < sigmoide(1.9 - .035 * m - .32 * v + .02 * (c - 40) + .17 * r) ? 1 : 0; X.push([m, v, real ? 0 : s && u() < .93 ? 1 : 0, c, real ? 0 : s ? +(u() < .85) : +(u() < .03), r]); y.push(s); } return { X, y }; }
export default {
  id: 'ml-fuga', titulo: 'Demasiado bueno para ser verdad', nivel: 3, requisitos: ['ml-reparto'],
  persona: { nombre: 'Vane', oficio: 'dueña de un gimnasio', aspecto: { pelo: 'largo' } },
  gancho: 'Mi programa adivina quién se va a dar de baja y en las pruebas acierta el 98 %. Pero llega el lunes, lo pongo en marcha y no me avisa de nadie. ¿Dónde está la trampa?',
  explicacion: [
    'En las pruebas usamos el historial: gente que ya se fue o que sigue. El lunes, en cambio, preguntamos por gente que <b>aún no se ha ido</b>.',
    'Con cada columna, pregúntate: <b>¿este dato lo tendría yo el día que hago la predicción?</b>',
  ],
  reto: { texto: 'Que la nota de las pruebas y la del lunes se separen 4 puntos como mucho, sin tirar columnas buenas', pista: '¿Cuándo se devuelve la fianza: antes o después de darse de baja?' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(2), 500), P = datos(api.azar(6), 800), R = datos(api.azar(9), 800, true); let L = C.map(c => c[0]);
    const f = api.fichas(el, { etiqueta: 'Columnas que usa (toca para quitar o poner)', fichas: C, varias: true, cambia: l => { L = l; b.poner([['En las pruebas', null], ['El lunes', null]]); } }); f.poner(L);
    const b = api.barras(el, { datos: [['En las pruebas', null], ['El lunes', null]], max: 100, formato: v => v === null ? '¿?' : `${api.num(v, 0)} %` });
    api.boton(el, { texto: 'Probar y esperar al lunes', pulsa: () => {
      if (!L.length) return a.falla('Sin columnas no puede decir nada.');
      const js = C.map((c, j) => L.includes(c[0]) ? j : -1).filter(j => j >= 0), q = D => D.X.map(x => js.map(j => x[j])), m = logistica(q(T), T.y), n = 100 - fallo(m.f, q(P), P.y), r = 100 - fallo(m.f, q(R), R.y);
      b.poner([['En las pruebas', n, 'a'], ['El lunes', r, 'b']]);
      const tr = ['devol', 'taquilla'].filter(k => L.includes(k)), nom = k => `«${C.find(c => c[0] === k)[1]}»`;
      if (n - r > 4 || tr.length) return a.falla(`Pruebas: ${api.num(n, 0)} %. El lunes: ${api.num(r, 0)} %. Hay una columna que en el historial ya chiva la respuesta y el lunes está vacía para todos.${tr.length === 1 ? ' Ya has quitado una; queda otra.' : ''}`);
      const faltan = C.map(c => c[0]).filter(k => !L.includes(k) && !['devol', 'taquilla'].includes(k));
      if (faltan.length) return a.falla(`Ya no hay trampa (${api.num(n, 0)} % y ${api.num(r, 0)} %), pero has tirado ${faltan.map(nom).join(', ').replace(/, ([^,]*)$/, ' y $1')}, que sí se sabe de antemano.`);
      a.gana(`Pruebas: ${api.num(n, 0)} %. El lunes: ${api.num(r, 0)} %. Menos brillante que el 98 %, pero esta nota es de verdad.`);
    } });
  },
  nombre: { es: 'Fuga de datos', en: 'data leakage', texto: 'El modelo veía al entrenar información que no tendría en la vida real. Era una nota falsa.' },
  mas: 'También se escapa información al preparar: si normalizas o eliges columnas mirando <b>todos</b> los datos, el examen ya está visto. Con datos inventados al azar, scikit-learn muestra un 76 % de aciertos que, bien medido, se queda en el 50 %. Orden correcto: primero separar, después preparar.',
  resumen: 'Si un modelo es demasiado bueno, busca qué dato no tendrías el día de usarlo.',
  llamadas: [{ texto: 'Mi modelo de averías acierta el 99 % en las pruebas. Una de las columnas es «fecha de la reparación». ¿Me fío?', porque: 'Esa fecha solo existe después de la avería.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/common_pitfalls.html'],
};
export async function prueba(t) {
  await t.pulsa('Probar y esperar al lunes'); await t.espera_falla();
  await t.ficha('devol'); await t.ficha('taquilla'); await t.pulsa('Probar y esperar al lunes'); await t.espera_gana();
}
