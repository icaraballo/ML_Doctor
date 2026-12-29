// La red neuronal del paciente: una capa oculta tanh, salida sigmoide, Adam con todos los datos.
// Solo usa + - * / y Math.sqrt, que dan lo mismo en todos los navegadores: Math.exp y Math.tanh
// pueden cambiar en el último decimal, y entonces las pruebas no valdrían para el móvil.

export function azar(semilla) {
  let s = semilla | 0;
  const u = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  u.normal = () => { let a = -6; for (let i = 0; i < 12; i++) a += u(); return a; };
  return u;
}

const LN2 = 0.6931471805599453;
const POT2 = new Float64Array(121);
for (let i = 0, v = 1; i <= 60; i++, v *= 2) { POT2[60 + i] = v; POT2[60 - i] = 1 / v; }

export function exp(x) {
  if (x > 40) x = 40; else if (x < -40) x = -40;
  const k = Math.round(x / LN2), r = x - k * LN2;
  return POT2[60 + k] * (1 + r * (1 + r / 2 * (1 + r / 3 * (1 + r / 4 * (1 + r / 5 * (1 + r / 6 * (1 + r / 7 * (1 + r / 8))))))));
}
export const tanh = x => (x > 19 ? 1 : x < -19 ? -1 : 1 - 2 / (exp(2 * x) + 1));

/** `datos` es [{x, y, c}]. `l2` es la regularización; no toca los sesgos. */
export function crearRed({ datos, neuronas, l2 = 0, pasos, semilla, ritmo = 0.02, escala = 1.5 }) {
  const H = neuronas, n = datos.length, u = azar(semilla);
  const total = 4 * H + 1, sal = 3 * H, ses = 4 * H;
  const P = new Float64Array(total), M = new Float64Array(total), U = new Float64Array(total), g = new Float64Array(total);
  for (let j = 0; j < H; j++) {
    P[3 * j] = u.normal() * escala; P[3 * j + 1] = u.normal() * escala; P[3 * j + 2] = u.normal() * escala;
    P[sal + j] = u.normal() * 0.5;
  }
  const X = Float64Array.from(datos, d => d.x), Y = Float64Array.from(datos, d => d.y), C = Float64Array.from(datos, d => d.c);
  const h = new Float64Array(H);
  let t = 0, b1 = 1, b2 = 1;

  function probabilidad(x, y) {
    let z = P[ses];
    for (let j = 0; j < H; j++) { h[j] = tanh(P[3 * j] * x + P[3 * j + 1] * y + P[3 * j + 2]); z += P[sal + j] * h[j]; }
    return 1 / (1 + exp(-z));
  }

  function paso() {
    g.fill(0);
    for (let i = 0; i < n; i++) {
      const x = X[i], y = Y[i], e = (probabilidad(x, y) - C[i]) / n;
      g[ses] += e;
      for (let j = 0; j < H; j++) {
        g[sal + j] += e * h[j];
        const d = e * P[sal + j] * (1 - h[j] * h[j]);
        g[3 * j] += d * x; g[3 * j + 1] += d * y; g[3 * j + 2] += d;
      }
    }
    t++; b1 *= 0.9; b2 *= 0.999;
    for (let i = 0; i < total; i++) {
      const esSesgo = i === ses || (i < sal && i % 3 === 2);
      const q = g[i] + (esSesgo ? 0 : l2 * P[i]);
      M[i] = 0.9 * M[i] + 0.1 * q;
      U[i] = 0.999 * U[i] + 0.001 * q * q;
      P[i] -= ritmo * (M[i] / (1 - b1)) / (Math.sqrt(U[i] / (1 - b2)) + 1e-8);
    }
  }

  return {
    pasos, neuronas,
    get hechos() { return t; },
    get acabada() { return t >= pasos; },
    paso, probabilidad,
    entrenar() { while (t < pasos) paso(); return this; },
    /** % de ejemplos en los que se equivoca. */
    error(conjunto) {
      let k = 0;
      for (const d of conjunto) k += (probabilidad(d.x, d.y) > 0.5 ? 1 : 0) !== d.c;
      return 100 * k / conjunto.length;
    },
  };
}
