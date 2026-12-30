const D = { Vigo: [120, [70, 50]], Lugo: [80, [20, 60]], Tui: [45, [30, 15]] }, N = Object.keys(D);
const PZ = [['panel', 'Panel'], ['informe', 'Informe'], ['detalle', 'Obtener detalles'], ['raton', 'Información emergente']];
const F = { movil: ['Seis cifras en el móvil, sin tocar nada', 'panel'], jugar: ['Elegir fechas y cruzar unos gráficos con otros', 'informe'], ficha: ['Saltar de una ciudad a una hoja solo de esa ciudad', 'detalle'], pista: ['Ver el desglose de una barra sin ocupar sitio', 'raton'] };
const NO = { panel: 'El panel es una hoja fija: al tocar algo te manda al informe.', informe: 'Se puede, pero hay que abrirlo, buscar la página y filtrar a mano.', detalle: 'Eso te saca de la página y te lleva a otra.', raton: 'Aparece un momento encima de la barra y se va: ahí no se puede trabajar.' };
export default {
  id: 'bi-panel', titulo: '¿Una hoja o un libro?', nivel: 2, requisitos: ['bi-visual'],
  persona: { nombre: 'Gonzalo', oficio: 'director de una cadena de hoteles', aspecto: { pelo: 'corto', canas: true } },
  gancho: 'Yo quiero verlo en el móvil mientras desayuno. Mi analista quiere cincuenta filtros. Nos habéis hecho la misma pantalla a los dos y no le sirve a ninguno.',
  explicacion: ['Hay cuatro piezas que parecen lo mismo y no lo son. Elige una, <b>toca una ciudad</b> y mira qué hace. Cuando las conozcas, repártelas.'],
  reto: { texto: 'Dale a cada petición la pieza que le va', pista: 'Prueba las cuatro. Fíjate en si te quedas en la página, te vas a otra o no pasa nada.' },
  montar(el, api) {
    const probadas = new Set();
    const o = api.opciones(el, { etiqueta: 'Probar la pieza', opciones: PZ, valor: 'panel', cambia: () => { b.poner(base()); r.poner('Toca una ciudad.'); } });
    const base = s => N.map(n => [n, D[n][0], n === s ? 'acento' : 'b']);
    const b = api.barras(el, { datos: base(), max: 130, formato: v => api.num(v, 0), toca: i => {
      const n = N[i], [t, [ha, re]] = D[n]; probadas.add(o.valor); b.poner(base(o.valor === 'panel' ? null : n));
      r.poner({ panel: 'No se filtra nada: te abre el informe del que salió este gráfico.', informe: `Te quedas aquí y el resto de la página se filtra: de ${N.reduce((s, x) => s + D[x][0], 0)} reservas pasas a <b>${t}</b>.`, detalle: `Cambias de página. Ahora estás en la hoja «Ciudad», solo con <b>${n}</b>: ${t} reservas, ${ha} de habitación y ${re} de restaurante.`, raton: `Sale una nota encima de la barra: <b>${ha}</b> habitación, <b>${re}</b> restaurante. Al soltar, desaparece.` }[o.valor]);
    } });
    const r = api.texto(el, 'Toca una ciudad.');
    const c = api.clasificar(el, { etiqueta: 'Peticiones', fichas: Object.entries(F).map(([k, v]) => [k, v[0]]), cajas: PZ });
    api.boton(el, { texto: 'Repartir así', pulsa: () => {
      const R = c.reparto, K = Object.keys(F), sin = K.filter(k => !R[k]), mal = K.filter(k => R[k] && R[k] !== F[k][1]); K.forEach(k => R[k] && c.marcar(k, mal.includes(k) ? 'mal' : 'bien'));
      if (mal.length) api.falla(`«${F[mal[0]][0]}»: ${NO[R[mal[0]]]}${probadas.has(F[mal[0]][1]) ? '' : ' Hay una pieza que aún no has probado.'}`);
      else if (sin.length) api.falla(`Falta «${F[sin[0]][0]}».`);
      else api.gana('El móvil del director y la mesa del analista ya no son la misma pantalla.');
    } });
  },
  nombre: { es: 'Panel e informe', en: 'dashboard, report, drill through, tooltip', texto: 'El <b>panel</b> es una sola hoja para vigilar. El <b>informe</b> tiene páginas y filtros para investigar.' },
  mas: 'En la calle se llama «dashboard» a cualquier pantalla con gráficos. En Power BI es algo concreto: una página hecha en la web clavando gráficos de uno o varios informes. «Obtener detalles» y las notas emergentes necesitan que prepares antes la página que van a enseñar.',
  resumen: 'Para vigilar, un panel. Para investigar, un informe. El detalle, a un clic.',
  llamadas: [{ texto: 'Mi jefa quiere una sola pantalla con lo importante de los cinco informes que tenemos.', porque: 'Un panel junta gráficos de varios informes en una hoja.' }],
  origen: ['BI 14', 'BI 15'], fuentes: ['https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboards'],
};
export async function prueba(t) {
  await t.toca_barra(0); await t.elige('Probar la pieza', 'detalle'); await t.toca_barra(1);
  await t.clasifica({ movil: 'informe', jugar: 'panel', ficha: 'detalle', pista: 'raton' }); await t.pulsa('Repartir así'); await t.espera_falla();
  await t.clasifica({ movil: 'panel', jugar: 'informe' }); await t.pulsa('Repartir así'); await t.espera_gana();
}
