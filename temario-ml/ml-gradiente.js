import { arbitro } from './_comun.js';
const J = w => (w - 3) ** 2, PASOS = 4;
export default {
  id: 'ml-gradiente', titulo: 'La caldera a tientas', nivel: 1, requisitos: ['ml-coste'],
  persona: { nombre: 'Teo', oficio: 'técnico de calderas', aspecto: { pelo: 'corto', gorro: 'casco' } },
  gancho: 'Esta caldera gasta más o menos según dónde ponga la rueda. No veo el dibujo entero: solo noto si al girar un poco el gasto baja o sube. Y tengo tiempo para cuatro giros.',
  explicacion: [
    'En cada giro miras <b>hacia dónde baja la cuesta</b> y te mueves hacia ahí. Si la cuesta es fuerte, el giro sale largo; si es suave, corto.',
    'Tú eliges una sola cosa: <b>α</b> (alfa), que alarga o acorta todos los giros.',
  ],
  reto: { texto: 'Llega al gasto mínimo en 4 giros', pista: 'Si salta de una ladera a la otra, α es grande. Si se queda a medio camino, es pequeña.' },
  montar(el, api) {
    const a = arbitro(api); let alfa = .02;
    const g = api.grafico(el, { x: [-3, 9], y: [0, 36], ejeX: 'posición de la rueda (w)', ejeY: 'gasto' });
    const pinta = c => {
      const v = c.filter(w => w >= -3 && w <= 9); g.limpiar();
      g.linea(Array.from({ length: 61 }, (_, i) => [-3 + i * .2, J(-3 + i * .2)]), { c: 'suave', ancho: 3 });
      g.linea(v.map(w => [w, J(w)]), { c: 'a', ancho: 2 });
      g.puntos(v.map((w, i) => [w, J(w), i === v.length - 1 ? 'acento' : 'a']), { r: 6 });
    };
    pinta([-2]);
    api.deslizador(el, { etiqueta: 'α, largo del giro', min: .02, max: 1.5, paso: .02, valor: alfa, formato: v => api.num(v, 2), cambia: v => { alfa = v; pinta([-2]); } });
    const cif = api.cifras(el, [{ id: 'w', etiqueta: 'dónde está la rueda', valor: '−2' }, { id: 'j', etiqueta: 'gasto', valor: '25' }]);
    api.boton(el, { texto: 'Dar 4 giros', pulsa: async () => {
      const c = [-2];
      for (let i = 0; i < PASOS; i++) { const w = c.at(-1); c.push(w - alfa * 2 * (w - 3)); pinta(c); cif.poner('w', api.num(c.at(-1), 2)); cif.poner('j', api.num(J(c.at(-1)), 1)); await api.espera(170); }
      const f = c.at(-1), d = Math.abs(f - 3);
      if (d < .06) a.gana(`La rueda acaba en ${api.num(f, 2)} y el mínimo está en 3. La caldera ronronea.`);
      else if (d > 5) a.falla(`Cada giro cruza el valle y cae más lejos: ha acabado en ${api.num(f)} y el mínimo está en 3. A esto se le llama divergir.`);
      else a.falla(alfa > .5 ? `Va saltando de una ladera a otra. Se ha quedado en ${api.num(f, 2)} y el mínimo está en 3.` : `Va bien encaminado, pero despacio: sigue en ${api.num(f, 2)} y el mínimo está en 3.`);
    } });
  },
  nombre: { es: 'Descenso del gradiente', en: 'gradient descent', texto: 'La cuesta que notas es el gradiente (la derivada). El largo del giro es la tasa de aprendizaje, α.' },
  formula: 'w = w − α · dJ/dw<br>b = b − α · dJ/db',
  mas: 'Cerca del fondo la cuesta es casi plana, así que los pasos se acortan solos aunque α no cambie. Con varios números, se calculan todos los nuevos y se cambian <b>a la vez</b>: usar el w nuevo para calcular b está mal. En una regresión lineal solo hay un fondo; en una red puede haber muchos.',
  resumen: 'El gradiente dice hacia dónde ir. α dice cuánto avanzar.',
  llamadas: [
    { texto: 'Mi modelo cada vez falla más: el error sube y sube hasta el infinito. ¿Qué miro?', porque: 'Está dando pasos demasiado largos y se pasa el fondo.' },
    { texto: 'Lleva horas entrenando y el error baja una miseria en cada vuelta. ¿Qué le pasa?', porque: 'Los pasos son demasiado cortos: α es pequeña.' } ],
  origen: ['ml-01'],
};
export async function prueba(t) {
  await t.desliza('α, largo del giro', 1.1); await t.pulsa('Dar 4 giros'); await t.espera_falla();
  await t.desliza('α, largo del giro', .4); await t.pulsa('Dar 4 giros'); await t.espera_gana();
}
