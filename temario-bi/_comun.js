// Ayudas compartidas del temario de Power BI. No es una lección.
export const suma = a => a.reduce((s, v) => s + v, 0);
export const media = a => a.length ? suma(a) / a.length : 0;
export const distintos = a => [...new Set(a)];
/** Percentil con interpolación, como PERCENTILE.INC de DAX. */
export function percentil(a, p) {
  const o = [...a].sort((x, y) => x - y), k = (o.length - 1) * p, i = Math.floor(k);
  return i + 1 < o.length ? o[i] + (k - i) * (o[i + 1] - o[i]) : o[i];
}
export const mediana = a => percentil(a, .5);
/** Desviación típica de la población. */
export const desv = a => { const m = media(a); return Math.sqrt(media(a.map(v => (v - m) ** 2))); };
/** Coeficiente de correlación de Pearson. */
export function correlacion(P) {
  const mx = media(P.map(p => p[0])), my = media(P.map(p => p[1]));
  const n = suma(P.map(p => (p[0] - mx) * (p[1] - my)));
  const d = Math.sqrt(suma(P.map(p => (p[0] - mx) ** 2)) * suma(P.map(p => (p[1] - my) ** 2)));
  return d ? n / d : 0;
}
/** Agrupa filas y suma: [[clave, total], …] en orden de aparición. */
export function agrupa(filas, clave, valor) {
  const m = new Map();
  filas.forEach(f => m.set(clave(f), (m.get(clave(f)) || 0) + valor(f)));
  return [...m];
}
