const T = { Madrid: { facil: [100, 95], dificil: [300, 210] }, Soria: { facil: [300, 270], dificil: [100, 60] } }, D = [];
for (const c in T) for (const k in T[c]) for (let i = 0; i < T[c][k][0]; i++) D.push({ c, tipo: k, mes: i % 2 ? 'Enero' : 'Febrero', marca: i % 5 < 2 ? 'Alemana' : 'Francesa', ok: (i * 7) % T[c][k][0] < T[c][k][1] });
const NOM = { facil: 'Fáciles', dificil: 'Difíciles' };
export default {
  id: 'bi-simpson', titulo: 'Gana en todo y pierde en el total', nivel: 3, requisitos: ['bi-enganos', 'bi-contexto'],
  persona: { nombre: 'Ramón', oficio: 'dueño de dos talleres', aspecto: { barba: true, canas: true } },
  gancho: 'Doy un premio al taller que mejor arregla. Soria acierta el 83 % y Madrid el 76. Ya tenía el sobre preparado, pero en Madrid dicen que es una injusticia.',
  explicacion: ['El total mezcla trabajos distintos. Antes de premiar, mira si a los dos les <b>ha tocado lo mismo</b>. Separa los arreglos de varias formas.'],
  reto: { texto: 'Descubre qué escondía el total y decide el premio con las barras que lo demuestran delante', pista: 'Busca una forma de separar en la que las barras se den la vuelta.' },
  montar(el, api) {
    const o = api.opciones(el, { etiqueta: 'Separar por', opciones: [['nada', 'Nada: el total'], ['mes', 'Mes'], ['marca', 'Marca del coche'], ['tipo', 'Dificultad']], valor: 'nada', cambia: () => pinta() });
    const b = api.barras(el, { datos: [['', 0]], max: 1, formato: v => api.pct(v) });
    const tasa = (c, f = () => true) => { const L = D.filter(d => d.c === c && f(d)); return [L.filter(d => d.ok).length / L.length, L.length]; };
    function pinta() {
      const k = o.valor, G = k === 'nada' ? [''] : [...new Set(D.map(d => d[k]))];
      b.poner(G.flatMap(g => ['Madrid', 'Soria'].map(c => { const [p, n] = tasa(c, d => k === 'nada' || d[k] === g); return [`${g ? (NOM[g] || g) + ', ' : ''}${c}<br><small>${n} coches</small>`, p, c === 'Madrid' ? 'a' : 'b']; })));
    }
    pinta();
    api.texto(el, '¿Y si los difíciles se hubieran repartido de otra forma?');
    const s = api.deslizador(el, { etiqueta: 'De los coches de Madrid, son difíciles', min: 0, max: 100, paso: 5, valor: 75, formato: v => v + ' %', cambia: () => mezcla() });
    const cif = api.cifras(el, [{ id: 'm', etiqueta: 'Total de Madrid', valor: '' }, { id: 's', etiqueta: 'Total de Soria (25 % difíciles)', valor: api.pct(tasa('Soria')[0]) }]);
    function mezcla() { const p = s.valor / 100, f = T.Madrid, v = (1 - p) * f.facil[1] / f.facil[0] + p * f.dificil[1] / f.dificil[0]; cif.poner('m', api.pct(v), v > tasa('Soria')[0] ? 'bien' : ''); }
    mezcla();
    const da = q => () => {
      const k = o.valor;
      if (k !== 'tipo') return api.falla(q === 'Soria' ? `Así Soria gana ${k === 'nada' ? 'en el total' : 'en todas las barras'}, pero en Madrid protestan por algo que aún no has separado.` : `Puede ser, pero las barras que tienes delante dicen que gana Soria. ${k === 'nada' ? 'Sepáralas.' : 'Esta forma de separar no cambia nada.'}`);
      if (q === 'Soria') return api.falla('Mira las cuatro barras: en las fáciles Madrid 95 % y Soria 90 %. En las difíciles, 70 % y 60 %.');
      api.gana('Madrid arregla mejor las fáciles y las difíciles. Perdía en el total porque le mandan tres de cada cuatro coches difíciles.');
    };
    api.boton(el, { texto: 'El premio, a Soria', pulsa: da('Soria'), suave: true }); api.boton(el, { texto: 'El premio, a Madrid', pulsa: da('Madrid'), suave: true });
  },
  nombre: { es: 'Paradoja de Simpson', en: 'Simpson’s paradox', texto: 'Un total puede decir lo contrario que todas sus partes cuando los grupos se reparten de forma muy desigual.' },
  mas: 'No siempre hay que separar: hay que separar por lo que cambia el resultado y viene de antes, como la dificultad. Si separas por algo que es consecuencia del trabajo, puedes engañarte al revés. No lo decide una fórmula: hay que saber cómo se repartieron los casos.',
  resumen: 'Antes de comparar dos totales, mira si están hechos de lo mismo.',
  llamadas: [{ texto: 'El hospital grande tiene más fallecidos por operación que el pequeño. ¿Es peor?', porque: 'Quizá recibe los casos más graves: hay que comparar gravedad con gravedad.' }, { texto: 'La conversión ha bajado en el total de la web, pero sube en móvil y sube en ordenador.', porque: 'Ha cambiado la mezcla: ahora entra más gente por donde menos se compra.' }],
  origen: ['MD-Teoria-Que-Falta', 'BI 9'], fuentes: ['https://plato.stanford.edu/entries/paradox-simpson/'],
};
export async function prueba(t) {
  await t.pulsa('El premio, a Soria'); await t.espera_falla();
  await t.elige('Separar por', 'marca'); await t.pulsa('El premio, a Madrid'); await t.espera_falla();
  await t.elige('Separar por', 'tipo'); await t.pulsa('El premio, a Madrid'); await t.espera_gana();
}
