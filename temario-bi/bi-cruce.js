import { suma } from './_comun.js';
const PED = [['P1', 7, 50], ['P2', 8, 80], ['P3', 8, 40], ['P4', 5, 100], ['P5', 7, 30]], CLI = [[7, 'Ana'], [8, 'Luis'], [8, 'Luis R.'], [9, 'Eva']];
const REAL = suma(PED.map(p => p[2]));
function cruza(tipo, limpia) {
  const C = limpia ? CLI.filter((c, i) => CLI.findIndex(d => d[0] === c[0]) === i) : CLI, par = p => C.filter(c => c[0] === p[1]);
  const dentro = PED.flatMap(p => par(p).map(c => [...p, c[1]])), solos = PED.filter(p => !par(p).length).map(p => [...p, null]);
  const sobran = C.filter(c => !PED.some(p => p[1] === c[0])).map(c => [null, c[0], null, c[1]]);
  return { izq: PED.flatMap(p => par(p).length ? par(p).map(c => [...p, c[1]]) : [[...p, null]]), der: [...dentro, ...sobran], int: dentro, com: [...dentro, ...solos, ...sobran], anti: solos }[tipo];
}
export default {
  id: 'bi-cruce', titulo: 'El cruce que infla la caja', nivel: 2, requisitos: ['bi-combinar'],
  persona: { nombre: 'Nerea', oficio: 'florista por encargo', aspecto: { pelo: 'largo' } },
  gancho: 'He juntado mis cinco pedidos con la lista de clientes para poner el nombre. Antes sumaban 300 euros y ahora 320. ¿De dónde salen los otros 20?',
  explicacion: ['Al combinar hay que decidir <b>qué filas se quedan cuando no hay pareja</b>. Y si un cliente está dos veces, su pedido se pega dos veces.'],
  reto: { texto: 'Pon el nombre a los pedidos sin que cambien los 300 €. Luego caza el pedido sin cliente', pista: 'Los pedidos mandan: tienen que salir todos y una sola vez. Mira el cliente 8.' },
  montar(el, api) {
    let fase = 1;
    const enc = api.texto(el, '<b>Primero:</b> los 5 pedidos, con su nombre, y que sumen 300 €.');
    api.tabla(el, { columnas: ['Pedido', 'Cliente', '€'], filas: PED }); api.tabla(el, { columnas: ['Cliente', 'Nombre'], filas: CLI });
    const op = api.opciones(el, { etiqueta: 'Qué filas se quedan', opciones: [['int', 'Solo las que tienen pareja'], ['der', 'Todos los clientes'], ['com', 'Todo lo de los dos lados'], ['izq', 'Todos los pedidos'], ['anti', 'Pedidos sin pareja']], valor: 'int', cambia: () => pinta() });
    const li = api.interruptor(el, { etiqueta: 'Quitar antes los clientes repetidos', valor: false, cambia: () => pinta() });
    const t = api.tabla(el, { columnas: ['Pedido', 'Cliente', '€', 'Nombre'], filas: [], marca: (f, c) => c === 0 && R[f] && R[f][0] && R.filter(r => r[0] === R[f][0]).length > 1 ? 'mal' : '' });
    const cif = api.cifras(el, [{ id: 'n', etiqueta: 'Filas', valor: '' }, { id: 's', etiqueta: 'Suma', valor: '' }]);
    let R = [];
    function pinta() { R = cruza(op.valor, li.valor); t.poner({ filas: R.map(r => r.map(x => x ?? '·')) }); const s = suma(R.map(r => r[2] || 0)); cif.poner('n', String(R.length)); cif.poner('s', api.euros(s), fase === 2 ? '' : s === REAL ? 'bien' : 'mal'); return s; }
    pinta();
    api.boton(el, { texto: 'Entregar esta tabla', pulsa: () => {
      const s = pinta(), P = R.filter(r => r[0]);
      if (fase === 1) {
        if (new Set(P.map(r => r[0])).size < P.length) api.falla(`P2 y P3 salen dos veces porque el cliente 8 está repetido en la lista. Suma ${api.euros(s)}.`);
        else if (P.length < 5) api.falla(`Falta algún pedido: suma ${api.euros(s)} y son ${api.euros(REAL)}. El cliente 5 no está en la lista y su pedido se ha caído.`);
        else if (R.length > 5) api.falla('Suma bien, pero se ha colado Eva, que no ha pedido nada.');
        else { fase = 2; enc.poner('<b>Ahora:</b> déjame solo los pedidos que no tienen ficha de cliente.'); api.decir('300 € clavados. Queda lo segundo: qué pedidos no tienen ficha.', 'bien'); }
      } else if (op.valor === 'anti') api.gana('P4, 100 €, del cliente 5. Alguien vendió sin darlo de alta.');
      else api.falla(`Salen ${R.length} filas. Quiero solo las que se quedaron sin pareja.`);
    } });
  },
  nombre: { es: 'Tipos de combinación', en: 'left, right, inner, full, anti join', texto: 'Todos los pedidos es la «externa izquierda». Solo parejas, la «interna». Los que se quedan solos, la «anti».' },
  mas: 'La regla de oro: apunta el número de filas y el total antes de cruzar, y compáralos después. Si suben, la clave está repetida en la otra tabla. Si bajan, hay filas sin pareja.',
  resumen: 'Antes y después de combinar, cuenta filas: si suben, hay claves repetidas; si bajan, faltan parejas.',
  llamadas: [{ texto: 'Al traer el nombre del producto a mis ventas, el total ha subido un 12 %. No he vendido más.', porque: 'Hay productos repetidos y cada venta se ha pegado más de una vez.' }, { texto: 'Necesito la lista de facturas que no aparecen en el banco.', porque: 'Una combinación «anti» deja solo lo que no tiene pareja.' }],
  origen: ['BI 6'], fuentes: ['https://learn.microsoft.com/en-us/power-query/merge-queries-overview'],
};
export async function prueba(t) {
  await t.elige('Qué filas se quedan', 'izq'); await t.pulsa('Entregar esta tabla'); await t.espera_falla();
  await t.cambia('Quitar antes los clientes repetidos'); await t.pulsa('Entregar esta tabla'); await t.espera(200);
  await t.elige('Qué filas se quedan', 'anti'); await t.pulsa('Entregar esta tabla'); await t.espera_gana();
}
