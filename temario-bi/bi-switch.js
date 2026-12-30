const C = [['Ana', 1450], ['Luis', 620], ['Eva', 90], ['Noa', 210], ['Hugo', 1010], ['Sara', 0], ['Leo', 505], ['Iria', 35]];
const R = { bronce: ['[Gasto] > 0 → Bronce', g => g > 0, 'Bronce'], plata: ['[Gasto] >= 200 → Plata', g => g >= 200, 'Plata'], oro: ['[Gasto] >= 500 → Oro', g => g >= 500, 'Oro'], diam: ['[Gasto] >= 1000 → Diamante', g => g >= 1000, 'Diamante'] };
const BIEN = g => g >= 1000 ? 'Diamante' : g >= 500 ? 'Oro' : g >= 200 ? 'Plata' : g > 0 ? 'Bronce' : 'Sin compras';
export default {
  id: 'bi-switch', titulo: 'Todos salen bronce', nivel: 2, requisitos: [],
  persona: { nombre: 'Iria', oficio: 'dueña de una perfumería', aspecto: { pelo: 'largo' } },
  gancho: 'He puesto niveles a mis clientes: bronce, plata, oro y diamante. Una se gasta 1.450 euros y le sale bronce. Se va a enfadar.',
  explicacion: ['Las reglas se leen de arriba abajo y <b>gana la primera que se cumple</b>. A partir de ahí no mira más.'],
  reto: { texto: 'Que cada cliente caiga en su nivel', pista: 'Quien gasta 1.450 cumple las cuatro reglas. ¿Cuál tiene que leer primero?' },
  montar(el, api) {
    const o = api.ordenar(el, { etiqueta: 'SWITCH( TRUE( ), …', elementos: Object.entries(R).map(([k, v]) => [k, v[0]]), cambia: () => pinta() });
    api.texto(el, 'Si no se cumple ninguna: «Sin compras».');
    const nivel = g => { const k = o.orden.find(k => R[k][1](g)); return k ? R[k][2] : 'Sin compras'; };
    const t = api.tabla(el, { columnas: ['Cliente', 'Gasto', 'Nivel'], filas: [], marca: (f, c) => c === 2 ? (nivel(C[f][1]) === BIEN(C[f][1]) ? 'bien' : 'mal') : '' });
    const pinta = () => t.poner({ filas: C.map(c => [c[0], api.euros(c[1]), nivel(c[1])]) });
    pinta();
    api.boton(el, { texto: 'Mandar las tarjetas', pulsa: () => {
      const mal = C.filter(c => nivel(c[1]) !== BIEN(c[1]));
      if (!mal.length) return api.gana('La regla más exigente, la primera. Ana y Hugo tienen su diamante.');
      const m = mal.sort((a, b) => b[1] - a[1])[0], k = o.orden.find(k => R[k][1](m[1]));
      api.falla(`${m[0]} gasta ${api.euros(m[1])} y sale ${nivel(m[1])}: la regla «${R[k][0].split(' →')[0]}» se cumple antes y ya no sigue leyendo. Hay ${mal.length} mal.`);
    } });
  },
  nombre: { es: 'SWITCH', en: 'SWITCH', texto: 'Va mirando casos y se queda con el primero que se cumple. Se lee mejor que varios IF metidos unos dentro de otros.' },
  formula: 'Nivel = SWITCH( TRUE(), [Gasto] >= 1000, "Diamante", [Gasto] >= 500, "Oro", … , "Sin compras" )',
  mas: 'También sirve para traducir valores: SWITCH(Contrato, "Un año", "Anual", "Dos años", "Anual", "Mensual"). En Power Query lo mismo se hace sin escribir, con «Columna condicional». Para juntar condiciones: && es «y», || es «o», NOT le da la vuelta, e IN {…} es «alguno de estos».',
  resumen: 'SWITCH se queda con la primera condición que se cumple: pon arriba la más exigente.',
  llamadas: [{ texto: 'Tengo una fórmula con siete IF, uno dentro de otro, para poner nota a los hoteles. Ya no la entiende nadie.', porque: 'SWITCH pone un caso por línea.' }],
  origen: ['BI 4', 'BI 9', 'BI 10', 'BI 11'],
};
export async function prueba(t) {
  await t.pulsa('Mandar las tarjetas'); await t.espera_falla();
  await t.ordena(['diam', 'oro', 'plata', 'bronce']); await t.pulsa('Mandar las tarjetas'); await t.espera_gana();
}
