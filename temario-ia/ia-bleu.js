const REF = 'el hotel no cobra por cancelar la reserva', CAND = [
  ['a', 'el hotel cobra por cancelar la reserva', false], ['b', 'cancelar es gratis en este hotel', true], ['c', 'el hotel no cobra por cancelar la mesa', false], ['d', 'anular la reserva no tiene ningún coste', true], ['e', 'reserva la cancelar por cobra no hotel el', false] ];
const pares = w => w.slice(1).map((x, i) => w[i] + ' ' + x);
/** BLEU con palabras sueltas y parejas, y castigo si se queda corta. */
export function bleu(c, r = REF) { const A = c.split(' '), B = r.split(' '), pr = (x, y) => { const q = [...y]; let n = 0; x.forEach(w => { const i = q.indexOf(w); if (i >= 0) { n++; q.splice(i, 1); } }); return [n, x.length]; }; const p1 = pr(A, B), p2 = pr(pares(A), pares(B)), corto = A.length >= B.length ? 1 : Math.exp(1 - B.length / A.length); return { p1, p2, corto, nota: corto * Math.sqrt(p1[0] / p1[1] * p2[0] / p2[1]) }; }
export default {
  id: 'ia-bleu', titulo: 'La nota de la traducción', nivel: 3, requisitos: ['ia-siguiente'],
  persona: { nombre: 'Gustavo', oficio: 'director de un hotel', aspecto: { pelo: 'corto', canas: true, barba: true } },
  gancho: 'El programa que puntúa traducciones le dio un 80 a una y la colgué en la web. Desde entonces me llaman clientes furiosos. ¿Qué mide esa nota exactamente?',
  explicacion: [
    `La traducción buena, hecha por una persona, es: «<b>${REF}</b>».`,
    'El programa cuenta cuántas <b>palabras</b> y cuántas <b>parejas de palabras seguidas</b> de la suya aparecen en la buena. Y descuenta si se queda corta. Nada más.',
  ],
  reto: { texto: 'Adivina cuáles aprueban (50 o más) y cuáles suspenden', pista: 'Toca cada una para contar coincidencias. Olvídate de si dice la verdad: el programa no lo sabe.' },
  montar(el, api) {
    const vis = {}, fila = ([k, t]) => { const b = bleu(t); return [t, vis[k] ? `${b.p1[0]} de ${b.p1[1]}` : '?', vis[k] ? `${b.p2[0]} de ${b.p2[1]}` : '?']; };
    const t = api.tabla(el, { columnas: ['Traducción del programa', 'Palabras', 'Parejas'], filas: CAND.map(fila), toca: i => { vis[CAND[i][0]] = 1; t.poner({ filas: CAND.map(fila) }); const b = bleu(CAND[i][1]); api.decir(`«${CAND[i][1]}»: coinciden ${b.p1[0]} de ${b.p1[1]} palabras y ${b.p2[0]} de ${b.p2[1]} parejas.${b.corto < 1 ? ' Es más corta que la buena y pierde puntos.' : ''}`); } });
    api.texto(el, '<small>Toca una fila para contar.</small>');
    const c = api.clasificar(el, { etiqueta: 'Qué nota le pondrá el programa', fichas: CAND.map(([k, x]) => [k, x]), cajas: [['si', 'Aprueba'], ['no', 'Suspende']] });
    api.boton(el, { texto: 'Ver las notas', pulsa: () => { if (Object.keys(c.reparto).length < 5) return api.falla('Quedan traducciones sin colocar.');
      let mal = null; CAND.forEach(([k, x]) => { const n = bleu(x).nota, ok = (n >= .5) === (c.reparto[k] === 'si'); c.marcar(k, ok ? 'bien' : 'mal'); if (!ok && !mal) mal = [x, n]; });
      if (mal) return api.falla(`«${mal[0]}» saca un ${api.num(mal[1] * 100, 0)}. ${mal[1] < .5 ? 'Aunque diga lo correcto, casi no comparte parejas con la buena.' : 'Aunque sea mentira, se parece mucho por fuera.'}`);
      const n = k => api.num(bleu(CAND.find(q => q[0] === k)[1]).nota * 100, 0); api.gana(`Y ahí está el lío: «el hotel <b>cobra</b> por cancelar» saca un ${n('a')} y dice lo contrario. «Cancelar es gratis en este hotel» es correcta y saca un ${n('b')}.`); } });
  },
  nombre: { es: 'Puntuación BLEU', en: 'BLEU score', texto: 'Compara la traducción con una o varias hechas por personas y cuenta trozos iguales. <b>No mide</b> si la gramática es buena ni si el sentido es el mismo.' },
  formula: 'BLEU = castigo por corta × media de las coincidencias',
  mas: 'La versión habitual cuenta trozos de 1 a 4 palabras seguidas; aquí, de 1 y 2. Sirve para comparar dos versiones de un mismo sistema con miles de frases, no para fiarte de una sola. Por eso ahora se usan también medidas basadas en el significado y, antes de publicar, alguien que lo lea.',
  resumen: 'BLEU cuenta trozos iguales. No sabe si la frase dice la verdad.',
  llamadas: [{ texto: 'Tengo dos versiones de mi traductor y diez mil frases traducidas a mano. Quiero un número rápido para ver cuál se parece más a lo que harían mis traductores.', porque: 'Para comparar dos versiones con muchas frases y referencias humanas, BLEU es rápido y barato.' }],
  origen: ['c5-02', 'MD-Apuntes §3'], fuentes: ['https://docs.cloud.google.com/translate/docs/bleu-scores'],
};
export async function prueba(t) {
  await t.toca_celda(0, 0); await t.clasifica({ a: 'no', b: 'si', c: 'no', d: 'si', e: 'no' }); await t.pulsa('Ver las notas'); await t.espera_falla();
  await t.clasifica({ a: 'si', b: 'no', c: 'si', d: 'no' }); await t.pulsa('Ver las notas'); await t.espera_gana();
}
