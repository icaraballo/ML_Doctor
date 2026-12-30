// Red mínima: agua -> [A] -> n1 -> [C] -> salida;  agua -> [B] -> n2 -> [D] -> salida
const x = 2, meta = 10, INI = { A: 1, B: .5, C: .25, D: 3 }, NOM = { A: 'Llave A', B: 'Llave B', C: 'Llave C', D: 'Llave D' };
const sale = w => w.A * x * w.C + w.B * x * w.D, coste = w => (sale(w) - meta) ** 2 / 2;
const culpas = w => { const e = sale(w) - meta; return { C: e * w.A * x, D: e * w.B * x, A: e * w.C * x, B: e * w.D * x }; };
export default {
  id: 'ia-atras', titulo: '¿De quién es la culpa?', nivel: 2, requisitos: ['ia-neurona'],
  persona: { nombre: 'Remedios', oficio: 'encargada de una fuente', aspecto: { pelo: 'moño', gafas: true } },
  gancho: 'La fuente tiene cuatro llaves en dos tuberías. Al final tienen que salir 10 litros y salen 3 y medio. ¿Qué llave toco primero, y cuál da casi igual?',
  explicacion: [
    'El agua entra por la izquierda y pasa por dos llaves en cada camino. Cada llave multiplica lo que le llega.',
    'Para saber cuánta culpa tiene una llave, <b>gírala un poquito</b> y mira cuánto cambia el fallo. Si cambia mucho, tiene mucha culpa.',
  ],
  reto: { texto: 'Ordena las cuatro llaves, de la que más culpa tiene a la que menos', pista: 'Gira las cuatro y compara cuánto baja el fallo con cada una. La que más lo baja va arriba.' },
  montar(el, api) {
    const g = api.grafico(el, { x: [0, 10], y: [0, 6], alto: 230, titulo: 'Las dos tuberías' }), med = {}; let gira = null;
    const pinta = () => { const w = { ...INI }; if (gira) w[gira] += .01; g.limpiar();
      const N = [[1, 3], [5, 5], [5, 1], [9, 3]], T = [['A', 0, 1], ['B', 0, 2], ['C', 1, 3], ['D', 2, 3]];
      T.forEach(([k, a, b]) => { g.linea([N[a], N[b]], { c: gira === k ? 'acento' : 'suave', ancho: 2 + w[k] * 2 }); const mx = (N[a][0] + N[b][0]) / 2, my = (N[a][1] + N[b][1]) / 2; g.puntos([[mx, my]], { c: gira === k ? 'acento' : 'b', r: 12, toca: () => prueba1(k) }); g.texto(mx, my + (my > 3 ? .75 : -1.1), `${k} × ${api.num(w[k], 2)}`, { ancla: 'centro' }); });
      g.puntos(N, { c: 'tinta', r: 7 }); g.texto(1, 3.6, `${x} l`, { ancla: 'centro' }); g.texto(9, 3.6, `${api.num(sale(w), 2)} l`, { ancla: 'centro' }); };
    const filas = () => Object.keys(INI).map(k => [NOM[k], med[k] === undefined ? '?' : api.num(med[k], 2)]);
    const prueba1 = k => { gira = k; const w = { ...INI }; w[k] += .01; med[k] = (coste(w) - coste(INI)) / .01; pinta(); t.poner({ filas: filas() });
      api.decir(`Con la llave ${k} un pelo más abierta, el fallo pasa de ${api.num(coste(INI), 3)} a ${api.num(coste(w), 3)}.`); };
    pinta();
    api.opciones(el, { etiqueta: 'Girar un pelo la llave', opciones: Object.keys(INI).map(k => [k, k]), cambia: prueba1 });
    const t = api.tabla(el, { columnas: ['Llave', 'Cambio del fallo por cada unidad que la abres'], filas: filas() });
    const o = api.ordenar(el, { etiqueta: 'La que más culpa tiene, arriba', elementos: ['A', 'B', 'C', 'D'].map(k => [k, NOM[k]]) });
    api.boton(el, { texto: 'Así van las culpas', pulsa: () => {
      const c = culpas(INI), bien = Object.keys(c).sort((a, b) => Math.abs(c[b]) - Math.abs(c[a]));
      if (Object.keys(med).length < 4) return api.falla(`Te has saltado ${4 - Object.keys(med).length} ${Object.keys(med).length === 3 ? 'llave' : 'llaves'}. Sin girarlas todas, estás adivinando.`);
      if (o.orden.join() !== bien.join()) { const i = o.orden.findIndex((k, j) => k !== bien[j]); return api.falla(`En el puesto ${i + 1} has puesto la ${o.orden[i]}, que mueve el fallo ${api.num(Math.abs(c[o.orden[i]]), 2)}. Hay otra que lo mueve ${api.num(Math.abs(c[bien[i]]), 2)}.`); }
      const w = { ...INI }; for (let i = 0; i < 6; i++) { const q = culpas(w); for (const k in w) w[k] -= .03 * q[k]; }
      api.gana(`Repartiendo el arreglo según la culpa, en 6 retoques la fuente echa ${api.num(sale(w), 2)} litros. Y hay un atajo: con una sola pasada de la salida hacia atrás salen las cuatro culpas de golpe (${bien.map(k => `${k}: ${api.num(c[k], 2)}`).join(', ')}), sin girar nada.`);
    } });
  },
  nombre: { es: 'Propagación hacia atrás', en: 'backpropagation', texto: 'El agua va hacia delante y sale una predicción. Luego la culpa viaja <b>hacia atrás</b>, de la salida a la entrada, y cada peso sabe cuánto corregirse.' },
  formula: 'w<sup>[l]</sup> = w<sup>[l]</sup> − α · dw<sup>[l]</sup>',
  mas: 'Girar un pelo y medir también tiene nombre: <b>comprobación del gradiente</b> (gradient checking). Es lentísimo, porque pide una prueba por peso, pero sirve para confirmar que la cuenta hacia atrás está bien programada. Las llaves son los <b>parámetros</b>; cuántas llaves hay y cuánto giras cada vez son <b>hiperparámetros</b>.',
  resumen: 'La culpa viaja hacia atrás y le dice a cada peso cuánto debe corregirse.',
  llamadas: [{ texto: 'Mi red tiene un millón de pesos y falla. No voy a probar uno por uno a ver cuál lo estropea, ¿no?', porque: 'Una sola pasada hacia atrás reparte la culpa entre todos los pesos a la vez.' }],
  origen: ['c1-02', 'c1-04'],
};
export async function prueba(t) {
  await t.pulsa('Así van'); await t.espera_falla();
  for (const k of 'ABCD') await t.elige('Girar un pelo', k);
  await t.ordena(['B', 'C', 'D', 'A']); await t.pulsa('Así van'); await t.espera_gana();
}
