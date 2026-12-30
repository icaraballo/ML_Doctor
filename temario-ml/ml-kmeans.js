import { arbitro, distancia, media } from './_comun.js';
const CEN = [[2.2, 7.6], [7.8, 8], [2.8, 2.4], [7.4, 3]], TIENDA = 90, KM = 1.6;
const casas = u => CEN.flatMap((c, j) => Array.from({ length: [45, 35, 30, 50][j] }, () => [c[0] + u.normal() * .8, c[1] + u.normal() * .8].map(v => Math.max(.1, Math.min(9.9, v)))));
const COL = ['a', 'b', 'c', 'd', 'e', 'bien', 'suave', 'mal'];
export default {
  id: 'ml-kmeans', titulo: '¿Cuántas furgonetas hacen falta?', nivel: 2, requisitos: ['ml-tipos'],
  persona: { nombre: 'Salva', oficio: 'dueño de una churrería ambulante', aspecto: { pelo: 'corto', gorro: 'cocina' } },
  gancho: 'Cada furgoneta me cuesta 90 € al día, y cada kilómetro que anda la gente me hace perder ventas. ¿Cuántas saco y dónde las pongo? En el plano no pone por ningún lado qué es un barrio.',
  explicacion: [
    'Pon las furgonetas en cualquier sitio y repite dos cosas: <b>cada casa va a la más cercana</b>, y <b>cada furgoneta se mueve al centro de sus casas</b>. Cuando ya no se mueven, se acabó.',
    'Cuántas poner no lo decide la máquina. Con más furgonetas siempre se anda menos, pero cada una cuesta.',
  ],
  reto: { texto: 'Deja el gasto del día por debajo de 640 €', pista: 'Prueba varias cantidades y mira dónde deja de merecer la pena una más. Si caen mal, cambia el punto de salida.' },
  montar(el, api) {
    const a = arbitro(api), X = casas(api.azar(9)); let k = 2, sal = 1, C = [], G = []; const hist = new Map();
    const g = api.grafico(el, { x: [0, 10], y: [0, 10], ejeX: 'km', ejeY: 'km', alto: 330 });
    const asigna = () => { G = X.map(x => C.map((c, i) => [distancia(c, x), i]).sort((p, q) => p[0] - q[0])[0][1]); };
    const J = () => X.reduce((s, x, i) => s + distancia(x, C[G[i]]), 0), gasto = () => k * TIENDA + J() * KM;
    const cif = api.cifras(el, [{ id: 'd', etiqueta: 'km que anda la gente', valor: '' }, { id: 'g', etiqueta: 'gasto del día', valor: '' }]);
    const pinta = () => { g.limpiar(); X.forEach((x, i) => g.linea([x, C[G[i]]], { c: COL[G[i]], ancho: .7 })); g.puntos(X.map((x, i) => [x[0], x[1], COL[G[i]]]), { r: 4 }); g.puntos(C, { c: 'tinta', r: 10 }); cif.poner('d', api.num(J(), 0)); cif.poner('g', api.euros(gasto()), gasto() < 640 ? 'bien' : 'mal'); };
    const suelta = () => { const u = api.azar(sal * 31 + k); C = Array.from({ length: k }, () => [...X[Math.floor(u() * X.length)]]); asigna(); pinta(); };
    api.deslizador(el, { etiqueta: 'Furgonetas (K)', min: 1, max: 8, paso: 1, valor: k, cambia: v => { k = v; suelta(); } });
    api.boton(el, { texto: 'Otro punto de salida', suave: true, pulsa: () => { sal++; suelta(); } });
    suelta();
    const b = api.barras(el, { datos: [], formato: v => api.euros(v) });
    api.boton(el, { texto: 'Repartir y mover hasta que paren', pulsa: async () => {
      for (let t = 0; t < 40; t++) { const antes = J(); C = C.map((c, i) => { const s = X.filter((_, q) => G[q] === i); return s.length ? [media(s.map(p => p[0])), media(s.map(p => p[1]))] : c; }); asigna(); pinta(); await api.espera(140); if (Math.abs(antes - J()) < .01) break; }
      hist.set(k, Math.min(hist.get(k) ?? Infinity, gasto())); b.poner([...hist].sort((p, q) => p[0] - q[0]).map(([n, v]) => [`${n} ${n === 1 ? 'furgoneta' : 'furgonetas'}`, v, v < 640 ? 'bien' : 'b']));
      if (gasto() < 640) return a.gana(`${k} furgonetas: ${api.euros(k * TIENDA)} de alquiler y ${api.num(J(), 0)} km a pie. Total, ${api.euros(gasto())}. Han salido ${k} barrios y nadie los había dibujado.`);
      a.falla(`${api.euros(gasto())} con ${k}. ${k < 4 ? `La gente anda ${api.num(J(), 0)} km: hay furgonetas en tierra de nadie.` : k === 4 ? 'El número es bueno, pero dos han caído en el mismo barrio y otra se reparte entre dos. Cambia el punto de salida.' : `Andan poco (${api.num(J(), 0)} km), pero pagas ${api.euros(k * TIENDA)} de alquiler.`}`);
    } });
  },
  nombre: { es: 'K-Means y método del codo', en: 'K-means clustering, elbow method', texto: 'Cada furgoneta es un centroide, y cada barrio, un clúster. El codo es la K a partir de la cual añadir otra ya casi no mejora.' },
  mas: 'Depende de dónde empieces, así que se lanza varias veces y se guarda la mejor. El codo es una guía: la K final la decide el negocio, como con las tallas de camiseta (S-M-L, o de XS a XL). Otra medida es la <b>silueta</b>: de −1 a 1, compara lo cerca que está cada punto de su grupo y del de al lado. También sirve para comprimir imágenes: K colores en vez de millones.',
  resumen: 'Asignar al más cercano, mover al centro y repetir. La K la decides tú.',
  llamadas: [{ texto: 'Tengo 3.000 socios y quiero mandar cuatro tipos de carta, pero no sé cómo agruparlos. ¿Qué uso?', porque: 'Junta a los parecidos en el número de grupos que tú digas.' }],
  origen: ['ml-06', 'MD-Teoria-Que-Falta'],
};
export async function prueba(t) {
  await t.pulsa('Repartir y mover'); await t.espera_falla();
  await t.desliza('Furgonetas (K)', 4);
  for (let i = 0; i < 6; i++) { await t.pulsa('Repartir y mover'); await t.pulsa('Otro punto de salida'); }
  await t.espera_gana();
}
