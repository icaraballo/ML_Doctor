import { softmax, punto, largo } from './_comun.js';
const PZ = [['trocear', 'Partir el texto en trocitos'], ['vectores', 'Darle a cada trocito su sitio en el mapa'], ['posicion', 'Apuntar en qué puesto de la frase va'], ['atencion', 'Que cada uno pregunte a los demás'], ['red', 'Pensar cada uno por su cuenta (red neuronal)'], ['softmax', 'Repartir probabilidades para lo siguiente']], BIEN = PZ.map(p => p[0]);
const d = 8;
/** Una atención de verdad, pequeña, con pesos al azar. Devuelve lo que sale para cada palabra. */
export function pasa(azar, frase, { pos, mascara }) { const u = azar(21), D = {}, vec = () => Array.from({ length: d }, () => u.normal()); ['perro', 'muerde', 'hombre', 'gato'].forEach(w => { D[w] = vec(); }); const Q = [0, 0, 0].map(() => Array.from({ length: d }, vec));
  const X = frase.map((w, i) => D[w].map((v, k) => v + (pos ? (k % 2 ? Math.cos : Math.sin)((i + 1) / 10 ** (k >> 1)) : 0))), m = (M, x) => M.map(f => punto(f, x) / d);
  return X.map((x, i) => { const q = m(Q[0], x), s = softmax(X.map((y, j) => mascara && j > i ? -1e9 : punto(q, m(Q[1], y)) / Math.sqrt(d))); return x.map((v, k) => v + s.reduce((a, p, j) => a + p * m(Q[2], X[j])[k], 0)); }); }
const dist = (a, b) => largo(a.map((v, i) => v - b[i]));
export const pruebas = (azar, c) => { const A = pasa(azar, ['perro', 'muerde', 'hombre'], c), B = pasa(azar, ['hombre', 'muerde', 'perro'], c), C = pasa(azar, ['perro', 'muerde', 'gato'], c); return { orden: dist(A[1], B[1]), chivato: dist(A[1], C[1]) }; };
export default {
  id: 'ia-transformer', titulo: 'Perro muerde a hombre', nivel: 5, requisitos: ['ia-atencion', 'ia-profunda'],
  persona: { nombre: 'Blas', oficio: 'redactor de sucesos', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'Me han montado una máquina de escribir titulares. Para ella «perro muerde hombre» y «hombre muerde perro» son la misma noticia. Y en las pruebas acierta siempre la palabra que viene. Sospechoso.',
  explicacion: [
    'Las palabras entran <b>todas a la vez</b>. Eso la hace rápida, pero si nadie apunta en qué puesto va cada una, el orden se pierde.',
    'Y si aprende a adivinar la palabra siguiente, no puede tenerla delante. Hay que <b>tapar</b> lo que viene después, o hará trampa.',
  ],
  reto: { texto: 'Pon las piezas en orden y arregla los dos fallos', pista: 'De texto a trocitos, de trocitos a números. El puesto se apunta antes de que hablen entre ellos.' },
  montar(el, api) {
    const c = { pos: false, mascara: false }, o = api.ordenar(el, { etiqueta: 'La cadena de montaje, de arriba abajo', elementos: ['atencion', 'trocear', 'softmax', 'vectores', 'red', 'posicion'].map(k => PZ.find(p => p[0] === k)) });
    const cf = api.cifras(el, [{ id: 'o', etiqueta: 'Distingue quién muerde a quién' }, { id: 'c', etiqueta: 'Mira la palabra siguiente' }]);
    const ver = () => { const r = pruebas(api.azar, c); cf.poner('o', r.orden > 1e-6 ? `Sí (${api.num(r.orden, 2)})` : 'No (0,00)', r.orden > 1e-6 ? 'bien' : 'mal'); cf.poner('c', r.chivato > 1e-6 ? `Sí (${api.num(r.chivato, 2)})` : 'No (0,00)', r.chivato > 1e-6 ? 'mal' : 'bien'); return r; };
    api.interruptor(el, { etiqueta: 'Sumar a cada palabra una señal con su puesto', cambia: v => { c.pos = v; ver(); } }); api.interruptor(el, { etiqueta: 'Tapar lo que viene después', cambia: v => { c.mascara = v; ver(); } }); ver();
    api.texto(el, '<small>Cada número es cuánto cambia lo que la máquina entiende de «muerde». Primero, al dar la vuelta a la frase. Después, al cambiar la palabra que viene detrás.</small>');
    api.boton(el, { texto: 'Escribir titulares', pulsa: () => { const r = ver(), i = o.orden.findIndex((k, j) => k !== BIEN[j]);
      if (i >= 0) return api.falla(`En el puesto ${i + 1} has puesto «${PZ.find(p => p[0] === o.orden[i])[1].toLowerCase()}». ${{ 0: 'Lo primero que llega es texto sin partir.', 1: 'Con trocitos de texto no se pueden hacer cuentas: antes hay que pasarlos a números.', 2: 'Si no apuntas el puesto antes de que hablen entre ellos, ya no sirve.', 3: 'Antes de pensar por su cuenta, cada palabra tiene que enterarse de lo que dicen las demás.' }[i] || 'Lo último es decidir qué palabra viene.'}`);
      if (r.orden < 1e-6) return api.falla('La cadena está bien, pero al darle la vuelta a la frase no cambia nada: 0,00. Sigue sin saber quién muerde a quién.');
      if (r.chivato > 1e-6) return api.falla(`Distingue el orden, pero si cambio la palabra siguiente, cambia lo que piensa de la anterior (${api.num(r.chivato, 2)}). Está copiando la respuesta.`);
      api.gana(`Ya distingue quién muerde a quién (${api.num(r.orden, 2)}) y no mira la respuesta (0,00). Esa cadena, con el paso de preguntar y pensar repetido decenas de veces, es un Transformer.`); } });
  },
  nombre: { es: 'Transformer', en: 'Transformer: positional encoding, causal mask', texto: 'La señal del puesto es la <b>codificación de posición</b>. Tapar lo que viene es la <b>máscara causal</b>. Con máscara escribe (como <b>GPT</b>); sin ella entiende textos enteros (como <b>BERT</b>).' },
  formula: 'PE(puesto, 2i) = sen(puesto / 10000<sup>2i/d</sup>)',
  mas: 'Entre pieza y pieza hay siempre un atajo y una normalización («Add & Norm»), como en las redes muy profundas. El original tenía dos mitades: una lee la frase de origen y otra escribe la traducción mirando a la primera. Hoy el puesto se suele apuntar girando los vectores (<b>RoPE</b>), y para no repetir cuentas con cada palabra se guarda lo ya calculado (<b>caché KV</b>). Un <b>Vision Transformer</b> hace lo mismo con fotos: las corta en cuadraditos y los trata como palabras.',
  resumen: 'Todas las palabras a la vez, con su puesto apuntado y lo que viene, tapado.',
  llamadas: [{ texto: 'Entreno un modelo para que escriba y en las pruebas acierta el 100 %. Cuando le dejo escribir solo, no pone más que tonterías.', porque: 'En las pruebas veía la palabra siguiente. Falta la máscara que la tapa.' }],
  origen: ['c5-03', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Escribir'); await t.espera_falla(); await t.ordena(['trocear', 'vectores', 'posicion', 'atencion', 'red', 'softmax']); await t.cambia('Sumar a cada'); await t.pulsa('Escribir'); await t.espera_falla();
  await t.cambia('Tapar'); await t.pulsa('Escribir'); await t.espera_gana();
}
