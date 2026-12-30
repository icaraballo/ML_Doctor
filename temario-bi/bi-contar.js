import { distintos } from './_comun.js';
const V = [['lun', 'Kira', 30], ['lun', 'Toby', 45], ['mar', 'Kira', 30], ['mar', null, 25], ['mié', 'Luna', 60], ['jue', 'Toby', 20], ['jue', null, 25], ['vie', 'Kira', 80], ['sáb', 'Nube', 35]];
const N = V.map(v => v[1]), FUN = {
  COUNTROWS: ['COUNTROWS(Visitas)', N.length], COUNTA: ['COUNTA(Visitas[Paciente])', N.filter(Boolean).length], DISTINCTCOUNT: ['DISTINCTCOUNT(Visitas[Paciente])', distintos(N).length],
  NOBLANK: ['DISTINCTCOUNTNOBLANK( <wbr>Visitas[Paciente] )', distintos(N.filter(Boolean)).length], COUNTBLANK: ['COUNTBLANK(Visitas[Paciente])', N.filter(x => !x).length],
};
const PREG = [['vis', '¿Cuántas veces hemos abierto la consulta?', 'COUNTROWS'], ['pac', '¿A cuántos animales distintos hemos visto, que sepamos?', 'NOBLANK'], ['sin', '¿Cuántas visitas están sin apuntar el nombre?', 'COUNTBLANK']];
export default {
  id: 'bi-contar', titulo: '¿Cuántos pacientes tengo?', nivel: 1, requisitos: [],
  persona: { nombre: 'Berta', oficio: 'veterinaria', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Le pregunto a tres personas cuántos animales vimos esta semana y me dicen nueve, siete y cinco. Todos han contado bien. ¿Cuál es?',
  explicacion: ['Contar filas, contar nombres y contar nombres <b>distintos</b> son tres cosas. Y los huecos a veces cuentan y a veces no.', 'Toca una fórmula y mira qué filas ha contado.'],
  reto: { texto: 'Contesta las tres preguntas de Berta con la fórmula que toca', pista: 'Kira ha venido tres veces y es un solo animal. Un hueco no es un animal.' },
  montar(el, api) {
    let k = 0, sel = null, vistos;
    const enc = api.texto(el, '');
    const t = api.tabla(el, { columnas: ['Día', 'Paciente', '€'], filas: V.map(v => [v[0], v[1] || '(vacío)', v[2]]), marca: f => { if (!sel) return ''; const n = N[f], prim = N.indexOf(n) === f; return { COUNTROWS: true, COUNTA: !!n, DISTINCTCOUNT: prim, NOBLANK: prim && !!n, COUNTBLANK: !n }[sel] ? 'sel' : ''; } });
    const o = api.opciones(el, { etiqueta: 'Fórmula', opciones: Object.entries(FUN).map(([a, b]) => [a, b[0]]), cambia: v => { sel = v; t.pintar(); cif.poner('r', String(FUN[v][1])); } });
    const cif = api.cifras(el, [{ id: 'r', etiqueta: 'Resultado', valor: '—' }]);
    vistos = () => enc.poner(`<b>${PREG[k][1]}</b>`); vistos();
    api.boton(el, { texto: 'Decírselo a Berta', pulsa: () => {
      const [id, , buena] = PREG[k];
      if (!sel) return api.falla('Todavía no has contado nada: elige una fórmula.');
      const v = FUN[sel][1];
      if (sel !== buena) return api.falla(sel === 'DISTINCTCOUNT' && id === 'pac' ? `Dice ${v}: Kira, Toby, Luna, Nube y… el vacío. DISTINCTCOUNT cuenta el hueco como un valor más.` : id === 'pac' ? `Dice ${v}, pero así no son animales distintos: mira qué filas se han marcado.` : id === 'vis' ? `Dice ${v} y hubo 9 visitas. Se ha dejado filas sin marcar.` : `Dice ${v}. Aquí solo interesan las filas con hueco.`);
      if (++k === PREG.length) { k = 2; return api.gana('9 visitas, 4 animales conocidos y 2 visitas sin nombre. Tres preguntas, tres fórmulas.'); }
      api.decir(`${v}. Siguiente pregunta.`, 'bien'); vistos();
    } });
  },
  nombre: { es: 'Funciones de recuento', en: 'COUNTROWS, COUNTA, DISTINCTCOUNT…', texto: 'COUNTROWS cuenta filas de una tabla. COUNTA, las que tienen algo escrito. DISTINCTCOUNT, valores diferentes, y el vacío cuenta como uno.' },
  mas: 'COUNT también cuenta filas con dato, pero no admite columnas de verdadero o falso; COUNTA sí. Si lo que quieres es saber cuántas filas hay, usa siempre COUNTROWS: no depende de que una columna tenga huecos.',
  resumen: 'Filas, COUNTROWS. Valores diferentes, DISTINCTCOUNT, y ojo: el vacío cuenta como uno.',
  llamadas: [{ texto: 'Tengo 3.000 compras en la web. Quiero saber cuánta gente ha comprado.', porque: 'La misma persona puede comprar varias veces: hay que contar valores distintos.' }],
  origen: ['BI 10'], fuentes: ['https://learn.microsoft.com/en-us/dax/distinctcount-function-dax'],
};
export async function prueba(t) {
  await t.elige('Fórmula', 'COUNTA'); await t.pulsa('Decírselo'); await t.espera_falla();
  await t.elige('Fórmula', 'COUNTROWS'); await t.pulsa('Decírselo');
  await t.elige('Fórmula', 'DISTINCTCOUNT'); await t.pulsa('Decírselo'); await t.espera_falla();
  await t.elige('Fórmula', 'NOBLANK'); await t.pulsa('Decírselo'); await t.elige('Fórmula', 'COUNTBLANK'); await t.pulsa('Decírselo'); await t.espera_gana();
}
