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

// ── Campañas que llegan del panel (colección campanas_web de Firestore) ──
const fsDoc = (id, campos, upd) => ({ name: 'projects/p/databases/(default)/documents/campanas_web/' + id, updateTime: upd || '2026-11-29T10:00:00Z', fields: campos });

test('docsDeFirestore decodifica la respuesta REST de Firestore a objetos simples con su id', () => {
  const json = { documents: [fsDoc('black', { nombre: { stringValue: 'Black Days' }, modo: { stringValue: 'apagar' }, hastaPct: { integerValue: '30' }, contador: { booleanValue: true }, fin: { nullValue: null }, prioridad: { doubleValue: 4 } })] };
  assert.deepEqual(plano(P.docsDeFirestore(json)), [{ id: 'black', nombre: 'Black Days', modo: 'apagar', hastaPct: 30, contador: true, fin: null, prioridad: 4, _actualizado: '2026-11-29T10:00:00Z' }]);
  assert.deepEqual(plano(P.docsDeFirestore({})), []); assert.deepEqual(plano(P.docsDeFirestore(null)), []);
});

test('desdeFirestore: personaliza las por defecto (heredan fechas), crea las propias y descarta lo inválido', () => {
  const l = P.desdeFirestore([
    { id: 'black', modo: 'apagar' },
    { id: 'navidad', textoCinta: 'Navidad con crédito', hastaPct: 20, contador: true },
    { id: 'fin-de-ano', nombre: 'Fin de año', tema: 'navidad', inicio: '2026-12-26', fin: '2026-12-31', titular: 'Fin de año a cuotas', departamento: 'Neveras y congeladores' },
    { id: 'sin-fecha', nombre: 'X' },
    { id: 'raro', nombre: 'Raro', tema: 'verde', inicio: '2026-01-05', hastaPct: 150, prioridad: 99, modo: 'xyz', titular: 'x'.repeat(100) }
  ], 2026);
  const m = Object.fromEntries(l.map(c => [c.id, c]));
  assert.deepEqual(plano(l.map(c => c.id)), ['black', 'navidad', 'fin-de-ano', 'raro'], 'la propia sin fecha de inicio se descarta');
  assert.equal(m.black.modo, 'apagar');
  assert.equal(m.navidad.inicio.toISOString(), f('2026-12-01T00:00:00-05:00').toISOString(), 'hereda el inicio del calendario');
  assert.equal(m.navidad.fin.toISOString(), f('2026-12-24T23:59:59-05:00').toISOString(), 'hereda el fin del calendario');
  assert.equal(m.navidad.titular, 'Estrena en Navidad, paga en cuotas', 'lo vacío queda como el calendario');
  assert.equal(m.navidad.textoCinta, 'Navidad con crédito'); assert.equal(m.navidad.hastaPct, 20); assert.equal(m.navidad.contador, true);
  assert.equal(m['fin-de-ano'].inicio.toISOString(), f('2026-12-26T00:00:00-05:00').toISOString());
  assert.equal(m['fin-de-ano'].fin.toISOString(), f('2026-12-31T23:59:59-05:00').toISOString());
  assert.equal(m['fin-de-ano'].departamento, 'Neveras y congeladores'); assert.equal(m['fin-de-ano'].hastaPct, null); assert.equal(m['fin-de-ano'].contador, false);
  assert.equal(m.raro.tema, 'normal'); assert.equal(m.raro.hastaPct, null); assert.equal(m.raro.prioridad, 3); assert.equal(m.raro.modo, 'auto'); assert.equal(m.raro.fin, null); assert.equal(m.raro.titular.length, 60);
});

test('campanaVigente con campañas del panel: apagar una por defecto la quita; personalizarla la reemplaza; la propia manda en sus fechas', () => {
  const idDe = (ahora, docs) => P.campanaVigente(f(ahora), P.desdeFirestore(docs, 2026)).id;
  assert.equal(idDe('2026-11-28T12:00:00-05:00', [{ id: 'black', modo: 'apagar' }]), 'normal', 'Black apagada: no se ve');
  assert.equal(idDe('2026-12-18T10:00:00-05:00', [{ id: 'prima-diciembre', modo: 'apagar' }]), 'navidad', 'apagada la prima, sigue Navidad');
  const nav = P.campanaVigente(f('2026-12-05T12:00:00-05:00'), P.desdeFirestore([{ id: 'navidad', hastaPct: 20, contador: true }], 2026));
  assert.equal(nav.id, 'navidad'); assert.equal(nav.hastaPct, 20); assert.equal(nav.contador, true);
  assert.equal(idDe('2026-08-10T12:00:00-05:00', [{ id: 'navidad', hastaPct: 20 }]), 'normal', 'personalizada pero fuera de fechas: no se ve');
  assert.equal(idDe('2026-12-28T12:00:00-05:00', [{ id: 'fin-de-ano', nombre: 'Fin de año', tema: 'navidad', inicio: '2026-12-26', fin: '2026-12-31' }]), 'fin-de-ano');
  assert.equal(idDe('2027-01-02T12:00:00-05:00', [{ id: 'fin-de-ano', nombre: 'Fin de año', tema: 'navidad', inicio: '2026-12-26', fin: '2026-12-31' }]), 'normal', 'terminó');
  assert.equal(idDe('2026-08-10T12:00:00-05:00', [{ id: 'urgente', nombre: 'Urgente', tema: 'black', inicio: '2020-01-01', modo: 'forzar' }]), 'urgente', 'forzar se ve ya');
});

test('elegirProducto con departamento protagonista: sale de ese departamento si tiene productos con foto', () => {
  const N1 = prod('n1', 'Neveras y congeladores', 1000, null), N2 = prod('n2', 'Neveras y congeladores', 1000, null), L1 = prod('l1', 'Lavadoras', 1000, 800), L2 = prod('l2', 'Lavadoras', 1000, 800);
  for (const azar of [() => 0, () => 0.5, () => 0.99]) {
    assert.equal(P.elegirProducto([N1, N2, L1, L2], { dept: 'Neveras y congeladores', id: 'n1' }, azar, 'Neveras y congeladores').dept, 'Neveras y congeladores');
    assert.notEqual(P.elegirProducto([N1, N2, L1, L2], { dept: 'Neveras y congeladores', id: 'n1' }, azar, 'Neveras y congeladores').id, 'n1', 'no repite el de la visita anterior');
  }
  assert.equal(P.elegirProducto([L1, L2], null, () => 0, 'Neveras y congeladores').dept, 'Lavadoras', 'sin productos en ese departamento: rota como siempre');
});

test('cintaHtml: nombre, texto, «Hasta -X %» solo si se escribió, reloj oculto y todo escapado', () => {
  const c = P.campanaVigente(f('2026-11-28T12:00:00-05:00'));
  const h = P.cintaHtml(c);
  assert.match(h, /<b class="camp-tag">Black Days<\/b>/); assert.match(h, /data-camp-texto>Llévalo hoy y págalo en cuotas</); assert.match(h, /data-camp-reloj hidden/); assert.doesNotMatch(h, /camp-pct/);
  const h2 = P.cintaHtml({ nombre: '<b>x</b>', textoCinta: 'a & b', hastaPct: 30 });
  assert.match(h2, /&lt;b&gt;x&lt;\/b&gt;/); assert.match(h2, /a &amp; b/); assert.match(h2, /<em class="camp-pct">Hasta -30 %<\/em>/);
});
