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
  assert.deepEqual(plano(P.TEMAS), ['normal', 'black', 'navidad', 'madre', 'padre', 'amistad', 'prima', 'corraleja', 'carnaval', 'patria']);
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

test('la Navidad sigue hasta el 6 de enero, Día de Reyes, sin hablar de la prima ni de una Navidad por venir', () => {
  const navApagada = P.desdeFirestore([{ id: 'navidad', modo: 'apagar' }], 2026);
  assert.equal(id('2026-12-24T23:59:59-05:00'), 'prima-diciembre');
  for (const [dia, esperada] of [['2026-12-25T00:00:00', 'fin-de-ano'], ['2026-12-31T23:59:59', 'fin-de-ano'], ['2027-01-01T00:00:00', 'reyes'], ['2027-01-06T23:59:59', 'reyes']]) for (const lista of [[], navApagada]) {
    const c = P.campanaVigente(f(dia + '-05:00'), lista);
    assert.equal(c.id, esperada, dia); assert.equal(c.tema, 'navidad'); assert.doesNotMatch(c.nombre + c.titular + c.textoCinta, /prima|navidad/i);
  }
  assert.notEqual(P.campanaVigente(f('2027-01-07T00:00:00-05:00')).tema, 'navidad', 'el 7 de enero ya no es Navidad');
});

test('fechas colombianas que se mueven: Carnaval sale de la Pascua; Madre, Padre y Amistad de su domingo o sábado', () => {
  const fin = (anio, k) => new Date(P.campanasPorDefecto(anio).find(c => c.id === k).fin.getTime() - 5 * 3600000).toISOString().slice(5, 10);
  // martes de Carnaval, segundo domingo de mayo, tercer domingo de junio, tercer sábado de septiembre
  for (const [anio, ...dias] of [[2024, '02-13', '05-12', '06-16', '09-21'], [2025, '03-04', '05-11', '06-15', '09-20'], [2027, '02-09', '05-09', '06-20', '09-18'], [2028, '02-29', '05-14', '06-18', '09-16'], [2030, '03-05', '05-12', '06-16', '09-21']]) assert.deepEqual(['carnaval', 'madre', 'padre', 'amistad'].map(k => fin(anio, k)), dias, String(anio));
  for (const [dia, esperada] of [['2027-01-31', 'enero-en-fiesta'], ['2027-02-01', 'carnaval'], ['2027-02-09', 'carnaval'], ['2027-02-10', 'normal'], ['2027-07-09', 'normal'], ['2027-07-10', 'veinte-de-julio'], ['2027-07-20', 'veinte-de-julio'], ['2027-07-21', 'normal'], ['2027-12-04', 'navidad'], ['2027-12-07', 'velitas'], ['2027-12-09', 'navidad']]) assert.equal(id(dia + 'T12:00:00-05:00'), esperada, dia);
});

test('enero: Fiestas del 20 de Enero del 7 al 20; del 21 al 31 sigue la escena sin anunciar una fecha que ya pasó', () => {
  for (const [dia, esperada] of [['2027-01-07T00:00:00', 'veinte-de-enero'], ['2027-01-20T23:59:59', 'veinte-de-enero'], ['2027-01-21T00:00:00', 'enero-en-fiesta'], ['2027-01-31T23:59:59', 'enero-en-fiesta'], ['2027-02-01T00:00:00', 'carnaval']]) assert.equal(id(dia + '-05:00'), esperada, dia);
  const c = P.campanaVigente(f('2027-01-25T12:00:00-05:00')); assert.equal(c.tema, 'corraleja'); assert.doesNotMatch(c.nombre + c.titular + c.textoCinta, /20/);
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
  assert.equal(P.titularHtml(black), 'Black Days a ritmo de picó');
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

test('subtituloPortada: el de fábrica no se repite bajo el titular; el que Julio escribe en el panel sí sale', () => {
  for (const c of P.campanasPorDefecto(2026)) assert.equal(P.subtituloPortada(c), '', c.id);
  assert.equal(P.subtituloPortada({ subtitulo: 'Todo lo que necesites lo encuentra aquí' }), 'Todo lo que necesites lo encuentra aquí');
  assert.equal(P.subtituloPortada({}), '');
});
test('logo vivo: el logo siempre visible, con un adorno distinto por temporada y sin caja oscura ni cambio por el nombre de la campaña', () => {
  const lee = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  assert.ok(!/logo-anim|logo-lienzo|logo-camp|iniciarLogo/.test(lee('build.js') + lee('public/assets/app.js') + lee('public/assets/styles.css')));
  assert.match(lee('build.js'), /<span class="logo-vivo"><img class="logo"/);
  const vistos = new Set();
  for (const tema of plano(P.TEMAS)) {
    const h = P.logoVivoHtml(tema);
    assert.match(h, /^<svg class="logo-marco lv-/, tema);
    assert.ok(!/undefined|NaN/.test(h), tema);
    assert.equal(/lv-adorno/.test(h), tema !== 'normal', tema);
    vistos.add(h);
  }
  assert.equal(vistos.size, plano(P.TEMAS).length, 'cada temporada se ve distinta');
  assert.match(P.logoVivoHtml('navidad'), /lv-bombillo/);
  for (const raro of ['no-existe', 'constructor', undefined]) assert.equal(P.logoVivoHtml(raro), P.logoVivoHtml('normal'));
  // Nada de lo que se mueve puede ocultar el logo
  assert.ok(!/\.logo(?![-\w])[^{]*\{[^}]*(opacity|animation|visibility)/.test(lee('public/assets/styles.css')));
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
  assert.equal(idDe('2027-01-02T12:00:00-05:00', [{ id: 'fin-de-ano', nombre: 'Fin de año', tema: 'navidad', inicio: '2026-12-26', fin: '2026-12-31' }]), 'reyes', 'terminó: sigue el calendario');
  assert.equal(idDe('2026-08-10T12:00:00-05:00', [{ id: 'urgente', nombre: 'Urgente', tema: 'black', inicio: '2020-01-01', modo: 'forzar' }]), 'urgente', 'forzar se ve ya');
});

test('cintaHtml: nombre, texto, «Hasta -X %» solo si se escribió, reloj oculto y todo escapado', () => {
  const c = P.campanaVigente(f('2026-11-28T12:00:00-05:00'));
  const h = P.cintaHtml(c);
  assert.match(h, /<b class="camp-tag">Black Days<\/b>/); assert.match(h, /data-camp-texto>Llévalo hoy y págalo en cuotas</); assert.match(h, /data-camp-reloj hidden/); assert.doesNotMatch(h, /camp-pct/);
  const h2 = P.cintaHtml({ nombre: '<b>x</b>', textoCinta: 'a & b', hastaPct: 30 });
  assert.match(h2, /&lt;b&gt;x&lt;\/b&gt;/); assert.match(h2, /a &amp; b/); assert.match(h2, /<em class="camp-pct">Hasta -30 %<\/em>/);
});
