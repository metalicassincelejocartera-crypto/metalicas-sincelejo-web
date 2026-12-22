'use strict';
// Textos, televisores y opiniones (Julio, 22/12/2026): nada de notas internas a la vista, televisores en su sitio y sin hueco de opiniones.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { quitarNotasInternas } = require('../scripts/texto.js');

test('quita las notas internas y deja el resto del texto idéntico', () => {
  const casos = [
    ['Nota: mismos precios exactos que el dispensador Olimpo de esta misma tanda — verificar que no se haya repetido la etiqueta por error.', ''],
    ['Calibre 22, 200x90x27cm, uso pesado (no tenía precio a crédito anotado)', 'Calibre 22, 200x90x27cm, uso pesado'],
    ['Modelo Capri, 4 puestos. Foto tomada al revés, leída con razonable confianza.', 'Modelo Capri, 4 puestos.'],
    ['4.2 litros (no tenía precio a crédito anotado)', '4.2 litros'],
    ['Cubierta superior tipo mostrador (ideal para atención al cliente). Trae 2 puertas', 'Cubierta superior tipo mostrador (ideal para atención al cliente). Trae 2 puertas'],
    ['Resolución4K Ultra HD (3840 × 2160 píxeles).Tecnología', 'Resolución4K Ultra HD (3840 × 2160 píxeles).Tecnología'],
    ['', '']
  ];
  for (const [a, b] of casos) assert.equal(quitarNotasInternas(a), b);
});

const DIST = fs.mkdtempSync(path.join(os.tmpdir(), 'tto-dist-'));
const datos = path.join(DIST, 'datos.json');
const prod = (id, nombre, categoria, extra = {}) => ({ id, nombre, marca: 'mabe', categoria, contado: 900000, credito: 1500000, mesesCredito: 15, estado: 'activo', ...extra });
fs.writeFileSync(datos, JSON.stringify([
  prod('tv-a', 'Televisor 40 pulgadas', 'SMART TV'), prod('tv-b', 'Televisor 50 pulgadas', 'SMART TV'),
  prod('parlante', 'Parlante', 'Audio'), prod('maquina', 'Máquina de coser', 'Máquinas de Coser'),
  prod('estufa-nota', 'Estufa con nota', 'Estufas', { desc: 'Gas natural. Foto tomada al revés, leída con razonable confianza.' })
]));
const raiz = path.join(DIST, 'salida');
const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--local', datos], { env: { ...process.env, DIST_DIR: raiz }, encoding: 'utf8' });
const salida = f => fs.readFileSync(path.join(raiz, f), 'utf8');

test('el build termina bien, avisa de las notas y no las publica en ninguna parte', () => {
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /Notas internas ocultas en 1 producto\(s\).*Estufa con nota/);
  for (const f of ['producto/estufa-nota/index.html', 'catalogo.json']) { assert.ok(!/razonable confianza/.test(salida(f)), f); assert.match(salida(f), /Gas natural\./); }
});
test('los televisores («SMART TV» en el panel) salen en «Televisores y audio» y la dirección vieja redirige', () => {
  const tv = salida('categoria/televisores-y-audio/televisores/index.html');
  assert.match(tv, /\/producto\/tv-a\//); assert.match(tv, /\/producto\/tv-b\//);
  assert.ok(!/\/producto\/tv-a\//.test(salida('categoria/mas-para-tu-hogar/index.html').split('<main')[1]));
  assert.match(salida('_redirects'), /^\/categoria\/mas-para-tu-hogar\/smart-tv\/ \/categoria\/televisores-y-audio\/televisores\/ 301$/m);
  assert.match(salida('_redirects'), /^\/categoria\/smart-tv\/ \/categoria\/televisores-y-audio\/televisores\/ 301$/m);
});
test('sin opiniones aprobadas la portada no promete opiniones ni deja un recuadro vacío', () => {
  const h = salida('index.html');
  assert.ok(!/Lo que dicen nuestros clientes|class="vacio"/.test(h));
  assert.match(h, /data-resenas hidden><\/div>/);
  assert.ok(!/p\. m\.\./.test(h));
});
