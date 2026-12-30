import { arbitro, logistica } from './_comun.js';
function datos(u, n) { const X = [], y = []; for (let i = 0; i < n; i++) { const c = i % 50 === 0 ? 1 : 0; X.push([(c ? 1.75 : 0) + u.normal(), (c ? 1.5 : 0) + u.normal()]); y.push(c); } return { X, y }; }
export default {
  id: 'ml-raros', titulo: 'Acierta el 98 % y no sirve de nada', nivel: 3, requisitos: ['ml-umbral'],
  persona: { nombre: 'Óscar', oficio: 'responsable de una tienda por internet', aspecto: { pelo: 'corto', barba: true, gafas: true } },
  gancho: 'De cada 50 pedidos, uno es una estafa. Mi programa acierta el 98 % de las veces y me lo vendieron como una maravilla. Este mes me han colado 34 estafas de 40.',
  explicacion: [
    'Si dijera <b>siempre «pedido bueno»</b>, acertaría el 98 %. Y no pillaría ninguna estafa.',
    'Como ve tan pocas, casi no le importan. Puedes hacer que <b>equivocarse en una estafa cuente más</b> al entrenar.',
  ],
  reto: { texto: 'Pilla 30 de las 40 estafas revisando 250 pedidos como mucho', pista: 'Sube lo que pesa cada estafa, pero mira cuántos pedidos buenos acabas revisando.' },
  montar(el, api) {
    const a = arbitro(api), T = datos(api.azar(4), 1500), N = datos(api.azar(8), 2000); let p = 1, b;
    api.deslizador(el, { etiqueta: 'Cada estafa cuenta como', min: 1, max: 100, paso: 1, valor: 1, formato: v => v === 1 ? '1 pedido' : `${v} pedidos`, cambia: v => { p = v; mira(); } });
    const cif = api.cifras(el, [{ id: 'a', etiqueta: 'aciertos', valor: '' }, { id: 'e', etiqueta: 'estafas pilladas de 40', valor: '' }, { id: 'r', etiqueta: 'pedidos que revisas', valor: '' }]);
    const g = api.mapa(el, { x: [-3, 5], y: [-3, 5], f: () => .5, puntos: [...N.X.slice(0, 700).map((x, i) => [x[0], x[1], N.y[i]]).sort((q, w) => q[2] - w[2])], ejeX: 'importe', ejeY: 'prisa por el envío' });
    const entrena = () => { const m = logistica(T.X, T.y, { pesoRaros: p, pasos: 120, alfa: 2 }); return { m, c: api.mate.confusion(N.X.map(m.f), N.y, .5) }; };
    const mira = () => { b = entrena(); g.poner({ f: b.m.f }); cif.poner('a', `${api.num(100 - b.c.fallo, 1)} %`); cif.poner('e', b.c.TP); cif.poner('r', b.c.TP + b.c.FP); };
    mira();
    api.boton(el, { texto: 'Dejarlo así este mes', pulsa: () => {
      const { c } = b, r = c.TP + c.FP;
      if (c.TP >= 30 && r <= 250) return a.gana(`Pilla ${c.TP} de 40 revisando ${r} pedidos. Ahora «acierta» el ${api.num(100 - c.fallo, 0)} %, menos que antes, y es mucho más útil.`);
      a.falla(c.TP < 30 ? `Acierta el ${api.num(100 - c.fallo, 1)} %, pero se le cuelan ${c.FN} estafas de 40. Le sale a cuenta no hacer caso a las raras.` : `Pilla ${c.TP}, pero te hace revisar ${r} pedidos. Te has pasado: ya ve estafas por todas partes.`);
    } });
  },
  nombre: { es: 'Clases desequilibradas', en: 'imbalanced classes, class weights', texto: 'Cuando lo que buscas es rarísimo, el porcentaje de aciertos engaña. Dar más peso a los raros es un remedio.' },
  mas: 'Otros remedios: repetir los casos raros (sobremuestreo), quitar de los normales (submuestreo) o mover el umbral, que aquí hace algo muy parecido. El remedio se aplica <b>solo al entrenar</b>: el examen tiene que conservar la proporción real. Y con pesos, las probabilidades dejan de ser de fiar.',
  resumen: 'Con casos raros no mires los aciertos: mira cuántos raros pillas y cuántas falsas alarmas cuesta.',
  llamadas: [{ texto: 'Una pieza de cada mil sale rota. Mi cámara acierta el 99,9 % y no ha encontrado ninguna. ¿Cómo puede ser?', porque: 'Diciendo siempre «está bien» se acierta el 99,9 %.' }],
  origen: ['ml-04', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Dejarlo así este mes'); await t.espera_falla();
  await t.desliza('Cada estafa cuenta como', 20); await t.pulsa('Dejarlo así este mes'); await t.espera_gana();
}
