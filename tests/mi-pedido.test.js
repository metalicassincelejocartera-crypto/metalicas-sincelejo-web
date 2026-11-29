'use strict';
// «Mi pedido» (Julio, 29/11/2026): el comprador ve «pedido» y «¡Lo quiero!», no «cotización». Cotizar suena a mirar precios; pedido, a cerrar el negocio.
// Esta prueba cuida los textos que VE el comprador. Los nombres internos (data-abrir-cotizacion, ms_cotizacion, whatsapp_cotizacion en GA) se conservan
// para no perder los pedidos guardados en los navegadores ni el historial de Analytics. Los textos de SEO (title/description) no se tocan.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const leer = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(leer('public/assets/comun.js'), ctx);
const MS = ctx.window.MS;

const PROHIBIDAS = ['Mi cotización', 'Ver mi cotización', 'Agregar a cotización', 'Agregado a tu cotización', 'Tu cotización está vacía', 'Vaciar cotización', 'Envía tu cotización', 'Agrégalos a tu cotización', 'Hola, quiero cotizar:'];
const FUENTES = ['public/index.html', 'public/assets/comun.js', 'public/assets/app.js', 'build.js'];

test('ningún texto visible del comprador dice «cotización» (ni «Agregar a cotización», ni «Mi cotización»)', () => {
  for (const f of FUENTES) for (const frase of PROHIBIDAS) assert.ok(!leer(f).includes(frase), f + ' todavía dice «' + frase + '»');
});

test('la tarjeta de producto dice «Agregar a mi pedido» (y «Agregar» en celular)', () => {
  const h = MS.tarjeta({ slug: 'x', nombre: 'Nevera', url: '/producto/x/', imgs: [], contado: 1000000, marca: '', sub: 'Neveras' });
  assert.match(h, /<span class="lg">Agregar a mi pedido<\/span><span class="ct">Agregar<\/span>/);
});

test('el encabezado y el panel se llaman «Mi pedido», con «Vaciar pedido» y el botón de cierre «¡Lo quiero!»', () => {
  const h = leer('public/index.html');
  assert.match(h, /<span class="txt">Mi pedido<\/span>/); assert.match(h, /aria-label="Ver mi pedido"/);
  assert.match(h, /<aside class="panel" data-panel aria-label="Mi pedido"/); assert.match(h, /<h2>Mi pedido<\/h2>/);
  assert.match(h, /Vaciar pedido/); assert.match(h, /¡Lo quiero! Enviar mi pedido por WhatsApp/);
});

test('app.js: la ficha, el aviso y el pedido vacío hablan de «pedido» y empujan a cerrarlo', () => {
  const a = leer('public/assets/app.js');
  assert.match(a, /Agregar a mi pedido<\/button>/); assert.match(a, /Agregado a tu pedido/);
  assert.match(a, /Tu pedido está vacío\. Toca «Agregar a mi pedido» en lo que te guste y envíalo a un asesor por WhatsApp\./);
});

test('«Así compras» (build.js): arma tu pedido → el mensaje «¡Lo quiero!» → envíalo y un asesor confirma disponibilidad, entrega y cuota', () => {
  const b = leer('build.js');
  assert.match(b, /<h3>Arma tu pedido<\/h3>/); assert.match(b, /Hola, ¡lo quiero!<br>Este es mi pedido:/);
  assert.match(b, /<h3>Envía tu pedido por WhatsApp<\/h3><p>Un asesor confirma disponibilidad, entrega y la cuota que te sirve\.<\/p>/);
});

test('los textos de SEO conservan «Cotiza» (es lo que la gente busca en Google): solo cambió lo que ve quien ya está en la web', () => {
  assert.match(leer('public/index.html'), /<meta name="description" content="[^"]*Cotiza por WhatsApp/);
});
