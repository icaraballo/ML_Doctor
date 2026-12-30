const MAPA = ['...*', '.#.x', '....'], F = 3, C = 4, FLE = ['↑', '→', '↓', '←'], MV = [[-1, 0], [0, 1], [1, 0], [0, -1]], INI = [2, 0], TOPE = 10;
const que = (i, j) => MAPA[i]?.[j], va = (i, j, a) => { const n = que(i + MV[a][0], j + MV[a][1]); return n && n !== '#' ? [i + MV[a][0], j + MV[a][1]] : [i, j]; };
export const V0 = () => MAPA.map(f => [...f].map(c => c === '*' ? 100 : c === 'x' ? -100 : 0));
/** Lo que vale cada dirección desde (i,j): 80 % va donde quiere, 10 % resbala a cada lado. Cada paso descuenta un 10 %. */
export const mirar = (V, i, j) => MV.map((_, a) => [[a, .8], [(a + 1) % 4, .1], [(a + 3) % 4, .1]].reduce((s, [b, p]) => { const [x, y] = va(i, j, b); return s + p * .9 * V[x][y]; }, 0));
export function suelta(azar, pol, n = 200) { const u = azar(12); let bien = 0, pozo = 0, quieto = 0; for (let r = 0; r < n; r++) { let [i, j] = INI, t = 0; for (; t < 40; t++) { const c = que(i, j); if (c === '*') { bien++; break; } if (c === 'x') { pozo++; break; } const a = pol[i][j]; if (a < 0) { quieto++; break; } const z = u(); [i, j] = va(i, j, z < .8 ? a : z < .9 ? (a + 1) % 4 : (a + 3) % 4); } } return { bien: bien / n, pozo: pozo / n, quieto: quieto / n }; }
export default {
  id: 'ia-qtabla', titulo: 'El suelo resbala', nivel: 4, requisitos: ['ia-rover'],
  persona: { nombre: 'Aitor', oficio: 'dueño de una pista de hielo', aspecto: { pelo: 'corto', barba: true, gorro: 'gorra' } },
  gancho: 'Mi robot camarero tiene que llegar a la mesa sin caerse por la escalera. El suelo resbala: quiere ir recto y a veces se va de lado. ¿Cómo sabe qué hacer en cada baldosa?',
  explicacion: [
    'Cada baldosa vale lo que valga <b>la mejor de al lado</b>, un poco menos por el paso que cuesta llegar. Al principio solo se sabe lo que valen la mesa y la escalera.',
    'Toca una baldosa y mirará a sus vecinas para calcular su valor y su flecha. Si las vecinas no saben nada, ella tampoco.',
  ],
  reto: { texto: `En ${TOPE} toques o menos, que el robot llegue a la mesa al menos 85 de cada 100 veces`, pista: 'Empieza por la baldosa pegada a la mesa y ve tirando del hilo hacia la salida.' },
  montar(el, api) {
    let V, pol, n; const cel = (i, j) => { const c = que(i, j); if (c === '*') return '<b>Mesa</b><br>100'; if (c === 'x') return '<b>Escalera</b><br>−100'; if (c === '#') return 'Columna'; const s = i === INI[0] && j === INI[1] ? ' (sale)' : ''; return `<b>${pol[i][j] < 0 ? '?' : FLE[pol[i][j]]}</b>${s}<br>${api.num(V[i][j], 0)}`; };
    const filas = () => MAPA.map((f, i) => [...f].map((_, j) => cel(i, j))), nuevo = () => { V = V0(); pol = MAPA.map(f => [...f].map(() => -1)); n = 0; }; nuevo();
    const t = api.tabla(el, { columnas: ['', '', '', ''], filas: filas(), marca: (i, j) => ({ '*': 'bien', x: 'mal' })[que(i, j)] || '', toca: (i, j) => { if (que(i, j) !== '.') return api.decir('Esa no se calcula: su valor no cambia.'); if (n >= TOPE) return api.falla(`Has gastado los ${TOPE} toques. Borra y empieza por otro sitio.`); n++;
      const q = mirar(V, i, j), m = Math.max(...q); if (q.every(x => x === 0)) { pinta(); return api.decir('Todas sus vecinas valen 0. No ha aprendido nada y has gastado un toque.', 'mal'); } pol[i][j] = q.indexOf(m); V[i][j] = m; pinta(); api.decir(`La mejor idea aquí es ${FLE[pol[i][j]]}. Vale 0,9 · (80 % de donde quiere ir + 20 % de los resbalones) = <b>${api.num(m, 0)}</b>.`); } });
    const cf = api.cifras(el, [{ id: 'n', etiqueta: 'Toques', valor: `0 de ${TOPE}` }, { id: 'b', etiqueta: 'Llega a la mesa', valor: '?' }, { id: 'p', etiqueta: 'Se cae', valor: '?' }]);
    const pinta = () => { t.poner({ filas: filas() }); cf.poner('n', `${n} de ${TOPE}`); };
    api.boton(el, { texto: 'Soltar al robot 200 veces', pulsa: () => { const r = suelta(api.azar, pol); cf.poner('b', api.pct(r.bien), r.bien >= .85 ? 'bien' : 'mal'); cf.poner('p', api.pct(r.pozo), r.pozo > .1 ? 'mal' : 'bien');
      if (r.bien >= .85) return api.gana(`Llega el ${api.pct(r.bien)} de las veces con ${n} toques. El valor de la mesa ha ido pasando de baldosa en baldosa hasta la salida.`);
      api.falla(r.quieto > .3 ? `El ${api.pct(r.quieto)} de las veces acaba en una baldosa sin flecha y se queda parado.` : `Llega el ${api.pct(r.bien)} y se cae el ${api.pct(r.pozo)}. Algún valor se calculó antes que el de sus vecinas: vuelve a tocarlo.`); } });
    api.boton(el, { texto: 'Borrar los valores', suave: true, pulsa: () => { nuevo(); pinta(); api.decir('Todo a cero, menos la mesa y la escalera.'); } });
  },
  nombre: { es: 'Ecuación de Bellman', en: 'Bellman equation; Markov decision process', texto: 'Lo que vale un sitio es el premio de ahora más lo que vale el siguiente. Si para decidir basta con saber dónde estás, y no cómo llegaste, es un <b>proceso de decisión de Markov</b>.' },
  formula: 'Q(s, a) = R(s) + γ · E[ max Q(s′, a′) ]',
  mas: 'Con doce baldosas cabe en una tabla. Un dron tiene posición, giro y velocidad: infinitas casillas. Ahí la tabla se cambia por una red que recibe el estado y dice cuánto vale cada acción (<b>DQN</b>). Para que no se desmande se guardan miles de jugadas viejas y se repasan mezcladas (<b>memoria de repetición</b>), de unas pocas en pocas (<b>mini-lotes</b>), y la red buena se cambia despacio, un 1 % cada vez (<b>actualización suave</b>).',
  resumen: 'Cada sitio vale lo que valga el mejor de al lado, un poco menos.',
  llamadas: [{ texto: 'Mi aspirador conoce el plano de la casa y sabe dónde está el cargador. Quiero que en cada baldosa sepa hacia dónde tirar, aunque a veces patine.', porque: 'Con el plano y el premio, el valor se reparte de baldosa en baldosa desde el cargador.' }],
  origen: ['ml-09'],
};
export async function prueba(t) {
  await t.toca_celda(2, 0); await t.pulsa('Soltar'); await t.espera_falla(); await t.pulsa('Borrar');
  for (const [i, j] of [[0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [1, 2], [2, 2], [2, 1], [0, 2], [2, 3]]) await t.toca_celda(i, j); await t.pulsa('Soltar'); await t.espera_gana();
}
