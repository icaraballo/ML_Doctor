import { arbitro } from './_comun.js';
const PERDER = 200, LLAMAR = 25;
export default {
  id: 'ml-umbral', titulo: '¿A quién llamo antes de que se vaya?', nivel: 2, requisitos: ['ml-logistica'],
  persona: { nombre: 'Marta', oficio: 'jefa de atención al cliente', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'El programa me da la probabilidad de que cada cliente se vaya. Llamar me cuesta 25 €. Perder a uno, 200. Me dijeron que llamara a partir del 50 %, y se me sigue yendo gente.',
  explicacion: [
    'Cada bolita es un cliente. Arriba, los que se fueron; abajo, los que se quedaron. Mueve la raya: <b>llamas a todos los que caen a la derecha</b>.',
    'Hay dos formas de equivocarse: llamar a quien no se iba, y no llamar a quien sí. Aquí no cuestan lo mismo.',
  ],
  reto: { texto: 'Que el mes cueste menos de 1.200 €', pista: 'Si perder un cliente cuesta ocho llamadas, compensa llamar aunque dudes bastante.' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(31), G = Array.from({ length: 90 }, (_, i) => { const c = i < 24 ? 1 : 0; return [api.mate.sigmoide((c ? .75 : -1.9) + u.normal() * 1.15), c, u()]; }); let corte = .5;
    const g = api.grafico(el, { x: [0, 1], y: [0, 2], ejeX: 'probabilidad de irse, según el programa', ejeY: 'arriba, se fueron', alto: 210 });
    const cif = api.cifras(el, [{ id: 'p', etiqueta: 'de los que llamas, se iban', valor: '' }, { id: 'r', etiqueta: 'de los que se iban, llamas a', valor: '' }, { id: 'l', etiqueta: 'llamadas', valor: '' }, { id: 'f', etiqueta: 'se te escapan', valor: '' }]);
    const m = () => api.mate.confusion(G.map(x => x[0]), G.map(x => x[1]), corte), gasto = c => c.FN * PERDER + (c.TP + c.FP) * LLAMAR;
    const pinta = () => {
      const c = m(); g.limpiar(); g.rect(corte, 0, 1, 2, { c: 'e' });
      g.puntos(G.map(([p, k, h]) => [p, k ? 1.15 + h * .75 : .1 + h * .75, k ? 'a' : 'b']), { r: 5 });
      cif.poner('p', `${api.num(c.P, 0)} %`); cif.poner('r', `${api.num(c.R, 0)} %`); cif.poner('l', c.TP + c.FP); cif.poner('f', c.FN);
    };
    api.deslizador(el, { etiqueta: 'Llamar a partir de', min: .02, max: .98, paso: .02, valor: corte, formato: v => api.pct(v), cambia: v => { corte = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Cerrar el mes', pulsa: () => {
      const c = m(), t = gasto(c), det = `${c.TP + c.FP} llamadas y ${c.FN} ${c.FN === 1 ? 'cliente perdido' : 'clientes perdidos'}: ${api.euros(t)}.`;
      if (t < 1200) return a.gana(`${det} Con el corte del 50 % eran ${api.euros((() => { const q = api.mate.confusion(G.map(x => x[0]), G.map(x => x[1]), .5); return gasto(q); })())}. El programa es el mismo; ha cambiado la raya.`);
      a.falla(`${det} ${c.FN * PERDER > (c.TP + c.FP) * LLAMAR ? 'Casi todo el gasto viene de los que se te escapan.' : `Has hecho ${c.FP} llamadas a gente que no se iba a ningún sitio.`}`);
    } });
  },
  nombre: { es: 'Umbral, precisión y recall', en: 'threshold, precision, recall', texto: 'La raya es el umbral. Precisión: de los que marcas, cuántos lo eran. Recall o exhaustividad: de los que lo eran, cuántos encuentras.' },
  formula: 'precisión = TP / (TP + FP)<br>recall = TP / (TP + FN)<br>F1 = 2 · P · R / (P + R)',
  mas: 'Los cuatro casos forman la <b>matriz de confusión</b>: aciertas un sí (TP), aciertas un no (TN), falsa alarma (FP) y se te escapa (FN). F1 junta precisión y recall en un número, y castiga que una de las dos sea muy baja.',
  resumen: 'El umbral se elige mirando qué error sale más caro. El 50 % no tiene nada de especial.',
  llamadas: [{ texto: 'Mi detector de incendios solo salta si está seguro al 50 %. Ayer se quemó la cocina y no avisó. ¿Qué cambio?', porque: 'No hace falta otro detector: basta con que avise antes.' },
    { texto: 'El antirrobo pita con todo el mundo y la gente ya ni se gira. ¿Compro otro?', porque: 'Primero prueba a subir la raya a partir de la que salta.' }],
  origen: ['ml-04'],
};
export async function prueba(t) {
  await t.pulsa('Cerrar el mes'); await t.espera_falla();
  await t.desliza('Llamar a partir de', .24); await t.pulsa('Cerrar el mes'); await t.espera_gana();
}
