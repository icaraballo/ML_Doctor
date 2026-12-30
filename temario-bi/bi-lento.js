import { suma } from './_comun.js';
// [nombre, cuántos, segundos de consulta DAX, segundos de dibujo de cada uno]. Tiempos inventados para el juego; el total se calcula.
const B = { mapa: ['Mapa con 30.000 puntos', 1, .9, 3.8], tabla: ['Tabla de 5.000 filas', 1, .4, .9], margen: ['Margen por mes', 1, 3.1, .2], tarj: ['Tarjetas', 8, .06, .08], seg: ['Filtros', 3, .1, .15] };
const ARR = {
  color: ['Usar colores más claros', () => {}], pc: ['Ordenador un 20 % más rápido', V => Object.values(V).forEach(v => { v[3] *= .8; })], mapa: ['Cambiar el mapa por barras por provincia', V => { V.mapa[2] = .2; V.mapa[3] = .25; }],
  col: ['Quitar columnas que no se usan', V => Object.values(V).forEach(v => { v[2] *= .85; })], tarj: ['Dejar 2 tarjetas de 8', V => { V.tarj[1] = 2; }], dax: ['Reescribir la medida de margen', V => { V.margen[2] = .3; }], top: ['Tabla con las 20 primeras filas', V => { V.tabla[2] = .1; V.tabla[3] = .15; }],
};
export default {
  id: 'bi-lento', titulo: 'Nueve segundos por clic', nivel: 3, requisitos: ['bi-medida', 'bi-menos'],
  persona: { nombre: 'Dani', oficio: 'técnico de una web de entradas', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'Cada vez que alguien toca un filtro, nueve segundos mirando la ruedita. Me piden un ordenador nuevo. ¿Lo compro?',
  explicacion: ['Cada gráfico gasta tiempo en dos cosas: <b>hacer la cuenta</b> y <b>dibujarse</b>. Las cuentas van a la vez y se espera a la más lenta; los dibujos van uno detrás de otro.', 'Mide antes de tocar nada.'],
  reto: { texto: 'Baja de 2,5 segundos con 3 arreglos como mucho', pista: 'Ataca siempre lo que más tarda ahora mismo. Después de cada arreglo, vuelve a medir: el más lento cambia.' },
  montar(el, api) {
    const vista = api.opciones(el, { etiqueta: 'Analizador de rendimiento', opciones: [['d', 'Lo que tarda en dibujarse'], ['q', 'Lo que tarda la cuenta']], valor: 'd', cambia: () => pinta() });
    const b = api.barras(el, { datos: [['', 0]], max: 4, formato: v => api.num(v, 2) + ' s' }), cif = api.cifras(el, [{ id: 't', etiqueta: 'Espera por clic', valor: '' }, { id: 'q', etiqueta: 'Cuentas', valor: '' }, { id: 'd', etiqueta: 'Dibujos', valor: '' }, { id: 'o', etiqueta: 'Otros', valor: '' }]);
    const f = api.fichas(el, { etiqueta: 'Arreglos', fichas: Object.entries(ARR).map(([k, v]) => [k, v[0]]), varias: true, cambia: () => pinta() });
    const calc = E => { const V = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, [...v]])); E.forEach(k => ARR[k][1](V)); const L = Object.values(V), q = Math.max(...L.map(v => v[2])), d = suma(L.map(v => v[1] * v[3])), o = suma(L.map(v => v[1])) * .03; return { L, q, d, o, t: q + d + o }; };
    function pinta() { const r = calc(f.elegidas), s = v => api.num(v, 2) + ' s'; b.poner(r.L.map(v => [v[1] > 1 ? `${v[0]} (${v[1]})` : v[0], vista.valor === 'd' ? v[1] * v[3] : v[2], vista.valor === 'd' ? 'a' : 'b'])); cif.poner('t', s(r.t), r.t < 2.5 ? 'bien' : 'mal'); cif.poner('q', s(r.q)); cif.poner('d', s(r.d)); cif.poner('o', s(r.o)); }
    pinta();
    api.boton(el, { texto: 'Aplicar los arreglos', pulsa: () => {
      const E = f.elegidas, r = calc(E), ant = calc([]).t, util = E.map(k => [k, r.t - calc(E.filter(x => x !== k)).t]).sort((x, y) => y[1] - x[1])[0];
      if (!E.length) api.falla(`Sin tocar nada sigue en ${api.num(ant, 1)} segundos.`);
      else if (E.length > 3) api.falla(`Son ${E.length} arreglos y hay tiempo para 3.`);
      else if (r.t >= 2.5) api.falla(`Se queda en ${api.num(r.t, 1)} segundos. «${ARR[util[0]][0]}» es lo que menos te ayuda: quita ${api.num(Math.abs(util[1]), 2)}. Mira qué barra es ahora la más larga.`);
      else api.gana(`De ${api.num(ant, 1)} a ${api.num(r.t, 1)} segundos, sin comprar nada.`);
    } });
  },
  nombre: { es: 'Analizador de rendimiento', en: 'Performance analyzer', texto: 'Graba lo que tarda cada visual y lo separa en consulta DAX, dibujo y otros.' },
  mas: 'Los tiempos de aquí son inventados, y el reparto real es más enredado; la forma de trabajar es la misma. Si tarda la consulta, revisa la fórmula y el modelo: relaciones de doble sentido, columnas que sobran, tipos de dato. Si tarda el dibujo, enseña menos puntos. «Otros» suele ser esperar a los demás: menos visuales en la página.',
  resumen: 'Mide, arregla lo que más tarda y vuelve a medir.',
  llamadas: [{ texto: 'Una página de mi informe va lentísima y las demás no. No sé qué tocar.', porque: 'El analizador de rendimiento te dice qué visual se come el tiempo.' }],
  origen: ['BI 7', 'BI 8'],
};
export async function prueba(t) {
  await t.ficha('pc'); await t.ficha('mapa'); await t.ficha('dax'); await t.pulsa('Aplicar los arreglos'); await t.espera_falla();
  await t.ficha('pc'); await t.ficha('top'); await t.pulsa('Aplicar los arreglos'); await t.espera_gana();
}
