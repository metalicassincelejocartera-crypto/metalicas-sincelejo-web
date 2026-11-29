'use strict';
// Las páginas nuevas deben pedir SIEMPRE los archivos nuevos: /assets/*.css|js llevan ?v=<huella del contenido>.
// (Antes la misma dirección se guardaba 1 h en el navegador: página nueva + estilos viejos = lienzo en blanco de 300×150 y logo sin movimiento.)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { versionarAssets, huellaAssets } = require('../scripts/versionar-assets.js');

test('versionarAssets añade ?v= a los css y js propios, entre comillas dobles o simples', () => {
  const h = '<link rel="stylesheet" href="/assets/styles.css"><script src="/assets/app.js" defer></script><script src=\'/assets/portada.js\'></script>';
  assert.equal(versionarAssets(h, 'abc123'), '<link rel="stylesheet" href="/assets/styles.css?v=abc123"><script src="/assets/app.js?v=abc123" defer></script><script src=\'/assets/portada.js?v=abc123\'></script>');
});

test('versionarAssets no toca imágenes, enlaces externos ni lo ya versionado', () => {
  const h = '<img src="/img/logo.png"><script src="https://www.googletagmanager.com/gtag/js?id=G-1"></script><script src="/assets/app.js?v=ya"></script><a href="/assets/">x</a>';
  assert.equal(versionarAssets(h, 'abc123'), h);
});

test('huellaAssets cambia cuando cambia el contenido de un archivo y es estable si no cambia', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ass-'));
  fs.writeFileSync(path.join(d, 'a.js'), 'uno'); fs.writeFileSync(path.join(d, 'b.css'), 'dos'); fs.writeFileSync(path.join(d, 'logo.png'), 'x');
  const h1 = huellaAssets(d), h2 = huellaAssets(d);
  assert.equal(h1, h2); assert.match(h1, /^[0-9a-f]{10}$/);
  fs.writeFileSync(path.join(d, 'a.js'), 'uno!'); assert.notEqual(huellaAssets(d), h1);
  fs.writeFileSync(path.join(d, 'a.js'), 'uno'); fs.writeFileSync(path.join(d, 'logo.png'), 'otro'); assert.equal(huellaAssets(d), h1, 'las imágenes no cuentan');
});
