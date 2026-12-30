// [x0, y0, x1, y1, seguridad, coche real al que apunta (0 = ninguno)]
const CAJAS = [[8, 20, 34, 42, .92, 1], [10, 22, 37, 44, .81, 1], [6, 17, 31, 40, .64, 1], [44, 30, 70, 52, .88, 2], [46, 32, 73, 55, .74, 2], [57, 33, 84, 55, .83, 3], [59, 31, 87, 53, .69, 3], [78, 72, 94, 84, .31, 0], [12, 70, 24, 82, .22, 0]];
const area = b => (b[2] - b[0]) * (b[3] - b[1]);
export const iou = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]), i = Math.max(0, w) * Math.max(0, h); return i / (area(a) + area(b) - i); };
export function limpiar(umbral, minimo, regla = 'segura') { let q = CAJAS.filter(b => b[4] >= minimo).sort((a, b) => regla === 'segura' ? b[4] - a[4] : area(b) - area(a)); const r = []; while (q.length) { const m = q.shift(); r.push(m); q = q.filter(b => iou(m, b) <= umbral); } return r; }
export default {
  id: 'ia-cajas', titulo: 'Tres coches, nueve multas', nivel: 3, requisitos: ['ia-filtro', 'ml-umbral'],
  persona: { nombre: 'Toni', oficio: 'encargado de un aparcamiento', aspecto: { pelo: 'calvo', barba: true } },
  gancho: 'Hay tres coches y la cámara ve nueve. Me ha puesto tres multas al mismo y otra a una papelera. Y si le digo que no repita, se come el que está pegado al de al lado.',
  explicacion: [
    'El detector propone muchas cajas, cada una con lo <b>seguro</b> que está. Se coge la más segura y se borran las que se <b>solapan</b> mucho con ella. Y se repite con las que quedan.',
    'El solape va de 0 a 1: lo que comparten las dos cajas entre todo lo que ocupan juntas.',
  ],
  reto: { texto: 'Que quede una caja por coche: tres, ni una más', pista: 'Los dos coches de la derecha se tapan un poco. Mira cuánto solapan y deja el límite por encima de eso. La papelera es otro problema.' },
  montar(el, api) {
    let u = .1, m = 0, sel = []; const g = api.grafico(el, { x: [0, 100], y: [10, 90], alto: 300, titulo: 'El aparcamiento visto desde arriba' });
    const pinta = () => { const r = limpiar(u, m); g.limpiar(); CAJAS.forEach(b => { const s = r.includes(b); g.rect(b[0], b[1], b[2], b[3], { c: s ? 'acento' : 'suave', relleno: s }); }); g.puntos(CAJAS.map((b, i) => [b[0] + (i % 2 ? 4 : 2), b[1] + (i % 3) * 5 + 3, sel.includes(i) ? 'tinta' : r.includes(b) ? 'acento' : 'suave']), { r: 5, toca: i => { sel = [...sel.slice(-1), i]; pinta(); if (sel.length === 2 && sel[0] !== i) api.decir(`Esas dos cajas solapan ${api.num(iou(CAJAS[sel[0]], CAJAS[sel[1]]), 2)}. Seguridad: ${api.pct(CAJAS[sel[0]][4])} y ${api.pct(CAJAS[i][4])}.`); else api.decir(`Seguridad de esta caja: ${api.pct(CAJAS[i][4])}. Toca otra para ver cuánto solapan.`); } }); r.forEach(b => g.texto((b[0] + b[2]) / 2, b[3] + 2, api.pct(b[4]), { ancla: 'centro', c: 'acento' })); c.poner('n', r.length, r.length === 3 ? '' : 'mal'); };
    api.texto(el, '<small>En rojo, las cajas que se quedan. Toca el punto de dos cajas para ver cuánto se solapan.</small>');
    const c = api.cifras(el, [{ id: 'n', etiqueta: 'Cajas que quedan' }]);
    api.deslizador(el, { etiqueta: 'Borrar si solapan más de', min: .05, max: .95, paso: .05, valor: u, cambia: v => { u = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Ignorar si está menos segura de', min: 0, max: .95, paso: .05, valor: m, formato: v => api.pct(v), cambia: v => { m = v; pinta(); } }); pinta();
    api.boton(el, { texto: 'Poner las multas', pulsa: () => { const r = limpiar(u, m), n = [0, 0, 0, 0]; r.forEach(b => n[b[5]]++); const rep = n.slice(1).filter(v => v > 1).length, falta = n.slice(1).filter(v => !v).length;
      if (!rep && !falta && !n[0]) return api.gana('Tres coches, tres cajas, y en cada uno la más segura. El que está pegado al de al lado se ha salvado.');
      if (falta) return api.falla(m > .8 ? `Con una seguridad mínima del ${api.pct(m)} has dejado fuera ${falta === 1 ? 'un coche' : `${falta} coches`}.` : `Falta un coche. El de la derecha solapa ${api.num(iou(CAJAS[3], CAJAS[5]), 2)} con su vecino y, con el límite en ${api.num(u, 2)}, lo ha borrado.`);
      if (rep) return api.falla(`Hay coches con dos multas. Sus cajas solapan más de 0,6; con el límite en ${api.num(u, 2)} no las borra.`);
      api.falla(`Los coches están bien, pero has multado a ${n[0] === 1 ? 'una papelera' : 'dos papeleras'}. La cámara no estaba nada segura de eso.`); } });
  },
  nombre: { es: 'Solape y supresión no máxima', en: 'IoU, non-max suppression (NMS)', texto: 'El solape se llama <b>intersección sobre unión</b> (IoU). Quedarse con la caja más segura y borrar las que la repiten es la supresión no máxima.' },
  formula: 'IoU = lo que comparten / lo que ocupan entre las dos',
  mas: 'El IoU también sirve para examinar al detector: se compara su caja con la real y se suele dar por buena a partir de 0,5. Ojo: manda la <b>seguridad</b>, no el solape; el solape solo dice cuáles sobran. Algunos detectores recientes, como YOLO26, traen también una salida entrenada para dar una sola caja por objeto, y ahí este paso no hace falta.',
  resumen: 'Quédate con la caja más segura y borra las que la repiten.',
  llamadas: [{ texto: 'Mi contador de ovejas dice que tengo 340. Tengo 80. A cada una le pinta cuatro o cinco recuadros.', porque: 'Son cajas repetidas de la misma oveja: se deja la más segura y se borran las que solapan mucho.' }],
  origen: ['c4-04', 'MD-Apuntes §3'], fuentes: ['https://docs.pytorch.org/vision/stable/generated/torchvision.ops.nms.html', 'https://docs.ultralytics.com/guides/end2end-detection'],
};
export async function prueba(t) {
  await t.pulsa('Poner las multas'); await t.espera_falla(); await t.desliza('Borrar si', .5); await t.pulsa('Poner las multas'); await t.espera_falla();
  await t.desliza('Ignorar si', .4); await t.pulsa('Poner las multas'); await t.espera_gana();
}
