import { suma } from './_comun.js';
const PR = [['Café', 180], ['Té', 60], ['Tarta', 150]];
export default {
  id: 'bi-pisar', titulo: 'El café sale en todas las filas', nivel: 4, requisitos: ['bi-calculate'],
  persona: { nombre: 'Sabela', oficio: 'encargada de dos cafeterías', aspecto: { pelo: 'moño' } },
  gancho: 'He hecho la medida «Ventas de café». En la fila del té pone 180. En la de la tarta, 180. ¡Yo no vendo café de tarta!',
  explicacion: ['Cuando CALCULATE pone un filtro sobre algo que ya estaba filtrado, <b>pisa el que había</b>. La fila decía «té», la fórmula dice «café», y gana la fórmula.', 'Se puede pedir que respete el de la fila. Monta las dos medidas.'],
  reto: { texto: 'Una medida que solo salga en la fila del café y otra que compare cada producto con el café', pista: 'Para comparar todos con el café necesitas justo lo que te molestaba: que salga 180 en todas las filas.' },
  montar(el, api) {
    const F = { pisa: ['CALCULATE( [Ventas], Producto = "Café" )', () => 180], keep: ['CALCULATE( [Ventas], KEEPFILTERS(Producto = "Café") )', p => p === 'Café' ? 180 : null], sin: ['[Ventas]', p => PR.find(q => q[0] === p)[1]] };
    const ops = Object.entries(F).map(([k, v]) => [k, v[0]]);
    const m1 = api.opciones(el, { etiqueta: 'Medida «Solo café»', opciones: ops, valor: 'pisa', cambia: () => pinta() });
    const m2 = api.opciones(el, { etiqueta: 'Medida «Frente al café»: [Ventas] dividido entre', opciones: ops, valor: 'keep', cambia: () => pinta() });
    const t = api.tabla(el, { columnas: ['Producto', 'Ventas', 'Solo café', 'Frente al café'], filas: [] });
    const div = p => { const d = F[m2.valor][1](p[0]); return d ? p[1] / d : null; };
    const pinta = () => t.poner({ filas: PR.map(p => { const a = F[m1.valor][1](p[0]), b = div(p); return [p[0], api.euros(p[1]), a === null ? '' : api.euros(a), b === null ? '' : api.pct(b)]; }) });
    pinta();
    api.boton(el, { texto: 'Dejarlo así', pulsa: () => {
      const s = suma(PR.map(p => F[m1.valor][1](p[0]) || 0)), falta = PR.filter(p => div(p) === null).length;
      if (m1.valor === 'pisa') api.falla(`«Solo café» sigue diciendo 180 € en las tres filas. Si alguien las suma, le salen ${api.euros(s)} de café.`);
      else if (m1.valor === 'sin') api.falla('«Solo café» enseña la venta de cada producto: ahí no se ha filtrado nada.');
      else if (falta) api.falla(`En «Frente al café» hay ${falta} filas vacías: el té no tiene con qué compararse, porque su fila no ve el café.`);
      else if (m2.valor === 'sin') api.falla('Cada producto se divide entre sí mismo: 100 % en todas.');
      else api.gana('El té vende un 33 % de lo que vende el café, y la tarta, un 83 %. Pisar o respetar el filtro depende de la pregunta.');
    } });
  },
  nombre: { es: 'KEEPFILTERS', en: 'KEEPFILTERS', texto: 'Sin él, el filtro de CALCULATE sustituye al que había en esa columna. Con él, se cumplen los dos a la vez.' },
  mas: 'Si la columna no estaba filtrada, CALCULATE simplemente añade el filtro. Solo pisa cuando toca la misma columna.',
  resumen: 'CALCULATE pisa el filtro que ya había en esa columna. Con KEEPFILTERS se cumplen los dos.',
  llamadas: [{ texto: 'Mi medida «Ventas online» enseña el mismo número en la fila de «Tienda física».', porque: 'El filtro de la medida pisa el de la fila. Con KEEPFILTERS esa fila quedaría vacía.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-us/dax/keepfilters-function-dax', 'https://learn.microsoft.com/en-us/dax/calculate-function-dax'],
};
export async function prueba(t) {
  await t.pulsa('Dejarlo así'); await t.espera_falla();
  await t.elige('Solo café', 'keep'); await t.pulsa('Dejarlo así'); await t.espera_falla();
  await t.elige('Frente al café', 'pisa'); await t.pulsa('Dejarlo así'); await t.espera_gana();
}
