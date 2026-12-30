const DIA = 50000, HIST = 5 * 365, VEL = 380000; // filas nuevas al día, días guardados en el origen, filas por minuto
export default {
  id: 'bi-incremental', titulo: 'Cuatro horas cada noche', nivel: 4, requisitos: ['bi-conexion', 'bi-pasos'],
  persona: { nombre: 'Marta', oficio: 'informática de unos supermercados', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Cada noche volvemos a cargar cinco años de tickets. Tarda cuatro horas. ¡Pero si los de 2023 no han cambiado desde 2023!',
  explicacion: ['Se puede archivar lo viejo y <b>recargar solo los últimos días</b>. Eso sí: las devoluciones llegan hasta 10 días tarde y cambian el ticket.', 'Y el filtro de fecha tiene que hacerlo la base de datos, no tu ordenador después de traerlo todo.'],
  reto: { texto: 'Menos de 5 minutos por noche, sin perder devoluciones y con 3 años para comparar', pista: 'Si los minutos no bajan por mucho que recortes días, es que se sigue leyendo todo: mira dónde está el filtro.' },
  montar(el, api) {
    const d = api.deslizador(el, { etiqueta: 'Recargar los últimos', min: 1, max: 60, paso: 1, valor: 60, formato: v => v === 1 ? '1 día' : v + ' días', cambia: () => pinta() });
    const a = api.deslizador(el, { etiqueta: 'Guardar archivados', min: 1, max: 5, paso: 1, valor: 5, formato: v => v === 1 ? '1 año' : v + ' años', cambia: () => pinta() });
    const f = api.ordenar(el, { etiqueta: 'Pasos de la consulta', elementos: [['con', 'Conectar con la base de datos'], ['ind', 'Añadir una columna con el número de fila'], ['fil', 'Filtrar por fecha']], cambia: () => pinta() });
    const g = api.grafico(el, { x: [-5.3, 0], y: [0, 3], ejeX: 'años hacia atrás', ejeY: '', sinMarcasY: true, alto: 150, titulo: 'Qué se recarga' });
    const cif = api.cifras(el, [{ id: 'f', etiqueta: 'Filas leídas esta noche', valor: '' }, { id: 't', etiqueta: 'Tarda', valor: '' }, { id: 'd', etiqueta: 'Devoluciones de 10 días', valor: '' }]);
    // El filtro se pliega (lo hace el origen) solo si va justo detrás de conectar.
    const calc = () => { const o = f.orden, ok = o[0] === 'con', pliega = ok && o[1] === 'fil', filas = pliega ? d.valor * DIA : HIST * DIA; return { ok, pliega, filas, min: filas / VEL }; };
    function pinta() {
      const r = calc(); g.limpiar(); g.rect(-a.valor, .6, -d.valor / 365, 2.2, { c: 'suave' }); g.rect(-d.valor / 365, .6, 0, 2.2, { c: 'a' }); g.texto(-a.valor / 2, 1.2, 'archivado', { ancla: 'middle' }); g.texto(0, 2.4, 'se recarga', { c: 'a', ancla: 'end' }); if (!r.pliega) g.rect(-5, .3, 0, 2.7, { c: 'mal', relleno: false });
      cif.poner('f', api.num(r.filas / 1e6, 1) + ' M', r.pliega ? '' : 'mal'); cif.poner('t', r.min > 60 ? api.num(r.min / 60, 1) + ' h' : api.num(r.min, 1) + ' min', r.min < 5 ? 'bien' : 'mal'); cif.poner('d', d.valor >= 10 ? 'entran todas' : 'se pierden', d.valor >= 10 ? 'bien' : 'mal');
    }
    pinta();
    api.boton(el, { texto: 'Dejarlo esta noche', pulsa: () => {
      const r = calc();
      if (!r.ok) api.falla('No puedes filtrar ni numerar nada antes de conectarte.');
      else if (!r.pliega) api.falla(`Sigue leyendo ${api.num(r.filas / 1e6, 0)} millones de filas. Para numerarlas ha tenido que traerlas todas, y filtra cuando ya las tiene en casa.`);
      else if (d.valor < 10) api.falla(`Vuela, pero solo recarga ${d.valor === 1 ? '1 día' : d.valor + ' días'}. Una devolución del día 10 no entra nunca.`);
      else if (r.min >= 5) api.falla(`${api.num(r.min, 1)} minutos. Recargas ${d.valor} días y a partir del décimo ya no cambia nada.`);
      else if (a.valor < 3) api.falla(`Rápido y completo, pero solo guardas ${a.valor === 1 ? '1 año' : a.valor + ' años'} y el informe compara tres.`);
      else api.gana(`${api.num(r.min, 1)} minutos en vez de cuatro horas. Lo viejo, archivado; lo que aún puede cambiar, recargado.`);
    } });
  },
  nombre: { es: 'Actualización incremental y plegado de consultas', en: 'incremental refresh, query folding', texto: 'Se recarga solo la parte reciente. <b>Plegar</b> es que Power Query convierta tus pasos en una consulta y el trabajo lo haga la base de datos.' },
  mas: 'Los minutos salen de una velocidad de lectura supuesta, para comparar. Se prepara con dos parámetros de fecha que tienen que llamarse RangeStart y RangeEnd. Un <b>parámetro</b> es un valor con nombre que usas en las consultas, por ejemplo para cambiar de base de datos de pruebas a la real. Si los datos están en la empresa y no en la nube, hace falta una puerta de enlace (<i>gateway</i>).',
  resumen: 'Recarga solo lo que aún puede cambiar, y pon el filtro donde lo haga la base de datos.',
  llamadas: [{ texto: 'La actualización de la noche ya no acaba antes de abrir. Cada mes tarda un poco más.', porque: 'Está recargando toda la historia: con la incremental solo entra lo reciente.' }],
  origen: ['BI 16', 'MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-us/power-bi/connect-data/incremental-refresh-overview'],
};
export async function prueba(t) {
  await t.desliza('Recargar los últimos', 3); await t.pulsa('Dejarlo esta noche'); await t.espera_falla();
  await t.ordena(['con', 'fil', 'ind']); await t.pulsa('Dejarlo esta noche'); await t.espera_falla();
  await t.desliza('Recargar los últimos', 14); await t.pulsa('Dejarlo esta noche'); await t.espera_gana();
}
