import { arbitro, media, desv } from './_comun.js';
const EF = 3;
export default {
  id: 'ml-causa', titulo: 'El descuento que lo petó', nivel: 3, requisitos: ['ml-tipos'],
  persona: { nombre: 'Patri', oficio: 'dueña de una zapatería', aspecto: { pelo: 'largo' } },
  gancho: 'Mandé un descuento a mis mejores clientas y compraron 40 € más que las demás. ¡Un éxito! Mi gestor dice que esas iban a comprar igual. Cada descuento me cuesta 8 €. ¿Lo repito?',
  explicacion: [
    'Las que recibieron el descuento <b>ya eran distintas</b>. No sabes si compran por el descuento o porque siempre compran.',
    'Para saberlo hacen falta dos grupos iguales en todo, menos en el descuento. Y gente suficiente, para que no sea casualidad.',
  ],
  reto: { texto: 'Mide lo que de verdad hace el descuento, con un margen de 3 € o menos', pista: '¿Qué manera de repartirlo no tiene nada que ver con quién es cada clienta?' },
  montar(el, api) {
    const a = arbitro(api); let como = 'mejores', n = 100;
    api.opciones(el, { etiqueta: 'A quién se lo mandas', opciones: [['mejores', 'A las que más compran'], ['piden', 'A quien lo pida'], ['moneda', 'A cara o cruz']], valor: como, cambia: v => { como = v; } });
    const T = [50, 100, 200, 500, 1000, 2000, 4000];
    api.deslizador(el, { etiqueta: 'Clientas en la prueba', min: 0, max: 6, paso: 1, valor: 1, formato: i => String(T[i]), cambia: i => { n = T[i]; } });
    const b = api.barras(el, { datos: [['Con descuento', null, 'a'], ['Sin descuento', null, 'b']], max: 120, formato: v => v === null ? '¿?' : api.euros(v) }), cif = api.cifras(el, [{ id: 'h', etiqueta: 'solían gastar antes: con / sin', valor: '¿?' }, { id: 'd', etiqueta: 'diferencia al mes', valor: '¿?' }]);
    api.boton(el, { texto: 'Mandarlo y esperar un mes', pulsa: () => {
      const u = api.azar(700 + n), L = Array.from({ length: n }, () => ({ h: Math.max(5, 60 + u.normal() * 22), g: u() })), med = [...L].sort((p, q) => q.h - p.h)[Math.floor(n / 2)].h;
      L.forEach(c => { c.t = como === 'mejores' ? c.h >= med : como === 'piden' ? c.g < sig((c.h - 60) / 18) : c.g < .5; c.y = Math.max(0, c.h + (c.t ? EF : 0) + u.normal() * 14); });
      const A = L.filter(c => c.t), B = L.filter(c => !c.t), d = media(A.map(c => c.y)) - media(B.map(c => c.y)), marg = 1.96 * Math.sqrt(desv(A.map(c => c.y)) ** 2 / A.length + desv(B.map(c => c.y)) ** 2 / B.length), ha = media(A.map(c => c.h)), hb = media(B.map(c => c.h));
      b.poner([['Con descuento', media(A.map(c => c.y)), 'a'], ['Sin descuento', media(B.map(c => c.y)), 'b']]); cif.poner('h', `${api.euros(ha)} / ${api.euros(hb)}`, Math.abs(ha - hb) < 6 ? 'bien' : 'mal'); cif.poner('d', `${api.num(d, 1)} € ± ${api.num(marg, 1)}`);
      if (como !== 'moneda') return a.falla(`Diferencia de ${api.num(d, 0)} €. Pero antes del descuento ya gastaban ${api.euros(ha)} unas y ${api.euros(hb)} otras. ${como === 'piden' ? 'Quien pide un descuento es quien pensaba comprar.' : 'Has comparado a las mejores con las peores.'}`);
      if (marg > 3) return a.falla(`Los grupos salen parecidos, pero con ${n} clientas la diferencia es de ${api.num(d, 1)} €, con un margen de ${api.num(marg, 1)}. Podría ser pura casualidad.`);
      a.gana(`El descuento hace que gasten unos ${api.num(d, 1)} € más (± ${api.num(marg, 1)}). Y cuesta 8. El «exitazo» de 40 € era perder dinero con cada carta.`);
    } });
  },
  nombre: { es: 'Causa y prueba A/B', en: 'correlation vs causation, A/B test', texto: 'Que dos cosas vayan juntas no significa que una provoque la otra. Repartir a cara o cruz y comparar es una prueba A/B.' },
  mas: 'Lo que confundía aquí era una tercera cosa, lo compradora que es cada una: se llama <b>variable de confusión</b>. Decide antes de empezar cuánta gente y cuánto tiempo; si miras cada día y paras cuando te gusta, verás efectos que no existen. Si no puedes repartir al azar, existe la inferencia causal, pero hay que suponer más cosas.',
  resumen: 'Para saber si algo funciona, repártelo al azar y compara. Que coincida no basta.',
  llamadas: [{ texto: 'Los alumnos que van a mi academia sacan mejores notas. ¿Puedo anunciar que es gracias a mí?', porque: 'Quizá se apuntan los que ya sacaban buenas notas.' }],
  origen: ['MD-Teoria-Que-Falta'],
};
const sig = z => 1 / (1 + Math.exp(-z));
export async function prueba(t) {
  await t.pulsa('Mandarlo y esperar un mes'); await t.espera_falla();
  await t.elige('A quién se lo mandas', 'moneda'); await t.pulsa('Mandarlo y esperar un mes'); await t.espera_falla();
  await t.desliza('Clientas en la prueba', 5); await t.pulsa('Mandarlo y esperar un mes'); await t.espera_gana();
}
