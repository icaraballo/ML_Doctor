import test from 'node:test';
import assert from 'node:assert/strict';
import { PRUEBAS, TRATAMIENTOS, DIAGNOSTICOS } from '../js/caso.js';
import { MONEDAS, crearPartida, hacerPrueba, firmar, empezarTratamiento, terminarTratamiento, puedeTratar, puedeProbar, informe } from '../js/partida.js';
import { SEMILLAS } from '../js/pacientes.js';
import * as T from '../js/textos.js';
import { exp, tanh } from '../js/red.js';

const A = ['varianza', SEMILLAS.varianza[0]], B = ['desajuste', SEMILLAS.desajuste[0]];
const tratar = (p, id) => { empezarTratamiento(p, id).red.entrenar(); return terminarTratamiento(p); };

test('ganar: train-dev, diagnóstico y tratamiento gastan justo las monedas', () => {
  for (const [quien, remedios] of [[A, ['masDatos', 'regularizar']], [B, ['datosCalle']]]) for (const r of remedios) {
    const p = crearPartida(...quien);
    hacerPrueba(p, 'trainDev'); firmar(p, quien[0]); tratar(p, r);
    assert.equal(p.estado, 'alta'); assert.equal(p.monedas, 0); assert.equal(informe(p).nota, 'plena');
  }
});

test('la red más grande gasta una moneda, no cura y deja tratar', () => {
  const p = crearPartida(...A);
  firmar(p, 'sesgo');
  assert.equal(tratar(p, 'redGrande').cura, false);
  assert.equal(p.monedas, MONEDAS - 1); assert.equal(p.estado, 'consulta'); assert.equal(puedeTratar(p, 'redGrande'), false);
  firmar(p, 'varianza'); tratar(p, 'masDatos');
  assert.equal(p.estado, 'alta'); assert.equal(informe(p).nota, 'suerte');
});

test('perder: el remedio equivocado, o gastarlo todo en pruebas', () => {
  const p = crearPartida(...B);
  hacerPrueba(p, 'trainDev'); firmar(p, 'varianza'); tratar(p, 'masDatos');
  assert.equal(p.estado, 'perdida');
  const q = crearPartida(...A);
  for (const id of Object.keys(PRUEBAS)) hacerPrueba(q, id);
  assert.equal(q.monedas, 0); assert.equal(q.estado, 'perdida'); assert.equal(puedeProbar(q, 'trainDev'), false);
});

test('curar con el diagnóstico mal firmado se cuenta aparte', () => {
  const p = crearPartida(...B);
  hacerPrueba(p, 'trainDev'); firmar(p, 'varianza'); tratar(p, 'datosCalle');
  assert.equal(p.estado, 'alta'); assert.equal(informe(p).nota, 'informeMal');
});

test('sin firmar no se trata, y sin monedas tampoco', () => {
  const p = crearPartida(...A);
  assert.throws(() => empezarTratamiento(p, 'masDatos'));
  hacerPrueba(p, 'humano'); hacerPrueba(p, 'otroDev'); firmar(p, 'varianza');
  assert.throws(() => empezarTratamiento(p, 'masDatos'));
  assert.throws(() => hacerPrueba(p, 'humano'));
});

test('ninguna forma de gastar a ciegas cura a los dos pacientes', () => {
  // Todas las secuencias de tratamientos que se pueden pagar sin hacer pruebas.
  const secuencias = (hechas, m) => [hechas, ...Object.keys(TRATAMIENTOS).filter(t => !hechas.includes(t) && TRATAMIENTOS[t].coste <= m)
    .flatMap(t => secuencias([...hechas, t], m - TRATAMIENTOS[t].coste))];
  for (const s of secuencias([], MONEDAS)) {
    const curadas = new Set(s.map(t => TRATAMIENTOS[t].cura).filter(e => e in SEMILLAS));
    assert.ok(curadas.size <= 1, s.join(' + '));
  }
});

test('todo lo que se puede elegir tiene texto, y cada tratamiento fallido, su porqué', () => {
  for (const id in PRUEBAS) assert.ok(T.PRUEBAS[id] && T.SIGNOS[id] && T.FRASES[id], id);
  for (const id of DIAGNOSTICOS) assert.ok(T.DIAGNOSTICOS[id], id);
  for (const id in TRATAMIENTOS) assert.equal(T.TRATAMIENTOS[id]?.length, 3, id);
  for (const enf in SEMILLAS) { assert.ok(T.FICHAS[enf]); for (const id in TRATAMIENTOS) if (TRATAMIENTOS[id].cura !== enf) assert.ok(T.POR_QUE_NO[enf][id], `${enf} ${id}`); }
});

test('exp y tanh propias coinciden con las de Math', () => {
  for (let x = -30; x <= 30; x += 0.037) {
    assert.ok(Math.abs(exp(x) / Math.exp(x) - 1) < 1e-8); assert.ok(Math.abs(tanh(x) - Math.tanh(x)) < 1e-8);
  }
});
