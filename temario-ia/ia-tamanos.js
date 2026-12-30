const PED = [
  { n: 32, meta: 32, fijo: 5, txt: 'Entra una foto de <b>32</b> y tiene que salir de <b>32</b>, con lupa de 5.' },
  { n: 32, meta: 16, fijo: null, sin: true, txt: 'Entra de <b>32</b> y tiene que salir de <b>16</b>, sin añadir borde.' },
  { n: 16, meta: 6, fijo: null, sin: true, txt: 'Entra de <b>16</b> y tiene que salir de <b>6</b>, sin añadir borde y con una lupa mayor que 1.' } ];
export default {
  id: 'ia-tamanos', titulo: 'Que encajen las piezas', nivel: 2, requisitos: ['ia-filtro'],
  persona: { nombre: 'Rosalía', oficio: 'enmarcadora de fotos', aspecto: { pelo: 'moño', canas: true } },
  gancho: 'Cada máquina del taller come la foto que suelta la anterior. Si una suelta 15 y la siguiente espera 16, se para todo. ¿Cómo sé lo que va a salir antes de encenderla?',
  explicacion: [
    'La lupa no puede salirse de la foto, así que cada pasada la <b>encoge</b>. Puedes poner un <b>borde</b> de ceros alrededor para que no encoja.',
    'Y puedes hacer que la lupa vaya <b>a saltos</b> en vez de casilla a casilla. Así encoge mucho más.',
  ],
  reto: { texto: 'Saca las tres medidas que te piden, sin dejar casillas sin mirar', pista: 'Para que no encoja con lupa de 5, el borde tiene que tapar lo que la lupa no alcanza por cada lado: 2.' },
  montar(el, api) {
    let i = 0, f = 5, p = 0, s = 1; const q = api.texto(el, ''), P = () => PED[i];
    const calc = () => { const T = P().n + 2 * p; return { T, sale: Math.floor((T - f) / s) + 1, sobra: (T - f) % s }; };
    const l = api.lienzo(el, { ancho: 380, alto: 230, titulo: 'la foto con su borde y las posiciones de la lupa', pinta(g) { const { T, sale, sobra } = calc(), u = 210 / T; g.fillStyle = api.color('suave', .15); g.fillRect(10, 10, T * u, T * u); g.fillStyle = api.color('b', .25); g.fillRect(10 + p * u, 10 + p * u, P().n * u, P().n * u);
      if (sobra) { g.fillStyle = api.color('mal', .4); g.fillRect(10 + (T - sobra) * u, 10, sobra * u, T * u); g.fillRect(10, 10 + (T - sobra) * u, T * u, sobra * u); }
      g.fillStyle = api.color('a'); for (let a = 0; a < sale; a++) for (let b = 0; b < sale; b++) g.fillRect(10 + (b * s + (f - 1) / 2) * u + u * .25, 10 + (a * s + (f - 1) / 2) * u + u * .25, Math.max(1.5, u * .5), Math.max(1.5, u * .5));
      g.strokeStyle = api.color('acento'); g.lineWidth = 3; g.strokeRect(10, 10, f * u, f * u); const v = Math.min(5, 130 / sale); g.fillStyle = api.color('a', .8); g.fillRect(235, 10, sale * v, sale * v); } });
    api.texto(el, '<small>Izquierda: la foto en azul, el borde en gris, la lupa en rojo y un punto por cada parada. Derecha: lo que sale.</small>');
    const c = api.cifras(el, [{ id: 'e', etiqueta: 'Entra' }, { id: 's', etiqueta: 'Sale' }, { id: 'x', etiqueta: 'Sin mirar' }]);
    const ver = () => { const r = calc(); q.poner(`<b>Pieza ${i + 1} de 3.</b> ${P().txt}`); c.poner('e', `${P().n}×${P().n}`); c.poner('s', `${r.sale}×${r.sale}`, r.sale === P().meta ? 'bien' : ''); c.poner('x', r.sobra ? `${r.sobra} col.` : '0', r.sobra ? 'mal' : ''); l.pintar(); };
    const df = api.deslizador(el, { etiqueta: 'Tamaño de la lupa', min: 1, max: 7, valor: f, cambia: v => { f = v; ver(); } });
    const dp = api.deslizador(el, { etiqueta: 'Borde de ceros', min: 0, max: 3, valor: p, cambia: v => { p = v; ver(); } });
    const ds = api.deslizador(el, { etiqueta: 'Salto', min: 1, max: 4, valor: s, cambia: v => { s = v; ver(); } }); ver();
    api.boton(el, { texto: 'Encender esta máquina', pulsa: () => { const r = calc(), k = P();
      if (k.fijo && f !== k.fijo) return api.falla(`Piden lupa de ${k.fijo} y has puesto ${f}.`); if (k.sin && p) return api.falla('Aquí no te dejan añadir borde.'); if (i === 2 && f === 1) return api.falla('Una lupa de 1 a saltos se salta casillas enteras sin mirarlas.');
      if (s > f) return api.falla(`Con lupa de ${f} y saltos de ${s}, entre parada y parada quedan casillas que nadie mira.`);
      if (r.sale !== k.meta) return api.falla(`(${k.n} + 2·${p} − ${f}) / ${s} + 1 = ${r.sobra ? `${r.sale} y pico` : r.sale}. Hacía falta ${k.meta}.`);
      if (r.sobra) return api.falla(`Sale ${r.sale}, pero ${r.sobra === 1 ? 'la última columna se queda' : `las últimas ${r.sobra} columnas se quedan`} sin mirar.`);
      if (++i === 3) { i = 2; return api.gana(`Las tres encajan: 32 → 32 → 16 → 6. La cuenta de esta última es (${k.n} − ${f}) / ${s} + 1 = 6.`); }
      api.decir(`Encaja: sale ${r.sale}×${r.sale}. A por la siguiente.`, 'bien'); f = 5; p = 0; s = 1; df.poner(5); dp.poner(0); ds.poner(1); ver(); } });
  },
  nombre: { es: 'Borde, salto y agrupación', en: 'padding, stride, pooling', texto: 'El borde de ceros es el <b>padding</b>: sin borde se llama «valid»; con el justo para no encoger, «same». El salto es el <b>stride</b>. Y hay una pieza que encoge quedándose con el máximo o la media de cada cuadrito: el <b>pooling</b>.' },
  formula: 'sale = (n + 2p − f) / s + 1',
  mas: 'El pooling típico es de 2×2 con salto 2: deja la foto a la mitad y <b>no tiene nada que aprender</b>, cero parámetros. Una red clásica, como LeNet-5, repite convolución y pooling varias veces, luego lo aplana todo en una fila (flatten) y termina con capas normales y softmax. La foto se hace pequeña y profunda: menos ancho y alto, más canales. AlexNet y VGG-16 siguen la misma receta a lo grande.',
  resumen: 'Entra n: súmale el borde, quítale la lupa, divide por el salto y suma 1.',
  llamadas: [{ texto: 'Le doy a mi red una foto de 28 y a la quinta capa ya no queda foto: me ha salido de 0 por 0.', porque: 'Cada pasada encoge. Con el borde justo, la foto mantiene su tamaño.' }],
  origen: ['c4-01', 'c4-02'],
};
export async function prueba(t) {
  await t.pulsa('Encender'); await t.espera_falla(); await t.desliza('Borde', 2); await t.pulsa('Encender');
  await t.desliza('Tamaño', 2); await t.desliza('Salto', 2); await t.pulsa('Encender');
  await t.desliza('Tamaño', 6); await t.desliza('Salto', 2); await t.pulsa('Encender'); await t.espera_gana();
}
