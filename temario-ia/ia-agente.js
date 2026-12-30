const PASOS = [['Entender qué le piden', .99], ['Mirar los horarios del tren', .55, 'web', .98], ['Ver qué días puede cada uno', .5, 'agenda', .98], ['Sumar el presupuesto', .7, 'calcu', .995], ['Elegir hotel', .96], ['Redactar el plan', .99], ['Rellenar el formulario', .93], ['Pagar la reserva', .94]];
const UT = { web: 'Buscador web', agenda: 'La agenda del equipo', calcu: 'Calculadora', dibujo: 'Generador de dibujos', bolsa: 'Precios de la bolsa', trad: 'Traductor de klingon' }, TOPE = 3;
/** Fiabilidad de cada paso. Cada herramienta que no hace falta distrae un poco en todos. Un repaso caza 9 de cada 10 fallos. */
export function fiab(ut, rep) { const sobra = ut.filter(k => !PASOS.some(p => p[2] === k)).length; return PASOS.map((p, i) => { let q = (ut.includes(p[2]) ? p[3] : p[1]) * .985 ** sobra; return rep.includes(i) ? 1 - (1 - q) * .1 : q; }); }
export default {
  id: 'ia-agente', titulo: 'El becario con herramientas', nivel: 3, requisitos: ['ia-siguiente'],
  persona: { nombre: 'Sonia', oficio: 'jefa de una oficina', aspecto: { pelo: 'corto', gafas: true } },
  gancho: 'Le pedí al asistente que organizara el viaje del equipo él solito. Ocho pasos, y cada uno lo hace bastante bien. Pues hemos acabado en Teruel un martes, con dos hoteles pagados.',
  explicacion: [
    'Un <b>agente</b> es un asistente que da pasos, usa herramientas y decide el siguiente según lo que ve. Pero si falla uno, los demás van detrás.',
    'Las probabilidades se <b>multiplican</b>: ocho pasos al 95 % no dan 95 %, dan 66 %. Dale lo que necesita y pon un repaso donde más duele.',
  ],
  reto: { texto: `Que el viaje salga bien 90 de cada 100 veces, con ${TOPE} repasos como mucho`, pista: 'Primero, las herramientas de los pasos más flojos. Luego, toca las filas que sigan más bajas para ponerles un repaso.' },
  montar(el, api) {
    let ut = [], rep = []; const filas = () => { const f = fiab(ut, rep); return PASOS.map((p, i) => [`${i + 1}. ${p[0]}`, api.pct(f[i], 1), rep.includes(i) ? '✓ con repaso' : 'sin repaso']); }, tot = () => fiab(ut, rep).reduce((a, b) => a * b, 1);
    api.fichas(el, { etiqueta: 'Herramientas que le das', varias: true, fichas: Object.entries(UT), cambia: v => { ut = v; ver(); } });
    const t = api.tabla(el, { columnas: ['Paso', 'Sale bien', 'Toca para repasar'], filas: filas(), marca: i => rep.includes(i) ? 'sel' : '', toca: i => { if (rep.includes(i)) rep = rep.filter(x => x !== i); else if (rep.length >= TOPE) return api.decir(`Ya hay ${TOPE} repasos. Quita uno primero.`, 'mal'); else rep = [...rep, i]; ver(); } });
    const cf = api.cifras(el, [{ id: 'v', etiqueta: 'Viajes que salen bien' }, { id: 'r', etiqueta: 'Repasos' }]); const ver = () => { t.poner({ filas: filas() }); cf.poner('v', '?'); cf.poner('r', `${rep.length} de ${TOPE}`); }; ver();
    api.boton(el, { texto: 'Organizar 1.000 viajes', pulsa: () => { const f = fiab(ut, rep), u = api.azar(6), roto = PASOS.map(() => 0); let ok = 0; for (let k = 0; k < 1000; k++) { const i = f.findIndex(p => u() > p); i < 0 ? ok++ : roto[i]++; } const q = tot(), m = roto.indexOf(Math.max(...roto)), sobra = ut.filter(k => !PASOS.some(p => p[2] === k)); cf.poner('v', api.pct(ok / 1000), q >= .9 ? 'bien' : 'mal');
      if (q >= .9) return api.gana(`Salen bien ${ok} de 1.000. Cada paso ronda el ${api.num(100 * q ** (1 / 8), 1)} %, y eso, multiplicado ocho veces, aún aguanta.`);
      api.falla(`Salen bien ${ok} de 1.000. Donde más se rompe es en «${PASOS[m][0].toLowerCase()}»: ${roto[m]} viajes. ${sobra.length ? `Y «${UT[sobra[0]].toLowerCase()}» solo le distrae: a veces la usa sin venir a cuento.` : ''}`); } });
  },
  nombre: { es: 'Agentes de IA', en: 'AI agents, tool use, compounding error', texto: 'Un modelo de lenguaje en un bucle: piensa, usa una <b>herramienta</b>, mira qué ha pasado y sigue. Que un fallo arrastre a los demás es el <b>error compuesto</b>.' },
  formula: 'P(todo bien) = p₁ · p₂ · … · p₈',
  mas: 'Hay un enchufe común para conectar herramientas y datos, el <b>MCP</b> (Model Context Protocol), y así no hay que fabricar uno para cada programa. El repaso puede ser otro programa, unas pruebas automáticas o una persona. Para lo que no se puede deshacer, como pagar o borrar, mejor una persona. Y antes de montar un agente, mira si basta con una lista fija de pasos: es más barata y falla menos.',
  resumen: 'Los fallos se multiplican. Buenas herramientas, pocas, y repaso donde duele.',
  llamadas: [{ texto: 'Mi asistente hace cada cosa bien si se la pido suelta. Si le encargo las veinte seguidas, casi nunca llega al final.', porque: 'Veinte pasos al 95 % dan un 36 %. Hacen falta mejores herramientas y repasos por el camino.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://modelcontextprotocol.io/introduction', 'https://www.anthropic.com/engineering/building-effective-agents'],
};
export async function prueba(t) {
  await t.pulsa('Organizar'); await t.espera_falla(); for (const k of ['web', 'agenda', 'calcu', 'dibujo']) await t.ficha(k); await t.pulsa('Organizar'); await t.espera_falla(); await t.ficha('dibujo');
  for (const i of [0, 1, 5]) await t.toca_celda(i, 2); await t.pulsa('Organizar'); await t.espera_falla(); for (const i of [0, 1, 5, 4, 6, 7]) await t.toca_celda(i, 2); await t.pulsa('Organizar'); await t.espera_gana();
}
