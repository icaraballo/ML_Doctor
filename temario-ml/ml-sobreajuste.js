import { arbitro, raizError } from './_comun.js';
const real = x => 1.2 * Math.sin(2.6 * x) + .5 * x, L = [0, .001, .01, .1, 1, 10];
const datos = (u, n) => { const x = [], y = []; for (let i = 0; i < n; i++) { const a = -1 + 2 * (i + u()) / n; x.push(a); y.push(real(a) + u.normal() * .28); } return { x, y }; };
export default {
  id: 'ml-sobreajuste', titulo: 'Se lo sabe de memoria', nivel: 2, requisitos: ['ml-reparto', 'ml-curva'],
  persona: { nombre: 'Fermín', oficio: 'entrenador de ciclismo', aspecto: { pelo: 'corto', canas: true, gorro: 'gorra' } },
  gancho: 'Mi programa clava los 14 entrenamientos que le enseñé, uno por uno. Le pongo uno nuevo y dice una barbaridad. ¿Cómo puede saberlo todo y no tener ni idea?',
  explicacion: [
    'Una curva muy retorcida puede pasar por todos los puntos sin entender nada: <b>se los aprende de memoria</b>. Una muy rígida no pilla ni la forma.',
    'Tienes dos mandos: cuánto se puede retorcer, y una <b>multa a los pesos grandes</b> (λ, lambda) que la alisa.',
  ],
  reto: { texto: 'Que falle 0,36 o menos en entrenamientos nuevos', pista: 'Mira primero el fallo con lo estudiado. Si ahí ya va mal, le falta juego. Si ahí va perfecto, le sobra.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(8), 14), N = datos(api.azar(77), 80); let d = 12, l = 0, f, ver = false;
    const g = api.grafico(el, { x: [-1.05, 1.05], y: [-2.6, 2.6], ejeX: 'intensidad', ejeY: 'mejora' });
    const cif = api.cifras(el, [{ id: 't', etiqueta: 'fallo con lo estudiado', valor: '' }, { id: 'n', etiqueta: 'fallo con lo nuevo', valor: '¿?' }]);
    const e = c => raizError(f, c.x, c.y);
    const pinta = () => {
      f = api.mate.ajustarPolinomio(T.x, T.y, d, l); g.limpiar(); if (ver) g.puntos(N.x.map((x, i) => [x, N.y[i]]), { c: 'a', r: 3 });
      g.linea(Array.from({ length: 141 }, (_, i) => { const x = -1 + i / 70; return [x, Math.max(-2.9, Math.min(2.9, f(x)))]; }), { c: 'acento', ancho: 3 }); g.puntos(T.x.map((x, i) => [x, T.y[i]]), { c: 'tinta', r: 6 });
      cif.poner('t', api.num(e(T), 2)); cif.poner('n', ver ? api.num(e(N), 2) : '¿?', ver ? (e(N) <= .36 ? 'bien' : 'mal') : '');
    };
    const toca = () => { ver = false; pinta(); };
    api.deslizador(el, { etiqueta: 'Cuánto se puede retorcer (grado)', min: 1, max: 12, paso: 1, valor: d, cambia: v => { d = v; toca(); } });
    api.opciones(el, { etiqueta: 'Multa a los pesos grandes (λ)', opciones: L.map(v => [v, String(v).replace('.', ',')]), valor: l, cambia: v => { l = +v; toca(); } });
    pinta();
    api.boton(el, { texto: 'Ponerle entrenamientos nuevos', pulsa: () => {
      ver = true; pinta(); const t = e(T), n = e(N);
      if (n <= .36) return a.gana(`Falla ${api.num(n, 2)} con lo nuevo y ${api.num(t, 2)} con lo estudiado. ${d > 6 ? 'La curva sigue siendo de grado ' + d + ', pero la multa la ha alisado.' : 'Tiene el juego justo: pilla la forma y deja pasar el ruido.'}`);
      a.falla(t > .4 ? `Falla ${api.num(t, 2)} hasta con lo que ha estudiado. ${l >= 1 ? 'La multa es tan alta que no se atreve a moverse.' : 'Es demasiado rígida para esta forma.'} A esto se le llama sesgo.` : `Con lo estudiado falla ${api.num(t, 2)}; con lo nuevo, ${api.num(n, 2)}. Se ha aprendido los puntos de memoria. A esto se le llama varianza.`);
    } });
  },
  nombre: { es: 'Sobreajuste, sesgo y varianza', en: 'overfitting, bias, variance', texto: 'Memorizar es sobreajuste: varianza alta. Quedarse corto es subajuste: sesgo alto. La multa se llama regularización L2.' },
  formula: 'coste + λ/(2m) · Σ w<sup>2</sup>',
  mas: '<b>Contra el sesgo</b>: modelo más grande, más columnas, bajar λ. <b>Contra la varianza</b>: más datos, menos columnas, subir λ. A b no se le pone multa: apenas cambia nada. En redes enormes esta historia tiene un giro: a veces, después de memorizar, vuelven a mejorar (doble descenso).',
  resumen: 'Si falla en lo estudiado, es sesgo. Si solo falla en lo nuevo, es varianza.',
  llamadas: [{ texto: 'Mi modelo saca un 99 con los datos de siempre y un 60 con los de esta semana. ¿Le pongo más capas?', porque: 'Ya memoriza: más tamaño lo empeora. Hay que frenarlo.' }, { texto: 'Falla lo mismo en lo que estudió y en lo nuevo, y falla mucho. ¿Le subo la multa λ?', porque: 'Se queda corto: necesita más juego, no más multa.' }],
  origen: ['ml-02', 'ml-03', 'ml-04', 'c1-02'], fuentes: ['https://arxiv.org/abs/1812.11118v2'],
};
export async function prueba(t) {
  await t.pulsa('Ponerle entrenamientos nuevos'); await t.espera_falla();
  await t.elige('Multa a los pesos grandes (λ)', .01); await t.pulsa('Ponerle entrenamientos nuevos'); await t.espera_gana();
}
