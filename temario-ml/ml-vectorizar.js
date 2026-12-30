import { arbitro } from './_comun.js';
const T = { D: ['Datos (40, 3)', 40, 3], P: ['Paso 1 (3, 8)', 3, 8], Q: ['Paso 2 (8, 4)', 8, 4], R: ['Paso 3 (4, 1)', 4, 1] };
const tabla = (f, c, u) => Array.from({ length: f }, () => Array.from({ length: c }, () => u()));
const por = (A, B) => A.map(fila => B[0].map((_, j) => fila.reduce((s, v, k) => s + v * B[k][j], 0)));
export default {
  id: 'ml-vectorizar', titulo: 'Cuarenta presupuestos a mano', nivel: 2, requisitos: ['ml-coste'],
  persona: { nombre: 'Kike', oficio: 'jefe de reformas', aspecto: { pelo: 'rizado', barba: true } },
  gancho: 'Para cada obra hago la misma cadena de cuentas, casilla a casilla. Con 40 obras se me va la tarde. Mi primo dice que se pueden hacer todas de golpe si las tablas encajan.',
  explicacion: [
    'Dar al ordenador las tablas enteras, y no casilla a casilla, se llama <b>vectorizar</b>. El resultado es el mismo; lo que cambia es la velocidad.',
    'Dos tablas encajan si <b>los números de dentro coinciden</b>: (4, <b>3</b>) con (<b>3</b>, 2). Quedan los de fuera: (4, 2).',
  ],
  reto: { texto: 'Pon las cuatro tablas en orden para sacar 40 precios de una vez', pista: 'El resultado tiene que medir (40, 1). ¿Qué tabla empieza por 40? ¿Y cuál acaba en 1?' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(4), M = Object.fromEntries(Object.entries(T).map(([k, [, f, c]]) => [k, tabla(f, c, u)]));
    const cif = api.cifras(el, [{ id: 'e', etiqueta: 'uniones que encajan', valor: '' }, { id: 'o', etiqueta: 'órdenes al ordenador', valor: '—' }]);
    const mira = o => { let n = 0; for (let i = 0; i < 3; i++) if (T[o[i]][2] === T[o[i + 1]][1]) n++; cif.poner('e', `${n} de 3`, n === 3 ? 'bien' : 'mal'); return n; };
    const l = api.ordenar(el, { etiqueta: 'La cadena, de la primera a la última', elementos: ['R', 'P', 'D', 'Q'].map(k => [k, T[k][0]]), cambia: mira });
    mira(l.orden);
    api.boton(el, { texto: 'Multiplicar de golpe', pulsa: () => {
      const o = l.orden, i = [0, 1, 2].find(i => T[o[i]][2] !== T[o[i + 1]][1]);
      if (i !== undefined) return a.falla(`Se atasca entre ${T[o[i]][0]} y ${T[o[i + 1]][0]}: por dentro hay un ${T[o[i]][2]} y un ${T[o[i + 1]][1]}, y tienen que ser iguales.`);
      const r = o.slice(1).reduce((A, k) => por(A, M[k]), M[o[0]]), cuentas = 40 * 3 * 8 + 40 * 8 * 4 + 40 * 4 * 1;
      cif.poner('o', '3', 'bien');
      a.gana(`Salen ${r.length} precios en una columna. A mano eran ${cuentas.toLocaleString('es-ES', { useGrouping: 'always' })} multiplicaciones, una orden por cada una. Así son las mismas cuentas con 3 órdenes.`);
    } });
  },
  nombre: { es: 'Vectorización', en: 'vectorization', texto: 'Has multiplicado matrices enteras en vez de recorrerlas con un bucle. En Python es np.matmul o el símbolo @.' },
  formula: '(a, <b>n</b>) · (<b>n</b>, c) → (a, c)',
  mas: 'Si las medidas no encajan porque una tabla está tumbada, se gira: es la <b>transpuesta</b>, A<sup>T</sup>, y (2, 5) pasa a (5, 2). Ojo en NumPy: <code>A * B</code> multiplica casilla con casilla; <code>A @ B</code> es el producto de matrices.',
  resumen: 'Vectorizar no cambia el resultado, cambia la velocidad. Los números de dentro tienen que coincidir.',
  llamadas: [{ texto: 'Mi programa recorre los clientes uno por uno para calcular la cuota y tarda un siglo. ¿Se puede acelerar?', porque: 'Con las tablas enteras se hacen todas las cuentas en una orden.' },
    { texto: 'Me sale un error de medidas: (100, 3) con (5, 3). ¿Qué hago con la segunda tabla?', porque: 'Hay que girarla para que los números de dentro coincidan.' }],
  origen: ['ml-01', 'ml-02', 'c1-01'],
};
export async function prueba(t) {
  await t.pulsa('Multiplicar de golpe'); await t.espera_falla();
  await t.ordena(['D', 'P', 'Q', 'R']); await t.pulsa('Multiplicar de golpe'); await t.espera_gana();
}
