import { arbitro, minimos, raizError, media } from './_comun.js';
const BAR = ['Centro', 'Puerto', 'Sierra', 'Vega'], EF = [38, -30, 45, -22], EST = ['a reformar', 'normal', 'nuevo'], NC = 40;
function datos(api, n, s) { const u = api.azar(s), uc = api.azar(5), calle = Array.from({ length: NC }, () => uc.normal() * 16); return Array.from({ length: n }, () => { const b = Math.floor(u() * 4), e = Math.floor(u() * 3), c = Math.floor(u() * NC); return { b, e, c, y: 180 + EF[b] + (e - 1) * 24 + calle[c] + u.normal() * 6 }; }); }
export default {
  id: 'ml-categorias', titulo: 'El programa no sabe leer', nivel: 2, requisitos: ['ml-coste'],
  persona: { nombre: 'Nuria', oficio: 'dueña de un portal de pisos', aspecto: { pelo: 'rizado' } },
  gancho: 'Mi programa solo entiende números, y la mitad de mi tabla son palabras: barrio, estado, calle. Le puse 1 al Centro, 2 al Puerto, 3 a la Sierra… y ahora cree que la Sierra es tres veces el Centro.',
  explicacion: [
    'Si las palabras <b>tienen un orden</b> (a reformar, normal, nuevo), valen 1, 2, 3. Si no lo tienen, el orden se lo inventa.',
    'Otra salida: <b>una columna de ceros y unos por cada palabra</b>. O cambiar la palabra por <b>el precio medio</b> de esa palabra. Con 40 calles, elige bien.',
  ],
  reto: { texto: 'Falla menos de 10 mil € con 8 columnas o menos', pista: 'Una columna por calle son 40 columnas. ¿Cuál de las tres salidas resume una calle en un solo número con sentido?' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api, 500, 3), N = datos(api, 500, 8), M = { b: 'num', e: 'num', c: 'num' }, K = { b: 4, e: 3, c: NC }, m0 = media(T.map(f => f.y));
    const medias = Object.fromEntries(Object.keys(K).map(k => [k, Array.from({ length: K[k] }, (_, v) => { const g = T.filter(f => f[k] === v); return (g.reduce((s, f) => s + f.y, 0) + 3 * m0) / (g.length + 3); })]));
    const fila = f => Object.keys(M).flatMap(k => M[k] === 'num' ? [f[k] + 1] : M[k] === 'media' ? [medias[k][f[k]]] : Array.from({ length: K[k] }, (_, v) => +(f[k] === v)));
    const cif = api.cifras(el, [{ id: 'n', etiqueta: 'columnas que ve el modelo', valor: '' }, { id: 'e', etiqueta: 'fallo en pisos nuevos', valor: '—' }]);
    const t = api.tabla(el, { columnas: ['Lo que pone', 'Lo que lee el modelo'], filas: [] });
    const pinta = () => { const f = T[0], n = fila(f).length; cif.poner('n', n, n <= 8 ? 'bien' : 'mal'); cif.poner('e', '—');
      const ve = k => M[k] === 'num' ? String(f[k] + 1) : M[k] === 'media' ? api.num(medias[k][f[k]], 0) : K[k] > 6 ? `${K[k]} columnas de 0 y 1` : Array.from({ length: K[k] }, (_, v) => +(f[k] === v)).join(' · ');
      t.poner({ filas: [[BAR[f.b], ve('b')], [EST[f.e], ve('e')], [`Calle ${f.c + 1}`, ve('c')]] }); };
    const op = [['num', '1, 2, 3…'], ['caliente', 'Una columna por palabra'], ['media', 'Su precio medio']];
    for (const [k, n] of [['b', 'Barrio (4)'], ['e', 'Estado (3)'], ['c', 'Calle (40)']]) api.opciones(el, { etiqueta: n, opciones: op, valor: 'num', cambia: v => { M[k] = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Entrenar y probar', pulsa: () => {
      const X = T.map(fila), m = minimos(X, T.map(f => f.y), .001), e = raizError(m.f, N.map(fila), N.map(f => f.y)), n = X[0].length;
      cif.poner('e', `${api.num(e)} mil €`, e < 10 ? 'bien' : 'mal');
      if (e < 10 && n <= 8) return a.gana(`Falla ${api.num(e)} mil € con ${n} columnas. Cada palabra ha pasado a número de una forma que tiene sentido.`);
      if (e < 10) return a.falla(`Acierta (${api.num(e)} mil €), pero con ${n} columnas. ${M.c === 'caliente' ? 'Solo las calles ya son 40, y cada calle nueva obliga a añadir otra.' : 'Mira si alguna palabra tiene un orden natural: esa cabe en una sola columna.'}`);
      a.falla(M.b === 'num' ? `Falla ${api.num(e)} mil €. Con Centro = 1 y Sierra = 3, cree que el Puerto (2) está a medio camino. Y es el más barato.` : `Falla ${api.num(e)} mil €. El número de la calle es una matrícula: la 40 no es mejor que la 2.`);
    } });
  },
  nombre: { es: 'Codificar categorías', en: 'encoding: one-hot, ordinal, target', texto: 'Una columna por palabra es one-hot. Números con orden, codificación ordinal. El precio medio de cada palabra, codificación por el objetivo.' },
  mas: 'La codificación por el objetivo mira la respuesta, así que hay que calcularla <b>solo con los datos de entrenamiento</b> y con cuidado en las palabras que salen pocas veces: aquí se acercan un poco a la media general. Si no, es una trampa.',
  resumen: 'Con orden, 1-2-3. Sin orden y pocas, una columna por palabra. Muchas, su media.',
  llamadas: [{ texto: 'A mis países les puse números: España 1, Francia 2, Italia 3. ¿Por qué cree que Francia está entre las otras dos?', porque: 'Los países no tienen orden: necesitan otra forma de pasar a números.' }],
  origen: ['ml-05', 'MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/modules/preprocessing.html'],
};
export async function prueba(t) {
  await t.pulsa('Entrenar y probar'); await t.espera_falla();
  await t.elige('Barrio (4)', 'caliente'); await t.elige('Calle (40)', 'media'); await t.pulsa('Entrenar y probar'); await t.espera_gana();
}
