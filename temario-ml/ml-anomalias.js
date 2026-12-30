import { arbitro, media } from './_comun.js';
const RARAS = [[8.6, 5.2], [6.4, 7.6], [4.4, 5.6], [9, 6], [3, 5.4], [6, 2.4]];
export default {
  id: 'ml-anomalias', titulo: 'La máquina que suena raro', nivel: 3, requisitos: ['ml-raros'],
  persona: { nombre: 'Manolo', oficio: 'encargado de una fábrica de galletas', aspecto: { pelo: 'calvo', gorro: 'casco' } },
  gancho: 'En diez años habré visto seis averías. Con seis ejemplos no puedo enseñarle a nadie qué es una avería. Pero sé muy bien cómo suena la máquina cuando va bien.',
  explicacion: [
    'En vez de aprender lo malo, aprende <b>lo normal</b>. Lo que se aleja mucho de lo normal, avisa.',
    'Ojo: a más vueltas, más temperatura. Muchas vueltas es normal y poca temperatura también. <b>Las dos a la vez, no.</b>',
  ],
  reto: { texto: 'Avisa de las 6 averías con 3 falsas alarmas como mucho', pista: 'Mira por separado cada medida y casi todas las averías parecen normales. Mira la forma de la nube.' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(24), X = Array.from({ length: 240 }, () => { const t = u.normal() * 1.35; return [6 + t + u.normal() * .3, 5 + t * 1.05 + u.normal() * .3]; }), mu = [0, 1].map(j => media(X.map(p => p[j]))), cov = (i, j) => media(X.map(p => (p[i] - mu[i]) * (p[j] - mu[j]))); let junto = false, e = 5;
    const A = cov(0, 0), B = cov(0, 1), C = cov(1, 1), D = A * C - B * B;
    const d2 = p => { const x = p[0] - mu[0], y = p[1] - mu[1]; return junto ? (C * x * x - 2 * B * x * y + A * y * y) / D : x * x / A + y * y / C; };
    // ε es la probabilidad de que algo normal caiga tan lejos: exp(−d²/2)
    const EPS = [.5, .3, .15, .08, .04, .02, .01, .005, .002, .001, .0003, .0001], avisa = p => Math.exp(-d2(p) / 2) < EPS[e];
    const g = api.grafico(el, { x: [1, 11], y: [0, 10], ejeX: 'vueltas', ejeY: 'temperatura', alto: 320 }), cif = api.cifras(el, [{ id: 'p', etiqueta: 'averías avisadas', valor: '' }, { id: 'f', etiqueta: 'falsas alarmas', valor: '' }]);
    const cuenta = () => [RARAS.filter(avisa).length, X.filter(avisa).length];
    const pinta = () => {
      const r = Math.sqrt(-2 * Math.log(EPS[e])), L = [Math.sqrt(A), 0]; const l = junto ? [[Math.sqrt(A), 0], [B / Math.sqrt(A), Math.sqrt(C - B * B / A)]] : [L, [0, Math.sqrt(C)]];
      g.limpiar(); g.linea(Array.from({ length: 73 }, (_, i) => { const t = i * Math.PI / 36, c = Math.cos(t) * r, s = Math.sin(t) * r; return [mu[0] + l[0][0] * c + l[0][1] * s, mu[1] + l[1][0] * c + l[1][1] * s]; }), { c: 'acento' });
      g.puntos(X.map(p => [p[0], p[1], avisa(p) ? 'mal' : 'b']), { r: 3.5 }); g.puntos(RARAS.map(p => [p[0], p[1], 'tinta']), { r: 6 }); const [p, f] = cuenta(); cif.poner('p', `${p} de 6`, p === 6 ? 'bien' : 'mal'); cif.poner('f', f, f <= 3 ? 'bien' : 'mal');
    };
    api.interruptor(el, { etiqueta: 'Mirar las dos medidas juntas', cambia: v => { junto = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Avisar si es más raro que (ε)', min: 0, max: EPS.length - 1, paso: 1, valor: e, formato: i => `${String(EPS[i] * 100).slice(0, 5).replace('.', ',')} %`, cambia: v => { e = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Dejarla vigilando', pulsa: () => {
      const [p, f] = cuenta(); if (p === 6 && f <= 3) return a.gana(`Avisa de las 6 averías con ${f} ${f === 1 ? 'falsa alarma' : 'falsas alarmas'} entre 240 días buenos. Y nunca le has enseñado una avería.`);
      a.falla(p < 6 ? `${6 - p === 1 ? 'Se le escapa 1 avería' : `Se le escapan ${6 - p} averías`}. ${junto ? 'El óvalo es demasiado grande: solo avisa de lo rarísimo.' : 'Por separado, sus vueltas y su temperatura son normales. Lo raro es la pareja.'}` : `Pilla las 6, pero con ${f} falsas alarmas. A la tercera noche, Manolo la apaga.`);
    } });
  },
  nombre: { es: 'Detección de anomalías', en: 'anomaly detection, Gaussian model', texto: 'Has dibujado lo normal con una campana de Gauss y has marcado un límite, ε (épsilon). Lo que queda fuera es una anomalía.' },
  mas: 'Se aprende solo con datos buenos, y las pocas averías se guardan para elegir ε en validación y para el examen. No todo lo lejano es avería, ni toda avería está lejos. Si la nube no tiene forma de campana: <b>Isolation Forest</b> (lo raro se aísla con pocos cortes) o <b>LOF</b> (compara con la densidad de sus vecinos).',
  resumen: 'Si casi no tienes ejemplos de lo malo, aprende lo normal y avisa de lo que se aleja.',
  llamadas: [{ texto: 'Solo he sufrido tres ciberataques en mi vida. ¿Cómo entreno algo que avise del cuarto?', porque: 'Con tres ejemplos no se aprende lo malo, pero sí lo normal.' }],
  origen: ['ml-06', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Dejarla vigilando'); await t.espera_falla();
  await t.cambia('Mirar las dos medidas juntas'); await t.desliza('Avisar si es más raro que', 8); await t.pulsa('Dejarla vigilando'); await t.espera_gana();
}
