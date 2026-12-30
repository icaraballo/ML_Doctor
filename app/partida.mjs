// Juega la partida entera como un jugador, en móvil y en ordenador. Uso: node partida.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const T0 = Date.now(), HTML = join(mkdtempSync(join(tmpdir(), 'consultora-')), 'partida.html');
console.log(execFileSync(process.execPath, [join(AQUI, 'construir.mjs'), HTML, '--pruebas']).toString().trim());
const nav = await chromium.launch();
const fallos = new Set();

const PARTES = 3; // cada partida juega un tercio de las chapuzas
async function juega(n, w, h, parte) {
  const cx = await nav.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const p = await cx.newPage();
  let donde = '';
  const mal = x => { if (!fallos.has(x)) { fallos.add(x); console.log('  ✗', n, x); } };
  const pausa = () => p.waitForTimeout(25);
  p.on('pageerror', e => mal(`${donde}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) mal(`${donde}: ${m.text()}`); });
  await p.route(/googleapis|gstatic/, r => r.abort());
  const ancho = async x => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) mal(`${x}: se sale ${o}px`); };
  await p.goto(pathToFileURL(HTML).href);
  await p.click('[data-cierra]');
  const cta = { chapuzas: 0, encargos: 0, perdidos: 0, llamadas: 0, dias: 0 };
  const visto = new Set();
  let acabada = false;

  const estado = () => p.evaluate(() => {
    const J = __juego, G = J.G, hecho = c => (G.cli[c.id]?.e || 0) > 0;
    const abierta = n => { for (let k = 1; k < n; k++) { const l = J.C.filter(x => x.nivel === k); if (l.filter(hecho).length < Math.min(3, l.length)) return false; } return true; };
    const listo = J.C.find(c => !hecho(c) && abierta(c.nivel) && (c.lecciones || []).every(l => !J.LM[l] || G.her[l]));
    return { h: location.hash.slice(1), listo: listo?.id, gente: G.gente[0], her: Object.keys(G.her).length, cli: J.C.filter(hecho).length, L: J.L.length, C: J.C.length, dia: G.dia };
  });

  async function chapuza(id) {
    while (await p.$('#sig')) await p.click('#sig');
    await ancho(id);
    if (await p.evaluate(id => __juego.L.findIndex(l => l.id === id), id) % PARTES !== parte) { // esta la juega otra partida en paralelo
      await p.evaluate(id => { const J = __juego; J.G.her[id] = { d: J.G.dia, r: J.G.dia + 1, k: 0 }; J.G.volver = null; J.salva(); location.hash = 'calle'; }, id);
      return pausa();
    }
    const r = await p.evaluate(async id => {
      const tope = new Promise((_, f) => setTimeout(() => f(new Error('tarda más de 25 s')), 25000));
      try { await Promise.race([__pr.p[id](__pr.crearPrueba(document.querySelector('#exp'), __ev)), tope]); return __ev.gana.length ? '' : 'no gana'; } catch (e) { return e.message; }
    }, id);
    await ancho(id + ' jugada');
    if (r) {
      mal(`${id}: ${r}`);
      await p.evaluate(id => { const J = __juego; J.G.her[id] = { d: J.G.dia, r: J.G.dia + 1, k: 0 }; J.G.volver = null; J.salva(); location.hash = 'calle'; }, id);
      return pausa();
    }
    await p.click('#rec'); await pausa();
    const des = await p.evaluate(() => { const d = document.querySelector('dialog'); return d.scrollWidth - d.clientWidth; });
    if (des > 1) mal(`carta ${id}: se sale ${des}px`);
    await p.click('dialog [data-cierra]'); cta.chapuzas++;
    await pausa();
  }

  const marcha = async id => { await p.click('#marcha'); await p.waitForSelector('#hoja:not([hidden])', { timeout: 30000 }); await ancho(id + ' resultado'); };

  async function encargo(id) {
    if (await p.$('#falta')) { await p.click('#falta'); return pausa(); }
    if (await p.$('#coge')) { await p.click('#coge'); await pausa(); }
    for (const b of await p.$$('.prueba button')) await b.click();
    await ancho(id + ' investigado');
    const pierde = !visto.has(id) && cta.perdidos < 2; visto.add(id);
    await marcha(id);
    if (await p.$('#sale') && !pierde) { mal(`${id}: lo que trae puesto el cliente ya gana`); }
    if (pierde) {
      while (await p.$('#otra')) { await p.click('#otra'); await pausa(); await marcha(id); }
      cta.perdidos++;
    } else if (await p.$('#otra')) {
      await p.click('#otra'); await pausa();
      const sol = await p.evaluate(id => __juego.CM[id].solucion(__juego.abiertos[id].D), id);
      for (let pasada = 0; pasada < 3; pasada++) for (const k in sol) {
        const i = await p.evaluate(([id, k, v]) => __juego.CM[id].decisiones.find(d => d.id === k)?.opciones.findIndex(o => o.v === v), [id, k, sol[k]]);
        const b = await p.$(`[data-d="${k}"] [data-i="${i}"]`);
        if (b && await b.getAttribute('aria-pressed') !== 'true') await b.click();
      }
      await marcha(id);
      const e = await p.evaluate(id => __juego.G.cli[id]?.e || 0, id);
      if (e > 0) cta.encargos++; else { mal(`${id}: la solución no gana`); await p.evaluate(id => { __juego.G.cli[id].e = 1; location.hash = 'calle'; }, id); return pausa(); }
    }
    await p.click('#sale'); await pausa();
  }

  for (let vuelta = 0; vuelta < 900; vuelta++) {
    const e = await estado();
    donde = e.h || 'calle'; cta.dias = e.dia;
    await ancho(donde);
    if (e.h === 'periodico') { await p.click('#ya'); await pausa(); continue; }
    if (e.h === 'llamada') { await p.click('.abanico button'); await pausa(); await ancho('llamada'); await p.click('#cu'); cta.llamadas++; await pausa(); continue; }
    if (/^(ml|ia|bi)-/.test(e.h)) { await chapuza(e.h); continue; }
    if (/^cli-/.test(e.h)) { await encargo(e.h); continue; }
    if (e.cli === e.C && e.her === e.L) { acabada = true; break; }
    if (e.listo) { await p.evaluate(id => { location.hash = id; }, e.listo); await pausa(); continue; }
    if (e.gente) { await p.click('.filas a'); await pausa(); continue; }
    mal(`atascado: nadie en la calle ni encargos que coger (${e.her}/${e.L}, ${e.cli}/${e.C})`); break;
  }
  if (!acabada) mal('la partida no llega al final');
  const nHer = await p.evaluate(() => Object.keys(__juego.G.her).length);
  for (const v of ['maletin', 'oficina']) { await p.evaluate(v => { location.hash = v; }, v); await p.waitForTimeout(80); await ancho(v); }
  for (let i = 0; i < 4; i++) { const b = await p.$('#mej:not([disabled])'); if (b) await b.click(); }
  await p.reload(); await p.waitForTimeout(300);
  if (await p.evaluate(() => Object.keys(__juego.G.her).length) !== nHer) mal('no guarda la partida');
  const fin = await p.evaluate(() => ({ caja: __juego.G.caja, oficina: __juego.G.ofi, estrellas: Object.values(__juego.G.cli).reduce((s, x) => s + (x.e || 0), 0) }));
  console.log(n, JSON.stringify({ ...cta, ...fin }));
}

await Promise.all([0, 1, 2].flatMap(k => [juega('móvil', 360, 740, k), juega('ordenador', 1280, 820, k)]));
await nav.close();
console.log(fallos.size ? `${fallos.size} fallos` : 'SIN FALLOS', `${((Date.now() - T0) / 1000).toFixed(0)} s`);
process.exit(fallos.size ? 1 : 0);
