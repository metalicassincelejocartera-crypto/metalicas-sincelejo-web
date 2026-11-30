'use strict';
// «Cuotas desde» con regla de datos segura (Julio, 30/11/2026, alternativa B)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { cuotaDesdeSegura, productoCuotaDesde, cuentaParaCuotaDesde, PISO_CONTADO_CUOTA_DESDE } = require('../scripts/cuota-desde.js');

const ok = (o = {}) => ({ nombre: 'Nevera', desc: '', imgs: ['/img/a.jpg'], contado: 1000000, credito: 1500000, meses: 15, estimado: false, ...o }); // cuota 100000

test('el piso de contado vive en una sola constante: 100000', () => { assert.equal(PISO_CONTADO_CUOTA_DESDE, 100000); });
test('producto válido: cuota = round(crédito / meses)', () => { assert.equal(cuotaDesdeSegura([ok({ credito: 1000000, meses: 3 })]), 333333); });
test('sin foto no cuenta', () => { assert.equal(cuotaDesdeSegura([ok({ imgs: [] })]), null); assert.equal(cuotaDesdeSegura([ok({ imgs: undefined })]), null); });
test('crédito estimado no cuenta', () => { assert.equal(cuotaDesdeSegura([ok({ estimado: true })]), null); });
test('sin crédito o sin meses no cuenta', () => {
  assert.equal(cuotaDesdeSegura([ok({ credito: null })]), null);
  assert.equal(cuotaDesdeSegura([ok({ meses: 0 })]), null);
  assert.equal(cuotaDesdeSegura([ok({ meses: null })]), null);
});
test('descripción «Crédito a 10 meses» con meses=15 no cuenta; si coincide, sí', () => {
  assert.equal(cuotaDesdeSegura([ok({ desc: 'Crédito a 10 meses' })]), null);
  assert.equal(cuotaDesdeSegura([ok({ desc: 'Crédito a 15 meses' })]), 100000);
});
test('el nombre y «N cuotas» también cuentan para el plazo', () => {
  assert.equal(cuotaDesdeSegura([ok({ nombre: 'Nevera 12 cuotas' })]), null);
  assert.equal(cuotaDesdeSegura([ok({ desc: 'Paga en 12 cuotas' })]), null);
});
test('contado 90000 no cuenta; 100000 sí', () => {
  assert.equal(cuotaDesdeSegura([ok({ contado: 90000, credito: 150000, meses: 15 })]), null);
  assert.equal(cuotaDesdeSegura([ok({ contado: 100000, credito: 150000, meses: 15 })]), 10000);
});
test('crédito menor al contado (dedazo) no cuenta; igual al contado sí', () => {
  assert.equal(cuentaParaCuotaDesde(ok({ credito: 15000, contado: 500000, meses: 15 })), false);
  assert.equal(cuotaDesdeSegura([ok({ credito: 15000, contado: 500000, meses: 15 })]), null);
  assert.equal(cuentaParaCuotaDesde(ok({ credito: 500000, contado: 500000, meses: 10 })), true);
});
test('cuota redondeada 0 no cuenta', () => {
  assert.equal(cuentaParaCuotaDesde(ok({ contado: 100000, credito: 100000, meses: 300000 })), false);
});
test('ninguno cumple → null; lista vacía o nula → null', () => {
  assert.equal(cuotaDesdeSegura([ok({ imgs: [] }), ok({ estimado: true })]), null);
  assert.equal(cuotaDesdeSegura([]), null); assert.equal(cuotaDesdeSegura(null), null);
});
test('catálogo mixto: devuelve el mínimo de los válidos', () => {
  const lista = [ok({ nombre: 'A', credito: 1500000 }), ok({ nombre: 'B', contado: 800000, credito: 900000 }), ok({ nombre: 'Barato sin foto', imgs: [], contado: 200000, credito: 150000 }), ok({ nombre: 'Estimado', estimado: true, credito: 300000 })];
  assert.equal(cuotaDesdeSegura(lista), 60000);
  assert.equal(productoCuotaDesde(lista).producto.nombre, 'B');
});
test('cambiar un producto barato sin foto NO baja la cifra', () => {
  const base = [ok({ credito: 1500000 })];
  const antes = cuotaDesdeSegura([...base, ok({ imgs: [], contado: 150000, credito: 160000 })]);
  const despues = cuotaDesdeSegura([...base, ok({ imgs: [], contado: 150000, credito: 16000 })]);
  assert.equal(antes, 100000); assert.equal(despues, 100000);
});

/* ---- build con datos locales ---- */
const DIST = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-dist-'));
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
function construir(docs, nombre) {
  const d = path.join(DIST, nombre); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, 'datos.json'); fs.writeFileSync(f, JSON.stringify(docs));
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', f], { env: { ...process.env, DIST_DIR: path.join(d, 'salida') }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return rel => fs.readFileSync(path.join(d, 'salida', rel), 'utf8');
}
const doc = (o) => ({ id: 'x', nombre: 'Nevera X', marca: 'mabe', categoria: 'Neveras', contado: 1000000, credito: 1500000, mesesCredito: 15, imagen: PNG, estado: 'activo', ...o });
const TXT = 'Productos seleccionados con cuota confirmada desde $ 100.000 al mes. La cuota de cada producto puede variar: mírala antes de decidir.';

test('portada: franja propia debajo del hero, fuera de .hero-txt y de la tarjeta, con el texto exacto', () => {
  const s = construir([doc({ id: 'a' })], 'con');
  const h = s('index.html');
  assert.ok(!h.includes('hero-desde'), 'ya no hay línea dentro del hero');
  const fr = /<(div|section|p)[^>]*class="franja-cuotas"[^>]*>([\s\S]*?)<\/\1>/.exec(h);
  assert.ok(fr, 'existe la franja');
  const texto = fr[0].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/ /g, ' ').trim();
  assert.equal(texto, TXT);
  assert.ok(h.indexOf('franja-cuotas') > h.indexOf('class="hero envoltura"'), 'después del hero');
  const portada = h.slice(h.indexOf('<section class="portada"'), h.indexOf('</section>', h.indexOf('<section class="portada"')) + 10);
  assert.ok(!portada.includes('franja-cuotas'), 'fuera de la sección del hero (texto y tarjeta)');
  assert.ok(h.indexOf('franja-cuotas') > h.indexOf(portada) + portada.length - 1, 'justo después de la sección del hero');
  assert.ok(!/Cuotas desde[^<]*<b>[^<]*<\/b> al mes<\/p>/.test(h), 'sin la línea antigua');
});
test('portada: si ningún producto cumple, la franja NO se muestra', () => {
  const s = construir([doc({ id: 'a', imagen: undefined }), doc({ id: 'b', creditoEstimado: true })], 'sin');
  assert.ok(!s('index.html').includes('franja-cuotas'));
});
test('mosaico de departamento e intro usan la misma regla; sin válidos → «Desde» por precio vigente / se omite', () => {
  const s = construir([doc({ id: 'a' }), doc({ id: 'b', nombre: 'Nevera barata', imagen: undefined, contado: 300000, credito: 300000, mesesCredito: 15 })], 'mos');
  const h = s('index.html');
  assert.match(h, /<small>Cuota confirmada desde <b>\$\s?100\.000<\/b><\/small>/);
  const cat = fs.readdirSync(path.join(DIST, 'mos', 'salida', 'categoria'))[0];
  assert.match(s(`categoria/${cat}/index.html`), /cuotas confirmadas desde \$\s?100\.000 al mes/);
  const s2 = construir([doc({ id: 'a', creditoEstimado: true })], 'mos2');
  assert.match(s2('index.html'), /<small>Desde <b>/);
  assert.ok(!/Cuota confirmada desde <b>/.test(s2('index.html')));
  const cat2 = fs.readdirSync(path.join(DIST, 'mos2', 'salida', 'categoria'))[0];
  assert.ok(!/cuotas confirmadas desde/.test(s2(`categoria/${cat2}/index.html`)));
});
test('estilos: franja ≥ 14 px, sin animación y con reglas para celular', () => {
  const c = fs.readFileSync(path.join(__dirname, '..', 'public/assets/styles.css'), 'utf8');
  assert.match(c, /\.franja-cuotas\{[^}]*font-size:(1[4-9]|[2-9]\d)(\.\d+)?px/);
  assert.match(c, /@media \(max-width:760px\)\{[^}]*\.franja-cuotas/);
});

test('build: avisa en español si no hay cifra o hay menos de 3 productos válidos, sin fallar', () => {
  const avisa = (docs, n) => { const d = path.join(DIST, n); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, 'datos.json'); fs.writeFileSync(f, JSON.stringify(docs));
    return spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', f], { env: { ...process.env, DIST_DIR: path.join(d, 'salida') }, encoding: 'utf8' }); };
  const r0 = avisa([doc({ id: 'a', imagen: undefined })], 'w0');
  assert.equal(r0.status, 0);
  assert.match(r0.stderr, /Cuotas desde: ningún producto válido/);
  const r1 = avisa([doc({ id: 'a', nombre: 'Nevera Fija' })], 'w1');
  assert.equal(r1.status, 0);
  assert.match(r1.stderr, /Cuotas desde: solo 1 producto\(s\) válido\(s\)/);
  assert.match(r1.stderr, /Nevera Fija/);
  const tres = ['a', 'b', 'c'].map(id => doc({ id }));
  assert.ok(!/Cuotas desde:/.test(avisa(tres, 'w3').stderr));
});
