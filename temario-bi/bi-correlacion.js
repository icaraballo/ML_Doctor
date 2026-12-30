import { correlacion } from './_comun.js';
const B = [[8, 42], [10, 51], [12, 38], [13, 55], [15, 44], [16, 36], [18, 52], [19, 41], [21, 49], [23, 43]];
export default {
  id: 'bi-correlacion', titulo: 'Un punto lo cambia todo', nivel: 2, requisitos: ['bi-atipicos'],
  persona: { nombre: 'Fran', oficio: 'dueño de una heladería', aspecto: { barba: true, gorro: 'gorra' } },
  gancho: 'El informe dice que cuanta más publicidad pongo, más vendo: correlación de 0,92. Me quieren vender el triple de anuncios. Yo no lo noto.',
  explicacion: ['La <b>correlación</b> va de −1 a 1: dice si dos cosas suben juntas. Pero mira el gráfico: hay un punto solo, arriba del todo. Es el día del festival.', 'Arrástralo.'],
  reto: { texto: 'Pon el festival como un día normal y mira qué correlación queda. Luego haz que salga −0,8 con ese mismo punto', pista: 'Un día normal está dentro de la nube. Para −0,8, piensa dónde tiraría de la línea hacia abajo.' },
  montar(el, api) {
    let p = [55, 150], fase = 1;
    const enc = api.texto(el, '<b>Primero:</b> deja el festival como un día cualquiera.');
    const g = api.grafico(el, { x: [0, 60], y: [0, 160], ejeX: 'anuncios ese día', ejeY: 'helados vendidos', alto: 290 });
    const asa = g.arrastrable(p[0], p[1], { etiqueta: 'Festival', mueve: (x, y) => { p = [x, y]; pinta(); } });
    const cif = api.cifras(el, [{ id: 'r', etiqueta: 'Correlación', valor: '' }, { id: 'f', etiqueta: 'Se lee como', valor: '' }]);
    function pinta() {
      const T = [...B, p], r = correlacion(T), n = T.length, mx = T.reduce((s, q) => s + q[0], 0) / n, my = T.reduce((s, q) => s + q[1], 0) / n, m = T.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / T.reduce((s, q) => s + (q[0] - mx) ** 2, 0);
      g.limpiar(); g.linea([[0, my - m * mx], [60, my + m * (60 - mx)]], { c: 'suave', discontinua: true }); g.puntos(B.map(q => [...q, 'b']), { r: 6 });
      cif.poner('r', api.num(r, 2)); cif.poner('f', (Math.abs(r) < .2 ? 'casi nada' : (Math.abs(r) < .5 ? 'débil' : Math.abs(r) < .8 ? 'moderada' : 'fuerte') + (r > 0 ? ' y sube' : ' y baja'))); return r;
    }
    pinta();
    api.boton(el, { texto: 'Mirar ahora', pulsa: () => {
      const r = pinta(), dentro = p[0] >= 6 && p[0] <= 26 && p[1] >= 30 && p[1] <= 62;
      if (fase === 1) {
        if (!dentro) return api.falla(`Sale ${api.num(r, 2)}, pero el festival sigue lejos de los demás días. Mételo en la nube.`);
        if (Math.abs(r) > .25) return api.falla(`Sale ${api.num(r, 2)}. Está en el borde de la nube y aún tira un poco. Acércalo al centro.`);
        fase = 2; enc.poner('<b>Ahora:</b> con ese mismo punto, consigue −0,8 o menos.'); return api.decir(`${api.num(r, 2)}: sin el festival, los anuncios no van con las ventas. ¿Y al revés?`, 'bien');
      }
      if (r > -.8) return api.falla(`Vas por ${api.num(r, 2)}. Busca un sitio con muchos anuncios y poca venta.`);
      api.gana(`${api.num(r, 2)}. Con un solo punto has demostrado una cosa y la contraria. Mira siempre el dibujo.`);
    } });
  },
  nombre: { es: 'Correlación y dispersión', en: 'correlation, scatter plot', texto: 'El gráfico de dispersión pone un punto por día. El coeficiente de correlación (r) resume en un número si las dos cosas se mueven juntas en línea recta.' },
  mas: 'Un r cercano a 0 no quiere decir que no haya relación: puede haber una curva clarísima. Y un r alto no quiere decir que una cosa cause la otra: los helados y los socorristas suben juntos porque hace calor. En Power BI, el tamaño de la burbuja añade un tercer dato.',
  resumen: 'No des una correlación sin mirar antes el gráfico: un solo punto puede fabricarla.',
  llamadas: [{ texto: 'Tengo dos columnas de números y quiero ver si una va con la otra. ¿Qué dibujo?', porque: 'Un gráfico de dispersión enseña la relación y también los puntos raros.' }],
  origen: ['BI 3', 'BI 12', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.arrastra('Festival', 40, 40); await t.pulsa('Mirar ahora'); await t.espera_falla();
  await t.arrastra('Festival', 16, 45); await t.pulsa('Mirar ahora');
  await t.arrastra('Festival', 60, 60); await t.pulsa('Mirar ahora'); await t.espera_falla();
  await t.arrastra('Festival', 60, 0); await t.pulsa('Mirar ahora'); await t.espera_gana();
}
