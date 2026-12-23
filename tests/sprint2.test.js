'use strict';
// Sprint 2 «Fachada real en la portada y mosaico con fotos» (Julio, 30/11/2026)
// Orden visual: portada (con el mosaico de productos, ver tests/mosaico-pagina.test.js) → departamentos con fotos → ofertas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');
const leer = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/* ---- build con datos locales (no toca dist/ real ni Firestore) ---- */
const DIST = fs.mkdtempSync(path.join(os.tmpdir(), 's2-dist-'));
const datos = path.join(DIST, 'datos.json');
const JPG = fs.readFileSync(path.join(__dirname, '..', 'tests', 'fixtures', 'foto-1152x864.jpg'));   // 1152 × 864, 118 KB: cuenta como foto de calidad
// El catálogo de prueba usa fotos como archivos reales (data:) para que el mosaico las muestre
const foto = 'data:image/jpeg;base64,' + JPG.toString('base64');
const prod = (id, nombre, categoria, contado, credito, extra = {}) => ({ id, nombre, marca: 'mabe', categoria, contado, credito, mesesCredito: 15, imagen: foto, estado: 'activo', ...extra });
fs.writeFileSync(datos, JSON.stringify([
  prod('lavadora-prueba', 'Lavadora de prueba con un nombre bastante largo de 11 kilos', 'Lavadoras', 860000, 1460000, { promoHoy: 700000 }),
  prod('nevera-prueba', 'Nevera de prueba', 'Neveras', 1500000, 2400000),
  prod('estufa-prueba', 'Estufa de prueba', 'Estufas', 700000, 1100000),
  prod('tv-prueba', 'Televisor de prueba', 'Televisores', 900000, 1500000),
  { id: 'sin-foto', nombre: 'Colchón sin foto', marca: 'x', categoria: 'Colchones', contado: 600000, credito: 900000, mesesCredito: 15, estado: 'activo' }
]));
const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', datos], { env: { ...process.env, DIST_DIR: path.join(DIST, 'salida') }, encoding: 'utf8' });
const raiz = path.join(DIST, 'salida');
const salida = f => fs.readFileSync(path.join(raiz, f), 'utf8');

test('el build de prueba termina bien', () => { assert.equal(r.status, 0, r.stderr); });

/* ---- HTML prerenderizado (lo que lee Google) ---- */
test('siguen en la portada: titular de campaña, línea «qué vendemos», botones y franja de cuotas', () => {
  const h = salida('index.html');
  assert.match(h, /<div class="hero-titular" data-entrar="0">/);
  assert.match(h, /<h1 class="hero-vende"[^>]*>Electrodomésticos y muebles a crédito directo en Sincelejo<\/h1>/);
  assert.match(h, /Ver productos<\/a>/);
  assert.match(h, /data-wa-portada/);
  assert.match(h, /<p class="franja-cuotas">/);
});
test('el orden de la página: portada → franja → departamentos → ofertas, sin la franja de confianza repetida', () => {
  const h = salida('index.html');
  const i = s => h.indexOf(s);
  assert.ok(i('class="portada"') < i('class="franja-cuotas"') && i('class="franja-cuotas"') < i('id="departamentos"') && i('id="departamentos"') < i('id="ofertas"'));
  assert.ok(!h.includes('class="confianza"'), 'sin el bloque «Crédito directo / Domicilio / Tienda física» repetido');
});
test('mosaico: cada departamento con foto la muestra (la primera de un producto suyo) y los demás caen a un icono', () => {
  const h = salida('index.html');
  const mos = h.slice(h.indexOf('class="deptos"'), h.indexOf('</section>', h.indexOf('class="deptos"')));
  const tiles = mos.match(/<a class="depto[^"]*"[\s\S]*?<\/a>/g);
  assert.ok(tiles.length >= 4);
  for (const t of tiles) {
    if (t.includes('sin-img')) assert.match(t, /depto-ico/);
    else assert.match(t, /<span class="depto-foto"><img src="[^"]+" alt="" width="\d+" height="\d+" loading="lazy">/);
    assert.match(t, /<strong>[^<]+<\/strong>/);
    assert.match(t, /(Cuota confirmada desde|Desde) <b>/);
  }
});
test('todas las imágenes de la portada tienen alt (decorativas con alt vacío) y no quedan <img> sin atributo', () => {
  for (const f of ['index.html', 'producto/lavadora-prueba/index.html']) {
    const h = salida(f);
    for (const m of h.matchAll(/<img\b[^>]*>/g)) assert.match(m[0], /\balt="/, f + ' ' + m[0]);
  }
});
test('la sección «Más de 30 años en Sucre» queda con datos y mapa, sin repetir la foto de la fachada', () => {
  const h = salida('index.html');
  const sec = h.slice(h.indexOf('id="tienda"'), h.indexOf('id="preguntas"'));
  assert.match(sec, /Cómo llegar/);
  assert.match(sec, /<iframe/);
  assert.ok(!sec.includes('fachada'));
});
test('los mensajes de WhatsApp de la portada no cambiaron', () => {
  const h = salida('index.html');
  assert.match(h, /Hola%2C%20quiero%20saber%20c%C3%B3mo%20sacar%20un%20cr%C3%A9dito/);
});

test('CSS: sin gradientes decorativos nuevos ni emojis en la portada y el mosaico', () => {
  const c = leer('public/assets/styles.css');
  const bloque = c.slice(c.indexOf('Mosaico «Compra por departamento»'));
  assert.ok(!/gradient/.test(bloque));
  const h = salida('index.html');
  const hero = h.slice(h.indexOf('class="portada"'), h.indexOf('id="ofertas"'));
  assert.ok(!/\p{Extended_Pictographic}/u.test(hero.replace(/<svg[\s\S]*?<\/svg>/g, '')), 'sin emojis');
});

/* ---- Mediciones con navegador ---- */
async function conNavegador(t, fn) {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { return t.skip('playwright no disponible'); }
  let b; try { b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }); } catch (e) { return t.skip('sin navegador'); }
  const srv = http.createServer((q, s) => { let f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', { '.html': 'text/html;charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f)); });
  await new Promise(ok => srv.listen(0, ok));
  try { await fn(b, `http://localhost:${srv.address().port}/`); } finally { await b.close(); srv.close(); }
}
test('el mosaico tiene 2 tarjetas grandes y el resto pequeñas, con foto de encuadre uniforme', async (t) => {
  await conNavegador(t, async (b, base) => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
    const pg = await ctx.newPage();
    await pg.goto(base, { waitUntil: 'load' });
    const m = await pg.evaluate(() => {
      const t = [...document.querySelectorAll('.deptos .depto')];
      return t.map(x => { const r = x.getBoundingClientRect(); const f = x.querySelector('.depto-foto'); const im = x.querySelector('.depto-foto img'); return { w: r.width, h: r.height, fh: f.getBoundingClientRect().height, fit: im ? getComputedStyle(im).objectFit : 'icono', sinImg: x.classList.contains('sin-img') }; });
    });
    assert.ok(m.length >= 4);
    assert.ok(m[0].w > m[2].w * 1.5 && m[1].w > m[2].w * 1.5, '2 grandes');
    const chicas = m.slice(2).filter(x => x.w < m[0].w * 0.6);
    assert.ok(chicas.length >= 2);
    const alturas = new Set(chicas.map(x => Math.round(x.fh)));
    assert.equal(alturas.size, 1, 'todas las fotos pequeñas con el mismo alto: ' + [...alturas]);
    for (const x of m.filter(x => !x.sinImg)) assert.equal(x.fit, 'contain');
    await ctx.close();
  });
});

/* ---- Correcciones de la revisión (30/11/2026) ---- */
test('A1/A2 CSS: las fotos del mosaico se ven completas (contain, fondo blanco, relleno) y las 2 grandes no dejan media tarjeta vacía', () => {
  const c = leer('public/assets/styles.css');
  const bloque = c.slice(c.indexOf('Mosaico «Compra por departamento»'));
  assert.match(bloque, /\.depto-foto img\{[^}]*object-fit:contain/);
  assert.ok(!/\.depto-foto img\{[^}]*object-fit:cover/.test(bloque), 'ninguna foto del mosaico usa cover');
  assert.match(bloque, /\.depto-foto\{[^}]*background:#fff/);
  assert.match(bloque, /\.depto-foto\{[^}]*padding:1[0-4]px/);
  assert.ok(!/min-height:320px/.test(bloque), 'las grandes ya no reservan 320 px');
  assert.match(bloque, /\.depto:nth-child\(-n\+2\) \.depto-txt\{[^}]*align-content:center/);
});
test('navegador: las fotos del mosaico de departamentos se ven completas (contain) en celular y escritorio', async (t) => {
  await conNavegador(t, async (b, base) => {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
      const pg = await ctx.newPage();
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(900);
      const d = await pg.evaluate(() => [...document.querySelectorAll('.deptos .depto-foto img')].map(i => getComputedStyle(i).objectFit));
      assert.ok(d.length && d.every(x => x === 'contain'), 'fotos con contain ' + d);
      await ctx.close();
    }
  });
});
