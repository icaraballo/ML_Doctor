import { arbitro, media } from './_comun.js';
const SEM = [62, 48, 55, 60, 82, 128, 104], DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], N = 7 * 16, INI = 7 * 10;
export default {
  id: 'ml-series', titulo: '¿Cuánto pan hago mañana?', nivel: 3, requisitos: ['ml-metricas'],
  persona: { nombre: 'Sole', oficio: 'panadera', aspecto: { pelo: 'moño', gorro: 'cocina' } },
  gancho: 'Hago lo mismo que vendí ayer. Los domingos me quedo corta y los lunes tiro medio saco. Y encima el barrio está creciendo, así que lo del año pasado ya no me vale.',
  explicacion: [
    'Una serie en el tiempo suele tener tres cosas: <b>un ritmo que se repite</b> (la semana), <b>una tendencia</b> (va a más) y <b>ruido</b>.',
    'Antes de nada fanfarrón, mira el truco más tonto que respeta el ritmo: lo mismo que hace siete días. Cualquier invento tiene que ganarle.',
  ],
  reto: { texto: 'Falla de media menos de 6,5 barras al día en las últimas seis semanas', pista: 'Copiar un solo sábado copia también su ruido. ¿Y si miras varios sábados y sumas lo que va creciendo el barrio?' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(33), Y = Array.from({ length: N }, (_, d) => Math.round(SEM[d % 7] + d * .42 + u.normal() * 6.5)); let base = 'ayer', n = 1, tend = false;
    const pred = d => { if (base === 'media') return media(Y.slice(0, d)); const p = base === 'ayer' ? 1 : 7, k = Array.from({ length: n }, (_, i) => d - p * (i + 1)).filter(i => i >= 0); let v = media(k.map(i => Y[i])); if (tend) { const sem = Math.min(8, Math.floor(d / 7)), h = Math.floor(sem / 2) * 7, cre = (media(Y.slice(d - h, d)) - media(Y.slice(d - 2 * h, d - h))) / h; v += cre * media(k.map(i => d - i)); } return v; };
    const dias = Array.from({ length: N - INI }, (_, i) => INI + i), err = () => media(dias.map(d => Math.abs(pred(d) - Y[d]))), ing = media(dias.map(d => Math.abs(Y[d - 7] - Y[d])));
    const g = api.grafico(el, { x: [N - 21, N - 1], y: [0, 200], ejeX: 'los últimos 21 días', ejeY: 'barras' });
    const cif = api.cifras(el, [{ id: 'm', etiqueta: 'mañana (lunes) haría', valor: '' }, { id: 'e', etiqueta: 'fallo medio', valor: '¿?' }]);
    const pinta = () => { const v = dias.slice(-21); g.limpiar(); g.linea(v.map(d => [d, Y[d]]), { c: 'suave', ancho: 3 }); g.puntos(v.map(d => [d, Y[d]]), { c: 'tinta', r: 3 }); g.linea(v.map(d => [d, pred(d)]), { c: 'acento', ancho: 2.5 }); cif.poner('m', api.num(pred(N), 0)); cif.poner('e', '¿?'); };
    api.opciones(el, { etiqueta: 'En qué te fijas', opciones: [['ayer', 'Los últimos días'], ['media', 'La media de siempre'], ['semana', 'El mismo día de otras semanas']], valor: base, cambia: v => { base = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Cuántos días de esos promedias', min: 1, max: 8, paso: 1, valor: 1, cambia: v => { n = v; pinta(); } });
    api.interruptor(el, { etiqueta: 'Sumar lo que va creciendo', cambia: v => { tend = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Repasar seis semanas', pulsa: () => {
      const e = err(), peor = [0, 1, 2, 3, 4, 5, 6].map(s => [media(dias.filter(d => d % 7 === s).map(d => Math.abs(pred(d) - Y[d]))), s]).sort((p, q) => q[0] - p[0])[0]; cif.poner('e', api.num(e, 1), e < 6.5 ? 'bien' : 'mal');
      const t = `Falla ${api.num(e, 1)} barras al día. `; if (e < 6.5) return a.gana(`${t}Copiar lo de hace siete días fallaba ${api.num(ing, 1)}. Le has ganado al truco tonto, que no es tan fácil.`);
      a.falla(t + (base !== 'semana' ? `Lo peor, los ${DIA[peor[1]]}${peor[1] > 4 ? 's' : ''}: se va ${api.num(peor[0], 0)} barras. No está viendo el ritmo de la semana.` : n === 1 ? `Copia el ritmo, pero también las casualidades del ${DIA[5]} pasado.` : tend ? 'Cerca. Prueba con más o menos semanas.' : `Promedias ${n} semanas, pero el barrio crece y te quedas corta siempre.`));
    } });
  },
  nombre: { es: 'Pronóstico de series', en: 'time series forecasting, seasonal naive', texto: 'Copiar lo de hace una temporada es el modelo ingenuo estacional: la referencia a la que hay que ganar.' },
  mas: '<b>ETS</b> (suavizado exponencial) hace medias en que lo reciente pesa más, con nivel, tendencia y estación. <b>ARIMA</b> aprende cómo depende cada día de los anteriores y de sus errores. Hay modelos ya entrenados con miles de series; muchas de sus predicciones no sirven tal cual. Y nunca se baraja: se examina siempre con el futuro.',
  resumen: 'Ritmo, tendencia y ruido. Y todo pronóstico tiene que ganar a «lo mismo que hace una temporada».',
  llamadas: [{ texto: 'Quiero prever los clientes del hotel del próximo agosto. ¿Con qué comparo para saber si mi modelo es bueno?', porque: 'Lo primero es ganar a «lo mismo que el agosto pasado».' }],
  origen: ['MD-Teoria-Que-Falta', 'BI 13'], fuentes: ['https://arxiv.org/html/2612.07139v1'],
};
export async function prueba(t) {
  await t.pulsa('Repasar seis semanas'); await t.espera_falla();
  await t.elige('En qué te fijas', 'semana'); await t.desliza('Cuántos días de esos promedias', 5); await t.cambia('Sumar lo que va creciendo'); await t.pulsa('Repasar seis semanas'); await t.espera_gana();
}
