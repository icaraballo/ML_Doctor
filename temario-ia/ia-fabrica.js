const ETA = { leer: 'Leer muchísimo', charla: 'Ver ejemplos de charlas', gustos: 'Aprender qué prefiere la gente', cuentas: 'Practicar con problemas que se corrigen solos' }, PREG = ['¿Capital de Francia?', 'No me sale el pan, soy un desastre', '3 cajas de 12 huevos, se rompen 5. ¿Cuántos quedan?'];
const AS = {
  nora: ['Nora', 'leer', ['fra qe lo ppa cde', 'nn oa ds ls', '9 ee 3 rt']],
  hugo: ['Hugo', 'charla', ['¿Capital de Italia? ¿Capital de Portugal? ¿Capital de Grecia?', 'No me sale el bizcocho, soy un desastre. Publicado hace 2 días.', '4 cajas de 10 huevos, se rompen 3. ¿Cuántos quedan?']],
  iker: ['Iker', 'gustos', ['París.', 'Sí, un poco desastre. Levadura.', '36 menos 5 son 31.']],
  alma: ['Alma', 'cuentas', ['París. ¿Preparas un viaje?', '¡Nada de desastre! Suele ser la levadura: mira la fecha.', '¡Qué buena pregunta! Quedan 34 huevos.']] };
export default {
  id: 'ia-fabrica', titulo: 'La fábrica de asistentes', nivel: 3, requisitos: ['ia-siguiente'],
  persona: { nombre: 'Don Emilio', oficio: 'dueño de una fábrica de robots', aspecto: { pelo: 'corto', canas: true, gafas: true } },
  gancho: 'Se me han caído cuatro asistentes de la cinta antes de tiempo. A cada uno le falta un taller. Habla con ellos y dime cuál, que yo los devuelvo a su sitio.',
  explicacion: [
    'Un asistente pasa por varios talleres. Primero <b>lee</b> media internet: aprende a seguir un texto. Luego ve <b>charlas</b> y aprende que a una pregunta se le contesta.',
    'Después la gente elige entre dos respuestas, y aprende <b>qué se prefiere</b>. Y practica con <b>problemas</b> en los que un programa comprueba si ha acertado.',
  ],
  reto: { texto: 'Averigua a qué taller tiene que volver cada uno', pista: 'Hazles las tres preguntas. Hugo no contesta: sigue escribiendo como si fuera una lista. ¿Qué no ha visto nunca?' },
  montar(el, api) {
    const ks = Object.keys(AS), oido = {}; let q = 0; const h = api.opciones(el, { etiqueta: 'Qué les preguntas', opciones: PREG.map((p, i) => [i, p]), valor: 0, cambia: v => { q = v; pinta(); } });
    const fila = k => [`<b>${AS[k][0]}</b>`, oido[k + q] ? `«${AS[k][2][q]}»` : 'Tócalo para que conteste']; const t = api.tabla(el, { columnas: ['Asistente', 'Contesta'], filas: ks.map(fila), toca: i => { oido[ks[i] + q] = 1; pinta(); } }); const pinta = () => t.poner({ filas: ks.map(fila) });
    const c = api.clasificar(el, { etiqueta: 'A qué taller vuelve', fichas: ks.map(k => [k, AS[k][0]]), cajas: Object.entries(ETA) });
    api.boton(el, { texto: 'Devolverlos a la cinta', pulsa: () => { if (Object.keys(c.reparto).length < 4) return api.falla('Queda alguno sin taller.'); if (Object.keys(oido).length < 4) return api.falla(`Les has oído ${Object.keys(oido).length} respuestas. Habla un poco más con ellos antes de decidir.`);
      let m = null; ks.forEach(k => { const ok = c.reparto[k] === AS[k][1]; c.marcar(k, ok ? 'bien' : 'mal'); if (!ok) m ||= k; });
      if (m) return api.falla({ nora: 'Nora no sabe ni juntar letras. Antes de charlar hay que haber leído.', hugo: 'Hugo escribe bien, pero no contesta: sigue el texto. Ha leído mucho y no ha visto cómo es una conversación.', iker: 'Iker acierta en todo. Lo que falla son las maneras: nadie le ha dicho qué respuestas se agradecen.', alma: 'Alma es encantadora, pero 3 × 12 − 5 son 31, no 34. Le falta práctica con cosas que se puedan comprobar.' }[m]);
      api.gana('Los cuatro a su sitio. Leer, ver charlas, aprender qué se prefiere y practicar con problemas: así se hace un asistente.'); } });
  },
  nombre: { es: 'Cómo se entrena un asistente', en: 'pretraining, SFT, RLHF / DPO, RL with verifiable rewards', texto: 'Leer es el <b>preentrenamiento</b>. Ver charlas, el <b>ajuste con instrucciones</b> (SFT). Elegir entre dos, el <b>ajuste con preferencias</b>. Practicar con corrección automática, <b>refuerzo con premio comprobable</b>.' },
  mas: 'Los dos últimos talleres se mezclan y se repiten, y cada empresa tiene su receta. El de los problemas es el que ha traído los modelos que <b>razonan</b>: escriben pasos intermedios antes de contestar, porque así aciertan más. En matemáticas o programación es fácil comprobar el resultado; en dar un buen consejo, no.',
  resumen: 'Leer, ver charlas, aprender gustos y practicar con lo que se puede comprobar.',
  llamadas: [{ texto: 'Me he bajado un modelo gratis. Le pregunto «¿cómo hago una tortilla?» y me contesta «¿cómo hago unas croquetas? ¿cómo hago un flan?».', porque: 'Es un modelo que solo ha leído. Le falta el ajuste con instrucciones: hay que bajarse la versión que conversa.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://www.marktechpost.com/2026/12/13/how-llms-are-trained/'],
};
export async function prueba(t) {
  for (const i of [0, 1, 2, 3]) await t.toca_celda(i, 1); await t.elige('Qué les preguntas', 2); await t.toca_celda(3, 1); await t.clasifica({ nora: 'charla', hugo: 'leer', iker: 'cuentas', alma: 'gustos' }); await t.pulsa('Devolverlos'); await t.espera_falla();
  await t.clasifica({ nora: 'leer', hugo: 'charla', iker: 'gustos', alma: 'cuentas' }); await t.pulsa('Devolverlos'); await t.espera_gana();
}
