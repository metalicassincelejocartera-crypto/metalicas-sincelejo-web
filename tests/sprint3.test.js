'use strict';
// Sprint 3 «Letra, contraste y títulos» (Julio, 30/11/2026): legibilidad para todo público, incluidos los mayores.
// Todo con datos locales y un DIST temporal (no toca dist/ ni Firestore).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');
const leer = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const DIST = fs.mkdtempSync(path.join(os.tmpdir(), 's3-dist-'));
const datos = path.join(DIST, 'datos.json');
const entregasJson = path.join(DIST, 'entregas.json');
const JPG = fs.readFileSync(path.join(__dirname, 'fixtures', 'foto-1152x864.jpg'));
const foto = 'data:image/jpeg;base64,' + JPG.toString('base64');
const prod = (id, nombre, categoria, contado, credito, extra = {}) => ({ id, nombre, marca: 'mabe', categoria, contado, credito, mesesCredito: 15, imagen: foto, estado: 'activo', ...extra });
fs.writeFileSync(datos, JSON.stringify([
  prod('lavadora-prueba', 'Lavadora de prueba con un nombre bastante largo de 11 kilos semiautomática', 'Lavadoras', 860000, 1460000, { promoHoy: 700000 }),
  prod('nevera-prueba', 'Nevera de prueba', 'Neveras', 1500000, 2400000, { marca: 'haceb' }),
  prod('nevera-larga', 'Nevera Samsung No Frost Side by Side 600 litros con dispensador de agua', 'Neveras', 4500000, 6200000, { marca: 'samsung' }),
  prod('congelador-prueba', 'Congelador horizontal de prueba', 'Congeladores', 1200000, 1900000),
  prod('estufa-prueba', 'Estufa de prueba', 'Estufas', 700000, 1100000),
  prod('tv-prueba', 'Televisor de prueba', 'Televisores', 900000, 1500000),
  { id: 'sin-foto', nombre: 'Colchón sin foto', marca: 'x', categoria: 'Colchones', contado: 600000, credito: 900000, mesesCredito: 15, estado: 'activo' }
]));
fs.writeFileSync(entregasJson, JSON.stringify(['Corozal', 'Sampués', 'Sincé', 'Tolú'].map((m, i) => ({ id: 'e' + i, publicar: true, foto, municipio: m, producto: 'Nevera', fecha: '2026-11-0' + (i + 1) }))));
const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', datos, '--entregas', entregasJson], { env: { ...process.env, DIST_DIR: path.join(DIST, 'salida') }, encoding: 'utf8' });
const raiz = path.join(DIST, 'salida');
const salida = f => fs.readFileSync(path.join(raiz, f), 'utf8');
function paginas(d = raiz, acc = []) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) paginas(p, acc); else if (f.endsWith('.html')) acc.push(p); } return acc; }

test('el build de prueba termina bien', () => { assert.equal(r.status, 0, r.stderr); });

/* ---- (4) Títulos de Google ---- */
const SUFIJO = ' | Almacén Metálicas Sincelejo';
const titulo = h => /<title>([^<]*)<\/title>/.exec(h)[1].replace(/&amp;/g, '&');
test('(4) producto, búsqueda y 404 terminan en «Almacén Metálicas Sincelejo»; ninguna página generada usa la marca corta', () => {
  for (const f of ['buscar/index.html', '404.html', 'producto/nevera-prueba/index.html']) assert.ok(titulo(salida(f)).endsWith(SUFIJO), f + ' → ' + titulo(salida(f)));
  const todas = paginas();
  assert.ok(todas.length > 8);
  for (const p of todas) { const t = titulo(fs.readFileSync(p, 'utf8')); assert.ok(!/(^|[^é] )Metálicas Sincelejo\s*$/.test(t) || t.endsWith('Almacén Metálicas Sincelejo'), p + ' → ' + t); assert.ok(!/\| Metálicas Sincelejo\s*$/.test(t), p + ' → ' + t); }
});
test('(4) el título del producto cabe (≤ 65 caracteres), no corta palabras y og:title es el mismo', () => {
  for (const slug of ['nevera-prueba', 'nevera-larga', 'lavadora-prueba', 'tv-prueba']) {
    const h = salida(`producto/${slug}/index.html`), t = titulo(h);
    assert.ok(t.length <= 65, `${slug}: ${t.length} → ${t}`);
    const nombre = t.slice(0, -SUFIJO.length).replace(/ a crédito$/, '');
    const completo = /<h1>([^<]*)<\/h1>/.exec(h)[1];
    const util = (completo + ' ' + 'x').toLowerCase();
    assert.ok(nombre.length > 8, 'queda algo del nombre: ' + t);
    // cada palabra del título es una palabra completa del nombre (o de la marca/«a crédito»)
    for (const w of nombre.split(' ')) assert.ok(util.includes(w.toLowerCase()) || /^(mabe|haceb|samsung)$/i.test(w), `${slug}: palabra cortada «${w}» en ${t}`);
    assert.equal(/property="og:title" content="([^"]*)"/.exec(h)[1].replace(/&amp;/g, '&'), t);
  }
  assert.match(titulo(salida('producto/nevera-prueba/index.html')), /^Nevera de prueba/);
});
test('(4) las fichas de producto no pierden el nombre en el JSON-LD ni en la página (solo el <title> se acorta)', () => {
  const h = salida('producto/nevera-larga/index.html');
  assert.match(h, /<h1>Nevera Samsung No Frost Side by Side 600 litros con dispensador de agua<\/h1>/);
  assert.match(h, /"name":"Nevera Samsung No Frost Side by Side 600 litros con dispensador de agua"/);
});

/* ---- (5) Texto alternativo ---- */
test('(5) toda <img> del HTML generado tiene atributo alt; la cinta de entregas es decorativa (alt vacío)', () => {
  let n = 0;
  for (const p of paginas()) for (const m of fs.readFileSync(p, 'utf8').matchAll(/<img\b[^>]*>/g)) { n++; assert.match(m[0], /\salt="/, p + ' → ' + m[0].slice(0, 120)); }
  assert.ok(n > 10);
  const h = salida('index.html');
  const cinta = /<section class="cinta"[\s\S]*?<\/section>/.exec(h)[0];
  for (const m of cinta.matchAll(/<img\b[^>]*>/g)) assert.match(m[0], /\salt=""/);
});
test('(5) las redes del pie tienen nombre accesible y texto visible', () => {
  const h = salida('index.html');
  const redes = /<div class="redes">([\s\S]*?)<\/div>/.exec(h)[1];
  assert.match(redes, /aria-label="Instagram de Almacén Metálicas Sincelejo"/);
  assert.match(redes, /<span class="red-txt">Instagram<\/span>/);
  assert.ok(!/aria-label="instagram"/.test(redes));
});

/* ---- (6) index.html de la raíz del repo ---- */
test('(6) el index.html de la raíz no se publica (build solo lee public/ y publica dist/) y «Sin banco» no sale en el HTML generado', () => {
  assert.match(leer('wrangler.jsonc'), /"directory":\s*"\.\/dist"/);
  const b = leer('build.js');
  assert.ok(!/path\.join\(RAIZ, ?'index\.html'\)/.test(b), 'build.js no lee la raíz');
  for (const p of paginas()) assert.ok(!/Sin banco/i.test(fs.readFileSync(p, 'utf8')), p);
  for (const f of ['public/assets/app.js', 'public/assets/comun.js', 'public/assets/portada.js', 'public/index.html']) assert.ok(!/Sin banco/i.test(leer(f)), f);
  assert.match(leer('DESIGN.md'), /`index\.html` de la raíz/);
});

/* ---- Navegador ---- */
const contraste = (a, b) => { const L = c => { const v = c.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; const [x, y] = [L(a), L(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
async function conNavegador(t, fn) {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { return t.skip('playwright no disponible'); }
  let b; try { b = await chromium.launch({ executablePath: process.env.CHROME_PATH || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined), args: ['--no-sandbox'] }); } catch (e) { return t.skip('sin navegador'); }
  const srv = http.createServer((q, s) => {
    let f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { s.statusCode = 404; f = path.join(raiz, '404.html'); }
    s.setHeader('content-type', { '.html': 'text/html;charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f));
  });
  await new Promise(ok => srv.listen(0, ok));
  try { await fn(b, `http://localhost:${srv.address().port}`); } finally { await b.close(); srv.close(); }
}
async function abrir(b, base, ruta, w, h, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700, reducedMotion: opts.reducir ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ms_consent', 'no'); } catch (e) {} });
  await ctx.route(/fonts\.(googleapis|gstatic)/, rt => rt.abort());
  const pg = await ctx.newPage();
  await pg.goto(base + ruta, { waitUntil: 'load' });
  return { pg, ctx };
}
const ANCHOS = [[360, 740], [390, 844], [768, 1024], [1100, 800], [1440, 900]];

/* (1) Cabecera */
test('(1) celular: al bajar el buscador se oculta y al subir reaparece; «Mi pedido», WhatsApp y logo siguen a la vista; sin saltos de layout', async (t) => {
  await conNavegador(t, async (b, base) => {
    for (const [w, h] of [[360, 740], [390, 844]]) for (const ruta of ['/', '/producto/nevera-prueba/', '/categoria/neveras-y-congeladores/']) {
      const { pg, ctx } = await abrir(b, base, ruta, w, h);
      await pg.waitForTimeout(1800);   // que termine de acomodarse la portada (campaña, mosaico): sus propios ajustes no son de la cabecera
      const arriba = await pg.evaluate(() => { const c = document.querySelector('.cabecera').getBoundingClientRect(), s = document.querySelector('.buscador').getBoundingClientRect(); return { h: c.height, sTop: s.top, sOp: getComputedStyle(document.querySelector('.buscador')).opacity }; });
      assert.equal(arriba.sOp, '1', 'arriba el buscador se ve igual que antes');
      assert.ok(arriba.sTop > 0 && arriba.h > 100, `arriba: cabecera completa ${JSON.stringify(arriba)}`);
      await pg.evaluate(() => { window.__cls = 0; window.__t0 = performance.now(); window.__fuentes = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput && e.startTime > window.__t0) { window.__cls += e.value; window.__fuentes.push((e.sources || []).map(x => x.node && (x.node.className || x.node.nodeName)).join(',')); } }).observe({ type: 'layout-shift' }); });
      // La clase de la cabecera recogida no cambia el layout: misma altura de página y mismo lugar del contenido
      const igual = await pg.evaluate(() => { const m = () => [document.documentElement.scrollHeight, document.querySelector('main').getBoundingClientRect().top + window.scrollY, document.querySelector('.cabecera').offsetHeight]; const a = m(); document.body.classList.add('cab-baja'); const c = m(); document.body.classList.remove('cab-baja'); return [a, c]; });
      assert.deepEqual(igual[1], igual[0], `${ruta} ${w}: recoger la cabecera no mueve nada`);
      await pg.evaluate(() => window.scrollTo(0, 900)); await pg.waitForTimeout(150); await pg.evaluate(() => window.scrollTo(0, 1100)); await pg.waitForTimeout(600);
      const abajo = await pg.evaluate(() => {
        const bus = document.querySelector('.buscador'), cab = document.querySelector('.cabecera');
        const vis = parseFloat(getComputedStyle(cab, '::before').height);
        const q = s => { const e = document.querySelector(s).getBoundingClientRect(); return { t: e.top, b: e.bottom }; };
        return { op: getComputedStyle(bus).opacity, pe: getComputedStyle(bus).pointerEvents, vis, pedido: q('.acciones .btn-cot'), wa: q('.acciones .btn-wa'), marca: q('.cabecera .marca'), alto: document.documentElement.scrollHeight, cls: window.__cls, fuentes: window.__fuentes, y: document.querySelector('main').getBoundingClientRect().top + window.scrollY };
      });
      assert.equal(abajo.op, '0', `${ruta} ${w}: buscador oculto al bajar`);
      assert.equal(abajo.pe, 'none');
      assert.ok(abajo.vis <= 72 && abajo.vis >= 50, `barra visible baja a ${abajo.vis}px (antes ${arriba.h})`);
      for (const k of ['pedido', 'wa', 'marca']) assert.ok(abajo[k].t >= 0 && abajo[k].b <= abajo.vis + 2, `${k} dentro de la barra fija ${JSON.stringify(abajo[k])}`);
      assert.ok(abajo.cls < 0.01, 'CLS ' + abajo.cls + ' ' + JSON.stringify(abajo.fuentes));
      // subir un poco: reaparece
      await pg.evaluate(() => window.scrollTo(0, 1000)); await pg.waitForTimeout(600);
      assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('.buscador')).opacity), '1', 'al subir reaparece');
      // «Mi pedido» sigue siendo botón alcanzable
      assert.ok(await pg.evaluate(() => { const bt = document.querySelector('.acciones .btn-cot'), r = bt.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest('.btn-cot') === bt; }));
      await ctx.close();
    }
  });
});
test('(1) teclado: enfocar el buscador con la cabecera recogida la vuelve a mostrar', async (t) => {
  await conNavegador(t, async (b, base) => {
    const { pg, ctx } = await abrir(b, base, '/', 390, 844);
    await pg.evaluate(() => window.scrollTo(0, 1200)); await pg.waitForTimeout(500);
    assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('.buscador')).opacity), '0');
    await pg.focus('#q'); await pg.waitForTimeout(500);
    assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('.buscador')).opacity), '1');
    const r = await pg.evaluate(() => { const e = document.querySelector('#q').getBoundingClientRect(); return { t: e.top, b: e.bottom }; });
    assert.ok(r.t >= 0 && r.b <= 120);
    await ctx.close();
  });
});
test('(1) con «reducir movimiento» la cabecera cambia sin animación; en 768, 1100 y 1440 no se recoge', async (t) => {
  await conNavegador(t, async (b, base) => {
    let { pg, ctx } = await abrir(b, base, '/', 390, 844, { reducir: true });
    const dur = await pg.evaluate(() => [getComputedStyle(document.querySelector('.buscador')).transitionDuration, getComputedStyle(document.querySelector('.cabecera'), '::before').transitionDuration]);
    for (const d of dur) assert.ok(d.split(',').every(x => parseFloat(x) === 0), 'sin transición: ' + dur);
    await ctx.close();
    for (const [w, h] of [[768, 1024], [1100, 800], [1440, 900]]) {
      ({ pg, ctx } = await abrir(b, base, '/', w, h));
      await pg.evaluate(() => window.scrollTo(0, 1500)); await pg.waitForTimeout(500);
      assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('.buscador')).opacity), '1', w + ' px: buscador siempre visible');
      assert.ok(await pg.evaluate(() => document.querySelector('.buscador').getBoundingClientRect().top >= 0));
      await ctx.close();
    }
  });
});

/* (2) Cuota y contado */
test('(2) cuota y contado: mínimo 14 px y contraste ≥ 4.5:1 (calculado) en tarjetas, mosaico de portada, rejilla de departamento y ficha, en 5 anchos', async (t) => {
  await conNavegador(t, async (b, base) => {
    const SEL = '.et-cuota span, .et-contado, .et-contado b, .et-contado s, .et-cuota b, .caja-precio .credito small, .caja-precio .credito span, .contado-l, .contado-l span, .franja-cuotas, .depto-txt small, .mz-info .sin-banco';
    for (const [w, h] of ANCHOS) for (const ruta of ['/', '/categoria/neveras-y-congeladores/', '/producto/nevera-prueba/']) {
      const { pg, ctx } = await abrir(b, base, ruta, w, h);
      if (ruta.includes('categoria')) await pg.waitForSelector('.tarjeta .etiqueta', { timeout: 5000 });
      await pg.waitForTimeout(600);
      const m = await pg.evaluate((SEL) => {
        const pc = s => { const x = /rgba?\(([^)]+)\)/.exec(s)[1].split(',').map(Number); return { c: x.slice(0, 3), a: x.length > 3 ? x[3] : 1 }; };
        const fondo = el => { let e = el; while (e) { const c = pc(getComputedStyle(e).backgroundColor); if (c.a > 0.99) return c.c; if (c.a > 0) return null; e = e.parentElement; } return [255, 255, 255]; };
        return [...document.querySelectorAll(SEL)].filter(e => e.getClientRects().length && e.textContent.trim()).map(e => { const cs = getComputedStyle(e); return { s: e.className || e.tagName, txt: e.textContent.trim().slice(0, 30), px: parseFloat(cs.fontSize), col: pc(cs.color).c, bg: fondo(e), op: cs.opacity }; });
      }, SEL);
      assert.ok(m.length > 0, `${ruta} ${w}: hay etiquetas de precio`);
      for (const e of m) {
        // los números grandes (cuota) se miden también: son más grandes que 14 px
        assert.ok(e.px >= 14, `${ruta} ${w}px: «${e.txt}» (${e.s}) ${e.px}px < 14`);
        if (e.bg) assert.ok(contraste(e.col, e.bg) >= 4.5, `${ruta} ${w}px: «${e.txt}» (${e.s}) contraste ${contraste(e.col, e.bg).toFixed(2)}`);
        assert.equal(e.op, '1');
      }
      await ctx.close();
    }
  });
});
test('(2) los precios no rompen el diseño: sin desbordes horizontales en 5 anchos', async (t) => {
  await conNavegador(t, async (b, base) => {
    for (const [w, h] of ANCHOS) for (const ruta of ['/', '/categoria/neveras-y-congeladores/', '/producto/nevera-larga/']) {
      const { pg, ctx } = await abrir(b, base, ruta, w, h);
      await pg.waitForTimeout(600);
      const o = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, malos: [...document.querySelectorAll('.etiqueta, .mz-info, .caja-precio')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className) }));
      assert.ok(o.sw <= o.cw + 1, `${ruta} ${w}: desborde horizontal ${o.sw} > ${o.cw}`);
      assert.deepEqual(o.malos, [], `${ruta} ${w}`);
      await ctx.close();
    }
  });
});

/* (3) Objetivos táctiles */
test('(3) celular: enlaces y objetivos táctiles de al menos 44 px de alto (Ver entregas, teléfono, subcategorías, migas, pie, redes)', async (t) => {
  await conNavegador(t, async (b, base) => {
    const casos = [
      ['/', ['.cinta-fin a', '.franja a[href^="tel:"]', '.pie a', '.redes a', '.enlace', '.mz-tienda']],
      ['/categoria/neveras-y-congeladores/', ['.subcat', '.migas a', '.pie a']],
      ['/producto/nevera-prueba/', ['.migas a', '.btn-ver']]
    ];
    for (const [ruta, sels] of casos) {
      const { pg, ctx } = await abrir(b, base, ruta, 390, 844);
      await pg.waitForTimeout(700);
      for (const s of sels) {
        const hs = await pg.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && !e.closest('[aria-hidden="true"]')).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.height * 10) / 10, (e.textContent || '').trim().slice(0, 24)]; }), s);
        assert.ok(hs.length > 0, `${ruta}: no hay «${s}»`);
        for (const [alto, txt] of hs) assert.ok(alto >= 43.9, `${ruta} «${s}» «${txt}» mide ${alto}px de alto`);
      }
      await ctx.close();
    }
  });
});
test('(3) las áreas de toque ampliadas no mueven el aspecto del pie ni dejan huecos entre enlaces', () => {
  const c = leer('public/assets/styles.css');
  assert.match(c, /\.pie ul a\{[^}]*min-height:44px/);
  assert.match(c, /\.migas a\{[^}]*min-height:44px/);
  assert.match(c, /\.subcat\{[^}]*min-height:44px/);
});

/* Hallazgo de esta revisión: una línea suelta en styles.css (resto de la regla del sello viejo) hacía que el navegador descartara la regla de la cinta de entregas: texto lila claro sobre fondo blanco */
test('la cinta «Entregado hace poco en» tiene su fondo azul oscuro y su texto se lee (≥ 4.5:1); styles.css sin declaraciones sueltas', async (t) => {
  const c = leer('public/assets/styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
  let n = 0, linea = 1; for (const ch of c) { if (ch === '{') n++; if (ch === '}') { n--; assert.ok(n >= 0, 'llave de cierre de más cerca de la línea ' + linea); } if (ch === '\n') linea++; }
  assert.equal(n, 0, 'llaves balanceadas');
  await conNavegador(t, async (b, base) => {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const { pg, ctx } = await abrir(b, base, '/', w, h);
      const m = await pg.evaluate(() => { const pc = s => /rgba?\(([^)]+)\)/.exec(s)[1].split(',').map(Number); const e = document.querySelector('.cinta'); return { bg: pc(getComputedStyle(e).backgroundColor), col: pc(getComputedStyle(e.querySelector('.cinta-cab')).color), px: parseFloat(getComputedStyle(e.querySelector('.cinta-cab')).fontSize), li: pc(getComputedStyle(e.querySelector('.cinta-pista li b')).color) }; });
      assert.ok(m.bg[3] === undefined || m.bg[3] > 0.99, 'la cinta tiene fondo');
      assert.ok(contraste(m.col.slice(0, 3), m.bg.slice(0, 3)) >= 4.5, 'contraste del rótulo ' + contraste(m.col.slice(0, 3), m.bg.slice(0, 3)));
      assert.ok(m.px >= 13, 'rótulo de la cinta ≥ 13 px: ' + m.px);
      await ctx.close();
    }
  });
});
