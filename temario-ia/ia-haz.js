// Probabilidad de cada palabra según la anterior. «.» cierra la frase.
const T = {
  '': { 'El': .38, 'Mañana': .32, 'Cierran': .3 }, 'El': { museo: .36, lunes: .34, sitio: .3 }, museo: { cierra: .45, está: .35, '.': .2 }, lunes: { cierra: .5, hay: .3, '.': .2 }, sitio: { cierra: .6, '.': .4 },
  'Mañana': { cierra: .55, cierran: .3, '.': .15 }, 'Cierran': { mañana: .47, '.': .53 }, cierran: { 'el museo': .7, '.': .3 }, cierra: { 'el museo': .55, pronto: .25, '.': .2 }, está: { cerrado: .7, abierto: .3 }, hay: { fiesta: .6, cola: .4 }, mañana: { 'el museo': .85, '.': .15 }, 'el museo': { '.': 1 }, pronto: { '.': 1 }, cerrado: { '.': 1 }, abierto: { '.': 1 }, fiesta: { '.': 1 }, cola: { '.': 1 } };
export function haz(K, justo) {
  let vivas = [{ w: [], p: 1 }], fin = [], mira = 0; const pasos = []; const nota = f => justo ? Math.log(f.p) / f.w.length : Math.log(f.p);
  for (let t = 0; t < 8 && vivas.length; t++) { const c = vivas.flatMap(f => Object.entries(T[f.w.at(-1) ?? '']).map(([w, q]) => { mira++; return { w: [...f.w, w], p: f.p * q }; })).sort((a, b) => b.p - a.p).slice(0, K); pasos.push(c); fin.push(...c.filter(f => f.w.at(-1) === '.')); vivas = c.filter(f => f.w.at(-1) !== '.'); }
  fin.sort((a, b) => nota(b) - nota(a)); return { mejor: fin[0], pasos, mira };
}
const texto = f => f.w.join(' ').replace(' .', '.');
export default {
  id: 'ia-haz', titulo: 'No te cases con la primera', nivel: 4, requisitos: ['ia-siguiente'],
  persona: { nombre: 'Yolanda', oficio: 'intérprete', aspecto: { pelo: 'largo' } },
  gancho: 'El traductor elige siempre la palabra que mejor suena en ese momento. Empieza de maravilla y luego se mete en un callejón. Yo guardo dos o tres versiones en la cabeza hasta el final.',
  explicacion: [
    'La probabilidad de una frase es la de todas sus palabras <b>multiplicadas</b>. La mejor primera palabra no siempre lleva a la mejor frase.',
    'En vez de seguir un solo camino, se guardan los <b>K mejores</b> en cada paso. Más caminos, más cuentas. Y ojo: una frase corta multiplica menos veces, así que juega con ventaja.',
  ],
  reto: { texto: 'Que salga «Cierran mañana el museo.» mirando menos de 30 opciones', pista: 'Con un camino, esa frase ni se mira. Con muchos, gana una demasiado corta. Hay dos cosas que tocar.' },
  montar(el, api) {
    let K = 1, justo = false; const t = api.tabla(el, { columnas: ['Paso', 'Caminos que sigues vivos', 'Probabilidad'], filas: [] });
    const cero = () => t.poner({ filas: [] });
    api.deslizador(el, { etiqueta: 'Caminos que guardas (K)', min: 1, max: 8, valor: K, cambia: v => { K = v; cero(); } });
    api.interruptor(el, { etiqueta: 'Repartir la nota entre las palabras', cambia: v => { justo = v; cero(); } });
    api.boton(el, { texto: 'Traducir', pulsa: async () => { const r = haz(K, justo), F = []; for (let i = 0; i < r.pasos.length; i++) { r.pasos[i].forEach((f, k) => F.push([k ? '' : i + 1, texto(f), api.pct(f.p, 1)])); t.poner({ filas: F }); await api.espera(220); }
      const s = texto(r.mejor), n = r.mejor.w.length - 1; if (s === 'Cierran mañana el museo.' && r.mira < 30) return api.gana(`Sale «${s}» con un ${api.pct(r.mejor.p, 1)}, mirando ${r.mira} opciones. El que iba primero al empezar no era el mejor al final.`);
      if (s === 'Cierran mañana el museo.') return api.falla(`Sale la buena, pero has mirado ${r.mira} opciones. Con menos caminos también llegas.`);
      api.falla(`Sale «${s}» (${api.pct(r.mejor.p, 1)}). ${K < 3 ? 'La buena empieza por «Cierran», que al principio iba la última, y la has soltado en el primer paso.' : n <= 3 ? 'La buena ha llegado al final, pero esta es más corta: multiplica menos veces y parece más probable.' : ''}`); } });
  },
  nombre: { es: 'Búsqueda en haz', en: 'beam search', texto: 'Guardar K caminos es la búsqueda en haz. Con K = 1 es <b>greedy search</b>, la búsqueda voraz. Repartir la nota entre las palabras es la <b>normalización por longitud</b>.' },
  formula: 'nota = (1 / n) · Σ log p(palabra | anteriores)',
  mas: 'No garantiza la mejor frase posible, solo una mejor que la voraz. Se usa sobre todo al traducir o transcribir, donde hay una respuesta buena. Para conversar o escribir, los asistentes suelen sortear la palabra siguiente, con temperatura, porque la frase más probable de todas suele ser sosa.',
  resumen: 'Guarda varios caminos: la mejor primera palabra no siempre lleva a la mejor frase.',
  llamadas: [{ texto: 'Mi transcriptor escribe palabra a palabra la que mejor le suena y a mitad de frase se ha metido en un disparate del que ya no sale.', porque: 'Va casado con la primera opción. Con varios caminos vivos puede echarse atrás.' }],
  origen: ['c5-02'],
};
export async function prueba(t) {
  await t.pulsa('Traducir'); await t.espera_falla(); await t.desliza('Caminos', 3); await t.pulsa('Traducir'); await t.espera_falla();
  await t.cambia('Repartir la nota'); await t.pulsa('Traducir'); await t.espera_gana();
}
