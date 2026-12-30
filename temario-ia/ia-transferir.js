import { crearRed } from './_comun.js';
const r2 = (a, b) => Math.hypot(a, b), SABE = { manzanas: (a, b) => r2(a, b) < 1.3 ? 1 : 0, matriculas: (a, b) => a > b ? 1 : 0 }, NUEVO = (a, b) => r2(a, b) < 1.6 ? 0 : 1;
const datos = (azar, s, n, f) => { const u = azar(s), X = [], y = []; for (let i = 0; i < n; i++) { const a = -2 + 4 * u(), b = -2 + 4 * u(); X.push([a, b]); y.push(f(a, b)); } return { X, y }; };
export function probar(azar, base, cong, n) {
  const r = crearRed({ capas: [2, 14, 8, 1], azar: azar(8), alfa: .02 }); if (base !== 'cero') { const A = datos(azar, 4, 300, SABE[base]); for (let i = 0; i < 300; i++) r.paso(A.X, A.y); }
  const W = r.copiar(), P = datos(azar, 77, 500, NUEVO); let s = 0, f;
  for (let q = 1; q <= 5; q++) { const B = datos(azar, 100 + q, n, NUEVO), u = azar(q); r.poner(W); r.W[2].forEach(w => w.forEach((_, k) => { w[k] = u.normal() * .3; })); r.congeladas = cong; r.olvidar(); for (let i = 0; i < 200; i++) r.paso(B.X, B.y); s += r.fallo(P.X, P.y) / 5; if (q === 1) f = { P: r.copiar(), X: B.X.map((x, i) => [...x, B.y[i]]) }; }
  r.poner(f.P); return { fallo: s, f: r.predecir, puntos: f.X };
}
export default {
  id: 'ia-transferir', titulo: 'No empieces de cero', nivel: 3, requisitos: ['ia-neurona'],
  persona: { nombre: 'Fermín', oficio: 'cultivador de kiwis', aspecto: { pelo: 'corto', barba: true } },
  gancho: 'Quiero que la cámara aparte los kiwis golpeados, pero solo tengo 14 fotos buenas. Mi primo tiene un programa que mira manzanas, y el del aparcamiento, uno de matrículas. ¿Sirven de algo?',
  explicacion: [
    'Una red aprende por capas: las primeras captan cosas <b>generales</b> y la última decide. Si otra red ya vio miles de frutas, sus primeras capas te valen.',
    'Puedes <b>congelar</b> capas: esas no se tocan. Cuanto menos tienes que aprender, menos fotos necesitas.',
  ],
  reto: { texto: 'Con 14 fotos, que falle menos de 8 de cada 100 kiwis', pista: 'Elige la red que ya miraba algo parecido. Con tan pocas fotos, cuanto menos haya que mover, mejor.' },
  montar(el, api) {
    let base = 'cero', cong = 0; const m = api.mapa(el, { x: [-2, 2], y: [-2, 2], f: () => .5, puntos: [] });
    const borra = () => m.poner({ f: () => .5 });
    api.opciones(el, { etiqueta: 'De qué red partes', valor: base, cambia: v => { base = v; borra(); }, opciones: [['cero', 'De ninguna'], ['matriculas', 'La de matrículas'], ['manzanas', 'La de manzanas']] });
    api.opciones(el, { etiqueta: 'Capas que dejas congeladas', valor: cong, cambia: v => { cong = v; borra(); }, opciones: [[0, 'Ninguna'], [1, 'La primera'], [2, 'Todas menos la última']] });
    const reg = []; api.boton(el, { texto: 'Entrenar con las 14 fotos', pulsa: async () => {
      await api.espera(60); const r = probar(api.azar, base, cong, 14); m.poner({ f: r.f, puntos: r.puntos });
      reg.unshift([{ cero: 'Ninguna', matriculas: 'Matrículas', manzanas: 'Manzanas' }[base], ['ninguna', 'la primera', 'casi todas'][cong], api.num(r.fallo) + ' %']); t.poner({ filas: reg.slice(0, 5) });
      if (r.fallo < 8) return api.gana(`Falla ${api.num(r.fallo)} de cada 100 con solo 14 fotos. Lo de encontrar golpes ya lo sabía; tú solo le has enseñado a decir «este no».`);
      api.falla(base === 'cero' ? `Falla ${api.num(r.fallo)} de cada 100. ${cong ? 'Has congelado capas que no sabían nada: está mirando a través de ruido.' : 'Tiene que aprenderlo todo desde cero, y 14 fotos no dan.'}` : base === 'matriculas' ? `Falla ${api.num(r.fallo)} de cada 100. Lo que sirve para leer matrículas no sirve para ver golpes.` : `Falla ${api.num(r.fallo)} de cada 100. Partías bien, pero al dejar que 14 fotos muevan ${cong ? 'casi toda' : 'toda'} la red, estropean lo que ya sabía.`);
    } });
    const t = api.tabla(el, { columnas: ['Parte de', 'Congeladas', 'Falla'], filas: reg });
    api.texto(el, '<small>Cada resultado es la media de 5 grupos distintos de 14 fotos.</small>');
  },
  nombre: { es: 'Aprendizaje por transferencia', en: 'transfer learning', texto: 'Se parte de una red ya entrenada (<b>preentrenada</b>), se congelan sus primeras capas y se vuelve a entrenar el final con tus pocos datos. Eso último se llama <b>ajuste fino</b> (fine-tuning).' },
  mas: 'Funciona si las dos tareas miran lo mismo (fotos con fotos, audio con audio) y si la primera tenía muchos más datos. Si tienes muchas fotos tuyas, descongela más capas. Es lo que se hace casi siempre en la práctica: también los asistentes de texto se adaptan así. Para arañar un último punto en un concurso se entrenan varias redes y se hace la media (<b>ensembling</b>), o se miran varios recortes de la misma foto (<b>multi-crop</b>). En un producto no suele compensar: multiplica el coste.',
  resumen: 'Con pocos datos, parte de una red que ya sepa mirar algo parecido.',
  llamadas: [{ texto: 'Tengo 100 radiografías y el hospital quiere un detector para el mes que viene. Entrenar una red entera pide un millón de imágenes.', porque: 'Otra red ya aprendió a ver con ese millón. Tú solo reentrenas las últimas capas.' }],
  origen: ['c3-02', 'c4-03'],
};
export async function prueba(t) {
  await t.pulsa('Entrenar'); await t.espera_falla(); await t.elige('De qué red', 'matriculas'); await t.elige('Capas que', 2); await t.pulsa('Entrenar'); await t.espera_falla();
  await t.elige('De qué red', 'manzanas'); await t.pulsa('Entrenar'); await t.espera_gana();
}
