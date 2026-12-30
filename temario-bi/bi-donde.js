const CAJ = [['pq', 'Power Query, al cargar'], ['col', 'Columna calculada'], ['med', 'Medida'], ['vis', 'Cálculo visual']];
const F = {
  prueba: ['Quitar 40.000 filas de pruebas', ['pq'], { col: 'Una columna calculada añade cosas, no quita filas: las 40.000 siguen dentro.', med: 'Cada medida tendría que acordarse de esquivarlas, y siguen ocupando sitio.', vis: 'Las esconderías en un gráfico. En los demás seguirían sumando.' }],
  tramo: ['Tramo de edad, para ponerlo en un eje', ['col', 'pq'], { med: 'Una medida no se puede poner en el eje: necesita que alguien le diga por qué agrupar.', vis: 'Solo existe dentro de un gráfico ya hecho; no sirve para agruparlo.' }],
  margen: ['Margen %, que cambie con los filtros', ['med'], { pq: 'Queda calculado por fila al cargar. Al filtrar, promediaría porcentajes.', col: 'Queda calculado por fila al cargar. Al filtrar, promediaría porcentajes.', vis: 'Funciona en ese gráfico, pero lo necesitas en ocho.' }],
  acum: ['Ir sumando las barras de este gráfico', ['vis', 'med'], { pq: 'La suma quedaría fija desde la carga, sin enterarse de qué barras se ven.', col: 'La suma quedaría fija desde la carga, sin enterarse de qué barras se ven.' }],
  partir: ['Separar «Vigo-36201» en dos columnas', ['pq', 'col'], { med: 'Una medida da un número o un texto por casilla, no una columna nueva para agrupar.', vis: 'No crea columnas en la tabla.' }],
};
// Tabla de 200.000 filas. Bytes por celda de una columna, sin comprimir: solo sirve para comparar.
const FILAS = 200000, BASE = 6;
export default {
  id: 'bi-donde', titulo: '¿Dónde hago esta cuenta?', nivel: 4, requisitos: ['bi-medida', 'bi-pasos'],
  persona: { nombre: 'Rubén', oficio: 'dueño de cinco gimnasios', aspecto: { pelo: 'corto', barba: true } },
  gancho: 'La misma cuenta la puedo hacer en cuatro sitios. He puesto todo en columnas y el archivo pesa el doble, y los porcentajes no cambian al filtrar.',
  explicacion: ['Cuanto antes se calcula algo, más fijo queda. <b>Al cargar</b>: se guarda y ya no cambia. <b>Al mirar</b>: no ocupa, y obedece a los filtros.', 'Coloca cada encargo y mira qué pasa.'],
  reto: { texto: 'Pon los cinco encargos donde funcionen, sin añadir más de dos columnas a la tabla', pista: '¿Lo vas a usar para agrupar? Tiene que existir en la tabla. ¿Tiene que cambiar al filtrar? Se calcula al mirar.' },
  montar(el, api) {
    let antes = {};
    const cif = api.cifras(el, [{ id: 'f', etiqueta: 'Filas cargadas', valor: api.num(FILAS, 0) }, { id: 'c', etiqueta: 'Columnas guardadas', valor: String(BASE) }, { id: 't', etiqueta: 'Celdas en memoria', valor: '' }]);
    const mide = r => { const filas = FILAS - (r.prueba === 'pq' ? 40000 : 0), col = BASE + ['tramo', 'margen', 'acum', 'partir'].filter(k => r[k] === 'pq' || r[k] === 'col').length; cif.poner('f', api.num(filas, 0)); cif.poner('c', String(col), col > BASE + 2 ? 'mal' : ''); cif.poner('t', api.num(filas * col / 1e6, 2) + ' M'); return col; };
    const c = api.clasificar(el, { etiqueta: 'Encargos de Rubén', fichas: Object.entries(F).map(([k, v]) => [k, v[0]]), cajas: CAJ, cambia: r => {
      mide(r); const k = Object.keys(r).find(x => r[x] !== antes[x]); antes = { ...r };
      if (k) api.decir(F[k][1].includes(r[k]) ? { pq: 'Se hace una vez, al cargar, y queda guardado.', col: 'Queda guardado en la tabla y sirve para agrupar.', med: 'No ocupa nada y se calcula con lo que haya filtrado.', vis: 'Vive dentro de ese gráfico y usa lo que se ve en él.' }[r[k]] : F[k][2][r[k]], F[k][1].includes(r[k]) ? '' : 'mal');
    } });
    mide({});
    api.boton(el, { texto: 'Montarlo así', pulsa: () => {
      const r = c.reparto, K = Object.keys(F), sin = K.filter(k => !r[k]), mal = K.filter(k => r[k] && !F[k][1].includes(r[k]));
      K.forEach(k => r[k] && c.marcar(k, mal.includes(k) ? 'mal' : 'bien'));
      if (sin.length) api.falla(`Queda sin sitio «${F[sin[0]][0]}».`);
      else if (mal.length) api.falla(`«${F[mal[0]][0]}»: ${F[mal[0]][2][r[mal[0]]]}`);
      else api.gana('Limpiar y partir, al cargar. Agrupar, en una columna. Lo que cambia con los filtros, en una medida.');
    } });
  },
  nombre: { es: 'Columna, medida o cálculo visual', en: 'calculated column, measure, visual calculation', texto: 'Power Query y las columnas se calculan al actualizar los datos. Las medidas y los cálculos visuales, cada vez que alguien mira.' },
  mas: 'Los <b>cálculos visuales</b> son fórmulas que viven en un gráfico y ven lo que hay en él: RUNNINGSUM va acumulando, por ejemplo. Si repites la misma idea en veinte medidas («…del año anterior»), un <b>grupo de cálculo</b> la escribe una vez para todas. Y las <b>funciones propias</b> de DAX guardan una regla con nombre para reutilizarla.',
  resumen: 'Para agrupar, columna. Para responder a los filtros, medida. Para limpiar, Power Query.',
  llamadas: [{ texto: 'He añadido 15 columnas calculadas con porcentajes y ahora el archivo tarda y los totales salen mal.', porque: 'Los porcentajes van en medidas: no ocupan y se recalculan con cada filtro.' }],
  origen: ['BI 6', 'BI 8', 'BI 10', 'MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-gb/power-BI/transform-model/desktop-calculations-options', 'https://learn.microsoft.com/en-us/power-bi/transform-model/desktop-visual-calculations-overview', 'https://learn.microsoft.com/en-us/dax/runningsum-function-dax'],
};
export async function prueba(t) {
  await t.clasifica({ prueba: 'med', tramo: 'col', margen: 'col', acum: 'vis', partir: 'pq' }); await t.pulsa('Montarlo así'); await t.espera_falla();
  await t.clasifica({ prueba: 'pq', margen: 'med' }); await t.pulsa('Montarlo así'); await t.espera_gana();
}
