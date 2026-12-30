import { distintos } from './_comun.js';
const COL = ['Código', 'Alta', 'Cuota', 'Ciudad'];
const F = [
  ['101', '12/01/2026', '39', 'Vigo'], ['102', '15/01/2026', '39', 'Vigo'], ['103', '31/02/2026', '39', 'Lugo'],
  ['104', '03/02/2026', '3900', 'Vigo'], ['105', '10/02/2026', '', 'Vigo'], ['106', '11/02/2026', '29', 'Lugo'],
  ['102', '15/01/2026', '39', 'Vigo'], ['107', '20/02/2026', 'veintinueve', 'Lugo'], ['108', '22/02/2026', '29', 'Vigo'],
];
const fechaMal = t => { const [d, m, a] = t.split('/').map(Number), f = new Date(a, m - 1, d); return f.getMonth() !== m - 1; };
const MALAS = { '2-1': 'el 31 de febrero no existe', '3-2': 'una cuota de 3.900 € es un 39 con dos ceros de más', '4-2': 'hay una cuota vacía', '7-2': '«veintinueve» es texto y no se puede sumar' };
export default {
  id: 'bi-perfil', titulo: 'Algo huele mal en esta tabla', nivel: 1, requisitos: [],
  persona: { nombre: 'Rubén', oficio: 'dueño de un gimnasio', aspecto: { pelo: 'corto', barba: true } },
  gancho: 'El programa dice que ingreso 4.114 euros al mes. Tengo ocho socios que pagan entre 29 y 39. No me salen las cuentas.',
  explicacion: ['Antes de sumar nada, mira cada columna: qué tipo de dato lleva, cuántos huecos hay, qué valores se repiten y cuáles se salen de lo normal.'],
  reto: { texto: 'Señala las 5 celdas que estropean la cuenta', pista: 'Mira el resumen de cada columna. Si Código tiene menos valores distintos que filas, alguien está dos veces.' },
  montar(el, api) {
    const sel = new Set();
    let col = 0;
    const res = api.cifras(el, [{ id: 'v', etiqueta: 'Vacías', valor: '' }, { id: 'e', etiqueta: 'No encajan con el tipo', valor: '' }, { id: 'd', etiqueta: 'Distintos', valor: '' }, { id: 'r', etiqueta: 'De menor a mayor', valor: '' }]);
    const perfil = () => {
      const v = F.map(f => f[col]), ll = v.filter(Boolean);
      const err = col === 1 ? ll.filter(fechaMal).length : col === 2 ? ll.filter(x => Number.isNaN(+x)).length : 0;
      const n = ll.filter(x => !Number.isNaN(+x)).map(Number);
      res.poner('v', String(v.length - ll.length), v.length > ll.length ? 'mal' : '');
      res.poner('e', String(err), err ? 'mal' : '');
      res.poner('d', `${distintos(ll).length} en ${v.length} filas`, col === 0 && distintos(ll).length < v.length ? 'mal' : '');
      res.poner('r', n.length ? `${api.num(Math.min(...n), 0)} a ${api.num(Math.max(...n), 0)}` : 'no son números');
    };
    api.opciones(el, { etiqueta: 'Resumen de la columna', opciones: COL.map((c, i) => [i, c]), valor: 0, cambia: v => { col = +v; perfil(); } });
    perfil();
    const t = api.tabla(el, { columnas: COL, filas: F, marca: (f, c) => sel.has(f + '-' + c) ? 'sel' : '', toca: (f, c) => { const k = f + '-' + c; sel.has(k) ? sel.delete(k) : sel.add(k); t.pintar(); api.decir(`Llevas ${sel.size} señaladas.`); } });
    api.boton(el, { texto: 'Estas son', pulsa: () => {
      const s = [...sel], rep = s.filter(k => k === '1-0' || k === '6-0'), bien = s.filter(k => MALAS[k]), sobra = s.filter(k => !MALAS[k] && k !== '1-0' && k !== '6-0');
      const total = bien.length + (rep.length ? 1 : 0);
      if (sobra.length) { const [f, c] = sobra[0].split('-'); api.falla(`«${F[f][c] || 'vacío'}» en ${COL[c]} no tiene nada raro. Llevas ${total} de 5 bien señaladas.`); }
      else if (total < 5) api.falla(`Has encontrado ${total} de 5. Pasa por el resumen de las cuatro columnas: lo que sale en rojo te dice dónde mirar.`);
      else api.gana('El 31 de febrero no existe, sobra un socio repetido, falta una cuota, otra está escrita con letras y otra lleva dos ceros de más.');
    } });
  },
  nombre: { es: 'Perfil de columnas', en: 'data profiling', texto: 'Power Query pone encima de cada columna cuántos datos son válidos, erróneos y vacíos, y cuántos valores distintos hay.' },
  mas: 'Se activa en la pestaña Vista: calidad, distribución y perfil de columna. «Distintos» cuenta cuántos valores diferentes hay; «únicos», los que salen una sola vez. Antes de rellenar un hueco, pregunta por qué falta: si siempre falta en la misma tienda, no es casualidad.',
  resumen: 'Antes de sumar una columna, mira sus tipos, sus huecos y sus repetidos.',
  llamadas: [{ texto: 'Me han pasado una lista de 5.000 clientes y no sé si fiarme. ¿Por dónde empiezo?', porque: 'El perfil te dice en segundos qué columnas traen huecos, errores o repetidos.' }],
  origen: ['BI 5', 'BI 4', 'BI 12'],
};
export async function prueba(t) {
  await t.elige('Resumen de la columna', 2);
  await t.toca_celda(3, 2); await t.pulsa('Estas son'); await t.espera_falla();
  await t.toca_celda(2, 1); await t.toca_celda(4, 2); await t.toca_celda(7, 2); await t.toca_celda(6, 0);
  await t.pulsa('Estas son'); await t.espera_gana();
}
