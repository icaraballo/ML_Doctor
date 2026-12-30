import { media } from './_comun.js';
const N = 84, INI = 43, FIN = 56, SEM = [.75, .8, .9, 1, 1.45, 1.6, .5];
export default {
  id: 'bi-movil', titulo: 'El gráfico con hipo', nivel: 2, requisitos: [],
  persona: { nombre: 'Rocío', oficio: 'dueña de una pizzería', aspecto: { pelo: 'moño', gorro: 'cocina' } },
  gancho: 'Este gráfico parece un electrocardiograma. Sube el sábado, baja el domingo, sube, baja… Algo pasó hace unas semanas, pero con tanto pico no lo encuentro.',
  explicacion: ['Los picos son el sábado de siempre. Para quitarlos, cada día se cambia por <b>la media de los últimos días</b>.', 'Si coges pocos, sigue el hipo. Si coges muchos, borras también lo que buscas.'],
  reto: { texto: 'Quita el hipo y toca el gráfico donde empezó el bajón', pista: 'El hipo se repite cada semana. Si la media siempre incluye un sábado y un domingo, deja de saltar.' },
  montar(el, api) {
    const u = api.azar(12), Y = Array.from({ length: N }, (_, i) => 100 * SEM[i % 7] * (i >= INI && i <= FIN ? .62 : 1) * (.96 + u() * .08));
    const w = api.deslizador(el, { etiqueta: 'Días que promedias', min: 1, max: 40, paso: 1, valor: 1, cambia: () => pinta() });
    const cif = api.cifras(el, [{ id: 'h', etiqueta: 'Hipo que queda', valor: '' }, { id: 'b', etiqueta: 'Bajón que se ve', valor: '' }]);
    const M = k => Y.map((_, i) => i < k - 1 ? null : media(Y.slice(i - k + 1, i + 1)));
    // Hipo: vaivén típico dentro de una semana tranquila. Bajón: cuánto cae la línea respecto a lo normal.
    const mide = k => { const m = M(k), t = [14, 21, 28].map(a => m.slice(a, a + 7).filter(v => v !== null)).filter(s => s.length === 7).map(s => (Math.max(...s) - Math.min(...s)) / media(s)); const norm = media(Y.slice(0, INI)), min = Math.min(...m.slice(INI).filter(v => v !== null)); return { hipo: t.length ? media(t) : 0, baj: Math.max(0, 1 - min / norm) }; };
    const g = api.grafico(el, { x: [0, N - 1], y: [0, 180], ejeX: 'día', ejeY: 'pizzas', alto: 250 }).alTocar(x => {
      const k = w.valor, r = mide(k); marca = x; pinta();
      if (r.hipo > .15) return api.falla(`La línea aún da saltos del ${api.pct(r.hipo)} cada semana. Con tanto pico, ese punto podría ser un domingo cualquiera.`);
      if (k > 14) return api.falla(`Con ${k} días el bajón se ha quedado en un ${api.pct(r.baj)} y se reparte por todo el gráfico. Has borrado lo que buscabas.`);
      if (Math.abs(x - INI) > 4) return api.falla(`Ahí la media ${x < INI ? 'todavía iba normal' : 'ya llevaba días cayendo'}. Busca dónde se dobla la línea.`);
      api.gana(`Empezó hacia el día ${INI}: la semana en que cortaron la calle por obras. Con ${k} días, el sábado ya no tapa nada.`);
    });
    let marca = null;
    function pinta() {
      const k = w.valor, r = mide(k), m = M(k); g.limpiar(); g.linea(Y.map((v, i) => [i, v]), { c: 'suave', ancho: k > 1 ? 1 : 2.5 });
      if (k > 1) g.linea(m.map((v, i) => [i, v]).filter(p => p[1] !== null), { c: 'a', ancho: 4 });
      if (marca !== null) g.linea([[marca, 0], [marca, 180]], { c: 'acento', discontinua: true });
      cif.poner('h', api.pct(r.hipo), r.hipo < .15 ? 'bien' : 'mal'); cif.poner('b', k < 7 ? 'tapado' : api.pct(r.baj), k >= 7 && k <= 14 ? 'bien' : '');
    }
    pinta();
  },
  nombre: { es: 'Media móvil', en: 'rolling average', texto: 'Cada punto es la media de los últimos días. Una ventana de 7 borra lo que se repite cada semana.' },
  mas: 'Lo que se repite siempre en la misma época se llama <b>estacionalidad</b> (<i>seasonality</i>). Lo que sube y baja sin fecha fija, a menudo en plazos de más de un año, es un <b>ciclo</b>. La media móvil llega siempre un poco tarde, porque mira hacia atrás. Una línea de tendencia resume la dirección general con una recta.',
  resumen: 'Para ver la tendencia, promedia un ciclo entero: 7 días si el vaivén es semanal.',
  llamadas: [{ texto: 'Las visitas de mi web suben entre semana y se hunden el domingo. No sé si voy a más o a menos.', porque: 'Una media de 7 días quita el efecto del domingo.' }],
  origen: ['BI 13'],
};
export async function prueba(t) {
  await t.toca_grafico(43, 90); await t.espera_falla();
  await t.desliza('Días que promedias', 30); await t.toca_grafico(43, 90); await t.espera_falla();
  await t.desliza('Días que promedias', 7); await t.toca_grafico(43, 90); await t.espera_gana();
}
