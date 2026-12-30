import { punto, largo, coseno } from './_comun.js';
const G = [['reina', 'rey', ['palacio', 'corona']], ['mujer', 'hombre', ['casa', 'calle']], ['niña', 'niño', ['colegio', 'recreo']], ['panadera', 'panadero', ['pan', 'horno']], ['pescadera', 'pescadero', ['pescado', 'hielo']], ['actriz', 'actor', ['teatro', 'aplauso']]], F = ['falda', 'ella'], M = ['corbata', 'él'];
export const VOC = [...G.flatMap(g => [g[0], g[1], ...g[2]]), ...F, ...M];
/** Lee n frases inventadas, cuenta qué palabras salen juntas y saca 12 números por palabra. Nadie le dice qué significa nada. */
export function leer(azar, n) {
  const u = azar(4), V = VOC.length, ix = Object.fromEntries(VOC.map((w, i) => [w, i])), C = Array.from({ length: V }, () => new Float64Array(V)), el = a => a[Math.floor(u() * a.length)];
  for (let k = 0; k < n; k++) { const g = el(G), f = u() < .5, p = [f ? g[0] : g[1]]; p.push(u() < .85 ? el(g[2]) : el(el(G)[2])); if (u() < .8) p.push(u() < .9 ? el(f ? F : M) : el(f ? M : F)); for (const a of p) for (const b of p) if (a !== b) C[ix[a]][ix[b]]++; }
  const s = C.map(f => f.reduce((a, b) => a + b, 0)), T = s.reduce((a, b) => a + b, 0) || 1, P = C.map((f, i) => Array.from(f, (v, j) => v ? Math.max(0, Math.log(v * T / (s[i] * s[j]))) : 0));
  let A = P.map(p => P.map(q => punto(p, q))); const E = VOC.map(() => []);
  for (let d = 0; d < 12; d++) { let v = VOC.map(() => u.normal()); for (let t = 0; t < 150; t++) { const w = A.map(f => punto(f, v)), l = largo(w) || 1; v = w.map(x => x / l); } const l = Math.max(0, punto(v, A.map(f => punto(f, v)))); v.forEach((x, i) => E[i].push(x * l ** .25)); A = A.map((f, i) => f.map((x, j) => x - l * v[i] * v[j])); }
  return Object.fromEntries(VOC.map((w, i) => [w, E[i]]));
}
export const cuenta = (E, a, b, c) => { const v = E[a].map((x, i) => x - E[b][i] + E[c][i]); return VOC.filter(w => ![a, b, c].includes(w)).map(w => [w, coseno(E[w], v)]).sort((p, q) => q[1] - p[1]); };
export default {
  id: 'ia-mapa', titulo: 'Rey menos hombre más mujer', nivel: 3, requisitos: ['ml-pca', 'ia-neurona'],
  persona: { nombre: 'Amparo', oficio: 'bibliotecaria', aspecto: { pelo: 'moño', gafas: true, canas: true } },
  gancho: 'En mi buscador, si escribes «reina» no sale nada de «rey». Para él son dos palabras sin nada que ver, como «reina» y «hielo». ¿Cómo le enseño que se parecen, sin definírselas una a una?',
  explicacion: [
    'Dos palabras se parecen si van <b>con las mismas compañías</b>. El programa lee frases, cuenta quién sale con quién y le da a cada palabra unos números: su sitio en un mapa.',
    'Con números se puede sumar y restar. Si al sitio de una palabra le quitas otra y le sumas una tercera, caes <b>cerca de alguna</b>.',
  ],
  reto: { texto: 'Con una suma y una resta, cae en «reina» y luego en «actriz»', pista: 'Quita lo que sobra y pon lo que falta. ¿Qué le quitarías a un rey para que quede solo lo de reinar?' },
  montar(el, api) {
    let n = 20, E = leer(api.azar, n), a = 'palacio', b = 'corbata', c = 'pan'; const hecho = new Set();
    const g = api.grafico(el, { x: [-1, 1], y: [-1, 1], alto: 330, titulo: 'El mapa de las palabras' });
    const pinta = () => { const r = (p, q) => { const v = E[p].map((x, i) => x - E[q][i]), l = largo(v) || 1; return v.map(x => x / l); }, X = r('falda', 'corbata'), Y0 = r('palacio', 'pan'), k = punto(X, Y0), Y = Y0.map((v, i) => v - k * X[i]), P = VOC.map(w => [punto(E[w], X), punto(E[w], Y), w]), m = [0, 1].map(i => Math.max(...P.map(p => Math.abs(p[i])), .01) * 1.15); g.limpiar(); const v = { pan: 'pan', rey: 1, reina: 1, hombre: 1, mujer: 1, actor: 1, actriz: 1, niño: 1, niña: 1, palacio: 1, teatro: 1 }; P.filter(p => v[p[2]]).forEach(p => { const q = [a, b, c].includes(p[2]); g.puntos([[p[0] / m[0], p[1] / m[1]]], { c: q ? 'acento' : 'b', r: 5 }); g.texto(p[0] / m[0], p[1] / m[1] + .05, p[2], { ancla: p[0] > 0 ? 'derecha' : 'izquierda', c: q ? 'acento' : 'tinta' }); }); };
    api.opciones(el, { etiqueta: 'Frases que ha leído', valor: n, cambia: v => { n = v; E = leer(api.azar, n); ver(); }, opciones: [[20, '20'], [200, '200'], [1000, '1.000']] });
    const o = ['rey', 'actor', 'hombre', 'mujer', 'palacio', 'pan', 'corbata'].map(w => [w, w]);
    api.opciones(el, { etiqueta: 'Parto de', valor: a, opciones: o, cambia: v => { a = v; ver(); } }); api.opciones(el, { etiqueta: 'Le quito', valor: b, opciones: o, cambia: v => { b = v; ver(); } }); api.opciones(el, { etiqueta: 'Le pongo', valor: c, opciones: o, cambia: v => { c = v; ver(); } });
    const ba = api.barras(el, { datos: [['', 0], ['', 0], ['', 0]], max: 1, formato: v => api.num(v, 2) }); const ver = () => { pinta(); ba.poner(cuenta(E, a, b, c).slice(0, 3).map((r, i) => [r[0], r[1], i ? 'suave' : 'acento'])); }; ver();
    api.boton(el, { texto: 'Buscar la más cercana', pulsa: () => { const [w, s] = cuenta(E, a, b, c)[0], q = `${a} − ${b} + ${c}`;
      if (['reina', 'actriz'].includes(w)) { hecho.add(w); if (hecho.size === 2) return api.gana(`${q} cae en «${w}», con un parecido de ${api.num(s, 2)}. Nadie le ha explicado qué es una reina ni una actriz: solo ha contado compañías en ${api.num(n, 0)} frases.`); return api.decir(`${q} cae en «${w}» (${api.num(s, 2)}). Ahora ve a por «${w === 'reina' ? 'actriz' : 'reina'}».`, 'bien'); }
      api.falla(`${q} cae en «${w}», con un parecido de ${api.num(s, 2)}. ${n < 200 ? 'Con 20 frases casi no conoce a nadie: el mapa sale torcido.' : 'Te sobra o te falta algo en la cuenta.'}`); } });
  },
  nombre: { es: 'Vectores de palabras', en: 'word embeddings', texto: 'El sitio de cada palabra se llama <b>embedding</b>. Para medir si dos se parecen se mira el ángulo entre ellas: la <b>similitud del coseno</b>.' },
  mas: '<b>Word2Vec</b> aprende adivinando: la palabra que falta por sus vecinas (CBOW) o las vecinas por la palabra (skip-gram). Para ir rápido no la compara con todo el diccionario, solo con unas cuantas al azar (<b>muestreo negativo</b>). <b>GloVe</b> parte, como aquí, de contar quién sale con quién. Lo normal son cientos de números por palabra; bajar a 2 solo sirve para dibujarlas. Con la misma idea, <b>CLIP</b> pone fotos y textos en un solo mapa. Y ojo: si los textos tienen prejuicios, el mapa los copia.',
  resumen: 'Las palabras con las mismas compañías acaban cerca en el mapa.',
  llamadas: [
    { texto: 'En mi tienda, quien busca «zapatillas de correr» no encuentra las que puse como «calzado para running».', porque: 'En un mapa de significados, las dos frases caen juntas aunque no compartan palabras.' },
    { texto: 'Tengo diez mil quejas escritas y quiero juntar las que hablan de lo mismo, aunque usen palabras distintas.', porque: 'Si cada queja tiene su sitio en el mapa, las que hablan de lo mismo quedan cerca.' } ],
  origen: ['c5-01', 'c5-02', 'MD-Apuntes §3', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Buscar'); await t.espera_falla(); await t.elige('Frases', 1000); await t.elige('Parto de', 'rey'); await t.elige('Le quito', 'hombre'); await t.elige('Le pongo', 'mujer'); await t.pulsa('Buscar');
  await t.elige('Parto de', 'actor'); await t.pulsa('Buscar'); await t.espera_gana();
}
