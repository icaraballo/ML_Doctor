import { arbitro, arbol, usa, fallo, media, barajar } from './_comun.js';
// Tres hoteles: en cada uno los clientes se comportan distinto, y los del tercero son los más imprevisibles. La tabla viene ordenada por hotel.
function datos(u, n, orden) { const L = []; for (let i = 0; i < n; i++) { const h = orden ? Math.floor(i / n * 3) : Math.floor(u() * 3), dias = u() * 60, pers = 1 + Math.floor(u() * 5); let y = h === 0 ? +(dias > 35) : h === 1 ? +(dias > 15 && pers < 4) : +(pers > 3); if (u() < (h === 2 ? .24 : .03)) y = 1 - y; L.push([[h, dias, pers], y]); } return L; }
export default {
  id: 'ml-reparto', titulo: 'Sacó un diez y luego suspendió', nivel: 2, requisitos: ['ml-coste'],
  persona: { nombre: 'Gonzalo', oficio: 'director de tres hoteles', aspecto: { pelo: 'corto', barba: true } },
  gancho: 'El vendedor me juró que su programa acertaba casi todas las cancelaciones. Lo había examinado con las mismas reservas con las que estudió. En agosto fue otra historia.',
  explicacion: [
    'Hay que <b>apartar filas que el modelo no vea</b> y examinarlo con esas. Si apartas pocas, la nota depende de la suerte. Si apartas muchas, no le queda de qué aprender.',
    'Y ojo: la tabla viene ordenada, primero un hotel, luego otro y luego otro.',
  ],
  reto: { texto: 'Que la nota del examen se aleje de la real 2,2 puntos o menos, con un modelo que acierte el 82 %', pista: 'Si cortas la tabla por el final, el examen es solo del último hotel.' },
  montar(el, api) {
    const a = arbitro(api); let examen = 'mismo', aparta = 2;
    const vida = datos(api.azar(77), 3000), Xv = vida.map(f => f[0]), yv = vida.map(f => f[1]);
    api.opciones(el, { etiqueta: 'Con qué lo examinas', opciones: [['mismo', 'Con lo que estudió'], ['final', 'Con las últimas filas'], ['barajado', 'Barajo y aparto unas filas']], valor: examen, cambia: v => { examen = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'Filas que apartas', min: 1, max: 90, paso: 1, valor: aparta, formato: v => `${v} % · ${v * 12} filas`, cambia: v => { aparta = v; pinta(); } });
    const b = api.barras(el, { datos: [], max: 100, formato: v => v === null ? '¿?' : `${api.num(v, 0)} %` });
    const pinta = (n, r) => b.poner([['Nota del examen', n ?? null, 'a'], ['Nota en agosto', r ?? null, 'b']]);
    pinta();
    api.boton(el, { texto: 'Examinar y esperar a agosto', pulsa: () => {
      const notas = [], reales = [];
      for (let s = 0; s < 30; s++) {
        const u = api.azar(100 + s), base = datos(u, 1200, true), L = examen === 'barajado' ? barajar(base, u) : base, k = Math.max(1, Math.round(1200 * aparta / 100));
        const tr = examen === 'mismo' ? L : L.slice(0, 1200 - k), te = examen === 'mismo' ? L : L.slice(1200 - k), m = arbol(tr.map(f => f[0]), tr.map(f => f[1]), { prof: 9, minimo: 5 }), f = x => usa(m, x);
        notas.push(100 - fallo(f, te.map(q => q[0]), te.map(q => q[1]))); reales.push(100 - fallo(f, Xv, yv));
      }
      const n = media(notas), r = media(reales), d = media(notas.map((v, i) => Math.abs(v - reales[i]))); pinta(n, r);
      const txt = `Nota: ${api.num(n, 0)} %. En agosto: ${api.num(r, 0)} %. `, k = aparta * 12;
      if (examen === 'mismo') return a.falla(txt + 'Se sabía parte de las respuestas de memoria. Esa nota no dice nada.');
      if (d > 2.2) return a.falla(txt + (examen === 'final' ? `La nota se va ${api.num(d)} puntos de la realidad: solo lo has examinado con el último hotel, y no todos son iguales.` : `He repetido el examen 30 veces: con ${k} filas, la nota se va de media ${api.num(d)} puntos. Es muy poca gente para fiarse.`));
      if (r < 82) return a.falla(txt + `La nota es de fiar, pero el modelo es flojo: con ${1200 - k} filas no le llega para aprender.`);
      a.gana(txt + `Repetido 30 veces, el examen se va solo ${api.num(d)} puntos. Ahora Gonzalo sabe lo que compra antes de comprarlo.`);
    } });
  },
  nombre: { es: 'Entrenamiento, validación y examen', en: 'train, dev and test sets', texto: 'Con train estudia. Con dev comparas y ajustas. Con test haces un único examen final. Los tres tienen que parecerse a lo que verá de verdad.' },
  mas: 'Lo habitual es 60/20/20. Con un millón de filas basta 98/1/1: diez mil ya son un examen fiable. Si trabajas con varios países, mezcla todos en dev y en test. Y si miras el test muchas veces para decidir, deja de ser un examen.',
  resumen: 'Examina siempre con filas que no ha visto, barajadas y suficientes.',
  llamadas: [{ texto: 'Mi modelo acierta el 100 % de los datos con los que aprendió. ¿Lo pongo en marcha mañana?', porque: 'Falta examinarlo con datos que no haya visto.' }],
  origen: ['ml-03', 'c3-01'],
};
export async function prueba(t) {
  await t.pulsa('Examinar y esperar a agosto'); await t.espera_falla();
  await t.elige('Con qué lo examinas', 'barajado'); await t.desliza('Filas que apartas', 25); await t.pulsa('Examinar y esperar a agosto'); await t.espera_gana();
}
