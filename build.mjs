// Puts everything into one index.html. No dependencies.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
const here = (p) => new URL(p, import.meta.url);
const js = ['steps', 'blocks', 'cloth', 'view', 'app'].map((f) => read(here(`src/${f}.js`), 'utf8')
  .replace(/^import .*;\n/gm, '').replace(/^export /gm, '')).join('\n');
const css = read(here('src/style.css'), 'utf8').replace(/url\((font\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${read(here(f)).toString('base64')})`);
const html = read(here('src/index.html'), 'utf8').replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => `(() => {\n'use strict';\n${js}\n})();`);
write(here('index.html'), html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
