import { arbitro, arbol, usa, vecinos, media, logistica, fallo } from './_comun.js';
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const a = -2 + 4 * u(), b = -2 + 4 * u(), d = u.normal(); X.push([a, b, d]); let c = b + .8 * Math.sin(2 * a) + (a > .9 ? 1 : 0) + .45 * d > .3 ? 1 : 0; if (u() < .08) c = 1 - c; y.push(c); } return { X, y }; };
const E = { reglas: 'Árbol largo', gemelo: 'Árbol largo, copia', recta: 'Logística', vecino: '5 vecinos', corto: 'Árbol corto' };
export default {
  id: 'ml-equipo', titulo: 'El jurado de la feria', nivel: 4, requisitos: ['ml-bosque', 'ml-knn'],
  persona: { nombre: 'Carmen', oficio: 'organizadora de una feria de quesos', aspecto: { pelo: 'rizado', canas: true } },
  gancho: 'El jurado son tres. El año pasado puse a un experto, a su primo y a otro primo: si se equivocaba uno, se equivocaban los tres. Este año quiero tres que de verdad se corrijan.',
  explicacion: [
    'Cada juez vota y gana la mayoría. Si dos aciertan, el fallo del tercero <b>no cuenta</b>.',
    'Por eso no basta con coger a los mejores: hay que mirar <b>si fallan en los mismos quesos</b>.',
  ],
  reto: { texto: 'Forma un jurado de tres que falle menos que cualquiera de sus jueces', pista: 'Mira cuántas veces fallan a la vez. Dos que siempre coinciden cuentan como uno.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(26), 200), N = datos(api.azar(62), 900), ar = arbol(T.X, T.y, { prof: 12 }), co = arbol(T.X, T.y, { prof: 3 }), lo = logistica(T.X, T.y);
    const f = { reglas: x => usa(ar, x), gemelo: x => usa(ar, x), recta: lo.f, vecino: x => media(vecinos(T.X, x, 5).map(i => T.y[i])), corto: x => usa(co, x) };
    const V = Object.fromEntries(Object.keys(E).map(k => [k, N.X.map(x => f[k](x) >= .5 ? 1 : 0)])), e1 = k => 100 * media(V[k].map((v, i) => +(v !== N.y[i]))), E1 = Object.fromEntries(Object.keys(E).map(k => [k, e1(k)]));
    let L = [];
    api.barras(el, { datos: Object.entries(E).map(([k, n]) => [`${n} falla`, E1[k], 'b']), max: 40, formato: v => `${api.num(v, 1)} %` });
    api.fichas(el, { etiqueta: 'Elige a tres', fichas: Object.entries(E), varias: true, cambia: l => { L = l; pinta(); } });
    const cif = api.cifras(el, [{ id: 'n', etiqueta: 'jueces', valor: '0 de 3' }, { id: 'j', etiqueta: 'quesos en que fallan dos a la vez', valor: '—' }]);
    const junto = () => { let m = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) m = Math.max(m, V[L[i]].filter((v, q) => v !== N.y[q] && V[L[j]][q] !== N.y[q]).length); return m; };
    const pinta = () => { cif.poner('n', `${L.length} de 3`, L.length === 3 ? 'bien' : ''); cif.poner('j', L.length > 1 ? `hasta ${junto()} de 900` : '—'); };
    api.boton(el, { texto: 'Que voten 900 quesos', pulsa: () => {
      if (L.length !== 3) return api.decir('El jurado es de tres, ni más ni menos.');
      const v = 100 * media(N.y.map((y, i) => +((V[L[0]][i] + V[L[1]][i] + V[L[2]][i] >= 2 ? 1 : 0) !== y))), mejor = Math.min(...L.map(k => E1[k]));
      if (v < mejor - 1e-9) return a.gana(`El jurado falla el ${api.num(v, 1)} % y su mejor juez, él solo, el ${api.num(mejor, 1)} %. Fallan en quesos distintos y se tapan los errores.`);
      a.falla(L.includes('reglas') && L.includes('gemelo') ? `El jurado falla el ${api.num(v, 1)} %. El árbol largo y su copia votan siempre lo mismo: entre los dos ya son mayoría y el tercero no pinta nada.` : `El jurado falla el ${api.num(v, 1)} %, y su mejor juez, solo, el ${api.num(mejor, 1)} %. Los otros dos no le ayudan.`);
    } });
    void fallo;
  },
  nombre: { es: 'Votación y stacking', en: 'voting, stacking', texto: 'Juntar modelos distintos y hacer que voten es un ensamblado por votación. Si otro modelo aprende a quién creer en cada caso, es stacking.' },
  mas: 'En el stacking, el modelo que decide se entrena con predicciones hechas sobre datos que los demás <b>no han visto</b>; si no, se cree al que más ha memorizado. A cambio de unas décimas tienes varios modelos que mantener: no siempre compensa.',
  resumen: 'Un equipo mejora si sus miembros se equivocan en cosas distintas.',
  llamadas: [{ texto: 'Tengo una logística, un árbol y unos vecinos que fallan parecido, pero en casos distintos. ¿Con cuál me quedo?', porque: 'Si fallan en casos distintos, juntos fallan menos.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/user_guide.html'],
};
export async function prueba(t) {
  for (const k of ['reglas', 'gemelo', 'recta']) await t.ficha(k); await t.pulsa('Que voten 900 quesos'); await t.espera_falla();
  await t.ficha('gemelo'); await t.ficha('vecino'); await t.pulsa('Que voten 900 quesos'); await t.espera_gana();
}
