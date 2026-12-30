const DET = { Todas: 312, Vigo: 187, Lugo: 125 };
export default {
  id: 'bi-informe', titulo: 'El botón que me borra el filtro', nivel: 3, requisitos: ['bi-filtros'],
  persona: { nombre: 'Tomás', oficio: 'jefe de almacén', aspecto: { gorro: 'casco' } },
  gancho: 'Elijo Vigo, le doy a «Ver detalle» y me salta a todas las ciudades otra vez. Y luego el detalle no hay quien lo quite.',
  explicacion: ['Un botón puede enseñar o esconder cosas usando <b>marcadores</b>: una foto de cómo está la página. Dejas la página como quieres, guardas la foto y el botón la recupera.', 'Pero la foto lo guarda todo, también los filtros, si no le dices que no.'],
  reto: { texto: 'Prepara dos marcadores, «Ver» y «Esconder», que no toquen el filtro de Tomás', pista: 'Haz una foto con la tabla a la vista y otra con la tabla escondida. Y decide si la foto se lleva también los filtros.' },
  montar(el, api) {
    const M = {};
    const vis = api.interruptor(el, { etiqueta: 'Tabla de detalle a la vista', valor: true, cambia: () => pinta() });
    const ciu = api.opciones(el, { etiqueta: 'Filtro de ciudad', opciones: Object.keys(DET).map(k => [k, k]), valor: 'Todas', cambia: () => pinta() });
    const dat = api.interruptor(el, { etiqueta: 'La foto guarda también los filtros', valor: true });
    const pag = api.texto(el, ''), t = api.tabla(el, { columnas: ['Pedido', 'Ciudad', 'Cajas'], filas: [] });
    const fotos = api.texto(el, '');
    function pinta() {
      const c = ciu.valor; pag.poner(`<b>La página:</b> ${DET[c]} pedidos de ${c === 'Todas' ? 'todas las ciudades' : c}. ${vis.valor ? '' : 'Tabla escondida.'}`);
      t.poner({ filas: vis.valor ? [['A-1', 'Vigo', 4], ['A-2', 'Lugo', 9], ['A-3', 'Vigo', 2]].filter(f => c === 'Todas' || f[1] === c) : [] }); t.el.hidden = !vis.valor;
      const d = m => m ? `tabla ${m.v ? 'a la vista' : 'escondida'}${m.d ? `, filtro en ${m.c}` : ', sin tocar el filtro'}` : 'vacío'; fotos.poner(`<b>Ver:</b> ${d(M.ver)}<br><b>Esconder:</b> ${d(M.no)}`);
    }
    const guarda = k => () => { M[k] = { v: vis.valor, c: ciu.valor, d: dat.valor }; pinta(); };
    pinta();
    api.boton(el, { texto: 'Guardar foto en «Ver»', suave: true, pulsa: guarda('ver') }); api.boton(el, { texto: 'Guardar foto en «Esconder»', suave: true, pulsa: guarda('no') });
    api.boton(el, { texto: 'Que lo use Tomás', pulsa: async () => {
      if (!M.ver || !M.no) return api.falla(`El botón «${M.ver ? 'Esconder' : 'Ver'}» no tiene ninguna foto que recuperar.`);
      ciu.poner('Vigo'); vis.poner(false); pinta(); api.decir('Tomás elige Vigo…'); await api.espera(700);
      const pon = m => { vis.poner(m.v); if (m.d) ciu.poner(m.c); pinta(); };
      pon(M.ver); api.decir('…pulsa «Ver»…'); await api.espera(700);
      if (!vis.valor) return api.falla('Pulsa «Ver» y no aparece nada: esa foto se hizo con la tabla escondida.');
      if (ciu.valor !== 'Vigo') return api.falla(`Sale la tabla, pero el filtro ha pasado de Vigo a ${ciu.valor}. La foto se llevó también los filtros que había al hacerla.`);
      if (M.ver.d) return api.falla('Con Vigo ha salido bien de casualidad, porque la foto se hizo en Vigo. Si mañana elige Lugo, saltará a Vigo.');
      pon(M.no); api.decir('…y pulsa «Esconder».'); await api.espera(700);
      if (vis.valor) return api.falla('Pulsa «Esconder» y la tabla sigue ahí: esa foto se hizo con la tabla a la vista.');
      if (M.no.d) return api.falla('La tabla se esconde, pero «Esconder» también guardó el filtro: a Tomás se le cambia la ciudad.');
      api.gana('Ver, esconder, y Vigo sigue en su sitio. Un botón que solo hace lo que dice.');
    } });
  },
  nombre: { es: 'Marcadores y botones', en: 'bookmarks, buttons', texto: 'Un marcador guarda el estado de la página: filtros, orden y qué está a la vista. Al crearlo puedes desmarcar «Datos» para que no toque los filtros.' },
  mas: 'Un botón también puede llevar a otra página o abrir una dirección web. El <b>navegador de páginas</b> crea los botones solo y los mantiene al día si cambias los nombres.',
  resumen: 'Un marcador recupera cómo estaba la página. Si solo quieres enseñar o esconder, que no guarde los datos.',
  llamadas: [{ texto: 'Quiero un botón que cambie entre el gráfico y la tabla en el mismo hueco.', porque: 'Dos marcadores, uno con cada cosa a la vista, y un botón que alterna.' }],
  origen: ['BI 14', 'BI 15'],
};
export async function prueba(t) {
  await t.pulsa('Guardar foto en «Ver»'); await t.cambia('Tabla de detalle'); await t.pulsa('Guardar foto en «Esconder»'); await t.pulsa('Que lo use Tomás'); await t.espera_falla();
  await t.cambia('La foto guarda'); await t.pulsa('Guardar foto en «Ver»'); await t.cambia('Tabla de detalle'); await t.pulsa('Guardar foto en «Esconder»'); await t.pulsa('Que lo use Tomás'); await t.espera_gana();
}
