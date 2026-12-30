// Uso: node probar.mjs archivo.js [otro.js | carpeta]…   Comprueba y juega lecciones en un navegador de verdad, a 360 px.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs'; import { resolve, dirname, join, basename, extname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright'), RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arch = process.argv.slice(2).flatMap(a => { const p = resolve(a); return statSync(p).isDirectory() ? readdirSync(p).filter(f => /^(ml|ia|bi)-.*\.js$/.test(f)).map(f => join(p, f)) : [p]; });
if (!arch.length) { console.log('Dime qué archivo probar.'); process.exit(1); }
const TIPO = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = createServer((q, r) => { try { const f = resolve(RAIZ, '.' + decodeURIComponent(q.url.split('?')[0])); r.writeHead(200, { 'content-type': (TIPO[extname(f)] || 'text/plain') + ';charset=utf-8', 'cache-control': 'no-store' }); r.end(readFileSync(f)); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const FOTOS = join(tmpdir(), 'consultora'); mkdirSync(FOTOS, { recursive: true });
const pal = s => String(s).replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
const COMO_ESCUELA = /\b(en esta lecci[óo]n|ejercicio|aprender[áa]s|muy bien!|enhorabuena|bien hecho)\b/i;
function forma(l, src, f) {
  const e = [], a = [], pide = (c, m) => c || e.push(m), av = (c, m) => c || a.push(m), txt = (o, k) => typeof o?.[k] === 'string' && o[k].trim();
  pide(l.id === basename(f, '.js'), `id «${l.id}» distinto del nombre del archivo`); pide(/^(ml|ia|bi)-[a-z0-9-]+$/.test(l.id || ''), 'id con formato raro');
  for (const k of ['titulo', 'gancho', 'resumen']) pide(txt(l, k), `falta ${k}`);
  pide(l.nivel >= 1 && l.nivel <= 5, 'nivel de 1 a 5'); pide(Array.isArray(l.requisitos), 'requisitos debe ser una lista'); pide(txt(l.persona, 'nombre') && txt(l.persona, 'oficio'), 'falta persona.nombre u oficio');
  pide(Array.isArray(l.explicacion) && l.explicacion.length >= 1 && l.explicacion.length <= 3, 'explicacion: de 1 a 3 trozos'); (l.explicacion || []).forEach((x, i) => av(pal(x) <= 50, `explicacion ${i + 1}: ${pal(x)} palabras (máx. 45)`)); av(pal(l.gancho) <= 45, `gancho: ${pal(l.gancho)} palabras (máx. 40)`);
  pide(txt(l.reto, 'texto') && txt(l.reto, 'pista'), 'falta reto.texto o reto.pista'); pide(txt(l.nombre, 'es') && txt(l.nombre, 'en') && txt(l.nombre, 'texto'), 'falta nombre.es, en o texto'); av(pal(l.resumen) <= 25, 'resumen largo para una carta');
  pide(Array.isArray(l.llamadas) && l.llamadas.length && l.llamadas.every(x => txt(x, 'texto') && txt(x, 'porque')), 'llamadas: al menos una, con texto y porque'); pide(Array.isArray(l.origen) && l.origen.length, 'falta origen');
  pide(!/#[0-9a-f]{6}\b|\brgba?\(|\bstyle\s*=|\.style\b/i.test(src), 'hay colores o estilos escritos a mano'); pide(!/document\.|localStorage|fetch\(|Math\.random/.test(src), 'usa document, localStorage, fetch o Math.random');
  av(!COMO_ESCUELA.test(src), `suena a escuela: «${src.match(COMO_ESCUELA)?.[0]}»`); return [e, a];
}
const nav = await chromium.launch(); let mal = 0;
const una = async f => {
  const pg = await nav.newPage({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }), err = []; pg.on('pageerror', x => err.push('error: ' + x.message)); let e = [], a = [];
  try {
    await pg.goto(`http://127.0.0.1:${srv.address().port}/app/prueba.html`); await pg.waitForFunction('window.listo'); const src = readFileSync(f, 'utf8');
    const l = await pg.evaluate(r => window.abrir(r), '/' + f.slice(RAIZ.length + 1).replaceAll('\\', '/')); [e, a] = forma(l, src, f);
    if (await pg.evaluate('E.gana.length')) e.push('el reto ya está ganado nada más abrir');
    await pg.screenshot({ path: join(FOTOS, l.id + '-0.png'), fullPage: true });
    if (!(await pg.evaluate('!!window.P'))) e.push('falta export async function prueba(t)'); else { try { await pg.evaluate(() => window.jugar()); } catch (x) { e.push('prueba: ' + x.message.split('\n')[0].replace('page.evaluate: ', '')); } }
    if (!(await pg.evaluate('E.gana.length'))) e.push('la prueba no llega a ganar'); if (!(await pg.evaluate('E.falla.length'))) a.push('la prueba no enseña ningún fallo');
    const des = await pg.evaluate('document.documentElement.scrollWidth-innerWidth'); if (des > 0) e.push(`se sale ${des}px por la derecha en un móvil`);
    await pg.screenshot({ path: join(FOTOS, l.id + '.png'), fullPage: true });
  } catch (x) { e.push(x.message.split('\n')[0]); }
  e.push(...err); if (e.length) mal++; console.log(`${e.length ? '✗' : '✓'} ${basename(f)}${e.map(x => '\n    ✗ ' + x).join('')}${a.map(x => '\n    aviso: ' + x).join('')}`); await pg.close();
};
const cola = [...arch]; await Promise.all(Array.from({ length: Math.min(6, arch.length) }, async () => { while (cola.length) await una(cola.shift()); }));
await nav.close(); srv.close(); console.log(`${arch.length - mal} de ${arch.length} en verde`); process.exit(mal ? 1 : 0);
