const T = [['Vigo', 'Eva', 20, 24, 31], ['Lugo', 'Iago', 18, 17, 15]], ABR = [35, 13];
const BASE = ['Tienda', 'Jefe', 'Ene', 'Feb', 'Mar'];
export default {
  id: 'bi-ancho', titulo: 'Un mes en cada columna', nivel: 1, requisitos: [],
  persona: { nombre: 'Iago', oficio: 'encargado de una tienda de bicis', aspecto: { pelo: 'rizado' } },
  gancho: 'Quiero una línea por tienda con los meses abajo. Pero cada mes es una columna, y cuando llega uno nuevo tengo que rehacerlo todo.',
  explicacion: ['Para dibujar «mes» hace falta <b>una columna que se llame Mes</b>. Se consigue tumbando las columnas de los meses: sus nombres pasan a ser filas.', 'Dile qué columnas marcas y qué se hace con ellas. Luego dale a «Llega abril».'],
  reto: { texto: 'Que el gráfico salga bien y que abril entre solo', pista: 'Los meses cambian; la tienda y el jefe, no. Marca lo que nunca va a cambiar.' },
  montar(el, api) {
    let abril = false, marcadas = [];
    const f = api.fichas(el, { etiqueta: 'Columnas marcadas', fichas: BASE.map(c => [c, c]), varias: true, cambia: l => { marcadas = l; pinta(); } });
    const modo = api.opciones(el, { etiqueta: 'Qué hago con ellas', opciones: [['solo', 'Tumbar solo las marcadas'], ['resto', 'Dejarlas fijas y tumbar el resto']], valor: 'solo', cambia: () => pinta() });
    const tabla = api.tabla(el, { columnas: BASE, filas: T });
    const g = api.grafico(el, { x: [.7, 4.6], y: [0, 40], ejeX: 'mes (1 = enero)', ejeY: 'bicis vendidas', alto: 200 });
    function pinta() {
      const cols = abril ? [...BASE, 'Abr'] : BASE, filas = T.map((r, i) => abril ? [...r, ABR[i]] : r);
      const tumba = cols.filter(c => modo.valor === 'solo' ? marcadas.includes(c) : !marcadas.includes(c)), fijas = cols.filter(c => !tumba.includes(c));
      const nada = !marcadas.length;
      const largo = nada ? [] : filas.flatMap(r => tumba.map(c => [...fijas.map(k => r[cols.indexOf(k)]), c, r[cols.indexOf(c)]]));
      tabla.poner(nada ? { columnas: cols, filas } : { columnas: [...fijas, 'Mes', 'Bicis'], filas: largo });
      g.limpiar();
      const malas = tumba.filter(c => c === 'Tienda' || c === 'Jefe'), fuera = cols.slice(2).filter(c => !tumba.includes(c));
      if (!nada && !malas.length) T.forEach((r, i) => { const p = cols.slice(2).map((c, k) => [k + 1, filas[i][k + 2], c]).filter(x => tumba.includes(x[2])); g.linea(p.map(x => [x[0], x[1]]), { c: i ? 'b' : 'a', ancho: 3 }); g.puntos(p.map(x => [x[0], x[1], i ? 'b' : 'a']), { r: 5 }); if (p.length) g.texto(p.at(-1)[0] + .1, p.at(-1)[1] - 1, r[0], { c: i ? 'b' : 'a' }); });
      return { nada, malas, fuera, n: largo.length };
    }
    pinta();
    api.boton(el, { texto: 'Llega abril', pulsa: () => {
      abril = true; const r = pinta();
      if (r.nada) api.falla('Sigue habiendo una columna por mes, así que no hay nada que poner en el eje. Marca columnas y túmbalas.');
      else if (r.malas.length) api.falla(`Has tumbado también ${r.malas.join(' y ')}. Ahora en Bicis pone «${r.malas[0] === 'Tienda' ? 'Vigo' : 'Eva'}», y eso no se puede dibujar.`);
      else if (r.fuera.length) api.falla(`${r.fuera.join(' y ')} se ha quedado como columna aparte y no sale en el gráfico. El mes que viene te pasará lo mismo.`);
      else api.gana(`Abril ha entrado sin tocar nada: ${r.n} filas, dos tiendas por cuatro meses.`);
      abril = false;
    } });
  },
  nombre: { es: 'Anular dinamización de columnas', en: 'unpivot', texto: 'Has pasado la tabla de formato ancho, cómodo para leer, a formato largo, cómodo para el ordenador.' },
  mas: 'Lo contrario se llama dinamizar o columna dinámica (<i>pivot</i>): los valores de una columna se convierten en columnas y hay que decir cómo se resumen (suma, media…). Transponer es otra cosa: gira la tabla entera y cambia filas por columnas.',
  resumen: 'Un dato por fila y una columna Mes: así lo nuevo entra solo en el gráfico.',
  llamadas: [{ texto: 'Mi Excel tiene una columna por año, de 2015 a 2026, y no consigo hacer un gráfico con los años abajo.', porque: 'Hay que tumbar las columnas de los años para tener una sola columna Año.' }],
  origen: ['BI 6'],
};
export async function prueba(t) {
  for (const c of ['Ene', 'Feb', 'Mar']) await t.ficha(c);
  await t.pulsa('Llega abril'); await t.espera_falla();
  for (const c of ['Ene', 'Feb', 'Mar']) await t.ficha(c);
  await t.ficha('Tienda'); await t.ficha('Jefe'); await t.elige('Qué hago con ellas', 'resto');
  await t.pulsa('Llega abril'); await t.espera_gana();
}
