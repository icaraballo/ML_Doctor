/* Ayudas compartidas del temario de redes e IA. Solo cálculo y dibujo de píxeles. */
export const media = a => a.reduce((s, v) => s + v, 0) / a.length;
export const punto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const largo = a => Math.sqrt(punto(a, a));
export const coseno = (a, b) => punto(a, b) / (largo(a) * largo(b) || 1);
export const softmax = (z, T = 1) => { const m = Math.max(...z), e = z.map(v => Math.exp((v - m) / T)), s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };
export const sigmoide = z => 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z))));

/** Red de varias capas con ReLU (o tanh) por dentro y sigmoide en cada salida. Aprende con Adam.
 *  capas: [entradas, ocultas…, salidas]. dropout: parte de neuronas que se apagan al entrenar.
 *  congeladas: cuántas capas, desde la entrada, no se tocan. */
export function crearRed({ capas, azar, act = 'relu', l2 = 0, alfa = .01, dropout = 0, congeladas = 0 }) {
  const L = capas.length - 1, W = [], M = [], S = [];
  for (let l = 0; l < L; l++) {
    const e = Math.sqrt((act === 'relu' ? 2 : 1) / capas[l]);
    W.push(Array.from({ length: capas[l + 1] }, () => Float64Array.from({ length: capas[l] + 1 }, (_, k) => k === capas[l] ? 0 : azar.normal() * e)));
    M.push(W[l].map(f => new Float64Array(f.length))); S.push(W[l].map(f => new Float64Array(f.length)));
  }
  const g = act === 'relu' ? z => z > 0 ? z : 0 : Math.tanh, dg = act === 'relu' ? a => a > 0 ? 1 : 0 : a => 1 - a * a;
  let t = 0;
  const red = { W, congeladas, dropout, alfa, l2,
    capasDe(x, masc) {
      const A = [x];
      for (let l = 0; l < L; l++) {
        const a = A[l], n = a.length;
        A.push(W[l].map((w, j) => { let z = w[n]; for (let k = 0; k < n; k++) z += w[k] * a[k]; if (l === L - 1) return sigmoide(z); const h = g(z); return masc ? h * masc[l][j] : h; }));
      }
      return A;
    },
    salida: x => red.capasDe(x)[L],
    predecir: x => red.salida(x)[0],
    /** Un paso con estos ejemplos. En Y, null quiere decir «no se sabe» y no cuenta. */
    paso(X, Y) {
      const G = W.map(c => c.map(f => new Float64Array(f.length)));
      X.forEach((x, i) => {
        const masc = red.dropout ? capas.slice(1, -1).map(n => Array.from({ length: n }, () => azar() < red.dropout ? 0 : 1 / (1 - red.dropout))) : null;
        const A = red.capasDe(x, masc), y = Array.isArray(Y[i]) ? Y[i] : [Y[i]];
        let d = A[L].map((a, k) => y[k] == null ? 0 : (a - y[k]) / X.length);
        for (let l = L - 1; l >= red.congeladas; l--) {
          const a = A[l], n = a.length, ant = new Float64Array(n);
          for (let j = 0; j < d.length; j++) { if (!d[j]) continue; const w = W[l][j], q = G[l][j]; for (let k = 0; k < n; k++) { q[k] += d[j] * a[k]; ant[k] += d[j] * w[k]; } q[n] += d[j]; }
          d = l ? Array.from(ant, (v, k) => v * dg(masc && masc[l - 1][k] ? a[k] / masc[l - 1][k] : a[k]) * (masc ? masc[l - 1][k] : 1)) : [];
        }
      });
      t++; const c1 = 1 - .9 ** t, c2 = 1 - .999 ** t;
      for (let l = red.congeladas; l < L; l++) W[l].forEach((w, j) => { for (let k = 0; k < w.length; k++) {
        const q = G[l][j][k] + (k < w.length - 1 ? red.l2 * w[k] : 0);
        M[l][j][k] = .9 * M[l][j][k] + .1 * q; S[l][j][k] = .999 * S[l][j][k] + .001 * q * q;
        w[k] -= red.alfa * M[l][j][k] / c1 / (Math.sqrt(S[l][j][k] / c2) + 1e-8);
      } });
    },
    olvidar() { t = 0; M.flat().forEach(f => f.fill(0)); S.flat().forEach(f => f.fill(0)); },
    copiar() { return W.map(c => c.map(f => Float64Array.from(f))); },
    poner(P) { P.forEach((c, l) => c.forEach((f, j) => W[l][j].set(f))); },
    fallo(X, Y, k = 0) { let n = 0, m = 0; X.forEach((x, i) => { const y = Array.isArray(Y[i]) ? Y[i][k] : Y[i]; if (y == null) return; m++; if ((red.salida(x)[k] >= .5 ? 1 : 0) !== y) n++; }); return 100 * n / m; },
  };
  return red;
}

/** Dibuja una matriz de 0 a 1 como cuadraditos dentro de un lienzo. */
export function pixeles(g, api, M, { x = 0, y = 0, lado, c = 'tinta' }) {
  M.forEach((f, i) => f.forEach((v, j) => { g.fillStyle = api.color(c, Math.max(.04, Math.min(1, v))); g.fillRect(x + j * lado, y + i * lado, lado - (lado > 6 ? 1 : 0), lado - (lado > 6 ? 1 : 0)); }));
}
export const barajar = (a, u) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
