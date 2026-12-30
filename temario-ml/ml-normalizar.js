import { arbitro, media } from './_comun.js';
const PASOS = 40;
function datos(u) { const X = [], y = []; for (let i = 0; i < 40; i++) { const m = Math.round(30 + u() * 170), h = 1 + Math.floor(u() * 5); X.push([m, h]); y.push(20 + 1.6 * m + 14 * h + u.normal() * 8); } return { X, y }; }
function valle(D, escala) {
  const Z = D.X.map(escala), mu = [0, 1].map(j => media(Z.map(f => f[j]))), my = media(D.y), m = Z.length; let A = 0, B = 0, C = 0, p = 0, q = 0;
  Z.forEach((f, i) => { const a = f[0] - mu[0], b = f[1] - mu[1], y = D.y[i] - my; A += a * a / m; B += a * b / m; C += b * b / m; p += a * y / m; q += b * y / m; });
  const d = A * C - B * B, W = [(p * C - q * B) / d, (q * A - p * B) / d];
  return { Z, W, J: (r, s) => { const a = r - W[0], b = s - W[1]; return .5 * (A * a * a + 2 * B * a * b + C * b * b); }, g: (r, s) => { const a = r - W[0], b = s - W[1]; return [A * a + B * b, B * a + C * b]; } };
}
export default {
  id: 'ml-normalizar', titulo: 'Los metros gritan', nivel: 2, requisitos: ['ml-gradiente'],
  persona: { nombre: 'Lola', oficio: 'agente inmobiliaria', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Mi programa tiene que aprender cuánto valen los metros y cuánto las habitaciones. Con pasos largos se estrella. Con pasos cortos no acaba nunca. He probado todos los pasos.',
  explicacion: [
    'Los metros van de 30 a 200. Las habitaciones, de 1 a 5. Al lado de los metros, las habitaciones casi no se oyen.',
    'El dibujo es el valle del coste visto desde arriba: cuanto más oscuro, más bajo. El fondo es la cruz. Fíjate en su forma.',
  ],
  reto: { texto: 'Llega a la cruz en 40 pasos', pista: 'Ningún paso le va bien a un cañón tan estrecho. Cambia primero la forma del valle.' },
  montar(el, api) {
    const a = arbitro(api), D = datos(api.azar(3)); let modo = 'no', alfa = .001, cam = [[0, 0]];
    const mide = () => valle(D, api.mate.escalador(D.X, modo));
    let v = mide();
    const L = api.lienzo(el, { ancho: 400, alto: 280, pinta(g, w, h) {
      const R = 1.05 * Math.max(...v.W.map(Math.abs)), cx = v.W[0] / 2, cy = v.W[1] / 2, k = h / 2 / R, q = 5, esq = v.J(cx + w / 2 / k, cy + R);
      g.clearRect(0, 0, w, h);
      for (let x = 0; x < w; x += q) for (let y = 0; y < h; y += q) { const n = Math.max(0, Math.min(9, Math.floor(9 + 1.5 * Math.log2(v.J(cx + (x + q / 2 - w / 2) / k, cy - (y + q / 2 - h / 2) / k) / esq + 1e-9)))); g['fillStyle'] = api.color('b', .95 - n * .09); g.fillRect(x, y, q, q); }
      const P = p => [w / 2 + (p[0] - cx) * k, h / 2 - (p[1] - cy) * k].map(z => Math.max(-900, Math.min(900, z)));
      g['strokeStyle'] = api.color('a'); g['fillStyle'] = api.color('a'); g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); cam.forEach((p, i) => i ? g.lineTo(...P(p)) : g.moveTo(...P(p))); g.stroke();
      cam.forEach((p, i) => { const [x, y] = P(p); g.beginPath(); g.arc(x, y, i ? 3 : 7, 0, 7); g.fill(); });
      const [x, y] = P(v.W); g['strokeStyle'] = api.color('tinta'); g.lineWidth = 4; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke();
    } });
    api.texto(el, 'En horizontal, lo que pesan los metros. En vertical, lo que pesan las habitaciones.');
    const cif = api.cifras(el, [{ id: 'm', etiqueta: 'un piso: metros', valor: '' }, { id: 'h', etiqueta: 'un piso: habitaciones', valor: '' }]);
    const nuevo = () => { v = mide(); cam = [[0, 0]]; const d = modo === 'no' ? 0 : 2; cif.poner('m', api.num(v.Z[0][0], d)); cif.poner('h', api.num(v.Z[0][1], d)); L.pintar(); };
    api.opciones(el, { etiqueta: 'Escala', opciones: [['no', 'Tal cual'], ['max', 'Entre el máximo'], ['media', 'Menos la media, entre el rango'], ['z', 'z-score']], valor: modo, cambia: x => { modo = x; nuevo(); } });
    api.opciones(el, { etiqueta: 'α, largo del paso', opciones: [.0001, .001, .01, .1, 1, 3, 10].map(x => [x, String(x).replace('.', ',')]), valor: alfa, cambia: x => { alfa = +x; nuevo(); } });
    nuevo();
    api.boton(el, { texto: 'Dar 40 pasos', pulsa: async () => {
      const T = Math.hypot(...v.W), lejos = p => Math.hypot(p[0] - v.W[0], p[1] - v.W[1]) / T; cam = [[0, 0]];
      for (let i = 1; i <= PASOS; i++) {
        const w = cam.at(-1), g = v.g(...w); cam.push([w[0] - alfa * g[0], w[1] - alfa * g[1]]);
        if (i % 2 === 0) { L.pintar(); await api.espera(35); }
        if (lejos(cam.at(-1)) > 6) { L.pintar(); return a.falla(`Se ha estrellado en ${i} ${i === 1 ? 'paso' : 'pasos'}. ${modo === 'no' ? 'Ese paso es demasiado largo para la columna de los metros.' : 'Con esta escala, ese paso también se pasa.'}`); }
      }
      L.pintar();
      if (lejos(cam.at(-1)) < .04) { let n = PASOS; while (n > 0 && lejos(cam[n - 1]) < .04) n--; return a.gana(`En la cruz en ${n} ${n === 1 ? "paso" : "pasos"}. Ahora el mismo paso les va bien a las dos columnas.`); }
      a.falla(modo === 'no' ? `No se estrella, pero tampoco llega: las habitaciones van por ${api.num(cam.at(-1)[1], 2)} y deberían valer ${api.num(v.W[1])}.` : `Va bien encaminado, pero le falta un ${api.num(100 * lejos(cam.at(-1)), 0)} % del camino. Con el valle redondo ya puedes dar pasos más largos.`);
    } });
  },
  nombre: { es: 'Normalización', en: 'feature scaling', texto: 'Has puesto las columnas en una escala parecida, y el cañón se ha convertido en un cuenco. La más usada es el z-score.' },
  formula: 'z = (x − media) / desviación típica',
  mas: 'La media y la desviación se calculan solo con los datos de entrenamiento, y se usan esas mismas con los datos nuevos. Los árboles no necesitan normalizar: solo miran quién va antes y quién después.',
  resumen: 'Si las columnas van en escalas distintas, iguálalas antes de buscar α.',
  llamadas: [{ texto: 'Mezclo sueldos en euros con años de antigüedad y el entrenamiento va dando bandazos. ¿Qué hago?', porque: 'Euros y años van en escalas muy distintas.' },
    { texto: 'He probado todas las α: o explota o no avanza. ¿Qué me falta?', porque: 'Si no hay ninguna α buena, el problema suele ser la escala de las columnas.' }],
  origen: ['ml-01', 'c1-03'],
};
export async function prueba(t) {
  await t.elige('α, largo del paso', .01); await t.pulsa('Dar 40 pasos'); await t.espera_falla();
  await t.elige('Escala', 'z'); await t.elige('α, largo del paso', 1); await t.pulsa('Dar 40 pasos'); await t.espera_gana();
}
