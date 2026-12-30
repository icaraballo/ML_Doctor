const M = [['octubre', 10, 2025, 62], ['noviembre', 11, 2025, 70], ['diciembre', 12, 2025, 118], ['enero', 1, 2026, 55], ['febrero', 2, 2026, 0], ['marzo', 3, 2026, 48], ['abril', 4, 2026, 66], ['mayo', 5, 2026, 81]];
const T = m => m[2] * 100 + m[1];
export default {
  id: 'bi-fechas', titulo: 'Abril va el primero', nivel: 1, requisitos: [],
  persona: { nombre: 'Jacobo', oficio: 'librero', aspecto: { pelo: 'calvo', gafas: true, barba: true } },
  gancho: 'Mi gráfico empieza en abril, sigue diciembre y luego enero. Y febrero, que cerré por obras, ni aparece. Parece que no pasó nada.',
  explicacion: ['Para el ordenador «abril» es una palabra, y las palabras van por orden alfabético. Hay que decirle <b>con qué número ordenarlas</b>.', 'Y si los meses salen de las ventas, un mes sin ventas no existe.'],
  reto: { texto: 'Que se lea la temporada entera, de octubre a mayo, con el cierre a la vista', pista: 'La temporada cruza dos años: el número del mes por sí solo pone enero antes que octubre.' },
  montar(el, api) {
    const o = api.opciones(el, { etiqueta: 'Ordenar los meses por', opciones: [['az', 'Nombre'], ['venta', 'Ventas'], ['num', 'Número de mes'], ['am', 'Año y mes']], valor: 'az', cambia: () => pinta() });
    const d = api.opciones(el, { etiqueta: 'Sacar los meses de', opciones: [['ventas', 'La tabla de ventas'], ['cal', 'Una tabla de fechas']], valor: 'ventas', cambia: () => pinta() });
    const lista = () => (d.valor === 'cal' ? [...M] : M.filter(m => m[3])).sort({ az: (a, b) => a[0].localeCompare(b[0], 'es'), venta: (a, b) => b[3] - a[3], num: (a, b) => a[1] - b[1], am: (a, b) => T(a) - T(b) }[o.valor]);
    const b = api.barras(el, { datos: M.map(m => [m[0], 0]), max: 120, formato: v => `${api.num(v, 0)} mil €` });
    const pinta = () => b.poner(lista().map(m => [m[0], m[3], m[3] ? 'b' : 'suave']));
    pinta();
    api.boton(el, { texto: 'Colgarlo en la librería', pulsa: () => {
      const L = lista(), orden = L.every((m, i) => !i || T(L[i - 1]) < T(m));
      if (!orden) api.falla(`Empieza por ${L[0][0]} y acaba en ${L.at(-1)[0]}. ${o.valor === 'num' ? 'Enero tiene el número 1, pero es de 2026: va después de diciembre de 2025.' : 'Así no se ve si la temporada fue a más o a menos.'}`);
      else if (L.length < 8) api.falla('El orden está bien, pero de enero salta a marzo. Quien lo lea no sabrá que febrero estuvo cerrado.');
      else api.gana('De octubre a mayo, con el pico de diciembre y el hueco de febrero donde tocan.');
    } });
  },
  nombre: { es: 'Tabla de fechas', en: 'date table', texto: 'Una tabla con todos los días seguidos, haya ventas o no. Mes, trimestre y año salen de ella.' },
  formula: 'Fechas = CALENDAR( DATE(2025,1,1), DATE(2026,12,31) )',
  mas: 'CALENDARAUTO hace lo mismo y deduce el principio y el final de los datos del modelo. Una tabla de fechas debe llevar años completos y marcarse como tal en Power BI. Con ella se montan jerarquías (año, trimestre, mes, día) para bajar de nivel en un gráfico. En «Ordenar por columna» eliges qué número manda.',
  resumen: 'Los meses se ordenan con un número y salen de una tabla de fechas con todos los días.',
  llamadas: [{ texto: 'En mi informe los días salen domingo, jueves, lunes, martes…', porque: 'Los ordena por el alfabeto: hay que ordenar el nombre con su número de día.' }, { texto: 'Los días que no vendo nada desaparecen del gráfico y parece que no paramos.', porque: 'Con una tabla de fechas salen todos los días, también los de cero.' }],
  origen: ['BI 1', 'BI 2', 'BI 8', 'BI 11'], fuentes: ['https://dax.guide/sameperiodlastyear/'],
};
export async function prueba(t) {
  await t.elige('Ordenar los meses por', 'num'); await t.pulsa('Colgarlo en la librería'); await t.espera_falla();
  await t.elige('Ordenar los meses por', 'am'); await t.pulsa('Colgarlo en la librería'); await t.espera_falla();
  await t.elige('Sacar los meses de', 'cal'); await t.pulsa('Colgarlo en la librería'); await t.espera_gana();
}
