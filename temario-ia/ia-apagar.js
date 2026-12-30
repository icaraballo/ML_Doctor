import { crearRed } from './_comun.js';
const clientes = (azar, s, n, ruido) => { const u = azar(s), X = [], y = []; for (let i = 0; i < n; i++) { const a = -2 + 4 * u(), b = -2 + 4 * u(); X.push([a, b]); let c = a * a + b * b < 1.9 ? 1 : 0; if (u() < ruido) c = 1 - c; y.push(c); } return { X, y }; };
export default {
  id: 'ia-apagar', titulo: 'Parar a tiempo', nivel: 3, requisitos: ['ml-sobreajuste', 'ia-neurona'],
  persona: { nombre: 'Aitana', oficio: 'entrenadora de perros', aspecto: { pelo: 'largo', gorro: 'gorra' } },
  gancho: 'Con cincuenta pelotas mías, el perro ya no falla ni una. Pero le sacas una pelota de otro y se queda mirando. Ha aprendido mis pelotas, no las pelotas.',
  explicacion: [
    'Mientras entrena se miran dos líneas: lo que falla con <b>las tuyas</b> y con <b>las de otros</b>. Si la segunda deja de bajar, está memorizando.',
    'Hay tres remedios: parar en ese momento, girar tus pelotas para tener más ejemplos y taparle parte de la cabeza en cada repaso, para que no dependa de una sola pista.',
  ],
  reto: { texto: 'Que falle menos de 7 de cada 100 pelotas que no ha visto nadie', pista: 'Un remedio solo no llega. Combina, mira la línea de «las de otros» y toca el gráfico donde esté más baja.' },
  montar(el, api) {
    const T = clientes(api.azar, 2, 50, .12), D = clientes(api.azar, 99, 400, 0), P = clientes(api.azar, 55, 1200, 0); let aug = false, drop = false, H = null, para = 40, W = null, tanda = 0;
    const g = api.grafico(el, { x: [0, 40], y: [0, 40], ejeX: 'repasos', ejeY: 'fallos de cada 100' });
    const pinta = () => { g.limpiar(); if (!H) return; g.linea(H.map((h, i) => [i, h[0]]), { c: 'b' }); g.linea(H.map((h, i) => [i, h[1]]), { c: 'a' }); if (H.length > 40) { g.linea([[para, 0], [para, 40]], { c: 'acento', ancho: 2, discontinua: true }); g.texto(para, 37, 'parar', { c: 'acento', ancla: para > 30 ? 'derecha' : 'izquierda' }); } };
    g.alTocar(x => { if (!H) return; para = Math.max(0, Math.min(40, Math.round(x))); pinta(); api.decir(`Parando en el repaso ${para}: ${api.num(H[para][0], 0)} fallos con las tuyas y ${api.num(H[para][1], 1)} con las de otros.`); });
    api.texto(el, '<small>Azul: tus pelotas. Naranja: las de otros. Después de entrenar, toca el gráfico para elegir dónde parar.</small>');
    const quita = () => { tanda++; H = null; W = null; pinta(); calle?.activo(false); };
    let calle; api.interruptor(el, { etiqueta: 'Girar cada pelota: 4 ejemplos de cada una', cambia: v => { aug = v; quita(); } });
    api.interruptor(el, { etiqueta: 'Apagar neuronas al azar en cada repaso', cambia: v => { drop = v; quita(); } });
    api.boton(el, { texto: 'Entrenar', pulsa: async () => {
      const X = [...T.X], y = [...T.y]; if (aug) T.X.forEach(([a, b], i) => { X.push([-a, b], [a, -b], [-a, -b]); y.push(T.y[i], T.y[i], T.y[i]); });
      const r = crearRed({ capas: [2, 24, 24, 1], azar: api.azar(12), alfa: .01, dropout: drop ? .3 : 0 }); quita(); const yo = tanda; H = []; W = []; para = 40;
      for (let e = 0; e <= 40; e++) { if (yo !== tanda) return; H.push([r.fallo(T.X, T.y), r.fallo(D.X, D.y)]); W.push(r.copiar()); pinta(); await api.fotograma(); if (yo === tanda && e < 40) for (let k = 0; k < 20; k++) r.paso(X, y); }
      calle.activo(true); api.decir(`Tras 40 repasos: ${api.num(H[40][0], 0)} fallos con las tuyas y ${api.num(H[40][1], 1)} con las de otros. Toca el gráfico para elegir dónde parar.`);
    } });
    calle = api.boton(el, { texto: 'Sacarlo a la calle', suave: true, pulsa: () => {
      const r = crearRed({ capas: [2, 24, 24, 1], azar: api.azar(12) }); r.poner(W[para]); const f = r.fallo(P.X, P.y), min = Math.min(...H.map(h => h[1]));
      if (f < 7) return api.gana(`En la calle falla ${api.num(f)} de cada 100. Con las tuyas falla ${api.num(H[para][0], 0)}, y no pasa nada: ya no se las sabe de memoria.`);
      if (H[para][1] > min + 2) return api.falla(`En la calle falla ${api.num(f)} de cada 100. En el repaso ${para} las de otros iban por ${api.num(H[para][1])}, y hubo un momento en que bajaron a ${api.num(min)}.`);
      api.falla(`En la calle falla ${api.num(f)} de cada 100. Has parado en buen sitio, pero con ${aug ? 'solo girar las pelotas' : drop ? 'solo apagar neuronas' : 'tus 50 pelotas y nada más'} no da para más.`);
    } });
    calle.activo(false);
  },
  nombre: { es: 'Dropout, parada temprana y aumento de datos', en: 'dropout, early stopping, data augmentation', texto: 'Tres formas de que una red no se aprenda los ejemplos de memoria: apagar neuronas al azar, parar antes de que empeore y fabricar variantes de lo que ya tienes.' },
  mas: 'El dropout <b>solo se usa al entrenar</b>. Al contestar, están todas encendidas; si no, darías respuestas distintas a la misma pregunta. En la versión habitual (inverted dropout) las que quedan encendidas hablan un poco más alto para compensar. Con fotos, el aumento es girar, recortar, reflejar o cambiar colores, siempre que la respuesta siga siendo la misma: un 6 girado del todo es un 9.',
  resumen: 'Si empieza a memorizar: apaga neuronas, inventa variantes y para a tiempo.',
  llamadas: [
    { texto: 'Solo tengo doscientas fotos de grietas y no puedo hacer más. ¿De dónde saco ejemplos?', porque: 'Una grieta reflejada, girada o recortada sigue siendo una grieta: son ejemplos nuevos gratis.' },
    { texto: 'Entreno toda la noche y por la mañana mi red acierta menos con clientes nuevos que a medianoche.', porque: 'Se pasó de repasos y se puso a memorizar. Había que parar antes.' } ],
  origen: ['c1-03', 'c1-04', 'c4-03'],
};
export async function prueba(t) {
  await t.pulsa('Entrenar'); await t.pulsa('Sacarlo'); await t.espera_falla();
  await t.cambia('Girar cada pelota'); await t.cambia('Apagar neuronas'); await t.pulsa('Entrenar'); await t.pulsa('Sacarlo'); await t.espera(50);
  for (const x of [12, 18, 24, 28, 32]) { await t.toca_grafico(x, 20); await t.pulsa('Sacarlo'); }
  await t.espera_gana();
}