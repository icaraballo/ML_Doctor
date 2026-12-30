import { arbitro, media } from './_comun.js';
// Tres tasadores automáticos, cada uno probado en su barrio. real y dicho, en miles de €.
function barrio(u, k) {
  return Array.from({ length: 24 }, (_, i) => {
    const r = k === 'A' ? 200 + u.normal() * 24 : 120 + u() * 480;
    let d = k === 'A' ? 200 + (r - 200) * .15 + u.normal() * 5 : k === 'B' ? r + u.normal() * 31 : r + u.normal() * 7;
    if (k === 'C' && i % 12 === 5) d = r + 210; return [r, d];
  });
}
const N = { A: 'Tasa-Ya', B: 'Muralla', C: 'Relámpago' };
const mae = q => media(q.map(([r, d]) => Math.abs(r - d))), rmse = q => Math.sqrt(media(q.map(([r, d]) => (r - d) ** 2)));
const tonto = q => { const m = media(q.map(p => p[0])); return q.map(p => [p[0], m]); }, r2 = q => 1 - (rmse(q) / rmse(tonto(q))) ** 2;
export default {
  id: 'ml-metricas', titulo: '¿Fallar 20.000 es mucho?', nivel: 2, requisitos: ['ml-coste'],
  persona: { nombre: 'Begoña', oficio: 'directora de una sucursal', aspecto: { pelo: 'corto', canas: true } },
  gancho: 'Tres empresas me venden un tasador automático. Las tres dicen que fallan «unos 20.000 €». No puedo pagar a una que diga siempre lo mismo, ni a una que un día me meta la pata en 200.000.',
  explicacion: [
    'Un fallo suelto no dice nada. Compáralo con el <b>tasador tonto</b>, que contesta siempre el precio medio del barrio.',
    'Y mira si los fallos son <b>muchos y pequeños</b> o <b>pocos y enormes</b>: la media los esconde.',
  ],
  reto: { texto: 'Contrata a la que mejora mucho al tasador tonto y nunca falla más de 80.000 €', pista: 'Si el error medio y el «error que castiga los gordos» se separan mucho, hay algún patinazo escondido.' },
  montar(el, api) {
    const a = arbitro(api), D = { A: barrio(api.azar(3), 'A'), B: barrio(api.azar(5), 'B'), C: barrio(api.azar(7), 'C') }; let k = 'A'; const visto = new Set();
    const g0 = api.opciones(el, { etiqueta: 'Empresa', opciones: Object.entries(N), valor: k, cambia: v => { k = v; pinta(); } });
    const g = api.grafico(el, { x: [100, 620], y: [100, 820], ejeX: 'precio real (miles de €)', ejeY: 'lo que dijo' });
    const cif = api.cifras(el, [{ id: 'm', etiqueta: 'fallo medio', valor: '' }, { id: 't', etiqueta: 'fallo del tonto', valor: '¿?' }, { id: 'r', etiqueta: 'castigando los gordos', valor: '¿?' }, { id: 'e', etiqueta: 'parte explicada', valor: '¿?' }]);
    const mil = v => `${api.num(v, 0)} mil €`;
    const pinta = () => {
      const q = D[k]; g.limpiar(); g.linea([[100, 100], [620, 620]], { c: 'suave', discontinua: true }); g.puntos(q, { c: 'acento', r: 5 }); cif.poner('m', mil(mae(q)));
      cif.poner('t', visto.has(k + 't') ? mil(mae(tonto(q))) : '¿?'); cif.poner('e', visto.has(k + 't') ? api.pct(r2(q)) : '¿?'); cif.poner('r', visto.has(k + 'r') ? mil(rmse(q)) : '¿?');
    };
    api.boton(el, { texto: 'Comparar con el tasador tonto', suave: true, pulsa: () => { visto.add(k + 't'); pinta(); } });
    api.boton(el, { texto: 'Castigar los fallos gordos', suave: true, pulsa: () => { visto.add(k + 'r'); pinta(); } });
    pinta();
    api.boton(el, { texto: 'Contratar a esta empresa', pulsa: () => {
      const q = D[k], peor = Math.max(...q.map(([r, d]) => Math.abs(r - d)));
      if (k === 'B' && visto.size < 3) return api.decir('Puede ser. Pero mide un poco antes de firmar: compara con el tasador tonto y castiga los fallos gordos.');
      if (k === 'A') return a.falla(`${N.A} falla ${mil(mae(q))}, y el tasador tonto, en ese mismo barrio, ${mil(mae(tonto(q)))}. Allí todos los pisos valen casi igual: apenas aporta nada.`);
      if (k === 'C') return a.falla(`${N.C} falla ${mil(mae(q))} de media, pero su peor día metió la pata en ${mil(peor)}. Castigando los gordos sube a ${mil(rmse(q))}: ahí estaba el aviso.`);
      a.gana(`${N.B} falla ${mil(mae(q))} donde el tonto falla ${mil(mae(tonto(q)))}, y su peor día fue de ${mil(peor)}. Explica el ${api.pct(r2(q))} de las diferencias de precio.`);
    } });
  },
  nombre: { es: 'MAE, RMSE y R²', en: 'regression metrics and baseline', texto: 'El fallo medio es el MAE. El que castiga los gordos, el RMSE. La parte explicada es R². El tasador tonto es el modelo de referencia (baseline).' },
  formula: 'MAE = media de |real − dicho|<br>RMSE = √ media de (real − dicho)<sup>2</sup><br>R² = 1 − error² del modelo / error² del tonto',
  mas: 'R² vale 1 si acierta todo y 0 si no mejora a decir la media. Con datos nuevos puede salir negativo: peor que el tonto. El RMSE nunca es menor que el MAE; si se separan mucho, hay fallos enormes escondidos.',
  resumen: 'Un error solo es grande o pequeño comparado con el modelo más tonto posible.',
  llamadas: [{ texto: 'Mi previsión de temperatura falla 2 grados. ¿Es buena?', porque: 'Depende de cuánto fallaría decir siempre la media.' }, { texto: 'De media acierto los tiempos de entrega, pero dos clientes esperaron una semana. ¿Qué número lo habría avisado?', porque: 'Hay una medida que castiga más los fallos enormes.' }],
  origen: ['MD-Teoria-Que-Falta'], fuentes: ['https://scikit-learn.org/stable/user_guide.html'],
};
export async function prueba(t) {
  await t.pulsa('Contratar a esta empresa'); await t.espera_falla(); await t.pulsa('tasador tonto'); await t.pulsa('Castigar');
  await t.elige('Empresa', 'C'); await t.pulsa('Contratar a esta empresa'); await t.espera_falla();
  await t.elige('Empresa', 'B'); await t.pulsa('tasador tonto'); await t.pulsa('Castigar'); await t.pulsa('Contratar a esta empresa'); await t.espera_gana();
}
