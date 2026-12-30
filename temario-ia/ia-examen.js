const MO = { titan: { n: 'Titán', sabe: .70, trampa: .96, rollo: .24 }, brisa: { n: 'Brisa', sabe: .84, trampa: .85, rollo: .02 }, roble: { n: 'Roble', sabe: .75, trampa: .83, rollo: .1 } }, KS = Object.keys(MO), PRESU = 200;
/** Nota de cada modelo. Con el examen público, Titán ya se sabe las respuestas. El juez automático regala puntos al que se enrolla. */
export function corrige(azar, exa, n, juez) { return KS.map((k, j) => { const m = MO[k], u = azar(70 + j); let ok = 0; for (let i = 0; i < n; i++) { const p = exa === 'publico' ? m.trampa : m.sabe; if (u() < p || (juez === 'auto' && u() < m.rollo * 2.2)) ok++; } return ok / n; }); }
/** Dos veces el error típico de la diferencia, sumando dos aciertos y dos fallos para que con pocas preguntas no se confíe. */
export const margen = (a, b, n) => { const s = p => { const q = (p * n + 2) / (n + 4); return q * (1 - q) / (n + 4); }; return 2 * Math.sqrt(s(a) + s(b)); };
export default {
  id: 'ia-examen', titulo: 'El examen ya lo había visto', nivel: 4, requisitos: ['ia-alucina', 'ml-metricas'],
  persona: { nombre: 'Begoña', oficio: 'jefa de compras', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Tengo que elegir entre tres asistentes. El vendedor de Titán me enseña un 96 en un examen famosísimo. Lo contraté una semana y no daba una. ¿Me ha mentido el examen?',
  explicacion: [
    'Los exámenes públicos están en internet, y los asistentes leen internet. Alguno <b>ya se sabía las respuestas</b>. Con preguntas tuyas no puede.',
    'Quien corrige también importa: un corrector automático suele picar con las respuestas <b>largas</b>. Y con pocas preguntas, ganar por poco puede ser suerte.',
  ],
  reto: { texto: `Elige el mejor y demuéstralo: que gane por más del margen de suerte, gastando ${PRESU} minutos como mucho`, pista: 'Corregir a mano cuesta 1 minuto por pregunta. Busca un examen que ninguno haya visto y un corrector al que no engañen.' },
  montar(el, api) {
    let exa = 'publico', n = 50, juez = 'auto', R = null, el1 = null; const cuesta = () => juez === 'mano' ? n : 0;
    const cf = api.cifras(el, [{ id: 'c', etiqueta: 'Minutos tuyos' }, { id: 'd', etiqueta: 'Gana por' }, { id: 'm', etiqueta: 'Margen de suerte' }]), b = api.barras(el, { datos: KS.map(k => [MO[k].n, 0]), max: 100, formato: v => v ? api.num(v, 0) : '?' });
    const cambia = () => { R = null; b.poner(KS.map(k => [MO[k].n, 0])); cf.poner('c', cuesta(), cuesta() > PRESU ? 'mal' : 'bien'); cf.poner('d', '?'); cf.poner('m', '?'); };
    api.opciones(el, { etiqueta: 'Qué examen les pones', opciones: [['publico', 'El famoso de internet'], ['mio', 'Casos de mi oficina']], valor: exa, cambia: v => { exa = v; cambia(); } });
    api.opciones(el, { etiqueta: 'Quién corrige', opciones: [['auto', 'Otro asistente'], ['mano', 'Yo, con la solución delante']], valor: juez, cambia: v => { juez = v; cambia(); } });
    api.deslizador(el, { etiqueta: 'Preguntas', min: 10, max: 400, paso: 10, valor: n, cambia: v => { n = v; cambia(); } });
    api.boton(el, { texto: 'Hacer el examen', suave: true, pulsa: () => { R = corrige(api.azar, exa, n, juez); const o = [...R].sort((x, y) => y - x), d = o[0] - o[1], m = margen(o[0], o[1], n); b.poner(KS.map((k, i) => [MO[k].n, R[i] * 100, R[i] === o[0] ? 'bien' : 'a'])); cf.poner('d', api.num(d * 100, 0) + ' puntos', d > m ? 'bien' : 'mal'); cf.poner('m', '±' + api.num(m * 100, 0)); api.decir(`Va primero ${MO[KS[R.indexOf(o[0])]].n}. ${d > m ? 'La ventaja es mayor que el margen.' : 'Con otras preguntas podría haber salido otro.'} ¿Firmas?`); } });
    api.opciones(el, { etiqueta: 'A quién contratas', opciones: KS.map(k => [k, MO[k].n]), valor: null, cambia: v => { el1 = v; } }); cambia();
    api.boton(el, { texto: 'Firmar el contrato', pulsa: () => { if (!el1) return api.falla('Falta decidir a quién contratas.'); if (!R) return api.falla('Con estas condiciones aún no les has hecho el examen.'); const o = [...R].sort((x, y) => y - x), m = margen(o[0], o[1], n), d = o[0] - o[1], real = api.num(MO[el1].sabe * 100, 0);
      if (el1 !== 'brisa') return api.falla(`${MO[el1].n} sacaba un ${api.num(R[KS.indexOf(el1)] * 100, 0)}. En la oficina acierta el ${real} %. ${exa === 'publico' ? 'El examen famoso ya se lo había leído alguno.' : juez === 'auto' ? 'El corrector le daba por buenas respuestas largas y equivocadas.' : 'Con tan pocas preguntas ha tenido suerte.'}`);
      if (exa === 'publico' || juez === 'auto' || R[1] !== o[0]) return api.falla(`Brisa es buena elección, pero tu examen no lo demuestra: ${R[1] !== o[0] ? 'ahí no queda la primera.' : exa === 'publico' ? 'es el examen que ya está en internet.' : 'el corrector pica con las respuestas largas.'} Tu jefe no te lo firma.`);
      if (cuesta() > PRESU) return api.falla(`Has gastado ${cuesta()} minutos y tenías ${PRESU}.`); if (d <= m) return api.falla(`Brisa gana por ${api.num(d * 100, 0)} puntos y el margen es de ${api.num(m * 100, 0)}. Puede ser suerte: faltan preguntas.`);
      api.gana(`Brisa gana por ${api.num(d * 100, 0)} puntos, más que el margen de ${api.num(m * 100, 0)}. Titán baja del 96 al ${api.num(R[0] * 100, 0)} en cuanto las preguntas son nuevas.`); } });
  },
  nombre: { es: 'Evaluar asistentes', en: 'LLM evaluation, benchmark contamination, LLM-as-a-judge', texto: 'Haber visto ya las preguntas es <b>contaminación</b>. Que corrija otro modelo es usar un <b>modelo como juez</b>. Tus casos con su solución son tu <b>banco de pruebas</b> (evals).' },
  formula: 'margen ≈ 2 · √( (p₁(1−p₁) + p₂(1−p₂)) / n )',
  mas: 'El juez automático no es inútil: corrige miles en minutos. Pero antes hay que comprobar con unas decenas corregidas a mano que coincide contigo, darle la solución y criterios claros, y enseñarle las respuestas en distinto orden. Guarda tus preguntas en privado. Si las publicas, el año que viene ya se las sabrán.',
  resumen: 'Preguntas tuyas, bastantes, y un corrector al que no engañen las respuestas largas.',
  llamadas: [{ texto: 'Dos proveedores, los dos dicen ser el número uno en los exámenes de internet. Yo solo quiero saber quién contesta mejor a mis clientes.', porque: 'Los públicos pueden estar vistos. Hace falta un examen con casos propios.' }],
  origen: ['MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Hacer el examen'); await t.elige('A quién', 'titan'); await t.pulsa('Firmar'); await t.espera_falla(); await t.elige('Qué examen', 'mio'); await t.elige('Quién corrige', 'mano'); await t.elige('A quién', 'brisa'); await t.pulsa('Hacer el examen'); await t.pulsa('Firmar'); await t.espera_falla();
  await t.desliza('Preguntas', 200); await t.pulsa('Hacer el examen'); await t.pulsa('Firmar'); await t.espera_gana();
}
