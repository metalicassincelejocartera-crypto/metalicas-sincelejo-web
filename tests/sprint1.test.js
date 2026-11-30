'use strict';
// Sprint 1 «Que se entienda y se pueda comprar» (Julio, 30/11/2026)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const leer = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/* ---- (5) texto de especificaciones ---- */
const { normalizarTexto } = require('../scripts/texto.js');
test('normalizarTexto: «DobleTina-carga supeior» → «Doble tina, carga superior»', () => {
  assert.equal(normalizarTexto('DobleTina-carga supeior'), 'Doble tina, carga superior');
  assert.equal(normalizarTexto('DobleTina-Carga Supeior'), 'Doble tina, carga superior');
  assert.equal(normalizarTexto('Carga Supeior-Doble Tina'), 'Carga Superior-Doble Tina');
});
test('normalizarTexto: errores reales de tecleo se corrigen (solo la palabra, respetando mayúscula inicial)', () => {
  assert.equal(normalizarTexto('Espejo-2 Puertas-2 Gabetas'), 'Espejo-2 Puertas-2 Gavetas');
  assert.equal(normalizarTexto('Comprensor potente-Funcion Dual'), 'Compresor potente-Funcion Dual');
  assert.equal(normalizarTexto('Tapa de vidrio-Exibidor'), 'Tapa de vidrio-Exhibidor');
  assert.equal(normalizarTexto('Horinzontal-Bajo Consumo'), 'Horizontal-Bajo Consumo');
  assert.equal(normalizarTexto('Congelador o renfrigerador Dual'), 'Congelador o refrigerador Dual');
});
test('normalizarTexto: texto sin una corrección explícita se devuelve IDÉNTICO (marcas, guiones, mayúsculas, comas)', () => {
  for (const t of [
    'iPhone 15 Pro', 'SmartThings compatible', 'WiFi', 'MicroOndas', 'Bluetooth-USB', 'Plancha Anti-adherente',
    'Colchón semi-ortopédico Doble-Pillow', 'Cama-doble ortopédica', 'Mesa de Noche-Madera Roble',
    'Lavadora LG 11 kg', 'Nevera No Frost 110V', 'Wi-Fi integrado, Smart TV',
    'Lavadora LG de 18 kilos', 'Nevera No Frost Samsung', 'Televisor LED 43" Smart TV', 'Cama doble - con base', 'Wi-Fi integrado',
    'Doble Tina-Carga Superior', '2 Puertas-2 Gavetas-Caja Seguridad', 'Google TV-1080p-HDMI-TDT-SMARTV', ''
  ]) assert.equal(normalizarTexto(t), t);
});
test('normalizarTexto: tolera valores que no son texto', () => { assert.equal(normalizarTexto(null), ''); assert.equal(normalizarTexto(undefined), ''); });

/* ---- (7) DIST_DIR: nunca se borra la raíz del repo, «/» ni nada fuera de la carpeta temporal ---- */
const { validarDist } = require('../scripts/dist.js');
test('validarDist: rechaza la raíz del repo, «/», rutas fuera de tmp y los padres de la raíz; acepta rutas bajo tmp', () => {
  const raiz = path.resolve(__dirname, '..'), tmp = os.tmpdir();
  for (const mala of [raiz, '/', path.dirname(raiz), tmp, path.join(raiz, 'dist'), path.join(raiz, 'public'), path.join(os.homedir(), 'x')])
    assert.throws(() => validarDist(mala, raiz, tmp), /DIST_DIR/, mala);
  assert.equal(validarDist(path.join(tmp, 's1-x', 'salida'), raiz, tmp), path.join(tmp, 's1-x', 'salida'));
});
test('build.js con DIST_DIR fuera de tmp termina con error y no borra nada', () => {
  const fuera = fs.mkdtempSync(path.join(__dirname, 'fuera-de-tmp-'));
  fs.writeFileSync(path.join(fuera, 'centinela.txt'), 'x');
  try {
    const rr = spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', path.join(__dirname, '..', 'package.json')], { env: { ...process.env, DIST_DIR: fuera }, encoding: 'utf8' });
    assert.notEqual(rr.status, 0); assert.match(rr.stderr, /DIST_DIR/);
    assert.ok(fs.existsSync(path.join(fuera, 'centinela.txt')), 'el centinela sigue ahí');
  } finally { fs.rmSync(fuera, { recursive: true, force: true }); }
});

/* ---- build con datos locales (no toca dist/ real ni Firestore) ---- */
const DIST = fs.mkdtempSync(path.join(os.tmpdir(), 's1-dist-'));
const datos = path.join(DIST, 'datos.json');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
fs.writeFileSync(datos, JSON.stringify([
  { id: 'lavadora-prueba', nombre: 'Lavadora de prueba 11 kilos', marca: 'mabe', categoria: 'Lavadoras', contado: 860000, credito: 1460000, mesesCredito: 15, desc: 'DobleTina-carga supeior', imagen: PNG, promoHoy: 700000, estado: 'activo' },
  { id: 'nevera-prueba', nombre: 'Nevera de prueba', marca: 'haceb', categoria: 'Neveras', contado: 1500000, credito: 2400000, mesesCredito: 15, estado: 'activo' }
]));
const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', datos], { env: { ...process.env, DIST_DIR: path.join(DIST, 'salida') }, encoding: 'utf8' });
const salida = f => fs.readFileSync(path.join(DIST, 'salida', f), 'utf8');

test('el build de prueba termina bien', () => { assert.equal(r.status, 0, r.stderr); });

test('(5) la ficha muestra «Doble tina, carga superior»', () => {
  const h = salida('producto/lavadora-prueba/index.html');
  assert.match(h, /Doble tina, carga superior/); assert.ok(!h.includes('DobleTina'));
  assert.ok(!salida('catalogo.json').includes('DobleTina'));
});

test('(5) el título de departamentos y categorías termina en «Almacén Metálicas Sincelejo»', () => {
  const dir = path.join(DIST, 'salida', 'categoria');
  let n = 0;
  (function rec(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) rec(p); else if (f === 'index.html') { n++; const t = /<title>([^<]*)<\/title>/.exec(fs.readFileSync(p, 'utf8'))[1]; assert.match(t, /Almacén Metálicas Sincelejo$/, p + ' → ' + t); } } })(dir);
  assert.ok(n >= 2);
});

test('(1) la portada dice qué se vende, fuera del titular de la campaña (la pastilla «Crédito directo del almacén» de cada recuadro con cuota la prueba tests/mosaico-pagina.test.js)', () => {
  const h = salida('index.html');
  const hero = h.slice(h.indexOf('class="hero envoltura"'));
  assert.match(hero, /<p class="hero-vende"[^>]*>Electrodomésticos y muebles a crédito directo en Sincelejo<\/p>/);
  assert.ok(!/<h1[^>]*>[^<]*Electrodomésticos y muebles/.test(h), 'el H1 es de la campaña');
});

test('(4) «¡Lo quiero!» es la acción principal igual en la barra fija y en el botón grande; «Agregar a mi pedido» es secundaria', () => {
  const h = salida('producto/lavadora-prueba/index.html');
  assert.match(h, /<div class="barra-compra">[\s\S]*¡Lo quiero!<\/a><\/div>/);
  assert.match(h, /#i-wa"\/><\/svg>¡Lo quiero!<\/a><button class="btn btn-sec"[^>]*data-agregar="lavadora-prueba">Agregar a mi pedido<\/button>/);
  assert.ok(!/>Lo quiero</.test(h), 'sin la variante sin signos');
  assert.ok(!/Escribir por WhatsApp/.test(h));
});

/* ---- (2) cookies, (3) Mi pedido, (4) estilos: contratos del código ---- */
test('(2) el aviso de cookies es una franja delgada con «Aceptar» claro y «Solo necesarias» como enlace', () => {
  const h = leer('public/index.html');
  assert.match(h, /<button class="btn btn-azul" type="button" data-consent-si>Aceptar<\/button><button class="enlace-sec" type="button" data-consent-no>Solo necesarias<\/button>/);
  const a = leer('public/assets/app.js');
  assert.match(a, /data-consent-si[\s\S]*ms_consent', 'si'[\s\S]*activarMedicion\(\)/, 'Aceptar sigue activando la medición');
  assert.match(a, /data-consent-no[\s\S]*ms_consent', 'no'/);
  assert.match(a, /classList\.(add|toggle)\('hay-consent'/, 'el body sabe cuándo el aviso está visible (sube el botón de WhatsApp)');
  assert.match(leer('public/assets/styles.css'), /body\.hay-consent \.flotante/);
});

test('(3) «Mi pedido» se ve con texto en celular (el texto del botón de pedido ya no se oculta)', () => {
  const c = leer('public/assets/styles.css');
  assert.ok(!/\.acciones \.txt\{display:none\}/.test(c), 'no se ocultan todos los textos de acciones');
  assert.match(c, /\.acciones \.btn-wa \.txt\{display:none\}/);
  assert.ok(!/«?cotizaci[oó]n»?<\/span>/i.test(leer('public/index.html').match(/<button class="btn btn-cot"[\s\S]*?<\/button>/)[0]));
});

test('(4) «Agregar a mi pedido» es de contorno en tarjetas', () => {
  assert.match(leer('public/assets/styles.css'), /\.tarjeta \.agregar\{[^}]*background:(#fff|transparent)/);
});

test('texto mínimo 14 px en lo importante y objetivos de 44 px en lo nuevo', () => {
  const c = leer('public/assets/styles.css');
  assert.match(c, /\.consent \.btn\{[^}]*min-height:44px/);
  assert.match(c, /\.enlace-sec\{[^}]*min-height:44px/);
});

/* ---- Correcciones de auditoría (30/11/2026): aviso de cookies compacto, toast y medición ---- */
test('cookies en celular: franja compacta, «Solo necesarias» de 44 px sin márgenes negativos y con foco visible', () => {
  const c = leer('public/assets/styles.css');
  const movil = c.slice(c.indexOf('@media (max-width:760px){\n  .hero-txt>p.hero-vende'));
  assert.ok(movil.length > 100);
  assert.ok(!/\.consent[^{}]*\{[^}]*margin:[^;}]*-\d/.test(c), 'ninguna regla de .consent usa márgenes negativos');
  assert.ok(!/\.consent \.enlace-sec\{[^}]*margin:/.test(c), 'el enlace no se corre con márgenes');
  assert.match(c, /\.enlace-sec\{[^}]*min-height:44px/);
  assert.match(c, /\.consent \.enlace-sec:focus-visible\{[^}]*outline:[^;}]*solid/, 'foco visible propio en el aviso oscuro');
  assert.match(movil, /\.consent\{[^}]*grid-template-columns:1fr auto auto/, 'texto + «Solo necesarias» + «Aceptar» en una sola fila');
});
test('ficha en celular: toast sobre la barra de compra y el aviso, sin espacio muerto doble', () => {
  const c = leer('public/assets/styles.css');
  assert.match(c, /body\[data-pagina="producto"\]\.hay-consent \.toast\{[^}]*bottom:calc\(68px \+ env\(safe-area-inset-bottom\) \+ var\(--consent-h[^)]*\) \+ 12px\)/);
  assert.match(c, /body\[data-pagina="producto"\]\.hay-consent\{[^}]*padding-bottom:0/, 'sin el padding doble: la barra de compra ya tiene su espacio en main');
  assert.match(c, /body\[data-pagina="producto"\]\.hay-consent main\{[^}]*padding-bottom:calc\(84px \+ var\(--consent-h/);
});
test('app.js mide el aviso con ResizeObserver mientras está visible', () => {
  const a = leer('public/assets/app.js');
  assert.match(a, /new ResizeObserver\(/);
  assert.match(a, /\.observe\(c\)/);
  assert.match(a, /\.disconnect\(\)/, 'deja de observar al ocultarse');
});
// La prueba «portada en celular con el aviso de cookies» pasó a tests/mosaico-pagina.test.js (ahora la cuota que debe verse es la del primer producto del mosaico).
