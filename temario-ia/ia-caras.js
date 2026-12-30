import { punto } from './_comun.js';
const SOCIOS = 6, FOTOS = 6, D = 6;
/** Cada foto: 3 números que dicen quién es (cambian poco) y 3 que dicen la luz y el gesto (cambian mucho). */
export function album(azar) { const u = azar(11), F = []; for (let s = 0; s < SOCIOS; s++) { const yo = [0, 1, 2].map(() => u.normal() * .7); for (let k = 0; k < FOTOS; k++) F.push({ s, x: [...yo.map(v => v + u.normal() * .1), ...[0, 1, 2].map(() => u.normal() * 1.1)] }); } return F; }
export const mapa = (W, x) => W.map(w => punto(w, x));
const d2 = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);
export function entrenar(azar, F, trios, pasos = 400) {
  const u = azar(2), W = [0, 1].map(() => Array.from({ length: D }, () => u.normal() * .35)); let usados = 0;
  if (trios !== 'nada') for (let t = 0; t < pasos; t++) { const a = F[Math.floor(u() * F.length)], p = F.filter(f => f.s === a.s && f !== a)[Math.floor(u() * (FOTOS - 1))], M = x => mapa(W, x), A = M(a.x), P = M(p.x), O = F.filter(f => f.s !== a.s).map(f => [d2(A, M(f.x)), f]).sort((q, r) => q[0] - r[0]), n = (trios === 'dificiles' ? O[Math.floor(u() * 4)] : O.at(-1 - Math.floor(u() * 4)))[1], B = M(n.x);
    if (d2(A, P) - d2(A, B) + .6 <= 0) continue; usados++;
    for (let r = 0; r < 2; r++) for (let k = 0; k < D; k++) W[r][k] -= .02 * (2 * (A[r] - P[r]) * (a.x[k] - p.x[k]) - 2 * (A[r] - B[r]) * (a.x[k] - n.x[k])); }
  return { W, usados };
}
/** La primera foto de cada socio es la ficha. Las demás llaman a la puerta. */
export function puerta(W, F, tau) { const Q = F.map(f => mapa(W, f.x)), fic = F.map((f, i) => i % FOTOS === 0 ? Q[i] : null).filter(Boolean); let fuera = 0, cuela = 0, n = 0, m = 0; F.forEach((f, i) => { if (i % FOTOS === 0) return; fic.forEach((c, s) => { const abre = Math.sqrt(d2(Q[i], c)) <= tau; if (s === f.s) { n++; if (!abre) fuera++; } else { m++; if (abre) cuela++; } }); }); return { fuera, cuela, n, m }; }
export default {
  id: 'ia-caras', titulo: 'Una foto basta', nivel: 4, requisitos: ['ia-tamanos', 'ml-umbral'],
  persona: { nombre: 'Berta', oficio: 'dueña de un gimnasio', aspecto: { pelo: 'moño' } },
  gancho: 'Cada socio me da una foto y quiero que la puerta lo reconozca. Con una sola no puedo entrenar nada, y ahora confunde a dos porque les da la misma luz.',
  explicacion: [
    'En vez de aprender a cada socio, la red aprende a <b>comparar</b>: coloca cada foto en un mapa, y dos fotos de la misma persona deben caer cerca.',
    'Se entrena con <b>tríos</b>: una foto, otra de la misma persona y otra de alguien distinto. Acerca las dos primeras y aleja la tercera. Luego la puerta abre si la distancia es menor que un límite.',
  ],
  reto: { texto: 'Que no se cuele nadie y se queden fuera como mucho 2 de 30 socios', pista: 'Si el trío es fácil, la red ya lo hace bien y no aprende nada. Ponle gente que se parezca.' },
  montar(el, api) {
    const F = album(api.azar); let trios = 'nada', tau = .8, M = entrenar(api.azar, F, 'nada'); const C = ['a', 'b', 'c', 'd', 'e', 'acento'];
    const g = api.grafico(el, { x: [-2.6, 2.6], y: [-2.2, 2.2], alto: 300, titulo: 'Dónde cae cada foto' });
    const pinta = () => { g.limpiar(); F.forEach((f, i) => { const [x, y] = mapa(M.W, f.x); if (i % FOTOS === 0) g.linea(Array.from({ length: 37 }, (_, k) => [x + tau * Math.cos(k * Math.PI / 18), y + tau * Math.sin(k * Math.PI / 18)]), { c: C[f.s], ancho: 1.5 }); }); g.puntos(F.map((f, i) => [...mapa(M.W, f.x), C[f.s]]), { r: 5 }); g.puntos(F.filter((_, i) => i % FOTOS === 0).map(f => [...mapa(M.W, f.x), C[f.s]]), { r: 9 }); };
    api.texto(el, '<small>Un color por socio. El punto gordo es la foto de su ficha; el círculo, hasta dónde le abre la puerta.</small>'); pinta();
    api.opciones(el, { etiqueta: 'Entrenar con tríos', valor: trios, opciones: [['nada', 'Sin entrenar'], ['faciles', 'Gente que no se parece en nada'], ['dificiles', 'Gente que se parece']], cambia: v => { trios = v; M = entrenar(api.azar, F, v); pinta(); if (v !== 'nada') api.decir(`De 400 tríos, ${M.usados} le han enseñado algo. En los demás ya acertaba.`); } });
    api.deslizador(el, { etiqueta: 'Distancia máxima para abrir', min: .1, max: 2, paso: .05, valor: tau, cambia: v => { tau = v; pinta(); } });
    api.boton(el, { texto: 'Abrir el gimnasio', pulsa: () => { const r = puerta(M.W, F, tau);
      if (!r.cuela && r.fuera <= 2) return api.gana(`Nadie se cuela y ${r.fuera ? `solo se ${r.fuera === 1 ? 'queda' : 'quedan'} fuera ${r.fuera}` : 'entran los'} de ${r.n} intentos. Y si mañana viene un socio nuevo, con una foto vale: no hay que volver a entrenar.`);
      api.falla(trios === 'dificiles' ? (r.cuela ? `Se cuelan ${r.cuela} de ${r.m} intentos con la ficha de otro. El mapa es bueno, pero abres demasiado.` : `No se cuela nadie, pero ${r.fuera} de ${r.n} socios se quedan en la calle. Eres demasiado estricta.`) : `Se cuelan ${r.cuela} y se quedan fuera ${r.fuera} de ${r.n}. En este mapa la gente está mezclada: ningún límite lo arregla.`); } });
  },
  nombre: { es: 'Red siamesa y pérdida por tríos', en: 'siamese network, triplet loss, one-shot learning', texto: 'La misma red mira las dos fotos: por eso se llama <b>siamesa</b>. Reconocer con una sola foto es <b>one-shot</b>. El límite se llama τ (tau).' },
  formula: 'd(foto, misma) + margen ≤ d(foto, otra)',
  mas: 'Otra forma es entrenarla con parejas y que conteste 1 si son la misma persona y 0 si no. Y fuera de la técnica: la cara es un dato biométrico, de los más protegidos en Europa. Antes de poner esto en una puerta hay que mirar si es legal y ofrecer otra manera de entrar.',
  resumen: 'No aprendas a cada persona: aprende a medir si dos fotos se parecen.',
  llamadas: [{ texto: 'Compruebo firmas de cheques. De cada cliente tengo una sola firma buena, y cada día hay clientes nuevos.', porque: 'Con una muestra por cliente no se entrena un modelo para cada uno: se aprende a comparar dos firmas.' }],
  origen: ['c4-05'],
};
export async function prueba(t) {
  await t.pulsa('Abrir'); await t.espera_falla(); await t.elige('Entrenar con', 'dificiles'); await t.desliza('Distancia', 2); await t.pulsa('Abrir'); await t.espera_falla();
  for (const v of [.4, .5, .6, .7]) { await t.desliza('Distancia', v); await t.pulsa('Abrir'); } await t.espera_gana();
}
