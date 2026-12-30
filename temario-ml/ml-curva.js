import { arbitro, minimos, raizError } from './_comun.js';
const real = x => 6 + 9.5 * x - .82 * x * x;
const C = { x: ['kilos', x => x], x2: ['kilos²', x => x * x], raiz: ['√kilos', x => Math.sqrt(x)], x3: ['kilos³', x => x ** 3 / 10] };
const datos = (u, n) => { const X = [], y = []; for (let i = 0; i < n; i++) { const x = 10 * (i + u()) / n; X.push(x); y.push(real(x) + u.normal() * 1.3); } return { X, y }; };
export default {
  id: 'ml-curva', titulo: 'Más abono, más tomates… hasta que no', nivel: 2, requisitos: ['ml-coste'],
  persona: { nombre: 'Amparo', oficio: 'hortelana', aspecto: { pelo: 'moño', canas: true, gorro: 'gorra' } },
  gancho: 'El de la cooperativa me hizo una raya: a más abono, más tomates. Le hice caso, eché diez kilos y se me quemó media huerta. La raya no sabe torcerse.',
  explicacion: [
    'Un modelo lineal puede usar <b>varias columnas a la vez</b>, y tú puedes fabricarlas: los kilos al cuadrado, su raíz…',
    'Sigue siendo la misma cuenta de siempre (peso por columna, y sumar). Pero con la columna adecuada, la raya se dobla.',
  ],
  reto: { texto: 'Falla menos de 2 kilos de tomate con dos columnas como mucho', pista: 'La cosecha sube y luego baja. ¿Qué columna hace que algo suba y luego baje al restarla?' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(12), 24), N = datos(api.azar(91), 60); let usa = ['x'], m;
    const g = api.grafico(el, { x: [0, 10], y: [0, 42], ejeX: 'kilos de abono', ejeY: 'kilos de tomate' });
    const cif = api.cifras(el, [{ id: 'n', etiqueta: 'columnas', valor: '' }, { id: 'e', etiqueta: 'fallo con lo que ha visto', valor: '' }]);
    const fila = x => usa.map(k => C[k][1](x));
    const pinta = () => {
      m = usa.length ? minimos(T.X.map(fila), T.y) : { f: () => T.y.reduce((s, v) => s + v, 0) / T.y.length, w: [], b: 0 };
      g.limpiar(); g.puntos(T.X.map((x, i) => [x, T.y[i]]), { c: 'tinta', r: 5 });
      g.linea(Array.from({ length: 81 }, (_, i) => { const x = .1 + i * .12375; return [x, Math.max(0, Math.min(42, m.f(fila(x))))]; }), { c: 'acento', ancho: 3 });
      cif.poner('n', usa.length); cif.poner('e', api.num(raizError(x => m.f(fila(x)), T.X, T.y)));
    };
    api.fichas(el, { etiqueta: 'Columnas que le das (toca para poner o quitar)', fichas: Object.entries(C).map(([k, v]) => [k, v[0]]), varias: true, cambia: l => { usa = [...l]; pinta(); } });
    usa = []; pinta();
    api.boton(el, { texto: 'Probar en otras huertas', pulsa: () => {
      const e = raizError(x => m.f(fila(x)), N.X, N.y);
      g.puntos(N.X.map((x, i) => [x, N.y[i]]), { c: 'a', r: 3 });
      if (!usa.length) return a.falla(`Sin columnas solo sabe decir la media: falla ${api.num(e)} kilos.`);
      if (e < 2 && usa.length <= 2) return a.gana(`Falla ${api.num(e)} kilos en huertas nuevas, y además dice cuándo parar: a partir de unos ${api.num(9.5 / 1.64, 0)} kilos, más abono da menos tomate.`);
      if (e < 2) return a.falla(`Falla solo ${api.num(e)} kilos, pero con ${usa.length} columnas. Hay una que sobra: quítala y mira si cambia algo.`);
      a.falla(`En huertas nuevas falla ${api.num(e)} kilos. ${usa.length === 1 && usa[0] === 'x' ? 'Con los kilos a secas solo puede hacer una recta.' : 'Con esas columnas la curva no se dobla como la cosecha.'}`);
    } });
  },
  nombre: { es: 'Regresión polinómica', en: 'polynomial regression', texto: 'Has creado una columna nueva a partir de otra. Con varias columnas se llama regresión múltiple; si son potencias, polinómica.' },
  formula: 'tomates = w<sub>1</sub>·kilos + w<sub>2</sub>·kilos<sup>2</sup> + b',
  mas: 'Fuera de los datos que has visto, una curva así puede disparatarse. Y si usas potencias, normaliza: 10 al cubo es 1.000. En la regresión lineal hay además un atajo, la <b>ecuación normal</b>, que saca los pesos de una vez, sin dar pasos. Es lo que se usa aquí.',
  resumen: 'Si la relación se dobla, dale al modelo una columna que se doble.',
  llamadas: [{ texto: 'Cuanto más subo el precio más gano, hasta que la gente deja de venir. Mi recta no lo ve. ¿Cómo se lo enseño?', porque: 'Con el precio al cuadrado, la recta puede subir y luego bajar.' }],
  origen: ['ml-01'],
};
export async function prueba(t) {
  await t.ficha('x'); await t.pulsa('Probar en otras huertas'); await t.espera_falla();
  await t.ficha('x2'); await t.pulsa('Probar en otras huertas'); await t.espera_gana();
}
