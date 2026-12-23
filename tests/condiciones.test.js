// Página de términos y condiciones: se construye completa, está enlazada en el pie, en el sitemap y con enlace corto.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('términos y condiciones: secciones, índice y fichas', () => {
  const h = leer('public/terminos-y-condiciones/index.html');
  const ids = [...h.matchAll(/<h2 id="([a-z]+)">\d+\./g)].map(m => m[1]);
  const indice = [...h.matchAll(/<li><a href="#([a-z]+)">/g)].map(m => m[1]);
  assert.deepStrictEqual(ids, indice);
  for (const s of ['credito', 'entregas', 'retracto', 'garantia', 'reclamos']) assert.ok(ids.includes(s), s);
  const definidas = new Set([...leer('build.js').matchAll(/\b([A-Z][A-Z_]+):/g)].map(m => m[1]));
  for (const [, f] of h.matchAll(/\{\{([A-Z_]+)\}\}/g)) assert.ok(definidas.has(f), 'ficha sin definir: ' + f);
});

test('términos y condiciones: enlazada en el pie, el sitemap y /terminos', () => {
  assert.match(leer('public/index.html'), /<a href="\/terminos-y-condiciones\/">Términos y condiciones<\/a>/);
  const b = leer('build.js');
  assert.match(b, /\['\/terminos-y-condiciones\/', '0\.2'\]/);
  assert.match(b, /redir\.set\('\/terminos', '\/terminos-y-condiciones\/'\)/);
});
