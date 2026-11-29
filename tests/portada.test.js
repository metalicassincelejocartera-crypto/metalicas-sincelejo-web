'use strict';
// Pruebas de public/assets/portada.js (se carga por vm, igual que build.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/assets/comun.js'), 'utf8'), ctx);
let P;
try { vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/assets/portada.js'), 'utf8'), ctx); P = ctx.window.PORTADA; } catch (e) { P = null; }

const f = s => new Date(s);
const plano = x => JSON.parse(JSON.stringify(x)); // objetos creados dentro de vm son de otro "mundo": se comparan como copias planas
const id = (ahora, lista) => P.campanaVigente(f(ahora), lista).id;

test('existe window.PORTADA con su API', () => {
  assert.ok(P, 'portada.js debe definir window.PORTADA');
  assert.equal(P.UMBRAL_OFERTA, 10);
  assert.deepEqual(plano(P.TEMAS), ['normal', 'black', 'navidad', 'madre', 'padre', 'amistad', 'prima']);
});

test('campanasPorDefecto(2026): fechas exactas de Madre, Padre, Amistad y Black', () => {
  const m = Object.fromEntries(P.campanasPorDefecto(2026).map(c => [c.id, c]));
  assert.equal(m.madre.fin.toISOString(), f('2026-05-10T23:59:59-05:00').toISOString());
  assert.equal(m.padre.fin.toISOString(), f('2026-06-21T23:59:59-05:00').toISOString());
  assert.equal(m.amistad.fin.toISOString(), f('2026-09-19T23:59:59-05:00').toISOString());
  assert.equal(m.black.inicio.toISOString(), f('2026-11-20T00:00:00-05:00').toISOString());
  assert.equal(m.black.fin.toISOString(), f('2026-11-30T23:59:59-05:00').toISOString());
});

test('campañas por defecto no traen % ni contador', () => {
  for (const c of P.campanasPorDefecto(2026)) {
    assert.equal(c.hastaPct, null, c.id);
    assert.equal(c.contador, false, c.id);
  }
});

test('campanaVigente por calendario (hora de Bogotá)', () => {
  assert.equal(id('2026-11-28T12:00:00-05:00'), 'black');
  assert.equal(id('2026-11-30T23:59:59-05:00'), 'black');
  assert.equal(id('2026-12-01T00:00:00-05:00'), 'navidad');
  assert.equal(id('2026-12-18T10:00:00-05:00'), 'prima-diciembre');
  assert.equal(id('2026-06-18T10:00:00-05:00'), 'padre');
  assert.equal(id('2026-06-28T10:00:00-05:00'), 'prima-junio');
  assert.equal(id('2026-08-10T10:00:00-05:00'), 'normal');
});

test('campanaVigente: instante en UTC se interpreta en hora de Bogotá', () => {
  assert.equal(id('2026-12-25T04:00:00Z'), 'prima-diciembre'); // 24 dic 23:00 en Bogotá
});

test('campanaVigente con lista del panel', () => {
  const base = { nombre: 'X', tema: 'black', titular: 't', subtitulo: 's', textoCinta: 'c', hastaPct: 30, contador: true, departamento: null, modo: 'auto', prioridad: 1 };
  const panel = { ...base, id: 'panel', inicio: f('2026-11-01T00:00:00-05:00'), fin: f('2026-11-29T23:59:59-05:00') };
  assert.equal(id('2026-11-28T12:00:00-05:00', [panel]), 'panel', 'la del panel gana a la de por defecto');
  const forzada = { ...base, id: 'forz', modo: 'forzar', inicio: f('2020-01-01T00:00:00-05:00'), fin: f('2020-01-02T00:00:00-05:00'), prioridad: 1 };
  assert.equal(id('2026-08-10T10:00:00-05:00', [forzada]), 'forz', 'forzar vale fuera de fechas');
  const apagada = { ...panel, id: 'off', modo: 'apagar' };
  assert.equal(id('2026-11-28T12:00:00-05:00', [apagada]), 'black', 'apagar se ignora');
  const forzada2 = { ...forzada, id: 'forz2', prioridad: 5 };
  assert.equal(id('2026-08-10T10:00:00-05:00', [forzada, forzada2]), 'forz2', 'entre forzar gana mayor prioridad');
});

const prod = (idp, dept, contado, promo, imgs, extra) => Object.assign({ id: idp, slug: idp, dept, contado, promo: promo || null, imgs: imgs === false ? [] : ['/img/p/' + idp + '.jpg'], credito: contado * 1.5, meses: 15 }, extra || {});

test('candidatosPortada: nivel 1 = oferta >= 10% con foto', () => {
  const A = prod('A', 'Lavadoras', 1000, 850), B = prod('B', 'Lavadoras', 1000, 910), C = prod('C', 'Neveras', 1000, null), D = prod('D', 'Estufas', 1000, 700, false);
  assert.deepEqual(P.candidatosPortada([A, B, C, D]).map(p => p.id), ['A']);
});

test('candidatosPortada: sin ofertas usa destacados; sin nada usa todo con foto; vacío -> []', () => {
  const B = prod('B', 'Lavadoras', 1000, 910), C = prod('C', 'Neveras', 1000, null, undefined, { destacado: true }), A = prod('A', 'Lavadoras', 1000, null);
  assert.deepEqual(P.candidatosPortada([A, B, C]).map(p => p.id), ['C']);
  assert.deepEqual(P.candidatosPortada([A, B]).map(p => p.id), ['A', 'B']);
  assert.deepEqual(P.candidatosPortada([]), []);
});

test('elegirProducto: cambia de departamento respecto a la visita anterior', () => {
  const L1 = prod('a', 'Lavadoras', 1000, 800), L2 = prod('b', 'Lavadoras', 1000, 800), E1 = prod('c', 'Estufas', 1000, 800), E2 = prod('d', 'Estufas', 1000, 800);
  for (const azar of [() => 0, () => 0.99]) {
    const p = P.elegirProducto([L1, L2, E1, E2], { dept: 'Lavadoras', id: 'a' }, azar);
    assert.equal(p.dept, 'Estufas');
  }
});

test('elegirProducto: un solo departamento evita repetir el mismo producto', () => {
  const L1 = prod('a', 'Lavadoras', 1000, 800), L2 = prod('b', 'Lavadoras', 1000, 800), L3 = prod('c', 'Lavadoras', 1000, 800);
  for (const azar of [() => 0, () => 0.5, () => 0.99]) {
    assert.notEqual(P.elegirProducto([L1, L2, L3], { dept: 'Lavadoras', id: 'a' }, azar).id, 'a');
  }
});

test('elegirProducto: un solo producto, catálogo vacío y sin historial', () => {
  const L1 = prod('a', 'Lavadoras', 1000, 800);
  assert.equal(P.elegirProducto([L1], { dept: 'Lavadoras', id: 'a' }, () => 0).id, 'a');
  assert.equal(P.elegirProducto([], null, () => 0), null);
  assert.equal(P.elegirProducto([L1], null, () => 0).id, 'a');
});

test('cuentaRegresiva', () => {
  const ahora = f('2026-11-28T12:00:00-05:00');
  const fin = new Date(ahora.getTime() + (((2 * 24 + 3) * 60 + 4) * 60 + 5) * 1000);
  assert.deepEqual(plano(P.cuentaRegresiva(fin, ahora)), { dias: 2, horas: 3, min: 4, seg: 5 });
  assert.equal(P.cuentaRegresiva(new Date(ahora.getTime() - 1000), ahora), null);
  assert.equal(P.cuentaRegresiva(null, ahora), null);
});

test('titularHtml: normal conserva el subrayado rojo; las campañas van sin subrayado y escapadas', () => {
  const normal = P.campanaVigente(f('2026-08-10T10:00:00-05:00'));
  assert.match(P.titularHtml(normal), /<span class="linea-roja">págalo en cuotas\.<\/span>/);
  const black = P.campanaVigente(f('2026-11-28T12:00:00-05:00'));
  assert.equal(P.titularHtml(black), 'Black Days en Almacén Metálicas Sincelejo');
  assert.equal(P.titularHtml({ id: 'x', titular: '<b>"hola" & más</b>' }), '&lt;b&gt;&quot;hola&quot; &amp; más&lt;/b&gt;');
});

test('campaña normal conserva el subtítulo original del sitio', () => {
  assert.equal(P.campanaVigente(f('2026-08-10T10:00:00-05:00')).subtitulo, 'Electrodomésticos y muebles con crédito directo del almacén y domicilio en Sucre y Córdoba.');
});

test('textoCinta no repite el nombre de la campaña (ya va en la etiqueta)', () => {
  for (const c of P.campanasPorDefecto(2026).concat([P.campanaVigente(f('2026-08-10T10:00:00-05:00'))])) {
    assert.ok(!c.textoCinta.toLowerCase().startsWith(c.nombre.toLowerCase()), c.id + ': ' + c.textoCinta);
  }
});

test('la marca siempre va completa («Almacén Metálicas Sincelejo»): «Metálicas» solo se confunde con artículos metálicos', () => {
  for (const c of P.campanasPorDefecto(2026).concat([P.campanaVigente(f('2026-08-10T10:00:00-05:00'))])) {
    for (const t of [c.titular, c.subtitulo, c.textoCinta, c.nombre]) {
      if (/Metálicas/.test(t)) assert.match(t, /Almacén Metálicas Sincelejo/, c.id + ': ' + t);
    }
  }
});

test('el subtítulo de toda campaña aclara qué se vende (electrodomésticos y muebles)', () => {
  for (const c of P.campanasPorDefecto(2026)) assert.match(c.subtitulo, /^Electrodomésticos y muebles/, c.id);
});

test('estiloLogo: cada temporada tiene su propio estilo de luz y chispas (el logo cambia con la temporada, no solo en Black Days)', () => {
  assert.ok(Array.isArray(plano(P.FORMAS)) && P.FORMAS.length >= 5);
  const formas = new Set();
  for (const tema of plano(P.TEMAS)) {
    const e = plano(P.estiloLogo(tema));
    assert.equal(e.cintas.length, 2, tema);
    assert.ok(e.chispas.length >= 2, tema);
    for (const c of e.cintas.concat(e.chispas)) assert.match(c, /^\d{1,3},\d{1,3},\d{1,3}$/, tema + ': ' + c);
    assert.ok(P.FORMAS.includes(e.forma), tema + ': forma ' + e.forma);
    formas.add(e.forma);
  }
  assert.ok(formas.size >= 4, 'las temporadas deben verse distintas: ' + [...formas]);
  assert.equal(P.estiloLogo('copo-de-nieve-inexistente').forma, P.estiloLogo('normal').forma, 'tema desconocido → estilo normal');
  assert.equal(P.estiloLogo('navidad').forma, 'copo');
  assert.equal(P.estiloLogo('madre').forma, 'corazon');
});
