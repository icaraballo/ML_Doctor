const OBJ = { clics: 'Que pinche', minutos: 'Que se quede más rato', repetir: 'Que mañana lo vuelva a elegir' };
/** Canciones con gusto real (repetir) y con gancho (titular escandaloso) que atrae clics y minutos. */
export function catalogo(azar) { const u = azar(17); return Array.from({ length: 4000 }, () => { const gusto = u.normal(), gancho = u.normal(); return { repetir: gusto - .5 * Math.max(0, gancho), clics: .35 * gusto + gancho, minutos: .6 * gusto + .8 * gancho, prisa: gusto - .5 * Math.max(0, gancho) + 1.5 * u.normal(), pega: gancho }; }); }
export const ms = n => 12 + n * .35;
export function elige(C, n, obj) { const orden = [...C.keys()].sort((a, b) => C[b].prisa - C[a].prisa).slice(0, n); return orden.sort((a, b) => C[b][obj] - C[a][obj]).slice(0, 10); }
export default {
  id: 'ia-escaparate', titulo: 'Un millón de canciones', nivel: 4, requisitos: ['ia-frio'],
  persona: { nombre: 'Rita', oficio: 'jefa de una radio por internet', aspecto: { pelo: 'corto', canas: true } },
  gancho: 'Tengo un millón de canciones y dos décimas para elegir diez. Si las miro todas con calma, el oyente se va. Y hay otra cosa: los que más rato se quedan son los que luego se dan de baja.',
  explicacion: [
    'Se hace en <b>dos pasadas</b>. La primera, a ojo y muy rápida, deja unas pocas candidatas. La segunda las mira despacio y las ordena.',
    'Pocas candidatas y se te escapan las buenas. Demasiadas y tardas. Y hay que decidir qué es «buena»: el programa perseguirá <b>exactamente eso</b>.',
  ],
  reto: { texto: 'Pon diez canciones en menos de 200 milisegundos y que al menos 9 de cada 10 oyentes sigan un mes después', pista: 'Busca primero un número de candidatas que quepa en el tiempo. Luego mira qué le pides al programa.' },
  montar(el, api) {
    const C = catalogo(api.azar), mejor = [...C].sort((a, b) => b.repetir - a.repetir).slice(0, 10).reduce((s, c) => s + c.repetir, 0); let n = 20, obj = 'minutos';
    const cf = api.cifras(el, [{ id: 't', etiqueta: 'Tarda' }, { id: 'm', etiqueta: 'Se quedan hoy' }, { id: 'r', etiqueta: 'Siguen en un mes' }]);
    const limpia = () => { cf.poner('t', `${api.num(ms(n), 0)} ms`, ms(n) < 200 ? 'bien' : 'mal'); cf.poner('m', '?'); cf.poner('r', '?'); };
    api.deslizador(el, { etiqueta: 'Candidatas que pasan a la segunda vuelta', min: 10, max: 1000, paso: 10, valor: n, cambia: v => { n = v; limpia(); } });
    api.opciones(el, { etiqueta: 'Qué le pides al programa', opciones: Object.entries(OBJ), valor: obj, cambia: v => { obj = v; limpia(); } }); limpia();
    api.boton(el, { texto: 'Abrir la radio un mes', pulsa: () => { const L = elige(C, n, obj).map(i => C[i]), s = k => L.reduce((a, c) => a + c[k], 0), sigue = Math.max(.05, Math.min(1, s('repetir') / mejor)), min = 12 + s('minutos') * 1.1, pega = L.filter(c => c.pega > 1).length; cf.poner('m', `${api.num(min, 0)} min`); cf.poner('r', api.pct(sigue), sigue >= .9 ? 'bien' : 'mal');
      if (ms(n) >= 200) return api.falla(`Tarda ${api.num(ms(n), 0)} ms. Para cuando salen las canciones, el oyente ya se ha ido.`);
      if (obj !== 'repetir') return api.falla(`Hoy se quedan ${api.num(min, 0)} minutos, pero al mes solo sigue el ${api.pct(sigue)}. ${pega} de las diez tienen un gancho enorme y luego decepcionan.`);
      if (sigue < .9) return api.falla(`Sigue el ${api.pct(sigue)}. Con ${n} candidatas, las mejores se han quedado fuera en la primera vuelta.`);
      api.gana(`En ${api.num(ms(n), 0)} ms, y al mes sigue el ${api.pct(sigue)}. Se quedan menos minutos cada día, pero vuelven.`); } });
  },
  nombre: { es: 'Recuperar y ordenar', en: 'retrieval and ranking', texto: 'La primera vuelta se llama <b>recuperación</b> y la segunda, <b>ordenación</b>. Lo que le pides que persiga es el <b>objetivo</b>, y es una decisión tuya, no del programa.' },
  mas: 'La primera vuelta suele usar listas ya calculadas: las más parecidas a las diez últimas que has oído, las más oídas de tu país, las de tus géneros. Perseguir solo minutos ha empujado a más de una red social hacia lo que indigna. Por eso hoy muchos preguntan directamente si ha merecido la pena, filtran contenido dañino y explican por qué sale cada cosa. En la Unión Europea, las plataformas grandes tienen que ofrecer una versión que no se base en tu perfil.',
  resumen: 'Primero rápido, luego fino. Y cuidado con lo que le pides: es lo que perseguirá.',
  llamadas: [{ texto: 'Tengo ocho millones de productos. Mi modelo los puntúa de maravilla uno a uno, pero la página tarda un minuto en salir.', porque: 'Primero una criba rápida que deje unos cientos, y después el modelo bueno solo sobre esos.' }],
  origen: ['ml-08'],
};
export async function prueba(t) {
  await t.pulsa('Abrir la radio'); await t.espera_falla(); await t.elige('Qué le pides', 'repetir'); await t.pulsa('Abrir la radio'); await t.espera_falla(); await t.desliza('Candidatas', 1000); await t.pulsa('Abrir la radio'); await t.espera_falla();
  await t.desliza('Candidatas', 500); await t.pulsa('Abrir la radio'); await t.espera_gana();
}
