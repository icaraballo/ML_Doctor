// Busca pacientes que valgan para el caso y dice cuántos se descartan.
//   node tools/elegir-pacientes.mjs varianza 1 40   (enfermedad, primera semilla, segundos)
// Vale el que tiene los síntomas del caso (train 2-5 %, dev 15-20 %) y responde con margen:
// lo que cura deja el dev en 9 % o menos, y lo que no cura, en 12 % o más.
import { crearPaciente, prepararRed, medir, PRUEBAS, TRATAMIENTOS } from '../js/caso.js';
const [, , enf, desde = 1, seg = 40] = process.argv;
const fin = Date.now() + seg * 1000, valen = [], suma = {};
let vistas = 0, sintomas = 0;
for (let s = +desde; Date.now() < fin; s++) {
  vistas++;
  const p = crearPaciente(enf, s);
  const { red, datos } = prepararRed(p); red.entrenar();
  const m = medir(red, datos, p.conjuntos);
  if (m.dev < 15 || m.dev > 20 || m.train < 2 || m.train > 5.4) continue;
  sintomas++;
  const td = PRUEBAS.trainDev.medir(red, p.conjuntos);
  let ok = enf === 'varianza' ? td > 14 : td < 7;
  for (const [id, t] of Object.entries(TRATAMIENTOS)) {
    const r = prepararRed(p, id); r.red.entrenar();
    const { dev } = medir(r.red, r.datos, p.conjuntos);
    const q = suma[id] ??= { media: 0, altas: 0 };
    q.media += dev; q.altas += dev <= 10;
    ok &&= t.cura === enf ? dev <= 9 : dev >= 12;
  }
  if (ok) valen.push(s);
}
console.log(`${enf}: semillas ${desde}-${+desde + vistas - 1}, con los síntomas ${sintomas}, elegidas ${valen.length}`);
for (const [id, q] of Object.entries(suma)) console.log(`  ${id.padEnd(12)} dev medio ${(q.media / sintomas).toFixed(1)}  altas ${Math.round(100 * q.altas / sintomas)} %`);
console.log(JSON.stringify(valen));
