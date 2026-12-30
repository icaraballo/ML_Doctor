const CAN = [['Loma suave', 3], ['Barranco', 30], ['Desfiladero', 3000]], INI = [-8, 2.4], PASOS = 80;
export function bajar(modo, alfa, b) {
  let w = [...INI], m = [0, 0], s = [0, 0]; const cam = [[...w]];
  for (let t = 1; t <= PASOS; t++) { const g = [w[0], b * w[1]];
    for (let k = 0; k < 2; k++) { m[k] = .9 * m[k] + .1 * g[k];
      if (modo === 'inercia') w[k] -= alfa * m[k];
      else if (modo === 'freno') { s[k] = .9 * s[k] + .1 * g[k] ** 2; w[k] -= alfa * g[k] / (Math.sqrt(s[k]) + 1e-8); }
      else if (modo === 'ambos') { s[k] = .999 * s[k] + .001 * g[k] ** 2; w[k] -= alfa * (m[k] / (1 - .9 ** t)) / (Math.sqrt(s[k] / (1 - .999 ** t)) + 1e-8); }
      else w[k] -= alfa * g[k]; }
    cam.push([...w]); if (Math.hypot(...w) > 1e3) return { cam, roto: t }; }
  return { cam, dist: Math.max(...cam.slice(-5).map(p => Math.hypot(...p))) };
}
export default {
  id: 'ia-optimizar', titulo: 'La bola en el barranco', nivel: 3, requisitos: ['ml-gradiente', 'ia-lotes'],
  persona: { nombre: 'Iker', oficio: 'guía de descensos', aspecto: { pelo: 'corto', barba: true, gorro: 'casco' } },
  gancho: 'Bajo grupos por tres valles muy distintos. Lo que va bien en la loma suave, en el desfiladero me estampa contra la pared. No quiero un ajuste para cada sitio.',
  explicacion: [
    'En un valle estrecho, la cuesta más fuerte apunta a la <b>pared de enfrente</b>, no al fondo. Por eso el descenso normal rebota.',
    'Dos ideas ayudan: coger <b>inercia</b>, para que los rebotes se anulen entre sí, y <b>frenar</b> en la dirección donde la cuesta es más fuerte.',
  ],
  reto: { texto: 'Con el mismo método y el mismo paso, llega al fondo de los tres valles', pista: 'En el desfiladero la pared es mil veces más empinada que en la loma. Hace falta algo que frene justo ahí.' },
  montar(el, api) {
    let modo = 'normal', alfa = .1;
    const gs = CAN.map(([n]) => { api.texto(el, `<b>${n}</b>`); return api.grafico(el, { x: [-9, 3], y: [-3, 3], alto: 150, titulo: n }); });
    const pinta = (i, cam, c = 'a') => { const g = gs[i], b = CAN[i][1]; g.limpiar(); [1, 3, 6, 10].forEach(r => g.linea(Array.from({ length: 49 }, (_, k) => [r * Math.cos(k * Math.PI / 24), r / Math.sqrt(Math.min(b, 60)) * Math.sin(k * Math.PI / 24)]), { c: 'suave', ancho: 1 })); g.linea(cam, { c, ancho: 2 }); g.puntos([[0, 0]], { c: 'bien', r: 6 }); g.puntos([cam.at(-1)], { c: 'acento', r: 7 }); };
    const cero = () => CAN.forEach((_, i) => pinta(i, [INI])); cero();
    api.opciones(el, { etiqueta: 'Cómo bajas', valor: modo, cambia: v => { modo = v; cero(); }, opciones: [['normal', 'Cuesta abajo sin más'], ['inercia', 'Con inercia'], ['freno', 'Con freno en lo empinado'], ['ambos', 'Inercia y freno']] });
    api.opciones(el, { etiqueta: 'Largo del paso', valor: alfa, cambia: v => { alfa = v; cero(); }, opciones: [.01, .03, .1, .3, 1].map(v => [v, api.num(v, v < .1 ? 2 : v < 1 ? 1 : 0)]) });
    api.boton(el, { texto: 'Bajar los tres', pulsa: async () => {
      const R = CAN.map(q => bajar(modo, alfa, q[1]));
      for (let k = 2; k <= PASOS + 1; k += 5) { R.forEach((r, i) => pinta(i, r.cam.slice(0, k))); await api.espera(30); }
      R.forEach((r, i) => pinta(i, r.cam, r.dist < .4 ? 'bien' : 'mal'));
      const mal = R.findIndex(r => !(r.dist < .4));
      if (mal < 0) return api.gana('Los tres, sin tocar nada entre uno y otro. El freno se adapta solo a cada pared.');
      const r = R[mal], n = CAN[mal][0].toLowerCase(), bien = R.filter(q => q.dist < .4).length;
      api.falla((r.roto ? `En ${mal === 0 ? 'la' : 'el'} ${n} sales disparado en el paso ${r.roto}.` : `En ${mal === 0 ? 'la' : 'el'} ${n} te quedas a ${api.num(r.dist, 2)} del fondo después de ${PASOS} pasos.`) + ` Llegas en ${bien} de 3.`);
    } });
  },
  nombre: { es: 'Adam', en: 'Adam = momentum + RMSprop', texto: 'La inercia se llama <b>momentum</b>. El freno que se adapta, <b>RMSprop</b>. Los dos juntos son <b>Adam</b>, la primera opción de casi todo el mundo.' },
  formula: 'v = β · v + (1 − β) · gradiente',
  mas: 'Esa fórmula es una <b>media ponderada exponencial</b>: con β = 0,9, cada paso es un 90 % de lo que llevabas y un 10 % de lo nuevo. En Adam se usan dos, con β₁ = 0,9 y β₂ = 0,999, y casi nunca se tocan. Como al principio las medias arrancan en cero, se corrigen (<b>bias correction</b>). <b>AdamW</b> es Adam con la regularización aparte, y es lo habitual al entrenar Transformers.',
  resumen: 'Si no sabes qué optimizador usar, empieza por Adam: aguanta terrenos muy distintos.',
  llamadas: [{ texto: 'Mi entrenamiento va en zigzag: rebota de lado a lado y casi no avanza. Y si acorto el paso, no llega nunca.', porque: 'La inercia anula los rebotes y el freno acorta el paso solo donde hace falta.' }],
  origen: ['c1-04', 'c1-05', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Bajar los tres'); await t.espera_falla();
  await t.elige('Cómo bajas', 'ambos'); await t.elige('Largo del paso', .3); await t.pulsa('Bajar los tres'); await t.espera_gana();
}
