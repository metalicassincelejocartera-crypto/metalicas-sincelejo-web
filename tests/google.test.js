'use strict';
// Lo que Google lee de la web: títulos y descripciones sin repetir, fechas honestas en el sitemap. Datos locales y DIST temporal.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const DIST = fs.mkdtempSync(path.join(os.tmpdir(), 'google-dist-'));
const datos = path.join(DIST, 'datos.json');
const prod = (id, nombre, categoria) => ({ id, nombre, marca: 'mabe', categoria, contado: 900000, credito: 1500000, mesesCredito: 15, estado: 'activo' });
fs.writeFileSync(datos, JSON.stringify([
  prod('aire-1', 'Aire Acondicionado 9000 BTU', 'Aires Acondicionados'),
  prod('ventilador-1', 'Ventilador de pared', 'Ventiladores'),
  ...Array.from({ length: 26 }, (_, i) => prod('nevera-' + i, `Nevera ${200 + i} litros`, 'Neveras'))
]));
const raiz = path.join(DIST, 'salida');
const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', datos], { env: { ...process.env, DIST_DIR: raiz }, encoding: 'utf8' });
const leer = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const listados = fs.existsSync(raiz) ? fs.readdirSync(path.join(raiz, 'categoria'), { recursive: true }).filter(f => f.endsWith('index.html')).map(f => leer('categoria/' + f)) : [];

test('el build de prueba termina bien', () => { assert.equal(r.status, 0, r.stderr); assert.ok(listados.length >= 5); });

test('ningún listado repite el título ni la descripción de otro', () => {
  for (const re of [/<title>([^<]*)<\/title>/, /name="description" content="([^"]*)"/]) {
    const v = listados.map(h => re.exec(h)[1]);
    assert.deepEqual(v.filter((x, i) => v.indexOf(x) !== i), []);
  }
});

test('un departamento con una categoría de su mismo nombre también nombra las otras', () => {
  assert.match(leer('categoria/aires-acondicionados/index.html'), /<h1>Aires acondicionados y ventiladores en Sincelejo<\/h1>/);
  assert.match(leer('categoria/aires-acondicionados/aires-acondicionados/index.html'), /<h1>Aires acondicionados en Sincelejo<\/h1>/);
});

test('el sitemap no inventa la fecha: sin fecha del panel no escribe lastmod', () => {
  const s = leer('sitemap.xml');
  assert.match(s, /<loc>https:\/\/metalicassincelejo\.com\/producto\/aire-1\/<\/loc>/);
  assert.ok(!s.includes('<lastmod>'));
});

test('el horario que se ve y el que lee Google dicen lo mismo (Julio, 23/12/2026): cierra al mediodía entre semana y el sábado a la 1', () => {
  const h = leer('index.html');
  assert.match(h, /<dt>Horario<\/dt><dd>Lunes a viernes, 8:00 a\. m\. a 12:00 m\. y 2:00 a 5:15 p\. m\. Sábados, 8:00 a\. m\. a 1:00 p\. m\.<\/dd>/);
  const g = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)[1])['@graph'];
  const horas = g.find(x => x.openingHoursSpecification).openingHoursSpecification.map(x => [x.dayOfWeek.length, x.opens, x.closes]);
  assert.deepEqual(horas, [[5, '08:00', '12:00'], [5, '14:00', '17:15'], [1, '08:00', '13:00']]);
  assert.ok(!h.includes('6:00 p. m.'));
});
