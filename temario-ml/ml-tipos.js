import { arbitro } from './_comun.js';
const F = [
  ['piso', '¿Por cuánto se venderá este piso?', 'numero', 'Un precio es una cantidad.'],
  ['spam', '¿Este correo es basura o no?', 'etiqueta', 'Solo hay dos respuestas posibles.'],
  ['publico', 'Tengo 5.000 clientes y quiero ver qué tipos hay', 'grupos', 'Nadie ha dicho de antemano qué tipos existen.'],
  ['barras', '¿Cuántas barras vendo mañana?', 'numero', 'Sale una cantidad: 80, 81, 82…'],
  ['fruta', '¿Esta fruta es pera, manzana o limón?', 'etiqueta', 'Son tres opciones cerradas, y ya tienes fotos con su nombre.'],
  ['raro', 'Juntar canciones que se parezcan, sin género puesto', 'grupos', 'No hay respuesta correcta apuntada.'],
  ['nota', '¿Qué estrellas pondrá: buena, regular o mala?', 'etiqueta', 'Buena, regular y mala son etiquetas, aunque tengan un orden.'],
];
const N = { numero: 'Un número', etiqueta: 'Una etiqueta', grupos: 'Grupos sin respuesta' };
export default {
  id: 'ml-tipos', titulo: 'Siete recados sin mirar', nivel: 1, requisitos: [],
  persona: { nombre: 'Rosa', oficio: 'recepcionista', aspecto: { pelo: 'moño', gafas: true } },
  gancho: 'Han llamado siete personas mientras no estabas. Todas quieren «inteligencia artificial», pero cada una pide una cosa distinta. ¿Me ayudas a ponerlas en su bandeja?',
  explicacion: ['Fíjate en lo que quieren recibir. Puede ser <b>una cantidad</b>, <b>una opción de una lista</b>, o <b>descubrir grupos</b> que nadie ha puesto antes.'],
  reto: { texto: 'Deja los siete recados en su bandeja', pista: '¿Tendrías ejemplos antiguos con la respuesta apuntada? Si no, va a la bandeja de los grupos.' },
  montar(el, api) {
    const a = arbitro(api);
    const c = api.clasificar(el, { fichas: F.map(f => [f[0], f[1]]), cajas: Object.entries(N), cambia: () => {} });
    api.boton(el, { texto: 'Repartir los recados', pulsa: () => {
      const r = c.reparto, sin = F.filter(f => !r[f[0]]);
      if (sin.length) return api.decir(`Te ${sin.length === 1 ? 'queda 1 recado' : `quedan ${sin.length} recados`} sin bandeja.`);
      const mal = F.filter(f => r[f[0]] !== f[2]);
      F.forEach(f => c.marcar(f[0], r[f[0]] === f[2] ? 'bien' : 'mal'));
      if (!mal.length) return a.gana('Los siete en su sitio. Ya sabes qué clase de modelo pide cada uno antes de tocar un dato.');
      a.falla(`${mal.length} en la bandeja que no es. «${mal[0][1]}» va en «${N[mal[0][2]]}». ${mal[0][3]}`);
    } });
  },
  nombre: { es: 'Supervisado y no supervisado', en: 'supervised and unsupervised learning', texto: 'Predecir un número se llama regresión. Elegir una etiqueta, clasificación. Las dos aprenden de ejemplos con respuesta. Buscar grupos sin respuesta es aprendizaje no supervisado.' },
  mas: 'Hay una tercera familia, el aprendizaje por refuerzo: no le das respuestas, sino premios cuando lo hace bien.',
  resumen: 'Antes de elegir modelo, mira qué te piden: un número, una etiqueta o grupos.',
  llamadas: [{ texto: 'Quiero que una IA me ayude con mis socios, pero no sé ni qué tipo de modelo pedir. ¿Por dónde empiezo?', porque: 'Lo primero es saber si buscas un número, una etiqueta o grupos.' }],
  origen: ['ml-01', 'ml-06'],
};
export async function prueba(t) {
  const bien = Object.fromEntries(F.map(f => [f[0], f[2]]));
  await t.clasifica({ ...bien, nota: 'numero' }); await t.pulsa('Repartir los recados'); await t.espera_falla();
  await t.clasifica(bien); await t.pulsa('Repartir los recados'); await t.espera_gana();
}
