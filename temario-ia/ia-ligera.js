const CAPAS = [['Entrada', 56, 64], ['Medio', 28, 128], ['Fondo', 14, 256]];
/** Multiplicaciones y pesos de una capa de 3×3 con c canales dentro y fuera, en una imagen de h×h. */
export function gasto(modo, h, c) { const p = modo === 'normal' ? 9 * c * c : modo === 'cuello' ? 2 * c * (c / 4) + 9 * (c / 4) ** 2 : 9 * c + c * c; return { pesos: p, mult: p * h * h }; }
export default {
  id: 'ia-ligera', titulo: 'Que quepa en el móvil', nivel: 4, requisitos: ['ia-tamanos'],
  persona: { nombre: 'Jacinta', oficio: 'guía de aves', aspecto: { pelo: 'corto', canas: true, gorro: 'gorra' } },
  gancho: 'Mi programa reconoce pájaros, pero tarda tres segundos y el móvil arde. Cuando contesta, el pájaro ya se ha ido. No quiero un programa tonto: lo quiero ligero.',
  explicacion: [
    'Una capa normal mira <b>a la vez</b> los vecinos y todos los canales. Es caro. Se puede hacer en dos pasos: primero vecinos, luego canales.',
    'O pasar antes por un <b>embudo</b> que deja pocos canales, hacer la cuenta ahí y volver a ensanchar. Cada truco ahorra cuentas, pero también quita pesos, o sea, sitio para aprender.',
  ],
  reto: { texto: 'Baja de 160 millones de cuentas sin quedarte con menos de 600 mil pesos', pista: 'Las tres capas normales cuestan lo mismo en cuentas. ¿Guardan también los mismos pesos?' },
  montar(el, api) {
    const m = ['normal', 'normal', 'normal'], M = v => api.num(v / 1e6, 1) + ' M', K = v => api.num(v / 1e3, 0) + ' mil';
    const filas = () => CAPAS.map(([n, h, c], i) => { const g = gasto(m[i], h, c); return [`${n}<br><small>${h}×${h}×${c}</small>`, M(g.mult), K(g.pesos)]; });
    const t = api.tabla(el, { columnas: ['Capa', 'Cuentas por foto', 'Pesos'], filas: filas() });
    const tot = () => CAPAS.reduce((s, [, h, c], i) => { const g = gasto(m[i], h, c); return [s[0] + g.mult, s[1] + g.pesos]; }, [0, 0]);
    const cf = api.cifras(el, [{ id: 'm', etiqueta: 'Cuentas en total' }, { id: 'p', etiqueta: 'Pesos en total' }]);
    const ver = () => { t.poner({ filas: filas() }); const [a, b] = tot(); cf.poner('m', M(a), a < 160e6 ? 'bien' : 'mal'); cf.poner('p', K(b), b >= 6e5 ? 'bien' : 'mal'); };
    CAPAS.forEach(([n], i) => api.opciones(el, { etiqueta: n, valor: 'normal', opciones: [['normal', 'Normal'], ['cuello', 'Con embudo'], ['pasos', 'En dos pasos']], cambia: v => { m[i] = v; ver(); } })); ver();
    api.boton(el, { texto: 'Instalar en el móvil', pulsa: () => { const [a, b] = tot(), v = 347;
      if (a >= 160e6) return api.falla(`${M(a)} de cuentas por foto. El móvil aguanta 160.`);
      if (b < 6e5) return api.falla(`Va volando, ${M(a)}, pero te quedan ${K(b)} pesos. Has aligerado justo la capa que más sitio tenía para aprender.`);
      api.gana(`De ${v} a ${M(a)} de cuentas, y aún guarda ${K(b)} pesos de ${K(CAPAS.reduce((s, [, h, c]) => s + gasto('normal', h, c).pesos, 0))}. En el fondo la imagen es pequeña: ahí los pesos salen baratos.`); } });
  },
  nombre: { es: 'Convoluciones ligeras', en: '1×1 bottleneck, depthwise separable convolution', texto: 'El embudo es una convolución de <b>1×1</b>, la idea de <b>Inception</b>. Los dos pasos (vecinos por canal y luego mezclar canales) son la convolución separable de <b>MobileNet</b>.' },
  formula: 'normal: f² · c · c′ &nbsp; separable: f² · c + c · c′',
  mas: 'Una convolución de 1×1 no mira vecinos: mezcla los canales de un mismo punto y sirve para reducirlos. Inception, además, prueba a la vez lupas de 1, 3 y 5 y junta los resultados, para que la red decida cuál usar. También saca respuestas a mitad de camino, y eso le ayuda a no memorizar. MobileNet v2 ensancha primero, filtra canal a canal, vuelve a estrechar y añade un atajo como el de ResNet.',
  resumen: 'Separa «mirar vecinos» de «mezclar canales» y la cuenta se desploma.',
  llamadas: [{ texto: 'Mi detector de caídas va de maravilla en el ordenador, pero en la pulsera del abuelo se come la batería en una hora.', porque: 'Con convoluciones ligeras hace casi lo mismo con muchas menos cuentas.' }],
  origen: ['c4-02', 'c4-03'],
};
export async function prueba(t) {
  for (const k of ['Entrada', 'Medio', 'Fondo']) await t.elige(k, 'pasos'); await t.pulsa('Instalar'); await t.espera_falla();
  await t.elige('Fondo', 'normal'); await t.pulsa('Instalar'); await t.espera_gana();
}
