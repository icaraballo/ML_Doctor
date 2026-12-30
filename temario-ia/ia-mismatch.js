const regla = (a, b) => b > Math.sin(2.2 * a) * .8 ? 1 : 0;
const fotos = (azar, s, n, dx = 0) => { const u = azar(s), X = [], y = []; for (let i = 0; i < n; i++) { const a = u() * 4 - 2, b = u() * 3 - 1.5; let k = regla(a, b); if (u() < .03) k = 1 - k; X.push([a + dx, b]); y.push(k); } return { X, y }; };
const une = (...d) => ({ X: d.flatMap(q => q.X), y: d.flatMap(q => q.y) });
// Las rosas: pocas fotos para estudiar. Los olivos: muchas, pero las del móvil salen distintas (corridas).
const CASO = { rosas: { n: 45, s: 7, dx: 0 }, olivos: { n: 250, s: 4, dx: .5 } };
export function medir(azar, mate, id, mas) {
  const { n, s, dx } = CASO[id], T = une(fotos(azar, id === 'rosas' ? s : s + 5, n), ...(mas === 'catalogo' ? [fotos(azar, s + 20, 250)] : mas === 'movil' ? [fotos(azar, s + 30, id === 'rosas' ? 25 : 250, dx)] : []));
  const m = mate.crearModelo({ X: T.X, y: T.y, neuronas: 16, act: 'tanh', alfa: .05, opt: 'adam', semilla: 2 }); for (let i = 0; i < 450; i++) m.paso();
  const f = d => mate.confusion(d.X.map(m.predecir), d.y, .5).fallo; return { train: f(T), td: f(fotos(azar, s + 50, 500)), dev: f(fotos(azar, s + (id === 'rosas' ? 60 : 70), 500, dx)) };
}
export default {
  id: 'ia-mismatch', titulo: 'Clava el examen y suspende en la calle', nivel: 3, requisitos: ['ml-reparto', 'ml-sobreajuste'],
  persona: { nombre: 'Olga', oficio: 'dueña de un vivero', aspecto: { pelo: 'rizado', gorro: 'gorra' } },
  gancho: 'Dos programas para detectar plantas enfermas: uno de rosas y otro de olivos. Con las fotos de catálogo, los dos perfectos. Con las que manda la gente desde el móvil, los dos fallan una de cada cinco.',
  explicacion: [
    'El mismo síntoma puede tener dos causas. O se ha <b>aprendido de memoria</b> las fotos de catálogo, o las del móvil son <b>otra cosa</b>: otra luz, otro ángulo.',
    'Para distinguirlas hace falta un examen intermedio: fotos de catálogo que el programa <b>no haya visto</b>. Si ahí ya falla, era de memoria.',
  ],
  reto: { texto: 'Que los dos programas fallen menos de 13 de cada 100 fotos de móvil', pista: 'Haz el examen intermedio a los dos antes de comprar fotos. ¿Dónde pega el salto cada uno?' },
  montar(el, api) {
    const M = { rosas: medir(api.azar, api.mate, 'rosas'), olivos: medir(api.azar, api.mate, 'olivos') }, visto = {}, mas = {};
    const f = v => api.num(v, 0) + ' %', filas = () => [['Rosas', 'rosas'], ['Olivos', 'olivos']].map(([n, k]) => [n, f(M[k].train), visto[k] ? f(M[k].td) : 'medir', f(M[k].dev)]);
    const t = api.tabla(el, { columnas: ['Falla con…', 'Catálogo que estudió', 'Catálogo nuevo', 'Fotos de móvil'], filas: filas(), marca: (i, j) => j === 2 && !visto[['rosas', 'olivos'][i]] ? 'sel' : '', toca: (i, j) => { if (j !== 2) return; const k = ['rosas', 'olivos'][i]; visto[k] = true; t.poner({ filas: filas() }); api.decir(`${i ? 'Olivos' : 'Rosas'}: estudió con un ${f(M[k].train)} de fallo y con catálogo nuevo falla un ${f(M[k].td)}.`); } });
    api.texto(el, '<small>Toca «medir» para hacer el examen intermedio.</small>');
    for (const [n, k] of [['Para las rosas compro', 'rosas'], ['Para los olivos compro', 'olivos']]) api.opciones(el, { etiqueta: n, opciones: [['catalogo', 'Más fotos de catálogo'], ['movil', 'Fotos hechas con móvil']], cambia: v => { mas[k] = v; } });
    api.boton(el, { texto: 'Comprar y volver a entrenar', pulsa: async () => {
      if (!mas.rosas || !mas.olivos) return api.falla('Falta decidir qué compras para uno de los dos.');
      await api.espera(60); const R = {}; for (const k in M) R[k] = medir(api.azar, api.mate, k, mas[k]);
      b.poner([['Rosas, antes', M.rosas.dev, 'suave'], ['Rosas, ahora', R.rosas.dev, R.rosas.dev < 13 ? 'bien' : 'mal'], ['Olivos, antes', M.olivos.dev, 'suave'], ['Olivos, ahora', R.olivos.dev, R.olivos.dev < 13 ? 'bien' : 'mal']]);
      const mal = Object.keys(R).filter(k => R[k].dev >= 13);
      if (!mal.length) return api.gana(`Rosas: del ${f(M.rosas.dev)} al ${f(R.rosas.dev)}. Olivos: del ${f(M.olivos.dev)} al ${f(R.olivos.dev)}. Mismo síntoma, dos causas y dos compras distintas.`);
      api.falla(mal.map(k => k === 'rosas' ? `Las rosas siguen fallando un ${f(R.rosas.dev)}. Ya fallaban con catálogo nuevo: habían memorizado sus 45 fotos y necesitan muchas más.` : `Los olivos siguen fallando un ${f(R.olivos.dev)}. Con catálogo nuevo iban bien: lo que no conocen son las fotos de móvil.`).join(' '));
    } });
    const b = api.barras(el, { datos: [['Rosas, antes', M.rosas.dev, 'suave'], ['Olivos, antes', M.olivos.dev, 'suave']], max: 30, formato: f });
  },
  nombre: { es: 'Datos de otro sitio y conjunto train-dev', en: 'data mismatch', texto: 'El examen intermedio se llama <b>train-dev</b>. Si el salto está antes de él, es memoria (varianza). Si está después, los datos del examen vienen de otro sitio.' },
  mas: 'Si no puedes conseguir fotos reales, a veces se fabrican: voz limpia más ruido de coche da voz en un coche. Ojo con usar siempre la misma hora de ruido, porque se la aprende. Y en el examen final pon solo lo que de verdad te vas a encontrar: aquí, fotos de móvil. Las de catálogo, para estudiar.',
  resumen: 'Si falla fuera, mira primero si es memoria o si fuera es otro mundo.',
  llamadas: [{ texto: 'Mi app entiende perfecto a los actores del estudio, también a los que no había oído nunca. En el bar no entiende a nadie.', porque: 'Va bien con voces nuevas de estudio, así que no es memoria: el bar es otro mundo y hay que entrenar con ruido de bar.' }],
  origen: ['c3-02', 'MD-Casos §1'],
};
export async function prueba(t) {
  await t.toca_celda(0, 2); await t.toca_celda(1, 2); await t.elige('Para las rosas', 'movil'); await t.elige('Para los olivos', 'catalogo'); await t.pulsa('Comprar'); await t.espera_falla();
  await t.elige('Para las rosas', 'catalogo'); await t.elige('Para los olivos', 'movil'); await t.pulsa('Comprar'); await t.espera_gana();
}
