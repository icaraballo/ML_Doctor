import { suma } from './_comun.js';
const V = [['Vigo', 'ene', 'Café', 20], ['Vigo', 'ene', 'Té', 10], ['Lugo', 'ene', 'Café', 15], ['Vigo', 'feb', 'Café', 25], ['Lugo', 'feb', 'Té', 30], ['Vigo', 'feb', 'Té', 5], ['Lugo', 'feb', 'Café', 10], ['Lugo', 'ene', 'Té', 40]];
const CI = ['Vigo', 'Lugo', 'Total'], ME = ['ene', 'feb', 'Total'];
const RONDA = [[0, 0, null], [2, 1, null], [1, 2, 'Café'], [2, 2, 'Té']];
const entra = (v, [c, m, p]) => (c === 2 || v[0] === CI[c]) && (m === 2 || v[1] === ME[m]) && (!p || v[2] === p);
export default {
  id: 'bi-contexto', titulo: 'Cada casilla mira sus filas', nivel: 2, requisitos: ['bi-medida'],
  persona: { nombre: 'Fina', oficio: 'contable de dos cafeterías', aspecto: { pelo: 'corto', canas: true, gafas: true } },
  gancho: 'Una sola fórmula, SUM de importe, y en cada casilla sale un número distinto. ¿Quién decide qué se suma en cada sitio? ¡No me fío!',
  explicacion: ['Antes de calcular, cada casilla <b>se queda solo con sus filas</b>: las de su ciudad, su mes y lo que hayas puesto en el filtro. Luego suma.'],
  reto: { texto: 'Haz de Power BI: toca las filas que entran en la casilla marcada, cuatro veces', pista: 'Lee la casilla en voz alta: ciudad, mes y filtro. Si pone Total, esa condición no existe.' },
  montar(el, api) {
    let k = 0; const sel = new Set(), enc = api.texto(el, '');
    const mt = api.tabla(el, { columnas: ['', ...ME], filas: [], marca: (f, c) => f === RONDA[k][0] && c === RONDA[k][1] + 1 ? 'sel' : '' });
    api.texto(el, 'La tabla de ventas. Toca las filas:');
    const tv = api.tabla(el, { columnas: ['Ciudad', 'Mes', 'Prod.', '€'], filas: V, marca: f => sel.has(f) ? 'sel' : '', toca: f => { sel.has(f) ? sel.delete(f) : sel.add(f); cif.poner('s', api.euros(suma([...sel].map(i => V[i][3])))); } });
    const cif = api.cifras(el, [{ id: 's', etiqueta: 'Suma de lo que has tocado', valor: '0 €' }]);
    const ver = (todo = false) => { const p = RONDA[k][2]; enc.poner(`Filtro del informe: <b>${p ? 'solo ' + p : 'ninguno'}</b>. Casilla: <b>${CI[RONDA[k][0]]}, ${ME[RONDA[k][1]]}</b>.`); mt.poner({ filas: CI.map((c, i) => [c, ...ME.map((_, j) => i === RONDA[k][0] && j === RONDA[k][1] && !todo ? '?' : api.euros(suma(V.filter(v => entra(v, [i, j, p])).map(v => v[3]))))]) }); };
    ver();
    api.boton(el, { texto: 'Esto es lo que suma', pulsa: () => {
      const bien = V.map((v, i) => entra(v, RONDA[k]) ? i : -1).filter(i => i >= 0), falta = bien.filter(i => !sel.has(i)), sobra = [...sel].filter(i => !bien.includes(i));
      if (sobra.length) return api.falla(`Sobra la fila «${V[sobra[0]].slice(0, 3).join(', ')}»: no cumple lo que pide la casilla.`);
      if (falta.length) return api.falla(`Suman ${api.euros(suma([...sel].map(i => V[i][3])))}, y ${falta.length === 1 ? 'falta una fila' : `faltan ${falta.length} filas`}.`);
      const s = api.euros(suma(bien.map(i => V[i][3])));
      if (k === RONDA.length - 1) { ver(true); return api.gana(`${s}. El total no va sumando casillas: vuelve a la tabla con menos condiciones. Aquí coincide; contando clientes distintos, no siempre.`); }
      k++; sel.clear(); tv.pintar(); cif.poner('s', '0 €'); ver(); api.decir(`${s}, exacto. Otra casilla.`, 'bien');
    } });
  },
  nombre: { es: 'Contexto de filtro', en: 'filter context', texto: 'Son todas las condiciones que tiene encima una casilla: la fila, la columna, el filtro de la página… La medida calcula solo con lo que queda.' },
  mas: 'Hay otro, el <b>contexto de fila</b> (<i>row context</i>): lo tienen las columnas calculadas y las funciones acabadas en X, que van fila a fila. Por eso el total de un recuento de clientes distintos puede ser menor que la suma de las filas: la misma persona compró en dos ciudades y en el total cuenta una vez.',
  resumen: 'Cada casilla filtra la tabla con sus condiciones y después calcula. El total también.',
  llamadas: [{ texto: 'La suma de clientes por tienda da 540 y el total del informe pone 480. ¿Está roto?', porque: 'No: el total se calcula aparte, sin el filtro de tienda, y no repite a quien compró en dos.' }],
  origen: ['BI 2', 'BI 10'], fuentes: ['https://www.sqlbi.com/articles/row-context-and-filter-context-in-dax/'],
};
export async function prueba(t) {
  await t.toca_celda(0, 0); await t.pulsa('Esto es lo que suma'); await t.espera_falla();
  await t.toca_celda(1, 0); await t.pulsa('Esto es lo que suma');
  for (const r of [[3, 4, 5, 6], [2, 6], [1, 4, 5, 7]]) { for (const i of r) await t.toca_celda(i, 0); await t.pulsa('Esto es lo que suma'); }
  await t.espera_gana();
}
