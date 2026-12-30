import { arbitro, barajar } from './_comun.js';
const MAX = 8;
const fotos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const a = -2 + 4 * u(), b = -1.5 + 3 * u(); X.push([a, b]); let c = b > .9 * Math.sin(1.7 * a) ? 1 : 0; if (u() < .05) c = 1 - c; y.push(c); } return { X, y }; };
export default {
  id: 'ml-hiper', titulo: 'Ocho tiros a ciegas', nivel: 3, requisitos: ['ml-gradiente', 'ml-reparto'],
  persona: { nombre: 'Leo', oficio: 'afinador de drones', aspecto: { pelo: 'rizado', gorro: 'gorra' } },
  gancho: 'Mi dron aprende solo, pero antes hay que ponerle dos ruedas a mano: el largo del paso y cuántas neuronas. Nadie sabe los valores buenos. Y solo me quedan ocho baterías.',
  explicacion: [
    'Los pesos (w, b) los aprende el modelo: son <b>parámetros</b>. Las ruedas las pones tú antes de empezar: son <b>hiperparámetros</b>.',
    'Toca el mapa: cada toque entrena un modelo de verdad y te dice su fallo. Dispara lejos unos de otros y luego acércate a lo mejor. En horizontal, cada marca multiplica por diez.',
  ],
  reto: { texto: 'Encuentra una combinación que falle el 10 % o menos', pista: 'Gasta los primeros tiros repartidos por todo el mapa, no en cuadrícula. Los demás, alrededor del mejor.' },
  montar(el, api) {
    const a = arbitro(api), T = fotos(api.azar(4), 120), N = fotos(api.azar(99), 600); let P = [], ocupado = false;
    const g = api.grafico(el, { x: [-4, 1], y: [0, 6], ejeX: 'α: de 0,0001 (−4) a 10 (1)', ejeY: 'neuronas: de 1 (0) a 64 (6)', alto: 300 });
    const cif = api.cifras(el, [{ id: 'q', etiqueta: 'baterías', valor: MAX }, { id: 'm', etiqueta: 'mejor fallo', valor: '—' }]);
    const pinta = () => { g.limpiar(); P.forEach(p => { g.puntos([[p.x, p.y]], { c: p.d <= 10 ? 'bien' : p.d <= 14 ? 'e' : 'mal', r: 13 }); g.texto(p.x, p.y + .38, `${api.num(p.d, 0)} %`, { ancla: 'centro' }); }); cif.poner('q', MAX - P.length); cif.poner('m', P.length ? `${api.num(Math.min(...P.map(p => p.d)), 1)} %` : '—'); };
    g.alTocar(async (x, y) => {
      if (ocupado) return; if (P.length >= MAX) return api.decir('No quedan baterías. Recárgalas con el botón.');
      ocupado = true; api.decir('Entrenando…'); await api.espera(30);
      const n = Math.max(1, Math.round(2 ** y)), al = 10 ** x, m = api.mate.crearModelo({ X: T.X, y: T.y, neuronas: n, act: 'tanh', salida: 'sigmoide', alfa: al, opt: 'adam', l2: .002, init: 'azar', semilla: 1 });
      for (let i = 0; i < 250 && !m.roto(); i++) m.paso();
      const d = api.mate.confusion(N.X.map(v => { const p = m.predecir(v); return Number.isFinite(p) ? p : 0; }), N.y, .5).fallo;
      P.push({ x, y, d }); pinta(); ocupado = false; const que = `Con ${n} ${n === 1 ? 'neurona' : 'neuronas'} y α = ${api.num(al, al < .01 ? 4 : 2)} falla el ${api.num(d, 1)} %.`;
      if (d <= 10) return a.gana(`${que} Lo has encontrado en ${P.length} ${P.length === 1 ? 'tiro' : 'tiros'}.`);
      if (P.length >= MAX) return a.falla(`${que} Se acabaron las baterías. Mira dónde están los números bajos y, al recargar, empieza por ahí.`);
      api.decir(`${que} ${al < .003 ? 'Con un paso tan corto no le da tiempo a aprender.' : al > 1 ? 'Con un paso tan largo va dando tumbos.' : n < 3 ? 'Con tan pocas neuronas le falta juego.' : 'Estás cerca: prueba alrededor.'}`);
    });
    api.boton(el, { texto: 'Recargar las ocho baterías', suave: true, pulsa: () => { P = []; pinta(); api.decir('Ocho tiros nuevos. El mapa es el mismo.'); } });
  },
  nombre: { es: 'Hiperparámetros', en: 'hyperparameters, random search', texto: 'Las ruedas que eliges tú son hiperparámetros. Probar puntos repartidos al azar es búsqueda aleatoria; en filas y columnas, rejilla.' },
  mas: 'Al azar suele ir mejor que en rejilla: cada tiro prueba un valor nuevo de las dos cosas. Hay métodos más listos: la <b>búsqueda bayesiana</b> usa los tiros anteriores para elegir el siguiente, y la <b>reducción sucesiva</b> corta pronto los que van mal. En tus apuntes: <b>panda</b> (cuidas un solo modelo) o <b>caviar</b> (lanzas muchos a la vez).',
  resumen: 'Los parámetros se aprenden. Los hiperparámetros se eligen probando, y se comparan con validación.',
  llamadas: [{ texto: 'El tutorial dice «prueba distintos valores de alfa y de capas». ¿Voy de uno en uno por una cuadrícula?', porque: 'Repartir los intentos al azar explora más valores con el mismo gasto.' }],
  origen: ['c1-03', 'c1-04', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  const tira = async (x, y) => { await t.toca_grafico(x, y); await t.espera(700); };
  for (const p of [[-3.8, .3], [-3.8, 1], [-3.7, 2], [.9, .2], [.9, .5], [.95, 5.8], [-3.9, 5], [-3.9, 3]]) await tira(...p);
  await t.espera_falla(); await t.pulsa('Recargar');
  for (const p of [[-1, 3], [-.7, 3.5], [-1.2, 4], [-.9, 4.5], [-.5, 3]]) await tira(...p);
  await t.espera_gana();
}
