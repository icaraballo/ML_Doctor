// Caso 1, «Clava el examen y suspende en la calle»: datos, pruebas y tratamientos.
// Aquí no hay ningún resultado escrito: todos salen de entrenar la red y medirla.
import { azar, crearRed } from './red.js';

/** El paciente es un detector de perros y gatos. Cada foto son dos números: `x`, cuánta luz tiene
 * (-2 noche, 2 sol), e `y`, lo puntiagudas que son las orejas. La regla es la misma en todas las
 * fotos, pero con poca luz se tuerce: quien solo vio fotos con luz no puede saberlo. */
export const LUZ = [-2, 2], OREJAS = [-1.5, 1.5];
const RUIDO = 0.04; // fotos con la etiqueta equivocada
export const frontera = x => 0.5 * Math.max(0, -x) - 0.25;
export const esGato = (x, y) => (y > frontera(x) ? 1 : 0);

export const DEV_ALTA = 10; // % de fallo en dev con el que se da el alta
const N_EXAMEN = 2000;
const RED = { neuronas: 12, l2: 0, pasos: 1000, escala: 4 };

/** Dónde hay luz en cada sitio. En la varianza, la fuente y la calle son iguales y faltan fotos;
 * en el desajuste, la fuente no tiene fotos oscuras y la calle casi solo tiene esas. */
export const ENFERMEDADES = {
  varianza: { fuente: [-2, 2], calle: [-2, 2], fotos: 40 },
  desajuste: { fuente: [-0.3, 2], calle: [-2, 0.3], fotos: 150 },
};

export const DIAGNOSTICOS = ['sesgo', 'varianza', 'desajuste'];

export const PRUEBAS = {
  trainDev: { coste: 1, medir: (red, c) => red.error(c.trainDev) },
  humano: { coste: 1, medir: (_, c) => 100 * c.dev.filter(f => esGato(f.x, f.y) !== f.c).length / c.dev.length },
  otroDev: { coste: 1, medir: (red, c) => red.error(c.otroDev) },
};

export const FOTOS_MAS = 400, FOTOS_CALLE = 30;
/** Cada tratamiento reentrena desde cero al paciente original: el que falla se retira. */
export const TRATAMIENTOS = {
  masDatos: { coste: 2, cura: 'varianza', receta: c => ({ datos: [...c.train, ...c.masFuente], pasos: 400 }) },
  regularizar: { coste: 2, cura: 'varianza', receta: () => ({ l2: 0.012 }) },
  datosCalle: { coste: 2, cura: 'desajuste', receta: c => ({ datos: [...c.train, ...c.masCalle] }) },
  redGrande: { coste: 1, cura: 'sesgo', receta: () => ({ neuronas: 36 }) },
};

export function crearPaciente(enfermedad, semilla) {
  const { fuente, calle, fotos } = ENFERMEDADES[enfermedad];
  const u = azar(semilla * 7919 + 13);
  const hacer = (n, [a, b]) => Array.from({ length: n }, () => {
    const x = a + u() * (b - a), y = OREJAS[0] + u() * (OREJAS[1] - OREJAS[0]);
    const c = esGato(x, y);
    return { x, y, c: u() < RUIDO ? 1 - c : c };
  });
  const conjuntos = {
    train: hacer(fotos, fuente),
    trainDev: hacer(N_EXAMEN, fuente),
    dev: hacer(N_EXAMEN, calle),
    otroDev: hacer(N_EXAMEN, calle),
    masFuente: hacer(FOTOS_MAS, fuente),
    masCalle: hacer(FOTOS_CALLE, calle),
  };
  return { enfermedad, semilla, conjuntos };
}

/** La red lista para entrenar, con el tratamiento puesto (o tal como llegó). */
export function prepararRed(paciente, tratamiento = null) {
  const c = paciente.conjuntos;
  const receta = tratamiento ? TRATAMIENTOS[tratamiento].receta(c) : {};
  const datos = receta.datos ?? c.train;
  return { red: crearRed({ datos, ...RED, ...receta, semilla: paciente.semilla + 99 }), datos };
}

export function medir(red, datos, conjuntos) {
  return { train: red.error(datos), dev: red.error(conjuntos.dev) };
}
