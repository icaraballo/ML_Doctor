const COD = [['VGO20260817-041', 'VGO', '2026', '08', '17'], ['LUG20260905-007', 'LUG', '2026', '09', '05'], ['VGO20261224-112', 'VGO', '2026', '12', '24']];
const PIDE = [['tienda', 'Tienda', 1], ['año', 'Año', 2], ['mes', 'Mes', 3], ['dia', 'Día', 4]];
export default {
  id: 'bi-recortes', titulo: 'El código lo dice todo', nivel: 1, requisitos: [],
  persona: { nombre: 'Tomás', oficio: 'jefe de almacén', aspecto: { gorro: 'casco' } },
  gancho: 'En la etiqueta viene la tienda y la fecha, todo pegado: VGO20260817-041. No puedo ordenar por fecha ni separar por tienda.',
  explicacion: ['Un texto se corta diciendo <b>por qué letra empiezas y cuántas coges</b>. Mueve el corte y mira qué sale en las tres etiquetas.'],
  reto: { texto: 'Saca la tienda, el año, el mes y el día', pista: 'Cuenta desde 1. La tienda ocupa las letras 1, 2 y 3; el año empieza en la 4.' },
  montar(el, api) {
    let k = 0, hay = {};
    const enc = api.texto(el, '');
    const a = api.deslizador(el, { etiqueta: 'Empieza en la letra', min: 1, max: 15, paso: 1, valor: 1, cambia: () => pinta() });
    const n = api.deslizador(el, { etiqueta: 'Coge', min: 1, max: 8, paso: 1, valor: 8, formato: v => `${v} letras`, cambia: () => pinta() });
    const t = api.tabla(el, { columnas: ['Etiqueta', 'Sale'], filas: [] });
    const f = api.texto(el, '');
    const corta = c => c.substr(a.valor - 1, n.valor);
    function pinta() {
      enc.poner(`Ahora, <b>${PIDE[k][1]}</b>.${Object.keys(hay).length ? ' Ya tienes: ' + Object.keys(hay).join(', ') + '.' : ''}`);
      t.poner({ filas: COD.map(c => { const i = a.valor - 1, s = c[0]; return [`${s.slice(0, i)}<b>[${corta(s)}]</b>${s.slice(i + n.valor)}`, corta(s)]; }) });
      f.poner(`MID([Etiqueta], ${a.valor}, ${n.valor})`);
    }
    pinta();
    api.boton(el, { texto: 'Cortar por aquí', pulsa: () => {
      const [, nom, col] = PIDE[k], mal = COD.find(c => corta(c[0]) !== c[col]);
      if (mal) { api.falla(`Para ${nom.toLowerCase()} buscaba «${mal[col]}» y ha salido «${corta(mal[0])}».`); return; }
      hay[nom] = 1;
      if (++k === PIDE.length) { k = 3; api.gana('Con año, mes y día se monta una fecha de verdad: DATE(año, mes, día). Ya se puede ordenar y restar.'); return; }
      pinta(); api.decir(`${nom}, listo.`, 'bien');
    } });
  },
  nombre: { es: 'Cortar textos y montar fechas', en: 'LEFT, MID, RIGHT, DATE', texto: 'LEFT corta por la izquierda, RIGHT por la derecha y MID por el medio. DATE junta año, mes y día.' },
  formula: 'DATE( MID(t,4,4), MID(t,8,2), MID(t,10,2) )',
  mas: 'Con la fecha ya hecha, WEEKDAY dice el día de la semana; si no le indicas otra cosa, el domingo es el 1. DATEDIFF cuenta los días entre dos fechas. Si el corte lleva siempre un guion, en Power Query es más cómodo «Dividir columna».',
  resumen: 'LEFT, MID y RIGHT sacan los trozos de un código; DATE los convierte en fecha.',
  llamadas: [{ texto: 'El número de factura lleva dentro el año: F-2026-0031. Quiero agrupar por año.', porque: 'MID corta las cuatro cifras del año.' }],
  origen: ['BI 13', 'BI 2'],
};
export async function prueba(t) {
  await t.pulsa('Cortar por aquí'); await t.espera_falla();
  for (const [a, n] of [[1, 3], [4, 4], [8, 2], [10, 2]]) { await t.desliza('Empieza en la letra', a); await t.desliza('Coge', n); await t.pulsa('Cortar por aquí'); await t.espera(80); }
  await t.espera_gana();
}
