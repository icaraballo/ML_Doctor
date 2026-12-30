import { pixeles } from './_comun.js';
const N = 32;
export function escena(azar) { const u = azar(6), R = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => { const a = Math.atan2(i - 17, j - 14); return Math.hypot(i - 17, j - 14) < 8.5 + 2 * Math.sin(3 * a) + 1.2 * Math.cos(5 * a) ? 1 : 0; })), F = R.map(f => f.map(v => (v ? .8 : .2) + u.normal() * .09)); for (let k = 0; k < 60; k++) { const i = Math.floor(u() * N), j = Math.floor(u() * N); if (!R[i][j] && Math.hypot(i - 17, j - 14) > 12) F[i][j] = .85; } return { R, F }; }
export function recortar(F, k, atajo) { const P = {}; F.forEach((f, i) => f.forEach((v, j) => { const q = `${Math.floor(i / k)},${Math.floor(j / k)}`; P[q] = (P[q] || 0) + v / (Math.min(k, N - Math.floor(i / k) * k) * Math.min(k, N - Math.floor(j / k) * k)); })); return F.map((f, i) => f.map((v, j) => { const c = P[`${Math.floor(i / k)},${Math.floor(j / k)}`]; return (atajo && k > 1 ? c > .3 && v > .5 : c > .5) ? 1 : 0; })); }
export const acierto = (A, B) => { let i = 0, u = 0; A.forEach((f, a) => f.forEach((v, b) => { i += v & B[a][b]; u += v | B[a][b]; })); return i / u; };
export default {
  id: 'ia-pixel', titulo: 'Recortar por la línea', nivel: 4, requisitos: ['ia-tamanos', 'ia-cajas'],
  persona: { nombre: 'Ismael', oficio: 'agente forestal', aspecto: { pelo: 'corto', gorro: 'gorra' } },
  gancho: 'Con la foto del satélite tengo que marcar qué monte se ha quemado. Un recuadro no me vale: me pagan por hectárea. Y los tejados de las casas tienen el mismo color que la ceniza.',
  explicacion: [
    'Si miras <b>píxel a píxel</b>, un tejado y la ceniza son iguales. Para saber qué es cada cosa hay que mirar de lejos: <b>encoger</b> la foto.',
    'Pero al encoger pierdes el borde. El truco es encoger para saber <b>qué</b> es y guardar la foto original para saber <b>dónde</b> acaba.',
  ],
  reto: { texto: 'Que tu mancha coincida al menos un 93 % con la de verdad', pista: 'Primero encoge hasta que desaparezcan los tejados. Luego recupera el borde.' },
  montar(el, api) {
    const { R, F } = escena(api.azar); let k = 1, at = false; const res = () => recortar(F, k, at);
    const l = api.lienzo(el, { ancho: 400, alto: 200, titulo: 'a la izquierda la foto, a la derecha lo marcado', pinta(g) { const M = res(); pixeles(g, api, F, { x: 0, y: 4, lado: 6 }); M.forEach((f, i) => f.forEach((v, j) => { if (!v && !R[i][j]) return; g.fillStyle = api.color(v && R[i][j] ? 'bien' : v ? 'mal' : 'b', .85); g.fillRect(206 + j * 6, 4 + i * 6, 6, 6); })); } });
    api.texto(el, '<small>Verde: bien marcado. Rojo: marcado de más. Azul: monte quemado que te has dejado.</small>');
    const c = api.cifras(el, [{ id: 'a', etiqueta: 'Coincide' }]), ver = () => { const a = acierto(res(), R); c.poner('a', api.pct(a), a >= .93 ? 'bien' : 'mal'); l.pintar(); };
    api.opciones(el, { etiqueta: 'Cuánto encoges la foto', valor: k, cambia: v => { k = v; ver(); }, opciones: [[1, 'Nada'], [2, 'A la mitad'], [4, 'A la cuarta parte'], [8, 'A la octava'], [16, 'A la dieciseisava']] });
    api.interruptor(el, { etiqueta: 'Un puente que trae el detalle de la foto original', cambia: v => { at = v; ver(); } }); ver();
    api.boton(el, { texto: 'Mandar el informe', pulsa: () => { const M = res(), a = acierto(M, R); let mas = 0; M.forEach((f, i) => f.forEach((v, j) => { mas += v && !R[i][j]; }));
      if (a >= .93) return api.gana(`Coincide un ${api.pct(a)}. De lejos has sabido qué era; de cerca, dónde acababa.`);
      api.falla(k === 1 ? `Coincide un ${api.pct(a)}. Sin mirar de lejos no distingue: hay ${mas} cuadritos marcados de más, casi todos tejados.` : !at ? `Coincide un ${api.pct(a)}. Los tejados se han ido, pero el borde va a escalones de ${k}.` : `Coincide un ${api.pct(a)}. ${k === 2 ? 'Todavía miras demasiado cerca y se cuela algún tejado.' : 'Has encogido tanto que se confunde lo quemado con lo de al lado.'}`); } });
  },
  nombre: { es: 'Segmentación con U-Net', en: 'semantic segmentation, U-Net', texto: 'Poner etiqueta a cada píxel es <b>segmentar</b>. <b>U-Net</b> encoge la foto, la vuelve a agrandar y conecta los dos lados con puentes (<b>skip connections</b>).' },
  mas: 'Para agrandar se usa la <b>convolución transpuesta</b>: en vez de resumir un cuadrito en un número, reparte un número en un cuadrito. Aquí la regla de decidir está escrita a mano; en una U-Net de verdad se aprende. Hay modelos ya entrenados, como SAM, que recortan lo que les señales.',
  resumen: 'Encoge para saber qué es; trae el detalle original para saber dónde acaba.',
  llamadas: [{ texto: 'El detector me dice «hay una mancha de humedad» y me pone un recuadro. El pintor cobra por metro cuadrado y quiere la forma exacta.', porque: 'Un recuadro no da la forma. Segmentar da la respuesta píxel a píxel.' }],
  origen: ['c4-04'],
};
export async function prueba(t) {
  await t.pulsa('Mandar'); await t.espera_falla(); await t.elige('Cuánto encoges', 4); await t.pulsa('Mandar'); await t.espera_falla();
  await t.cambia('Un puente'); await t.pulsa('Mandar'); await t.espera_gana();
}
