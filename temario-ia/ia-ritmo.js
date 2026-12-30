const T = 100;
/** Pista de 20 m. Los primeros son una rampa muy empinada (más de 19), luego llano y al final un hoyo con baches (ruido). */
export function aparcar(azar, al, recorte, semilla) {
  const u = azar(semilla), cam = [[0, 20]]; let w = 20;
  for (let t = 0; t < T; t++) { const f = t / (T - 1) * 2, i = Math.min(1, Math.floor(f)), a = al[i] + (al[i + 1] - al[i]) * (f - i), q = Math.abs(w);
    let g = (q > 19 ? Math.sign(w) * (1 + 99 * (q - 19)) : q > 1 ? Math.sign(w) : w) + u.normal() * 1.2; if (recorte) g = Math.max(-2, Math.min(2, g));
    w -= a * g; cam.push([t + 1, w]); if (Math.abs(w) > 1e4) return { cam, roto: t + 1 }; }
  return { cam, dist: Math.abs(w) };
}
export default {
  id: 'ia-ritmo', titulo: 'Frenar antes de aparcar', nivel: 3, requisitos: ['ia-optimizar'],
  persona: { nombre: 'Vicente', oficio: 'conductor de autobús', aspecto: { pelo: 'calvo', gafas: true, gorro: 'gorra' } },
  gancho: 'Si salgo a toda mecha, en la rampa vuelco. Si voy despacio, no llego. Y si no freno al final, doy vueltas alrededor del hueco sin aparcar nunca.',
  explicacion: [
    'El largo del paso (<b>α</b>) no tiene por qué ser el mismo todo el viaje. Puedes empezar suave, acelerar y frenar.',
    'Arrastra los tres puntos: cuánto corres al salir, a mitad y al llegar. Se hacen 40 viajes con baches distintos.',
  ],
  reto: { texto: 'Que no vuelque ninguno de los 40 y acaben, de media, a menos de 0,3 m del hueco', pista: 'La rampa está al salir y el hueco al llegar: en los dos sitios conviene ir despacio. ¿Y en medio?' },
  montar(el, api) {
    const al = [.3, .3, .3]; let rec = false;
    api.texto(el, '<b>El pedal</b>');
    const p = api.grafico(el, { x: [0, 100], y: [0, .6], ejeX: 'paso del viaje', ejeY: 'α', alto: 200 });
    const pedal = () => { p.limpiar(); p.area([[0, al[0]], [50, al[1]], [100, al[2]]], { c: 'b' }); p.linea([[0, al[0]], [50, al[1]], [100, al[2]]], { c: 'b' }); };
    const asas = ['al salir', 'a mitad', 'al llegar'].map((n, i) => { const h = p.arrastrable(i * 50, al[i], { etiqueta: n, mueve: (x, y) => { al[i] = Math.max(.01, y); h.poner(i * 50, al[i]); pedal(); } }); return h; }); pedal();
    api.interruptor(el, { etiqueta: 'Limitador: ningún volantazo de más de 2', cambia: v => { rec = v; } });
    api.texto(el, '<b>El viaje</b>');
    const g = api.grafico(el, { x: [0, 100], y: [-5, 22], ejeX: 'paso del viaje', ejeY: 'metros al hueco', alto: 220 }); g.linea([[0, 0], [100, 0]], { c: 'bien', discontinua: true });
    api.boton(el, { texto: 'Hacer 40 viajes', pulsa: async () => {
      const R = Array.from({ length: 40 }, (_, i) => aparcar(api.azar, al, rec, i + 1)), v = R.filter(r => r.roto).length, ok = R.filter(r => !r.roto), d = ok.length ? ok.reduce((s, r) => s + r.dist, 0) / ok.length : Infinity;
      g.limpiar(); g.linea([[0, 0], [100, 0]], { c: 'bien', discontinua: true }); for (let i = 0; i < 40; i += 4) { g.linea(R[i].cam, { c: R[i].roto ? 'mal' : 'b', ancho: 1.5 }); await api.espera(40); }
      c.poner('v', v + ' de 40', v ? 'mal' : 'bien'); c.poner('d', ok.length ? api.num(d, 2) + ' m' : '—', d < .3 ? 'bien' : 'mal');
      if (v) return api.falla(`Vuelcan ${v} de 40. En la rampa de salida la cuesta es tan fuerte que un paso de ${api.num(al[0], 2)} te lanza al otro lado.`);
      if (d < .3) return api.gana(`Ninguno vuelca y acaban a ${api.num(d, 2)} m de media.`);
      api.falla(al[2] > .12 ? `Llegan, pero se quedan a ${api.num(d, 2)} m de media: con un paso de ${api.num(al[2], 2)} al final, cada bache los saca del hueco.` : `Se quedan a ${api.num(d, 2)} m de media. Han ido demasiado despacio para cubrir los 20 metros.`);
    } });
    const c = api.cifras(el, [{ id: 'v', etiqueta: 'Vuelcan', valor: '—' }, { id: 'd', etiqueta: 'Distancia media al hueco', valor: '—' }]);
  },
  nombre: { es: 'Programar la tasa de aprendizaje', en: 'learning rate schedule', texto: 'Empezar suave es el <b>calentamiento</b> (warmup). Ir frenando es el <b>decaimiento</b> (decay), muchas veces con forma de coseno. El limitador es el <b>recorte del gradiente</b> (gradient clipping).' },
  mas: 'Calentar y luego bajar α es lo habitual al entrenar Transformers. El recorte es el remedio directo cuando el gradiente explota: no cambia la dirección buena, solo le pone un tope al tamaño.',
  resumen: 'Empieza suave, acelera en el llano y frena al llegar.',
  llamadas: [
    { texto: 'Mi modelo mejora rápido y luego se queda dando vueltas, sube y baja, sin rematar. ¿Qué hago?', porque: 'Al final sobran pasos largos. Hay que ir bajando α.' },
    { texto: 'Entreno un Transformer y en los primeros cien pasos el error se va al infinito. Después de eso, nada.', porque: 'Falta calentar: empezar con pasos pequeños y ponerle tope al gradiente.' } ],
  origen: ['c1-05', 'MD-Apuntes §3', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Hacer 40'); await t.espera_falla(); await t.arrastra('al salir', 0, .55); await t.pulsa('Hacer 40'); await t.espera_falla();
  await t.arrastra('al salir', 0, .05); await t.arrastra('a mitad', 50, .5); await t.arrastra('al llegar', 100, .02); await t.pulsa('Hacer 40'); await t.espera_gana();
}
