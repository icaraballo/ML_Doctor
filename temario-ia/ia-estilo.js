import { pixeles, punto, media } from './_comun.js';
const N = 24, B = N - 4, img = f => Array.from({ length: N }, (_, i) => Float64Array.from({ length: N }, (_, j) => f(i, j)));
const CASA = img((i, j) => { const x = Math.abs(j - 11.5); return i >= 11 && i <= 20 && x <= 7 ? (i >= 15 && x <= 1.6 ? 0 : 1) : i < 11 && i >= 3 && x <= (i - 3) * 1.2 ? 1 : 0; });
const TELA = { rayas: img((i, j) => (i + j) % 6 < 3 ? 1 : 0) };
export function taller(azar) {
  const u = azar(3), F = Array.from({ length: 10 }, () => { const f = Array.from({ length: 25 }, () => u.normal()), m = media(f); return f.map(v => (v - m) / 5); });
  const act = I => F.map(f => { const o = []; for (let i = 2; i < N - 2; i++) for (let j = 2; j < N - 2; j++) { let s = 0; for (let a = 0; a < 25; a++) s += f[a] * I[i - 2 + (a / 5 | 0)][j - 2 + a % 5]; o.push(Math.max(0, s)); } return o; });
  const gram = A => A.map(p => A.map(q => punto(p, q) / p.length)), cont = I => { const o = []; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { let s = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) s += I[i + a][j + b] / 9; o.push(s); } return o; };
  const dif = (G, H) => media(G.flatMap((f, a) => f.map((v, b) => (v - H[a][b]) ** 2)));
  return function* pintar(tela, peso, pasos = 150) {
    const GS = gram(act(TELA[tela])), CC = cont(CASA), X = CASA.map(f => Float64Array.from(f)), M = img(() => 0), V = img(() => 0), d0 = dif(gram(act(CASA)), GS);
    const nota = () => ({ X, estilo: Math.max(0, 1 - dif(gram(act(X)), GS) / d0), casa: Math.max(0, 1 - Math.sqrt(media(cont(X).map((v, p) => (v - CC[p]) ** 2))) * 2) });
    for (let t = 1; t <= pasos; t++) { const A = act(X), G = gram(A), g = img(() => 0);
      A.forEach((a, k) => { for (let p = 0; p < a.length; p++) if (a[p] > 0) { let e = 0; for (let q = 0; q < A.length; q++) e += (G[k][q] - GS[k][q]) * A[q][p]; const i = 2 + (p / B | 0), j = 2 + p % B; for (let b = 0; b < 25; b++) g[i - 2 + (b / 5 | 0)][j - 2 + b % 5] += peso * e * 4 / a.length * F[k][b]; } });
      const K = cont(X); K.forEach((v, p) => { const i = 1 + (p / (N - 2) | 0), j = 1 + p % (N - 2), d = 2 * (v - CC[p]) / 9 / K.length; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) g[i + a][j + b] += d; });
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { M[i][j] = .9 * M[i][j] + .1 * g[i][j]; V[i][j] = .99 * V[i][j] + .01 * g[i][j] ** 2; X[i][j] = Math.max(0, Math.min(1, X[i][j] - .05 * M[i][j] / (1 - .9 ** t) / (Math.sqrt(V[i][j] / (1 - .99 ** t)) + 1e-9))); }
      if (t % 10 === 0) yield nota(); }
  };
}
export default {
  id: 'ia-estilo', titulo: 'Píntamela a rayas', nivel: 4, requisitos: ['ia-filtro'],
  persona: { nombre: 'Chelo', oficio: 'modista', aspecto: { pelo: 'rizado', gafas: true } },
  gancho: 'Quiero estampar camisetas con el dibujo de mi casa, pero hecho con la tela de rayas de mi abuela. Si me paso, solo se ven rayas. Si me quedo corta, es la casa de siempre.',
  explicacion: [
    'Una red que ya sabe ver mira dos cosas. La <b>forma</b>: qué hay y dónde. Y la <b>textura</b>: qué trazos aparecen juntos, da igual en qué sitio.',
    'No se entrena la red: se <b>retocan los píxeles</b> poco a poco hasta que la forma se parezca a la casa y la textura a la tela. Tú decides cuánto pesa cada cosa.',
  ],
  reto: { texto: 'Que se reconozca la casa (55 % o más) y la tela (45 % o más)', pista: 'Prueba los dos extremos del mando. Lo que buscas está en medio.' },
  montar(el, api) {
    const T = taller(api.azar), PESO = [.01, .03, .1, .2, .3, .5, 1, 3, 10]; const tela = 'rayas'; let p = 0, X = CASA, tanda = 0;
    const l = api.lienzo(el, { ancho: 400, alto: 270, titulo: 'la casa, la tela y la camiseta', pinta(g) { pixeles(g, api, CASA, { x: 6, y: 6, lado: 5 }); pixeles(g, api, TELA[tela], { x: 6, y: 140, lado: 5 }); pixeles(g, api, X, { x: 146, y: 6, lado: 10.4, c: 'c' }); } });
    const cero = () => { tanda++; X = CASA; l.pintar(); };
    api.deslizador(el, { etiqueta: 'Cuánto manda la tela', min: 0, max: PESO.length - 1, valor: p, formato: v => api.num(PESO[v], 2), cambia: v => { p = v; cero(); } });
    api.boton(el, { texto: 'Estampar', pulsa: async () => { cero(); const yo = tanda; let r; for (r of T(tela, PESO[p])) { if (yo !== tanda) return; X = r.X; l.pintar(); await api.fotograma(); }
      c.poner('f', api.pct(r.casa), r.casa >= .55 ? 'bien' : 'mal'); c.poner('t', api.pct(r.estilo), r.estilo >= .45 ? 'bien' : 'mal');
      if (r.casa >= .55 && r.estilo >= .45) return api.gana(`Casa ${api.pct(r.casa)}, tela ${api.pct(r.estilo)}. Es tu casa y es la tela de tu abuela.`);
      api.falla(r.estilo < .45 ? `La tela solo se nota un ${api.pct(r.estilo)}. Es la casa de siempre con alguna arruga.` : `La casa se reconoce un ${api.pct(r.casa)}. Eso ya es solo tela.`); } });
    const c = api.cifras(el, [{ id: 'f', etiqueta: 'Se reconoce la casa', valor: '—' }, { id: 't', etiqueta: 'Se reconoce la tela', valor: '—' }]);
  },
  nombre: { es: 'Transferencia de estilo', en: 'neural style transfer', texto: 'Se baja un coste con dos partes: <b>contenido</b> y <b>estilo</b>. Aquí el descenso del gradiente no cambia los pesos de la red, cambia la imagen.' },
  formula: 'J = α · J<sub>contenido</sub> + β · J<sub>estilo</sub>',
  mas: 'En el método original se usa una red ya entrenada con millones de fotos (VGG). El contenido sale de una capa <b>profunda</b> y el estilo de <b>cinco capas</b>, de la primera a la última. La textura se mide viendo qué filtros se encienden a la vez (matriz de Gram). Aquí la red es diminuta y sus filtros son al azar, pero la cuenta es la misma.',
  resumen: 'Forma de una imagen, textura de otra, y un mando para repartir.',
  llamadas: [{ texto: 'Tengo la foto de la plaza y un cuadro de acuarela. Quiero la plaza como si la hubiera pintado esa acuarela, sin dibujarla de cero.', porque: 'Se toma la forma de la foto y la textura del cuadro.' }],
  origen: ['c4-05', 'MD-Apuntes §3'], fuentes: ['https://ar5iv.labs.arxiv.org/html/1508.06576'],
};
export async function prueba(t) {
  await t.pulsa('Estampar'); await t.espera_falla(); await t.desliza('Cuánto manda', 8); await t.pulsa('Estampar'); await t.espera_falla();
  await t.desliza('Cuánto manda', 4); await t.pulsa('Estampar'); await t.espera_gana();
}
