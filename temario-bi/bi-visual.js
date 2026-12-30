import { suma } from './_comun.js';
const VIS = [['tarjeta', 'Tarjeta'], ['apiladas', 'Columnas al 100 %'], ['puntos', 'Dispersión'], ['barras', 'Barras'], ['linea', 'Líneas']];
export default {
  id: 'bi-visual', titulo: '¿Qué dibujo le pongo?', nivel: 1, requisitos: [],
  persona: { nombre: 'Vero', oficio: 'dueña de una cadena de papelerías', aspecto: { pelo: 'rizado', gafas: true } },
  gancho: 'Tengo cuatro preguntas y el programa me ofrece treinta dibujos. Siempre acabo poniendo una tarta de colores y nadie entiende nada.',
  explicacion: ['El dibujo no se elige por bonito. Se elige por <b>la pregunta que tiene que contestar</b>. Prueba varios con los mismos datos y mira cuál contesta antes.'],
  reto: { texto: 'Encuentra el dibujo que contesta a cada una de las 4 preguntas', pista: 'Tiempo que pasa, cosas que se comparan, dos números por cosa, partes de un todo: cada una tiene el suyo.' },
  montar(el, api) {
    const u = api.azar(9), N = ['Vigo', 'Lugo', 'Ourense', 'Ferrol', 'Tui', 'Noia', 'Lalín', 'Foz', 'Marín'];
    const mt = N.map(() => 40 + u() * 160);
    const Q = [
      { p: '¿Vendo más que hace dos años?', b: 'linea', d: Array.from({ length: 24 }, (_, i) => [`m${i + 1}`, 40 + i * 1.3 + u() * 9]), mal: { barras: 'Con 24 barras ordenadas de mayor a menor se pierde lo importante: qué mes va detrás de cuál.', tarjeta: 'Una cifra suelta dice cuánto has vendido en total, no si vas a más.', puntos: 'Los puntos están, pero nada los une. El ojo no sigue el camino.', apiladas: 'Reparte los dos años en trozos y no enseña si sube.' } },
      { p: '¿Qué tienda vende más y cuál menos?', b: 'barras', d: N.map(n => [n, 30 + u() * 90]), mal: { linea: 'La línea une Vigo con Lugo como si una viniera después de la otra. No hay ningún camino entre tiendas.', tarjeta: 'Las nueve tiendas metidas en un solo número.', puntos: 'Nueve puntos sin nombre. ¿Cuál es Lugo?', apiladas: 'Nueve trozos muy parecidos: intenta decir cuál es el tercero.' } },
      { p: '¿Las tiendas con más metros venden más?', b: 'puntos', d: N.map((n, i) => [n, 20 + mt[i] * .4 + u() * 18, mt[i]]), mal: { barras: 'Ves quién vende más, pero los metros no están por ningún lado.', linea: 'Une tiendas que no van una detrás de otra, y los metros no salen.', tarjeta: 'Un número no puede enseñar una relación entre dos.', apiladas: 'Son partes de un total. La pregunta va de dos cosas a la vez.' } },
      { p: '¿La web pesa cada vez más en mis ventas?', b: 'apiladas', d: ['T1', 'T2', 'T3', 'T4'].map((t, i) => [t, 90 + u() * 12, .18 + i * .07]), parte: true, mal: { linea: 'Enseña la venta total. La parte que hace la web no aparece.', barras: 'Compara la venta de cada trimestre, pero no qué parte es de la web.', puntos: 'Cuatro puntos con el total. ¿Y la web?', tarjeta: 'La suma del año no dice nada de la web.' } },
    ];
    let k = 0, v = 'tarjeta';
    const enc = api.texto(el, ''), op = api.opciones(el, { etiqueta: 'Dibujo', opciones: VIS, valor: v, cambia: x => { v = x; pinta(); } }), caja = api.texto(el, '').el;
    function pinta() {
      const q = Q[k], d = q.d, V = d.map(r => r[1]), mx = Math.max(...V) * 1.1; caja.replaceChildren(); enc.poner(`<b>${k + 1}. ${q.p}</b>`);
      if (v === 'tarjeta') api.cifras(caja, [{ etiqueta: 'Ventas', valor: api.num(suma(V), 0) + ' mil €' }]);
      if (v === 'barras') api.barras(caja, { datos: [...d].sort((a, b) => b[1] - a[1]).map(r => [r[0], r[1], 'b']), formato: x => api.num(x, 0) });
      if (v === 'linea') api.grafico(caja, { x: [0, d.length + 1], y: [0, mx], ejeX: d.length > 20 ? 'mes' : 'en el orden de la tabla', ejeY: 'miles de €', alto: 230 }).linea(d.map((r, i) => [i + 1, r[1]]), { c: 'b', ancho: 3 });
      if (v === 'puntos') { const dos = d[0][2] > 1; api.grafico(caja, { x: dos ? [0, 220] : [0, d.length + 1], y: [0, mx], ejeX: dos ? 'metros cuadrados' : 'en el orden de la tabla', ejeY: 'miles de €', alto: 230 }).puntos(d.map((r, i) => [dos ? r[2] : i + 1, r[1]]), { c: 'b', r: 6 }); }
      if (v === 'apiladas') {
        const g = api.grafico(caja, { x: q.parte ? [.4, 4.6] : [0, 4], y: [0, 100], ejeX: q.parte ? 'trimestre' : 'todo junto', ejeY: '%', alto: 230 });
        if (q.parte) { d.forEach((r, i) => { g.rect(i + .65, 0, i + 1.35, r[2] * 100, { c: 'a' }); g.rect(i + .65, r[2] * 100, i + 1.35, 100, { c: 'b' }); g.texto(i + 1, r[2] * 50 - 3, api.pct(r[2]), { ancla: 'middle' }); }); g.texto(1, 60, 'tienda', { ancla: 'middle', c: 'b' }); }
        else { let s = 0; const T = suma(V); d.forEach((r, i) => { g.rect(1.3, s, 2.7, s + r[1] / T * 100, { c: 'abcde'[i % 5] }); s += r[1] / T * 100; }); }
      }
    }
    pinta();
    api.boton(el, { texto: 'Con este se ve', pulsa: () => {
      const q = Q[k]; if (v !== q.b) return api.falla(q.mal[v]);
      const dice = [`Sí: empezó en ${api.num(q.d[0][1], 0)} y va por ${api.num(q.d.at(-1)[1], 0)}.`, `${[...q.d].sort((a, b) => b[1] - a[1])[0][0]} arriba y ${[...q.d].sort((a, b) => a[1] - b[1])[0][0]} abajo, de un vistazo.`, 'Sí: cuanto más a la derecha, más arriba.', ''][k];
      if (k === 3) return api.gana(`La web pasa del ${api.pct(q.d[0][2])} al ${api.pct(q.d[3][2])}. Cuatro preguntas, cuatro dibujos.`);
      k++; v = 'tarjeta'; op.poner(v); pinta(); api.decir(dice, 'bien');
    } });
  },
  nombre: { es: 'Elegir el visual', en: 'choosing the right visual', texto: 'Tiempo, líneas. Comparar, barras. Relación entre dos números, dispersión. Partes de un todo, columnas al 100 %. Un solo dato, tarjeta.' },
  mas: 'Barras con <b>leyenda</b> parte cada barra en colores; con <b>múltiplos pequeños</b> hace un gráfico para cada grupo, y suele leerse mejor. Columnas y líneas juntas sirven para ver si dos cosas van a la vez. En un mapa, primero dile a la columna que es una ciudad o un país; si no, no sabe dónde poner las burbujas.',
  resumen: 'Primero la pregunta y luego el dibujo: tiempo, líneas; comparar, barras; relación, puntos.',
  llamadas: [{ texto: 'Tengo la venta de 14 productos en una tarta y nadie distingue las porciones.', porque: 'Para comparar muchas cosas van mejor las barras ordenadas.' }],
  origen: ['BI 1', 'BI 3', 'BI 4'],
};
export async function prueba(t) {
  await t.elige('Dibujo', 'barras'); await t.pulsa('Con este se ve'); await t.espera_falla();
  for (const v of ['linea', 'barras', 'puntos', 'apiladas']) { await t.elige('Dibujo', v); await t.pulsa('Con este se ve'); await t.espera(60); }
  await t.espera_gana();
}
