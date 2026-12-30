const N = 1000, FALLO = [0, -1, -3, -9];
/** 1000 preguntas; en cada una el modelo está seguro en un tanto por uno y, si contesta, acierta con esa probabilidad. Contesta solo si le compensa. */
export function contesta(azar, fallo, nose) { const u = azar(41); let ok = 0, mal = 0, calla = 0, pts = 0; const H = Array.from({ length: 10 }, () => [0, 0]); for (let i = 0; i < N; i++) { const z = u(), c = z < .45 ? .8 + .2 * u() : .05 + .75 * u(), ac = u() < c, e = c + (1 - c) * fallo, k = Math.min(9, Math.floor(c * 10)); if (e > nose) { H[k][0]++; ac ? (ok++, pts++) : (mal++, pts += fallo); } else { H[k][1]++; calla++; pts += nose; } } return { ok: ok / N, mal: mal / N, calla: calla / N, pts, H, corte: Math.max(0, (nose - fallo) / (1 - fallo)) }; }
export default {
  id: 'ia-alucina', titulo: 'Contesta aunque no sepas', nivel: 3, requisitos: ['ia-siguiente', 'ml-calibrar'],
  persona: { nombre: 'Gonzalo', oficio: 'bibliotecario', aspecto: { pelo: 'corto', gafas: true, canas: true } },
  gancho: 'Le pregunto a mi asistente por un libro que no existe y me da el autor, el año y la editorial. ¡Con un aplomo! Nunca me ha dicho «no lo sé». ¿Es que nadie se lo ha premiado?',
  explicacion: [
    'Si en un examen fallar no resta, dejar una pregunta en blanco es de tontos: siempre conviene <b>inventar</b>. A los asistentes se les ha examinado así.',
    'Este sabe más o menos lo seguro que está de cada respuesta. Tú pones las reglas del examen, y él hará lo que más puntos le dé.',
  ],
  reto: { texto: 'Que se invente 6 respuestas de cada 100 como mucho y conteste al menos 40', pista: 'Mira a partir de qué seguridad le compensa contestar. Un castigo suave no basta y uno enorme lo deja mudo.' },
  montar(el, api) {
    let f = 0, n = 0; const dt = () => { const r = contesta(api.azar, f, n); cf.poner('c', r.corte > 0 ? api.pct(r.corte) : 'nada'); ['o', 'm', 'q'].forEach(k => cf.poner(k, '?')); };
    const cf = api.cifras(el, [{ id: 'c', etiqueta: 'Contesta si está seguro al' }, { id: 'o', etiqueta: 'Acierta' }, { id: 'm', etiqueta: 'Se inventa' }, { id: 'q', etiqueta: 'Dice «no lo sé»' }]);
    api.opciones(el, { etiqueta: 'Si falla', opciones: FALLO.map(x => [x, x ? `Resta ${-x}` : 'No pasa nada']), valor: 0, cambia: v => { f = v; dt(); } });
    api.opciones(el, { etiqueta: 'Si dice «no lo sé»', opciones: [[0, 'Ni suma ni resta'], [.3, 'Suma 0,3'], [.9, 'Suma 0,9']], valor: 0, cambia: v => { n = v; dt(); } }); dt();
    api.texto(el, '<small>Acertar siempre suma 1. Abajo, las preguntas según lo seguro que está. En naranja, las que contesta.</small>'); const b = api.barras(el, { datos: Array(10).fill(0).map((_, i) => [`${i * 10}–${i * 10 + 10} %`, 0]), max: 260, formato: v => api.num(v, 0) });
    api.boton(el, { texto: 'Hacerle 1.000 preguntas', pulsa: () => { const r = contesta(api.azar, f, n), va = r.ok + r.mal; cf.poner('o', api.pct(r.ok)); cf.poner('m', api.pct(r.mal), r.mal <= .06 ? 'bien' : 'mal'); cf.poner('q', api.pct(r.calla), va >= .4 ? 'bien' : 'mal'); b.poner(r.H.map(([si, no], i) => [`${i * 10}–${i * 10 + 10} %`, si + no, si >= no && si ? 'a' : 'suave']));
      if (r.mal <= .06 && va >= .4) return api.gana(`Se inventa el ${api.pct(r.mal)} y contesta el ${api.pct(va)}. Es el mismo modelo que al principio. Solo ha cambiado lo que le premias.`);
      api.falla(va < .4 ? `Solo contesta el ${api.pct(va)}. Le sale tan a cuenta callarse que ya no sirve para nada.` : r.corte === 0 ? `Contesta a todo y se inventa el ${api.pct(r.mal)}. Decir «no lo sé» no le da nada, así que prueba suerte hasta cuando está seguro al 5 %.` : `Se inventa el ${api.pct(r.mal)}. Todavía le compensa contestar con un ${api.pct(r.corte)} de seguridad.`); } });
  },
  nombre: { es: 'Alucinaciones', en: 'hallucinations, abstention, calibration', texto: 'Inventar con aplomo se llama <b>alucinar</b>. Decir «no lo sé» a tiempo es <b>abstenerse</b>. Para que funcione, su seguridad tiene que estar <b>calibrada</b>: al 80 %, acertar 8 de 10.' },
  formula: 'contesta si seguridad &gt; (premio por callar + castigo) / (1 + castigo)',
  mas: 'OpenAI lo contó con sus propios modelos en un examen de datos sueltos. Uno callaba el 1 % de las veces, acertaba el 24 % y se inventaba el 75 %. Otro callaba el 52 %, acertaba el 22 % y se inventaba el 26 %. En una tabla que solo cuenta aciertos, el primero queda mejor. No es la única causa de los inventos, y ninguna regla los deja en cero: para datos importantes, que cite de dónde lo saca.',
  resumen: 'Si fallar no resta, inventar compensa. Premia un «no lo sé» a tiempo.',
  llamadas: [{ texto: 'Nuestro asistente acierta más preguntas que el de la competencia. El nuestro no calla nunca, eso sí, y los abogados están nerviosos.', porque: 'Contar solo aciertos premia inventar. Hay que restar los fallos con aplomo y dar valor a callarse.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://openai.com/index/why-language-models-hallucinate/'],
};
export async function prueba(t) {
  await t.pulsa('Hacerle'); await t.espera_falla(); await t.elige('Si falla', -1); await t.pulsa('Hacerle'); await t.espera_falla(); await t.elige('Si falla', -9); await t.elige('Si dice', .9); await t.pulsa('Hacerle'); await t.espera_falla();
  await t.elige('Si dice', 0); await t.elige('Si falla', -3); await t.pulsa('Hacerle'); await t.espera_gana();
}
