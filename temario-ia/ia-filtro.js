import { pixeles } from './_comun.js';
const N = 12; // valla: dos postes verticales y un travesaño horizontal
const FOTO = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (j === 3 || j === 4 || j === 8 || j === 9) ? 1 : (i === 5 || i === 6) ? 1 : 0));
export const pasar = (foto, f) => { const M = foto.length - 2; return Array.from({ length: M }, (_, i) => Array.from({ length: M }, (_, j) => { let s = 0; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) s += f[a][b] * foto[i + a][j + b]; return s; })); };
/** Cuánto responde en los cantos de los postes, en los del travesaño y en lo liso (mayor valor, sin signo). */
export function nota(f) { const R = pasar(FOTO, f), m = (ii, jj) => Math.max(...ii.flatMap(i => jj.map(j => Math.abs(R[i][j])))), min = (ii, jj) => Math.min(...ii.flatMap(i => jj.map(j => Math.abs(R[i][j])))); return { postes: Math.min(Math.max(min([0, 1], [1]), min([0, 1], [2])), Math.max(min([8, 9], [6]), min([8, 9], [7]))), trav: m([3, 4, 5, 6], [5]), liso: m([0, 1, 8, 9], [5]) }; }
export default {
  id: 'ia-filtro', titulo: 'La lupa que busca postes', nivel: 2, requisitos: ['ia-neurona'],
  persona: { nombre: 'Damián', oficio: 'guarda de una finca', aspecto: { pelo: 'corto', barba: true, gorro: 'gorra' } },
  gancho: 'La cámara tiene que contar los postes de la valla. Pero se lía con el travesaño, que va de lado a lado. Solo quiero que se encienda con lo que está de pie.',
  explicacion: [
    'Una <b>lupa de 3×3</b> recorre la foto. En cada sitio multiplica lo que ve por sus nueve números y lo suma. Si da mucho, ese punto se enciende.',
    'Los nueve números deciden qué busca. Con <b>un lado en positivo y el otro en negativo</b>, solo se enciende donde la foto cambia. Donde todo es igual, se anulan.',
  ],
  reto: { texto: 'Que se enciendan los postes (3 o más) y se queden a cero el travesaño y lo liso', pista: 'Para notar algo que está de pie, compara la columna de la izquierda con la de la derecha.' },
  montar(el, api) {
    const f = [[0, 0, 0], [0, 1, 0], [0, 0, 0]];
    api.texto(el, '<b>La foto y lo que ve la lupa</b>');
    const l = api.lienzo(el, { ancho: 400, alto: 200, titulo: 'a la izquierda, la valla; a la derecha, dónde se enciende', pinta(g) { pixeles(g, api, FOTO, { x: 4, y: 4, lado: 16 }); const R = pasar(FOTO, f); pixeles(g, api, R.map(q => q.map(v => Math.max(0, v) / 3)), { x: 220, y: 20, lado: 16, c: 'a' }); g.globalCompositeOperation = 'multiply'; pixeles(g, api, R.map(q => q.map(v => Math.max(0, -v) / 3)), { x: 220, y: 20, lado: 16, c: 'b' }); g.globalCompositeOperation = 'source-over'; } });
    api.texto(el, '<b>Tu lupa</b> <small>Toca una casilla para cambiarla entre 0, 1 y −1.</small>');
    const t = api.tabla(el, { columnas: ['izquierda', 'centro', 'derecha'], filas: f, marca: (i, j) => f[i][j] > 0 ? 'sel' : f[i][j] < 0 ? 'mal' : '', toca: (i, j) => { f[i][j] = f[i][j] === 1 ? -1 : f[i][j] + 1; ver(); } });
    const c = api.cifras(el, [{ id: 'p', etiqueta: 'En los postes' }, { id: 't', etiqueta: 'En el travesaño' }, { id: 'l', etiqueta: 'En lo liso' }]);
    const ver = () => { t.poner({ filas: f.map(r => r.map(v => v < 0 ? '−1' : String(v))) }); const n = nota(f); c.poner('p', n.postes, n.postes >= 3 ? 'bien' : 'mal'); c.poner('t', n.trav, n.trav ? 'mal' : 'bien'); c.poner('l', n.liso, n.liso ? 'mal' : 'bien'); l.pintar(); }; ver();
    api.boton(el, { texto: 'Contar postes', pulsa: () => { const n = nota(f);
      if (n.postes >= 3 && !n.trav && !n.liso) return api.gana(`Cada poste se enciende con ${n.postes} por sus dos cantos, uno en naranja y otro en azul. El travesaño da 0: la lupa ve lo mismo a izquierda y a derecha.`);
      if (n.liso) return api.falla(`En lo liso da ${n.liso} y tendría que dar 0. Los nueve números tienen que sumar cero.`);
      if (n.trav) return api.falla(`El travesaño también se enciende: da ${n.trav}. Tu lupa compara arriba con abajo.`);
      api.falla(`En los postes da ${n.postes}. Usa la columna entera, no una casilla suelta.`); } });
  },
  nombre: { es: 'Convolución y filtros', en: 'convolution, filter (kernel)', texto: 'La lupa es un <b>filtro</b>. Pasarla por toda la foto es una convolución y lo que sale, un <b>mapa de características</b>. Una red que hace esto es una red convolucional (<b>CNN</b>).' },
  formula: '(6×6) ∗ (3×3) = (4×4)',
  mas: 'Lo mejor: en una CNN <b>nadie escribe esos nueve números</b>. Los aprende la red igual que cualquier peso. Las primeras capas acaban buscando bordes y colores; las siguientes los combinan en ojos, ruedas o letras. Y como la misma lupa se usa en toda la foto, hacen falta muy pocos pesos y da igual en qué esquina esté el poste. Con fotos en color, el filtro también tiene tres capas: 3×3×3.',
  resumen: 'Un filtro pequeño que recorre la foto y se enciende donde ve su dibujo.',
  llamadas: [{ texto: 'Mi red reconoce una taza si está en el centro de la foto, pero no si está en una esquina. ¿Tengo que enseñarle cada esquina?', porque: 'Un mismo filtro recorre toda la foto: lo que aprende en un sitio le vale para todos.' }],
  origen: ['c4-01'],
};
export async function prueba(t) {
  await t.pulsa('Contar'); await t.espera_falla(); await t.toca_celda(1, 1); await t.toca_celda(1, 1);
  for (let i = 0; i < 3; i++) { await t.toca_celda(i, 0); await t.toca_celda(i, 2); await t.toca_celda(i, 2); }
  await t.pulsa('Contar'); await t.espera_gana();
}
