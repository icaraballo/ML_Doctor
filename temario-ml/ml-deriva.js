import { arbitro, minimos, media } from './_comun.js';
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], DN = 12, COSTE = 200, LIM = 14;
// Pedidos según repartidores en la calle y si llueve. En junio abre un competidor y cambia la relación; luego sigue moviéndose.
function mundo(u) { return Array.from({ length: 24 }, (_, m) => Array.from({ length: 40 }, () => { const x = [5 + u() * 20, u()], real = m - DN, k = real < 5 ? 0 : .55 + .05 * Math.min(4, real - 5); return { x, y: 40 + (6 - 3.2 * k) * x[0] + (30 + 45 * k) * x[1] + u.normal() * 7 }; })); }
export default {
  id: 'ml-deriva', titulo: 'En enero iba de cine', nivel: 4, requisitos: ['ml-metricas', 'ml-reparto'],
  persona: { nombre: 'Dani', oficio: 'jefe de una empresa de reparto', aspecto: { pelo: 'corto', gorro: 'gorra' } },
  gancho: 'Mi programa adivinaba los pedidos de cada día. Nadie lo ha tocado. En junio abrió otra empresa enfrente y desde entonces no da una. ¿Se estropean solos los modelos?',
  explicacion: [
    'El programa no cambia; <b>cambia el mundo</b>. Hay que vigilar su fallo cada mes y volver a entrenarlo cuando haga falta.',
    'Cada reentreno cuesta 200 €. Y elige <b>con qué meses</b>: si metes los de antes del competidor, le enseñas un mundo que ya no existe.',
  ],
  reto: { texto: 'Que ningún mes desde julio falle más de 14 pedidos, gastando 800 € como mucho', pista: 'No hace falta reentrenar todos los meses: que salte una alarma cuando el fallo suba. Y estudia solo lo reciente.' },
  montar(el, api) {
    const a = arbitro(api), W = mundo(api.azar(18)); let modo = 'nunca', mem = 12, al = 25;
    const corre = () => { const aj = m => { const f = W.slice(Math.max(0, m - mem), m).flat(); return minimos(f.map(p => p.x), f.map(p => p.y)); }; let M = (() => { const f = W.slice(0, DN).flat(); return minimos(f.map(p => p.x), f.map(p => p.y)); })(), n = 0; const e = [], marca = []; for (let m = DN; m < 24; m++) { const v = media(W[m].map(p => Math.abs(M.f(p.x) - p.y))); e.push(v); if (m < 23 && (modo === 'mes' || (modo === 'tri' && (m - DN) % 3 === 2) || (modo === 'alarma' && v > al))) { M = aj(m + 1); n++; marca.push(m - DN); } } return { e, n, marca }; };
    const g = api.grafico(el, { x: [0, 11], y: [0, 60], ejeX: 'meses, de enero (0) a diciembre (11)', ejeY: 'pedidos que falla' });
    const cif = api.cifras(el, [{ id: 'n', etiqueta: 'reentrenos', valor: '' }, { id: 'c', etiqueta: 'gasto', valor: '' }]);
    const pinta = r => { g.limpiar(); g.linea([[0, LIM], [11, LIM]], { c: 'suave', discontinua: true }); if (modo === 'alarma') g.linea([[0, al], [11, al]], { c: 'e', discontinua: true }); if (r) { g.linea(r.e.map((v, i) => [i, v]), { c: 'acento' }); g.puntos(r.e.map((v, i) => [i, v, r.marca.includes(i) ? 'bien' : 'acento']), { r: 6 }); cif.poner('n', r.n); cif.poner('c', api.euros(r.n * COSTE), r.n * COSTE <= 800 ? 'bien' : 'mal'); } else { cif.poner('n', '¿?'); cif.poner('c', '¿?'); } };
    api.opciones(el, { etiqueta: 'Cuándo lo reentrenas', opciones: [['nunca', 'Nunca'], ['mes', 'Cada mes'], ['tri', 'Cada tres meses'], ['alarma', 'Cuando salte la alarma']], valor: modo, cambia: v => { modo = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'La alarma salta si falla más de', min: 5, max: 50, paso: 1, valor: al, formato: v => `${v} pedidos`, cambia: v => { al = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Estudia los últimos', min: 1, max: 12, paso: 1, valor: mem, formato: v => v === 1 ? '1 mes' : `${v} meses`, cambia: v => { mem = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Vivir el año', pulsa: () => {
      const r = corre(); pinta(r); const lim = r.e.slice(6), peor = Math.max(...lim), i = 6 + lim.indexOf(peor);
      if (peor <= LIM && r.n <= 4) return a.gana(`Junio se lo come cualquiera (falla ${api.num(r.e[5], 0)}), pero desde julio nunca pasa de ${api.num(peor, 0)}. ${r.n} ${r.n === 1 ? 'reentreno' : 'reentrenos'}: ${api.euros(r.n * COSTE)}.`);
      if (peor > LIM) return a.falla(modo === 'nunca' ? `En enero fallaba ${api.num(r.e[0], 0)} pedidos y en ${MES[i]}, ${api.num(peor, 0)}. El programa sigue viviendo en un mundo sin competidor.` : r.n === 0 ? 'La alarma está tan alta que no ha saltado nunca.' : mem > 4 ? `En ${MES[i]} falla ${api.num(peor, 0)}. Reentrena, pero con ${mem} meses, y ahí entran meses de antes del competidor.` : `En ${MES[i]} todavía falla ${api.num(peor, 0)}. ${modo === 'tri' ? 'Le tocó esperar al siguiente trimestre.' : 'La alarma avisa tarde.'}`);
      a.falla(`Va bien (como mucho ${api.num(peor, 0)}), pero has reentrenado ${r.n} veces: ${api.euros(r.n * COSTE)}. Casi todas, cuando no pasaba nada.`);
    } });
  },
  nombre: { es: 'Deriva del modelo', en: 'model drift, monitoring, MLOps', texto: 'Cuando el mundo cambia y el modelo se queda viejo, se llama deriva. Vigilarlo, reentrenarlo y ponerlo en marcha con orden es MLOps.' },
  mas: 'Pueden cambiar los datos que entran (ahora llegan clientes más jóvenes) o la relación (los mismos clientes compran distinto). Vigila también que los datos se calculen igual al entrenar y al usarlo, y cuánto tiempo lleva el modelo sin renovar. Muchas veces la respuesta real tarda en llegar: ahí solo puedes vigilar lo que entra.',
  resumen: 'Un modelo no se rompe: se queda viejo. Vigila su fallo y reentrena con datos recientes.',
  llamadas: [{ texto: 'El programa que preveía mis ventas iba perfecto hasta que abrieron el metro al lado. Nadie lo ha tocado. ¿Qué pasa?', porque: 'Ha cambiado el mundo, no el programa.' }],
  origen: ['ml-04', 'MD-Teoria-Que-Falta'], fuentes: ['https://developers.google.com/machine-learning/crash-course/production-ml-systems/monitoring'],
};
export async function prueba(t) {
  await t.pulsa('Vivir el año'); await t.espera_falla();
  await t.elige('Cuándo lo reentrenas', 'alarma'); await t.desliza('La alarma salta si falla más de', 9); await t.desliza('Estudia los últimos', 1); await t.pulsa('Vivir el año'); await t.espera_gana();
}
