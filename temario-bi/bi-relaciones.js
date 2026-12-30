const ALU = [[1, 'Ana'], [2, 'Ana'], [3, 'Leo'], [4, 'Noa'], [5, 'Hugo'], [6, 'Sara']], CUR = ['Inglés', 'Yoga', 'Cocina', 'Dibujo'];
const MAT = [[1, 'Inglés'], [3, 'Inglés'], [4, 'Inglés'], [2, 'Yoga'], [5, 'Yoga'], [3, 'Cocina'], [6, 'Cocina'], [1, 'Dibujo']];
const nom = id => ALU.find(a => a[0] === id)[1];
export default {
  id: 'bi-relaciones', titulo: 'El filtro no llega', nivel: 2, requisitos: ['bi-estrella'],
  persona: { nombre: 'Marisa', oficio: 'directora de un centro cultural', aspecto: { pelo: 'moño', canas: true } },
  gancho: 'Elijo Inglés y me sigue diciendo que tengo seis alumnos. ¡En Inglés hay tres! El filtro no hace nada.',
  explicacion: ['Las tablas se hablan por una columna común, y <b>el filtro solo corre en el sentido de la flecha</b>: de la tabla que describe a la de matrículas.', 'Elige por qué columna se unen y hacia dónde pasa el filtro. Prueba los dos botones del informe.'],
  reto: { texto: 'Que Inglés diga 3 alumnos, y que al elegir a Leo sigan saliendo los 4 cursos que ofrecéis', pista: 'Hay dos Anas. Y si dejas pasar el filtro en los dos sentidos por todas partes, afecta también a lo que no quieres.' },
  montar(el, api) {
    let filtro = 'nada';
    let dib = null, ra = null, rc = null;
    const ra_dos = () => ra?.valor === 'dos', rc_dos = () => rc?.valor === 'dos';
    const li = api.lienzo(el, { ancho: 340, alto: 190, titulo: 'Alumnos y Cursos, unidos por flechas a Matrículas', pinta(g) {
      const r = dib || { a: 6, m: 8, c: 4 }, dos = [ra_dos(), rc_dos()];
      const caja = (x, y, t, n, tot) => { const f = n < tot; g.fillStyle = api.color(f ? 'acento' : 'b', .16); g.strokeStyle = api.color(f ? 'acento' : 'b'); g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, 116, 52, 8); g.fill(); g.stroke(); g.textAlign = 'center'; g.fillStyle = api.color('tinta'); g.font = '700 15px sans-serif'; g.fillText(t, x + 58, y + 22); g.font = '14px sans-serif'; g.fillText(`${n} de ${tot}`, x + 58, y + 41); };
      const flecha = (x0, x1, d) => { const y0 = 58, y1 = 128, an = Math.atan2(y1 - y0, x1 - x0), punta = (x, y, a) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 13 * Math.cos(a - .45), y - 13 * Math.sin(a - .45)); g.lineTo(x - 13 * Math.cos(a + .45), y - 13 * Math.sin(a + .45)); g.fill(); }; g.strokeStyle = g.fillStyle = api.color('tinta'); g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); punta(x1, y1, an); if (d) punta(x0, y0, an + Math.PI); };
      caja(4, 4, 'Alumnos', r.a, 6); caja(220, 4, 'Cursos', r.c, 4); caja(112, 132, 'Matrículas', r.m, 8); flecha(70, 140, dos[0]); flecha(270, 200, dos[1]);
    } });
    const cif = api.cifras(el, [{ id: 'a', etiqueta: 'Alumnos', valor: '6' }, { id: 'm', etiqueta: 'Matrículas', valor: '8' }, { id: 'c', etiqueta: 'Cursos que ofrecemos', valor: '4' }]);
    const f = api.opciones(el, { etiqueta: 'Filtro del informe', opciones: [['nada', 'Ninguno'], ['Inglés', 'Curso: Inglés'], ['Leo', 'Alumno: Leo']], valor: 'nada', cambia: v => { filtro = v; pinta(); } });
    const k = api.opciones(el, { etiqueta: 'Alumnos y Matrículas se unen por', opciones: [['nombre', 'El nombre'], ['codigo', 'El código']], valor: 'nombre', cambia: () => pinta() });
    const s = [['uno', 'Solo hacia Matrículas'], ['dos', 'En los dos sentidos']];
    ra = api.opciones(el, { etiqueta: 'Flecha entre Alumnos y Matrículas', opciones: s, valor: 'uno', cambia: () => pinta() });
    rc = api.opciones(el, { etiqueta: 'Flecha entre Cursos y Matrículas', opciones: s, valor: 'uno', cambia: () => pinta() });
    const cl = id => k.valor === 'nombre' ? nom(id) : id;
    /** Propaga el filtro por las flechas, como hace el modelo. */
    function calc(fi) {
      let A = ALU, C = CUR, M = MAT;
      if (fi === 'Inglés') { C = C.filter(c => c === 'Inglés'); M = M.filter(m => C.includes(m[1])); if (ra.valor === 'dos') A = A.filter(a => M.some(m => cl(m[0]) === cl(a[0]))); }
      if (fi === 'Leo') { A = A.filter(a => a[1] === 'Leo'); M = M.filter(m => A.some(a => cl(a[0]) === cl(m[0]))); if (rc.valor === 'dos') C = C.filter(c => M.some(m => m[1] === c)); }
      return { a: A.length, m: M.length, c: C.length };
    }
    function pinta() {
      const r = calc(filtro); cif.poner('a', String(r.a)); cif.poner('m', String(r.m)); cif.poner('c', String(r.c));
      dib = r; if (li) li.pintar();
    }
    pinta();
    api.boton(el, { texto: 'Enseñárselo a Marisa', pulsa: () => {
      const i = calc('Inglés'), l = calc('Leo');
      if (i.a === 6) api.falla('Con Inglés siguen saliendo 6 alumnos. El filtro baja a Matrículas y ahí se para: ninguna flecha sube hacia Alumnos.');
      else if (i.a !== 3) api.falla(`Con Inglés salen ${i.a} alumnos y son 3. Por el nombre, la Ana de Yoga se cuela como si fuera la de Inglés.`);
      else if (l.c !== 4) api.falla(`Al elegir a Leo, el centro parece ofrecer ${l.c} cursos. Esa flecha no hacía falta que subiera.`);
      else api.gana('Inglés, 3 alumnos. Leo, 4 cursos en el catálogo. Una sola flecha doble, donde hacía falta.');
    } });
  },
  nombre: { es: 'Relaciones entre tablas', en: 'relationships', texto: 'Lo normal es <b>de uno a varios</b>: un alumno, varias matrículas. El lado «uno» no puede tener la clave repetida.' },
  mas: 'La flecha doble (filtro bidireccional) puede ir más lenta y crear dos caminos hacia la misma tabla; entonces Power BI avisa de que es ambiguo. Muchas veces se evita contando los alumnos distintos dentro de Matrículas, o con CROSSFILTER, que abre el doble sentido solo para una medida. RELATED trae a una fila un dato del lado «uno».',
  resumen: 'El filtro corre hacia donde apunta la flecha, y el lado «uno» necesita una clave sin repetidos.',
  llamadas: [{ texto: 'Elijo un proveedor en el filtro y el número de productos no se mueve.', porque: 'El filtro no llega a esa tabla: mira la dirección de la relación.' }, { texto: 'Power BI no me deja unir clientes y pedidos «de uno a varios». Dice que hay valores repetidos.', porque: 'La clave del lado «uno» tiene que ser única.' }],
  origen: ['BI 8', 'BI 10'], fuentes: ['https://learn.microsoft.com/en-us/power-bi/transform-model/desktop-relationships-understand'],
};
export async function prueba(t) {
  await t.elige('Filtro del informe', 'Inglés'); await t.pulsa('Enseñárselo a Marisa'); await t.espera_falla();
  await t.elige('Flecha entre Alumnos y Matrículas', 'dos'); await t.pulsa('Enseñárselo a Marisa'); await t.espera_falla();
  await t.elige('Alumnos y Matrículas se unen por', 'codigo'); await t.elige('Flecha entre Cursos y Matrículas', 'dos'); await t.pulsa('Enseñárselo a Marisa'); await t.espera_falla();
  await t.elige('Flecha entre Cursos y Matrículas', 'uno'); await t.pulsa('Enseñárselo a Marisa'); await t.espera_gana();
}
