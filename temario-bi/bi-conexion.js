// Modelo sencillo para comparar los modos. No son tiempos medidos en Power BI.
const R = [
  { t: '<b>Personal.</b> 200.000 filas que cambian una vez al día. Cuarenta jefes lo abren los lunes: quieren menos de 1 segundo por clic.', m: .2, clic: 1, edad: 1440, modelo: false, b: 'importar' },
  { t: '<b>Taquilla.</b> 900 millones de filas. El dato no puede tener más de 5 minutos. Esperarán hasta 6 segundos.', m: 900, clic: 6, edad: 5, modelo: false, b: 'directa' },
  { t: '<b>Finanzas</b> ya tiene su modelo publicado, revisado y con sus medidas. Quieres tu propio informe, con exactamente las mismas cifras.', m: 40, clic: 3, edad: 1440, modelo: true, b: 'viva' },
];
export default {
  id: 'bi-conexion', titulo: 'El panel de ayer', nivel: 3, requisitos: ['bi-relaciones'],
  persona: { nombre: 'Lola', oficio: 'taquillera, ahora jefa de datos', aspecto: { pelo: 'corto', canas: true } },
  gancho: 'El panel de la taquilla dice que quedan 200 entradas. Son las de anoche. Hoy he vendido 200 que no existían. ¡Quiero el dato de ahora!',
  explicacion: ['Puedes <b>copiar los datos</b> dentro de Power BI, y van rapidísimos pero envejecen. O <b>ir a preguntar</b> a la base de datos en cada clic: siempre frescos, pero hay que esperar.', 'También puedes engancharte a un modelo que ya hizo otro.'],
  reto: { texto: 'Conecta bien los tres informes', pista: 'Mira qué no perdona cada uno: la espera, la edad del dato o que las cifras no cuadren con las de otro.' },
  montar(el, api) {
    let k = 0;
    const enc = api.texto(el, '');
    const o = api.opciones(el, { etiqueta: 'Conexión', opciones: [['importar', 'Copiar los datos'], ['directa', 'Preguntar en cada clic'], ['viva', 'Engancharse a un modelo publicado']], valor: 'importar', cambia: () => pinta() });
    const v = api.deslizador(el, { etiqueta: 'Copias al día', min: 1, max: 8, paso: 1, valor: 1, cambia: () => pinta() });
    const cif = api.cifras(el, [{ id: 'c', etiqueta: 'Espera por clic', valor: '' }, { id: 'e', etiqueta: 'El dato puede tener', valor: '' }, { id: 'p', etiqueta: 'Ocupa en Power BI', valor: '' }, { id: 'd', etiqueta: 'Definiciones de «venta»', valor: '' }]);
    const min = x => x < 1 ? 'segundos' : x < 60 ? `${api.num(x, 0)} min` : `${api.num(x / 60, 0)} h`;
    function calc() {
      const q = R[k], imp = o.valor === 'importar', viva = o.valor === 'viva';
      return { clic: imp ? .3 + q.m * .004 : viva ? .8 : 1.5 + Math.log10(1 + q.m) * 1.1, edad: imp ? 1440 / v.valor : viva ? 1440 : 0, gb: imp ? q.m * .02 : 0, defs: q.modelo && !viva ? 2 : 1, hay: !viva || q.modelo };
    }
    function pinta() {
      const q = R[k], r = calc(); enc.poner(q.t); v.activo(o.valor === 'importar');
      if (!r.hay) { ['c', 'e', 'p', 'd'].forEach(i => cif.poner(i, 'no hay modelo', 'mal')); return; }
      cif.poner('c', api.num(r.clic, 1) + ' s', r.clic <= q.clic ? 'bien' : 'mal'); cif.poner('e', min(r.edad), r.edad <= q.edad ? 'bien' : 'mal'); cif.poner('p', r.gb ? `${api.num(r.gb, r.gb < 1 ? 3 : 0)} GB` : 'casi nada', r.gb > 1 ? 'mal' : ''); cif.poner('d', String(r.defs), r.defs > 1 ? 'mal' : '');
    }
    pinta();
    api.boton(el, { texto: 'Conectarlo así', pulsa: () => {
      const q = R[k], r = calc();
      if (!r.hay) return api.falla('Nadie ha publicado un modelo con estos datos. No hay dónde engancharse.');
      if (r.gb > 1) return api.falla(`Copiar 900 millones de filas ocupa unos ${api.num(r.gb, 0)} GB, y aun con 8 copias al día el dato tendría hasta 3 horas.`);
      if (r.clic > q.clic) return api.falla(`Cada clic tarda ${api.num(r.clic, 1)} segundos y piden ${q.clic}. Son pocos datos y cambian una vez al día: no hace falta ir a preguntar cada vez.`);
      if (r.edad > q.edad) return api.falla(`El dato puede tener ${min(r.edad)}.`);
      if (r.defs > 1) return api.falla('Funcionar, funciona. Pero has rehecho a mano las cuentas de Finanzas y ahora hay dos definiciones de «venta». El lunes no cuadrarán.');
      if (k === 2) return api.gana('Copiar lo pequeño y tranquilo, preguntar lo enorme y vivo, engancharse a lo que ya está hecho.');
      k++; o.poner('importar'); pinta(); api.decir('Ese está. El siguiente.', 'bien');
    } });
  },
  nombre: { es: 'Modos de conexión', en: 'Import, DirectQuery, live connection', texto: '<b>Importar</b> copia los datos. <b>DirectQuery</b> consulta el origen en cada clic. La <b>conexión dinámica</b> usa un modelo ya publicado.' },
  mas: 'Los tiempos salen de un modelo sencillo, para comparar. Con DirectQuery el archivo pesa menos, pero lo más rápido suele ser importar. En Microsoft Fabric hay un cuarto modo, <b>Direct Lake</b>: lee los archivos del lago de datos directamente, sin copiarlos antes ni consultar una base de datos a cada clic.',
  resumen: 'Importar es rápido y envejece. DirectQuery está al día y hace esperar. Elige qué no puedes perdonar.',
  llamadas: [{ texto: 'El control de una fábrica necesita ver las máquinas de este minuto, y el informe se actualiza por la noche.', porque: 'Los datos están copiados. DirectQuery los pregunta en el momento.' }],
  origen: ['BI 16', 'MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-us/power-bi/connect-data/desktop-directquery-about'],
};
export async function prueba(t) {
  await t.elige('Conexión', 'directa'); await t.pulsa('Conectarlo así'); await t.espera_falla();
  await t.elige('Conexión', 'importar'); await t.pulsa('Conectarlo así');
  await t.pulsa('Conectarlo así'); await t.espera_falla(); await t.elige('Conexión', 'directa'); await t.pulsa('Conectarlo así');
  await t.elige('Conexión', 'importar'); await t.pulsa('Conectarlo así'); await t.espera_falla(); await t.elige('Conexión', 'viva'); await t.pulsa('Conectarlo así'); await t.espera_gana();
}
