import { arbitro, vecinos, media, desv, barajar } from './_comun.js';
const NP = 24, FOTOS = 10;
// Cada perro tiene su aspecto propio (dos rasgos que lo identifican) y un rasgo débil que sí depende de la raza.
function datos(u) { const L = []; for (let p = 0; p < NP; p++) { const raza = p % 2, a = u.normal() * 3, b = u.normal() * 3; for (let i = 0; i < FOTOS; i++) L.push({ p, y: raza, x: [a + u.normal() * .35, b + u.normal() * .35, raza * 1.5 + u.normal() * 1.1] }); } return L; }
const acierto = (T, N) => { const X = T.map(t => t.x); return 100 * media(N.map(n => +((media(vecinos(X, n.x, 5).map(i => T[i].y)) >= .5 ? 1 : 0) === n.y))); };
export default {
  id: 'ml-cruzada', titulo: 'Un examen con suerte', nivel: 3, requisitos: ['ml-reparto'],
  persona: { nombre: 'Clara', oficio: 'fotógrafa de una protectora', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Tengo 10 fotos de cada uno de mis 24 perros. Mi programa adivina la raza con casi un 90 % en el examen. Llega un perro nuevo y es como tirar una moneda. ¿Qué examen le estoy poniendo?',
  explicacion: [
    'Con pocos datos, un solo examen depende de la suerte. Mejor <b>partir en trozos y repetir</b>: cada vez se examina con uno distinto, y haces la media.',
    'Y mira cómo cortas. Si unas fotos de Toby van a estudiar y otras al examen, el programa <b>reconoce a Toby</b>, no a su raza.',
  ],
  reto: { texto: 'Acierta la nota que sacará con perros nuevos, con 4 puntos de margen', pista: 'En la vida real no habrá visto nunca a ese perro. ¿En tu examen tampoco?' },
  montar(el, api) {
    const a = arbitro(api), D = datos(api.azar(21)); let como = 'azar', k = 1;
    const real = media(Array.from({ length: 4 }, (_, s) => acierto(D, datos(api.azar(500 + s)))));
    api.opciones(el, { etiqueta: 'Cómo repartes las fotos', opciones: [['azar', 'Cada foto por su lado'], ['perro', 'Cada perro entero, junto']], valor: como, cambia: v => { como = v; } });
    api.opciones(el, { etiqueta: 'Cuántos exámenes', opciones: [[1, 'Uno'], [3, '3 trozos'], [6, '6 trozos'], [12, '12 trozos']], valor: k, cambia: v => { k = +v; } });
    const b = api.barras(el, { datos: [['Examen 1', null]], max: 100, formato: v => v === null ? '¿?' : `${api.num(v, 0)} %` });
    api.boton(el, { texto: 'Examinar', pulsa: async () => {
      const u = api.azar(3), t = k === 1 ? 12 : k, orden = como === 'perro' ? barajar(Array.from({ length: NP }, (_, i) => i), u) : barajar(D.map((_, i) => i), u), tr = i => (como === 'perro' ? orden.indexOf(D[i].p) : orden.indexOf(i)) % t, notas = [];
      for (let j = 0; j < k; j++) { notas.push(acierto(D.filter((_, i) => tr(i) !== j), D.filter((_, i) => tr(i) === j))); b.poner(notas.map((n, i) => [`Examen ${i + 1}`, n, 'b'])); await api.espera(60); }
      const m = media(notas), d = Math.abs(m - real); b.poner([...notas.map((n, i) => [`Examen ${i + 1}`, n, 'b']), ['<b>Media</b>', m, 'acento'], ['<b>Perros nuevos</b>', real, 'a']]);
      const txt = `Tu nota: ${api.num(m, 0)} %. Con perros nuevos: ${api.num(real, 0)} %. `;
      if (como === 'perro' && d <= 4 && k > 1) return a.gana(txt + `Los exámenes sueltos iban de ${api.num(Math.min(...notas), 0)} a ${api.num(Math.max(...notas), 0)}: quedarte con uno era jugártela.`);
      if (como === 'azar') return a.falla(txt + 'Había fotos del mismo perro en los dos lados: reconocía al perro, no a la raza.');
      a.falla(txt + (k === 1 ? 'El corte es bueno, pero un único examen con dos perros es pura suerte.' : `Con ${k} trozos, cada vez estudia solo ${Math.round(NP * (1 - 1 / k))} perros: todavía se separa ${api.num(d, 0)} puntos.`));
    } });
  },
  nombre: { es: 'Validación cruzada', en: 'k-fold and group cross-validation', texto: 'Repetir el examen por trozos y hacer la media es validación cruzada. Dejar juntas las filas del mismo perro es validación por grupos.' },
  mas: 'Lo normal son 5 o 10 trozos. Con ventas o fechas no se baraja nunca: se estudia el pasado y se examina el futuro, avanzando poco a poco. Y el examen final (test) sigue aparte: esto solo sustituye a la validación.',
  resumen: 'Repite el examen con trozos distintos, y no repartas al mismo cliente entre los dos lados.',
  llamadas: [{ texto: 'Tengo solo 80 pacientes y según cómo los reparta me sale un 70 o un 88. ¿Qué nota digo?', porque: 'Con pocos datos, un solo reparto es cuestión de suerte.' }],
  origen: ['MD-Teoria-Que-Falta', 'ml-03'], fuentes: ['https://scikit-learn.org/stable/user_guide.html'],
};
export async function prueba(t) {
  await t.pulsa('Examinar'); await t.espera_falla();
  await t.elige('Cómo repartes las fotos', 'perro'); await t.elige('Cuántos exámenes', 12); await t.pulsa('Examinar'); await t.espera_gana();
}
