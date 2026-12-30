import { agrupa, suma } from './_comun.js';
const ORIGEN = [['Vigo ', 'T1', 30], [null, 'T2', 45], ['vigo', 'T2', 45], [null, 'T3', 20], ['Lugo', 'T4', 60], [null, 'T5', 15], ['LUGO', 'T5', 15]];
const PASOS = {
  dup: ['Quitar duplicados', F => F.filter((f, i) => F.findIndex(g => g.every((v, k) => v === f[k])) === i)],
  ord: ['Ordenar por importe', F => [...F].sort((a, b) => b[2] - a[2])],
  esp: ['Recortar espacios', F => F.map(([c, ...r]) => [c && c.trim(), ...r])],
  may: ['Igualar mayúsculas', F => F.map(([c, ...r]) => [c && c.replace(/\S+/g, p => p[0].toUpperCase() + p.slice(1).toLowerCase()), ...r])],
  rel: ['Rellenar hacia abajo', F => { let u = null; return F.map(([c, ...r]) => [u = c ?? u, ...r]); }],
};
export default {
  id: 'bi-pasos', titulo: 'Cuatro formas de escribir Vigo', nivel: 1, requisitos: ['bi-perfil'],
  persona: { nombre: 'Carmen', oficio: 'encargada de dos zapaterías', aspecto: { pelo: 'moño', gafas: true } },
  gancho: 'Tengo dos tiendas, Vigo y Lugo. En el informe salen cinco, y una no tiene nombre. Además hay tickets cobrados dos veces.',
  explicacion: ['Aquí tienes los arreglos que hacen falta. Están los cinco, pero <b>cada uno trabaja con lo que le deja el anterior</b>. Cambia el orden y mira la tabla.', 'Si la ciudad está vacía, es la misma que la de la fila de arriba.'],
  reto: { texto: 'Deja dos tiendas y 170 € de venta en total', pista: 'Dos tickets solo son iguales si están escritos igual. Y rellenar copia la fila de arriba: que nadie las haya movido antes.' },
  montar(el, api) {
    const calc = o => o.reduce((F, k) => PASOS[k][1](F), ORIGEN);
    const inicio = ['dup', 'ord', 'esp', 'may', 'rel'];
    const orden = api.ordenar(el, { etiqueta: 'Orden de los pasos', elementos: inicio.map(k => [k, PASOS[k][0]]), cambia: () => pinta() });
    const t = api.tabla(el, { columnas: ['Ciudad', 'Ticket', 'Importe'], filas: [] });
    const cif = api.cifras(el, [{ id: 't', etiqueta: 'Tiendas', valor: '' }, { id: 'v', etiqueta: 'Venta total', valor: '' }]);
    const b = api.barras(el, { datos: [['Vigo', 0]], max: 170, formato: v => api.euros(v) });
    function pinta() {
      const F = calc(orden.orden), g = agrupa(F, f => f[0] ?? '(vacío)', f => f[2]), v = suma(F.map(f => f[2]));
      t.poner({ filas: F.map(f => [f[0] === null ? '(vacío)' : f[0].replace(/ $/, '␣'), f[1], api.euros(f[2])]) });
      cif.poner('t', String(g.length), g.length === 2 ? 'bien' : 'mal'); cif.poner('v', api.euros(v), v === 170 ? 'bien' : 'mal');
      b.poner(g.map(([k, x]) => [k.replace(/ $/, '␣'), x]));
      return { F, g, v };
    }
    pinta();
    api.boton(el, { texto: 'Mandar el informe', pulsa: () => {
      const { F, g, v } = pinta(), vigo = g.find(x => x[0] === 'Vigo')?.[1];
      if (v !== 170) api.falla(`Siguen saliendo ${F.length} tickets y son 5. Al quitar duplicados, «vigo» y «Vigo» todavía no eran lo mismo, o faltaba rellenar.`);
      else if (g.length !== 2) api.falla(`Salen ${g.length} tiendas distintas y Carmen tiene dos.`);
      else if (vigo !== 95) api.falla(`El total está bien, pero Vigo sale con ${api.euros(vigo)} y vendió 95 €. Al ordenar antes de rellenar, cada hueco ha copiado la ciudad de otra tienda.`);
      else api.gana('Vigo 95 €, Lugo 75 €. Primero rellenar y escribir todo igual; después, quitar repetidos.');
    } });
  },
  nombre: { es: 'Pasos aplicados de Power Query', en: 'applied steps', texto: 'Cada arreglo queda apuntado en una lista y se repite solo cada vez que llegan datos nuevos.' },
  mas: '«Recortar» quita los espacios del principio y del final; «Limpiar» quita caracteres invisibles, como los saltos de línea. Los pasos se guardan en un lenguaje llamado M, que distingue mayúsculas de minúsculas. DAX, el de las medidas, no las distingue. Tus datos de origen no se tocan.',
  resumen: 'En Power Query, el orden de los pasos cambia el resultado: primero iguala, luego quita repetidos.',
  llamadas: [{ texto: 'Quito los duplicados y siguen saliendo clientes repetidos. Uno pone «ANA» y otro «Ana ».', porque: 'Hay que recortar e igualar mayúsculas antes del paso de quitar duplicados.' }, { texto: 'Cada lunes limpio a mano el mismo Excel: borro columnas, corrijo nombres… ¿no se puede repetir solo?', porque: 'Los pasos quedan guardados y se aplican solos con los datos nuevos.' }],
  origen: ['BI 1', 'BI 5', 'BI 6'],
};
export async function prueba(t) {
  await t.pulsa('Mandar el informe'); await t.espera_falla();
  await t.ordena(['ord', 'rel', 'esp', 'may', 'dup']); await t.pulsa('Mandar el informe'); await t.espera_falla();
  await t.ordena(['rel', 'esp', 'may', 'dup', 'ord']); await t.pulsa('Mandar el informe'); await t.espera_gana();
}
