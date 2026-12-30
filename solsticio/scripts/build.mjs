import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');

async function build() {
  const cssFiles = [
    path.join(srcDir, 'styles', 'tokens.css'),
    path.join(srcDir, 'styles', 'layout.css'),
    path.join(srcDir, 'styles', 'consoles.css'),
  ];
  const cssParts = [];
  for (const file of cssFiles) {
    cssParts.push(await fs.readFile(file, 'utf8'));
  }
  const combinedCss = cssParts.join('\n\n');

  const bundledCssResult = await esbuild.transform(combinedCss, {
    loader: 'css',
    minify: true,
    legalComments: 'none',
  });

  const jsResult = await esbuild.build({
    entryPoints: [path.join(srcDir, 'ui', 'app.js')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    legalComments: 'none',
    write: false,
    charset: 'utf8',
  });

  const jsCode = jsResult.outputFiles[0].text;
  const safeJs = jsCode.replace(/<\/script/gi, '<\\/script');
  const safeCss = bundledCssResult.code.replace(/<\/style/gi, '<\\/style');

  const template = await fs.readFile(path.join(srcDir, 'template.html'), 'utf8');
  const html = template
    .replace('/*__INLINE_CSS__*/', () => safeCss)
    .replace('/*__INLINE_JS__*/', () => safeJs);

  const outPath = path.join(rootDir, 'index.html');
  await fs.writeFile(outPath, html, 'utf8');
  const stats = await fs.stat(outPath);
  const kb = (stats.size / 1024).toFixed(1);
  console.log(`✓ Built self-contained index.html (${kb} KB) -> ${outPath}`);

  // Sanity check: no external script/link refs
  if (/<script[^>]+src\s*=/i.test(html) || /<link[^>]+href\s*=\s*["']https?:/i.test(html)) {
    throw new Error('External script/link detected in built index.html!');
  }
}

build().catch(err => {
  console.error('Build failed:', err);
  process.exit(1);
});
