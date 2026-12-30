const DOC = ['El desayuno se sirve de 7 a 11 en el comedor.', 'La cena empieza a las 20.', 'Si sales pronto, pide un picnic la noche antes.', 'Se admiten mascotas de menos de 10 kilos.', 'Pagan 8 euros por noche.', 'No pueden entrar en el comedor.', 'La tele tiene 60 canales y se enciende con el botón rojo.', 'El mando está en el cajón.', 'Para ver tus series, conecta el móvil a la pantalla.', 'Error E-47: apaga el aparato y espera diez segundos.', 'Error E-12: falta la tarjeta.', 'Si sigue igual, llama a recepción.', 'La piscina abre de 10 a 20.', 'Los niños entran con un adulto.', 'Hay toallas en la puerta.', 'Aparcar cuesta 12 euros al día.', 'Las llaves se dejan en recepción.', 'La salida es antes de las 12.'];
const PRE = [
  { q: '¿A qué hora es el desayuno?', hace: [0], bien: 'De 7 a 11, en el comedor.', inv: 'De 8 a 10.' },
  { q: '¿Cuánto cuesta llevar a mi perro?', hace: [3, 4], bien: '8 euros por noche, si pesa menos de 10 kilos.', inv: 'Es gratis, faltaría más.' },
  { q: 'La pantalla de la tele pone E-47', hace: [9], bien: 'Apágala y espera diez segundos.', inv: 'Es que falta señal de antena.' },
  { q: '¿Tenéis helipuerto?', hace: null, bien: 'No lo encuentro en la guía.', inv: 'Sí, en la azotea, abierto 24 horas.' } ];
// Un «mapa de significados» mínimo: cada raíz cae en un tema.
const TEMA = [['desay', 'cena', 'comed', 'picni'], ['hora', 'empie', 'abre', 'antes', 'sirve'], ['perro', 'masco', 'kilos', 'gato'], ['cuest', 'euros', 'pagan', 'preci'], ['tele', 'panta', 'canal', 'mando', 'serie', 'encie'], ['error', 'apara', 'apaga'], ['pisci', 'toall'], ['aparc', 'coche'], ['llave', 'salid', 'recep', 'tarje']];
const raiz = s => s.toLowerCase().normalize('NFC').replace(/[¿?.,:¡!]/g, '').split(' ').map(w => w.slice(0, 5)), VACIAS = new Set(['el', 'la', 'los', 'las', 'de', 'a', 'en', 'y', 'es', 'se', 'que', 'qué', 'mi', 'con', 'un', 'tus', 'al', 'por', 'si', 'hay', 'ver', 'para', 'del']);
const tema = s => { const r = raiz(s); return TEMA.map(t => r.filter(w => t.includes(w)).length); };
/** Busca los k mejores trozos por palabras (raras pesan más), por significado (coseno) o sumando los dos puestos. */
export function busca(q, tam, k, modo) { const Z = []; for (let i = 0; i < DOC.length; i += tam) Z.push([...Array(Math.min(tam, DOC.length - i)).keys()].map(j => i + j)); const T = Z.map(z => z.map(i => DOC[i]).join(' ')), R = T.map(raiz), rq = raiz(q).filter(w => !VACIAS.has(w));
  const pal = R.map(r => rq.reduce((s, w) => s + (r.includes(w) ? Math.log(1 + Z.length / R.filter(x => x.includes(w)).length) : 0), 0)), a = tema(q), sig = T.map(t => { const b = tema(t), p = a.reduce((s, x, i) => s + x * b[i], 0); return p / (Math.hypot(...a) * Math.hypot(...b) || 1); });
  const puesto = v => { const o = v.map((x, i) => [x, i]).filter(x => x[0] > 1e-9).sort((x, y) => y[0] - x[0] || x[1] - y[1]), r = Array(v.length).fill(0); o.forEach(([, i], j) => { r[i] = 1 / (1 + j); }); return r; };
  const n = modo === 'palabras' ? pal : modo === 'significado' ? sig : puesto(pal).map((x, i) => x + puesto(sig)[i]); return n.map((x, i) => [x, i]).filter(x => x[0] > 1e-9).sort((x, y) => y[0] - x[0] || x[1] - y[1]).slice(0, k).flatMap(([, i]) => Z[i]); }
export const TOPE = 7;
export function responde(p, tam, k, modo, solo) { const v = busca(p.q, tam, k, modo), hay = p.hace && p.hace.every(i => v.includes(i)), lio = v.length > TOPE; if (hay && !lio) return { v, ok: true, t: p.bien }; if (!solo) return { v, ok: false, t: p.inv, por: 'inventa', lio }; return { v, ok: !p.hace, t: lio ? 'Me he perdido entre tanto texto.' : 'No lo encuentro en la guía.', por: lio ? 'lio' : 'falta', lio }; }
export default {
  id: 'ia-rag', titulo: 'Primero busca, luego habla', nivel: 3, requisitos: ['ia-mapa', 'ia-alucina'],
  persona: { nombre: 'Encarna', oficio: 'recepcionista de hotel', aspecto: { pelo: 'moño', gafas: true } },
  gancho: 'El asistente no ha leído la guía de nuestro hotel. Le preguntaron por el helipuerto y dijo que está en la azotea, abierto 24 horas. Vino un señor en helicóptero.',
  explicacion: [
    'En vez de volver a entrenarlo, se corta la guía en trozos. Con cada pregunta se <b>buscan los trozos que pegan</b> y se le ponen delante para que conteste con eso.',
    'Buscar por palabras acierta con los códigos. Buscar por significado sabe que un perro es una mascota. Si el trozo es muy corto, pierde el hilo. Si das demasiado, se lía.',
  ],
  reto: { texto: 'Las 4 preguntas bien contestadas', pista: 'Toca una pregunta para ver qué trozos ha encontrado. El precio del perro está en la frase siguiente a la de las mascotas.' },
  montar(el, api) {
    let tam = 1, k = 1, modo = 'palabras', solo = false, R = null, ve = 0; const filas = () => PRE.map((p, i) => [p.q, R ? `${R[i].ok ? '✓' : '✗'} ${R[i].t}` : '…']);
    const t = api.tabla(el, { columnas: ['Pregunta', 'Contesta'], filas: filas(), marca: i => R ? (R[i].ok ? 'bien' : 'mal') : '', toca: i => { ve = i; mira(); } }), z = api.texto(el, '');
    const mira = () => { const v = busca(PRE[ve].q, tam, k, modo); z.poner(`<small><b>${PRE[ve].q}</b> Le pones delante ${v.length === 1 ? 'una frase' : v.length + ' frases'}${v.length ? ': ' + v.slice(0, 9).map(i => DOC[i]).join(' ') + (v.length > 9 ? ' …' : '') : '. No hay nada que pegue.'}</small>`); };
    const cambia = () => { R = null; t.poner({ filas: filas() }); mira(); };
    api.opciones(el, { etiqueta: 'Cómo cortas la guía', opciones: [[1, 'Frase a frase'], [3, 'De tres en tres'], [18, 'Sin cortar']], valor: tam, cambia: v => { tam = v; cambia(); } });
    api.deslizador(el, { etiqueta: 'Trozos que le das', min: 1, max: 5, valor: k, cambia: v => { k = v; cambia(); } });
    api.opciones(el, { etiqueta: 'Cómo buscas', opciones: [['palabras', 'Por palabras'], ['significado', 'Por significado'], ['ambas', 'Las dos']], valor: modo, cambia: v => { modo = v; cambia(); } });
    api.interruptor(el, { etiqueta: 'Contestar solo con lo que ha encontrado', cambia: v => { solo = v; cambia(); } }); mira();
    api.boton(el, { texto: 'Abrir la recepción', pulsa: () => { R = PRE.map(p => responde(p, tam, k, modo, solo)); t.poner({ filas: filas() }); const n = R.filter(r => r.ok).length, m = R.findIndex(r => !r.ok); if (m < 0) return api.gana('Las cuatro. Encuentra lo que hay, une el perro con las mascotas, da con el código y reconoce lo que no está.');
      const r = R[m], p = PRE[m]; ve = m; mira(); api.falla(`${n} de 4. A «${p.q}» contesta «${r.t}» ${r.lio ? `Le has dado ${r.v.length} frases y se pierde: hasta ${TOPE} se apaña.` : !p.hace ? 'Eso no está en la guía. Como nadie le ha dicho que no invente, inventa.' : m === 1 && r.v.includes(3) ? 'Ha encontrado lo de las mascotas, pero el precio está en la frase siguiente y se quedó fuera.' : m === 1 ? '«Perro» no sale en la guía: pone «mascotas». Por palabras no lo encuentra.' : 'La frase buena no está entre las que ha encontrado.'}`); } });
  },
  nombre: { es: 'RAG: buscar y luego contestar', en: 'retrieval-augmented generation, chunking, hybrid search', texto: 'Buscar por palabras se suele hacer con <b>BM25</b>. Buscar por significado, con <b>vectores</b>. Sumar los dos es <b>búsqueda híbrida</b>. Una segunda criba que reordena lo encontrado se llama <b>reranking</b>.' },
  mas: 'En unas pruebas de Anthropic, la búsqueda no encontraba lo que hacía falta el 5,7 % de las veces. Añadiendo a cada trozo una línea de contexto y las dos búsquedas bajó al 2,9 %, y con reranking, al 1,9 %. Si todo tu material son unas 500 páginas o menos, ni siquiera hace falta buscar: se le puede dar entero. Lo que le cabe de una vez es su <b>ventana de contexto</b>, y llenarla de más empeora lo que recuerda. Aquí el tope de siete frases está exagerado para que se vea, y las respuestas están escritas de antemano. Lo que se calcula de verdad es la búsqueda.',
  resumen: 'Corta, busca y contesta solo con lo encontrado. Y si no está, que lo diga.',
  llamadas: [{ texto: 'Tenemos 3.000 páginas de normas que cambian cada semana. Quiero que el asistente conteste con la de hoy y enseñe de dónde la saca.', porque: 'Cambian cada semana: mejor buscarlas en el momento que volver a entrenar.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://www.anthropic.com/news/contextual-retrieval'],
};
export async function prueba(t) {
  await t.pulsa('Abrir la recepción'); await t.espera_falla(); await t.elige('Cómo buscas', 'ambas'); await t.cambia('Contestar solo'); await t.pulsa('Abrir la recepción'); await t.espera_falla(); await t.elige('Cómo cortas', 18); await t.pulsa('Abrir la recepción'); await t.espera_falla();
  await t.elige('Cómo cortas', 3); await t.desliza('Trozos', 2); await t.pulsa('Abrir la recepción'); await t.espera_gana();
}
