import { arbitro, minimos, raizError, media } from './_comun.js';
const C = ['Sabor', 'Precio', 'Espera', 'Color del envase', 'Día de la semana', 'Nombre', 'Música', 'Signo del zodiaco', 'Servilletas', 'Letra del menú'], W = [7, -5, -4, 0, 0, 0, 0, 0, 0, 0], LAM = [0, .2, .5, 1, 1.5, 2, 3, 5];
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const x = C.map(() => u.normal()); X.push(x); y.push(50 + x.reduce((s, v, j) => s + v * W[j], 0) + u.normal() * 5); } return { X, y }; };
function lasso(X, y, l) { const p = X[0].length, n = X.length, w = new Array(p).fill(0); let b = media(y); for (let t = 0; t < 80; t++) { b = media(y.map((v, i) => v - X[i].reduce((s, q, j) => s + q * w[j], 0))); for (let j = 0; j < p; j++) { let r = 0, z = 0; for (let i = 0; i < n; i++) { let f = b; for (let k = 0; k < p; k++) if (k !== j) f += X[i][k] * w[k]; r += X[i][j] * (y[i] - f); z += X[i][j] ** 2; } r /= n; z /= n; w[j] = Math.sign(r) * Math.max(0, Math.abs(r) - l) / z; } } return { w, f: x => x.reduce((s, v, j) => s + v * w[j], b) }; }
export default {
  id: 'ml-lasso', titulo: 'Diez preguntas son muchas preguntas', nivel: 3, requisitos: ['ml-sobreajuste'],
  persona: { nombre: 'Tomás', oficio: 'dueño de una hamburguesería', aspecto: { pelo: 'rizado', gorro: 'cocina' } },
  gancho: 'Hago una encuesta de diez preguntas para saber si volverán. A la cuarta, la gente se levanta y se va. ¿Con cuáles me quedo sin perder puntería?',
  explicacion: [
    'Cada barra es lo que pesa una pregunta. Podemos poner una <b>multa por pesar</b>, y hay dos formas de cobrarla.',
    '<b>Por el cuadrado</b>: aprieta mucho a las grandes y casi nada a las pequeñas. <b>Por el tamaño</b>: aprieta igual a todas, y las que no lo valen <b>se quedan a cero</b>.',
  ],
  reto: { texto: 'Quédate con 3 preguntas y falla menos de 6 puntos', pista: 'Con una de las dos multas, por mucho que subas, ninguna barra llega a cero del todo.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(17), 120), N = datos(api.azar(50), 400); let tipo = 'l2', l = 0, m;
    const b = api.barras(el, { datos: [], max: 8, formato: v => v === 0 ? '0' : api.num(v, 2) }), cif = api.cifras(el, [{ id: 'n', etiqueta: 'preguntas que quedan', valor: '' }, { id: 'e', etiqueta: 'fallo con clientes nuevos', valor: '—' }]);
    const quedan = () => m.w.filter(v => Math.abs(v) > 1e-9).length;
    const pinta = () => { m = tipo === 'l1' ? lasso(T.X, T.y, l) : minimos(T.X, T.y, l * 120); b.poner(C.map((c, j) => [c, Math.abs(m.w[j]) < 1e-9 ? 0 : m.w[j], m.w[j] < 0 ? 'b' : 'a'])); cif.poner('n', quedan()); cif.poner('e', '—'); };
    api.opciones(el, { etiqueta: 'Cómo cobras la multa', opciones: [['l2', 'Por el cuadrado'], ['l1', 'Por el tamaño']], valor: tipo, cambia: v => { tipo = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Multa (λ)', min: 0, max: LAM.length - 1, paso: 1, valor: 0, formato: i => String(LAM[i]).replace('.', ','), cambia: i => { l = LAM[i]; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Imprimir la encuesta', pulsa: () => {
      const e = raizError(m.f, N.X, N.y), n = quedan(); cif.poner('e', `${api.num(e)} puntos`, e < 6 ? 'bien' : 'mal');
      if (n === 3 && e < 6) return a.gana(`Tres preguntas y falla ${api.num(e)} puntos. Quedan ${C.filter((_, j) => Math.abs(m.w[j]) > 1e-9).map(c => c.toLowerCase()).join(', ')}. El signo del zodiaco, a la basura.`);
      if (n > 3) return a.falla(tipo === 'l2' ? `Siguen las ${n} preguntas. ${l ? 'Las barras han encogido, pero ninguna ha llegado a cero: esta multa cada vez aprieta menos a las pequeñas.' : 'Sin multa, todas pesan un poco, hasta el zodiaco.'}` : `Quedan ${n} preguntas. Aprieta un poco más.`);
      a.falla(`Te has pasado: ${n === 0 ? 'no queda ninguna pregunta' : n < 3 ? `quedan ${n}` : 'quedan las tres, pero muy encogidas'} y falla ${api.num(e)} puntos.`);
    } });
  },
  nombre: { es: 'Lasso (L1) y Ridge (L2)', en: 'Lasso, Ridge, Elastic-Net', texto: 'La multa por el tamaño es L1 o Lasso: elige columnas. La multa por el cuadrado es L2 o Ridge: encoge sin borrar. Mezclar las dos es Elastic-Net.' },
  formula: 'L1: λ · Σ |w| &nbsp;·&nbsp; L2: λ · Σ w<sup>2</sup>',
  mas: 'Antes hay que normalizar: si una columna va en miles, su peso es diminuto y la multa casi no la toca. Si dos columnas dicen casi lo mismo, Lasso suele quedarse con una, un poco al azar; ahí va mejor Elastic-Net.',
  resumen: 'L2 encoge los pesos. L1 deja algunos a cero y te dice qué columnas sobran.',
  llamadas: [{ texto: 'Cada sensor me cuesta 300 € y tengo 40. ¿Cómo sé cuáles puedo quitar sin perder puntería?', porque: 'Hay una multa que pone a cero lo que no aporta.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/user_guide.html'],
};
export async function prueba(t) {
  await t.desliza('Multa (λ)', 5); await t.pulsa('Imprimir la encuesta'); await t.espera_falla();
  await t.elige('Cómo cobras la multa', 'l1'); for (const i of [3]) await t.desliza('Multa (λ)', i);
  await t.pulsa('Imprimir la encuesta'); await t.espera_gana();
}
