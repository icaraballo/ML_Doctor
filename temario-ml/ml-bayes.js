import { arbitro } from './_comun.js';
// palabra: [veces en 40 correos basura, veces en 60 correos buenos]
const W = { premio: [22, 1], gratis: [25, 4], factura: [6, 20], reunión: [0, 24], mañana: [5, 21], urgente: [17, 7], hola: [18, 33], pulpo: [0, 2] };
const M = [['Premio gratis urgente, hola pulpo', ['premio', 'gratis', 'urgente', 'hola', 'pulpo'], 1], ['Hola, factura de mañana', ['hola', 'factura', 'mañana'], 0], ['Reunión urgente mañana', ['reunión', 'urgente', 'mañana'], 0], ['Tu premio, hola', ['premio', 'hola'], 1], ['Reunión: pulpo gratis', ['reunión', 'pulpo', 'gratis'], 0], ['Factura urgente, premio gratis', ['factura', 'urgente', 'premio', 'gratis'], 1]];
export default {
  id: 'ml-bayes', titulo: 'El pulpo que coló la estafa', nivel: 3, requisitos: ['ml-logistica'],
  persona: { nombre: 'Loli', oficio: 'dueña de una pulpería', aspecto: { pelo: 'moño', gorro: 'cocina' } },
  gancho: 'Mi filtro de correo cuenta palabras y funciona de maravilla. Pero ayer me entró una estafa clarísima: «Premio gratis urgente, hola pulpo». ¡Le puso un cero por ciento!',
  explicacion: [
    'El filtro mira cuántas veces salió cada palabra en la basura y en los correos buenos, y <b>multiplica</b> las pistas.',
    'Toca una palabra de la tabla para ver hacia dónde empuja. Y piensa qué pasa al multiplicar cuando una no ha salido <b>nunca</b>.',
  ],
  reto: { texto: 'Que acierte los seis correos', pista: 'Un cero multiplicando lo borra todo. ¿Y si a cada palabra le regalas alguna aparición de más?' },
  montar(el, api) {
    const a = arbitro(api); let k = 0; const P = Object.keys(W);
    const pr = (w, c) => (W[w][c] + k) / ((c ? 60 : 40) + 2 * k);
    const spam = ws => { let s = .4, b = .6; ws.forEach(w => { s *= pr(w, 0); b *= pr(w, 1); }); return s + b === 0 ? .5 : s / (s + b); };
    api.tabla(el, { columnas: ['Palabra', 'En 40 de basura', 'En 60 buenos'], filas: P.map(w => [w, W[w][0], W[w][1]]), toca: f => { const w = P[f], s = pr(w, 0), b = pr(w, 1); api.decir(s === 0 ? `«${w}» nunca salió en la basura: multiplica por cero y se carga todas las demás pistas.` : `«${w}» es ${s > b ? `${api.num(s / b, 1)} veces más típica de la basura` : `${api.num(b / s, 1)} veces más típica de los buenos`}.`); } });
    api.deslizador(el, { etiqueta: 'Apariciones de regalo por palabra', min: 0, max: 200, paso: 1, valor: 0, cambia: v => { k = v; pinta(); } });
    const b = api.barras(el, { datos: [], max: 1, formato: v => api.pct(v) });
    const pinta = () => b.poner(M.map(([t, w]) => [t, spam(w), spam(w) >= .5 ? 'mal' : 'bien'])); pinta();
    api.texto(el, 'La barra es la probabilidad de que sea basura. Si llega al 50 %, lo tira.');
    api.boton(el, { texto: 'Abrir el correo de hoy', pulsa: () => {
      const mal = M.filter(([, w, y]) => (spam(w) >= .5 ? 1 : 0) !== y);
      if (!mal.length) return a.gana(`Los seis. La estafa del pulpo pasa del 0 % al ${api.pct(spam(M[0][1]))}, y la reunión con pulpo gratis se queda en el ${api.pct(spam(M[4][1]))}.`);
      a.falla(k === 0 ? '«Pulpo» no había salido en ningún correo basura. Un cero multiplicando convierte todo en cero, aunque «premio» y «gratis» griten estafa.' : `Con ${k} de regalo, los regalos pesan más que lo que has visto de verdad. Falla en «${mal[0][0]}»: le da un ${api.pct(spam(mal[0][1]))}.`);
    } });
  },
  nombre: { es: 'Naive Bayes', en: 'naive Bayes, Laplace smoothing', texto: 'Multiplicar pistas como si no tuvieran que ver unas con otras se llama Naive Bayes («Bayes ingenuo»). El regalo es el suavizado de Laplace.' },
  formula: 'basura ∝ 0,4 · P(premio | basura) · P(gratis | basura) · …',
  mas: 'Es ingenuo porque «premio» y «gratis» suelen ir juntas y él las cuenta como dos pistas separadas. Por eso suele exagerar: dice 0 % o 100 % con mucha alegría. Aun así, para textos cortos es rapidísimo y aprende con pocos ejemplos.',
  resumen: 'Cuenta palabras y multiplica pistas. Regala una aparición para que un cero no lo borre todo.',
  llamadas: [{ texto: 'Tengo que separar reseñas buenas y malas con 100 ejemplos y un ordenador viejo. ¿Algo sencillo?', porque: 'Contar palabras y multiplicar funciona con muy pocos ejemplos.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/modules/calibration.html'],
};
export async function prueba(t) {
  await t.toca_celda(7, 0); await t.pulsa('Abrir el correo de hoy'); await t.espera_falla();
  await t.desliza('Apariciones de regalo por palabra', 200); await t.pulsa('Abrir el correo de hoy'); await t.espera_falla();
  await t.desliza('Apariciones de regalo por palabra', 1); await t.pulsa('Abrir el correo de hoy'); await t.espera_gana();
}
