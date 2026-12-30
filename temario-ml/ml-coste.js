import { arbitro, media } from './_comun.js';
const D = [[45, 112], [60, 139], [72, 178], [85, 190], [98, 232], [115, 251]];
export default {
  id: 'ml-coste', titulo: 'El tasador a ojo', nivel: 1, requisitos: ['ml-tipos'],
  persona: { nombre: 'Ramón', oficio: 'tasador de pisos', aspecto: { pelo: 'calvo', barba: true, canas: true } },
  gancho: 'Llevo treinta años poniendo precios a ojo. Mi hija dice que con una raya bien puesta lo haría cualquiera. Estos son los seis últimos pisos. A ver esa raya.',
  explicacion: [
    'La raya dice un precio para cada tamaño. <b>w</b> es cuánto sube por cada metro. <b>b</b> es de dónde parte.',
    'En cada piso medimos lo que falla la raya y lo elevamos al cuadrado, para que los fallos gordos duelan más. La mitad de la media es el <b>coste</b>.',
  ],
  reto: { texto: 'Entrega una raya con un coste menor de 60', pista: 'Primero acierta la inclinación con w. Luego sube o baja toda la raya con b.' },
  montar(el, api) {
    const a = arbitro(api); let w = .6, b = 90;
    const g = api.grafico(el, { x: [30, 125], y: [0, 320], ejeX: 'metros', ejeY: 'miles de €' });
    const f = x => w * x + b, coste = () => media(D.map(([x, y]) => (f(x) - y) ** 2)) / 2;
    const cif = api.cifras(el, [{ id: 'j', etiqueta: 'coste', valor: '' }, { id: 'peor', etiqueta: 'peor fallo (miles de €)', valor: '' }]);
    const pinta = () => {
      g.limpiar();
      D.forEach(([x, y]) => g.linea([[x, y], [x, Math.max(0, Math.min(320, f(x)))]], { c: 'mal', ancho: 3 }));
      const v = [30, 125].map(x => [x, f(x)]); g.linea(v.map(([x, y]) => [x, Math.max(0, Math.min(320, y))]), { c: 'acento', ancho: 3 });
      g.puntos(D, { c: 'tinta', r: 6 });
      cif.poner('j', api.num(coste(), 0), coste() < 60 ? 'bien' : 'mal'); cif.poner('peor', api.num(Math.max(...D.map(([x, y]) => Math.abs(f(x) - y))), 0));
    };
    api.deslizador(el, { etiqueta: 'w: miles de € por metro', min: 0, max: 4, paso: .05, valor: w, formato: v => api.num(v, 2), cambia: v => { w = v; pinta(); } });
    api.deslizador(el, { etiqueta: 'b: precio de partida', min: 0, max: 120, paso: 1, valor: b, formato: v => `${v} mil €`, cambia: v => { b = v; pinta(); } });
    api.boton(el, { texto: 'Entregar la raya', pulsa: () => {
      const j = coste(), m = media(D.map(([x, y]) => f(x) - y));
      if (j < 60) return a.gana(`Coste de ${api.num(j, 0)}. La raya pasa cerca de los seis pisos. Ramón se la guarda en la cartera.`);
      a.falla(`Coste de ${api.num(j, 0)}. ${Math.abs(m) > 12 ? `La raya va por ${m > 0 ? 'encima' : 'debajo'}: de media dice ${api.num(Math.abs(m), 0)} mil € de ${m > 0 ? 'más' : 'menos'}.` : 'La altura está bien, pero falla la inclinación: acierta en los medianos y falla en los pequeños y los grandes.'}`);
    } });
    pinta();
  },
  nombre: { es: 'Función de coste', en: 'cost function', texto: 'El número que has bajado se llama coste y se escribe J. Entrenar un modelo es buscar los w y b que lo dejan más bajo.' },
  formula: 'precio = w · metros + b<br>J(w,b) = 1/(2m) · Σ (predicción − realidad)<sup>2</sup>',
  mas: 'La m es el número de ejemplos. El 2 solo está para que las cuentas de después queden más limpias. A w se le llama peso, y a b, sesgo.',
  resumen: 'El coste dice cuánto se equivoca el modelo. Entrenar es bajarlo.',
  llamadas: [{ texto: 'Tengo dos fórmulas para calcular el precio de un viaje y no sé cuál se equivoca menos. ¿Cómo las comparo?', porque: 'Un solo número resume lo que falla cada una.' }],
  origen: ['ml-01'],
};
export async function prueba(t) {
  await t.pulsa('Entregar la raya'); await t.espera_falla();
  await t.desliza('w: miles de € por metro', 2); await t.desliza('b: precio de partida', 22); await t.pulsa('Entregar la raya'); await t.espera_gana();
}
