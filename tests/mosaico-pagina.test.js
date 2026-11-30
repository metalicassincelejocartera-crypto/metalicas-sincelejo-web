'use strict';
// Mosaico de la portada, lado página (Julio, 30/11/2026): HTML prerenderizado, catalogo.json, rotación en el navegador y medidas con navegador.
// Las reglas puras de selección están en tests/mosaico.test.js. El build corre con --local y DIST_DIR temporal (no toca dist/ ni Firestore).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');
const RAIZ = path.join(__dirname, '..');
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

const FOTO_BUENA = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(RAIZ, 'tests/fixtures/foto-1152x864.jpg')).toString('base64');       // 1152 × 864, 118 KB
const FOTO_CHICA = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(RAIZ, 'public/img/fachada-sello-480.jpg')).toString('base64');    // 480 × 360: lado mayor < 500 → baja calidad

function construir(docs) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mz-'));
  const datos = path.join(tmp, 'datos.json');
  fs.writeFileSync(datos, JSON.stringify(docs));
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'build.js'), '--local', datos], { env: { ...process.env, DIST_DIR: path.join(tmp, 'salida') }, encoding: 'utf8' });
  return { r, raiz: path.join(tmp, 'salida'), tmp };
}
const prod = (id, nombre, categoria, contado, extra = {}) => ({ id, nombre, marca: 'mabe', categoria, contado, credito: Math.round(contado * 1.6), mesesCredito: 15, imagen: FOTO_BUENA, estado: 'activo', ...extra });

// 11 productos con foto buena en 9 departamentos, una foto chica, uno sin foto, uno vetado desde el panel y uno fijado
const CAT = [
  prod('lav-1', 'Lavadora uno de 11 kilos', 'Lavadoras', 860000, { promoHoy: 700000 }),
  prod('lav-2', 'Lavadora dos de 15 kilos', 'Lavadoras', 1200000),
  prod('nev-1', 'Nevera uno no frost', 'Neveras', 1500000),
  prod('nev-2', 'Nevera dos inverter', 'Neveras Inverter', 2400000, { promoHoy: 2000000 }),
  prod('est-1', 'Estufa uno de gabinete', 'Estufas', 700000),
  prod('tv-1', 'Televisor uno de 43 pulgadas', 'Televisores', 1100000),
  prod('col-1', 'Colchón uno semiortopédico', 'Colchones', 600000),
  prod('ven-1', 'Ventilador uno de pedestal', 'Ventiladores', 250000),
  prod('cos-1', 'Máquina de coser uno', 'Máquinas de Coser', 900000),
  prod('gim-1', 'Gimnasio uno multifuerza', 'Gimnasio', 1800000),
  prod('sec-1', 'Secadora uno de 15 kilos', 'Secadoras', 1400000),
  prod('vet-1', 'Producto vetado desde el panel', 'Camas', 1300000, { sinPortada: true, promoHoy: 900000 }),
  prod('chi-1', 'Producto con foto chica', 'Comedores', 1000000, { imagen: FOTO_CHICA, promoHoy: 700000 }),
  { id: 'sin-foto', nombre: 'Colchón sin foto', marca: 'x', categoria: 'Salas', contado: 600000, credito: 900000, mesesCredito: 15, estado: 'activo' }
];
const B = construir(CAT);
const salida = f => fs.readFileSync(path.join(B.raiz, f), 'utf8');
const hero = () => { const h = salida('index.html'); return h.slice(h.indexOf('class="hero envoltura"'), h.indexOf('class="franja-cuotas"')); };
const tiles = h => [...h.matchAll(/<a class="mz-tile" href="([^"]+)"[\s\S]*?<\/a>/g)];

test('el build de prueba termina bien y avisa qué entró al mosaico', () => {
  assert.equal(B.r.status, 0, B.r.stderr);
  assert.match(B.r.stdout, /Mosaico de portada: 5 producto\(s\) de 13 con foto \(1 con foto de baja calidad, 1 excluidos desde el panel\)/);
});

/* ---- HTML prerenderizado (lo que ve Google y quien no tiene JavaScript) ---- */
test('la portada prerenderizada trae el mosaico: 5 recuadros con enlace a su ficha, alt con el nombre y width/height', () => {
  const h = hero(), t = tiles(h);
  assert.equal(t.length, 5);
  for (const m of t) {
    assert.match(m[1], /^\/producto\/[a-z0-9-]+\/$/);
    assert.ok(fs.existsSync(path.join(B.raiz, m[1], 'index.html')), 'la ficha existe: ' + m[1]);
    const img = /<img src="([^"]+)" alt="([^"]+)" width="(\d+)" height="(\d+)"/.exec(m[0]);
    assert.ok(img, 'img con alt, width y height');
    assert.ok(+img[3] > 0 && +img[4] > 0);
    assert.ok(fs.existsSync(path.join(B.raiz, img[1])), 'la foto existe');
    assert.match(m[0], /class="etiqueta mini"/);
    assert.match(m[0], /al mes × 15/);
  }
  assert.equal((h.match(/class="mz-grande"/g) || []).length, 1);
  assert.equal((h.match(/fetchpriority="high"/g) || []).length, 1, 'solo la foto del primer recuadro tiene prioridad');
});
test('el mosaico no incluye el vetado, la foto chica ni el producto sin foto', () => {
  const h = hero();
  for (const x of ['vet-1', 'chi-1', 'sin-foto', 'producto-vetado', 'foto-chica', 'sin-foto']) assert.ok(!h.includes('/producto/' + x), x);
});
test('«Crédito directo del almacén» sale en cada recuadro con cuota real (y solo ahí)', () => {
  const t = tiles(hero());
  for (const m of t) assert.equal((m[0].match(/Crédito directo del almacén/g) || []).length, /al mes ×/.test(m[0]) ? 1 : 0);
});
test('la fachada nueva va como sello de confianza al pie, ENLACE a #tienda, con «Visítanos en la Avenida Okola · Más de 30 años en Sucre», alt descriptivo y dimensiones', () => {
  const h = hero();
  const sello = /<a class="mz-tienda"[^>]*>[\s\S]*?<\/a>/.exec(h)[0];
  assert.match(sello, /href="#tienda"/);
  assert.ok(/id="tienda"/.test(salida('index.html')), 'el ancla #tienda existe en la portada');
  assert.match(sello, /Visítanos en la Avenida Okola/);
  assert.match(sello, /Más de \d+ años en Sucre/);
  const img = /<img src="([^"]+)"[^>]*alt="([^"]+)" width="(\d+)" height="(\d+)" loading="lazy"/.exec(sello);
  assert.ok(img, 'img con alt, width, height y carga diferida');
  assert.match(img[2], /Almacén Metálicas Sincelejo/);
  assert.match(img[2], /Avenida Okola/);
  assert.ok(img[2].length > 40);
  assert.equal(+img[3] / +img[4], 4 / 3);
  assert.ok(!/srcset/.test(sello), 'sin variante de 1152 px que nunca se elegía');
  assert.ok(h.indexOf('mz-grid') < h.indexOf('mz-tienda'), 'el sello va al pie, después de los productos');
  assert.ok(fs.statSync(path.join(B.raiz, 'img/fachada-sello-480.jpg')).size <= 120 * 1024, 'pesa ≤ 120 KB');
  assert.ok(!fs.existsSync(path.join(B.raiz, 'img/fachada-sello.jpg')) && !fs.existsSync(path.join(RAIZ, 'public/img/fachada-sello.jpg')), 'la variante de 1152 px ya no se publica');
  assert.ok(!fs.existsSync(path.join(RAIZ, 'public/img/fachada-recorte.jpg')), 'la fachada vieja ya no está');
});
test('CSS sin restos de la franja «confianza» ni de «.visita .fachada» (nada los usa)', () => {
  const css = leer('public/assets/styles.css'), html = leer('public/index.html') + leer('build.js') + leer('public/assets/app.js');
  assert.ok(!/\.confianza|\.visita \.fachada/.test(css));
  assert.ok(!/class="confianza"|class="fachada"/.test(html));
});
test('siguen en la portada: titular de campaña, línea «qué vendemos», «Ver productos», «¡Lo quiero!» (mismo mensaje de WhatsApp) y la franja «Cuotas desde»', () => {
  const h = salida('index.html');
  assert.match(h, /<h1 data-entrar="0">/);
  assert.match(h, /<p class="hero-vende"[^>]*>Electrodomésticos y muebles a crédito directo en Sincelejo<\/p>/);
  assert.match(h, /Ver productos<\/a>/);
  assert.match(h, /data-wa-portada><span class="lq">¡Lo quiero!<\/span>/);
  assert.match(h, /Hola%2C%20quiero%20saber%20c%C3%B3mo%20sacar%20un%20cr%C3%A9dito/);
  assert.match(h, /<p class="franja-cuotas">/);
  assert.match(h, /Productos seleccionados con cuota confirmada desde/);
});
test('sin rastros del producto rotativo único, la fachada grande, el sello redondo ni las variantes de prueba', () => {
  const h = salida('index.html');
  for (const x of ['hero-prod', 'hero-fachada', 'class="sello"', 'hero-foto', 'hero-tienda', 'data-portada', 'hv1', 'hv2', 'hv3', 'fachada-recorte']) assert.ok(!h.includes(x), 'HTML: ' + x);
  for (const f of ['build.js', 'public/assets/app.js', 'public/assets/styles.css', 'public/assets/portada.js'])
    for (const x of ['hero-prod ', '.hero-prod', 'hero-fachada', '.sello', 'HERO_VARIANT', 'ms_ult', 'iniciarPortada', 'htmlPortada', 'elegirProducto', 'candidatosPortada', 'fachada-recorte', 'mz-peq:nth-child(n+4)'])
      assert.ok(!leer(f).includes(x), f + ' conserva «' + x + '»');
});
test('JSON-LD y og:image siguen en la portada y la marca va completa', () => {
  const h = salida('index.html');
  assert.match(h, /<script type="application\/ld\+json">/);
  assert.match(h, /<meta property="og:image" content="[^"]+og-portada\.jpg">/);
  assert.match(h, /<title>[^<]*Almacén Metálicas Sincelejo/);
  assert.ok(!/\p{Extended_Pictographic}/u.test(hero().replace(/<svg[\s\S]*?<\/svg>/g, '')), 'sin emojis');
  assert.ok(!/gradient/.test(leer('public/assets/styles.css').slice(leer('public/assets/styles.css').indexOf('Portada: mosaico de productos reales'), leer('public/assets/styles.css').indexOf('Mosaico «Compra por departamento»'))), 'sin gradientes en el mosaico');
});

/* ---- catalogo.json: campos nuevos opcionales ---- */
test('catalogo.json trae ancho, alto y bytes de la primera foto (opcionales) y respeta destacado, portadaOrden (1-99) y sinPortada solo si son válidos', () => {
  const docs = [
    prod('a', 'A', 'Lavadoras', 800000, { destacado: true, portadaOrden: 2 }),
    prod('b', 'B', 'Neveras', 800000, { destacado: true, portadaOrden: 0 }),
    prod('c', 'C', 'Estufas', 800000, { portadaOrden: 100 }),
    prod('d', 'D', 'Televisores', 800000, { portadaOrden: 2.5, sinPortada: 'si' }),
    prod('e', 'E', 'Camas', 800000, { portadaOrden: '3', sinPortada: true }),
    prod('f', 'F', 'Colchones', 800000, { portadaOrden: 99, destacado: 'true' }),
    { id: 'g', nombre: 'G', categoria: 'Salas', contado: 500000, estado: 'activo', imagen: 'https://ejemplo.com/foto.jpg' },
    { id: 'h', nombre: 'H', categoria: 'Salas', contado: 500000, estado: 'activo' }
  ];
  const x = construir(docs);
  assert.equal(x.r.status, 0, x.r.stderr);
  const lista = JSON.parse(fs.readFileSync(path.join(x.raiz, 'catalogo.json'), 'utf8')).productos;
  const p = id => lista.find(q => q.id === id);
  assert.deepEqual([p('a').ancho, p('a').alto, p('a').bytes > 100000], [1152, 864, true]);
  assert.equal(p('a').destacado, true); assert.equal(p('a').portadaOrden, 2);
  assert.equal(p('b').destacado, true); assert.ok(!('portadaOrden' in p('b')), '0 no es un orden válido');
  assert.ok(!('portadaOrden' in p('c')), '100 no es válido');
  assert.ok(!('portadaOrden' in p('d')) && !('sinPortada' in p('d')), '2.5 y «si» se ignoran');
  assert.ok(!('portadaOrden' in p('e')), 'el texto «3» se ignora');
  assert.equal(p('e').sinPortada, true);
  assert.equal(p('f').portadaOrden, 99); assert.equal(p('f').destacado, false, 'destacado solo con true');
  assert.ok(!('sinPortada' in p('a')), 'sin el campo en el panel no se escribe');
  assert.ok(!('ancho' in p('g')) && !('bytes' in p('g')), 'foto en otro sitio: no se mide, el producto sigue en el catálogo');
  assert.ok(p('g') && p('h'));
  fs.rmSync(x.tmp, { recursive: true, force: true });
});
test('el catálogo viejo (sin los campos nuevos) sigue funcionando: seleccionarMosaico no los exige', () => {
  const vm = require('vm'); const ctx = { window: {} }; vm.createContext(ctx);
  for (const f of ['config.js', 'comun.js', 'portada.js']) vm.runInContext(leer('public/assets/' + f), ctx);
  const viejo = JSON.parse(salida('catalogo.json')).productos.map(p => { const q = { ...p }; for (const k of ['ancho', 'alto', 'bytes', 'portadaOrden', 'sinPortada']) delete q[k]; return q; });
  assert.equal(ctx.window.PORTADA.seleccionarMosaico(viejo, { azar: () => 0.5 }).length, 5);
});

/* ---- sin candidatos: la portada sigue sin mosaico y sin hueco ---- */
test('0 candidatos: el build avisa, la portada sale sin recuadros ni lista vacía y no se rompe', async (t) => {
  const x = construir([{ id: 'solo', nombre: 'Lavadora sin foto', marca: 'x', categoria: 'Lavadoras', contado: 800000, credito: 1200000, mesesCredito: 15, estado: 'activo' }, prod('chico', 'Foto chica', 'Neveras', 900000, { imagen: FOTO_CHICA })]);
  assert.equal(x.r.status, 0, x.r.stderr);
  assert.match(x.r.stderr + x.r.stdout, /Mosaico de portada: ningún producto cumple|Mosaico de portada: 0 producto/);
  const h = fs.readFileSync(path.join(x.raiz, 'index.html'), 'utf8');
  assert.ok(!h.includes('mz-grid') && !h.includes('mz-tile') && !h.includes('<ul class="mz'), 'sin lista ni recuadros');
  assert.match(h, /class="mz-tienda"/, 'queda el sello de la tienda, sin hueco');
  await conNavegador(t, x.raiz, async (b, base) => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const pg = await ctx.newPage(); const errores = []; pg.on('pageerror', e => errores.push(e.message));
    await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(800);
    const m = await pg.evaluate(() => { const c = document.querySelector('[data-mosaico]'); const r = document.querySelector('.hero-mosaico').getBoundingClientRect(); return { vacio: c.children.length, alto: r.height, w: document.documentElement.scrollWidth <= document.documentElement.clientWidth }; });
    assert.equal(m.vacio, 0); assert.ok(m.alto < 200, 'sin hueco: la tarjeta mide solo el sello (' + m.alto + ' px)'); assert.ok(m.w);
    assert.deepEqual(errores, []);
    await ctx.close();
  });
  fs.rmSync(x.tmp, { recursive: true, force: true });
});

/* ---- navegador ---- */
async function conNavegador(t, raiz, fn) {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { return t.skip('playwright no disponible'); }
  let b; try { b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }); } catch (e) { return t.skip('sin navegador'); }
  const srv = http.createServer((q, s) => { let f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', { '.html': 'text/html;charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f)); });
  await new Promise(ok => srv.listen(0, ok));
  try { await fn(b, `http://localhost:${srv.address().port}/`); } finally { await b.close(); srv.close(); }
}
const MIDE = () => {
  const R = e => { const r = e.getBoundingClientRect(); return { t: r.top + scrollY, b: r.bottom + scrollY, l: r.left, r: r.right, w: r.width, h: r.height }; };
  const fs = e => parseFloat(getComputedStyle(e).fontSize);
  const tiles = [...document.querySelectorAll('.mz-tile')];
  const textos = [...document.querySelectorAll('.mz-nom, .mz-info .et-cuota span, .mz-info .et-cuota b, .mz-info .et-contado, .mz-info .sin-banco, .mz-dto, .mz-tienda b, .mz-tienda small')];
  const hijos = e => [...e.querySelectorAll('.mz-nom, .etiqueta, .sin-banco, .mz-foto')].map(R);
  return {
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, vh: innerHeight,
    tiles: tiles.map(R), n: tiles.length,
    desbordaTile: tiles.map(e => { const t = R(e); return hijos(e).filter(h => h.b > t.b + 1 || h.r > t.r + 1 || h.l < t.l - 1).length; }).reduce((a, c) => a + c, 0),
    fuentesMin: Math.min(...textos.map(fs)),
    sinAlt: [...document.querySelectorAll('.hero img')].filter(i => !i.getAttribute('alt')).length,
    mosaico: R(document.querySelector('.hero-mosaico')), txt: R(document.querySelector('.hero-txt')), h1: R(document.querySelector('.hero-txt h1')),
    lq: R(document.querySelector('[data-wa-portada]')), ver: R(document.querySelector('.hero-txt .btn-rojo')),
    botones: [...document.querySelectorAll('.hero .btn')].map(e => R(e).h),
    primero: tiles[0] ? { cuota: R(tiles[0].querySelector('.et-cuota b')), nombre: R(tiles[0].querySelector('.mz-nom')) } : null,
    fotos: [...document.querySelectorAll('.mz-foto img')].map(i => ({ fit: getComputedStyle(i).objectFit, w: i.getBoundingClientRect().width, h: i.getBoundingClientRect().height })),
    flotante: (e => e ? parseFloat(getComputedStyle(e).opacity) : null)(document.querySelector('.flotante'))
  };
};
const cruza = (a, c) => a && c && a.l < c.r - 1 && a.r > c.l + 1 && a.t < c.b - 1 && a.b > c.t + 1;

test('portada a 360, 390, 768, 1100 y 1440 px: sin desborde, sin solapes, textos ≥ 14 px, botones ≥ 44 px, imágenes con alt, fotos completas (contain)', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1100, 800], [1440, 900]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
      const pg = await ctx.newPage(); const errores = []; pg.on('pageerror', e => errores.push(e.message));
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
      const m = await pg.evaluate(MIDE), d = `${w}x${h}`;
      assert.deepEqual(errores, [], 'sin errores de JavaScript ' + d);
      assert.equal(m.n, 5, 'cinco recuadros ' + d);
      assert.ok(m.sw <= m.cw, `sin desborde horizontal ${m.sw} > ${m.cw} (${d})`);
      for (let i = 0; i < m.n; i++) for (let j = i + 1; j < m.n; j++) assert.ok(!cruza(m.tiles[i], m.tiles[j]), `los recuadros ${i} y ${j} no se solapan (${d})`);
      assert.equal(m.desbordaTile, 0, 'nada del texto o la foto se sale de su recuadro ' + d);
      assert.ok(!cruza(m.mosaico, m.txt), 'el mosaico no se monta sobre el texto ' + d);
      assert.ok(m.fuentesMin >= 14, `textos del mosaico ≥ 14 px (${m.fuentesMin}) ${d}`);
      assert.equal(m.sinAlt, 0, 'imágenes con alt ' + d);
      assert.ok(m.botones.every(x => x >= 44), 'botones del hero ≥ 44 px ' + d + m.botones);
      assert.ok(m.fotos.every(f => f.fit === 'contain' && f.w > 40 && f.h > 40), 'fotos completas ' + d);
      const ancho = new Set(m.tiles.slice(1).map(x => Math.round(x.w)));
      assert.ok(ancho.size <= 2, 'recuadros pequeños de ancho uniforme ' + [...ancho]);
      if (w <= 760) {
        assert.ok(m.mosaico.t > m.lq.b - 1 && m.mosaico.t > m.ver.b - 1, 'en celular el mosaico va debajo de los botones ' + d);
        assert.ok(m.lq.b <= h || h < 800, `«¡Lo quiero!» queda en la primera pantalla (${m.lq.b}) ${d}`);
        assert.ok(m.primero.cuota.b <= h, `la cuota del primer producto se ve en la primera pantalla ${d} (${m.primero.cuota.b})`);
      }
      await ctx.close();
    }
  });
});
test('celular con el aviso de cookies: la cuota del primer producto del mosaico queda sobre el aviso (o se alcanza con un scroll mínimo)', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    for (const [w, h] of [[390, 844], [360, 740]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      const pg = await ctx.newPage();
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
      const info = () => pg.evaluate(() => { const c = document.querySelector('.consent').getBoundingClientRect(); const q = document.querySelector('.mz-tile .et-cuota b').getBoundingClientRect(); return { consentT: c.top, consentH: c.height, cuotaB: q.bottom, cuotaT: q.top }; });
      let m = await info();
      assert.ok(m.consentH <= 76, 'aviso compacto');
      if (m.cuotaB > m.consentT) { await pg.evaluate(() => window.scrollBy(0, 160)); await pg.waitForTimeout(300); m = await info(); }
      assert.ok(m.cuotaT > 0 && m.cuotaB <= m.consentT, `con un scroll mínimo la cuota se ve sobre el aviso ${w}x${h}: ${JSON.stringify(m)}`);
      await ctx.close();
    }
  });
});
test('el WhatsApp flotante no tapa el mosaico: se oculta mientras está a la vista y vuelve fuera de él', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
      const pg = await ctx.newPage();
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1200);
      const op = () => pg.evaluate(() => getComputedStyle(document.querySelector('.flotante')).opacity);
      assert.equal(await op(), '0', 'oculto con el mosaico a la vista ' + w);
      await pg.evaluate(() => window.scrollTo(0, document.querySelector('#departamentos').offsetTop)); await pg.waitForTimeout(800);
      assert.equal(await op(), '1', 'visible fuera del mosaico ' + w);
      await ctx.close();
    }
  });
});
test('rotación: cada visita muestra 5 productos distintos de la visita anterior (ms_mosaico), con variedad por departamento', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
    const pg = await ctx.newPage();
    await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    let anterior = [];
    for (let visita = 0; visita < 4; visita++) {
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
      const v = await pg.evaluate(() => ({ items: [...document.querySelectorAll('.mz-tile')].map(a => a.getAttribute('data-mosaico-item')), guardado: JSON.parse(localStorage.getItem('ms_mosaico') || 'null') }));
      assert.equal(v.items.length, 5);
      assert.equal(new Set(v.items).size, 5);
      assert.ok(!v.items.includes('producto-vetado-desde-el-panel') && !v.items.includes('producto-con-foto-chica'));
      assert.equal(v.guardado.length, 5, 'ms_mosaico guardado');
      if (anterior.length) assert.ok(!v.items.some(x => anterior.includes(x)), `visita ${visita}: repite alguno de ${anterior} en ${v.items}`);
      anterior = v.items.map(s => s);
      // ms_mosaico guarda ids de producto; los usa la visita siguiente
      const ids = await pg.evaluate(() => JSON.parse(localStorage.getItem('ms_mosaico')));
      assert.equal(ids.length, 5);
    }
    await ctx.close();
  });
});
test('rotación: si el almacenamiento del navegador falla o el catálogo no carga, queda el mosaico prerenderizado y nada se rompe', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { Storage.prototype.getItem = function () { throw new Error('bloqueado'); }; Storage.prototype.setItem = function () { throw new Error('bloqueado'); }; });
    const pg = await ctx.newPage(); const errores = []; pg.on('pageerror', e => errores.push(e.message));
    await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
    assert.equal(await pg.evaluate(() => document.querySelectorAll('.mz-tile').length), 5);
    await pg.route('**/catalogo.json', rt => rt.abort());
    await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(1200);
    assert.equal(await pg.evaluate(() => document.querySelectorAll('.mz-tile').length), 5, 'sin catálogo queda el prerenderizado');
    assert.deepEqual(errores.filter(e => /mosaico|Mosaico|PORTADA/i.test(e)), []);
    await ctx.close();
  });
});
test('panel: un producto fijado con orden aparece primero en la portada prerenderizada y en la rotación; el vetado nunca', async (t) => {
  const docs = CAT.map(d => d.id === 'tv-1' ? { ...d, destacado: true, portadaOrden: 1 } : d.id === 'col-1' ? { ...d, destacado: true, portadaOrden: 2 } : d);
  docs.push(prod('vet-2', 'Otro vetado', 'Estufas', 700000, { sinPortada: true, destacado: true, portadaOrden: 1 }));
  const x = construir(docs);
  assert.equal(x.r.status, 0, x.r.stderr);
  const h = fs.readFileSync(path.join(x.raiz, 'index.html'), 'utf8');
  const t5 = [...h.matchAll(/data-mosaico-item="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(t5.slice(0, 2), ['tv-1', 'col-1']);
  assert.ok(!t5.includes('vet-2'));
  await conNavegador(t, x.raiz, async (b, base) => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
    const pg = await ctx.newPage();
    await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    for (let i = 0; i < 3; i++) {
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1200);
      const items = await pg.evaluate(() => [...document.querySelectorAll('.mz-tile')].map(a => a.getAttribute('data-mosaico-item')));
      assert.deepEqual(items.slice(0, 2), ['tv-1', 'col-1'], 'los fijados van primero, en su orden, en cada visita');
      assert.ok(!items.includes('vet-2') && !items.includes('vet-1'));
    }
    await ctx.close();
  });
  fs.rmSync(x.tmp, { recursive: true, force: true });
});

/* ---- auditoría 30/11/2026: toque justo en la rotación, tarjeta centrada y recuadros uniformes ---- */
async function paginaConCatalogoLento(b, base, ms, { previos } = {}) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(ids => { try { localStorage.setItem('ms_consent', 'no'); if (ids) localStorage.setItem('ms_mosaico', JSON.stringify(ids)); } catch (e) {} }, previos || null);
  const pg = await ctx.newPage();
  await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
  await pg.route('**/catalogo.json', async rt => { await new Promise(ok => setTimeout(ok, ms)); rt.continue(); });
  await pg.goto(base, { waitUntil: 'domcontentloaded' });
  const items = () => pg.evaluate(() => [...document.querySelectorAll('.mz-tile')].map(a => a.getAttribute('data-mosaico-item')));
  return { ctx, pg, items };
}
const PRERENDER = () => [...hero().matchAll(/data-mosaico-item="([^"]+)"/g)].map(m => m[1]);

test('rotación: SIN interacción y con el catálogo a tiempo, el mosaico sí rota (control de las pruebas siguientes)', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    const previos = PRERENDER();
    const { ctx, pg, items } = await paginaConCatalogoLento(b, base, 200, { previos });
    await pg.waitForTimeout(2500);
    const v = await items();
    assert.equal(v.length, 5);
    assert.ok(!v.some(x => previos.includes(x)), 'todos distintos de los previos: ' + v);
    await ctx.close();
  });
});
test('rotación: si el visitante ya tocó el mosaico (pointerdown, touchstart, foco o teclado) NO se reemplaza; queda lo que veía', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    const previos = PRERENDER();
    const gestos = {
      pointerdown: e => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })),
      touchstart: e => e.dispatchEvent(new Event('touchstart', { bubbles: true })),
      foco: e => e.focus(),
      teclado: e => e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    };
    for (const [nombre, gesto] of Object.entries(gestos)) {
      const { ctx, pg, items } = await paginaConCatalogoLento(b, base, 600, { previos });
      await pg.waitForSelector('.mz-tile');
      await pg.evaluate(`(${gesto.toString()})(document.querySelector('.mz-tile'))`);
      await pg.waitForTimeout(2800);
      assert.deepEqual(await items(), previos, 'tras «' + nombre + '» el mosaico no cambia');
      await ctx.close();
    }
  });
});
test('rotación: si el catálogo llega después de 1200 ms NO se reemplaza (queda el prerenderizado)', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    const previos = PRERENDER();
    const { ctx, pg, items } = await paginaConCatalogoLento(b, base, 1700, { previos });
    await pg.waitForTimeout(4200);
    assert.deepEqual(await items(), previos);
    await ctx.close();
  });
});
test('tarjeta del mosaico centrada entre 761 y 980 px (sin ~90 px vacíos a un lado) y sin desborde', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    for (const w of [761, 768, 900, 980]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
      await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
      const pg = await ctx.newPage();
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1200);
      const m = await pg.evaluate(() => { const r = document.querySelector('.hero-mosaico').getBoundingClientRect(); return { l: r.left, r: document.documentElement.clientWidth - r.right, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
      assert.ok(Math.abs(m.l - m.r) <= 2, `centrada a ${w}: izquierda ${m.l}, derecha ${m.r}`);
      assert.ok(m.sw <= m.cw, 'sin desborde a ' + w);
      await ctx.close();
    }
  });
});
test('1440 × 900: recuadros de igual alto, fotos de igual marco, precios alineados abajo, sin huecos bajo el grande y fotos con espacio', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
    const pg = await ctx.newPage();
    await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
    const m = await pg.evaluate(() => {
      const R = e => e.getBoundingClientRect(), tiles = [...document.querySelectorAll('.mz-tile')];
      return {
        altos: tiles.map(a => Math.round(R(a).height)),
        fotosPeq: tiles.slice(1).map(a => { const r = R(a.querySelector('.mz-foto')); return { w: Math.round(r.width), h: Math.round(r.height) }; }),
        preciosB: tiles.slice(1).map(a => Math.round(R(a.querySelector('.etiqueta')).bottom - R(a).top)),
        grande: (g => ({ foto: R(g.querySelector('.mz-foto')).height, tile: R(g).height, info: R(g.querySelector('.mz-info')).height }))(tiles[0]),
        mosaicoAlto: R(document.querySelector('.hero-mosaico')).height,
        fila2Precio: Math.max(...tiles.slice(2).map(a => R(a.querySelector('.etiqueta')).bottom))
      };
    });
    assert.ok(Math.max(...m.altos) - Math.min(...m.altos) <= 1, 'mismo alto en los 5 recuadros: ' + m.altos);
    assert.ok(Math.max(...m.fotosPeq.map(f => f.h)) - Math.min(...m.fotosPeq.map(f => f.h)) <= 1, 'mismo marco de foto: ' + JSON.stringify(m.fotosPeq));
    assert.ok(m.fotosPeq.every(f => f.h >= 130 && f.w >= 180), 'la foto ocupa el recuadro: ' + JSON.stringify(m.fotosPeq));
    assert.ok(Math.max(...m.preciosB.slice(-3)) - Math.min(...m.preciosB.slice(-3)) <= 1, 'precios alineados abajo en la segunda fila: ' + m.preciosB);
    assert.ok(m.grande.tile - m.grande.info <= 70, 'sin hueco grande bajo el recuadro grande: ' + JSON.stringify(m.grande));
    assert.ok(m.mosaicoAlto <= 790, 'el mosaico es compacto: ' + m.mosaicoAlto);
    assert.ok(m.fila2Precio <= 900, 'los precios de la fila de abajo se ven en 1440 × 900: ' + m.fila2Precio);
    await ctx.close();
  });
});
test('la fachada-sello es un enlace con foco visible y lleva a la sección de la tienda', async (t) => {
  await conNavegador(t, B.raiz, async (b, base) => {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 800 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
    const pg = await ctx.newPage();
    await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(1000);
    await pg.focus('.mz-tienda'); await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Tab');
    const f = await pg.evaluate(() => { const e = document.querySelector('.mz-tienda'), c = getComputedStyle(e); const i = e.querySelector('img').getBoundingClientRect(); return { activo: document.activeElement === e, outline: c.outlineStyle, ancho: c.outlineWidth, w: i.width, h: i.height }; });
    assert.ok(f.activo && f.outline !== 'none' && parseFloat(f.ancho) >= 2, 'foco visible: ' + JSON.stringify(f));
    assert.ok(f.w >= 118 && f.h >= 88, 'la foto del sello mide ≈ 120 × 90: ' + f.w + '×' + f.h);
    await pg.click('.mz-tienda'); await pg.waitForTimeout(700);
    assert.match(pg.url(), /#tienda$/);
    await ctx.close();
  });
});
