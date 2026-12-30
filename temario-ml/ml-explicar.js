import { arbitro, arbol, usa, media, barajar, fallo } from './_comun.js';
const C = [['ing', 'Ingresos'], ['cp', 'Código postal'], ['deuda', 'Deudas'], ['edad', 'Edad'], ['movil', 'Marca del móvil']];
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const g = u(), z = Math.floor(u() * 10), d = u(), e = 18 + Math.floor(u() * 60), m = Math.floor(u() * 5); X.push([g, z, d, e, m]); let c = z >= 4 ? (d < .82 ? 1 : 0) : (g > .72 && d < .5 ? 1 : 0); if (u() < .05) c = 1 - c; y.push(c); } return { X, y }; };
export default {
  id: 'ml-explicar', titulo: '¿Por qué me han dicho que no?', nivel: 4, requisitos: ['ml-bosque'],
  persona: { nombre: 'Yolanda', oficio: 'defensora del cliente en un banco', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Me llegan quejas de gente con buen sueldo a la que el programa le niega la tarjeta. Los del banco dicen que «mira sobre todo los ingresos». Yo no me lo creo. ¿Cómo lo compruebo sin abrirlo?',
  explicacion: [
    'Truco: coge una columna y <b>baraja sus valores entre los clientes</b>. A cada uno le toca el dato de otro.',
    'Si el programa empieza a fallar mucho, es que dependía de esa columna. Si ni se entera, es que no la usaba.',
  ],
  reto: { texto: 'Ordena las cinco columnas, de la que más usa a la que menos', pista: 'Baraja las cinco, una por una, y compara cuánto sube el fallo. Las dos últimas apenas se distinguen: da igual cuál pongas antes.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(27), 500), N = datos(api.azar(72), 600), us = api.azar(3), B = Array.from({ length: 25 }, () => { const id = T.X.map(() => Math.floor(us() * T.X.length)); return arbol(id.map(i => T.X[i]), id.map(i => T.y[i]), { prof: 7, minimo: 4, columnas: 3, u: us }); }), f = x => media(B.map(t => usa(t, x)));
    const base = fallo(f, N.X, N.y), sube = C.map((_, j) => media([0, 1, 2].map(s => { const p = barajar(N.X.map(x => x[j]), api.azar(40 + s)); return fallo(f, N.X.map((x, i) => x.map((v, k) => k === j ? p[i] : v)), N.y); })) - base), vis = new Set();
    api.texto(el, `Con los datos en su sitio, el programa falla el ${api.num(base, 1)} %. Toca una columna para barajarla.`);
    const fila = () => C.map((c, j) => [vis.has(j) ? `${c[1]}: sube` : `Barajar ${c[1].toLowerCase()}`, vis.has(j) ? Math.max(0, sube[j]) : null, 'acento']);
    const b = api.barras(el, { datos: fila(), max: 35, formato: v => v === null ? '¿?' : `+${api.num(v, 1)}`, toca: j => { vis.add(j); b.poner(fila()); api.decir(`Con ${C[j][1].toLowerCase()} barajado, el fallo pasa del ${api.num(base, 1)} % al ${api.num(base + sube[j], 1)} %.`); } });
    const l = api.ordenar(el, { etiqueta: 'De la que más usa a la que menos', elementos: C });
    api.boton(el, { texto: 'Firmar el informe', pulsa: () => {
      const o = l.orden, v = o.map(k => Math.max(0, sube[C.findIndex(c => c[0] === k)])), i = v.findIndex((x, q) => q < 4 && x < v[q + 1] - 1), nom = k => C.find(c => c[0] === k)[1];
      if (vis.size < 5) return a.falla(`Has barajado ${vis.size} de 5 columnas. Firmar un informe sin mirar es lo que hizo el banco.`);
      if (i >= 0) return a.falla(`Pones «${nom(o[i])}» por delante de «${nom(o[i + 1])}», pero al barajarlas el fallo sube ${api.num(v[i], 1)} y ${api.num(v[i + 1], 1)} puntos.`);
      a.gana(`Lo que más pesa es el código postal: sin él, el fallo sube ${api.num(sube[1], 0)} puntos. Los ingresos, ${api.num(sube[0], 0)}. Yolanda ya sabe qué preguntar en la próxima reunión.`);
    } });
  },
  nombre: { es: 'Importancia por permutación', en: 'permutation importance, SHAP, LIME', texto: 'Barajar una columna y medir cuánto empeora vale para cualquier modelo, aunque no puedas abrirlo.' },
  mas: 'Mide lo que usa <b>este</b> modelo, no lo que importa en la vida. Si dos columnas dicen casi lo mismo, las dos parecen poco importantes, porque una tapa a la otra. Para explicar <b>un caso concreto</b> («¿por qué a mí?») se usan SHAP, que reparte el resultado entre las columnas, o LIME, que imita al modelo cerca de ese caso.',
  resumen: 'Baraja una columna: si el modelo empeora mucho, dependía de ella.',
  llamadas: [{ texto: 'Mi modelo de contratación va bien, pero temo que se esté fijando en la universidad. ¿Cómo lo sé sin ver su interior?', porque: 'Si desordenas esa columna y todo sigue igual, no la usaba.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/modules/permutation_importance.html', 'https://christophm.github.io/interpretable-ml-book/'],
};
export async function prueba(t) {
  await t.pulsa('Firmar el informe'); await t.espera_falla();
  for (let i = 0; i < 5; i++) await t.toca_barra(i);
  await t.pulsa('Firmar el informe'); await t.espera_falla();
  await t.ordena(['cp', 'deuda', 'ing', 'edad', 'movil']); await t.pulsa('Firmar el informe'); await t.espera_gana();
}
