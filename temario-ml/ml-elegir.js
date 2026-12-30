import { arbitro, arbol, usa, minimos } from './_comun.js';
// Tres problemas de verdad, los tres modelos entrenados en el momento.
const CASO = {
  banco: ['Banco: ingresos, deuda y edad', 'Lo que manda son escalones. Y cada «no» hay que explicarlo.'],
  riego: ['Invernadero: litros según el calor', 'Solo 12 medidas, y sube de forma muy regular.'],
  dibujo: ['Fábrica: cruz o aro en una foto', 'Fotos de 9 × 9 puntos. La pieza sale cada vez en un sitio.'],
};
const MOD = { recta: 'Recta o logística', arbol: 'Árbol', red: 'Red neuronal' };
function foto(u, c) { const g = new Array(81).fill(0), ox = Math.floor(u() * 5), oy = Math.floor(u() * 5); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (c ? i === 2 || j === 2 : (i === 0 || i === 4 || j === 0 || j === 4) && !((i === 0 || i === 4) && (j === 0 || j === 4))) g[(oy + i) * 9 + ox + j] = 1; return g.map(v => v + u.normal() * .18); }
function datos(k, u, n) {
  const X = [], y = [];
  for (let i = 0; i < n; i++) {
    if (k === 'banco') { const g = 12 + u() * 68, d = u() * 40, e = 20 + u() * 50; let c = (g >= 30 && d < 15) || (g >= 55 && d < 30) || (g < 30 && d < 5 && e >= 45) ? 1 : 0; if (u() < .04) c = 1 - c; X.push([(g - 46) / 20, (d - 20) / 11, (e - 45) / 14]); y.push(c); }
    else if (k === 'riego') { const t = u() * 2 - 1; X.push([t]); y.push(5 + 3 * t + u.normal() * .35); }
    else { const c = i % 2; X.push(foto(u, c)); y.push(c); }
  } return { X, y };
}
export default {
  id: 'ml-elegir', titulo: 'Un martillo para todo', nivel: 4, requisitos: ['ml-arbol', 'ml-logistica'],
  persona: { nombre: 'Quique', oficio: 'vendedor de «soluciones de IA»', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'A los tres clientes les he vendido una red neuronal, que suena mejor. Uno no entiende las respuestas, otro va peor que con una regla de tres… y solo uno está contento. ¿Qué le pongo a cada uno?',
  explicacion: [
    'No hay un modelo mejor para todo. Depende de <b>cómo son los datos</b>, de cuántos hay y de si alguien tiene que entender la respuesta.',
    'Prueba los tres modelos con cada cliente. Se entrenan ahora mismo, de verdad.',
  ],
  reto: { texto: 'Pon a cada cliente el modelo que mejor le va', pista: 'Fíjate en el fallo y también en lo que pide el cliente. Si dos empatan, el más sencillo.' },
  montar(el, api) {
    const a = arbitro(api), hecho = {}; let k = 'banco';
    const t = api.texto(el, ''), o = api.opciones(el, { etiqueta: 'Cliente', opciones: Object.entries(CASO).map(([q, v]) => [q, v[0]]), valor: k, cambia: v => { k = v; pinta(); } });
    const b = api.barras(el, { datos: [], formato: v => v === null ? '¿?' : k === 'riego' ? `${api.num(v, 2)} litros` : `${api.num(v, 0)} %` });
    const pinta = () => { t.poner(CASO[k][1]); const r = hecho[k]; b.poner(Object.entries(MOD).map(([q, n]) => [n, r ? r[q] : null, r && r[q] <= Math.min(...Object.values(r)) + 1e-9 ? 'bien' : 'b'])); };
    pinta();
    api.boton(el, { texto: 'Entrenar los tres y ver cuánto fallan', pulsa: async () => {
      const q = k, num = q === 'riego', T = datos(q, api.azar(5), q === 'riego' ? 12 : q === 'banco' ? 240 : 200), N = datos(q, api.azar(55), 400), mide = f => num ? Math.sqrt(N.X.reduce((s, x, i) => s + (f(x) - N.y[i]) ** 2, 0) / N.X.length) : api.mate.confusion(N.X.map(f), N.y, .5).fallo;
      const entrena = async (neu, pasos, alfa) => { const m = api.mate.crearModelo({ X: T.X, y: T.y, neuronas: neu, act: 'tanh', salida: num ? 'lineal' : 'sigmoide', alfa, opt: 'adam', l2: 0, init: 'azar', semilla: 3 }); for (let i = 0; i < pasos; i++) { m.paso(); if (i % 20 === 19) await api.fotograma(); } return x => m.predecir(x); };
      const r = {}; r.recta = mide(num ? minimos(T.X, T.y).f : await entrena(0, 200, .1)); const ar = arbol(T.X, T.y, { prof: q === 'banco' ? 4 : 6, num }); r.arbol = mide(x => usa(ar, x)); r.red = mide(await entrena(num ? 12 : q === 'dibujo' ? 14 : 8, num ? 1500 : q === 'dibujo' ? 100 : 300, num ? .05 : .03));
      hecho[q] = r; pinta();
    } });
    const S = {}; for (const [q, v] of Object.entries(CASO)) api.opciones(el, { etiqueta: `Para ${v[0].split(':')[0].toLowerCase()}`, opciones: Object.entries(MOD), cambia: m => { S[q] = m; } });
    api.boton(el, { texto: 'Cambiar los contratos', pulsa: () => {
      const f = Object.keys(CASO).find(q => !S[q]); if (f) return api.decir(`Te falta elegir para ${CASO[f][0].split(':')[0].toLowerCase()}.`);
      const sin = Object.keys(CASO).find(q => !hecho[q]); if (sin) return api.decir(`Aún no has probado los modelos con ${CASO[sin][0].split(':')[0].toLowerCase()}.`);
      if (S.riego !== 'recta') return a.falla(`Invernadero: con solo 12 medidas, la recta falla ${api.num(hecho.riego.recta, 2)} litros y ${S.riego === 'red' ? 'la red' : 'el árbol'} ${api.num(hecho.riego[S.riego], 2)}. Cuando la relación es recta, lo sencillo gana.`);
      if (S.banco !== 'arbol') return a.falla(`Banco: ${S.banco === 'red' ? `la red falla el ${api.num(hecho.banco.red, 0)} %, y no puede explicar cada «no» con palabras` : `la recta falla el ${api.num(hecho.banco.recta, 0)} %: no sabe hacer escalones`}. El árbol falla el ${api.num(hecho.banco.arbol, 0)} % y se lee.`);
      if (S.dibujo !== 'red') return a.falla(`Fábrica: ahí falla el ${api.num(hecho.dibujo[S.dibujo], 0)} %, y la red el ${api.num(hecho.dibujo.red, 0)} %. Un punto suelto de la foto no dice nada; hay que combinarlos.`);
      a.gana('Regla de tres para el invernadero, árbol para el banco y red para las fotos. Tres clientes, tres herramientas.');
    } });
  },
  nombre: { es: 'Elegir el modelo', en: 'model selection, no free lunch', texto: 'Tablas: árboles y sus parientes. Imágenes, sonido y texto: redes. Pocos datos y relación sencilla: una recta.' },
  mas: 'Los árboles entrenan rápido y los pequeños se entienden. Las redes sirven para casi todo, pero piden más datos y más tiempo, y se pueden aprovechar redes ya entrenadas. Para tablas pequeñas y medianas hay también redes ya entrenadas, como TabPFN, que compiten con los árboles.',
  resumen: 'Tablas, árboles. Fotos, sonido y texto, redes. Pocos datos y sencillo, una recta.',
  llamadas: [{ texto: 'Me ofrecen una red neuronal para una hoja de cálculo con 200 filas y cinco columnas. ¿Firmo?', porque: 'Con tablas pequeñas conviene comparar antes con modelos más sencillos.' }],
  origen: ['ml-06', 'MD-Teoria-Que-Falta'], fuentes: ['https://www.codesota.com/tasks/tabular-ml'],
};
export async function prueba(t) {
  for (const k of Object.keys(CASO)) { await t.elige('Cliente', k); await t.pulsa('Entrenar los tres'); await t.espera(200); }
  for (const k of ['banco', 'invernadero', 'fábrica']) await t.elige(`Para ${k}`, 'red');
  for (let i = 0; i < 3; i++) await t.espera(700);
  await t.pulsa('Cambiar los contratos'); await t.espera_falla();
  await t.elige('Para banco', 'arbol'); await t.elige('Para invernadero', 'recta'); await t.pulsa('Cambiar los contratos'); await t.espera_gana();
}
