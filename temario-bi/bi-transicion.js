import { suma, media } from './_comun.js';
const V = [['lun', 20], ['lun', 35], ['lun', 5], ['mar', 40], ['mié', 25], ['mié', 25], ['jue', 90]], DIAS = ['lun', 'mar', 'mié', 'jue'], TOT = suma(V.map(v => v[1]));
export default {
  id: 'bi-transicion', titulo: 'Todos los días venden lo mismo', nivel: 4, requisitos: ['bi-calculate'],
  persona: { nombre: 'Elías', oficio: 'dueño de un puesto de churros', aspecto: { gorro: 'cocina' } },
  gancho: 'Quiero mi venta media por día. He puesto que recorra los días y sume, y me dice que cada día vendo 240 euros. ¡Eso es la semana entera!',
  explicacion: ['AVERAGEX va fila por fila y hace una cuenta en cada una. Pero <b>estar en la fila del lunes no filtra las ventas del lunes</b>.', 'Hay que convertir esa fila en filtro. Prueba qué recorre y qué cuenta hace.'],
  reto: { texto: 'Consigue la venta media por día', pista: 'Mira la columna de cada paso: el lunes son 60 €. Y piensa qué hay en cada fila: ¿un día o un ticket?' },
  montar(el, api) {
    api.tabla(el, { columnas: ['Ticket de', '€'], filas: V });
    const q = api.opciones(el, { etiqueta: 'AVERAGEX recorre', opciones: [['V', 'Ventas (un ticket por fila)'], ['D', 'Días (un día por fila)']], valor: 'V', cambia: () => pinta() });
    const e = api.opciones(el, { etiqueta: 'Y en cada fila calcula', opciones: [['sum', 'SUM(Ventas[€])'], ['calc', 'CALCULATE( SUM(Ventas[€]) )']], valor: 'sum', cambia: () => pinta() });
    const t = api.tabla(el, { columnas: ['Fila', 'Sale'], filas: [] }), cif = api.cifras(el, [{ id: 'm', etiqueta: 'La media', valor: '' }]);
    // La transición filtra Ventas por todas las columnas de la fila: dos tickets idénticos se confunden.
    const pasos = () => (q.valor === 'V' ? V.map(v => [v[0] + ', ' + v[1] + ' €', w => w[0] === v[0] && w[1] === v[1]]) : DIAS.map(d => [d, w => w[0] === d])).map(([n, f]) => [n, e.valor === 'sum' ? TOT : suma(V.filter(f).map(w => w[1]))]);
    const pinta = () => { const P = pasos(); t.poner({ filas: P.map(p => [p[0], api.euros(p[1])]) }); const m = media(P.map(p => p[1])); cif.poner('m', api.num(m, 1) + ' €'); return m; };
    pinta();
    api.boton(el, { texto: 'Apuntarlo en la pared', pulsa: () => {
      const m = pinta();
      if (e.valor === 'sum') api.falla(`Cada fila da ${api.euros(TOT)}, la semana entera. La cuenta sabe en qué fila está, pero no ha filtrado nada.`);
      else if (q.valor === 'V') api.falla(`${api.num(m, 1)} € es la media por ticket, y encima los dos tickets iguales del miércoles se han sumado juntos dos veces.`);
      else api.gana(`${api.euros(m)} de media: lunes 60, martes 40, miércoles 50 y jueves 90.`);
    } });
  },
  nombre: { es: 'Transición de contexto', en: 'context transition', texto: 'CALCULATE convierte la fila en la que estás en un filtro. Una medida ya hecha lo hace sola, sin escribir CALCULATE.' },
  formula: 'Media diaria = AVERAGEX( Días, [Ventas] )',
  mas: 'Las funciones acabadas en X (SUMX, AVERAGEX, RANKX…) recorren una tabla. Si no tienes tabla de días, puedes fabricarla dentro de la fórmula con VALUES o SUMMARIZE, que devuelve los grupos que le pidas. ADDCOLUMNS le añade columnas calculadas a esa tabla.',
  resumen: 'Estar en una fila no filtra. CALCULATE, o una medida, convierte la fila en filtro.',
  llamadas: [{ texto: 'He hecho una columna con SUM en la tabla de clientes y todos tienen comprado lo mismo: el total de la empresa.', porque: 'Falta CALCULATE para que la fila del cliente filtre sus compras.' }],
  origen: ['BI 10', 'BI 11', 'MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-us/dax/calculate-function-dax', 'https://www.sqlbi.com/articles/understanding-context-transition-in-dax/'],
};
export async function prueba(t) {
  await t.elige('AVERAGEX recorre', 'D'); await t.pulsa('Apuntarlo'); await t.espera_falla();
  await t.elige('AVERAGEX recorre', 'V'); await t.elige('Y en cada fila', 'calc'); await t.pulsa('Apuntarlo'); await t.espera_falla();
  await t.elige('AVERAGEX recorre', 'D'); await t.pulsa('Apuntarlo'); await t.espera_gana();
}
