/* Asesor virtual (Julio, 22/12/2026): personaje animado, no una persona real. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const lee = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(lee('public/assets/portada.js'), ctx);
const P = ctx.window.PORTADA;

test('asesorHtml: decorativo, bien formado y con el adorno de cada temporada', () => {
  const vistos = new Set();
  for (const tema of Array.from(P.TEMAS)) {
    const h = P.asesorHtml(tema);
    assert.match(h, /^<svg class="asesor as-[a-z]+"[^>]*aria-hidden="true"/, tema);
    assert.ok(!/undefined|NaN/.test(h), tema);
    assert.equal((h.match(/<g[ >]/g) || []).length, (h.match(/<\/g>/g) || []).length, tema + ': grupos sin cerrar');
    assert.equal(/lv-adorno/.test(h), tema !== 'normal', tema);
    vistos.add(h);
  }
  assert.equal(vistos.size, P.TEMAS.length);
  for (const raro of ['no-existe', 'constructor', undefined]) assert.equal(P.asesorHtml(raro), P.asesorHtml('normal'));
});

test('se presenta como virtual: sin foto, sin nombre de persona y sin punto de «en línea»', () => {
  const app = lee('public/assets/app.js'), css = lee('public/assets/styles.css');
  assert.match(lee('public/assets/config.js'), /asesor: \{ nombre: 'Tu asesor virtual' \}/);
  assert.match(lee('public/index.html'), /soy el asesor virtual/);
  assert.ok(!/guia-online|A\.foto|var AVATAR/.test(app + css));
});

test('las animaciones del asesor solo corren si la persona no pidió reducir el movimiento', () => {
  const css = lee('public/assets/styles.css'), i = css.indexOf('Asesor virtual (22/12/2026)');
  const bloque = css.slice(i, css.indexOf('@keyframes as-llega')), m = bloque.indexOf('@media (prefers-reduced-motion:no-preference)');
  assert.ok(i > 0 && m > 0);
  assert.ok(!/animation:/.test(bloque.slice(0, m)));
});
