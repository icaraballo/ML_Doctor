// Ayudas del temario de machine learning. Solo cálculo: no pinta nada ni guarda nada.
export const media = a => a.reduce((s, v) => s + v, 0) / a.length;
export const desv = a => { const m = media(a); return Math.sqrt(media(a.map(v => (v - m) ** 2))); };
export const raizError = (f, X, y) => Math.sqrt(media(X.map((x, i) => (f(x) - y[i]) ** 2)));
export const errorMedio = (f, X, y) => media(X.map((x, i) => Math.abs(f(x) - y[i])));
export const fallo = (f, X, y) => 100 * media(X.map((x, i) => ((f(x) >= .5 ? 1 : 0) !== y[i] ? 1 : 0)));
export const sigmoide = z => 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z))));
export const rango = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
export function barajar(lista, u) { const a = [...lista]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Mínimos cuadrados con multa L2 opcional. X sin columna de unos. Devuelve {w, b, f}. */
export function minimos(X, y, l2 = 0) {
  const n = X[0].length + 1, A = Array.from({ length: n }, () => new Float64Array(n + 1));
  X.forEach((fila, i) => { const v = [...fila, 1]; for (let a = 0; a < n; a++) { for (let b = 0; b < n; b++) A[a][b] += v[a] * v[b]; A[a][n] += v[a] * y[i]; } });
  for (let a = 0; a < n; a++) A[a][a] += (a < n - 1 ? l2 : 0) + 1e-8;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j <= n; j++) A[r][j] -= k * A[c][j]; }
  }
  const s = A.map((f, i) => f[n] / f[i]), w = s.slice(0, -1), b = s[n - 1];
  return { w, b, f: x => x.reduce((t, v, j) => t + v * w[j], b) };
}

/** Regresión logística por descenso del gradiente, con peso extra para la clase 1. Normaliza por dentro. */
export function logistica(X, y, { pesoRaros = 1, pasos = 300, alfa = 1 } = {}) {
  const n = X[0].length, mu = [], de = [];
  for (let j = 0; j < n; j++) { const c = X.map(f => f[j]); mu.push(media(c)); de.push(desv(c) || 1); }
  const Z = X.map(f => f.map((v, j) => (v - mu[j]) / de[j])), w = new Array(n).fill(0); let b = 0;
  const total = y.reduce((s, v) => s + (v ? pesoRaros : 1), 0);
  for (let t = 0; t < pasos; t++) {
    const g = new Array(n).fill(0); let gb = 0;
    for (let i = 0; i < Z.length; i++) { let z = b; for (let j = 0; j < n; j++) z += w[j] * Z[i][j]; const e = (sigmoide(z) - y[i]) * (y[i] ? pesoRaros : 1) / total; for (let j = 0; j < n; j++) g[j] += e * Z[i][j]; gb += e; }
    for (let j = 0; j < n; j++) w[j] -= alfa * g[j]; b -= alfa * gb;
  }
  return { w, b, f: x => { let z = b; for (let j = 0; j < n; j++) z += w[j] * (x[j] - mu[j]) / de[j]; return sigmoide(z); } };
}

/** Árbol rápido. num: predice un número. columnas: cuántas mira en cada corte (con azar u). */
export function arbol(X, y, { prof = 5, num = false, minimo = 1, columnas = 0, u } = {}) {
  const imp = (s, s2, n) => { if (!n) return 0; const p = s / n; if (num) return s2 / n - p * p; return p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p); };
  const crea = (ids, q) => {
    let S = 0, S2 = 0; for (const i of ids) { S += y[i]; S2 += y[i] * y[i]; }
    const n = ids.length, nodo = { valor: S / n, n }, base = imp(S, S2, n);
    if (q < 1 || n < 2 * minimo || base < 1e-12) return nodo;
    let cols = X[0].map((_, j) => j); if (columnas && u) cols = barajar(cols, u).slice(0, columnas);
    let mejor = null;
    for (const j of cols) {
      const o = [...ids].sort((a, b) => X[a][j] - X[b][j]); let s = 0, s2 = 0;
      for (let k = 1; k < n; k++) {
        const v = y[o[k - 1]]; s += v; s2 += v * v;
        if (X[o[k]][j] === X[o[k - 1]][j] || k < minimo || n - k < minimo) continue;
        const gan = base - (k * imp(s, s2, k) + (n - k) * imp(S - s, S2 - s2, n - k)) / n;
        if (!mejor || gan > mejor.gan + 1e-12) mejor = { j, c: (X[o[k]][j] + X[o[k - 1]][j]) / 2, gan };
      }
    }
    if (!mejor || mejor.gan < 1e-12) return nodo;
    nodo.corte = mejor;
    nodo.izq = crea(ids.filter(i => X[i][mejor.j] < mejor.c), q - 1);
    nodo.der = crea(ids.filter(i => X[i][mejor.j] >= mejor.c), q - 1);
    return nodo;
  };
  return crea(X.map((_, i) => i), prof);
}
export const usa = (n, x) => { while (n.corte) n = x[n.corte.j] < n.corte.c ? n.izq : n.der; return n.valor; };
export const hojas = n => n.corte ? hojas(n.izq) + hojas(n.der) : 1;

export const distancia = (a, b) => Math.hypot(...a.map((v, j) => v - b[j]));
export const vecinos = (X, x, k) => X.map((v, i) => [distancia(v, x), i]).sort((a, b) => a[0] - b[0]).slice(0, k).map(v => v[1]);

/** Para que, una vez ganado, seguir jugando no vuelva a dar el resultado. */
export function arbitro(api) {
  let ya = false;
  return { gana: t => { if (ya) return api.decir(t, 'bien'); ya = true; api.gana(t); }, falla: t => ya ? api.decir(t, 'mal') : api.falla(t), get ganado() { return ya; } };
}
