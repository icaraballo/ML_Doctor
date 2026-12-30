import { suma, media } from './_comun.js';
// [sección, unidades, precio, coste]
const V = [['Accesorios', 40, 10, 4], ['Accesorios', 25, 8, 3], ['Accesorios', 30, 12, 5], ['Bicis', 6, 900, 810], ['Bicis', 4, 1200, 1100], ['Taller', 0, 35, 10]];
const SEC = ['Accesorios', 'Bicis', 'Taller'];
const ARR = { media: ['AVERAGE( Margen % de cada fila )', F => media(F.map(f => (f[2] - f[3]) / f[2]))], precio: ['SUM(Precio) − SUM(Coste)', F => suma(F.map(f => f[2] - f[3]))], x: ['SUMX( Ventas, Unidades × (Precio − Coste) )', F => suma(F.map(f => f[1] * (f[2] - f[3])))] };
const ABA = { uno: ['nada', () => 1], precio: ['SUM(Precio)', F => suma(F.map(f => f[2]))], x: ['SUMX( Ventas, Unidades × Precio )', F => suma(F.map(f => f[1] * f[2]))] };
const REAL = F => { const v = ABA.x[1](F); return v ? ARR.x[1](F) / v : null; };
export default {
  id: 'bi-medida', titulo: 'El margen que no cuadra', nivel: 2, requisitos: [],
  persona: { nombre: 'Gorka', oficio: 'dueño de una tienda de bicis', aspecto: { barba: true, gorro: 'gorra' } },
  gancho: 'El informe dice que gano un 45 % de cada venta. Si fuera verdad, estaría en la playa. Vendo muchos timbres, sí, pero el dinero está en las bicis.',
  explicacion: ['Un timbre deja el 60 % y una bici, el 10 %. Si haces la <b>media de los porcentajes</b>, pesan igual. Pero una bici mueve cien veces más dinero.', 'Monta la cuenta con lo de arriba, lo de abajo y cómo se divide.'],
  reto: { texto: 'Que el margen coincida con el de la caja en las tres secciones y en el total', pista: 'Beneficio total entre venta total, con las unidades dentro. Y fíjate en Taller, que aún no ha vendido nada.' },
  montar(el, api) {
    api.tabla(el, { columnas: ['Sección', 'Uds', 'Precio', 'Coste'], filas: V });
    const a = api.opciones(el, { etiqueta: 'Arriba', opciones: Object.entries(ARR).map(([k, v]) => [k, v[0]]), valor: 'media', cambia: () => pinta() });
    const b = api.opciones(el, { etiqueta: 'Dividido entre', opciones: Object.entries(ABA).map(([k, v]) => [k, v[0]]), valor: 'uno', cambia: () => pinta() });
    const d = api.opciones(el, { etiqueta: 'La división se hace con', opciones: [['barra', 'La barra /'], ['divide', 'DIVIDE( )']], valor: 'barra', cambia: () => pinta() });
    const fm = v => v === null ? '(en blanco)' : Number.isNaN(v) ? 'NaN' : !Number.isFinite(v) ? 'Infinito' : Math.abs(v) > 5 ? api.num(v * 100, 0) + ' %' : api.pct(v, 1);
    const calc = F => { const x = ARR[a.valor][1](F), y = ABA[b.valor][1](F); return y === 0 && d.valor === 'divide' ? null : x / y; };
    const FIL = [...SEC.map(s => [s, V.filter(v => v[0] === s)]), ['Total', V]];
    const t = api.tabla(el, { columnas: ['Sección', 'Tu margen', 'La caja'], filas: [], marca: (f, c) => c === 1 ? (igual(calc(FIL[f][1]), REAL(FIL[f][1])) ? 'bien' : 'mal') : '' });
    const igual = (p, q) => p === q || (p !== null && q !== null && Math.abs(p - q) < 1e-6);
    function pinta() { t.poner({ filas: FIL.map(([s, F]) => [s, fm(calc(F)), fm(REAL(F))]) }); }
    pinta();
    api.boton(el, { texto: 'Fiarme de este margen', pulsa: () => {
      const mal = FIL.filter(([, F]) => !igual(calc(F), REAL(F))), tot = calc(V);
      if (!mal.length) api.gana(`Gana un ${fm(tot)} de lo que vende. La media de porcentajes decía ${fm(ARR.media[1](V))}.`);
      else if (mal.length === 1 && mal[0][0] === 'Taller') api.falla(`Las cuentas salen, pero en Taller pone «${fm(calc(mal[0][1]))}»: has dividido cero entre cero.`);
      else if (a.valor === 'media') api.falla(`Sale ${fm(tot)} y la caja dice ${fm(REAL(V))}. En una media de porcentajes, un timbre pesa como una bici.`);
      else if (a.valor === 'precio' || b.valor === 'precio') api.falla(`Sale ${fm(tot)} y la caja dice ${fm(REAL(V))}. Estás sumando precios de etiqueta sin mirar cuántas unidades se vendieron.`);
      else api.falla(`En el total sale ${fm(tot)} y la caja dice ${fm(REAL(V))}. Falta dividir entre lo vendido.`);
    } });
  },
  nombre: { es: 'Medida', en: 'measure', texto: 'Una <b>medida</b> se calcula en el momento, con las filas que haya en pantalla. Una <b>columna calculada</b> se calcula fila a fila al cargar los datos y ahí se queda.' },
  formula: 'Margen % = DIVIDE( SUMX(Ventas, Ventas[Uds] * (Ventas[Precio] − Ventas[Coste])), SUMX(Ventas, Ventas[Uds] * Ventas[Precio]) )',
  mas: 'SUM suma una columna que ya existe. SUMX recorre la tabla, hace la cuenta en cada fila y suma los resultados, sin crear una columna. Lo mismo con AVERAGE y AVERAGEX. DIVIDE devuelve vacío si el divisor es cero, en vez de un error. Las «medidas rápidas» de Power BI te escriben fórmulas de este tipo.',
  resumen: 'Los porcentajes no se promedian: divide el total de arriba entre el total de abajo, con una medida.',
  llamadas: [{ texto: 'Tengo la tasa de ocupación de cada hotel y hago la media, pero uno tiene 10 habitaciones y otro 400.', porque: 'Hay que sumar habitaciones ocupadas y dividir entre el total, no promediar porcentajes.' }, { texto: 'En mi panel sale «NaN» en los productos sin ventas.', porque: 'Una medida con DIVIDE deja esa casilla en blanco.' }],
  origen: ['BI 2', 'BI 10', 'MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-us/dax/divide-function-dax'],
};
export async function prueba(t) {
  await t.pulsa('Fiarme'); await t.espera_falla();
  await t.elige('Arriba', 'x'); await t.elige('Dividido entre', 'x'); await t.pulsa('Fiarme'); await t.espera_falla();
  await t.elige('La división se hace con', 'divide'); await t.pulsa('Fiarme'); await t.espera_gana();
}
