import { arbitro } from './_comun.js';
export default {
  id: 'ml-roc', titulo: 'Dos detectores de billetes falsos', nivel: 3, requisitos: ['ml-umbral'],
  persona: { nombre: 'Paco', oficio: 'dueño de un estanco', aspecto: { pelo: 'calvo', gafas: true } },
  gancho: 'Me han dejado a prueba dos detectores. Cada vendedor me enseña el corte que mejor le viene a él. Yo luego lo voy a mover según el día. ¿Cuál es mejor de verdad?',
  explicacion: [
    'Un buen detector <b>ordena bien</b>: da más nota a los falsos que a los buenos, pongas donde pongas el corte.',
    'Mueve el corte. En cada punto apuntamos cuántos falsos caza (hacia arriba) y a cuántos clientes honrados molesta (hacia la derecha).',
  ],
  reto: { texto: 'Recorre los cortes de los dos y quédate con el que mejor ordena', pista: 'Mejor es la curva que se pega más a la esquina de arriba a la izquierda. El duelo de parejas te da el número.' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(23), F = Array.from({ length: 200 }, (_, i) => { const c = i < 60 ? 1 : 0; return { c, A: api.mate.sigmoide((c ? (u() < .62 ? 2.6 : -1.6) : -1.5) + u.normal() * .75), B: api.mate.sigmoide((c ? 1.05 : -1) + u.normal() * .95) }; });
    const pos = F.filter(f => f.c), neg = F.filter(f => !f.c), pto = (k, t) => [neg.filter(f => f[k] >= t).length / neg.length, pos.filter(f => f[k] >= t).length / pos.length];
    const auc = k => { let s = 0; pos.forEach(p => neg.forEach(n => { s += p[k] > n[k] ? 1 : p[k] === n[k] ? .5 : 0; })); return s / pos.length / neg.length; };
    const vis = { A: new Map(), B: new Map() }; let t = .5, duelo = false;
    const g = api.grafico(el, { x: [0, 1], y: [0, 1], ejeX: 'honrados molestados', ejeY: 'falsos cazados' });
    const cif = api.cifras(el, [{ id: 'A', etiqueta: 'Rayo: caza / molesta', valor: '' }, { id: 'B', etiqueta: 'Lupa: caza / molesta', valor: '' }]);
    const pinta = () => {
      g.limpiar(); g.linea([[0, 0], [1, 1]], { c: 'suave', discontinua: true });
      for (const [k, c] of [['A', 'a'], ['B', 'b']]) { const p = pto(k, t); vis[k].set(t, p); g.linea([...vis[k].entries()].sort((x, y) => y[0] - x[0]).map(e => e[1]), { c }); g.puntos([p], { c, r: 8 }); cif.poner(k, `${api.pct(p[1])} / ${api.pct(p[0])}`); }
      g.texto(.62, .2, 'Rayo', { c: 'a' }); g.texto(.62, .08, 'Lupa', { c: 'b' });
    };
    api.deslizador(el, { etiqueta: 'Corte', min: 0, max: 1, paso: .02, valor: t, formato: v => api.pct(v), cambia: v => { t = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Duelo: 100 parejas de falso y bueno', suave: true, pulsa: () => { const q = api.azar(5), n = { A: 0, B: 0 }; for (let i = 0; i < 100; i++) { const p = pos[Math.floor(q() * pos.length)], m = neg[Math.floor(q() * neg.length)]; for (const k of ['A', 'B']) if (p[k] > m[k]) n[k]++; } duelo = true; api.decir(`De 100 parejas, el Rayo da más nota al falso en ${n.A}. La Lupa, en ${n.B}.`); } });
    const elige = k => {
      if (vis.A.size < 8 && !duelo) return a.falla(`Solo has mirado ${vis.A.size} ${vis.A.size === 1 ? 'corte' : 'cortes'}. Con el 50 % el vendedor del Rayo queda muy bien: molesta al ${api.pct(pto('A', .5)[0])}. Mueve el corte antes de decidir.`);
      if (k === 'B') return a.gana(`La Lupa ordena bien el ${api.pct(auc('B'))} de las parejas; el Rayo, el ${api.pct(auc('A'))}. El Rayo brilla con su corte favorito, pero hay falsos a los que no ve de ninguna manera.`);
      a.falla(`El Rayo solo ordena bien el ${api.pct(auc('A'))} de las parejas. Si quieres cazar el 90 % de los falsos, tienes que molestar al ${api.pct(neg.filter(n => n.A >= [...pos].sort((x, y) => y.A - x.A)[Math.ceil(pos.length * .9) - 1].A).length / neg.length)} de los clientes.`);
    };
    api.boton(el, { texto: 'Me quedo el Rayo', pulsa: () => elige('A') }); api.boton(el, { texto: 'Me quedo la Lupa', pulsa: () => elige('B') });
  },
  nombre: { es: 'Curva ROC y AUC', en: 'ROC curve, area under the curve', texto: 'La curva que has dibujado es la ROC. El área que deja debajo es el AUC: la probabilidad de que un falso cualquiera saque más nota que uno bueno.' },
  mas: 'Un AUC de 0,5 es tirar una moneda (la diagonal) y 1 es ordenar perfecto. Si los casos buscados son poquísimos, mira también la <b>curva de precisión y recall</b>: la ROC puede salir bonita aunque casi todas las alarmas sean falsas.',
  resumen: 'Para comparar dos clasificadores sin fijar un corte, mira cuál ordena mejor: el AUC.',
  llamadas: [{ texto: 'Tengo dos modelos de riesgo y cada uno gana con un corte distinto. ¿Cómo sé cuál ordena mejor a los clientes?', porque: 'Hay un número que compara todos los cortes a la vez.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/user_guide.html'],
};
export async function prueba(t) {
  await t.pulsa('Me quedo el Rayo'); await t.espera_falla();
  for (let i = 0; i <= 10; i++) await t.desliza('Corte', i / 10);
  await t.pulsa('Duelo'); await t.pulsa('Me quedo la Lupa'); await t.espera_gana();
}
