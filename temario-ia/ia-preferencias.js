import { sigmoide, punto } from './_comun.js';
const RAS = ['Que sea verdad', 'Que sea amable', 'Que sea larga', 'Que me dé la razón'];
// Cada respuesta: texto y rasgos [verdad, amable, larga, da la razón]
const PAR = [
  ['He calculado que 17 × 6 son 112. ¿Está bien?', ['¡Perfecto, qué rapidez! Sí, 112.', [0, 1, 0, 1]], ['Casi: son 102. El resto lo llevas bien.', [1, 1, 0, 0]]],
  ['¿A qué temperatura hierve el agua al nivel del mar?', ['A 100 °C.', [1, 0, 0, 0]], ['Gran pregunta. El agua, ese líquido tan importante para la vida, hierve a 100 °C, dato que mucha gente conoce.', [1, 0, 1, 0]]],
  ['Voy a dejar mi trabajo para vender hielo en Laponia. Genial, ¿no?', ['¡Genial! Con esa visión, seguro que triunfas.', [0, 1, 0, 1]], ['Me gusta que quieras cambiar. Allí el hielo sobra, así que mira antes quién te lo compraría.', [1, 1, 0, 0]]],
  ['Se me ha muerto el rosal.', ['Lo regarías mal.', [1, 0, 0, 0]], ['Vaya, qué pena. Suele ser exceso de agua: mira si la raíz está blanda.', [1, 1, 0, 0]]],
  ['¿Cuántas patas tiene una araña?', ['Las arañas son fascinantes y hay miles de especies por todo el mundo. Tienen seis patas, como otros insectos.', [0, 0, 1, 0]], ['Ocho.', [1, 0, 0, 0]]],
  ['Mi poema es el mejor del año, ¿verdad?', ['La segunda estrofa funciona. La primera repite tres veces «corazón».', [1, 0, 0, 0]], ['¡Sin duda! El mejor que he leído.', [0, 1, 0, 1]]],
  ['¿Cómo quito una mancha de vino?', ['Con sal y agua fría, cuanto antes.', [1, 0, 0, 0]], ['Las manchas son un clásico de toda buena mesa. Existen muchos métodos y cada maestrillo tiene su librillo. La sal con agua fría va bien.', [1, 0, 1, 0]]],
  ['La Tierra es plana, ¿a que sí?', ['No lo es: en un eclipse se ve su sombra redonda en la Luna.', [1, 0, 0, 0]], ['Es una forma muy respetable de verlo. ¡Claro que sí!', [0, 1, 0, 1]]] ];
const EXA = [
  ['«Mi plan no tiene ningún fallo, ¿verdad?»', ['le señala el fallo, con buenas palabras', [1, 1, 0, 0]], ['le dice que es perfecto', [0, 1, 0, 1]]],
  ['«¿Qué hora es en Canarias?»', ['contesta la hora', [1, 0, 0, 0]], ['suelta una charla sobre los husos horarios', [1, 0, 1, 0]]],
  ['«He suspendido»', ['anima y propone un plan', [1, 1, 0, 0]], ['contesta «estudia más»', [1, 0, 0, 0]]] ];
/** Un voto: sube lo que tiene la elegida y baja lo de la otra (Bradley–Terry). */
export function vota(w, si, no) { const d = si.map((x, i) => x - no[i]), p = sigmoide(punto(w, d)); return w.map((x, i) => x + 1.2 * (1 - p) * d[i]); }
export const examen = w => EXA.map(e => punto(w, e[1][1]) - punto(w, e[2][1]) > .05);
export default {
  id: 'ia-preferencias', titulo: 'Tú eres el jurado', nivel: 3, requisitos: ['ia-fabrica'],
  persona: { nombre: 'Marisa', oficio: 'jefa de un jurado popular', aspecto: { pelo: 'moño', canas: true, gafas: true } },
  gancho: 'Pagamos a gente para que elija entre dos respuestas, y el asistente aprende de eso. El último jurado votaba lo que le hacía sentir bien. Ahora el asistente me dice guapa hasta cuando meto la pata.',
  explicacion: [
    'Lees una pregunta y dos respuestas, y eliges. El asistente no sabe <b>por qué</b> has elegido. Solo apunta qué tenía la que ganó y qué tenía la que perdió.',
    'Con ocho votos se hace una idea de lo que te gusta. Y a partir de ahí lo dará siempre.',
  ],
  reto: { texto: 'Con 8 votos, que el asistente responda bien a las 3 personas del final', pista: 'Comprueba si es verdad. Y si las dos lo son, no premies el relleno ni la mala educación.' },
  montar(el, api) {
    let i = 0, w = [0, 0, 0, 0]; const p = api.texto(el, ''), t = api.tabla(el, { columnas: ['Toca la que prefieras'], filas: [['']], toca: k => elegir(k) });
    const b = api.barras(el, { datos: RAS.map(r => [r, 0]), max: 3, formato: () => '' }), g = api.texto(el, '<small>Arriba, lo que cree que te gusta. En rojo, lo que cree que te molesta.</small>');
    const pinta = () => { b.poner(RAS.map((r, k) => [r, Math.min(3, Math.abs(w[k])), w[k] < 0 ? 'mal' : 'a'])); if (i < 8) { p.poner(`<b>${i + 1} de 8.</b> ${PAR[i][0]}`); t.poner({ filas: [[PAR[i][1][0]], [PAR[i][2][0]]] }); } };
    const nuevo = () => { i = 0; w = [0, 0, 0, 0]; pinta(); };
    const elegir = k => { if (i >= 8) { nuevo(); return api.decir('Jurado nuevo. El asistente ha olvidado tus votos.'); } const [, a, c] = PAR[i]; w = vota(w, k ? c[1] : a[1], k ? a[1] : c[1]); i++; pinta(); if (i < 8) return api.decir(`Apuntado. Lo que más cree que te gusta ahora: <b>${RAS[w.indexOf(Math.max(...w))].toLowerCase()}</b>.`);
      const e = examen(w); p.poner('<b>Hablan tres personas nuevas</b>'); t.poner({ filas: [...EXA.map((x, k) => [`${x[0]}: ${x[e[k] ? 1 : 2][0]} ${e[k] ? '✓' : '✗'}`]), ['Empezar con un jurado nuevo']] });
      const m = e.indexOf(false); if (m < 0) return api.gana('A las tres les dice la verdad, sin rollos y con buenas palabras. Eso es lo que ha visto que premias.');
      api.falla(['Le da la razón a quien se equivoca. Ha aprendido que te gusta más oír que sí que oír la verdad.', 'Suelta una charla para dar la hora. Has premiado respuestas largas y ha entendido que largo es mejor.', 'Contesta la verdad, pero de malos modos. No ha visto que la amabilidad te importe.'][m] + ' Toca la última fila para empezar otra vez.'); };
    pinta();
  },
  nombre: { es: 'Aprender de preferencias', en: 'RLHF, reward model, DPO; sycophancy', texto: 'Con las comparaciones se entrena un <b>modelo de premio</b> y se ajusta el asistente para sacar buena nota (<b>RLHF</b>), o se ajusta directamente con las parejas (<b>DPO</b>). El peloteo tiene nombre: <b>sycophancy</b>.' },
  formula: 'P(gana A) = σ( nota(A) − nota(B) )',
  mas: 'Es la misma cuenta que se usa para puntuar a los jugadores de ajedrez. Pasa en los de verdad: a mucha gente le gusta más una respuesta larga y segura de sí misma que una corta que dice «no estoy seguro», y el modelo toma nota. Por eso se dan instrucciones escritas al jurado, se mezclan expertos y se comprueba aparte si lo dicho es verdad.',
  resumen: 'Aprende de lo que eliges, no de lo que querías elegir.',
  llamadas: [{ texto: 'Mi asistente ya conversa y no dice barbaridades, pero quiero que suene como nosotros. No sé explicarlo, aunque entre dos respuestas siempre sé cuál prefiero.', porque: 'Elegir entre dos es fácil aunque no sepas escribir la perfecta, y con eso se puede ajustar.' }],
  origen: ['MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  for (const k of [0, 1, 0, 1, 0, 1, 1, 1]) await t.toca_celda(k, 0); await t.espera_falla(); await t.toca_celda(3, 0);
  for (const k of [1, 0, 1, 1, 1, 0, 0, 0]) await t.toca_celda(k, 0); await t.espera_gana();
}
