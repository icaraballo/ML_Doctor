export default {
  id: 'bi-tramos', titulo: '¿Un público o dos?', nivel: 1, requisitos: [],
  persona: { nombre: 'Lola', oficio: 'taquillera de un cine', aspecto: { pelo: 'corto', canas: true } },
  gancho: 'Dicen que la edad media de la sala es 27 años y me mandan publicidad para gente de 27. ¡En esa sala no hay casi nadie de 27!',
  explicacion: ['Para ver cómo se reparte la gente, se junta por <b>tramos de edad</b> y se cuenta cuánta hay en cada uno. El ancho del tramo cambia el dibujo.'],
  reto: { texto: 'Busca un ancho en el que se vean dos públicos y toca el hueco que hay entre ellos', pista: 'Muy ancho lo mezcla todo. De un año en un año sale una sierra. Prueba por el medio.' },
  montar(el, api) {
    const u = api.azar(6), E = [];
    for (let i = 0; i < 130; i++) E.push(Math.round(10 + u.normal() * 3)); for (let i = 0; i < 125; i++) E.push(Math.round(46 + u.normal() * 7));
    const D = E.map(e => Math.max(3, Math.min(79, e))), m = D.reduce((a, b) => a + b, 0) / D.length;
    const w = api.deslizador(el, { etiqueta: 'Ancho del tramo', min: 1, max: 40, paso: 1, valor: 40, formato: v => v === 1 ? '1 año' : v + ' años', cambia: () => pinta() });
    const zona = api.texto(el, ''); const caja = api.texto(el, '').el;
    const cif = api.cifras(el, [{ id: 'm', etiqueta: 'Edad media', valor: api.num(m, 0) + ' años' }, { id: 'c', etiqueta: 'Gente de 25 a 29', valor: String(D.filter(e => e >= 25 && e <= 29).length) }]);
    const H = () => { const k = w.valor, n = Math.ceil(80 / k), h = Array(n).fill(0); D.forEach(e => h[Math.floor(e / k)]++); return h; };
    /** Montes del histograma: subidas claras separadas por bajadas claras. */
    const montes = h => { const mx = Math.max(...h); let c = 0, val = 0, cima = 0, sube = true; for (const v of [...h, 0]) { if (sube) { cima = Math.max(cima, v); if (v < cima - mx * .12) { c++; sube = false; val = v; } } else { val = Math.min(val, v); if (v > val + mx * .12) { sube = true; cima = v; } } } return c; };
    let marca = null;
    function pinta() {
      const h = H(), k = w.valor; caja.replaceChildren();
      const g = api.grafico(caja, { x: [0, 80], y: [0, Math.max(...h) * 1.1], ejeX: 'edad', ejeY: 'personas', alto: 230 });
      h.forEach((v, i) => v && g.rect(i * k, 0, Math.min(80, (i + 1) * k), v, { c: 'b' }));
      if (marca !== null) g.linea([[marca, 0], [marca, Math.max(...h)]], { c: 'acento', discontinua: true });
      g.alTocar(toca); zona.poner(`${h.filter(Boolean).length} barras`);
    }
    function toca(x) {
      const h = H(), n = montes(h), k = w.valor; marca = x; pinta();
      if (n < 2) return api.falla(`Con tramos de ${k} años todo el mundo cae en ${h.filter(Boolean).length} barras. Ahí no se ve ningún hueco.`);
      if (n > 2) return api.falla(`Con ${k === 1 ? 'un año' : k + ' años'} salen ${n} picos y casi todos son casualidad. Junta un poco más.`);
      if (x < 18 || x > 32) return api.falla(`A los ${api.num(x, 0)} hay gente de sobra. Busca donde casi no hay barras.`);
      api.gana(`Niños de unos 10 y adultos de unos 46. La media, ${api.num(m, 0)}, cae justo donde no hay nadie.`);
    }
    pinta();
  },
  nombre: { es: 'Histograma y tramos', en: 'histogram, bins', texto: 'El histograma cuenta cuántos datos caen en cada tramo. En Power BI se crean con «Nuevo grupo».' },
  mas: 'Para números se usan tramos (<i>bins</i>): 20 a 25, 25 a 30… Para textos, listas: juntar «Vigo», «Lugo» y «Ourense» en «Galicia». Un gráfico también puede enseñar el porcentaje sobre el total en vez del número de personas, y eso permite comparar grupos de tamaño distinto.',
  resumen: 'Antes de fiarte de una media, mira el histograma: puede que no haya nadie en medio.',
  llamadas: [{ texto: 'El tiempo medio de espera en mi clínica es 20 minutos, pero la gente se queja muchísimo.', porque: 'Con tramos se vería si unos entran al momento y otros esperan una hora.' }],
  origen: ['BI 4', 'BI 12'],
};
export async function prueba(t) {
  await t.toca_grafico(25, 1); await t.espera_falla();
  await t.desliza('Ancho del tramo', 1); await t.toca_grafico(25, 1); await t.espera_falla();
  await t.desliza('Ancho del tramo', 8); await t.toca_grafico(45, 1); await t.espera_falla();
  await t.toca_grafico(25, 1); await t.espera_gana();
}
