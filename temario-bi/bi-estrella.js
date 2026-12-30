import { distintos } from './_comun.js';
const N = 20000, CAMPOS = [['uds', 'Unidades'], ['imp', 'Importe'], ['prod', 'Producto'], ['cat', 'Categoría'], ['cli', 'Cliente'], ['ciu', 'Ciudad del cliente'], ['dia', 'Fecha'], ['mes', 'Mes']];
const CAJAS = [['V', 'Ventas'], ['P', 'Productos'], ['C', 'Clientes'], ['F', 'Fechas']], CLAVE = { P: 'prod', C: 'cli', F: 'dia' }, NOM = Object.fromEntries(CAMPOS);
export default {
  id: 'bi-estrella', titulo: 'La sábana de las ocho columnas', nivel: 2, requisitos: ['bi-combinar'],
  persona: { nombre: 'Paula', oficio: 'gerente de una cadena de jugueterías', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'Tengo 20.000 ventas en una sola hoja. Si un juguete cambia de categoría, tengo que corregirlo en 400 filas. Y el archivo pesa una barbaridad.',
  explicacion: ['En cada venta se repite la categoría del juguete y la ciudad del cliente. Se puede <b>guardar una sola vez</b> en su propia tabla y que la venta solo apunte a ella.', 'Reparte las columnas. Cada tabla que uses añade a Ventas una columna pequeña con el código.'],
  reto: { texto: 'Guarda lo mismo con menos de 105.000 celdas en vez de 160.000', pista: 'Pregúntate: ¿esto cambia en cada venta, o es siempre igual para ese juguete, ese cliente o ese día?' },
  montar(el, api) {
    const u = api.azar(5), D = [];
    for (let i = 0; i < N; i++) { const p = Math.floor(u() * 50), c = Math.floor(u() * 800), d = Math.floor(u() * 365), n = 1 + Math.floor(u() * 4); D.push({ prod: p, cat: p % 6, cli: c, ciu: c % 9, dia: d, mes: Math.min(11, Math.floor(d / 30.42)), uds: n, imp: n * (5 + p) * (u() < .2 ? .9 : 1) }); }
    const cif = api.cifras(el, [{ id: 'c', etiqueta: 'Celdas guardadas', valor: '160.000', estado: 'mal' }, { id: 'v', etiqueta: 'Columnas en Ventas', valor: '8' }]);
    const b = api.barras(el, { datos: [['Una sola hoja', N * 8, 'suave'], ['Tu reparto', N * 8, 'a']], max: N * 8, formato: v => api.num(v / 1000, 0) + ' mil' });
    // Cabe en una tabla si, para cada valor de su clave, la columna tiene un único valor.
    const cabe = (col, t) => { const m = new Map(); for (const f of D) { const k = f[CLAVE[t]]; if (!m.has(k)) m.set(k, f[col]); else if (Math.abs(m.get(k) - f[col]) > 1e-9) return false; } return true; };
    const cuenta = r => {
      const de = t => CAMPOS.map(c => c[0]).filter(c => r[c] === t || (t === 'V' && !r[c])), dims = ['P', 'C', 'F'].filter(t => de(t).length);
      const enV = de('V').length + dims.length;
      return { enV, dims, celdas: N * enV + dims.reduce((s, t) => s + distintos(D.map(f => f[CLAVE[t]])).length * (de(t).length + 1), 0) };
    };
    const c = api.clasificar(el, { etiqueta: '¿Dónde vive cada columna?', fichas: CAMPOS, cajas: CAJAS, cambia: r => {
      const x = cuenta(r); cif.poner('c', api.num(x.celdas, 0), x.celdas < 105000 ? 'bien' : 'mal'); cif.poner('v', String(x.enV)); b.poner([['Una sola hoja', N * 8, 'suave'], ['Tu reparto', x.celdas, 'a']]);
    } });
    api.boton(el, { texto: 'Guardar así', pulsa: () => {
      const r = c.reparto, x = cuenta(r), mal = Object.keys(r).filter(k => r[k] !== 'V' && !cabe(k, r[k]));
      CAMPOS.forEach(([k]) => r[k] && c.marcar(k, mal.includes(k) ? 'mal' : ''));
      const t = mal[0] && CAJAS.find(q => q[0] === r[mal[0]])[1];
      if (mal.length) api.falla(`«${NOM[mal[0]]}» no cabe en ${t}: allí hay una fila por ${{ P: 'juguete', C: 'cliente', F: 'día' }[r[mal[0]]]} y ese dato cambia de una venta a otra.`);
      else if (x.celdas >= 105000) api.falla(`No se pierde nada, pero guardas ${api.num(x.celdas, 0)} celdas. En Ventas aún hay algo que se repite.`);
      else api.gana(`${api.num(x.celdas, 0)} celdas en vez de 160.000. Y si un juguete cambia de categoría, se corrige en una fila.`);
    } });
  },
  nombre: { es: 'Esquema de estrella', en: 'star schema', texto: 'En el centro, la tabla de <b>hechos</b>: lo que pasa, con muchas filas. Alrededor, las <b>dimensiones</b>: quién, qué, dónde y cuándo.' },
  mas: 'Si además separas Categoría en otra tabla colgada de Productos, tienes un <b>copo de nieve</b> (<i>snowflake</i>). Repite aún menos, pero el filtro da más saltos y cuesta más entenderlo. Para Power BI se suele preferir la estrella. Al orden de no repetir datos se le llama normalizar, y no tiene que ver con cambiar escalas.',
  resumen: 'Lo que pasa, en una tabla de hechos. Lo que describe, una sola vez en su dimensión.',
  llamadas: [{ texto: 'Mi tabla de reservas tiene 60 columnas y en cada fila se repiten la dirección y las estrellas del hotel.', porque: 'Los datos del hotel van una sola vez en su dimensión.' }],
  origen: ['BI 7'], fuentes: ['https://learn.microsoft.com/en-us/power-bi/guidance/star-schema'],
};
export async function prueba(t) {
  await t.clasifica({ uds: 'V', imp: 'P', prod: 'P', cat: 'P', cli: 'C', ciu: 'C', dia: 'F', mes: 'F' }); await t.pulsa('Guardar así'); await t.espera_falla();
  await t.clasifica({ imp: 'V', mes: 'V' }); await t.pulsa('Guardar así'); await t.espera_falla();
  await t.clasifica({ mes: 'F' }); await t.pulsa('Guardar así'); await t.espera_gana();
}
