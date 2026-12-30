import { softmax, punto } from './_comun.js';
// llave = [dice de qué va la frase, es una acción]. valor: −1 asiento, +1 dinero.
const FR = [
  { t: 'Me senté en el banco del parque', w: [['Me', -1.4, .2, 0], ['senté', .7, 1.4, -.6], ['en', -1.6, -.4, 0], ['el', -1.8, -.1, 0], ['banco', -.2, -1.3, 0], ['del', -1.6, .5, 0], ['parque', 1.8, -.5, -1]], m: -1, q: 'el de sentarse' },
  { t: 'El banco me negó la hipoteca', w: [['El', -1.8, -.1, 0], ['banco', -.2, -1.3, 0], ['me', -1.4, .2, 0], ['negó', .1, 1.8, .1], ['la', -1.8, .4, 0], ['hipoteca', 1.9, -.2, 1]], m: 1, q: 'el del dinero' } ];
export const mira = (f, q) => { const p = softmax(f.w.map(w => punto(q, [w[1], w[2]]) / Math.SQRT2 * 1.6)); return { p, v: p.reduce((s, x, i) => s + x * f.w[i][3], 0) }; };
export default {
  id: 'ia-atencion', titulo: '¿Qué banco?', nivel: 4, requisitos: ['ia-mapa', 'ml-multiclase'],
  persona: { nombre: 'Milagros', oficio: 'telefonista del ayuntamiento', aspecto: { pelo: 'rizado', canas: true } },
  gancho: 'Llaman diciendo «el banco está roto». ¿Mando al carpintero o les paso con la caja de ahorros? Yo lo sé por el resto de la frase. La centralita solo ve la palabra «banco».',
  explicacion: [
    'Para entenderse, «banco» <b>pregunta</b> a las demás palabras. Cada una lleva una etiqueta que dice qué ofrece. Cuanto más encajan pregunta y etiqueta, más caso le hace.',
    'Luego mezcla lo que dicen las palabras según el caso que les ha hecho. Arrastra la pregunta por el mapa: tiene que valer <b>la misma</b> para las dos frases.',
  ],
  reto: { texto: 'Con una sola pregunta, que «banco» se entienda bien en las dos frases (80 % o más)', pista: '«El», «la» y «me» no dicen de qué va la frase. Aléjate de ellas y acércate a las que sí.' },
  montar(el, api) {
    let q = [-.6, .1]; const g = api.grafico(el, { x: [-3, 3], y: [-3, 3], ejeX: 'dice de qué va la frase →', ejeY: 'es una acción ↑', alto: 300 });
    FR.forEach((f, i) => { g.puntos(f.w.map(w => [w[1], w[2]]), { c: i ? 'b' : 'a', r: 5 }); f.w.filter(w => w[1] > -1 && (!i || w[0] !== 'banco')).forEach(w => g.texto(w[1], w[2] + .2, w[0], { ancla: w[1] > 1 ? 'derecha' : 'centro', c: i ? 'b' : 'a' })); });
    g.texto(-1.6, .75, 'el, la, me, en…', { ancla: 'centro' });
    const asa = g.arrastrable(q[0], q[1], { etiqueta: 'la pregunta de «banco»', mueve: (x, y) => { q = [x, y]; ver(); } });
    const B = FR.map(f => { api.texto(el, `<b>${f.t}</b>`); return [api.barras(el, { datos: f.w.map(w => [w[0], 0]), max: 100, formato: v => api.num(v, 0) + ' %' }), api.texto(el, '')]; });
    const ver = () => FR.forEach((f, i) => { const r = mira(f, q), ok = r.v * f.m; B[i][0].poner(f.w.map((w, k) => [w[0], r.p[k] * 100, i ? 'b' : 'a'])); B[i][1].poner(`«banco» se entiende como ${ok >= .8 ? `<b>${f.q}</b>` : ok > .15 ? `${f.q}, sin mucha seguridad` : 'ni lo uno ni lo otro'}: ${api.pct(Math.max(0, ok))}`); }); ver();
    api.boton(el, { texto: 'Pasar la llamada', pulsa: () => { const R = FR.map(f => mira(f, q).v * f.m), i = R[0] < R[1] ? 0 : 1, r = mira(FR[i], q), k = r.p.indexOf(Math.max(...r.p));
      if (R[i] >= .8) return api.gana(`En la primera mira a «parque» y en la segunda a «hipoteca», con la misma pregunta. Se entiende un ${api.pct(R[0])} y un ${api.pct(R[1])}.`);
      api.falla(`En «${FR[i].t}», la palabra a la que más caso hace es «${FR[i].w[k][0]}» (${api.pct(r.p[k])}). ${FR[i].w[k][3] ? 'Va bien encaminada, pero reparte demasiado el caso.' : 'Y esa no aclara de qué banco se habla.'}`); } });
  },
  nombre: { es: 'Atención', en: 'self-attention: query, key, value', texto: 'La pregunta es la <b>consulta</b> (Q); la etiqueta de cada palabra, la <b>llave</b> (K); lo que aporta, el <b>valor</b> (V). Es la pieza central de los Transformers.' },
  formula: 'atención = softmax(Q · Kᵀ / √d) · V',
  mas: 'Lo hacen todas las palabras a la vez, no solo «banco», y por eso se calcula en paralelo y no importa lo lejos que estén. La red aprende sola las preguntas y las etiquetas. Y no hace una sola pregunta, sino varias: son las <b>cabezas</b> (multi-head). Una puede buscar de qué va la frase; otra, quién hace la acción. Aquí las posiciones del mapa están puestas a mano para que se vea.',
  resumen: 'Cada palabra pregunta a las demás y se queda con lo que dicen las que encajan.',
  llamadas: [{ texto: 'Mi programa traduce «la carta» siempre como papel con sello. En los restaurantes me hace quedar fatal.', porque: 'Tiene que mirar las otras palabras de la frase para saber de qué carta se habla.' }],
  origen: ['c5-02', 'c5-03'],
};
export async function prueba(t) {
  await t.pulsa('Pasar'); await t.espera_falla(); await t.arrastra('la pregunta', 0, 2.5); await t.pulsa('Pasar'); await t.espera_falla();
  await t.arrastra('la pregunta', 2.8, -1.5); await t.pulsa('Pasar'); await t.espera_gana();
}
