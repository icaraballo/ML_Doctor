import { arbitro, vecinos, media, fallo } from './_comun.js';
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const a = 10 * u(), b = 10 * u(); let c = Math.hypot(a - 3, b - 6.6) < 2.5 || Math.hypot(a - 7.4, b - 3.2) < 2.2 ? 1 : 0; if (u() < .12) c = 1 - c; X.push([a, b]); y.push(c); } return { X, y }; };
export default {
  id: 'ml-knn', titulo: 'Dime quiénes son tus vecinos', nivel: 2, requisitos: ['ml-reparto'],
  persona: { nombre: 'Nadia', oficio: 'repartidora', aspecto: { pelo: 'rizado', gorro: 'casco' } },
  gancho: 'En cada portal nuevo adivino si habrá alguien en casa mirando qué pasa en los de al lado. Si miro solo uno, me la juega el raro del segundo. ¿A cuántos pregunto?',
  explicacion: [
    'Toca un sitio del plano y verás a qué vecinos pregunta. Gana <b>lo que diga la mayoría</b>.',
    'Con un vecino, cualquier rareza te engaña. Con demasiados, acabas preguntando a la otra punta de la ciudad.',
  ],
  reto: { texto: 'Falla menos del 21 % en portales nuevos', pista: 'Prueba uno, luego muchísimos, y ve cerrando por los dos lados.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(12), 240), N = datos(api.azar(81), 700); let k = 1, q = [5, 5]; const hist = new Map();
    const v = x => media(vecinos(T.X, x, k).map(i => T.y[i]));
    const g = api.grafico(el, { x: [0, 10], y: [0, 10], ejeX: 'calles', ejeY: 'naranja: hay alguien · azul: nadie', alto: 320 }), t = api.texto(el, '');
    const pinta = () => { g.limpiar(); const w = vecinos(T.X, q, k); w.forEach(i => g.linea([q, T.X[i]], { c: 'tinta', ancho: 1.2 })); g.puntos(T.X.map((x, i) => [x[0], x[1], T.y[i] ? 'a' : 'b']), { r: 4.5 }); g.puntos([q], { c: 'acento', r: 9 }); const s = w.filter(i => T.y[i]).length; t.poner(`${k === 1 ? 'El vecino' : `De ${k} vecinos, ${s}`} ${k === 1 ? (s ? 'dice que hay alguien' : 'dice que no hay nadie') : `${s === 1 ? 'dice' : 'dicen'} que hay alguien`}. Apuesta: <b>${s / k >= .5 ? 'hay alguien' : 'nadie'}</b>.`); };
    g.alTocar((x, y) => { q = [x, y]; pinta(); });
    api.deslizador(el, { etiqueta: 'Vecinos a los que pregunta (K)', min: 1, max: 159, paso: 2, valor: 1, cambia: n => { k = n; pinta(); } });
    pinta();
    const b = api.barras(el, { datos: [], max: 50, formato: n => `${api.num(n, 1)} %` });
    api.boton(el, { texto: 'Repartir en portales nuevos', pulsa: () => {
      const e = fallo(v, N.X, N.y); hist.set(k, e); b.poner([...hist].sort((x, y) => x[0] - y[0]).slice(-8).map(([n, x]) => [`K = ${n}`, x, x < 21 ? 'bien' : 'mal']));
      if (e < 21) return a.gana(`Con ${k} vecinos falla el ${api.num(e, 1)} %. El 12 % de los portales son imprevisibles: por debajo de eso no se puede bajar.`);
      a.falla(k < 9 ? `Con ${k} ${k === 1 ? 'vecino' : 'vecinos'} falla el ${api.num(e, 1)} %. Unos pocos raros pueden decidir por todos.` : `Con ${k} vecinos falla el ${api.num(e, 1)} %. Pregunta tan lejos que ya no son vecinos.`);
    } });
  },
  nombre: { es: 'Vecinos más cercanos', en: 'k-nearest neighbours, k-NN', texto: 'No hay entrenamiento: guarda todos los ejemplos y, cuando le preguntas, mira los K más parecidos. Para un número, hace la media.' },
  mas: 'Como mide distancias, <b>hay que normalizar</b>: si no, manda la columna de números grandes. Aprender es gratis, pero preguntar es caro, porque compara con todos. Con muchísimas columnas empeora: todo queda lejos de todo.',
  resumen: 'K pequeña se cree a los raros. K enorme pregunta a desconocidos.',
  llamadas: [{ texto: 'Quiero sugerir un precio mirando los pisos más parecidos que ya se vendieron, sin fórmulas raras. ¿Existe eso?', porque: 'Es justo lo que hace: mirar los ejemplos más parecidos.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/user_guide.html'],
};
export async function prueba(t) {
  await t.toca_grafico(3, 7); await t.pulsa('Repartir en portales nuevos'); await t.espera_falla();
  await t.desliza('Vecinos a los que pregunta (K)', 11); await t.pulsa('Repartir en portales nuevos'); await t.espera_gana();
}
