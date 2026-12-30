/** Mínimos cuadrados con un poquito de regularización. */
export function ajusta(X, y) { const n = X[0].length, A = Array.from({ length: n }, () => new Float64Array(n + 1)); X.forEach((x, i) => { for (let a = 0; a < n; a++) { for (let b = 0; b < n; b++) A[a][b] += x[a] * x[b]; A[a][n] += x[a] * y[i]; } }); for (let a = 0; a < n; a++) A[a][a] += .1; for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; } return A.map((f, i) => f[n] / f[i]); }
const D = 12, pr = (w, x) => w.reduce((s, v, i) => s + v * x[i], 0), HUESO = [[.9, .4, 0, .3], [0, .5, .8, -.4]];
const mano = u => Array.from({ length: D }, () => u.normal()), huesos = x => HUESO.map(h => h.reduce((s, v, i) => s + v * x[i], 0)), edad = (x, u) => 2 * huesos(x)[0] + 1.6 * huesos(x)[1] + .7 * x[6] + .6 * x[8] + u.normal() * .8;
/** Error medio, en años, de ir directo o por pasos con n radiografías completas. Media de 12 repeticiones. */
export function comparar(azar, n) {
  let d = 0, p = 0; const R = 12; for (let r = 0; r < R; r++) { const u = azar(50 + r + n), X = Array.from({ length: n }, () => mano(u)), y = X.map(x => edad(x, u)), Z = Array.from({ length: 400 }, () => mano(u)), H = Z.map(x => huesos(x).map(v => v + u.normal() * .1));
    const wd = ajusta(X, y), wh = [0, 1].map(j => ajusta(Z, H.map(h => h[j]))), V = Array.from({ length: 400 }, () => mano(u)), wy = ajusta(V.map(huesos), V.map(x => edad(x, u))), T = Array.from({ length: 300 }, () => mano(u));
    T.forEach(x => { const real = edad(x, { normal: () => 0 }); d += Math.abs(pr(wd, x) - real) / 300 / R; p += Math.abs(pr(wy, wh.map(w => pr(w, x))) - real) / 300 / R; }); }
  return { directo: d, pasos: p };
}
const CLI = [['pueblo', 'Consultorio del pueblo', 10], ['comarca', 'Hospital comarcal', 14], ['red', 'Red de 40 hospitales', 3000]];
export default {
  id: 'ia-extremo', titulo: '¿De un tirón o por pasos?', nivel: 3, requisitos: ['ia-neurona', 'ml-metricas'],
  persona: { nombre: 'Leonor', oficio: 'radióloga infantil', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Con una radiografía de la mano calculo la edad de un niño. Yo primero mido huesos y luego miro una tabla. Mi sobrino dice que la red lo haga todo de un tirón. ¿Quién tiene razón?',
  explicacion: [
    '<b>Por pasos</b>: una red mide los huesos y otra pasa de huesos a edad. De cada mitad hay cientos de ejemplos en los libros.',
    '<b>De un tirón</b>: de la foto a la edad. Hace falta la pareja completa, foto y edad, pero la red puede usar pistas que a nadie se le ocurrió medir.',
  ],
  reto: { texto: 'Reparte los tres centros: a quién le conviene cada camino', pista: 'Mide el error de los dos caminos según cuántas parejas foto-edad tenga cada centro.' },
  montar(el, api) {
    const N = [8, 10, 14, 18, 30, 60, 150, 500, 1000, 3000], hechos = {}; let i = 0;
    const g = api.grafico(el, { x: [.8, 3.6], y: [0, 3], ejeX: 'parejas foto-edad (escala: 1 = 10, 2 = 100, 3 = 1.000)', ejeY: 'error en años' });
    const pinta = () => { g.limpiar(); const p = Object.keys(hechos).map(Number).sort((a, b) => a - b), l = Math.log10; for (const [k, c] of [['directo', 'a'], ['pasos', 'b']]) { g.linea(p.map(n => [l(n), hechos[n][k]]), { c }); g.puntos(p.map(n => [l(n), hechos[n][k]]), { c }); } };
    api.texto(el, '<small>Naranja: de un tirón. Azul: por pasos.</small>');
    api.deslizador(el, { etiqueta: 'Parejas foto-edad', min: 0, max: N.length - 1, valor: 0, formato: v => api.num(N[v], 0), cambia: v => { i = v; } });
    api.boton(el, { texto: 'Medir los dos caminos', suave: true, pulsa: async () => { const n = N[i]; await api.espera(30); const r = hechos[n] = comparar(api.azar, n); pinta(); api.decir(`Con ${api.num(n, 0)} parejas: de un tirón se equivoca ${api.num(r.directo, 2)} años; por pasos, ${api.num(r.pasos, 2)}.`); } });
    const c = api.clasificar(el, { etiqueta: 'Qué le dices a cada uno', fichas: CLI.map(([k, t, n]) => [k, `${t}: ${api.num(n, 0)} parejas`]), cajas: [['pasos', 'Por pasos'], ['directo', 'De un tirón']] });
    api.boton(el, { texto: 'Mandar la recomendación', pulsa: () => {
      if (Object.keys(c.reparto).length < 3) return api.falla('Falta algún centro por colocar.'); if (Object.keys(hechos).length < 2) return api.falla('Has medido como mucho una vez. Sin comparar pocas y muchas parejas, es a ojo.');
      const R = CLI.map(([k, t, n]) => { const r = hechos[n] || comparar(api.azar, n), b = r.directo < r.pasos ? 'directo' : 'pasos'; c.marcar(k, c.reparto[k] === b ? 'bien' : 'mal'); return { k, t, r, ok: c.reparto[k] === b }; }), mal = R.find(r => !r.ok);
      if (mal) return api.falla(`${mal.t}: de un tirón se equivoca ${api.num(mal.r.directo, 2)} años y por pasos ${api.num(mal.r.pasos, 2)}.`);
      api.gana(`Con pocas parejas, por pasos: aprovecha lo que ya sabéis de huesos. Con 3.000, de un tirón baja a ${api.num(R[2].r.directo, 2)} años, porque usa pistas que la tabla no recoge.`);
    } });
  },
  nombre: { es: 'De extremo a extremo', en: 'end-to-end learning', texto: 'Ir de la entrada a la respuesta con una sola red, sin pasos diseñados a mano. A favor: deja hablar a los datos. En contra: necesita muchos y tira conocimiento que ya tenías.' },
  mas: 'La traducción es el caso contrario: hay millones de parejas de frases en dos idiomas, y por eso hoy se hace de un tirón. Los datos de esta prueba son simulados; los errores salen de ajustar los dos caminos de verdad.',
  resumen: 'De un tirón, solo si te sobran ejemplos completos. Si no, por pasos.',
  llamadas: [{ texto: 'Quiero que una red pase de la foto de la obra al presupuesto final. Tengo nueve presupuestos. Lo que sí tengo son miles de planos medidos.', porque: 'Con nueve ejemplos completos no puede ir de un tirón. Mejor medir primero y presupuestar después.' }],
  origen: ['c3-03'],
};
export async function prueba(t) {
  await t.pulsa('Medir los dos'); await t.desliza('Parejas', 9); await t.pulsa('Medir los dos'); await t.clasifica({ pueblo: 'directo', comarca: 'pasos', red: 'directo' }); await t.pulsa('Mandar'); await t.espera_falla();
  await t.clasifica({ pueblo: 'pasos' }); await t.pulsa('Mandar'); await t.espera_gana();
}
