import { crearRed } from './_comun.js';
const NP = 7e9, LIBRE = 4;
/** Datos de una media luna y una red pequeña ya entrenada. Una neurona de cada capa tiene pesos muy grandes, como pasa en los modelos de verdad. */
export function prepara(azar) { const u = azar(3), X = [], y = []; for (let i = 0; i < 500; i++) { const a = 2 * u() - 1, b = 2 * u() - 1; X.push([a, b]); y.push(Math.sin(4 * a) * .55 > b ? 1 : 0); } const r = crearRed({ capas: [2, 24, 16, 1], azar: azar(8), alfa: .02 }); for (let i = 0; i < 220; i++) r.paso(X.slice(0, 250), y.slice(0, 250));
  const k = 9; [[0, 3], [1, 5]].forEach(([l, j]) => { r.W[l][j].forEach((v, q) => { r.W[l][j][q] = v * k; }); r.W[l + 1].forEach(f => { f[j] /= k; }); }); return { r, X: X.slice(250), y: y.slice(250), W: r.copiar() }; }
/** Redondea cada peso a 2^bits escalones. modo «todo»: una regla para toda la capa; «fila»: una regla por neurona. */
export function redondea(W, bits, modo) { const q = 2 ** (bits - 1) - 1 || 1, tam = f => Math.max(...[...f].slice(0, -1).map(Math.abs)), una = (f, m) => f.map((v, i) => i === f.length - 1 ? v : Math.round(v / m * q) * m / q); return W.map(c => { const m = Math.max(...c.map(tam)); return c.map(f => una(f, modo === 'todo' ? m : tam(f))); }); }
export const gigas = bits => NP * bits / 8 / 1e9;
export default {
  id: 'ia-adelgazar', titulo: 'Meterlo en el portátil', nivel: 4, requisitos: ['ia-profunda', 'ia-fabrica'],
  persona: { nombre: 'Lucas', oficio: 'médico rural', aspecto: { pelo: 'corto', barba: true } },
  gancho: 'En el consultorio no hay cobertura. Quiero el asistente dentro de mi portátil, que tiene 4 gigas libres. El modelo ocupa 28. ¿Se puede apretar como una maleta?',
  explicacion: [
    'Un modelo son 7.000 millones de números, cada uno con 32 <b>bits</b>, o sea, con muchísimos decimales. Con menos bits por número ocupa menos, pero hay que <b>redondear</b>.',
    'Se redondea con una regla. Si hay un número gigante, la regla se estira y los pequeños caen todos en el cero. Se arregla con <b>una regla para cada fila</b> de números.',
  ],
  reto: { texto: 'Que quepa en 4 gigas y no pierda más de 2 puntos de aciertos', pista: 'Haz la cuenta: 7.000 millones por los bits, entre 8. Y si se estropea, no le eches la culpa solo a los bits.' },
  montar(el, api) {
    const { r, X, y, W } = prepara(api.azar), ac = P => { r.poner(P); return 100 - r.fallo(X, y); }, base = ac(W); let bits = 32, modo = 'todo'; const fila = W[1].flatMap(f => [...f]).filter(v => Math.abs(v) < 2.5);
    const g = api.grafico(el, { x: [-2.5, 2.5], y: [-2.5, 2.5], ejeX: 'número original', ejeY: 'número redondeado', alto: 230 }), cf = api.cifras(el, [{ id: 'g', etiqueta: 'Ocupa' }, { id: 'a', etiqueta: 'Acierta' }, { id: 'z', etiqueta: 'Se han quedado en cero' }]);
    const Q = () => bits === 32 ? W : redondea(W, bits, modo); const ver = () => { const P = Q(), a = W[1].flatMap(f => [...f]), b = P[1].flatMap(f => [...f]); g.limpiar(); g.linea([[-2.5, -2.5], [2.5, 2.5]], { c: 'suave', discontinua: true }); g.puntos(a.map((v, i) => [v, b[i]]).filter(p => Math.abs(p[0]) < 2.5 && Math.abs(p[1]) < 2.5), { c: 'a', r: 3 }); cf.poner('g', `${api.num(gigas(bits), 1)} GB`, gigas(bits) <= LIBRE ? 'bien' : 'mal'); cf.poner('a', '?'); cf.poner('z', api.pct(b.filter(v => v === 0).length / b.length)); };
    api.deslizador(el, { etiqueta: 'Bits por número', min: 2, max: 32, paso: 1, valor: 32, cambia: v => { bits = v; ver(); } });
    api.opciones(el, { etiqueta: 'La regla para redondear', opciones: [['todo', 'Una para todos'], ['fila', 'Una por fila']], valor: modo, cambia: v => { modo = v; ver(); } }); ver();
    api.texto(el, '<small>Se redondea de verdad una red pequeña. Los gigas son los que ocuparía el modelo grande.</small>');
    api.boton(el, { texto: 'Probarlo en el consultorio', pulsa: () => { const a = ac(Q()), d = base - a, cabe = gigas(bits) <= LIBRE; cf.poner('a', `${api.num(a, 0)} %`, d <= 2 ? 'bien' : 'mal');
      if (cabe && d <= 2) return api.gana(`Ocupa ${api.num(gigas(bits), 1)} GB y acierta el ${api.num(a, 0)} %. Entero acertaba el ${api.num(base, 0)} %. Ocho veces más pequeño y casi igual de listo.`);
      api.falla(!cabe ? `Ocupa ${api.num(gigas(bits), 1)} GB y solo hay ${LIBRE}. ${d <= 2 ? 'Y le sobran decimales: con menos acertaría lo mismo.' : ''}` : `Cabe, pero pasa del ${api.num(base, 0)} % al ${api.num(a, 0)} %. ${modo === 'todo' ? 'Hay unos pocos números enormes que estiran la regla, y los demás se han quedado sin sitio.' : 'Tan pocos escalones ya no distinguen un número de otro.'}`); } });
  },
  nombre: { es: 'Cuantización', en: 'quantization (int8, int4)', texto: 'Guardar los pesos con menos bits. Hay otras dietas: enseñar a un modelo pequeño a imitar a uno grande (<b>destilación</b>) o quitar conexiones que casi no pesan (<b>poda</b>).' },
  formula: 'memoria = parámetros × bits / 8',
  mas: 'Hoy muchos modelos ya se reparten con 16 bits por número, la mitad que aquí. Si además quieres que aprenda tu estilo, no hace falta tocar los 7.000 millones de números. <b>LoRA</b> los deja quietos y añade a cada tabla grande dos tablas estrechas. Para una de 4.096 × 4.096 son 16,8 millones de números; con LoRA de rango 8, unos 65.000. Otra idea de los modelos grandes es la <b>mezcla de expertos</b> (MoE): tienen muchas partes y en cada palabra solo trabajan unas pocas.',
  resumen: 'Menos decimales, menos gigas. Con una regla por fila apenas se nota.',
  llamadas: [{ texto: 'El modelo funciona de lujo en el servidor. En el móvil de los repartidores ni se abre: no hay memoria.', porque: 'Con 4 bits por número en lugar de 32 ocupa ocho veces menos y acierta casi igual.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://huggingface.co/docs/peft/main/conceptual_guides/lora'],
};
export async function prueba(t) {
  await t.pulsa('Probarlo'); await t.espera_falla(); await t.desliza('Bits', 4); await t.pulsa('Probarlo'); await t.espera_falla(); await t.elige('La regla', 'fila'); await t.pulsa('Probarlo'); await t.espera_gana();
}
