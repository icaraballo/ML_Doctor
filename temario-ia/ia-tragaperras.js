const P = [.08, .14, .25], LETR = ['Pan recién hecho', '¡Entra ya!', 'Hoy, torrijas'], DIAS = 1000;
/** Repite 300 veces mil clientes: eps de probar; baja = si va probando menos cada vez. */
export function corre(azar, eps, baja, rep = 300) { const u = azar(5), curva = Array(20).fill(0); let tot = 0, mal = 0; for (let r = 0; r < rep; r++) { const n = [0, 0, 0], g = [0, 0, 0], M = [0, 0, 0], ord = [0, 1, 2].map(i => (i + r) % 3); let s = 0; for (let t = 0; t < DIAS; t++) { const e = baja ? Math.min(1, eps * 60 / (t + 1)) : eps; const mejor = ord.reduce((a, b) => (n[b] ? g[b] / n[b] : .001) > (n[a] ? g[a] / n[a] : .001) ? b : a), k = u() < e ? Math.floor(u() * 3) : mejor, x = u() < P[k] ? 1 : 0; n[k]++; g[k] += x; M[k]++; s += x; if (k === 2) curva[Math.floor(t / 50)] += 1 / 50 / rep; } tot += s / rep; if (M.indexOf(Math.max(...M)) !== 2) mal++; } return { tot, mal: mal / rep, curva }; }
export default {
  id: 'ia-tragaperras', titulo: '¿Pruebo o me quedo?', nivel: 2, requisitos: ['ml-metricas'],
  persona: { nombre: 'Amparo', oficio: 'panadera', aspecto: { pelo: 'moño', gorro: 'cocina' } },
  gancho: 'Tengo tres carteles para la puerta. El primer día entraron dos con uno y ya no lo he quitado. ¿Y si otro funciona mejor? Pero cada rato que pruebo uno malo, pierdo clientes.',
  explicacion: [
    'Hay que repartirse entre <b>quedarse</b> con el que mejor va y <b>probar</b> los otros por si acaso.',
    'Si no pruebas nunca, te quedas con el primero que tuvo suerte. Si pruebas siempre, desperdicias lo que ya sabes.',
  ],
  reto: { texto: 'De 1.000 personas que pasan, que entren al menos 229 de media', pista: 'El mejor cartel da 250. Una cantidad fija de pruebas se queda corta. ¿Hace falta probar lo mismo el último día que el primero?' },
  montar(el, api) {
    let e = 0, baja = false; const V = []; const cf = api.cifras(el, [{ id: 'n', etiqueta: 'Entran de media' }, { id: 'm', etiqueta: 'Se queda con uno peor' }]);
    const g = api.grafico(el, { x: [0, 1000], y: [0, 100], ejeX: 'gente que ha pasado', ejeY: '% de veces que pone el mejor cartel', alto: 210 });
    const pinta = () => { g.limpiar(); V.forEach((r, i) => { const u = i === V.length - 1; g.linea(r.curva.map((y, k) => [k * 50 + 25, y * 100]), { c: u ? 'acento' : 'suave', ancho: u ? 3 : 1.5 }); }); };
    const cambia = () => { cf.poner('n', '?'); cf.poner('m', '?'); };
    api.deslizador(el, { etiqueta: 'De cada 100 personas, con cuántas pruebas al azar', min: 0, max: 100, valor: 0, cambia: v => { e = v / 100; cambia(); } });
    api.interruptor(el, { etiqueta: 'Ir probando cada vez menos', cambia: v => { baja = v; cambia(); } }); cambia();
    api.boton(el, { texto: 'Dejar pasar a 1.000 personas', pulsa: () => { const r = corre(api.azar, e, baja); V.push(r); if (V.length > 4) V.shift(); pinta(); const ok = r.tot >= 229; cf.poner('n', api.num(r.tot, 0), ok ? 'bien' : 'mal'); cf.poner('m', api.pct(r.mal), r.mal < .1 ? 'bien' : 'mal');
      if (ok) return api.gana(`Entran ${api.num(r.tot, 0)}. Al principio prueba de todo y luego casi siempre pone «${LETR[2]}», que es el bueno.`);
      api.falla(`Entran ${api.num(r.tot, 0)}. ${e === 0 ? `Sin probar, se queda para siempre con el primero que tuvo suerte. En el ${api.pct(r.mal)} de los casos no era el mejor.` : !baja && e > .3 ? 'Ya sabe cuál es el bueno y sigue poniendo los malos una y otra vez.' : !baja ? 'Va mejor, pero hasta el último cliente sigue gastando el mismo rato en probar.' : r.mal > .1 ? 'Ha dejado de probar demasiado pronto, antes de estar seguro.' : 'Prueba demasiado rato antes de decidirse.'}`); } });
    api.texto(el, '<small>Se repite 300 veces y se hace la media, para que no dependa de la suerte. En gris, tus intentos anteriores.</small>');
  },
  nombre: { es: 'Explorar o explotar', en: 'exploration vs. exploitation, ε-greedy', texto: 'La parte de veces que prueba al azar se llama <b>épsilon</b> (ε). Quedarse con el mejor es la opción <b>voraz</b> (greedy). El problema es el del <b>bandido de varios brazos</b>, por las tragaperras.' },
  formula: 'con probabilidad ε, al azar; si no, el mejor hasta ahora',
  mas: 'Es la alternativa a una prueba A/B: en vez de repartir a medias hasta el final, va mandando más gente a lo que funciona. Hay maneras más finas de probar, como dar ventaja a lo que menos conoces (<b>UCB</b>) o sortear según lo seguro que estás (<b>Thompson</b>). El primer cartel del día que solo parece bueno por suerte es la trampa de siempre.',
  resumen: 'Al principio prueba mucho; cuando ya sabes, prueba poco. Nunca cero desde el inicio.',
  llamadas: [{ texto: 'Tengo cinco portadas para mi revista digital y miles de visitas al día. Quiero encontrar la buena sin enseñar las malas a la mitad de la gente.', porque: 'Un bandido va mandando más visitas a la que mejor funciona mientras sigue probando las otras un poco.' }],
  origen: ['ml-09'],
};
export async function prueba(t) {
  await t.pulsa('Dejar pasar'); await t.espera_falla(); await t.desliza('De cada 100', 10); await t.pulsa('Dejar pasar'); await t.espera_falla();
  await t.cambia('Ir probando'); await t.desliza('De cada 100', 40); await t.pulsa('Dejar pasar'); await t.espera_gana();
}
