import { suma } from './_comun.js';
const HOY = 12, META = 24000, CERRADO = new Set([1, 2, 8, 9, 15, 22, 29]); // noviembre de 2026: los domingos y dos lunes festivos
const ABIERTOS = Array.from({ length: 30 }, (_, i) => i + 1).filter(d => !CERRADO.has(d));
export default {
  id: 'bi-grano', titulo: 'El objetivo que se multiplica', nivel: 3, requisitos: ['bi-relaciones', 'bi-fechas'],
  persona: { nombre: 'Débora', oficio: 'jefa de tienda de deportes', aspecto: { pelo: 'largo' } },
  gancho: 'El objetivo del mes es 24.000 euros. El panel dice que son millones y que voy fatal. Hoy es día 12: ¿voy bien o voy mal?',
  explicacion: ['Las ventas están apuntadas <b>por ticket</b>. El objetivo, <b>por mes</b>. Si pegas el objetivo a cada ticket, se suma una vez por ticket.', 'Decide a qué nivel lo guardas y compara lo que tocaba llevar hoy con lo vendido.'],
  reto: { texto: 'Contesta con cifras: a día 12, ¿va por delante o por detrás?', pista: 'La tienda cierra los domingos y dos lunes festivos. Un día cerrado no debería tener objetivo.' },
  montar(el, api) {
    const u = api.azar(8), tickets = ABIERTOS.filter(d => d <= HOY).flatMap(d => Array.from({ length: 18 + Math.floor(u() * 8) }, () => [d, 28 + u() * 50]));
    const hasta = d => suma(tickets.filter(t => t[0] <= d).map(t => t[1])), llevo = hasta(HOY);
    const DIAS = Array.from({ length: 31 }, (_, i) => i);
    const curva = { ticket: d => META * tickets.filter(t => t[0] <= d).length, mes: d => d >= 30 ? META : null, natural: d => META * d / 30, abierto: d => META * ABIERTOS.filter(x => x <= d).length / ABIERTOS.length };
    const o = api.opciones(el, { etiqueta: 'El objetivo se guarda', opciones: [['ticket', 'Al lado de cada ticket'], ['mes', 'Una fila por mes'], ['natural', 'Repartido entre los 30 días'], ['abierto', 'Repartido entre los días que abre']], valor: 'ticket', cambia: () => pinta() });
    const cif = api.cifras(el, [{ id: 'v', etiqueta: 'Vendido a día 12', valor: api.euros(llevo) }, { id: 'o', etiqueta: 'Objetivo a día 12', valor: '' }]);
    const g = api.grafico(el, { x: [0, 30], y: [0, 26000], ejeX: 'día del mes', ejeY: '€ acumulados', alto: 230 });
    function pinta() {
      const f = curva[o.valor], h = f(HOY); cif.poner('o', h === null ? 'no se sabe' : api.euros(h));
      g.limpiar(); const p = DIAS.map(d => [d, f(d)]).filter(q => q[1] !== null);
      p.length > 1 ? g.linea(p.map(q => [q[0], Math.min(q[1], 40000)]), { c: 'suave', ancho: 3, discontinua: true }) : g.puntos([[30, META, 'suave']], { r: 7 });
      g.linea(DIAS.filter(d => d <= HOY).map(d => [d, hasta(d)]), { c: 'a', ancho: 4 }); g.texto(12.5, llevo - 1800, 'vendido', { c: 'a' });
    }
    pinta();
    const contesta = v => () => {
      const h = curva[o.valor](HOY), real = llevo >= curva.abierto(HOY) ? 'delante' : 'detras';
      if (o.valor === 'ticket') api.falla(`El objetivo a día 12 sale ${api.euros(h)}: los 24.000 sumados ${api.num(tickets.length, 0)} veces, una por ticket.`);
      else if (h === null) api.falla('Con una fila por mes no se multiplica, pero solo sabes si llegas el día 30. Hoy no puedes contestar.');
      else if (o.valor === 'natural') api.falla(`Según este reparto deberías llevar ${api.euros(h)}, y le estás pidiendo ventas a ${[...CERRADO].filter(d => d <= HOY).length} días en los que la tienda no abrió.`);
      else if (v !== real) api.falla(`Mira las cifras: tocaba ${api.euros(h)} y lleva ${api.euros(llevo)}.`);
      else api.gana(`Tocaba ${api.euros(h)} y lleva ${api.euros(llevo)}. Va por delante, aunque el reparto por 30 días decía lo contrario.`);
    };
    api.boton(el, { texto: 'Va por delante', pulsa: contesta('delante') }); api.boton(el, { texto: 'Va por detrás', pulsa: contesta('detras'), suave: true });
  },
  nombre: { es: 'Granularidad', en: 'granularity', texto: 'Es el nivel de detalle de una tabla: qué representa cada fila. Un ticket, un día o un mes.' },
  mas: 'Antes de cruzar dos tablas, di en voz alta «una fila es…» en cada una. Si no coincide, sube la detallada (suma tickets por mes) o reparte la otra con un criterio que puedas defender. Guardar más detalle del que vas a mirar solo hace el modelo más pesado.',
  resumen: 'Antes de comparar dos tablas, comprueba que una fila significa lo mismo en las dos.',
  llamadas: [{ texto: 'He puesto el presupuesto anual al lado de cada factura y ahora tengo un presupuesto de 900 millones.', porque: 'El presupuesto va por año y las facturas una a una: se está sumando repetido.' }],
  origen: ['BI 8'],
};
export async function prueba(t) {
  await t.pulsa('Va por detrás'); await t.espera_falla();
  await t.elige('El objetivo se guarda', 'natural'); await t.pulsa('Va por detrás'); await t.espera_falla();
  await t.elige('El objetivo se guarda', 'abierto'); await t.pulsa('Va por delante'); await t.espera_gana();
}
