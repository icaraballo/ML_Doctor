import { suma } from './_comun.js';
// [texto, segundos para leerlo (estimados para el juego), pregunta que contesta]
const P = { tabla: ['Tabla con 400 pedidos', 40, 'donde'], kpi: ['Venta frente al objetivo', 2, 'bien'], tarta: ['Tarta de 14 porciones', 15, null], linea: ['Ventas de 24 meses', 4, 'bien'], barras: ['Tiendas, de peor a mejor', 4, 'donde'], radar: ['Radar de 6 variables', 14, null], logo: ['Logo que gira', 3, null], mapa: ['Mapa con 60 burbujas', 12, 'donde'], frase: ['«Lugo, sin género: reponer»', 3, 'hago'], tareas: ['Lista de 12 tareas', 14, 'hago'], relojes: ['Cuatro velocímetros', 8, 'bien'] };
const Q = [['bien', '¿Vamos bien?'], ['donde', '¿Dónde está el problema?'], ['hago', '¿Qué hago hoy?']];
export default {
  id: 'bi-menos', titulo: 'Once cosas en una pantalla', nivel: 2, requisitos: ['bi-visual', 'bi-kpi'],
  persona: { nombre: 'Celia', oficio: 'directora de tiendas de ropa', aspecto: { pelo: 'corto' } },
  gancho: 'Abro el panel en el ascensor. Tengo diez segundos hasta el cuarto piso. Me han puesto diez gráficos y un logo que gira.',
  explicacion: ['Cada cosa que pones se lleva unos segundos de atención, conteste algo o no. Empieza por <b>quién lo mira y qué necesita saber</b>.'],
  reto: { texto: 'Deja lo justo para que Celia conteste a sus 3 preguntas en 10 segundos', pista: 'Una pieza por pregunta, la que menos tarde en leerse.' },
  montar(el, api) {
    api.texto(el, 'Toca para quitar o poner:');
    const f = api.fichas(el, { etiqueta: 'En el panel', fichas: Object.entries(P).map(([k, v]) => [k, `${v[0]} · ${v[1]} s`]), varias: true, cambia: () => pinta() }); f.poner(Object.keys(P));
    const cif = api.cifras(el, [{ id: 's', etiqueta: 'Segundos para leerlo', valor: '' }, { id: 'n', etiqueta: 'Piezas', valor: '' }]);
    const t = api.tabla(el, { columnas: ['Celia pregunta', '¿Lo encuentra?'], filas: [], marca: (i, j) => j ? (hay(Q[i][0]) ? 'bien' : 'mal') : '' });
    const hay = q => f.elegidas.some(k => P[k][2] === q), seg = () => suma(f.elegidas.map(k => P[k][1]));
    function pinta() { cif.poner('s', String(seg()), seg() <= 10 ? 'bien' : 'mal'); cif.poner('n', String(f.elegidas.length)); t.poner({ filas: Q.map(([q, p]) => [p, hay(q) ? (seg() <= 10 ? 'Sí' : 'Sí, si le da tiempo') : 'No está']) }); }
    pinta();
    api.boton(el, { texto: 'Subir en el ascensor', pulsa: () => {
      const s = seg(), falta = Q.filter(([q]) => !hay(q)), nada = f.elegidas.filter(k => !P[k][2]);
      if (falta.length) api.falla(`Has quitado de más: ya no puede contestar «${falta[0][1]}»`);
      else if (s > 10) api.falla(`Hacen falta ${s} segundos y las puertas se abren a los 10. ${nada.length ? `«${P[nada[0]][0]}» no contesta a nada de lo que pregunta.` : 'Hay dos piezas para la misma pregunta, o una que se puede leer antes.'}`);
      else api.gana(`${s} segundos. Vamos por debajo, el problema es Lugo y hay que reponer. Le sobra un segundo para saludar.`);
    } });
  },
  nombre: { es: 'Menos es más', en: 'reducing cognitive load', texto: 'La atención se gasta. Un panel es bueno cuando no le puedes quitar nada, no cuando no cabe más.' },
  mas: 'Los segundos de cada pieza son una estimación para jugar. El detalle no se tira: se deja a un clic. A eso se le llama <b>divulgación progresiva</b>, de lo general a lo concreto y solo cuando se pide. Para el móvil hay una vista aparte en la que eliges qué visuales aparecen. Un tema (<i>theme</i>) mantiene los mismos colores y letras en todo el informe.',
  resumen: 'Una pantalla, una historia: deja solo lo que contesta a quien la va a mirar.',
  llamadas: [{ texto: 'He metido en el informe todo lo que tenía por si acaso, y ahora nadie lo abre.', porque: 'Sobra casi todo: deja una pieza por pregunta y el resto a un clic.' }],
  origen: ['BI 3', 'BI 14', 'BI 15'],
};
export async function prueba(t) {
  await t.pulsa('Subir en el ascensor'); await t.espera_falla();
  for (const k of ['tabla', 'tarta', 'radar', 'logo', 'mapa', 'tareas', 'relojes', 'frase']) await t.ficha(k);
  await t.pulsa('Subir en el ascensor'); await t.espera_falla();
  await t.ficha('frase'); await t.pulsa('Subir en el ascensor'); await t.espera_falla();
  await t.ficha('linea'); await t.pulsa('Subir en el ascensor'); await t.espera_gana();
}
