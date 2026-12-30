import { coseno, barajar } from './_comun.js';
const GEN = ['cocina', 'viajes', 'crimen', 'amor'], VIAS = { gente: 'Gente parecida', ficha: 'De qué va cada libro', todos: 'Lo más vendido' };
/** 120 lectores y 60 libros. Devuelve, sobre 100 lectores, cuántas de 5 recomendaciones aciertan. */
export function simula(azar) {
  const u = azar(8), N = 120, M = 90, lib = Array.from({ length: M }, () => ({ g: Math.floor(u() * 4), fama: u() ** 2 })), gus = Array.from({ length: N }, () => [Math.floor(u() * 4), Math.floor(u() * 4)]);
  // el gusto real tiene además un «estilo» que no sale en la ficha: solo se ve en lo que compra la gente
  const est = lib.map(() => Math.floor(u() * 3)), ge = gus.map(() => Math.floor(u() * 3)), prob = (i, j) => (gus[i].includes(lib[j].g) ? .3 : .03) * (est[j] === ge[i] ? 2.6 : .25) + lib[j].fama * .22;
  const C = gus.map((_, i) => lib.map((_, j) => u() < prob(i, j) ? 1 : 0));
  const pasa = (caso, via) => { let ac = 0, n = 0; for (let i = 0; i < N; i++) { const nuevosL = caso === 'libro' ? lib.map((_, j) => j).filter(j => j % 6 === 1) : null, cand = nuevosL || lib.map((_, j) => j).filter(j => j % 2), visto = caso === 'cliente' ? [] : lib.map((_, j) => j).filter(j => j % 2 === 0 && C[i][j]);
      const v = caso === 'cliente' ? lib.map(() => 0) : lib.map((_, j) => visto.includes(j) ? 1 : 0); let nota;
      if (via === 'todos') nota = cand.map(j => caso === 'libro' ? 0 : C.reduce((s, r, k) => s + (k === i ? 0 : r[j]), 0));
      else if (via === 'ficha') { const p = [0, 0, 0, 0]; visto.forEach(j => p[lib[j].g]++); nota = cand.map(j => p[lib[j].g]); }
      else { const pares = C.map((r, k) => k === i ? 0 : coseno(v, r.map((x, j) => v[j] || visto.length && j % 2 === 0 ? x : 0)) || 0); nota = cand.map(j => caso === 'libro' ? 0 : C.reduce((s, r, k) => s + pares[k] ** 3 * r[j], 0)); }
      const o = barajar(cand.map((j, k) => [j, nota[k]]), u).sort((a, b) => b[1] - a[1]).slice(0, 5); n += 5; ac += o.filter(([j]) => C[i][j]).length; } return ac / n; };
  return Object.fromEntries(['cliente', 'libro', 'vieja'].map(c => [c, Object.fromEntries(Object.keys(VIAS).map(v => [v, pasa(c, v)]))]));
}
const CASOS = [['cliente', 'Clara acaba de entrar y no ha comprado nada'], ['libro', 'Han llegado diez libros esta mañana'], ['vieja', 'Tomás compra aquí desde hace ocho años']];
export default {
  id: 'ia-frio', titulo: 'La clienta que acaba de entrar', nivel: 3, requisitos: ['ia-gustos'],
  persona: { nombre: 'Fermín', oficio: 'librero', aspecto: { pelo: 'calvo', gafas: true, barba: true } },
  gancho: 'Recomendar a Tomás está chupado: sé lo que ha leído en ocho años. Pero hoy ha entrado Clara, que no ha comprado nada. Y tengo diez libros que aún no ha comprado nadie.',
  explicacion: [
    'Hay tres maneras de recomendar: mirar qué compra <b>gente parecida</b>, mirar <b>de qué va</b> cada libro, o enseñar <b>lo más vendido</b>.',
    'Cada una necesita algo distinto: compras de esa persona, la ficha del libro o las ventas de todos. Si le falta, recomienda a ciegas.',
  ],
  reto: { texto: 'Elige en cada caso la manera que más acierta', pista: 'Piensa qué sabes de Clara, de los libros nuevos y de Tomás. Puedes probar con un caso y luego decidir.' },
  montar(el, api) {
    const R = simula(api.azar), hechos = {}; let caso = 'cliente';
    const c = api.clasificar(el, { etiqueta: 'Qué usas en cada caso', fichas: CASOS, cajas: Object.entries(VIAS) });
    const b = api.barras(el, { datos: CASOS.map(([, t]) => [t, 0]), max: 100, formato: v => v ? `${api.num(v, 0)} de 100` : '?' });
    api.texto(el, '<small>De cada 100 libros que enseñas, cuántos se acaban llevando.</small>');
    api.boton(el, { texto: 'Recomendar', pulsa: () => { const falta = CASOS.find(([k]) => !c.reparto[k]); if (falta) return api.falla(`Falta decidir qué haces en este caso: «${falta[1]}».`);
      b.poner(CASOS.map(([k, t]) => { const v = R[k][c.reparto[k]] * 100, ok = R[k][c.reparto[k]] >= Math.max(...Object.values(R[k])) - 1e-9; c.marcar(k, ok ? 'bien' : 'mal'); return [t, v, ok ? 'bien' : 'mal']; }));
      const m = CASOS.find(([k]) => R[k][c.reparto[k]] < Math.max(...Object.values(R[k])) - 1e-9); if (!m) return api.gana(`De cada 100 libros que enseñas, a Clara le interesan ${api.num(R.cliente.todos * 100, 0)}. De los recién llegados interesan ${api.num(R.libro.ficha * 100, 0)}. Y a Tomás, ${api.num(R.vieja.gente * 100, 0)}. Cada caso pide lo suyo.`);
      const [k] = m, v = c.reparto[k], n = `Aciertas ${api.num(R[k][v] * 100, 0)} de cada 100, y se puede más. `;
      api.falla(n + (k === 'cliente' ? (v === 'gente' ? 'Clara no ha comprado nada, así que no se parece a nadie.' : 'No sabes qué temas le gustan a Clara: la ficha no ayuda.') : k === 'libro' ? (v === 'gente' ? 'Esos libros aún no los ha comprado nadie, ni parecido ni no.' : 'Unos libros recién llegados no pueden estar entre los más vendidos.') : v === 'ficha' ? 'Aciertas el tema, pero te pierdes lo que no pone en la ficha: el estilo que le gusta a Tomás.' : 'A Tomás lo conoces desde hace ocho años y le enseñas lo mismo que a todo el mundo.')); } });
  },
  nombre: { es: 'Arranque en frío', en: 'cold start; content-based filtering', texto: 'Cuando alguien o algo es nuevo no hay historial. Recomendar por gente es <b>filtrado colaborativo</b>; por la ficha, <b>filtrado por contenido</b>.' },
  mas: 'Los grandes mezclan las dos cosas: una red convierte a la persona (edad, país, lo que ha visto) en una lista de números y otra hace lo mismo con el producto. Si las dos listas apuntan al mismo sitio, se recomienda. Se llama <b>dos torres</b>. También por eso, al abrir una cuenta nueva, te preguntan tres cosas que te gusten: es la manera de salir del frío.',
  resumen: 'Sin historial no hay parecidos: tira de la ficha o de lo más vendido.',
  llamadas: [{ texto: 'Mi tienda recomienda de maravilla a los de siempre. A los que se registran hoy les enseña cosas al azar.', porque: 'No tienen historial. Hay que empezar con lo más vendido o preguntarles algo.' }, { texto: 'Subimos canciones de grupos nuevos cada semana y el recomendador no se las pone a nadie. Como nadie las oye, siguen sin salir.', porque: 'Nadie las ha escuchado todavía. Hay que recomendarlas por cómo suenan, por su ficha.' }],
  origen: ['ml-07', 'ml-08'],
};
export async function prueba(t) {
  await t.pulsa('Recomendar'); await t.espera_falla(); await t.clasifica({ cliente: 'gente', libro: 'gente', vieja: 'gente' }); await t.pulsa('Recomendar'); await t.espera_falla();
  await t.clasifica({ cliente: 'todos', libro: 'ficha' }); await t.pulsa('Recomendar'); await t.espera_gana();
}
