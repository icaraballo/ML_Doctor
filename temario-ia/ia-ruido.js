const DIB = { corazon: ['Corazón', t => { const a = t * 2 * Math.PI; return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + .1]; }], estrella: ['Estrella', t => { const k = t * 10, i = Math.floor(k) % 10, f = k % 1, P = j => { const r = j % 2 ? .42 : 1.05, a = Math.PI / 2 + j * Math.PI / 5; return [r * Math.cos(a), r * Math.sin(a)]; }, [a, b] = [P(i), P(i + 1)]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }], cara: ['Cara', t => t < .6 ? [Math.cos(t / .6 * 2 * Math.PI), Math.sin(t / .6 * 2 * Math.PI)] : t < .7 ? [-.35 + .09 * Math.cos((t - .6) * 62.8), .3 + .09 * Math.sin((t - .6) * 62.8)] : t < .8 ? [.35 + .09 * Math.cos((t - .7) * 62.8), .3 + .09 * Math.sin((t - .7) * 62.8)] : [.55 * Math.cos(Math.PI + (t - .8) * 5 * Math.PI), -.15 + .45 * Math.sin(Math.PI + (t - .8) * 5 * Math.PI)]] };
export const dibujo = k => Array.from({ length: 120 }, (_, i) => DIB[k][1](i / 120));
/** Limpia la nieve. «recto»: flow matching (línea recta de la nieve al dibujo). «azar»: difusión que añade un poco de nieve nueva en cada paso. */
export function pinta(azar, D, n, camino, N = 240) { const u = azar(33), P = Array.from({ length: N }, () => [u.normal(), u.normal()]), F = [P.map(p => [...p])];
  const adivina = (x, a, s) => { let sw = 0, mx = 0, my = 0, best = -1e9; const L = D.map(d => -((x[0] - a * d[0]) ** 2 + (x[1] - a * d[1]) ** 2) / (2 * s * s)); L.forEach(v => { if (v > best) best = v; }); D.forEach((d, i) => { const w = Math.exp(L[i] - best); sw += w; mx += w * d[0]; my += w * d[1]; }); return [mx / sw, my / sw]; };
  for (let k = 0; k < n; k++) { if (camino === 'recto') { const t = k / n, t2 = (k + 1) / n; P.forEach(p => { const d = adivina(p, t, 1 - t), e = [(p[0] - t * d[0]) / (1 - t), (p[1] - t * d[1]) / (1 - t)]; p[0] = t2 * d[0] + (1 - t2) * e[0]; p[1] = t2 * d[1] + (1 - t2) * e[1]; }); }
    else { const f = q => Math.cos(Math.min(1, Math.max(0, q)) * Math.PI / 2) ** 2, ab = Math.max(1e-4, f(1 - k / n)), ab2 = Math.min(1, f(1 - (k + 1) / n)), al = ab / ab2; P.forEach(p => { const d = adivina(p, Math.sqrt(ab), Math.sqrt(1 - ab)), c0 = Math.sqrt(ab2) * (1 - al) / (1 - ab), c1 = Math.sqrt(al) * (1 - ab2) / (1 - ab), sg = Math.sqrt((1 - al) * (1 - ab2) / (1 - ab)); p[0] = c0 * d[0] + c1 * p[0] + sg * u.normal(); p[1] = c0 * d[1] + c1 * p[1] + sg * u.normal(); }); } F.push(P.map(p => [...p])); }
  return F; }
/** Parte del dibujo que queda cubierta por puntos y parte de puntos que caen en el dibujo; se queda con la peor. */
export function parecido(P, D, r = .1) { const cerca = (a, B) => B.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < r); return Math.min(D.filter(d => cerca(d, P)).length / D.length, P.filter(p => cerca(p, D)).length / P.length); }
export default {
  id: 'ia-ruido', titulo: 'Un dibujo escondido en la nieve', nivel: 4, requisitos: ['ia-profunda'],
  persona: { nombre: 'Olivia', oficio: 'ilustradora de cuentos', aspecto: { pelo: 'rizado' } },
  gancho: 'Escribo «una cara contenta» y la máquina parte de una tele sin señal, pura nieve, y va quitando hasta que sale. ¿Cómo quita nieve de un dibujo que todavía no existe?',
  explicacion: [
    'Para aprender, se cogen dibujos y se les echa nieve poco a poco. La red practica lo contrario: mirar algo sucio y decir <b>cómo sería limpio</b>.',
    'Para crear, se le da nieve pura. Adivina, limpia un poco, vuelve a mirar y repite. De un solo golpe sale <b>la media de todo</b>, que es un borrón.',
  ],
  reto: { texto: 'Que la cara salga al 90 % con 12 pasos o menos', pista: 'Dando muchos pasos sale, pero tardas. Hay un camino que llega antes.' },
  montar(el, api) {
    let k = 'cara', n = 1, c = 'azar', tanda = 0; const g = api.grafico(el, { x: [-2.4, 2.4], y: [-2.1, 2.1], alto: 300, titulo: 'los puntos, de la nieve al dibujo' }), cf = api.cifras(el, [{ id: 'p', etiqueta: 'Se parece' }, { id: 's', etiqueta: 'Pasos' }]);
    const nieve = () => { tanda++; const F = pinta(api.azar, dibujo(k), 0, c); g.limpiar(); g.puntos(F[0], { c: 'suave', r: 3 }); cf.poner('p', '?'); cf.poner('s', n, n <= 12 ? 'bien' : 'mal'); };
    api.opciones(el, { etiqueta: 'Qué le pides', opciones: ['cara', 'corazon', 'estrella'].map(q => [q, DIB[q][0]]), valor: k, cambia: v => { k = v; nieve(); } });
    api.opciones(el, { etiqueta: 'Por dónde va', opciones: [['azar', 'Dando tumbos: limpia y echa un poco de nieve nueva'], ['recto', 'En línea recta de la nieve al dibujo']], valor: c, cambia: v => { c = v; nieve(); } });
    api.deslizador(el, { etiqueta: 'Pasos', min: 1, max: 60, valor: n, cambia: v => { n = v; nieve(); } }); nieve();
    const b = api.boton(el, { texto: 'Quitar la nieve', pulsa: async () => { b.activo = false; const yo = ++tanda, D = dibujo(k), N = n, F = pinta(api.azar, D, N, c); for (let i = 0; i <= N; i += Math.max(1, Math.round(N / 12))) { if (yo !== tanda) break; g.limpiar(); g.puntos(F[i], { c: 'a', r: 3 }); await api.espera(70); } b.activo = true; if (yo !== tanda) return; g.limpiar(); g.puntos(F[N], { c: 'acento', r: 3 }); const s = parecido(F[N], D); cf.poner('p', api.pct(s), s >= .9 ? 'bien' : 'mal');
      if (s >= .9 && N <= 12 && k !== 'cara') return api.falla(`${DIB[k][0]} al ${api.pct(s)} en ${N} pasos. Es un trazo fácil. Olivia necesita la cara, con sus ojos y su boca.`);
      if (s >= .9 && N <= 12) return api.gana(`Sale al ${api.pct(s)} en ${N} pasos. El dibujo no estaba escondido: lo han ido decidiendo las limpiezas, una detrás de otra.`);
      api.falla(s >= .9 ? `Sale al ${api.pct(s)}, pero en ${N} pasos. Cada paso es una pasada entera por la red, y pagas por cada una.` : N < 3 ? `Se parece un ${api.pct(s)}. Con ${N === 1 ? 'un paso' : N + ' pasos'} ha dicho lo que saldría de media, y la media de muchos puntos es un borrón.` : `Se parece un ${api.pct(s)} en ${N} pasos. ${c === 'azar' ? 'La nieve nueva que echa en cada paso le obliga a dar más vueltas.' : 'Le faltan pasos para afinar.'}`); } });
  },
  nombre: { es: 'Difusión y flow matching', en: 'diffusion models, flow matching', texto: 'Limpiar nieve paso a paso es un modelo de <b>difusión</b>. Aprender el camino recto de la nieve al dibujo es <b>flow matching</b>, y suele necesitar menos pasos.' },
  formula: 'recto: x<sub>t</sub> = (1 − t)·nieve + t·dibujo',
  mas: 'Aquí la limpieza es perfecta porque se sabe el dibujo de memoria. Una red de verdad lo aproxima y por eso crea cosas nuevas. El texto que escribes empuja cada paso: cuánto le haces caso es la <b>guía</b> (CFG). Antes mandaban las <b>GAN</b>, dos redes que compiten, una falsificando y otra pillando. Los <b>VAE</b> comprimen la imagen, y hoy se usan para quitar la nieve en pequeño y ampliar al final. En la Unión Europea, las imágenes hechas así tienen que llevar una marca.',
  resumen: 'Parte de nieve y limpia poco a poco. Yendo recto, llega antes.',
  llamadas: [{ texto: 'Necesito fondos nuevos para un cuento, que no existan, y que cambien si cambio la frase que los describe.', porque: 'Crear imágenes nuevas a partir de una frase es lo que hacen los modelos que quitan nieve.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://arxiv.org/html/2506.02070v2', 'https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force'],
};
export async function prueba(t) {
  await t.pulsa('Quitar'); await t.espera_falla(); await t.desliza('Pasos', 12); await t.pulsa('Quitar'); await t.espera_falla(); await t.elige('Por dónde', 'recto'); await t.pulsa('Quitar'); await t.espera_gana();
}
