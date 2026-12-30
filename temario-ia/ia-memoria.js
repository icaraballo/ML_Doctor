const FR = [
  { txt: ['Las', 'llaves', 'del', 'coche', 'de', 'mi', 'hermano'], suj: 1, plural: true, fin: ['está', 'están'], cola: 'en la mesa' },
  { txt: ['El', 'camión', 'que', 'llevaba', 'las', 'cajas', 'de', 'los', 'vecinos'], suj: 1, plural: false, fin: ['bloquea', 'bloquean'], cola: 'la calle' } ];
/** Reparto de la memoria al final: qué parte viene de cada palabra. abre: posiciones donde la puerta deja entrar. null = red simple, entra la mitad siempre. */
export function memoria(n, abre) { const m = Array(n).fill(0); for (let i = 0; i < n; i++) { const g = abre ? (abre.includes(i) ? .9 : 0) : .5; for (let k = 0; k < i; k++) m[k] *= 1 - g; m[i] = g; } return m; }
export default {
  id: 'ia-memoria', titulo: '¿De quién hablábamos?', nivel: 3, requisitos: ['ia-neurona'],
  persona: { nombre: 'Eusebio', oficio: 'corrector de un periódico', aspecto: { pelo: 'calvo', gafas: true, barba: true, canas: true } },
  gancho: 'Mi programa escribe «las llaves del coche de mi hermano <b>está</b> en la mesa». Cuando llega al verbo ya solo se acuerda del hermano. ¡Las llaves, hombre, las llaves!',
  explicacion: [
    'Una red que lee palabra a palabra lleva una <b>memoria</b> de una palabra a la siguiente. La sencilla mezcla siempre mitad y mitad, así que lo del principio se va diluyendo.',
    'La mejora es una <b>puerta</b>: si está abierta, la palabra entra y pisa lo anterior; si está cerrada, la memoria pasa intacta. La puerta eres tú.',
  ],
  reto: { texto: 'En las dos frases, llega al verbo con el sujeto ocupando al menos el 80 % de la memoria', pista: 'Abre solo en la palabra que manda en el verbo. Lo que entra después, pisa.' },
  montar(el, api) {
    const S = [[], []], bs = [];
    FR.forEach((f, i) => {
      api.texto(el, `<b>${f.txt.join(' ')} … ${f.cola}</b>`);
      const n = f.txt.length, simple = memoria(n, null), datos = () => { const m = memoria(n, S[i]); return f.txt.map((w, k) => [w, m[k] * 100, k === f.suj ? 'bien' : 'a']); };
      const fi = api.fichas(el, { etiqueta: `Frase ${i + 1}: palabras que dejas entrar`, varias: true, fichas: f.txt.map((w, k) => [`${i}-${k}`, w]), cambia: v => { S[i] = v.map(x => +x.split('-')[1]); b.poner(datos()); } });
      const b = api.barras(el, { datos: f.txt.map((w, k) => [w, simple[k] * 100, k === f.suj ? 'bien' : 'suave']), max: 100, formato: v => api.num(v, 0) + ' %' }); bs.push(fi);
    });
    api.texto(el, '<small>Ahora mismo ves la memoria sencilla, sin puerta. En verde, la palabra que manda en el verbo.</small>');
    api.boton(el, { texto: 'Escribir el verbo', pulsa: () => { const R = FR.map((f, i) => { const m = memoria(f.txt.length, S[i]); return { f, p: m[f.suj], top: f.txt[m.indexOf(Math.max(...m))], vacia: !S[i].length }; });
      const mal = R.find(r => r.p < .8);
      if (!mal) return api.gana(`«Las llaves… están» y «el camión… bloquea». La memoria sencilla habría llegado con un ${api.pct(memoria(7, null)[1])} de llaves y un ${api.pct(memoria(9, null)[1], 1)} de camión.`);
      if (mal.vacia) { const m = memoria(mal.f.txt.length, null); return api.falla(`En «${mal.f.txt.slice(0, 2).join(' ').toLowerCase()}…» no has dejado entrar nada. Con la memoria sencilla, «${mal.f.txt[mal.f.suj]}» llega al verbo con un ${api.pct(m[mal.f.suj], 1)}.`); }
      api.falla(`En la memoria manda «${mal.top}», y «${mal.f.txt[mal.f.suj]}» solo ocupa un ${api.pct(mal.p)}. Sale «${mal.f.txt.slice(0, 2).join(' ').toLowerCase()}… ${mal.f.fin[mal.f.plural ? 0 : 1]}».`); } });
  },
  nombre: { es: 'Redes recurrentes con puertas', en: 'RNN, GRU, LSTM', texto: 'La red que lee paso a paso es una <b>RNN</b>. Con puertas se llama <b>GRU</b> (dos puertas: actualizar y reiniciar) o <b>LSTM</b> (tres: entrada, olvido y salida).' },
  formula: 'c<sup>⟨t⟩</sup> = Γ · nuevo + (1 − Γ) · c<sup>⟨t−1⟩</sup>',
  mas: 'En la red de verdad, las puertas también se aprenden: nadie las abre a mano. Usa los mismos pesos en cada palabra, así que le da igual lo larga que sea la frase. Según la tarea, cambia la forma: muchas palabras y una respuesta (¿es una queja?), una entrada y muchas salidas (componer música) o muchas y muchas (traducir). Se pueden apilar varias capas: son las RNN profundas.',
  resumen: 'Para recordar algo lejano hace falta una puerta que lo proteja.',
  llamadas: [{ texto: 'Mi programa lee historiales de visitas en orden. De la última se acuerda bien, pero la alergia que salió en la primera se le olvida.', porque: 'Sin puertas, lo del principio se diluye. Una GRU o una LSTM puede guardarlo hasta el final.' }],
  origen: ['c5-01'],
};
export async function prueba(t) {
  await t.pulsa('Escribir'); await t.espera_falla(); await t.ficha('0-1'); await t.ficha('0-6'); await t.pulsa('Escribir'); await t.espera_falla();
  await t.ficha('0-6'); await t.ficha('1-1'); await t.pulsa('Escribir'); await t.espera_gana();
}
