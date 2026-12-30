// Entrena de verdad a todos los pacientes que pueden llegar, con todos los tratamientos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPaciente, prepararRed, medir, PRUEBAS, TRATAMIENTOS, DEV_ALTA } from '../js/caso.js';
import { SEMILLAS } from '../js/pacientes.js';

const inicial = {};
for (const [enf, semillas] of Object.entries(SEMILLAS)) {
  const casos = semillas.map(semilla => {
    const p = crearPaciente(enf, semilla), { red, datos } = prepararRed(p);
    red.entrenar();
    return { p, semilla, red, antes: medir(red, datos, p.conjuntos) };
  });
  inicial[enf] = casos;

  test(`${enf}: train bien, dev mal, y otra tanda de dev o el error humano no cambian nada`, () => {
    for (const { p, semilla, red, antes } of casos) {
      assert.ok(antes.train <= 5.4 && antes.dev >= 15 && antes.dev <= 20, `${semilla}: ${JSON.stringify(antes)}`);
      assert.ok(PRUEBAS.otroDev.medir(red, p.conjuntos) > DEV_ALTA, `${semilla}: el dev repetido no puede dar el alta`);
      assert.ok(PRUEBAS.humano.medir(red, p.conjuntos) < 6, `${semilla}: error humano`);
    }
  });

  for (const [id, t] of Object.entries(TRATAMIENTOS)) {
    const debeCurar = t.cura === enf;
    test(`${enf}: ${id} ${debeCurar ? 'cura' : 'no cura'}`, () => {
      for (const { p, semilla } of casos) {
        const { red, datos } = prepararRed(p, id);
        red.entrenar();
        const { dev } = medir(red, datos, p.conjuntos);
        assert.ok(debeCurar ? dev <= DEV_ALTA - 1 : dev >= DEV_ALTA + 2, `semilla ${semilla}: dev ${dev}`);
      }
    });
  }
}

test('con train y dev no se distinguen; con train-dev, siempre', () => {
  const rango = (enf, f) => { const v = inicial[enf].map(f); return [Math.min(...v), Math.max(...v)]; };
  const td = c => PRUEBAS.trainDev.medir(c.red, c.p.conjuntos);
  assert.ok(rango('varianza', td)[0] > rango('desajuste', td)[1] + 5, 'los train-dev se separan más de 5 puntos');
  // El mejor corte posible mirando solo un número gratis: que no acierte mucho más que a cara o cruz.
  for (const signo of ['train', 'dev']) {
    const todos = Object.keys(SEMILLAS).flatMap(e => inicial[e].map(c => [Math.round(c.antes[signo]), e]));
    let mejor = 0;
    for (let corte = 0; corte <= 21; corte++) for (const abajo of Object.keys(SEMILLAS)) {
      const mitad = e => { const s = todos.filter(t => t[1] === e); return s.filter(([v]) => (v < corte) === (e === abajo)).length / s.length; };
      mejor = Math.max(mejor, (mitad('varianza') + mitad('desajuste')) / 2);
    }
    console.log(`  mirando solo el ${signo}, el mejor corte acierta el ${Math.round(100 * mejor)} %`);
    assert.ok(mejor < 0.75, `${signo} delata la enfermedad: ${mejor}`);
  }
});
