import { arbitro, minimos, media } from './_comun.js';
// metros, habitaciones, precio (miles). Los fallos están puestos a mano.
const F = [
  [62, 2, 148], [85, 3, 196], [90, 3, 210], [7.4, 2, 172], [110, 4, 251], [48, 1, 118],
  [85, 3, 196], [70, '', 164], [310, 7, 655], [95, 3, 2150], [55, 2, 133], [120, 4, 268],
];
const MAL = { '3,1': 'Un piso de 7,4 metros con dos habitaciones: falta un cero, son 74.', '6,0': 'La fila 7 es la fila 2 otra vez.', '7,2': 'Falta el número de habitaciones.', '9,3': '2.150 donde los demás rondan los 200: sobra un cero.' };
export default {
  id: 'ml-limpiar', titulo: 'La hoja que pasó el becario', nivel: 1, requisitos: ['ml-coste'],
  persona: { nombre: 'Pilar', oficio: 'gestora de pisos', aspecto: { pelo: 'corto', canas: true, gafas: true } },
  gancho: 'El becario pasó los pisos del papel al ordenador un viernes a las tres. Desde entonces el programa dice que un piso normal vale medio millón. Algo ha copiado mal.',
  explicacion: [
    'Un solo número mal copiado puede torcer todo el modelo, porque los fallos se elevan al cuadrado.',
    'Pero <b>raro no es lo mismo que equivocado</b>. Una mansión es rara y es verdad. Toca lo que esté mal, no lo que llame la atención.',
  ],
  reto: { texto: 'Marca los cuatro errores de la hoja, y solo esos', pista: 'Mira cada fila entera: ¿encajan los metros, las habitaciones y el precio entre sí? Las filas repetidas se marcan en la columna «Piso».' },
  montar(el, api) {
    const a = arbitro(api), sel = new Set();
    const cif = api.cifras(el, [{ id: 'v', etiqueta: 'un piso de 80 m² «vale»', valor: '' }, { id: 'n', etiqueta: 'casillas marcadas', valor: '0' }]);
    const precio = () => {
      const u = F.map((f, i) => [...f, i]).filter(f => ![0, 1, 2, 3].some(c => sel.has(`${f[3]},${c}`)));
      return minimos(u.map(f => [f[0]]), u.map(f => f[2])).f([80]);
    };
    const pinta = () => { cif.poner('v', `${api.num(precio(), 0)} mil €`); cif.poner('n', sel.size); };
    const t = api.tabla(el, { columnas: ['Piso', 'Metros', 'Hab.', 'Miles de €'], filas: F.map((f, i) => [`n.º ${i + 1}`, api.num(f[0], f[0] % 1 ? 1 : 0), f[1] === '' ? '¿?' : f[1], api.num(f[2], 0)]),
      toca: (i, c) => { const k = `${i},${c}`; sel.has(k) ? sel.delete(k) : sel.add(k); pinta(); }, marca: (i, c) => sel.has(`${i},${c}`) ? 'sel' : '' });
    pinta();
    api.boton(el, { texto: 'Limpiar lo marcado', pulsa: () => {
      const norm = new Set([...sel].map(k => k === '1,0' || k === '1,1' || /^6,/.test(k) ? '6,0' : k));
      const sobra = [...norm].filter(k => !MAL[k]), falta = Object.keys(MAL).filter(k => !norm.has(k));
      if (!sel.size) return api.decir('No has marcado nada. Toca las casillas que no te creas.');
      if (sobra.length) { const [i, c] = sobra[0].split(',').map(Number); return a.falla(i === 8 ? `La fila 9 es un chalé de 310 metros, 7 habitaciones y 655.000 €. Es raro, pero todo encaja: si lo borras, el modelo no sabrá nada de casas grandes.` : i === 3 || i === 7 || i === 9 ? `En la fila ${i + 1} hay algo mal, pero no es esa casilla. Compárala con las demás.` : `La fila ${i + 1} está bien: ${F[i][0]} metros por ${F[i][2]} mil € es lo que cuestan los demás.`); }
      if (falta.length) return a.falla(`Vas bien, pero ${falta.length === 1 ? 'queda 1 error' : `quedan ${falta.length} errores`}. Un piso de 80 metros sale por ${api.num(precio(), 0)} mil €.`);
      a.gana(`Con la hoja limpia, un piso de 80 metros sale por ${api.num(precio(), 0)} mil €. Con los errores salía por ${api.num(minimos(F.map(f => [f[0]]), F.map(f => f[2])).f([80]), 0)}. ${Object.values(MAL)[0]}`);
    } });
  },
  nombre: { es: 'Limpieza de datos', en: 'data cleaning', texto: 'Has encontrado un valor imposible, una fila repetida, un hueco y un cero de más, y has respetado un valor atípico (outlier) que era verdad.' },
  mas: 'Con los huecos hay tres salidas: preguntar el dato, quitar la fila o rellenarlo, por ejemplo con el valor del medio (la mediana). Si faltan muchos, añade una columna que diga «faltaba»: a veces que falte ya es una pista.',
  resumen: 'Lo imposible se corrige. Lo raro se comprueba. Un dato raro puede ser verdad.',
  llamadas: [{ texto: 'Mi previsión de ventas se ha vuelto loca y resulta que hay un pedido de 90.000 croquetas. ¿Será verdad?', porque: 'Antes de tocar el modelo hay que revisar la tabla.' }],
  origen: ['MD-Teoria-Que-Falta', 'BI 5'],
};
export async function prueba(t) {
  await t.toca_celda(8, 3); await t.pulsa('Limpiar lo marcado'); await t.espera_falla(); await t.toca_celda(8, 3);
  for (const k of Object.keys(MAL)) await t.toca_celda(...k.split(',').map(Number));
  await t.pulsa('Limpiar lo marcado'); await t.espera_gana();
}
