// Las reglas de una visita: monedas, pruebas, diagnóstico y tratamientos. No pinta nada.
import { crearPaciente, prepararRed, medir, PRUEBAS, TRATAMIENTOS, DIAGNOSTICOS, DEV_ALTA } from './caso.js';

export const MONEDAS = 3;

export function crearPartida(enfermedad, semilla) {
  const paciente = crearPaciente(enfermedad, semilla);
  const { red, datos } = prepararRed(paciente);
  red.entrenar();
  return {
    paciente, red, datos,
    monedas: MONEDAS,
    inicial: medir(red, datos, paciente.conjuntos), // lo que se sabe gratis: train y dev
    pruebas: {},      // id -> % de fallo
    diagnostico: null,
    intentos: [],     // tratamientos terminados: { id, diagnostico, train, dev, cura }
    enCurso: null,    // { id, red, datos } mientras se reentrena
    estado: 'consulta', // 'consulta' | 'reentreno' | 'alta' | 'perdida'
  };
}

const probado = (p, id) => p.intentos.some(i => i.id === id);
export const puedeProbar = (p, id) => p.estado === 'consulta' && !(id in p.pruebas) && PRUEBAS[id].coste <= p.monedas;
export const puedeTratar = (p, id) => p.estado === 'consulta' && !!p.diagnostico && !probado(p, id) && TRATAMIENTOS[id].coste <= p.monedas;
/** Tratamientos que se podrían pagar con esas monedas. */
export const pagables = (p, monedas = p.monedas) =>
  Object.keys(TRATAMIENTOS).filter(id => !probado(p, id) && TRATAMIENTOS[id].coste <= monedas);

function cerrarSiNoQuedaNada(p) { if (pagables(p).length === 0) p.estado = 'perdida'; }

export function hacerPrueba(p, id) {
  if (!puedeProbar(p, id)) throw new Error(`No se puede hacer la prueba ${id}`);
  p.monedas -= PRUEBAS[id].coste;
  p.pruebas[id] = PRUEBAS[id].medir(p.red, p.paciente.conjuntos);
  cerrarSiNoQuedaNada(p);
  return p.pruebas[id];
}

export function firmar(p, diagnostico) {
  if (p.estado !== 'consulta' || !DIAGNOSTICOS.includes(diagnostico)) throw new Error(`Diagnóstico no válido: ${diagnostico}`);
  p.diagnostico = diagnostico;
}

export function empezarTratamiento(p, id) {
  if (!puedeTratar(p, id)) throw new Error(`No se puede aplicar ${id}`);
  p.monedas -= TRATAMIENTOS[id].coste;
  p.enCurso = { id, ...prepararRed(p.paciente, id) };
  p.estado = 'reentreno';
  return p.enCurso;
}

/** Se llama con la red ya entrenada: mide y decide si hay alta. */
export function terminarTratamiento(p) {
  const { id, red, datos } = p.enCurso;
  if (!red.acabada) throw new Error('El reentreno no ha terminado');
  const m = medir(red, datos, p.paciente.conjuntos);
  const intento = { id, diagnostico: p.diagnostico, ...m, cura: m.dev <= DEV_ALTA, red, datos };
  p.intentos.push(intento);
  p.enCurso = null;
  p.estado = intento.cura ? 'alta' : 'consulta';
  if (!intento.cura) cerrarSiNoQuedaNada(p);
  return intento;
}

/** Cómo ha ido: acertar el diagnóstico y tener la prueba que lo sostiene cuentan aparte de curar. */
export function informe(p) {
  const aciertaDiagnostico = p.diagnostico === p.paciente.enfermedad;
  const conPrueba = 'trainDev' in p.pruebas;
  const nota = p.estado !== 'alta' ? 'perdida' : !aciertaDiagnostico ? 'informeMal' : conPrueba ? 'plena' : 'suerte';
  return { nota, aciertaDiagnostico, conPrueba };
}
