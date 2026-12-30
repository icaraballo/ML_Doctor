const P = { pasado: ['Hace un mes: 88', 'mejora'], meta: ['Objetivo: 85', 'llega'], donde: ['Peor hotel: Sanxenxo, 61', 'hago'], deci: ['Dos decimales: 82,37', null], tres: ['Letras en 3D', null], color: ['Fondo verde', null], max: ['La escala llega a 100', null], fecha: ['Nº de encuestas: 1.204', null] };
const PREG = [['mejora', '¿Vamos a mejor o a peor?'], ['llega', '¿Llegamos a lo que pedimos?'], ['hago', '¿Por dónde empiezo?']];
const RESP = { mejora: 'A peor: 6 puntos menos', llega: 'No: faltan 3 puntos', hago: 'Por Sanxenxo' };
export default {
  id: 'bi-kpi', titulo: 'Un 82, ¿es bueno o malo?', nivel: 1, requisitos: [],
  persona: { nombre: 'Gonzalo', oficio: 'director de una cadena de hoteles', aspecto: { pelo: 'corto', canas: true } },
  gancho: 'En la pantalla pone «Satisfacción: 82», en grande. Muy bonito. ¿Y? ¿Lo celebro o despido a alguien?',
  explicacion: ['Un número solo no dice nada. Necesita <b>algo con lo que compararlo</b> y una pista de qué hacer. Pero en una tarjeta caben pocas cosas.'],
  reto: { texto: 'Con 3 añadidos como mucho, que Gonzalo conteste a sus tres preguntas', pista: 'Una comparación con el pasado, otra con lo que se quería y un sitio al que ir.' },
  montar(el, api) {
    const f = api.fichas(el, { etiqueta: 'Añadir a la tarjeta', fichas: Object.entries(P).map(([k, v]) => [k, v[0]]), varias: true, cambia: () => pinta() });
    const c = api.cifras(el, [{ id: 't', etiqueta: 'Satisfacción', valor: '82' }]);
    api.texto(el, '<b>Lo que entiende Gonzalo:</b>');
    const t = api.tabla(el, { columnas: ['Pregunta', 'Contesta'], filas: [], marca: (i, j) => j ? (sabe(PREG[i][0]) ? 'bien' : 'mal') : '' });
    const sabe = q => f.elegidas.some(k => P[k][1] === q);
    function pinta() {
      const E = f.elegidas; c.poner('t', `${E.includes('deci') ? '82,37' : '82'}${E.filter(k => !['deci', 'tres', 'color'].includes(k)).map(k => `<br><small>${P[k][0]}</small>`).join('')}`, E.includes('color') ? 'bien' : '');
      t.poner({ filas: PREG.map(([q, p]) => [p, sabe(q) ? RESP[q] : 'Ni idea']) });
    }
    pinta();
    api.boton(el, { texto: 'Ponerlo en su pantalla', pulsa: () => {
      const E = f.elegidas, sin = PREG.filter(([q]) => !sabe(q));
      if (E.length > 3) api.falla(`Has puesto ${E.length} cosas. En una tarjeta tan llena no lee ninguna: deja tres.`);
      else if (E.includes('color') && sin.length) api.falla('El fondo verde le hace creer que va bien, y ha bajado 6 puntos. Un color sin objetivo detrás engaña.');
      else if (sin.length) api.falla(`Sigue sin saber ${sin.length === 1 ? 'una cosa' : sin.length + ' cosas'}: «${sin[0][1]}»`);
      else api.gana('82, pero hace un mes era 88, se pedía 85 y el problema está en Sanxenxo. Ya sabe a dónde llamar.');
    } });
  },
  nombre: { es: 'Indicador clave', en: 'KPI', texto: 'Un KPI es un número con su objetivo y su tendencia al lado. Sin eso es solo un número grande.' },
  mas: 'El visual <b>KPI</b> pide el valor, la evolución y un objetivo (<i>target</i>), y se colorea según se cumpla. El <b>medidor</b> (<i>gauge</i>) necesita además un máximo, para saber cuánto llenar, y ocupa mucho para lo poco que dice.',
  resumen: 'Un número solo no dice nada: ponle contra qué compararlo y qué hacer.',
  llamadas: [{ texto: 'Mi panel dice «Tiempo de entrega: 3,2 días» y el jefe me pregunta si eso está bien.', porque: 'Le falta el objetivo y lo que tardaba antes.' }],
  origen: ['BI 3'],
};
export async function prueba(t) {
  await t.ficha('color'); await t.pulsa('Ponerlo en su pantalla'); await t.espera_falla(); await t.ficha('color');
  await t.ficha('pasado'); await t.ficha('meta'); await t.pulsa('Ponerlo en su pantalla'); await t.espera_falla();
  await t.ficha('donde'); await t.pulsa('Ponerlo en su pantalla'); await t.espera_gana();
}
