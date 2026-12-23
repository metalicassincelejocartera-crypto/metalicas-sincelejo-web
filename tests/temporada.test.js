/* Escenas de temporada de la portada (public/assets/temporada.js): cada campaña tiene la suya, no tapan nada y respetan a quien no quiere movimiento. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), os = require('os');
const { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..'), leer = f => fs.readFileSync(path.join(RAIZ, 'public/assets', f), 'utf8');

// Lienzo de mentira que cuenta llamadas y rechaza números rotos
function lienzo() {
  const reg = { n: 0 };
  const c = new Proxy({}, { set: () => true, get: (o, k) => (...a) => { reg.n++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`); if ((k === 'arc') && a[2] < 0) assert.fail('radio negativo'); if (k === 'ellipse' && (a[2] < 0 || a[3] < 0)) assert.fail('óvalo negativo'); return { addColorStop() {} }; } });
  return { c, reg };
}
const doc = { readyState: 'complete', querySelector: () => null, addEventListener() {}, createElement: () => ({ getContext: () => lienzo().c }) };
const win = {}; const ctx = vm.createContext({ window: win, document: doc, navigator: {}, console });
vm.runInContext(leer('portada.js'), ctx); vm.runInContext(leer('temporada.js'), ctx);
const T = win.TEMPORADA, P = win.PORTADA;

test('cada tema de campaña tiene su escena y su cuadro quieto; la campaña normal no lleva', () => {
  for (const tema of P.TEMAS) assert.equal(T.escenaDe(tema, ''), tema === 'normal' ? '' : tema);
  for (const c of P.campanasPorDefecto(2026)) assert.ok(T.escenaDe(c.tema, c.id), c.id);
  for (const k of Object.keys(T.ESCENAS)) assert.ok(T.POSE[k] > 0, k);
});

test('del 15 al 24 de diciembre salen juntas Navidad y prima, aunque Navidad esté apagada en el panel', () => {
  const c = P.campanaVigente(new Date('2026-12-22T12:00:00-05:00'), P.desdeFirestore([{ id: 'navidad', modo: 'apagar' }], 2026));
  assert.equal(c.nombre, 'Navidad y prima'); assert.equal(c.tema, 'navidad'); assert.equal(T.escenaDe(c.tema, c.id), 'navidad-prima');
});

test('la Navidad cuenta cada tradición en su fecha', () => {
  for (const [dia, escena] of [['2026-12-07', 'velitas'], ['2026-12-12', 'navidad'], ['2026-12-20', 'navidad-prima'], ['2026-12-30', 'fin-de-ano'], ['2027-01-05', 'reyes']]) { const c = P.campanaVigente(new Date(dia + 'T12:00:00-05:00')); assert.equal(c.tema, 'navidad'); assert.equal(T.escenaDe(c.tema, c.id), escena, dia); }
});

test('las escenas dibujan sin números rotos a cualquier ancho y en todo su ciclo', () => {
  for (const [k, crear] of Object.entries(T.ESCENAS)) for (const W of [170, 230, 350, 480, 700]) {
    const pinta = crear(W);
    for (let t = 0; t < 34; t += .173) { const { c, reg } = lienzo(); pinta(c, t, t > 3 && t < 5 ? [{ x: W / 2, y: -40, t: 3, n: 1 }] : []); assert.ok(reg.n > 10, `${k} ${W} ${t}`); }
  }
});

test('el botón de WhatsApp resalta sobre los fondos de Navidad, corraleja, Carnaval y 20 de julio (3:1 o más)', () => {
  const luz = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const fondo = leer('temporada.css').match(/data-tema="navidad"\]\{--camp-fondo:(#\w{6})/)[1], wa = leer('styles.css').match(/--wa:(#\w{6})/)[1];
  const otros = ['corraleja', 'carnaval', 'patria'].map(k => leer('styles.css').match(new RegExp(`data-tema="${k}"\\]\\{--camp-fondo:(#\\w{6})`))[1]);
  for (const f of [fondo, ...otros]) assert.ok((luz(wa) + .05) / (luz(f) + .05) >= 3, f);
});

test('en el navegador: no tapa botones ni productos, no mueve la página, se pausa y con «reducir movimiento» queda quieta', async t => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { return t.skip('playwright no disponible'); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-temporada-')), dist = path.join(tmp, 'dist');
  const datos = path.join(tmp, 'datos.json');   // productos de prueba: no lee el catálogo real
  fs.writeFileSync(datos, JSON.stringify(['Neveras', 'Lavadoras', 'Estufas', 'Televisores', 'Ventiladores'].map((c, i) => ({ id: 'p' + i, nombre: c + ' de prueba', marca: 'haceb', categoria: c, contado: 900000 + i, credito: 1500000, mesesCredito: 15, imagen: 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'fixtures/foto-1152x864.jpg')).toString('base64'), estado: 'activo' }))));
  execFileSync(process.execPath, ['build.js', '--local', datos], { cwd: RAIZ, env: { ...process.env, DIST_DIR: dist }, stdio: 'ignore' });
  let b; try { b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }); } catch (e) { return t.skip('sin navegador'); }
  const TIPO = { '.html': 'text/html;charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
  const srv = http.createServer((q, s) => { let f = path.join(dist, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', TIPO[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f)); });
  await new Promise(ok => srv.listen(0, ok));
  const abrir = async (w, h, tema, quieto) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: quieto ? 'reduce' : 'no-preference' }), pg = await c.newPage(), errores = [];
    pg.on('pageerror', e => errores.push(e.message)); await pg.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await pg.addInitScript(tm => { sessionStorage.setItem('ms_camp', JSON.stringify({ t: Date.now(), docs: [{ id: 'prueba', nombre: 'Prueba', tema: tm, modo: 'forzar', inicio: '2026-01-01' }] })); window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.sources.some(s => s.node && s.node.closest && s.node.closest('.hero-mosaico'))) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); }, tema);
    await pg.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'load' }); await pg.waitForTimeout(900);
    return { pg, errores, cerrar: () => c.close() };
  };
  const huella = pg => pg.evaluate(() => { const c = document.querySelector('.escena canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; });
  try {
    for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1100, 800], [1366, 645], [1440, 900]]) {
      const { pg, errores, cerrar } = await abrir(w, h, 'navidad');
      const m = await pg.evaluate(() => { const R = s => { const r = document.querySelector(s).getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; }; return { e: R('.escena'), c: R('.ctas'), z: R('.hero-mosaico'), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
      const cruza = (a, o) => a.l < o.r - 1 && a.r > o.l + 1 && a.t < o.b - 1 && a.b > o.t + 1;
      assert.ok(m.e.b - m.e.t > 60, `${w}: con alto`); assert.ok(!cruza(m.e, m.c), `${w}: tapa los botones`); assert.ok(!cruza(m.e, m.z), `${w}: tapa los productos`); assert.ok(m.sw <= m.cw, `${w}: desborda`);
      if (w <= 760) assert.ok(Math.abs(m.e.b - m.z.t) <= 1, `${w}: los dibujos se paran en la tarjeta (${m.e.b} / ${m.z.t})`);
      if (w === 1366) assert.ok(m.e.t < h - 90, `portátil: la escena asoma sin bajar (${m.e.t})`);
      assert.deepEqual(errores, []); await cerrar();
    }
    const v = await abrir(390, 844, 'madre'); const a = await huella(v.pg); await v.pg.waitForTimeout(400); assert.notEqual(await huella(v.pg), a, 'se mueve');
    assert.ok(await v.pg.evaluate(() => window.__cls) < .02, 'la tarjeta no salta');
    await v.pg.click('.escena-pausa'); const p1 = await huella(v.pg); await v.pg.waitForTimeout(300); assert.equal(await huella(v.pg), p1, 'en pausa'); assert.equal(await v.pg.getAttribute('.escena-pausa', 'aria-pressed'), 'true');
    await v.pg.click('.escena-pausa'); await v.pg.waitForTimeout(300); assert.notEqual(await huella(v.pg), p1, 'se reanuda'); await v.cerrar();
    const q = await abrir(390, 844, 'black', true); const q1 = await huella(q.pg); await q.pg.waitForTimeout(400); assert.equal(await huella(q.pg), q1, 'quieta'); assert.notEqual(q1, 0, 'pero dibujada'); await q.cerrar();
    const n = await abrir(390, 844, 'normal'); assert.equal(await n.pg.evaluate(() => { const e = document.querySelector('.escena'); return e.getClientRects().length; }), 0, 'la portada normal no lleva escena'); await n.cerrar();
  } finally { await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
});
