import { media, desv } from './_comun.js';
const N = 70, SEM = [1.1, 1, 1, 1.05, 1.15, .55, .4], REAL = { 16: -38, 33: 45, 47: -42, 62: 40 };
export default {
  id: 'bi-alarma', titulo: 'La alarma que no calla', nivel: 2, requisitos: ['bi-movil'],
  persona: { nombre: 'Dani', oficio: 'técnico de una web de entradas', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'Subí la sensibilidad al máximo para que no se me escapara nada. Ahora me avisa cada sábado. Ya ni miro los avisos, y el otro día se cayó la web.',
  explicacion: ['La alarma dibuja una franja con lo que espera y avisa de lo que se sale. <b>Más sensibilidad, franja más estrecha</b> y más avisos.', 'En estas diez semanas hubo 4 problemas de verdad.'],
  reto: { texto: 'Que avise de los 4 problemas con un aviso falso como mucho', pista: 'Antes de tocar la sensibilidad, mira contra qué compara: un sábado flojo es normal.' },
  montar(el, api) {
    const u = api.azar(31), Y = Array.from({ length: N }, (_, i) => 100 * SEM[i % 7] + u.normal() * 6 + (REAL[i] || 0));
    const s = api.deslizador(el, { etiqueta: 'Sensibilidad', min: 0, max: 100, paso: 5, valor: 95, formato: v => v + ' %', cambia: () => pinta() });
    const e = api.opciones(el, { etiqueta: 'Lo normal es', opciones: [['media', 'La media de todos los días'], ['dia', 'Lo típico de ese día de la semana']], valor: 'media', cambia: () => pinta() });
    const g = api.grafico(el, { x: [0, N - 1], y: [0, 180], ejeX: 'día', ejeY: 'entradas vendidas', alto: 230 });
    const cif = api.cifras(el, [{ id: 'b', etiqueta: 'Problemas cazados', valor: '' }, { id: 'f', etiqueta: 'Avisos falsos', valor: '' }]);
    const med = a => { const o = [...a].sort((x, y) => x - y); return o[o.length >> 1]; };
    function calc() {
      const esp = Y.map((_, i) => e.valor === 'media' ? media(Y) : med(Y.filter((_, j) => j % 7 === i % 7))), res = Y.map((v, i) => v - esp[i]), d = desv(res), z = 3.2 - s.valor / 100 * 2.9;
      const av = res.map((r, i) => Math.abs(r) > z * d ? i : -1).filter(i => i >= 0), ok = av.filter(i => REAL[i]).length;
      return { esp, an: z * d, av, ok, fal: av.length - ok };
    }
    function pinta() {
      const r = calc(); g.limpiar(); const F = r.esp.map((v, i) => [i, v]);
      g.linea(F.map(p => [p[0], p[1] + r.an]), { c: 'suave', discontinua: true, ancho: 1.5 }); g.linea(F.map(p => [p[0], p[1] - r.an]), { c: 'suave', discontinua: true, ancho: 1.5 });
      g.linea(Y.map((v, i) => [i, v]), { c: 'b', ancho: 2 }); g.puntos(r.av.map(i => [i, Y[i]]), { c: 'acento', r: 5 });
      cif.poner('b', `${r.ok} de 4`, r.ok === 4 ? 'bien' : 'mal'); cif.poner('f', String(r.fal), r.fal <= 1 ? 'bien' : 'mal'); return r;
    }
    pinta();
    api.boton(el, { texto: 'Dejar la alarma así', pulsa: () => {
      const r = pinta();
      if (r.ok === 4 && r.fal <= 1) api.gana(`Los 4 problemas y ${r.fal === 0 ? 'ningún aviso falso' : 'un solo aviso falso'}. Cuando suene, Dani mirará.`);
      else if (e.valor === 'media' && r.fal > 1) api.falla(`${r.fal} avisos falsos. Compara cada día con la media general, así que un domingo normal ya le parece raro.`);
      else if (r.ok < 4) api.falla(`Caza ${r.ok} de 4. La franja es tan ancha que ${4 - r.ok === 1 ? 'un problema cabe' : `${4 - r.ok} problemas caben`} dentro. ${e.valor === 'media' ? 'Y compara con la media general, que no sabe qué día es.' : 'Sube la sensibilidad.'}`);
      else api.falla(`Caza los 4, pero con ${r.fal} avisos falsos. La franja es tan estrecha que salta con el ruido de cada día.`);
    } });
  },
  nombre: { es: 'Detección de anomalías', en: 'anomaly detection', texto: 'Power BI la incluye en los gráficos de líneas: calcula lo que esperaba y marca lo que se sale de la franja.' },
  mas: 'Una anomalía dice «esto es raro», no «esto está mal». Puede ser una avería o un concierto que se agotó. Si pruebas sensibilidades hasta que salga lo que querías ver, no estás detectando nada.',
  resumen: 'Más sensibilidad, más avisos. Primero acierta con lo que es normal; luego ajusta la franja.',
  llamadas: [{ texto: 'El detector de fugas de agua salta todas las mañanas a las siete, cuando la gente se ducha.', porque: 'Hay que compararlo con lo normal a esa hora, no con la media del día.' }],
  origen: ['BI 13'], fuentes: ['https://learn.microsoft.com/en-gb/power-BI/visuals/power-bi-visualization-anomaly-detection'],
};
export async function prueba(t) {
  await t.pulsa('Dejar la alarma así'); await t.espera_falla();
  await t.elige('Lo normal es', 'dia'); await t.pulsa('Dejar la alarma así'); await t.espera_falla();
  await t.desliza('Sensibilidad', 30); await t.pulsa('Dejar la alarma así'); await t.espera_gana();
}
