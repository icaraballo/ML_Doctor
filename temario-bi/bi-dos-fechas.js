const MES = ['abr', 'may', 'jun', 'jul'];
// [mes de pedido, mes de entrega, muebles]
const P = [[0, 0, 4], [0, 1, 6], [1, 1, 5], [1, 2, 18], [1, 2, 9], [1, 3, 4], [2, 2, 7], [2, 3, 6], [3, 3, 8], [0, 2, 3]];
export default {
  id: 'bi-dos-fechas', titulo: 'Pedido en mayo, entregado en junio', nivel: 3, requisitos: ['bi-relaciones', 'bi-fechas'],
  persona: { nombre: 'Xoán', oficio: 'jefe de reparto de muebles', aspecto: { gorro: 'gorra', barba: true } },
  gancho: 'El informe dice que mi mes fuerte es mayo. Pero en mayo mis repartidores jugaban a las cartas. ¡Los sofás se entregan después!',
  explicacion: ['Cada pedido tiene dos fechas: cuándo se pide y cuándo se entrega. Entre dos tablas <b>solo puede haber una relación activa</b>. La otra se queda dormida hasta que una medida la despierta.'],
  reto: { texto: 'Pon en el mismo gráfico lo pedido y lo entregado, y toca el mes en que más camiones hacen falta', pista: 'Deja una medida tal cual. En la otra, despierta la relación dormida.' },
  montar(el, api) {
    api.tabla(el, { columnas: ['Pedido', 'Entrega', 'Muebles'], filas: P.slice(0, 6).map(p => [MES[p[0]], MES[p[1]], p[2]]) }); api.texto(el, '<small>Y cuatro pedidos más.</small>');
    const activa = api.opciones(el, { etiqueta: 'Relación activa', opciones: [['0', 'Fecha de pedido'], ['1', 'Fecha de entrega'], ['x', 'Las dos']], valor: '0', cambia: () => pinta() });
    const ops = [['sum', 'SUM(Muebles)'], ['use', 'CALCULATE( SUM(Muebles), USERELATIONSHIP(la dormida) )']];
    const m1 = api.opciones(el, { etiqueta: 'Medida «Pedidos»', opciones: ops, valor: 'sum', cambia: () => pinta() }), m2 = api.opciones(el, { etiqueta: 'Medida «Entregados»', opciones: ops, valor: 'sum', cambia: () => pinta() });
    const que = m => m.valor === 'sum' ? +activa.valor : 1 - activa.valor, porMes = k => MES.map((_, i) => P.filter(p => p[k] === i).reduce((s, p) => s + p[2], 0));
    const REAL = [porMes(0), porMes(1)];
    const g = api.barras(el, { max: 40, formato: v => api.num(v, 0), datos: MES.flatMap(m => [[m + ' pide', 0], [m + ' entrega', 0]]), toca: i => {
      const mes = i >> 1;
      if (activa.valor === 'x') return api.falla('Power BI no deja tener dos relaciones activas entre las mismas tablas: no sabría por cuál llevar el filtro.');
      if (que(m1) !== 0) return api.falla('La medida «Pedidos» está contando por fecha de entrega.');
      if (que(m2) !== 1) return api.falla('Las dos barras salen iguales: «Entregados» sigue contando por la fecha en que se pidió.');
      const max = REAL[1].indexOf(Math.max(...REAL[1]));
      if (mes !== max) return api.falla(`En ${MES[mes]} se entregan ${REAL[1][mes]} muebles y hay otro mes con ${REAL[1][max]}.`);
      api.gana(`En junio se entregan ${REAL[1][2]} muebles y solo se piden ${REAL[0][2]}. Los camiones, en junio.`);
    } });
    function pinta() {
      if (activa.valor === 'x') { g.poner(MES.flatMap(m => [[m + ' pide', 0], [m + ' entrega', 0]])); api.decir('Power BI deja una de las dos en línea discontinua: no puede haber dos activas.', 'mal'); return; }
      const a = porMes(que(m1)), b = porMes(que(m2)); g.poner(MES.flatMap((m, i) => [[m + ' pide', a[i], 'b'], [m + ' entrega', b[i], 'a']]));
    }
    pinta(); api.texto(el, 'Cuando lo tengas, <b>toca una barra</b> del mes con más reparto.');
  },
  nombre: { es: 'Relación inactiva', en: 'USERELATIONSHIP', texto: 'USERELATIONSHIP despierta una relación dormida, solo para esa medida.' },
  formula: 'Entregados = CALCULATE( SUM(Pedidos[Muebles]), USERELATIONSHIP(Pedidos[Entrega], Fechas[Fecha]) )',
  mas: 'La otra salida es tener dos tablas de fechas, «Fecha de pedido» y «Fecha de entrega». Ocupa un poco más, pero puedes filtrar por las dos a la vez. Es lo que suele recomendar Microsoft cuando una dimensión hace dos papeles.',
  resumen: 'Dos fechas en la misma tabla: una relación activa y la otra se despierta con USERELATIONSHIP.',
  llamadas: [{ texto: 'Tengo fecha de factura y fecha de cobro. Solo me sale el gráfico por fecha de factura.', porque: 'La relación con la fecha de cobro está dormida: hay que activarla en la medida.' }],
  origen: ['BI 8', 'BI 9'], fuentes: ['https://learn.microsoft.com/en-us/power-bi/guidance/star-schema', 'https://learn.microsoft.com/en-us/dax/userelationship-function-dax'],
};
export async function prueba(t) {
  await t.toca_barra(2); await t.espera_falla();
  await t.elige('Medida «Entregados»', 'use'); await t.toca_barra(3); await t.espera_falla();
  await t.toca_barra(5); await t.espera_gana();
}
