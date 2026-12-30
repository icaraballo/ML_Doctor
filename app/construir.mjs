// Uso: node construir.mjs [salida.html]   Junta motor, lecciones y clientes en un solo HTML. Antes, una vez: npm install.
import { build } from 'esbuild'; import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, '..'), PR = process.argv.includes('--pruebas'), sal = process.argv.slice(2).find(a => !a.startsWith('--')) || join(RAIZ, 'index.html');
const fuera = new Set(existsSync(join(AQUI, 'fuera.json')) ? JSON.parse(readFileSync(join(AQUI, 'fuera.json'))) : []);
const de = (d, re) => existsSync(join(RAIZ, d)) ? readdirSync(join(RAIZ, d)).filter(f => re.test(f) && !fuera.has(f.replace('.js', ''))).map(f => `../${d}/${f}`) : [];
const lec = ['temario-ml', 'temario-ia', 'temario-bi'].flatMap(d => de(d, /^(ml|ia|bi)-.*\.js$/)), cli = de('clientes', /^cli-.*\.js$/);
const imp = (l, p) => l.map((f, i) => `import ${p}${i} from ${JSON.stringify(f)};`).join('\n'), nom = (l, p) => '[' + l.map((_, i) => p + i).join() + ']';
// Solo para partida.mjs: deja a mano la función prueba() de cada lección.
const conPruebas = lec.map((f, i) => `import {prueba as p${i}} from ${JSON.stringify(f)};`).join('\n') + `\nimport {crearPrueba} from './api.js';\nglobalThis.__pr={crearPrueba,p:{${lec.map((f, i) => `[l${i}.id]:p${i}`).join()}}};`;
const r = await build({ stdin: { contents: `${imp(lec, 'l')}\n${imp(cli, 'c')}\nimport {arranca} from './juego.js';\n${PR ? conPruebas : ''}\narranca(${nom(lec, 'l')},${nom(cli, 'c')});`, resolveDir: AQUI }, bundle: true, write: false, format: 'iife', charset: 'utf8', treeShaking: true, target: 'es2022' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), css = readFileSync(join(AQUI, 'estilo.css'), 'utf8') + readFileSync(join(AQUI, 'juego.css'), 'utf8');
writeFileSync(sal, `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>La consultora</title>
<meta name="claude:search" content="Juego en español para aprender machine learning, inteligencia artificial y Power BI llevando una consultora. Una calle ilustrada llena de negocios que van mal: la gente te para con líos pequeños, ganas herramientas y con ellas levantas cada negocio. Hay dinero, reputación, un periódico y llamadas de repaso. También: simulador, juego de gestión, curso interactivo.">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lilita+One&family=Rubik:wght@400;500;600;700&display=swap">
<style>${css}</style></head><body><div id="app"><p style="padding:20px">Abriendo la consultora…</p></div><noscript>La consultora necesita JavaScript.</noscript>
<script>${js}</script></body></html>`);
console.log(`${lec.length} chapuzas y ${cli.length} clientes → ${sal} (${(readFileSync(sal).length / 1024).toFixed(0)} KB)`);
