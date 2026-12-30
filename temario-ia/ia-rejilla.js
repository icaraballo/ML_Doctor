// centro x, centro y, ancho, alto (de 0 a 1), nombre
const COSAS = [[.16, .72, .2, .14, 'coche'], [.5, .55, .34, .18, 'autobús'], [.5, .55, .08, .3, 'peatón delante'], [.83, .7, .22, .14, 'coche'], [.68, .22, .07, .22, 'farola'], [.3, .3, .1, .24, 'semáforo'], [.9, .28, .07, .2, 'peatón']];
/** Reparte cada objeto en su celda. Si dos comparten celda, hace falta un hueco para cada uno y de forma distinta. */
export function repartir(n, huecos) { const C = {}, fuera = []; COSAS.forEach((o, i) => { const k = `${Math.min(n - 1, Math.floor(o[0] * n))},${Math.min(n - 1, Math.floor(o[1] * n))}`, h = o[2] > o[3] ? 1 : 0, L = C[k] = C[k] || {}; const s = huecos === 1 ? 0 : huecos === 2 ? h : L.a === undefined ? 'a' : 'b'; if ((huecos === 'altos' && h) || L[s] !== undefined) fuera.push(i); else L[s] = i; }); return fuera; }
const ventanas = () => { let t = 0; for (const l of [.1, .2, .3, .4]) { const p = Math.floor((1 - l) / .02) + 1; t += p * p; } return t; };
export default {
  id: 'ia-rejilla', titulo: 'Mirar una sola vez', nivel: 4, requisitos: ['ia-cajas'],
  persona: { nombre: 'Nerea', oficio: 'jefa de tráfico', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'Mi sistema recorta la foto en miles de trocitos y mira uno a uno. Cuando termina, el autobús ya está en la siguiente parada. Quiero que mire la foto una vez y me lo diga todo.',
  explicacion: [
    `Con ventanitas de cuatro tamaños hay que mirar <b>${ventanas().toLocaleString('es-ES', { useGrouping: 'always' })}</b> recortes por foto. La otra forma es poner una <b>rejilla</b>: cada celda se encarga del objeto cuyo centro le cae dentro.`,
    'Si dos centros caen en la misma celda, chocan. Una celda puede tener dos <b>huecos</b>, uno para cosas altas y otro para cosas anchas.',
  ],
  reto: { texto: 'Que las siete cosas tengan sitio con menos de 500 números por foto', pista: 'El peatón está justo delante del autobús: sus centros coinciden. Por fina que sea la rejilla, caerán juntos.' },
  montar(el, api) {
    let n = 3, h = 1; const g = api.grafico(el, { x: [0, 1], y: [0, 1], alto: 320, titulo: 'La calle con la rejilla encima' });
    const nums = () => n * n * (h === 1 ? 1 : 2) * 8, pinta = () => { const f = repartir(n, h); g.limpiar(); for (let i = 1; i < n; i++) { g.linea([[i / n, 0], [i / n, 1]], { c: 'suave', ancho: 1 }); g.linea([[0, i / n], [1, i / n]], { c: 'suave', ancho: 1 }); }
      COSAS.forEach((o, i) => { const c = f.includes(i) ? 'mal' : 'b'; g.rect(o[0] - o[2] / 2, o[1] - o[3] / 2, o[0] + o[2] / 2, o[1] + o[3] / 2, { c }); g.puntos([[o[0], o[1]]], { c, r: 4 }); });
      c.poner('s', `${7 - f.length} de 7`, f.length ? 'mal' : 'bien'); c.poner('n', api.num(nums(), 0), nums() < 500 ? 'bien' : 'mal'); };
    api.texto(el, '<small>En rojo, lo que se queda sin sitio.</small>');
    const c = api.cifras(el, [{ id: 's', etiqueta: 'Con sitio' }, { id: 'n', etiqueta: 'Números por foto' }]);
    api.deslizador(el, { etiqueta: 'Celdas por lado', min: 2, max: 19, valor: n, cambia: v => { n = v; pinta(); } });
    api.opciones(el, { etiqueta: 'Huecos en cada celda', valor: h, cambia: v => { h = v; pinta(); }, opciones: [[1, 'Uno'], [2, 'Uno alto y uno ancho'], ['altos', 'Dos altos']] }); pinta();
    api.boton(el, { texto: 'Ponerlo en la calle', pulsa: () => { const f = repartir(n, h), t = nums();
      if (f.length) return api.falla(h === 'altos' ? `Se quedan fuera ${f.length}: los coches y el autobús son anchos y no hay hueco con su forma.` : f.includes(2) ? `Con ${n}×${n} celdas se pierde el peatón que cruza delante del autobús. Los dos centros caen en la misma celda y solo hay un hueco.` : `Se queda sin sitio ${f.length === 1 ? 'una cosa' : `${f.length} cosas`}: las celdas son demasiado grandes.`);
      if (t >= 500) return api.falla(`Caben las siete, pero sacas ${api.num(t, 0)} números por foto. Con una rejilla más basta también caben.`);
      api.gana(`Las siete con ${api.num(t, 0)} números y una sola mirada, en vez de ${api.num(ventanas(), 0)} recortes.`); } });
  },
  nombre: { es: 'YOLO y cajas de anclaje', en: 'You Only Look Once, anchor boxes', texto: 'Mirar la foto una vez y que cada celda conteste es la idea de <b>YOLO</b>. Los huecos con forma son las cajas de anclaje. Ir recorte a recorte se llama <b>ventana deslizante</b>.' },
  formula: 'y = (p<sub>c</sub>, b<sub>x</sub>, b<sub>y</sub>, b<sub>h</sub>, b<sub>w</sub>, c<sub>1</sub>, c<sub>2</sub>, c<sub>3</sub>)',
  mas: 'Cada hueco suelta 8 números: si hay algo, dónde está el centro, alto, ancho y a cuál de tres clases pertenece. El centro va de 0 a 1 dentro de la celda; el alto y el ancho pueden pasar de 1. Si tres cosas comparten celda, o dos con la misma forma, una se pierde. Hay versiones modernas que ya no usan anclajes. Con la misma idea se pueden pedir puntos fijos, como las esquinas de los ojos, siempre en el mismo orden.',
  resumen: 'Una rejilla, una mirada, y cada celda responde por lo que tiene en su centro.',
  llamadas: [{ texto: 'Mi cámara encuentra las cajas de la cinta, pero tarda 9 segundos en cada foto porque la mira a recortes.', porque: 'Con una rejilla mira la foto entera una sola vez y todas las celdas contestan a la vez.' }],
  origen: ['c4-04'],
};
export async function prueba(t) {
  await t.desliza('Celdas', 12); await t.pulsa('Ponerlo'); await t.espera_falla(); await t.elige('Huecos', 2); await t.pulsa('Ponerlo'); await t.espera_falla();
  await t.desliza('Celdas', 4); await t.pulsa('Ponerlo'); await t.espera_gana();
}
