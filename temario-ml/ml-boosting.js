import { arbitro, arbol, usa, media, raizError } from './_comun.js';
const real = x => 20 + 9 * Math.sin(x * .9) + 1.6 * x;
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const x = 10 * u(); X.push([x]); y.push(real(x) + u.normal() * 3.2); } return { X, y }; };
export default {
  id: 'ml-boosting', titulo: 'El segundo pintor tapa los fallos del primero', nivel: 4, requisitos: ['ml-arbol-numero'],
  persona: { nombre: 'Rafa', oficio: 'pintor de fachadas', aspecto: { pelo: 'corto', gorro: 'gorra' } },
  gancho: 'En mi cuadrilla cada uno repasa solo lo que dejó mal el anterior. Queda perfecto… hasta que se vienen arriba y empiezan a retocar hasta las sombras. ¿Cuándo los paro?',
  explicacion: [
    'Empieza diciendo la media. Cada árbol nuevo, muy pequeño, aprende <b>solo lo que falta</b>: la diferencia entre la realidad y lo que llevamos.',
    'Puedes hacer caso entero a cada árbol o solo un poco. Con poco hacen falta más, pero se pasan menos.',
  ],
  reto: { texto: 'Falla menos de 3,6 en casas nuevas', pista: 'Haz poco caso a cada pintor, añade varios y prueba. Si lo visto mejora y lo nuevo empeora, ya sobran.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(19), 90), N = datos(api.azar(66), 500), base = media(T.y); let eta = 1, B = [];
    const f = x => B.reduce((s, b) => s + b.e * usa(b.t, x), base);
    const g = api.grafico(el, { x: [0, 10], y: [0, 50], ejeX: 'metros de altura', ejeY: 'litros de pintura' });
    const cif = api.cifras(el, [{ id: 'n', etiqueta: 'pintores', valor: '0' }, { id: 't', etiqueta: 'fallo con lo visto', valor: '' }, { id: 'v', etiqueta: 'fallo en casas nuevas', valor: '¿?' }]);
    const pinta = () => { g.limpiar(); T.X.forEach((x, i) => g.linea([[x[0], T.y[i]], [x[0], f(x)]], { c: 'mal', ancho: 1.5 })); g.puntos(T.X.map((x, i) => [x[0], T.y[i]]), { c: 'suave', r: 3.5 }); g.linea(Array.from({ length: 301 }, (_, i) => [i / 30, f([i / 30])]), { c: 'acento', ancho: 3 }); cif.poner('n', B.length); cif.poner('t', api.num(raizError(f, T.X, T.y), 2)); cif.poner('v', '¿?'); };
    const mas = k => { for (let i = 0; i < k; i++) B.push({ e: eta, t: arbol(T.X, T.X.map((x, j) => T.y[j] - f(x)), { prof: 2, num: true }) }); pinta(); };
    api.opciones(el, { etiqueta: 'Caso que haces a cada uno (borra la cuadrilla)', opciones: [[1, 'Entero'], [.3, 'Un 30 %'], [.1, 'Un 10 %']], valor: eta, cambia: v => { eta = +v; B = []; pinta(); } });
    api.boton(el, { texto: 'Añadir un pintor', suave: true, pulsa: () => mas(1) }); api.boton(el, { texto: 'Añadir diez', suave: true, pulsa: () => mas(10) });
    pinta();
    api.boton(el, { texto: 'Probar en casas nuevas', pulsa: () => {
      const e = raizError(f, N.X, N.y), t = raizError(f, T.X, T.y), n = B.length; cif.poner('v', api.num(e, 2), e < 3.6 ? 'bien' : 'mal');
      if (e < 3.6) return a.gana(`Con ${n} ${n === 1 ? 'pintor' : 'pintores'} falla ${api.num(e, 2)}. El primero, él solo, fallaba ${api.num((() => { const q = arbol(T.X, T.y, { prof: 2, num: true }); return raizError(x => usa(q, x), N.X, N.y); })(), 2)}.`);
      a.falla(n === 0 ? `Sin pintores contesta siempre la media y falla ${api.num(e, 2)}.` : t < 2.9 ? `Con lo visto falla ${api.num(t, 2)} y en casas nuevas ${api.num(e, 2)}: están retocando el ruido. ${eta === 1 ? 'Haz menos caso a cada uno.' : 'Sobran pintores.'}` : `Falla ${api.num(e, 2)}. Todavía quedan rayas rojas largas: hay fallos por repasar.`);
    } });
  },
  nombre: { es: 'Boosting', en: 'gradient boosting: XGBoost, LightGBM, CatBoost', texto: 'Árboles pequeños en fila, y cada uno corrige lo que falta. El caso que haces a cada uno es la tasa de aprendizaje.' },
  formula: 'nueva predicción = la de antes + η · árbol(lo que falta)',
  mas: 'Es la idea de la partitura de tus apuntes: repasar solo los compases que salen mal. Ojo: XGBoost no da pesos a los ejemplos, sino que ajusta cada árbol a los <b>gradientes del error</b>; dar pesos es de AdaBoost. LightGBM hace crecer la hoja que más mejora y va muy rápido; CatBoost trata bien las categorías.',
  resumen: 'Bosque: árboles que votan. Boosting: árboles en fila que corrigen al anterior.',
  llamadas: [{ texto: 'Tengo una tabla de ventas con 50 columnas y quiero exprimir hasta la última décima. ¿Qué pruebo?', porque: 'En tablas, los árboles en fila suelen estar entre los mejores.' }],
  origen: ['ml-05', 'MD-Teoria-Que-Falta'], fuentes: ['https://xgboost.readthedocs.io/en/stable/tutorials/model.html', 'https://lightgbm.readthedocs.io/en/latest/Features.html', 'https://arxiv.org/pdf/1706.09516'],
};
export async function prueba(t) {
  for (let i = 0; i < 4; i++) await t.pulsa('Añadir diez'); await t.pulsa('Probar en casas nuevas'); await t.espera_falla();
  await t.elige('Caso que haces a cada uno', .3); await t.pulsa('Añadir diez'); await t.pulsa('Probar en casas nuevas'); await t.espera_gana();
}
