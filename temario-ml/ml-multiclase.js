import { arbitro, sigmoide } from './_comun.js';
const G = [['Acción', 'a'], ['Comedia', 'e'], ['Drama', 'b'], ['Terror', 'c']];
const soft = z => { const m = Math.max(...z), e = z.map(v => Math.exp(v - m)), s = e.reduce((x, y) => x + y, 0); return e.map(v => v / s); };
export default {
  id: 'ml-multiclase', titulo: 'La peli que era dos cosas', nivel: 3, requisitos: ['ml-logistica'],
  persona: { nombre: 'Marcos', oficio: 'dueño de un cine de barrio', aspecto: { pelo: 'rizado', gafas: true } },
  gancho: 'Mi programa pone la etiqueta a cada peli. Con «Policías de carnaval», que es de acción y de risa, se hace un lío: si sube la acción, baja la comedia. Y es las dos.',
  explicacion: [
    'El programa saca un número suelto por género. Luego los convierte en porcentajes, y ahí hay dos maneras.',
    '<b>Repartir un único 100 %</b>: si una sube, las demás bajan. <b>Preguntar por separado</b>: ¿es de acción, sí o no?, ¿es comedia, sí o no?',
  ],
  reto: { texto: 'Deja acción y comedia por encima del 80 %, y drama y terror por debajo del 20 %', pista: 'Dos géneros con más de un 80 % suman más de 100. ¿Puede pasar eso si se reparte un único 100 %?' },
  montar(el, api) {
    const a = arbitro(api), z = [1.5, .5, 0, 0]; let modo = 'soft';
    const p = () => modo === 'soft' ? soft(z) : z.map(sigmoide);
    api.opciones(el, { etiqueta: 'De números a porcentajes', opciones: [['soft', 'Repartir un 100 %'], ['sig', 'Preguntar por separado']], valor: modo, cambia: v => { modo = v; pinta(); } });
    const b = api.barras(el, { datos: [], max: 1, formato: v => api.pct(v) }), cif = api.cifras(el, [{ id: 's', etiqueta: 'suma de los cuatro', valor: '' }]);
    const pinta = () => { const q = p(); b.poner(G.map((g, i) => [g[0], q[i], g[1]])); cif.poner('s', api.pct(q.reduce((x, y) => x + y, 0))); };
    G.forEach((g, i) => api.deslizador(el, { etiqueta: `Número de ${g[0].toLowerCase()}`, min: -4, max: 4, paso: .5, valor: z[i], cambia: v => { z[i] = v; pinta(); } }));
    pinta();
    api.boton(el, { texto: 'Poner las etiquetas', pulsa: () => {
      const q = p();
      if (q[0] > .8 && q[1] > .8 && q[2] < .2 && q[3] < .2) return a.gana(`Acción ${api.pct(q[0])} y comedia ${api.pct(q[1])}. Entre las cuatro suman ${api.pct(q.reduce((x, y) => x + y, 0))}, y está bien: cada una es una pregunta aparte.`);
      if (modo === 'soft') return a.falla(`Acción ${api.pct(q[0])} y comedia ${api.pct(q[1])}. Como reparte un único 100 %, lo más que pueden tener las dos a la vez es un 50 % cada una.`);
      const i = q.findIndex((v, k) => k < 2 ? v <= .8 : v >= .2); a.falla(`${G[i][0]} está en ${api.pct(q[i])} y tiene que ${i < 2 ? 'pasar del 80 %' : 'bajar del 20 %'}. Un 0 en su número significa «ni idea»: 50 %.`);
    } });
  },
  nombre: { es: 'Softmax y multietiqueta', en: 'softmax, multi-label', texto: 'Repartir un 100 % entre opciones que se excluyen es softmax. Si puede haber varias etiquetas a la vez, se usa una sigmoide por etiqueta.' },
  formula: 'softmax: a<sub>i</sub> = e<sup>z<sub>i</sub></sup> / Σ e<sup>z<sub>j</sub></sup>',
  mas: 'Un dígito escrito a mano es un 3 o un 8, pero no los dos: softmax. En una foto puede haber coche y semáforo: sigmoides. El coste de softmax es la entropía cruzada categórica: solo mira qué porcentaje le diste a la opción correcta.',
  resumen: 'Una sola opción posible: softmax. Varias a la vez: una sigmoide por etiqueta.',
  llamadas: [{ texto: 'Mis platos pueden ser veganos, picantes y sin gluten a la vez, pero el programa solo me marca uno fuerte. ¿Por qué?', porque: 'Está repartiendo un único 100 % entre etiquetas que no se excluyen.' }],
  origen: ['ml-03'],
};
export async function prueba(t) {
  await t.desliza('Número de comedia', 4); await t.pulsa('Poner las etiquetas'); await t.espera_falla();
  await t.elige('De números a porcentajes', 'sig');
  for (const [g, v] of [['acción', 2.5], ['comedia', 3], ['drama', -2], ['terror', -3]]) await t.desliza(`Número de ${g}`, v);
  await t.pulsa('Poner las etiquetas'); await t.espera_gana();
}
