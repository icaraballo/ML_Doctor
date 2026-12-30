import { arbitro, minimos, raizError, media } from './_comun.js';
// Dos máquinas con datos parecidos. La de pan usa una recta (se queda corta). La de pasteles, un polinomio muy flexible (memoriza).
const real = x => 3 * Math.sin(2.4 * x) + x, RUIDO = .8, TAM = [16, 24, 40, 70, 120, 200, 350];
const pot = g => x => Array.from({ length: g }, (_, k) => x ** (k + 1));
const N = { pan: ['Horno de pan', 1], pas: ['Horno de pasteles', 9] };
export default {
  id: 'ml-curvas', titulo: 'Tres mil euros y dos hornos', nivel: 3, requisitos: ['ml-sobreajuste'],
  persona: { nombre: 'Candela', oficio: 'dueña de un obrador', aspecto: { pelo: 'moño', gorro: 'cocina' } },
  gancho: 'Tengo dos hornos que adivinan el punto de cocción y los dos fallan. Con el dinero que me queda, a cada uno le compro más datos o un modelo mejor. Si me equivoco, me quedo sin Navidad.',
  explicacion: [
    'Entrena con pocos datos, luego con más, y mira dos fallos: con lo estudiado y con lo nuevo.',
    'Si las dos líneas <b>ya se han juntado</b>, más datos no arreglan nada. Si <b>aún hay hueco</b>, más datos lo cierran. La raya discontinua es lo que falla un pastelero experto.',
  ],
  reto: { texto: 'Decide bien los dos gastos', pista: 'Lleva los datos hasta 120 en cada horno y mira si las líneas se tocan o siguen separadas.' },
  montar(el, api) {
    const a = arbitro(api), cache = {}; let q = 'pan', n = 16; const visto = { pan: new Set(), pas: new Set() }, gasto = {};
    const Nx = api.azar(60), X = Array.from({ length: 300 }, () => Nx() * 2 - 1), Y = X.map(x => real(x) + Nx.normal() * RUIDO), suelo = raizError(real, X, Y);
    const mide = (k, m) => cache[k + m] ??= (() => { const f = pot(N[k][1]), r = Array.from({ length: 12 }, (_, s) => { const u = api.azar(200 + s), x = Array.from({ length: m }, () => u() * 2 - 1), y = x.map(v => real(v) + u.normal() * RUIDO), M = minimos(x.map(f), y); return [raizError(v => M.f(f(v)), x, y), raizError(v => M.f(f(v)), X, Y)]; }); const orden = i => r.map(v => v[i]).sort((p, z) => p - z); return [0, 1].map(i => media(orden(i).slice(3, 9))); })();
    api.opciones(el, { etiqueta: 'Qué horno miras', opciones: Object.entries(N).map(([k, v]) => [k, v[0]]), valor: q, cambia: v => { q = v; pinta(); } });
    const g = api.grafico(el, { x: [0, 130], y: [0, 4], ejeX: 'datos para aprender', ejeY: 'fallo' });
    const cif = api.cifras(el, [{ id: 't', etiqueta: 'fallo con lo estudiado', valor: '' }, { id: 'n', etiqueta: 'fallo con lo nuevo', valor: '' }]);
    const S = TAM.slice(0, 5);
    const pinta = () => {
      visto[q].add(n); g.limpiar(); g.linea([[0, suelo], [130, suelo]], { c: 'suave', discontinua: true }); const v = [...visto[q]].sort((p, z) => p - z);
      [[0, 'b'], [1, 'a']].forEach(([i, c]) => { const l = v.map(m => [m, Math.min(3.95, mide(q, m)[i])]); g.linea(l, { c }); g.puntos(l, { c, r: 5 }); });
      g.texto(128, .3, 'azul: estudiado · naranja: nuevo', { ancla: 'derecha' }); const [t, d] = mide(q, n); cif.poner('t', api.num(t, 2)); cif.poner('n', api.num(d, 2));
    };
    api.deslizador(el, { etiqueta: 'Datos que le das', min: 0, max: 4, paso: 1, valor: 0, formato: v => S[v], cambia: v => { n = S[v]; pinta(); } });
    pinta();
    const op = [['datos', 'Más datos'], ['modelo', 'Un modelo con más juego']];
    for (const k of ['pan', 'pas']) api.opciones(el, { etiqueta: `Para el ${N[k][0].toLowerCase()}, compro…`, opciones: op, cambia: v => { gasto[k] = v; } });
    api.boton(el, { texto: 'Gastar el dinero', pulsa: () => {
      if (!gasto.pan || !gasto.pas) return api.decir('Te falta decidir en uno de los dos hornos.');
      if (visto.pan.size < 3 || visto.pas.size < 3) return api.decir('Antes de gastar, prueba con más datos en los dos hornos. Probar con los que ya tienes es gratis.');
      const [pa, pb] = [mide('pan', 120)[1], mide('pas', 24)[1]];
      if (gasto.pan === 'datos') return a.falla(`Horno de pan: con 120 datos fallaba ${api.num(pa, 2)}, y con 350, ${api.num(mide('pan', 350)[1], 2)}. Has pagado para nada: ya falla ${api.num(mide('pan', 120)[0], 2)} hasta con lo estudiado.`);
      if (gasto.pas === 'modelo') return a.falla(`Horno de pasteles: con lo estudiado ya falla ${api.num(mide('pas', 24)[0], 2)}, menos que el experto (${api.num(suelo, 2)}). Un modelo con más juego memoriza todavía más.`);
      a.gana(`Pasteles: de fallar ${api.num(pb, 2)} con 24 datos a ${api.num(mide('pas', 350)[1], 2)} con 350. Pan: con un modelo más flexible y sus datos baja de ${api.num(pa, 2)} a ${api.num((() => { const u = api.azar(9), f = pot(4), x = Array.from({ length: 120 }, () => u() * 2 - 1), y = x.map(v => real(v) + u.normal() * RUIDO), M = minimos(x.map(f), y); return raizError(v => M.f(f(v)), X, Y); })(), 2)}.`);
    } });
  },
  nombre: { es: 'Curvas de aprendizaje', en: 'learning curves, human-level performance', texto: 'El hueco entre el experto y lo estudiado es el sesgo evitable. El hueco entre lo estudiado y lo nuevo es la varianza. Ataca el más grande.' },
  mas: 'Compara siempre con lo que falla una persona experta. Si ella falla un 7,5 % y tu modelo un 8 % al entrenar, ahí no queda casi nada que rascar. Si ella falla un 1 %, hay mucho sesgo que quitar. Un modelo puede superar a las personas, y entonces cuesta más saber cuánto margen queda.',
  resumen: 'Más datos arreglan la varianza, no el sesgo. Mira las curvas antes de pagar.',
  llamadas: [{ texto: 'Mi jefe quiere comprar el doble de fotos porque el modelo falla. ¿Cómo sé si servirá antes de pagar?', porque: 'Se ve probando con parte de los datos que ya tienes.' }],
  origen: ['ml-04', 'c3-01'],
};
export async function prueba(t) {
  for (const k of ['pan', 'pas']) { await t.elige('Qué horno miras', k); for (const i of [0, 1, 2, 3, 4]) await t.desliza('Datos que le das', i); }
  await t.elige('Para el horno de pan, compro…', 'datos'); await t.elige('Para el horno de pasteles, compro…', 'datos'); await t.pulsa('Gastar el dinero'); await t.espera_falla();
  await t.elige('Para el horno de pan, compro…', 'modelo'); await t.pulsa('Gastar el dinero'); await t.espera_gana();
}
