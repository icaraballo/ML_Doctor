import { suma } from './_comun.js';
const S = [['Novela', 310], ['Cómic', 480], ['Cocina', 90], ['Infantil', 520], ['Viajes', 60]], TOT = suma(S.map(s => s[1]));
export default {
  id: 'bi-ranking', titulo: 'Todos son el número uno', nivel: 3, requisitos: ['bi-contexto'],
  persona: { nombre: 'Jacobo', oficio: 'librero', aspecto: { pelo: 'calvo', gafas: true, barba: true } },
  gancho: 'Pedí un ranking de secciones para decidir cuál quito. Todas son la número uno. Hasta Viajes, que no la mira nadie.',
  explicacion: ['En la fila de Cocina solo existe Cocina. Si compite sola, gana. Para hacer un ranking hay que <b>dejarle ver a las demás</b>.', 'Y ya que estás, mira qué puesto le da a la fila del total.'],
  reto: { texto: 'Un puesto distinto para cada sección, el 1 para la que más vende, y nada en el total', pista: 'Hay tres cosas que decidir: contra quién compite, en qué orden y qué hacer cuando no hay una sola sección.' },
  montar(el, api) {
    const q = api.opciones(el, { etiqueta: 'Compite contra', opciones: [['S', 'Secciones'], ['A', 'ALL(Secciones)']], valor: 'S', cambia: () => pinta() });
    const o = api.opciones(el, { etiqueta: 'El 1 es', opciones: [['ASC', 'El que menos vende'], ['DESC', 'El que más vende']], valor: 'ASC', cambia: () => pinta() });
    const h = api.interruptor(el, { etiqueta: 'Solo si HASONEVALUE(Sección)', valor: false, cambia: () => pinta() });
    const t = api.tabla(el, { columnas: ['Sección', 'Libros', 'Puesto'], filas: [] });
    const puesto = i => {
      const total = i < 0; if (total && h.valor) return null;
      const v = total ? TOT : S[i][1], R = (q.valor === 'A' || total ? S : [S[i]]).map(s => s[1]);
      return 1 + R.filter(x => o.valor === 'DESC' ? x > v : x < v).length;
    };
    const pinta = () => t.poner({ filas: [...S.map((s, i) => [s[0], s[1], puesto(i)]), ['<b>Total</b>', api.num(TOT, 0), puesto(-1) ?? '']] });
    pinta();
    api.boton(el, { texto: 'Decidir con este ranking', pulsa: () => {
      const P = S.map((_, i) => puesto(i));
      if (P.every(p => p === 1)) api.falla('Las cinco secciones siguen siendo la número 1. Cada una compite solo contra sí misma.');
      else if (P[3] !== 1) api.falla('El 1 es Viajes, con 60 libros. Si Jacobo quita la última, se queda sin Infantil, que es la que más vende.');
      else if (puesto(-1) !== null) api.falla(`Las secciones están bien, pero el Total sale en el puesto ${puesto(-1)}, como si fuera otra sección.`);
      else api.gana('Infantil, Cómic, Novela, Cocina y Viajes. El total no compite.');
    } });
  },
  nombre: { es: 'RANKX con ALL', en: 'RANKX, ALL, HASONEVALUE', texto: 'RANKX da puestos. ALL le enseña la lista entera, sin el filtro de la fila. HASONEVALUE dice si hay una sola sección o es el total.' },
  formula: 'Puesto = IF( HASONEVALUE(Secciones[Nombre]), RANKX( ALL(Secciones), [Libros], , DESC ) )',
  mas: 'Si quien mira el informe filtra solo tres secciones, ALL seguirá contando las cinco. Con ALLSELECTED el puesto se da entre las elegidas. Si solo quieres ver las diez primeras, no necesitas fórmula: hay un filtro «N superior» en cada visual.',
  resumen: 'Para un ranking, ALL deja ver a los demás; HASONEVALUE evita que el total compita.',
  llamadas: [{ texto: 'Quiero poner al lado de cada comercial su puesto en ventas, y me sale un 1 en todos.', porque: 'Cada comercial solo se ve a sí mismo: falta ALL dentro de RANKX.' }],
  origen: ['BI 10', 'BI 11'], fuentes: ['https://www.sqlbi.com/articles/managing-all-functions-in-dax-all-allselected-allnoblankrow-allexcept/'],
};
export async function prueba(t) {
  await t.pulsa('Decidir'); await t.espera_falla();
  await t.elige('Compite contra', 'A'); await t.pulsa('Decidir'); await t.espera_falla();
  await t.elige('El 1 es', 'DESC'); await t.pulsa('Decidir'); await t.espera_falla();
  await t.cambia('Solo si HASONEVALUE'); await t.pulsa('Decidir'); await t.espera_gana();
}
