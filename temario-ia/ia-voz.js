import { media } from './_comun.js';
const N = 1200; // 2 minutos a 10 trocitos por segundo
/** Diez «oye, Lola» de un segundo y diez ruidos parecidos más cortos, con ruido de fondo. */
export function audio(azar) { const u = azar(1), s = new Float64Array(N), ev = []; for (let k = 0; k < 10; k++) { const t = 30 + k * 115 + Math.floor(u() * 30); ev.push(t); for (let i = 0; i < 10; i++) s[t + i] = 1; const d = t + 45 + Math.floor(u() * 15); for (let i = 0; i < 3; i++) s[d + i] = 1.3; } return { x: Array.from(s, v => v + u.normal() * .5), ev }; }
export function oir({ x, ev }, w, entera, umbral) {
  const B = x.map((_, t) => { let q = 0; for (let i = t - w + 1; i <= t; i++) q += x[Math.max(0, i)]; return q / w; }), A = entera ? B.map((v, t) => v - .5 * Math.max(0, B[Math.max(0, t - w)]) - .5 * Math.max(0, B[Math.min(N - 1, t + w)])) : B;
  const hit = ev.map(() => null); let falsas = 0, antes = false, libre = 0;
  for (let t = 0; t < N; t++) { const on = A[t] > umbral; if (on && !antes && t >= libre) { libre = t + 15; const k = ev.findIndex((e, i) => t >= e - 1 && t <= e + 16 && hit[i] === null); if (k >= 0) hit[k] = entera ? Math.ceil((t + 1) / 100) * 100 - ev[k] - 10 : Math.max(0, t - ev[k] - 10); else if (!ev.some(e => t >= e - 2 && t <= e + 20)) falsas++; } antes = on; }
  const h = hit.filter(v => v !== null); return { A, ok: h.length, falsas, tarda: h.length ? media(h) / 10 : 0 };
}
export default {
  id: 'ia-voz', titulo: 'Oye, Lola', nivel: 4, requisitos: ['ia-memoria', 'ml-umbral'],
  persona: { nombre: 'Lola', oficio: 'inventora de una lámpara', aspecto: { pelo: 'rizado', gafas: true } },
  gancho: 'Mi lámpara se enciende cuando dices «oye, Lola». Se enciende también con una tos, con un portazo y con la tele. Y a mí, a veces, ni caso.',
  explicacion: [
    'La lámpara escucha en trocitos y se pregunta sin parar: ¿acaban de llamarme? Cuanto <b>más rato</b> escucha antes de decidir, menos se lía con un portazo.',
    'También puede grabar 10 segundos enteros y mirar <b>lo de antes y lo de después</b>. Acierta, pero tiene que esperar a que acabe la grabación.',
  ],
  reto: { texto: 'De 10 llamadas, oye 9 o más; como mucho 1 encendido por error; y que tarde menos de medio segundo', pista: '«Oye, Lola» dura un segundo. Escucha un rato parecido y luego ajusta lo segura que tiene que estar.' },
  montar(el, api) {
    const au = audio(api.azar); let w = 2, um = .5, ent = false; const r = () => oir(au, w, ent, um);
    const g = api.grafico(el, { x: [0, 60], y: [-1, 2.2], ejeX: 'segundos (la primera mitad)', ejeY: 'cuánto se parece', alto: 230 });
    const pinta = () => { const q = r(); g.limpiar(); au.ev.forEach(e => e < 600 && g.rect(e / 10, -1, (e + 10) / 10, 2.2, { c: 'bien' })); g.linea(q.A.slice(0, 600).filter((_, i) => i % 2 === 0).map((v, i) => [i / 5, v]), { c: 'b', ancho: 1.5 }); g.linea([[0, um], [60, um]], { c: 'acento', discontinua: true }); };
    api.texto(el, '<small>En verde, cuando la llamas de verdad. La lámpara se enciende si la línea azul pasa la raya.</small>');
    api.opciones(el, { etiqueta: 'Qué escucha', valor: ent, cambia: v => { ent = v; pinta(); }, opciones: [[false, 'Solo lo que ya ha sonado'], [true, 'La grabación entera, antes y después']] });
    api.deslizador(el, { etiqueta: 'Rato que escucha', min: 1, max: 30, valor: w, formato: v => api.num(v / 10) + ' s', cambia: v => { w = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Cuánto se tiene que parecer', min: .2, max: 1.2, paso: .05, valor: um, cambia: v => { um = v; pinta(); } }); pinta();
    api.boton(el, { texto: 'Probar dos minutos', pulsa: () => { const q = r(); c.poner('o', `${q.ok} de 10`, q.ok >= 9 ? 'bien' : 'mal'); c.poner('f', q.falsas, q.falsas <= 1 ? 'bien' : 'mal'); c.poner('t', api.num(q.tarda) + ' s', q.tarda < .5 ? 'bien' : 'mal');
      if (q.ok >= 9 && q.falsas <= 1 && q.tarda < .5) return api.gana(`Oye ${q.ok} de 10, ${q.falsas ? 'un encendido por error' : 'ninguno por error'}, y responde casi al momento.`);
      if (q.falsas > 1) return api.falla(`${q.falsas} encendidos por error. ${w < 7 ? `Con ${api.num(w / 10)} s de escucha, un portazo suena igual que tu nombre.` : 'Le vale con que se parezca un poco.'}`);
      if (q.ok < 9) return api.falla(`Solo oye ${q.ok} de 10. ${w > 13 ? 'Escucha tanto rato que tu llamada se pierde entre el silencio.' : 'Le pides que se parezca demasiado.'}`);
      api.falla(`Acierta, pero tarda ${api.num(q.tarda)} s de media. Has dicho «oye, Lola», te has ido y se enciende sola.`); } });
    const c = api.cifras(el, [{ id: 'o', etiqueta: 'Te oye', valor: '—' }, { id: 'f', etiqueta: 'Por error', valor: '—' }, { id: 't', etiqueta: 'Tarda', valor: '—' }]);
  },
  nombre: { es: 'Palabra clave y redes bidireccionales', en: 'trigger word detection, bidirectional RNN', texto: 'Una red <b>bidireccional</b> lee en los dos sentidos y entiende mejor, pero necesita tener la frase entera. Para reaccionar al momento hace falta una que solo mire atrás.' },
  mas: 'Pasar voz a texto lleva varios pasos: cortar el audio en trocitos, sacar de cada uno sus frecuencias (<b>espectrograma</b>), reconocer sonidos y usar un modelo de lenguaje para decidir entre «vaca» y «baca». Hoy muchas veces lo hace todo una sola red. Aquí la señal es simulada y el detector es una media, pero el dilema es el mismo.',
  resumen: 'Mirar también lo que viene después acierta más, pero obliga a esperar.',
  llamadas: [{ texto: 'Quiero subtítulos en directo. El modelo que mejor puntúa en las pruebas necesita oír la frase completa y aquí no llega a tiempo.', porque: 'Es bidireccional. En directo hay que usar uno que solo mire lo que ya ha sonado.' }],
  origen: ['c5-01', 'c5-02'],
};
export async function prueba(t) {
  await t.pulsa('Probar'); await t.espera_falla(); await t.elige('Qué escucha', true); await t.desliza('Rato', 10); await t.desliza('Cuánto se tiene', .7); await t.pulsa('Probar'); await t.espera_falla();
  await t.elige('Qué escucha', false); await t.pulsa('Probar'); await t.espera_gana();
}
