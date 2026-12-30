import { media, mediana, desv, percentil } from './_comun.js';
const P = [620, 640, 655, 670, 690, 700, 715, 730, 760], ATICO = 5200;
export default {
  id: 'bi-atipicos', titulo: 'El ático que sube la media', nivel: 2, requisitos: ['bi-tramos'],
  persona: { nombre: 'Nuria', oficio: 'administradora de fincas', aspecto: { pelo: 'largo', gafas: true } },
  gancho: 'Digo que el alquiler medio del edificio es 1.138 euros y los vecinos se me echan encima. Ninguno paga eso. Bueno, el del ático paga 5.200.',
  explicacion: ['La <b>media</b> reparte el dinero de todos. La <b>mediana</b> es el que queda en el centro de la fila. Arrastra el ático y mira cuál se mueve.', 'Para cazarlo hay dos reglas. Prueba las dos.'],
  reto: { texto: 'Con el ático en 5.200 €: una cifra que se parezca a lo que paga un vecino, y una regla que lo señale', pista: 'El ático es tan grande que agranda la desviación con la que lo mides. La otra regla solo mira el centro de la fila.' },
  montar(el, api) {
    let at = 900;
    const r = api.opciones(el, { etiqueta: 'Cifra para la carta', opciones: [['media', 'Media'], ['mediana', 'Mediana']], valor: 'media', cambia: () => pinta() });
    const q = api.opciones(el, { etiqueta: 'Es raro si se aleja', opciones: [['sd', 'Más de 3 desviaciones de la media'], ['iqr', 'Más de 1,5 cajas de la caja']], valor: 'sd', cambia: () => pinta() });
    const h = api.opciones(el, { etiqueta: 'Y con el ático', opciones: [['borra', 'Lo borro'], ['tope', 'Lo recorto al percentil 95'], ['aviso', 'Lo dejo y lo señalo']], valor: 'borra', cambia: () => pinta() });
    const g = api.grafico(el, { x: [0, 5600], y: [0, 4], ejeX: 'alquiler en €', ejeY: '', sinMarcasY: true, alto: 200, titulo: 'Alquileres del edificio' });
    const asa = g.arrastrable(at, 1.4, { etiqueta: 'Ático', c: 'acento', mueve: x => { at = x; asa.poner(x, 1.4); pinta(); } });
    const cif = api.cifras(el, [{ id: 'm', etiqueta: 'Media', valor: '' }, { id: 'n', etiqueta: 'Mediana', valor: '' }, { id: 'z', etiqueta: 'La regla señala', valor: '' }]);
    function calc(a) {
      const T = [...P, a], m = media(T), s = desv(T), a1 = percentil(T, .25), a3 = percentil(T, .75), lim = q.valor === 'sd' ? [m - 3 * s, m + 3 * s] : [a1 - 1.5 * (a3 - a1), a3 + 1.5 * (a3 - a1)];
      const U = h.valor === 'borra' ? P : h.valor === 'tope' ? T.map(v => Math.min(v, percentil(T, .95))) : T;
      return { T, m, md: mediana(T), a1, a3, lim, raro: T.filter(v => v < lim[0] || v > lim[1]), carta: r.valor === 'media' ? media(U) : mediana(U), z: (a - m) / s };
    }
    function pinta() {
      const c = calc(at); g.limpiar(); g.rect(c.a1, 1, c.a3, 1.8, { c: 'suave' }); g.puntos(P.map(v => [v, 1.4, 'b']), { r: 6 });
      g.linea([[c.m, .5], [c.m, 2.6]], { c: 'a', ancho: 3 }); g.texto(c.m, 2.75, 'media', { c: 'a', ancla: 'start' }); g.linea([[c.md, .5], [c.md, 3.3]], { c: 'd', ancho: 3 }); g.texto(c.md, 3.45, 'mediana', { c: 'd', ancla: 'start' });
      if (c.lim[1] < 5600) { g.linea([[c.lim[1], .5], [c.lim[1], 2.2]], { c: 'mal', discontinua: true }); g.texto(c.lim[1], .1, 'límite', { c: 'mal' }); }
      cif.poner('m', api.euros(c.m)); cif.poner('n', api.euros(c.md)); cif.poner('z', c.raro.length ? c.raro.map(v => api.euros(v)).join(', ') : 'a nadie');
    }
    pinta();
    api.boton(el, { texto: 'Mandar la carta', pulsa: () => {
      at = ATICO; asa.poner(ATICO, 1.4); pinta(); const c = calc(ATICO);
      if (!c.raro.includes(ATICO)) api.falla(`Con 5.200 €, el ático queda a ${api.num(c.z, 2)} desviaciones: no llega a 3. Con diez datos no puede pasar de ahí, porque él mismo agranda la desviación.`);
      else if (h.valor === 'borra') api.falla('El ático existe y paga todos los meses. Si lo borras, la carta habla de un edificio de nueve pisos.');
      else if (c.carta > 800) api.falla(`La carta dice ${api.euros(c.carta)} y nueve de cada diez vecinos pagan menos de 800.`);
      else api.gana(`La carta dice ${api.euros(c.carta)}, y al lado: «sin contar que el ático paga 5.200». Nadie se enfada y nadie desaparece.`);
    } });
  },
  nombre: { es: 'Valores atípicos y rango intercuartílico', en: 'outliers, IQR', texto: 'La <b>caja</b> guarda a la mitad central de los datos. Lo que queda a más de 1,5 cajas de sus bordes se considera atípico.' },
  formula: 'límites = Q1 − 1,5 · RIC &nbsp; y &nbsp; Q3 + 1,5 · RIC',
  mas: 'RIC es Q3 menos Q1, lo que mide la caja. Es lo que dibuja un diagrama de caja (<i>boxplot</i>). Recortar los extremos a un percentil se llama <i>winsorizing</i>; con pocos datos ayuda poco, porque el propio atípico tira del percentil. Si es una errata, corrígelo. Si es real, señálalo.',
  resumen: 'Un dato extremo arrastra la media, no la mediana. Señálalo; no lo borres sin preguntar.',
  llamadas: [{ texto: 'El sueldo medio de mi empresa salió en el periódico y la plantilla está indignada. Somos 12 y uno es el dueño.', porque: 'El sueldo del dueño arrastra la media: la mediana cuenta mejor lo que cobra la gente.' }],
  origen: ['BI 12'],
};
export async function prueba(t) {
  await t.arrastra('Ático', 5200, 1.4); await t.pulsa('Mandar la carta'); await t.espera_falla();
  await t.elige('Es raro si se aleja', 'iqr'); await t.elige('Y con el ático', 'aviso'); await t.pulsa('Mandar la carta'); await t.espera_falla();
  await t.elige('Cifra para la carta', 'mediana'); await t.pulsa('Mandar la carta'); await t.espera_gana();
}
