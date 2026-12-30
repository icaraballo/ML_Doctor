const EJES = { contrato: ['Contrato', ['Mensual', 'Anual']], antig: ['Antigüedad', ['Menos de 1 año', '1 a 3 años', 'Más de 3 años']], zona: ['Zona', ['Norte', 'Centro', 'Sur']], tel: ['Atención', ['Con llamadas', 'Sin llamadas']] };
export default {
  id: 'bi-arbol', titulo: '¿Por dónde se escapan?', nivel: 2, requisitos: ['bi-contexto'],
  persona: { nombre: 'Aitana', oficio: 'responsable de un operador de internet', aspecto: { pelo: 'largo' } },
  gancho: 'Se me va más de uno de cada cinco clientes. Tengo dinero para llamar a un grupo, no a todos. ¿A quién llamo?',
  explicacion: ['Parte a los clientes por algo que sepas de ellos y mira dónde se concentran las bajas. Entra en ese grupo y vuelve a partir.', 'Ojo con los grupos diminutos: 3 bajas de 4 son un 75 %, y también una casualidad.'],
  reto: { texto: 'Encuentra un grupo de 40 clientes o más en el que se vaya más del 60 %', pista: 'En cada paso, prueba varias formas de partir y quédate con la que más separa las barras.' },
  montar(el, api) {
    const u = api.azar(17), D = Array.from({ length: 900 }, () => { const c = { contrato: u() < .5 ? 0 : 1, antig: u() < .3 ? 0 : u() < .5 ? 1 : 2, zona: Math.floor(u() * 3), tel: u() < .35 ? 0 : 1 }; const p = .1 + (c.contrato === 0 ? .1 : 0) + (c.contrato === 0 && c.antig === 0 ? .18 : 0) + (c.contrato === 0 && c.antig === 0 && c.tel === 0 ? .4 : 0) + (c.tel === 0 ? .07 : 0); return { ...c, baja: u() < p }; });
    let camino = [], eje = 'zona';
    const donde = api.texto(el, ''), ops = api.opciones(el, { etiqueta: 'Partir por', opciones: Object.entries(EJES).map(([k, v]) => [k, v[0]]), valor: eje, cambia: k => { eje = k; pinta(); } });
    const filtra = ca => D.filter(d => ca.every(([k, i]) => d[k] === i)), tasa = F => F.length ? F.filter(d => d.baja).length / F.length : 0;
    const usado = k => camino.some(c => c[0] === k);
    const b = api.barras(el, { datos: [['', 0]], max: 1, formato: v => api.pct(v), toca: i => { if (usado(eje)) { api.decir(`Ya has partido por ${EJES[eje][0].toLowerCase()}. Elige otra cosa.`, 'mal'); return; } camino.push([eje, i]); const sig = Object.keys(EJES).find(k => !usado(k)); if (sig) { eje = sig; ops.poner(sig); } pinta(); } });
    api.texto(el, '<small>Porcentaje de bajas. Toca una barra para entrar en ese grupo.</small>');
    const cif = api.cifras(el, [{ id: 'n', etiqueta: 'Clientes en el grupo', valor: '' }, { id: 'p', etiqueta: 'Se van', valor: '' }]);
    function pinta() {
      const F = filtra(camino); donde.poner(`<b>Estás en:</b> ${['Todos', ...camino.map(([k, i]) => EJES[k][1][i])].join(' › ')}`);
      b.poner(usado(eje) ? [['Este grupo', tasa(F), 'a']] : EJES[eje][1].map((n, i) => { const G = filtra([...camino, [eje, i]]); return [`${n} (${G.length})`, tasa(G), 'b']; }));
      cif.poner('n', String(F.length), F.length >= 40 ? '' : 'mal'); cif.poner('p', api.pct(tasa(F)), tasa(F) > .6 ? 'bien' : '');
    }
    pinta();
    api.boton(el, { texto: 'Volver un paso', suave: true, pulsa: () => { camino.pop(); pinta(); } });
    api.boton(el, { texto: 'Llamar a este grupo', pulsa: () => {
      const F = filtra(camino), p = tasa(F), bajas = F.filter(d => d.baja).length;
      if (!camino.length) api.falla(`Son los ${F.length}. Aitana no puede llamar a todos.`);
      else if (p <= .6) api.falla(`Aquí se va el ${api.pct(p)}: llamarías a ${F.length - bajas} personas que no pensaban irse.`);
      else if (F.length < 40) api.falla(`Se van ${bajas} de ${F.length}. Es un grupo tan pequeño que mañana puede salir lo contrario.`);
      else api.gana(`${camino.map(([k, i]) => EJES[k][1][i].toLowerCase()).join(', ')}: se van ${bajas} de ${F.length}. Por ahí hay que empezar a llamar.`);
    } });
  },
  nombre: { es: 'Árbol de descomposición', en: 'decomposition tree', texto: 'Abre un número por ramas, una característica cada vez, hasta dar con el grupo que lo explica.' },
  mas: 'Power BI puede elegir la rama por ti con «Valor alto» o «Valor bajo». Otro visual, los <b>elementos influyentes clave</b> (<i>key influencers</i>), ordena qué características suben más un resultado y busca combinaciones. Los dos dicen dónde ocurre algo, no por qué: eso hay que ir a preguntarlo.',
  resumen: 'Parte el problema por ramas hasta el grupo que lo concentra, y comprueba que no sea diminuto.',
  llamadas: [{ texto: 'Las devoluciones han subido y no sé si es una tienda, una marca o una talla.', porque: 'El árbol de descomposición va abriendo el dato por cada una hasta dar con el foco.' }],
  origen: ['BI 4', 'BI 13'],
};
export async function prueba(t) {
  await t.toca_barra(0); await t.pulsa('Llamar a este grupo'); await t.espera_falla(); await t.pulsa('Volver un paso');
  await t.elige('Partir por', 'contrato'); await t.toca_barra(0); await t.elige('Partir por', 'antig'); await t.toca_barra(0); await t.elige('Partir por', 'tel'); await t.toca_barra(0);
  await t.pulsa('Llamar a este grupo'); await t.espera_gana();
}
