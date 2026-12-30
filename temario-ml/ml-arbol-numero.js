import { arbitro, arbol, usa, hojas, raizError } from './_comun.js';
const real = x => x < 6 ? 14 : x < 10 ? 6 : x < 14 ? 22 : x < 19 ? 9 : 30;
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const h = 24 * u(); X.push([h]); y.push(real(h) + u.normal() * 3.2); } return { X, y }; };
// Poda de abajo arriba: quita una división si lo que aporta (varianza que quita, contando su gente) no llega al mínimo.
function poda(n, total, min) { if (!n.corte) return n; const izq = poda(n.izq, total, min), der = poda(n.der, total, min); if (!izq.corte && !der.corte && n.corte.gan * n.n / total < min) return { valor: n.valor, n: n.n }; return { ...n, izq, der }; }
export default {
  id: 'ml-arbol-numero', titulo: 'El árbol con demasiadas ramas', nivel: 3, requisitos: ['ml-arbol', 'ml-sobreajuste'],
  persona: { nombre: 'Sebas', oficio: 'taxista', aspecto: { pelo: 'calvo', barba: true } },
  gancho: 'Quiero saber cuántas carreras habrá a cada hora. Mi árbol tiene un montón de ramas y se acuerda de que un martes a las 4:12 hubo diecinueve. ¿Y a mí qué más me da ese martes?',
  explicacion: [
    'Cuando la respuesta es un número, cada hoja del árbol contesta <b>la media</b> de los que caen en ella. Por eso el dibujo sale a escalones.',
    'Si le dejas hacer preguntas sin fin, acaba con una hoja por cada carrera. Hay que <b>podar</b> las ramas que apenas aportan.',
  ],
  reto: { texto: 'Déjalo en 8 hojas o menos y que falle menos de 3,7 carreras en días nuevos', pista: 'Poda poco a poco y mira el dibujo: ¿siguen estando los cinco momentos del día?' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(13), 110), N = datos(api.azar(44), 400), todo = arbol(T.X, T.y, { prof: 12, num: true }); let p = 0, m;
    const COR = [0, .05, .1, .2, .4, .8, 1.5, 3, 6, 10, 15, 25, 60];
    const g = api.grafico(el, { x: [0, 24], y: [0, 40], ejeX: 'hora del día', ejeY: 'carreras' });
    const cif = api.cifras(el, [{ id: 'h', etiqueta: 'hojas', valor: '' }, { id: 't', etiqueta: 'fallo con lo apuntado', valor: '' }, { id: 'n', etiqueta: 'fallo en días nuevos', valor: '¿?' }]);
    const pinta = () => { m = poda(todo, T.X.length, COR[p]); g.limpiar(); g.puntos(T.X.map((x, i) => [x[0], T.y[i]]), { c: 'suave', r: 4 }); g.linea(Array.from({ length: 481 }, (_, i) => [i / 20, usa(m, [i / 20])]), { c: 'acento', ancho: 3 }); cif.poner('h', hojas(m), hojas(m) <= 8 ? 'bien' : 'mal'); cif.poner('t', api.num(raizError(x => usa(m, x), T.X, T.y), 1)); cif.poner('n', '¿?'); };
    api.deslizador(el, { etiqueta: 'Podar', min: 0, max: COR.length - 1, paso: 1, valor: 0, formato: v => v === 0 ? 'nada' : v < 5 ? 'un poco' : v < 9 ? 'bastante' : 'mucho', cambia: v => { p = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Salir a trabajar una semana', pulsa: () => {
      const e = raizError(x => usa(m, x), N.X, N.y), t = raizError(x => usa(m, x), T.X, T.y), h = hojas(m); cif.poner('n', api.num(e, 1), e < 3.7 ? 'bien' : 'mal');
      if (h <= 8 && e < 3.7) return a.gana(`Con ${h} hojas falla ${api.num(e, 1)} carreras. El árbol entero, con ${hojas(todo)}, fallaba ${api.num(raizError(x => usa(todo, x), N.X, N.y), 1)}. Menos ramas y más puntería.`);
      a.falla(h > 8 ? `${h} hojas: con lo apuntado falla ${api.num(t, 1)} y en días nuevos ${api.num(e, 1)}. Todavía se acuerda de tardes sueltas.` : `Con ${h} ${h === 1 ? 'hoja contesta siempre lo mismo' : 'hojas se le olvida algún momento del día'} y falla ${api.num(e, 1)}. Has cortado ramas que servían.`);
    } });
  },
  nombre: { es: 'Árbol de regresión y poda', en: 'regression tree, pruning', texto: 'Para números, el árbol busca la división que más baja la varianza de cada montón. Recortar ramas que no compensan es podar.' },
  formula: 'reducción = varianza antes − media de la varianza después',
  mas: 'En los apuntes, 8,84 es la varianza media <b>después</b> de dividir, no la reducción: para tenerla hay que restarla de la de antes. También se frena antes de que crezca: profundidad máxima o un mínimo de casos por hoja. Un árbol no sabe salirse de lo visto: fuera de los datos repite la última hoja.',
  resumen: 'Un árbol sin freno memoriza. Poda las ramas que apenas aportan.',
  llamadas: [{ texto: 'Mi árbol tiene 90 reglas, una de ellas solo para el cliente Martínez. ¿Es normal?', porque: 'Una rama para un solo caso es memoria, no conocimiento.' }],
  origen: ['ml-05', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Salir a trabajar una semana'); await t.espera_falla();
  await t.desliza('Podar', 7); await t.pulsa('Salir a trabajar una semana'); await t.espera_gana();
}
