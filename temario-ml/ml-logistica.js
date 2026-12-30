import { arbitro, sigmoide, media, logistica } from './_comun.js';
function datos(u) { const L = []; for (let i = 0; i < 36; i++) { const d = 30 * (i + .5) / 36; L.push([d, u() < sigmoide(.34 * (d - 14)) ? 1 : 0]); } return L; }
export default {
  id: 'ml-logistica', titulo: 'Un 130 % de probabilidad', nivel: 2, requisitos: ['ml-gradiente'],
  persona: { nombre: 'Julia', oficio: 'taquillera de un teatro', aspecto: { pelo: 'moño' } },
  gancho: 'Cuanto antes reservan, más me fallan. Mi sobrino hizo una recta para saber quién no vendrá, y a los que reservan con un mes les pone un 130 % de probabilidad. ¿Eso qué es?',
  explicacion: [
    'Arriba, los que faltaron; abajo, los que vinieron. La recta no sabe parar: se sale por arriba y por abajo.',
    'La <b>sigmoide</b> coge cualquier número y lo aplasta entre 0 y 1. Así sí se puede leer como una probabilidad.',
  ],
  reto: { texto: 'Consigue un coste de 0,42 o menos sin pasar nunca del 100 %', pista: 'Aplasta primero. Luego mueve la curva para que cruce el 50 % donde se mezclan los que vienen y los que no.' },
  montar(el, api) {
    const a = arbitro(api), D = datos(api.azar(15)); let s = false, corte = 5, k = .08;
    const z = d => k * (d - corte), f = d => s ? sigmoide(z(d)) : .5 + z(d);
    const g = api.grafico(el, { x: [0, 30], y: [-.5, 1.6], ejeX: 'días de antelación', ejeY: 'probabilidad de faltar' });
    const cif = api.cifras(el, [{ id: 'j', etiqueta: 'coste', valor: '' }, { id: 'm', etiqueta: 'reserva con 30 días', valor: '' }]);
    const coste = () => media(D.map(([d, y]) => { const p = Math.max(1e-6, Math.min(1 - 1e-6, f(d))); return y ? -Math.log(p) : -Math.log(1 - p); }));
    const pinta = () => {
      g.limpiar(); g.linea([[0, 1], [30, 1]], { c: 'suave', discontinua: true, ancho: 1.5 }); g.linea([[0, 0], [30, 0]], { c: 'suave', discontinua: true, ancho: 1.5 });
      g.puntos(D.map(([d, y]) => [d, y, y ? 'a' : 'b']), { r: 5 }); g.linea(Array.from({ length: 91 }, (_, i) => [i / 3, f(i / 3)]), { c: 'acento', ancho: 3 });
      cif.poner('j', s ? api.num(coste(), 2) : '—', s && coste() <= .42 ? 'bien' : ''); cif.poner('m', api.pct(f(30)), f(30) > 1 ? 'mal' : '');
    };
    api.interruptor(el, { etiqueta: 'Aplastar entre 0 y 1', valor: s, cambia: v => { s = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Dónde cruza el 50 %', min: 0, max: 30, paso: .5, valor: corte, formato: v => `${api.num(v, 1)} días`, cambia: v => { corte = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Cuesta (w)', min: .02, max: 1, paso: .02, valor: k, cambia: v => { k = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Colgarla en la taquilla', pulsa: () => {
      if (!s && f(30) <= 1 && f(0) >= 0) return a.falla(`Para que la recta no se salga la has tumbado tanto que ya no distingue: ${api.pct(f(0))} al del mismo día y ${api.pct(f(30))} al de un mes. Necesitas algo que se doble.`);
      if (!s) return a.falla(`A quien reserva con 30 días le das un ${api.pct(f(30))}, y al del mismo día un ${api.pct(f(0))}. Una probabilidad no puede salirse de 0 a 100.`);
      const j = coste(), mejor = logistica(D.map(d => [d[0]]), D.map(d => d[1]), { pasos: 2000 });
      if (j <= .42) return a.gana(`Coste de ${api.num(j, 2)}. A quien reserva con 20 días le sale un ${api.pct(f(20))}; el ordenador, dando pasos él solo, dice ${api.pct(mejor.f([20]))}.`);
      a.falla(`Coste de ${api.num(j, 2)}. ${Math.abs(corte - 14) > 4 ? `Cruza el 50 % en ${api.num(corte, 1)} días, y ahí ${corte < 14 ? 'todavía vienen casi todos' : 'ya faltan casi todos'}.` : k < .2 ? 'La curva es tan tumbada que siempre dice «puede que sí, puede que no».' : 'La curva es tan de golpe que, cuando falla, falla segurísima. Y eso se paga caro.'}`);
    } });
  },
  nombre: { es: 'Regresión logística', en: 'logistic regression', texto: 'Se llama regresión, pero sirve para decir sí o no. La curva que aplasta es la sigmoide. Donde vale 50 % está la frontera de decisión.' },
  formula: 'g(z) = 1 / (1 + e<sup>−z</sup>)<br>coste = −log(p) si pasó · −log(1 − p) si no pasó',
  mas: 'El coste no es el de la recta. Con la sigmoide, el error al cuadrado deja un valle con baches; la <b>entropía cruzada</b> lo deja liso y castiga mucho estar seguro y equivocarse.',
  resumen: 'Para un sí o un no: la misma cuenta de siempre, aplastada entre 0 y 1.',
  llamadas: [{ texto: 'Quiero la probabilidad de que un paquete llegue tarde y mi recta me da −12 %. ¿Qué le falta?', porque: 'Falta aplastar el resultado entre 0 y 1.' }],
  origen: ['ml-01'],
};
export async function prueba(t) {
  await t.pulsa('Colgarla en la taquilla'); await t.espera_falla();
  await t.cambia('Aplastar entre 0 y 1'); await t.desliza('Dónde cruza el 50 %', 14); await t.desliza('Cuesta (w)', .34); await t.pulsa('Colgarla en la taquilla'); await t.espera_gana();
}
