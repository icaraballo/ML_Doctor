import { arbitro, sigmoide, media } from './_comun.js';
const T0 = 2.6;
export default {
  id: 'ml-calibrar', titulo: 'Seguro al 95 %, y llovió', nivel: 4, requisitos: ['ml-logistica'],
  persona: { nombre: 'Celia', oficio: 'organizadora de bodas al aire libre', aspecto: { pelo: 'largo' } },
  gancho: 'Mi aplicación del tiempo acierta bastante. Pero cuando dice «95 % seguro de que no llueve», me llueve una de cada cuatro bodas. ¿Para qué quiero el porcentaje si no es verdad?',
  explicacion: [
    'Junta todos los días en que dijo «90 %». Si es de fiar, <b>habrá salido bien en 9 de cada 10</b>.',
    'En el dibujo, la diagonal es decir la verdad. Los puntos por debajo son días en que iba de sobrada.',
  ],
  reto: { texto: 'Que lo que dice y lo que pasa se separen 3 puntos de media o menos', pista: 'Va de sobrada: hay que bajarle los humos sin cambiar qué días prefiere.' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(14), D = Array.from({ length: 4000 }, () => { const z = u.normal() * 3.4 + .8; return [z, u() < sigmoide(z / T0) ? 1 : 0]; }); let T = 1;
    const g = api.grafico(el, { x: [0, 1], y: [0, 1], ejeX: 'lo que dice', ejeY: 'lo que pasa' });
    const cif = api.cifras(el, [{ id: 'd', etiqueta: 'se separan de media', valor: '' }, { id: 'a', etiqueta: 'días que acierta', valor: '' }, { id: 's', etiqueta: 'un día muy bueno dice', valor: '' }]);
    const grupos = () => Array.from({ length: 10 }, (_, k) => D.map(([z, y]) => [sigmoide(z / T), y]).filter(p => Math.min(9, Math.floor(p[0] * 10)) === k)).filter(q => q.length > 15).map(q => [media(q.map(p => p[0])), media(q.map(p => p[1])), q.length]);
    const sep = q => 100 * q.reduce((s, p) => s + p[2] * Math.abs(p[0] - p[1]), 0) / q.reduce((s, p) => s + p[2], 0);
    const pinta = () => { const q = grupos(); g.limpiar(); g.linea([[0, 0], [1, 1]], { c: 'suave', discontinua: true }); g.linea(q, { c: 'acento' }); g.puntos(q.map(p => [p[0], p[1]]), { c: 'acento', r: 7 });
      cif.poner('d', `${api.num(sep(q))} puntos`, sep(q) <= 3 ? 'bien' : 'mal'); cif.poner('a', api.pct(media(D.map(([z, y]) => +((z > 0) === !!y))))); cif.poner('s', api.pct(sigmoide(5 / T))); };
    api.deslizador(el, { etiqueta: 'Bajarle los humos (dividir entre)', min: .5, max: 6, paso: .1, valor: 1, cambia: v => { T = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Usarla esta temporada', pulsa: () => {
      const s = sep(grupos());
      if (s <= 3) return a.gana(`Se separan ${api.num(s)} puntos. Los días acertados son los mismos que antes, pero ahora un 80 % quiere decir 8 de cada 10.`);
      a.falla(T < T0 ? `Se separan ${api.num(s)} puntos. Sigue de sobrada: a un día muy bueno le pone un ${api.pct(sigmoide(5 / T))} y sale bien el ${api.pct(sigmoide(5 / T0))}.` : `Se separan ${api.num(s)} puntos. Te has pasado de humilde: dice «${api.pct(sigmoide(5 / T))}» en días que salen bien el ${api.pct(sigmoide(5 / T0))}.`);
    } });
  },
  nombre: { es: 'Calibración', en: 'calibration, temperature scaling', texto: 'Un modelo está calibrado cuando sus porcentajes se cumplen. Dividir por un número antes de la sigmoide se llama escalado de temperatura.' },
  mas: 'Se puede acertar mucho y estar mal calibrado. Naive Bayes suele irse a 0 o a 100. El bosque de árboles, al revés: casi nunca se atreve con los extremos. La corrección se ajusta con <b>datos aparte</b>, no con los de entrenar.',
  resumen: 'Si vas a usar el porcentaje, comprueba que un 80 % acierta 8 de cada 10 veces.',
  llamadas: [{ texto: 'El seguro cobra según la probabilidad que da el modelo. Acierta mucho, pero sus «90 %» fallan a menudo. ¿Qué reviso?', porque: 'Los porcentajes no se cumplen, aunque el orden sea bueno.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/modules/calibration.html'],
};
export async function prueba(t) {
  await t.pulsa('Usarla esta temporada'); await t.espera_falla();
  await t.desliza('Bajarle los humos', 2.6); await t.pulsa('Usarla esta temporada'); await t.espera_gana();
}
