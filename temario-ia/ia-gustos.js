import { media } from './_comun.js';
const PEL = ['Boda en Cádiz', 'Amor de feria', 'Persecución', 'Zona cero', 'La última carta', 'Trueno'], VERA = [9, 8, 4, 5], REAL = [9, 3];
const GENTE = { paco: ['Paco', [6, 5, 1, 2, 6, 0]], luis: ['Luis', [7, 6, 7, 6, 6, 7]], marta: ['Marta', [4, 5, 9, 8, 4, 9]], ines: ['Inés', [10, 8, 5, 5, 9, 4]], saul: ['Saúl', [8, 3, 8, 4, 5, 6]] };
export function predecir(ids, centrar) { const mv = media(VERA); return [4, 5].map(j => { const v = media(ids.map(k => { const r = GENTE[k][1]; return centrar ? r[j] - media(r.slice(0, 4)) : r[j]; })); return Math.max(0, Math.min(10, centrar ? mv + v : v)); }); }
export default {
  id: 'ia-gustos', titulo: 'Gente como tú', nivel: 2, requisitos: ['ml-metricas'],
  persona: { nombre: 'Maruja', oficio: 'dueña de un videoclub', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'He puntuado cuatro películas y me quedan dos por ver. Mis clientes ya las han visto. Si encuentro a los que tienen mi mismo gusto, sabré si me van a gustar.',
  explicacion: [
    'Busca a los que <b>suben y bajan</b> en las mismas películas que Maruja. No importa si ponen notas más altas o más bajas en general.',
    'Hay gente que nunca pasa del 6 y gente que regala dieces. Para compararlos, a cada uno se le resta <b>su propia media</b>.',
  ],
  reto: { texto: 'Con dos personas o más, acierta las dos notas de Maruja con menos de 1 punto de fallo', pista: 'Paco es muy duro, pero fíjate en cuáles le gustan más y cuáles menos.' },
  montar(el, api) {
    let ids = [], cen = false; const filas = () => { const f = (n, r, c) => { const m = cen && c ? media(r.slice(0, 4)) : 0; return [n, ...r.map(v => v === '?' ? '?' : cen && c ? (v - m > 0 ? '+' : '') + api.num(v - m, 1) : v)]; }; return [f('<b>Maruja</b>', [...VERA, '?', '?'], true), ...Object.values(GENTE).map(([n, r]) => f(n, r, true))]; };
    const t = api.tabla(el, { columnas: ['', ...PEL], filas: filas(), marca: i => i && ids.includes(Object.keys(GENTE)[i - 1]) ? 'sel' : '' });
    api.interruptor(el, { etiqueta: 'Restar a cada uno su media', cambia: v => { cen = v; t.poner({ filas: filas() }); } });
    api.fichas(el, { etiqueta: 'Gente con el gusto de Maruja', varias: true, fichas: Object.entries(GENTE).map(([k, g]) => [k, g[0]]), cambia: v => { ids = v; t.pintar(); } });
    api.boton(el, { texto: 'Predecir las dos notas', pulsa: () => { if (ids.length < 2) return api.falla('Con una persona sola puede ser casualidad. Elige dos o más.');
      const p = predecir(ids, cen), e = p.map((v, i) => Math.abs(v - REAL[i])); b.poner(p.flatMap((v, i) => [[PEL[4 + i] + ', predicha', v, 'b'], [PEL[4 + i] + ', real', REAL[i], 'suave']]));
      if (Math.max(...e) < 1) return api.gana(`Para «La última carta» sale un ${api.num(p[0])} y Maruja le pone un 9. Para «Trueno», un ${api.num(p[1])} y le pone un 3.`);
      const raro = ids.find(k => !['paco', 'ines'].includes(k));
      api.falla(raro ? `Fallas por ${api.num(Math.max(...e))} puntos. ${raro === 'marta' ? 'A Marta le gusta justo lo que Maruja no soporta.' : `${GENTE[raro][0]} no sube y baja con Maruja: a los dos les gustan cosas distintas.`}` : `Fallas por ${api.num(Math.max(...e))} puntos. El gusto es el mismo, pero Paco puntúa muy bajo y arrastra la media.`); } });
    const b = api.barras(el, { datos: PEL.slice(4).flatMap(n => [[n + ', predicha', 0], [n + ', real', 0]]), max: 10, formato: v => v ? api.num(v) : '?' });
  },
  nombre: { es: 'Filtrado colaborativo', en: 'collaborative filtering, mean normalization', texto: 'Recomendar mirando a gente que valora como tú. Restar la media de cada uno es la <b>normalización de la media</b>.' },
  formula: 'nota = tu media + lo que se desvían los que se te parecen',
  mas: 'También se puede al revés: buscar <b>películas</b> parecidas a las que te gustaron, según quién las valoró. A lo grande, cada persona y cada película reciben una lista de números aprendida, y la nota sale de multiplicarlas: w·x + b. No hace falta que nadie puntúe: ver más de 30 segundos, un clic o un «me gusta» también cuentan. En los apuntes se resta la media de cada película, que además le da una nota razonable a quien acaba de llegar.',
  resumen: 'Busca a los que suben y bajan contigo, no a los que ponen tu misma nota.',
  llamadas: [{ texto: 'Vendo libros por internet. No sé de qué trata cada uno, pero tengo diez años de quién compró qué y cuánto le gustó.', porque: 'No hace falta saber de qué va el libro: basta con ver a quién más le gustó.' }],
  origen: ['ml-06', 'ml-07'],
};
export async function prueba(t) {
  await t.ficha('ines'); await t.ficha('luis'); await t.pulsa('Predecir'); await t.espera_falla(); await t.ficha('luis'); await t.ficha('paco'); await t.pulsa('Predecir'); await t.espera_falla();
  await t.cambia('Restar'); await t.pulsa('Predecir'); await t.espera_gana();
}
