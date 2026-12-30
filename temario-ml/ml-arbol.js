import { arbitro } from './_comun.js';
// ingresos, deuda, edad (miles de € y años), ¿devolvió?
const F = [[18, 22, 41, 0], [22, 6, 58, 0], [25, 30, 33, 0], [27, 12, 29, 0], [33, 28, 47, 0], [38, 9, 36, 1], [41, 17, 52, 1], [44, 31, 27, 0], [48, 5, 61, 1], [52, 20, 31, 1], [57, 33, 44, 1], [63, 14, 39, 1], [70, 25, 55, 1], [24, 3, 49, 1]];
const COL = [['Ingresos', 'mil €', 15, 75], ['Deuda', 'mil €', 2, 35], ['Edad', 'años', 25, 63]];
export default {
  id: 'ml-arbol', titulo: 'Una sola pregunta para el banco', nivel: 2, requisitos: ['ml-tipos'],
  persona: { nombre: 'Germán', oficio: 'empleado de banca', aspecto: { pelo: 'corto', gafas: true, canas: true } },
  gancho: 'Me dejan hacer una pregunta, solo una, antes de dar un préstamo. Y luego tengo que poder explicarle el «no» al cliente a la cara. ¿Cuál separa mejor a los que devuelven?',
  explicacion: [
    'Una buena pregunta deja dos montones <b>poco mezclados</b>: aquí los que devuelven, ahí los que no.',
    'La mezcla se mide de 0 a 1: <b>0</b> si todos son iguales, <b>1</b> si hay mitad y mitad. Buscas la pregunta que más la baja.',
  ],
  reto: { texto: 'Encuentra la pregunta que más ordena de todas', pista: 'Prueba el mismo truco con las tres columnas. Un montón pequeño muy puro ayuda menos que dos medianos casi puros.' },
  montar(el, api) {
    const a = arbitro(api), y = F.map(f => f[3]), M = api.mate, best = M.mejorCorte(F.map(f => f.slice(0, 3)), y); let j = 2, c = 40;
    api.opciones(el, { etiqueta: 'Preguntar por', opciones: COL.map((k, i) => [i, k[0]]), valor: j, cambia: v => { j = +v; c = Math.round((COL[j][2] + COL[j][3]) / 2); pinta(); } });
    const z = api.texto(el, '');
    const g = api.grafico(el, { x: [0, 1], y: [0, 1], ejeX: 'de menos a más', ejeY: 'naranja: devolvió · azul: no', alto: 170 });
    const d = api.deslizador(el, { etiqueta: 'Dónde pones el corte', min: 0, max: 100, paso: 1, valor: 50, formato: () => '', cambia: v => { c = COL[j][2] + (COL[j][3] - COL[j][2]) * v / 100; pinta(); } });
    const cif = api.cifras(el, [{ id: 'i', etiqueta: 'mezcla a la izquierda', valor: '' }, { id: 'd', etiqueta: 'mezcla a la derecha', valor: '' }, { id: 'g', etiqueta: 'cuánto ordena', valor: '' }]);
    const mide = () => { const I = y.filter((_, i) => F[i][j] < c), D = y.filter((_, i) => F[i][j] >= c), H = q => q.length ? M.entropia(M.media(q)) : 0; return { I, D, hi: H(I), hd: H(D), gan: M.entropia(M.media(y)) - (I.length * H(I) + D.length * H(D)) / y.length }; };
    const pinta = () => {
      const [n, u, lo, hi] = COL[j], e = v => .03 + .94 * (v - lo) / (hi - lo), m = mide(); d.poner((c - lo) / (hi - lo) * 100); z.poner(`<b>¿${n} de menos de ${api.num(c, 0)} ${u}?</b>`);
      g.limpiar(); g.rect(0, 0, e(c), 1, { c: 'suave' }); g.puntos(F.map((f, i) => [e(f[j]), .25 + (i % 3) * .25, f[3] ? 'a' : 'b']), { r: 8 }); g.linea([[e(c), 0], [e(c), 1]], { c: 'tinta', ancho: 3 });
      cif.poner('i', `${api.num(m.hi, 2)} (${m.I.length})`); cif.poner('d', `${api.num(m.hd, 2)} (${m.D.length})`); cif.poner('g', api.num(m.gan, 2));
    };
    pinta();
    api.boton(el, { texto: 'Esta es mi pregunta', pulsa: () => {
      const m = mide(), t = `«¿${COL[j][0]} de menos de ${api.num(c, 0)}?» ordena ${api.num(m.gan, 2)}.`;
      if (m.gan > best.gan - 1e-9) return a.gana(`${t} No hay ninguna mejor. Y Germán puede decirla en voz alta en la ventanilla.`);
      a.falla(`${t} ${!m.I.length || !m.D.length ? 'Deja a todos en el mismo montón: no separa nada.' : j === best.j ? 'Es la columna buena, pero el corte está mal puesto.' : m.gan < .1 ? 'Los dos montones siguen igual de mezclados.' : 'Algo separa, pero otra columna lo hace mejor.'}`);
    } });
  },
  nombre: { es: 'Árbol de decisión', en: 'decision tree, entropy, information gain', texto: 'Un árbol repite esto en cada montón. La mezcla se llama entropía, y lo que ordena una pregunta, ganancia de información.' },
  formula: 'ganancia = entropía antes − media de la entropía después (cada lado cuenta según su tamaño)',
  mas: 'Al árbol le da igual la escala: solo mira quién va antes y quién después, así que no hay que normalizar. En vez de entropía se puede usar el <b>índice de Gini</b>, que mide casi lo mismo. Se para cuando un montón ya es puro, tiene muy poca gente o se llega a la profundidad máxima.',
  resumen: 'El árbol elige siempre la pregunta que más ordena, y se puede leer en voz alta.',
  llamadas: [{ texto: 'La ley me obliga a explicar cada rechazo con palabras, no con «lo dice la máquina». ¿Qué modelo uso?', porque: 'Sus decisiones son preguntas que se pueden leer.' }],
  origen: ['ml-04', 'ml-05'],
};
export async function prueba(t) {
  await t.pulsa('Esta es mi pregunta'); await t.espera_falla();
  await t.elige('Preguntar por', 0); await t.desliza('Dónde pones el corte', 33); await t.pulsa('Esta es mi pregunta'); await t.espera_gana();
}
