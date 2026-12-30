import { suma } from './_comun.js';
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago'], DM = [31, 28, 31, 30, 31, 30, 31, 31], HOY = 17;
export default {
  id: 'bi-tiempo', titulo: 'Agosto parece una ruina', nivel: 3, requisitos: ['bi-fechas', 'bi-calculate'],
  persona: { nombre: 'Manu', oficio: 'dueño de un chiringuito', aspecto: { pelo: 'rizado', gorro: 'gorra' } },
  gancho: 'Hoy es 17 de agosto y el informe pone que voy un 35 % peor que el año pasado. ¡Pero si no me siento desde junio!',
  explicacion: ['Está comparando <b>17 días contra 31</b>. Dos periodos solo se comparan si duran lo mismo y caen en la misma época.', 'Ajusta la comparación hasta que sea justa.'],
  reto: { texto: 'Averigua cuánto ha crecido en lo que va de año, de forma justa', pista: 'Lo que va de año empieza el 1 de enero en los dos años y tiene que acabar el mismo día en los dos.' },
  montar(el, api) {
    const u = api.azar(21), base = [20, 22, 30, 45, 70, 130, 220, 260];
    const ayer = base.map((b, m) => Array.from({ length: DM[m] }, () => b * (.8 + u() * .4))), hoy = base.map((b, m) => Array.from({ length: m === 7 ? HOY : DM[m] }, () => b * 1.09 * (.8 + u() * .4)));
    const que = api.opciones(el, { etiqueta: 'Este año cuento', opciones: [['mes', 'Solo agosto'], ['ytd', 'Desde el 1 de enero']], valor: 'mes', cambia: () => pinta() });
    const con = api.opciones(el, { etiqueta: 'Y lo comparo con', opciones: [['antes', 'Los meses de antes'], ['ly', 'Lo mismo del año pasado']], valor: 'ly', cambia: () => pinta() });
    const fin = api.deslizador(el, { etiqueta: 'El año pasado cuento hasta el', min: 1, max: 31, paso: 1, valor: 31, formato: v => `${v} de agosto`, cambia: () => pinta() });
    const b = api.barras(el, { datos: [['Antes', 0], ['Ahora', 0]], formato: v => api.euros(v) }), cif = api.cifras(el, [{ id: 'd', etiqueta: 'Diferencia', valor: '' }]);
    const g = api.grafico(el, { x: [.5, 8.5], y: [0, 9000], ejeX: 'mes', ejeY: '€ al mes', alto: 200 });
    g.linea(ayer.map((d, m) => [m + 1, suma(d)]), { c: 'suave', ancho: 3 }); g.linea(hoy.map((d, m) => [m + 1, suma(d)]), { c: 'a', ancho: 4 }); g.texto(2, 7600, 'gris: año pasado · color: este año', { c: 'tinta' });
    const calc = () => {
      const ahora = que.valor === 'mes' ? suma(hoy[7]) : suma(hoy.flat());
      const antes = con.valor === 'antes' ? (que.valor === 'mes' ? suma(hoy[6]) : suma(hoy.slice(0, 7).flat())) : (que.valor === 'mes' ? 0 : suma(ayer.slice(0, 7).flat())) + suma(ayer[7].slice(0, fin.valor));
      return { ahora, antes, d: ahora / antes - 1 };
    };
    const pinta = () => { const r = calc(); b.poner([[con.valor === 'ly' ? 'Año pasado' : que.valor === 'mes' ? 'Julio' : 'Hasta julio', r.antes, 'suave'], ['Ahora', r.ahora, 'a']]); cif.poner('d', (r.d > 0 ? '+' : '') + api.pct(r.d, 1), r.d > 0 ? 'bien' : 'mal'); return r; };
    pinta();
    api.boton(el, { texto: 'Esta es la comparación justa', pulsa: () => {
      const r = pinta(), p = (r.d > 0 ? '+' : '') + api.pct(r.d, 1);
      if (con.valor === 'antes') api.falla(`${p}. En un chiringuito, julio y agosto no se comparan con los meses de antes: cada época vende lo suyo.`);
      else if (que.valor === 'mes') api.falla(`${p}. Solo hablas de agosto y Manu pregunta por lo que va de año.`);
      else if (fin.valor !== HOY) api.falla(`${p}. Este año llega hasta el 17 y el pasado hasta el ${fin.valor}: uno lleva ${Math.abs(fin.valor - HOY)} días ${fin.valor > HOY ? 'más' : 'menos'} de verano.`);
      else api.gana(`${p} en lo que va de año, del 1 de enero al 17 de agosto en los dos. Puede sentarse.`);
    } });
  },
  nombre: { es: 'Inteligencia de tiempo', en: 'time intelligence', texto: 'TOTALYTD acumula desde el 1 de enero. SAMEPERIODLASTYEAR lleva las mismas fechas al año anterior.' },
  formula: 'Año pasado = CALCULATE( TOTALYTD([Ventas], Fechas[Fecha]), SAMEPERIODLASTYEAR(Fechas[Fecha]) )',
  mas: 'TOTALQTD acumula el trimestre y TOTALMTD, el mes. DATESBETWEEN coge las fechas entre dos días. Todas necesitan una tabla de fechas con todos los días. Y ojo: si en pantalla tienes el mes entero, SAMEPERIODLASTYEAR trae el mes entero del año anterior, aunque el tuyo vaya por la mitad.',
  resumen: 'Compara periodos que duren lo mismo y caigan en la misma época del año.',
  llamadas: [{ texto: 'Cada día 5 el panel dice que las ventas del mes han caído un 80 %.', porque: 'Compara cinco días con un mes entero: hay que cortar el otro periodo en el mismo día.' }, { texto: 'Quiero ver lo acumulado del año al lado de lo que llevaba el año pasado por estas fechas.', porque: 'TOTALYTD y SAMEPERIODLASTYEAR hacen justo eso.' }],
  origen: ['BI 11', 'BI 13'], fuentes: ['https://dax.guide/sameperiodlastyear/', 'https://learn.microsoft.com/en-us/dax/totalqtd-function-dax'],
};
export async function prueba(t) {
  await t.pulsa('Esta es la comparación'); await t.espera_falla();
  await t.elige('Este año cuento', 'ytd'); await t.pulsa('Esta es la comparación'); await t.espera_falla();
  await t.desliza('El año pasado cuento', 17); await t.pulsa('Esta es la comparación'); await t.espera_gana();
}
