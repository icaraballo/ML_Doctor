import { arbitro } from './_comun.js';
const A = [[1.2, 6.8], [2, 8.2], [2.6, 6.1], [3.3, 7.6], [1.6, 5.2], [4.1, 8.8], [3.4, 5.9], [4.6, 7.2]], B = [[5.2, 3.1], [6.4, 2], [7.1, 4.4], [8.3, 3], [6.1, 4.1], [8.8, 5.3], [4.4, 1.6], [7.6, 1.5]];
// Calle que deja una recta que pasa por p y q: {ancho, bien}. Lado A y lado B a cada parte.
function calle(p, q) { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1e-6, d = r => ((r[0] - p[0]) * dy - (r[1] - p[1]) * dx) / L; let a = A.map(d), b = B.map(d); if (a.reduce((s, v) => s + v, 0) > 0) { a = a.map(v => -v); b = b.map(v => -v); } return { ma: Math.min(...a.map(v => -v)), mb: Math.min(...b), mal: a.filter(v => v >= 0).length + b.filter(v => v <= 0).length }; }
export default {
  id: 'ml-svm', titulo: 'La calle más ancha posible', nivel: 3, requisitos: ['ml-logistica'],
  persona: { nombre: 'Blas', oficio: 'urbanista del ayuntamiento', aspecto: { pelo: 'corto', gafas: true, barba: true } },
  gancho: 'Tengo que trazar una calle recta entre las casas naranjas y las azules. Pasar, pasa por muchos sitios. Pero quiero que quede lo más lejos posible de todas, por si mañana alguien construye pegado.',
  explicacion: [
    'Arrastra los dos extremos de la calle. Cada lado tiene que quedarse con <b>un solo color</b>.',
    'Lo ancha que puede ser depende solo de <b>las casas más cercanas</b>. Las demás podrían moverse y daría igual.',
  ],
  reto: { texto: 'Traza una calle de 2,9 de ancho o más, sin tocar ninguna casa', pista: 'Si un lado roza una casa y el otro tiene hueco, aún puedes girar o mover la calle hacia el hueco.' },
  montar(el, api) {
    const a = arbitro(api); let p = [0, 3.2], q = [10, 7.4];
    const g = api.grafico(el, { x: [0, 10], y: [0, 10], ejeX: 'este', ejeY: 'norte', alto: 330 });
    const cif = api.cifras(el, [{ id: 'w', etiqueta: 'ancho de la calle', valor: '' }, { id: 'm', etiqueta: 'casas en el lado que no es', valor: '' }]);
    const ancho = c => c.mal ? 0 : 2 * Math.min(c.ma, c.mb);
    const pinta = () => {
      const c = calle(p, q), w = ancho(c) / 2, L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / L, ny = (q[0] - p[0]) / L; g.limpiar();
      const ex = [p, q].map((r, i) => { const s = i ? 1 : -1; return [r[0] + s * (q[0] - p[0]) / L * 3, r[1] + s * (q[1] - p[1]) / L * 3]; });
      if (w > 0) for (const s of [-1, 1]) g.linea(ex.map(r => [r[0] + s * nx * w, r[1] + s * ny * w]), { c: 'suave', discontinua: true });
      g.linea(ex, { c: 'acento', ancho: 3 }); g.puntos(A, { c: 'a', r: 7 }); g.puntos(B, { c: 'b', r: 7 }); cif.poner('w', c.mal ? '—' : api.num(ancho(c), 2), ancho(c) >= 2.9 ? 'bien' : ''); cif.poner('m', c.mal, c.mal ? 'mal' : 'bien');
    };
    pinta(); g.arrastrable(...p, { etiqueta: 'Extremo izquierdo', mueve: (x, y) => { p = [x, y]; pinta(); } }); g.arrastrable(...q, { etiqueta: 'Extremo derecho', mueve: (x, y) => { q = [x, y]; pinta(); } });
    api.boton(el, { texto: 'Empezar la obra', pulsa: () => {
      const c = calle(p, q), w = ancho(c);
      if (w >= 2.9) return a.gana(`Una calle de ${api.num(w, 2)} de ancho. Solo la sujetan las casas que la rozan por los dos lados.`);
      a.falla(c.mal ? `Hay ${c.mal} ${c.mal === 1 ? 'casa' : 'casas'} en el lado que no es.` : `Pasa, pero solo mide ${api.num(w, 2)} de ancho. Tienes ${api.num(c.ma, 2)} libres hacia las naranjas y ${api.num(c.mb, 2)} hacia las azules${Math.abs(c.ma - c.mb) < .15 ? ': está centrada, prueba a girarla.' : ': muévela hacia el hueco.'}`);
    } });
  },
  nombre: { es: 'Máquina de vectores de soporte', en: 'support vector machine, SVM', texto: 'Busca la frontera con más margen. Las casas que tocan el borde son los vectores de soporte: las únicas que cuentan.' },
  mas: '¿Y si no se pueden separar con una recta? El <b>truco del kernel</b>: es como levantar unos puntos de la mesa y cortar con una hoja; visto desde arriba, el corte es una curva. Y se puede dejar que alguna casa invada la calle a cambio de una multa. Hay que normalizar.',
  resumen: 'Entre todas las fronteras que valen, elige la que deja más margen.',
  llamadas: [{ texto: 'Mi frontera separa bien, pero pasa rozando a un cliente. En cuanto llega uno parecido, falla. ¿Qué busco?', porque: 'Una frontera con más margen aguanta mejor los casos nuevos.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/user_guide.html'],
};
export async function prueba(t) {
  await t.pulsa('Empezar la obra'); await t.espera_falla();
  await t.arrastra('Extremo izquierdo', .1, 0); await t.arrastra('Extremo derecho', 9.4, 10); await t.pulsa('Empezar la obra'); await t.espera_gana();
}
