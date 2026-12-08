/**
 * Minificacao dos assets estaticos do frontend.
 *
 *   npm run build:front      (ou: node tools/minify.mjs)
 *
 * Gera css/*.min.css e js/*.min.js, que ja ficam versionados: o site continua
 * 100% estatico e abre sem build. Rode este script apenas depois de editar
 * css/ ou js/.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import CleanCSS from 'clean-css';
import { minify } from 'terser';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = ['css/tokens.css', 'css/main.css'];
const JS = ['js/icons.js', 'js/map.js', 'js/app.js'];
const banner = '/* AlquilaProp — gerado por tools/minify.mjs a partir de ';
const kb = (n) => (n / 1024).toFixed(1) + ' kB';

let before = 0;
let after = 0;

async function buildCss(rel) {
  const file = path.join(ROOT, rel);
  const src = await fs.readFile(file, 'utf8');
  const res = new CleanCSS({ level: 2 }).minify(src);
  if (res.errors.length) throw new Error(rel + ': ' + res.errors.join('; '));
  const out = banner + path.basename(rel) + ' */\n' + res.styles;
  await fs.writeFile(path.join(ROOT, rel.replace(/\.css$/, '.min.css')), out, 'utf8');
  before += Buffer.byteLength(src);
  after += Buffer.byteLength(out);
  console.log(`  ${rel} ${kb(Buffer.byteLength(src))} -> ${kb(Buffer.byteLength(out))}`);
}

async function buildJs(rel) {
  const file = path.join(ROOT, rel);
  const src = await fs.readFile(file, 'utf8');
  const res = await minify(src, {
    compress: { passes: 2 },
    mangle: true,
    format: { comments: false, preamble: banner + path.basename(rel) + ' */' }
  });
  if (!res.code) throw new Error(rel + ': minify vazio');
  await fs.writeFile(path.join(ROOT, rel.replace(/\.js$/, '.min.js')), res.code, 'utf8');
  before += Buffer.byteLength(src);
  after += Buffer.byteLength(res.code);
  console.log(`  ${rel} ${kb(Buffer.byteLength(src))} -> ${kb(Buffer.byteLength(res.code))}`);
}

for (const rel of CSS) await buildCss(rel);
for (const rel of JS) await buildJs(rel);
console.log(`\nTotal: ${kb(before)} -> ${kb(after)}`);
