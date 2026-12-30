import { arbitro, arbol, usa, fallo, media } from './_comun.js';
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const a = -2 + 4 * u(), b = -2 + 4 * u(); X.push([a, b]); let c = a * a + b * b < 2.3 || (a > .6 && b > .6) ? 1 : 0; if (u() < .14) c = 1 - c; y.push(c); } return { X, y }; };
export default {
  id: 'ml-bosque', titulo: 'Un catador se equivoca, cuarenta no', nivel: 3, requisitos: ['ml-arbol', 'ml-sobreajuste'],
  persona: { nombre: 'Aurora', oficio: 'bodeguera', aspecto: { pelo: 'largo', canas: true } },
  gancho: 'Tengo un catador buenísimo, pero maniático: se obsesiona con cualquier rareza. He pensado en poner a cuarenta y que voten. Traje cuarenta gemelos y votaron todos igual.',
  explicacion: [
    'Cada árbol es un catador. Que voten muchos solo sirve si <b>se equivocan en cosas distintas</b>.',
    'Para que sean distintos: a cada uno le das <b>su propia bolsa de vinos</b>, sacados al azar y devolviéndolos (alguno sale repetido), y le dejas mirar <b>solo algunos datos</b> en cada pregunta.',
  ],
  reto: { texto: 'Baja del 20 % de fallo con vinos nuevos', pista: 'Mira la mancha: si con 1 y con 40 catadores es idéntica, es que son gemelos.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(6), 220), N = datos(api.azar(70), 1200); let n = 1, bolsa = false, cols = false, B = [];
    const monta = () => { const u = api.azar(12); B = Array.from({ length: n }, () => { const id = bolsa ? T.X.map(() => Math.floor(u() * T.X.length)) : T.X.map((_, i) => i); return arbol(id.map(i => T.X[i]), id.map(i => T.y[i]), { prof: 14, columnas: cols ? 1 : 0, u }); }); };
    const voto = x => media(B.map(t => usa(t, x) >= .5 ? 1 : 0));
    const mapa = api.mapa(el, { x: [-2, 2], y: [-2, 2], f: () => .5, puntos: T.X.map((x, i) => [x[0], x[1], T.y[i]]), ejeX: 'acidez', ejeY: 'cuerpo' });
    const cif = api.cifras(el, [{ id: 'u', etiqueta: 'uno solo falla', valor: '¿?' }, { id: 'v', etiqueta: 'votando fallan', valor: '¿?' }]);
    const pinta = () => { monta(); mapa.poner({ f: voto }); cif.poner('u', '¿?'); cif.poner('v', '¿?'); };
    api.deslizador(el, { etiqueta: 'Catadores', min: 1, max: 61, paso: 4, valor: 1, cambia: v => { n = v; pinta(); } });
    api.interruptor(el, { etiqueta: 'Cada uno con su bolsa de vinos', cambia: v => { bolsa = v; pinta(); } });
    api.interruptor(el, { etiqueta: 'En cada pregunta miran un dato al azar', cambia: v => { cols = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Catar vinos nuevos', pulsa: () => {
      const e = fallo(voto, N.X, N.y), s = media(B.slice(0, 12).map(t => fallo(x => usa(t, x), N.X, N.y))); cif.poner('u', `${api.num(s, 0)} %`); cif.poner('v', `${api.num(e, 1)} %`, e < 20 ? 'bien' : 'mal');
      if (e < 20) return a.gana(`Cada catador por su cuenta falla el ${api.num(s, 0)} %. Votando ${n}, el ${api.num(e, 1)} %. Un 14 % de las etiquetas están mal puestas, así que más abajo casi no se puede.`);
      a.falla(n === 1 ? `Uno solo falla el ${api.num(e, 1)} %. Cualquier rareza le hace una mancha en el mapa.` : !bolsa && !cols ? `Fallan el ${api.num(e, 1)} %, igual que uno solo. Son ${n} gemelos: han visto lo mismo y votan lo mismo.` : `Fallan el ${api.num(e, 1)} %. Ya no son iguales, pero ${n < 25 ? 'son pocos para que se compensen las manías' : 'aún se parecen demasiado'}.`);
    } });
  },
  nombre: { es: 'Bosque aleatorio', en: 'random forest, bagging', texto: 'Sacar muestras devolviéndolas a la bolsa es muestreo con reemplazo. Muchos árboles distintos votando son un Random Forest.' },
  mas: 'Más árboles no provocan sobreajuste; solo tardan más, y a partir de cierto número ya no se nota. Tus apuntes dicen entre 64 y 128. Cada árbol deja fuera más o menos un tercio de los datos, y con esos se puede examinar gratis (<i>out-of-bag</i>).',
  resumen: 'Muchos árboles distintos votando fallan menos que el mejor de ellos.',
  llamadas: [{ texto: 'Mi árbol cambia por completo si quito diez filas. Quiero algo más estable sin complicarme. ¿Qué pongo?', porque: 'La votación de muchos árboles compensa las manías de cada uno.' }],
  origen: ['ml-05'],
};
export async function prueba(t) {
  await t.desliza('Catadores', 41); await t.pulsa('Catar vinos nuevos'); await t.espera_falla();
  await t.cambia('Cada uno con su bolsa de vinos'); await t.cambia('En cada pregunta miran un dato al azar'); await t.pulsa('Catar vinos nuevos'); await t.espera_gana();
}
