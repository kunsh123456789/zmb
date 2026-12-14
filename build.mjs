// Bundles src/ into a single self-contained index.html (JS, CSS and fonts inlined).
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const watch = process.argv.includes('--watch');

async function build() {
  const js = await esbuild.build({
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2020',
    write: false,
    legalComments: 'none',
  });
  const css = await esbuild.build({
    entryPoints: ['src/style.css'],
    bundle: true,
    minify: true,
    write: false,
    loader: { '.woff2': 'dataurl' },
  });
  const jsText = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const cssText = css.outputFiles[0].text;
  const html = readFileSync('src/index.html', 'utf8')
    .replace('/*__CSS__*/', () => cssText)
    .replace('/*__JS__*/', () => jsText);
  writeFileSync('index.html', html);
  console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
}

await build();
if (watch) {
  const { watch: fsWatch } = await import('node:fs');
  fsWatch('src', { recursive: true }, () => build().catch((e) => console.error(e.message)));
}
