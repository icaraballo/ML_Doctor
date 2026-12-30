export default {
  id: 'ml-ejemplo', titulo: 'La cuesta en la niebla', nivel: 1, requisitos: [],
  persona: { nombre: 'Marcos', oficio: 'repartidor', aspecto: { pelo: 'corto', gorro: 'gorra' } },
  gancho: 'Quiero bajar al fondo del valle, pero hay niebla. Solo noto hacia dónde baja el suelo donde piso. ¿Doy pasos cortos o largos?',
  explicacion: ['Mira la cuesta donde estás, da un paso hacia abajo y repite. Lo único que eliges es <b>lo largo que es el paso</b>.'],
  reto: { texto: 'Llega al fondo en 12 pasos', pista: 'Si rebota de lado a lado, el paso es largo. Si no llega, es corto.' },
  montar(el, api) {
    const J = w => (w - 3) ** 2;
    let alfa = .02;
    const g = api.grafico(el, { x: [-3, 9], y: [0, 36], ejeX: 'dónde estás', ejeY: 'altura' });
    const pinta = c => {
      const v = c.filter(w => w >= -3 && w <= 9);
      g.limpiar();
      g.linea(Array.from({ length: 61 }, (_, i) => [-3 + i * .2, J(-3 + i * .2)]), { c: 'suave', ancho: 3 });
      g.linea(v.map(w => [w, J(w)]), { c: 'a', ancho: 2 });
      g.puntos(v.map((w, i) => [w, J(w), i === v.length - 1 ? 'acento' : 'a']), { r: 6 });
    };
    pinta([-2]);
    api.deslizador(el, { etiqueta: 'Largo del paso', min: .02, max: 1.1, paso: .02, valor: alfa, formato: v => api.num(v, 2), cambia: v => { alfa = v; pinta([-2]); } });
    api.boton(el, { texto: 'Bajar 12 pasos', pulsa: async () => {
      const c = [-2];
      for (let i = 0; i < 12; i++) { const w = c.at(-1); c.push(w - alfa * 2 * (w - 3)); pinta(c); await api.espera(110); }
      const f = c.at(-1);
      if (Math.abs(f - 3) < .1) api.gana(`Has acabado en ${api.num(f, 2)}. El fondo está en 3.`);
      else if (Math.abs(f - 3) > 5) api.falla(`Cada salto cruza el valle y cae más lejos: has acabado en ${api.num(f)} y el fondo está en 3.`);
      else api.falla(alfa > .5 ? `Rebotas de ladera a ladera. Te has quedado en ${api.num(f, 2)}.` : `Vas bien, pero muy lento: sigues en ${api.num(f, 2)} y el fondo está en 3.`);
    } });
  },
  nombre: { es: 'Tasa de aprendizaje', en: 'learning rate', texto: 'Lo largo del paso se llama tasa de aprendizaje y se escribe α (alfa).' },
  formula: 'w = w − α · inclinación',
  mas: 'Cerca del fondo la cuesta es casi plana, así que los pasos se acortan solos aunque α no cambie.',
  resumen: 'El gradiente dice hacia dónde ir. α dice cuánto avanzar.',
  llamadas: [{ texto: 'Mi modelo cada vez falla más: el error sube y sube hasta el infinito. ¿Qué toco?', porque: 'Está dando pasos demasiado largos y se pasa de largo.' }],
  origen: ['ml-02'],
};
export async function prueba(t) {
  await t.desliza('Largo del paso', 1.1); await t.pulsa('Bajar 12 pasos'); await t.espera_falla();
  await t.desliza('Largo del paso', .3); await t.pulsa('Bajar 12 pasos'); await t.espera_gana();
}
