import { arbitro, distancia } from './_comun.js';
function datos(u) { const L = []; for (let i = 0; i < 90; i++) { const t = Math.PI * i / 89; L.push([3.6 + 2.6 * Math.cos(t) + u.normal() * .2, 4.6 + 2.8 * Math.sin(t) + u.normal() * .2, 0]); } for (let i = 0; i < 90; i++) { const t = Math.PI * i / 89; L.push([6.2 - 2.6 * Math.cos(t) + u.normal() * .2, 5.6 - 2.8 * Math.sin(t) + u.normal() * .2, 1]); } for (let i = 0; i < 9; i++) L.push([[.6, 1], [9.4, 9], [.8, 9.2], [9.3, .8], [5, 9.6], [.4, 2.8], [5, .4], [9.6, 5.6], [2.2, .7]][i].concat(-1)); return L; }
function dbscan(X, eps, min) { const n = X.length, V = X.map(p => X.map((q, j) => [distancia(p, q), j]).filter(v => v[0] <= eps).map(v => v[1])), g = new Array(n).fill(-1); let c = 0; for (let i = 0; i < n; i++) { if (g[i] !== -1 || V[i].length < min) continue; const cola = [i]; g[i] = c; while (cola.length) { const p = cola.pop(); if (V[p].length < min) continue; for (const q of V[p]) if (g[q] === -1) { g[q] = c; cola.push(q); } } c++; } return { g, n: c }; }
function kmeans(X, k, u) { let C = Array.from({ length: k }, () => X[Math.floor(u() * X.length)]), g; for (let t = 0; t < 30; t++) { g = X.map(p => C.map((c, i) => [distancia(p, c), i]).sort((a, b) => a[0] - b[0])[0][1]); C = C.map((c, i) => { const s = X.filter((_, j) => g[j] === i); return s.length ? [0, 1].map(d => s.reduce((a, p) => a + p[d], 0) / s.length) : c; }); } return { g, n: k }; }
const COL = ['a', 'b', 'c', 'd', 'e', 'acento', 'bien', 'mal'];
export default {
  id: 'ml-densidad', titulo: 'Dos ríos que se abrazan', nivel: 4, requisitos: ['ml-kmeans'],
  persona: { nombre: 'Marina', oficio: 'guarda de un parque natural', aspecto: { pelo: 'largo', gorro: 'gorra' } },
  gancho: 'Cada punto es un aviso de nutrias. Se ve clarísimo que hay dos ríos que se enroscan y algún despistado suelto. El programa de los grupos me parte los ríos por la mitad y mezcla las dos familias.',
  explicacion: [
    'K-Means piensa en <b>manchas redondas</b> alrededor de un centro. Un río no tiene centro.',
    'Otra idea: si tienes bastantes vecinos cerca, sois del mismo grupo, y <b>se va contagiando de uno a otro</b>. Quien no tiene a nadie cerca es ruido.',
  ],
  reto: { texto: 'Separa los dos ríos y deja fuera a los 9 despistados', pista: 'Radio pequeño: el río se rompe en charcos. Radio grande: los dos ríos se tocan.' },
  montar(el, api) {
    const a = arbitro(api), D = datos(api.azar(20)), X = D.map(d => d.slice(0, 2)); let modo = 'km', k = 2, eps = .2, r;
    const g = api.grafico(el, { x: [0, 10], y: [0, 10], ejeX: 'este', ejeY: 'norte', alto: 330 }), cif = api.cifras(el, [{ id: 'n', etiqueta: 'grupos', valor: '' }, { id: 's', etiqueta: 'sueltos', valor: '' }]);
    const pinta = () => { r = modo === 'km' ? kmeans(X, k, api.azar(4)) : dbscan(X, eps, 5); g.limpiar(); if (modo === 'db') g.puntos([X[45]], { c: 'suave', r: 0 }); g.puntos(X.map((p, i) => [p[0], p[1], r.g[i] < 0 ? 'suave' : COL[r.g[i] % COL.length]]), { r: 5 }); cif.poner('n', r.n); cif.poner('s', r.g.filter(v => v < 0).length); };
    api.opciones(el, { etiqueta: 'Cómo agrupa', opciones: [['km', 'Alrededor de un centro'], ['db', 'Por contagio de vecinos']], valor: modo, cambia: v => { modo = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Si es por centros: cuántos grupos', min: 1, max: 8, paso: 1, valor: k, cambia: v => { k = v; if (modo === 'km') pinta(); else api.decir('Por contagio no se dice cuántos grupos hay: salen solos.'); } });
    api.deslizador(el, { etiqueta: 'Si es por contagio: radio', min: .1, max: 3, paso: .1, valor: eps, formato: v => `${api.num(v, 1)} km`, cambia: v => { eps = v; if (modo === 'db') pinta(); else api.decir('El radio solo cuenta si agrupas por contagio.'); } });
    pinta();
    api.boton(el, { texto: 'Poner nombre a los ríos', pulsa: () => {
      const may = c => { const m = {}; D.forEach((d, i) => { if (d[2] === c) m[r.g[i]] = (m[r.g[i]] || 0) + 1; }); return Object.entries(m).sort((p, q) => q[1] - p[1])[0]; }, [ga, na] = may(0), [gb, nb] = may(1), solo = D.filter((d, i) => d[2] === -1 && r.g[i] < 0).length;
      if (ga !== gb && +ga >= 0 && +gb >= 0 && na >= 86 && nb >= 86 && solo === 9) return a.gana(`Dos ríos enteros y los 9 despistados aparte. Y nadie le ha dicho al programa que fueran dos.`);
      if (modo === 'km') return a.falla(k === 2 ? `Con dos centros, corta por lo sano: ${D.filter((d, i) => d[2] === 0 && String(r.g[i]) !== ga).length + D.filter((d, i) => d[2] === 1 && String(r.g[i]) !== gb).length} avisos acaban en el río que no es, y los despistados también cuentan.` : `Con ${k} ${k === 1 ? 'centro' : 'centros'} salen ${k === 1 ? 'todos juntos' : 'manchas redondas'}, no ríos.`);
      if (ga !== gb && +ga >= 0 && +gb >= 0 && na >= 86 && nb >= 86) return a.falla(`Los dos ríos salen enteros, pero ${9 - solo === 1 ? "un despistado se ha" : `${9 - solo} despistados se han`} colado en alguno. Un radio algo más pequeño los deja fuera.`);
      a.falla(ga === gb && +ga >= 0 ? `Con un radio de ${api.num(eps, 1)} km los dos ríos se contagian y queda uno solo.` : `Con un radio de ${api.num(eps, 1)} km ${r.n ? `salen ${r.n} ${r.n === 1 ? 'charco' : 'charcos'} y` : 'no sale ningún río y quedan'} ${r.g.filter(v => v < 0).length} avisos sueltos: casi nadie llega al vecino.`);
    } });
  },
  nombre: { es: 'DBSCAN', en: 'density-based clustering: DBSCAN, HDBSCAN', texto: 'Agrupa por densidad. Necesita un radio y un mínimo de vecinos, no el número de grupos, y marca el ruido.' },
  mas: 'Si unas zonas están más apretadas que otras, un solo radio no vale: <b>HDBSCAN</b> prueba muchos. La <b>agrupación jerárquica</b> va uniendo de dos en dos y dibuja un árbol que cortas donde quieras. En las <b>mezclas gaussianas</b> cada punto es, por ejemplo, un 70 % de un grupo y un 30 % de otro.',
  resumen: 'Grupos redondos, K-Means. Formas raras y ruido, por densidad.',
  llamadas: [{ texto: 'Quiero encontrar calles con muchos accidentes en un mapa. No sé cuántas hay y muchos puntos van sueltos. ¿K-Means?', porque: 'Son formas alargadas, con ruido y sin número conocido.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/modules/generated/sklearn.cluster.HDBSCAN.html'],
};
export async function prueba(t) {
  await t.pulsa('Poner nombre a los ríos'); await t.espera_falla();
  await t.elige('Cómo agrupa', 'db'); await t.desliza('Si es por contagio: radio', .7); await t.pulsa('Poner nombre a los ríos'); await t.espera_gana();
}
