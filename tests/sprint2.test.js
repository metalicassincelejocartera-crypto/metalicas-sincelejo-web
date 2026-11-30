'use strict';
// Sprint 2 «Fachada real en la portada y mosaico con fotos» (Julio, 30/11/2026)
// Orden visual: fachada → producto destacado → departamentos con fotos → ofertas.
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
const JPG = fs.readFileSync(path.join(__dirname, '..', 'public', 'img', 'fachada-recorte.jpg'));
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
test('la fachada está en el HTML prerenderizado con alt descriptivo y dimensiones', () => {
  const h = salida('index.html');
  const fig = /<figure class="hero-fachada"[\s\S]*?<\/figure>/.exec(h);
  assert.ok(fig, 'figura de fachada dentro de la portada');
  assert.ok(h.indexOf('class="hero envoltura"') < h.indexOf(fig[0]) && h.indexOf(fig[0]) < h.indexOf('</section>', h.indexOf('class="portada"')), 'la fachada está dentro de la portada');
  const img = /<img src="\/img\/fachada-recorte\.jpg" alt="([^"]+)" width="(\d+)" height="(\d+)"/.exec(fig[0]);
  assert.ok(img, 'img con alt, width y height');
  assert.match(img[1], /Almacén Metálicas Sincelejo/);
  assert.match(img[1], /Avenida Okola/);
  assert.ok(img[1].length > 30, 'alt descriptivo');
  assert.ok(+img[2] > 0 && +img[3] > 0);
  assert.match(fig[0], /Avenida Okola, Sincelejo<\/figcaption>/);
  assert.ok(fs.existsSync(path.join(raiz, 'img', 'fachada-recorte.jpg')));
});
test('el sello «Más de 30 años en Sucre» está sobre la fachada, no junto al producto', () => {
  const h = salida('index.html');
  const fig = /<figure class="hero-fachada"[\s\S]*?<\/figure>/.exec(h)[0];
  assert.match(fig, /class="sello"[^>]*aria-label="Más de \d+ años en Sucre"/);
  const prodHtml = /<a class="hero-prod"[\s\S]*?<\/a>/.exec(h)[0];
  assert.ok(!prodHtml.includes('sello'));
});
test('el producto de portada sigue con cuota, «Crédito directo del almacén» y enlace', () => {
  const h = salida('index.html');
  const p = /<a class="hero-prod"[\s\S]*?<\/a>/.exec(h)[0];
  assert.match(p, /data-portada/);
  assert.match(p, /class="etiqueta grande"/);
  assert.match(p, /class="sin-banco">Crédito directo del almacén</);
});
test('siguen en la portada: titular de campaña, línea «qué vendemos», botones y franja de cuotas', () => {
  const h = salida('index.html');
  assert.match(h, /<h1 data-entrar="0">/);
  assert.match(h, /<p class="hero-vende"[^>]*>Electrodomésticos y muebles a crédito directo en Sincelejo<\/p>/);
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

/* ---- CSS: contratos de diseño ---- */
test('CSS: la fachada no depende del tamaño del archivo (object-fit y ancho de la columna) y respeta reducir movimiento', () => {
  const c = leer('public/assets/styles.css');
  const bloque = c.slice(c.indexOf('Sprint 2 (30/11/2026)'));
  assert.match(bloque, /\.hero-fachada img\{[^}]*width:100%[^}]*object-fit:cover/);
  for (const m of bloque.matchAll(/(?:^|\})\s*(\.hero-fachada(?: img)?)\{([^}]*)\}/g)) assert.ok(!/(?:^|;)\s*(?:max-)?width:\d+px/.test(m[2]), 'ningún ancho fijo en px en ' + m[1]);
  assert.match(c, /prefers-reduced-motion:reduce\)\{[\s\S]*?\.sello\{opacity:1/);
});
test('CSS: sin gradientes decorativos nuevos ni emojis en la portada y el mosaico', () => {
  const c = leer('public/assets/styles.css');
  const bloque = c.slice(c.indexOf('Sprint 2 (30/11/2026)'));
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
const MIDE = () => {
  const R = q => { const x = document.querySelector(q); if (!x) return null; const r = x.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; };
  const fs = q => { const x = document.querySelector(q); return x ? parseFloat(getComputedStyle(x).fontSize) : 0; };
  const sinAlt = [...document.images].filter(i => !i.hasAttribute('alt')).length;
  const f = document.querySelector('.hero-fachada img');
  return {
    vh: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sinAlt,
    sello: R('.hero-fachada .sello'), fach: R('.hero-fachada img'), prod: R('.hero-prod'), nombre: R('.hero-prod .hero-nombre'), h1: R('.hero-txt h1'),
    cuota: R('.hero-prod .et-cuota'), sb: R('.hero-prod .sin-banco'), lq: R('[data-wa-portada]'), ver: R('.hero-txt .ctas .btn-rojo'), franja: R('.franja-cuotas'), etiqueta: R('.hero-prod .etiqueta'),
    fsCap: fs('.hero-fachada figcaption'), fsDepto: fs('.depto-txt small'), fsFranja: fs('.franja-cuotas'),
    nat: f ? [f.naturalWidth, f.naturalHeight] : null, mostrada: f ? [f.getBoundingClientRect().width, f.getBoundingClientRect().height] : null,
    botones: [...document.querySelectorAll('.hero .btn, .depto')].map(x => { const r = x.getBoundingClientRect(); return r.height; })
  };
};
const cruza = (a, c) => a && c && a.l < c.r && a.r > c.l && a.t < c.b && a.b > c.t;

test('portada a 360, 390 y 1440 px: el sello no tapa el producto ni el titular, sin desborde horizontal, textos y botones de tamaño legible', async (t) => {
  await conNavegador(t, async (b, base) => {
    for (const [w, h] of [[360, 740], [390, 844], [1440, 900]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
      const pg = await ctx.newPage();
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' });
      await pg.waitForTimeout(1200);
      const m = await pg.evaluate(MIDE);
      const d = `${w}x${h} ` + JSON.stringify({ sello: m.sello, nombre: m.nombre, fach: m.fach });
      assert.ok(m.sello && m.fach && m.nombre, 'elementos presentes ' + d);
      assert.ok(!cruza(m.sello, m.nombre) && !cruza(m.sello, m.prod) && !cruza(m.sello, m.cuota) && !cruza(m.sello, m.sb) && !cruza(m.sello, m.h1) && !cruza(m.sello, m.lq) && !cruza(m.sello, m.ver), 'el sello no se monta sobre producto, titular ni botones ' + d);
      assert.ok(m.sello.l >= m.fach.l + m.fach.w / 2, 'el sello está en la mitad derecha de la fachada ' + d);
      assert.ok(m.sello.t <= m.fach.t + 40 && m.sello.b > m.fach.t, 'el sello está sobre la esquina superior de la fachada ' + d);
      assert.ok(!cruza(m.fach, m.prod), 'la fachada y el producto no se solapan ' + d);
      assert.ok(m.sw <= m.cw, `sin desborde horizontal ${m.sw} > ${m.cw} (${w}px)`);
      assert.equal(m.sinAlt, 0, 'imágenes con alt');
      assert.ok(m.fsCap >= 14 && m.fsDepto >= 14 && m.fsFranja >= 14, `texto ≥ 14 px ${w}: ${m.fsCap}/${m.fsDepto}/${m.fsFranja}`);
      assert.ok(m.franja, 'franja de cuotas presente');
      assert.ok(m.etiqueta && m.cuota && m.sb, 'etiqueta de cuota y «Crédito directo del almacén» presentes');
      assert.ok(m.lq.h >= 44 && m.ver.h >= 44, 'botones ≥ 44 px ' + w);
      if (w <= 760) {
        if (h >= 800) assert.ok(m.lq.b <= h, `«¡Lo quiero!» queda en la primera pantalla (${m.lq.b} ≤ ${h}) a ${w}px`);   // 390x844 es el celular que aprobó Julio; a 360x740 ya quedaba debajo antes del sprint
        assert.ok(m.cuota.b <= h, 'la cuota queda en la primera pantalla a ' + w);
        assert.ok(m.fach.t > m.lq.b - 1, 'en celular la fachada va después de los botones (no los empuja)');
      } else {
        assert.ok(m.fach.t < h * 0.5, 'en escritorio la fachada abre la portada');
        assert.ok(m.fach.b <= h, 'la fachada entera está en la primera pantalla');
        // nitidez: ancho mostrado ≤ ancho natural de la foto (sin ampliarla)
        assert.ok(m.mostrada[0] <= m.nat[0] + 1, `la fachada no se amplía: mostrada ${m.mostrada[0]} px, natural ${m.nat[0]} px`);
      }
      await ctx.close();
    }
  });
});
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
  const bloque = c.slice(c.indexOf('Sprint 2 (30/11/2026)'));
  assert.match(bloque, /\.depto-foto img\{[^}]*object-fit:contain/);
  assert.ok(!/\.depto-foto img\{[^}]*object-fit:cover/.test(bloque), 'ninguna foto del mosaico usa cover');
  assert.match(bloque, /\.depto-foto\{[^}]*background:#fff/);
  assert.match(bloque, /\.depto-foto\{[^}]*padding:1[0-4]px/);
  assert.ok(!/min-height:320px/.test(bloque), 'las grandes ya no reservan 320 px');
  assert.match(bloque, /\.depto:nth-child\(-n\+2\) \.depto-txt\{[^}]*align-content:center/);
});
test('M1 CSS: el sello no sobresale del borde derecho de la fachada', () => {
  const c = leer('public/assets/styles.css');
  const bloque = c.slice(c.indexOf('Sprint 2 (30/11/2026)'));
  assert.ok(!/\.hero-fachada \.sello\{[^}]*right:-/.test(bloque.replace(/@media \(min-width:1360px\)\{[^}]*\{[^}]*\}\s*\}/g, '')), 'sin right negativo fuera de ≥1200 px');
});
test('M6: la fachada no compite por LCP (sin fetchpriority, carga diferida) y la foto del producto sí tiene prioridad', () => {
  const h = salida('index.html');
  const fig = /<figure class="hero-fachada"[\s\S]*?<\/figure>/.exec(h)[0];
  assert.ok(!/fetchpriority/.test(fig));
  assert.match(fig, /loading="lazy"/);
  assert.match(/<a class="hero-prod"[\s\S]*?<\/a>/.exec(h)[0], /fetchpriority="high"/);
});
test('Flotante: se oculta mientras los botones del hero están visibles (script presente y regla que respeta reducir movimiento)', () => {
  const j = leer('public/assets/app.js'), c = leer('public/assets/styles.css');
  assert.match(j, /IntersectionObserver[\s\S]{0,400}\.hero \.ctas|\.hero \.ctas[\s\S]{0,400}IntersectionObserver/);
  assert.match(c, /body\.hero-btns \.flotante[^{]*\{[^}]*opacity:0/);
  assert.match(c, /prefers-reduced-motion:reduce\)\{[\s\S]*?\.flotante\{transition:none/);
});
test('navegador: mosaico sin recortes, sello dentro de la ventana de 981 a 1440 px y flotante oculto sobre los botones del hero', async (t) => {
  await conNavegador(t, async (b, base) => {
    for (const w of [981, 1024, 1100, 1200, 1280, 1359, 1360, 1440]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
      await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
      const pg = await ctx.newPage();
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(900);
      const m = await pg.evaluate(() => { const s = document.querySelector('.hero-fachada .sello').getBoundingClientRect(); return { r: s.right, l: s.left, cw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth }; });
      assert.ok(m.r <= m.cw && m.sw <= m.cw, `sello dentro de la ventana a ${w}px: ${JSON.stringify(m)}`);
      await ctx.close();
    }
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
      const pg = await ctx.newPage();
      await pg.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      await pg.goto(base, { waitUntil: 'load' }); await pg.waitForTimeout(900);
      const d = await pg.evaluate(() => [...document.querySelectorAll('.deptos .depto-foto img')].map(i => getComputedStyle(i).objectFit));
      assert.ok(d.length && d.every(x => x === 'contain'), 'fotos con contain ' + d);
      if (w <= 760) {
        const vis = () => pg.evaluate(() => getComputedStyle(document.querySelector('.flotante')).opacity);
        assert.equal(await vis(), '0', 'flotante oculto con los botones del hero a la vista');
        await pg.evaluate(() => window.scrollTo(0, document.querySelector('#departamentos').offsetTop)); await pg.waitForTimeout(700);
        assert.equal(await vis(), '1', 'flotante visible fuera de los botones del hero');
      }
      await ctx.close();
    }
  });
});
