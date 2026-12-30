import { agrupa, suma } from './_comun.js';
// ventas: [mes, dni, €]
const V = [[1, 'A', 300], [2, 'A', 400], [3, 'B', 250], [4, 'A', 500], [6, 'A', 350], [7, 'B', 200], [8, 'A', 450], [9, 'C', 300]];
const BASE = [[1, 'A', 'Rosa', 'Vigo'], [2, 'B', 'Iván', 'Vigo'], [3, 'C', 'Lía', 'Madrid']], MUDA = 5;
export default {
  id: 'bi-historial', titulo: 'La clienta que se mudó', nivel: 3, requisitos: ['bi-estrella'],
  persona: { nombre: 'Olalla', oficio: 'comercial de una bodega', aspecto: { pelo: 'rizado', gafas: true } },
  gancho: 'En mayo mi mejor clienta se mudó de Vigo a Madrid. Cambié su ciudad y todas sus compras viejas se fueron con ella. ¡Me quitan la comisión!',
  explicacion: ['La delegación de Vigo vendió lo que vendió antes de la mudanza. El informe tiene que contar <b>dónde estaba la clienta ese día</b>, no dónde está hoy.'],
  reto: { texto: 'Que Vigo conserve los 1.650 € que vendió y Madrid se quede con el resto', pista: 'Una ficha nueva para la nueva etapa. Y cada venta tiene que apuntar a la ficha de su época.' },
  montar(el, api) {
    const o = api.opciones(el, { etiqueta: 'Al mudarse', opciones: [['pisa', 'Corrijo la ciudad en su ficha'], ['nueva', 'Cierro su ficha y abro otra']], valor: 'pisa', cambia: () => pinta() });
    const k = api.opciones(el, { etiqueta: 'Cada venta apunta a', opciones: [['dni', 'El DNI de la clienta'], ['ficha', 'El número de ficha de ese momento']], valor: 'dni', cambia: () => pinta() });
    const t = api.tabla(el, { columnas: ['Ficha', 'DNI', 'Nombre', 'Ciudad', 'Desde', 'Hasta'], filas: [], marca: f => o.valor === 'nueva' && (f === 0 || f === 3) ? 'sel' : '' });
    const b = api.barras(el, { datos: [['Vigo', 0], ['Madrid', 0]], max: 4400, formato: v => api.euros(v) });
    const cif = api.cifras(el, [{ id: 't', etiqueta: 'Total del informe', valor: '' }, { id: 'c', etiqueta: 'Total de la caja', valor: api.euros(suma(V.map(v => v[2]))) }]);
    const calc = () => {
      const D = o.valor === 'pisa' ? BASE.map(d => d[1] === 'A' ? [d[0], d[1], d[2], 'Madrid', 1, 99] : [...d, 1, 99]) : [...BASE.map(d => [...d, 1, d[1] === 'A' ? MUDA - 1 : 99]), [4, 'A', 'Rosa', 'Madrid', MUDA, 99]];
      const filas = V.flatMap(v => (k.valor === 'dni' ? D.filter(d => d[1] === v[1]) : D.filter(d => d[1] === v[1] && v[0] >= d[4] && v[0] <= d[5])).map(d => [d[3], v[2]]));
      const g = Object.fromEntries(agrupa(filas, f => f[0], f => f[1])); return { D, vigo: g.Vigo || 0, mad: g.Madrid || 0 };
    };
    const META = { vigo: suma(V.filter(v => v[1] === 'B' || (v[1] === 'A' && v[0] < MUDA)).map(v => v[2])), mad: suma(V.filter(v => v[1] === 'C' || (v[1] === 'A' && v[0] >= MUDA)).map(v => v[2])) };
    function pinta() {
      const r = calc(); t.poner({ filas: r.D.map(d => [d[0], d[1], d[2], d[3], d[4] === 1 ? 'ene' : 'may', d[5] === 99 ? 'hoy' : 'abr']) });
      b.poner([['Vigo', r.vigo, 'a'], ['Madrid', r.mad, 'b']]); const s = r.vigo + r.mad; cif.poner('t', api.euros(s), s === META.vigo + META.mad ? 'bien' : 'mal'); return r;
    }
    pinta();
    api.boton(el, { texto: 'Pagar comisiones con esto', pulsa: () => {
      const r = pinta();
      if (r.vigo + r.mad > META.vigo + META.mad) api.falla(`Ahora el informe suma ${api.euros(r.vigo + r.mad)} y en caja hay ${api.euros(META.vigo + META.mad)}. Con el DNI, cada compra de Rosa encuentra dos fichas y se cuenta dos veces.`);
      else if (r.vigo !== META.vigo) api.falla(`Vigo se queda en ${api.euros(r.vigo)}. Las compras de Rosa de enero a abril aparecen en Madrid, donde aún no vivía.`);
      else api.gana(`Vigo ${api.euros(r.vigo)}, Madrid ${api.euros(r.mad)}. El pasado se queda como fue.`);
    } });
  },
  nombre: { es: 'Dimensión que cambia con el tiempo', en: 'slowly changing dimension (SCD)', texto: 'Corregir encima es el <b>tipo 1</b>: solo cuenta el presente. Abrir ficha nueva con fechas es el <b>tipo 2</b>: guarda la historia.' },
  mas: 'El número de ficha se llama clave sustituta (<i>surrogate key</i>). El tipo 1 no es malo: si lo que corriges es una errata en el nombre, no quieres guardar la historia de la errata.',
  resumen: 'Si el pasado importa, no corrijas la ficha: cierra la vieja y abre otra con fechas.',
  llamadas: [{ texto: 'Un vendedor cambió de equipo en junio y ahora el equipo nuevo sale con todas sus ventas del año.', porque: 'Hay que guardar una ficha por etapa, con sus fechas.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://learn.microsoft.com/en-us/power-bi/guidance/star-schema'],
};
export async function prueba(t) {
  await t.pulsa('Pagar comisiones con esto'); await t.espera_falla();
  await t.elige('Al mudarse', 'nueva'); await t.pulsa('Pagar comisiones con esto'); await t.espera_falla();
  await t.elige('Cada venta apunta a', 'ficha'); await t.pulsa('Pagar comisiones con esto'); await t.espera_gana();
}
