/* Qué se llama «oferta» y qué dice la cinta de entregas (22/12/2026). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const lee = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(lee('public/assets/comun.js'), ctx);
const M = ctx.window.MS;
const prod = (contado, promo) => ({ nombre: 'Nevera', slug: 'nevera', url: '/producto/nevera/', marca: 'X', sub: 'Neveras', imgs: [], contado, promo });

test('es oferta desde el 5 % exacto, sin redondear a favor', () => {
  assert.equal(M.enOferta(prod(1000000, 950000)), true);
  assert.equal(M.enOferta(prod(1000000, 950001)), false);
  assert.equal(M.enOferta(prod(1260000, 1200000)), false);   // 4,8 %: antes salía como -5%
  for (const promo of [null, undefined, 0, -5, 1000000, 1200000]) assert.equal(M.enOferta(prod(1000000, promo)), false, String(promo));
});

test('una rebaja pequeña pierde el sello, pero se cobra y se muestra igual', () => {
  const p = prod(3260000, 3160000), h = M.tarjeta(p);
  assert.equal(M.precioVigente(p), 3160000);
  assert.match(h, /<s>\$ 3\.260\.000<\/s>/);
  assert.match(h, /<b>\$ 3\.160\.000<\/b>/);
  assert.ok(!/class="dto"/.test(h));
  assert.match(M.mensajeProducto(p, ''), /Contado: \$ 3\.160\.000/);
  assert.match(M.tarjeta(prod(860000, 630000)), /class="dto">-27%</);
});

test('«Mayor descuento» sigue poniendo la rebaja pequeña antes que ninguna', () => {
  const r = [prod(1000000, null), prod(1000000, 970000), prod(1000000, 800000)].sort(M.ORDENES.descuento).map(p => p.promo);
  assert.deepEqual(r, [800000, 970000, null]);
});

test('las fichas y los feeds usan el precio rebajado aunque no sea oferta', () => {
  const build = lee('build.js');
  assert.match(build, /rebajado\(p\) \? `<g:sale_price>/);
  assert.match(build, /COP`, rebajado\(p\) \?/);
  assert.match(build, /rebajado\(p\) \? `<s>/);
  assert.match(lee('public/assets/app.js'), /M\.rebajado\(p\) \? '<s>'/);
});

test('la cinta de entregas no promete que sean recientes', () => {
  const build = lee('build.js');
  assert.match(build, /<\/span>Ya entregamos en<\/div>/);
  assert.ok(!/Entregado hace poco/.test(build));
});
