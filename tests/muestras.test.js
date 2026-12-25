/* Fotos de muestra: visibles y rotuladas, nunca mezcladas con las reales. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const { execFileSync } = require('child_process');
const raiz = path.join(__dirname, '..');
const { MUESTRAS, FUENTES } = require('../scripts/muestras.js');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, 'public/assets/comun.js'), 'utf8'), ctx);
const M = ctx.window.MS;
const base = { nombre: 'Cama', slug: 'cama', url: '/producto/cama/', marca: 'X', sub: 'Camas', contado: 1000000 };

test('cada muestra tiene su archivo y su fuente, y no sobra ninguno', () => {
  const usados = new Set(Object.values(MUESTRAS));
  const archivos = fs.readdirSync(path.join(raiz, 'public/img/muestras')).map(f => f.replace(/\.jpg$/, ''));
  assert.deepEqual([...usados].sort(), archivos.sort());
  assert.deepEqual(Object.keys(FUENTES).sort(), archivos);
});

test('la muestra lleva letrero; con foto real desaparecen las dos', () => {
  const con = M.tarjeta({ ...base, imgs: [], muestra: '/img/muestras/x.jpg' });
  assert.match(con, /es-muestra/); assert.match(con, /Foto de referencia<\/span>/);
  const real = { ...base, imgs: ['/img/p/real.jpg'], muestra: '/img/muestras/x.jpg' };
  assert.ok(!/muestra/.test(M.tarjeta(real))); assert.equal(M.notaMuestra(real), '');
  assert.match(M.tarjeta({ ...base, imgs: [] }), /Foto disponible por WhatsApp/);
});

test('build: la muestra sale en ficha y catálogo, pero no en Google, redes, mapa del sitio ni portada; al subir foto real se quita sola', () => {
  const FOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const doc = extra => ({ id: 'locker-metalico-6-puertas-deco', nombre: 'Locker metálico 6 puertas', marca: 'Deco', categoria: 'Locker', contado: 900000, credito: 1300000, mesesCredito: 12, estado: 'activo', ...extra });
  const armar = extra => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'muestras-')), datos = path.join(tmp, 'd.json'), salida = path.join(tmp, 'salida');
    fs.writeFileSync(datos, JSON.stringify([doc(extra)]));
    execFileSync(process.execPath, [path.join(raiz, 'build.js'), '--local', datos], { env: { ...process.env, DIST_DIR: salida }, stdio: 'pipe' });
    return salida;
  };
  const todos = d => fs.readdirSync(d, { recursive: true }).map(String).filter(f => /\.(html|xml|json|csv|txt)$/.test(f));
  const con = armar({}), ficha = fs.readFileSync(path.join(con, 'producto/locker-metalico-6-puertas-deco/index.html'), 'utf8');
  assert.match(ficha, /class="es-muestra" src="\/img\/muestras\/locker\.jpg"/);
  const portada = fs.readFileSync(path.join(con, 'index.html'), 'utf8');
  assert.match(portada, /<span class="depto-foto"><img src="\/img\/muestras\/locker\.jpg"[^>]*><span class="letrero-muestra">Foto de referencia<\/span>/, 'el recuadro del departamento también avisa');
  assert.match(ficha, /Domicilio gratis en Sucre y Córdoba \(en zonas con cobertura\)/);
  assert.match(ficha, /href="\/terminos-y-condiciones\/#garantia"/);
  assert.ok(portada.includes('¿Qué medios de pago reciben?'));
  assert.match(ficha, /letrero-muestra/); assert.match(ficha, /nota-muestra/);
  for (const m of ficha.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>|<meta[^>]*image[^>]*>/g)) assert.ok(!m[0].includes('/img/muestras/'), m[0].slice(0, 120));
  for (const f of todos(con).filter(f => /\.(xml|csv|txt)$/.test(f))) assert.ok(!fs.readFileSync(path.join(con, f), 'utf8').includes('/img/muestras/'), f);
  const real = armar({ imagen: FOTO });
  for (const f of todos(real)) assert.ok(!fs.readFileSync(path.join(real, f), 'utf8').includes('/img/muestras/'), f);
});
