const LEE = {
  es: 'los ordenadores ordenan los datos. el ordenador ordena las cartas del cartero. las carteras y los carteros llevan cartas a los pueblos. la ordenanza ordena que los perros paseen con correa. los pasteleros llevan pasteles y los perros corren. el cartero corre con las cartas. ordenadas las cartas, los carteros pasean. el ordenador del pueblo ordena los correos.',
  en: 'the computers sort the data. the computer sorts the letters of the postman. the postmen carry letters to the towns. the council orders that the dogs walk on a lead. the bakers carry cakes and the dogs run. the postman runs with the letters. once sorted, the letters walk away. the town computer sorts the mail.' };
export const FRASE = 'los carteros ordenan las cartas';
/** BPE de verdad: junta una y otra vez la pareja de trozos que más se repite. «_» marca el espacio de delante. */
export function aprende(txt, n) { const cta = {}; txt.replace(/[.,]/g, '').split(' ').forEach(w => { cta['_' + w] = (cta['_' + w] || 0) + 1; }); let P = Object.entries(cta).map(([w, c]) => [[...w], c]); const J = []; for (let k = 0; k < n; k++) { const q = {}; P.forEach(([t, c]) => { for (let i = 1; i < t.length; i++) { const y = t[i - 1] + ' ' + t[i]; q[y] = (q[y] || 0) + c; } }); const b = Object.entries(q).sort((x, y) => y[1] - x[1])[0]; if (!b || b[1] < 2) break; J.push(b[0].split(' ')); P = P.map(([t, c]) => [une(t, J[J.length - 1]), c]); } return J; }
const une = (t, [a, b]) => { const r = []; for (let i = 0; i < t.length; i++) if (t[i] === a && t[i + 1] === b) { r.push(a + b); i++; } else r.push(t[i]); return r; };
export const trocea = (txt, J) => txt.split(' ').flatMap(w => J.reduce(une, [...('_' + w)]));
export default {
  id: 'ia-tokens', titulo: 'Palabras a trocitos', nivel: 2, requisitos: ['ia-mapa'],
  persona: { nombre: 'Celia', oficio: 'dueña de una agencia de mensajería', aspecto: { pelo: 'rizado', gafas: true } },
  gancho: 'Mi asistente cobra por trocito leído, no por palabra. Mando «los carteros ordenan las cartas», cinco palabras, y me cobra un montón de trocitos. ¿Quién decide por dónde se corta?',
  explicacion: [
    'Guardar todas las palabras del mundo no cabe. Ir letra a letra sale carísimo. La solución está en medio.',
    'Se parte de las letras y se <b>pegan las dos que más se repiten juntas</b>. Luego otra vez, y otra. Lo que sale mucho en lo que ha leído acaba siendo un solo trozo.',
  ],
  reto: { texto: 'Que la frase quepa en 7 trocitos o menos, con un diccionario de 60 piezas como mucho', pista: 'Cada pegado suma una pieza al diccionario. Y mira en qué idioma ha leído.' },
  montar(el, api) {
    let idi = 'en', n = 0; const letras = new Set([...Object.values(LEE).join('').replace(/[.,]/g, '')]).size;
    const s = api.texto(el, ''), cf = api.cifras(el, [{ id: 't', etiqueta: 'Trocitos de la frase' }, { id: 'd', etiqueta: 'Piezas del diccionario' }]), u = api.texto(el, '');
    const calc = () => { const J = aprende(LEE[idi], n); return { J, T: trocea(FRASE, J), d: letras + J.length }; };
    const ver = () => { const { J, T, d } = calc(); s.poner(T.map(t => `<b>${t.replace('_', '␣')}</b>`).join(' | ')); cf.poner('t', T.length, T.length <= 7 ? 'bien' : 'mal'); cf.poner('d', d, d <= 60 ? 'bien' : 'mal'); u.poner(`<small>${J.length ? 'Lo último que ha pegado: ' + J.slice(-6).map(j => '«' + j.join('').replace('_', '␣') + '»').join(', ') : 'Aún no ha pegado nada: va letra a letra.'} El símbolo ␣ es un espacio.</small>`); };
    api.opciones(el, { etiqueta: 'Qué ha leído para aprender a cortar', opciones: [['en', 'Textos en inglés'], ['es', 'Textos en español']], valor: idi, cambia: v => { idi = v; ver(); } });
    api.deslizador(el, { etiqueta: 'Veces que pega', min: 0, max: 70, valor: n, cambia: v => { n = v; ver(); } }); ver();
    api.boton(el, { texto: 'Mandar el mensaje', pulsa: () => { const { T, d } = calc(); if (T.length <= 7 && d <= 60) return api.gana(`${T.length} trocitos con ${d} piezas. Al principio eran ${trocea(FRASE, []).length}. Los trozos se reparten entre palabras de la misma familia.`);
      api.falla(d > 60 ? `El diccionario tiene ${d} piezas y el tope es 60. ${T.length <= 7 ? 'La frase ya cabía con menos.' : 'Y aun así la frase ocupa ' + T.length + '.'}` : `Ocupa ${T.length} trocitos. ${idi === 'en' && n > 10 ? 'Está pegando «the» y «letter», que en tu frase no salen. Lo que no ha leído lo corta casi letra a letra.' : 'Aún va demasiado al detalle.'}`); } });
  },
  nombre: { es: 'Tokens', en: 'tokens; byte-pair encoding (BPE)', texto: 'Cada trocito es un <b>token</b>. Pegar la pareja más repetida, una y otra vez, es <b>BPE</b>. Los asistentes cobran, miden y se cansan en tokens, no en palabras.' },
  mas: 'De aquí salen dos rarezas. Un idioma poco leído se corta en más trozos, así que cuesta más y va más lento. Y el modelo no ve letras: si le preguntas cuántas erres tiene una palabra, está mirando dos o tres trozos con un número cada uno. Los de verdad tienen diccionarios de decenas o cientos de miles de piezas.',
  resumen: 'Se pegan las parejas que más se repiten. Lo que ha leído poco, sale caro.',
  llamadas: [{ texto: 'Mi asistente me cuesta el doble en euskera que en inglés para decir lo mismo. No hablo más, lo juro.', porque: 'Parte el texto en más trozos en los idiomas de los que ha leído poco, y se paga por trozo.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://www.marktechpost.com/2026/12/13/how-llms-are-trained/'],
};
export async function prueba(t) {
  await t.pulsa('Mandar'); await t.espera_falla(); await t.desliza('Veces que pega', 30); await t.pulsa('Mandar'); await t.espera_falla(); await t.elige('Qué ha leído', 'es'); await t.desliza('Veces que pega', 70); await t.pulsa('Mandar'); await t.espera_falla();
  await t.desliza('Veces que pega', 32); await t.pulsa('Mandar'); await t.espera_gana();
}
