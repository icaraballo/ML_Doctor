const Y = [108, 107, 105, 104, 102, 101, 99, 97, 96, 97, 98, 99];
export default {
  id: 'bi-enganos', titulo: 'Las ventas se disparan', nivel: 1, requisitos: [],
  persona: { nombre: 'Pilar', oficio: 'socia de una bodega', aspecto: { pelo: 'moño', canas: true, gafas: true } },
  gancho: 'El gerente nos ha enseñado este gráfico y pide un aumento. Las ventas se han disparado, dice. Mi cuenta del banco no se ha enterado.',
  explicacion: ['El gráfico no miente en ningún número. Pero alguien ha elegido <b>dónde empieza el eje</b> y <b>desde qué mes se mira</b>. Muévelo tú.'],
  reto: { texto: 'Pon el gráfico de forma que no engañe y contesta a Pilar: ¿cómo van las ventas este año?', pista: 'Las barras se comparan por su altura entera, desde cero. Y un año tiene doce meses.' },
  montar(el, api) {
    const e = api.deslizador(el, { etiqueta: 'El eje empieza en', min: 0, max: 95, paso: 5, valor: 95, cambia: () => pinta() });
    const m = api.deslizador(el, { etiqueta: 'Se mira desde el mes', min: 1, max: 9, paso: 1, valor: 9, cambia: () => pinta() });
    const caja = api.texto(el, '').el, cif = api.cifras(el, [{ id: 'v', etiqueta: 'Diciembre parece', valor: '' }, { id: 'r', etiqueta: 'El cambio real', valor: '' }]);
    const r = () => { const a = Y[m.valor - 1]; return { ve: (99 - e.valor) / (a - e.valor), re: 99 / a - 1, a }; };
    function pinta() {
      const q = r(); caja.replaceChildren(); const g = api.grafico(caja, { x: [m.valor - .6, 12.6], y: [e.valor, 110], ejeX: 'mes', ejeY: 'miles de botellas', alto: 240 });
      Y.forEach((v, i) => i + 1 >= m.valor && g.rect(i + .65, e.valor, i + 1.35, v, { c: 'b' }));
      cif.poner('v', q.ve >= 1 ? `${api.num(q.ve, 1)} veces el primer mes` : `un ${api.pct(1 - q.ve)} más bajo`, Math.abs(q.ve - 1 - q.re) > .02 ? 'mal' : 'bien'); cif.poner('r', (q.re > 0 ? '+' : '') + api.pct(q.re, 1));
    }
    pinta();
    const c = v => () => {
      const q = r();
      if (e.valor > 0) return api.falla(`Con el eje desde ${e.valor}, un cambio del ${api.pct(Math.abs(q.re), 1)} se ve como si ${q.ve >= 1 ? `fuera ${api.num(q.ve, 1)} veces más` : `cayera un ${api.pct(1 - q.ve)}`}. Así no se puede contestar.`);
      if (m.valor > 1) return api.falla(`Empieza en el mes ${m.valor}, con ${q.a} mil botellas${q.a === 96 ? ', el peor del año' : ''}. Falta ver lo que había antes.`);
      if (v !== 'baja') return api.falla(`Enero 108 y diciembre 99: ${api.pct(q.re, 1)}.`);
      api.gana('De 108 a 99 mil: un 8,3 % menos. Los últimos cuatro meses suben un poco, y eran los únicos que enseñaba.');
    };
    api.boton(el, { texto: 'Han subido mucho', pulsa: c('sube') }); api.boton(el, { texto: 'Han bajado algo', pulsa: c('baja') });
  },
  nombre: { es: 'Leer un gráfico con ojo crítico', en: 'truncated axis, cherry-picking', texto: 'Los dos trucos más comunes: cortar el eje para agrandar un cambio pequeño y elegir el trozo de tiempo que conviene.' },
  mas: 'En las barras, el eje debe empezar en cero. En una línea se puede acercar, si se avisa. Otros trucos: dos ejes con escalas distintas para que dos líneas parezcan ir juntas, un acumulado que solo puede subir, o porcentajes sin decir de cuánta gente («¡el 100 %!», de dos).',
  resumen: 'Antes de creer un gráfico, mira dónde empieza el eje y qué fechas faltan.',
  llamadas: [{ texto: 'La gráfica de la competencia parece triplicar a la nuestra, y los números son 51 y 53.', porque: 'El eje está cortado: hay que mirar desde dónde empieza.' }],
  origen: ['BI 3', 'BI 9'],
};
export async function prueba(t) {
  await t.pulsa('Han subido mucho'); await t.espera_falla();
  await t.desliza('El eje empieza en', 0); await t.pulsa('Han bajado algo'); await t.espera_falla();
  await t.desliza('Se mira desde el mes', 1); await t.pulsa('Han bajado algo'); await t.espera_gana();
}
