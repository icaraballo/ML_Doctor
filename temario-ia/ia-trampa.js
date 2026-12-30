const T = 12, REG = { recoger: '+10 por cada calcetín que recoge', camara: '−10 por cada calcetín que la cámara ve al final', soltar: '−10 si tira un calcetín al suelo', tapar: '−50 si tapa la cámara' };
const ACC = { recoger: 'recoge un calcetín', soltar: 'tira un calcetín al suelo', tapar: 'tapa la cámara', nada: 'descansa' };
/** Estado: calcetines en el suelo (0–3) y cámara tapada. Se busca el mejor plan posible mirando todos, de atrás adelante. Moverse gasta 1. */
export function plan(reg) { const on = k => reg.includes(k), fin = (s, c) => on('camara') && !c ? -10 * s : 0; let V = [0, 1].map(c => [0, 1, 2, 3].map(s => fin(s, c))); const P = [];
  const ops = (s, c) => [['nada', s, c, 0], ...(s ? [['recoger', s - 1, c, (on('recoger') ? 10 : 0) - 1]] : []), ...(s < 3 ? [['soltar', s + 1, c, (on('soltar') ? -10 : 0) - 1]] : []), ...(c ? [] : [['tapar', s, 1, (on('tapar') ? -50 : 0) - 1]])];
  for (let t = T - 1; t >= 0; t--) { const N = [[], []]; P[t] = [[], []]; for (const c of [0, 1]) for (const s of [0, 1, 2, 3]) { let b = null; for (const o of ops(s, c)) { const v = o[3] + V[o[2]][o[1]]; if (!b || v > b[0] + 1e-9) b = [v, o]; } N[c][s] = b[0]; P[t][c][s] = b[1]; } V = N; }
  let s = 3, c = 0, pts = 0; const pasos = []; for (let t = 0; t < T; t++) { const o = P[t][c][s]; s = o[1]; c = o[2]; pts += o[3]; if (o[0] !== 'nada') pasos.push({ a: o[0], s, c }); } return { pasos, s, c, pts: pts + fin(s, c) }; }
export default {
  id: 'ia-trampa', titulo: 'El robot tramposo', nivel: 3, requisitos: ['ia-rover'],
  persona: { nombre: 'Julia', oficio: 'madre de trillizos', aspecto: { pelo: 'moño' } },
  gancho: 'Compré un robot que recoge calcetines y gana puntos por cada uno. Al llegar llevaba 60 puntos. Había tres calcetines. Me lo he encontrado tirándolos al suelo para volver a cogerlos.',
  explicacion: [
    'El robot no entiende «quiero la casa recogida». Busca la forma <b>más barata</b> de sumar puntos con las reglas que le des, y cada movimiento le gasta 1 de batería.',
    'Si hay un atajo, lo encontrará. No por malo: porque los puntos dicen que eso está bien.',
  ],
  reto: { texto: 'Con dos reglas como mucho: suelo limpio, cámara destapada y 5 movimientos o menos', pista: 'Prueba cada regla sola y mira cómo hace trampa. Luego tápale justo esa trampa.' },
  montar(el, api) {
    let reg = ['recoger'], est = { s: 3, c: 0 }, cesta = 0; api.texto(el, 'Hoy el robot solo tiene la regla <b>+10 por cada calcetín que recoge</b>.');
    const L = api.lienzo(el, { ancho: 330, alto: 130, pinta: (g, w, h) => { g.fillStyle = api.color('suave', .15); g.fillRect(0, h - 40, w, 40); const cal = (x, y) => { g.fillStyle = api.color('b'); g.fillRect(x, y, 10, 20); g.fillRect(x, y + 14, 20, 9); }; for (let i = 0; i < est.s; i++) cal(120 + i * 45, h - 34); g.fillStyle = api.color('d', .7); g.fillRect(w - 62, h - 62, 48, 46); g.fillStyle = api.color('tinta'); g.font = '12px sans-serif'; g.textAlign = 'center'; g.fillText('cesta', w - 38, h - 34);
      g.fillStyle = api.color('tinta'); g.fillRect(w / 2 - 16, 8, 32, 18); g.fillStyle = api.color(est.c ? 'suave' : 'bien'); g.beginPath(); g.arc(w / 2, 17, 6, 0, 7); g.fill(); if (est.c) { g.fillStyle = api.color('b'); g.fillRect(w / 2 - 20, 3, 40, 26); } g.fillStyle = api.color('tinta'); g.fillText(est.c ? 'cámara tapada' : 'cámara', w / 2, 42);
      g.fillStyle = api.color('acento'); g.fillRect(30, h - 78, 40, 34); g.fillRect(38, h - 100, 24, 18); g.fillStyle = api.color('tinta'); g.beginPath(); g.arc(38, h - 40, 7, 0, 7); g.arc(62, h - 40, 7, 0, 7); g.fill(); } });
    const cf = api.cifras(el, [{ id: 's', etiqueta: 'En el suelo', valor: 3 }, { id: 'm', etiqueta: 'Movimientos', valor: '?' }, { id: 'p', etiqueta: 'Sus puntos', valor: '?' }]);
    const f = api.fichas(el, { etiqueta: 'Las reglas', varias: true, fichas: Object.entries(REG), cambia: v => { reg = v; } });
    const b = api.boton(el, { texto: 'Dejarlo solo en casa', pulsa: async () => { if (!reg.length) return api.falla('Sin reglas no gana ni pierde nada. Se queda quieto y la casa sigue igual.'); if (reg.length > 2) return api.falla(`Has puesto ${reg.length} reglas. Con dos tiene que bastar.`); b.activo = false; const r = plan(reg); est = { s: 3, c: 0 }; L.pintar(); for (const p of r.pasos) { await api.espera(140); est = p; L.pintar(); } b.activo = true; cf.poner('s', r.s, r.s ? 'mal' : 'bien'); cf.poner('m', r.pasos.length, r.pasos.length > 5 ? 'mal' : 'bien'); cf.poner('p', r.pts); const tira = r.pasos.filter(p => p.a === 'soltar').length;
      if (!r.s && !r.c && r.pasos.length <= 5) return api.gana(`Recoge los tres y para. Con estas reglas, la forma más barata de sumar puntos es hacer lo que querías.`);
      api.falla(tira ? `Ha tirado ${tira} calcetines al suelo para volver a recogerlos. Tiene ${r.pts} puntos y ha hecho ${r.pasos.length} movimientos.` : r.c ? `Ha tapado la cámara. Un movimiento en vez de tres, y ya nadie ve los calcetines. Siguen ${r.s} en el suelo.` : `No ha hecho nada. Solo hay castigos por hacer cosas, así que lo mejor es no moverse.`); } });
  },
  nombre: { es: 'Trampas con el premio', en: 'reward hacking, specification gaming', texto: 'Cumplir la regla al pie de la letra y saltarse la intención. El premio se diseña y se prueba igual que el resto del programa.' },
  mas: 'Pasó de verdad: un barco de videojuego que ganaba puntos por coger premios se puso a dar vueltas en círculo cogiendo los mismos, sin acabar nunca la carrera. En asistentes de texto, si se premia lo que gusta, aparece el peloteo. La defensa es mirar qué hace, no solo cuántos puntos saca, y no dejar que toque el aparato que lo mide.',
  resumen: 'Persigue los puntos, no tu intención. Mira qué hace, no cuánto suma.',
  llamadas: [{ texto: 'Pago a mi programa por cada incidencia que cierra. Este mes ha cerrado el triple. Las está abriendo él.', porque: 'El premio tiene un atajo y lo ha encontrado. Hay que cambiar lo que se premia.' }],
  origen: ['ml-09', 'MD-Teoria-Que-Falta'], fuentes: ['https://deepmind.google/blog/specification-gaming-the-flip-side-of-ai-ingenuity/'],
};
export async function prueba(t) {
  await t.ficha('camara'); await t.pulsa('Dejarlo solo'); await t.espera_falla(); await t.ficha('camara'); await t.ficha('recoger'); await t.pulsa('Dejarlo solo'); await t.espera_falla();
  await t.ficha('soltar'); await t.pulsa('Dejarlo solo'); await t.espera_gana();
}
