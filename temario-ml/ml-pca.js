import { arbitro, media, desv } from './_comun.js';
export default {
  id: 'ml-pca', titulo: 'La foto que mejor lo cuenta', nivel: 3, requisitos: ['ml-normalizar'],
  persona: { nombre: 'Elsa', oficio: 'fotógrafa de catálogo', aspecto: { pelo: 'corto' } },
  gancho: 'De cada silla me mandan el alto, el ancho, el fondo, el peso… En el catálogo solo me cabe un número. Si quito columnas al tuntún, todas las sillas parecen la misma.',
  explicacion: [
    'Imagina una linterna que proyecta los puntos sobre una raya. Según el ángulo, <b>la sombra sale larga o se amontona</b>.',
    'La mejor raya es la que deja las sombras <b>más separadas</b>: así con un solo número aún distingues unas sillas de otras.',
  ],
  reto: { texto: 'Con una sola raya, conserva el 93 % o más de lo que diferencia a las sillas', pista: 'Gira la raya hacia donde se estira la nube. La peor es justo la que la cruza.' },
  montar(el, api) {
    const a = arbitro(api), u = api.azar(16), B = Array.from({ length: 60 }, () => { const t = u.normal(); return [t * 1.1 + u.normal() * .27, t * .85 + u.normal() * .27]; }), m = [0, 1].map(j => media(B.map(p => p[j]))), s = [0, 1].map(j => desv(B.map(p => p[j]))), X = B.map(p => p.map((v, j) => (v - m[j]) / s[j])); let ang = 130;
    const cs = () => [Math.cos(ang * Math.PI / 180), Math.sin(ang * Math.PI / 180)], som = () => { const [c, d] = cs(); return X.map(p => p[0] * c + p[1] * d); }, cons = () => desv(som()) ** 2 / 2;
    const g = api.grafico(el, { x: [-3, 3], y: [-3, 3], ejeX: 'alto (normalizado)', ejeY: 'peso (normalizado)', alto: 330 }), h = api.grafico(el, { x: [-4, 4], y: [0, 1], ejeX: 'el único número que queda', ejeY: 'así se ven las sombras', alto: 110 });
    const cif = api.cifras(el, [{ id: 'c', etiqueta: 'diferencia que conservas', valor: '' }]);
    const pinta = () => { const [c, d] = cs(), z = som(); g.limpiar(); X.forEach((p, i) => g.linea([p, [z[i] * c, z[i] * d]], { c: 'suave', ancho: 1 })); g.linea([[-4 * c, -4 * d], [4 * c, 4 * d]], { c: 'acento', ancho: 3 }); g.puntos(X, { c: 'b', r: 5 }); g.puntos(z.map(v => [v * c, v * d]), { c: 'a', r: 3.5 }); h.limpiar(); h.puntos(z.map(v => [v, .5]), { c: 'a', r: 5 }); cif.poner('c', api.pct(cons()), cons() >= .93 ? 'bien' : 'mal'); };
    api.deslizador(el, { etiqueta: 'Ángulo de la raya', min: 0, max: 180, paso: 1, valor: ang, formato: v => `${v}°`, cambia: v => { ang = v; pinta(); } });
    pinta();
    api.boton(el, { texto: 'Mandar al catálogo', pulsa: () => {
      const v = cons(); if (v >= .93) return a.gana(`Un número en vez de dos, y conserva el ${api.pct(v)}. Ese número viene a decir «cómo de grande es la silla».`);
      a.falla(`Conservas el ${api.pct(v)}. ${v < .3 ? 'Las sombras se amontonan: sillas enormes y diminutas caen en el mismo sitio.' : Math.abs(v - .5) < .06 ? 'Es como quedarte solo con una de las dos columnas y tirar la otra.' : 'La nube se estira hacia otro lado: sigue girando.'}`);
    } });
  },
  nombre: { es: 'Componentes principales', en: 'principal component analysis, PCA', texto: 'La raya que más separa es la primera componente. La segunda va cruzada a ella, y así. Te quedas las primeras y tiras el resto.' },
  mas: 'Antes hay que normalizar, o mandará la columna de números grandes. Para dibujar datos de muchas columnas también se usan <b>t-SNE</b> y <b>UMAP</b>, que juntan a los parecidos. Con esos no te fíes del tamaño de las manchas ni de la distancia entre ellas: pueden no significar nada.',
  resumen: 'PCA resume muchas columnas en pocas, conservando lo que más diferencia a los datos.',
  llamadas: [{ texto: 'Tengo 60 medidas de cada vino y quiero verlos todos en un dibujo de dos ejes. ¿Cómo las resumo?', porque: 'Hay que resumir muchas columnas en dos perdiendo lo menos posible.' }],
  origen: ['ml-07', 'MD-Teoria-Que-Falta'], fuentes: ['https://distill.pub/2016/misread-tsne/'],
};
export async function prueba(t) {
  await t.pulsa('Mandar al catálogo'); await t.espera_falla();
  await t.desliza('Ángulo de la raya', 45); await t.pulsa('Mandar al catálogo'); await t.espera_gana();
}
