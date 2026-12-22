/* El texto blanco sobre el verde de WhatsApp debe cumplir 4,5:1 (WCAG AA), también en la línea pequeña de la portada. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const css = fs.readFileSync(path.join(__dirname, '../public/assets/styles.css'), 'utf8');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const luz = c => {
  const [r, g, b] = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrasteBlanco = (fondo, opacidad = 1) => {
  const texto = fondo.map(v => 255 * opacidad + v * (1 - opacidad));
  return (luz(texto) + 0.05) / (luz(fondo) + 0.05);
};
const token = n => rgb(css.match(new RegExp(`${n}:(#[0-9A-Fa-f]{6})`))[1]);

test('texto blanco legible sobre --wa y --wa-700', () => {
  for (const n of ['--wa', '--wa-700']) assert.ok(contrasteBlanco(token(n)) >= 4.5, `${n}: ${contrasteBlanco(token(n)).toFixed(2)}:1`);
});

test('la línea pequeña del botón de portada también cumple', () => {
  const op = Number(css.match(/\[data-wa-portada\] small\{[^}]*opacity:([\d.]+)/)[1]);
  assert.ok(contrasteBlanco(token('--wa'), op) >= 4.5, `${contrasteBlanco(token('--wa'), op).toFixed(2)}:1`);
});
