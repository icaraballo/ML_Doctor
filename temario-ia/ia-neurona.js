const frutas = (azar, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const a = -2 + 4 * azar(), b = -1.5 + 3 * azar(); X.push([a, b]); let c = b > .9 * Math.sin(1.7 * a) ? 1 : 0; if (azar() < .05) c = 1 - c; y.push(c); } return { X, y }; };
export default {
  id: 'ia-neurona', titulo: 'La recta que no se dobla', nivel: 2, requisitos: ['ml-gradiente', 'ml-logistica'],
  persona: { nombre: 'Gaspar', oficio: 'mayorista de melones', aspecto: { pelo: 'corto', canas: true, gorro: 'gorra' } },
  gancho: 'Golpeo el melón, miro el color y sé si está maduro. La máquina lo intenta con una raya: a un lado maduros, al otro verdes. Pero lo mío no va por rayas.',
  explicacion: [
    'Una <b>neurona</b> multiplica cada dato por un peso y lo suma todo: eso siempre da una raya recta. Si juntas varias, sigues teniendo una raya.',
    'El truco está en lo que hace la neurona <b>al final</b>, antes de pasar el número a la siguiente. Ahí es donde la raya se puede doblar.',
  ],
  reto: { texto: 'Que falle como mucho 10 de cada 100 melones nuevos', pista: 'Cambia primero lo que hace la neurona al final. Con la opción «Nada» da igual cuántas pongas.' },
  montar(el, api) {
    const T = frutas(api.azar(4), 200), D = frutas(api.azar(99), 600); let act = 'lineal', n = 2;
    const nada = () => .5, m = api.mapa(el, { x: [-2, 2], y: [-1.5, 1.5], f: nada, puntos: T.X.map((x, i) => [...x, T.y[i]]), ejeX: 'el color', ejeY: 'cómo suena al golpearlo' });
    const borra = () => { m.poner({ f: nada }); c.poner('v', '—'); c.poner('n', '—'); };
    api.opciones(el, { etiqueta: 'Qué hace la neurona al final', valor: act, cambia: v => { act = v; borra(); }, opciones: [['lineal', 'Nada'], ['sigmoide', 'Aplastar entre 0 y 1'], ['tanh', 'Aplastar entre −1 y 1'], ['relu', 'Cortar los negativos']] });
    api.deslizador(el, { etiqueta: 'Neuronas', min: 1, max: 12, valor: n, cambia: v => { n = v; borra(); } });
    api.boton(el, { texto: 'Entrenar la máquina', pulsa: async () => {
      const r = api.mate.crearModelo({ X: T.X, y: T.y, neuronas: n, act, alfa: .05, opt: 'adam', semilla: 1 });
      for (let i = 0; i < 30; i++) { for (let k = 0; k < 10; k++) r.paso(); m.poner({ f: r.predecir }); await api.fotograma(); }
      const f = q => api.mate.confusion(q.X.map(r.predecir), q.y, .5).fallo, d = f(D);
      c.poner('v', api.num(f(T)) + ' %'); c.poner('n', api.num(d) + ' %', d <= 10 ? 'bien' : 'mal');
      if (d <= 10) api.gana(`Falla ${api.num(d)} de cada 100. La frontera se ha doblado siguiendo a tus melones, no a una regla.`);
      else if (act === 'lineal') api.falla(`Falla ${api.num(d)} de cada 100, y ahí la tienes: una raya recta. ${n > 1 ? `Has puesto ${n} neuronas y siguen haciendo una sola raya.` : 'Pon más neuronas y verás que sigue recta.'}`);
      else api.falla(n < 4 ? `Ya se dobla, pero con ${n} ${n === 1 ? 'neurona' : 'neuronas'} le faltan piezas para seguir la curva: falla ${api.num(d)} de cada 100.` : `Se dobla, pero no lo bastante: falla ${api.num(d)} de cada 100.`);
    } });
    const c = api.cifras(el, [{ id: 'v', etiqueta: 'Falla con los melones de entrenar', valor: '—' }, { id: 'n', etiqueta: 'Falla con melones nuevos', valor: '—' }]);
  },
  nombre: { es: 'Función de activación', en: 'activation function', texto: 'Lo que hace la neurona al final se llama función de activación. Cortar los negativos es <b>ReLU</b>; aplastar entre 0 y 1, <b>sigmoide</b>; entre −1 y 1, <b>tanh</b>. Muchas neuronas en capas son una <b>red neuronal</b>.' },
  formula: 'z = W · x + b &nbsp;→&nbsp; a = ReLU(z) = máx(0, z)',
  mas: 'Por dentro se empieza casi siempre con ReLU o una prima suya, como Leaky ReLU, que deja pasar un poquito de los negativos, o GELU, habitual en los Transformers. La última capa depende de lo que preguntes: sí o no, sigmoide; una clase entre varias, softmax; un número cualquiera, nada; un precio, que nunca es negativo, ReLU.',
  resumen: 'Sin una activación que doble, una red enorme es una recta muy cara.',
  llamadas: [
    { texto: 'He puesto una red con cien capas y dibuja una línea recta, igual que la fórmula de siempre. ¿Qué le falta?', porque: 'Sin activación, cien capas de rectas suman una recta.' },
    { texto: 'Mi programa predice el precio de un piso y a veces dice menos cuatro mil euros. ¿Qué cambio en la salida?', porque: 'La activación de salida decide qué números pueden salir. ReLU corta los negativos.' } ],
  origen: ['c1-01', 'c1-02', 'Curso 1 págs. 3-5'],
};
export async function prueba(t) {
  await t.desliza('Neuronas', 8); await t.pulsa('Entrenar'); await t.espera_falla();
  await t.elige('Qué hace la neurona al final', 'relu'); await t.pulsa('Entrenar'); await t.espera_gana();
}
