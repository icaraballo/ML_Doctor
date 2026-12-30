import { arbitro, sigmoide, media } from './_comun.js';
const G = [['m', 'Con historial largo'], ['j', 'Recién llegados']];
export default {
  id: 'ml-equidad', titulo: 'La cola que siempre pierde', nivel: 5, requisitos: ['ml-umbral'],
  persona: { nombre: 'Samir', oficio: 'mediador vecinal', aspecto: { pelo: 'rizado', barba: true } },
  gancho: 'La cooperativa usa un programa para dar microcréditos. Dicen que trata a todos igual, porque pone el mismo corte a todo el mundo. Pero a los recién llegados que sí pagarían les dice que no casi siempre.',
  explicacion: [
    'Como de los recién llegados sabe poco, <b>les pone notas más bajas</b> aunque luego paguen igual de bien.',
    'La media general puede quedar bonita y esconderlo. Mira a cada grupo por separado: <b>de los que sí pagarían, ¿a cuántos les dices que sí?</b>',
  ],
  reto: { texto: 'Que la diferencia entre grupos sea de 5 puntos o menos, sin que los fallos totales pasen del 21 %', pista: 'Puedes igualar por abajo, diciendo que no a todos, pero mira qué pasa con los fallos.' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(35), D = Array.from({ length: 900 }, (_, i) => { const j = i % 3 === 0, y = u() < .6 ? 1 : 0; return { j, y, p: sigmoide((y ? 1.35 : -1.35) + (j ? -1.15 : .2) + u.normal() * 1.2) }; }); const c = { m: .5, j: .5 };
    const de = k => D.filter(d => d.j === (k === 'j')), justo = k => 100 * media(de(k).filter(d => d.y).map(d => +(d.p >= c[k]))), f = () => 100 * media(D.map(d => +((d.p >= c[d.j ? 'j' : 'm'] ? 1 : 0) !== d.y)));
    const b = api.barras(el, { datos: [], max: 100, formato: v => `${api.num(v, 0)} %` }), cif = api.cifras(el, [{ id: 'd', etiqueta: 'diferencia', valor: '' }, { id: 'f', etiqueta: 'fallos en total', valor: '' }]);
    const pinta = () => { b.poner(G.map(([k, n], i) => [`${n}: buenos pagadores con crédito`, justo(k), i ? 'a' : 'b'])); const d = Math.abs(justo('m') - justo('j')); cif.poner('d', `${api.num(d, 0)} puntos`, d <= 5 ? 'bien' : 'mal'); cif.poner('f', `${api.num(f(), 1)} %`, f() <= 21 ? 'bien' : 'mal'); };
    G.forEach(([k, n]) => api.deslizador(el, { etiqueta: `Corte: ${n.toLowerCase()}`, min: .02, max: .98, paso: .02, valor: .5, formato: v => api.pct(v), cambia: v => { c[k] = v; pinta(); } }));
    pinta();
    api.boton(el, { texto: 'Proponerlo a la cooperativa', pulsa: () => {
      const m = justo('m'), j = justo('j'), d = Math.abs(m - j), t = `De los que pagarían, dice que sí al ${api.num(m, 0)} % de los de siempre y al ${api.num(j, 0)} % de los recién llegados. `;
      if (d <= 5 && f() <= 21) return a.gana(`${t}Y los fallos totales están en el ${api.num(f(), 1)} %. Tratar igual no era poner el mismo corte.`);
      a.falla(t + (d > 5 ? (c.m === c.j ? 'Mismo corte, trato distinto: la nota de los nuevos sale más baja de partida.' : `Aún hay ${api.num(d, 0)} puntos de diferencia.`) : `Están igualados, pero los fallos suben al ${api.num(f(), 1)} %. ${c.m > .6 ? 'Has igualado por abajo: ahora pierden todos.' : 'Estás dando crédito a mucha gente que no pagará.'}`));
    } });
  },
  nombre: { es: 'Equidad entre grupos', en: 'fairness, equality of opportunity', texto: 'Pedir que, entre quienes lo merecen, todos los grupos tengan la misma opción se llama igualdad de oportunidades.' },
  mas: 'No es la única forma de medirlo. También se puede pedir que cada grupo reciba la misma proporción de síes (paridad demográfica), y a menudo no se pueden cumplir todas a la vez. Quitar la columna del grupo no basta: otras, como el barrio, la delatan. Y poner cortes distintos por grupo puede no ser legal en algunos usos; suele ser mejor conseguir más datos del grupo que falta.',
  resumen: 'Mide los fallos por grupo. Una buena media puede esconder a quien siempre pierde.',
  llamadas: [{ texto: 'Mi reconocedor de voz acierta el 94 %, pero los clientes con acento se quejan. ¿Qué miro?', porque: 'La media esconde que con unos falla mucho más que con otros.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://developers.google.com/machine-learning/crash-course/fairness'],
};
export async function prueba(t) {
  await t.pulsa('Proponerlo a la cooperativa'); await t.espera_falla();
  await t.desliza('Corte: recién llegados', .24); await t.pulsa('Proponerlo a la cooperativa'); await t.espera_gana();
}
