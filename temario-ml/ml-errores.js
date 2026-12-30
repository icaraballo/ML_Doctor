import { arbitro } from './_comun.js';
const T = { noche: 'De noche', gato: 'Es un gato', mal: 'Etiqueta mal puesta', borrosa: 'Movida' };
const F = [
  ['f1', 'Perro en un portal a las 23 h; no se ve nada', 'noche'], ['f2', 'Se llama «gato», y es un galgo clarísimo', 'mal'], ['f3', 'Un persa tumbado, muy peludo', 'gato'], ['f4', 'Farola, sombra y dos ojos que brillan', 'noche'],
  ['f5', 'Un borrón marrón corriendo', 'borrosa'], ['f6', 'Parque a oscuras, solo se ve el collar', 'noche'], ['f7', 'Calle sin luz, perro negro', 'noche'], ['f8', 'Siamés sentado en un coche', 'gato'],
  ['f9', 'Garaje apagado, bulto al fondo', 'noche'], ['f10', 'Playa de madrugada, casi negra', 'noche'],
];
const TOTAL = 10, cuenta = k => F.filter(f => f[2] === k).length;
export default {
  id: 'ml-errores', titulo: 'Diez fotos que salieron mal', nivel: 3, requisitos: ['ml-reparto'],
  persona: { nombre: 'Iker', oficio: 'técnico de un ayuntamiento', aspecto: { pelo: 'corto', barba: true } },
  gancho: 'La cámara de perros perdidos falla el 10 % de las veces. Mi equipo quiere tres meses para que distinga mejor los gatos. Antes de decir que sí, me he traído diez fallos.',
  explicacion: [
    'No arregles lo que más molesta: arregla <b>lo que más se repite</b>. Coge los fallos y ponlos en montones.',
    'Si la mitad son de la misma causa, arreglarla quita, como mucho, la mitad del error. Ese es tu techo.',
  ],
  reto: { texto: 'Reparte los diez fallos y paga el arreglo que más error puede quitar', pista: 'Lee cada ficha y busca el motivo del fallo, no el animal.' },
  montar(el, api) {
    const a = arbitro(api); let pago;
    const b0 = { r: {} };
    const c = api.clasificar(el, { fichas: F.map(f => [f[0], f[1]]), cajas: Object.entries(T), cambia: r => { b0.r = r; pinta(); } });
    const b = api.barras(el, { datos: [], max: TOTAL, formato: v => `el ${TOTAL} % bajaría al ${api.num(TOTAL - v, 0)} %` });
    const pinta = () => b.poner(Object.entries(T).map(([k, n]) => [n, Object.values(b0.r).filter(v => v === k).length, 'acento']));
    pinta();
    api.opciones(el, { etiqueta: 'Qué arreglo pagas', opciones: [['gato', 'Más fotos de gatos'], ['mal', 'Repasar todas las etiquetas'], ['borrosa', 'Cámara más rápida'], ['noche', 'Fotos y foco de noche']], cambia: v => { pago = v; } });
    api.boton(el, { texto: 'Firmar el arreglo', pulsa: () => {
      const r = c.reparto, sin = F.filter(f => !r[f[0]]).length; if (sin) return api.decir(`Quedan ${sin} fotos sin montón.`); if (!pago) return api.decir('Falta elegir qué arreglo pagas.');
      const mal = F.filter(f => r[f[0]] !== f[2]); F.forEach(f => c.marcar(f[0], r[f[0]] === f[2] ? 'bien' : 'mal'));
      if (mal.length > 1) return a.falla(`Hay ${mal.length} fotos en un montón que no es. «${mal[0][1]}» falló por «${T[mal[0][2]].toLowerCase()}».`);
      if (pago !== 'noche') return a.falla(`Aunque salga perfecto, eso arregla ${cuenta(pago)} de los 10 fallos: del 10 % al ${api.num(TOTAL - cuenta(pago), 0)} %. Hay un montón bastante más alto.`);
      a.gana(`${cuenta('noche')} de los 10 fallos son de noche. Arreglarlo puede bajar el error del 10 % al ${TOTAL - cuenta('noche')} %. Los gatos solo daban para el ${TOTAL - cuenta('gato')} %.`);
    } });
  },
  nombre: { es: 'Análisis de errores', en: 'error analysis', texto: 'Mirar los fallos a mano y contarlos por causa te dice cuánto puedes ganar con cada arreglo, antes de gastar.' },
  mas: 'Lo habitual es mirar unos cien. Las etiquetas mal puestas al azar suelen perdonarse al entrenar; si siguen un patrón (todos los perros blancos como gatos), el modelo aprende el error. Si corriges etiquetas, hazlo igual en validación y en examen. Y empieza por un sistema sencillo cuanto antes: sin fallos que mirar no sabes qué mejorar.',
  resumen: 'Antes de mejorar nada, mira los fallos uno a uno y ataca el montón más alto.',
  llamadas: [{ texto: 'Mi modelo de tiques falla y cada uno del equipo quiere arreglar una cosa. ¿Cómo decidimos?', porque: 'Contar los fallos por causa dice cuál compensa.' }],
  origen: ['c3-02'],
};
export async function prueba(t) {
  const bien = Object.fromEntries(F.map(f => [f[0], f[2]]));
  await t.clasifica(bien); await t.elige('Qué arreglo pagas', 'gato'); await t.pulsa('Firmar el arreglo'); await t.espera_falla();
  await t.elige('Qué arreglo pagas', 'noche'); await t.pulsa('Firmar el arreglo'); await t.espera_gana();
}
