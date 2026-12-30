const PR = [100, 0, 0, 0, 0, 40], INI = 4;
/** 100 rovers aprenden por su cuenta (Q-learning, 300 viajes). Devuelve a cuántos les da por ir a por el 100 y la tabla media. */
export function aprende(azar, gam, eps, N = 100) { const u = azar(4), T = PR.map(() => [0, 0]); let van = 0; const visto = Array(6).fill(0);
  for (let r = 0; r < N; r++) { const Q = PR.map(() => [0, 0]); for (let k = 0; k < 300; k++) { let s = INI; for (let t = 0; t < 40; t++) { const a = u() < eps || Q[s][0] === Q[s][1] ? (u() < .5 ? 0 : 1) : Q[s][0] > Q[s][1] ? 0 : 1, n = s + (a ? 1 : -1), fin = n === 0 || n === 5; Q[s][a] += .3 * (PR[n] + (fin ? 0 : gam * Math.max(...Q[n])) - Q[s][a]); if (r === 0) visto[n]++; s = n; if (fin) break; } }
    let s = INI, t = 0; while (s > 0 && s < 5 && t++ < 9) s += Q[s][0] > Q[s][1] ? -1 : 1; if (s === 0) van++; Q.forEach((q, i) => q.forEach((v, a) => { T[i][a] += v / N; })); }
  return { van, T, visto }; }
export default {
  id: 'ia-rover', titulo: 'El rover se conforma con 40', nivel: 3, requisitos: ['ia-tragaperras'],
  persona: { nombre: 'Lina', oficio: 'ingeniera de rovers', aspecto: { pelo: 'corto', gafas: true, gorro: 'casco' } },
  gancho: 'A la izquierda, lejos, hay hielo: 100 puntos. A la derecha, al lado, una piedra curiosa: 40. Mis cien rovers van siempre a la piedra. Ni se plantean lo otro.',
  explicacion: [
    'Nadie les dice adónde ir. Prueban, cobran un premio y apuntan en una libreta cuánto vale moverse a cada lado desde cada casilla.',
    'La <b>paciencia</b> dice cuánto vale mañana lo que hoy vale 100. Con 0,5, cada paso de espera lo deja en la mitad. Y si no <b>curiosean</b>, no saben que el hielo existe.',
  ],
  reto: { texto: 'Que al menos 75 de los 100 rovers vayan a por el hielo', pista: 'Haz la cuenta: el hielo está a 4 pasos y se multiplica por la paciencia 3 veces. ¿Sale más de 40?' },
  montar(el, api) {
    let gam = .5, eps = 0, R = null, pos = INI; const val = s => R ? Math.max(...R.T[s]) : 0;
    const L = api.lienzo(el, { ancho: 330, alto: 120, pinta: (g, w, h) => { const c = w / 6; for (let i = 0; i < 6; i++) { g.fillStyle = api.color(i === 0 ? 'bien' : i === 5 ? 'e' : 'suave', i === 0 || i === 5 ? .35 : .15); g.fillRect(i * c + 2, 44, c - 4, 50); g.fillStyle = api.color('tinta'); g.textAlign = 'center'; g.font = 'bold 14px sans-serif';
      if (i === 0 || i === 5) { g.fillText(String(PR[i]), i * c + c / 2, 74); g.font = '11px sans-serif'; g.fillText(i ? 'piedra' : 'hielo', i * c + c / 2, 110); } else if (R) { const [a, b] = R.T[i]; g.fillText(a > b ? '←' : b > a ? '→' : '?', i * c + c / 2, 66); g.font = '11px sans-serif'; g.fillText(api.num(val(i), 0), i * c + c / 2, 84); } else g.fillText('?', i * c + c / 2, 74); }
      const x = pos * c + c / 2; g.fillStyle = api.color('acento'); g.fillRect(x - 14, 20, 28, 12); g.fillRect(x - 3, 10, 6, 10); g.fillStyle = api.color('tinta'); [-9, 0, 9].forEach(k => { g.beginPath(); g.arc(x + k, 35, 4.5, 0, 7); g.fill(); }); } });
    const cf = api.cifras(el, [{ id: 'v', etiqueta: 'Van a por el hielo' }, { id: 'h', etiqueta: 'El hielo, visto desde la salida' }]);
    const cuenta = () => { cf.poner('v', '?'); cf.poner('h', api.num(100 * gam ** 3, 0), 100 * gam ** 3 > 40 ? 'bien' : 'mal'); };
    api.deslizador(el, { etiqueta: 'Paciencia', min: 0, max: .99, paso: .01, valor: gam, formato: v => api.num(v, 2), cambia: v => { gam = v; cuenta(); } });
    api.deslizador(el, { etiqueta: 'Curiosidad: veces que se mueven al azar', min: 0, max: 1, paso: .05, valor: eps, formato: v => api.pct(v), cambia: v => { eps = v; cuenta(); } }); cuenta();
    const b = api.boton(el, { texto: 'Dejarles 300 viajes', pulsa: async () => { b.activo = false; const r = aprende(api.azar, gam, eps); R = r; pos = INI; const van = r.van >= 50; L.pintar(); while (pos > 0 && pos < 5) { await api.espera(160); pos += van ? -1 : 1; L.pintar(); } b.activo = true; cf.poner('v', `${r.van} de 100`, r.van >= 75 ? 'bien' : 'mal');
      if (r.van >= 75) return api.gana(`${r.van} de 100 van al hielo. Visto desde la salida vale ${api.num(100 * gam ** 3, 0)}, más que los 40 de la piedra, y han curioseado lo bastante para encontrarlo.`);
      if (100 * gam ** 3 <= 40) return api.falla(`Van ${r.van}. Con paciencia ${api.num(gam, 2)}, el hielo vale 100 · ${api.num(gam, 2)}³ = ${api.num(100 * gam ** 3, 0)}. La piedra vale 40 ahora mismo. Hacen bien la cuenta que les has puesto.`);
      api.falla(`Van ${r.van}. El hielo ya les compensa (${api.num(100 * gam ** 3, 0)} contra 40), pero la mayoría no ha llegado nunca hasta allí. No se puede preferir lo que no se conoce.`); } });
  },
  nombre: { es: 'Aprendizaje por refuerzo', en: 'reinforcement learning, discount factor, Q-learning', texto: 'La paciencia es el <b>factor de descuento</b> (γ, gamma). La curiosidad es <b>épsilon</b>. La libreta es la función <b>Q(s, a)</b>: cuánto vale hacer <i>a</i> estando en <i>s</i>. Lo que decide en cada casilla es la <b>política</b>.' },
  formula: 'retorno = R₁ + γ·R₂ + γ²·R₃ + …',
  mas: 'En un supervisado alguien da la respuesta correcta. Aquí solo hay un premio, y a veces llega muchos pasos después. Por eso se usa para manejar robots, jugar o repartir la luz de una red, y no para adivinar el precio de un piso. Hace falta un sitio donde equivocarse sin peligro, casi siempre un simulador. Con premios negativos, la paciencia hace que se intente retrasar el castigo.',
  resumen: 'Aprende a base de premios. Sin paciencia coge lo cercano; sin curiosidad no ve lo lejano.',
  llamadas: [{ texto: 'Quiero que un dron aprenda a posarse solo. Nadie sabe decirle qué motor tocar en cada instante, pero sé decir si ha aterrizado bien o se ha estampado.', porque: 'No hay respuesta correcta para cada paso, solo un premio o un castigo al final.' }],
  origen: ['ml-09'],
};
export async function prueba(t) {
  await t.pulsa('Dejarles'); await t.espera_falla(); await t.desliza('Paciencia', .95); await t.pulsa('Dejarles'); await t.espera_falla();
  await t.desliza('Curiosidad', .8); await t.pulsa('Dejarles'); await t.espera_gana();
}
