const LEE = ['el café que despierta tu mañana', 'el café que abraza tu tarde', 'el café que llena la casa', 'el café de la mañana', 'un sorbo que despierta sonrisas', 'un sorbo que calienta la tarde', 'un sorbo de calma', 'un café de casa', 'un café que abraza la mañana', 'el café que calienta sonrisas', 'un sorbo que abraza', 'la tarde merece un café', 'la casa sabe a calma', 'tu mañana empieza con café', 'tu mañana merece un sorbo', 'tu mañana merece un café', 'tu tarde merece calma', 'la tarde sabe a café', 'la tarde sabe a casa', 'la casa huele a café', 'la mañana huele a casa', 'tu tarde empieza con un sorbo'];
const FIN = '.', B = {}, VOC = [...new Set(LEE.join(' ').split(' ')), FIN]; LEE.forEach(f => { const w = [...f.split(' '), FIN]; w.forEach((x, i) => { const k = w.slice(Math.max(0, i - 2), i).join(' '); (B[k] ||= {})[x] = (B[k][x] || 0) + 1; }); });
/** Lo que puede venir detrás de las dos últimas palabras. Una pizca de probabilidad a todo lo demás, como hacen los de verdad. */
export function siguiente(ant, T, tope) { const c = B[ant] || {}, tot = Object.values(c).reduce((s, x) => s + x, 0) || 1; let L = VOC.map(w => [w, .8 * (c[w] || 0) / tot + .2 / VOC.length, !!c[w]]).map(([w, p, v]) => [w, p ** (1 / Math.max(T, .02)), v]); const S = L.reduce((s, x) => s + x[1], 0); L = L.map(([w, p, v]) => [w, p / S, v]).sort((a, b) => b[1] - a[1]); if (tope < 1) { let s = 0; L = L.filter(x => { const dentro = s < tope; s += x[1]; return dentro; }); const z = L.reduce((a, x) => a + x[1], 0); L = L.map(([w, p, v]) => [w, p / z, v]); } return L; }
export function escribe(azar, T, tope, n = 12) { const u = azar(29), F = []; for (let k = 0; k < n; k++) { const w = []; let mal = false; while (w.length < 9) { let z = u(); const L = siguiente(w.slice(-2).join(' '), T, tope), x = L.find(q => (z -= q[1]) <= 0) || L[0]; if (!x[2]) mal = true; if (x[0] === FIN) break; w.push(x[0]); } F.push({ t: w.join(' ') || '(nada)', mal }); } return F; }
export default {
  id: 'ia-siguiente', titulo: '¿Qué palabra viene ahora?', nivel: 2, requisitos: ['ml-multiclase', 'ia-tokens'],
  persona: { nombre: 'Rafa', oficio: 'publicista', aspecto: { pelo: 'largo', barba: true } },
  gancho: 'Le pedí al programa doce lemas para un café y me repetía los mismos tres. Le subí la imaginación y me salió «tu huele sonrisas de de». Ni tanto ni tan calvo.',
  explicacion: [
    'Solo hace una cosa: mirar lo escrito y calcular qué palabra puede venir ahora. <b>Sortea una</b>, la añade y vuelve a empezar.',
    'La <b>temperatura</b> reparte los boletos. Fría, casi todos para la favorita. Caliente, a casi todas por igual, también a las que no pegan nada. Y puedes <b>quitar del bombo</b> las raras.',
  ],
  reto: { texto: 'Doce lemas: al menos 10 distintos y ninguno disparatado', pista: 'Con frío se repite y con calor desvaría. ¿Y si das juego a las buenas y quitas a las raras?' },
  montar(el, api) {
    let T = .1, tope = 1, ant = 'el café';
    api.opciones(el, { etiqueta: 'Mira qué puede venir detrás de…', opciones: ['el café', 'un sorbo', 'tu mañana', 'la tarde'].map(w => [w, w]), valor: ant, cambia: v => { ant = v; ver(); } });
    const b = api.barras(el, { datos: Array(6).fill(0).map((_, i) => ['·' + i, 0]), max: 100, formato: v => api.num(v, 0) + ' %' });
    const ver = () => { const L = siguiente(ant, T, tope), D = L.slice(0, 5).map(([w, p, v]) => [w === FIN ? '(punto final)' : w, p * 100, v ? 'a' : 'mal']); const r = L.slice(5); if (r.length) D.push([`otras ${r.length}`, r.reduce((s, x) => s + x[1], 0) * 100, 'suave']); b.poner(D); };
    api.deslizador(el, { etiqueta: 'Temperatura', min: 0, max: 2, paso: .1, valor: T, formato: v => api.num(v, 1), cambia: v => { T = v; ver(); } });
    api.deslizador(el, { etiqueta: 'Dejar en el bombo solo las que suman', min: 10, max: 100, paso: 5, valor: 100, formato: v => v + ' %', cambia: v => { tope = v / 100; ver(); } }); ver();
    const t = api.tabla(el, { columnas: ['Lo que ha escrito', ''], filas: [] });
    api.boton(el, { texto: 'Escribir doce lemas', pulsa: () => { const F = escribe(api.azar, T, tope), d = new Set(F.map(f => f.t)).size, m = F.filter(f => f.mal); t.poner({ filas: F.map((f, i) => [f.t, f.mal ? 'disparate' : F.findIndex(x => x.t === f.t) < i ? 'repetido' : 'vale']) });
      if (d >= 10 && !m.length) return api.gana(`${d} distintos y todos se pueden leer. Reparte juego entre las palabras buenas, y las raras ni entran en el sorteo.`);
      api.falla(m.length ? `${m.length === 1 ? 'Hay un disparate' : `Hay ${m.length} disparates`}: «${m[0].t}». Alguna vez le ha tocado el boleto a una palabra que no pegaba.` : `Solo ${d} ${d === 1 ? 'distinto' : 'distintos'}. La favorita se lleva casi todos los boletos.`); } });
  },
  nombre: { es: 'Modelo de lenguaje y temperatura', en: 'language model, temperature, top-p, top-k', texto: 'Predecir la palabra siguiente es ser un <b>modelo de lenguaje</b>. Quedarse con las que suman un tanto por ciento es <b>top-p</b>; con las K primeras, <b>top-k</b>.' },
  formula: 'p(i) = e<sup>z(i)/T</sup> / Σ e<sup>z(j)/T</sup>',
  mas: 'Este solo mira las dos palabras anteriores y ha leído veintidós frases. Uno grande mira cientos de páginas y ha leído buena parte de internet, pero el sorteo final es el mismo. Por eso a la misma pregunta puede contestar distinto. Para sacar datos de una factura se usa temperatura baja; para buscar ideas, más alta. Cuánto le sorprende un texto se mide con la <b>perplejidad</b>.',
  resumen: 'Sortea la palabra siguiente. La temperatura reparte los boletos.',
  llamadas: [{ texto: 'Uso un asistente para inventar nombres de helados y siempre me propone los mismos tres.', porque: 'La favorita se lleva casi todos los boletos. Hay que subirle la temperatura.' }, { texto: 'Mi programa saca el total de las facturas. Con la misma factura, a veces me da un número y a veces otro.', porque: 'Está sorteando. Para eso conviene la temperatura al mínimo.' }],
  origen: ['c5-01', 'c5-03'],
};
export async function prueba(t) {
  await t.pulsa('Escribir doce'); await t.espera_falla(); await t.desliza('Temperatura', 2); await t.pulsa('Escribir doce'); await t.espera_falla();
  await t.desliza('Temperatura', 1); await t.desliza('Dejar en el bombo', 75); await t.pulsa('Escribir doce'); await t.espera_gana();
}
