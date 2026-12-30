/* Pinta las vistas declarativas de los clientes (clientes/FORMATO.md) con las piezas de la api. */
import { crea, color, num } from './api.js';
const ROL = { si: 'a', no: 'b', real: 'suave', modelo: 'acento', alerta: 'mal', neutro: 'd' };
const rol = (r, i = 0) => ROL[r] || ['b', 'a', 'c', 'd', 'e'][i % 5];
const leyenda = (el, l) => { if (l.length > 1) el.append(crea('p', 'ley', l.map(([n, c]) => `<span><i style="background:${color(c)}"></i>${n}</span>`).join(''))); };
function rango(v, cero) { let a = Math.min(...v), b = Math.max(...v); if (!Number.isFinite(a)) return [0, 1]; if (cero && a >= 0 && a < b * .45) a = 0; if (a === b) { a -= .5; b += .5; } const m = (b - a) * .05; return [a === 0 ? 0 : a - m, b + m]; }
const P = {
  puntos(el, v, api) {
    const todo = [...v.series, ...(v.lineas || [])].flatMap(s => s.puntos), ls = v.lineas || [];
    const g = api.grafico(el, { x: rango(todo.map(p => p[0]), true), y: rango(todo.map(p => p[1]), true), ejeX: v.x || '', ejeY: v.y || '', titulo: v.titulo });
    v.series.forEach((s, i) => g.puntos(s.puntos, { c: rol(s.rol, i), r: s.puntos.length > 120 ? 4 : 5.5 })); ls.forEach((s, i) => g.linea(s.puntos, { c: s.rol ? rol(s.rol) : 'tinta', ancho: 3, discontinua: s.rol === 'neutro' }));
    leyenda(el, [...v.series.map((s, i) => [s.nombre, rol(s.rol, i)]), ...ls.map(s => [s.nombre, s.rol ? rol(s.rol) : 'tinta'])]);
  },
  lineas(el, v, api) {
    const todo = v.series.flatMap(s => s.puntos), ys = todo.map(p => p[1]).filter(Number.isFinite), alto = Math.max(...ys), plana = alto > 0 && alto - Math.min(...ys) < alto * .02, y = plana ? [0, alto * 1.4] : rango(ys, true), xs = todo.map(p => p[0]), x = [Math.min(...xs), Math.max(...xs)];
    const g = api.grafico(el, { x: x[0] === x[1] ? [x[0] - 1, x[1] + 1] : x, y, ejeX: v.x || '', ejeY: v.y || '', titulo: v.titulo, marcasX: v.ticks && v.ticks.map((t, i) => [x[0] + i, t]).filter(t => t[0] <= x[1]) });
    (v.marcas || []).forEach(m => { g.linea([[m.x, y[0]], [m.x, y[1]]], { c: 'mal', ancho: 2, discontinua: true }); if (m.texto) g.texto(m.x, y[1] - (y[1] - y[0]) * .04, m.texto, { c: 'mal', ancla: m.x > (x[0] + x[1]) / 2 ? 'derecha' : 'izquierda' }); });
    v.series.forEach((s, i) => { g.linea(s.puntos, { c: rol(s.rol, i), ancho: s.rol === 'real' ? 2.5 : 3.5, discontinua: s.rol === 'neutro' }); if (s.puntos.length === 1) g.puntos(s.puntos, { c: rol(s.rol, i) }); });
    leyenda(el, v.series.map((s, i) => [s.nombre, rol(s.rol, i)]));
  },
  barras(el, v, api) {
    const d = v.desde || 0; api.barras(el, { datos: v.barras.map((b, i) => [b.t, b.v - d, b.rol ? rol(b.rol) : 'b']), formato: () => '' }).el.querySelectorAll('b').forEach((e, i) => { const b = v.barras[i]; e.innerHTML = b.texto ?? num(b.v, Number.isInteger(b.v) ? 0 : 1) + (v.unidad ? ' ' + v.unidad : ''); });
    if (d) api.texto(el, `<small>Las barras empiezan en ${num(d, Number.isInteger(d) ? 0 : 1)}, no en cero.</small>`);
  },
  tabla(el, v, api) { api.tabla(el, { columnas: v.columnas, filas: v.filas, marca: i => v.resaltar?.includes(i) ? 'sel' : '' }); },
  matriz(el, v) { const n = v.nombres || {}, c = (k, t, q) => `<div class="${q}"><b>${num(v[k], 0)}</b>${n[k] || t}</div>`; el.append(crea('div', 'matriz', c('TP', 'era sí y dice sí', 'si') + c('FP', 'era no y dice sí', 'no') + c('FN', 'era sí y dice no', 'no') + c('TN', 'era no y dice no', 'si'))); },
  mapa(el, v, api) {
    const n = v.valores.length, m = v.valores[0].length, [x0, x1] = v.x, [y0, y1] = v.y;
    api.mapa(el, { x: v.x, y: v.y, f: ([x, y]) => v.valores[Math.max(0, Math.min(n - 1, Math.floor((y1 - y) / (y1 - y0) * n)))][Math.max(0, Math.min(m - 1, Math.floor((x - x0) / (x1 - x0) * m)))], puntos: (v.puntos || []).map(p => [p[0], p[1], p[2] ? 1 : 0]), ejeX: v.ex, ejeY: v.ey });
    if (v.nombres) leyenda(el, [[v.nombres[1], 'a'], [v.nombres[0], 'b']]);
  },
  rejilla(el, v, api) {
    const F = v.valores.length, C = v.valores[0].length, q = Math.max(6, Math.floor(400 / C));
    api.lienzo(el, { ancho: C * q, alto: F * q, titulo: v.titulo, pinta(g) {
      v.valores.forEach((f, i) => f.forEach((x, j) => { const t = Math.round(255 - 215 * Math.max(0, Math.min(1, x))); g.fillStyle = `rgb(${t},${Math.max(0, t - 8)},${Math.min(255, t + 14)})`; g.fillRect(j * q, i * q, q + .5, q + .5); }));
      (v.cajas || []).forEach((b, i) => { const c = color(rol(b.rol, i)); g.strokeStyle = c; g.lineWidth = 4; g.strokeRect(b.x * q + 2, b.y * q + 2, b.w * q - 4, b.h * q - 4); if (b.texto) { g.font = '600 14px Rubik,system-ui,sans-serif'; const w = g.measureText(b.texto).width + 10, X = Math.min(b.x * q, C * q - w), Y = Math.max(0, b.y * q - 20); g.fillStyle = c; g.fillRect(X, Y, w, 20); g.fillStyle = '#fff'; g.fillText(b.texto, X + 5, Y + 15); } }); } });
  },
  texto(el, v) { const p = crea('pre', 'letra'); v.lineas.forEach(l => { const s = crea('span'); s.textContent = l; p.append(s); }); el.append(p); },
  chat(el, v) { el.append(crea('div', 'chat', v.mensajes.map(m => `<p class="${m.de}">${m.texto}</p>`).join(''))); },
};
export function pintaVista(el, v, api) {
  const f = crea('figure', 'vista'); if (v.titulo) f.append(crea('figcaption', '', v.titulo)); el.append(f);
  const c = crea('div', 'exp'); f.append(c); try { (P[v.tipo] || (() => { throw new Error('vista desconocida ' + v.tipo); }))(c, v, api); } catch (e) { console.error('vista', v.tipo, v.titulo, e); }
}
