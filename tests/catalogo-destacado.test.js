'use strict';
// «Destacado en la portada» (panel › Catálogo, tarea 59): build.js debe llevar el campo a catalogo.json, que es lo que lee la portada rotativa.
// Solo cuenta si es exactamente true. Esta prueba compila con documentos locales (sin red) en una carpeta temporal (DIST_DIR); no toca dist/.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

test('catalogo.json trae destacado=true solo para los productos marcados exactamente con true', () => {
  const RAIZ = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dest-')), docs = path.join(tmp, 'docs.json');
  fs.writeFileSync(docs, JSON.stringify([
    { id: 'nevera-a', nombre: 'Nevera A', categoria: 'Neveras', contado: 2000000, estado: 'activo', destacado: true },
    { id: 'nevera-b', nombre: 'Nevera B', categoria: 'Neveras', contado: 1900000, estado: 'activo', destacado: 'si' },
    { id: 'nevera-c', nombre: 'Nevera C', categoria: 'Neveras', contado: 1800000, estado: 'activo' }
  ]));
  const salida = path.join(tmp, 'salida');
  const r = spawnSync(process.execPath, ['build.js', '--local', docs], { cwd: RAIZ, env: { ...process.env, DIST_DIR: salida }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const lista = JSON.parse(fs.readFileSync(path.join(salida, 'catalogo.json'), 'utf8')).productos;
  const d = id => lista.find(p => p.id === id).destacado;
  assert.equal(d('nevera-a'), true); assert.equal(d('nevera-b'), false); assert.equal(d('nevera-c'), false);
});
