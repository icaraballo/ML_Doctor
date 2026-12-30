import { arbitro } from './_comun.js';
const F = [[85, 3, 12], [60, 2, 40], [120, 4, 5], [45, 1, 33]];
const CAPAS = [3, 4, 2, 1], NEU = CAPAS.flatMap((n, c) => Array.from({ length: n }, (_, i) => ({ c, i: i + 1, x: c, y: 2.5 - (i - (n - 1) / 2) })));
const P = [['c', 3, 2], ['c', 1, 3], ['n', 1, 3], ['c', 2, 1], ['n', 2, 1], ['n', 1, 2]];
const nom = ([t, a, b]) => t === 'c' ? `x<sub>${b}</sub><sup>(${a})</sup>` : `a<sub>${b}</sub><sup>[${a}]</sup>`;
export default {
  id: 'ml-indices', titulo: 'La nota del que se fue', nivel: 1, requisitos: ['ml-tipos'],
  persona: { nombre: 'Irene', oficio: 'encargada de almacén', aspecto: { pelo: 'largo', gorro: 'casco' } },
  gancho: 'El informático se marchó y dejó una nota: «revisa x₂⁽³⁾ y a₃⁽¹⁾…». Parece una fórmula de cohetes. Solo quiero saber qué casillas tengo que mirar.',
  explicacion: [
    'Son <b>direcciones</b>, como fila y columna. En la tabla, x<sub>2</sub><sup>(3)</sup> es la columna 2 del ejemplo 3: arriba, entre <b>paréntesis</b>, qué ejemplo.',
    'En una red, a<sub>3</sub><sup>[1]</sup> es la neurona 3 de la capa 1: arriba, entre <b>corchetes</b>, qué capa. La entrada es la capa 0.',
  ],
  reto: { texto: 'Encuentra las seis direcciones de la nota con dos despistes como mucho', pista: 'Lee primero el de arriba (qué fila o qué capa) y después el de abajo.' },
  montar(el, api) {
    const a = arbitro(api); let q = 0, mal = 0; const hechas = {};
    const pide = api.texto(el, '');
    const di = () => pide.poner(q < P.length ? `Busca <b>${nom(P[q])}</b> · ${q} de 6 · despistes: ${mal}` : `Las seis · despistes: ${mal}`);
    const mira = o => {
      if (q >= P.length) return;
      const b = P[q];
      if (o.join() === b.join()) {
        hechas[o.join()] = 1; q++; di(); pinta(); tabla.pintar();
        if (q < P.length) return api.decir(o[0] === 'c' ? `Eso es: ejemplo ${o[1]}, columna ${o[2]}.` : `Eso es: capa ${o[1]}, neurona ${o[2]}.`, 'bien');
        if (mal <= 2) return a.gana(`Las seis, con ${mal} ${mal === 1 ? 'despiste' : 'despistes'}. La nota ya no da miedo.`);
        q = 0; const m = mal; mal = 0; Object.keys(hechas).forEach(k => delete hechas[k]); di(); pinta(); tabla.pintar();
        return a.falla(`Las has encontrado, pero con ${m} despistes, y cada casilla equivocada es un palé movido para nada. Otra vez, con calma.`);
      }
      mal++; di();
      api.decir(`Has tocado ${nom(o)}. ${o[0] !== b[0] ? (b[0] === 'c' ? 'El paréntesis habla de ejemplos: mira en la tabla.' : 'El corchete habla de capas: mira en la red.') : o[1] === b[2] && o[2] === b[1] ? `Los has cruzado: arriba va ${b[0] === 'c' ? 'el ejemplo' : 'la capa'}.` : 'Primero el de arriba, luego el de abajo.'}`, 'mal');
    };
    const tabla = api.tabla(el, { columnas: ['Ejemplo', '1: metros', '2: habitac.', '3: años'], filas: F.map((f, i) => [`piso ${i + 1}`, ...f]), toca: (f, c) => { if (c > 0) mira(['c', f + 1, c]); }, marca: (f, c) => c > 0 && hechas[['c', f + 1, c].join()] ? 'bien' : '' });
    const g = api.grafico(el, { x: [-.4, 3.4], y: [.3, 4.7], ejeX: 'capas 0, 1, 2 y 3', ejeY: 'la neurona 1 es la de arriba', alto: 230 });
    const pinta = () => {
      g.limpiar();
      NEU.forEach(n => NEU.filter(m => m.c === n.c + 1).forEach(m => g.linea([[n.x, n.y], [m.x, m.y]], { c: 'suave', ancho: 1 })));
      g.puntos(NEU.map(n => [n.x, n.y, hechas[['n', n.c, n.i].join()] ? 'bien' : 'acento']), { r: 13, toca: i => mira(['n', NEU[i].c, NEU[i].i]) });
    };
    di(); pinta();
  },
  nombre: { es: 'Superíndices y subíndices', en: 'superscripts and subscripts', texto: 'Paréntesis arriba: qué ejemplo. Corchete arriba: qué capa. Abajo: qué columna o qué neurona. No son potencias.' },
  formula: 'x<sub>columna</sub><sup>(ejemplo)</sup> &nbsp;·&nbsp; a<sub>neurona</sub><sup>[capa]</sup>',
  mas: 'Hay un tercero: X<sup>{4}</sup>, con <b>llaves</b>, es el mini-lote número 4. Y como la capa 0 es la entrada, x y a<sup>[0]</sup> son lo mismo.',
  resumen: '(Paréntesis) = qué ejemplo. [Corchete] = qué capa. Abajo = qué columna o neurona.',
  llamadas: [{ texto: 'En el manual pone w con un dos entre corchetes arriba. ¿Eso es «al cuadrado»?', porque: 'El corchete avisa de que es el número de capa, no una potencia.' }],
  origen: ['ml-01', 'ml-02', 'c1-01'],
};
export async function prueba(t) {
  const pts = P.map(p => p[0] === 'c' ? () => t.toca_celda(p[1] - 1, p[2]) : () => t.toca_punto(NEU.findIndex(n => n.c === p[1] && n.i === p[2])));
  for (const c of [1, 2, 3]) await t.toca_celda(0, c);
  for (const p of pts) await p();
  await t.espera_falla();
  for (const p of pts) await p();
  await t.espera_gana();
}
