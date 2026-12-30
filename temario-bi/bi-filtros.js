import { suma, agrupa } from './_comun.js';
const PR = ['Tenis', 'Botas', 'Sandalias', 'Zuecos', 'Botines'], D = [];
[2025, 2026].forEach((a, i) => ['Vigo', 'Lugo'].forEach((c, j) => PR.forEach((p, k) => D.push([a, c, p, [90, 70, 50, 20, 40][k] - j * [10, -15, 20, 0, 5][k] + i * [8, 5, -6, 2, 9][k]]))));
const FI = { a: ['Año 2026', d => d[0] === 2026], v: ['Tienda: Vigo', d => d[1] === 'Vigo'], t: ['Solo los 3 primeros', null] };
export default {
  id: 'bi-filtros', titulo: 'A cada gráfico, su filtro', nivel: 2, requisitos: ['bi-contexto'],
  persona: { nombre: 'Carmen', oficio: 'encargada de dos zapaterías', aspecto: { pelo: 'moño', gafas: true } },
  gancho: 'Puse un filtro de Vigo para ver una cosa y ahora todo el informe es Vigo. ¡La jefa cree que he cerrado Lugo!',
  explicacion: ['Un filtro puede mandar en <b>un gráfico, en una página o en todas</b>. El informe tiene dos hojas, General y Vigo, y cada una lleva un total y un ranking.', 'Coloca los tres filtros y mira qué cambia en cada hoja.'],
  reto: { texto: 'Todo de 2026. General, con las dos tiendas y un ranking de 3. Vigo, solo Vigo y con sus 5 productos. Y que el total no se mueva al tocar una barra', pista: 'Pregunta de cada filtro: ¿a quién le afecta? Prueba a tocar una barra del ranking y mira el total.' },
  montar(el, api) {
    let sel = null;
    const c = api.clasificar(el, { etiqueta: 'Filtros', fichas: Object.entries(FI).map(([k, v]) => [k, v[0]]), cajas: [['g', 'Solo el ranking de General'], ['pag', 'La hoja Vigo'], ['todo', 'Todas las hojas']], cambia: () => { sel = null; pinta(); } });
    const it = api.interruptor(el, { etiqueta: 'Al tocar una barra, cambia el total', valor: true, cambia: () => pinta() });
    const hoja = api.opciones(el, { etiqueta: 'Hoja', opciones: [['G', 'General'], ['V', 'Vigo']], valor: 'G', cambia: () => { sel = null; pinta(); } });
    const cif = api.cifras(el, [{ id: 't', etiqueta: 'Total', valor: '' }]), b = api.barras(el, { datos: [['', 0]], toca: i => { const n = calc(hoja.valor).rk[i][0]; sel = sel === n ? null : n; pinta(); }, formato: v => api.num(v, 0) });
    const llega = (k, h, vis) => { const r = c.reparto[k]; return r === 'todo' || (r === 'pag' && h === 'V') || (r === 'g' && h === 'G' && vis === 'rk'); };
    function calc(h) {
      const F = vis => D.filter(d => ['a', 'v'].every(k => !llega(k, h, vis) || FI[k][1](d))), top = (F0, vis) => { const g = agrupa(F0, d => d[2], d => d[3]).sort((x, y) => y[1] - x[1]); return llega('t', h, vis) ? g.slice(0, 3) : g; };
      return { tot: suma(top(F('tot'), 'tot').map(x => x[1])), rk: top(F('rk'), 'rk') };
    }
    function pinta() { const r = calc(hoja.valor); b.poner(r.rk.map(x => [x[0], x[1], sel === x[0] ? 'acento' : 'b'])); cif.poner('t', api.num(sel && it.valor ? r.rk.find(x => x[0] === sel)?.[1] ?? 0 : r.tot, 0) + ' pares'); }
    pinta();
    api.boton(el, { texto: 'Mandárselo a la jefa', pulsa: () => {
      const G = calc('G'), V = calc('V'), s = (a, t) => suma(D.filter(d => (!a || d[0] === a) && (!t || d[1] === t)).map(d => d[3])), n = v => api.num(v, 0);
      if (G.tot === s(2026, 'Vigo') || G.tot === s(null, 'Vigo')) api.falla(`En General pone ${n(G.tot)} pares: solo está Vigo. La jefa vuelve a pensar que Lugo ha cerrado.`);
      else if (V.tot > s(null, 'Vigo')) api.falla(`En la hoja Vigo pone ${n(V.tot)} pares, y ahí dentro va también Lugo.`);
      else if (G.tot === s() || V.tot === s(null, 'Vigo')) api.falla(`Hay una hoja que suma 2025 y 2026 juntos: ${n(G.tot === s() ? G.tot : V.tot)} pares. El año manda en todo el informe.`);
      else if (G.tot !== s(2026)) api.falla(`El total de General dice ${n(G.tot)}, solo con los tres primeros, y se vendieron ${n(s(2026))}.`);
      else if (G.rk.length !== 3) api.falla(`El ranking de General trae ${G.rk.length} productos y pide 3.`);
      else if (V.rk.length !== 5) api.falla('En Vigo quieren ver sus 5 productos y solo salen 3.');
      else if (it.valor) api.falla(`Si la jefa toca «Tenis», el total baja de ${n(G.tot)} a ${n(G.rk[0][1])}. Se llevará un susto.`);
      else api.gana(`General, ${n(G.tot)} pares. Vigo, ${n(V.tot)}. Y el total se queda quieto aunque toquen las barras.`);
    } });
  },
  nombre: { es: 'Niveles de filtro e interacciones', en: 'visual, page and report filters', texto: 'El panel de filtros tiene tres cajones: este objeto visual, esta página y todas las páginas. «Editar interacciones» decide qué gráfico obedece a cuál.' },
  mas: 'La <b>segmentación de datos</b> (<i>slicer</i>) es un filtro a la vista, para que lo use quien mira. El filtro «N superior» necesita saber por qué campo se ordena. Con una jerarquía (año, trimestre, mes) se puede bajar de nivel dentro del mismo gráfico.',
  resumen: 'Pon cada filtro en el cajón más pequeño que sirva: visual, página o informe entero.',
  llamadas: [{ texto: 'Quité los pedidos anulados en un gráfico y en los otros seis siguen contando.', porque: 'Ese filtro tiene que ir en todas las páginas.' }, { texto: 'Cada vez que alguien toca un país en el mapa, el total de la empresa cambia y me llaman asustados.', porque: 'Se arregla editando las interacciones: el total no debe obedecer al mapa.' }],
  origen: ['BI 1', 'BI 3', 'BI 12'],
};
export async function prueba(t) {
  await t.clasifica({ a: 'todo', v: 'todo', t: 'g' }); await t.pulsa('Mandárselo'); await t.espera_falla();
  await t.clasifica({ v: 'pag' }); await t.toca_barra(0); await t.pulsa('Mandárselo'); await t.espera_falla();
  await t.cambia('Al tocar una barra'); await t.pulsa('Mandárselo'); await t.espera_gana();
}
