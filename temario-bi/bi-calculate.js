import { suma } from './_comun.js';
const PR = [['Café', 'Bebida', 120, 60], ['Té', 'Bebida', 40, 20], ['Zumo', 'Bebida', 40, 20], ['Tarta', 'Comida', 100, 50], ['Tostada', 'Comida', 100, 150]]; // Vigo, Lugo
const DEN = {
  nada: ['[Ventas]', 'Sin tocar el filtro'], prod: ['CALCULATE( [Ventas], REMOVEFILTERS(Producto) )', 'Quita el filtro de producto'],
  sel: ['CALCULATE( [Ventas], ALLSELECTED(Producto) )', 'Deja solo lo elegido en el filtro del informe'], todo: ['CALCULATE( [Ventas], REMOVEFILTERS( ) )', 'Quita todos los filtros'],
};
export default {
  id: 'bi-calculate', titulo: 'El porcentaje que siempre da 100', nivel: 3, requisitos: ['bi-contexto'],
  persona: { nombre: 'Sabela', oficio: 'encargada de dos cafeterías', aspecto: { pelo: 'moño' } },
  gancho: 'Quiero saber qué parte de la venta es cada producto. Me sale 100 % en todos. ¡En todos! El café es el 100 % del café, claro.',
  explicacion: ['Para el porcentaje hacen falta dos números: lo que vende el producto y <b>lo que se vende en total</b>. Pero la fila del café solo ve café.', 'CALCULATE cambia las condiciones antes de calcular. Elige cuáles quitas.'],
  reto: { texto: 'Responde a las dos peticiones de Sabela', pista: 'Prueba cada fórmula con los dos filtros puestos y mira cuánto suma la columna.' },
  montar(el, api) {
    let fase = 0;
    const PET = [['<b>1.</b> Con Vigo elegido, qué parte de <b>todo lo que se vende en Vigo</b> es cada producto, aunque solo mire las bebidas.', { ciu: 'Vigo', beb: true }, 'prod'], ['<b>2.</b> Con Vigo y solo bebidas, qué parte <b>de esas bebidas</b> es cada una. Que sumen 100 %.', { ciu: 'Vigo', beb: true }, 'sel']];
    const enc = api.texto(el, PET[0][0]);
    const c = api.opciones(el, { etiqueta: 'Ciudad', opciones: [['Todas', 'Todas'], ['Vigo', 'Vigo'], ['Lugo', 'Lugo']], valor: 'Todas', cambia: () => pinta() });
    const b = api.interruptor(el, { etiqueta: 'Filtro: solo bebidas', valor: false, cambia: () => pinta() });
    const d = api.opciones(el, { etiqueta: 'Dividir [Ventas] entre', opciones: Object.entries(DEN).map(([k, v]) => [k, v[0]]), valor: 'nada', cambia: k => { pinta(); api.decir(DEN[k][1] + '.'); } });
    const t = api.tabla(el, { columnas: ['Producto', 'Ventas', '% del total'], filas: [] });
    const venta = (p, ciu) => ciu === 'Vigo' ? p[2] : ciu === 'Lugo' ? p[3] : p[2] + p[3];
    const pct = (p, den, ciu, beb) => { const L = beb ? PR.filter(q => q[1] === 'Bebida') : PR; return venta(p, ciu) / { nada: venta(p, ciu), prod: suma(PR.map(q => venta(q, ciu))), sel: suma(L.map(q => venta(q, ciu))), todo: suma(PR.map(q => venta(q, 'Todas'))) }[den]; };
    function pinta() {
      const L = b.valor ? PR.filter(p => p[1] === 'Bebida') : PR, P = L.map(p => pct(p, d.valor, c.valor, b.valor));
      t.poner({ filas: [...L.map((p, i) => [p[0], api.euros(venta(p, c.valor)), api.pct(P[i], 0)]), ['<b>Suman</b>', api.euros(suma(L.map(p => venta(p, c.valor)))), api.pct(suma(P), 0)]] });
    }
    pinta();
    api.boton(el, { texto: 'Enseñárselo', pulsa: () => {
      const [, f, buena] = PET[fase], cafe = k => api.pct(pct(PR[0], k, f.ciu, f.beb), 0); c.poner(f.ciu); b.poner(f.beb); pinta();
      if (d.valor === buena) {
        if (fase) return api.gana(`El café es el ${cafe('sel')} de las bebidas de Vigo y el ${cafe('prod')} de todo lo que se vende allí. Dos preguntas, dos denominadores.`);
        fase = 1; enc.poner(PET[1][0]); return api.decir(`El café es el ${cafe('prod')} de todo Vigo. Va la segunda.`, 'bien');
      }
      api.falla({ nada: 'Cada producto dividido entre sí mismo: 100 % en todas las filas.', todo: `Al café le sale un ${cafe('todo')}, porque también has quitado el filtro de la ciudad: lo compara con Vigo y Lugo juntas.`, sel: `Al café le sale un ${cafe('sel')}: solo lo compara con las bebidas, y pide compararlo con todo Vigo.`, prod: `Suman ${api.pct(suma(PR.slice(0, 3).map(p => pct(p, 'prod', 'Vigo', true))), 0)}, porque el total sigue incluyendo la comida que no está en pantalla.` }[d.valor]);
    } });
  },
  nombre: { es: 'CALCULATE', en: 'CALCULATE', texto: 'Calcula una medida <b>cambiando los filtros</b> que tiene encima. Es la función más importante de DAX.' },
  formula: '% = DIVIDE( [Ventas], CALCULATE( [Ventas], REMOVEFILTERS(Producto) ) )',
  mas: 'REMOVEFILTERS quita filtros. ALL hace lo mismo dentro de CALCULATE y además sirve para devolver una tabla entera. ALLSELECTED quita lo que pone la fila del gráfico, pero respeta lo que ha elegido la persona en los filtros.',
  resumen: 'CALCULATE cambia los filtros antes de calcular: para un porcentaje, quita el de la fila en el divisor.',
  llamadas: [{ texto: 'Quiero comparar cada tienda con la cadena entera, pero en cada fila solo tengo los datos de esa tienda.', porque: 'CALCULATE con REMOVEFILTERS te da el total de la cadena en cada fila.' }],
  origen: ['BI 10', 'BI 11', 'MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-us/dax/calculate-function-dax', 'https://learn.microsoft.com/en-us/dax/removefilters-function-dax'],
};
export async function prueba(t) {
  await t.pulsa('Enseñárselo'); await t.espera_falla();
  await t.elige('Dividir', 'todo'); await t.pulsa('Enseñárselo'); await t.espera_falla();
  await t.elige('Dividir', 'prod'); await t.pulsa('Enseñárselo'); await t.elige('Dividir', 'sel'); await t.pulsa('Enseñárselo'); await t.espera_gana();
}
