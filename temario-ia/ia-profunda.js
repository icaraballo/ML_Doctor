import { media, punto, largo } from './_comun.js';
const N = 24, L = 30;
/** Manda una señal por 30 capas con ReLU y mide cuánta corrección llega de vuelta a cada una. */
export function recado(azar, { pesos, atajo, norma }) {
  const u = azar(5), esc = { ceros: 0, mini: .05, grandes: .6, medida: Math.sqrt(2 / N) }[pesos], W = Array.from({ length: L }, () => Array.from({ length: N }, () => Array.from({ length: N }, () => u.normal() * esc)));
  let a = Array.from({ length: N }, () => u.normal()); const D = [];
  for (let l = 0; l < L; l++) { let z = W[l].map(f => punto(f, a)), s = 1; if (norma) { const m = media(z); s = Math.sqrt(media(z.map(v => (v - m) ** 2))); z = z.map(v => s ? (v - m) / s : 0); } D.push([z.map(v => v > 0 ? 1 : 0), s]); a = z.map((v, i) => Math.max(0, v) + (atajo ? a[i] : 0)); }
  let g = Array.from({ length: N }, () => u.normal()); const n0 = largo(g), G = []; G[L - 1] = 1;
  for (let l = L - 1; l > 0; l--) { const [d, s] = D[l], e = g.map((v, i) => s ? v * d[i] / s : 0), b = Array.from({ length: N }, (_, k) => { let t = 0; for (let i = 0; i < N; i++) t += W[l][i][k] * e[i]; return t; }); g = atajo ? b.map((v, i) => v + g[i]) : b; G[l - 1] = largo(g) / n0; }
  return G;
}
export default {
  id: 'ia-profunda', titulo: 'El teléfono escacharrado', nivel: 3, requisitos: ['ia-atras'],
  persona: { nombre: 'Puri', oficio: 'jefa de una cadena de 30 empleados', aspecto: { pelo: 'rizado' } },
  gancho: 'El último de la fila ve el fallo y lo susurra hacia atrás. Cuando llega al primero, o no se oye nada o están todos gritando. Y el primero nunca aprende.',
  explicacion: [
    'La corrección sale del final y va pasando de capa en capa. En cada una se <b>multiplica por los pesos</b>. Treinta multiplicaciones seguidas hunden o disparan cualquier número.',
    'Aquí lo mides con una red de verdad de 30 capas. La barra dice cuánto llega a cada una. A la última siempre le llega 1.',
  ],
  reto: { texto: 'Que a la capa 1 le llegue entre 0,1 y 10', pista: 'Mira si el número se hunde o se dispara. Los pesos del principio mandan mucho, pero no son el único arreglo.' },
  montar(el, api) {
    const c = { pesos: 'mini', atajo: false, norma: false }, V = [0, 4, 9, 14, 19, 24, 29];
    const tam = v => v === 0 ? '0' : v < .001 || v > 9999 ? `10<sup>${api.num(Math.floor(Math.log10(v)), 0)}</sup>` : api.num(v, v < 1 ? 3 : 1);
    const G = () => recado(api.azar, c), barra = g => V.map(i => [`Capa ${i + 1}`, g[i] === 0 ? -12 : Math.max(-12, Math.min(12, Math.log10(g[i]))), Math.abs(Math.log10(g[i] || 1e-30)) <= 1 ? 'bien' : 'mal']);
    const texto = v => v <= -12 ? 'nada' : v >= 12 ? 'gritos' : tam(10 ** v);
    const b = api.barras(el, { datos: barra(G()), max: 12, formato: texto });
    api.texto(el, '<small>Hacia la izquierda, cada vez se oye menos. Hacia la derecha, cada vez más gritos.</small>');
    const v = () => b.poner(barra(G()));
    api.opciones(el, { etiqueta: 'Con qué pesos empieza', valor: c.pesos, cambia: x => { c.pesos = x; v(); }, opciones: [['ceros', 'Todos a cero'], ['mini', 'Muy pequeños'], ['grandes', 'Grandes'], ['medida', 'A medida del número de neuronas']] });
    api.interruptor(el, { etiqueta: 'Reajustar el volumen en cada capa', cambia: x => { c.norma = x; v(); } });
    api.interruptor(el, { etiqueta: 'Un pasillo que se salta cada capa', cambia: x => { c.atajo = x; v(); } });
    api.boton(el, { texto: 'Dar el recado', pulsa: async () => {
      const g = G()[0]; await api.espera(200);
      if (c.pesos === 'ceros') return api.falla('Con todos los pesos a cero, todas las neuronas dicen lo mismo y ninguna aprende nada distinto. El primero tiene que ser un poco al azar.');
      if (g < .1) return api.falla(`A la primera capa le llega ${tam(g)}. Se ha ido apagando por el camino.`);
      if (g > 10) return api.falla(`A la primera capa le llega ${tam(g)}. ${c.atajo && c.pesos !== 'grandes' ? 'El pasillo suma lo suyo en cada capa y, sin reajustar el volumen, se acumula.' : 'Cada capa grita un poco más que la anterior.'}`);
      api.gana(`Le llega ${tam(g)}, un recado que se entiende. ${c.norma && c.atajo ? 'Así son las redes muy profundas de verdad: pasillo y volumen reajustado.' : c.norma ? 'Al reajustar el volumen en cada capa, da igual que los pesos fueran malos.' : c.atajo ? 'Por el pasillo pasa entero, aunque la capa lo apague.' : 'Con el tamaño justo de pesos, ni se hunde ni se dispara.'}`);
    } });
  },
  nombre: { es: 'Gradiente que se desvanece o explota', en: 'vanishing / exploding gradients', texto: 'La corrección se llama gradiente. Hay tres arreglos: pesos a medida (<b>inicialización He</b>), reajustar el volumen (<b>batch norm</b> o <b>layer norm</b>) y el pasillo (<b>conexión residual</b>, la idea de ResNet).' },
  formula: 'He: w = azar · √(2 / neuronas de la capa anterior)',
  mas: '<b>Batch norm</b> reajusta cada neurona mirando el lote entero; el ruido que mete también ayuda un poco contra el sobreajuste. <b>Layer norm</b> reajusta cada ejemplo por su cuenta y es lo habitual en los Transformers, a menudo en su versión simple, RMSNorm. En una ResNet, si las medidas de los dos lados no casan, el pasillo lleva su propia matriz.',
  resumen: 'En redes profundas, cuida los pesos iniciales, normaliza cada capa y deja un atajo.',
  llamadas: [
    { texto: 'Con 5 capas mi red aprende. Con 50, las primeras no se mueven y va peor que la pequeña. ¿Qué le pongo?', porque: 'La corrección se apaga por el camino. Un atajo y normalizar la dejan llegar.' },
    { texto: 'He empezado con todos los pesos a cero para ser justo y la red no aprende nada.', porque: 'Si todas empiezan iguales, todas aprenden lo mismo. Hay que empezar al azar y a medida.' } ],
  origen: ['c1-03', 'c1-05', 'c4-02', 'c4-03', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Dar el recado'); await t.espera_falla();
  await t.elige('Con qué pesos empieza', 'medida'); await t.pulsa('Dar el recado'); await t.espera_gana();
}
