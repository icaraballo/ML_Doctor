import { suma } from './_comun.js';
const ENE = { c: ['Producto', 'Uds'], f: [['Café', 40], ['Té', 12]] };
const FEB = { c: ['Producto', 'Uds', 'Oferta'], f: [['Café', 55], ['Cacao', 9, 'sí']] };
const PRE = { c: ['Producto', 'Precio'], f: [['Café', 3], ['Té', 2], ['Cacao', 5]] };
/** Anexar: filas debajo; las columnas se emparejan por nombre. */
const anexar = (A, B) => { const c = [...A.c, ...B.c.filter(x => !A.c.includes(x))]; return { c, f: [A, B].flatMap(T => T.f.map(r => c.map(k => r[T.c.indexOf(k)] ?? null))) }; };
/** Combinar (externa izquierda): columnas al lado, cruzando por una clave. */
const combinar = (A, B, k) => { const o = B.c.filter(x => x !== k); return { c: [...A.c, ...o.map(x => A.c.includes(x) ? x + ' (2)' : x)], f: A.f.flatMap(r => { const m = B.f.filter(b => b[B.c.indexOf(k)] === r[A.c.indexOf(k)]); return (m.length ? m : [[]]).map(b => [...r, ...o.map(x => b[B.c.indexOf(x)] ?? null)]); }) }; };
export default {
  id: 'bi-combinar', titulo: '¿Debajo o al lado?', nivel: 1, requisitos: [],
  persona: { nombre: 'Amparo', oficio: 'tendera de cafés', aspecto: { pelo: 'rizado', canas: true } },
  gancho: 'Tengo un papel con las ventas de enero, otro con las de febrero y otro con los precios. Quiero saber cuánto he ingresado.',
  explicacion: ['Dos tablas se pueden juntar de dos maneras: <b>una debajo de otra</b>, si cuentan lo mismo, o <b>una al lado de otra</b>, si una completa a la otra.', 'Prueba y mira qué tabla sale.'],
  reto: { texto: 'Junta las tres hojas en una tabla que dé los ingresos', pista: 'Enero y febrero son lo mismo en distinto mes. Los precios son un dato más de cada producto.' },
  montar(el, api) {
    api.tabla(el, { columnas: ['Enero', 'Uds'], filas: ENE.f }); api.tabla(el, { columnas: ['Febrero', 'Uds', 'Oferta'], filas: FEB.f.map(r => [r[0], r[1], r[2] || '']) }); api.tabla(el, { columnas: ['Producto', 'Precio'], filas: PRE.f.map(r => [r[0], api.euros(r[1])]) });
    const ops = [['lado', 'Al lado'], ['debajo', 'Debajo']];
    const a = api.opciones(el, { etiqueta: 'Enero con febrero', opciones: ops, valor: 'lado', cambia: () => pinta() });
    const b = api.opciones(el, { etiqueta: 'Y el resultado con los precios', opciones: ops, valor: 'debajo', cambia: () => pinta() });
    api.texto(el, '<b>Lo que queda:</b>');
    const t = api.tabla(el, { columnas: ['Producto'], filas: [] });
    const cif = api.cifras(el, [{ id: 'i', etiqueta: 'Ingresos según la tabla', valor: '' }]);
    function pinta() {
      const u = (x, A, B) => x === 'lado' ? combinar(A, B, 'Producto') : anexar(A, B), R = u(b.valor, u(a.valor, ENE, FEB), PRE);
      const iu = R.c.indexOf('Uds'), ip = R.c.indexOf('Precio'), v = suma(R.f.map(r => (r[iu] || 0) * (r[ip] || 0)));
      t.poner({ columnas: R.c, filas: R.f.map(r => r.map(x => x ?? '·')) }); cif.poner('i', api.euros(v)); return { v, R };
    }
    pinta();
    api.boton(el, { texto: 'Llevársela a Amparo', pulsa: () => {
      const { v } = pinta();
      if (a.valor === 'lado') api.falla(`Febrero ha quedado en otra columna y el cacao, que en enero no se vendió, ha desaparecido. La tabla dice ${api.euros(v)}.`);
      else if (b.valor === 'debajo') api.falla('Los precios han quedado como si fueran ventas: filas con precio y sin unidades. No hay nada que multiplicar.');
      else api.gana(`${api.euros(v)} entre los dos meses. La columna Oferta solo existía en febrero: en enero queda vacía y no pasa nada.`);
    } });
  },
  nombre: { es: 'Anexar y combinar', en: 'append / merge', texto: '<b>Anexar</b> pone filas debajo. <b>Combinar</b> añade columnas al lado, cruzando por una columna común.' },
  mas: 'Para anexar no hace falta que las tablas tengan las mismas columnas: Power Query las empareja por el nombre y deja vacío lo que falte. Ojo entonces con «Uds» y «Unidades»: serían dos columnas distintas.',
  resumen: 'Mismo tipo de dato: anexar, debajo. Dato que completa a otro: combinar, al lado.',
  llamadas: [{ texto: 'Tengo doce archivos de ventas, uno por mes, y quiero uno solo del año.', porque: 'Todos cuentan lo mismo: se anexan, uno debajo de otro.' }, { texto: 'En una hoja tengo los pedidos y en otra la dirección de cada cliente. Quiero verlas juntas.', porque: 'Una completa a la otra: se combinan por el código de cliente.' }],
  origen: ['BI 6', 'BI 7'], fuentes: ['https://learn.microsoft.com/en-us/power-query/append-queries', 'https://learn.microsoft.com/power-query/merge-queries-overview'],
};
export async function prueba(t) {
  await t.pulsa('Llevársela a Amparo'); await t.espera_falla();
  await t.elige('Enero con febrero', 'debajo'); await t.pulsa('Llevársela a Amparo'); await t.espera_falla();
  await t.elige('Y el resultado con los precios', 'lado'); await t.pulsa('Llevársela a Amparo'); await t.espera_gana();
}
