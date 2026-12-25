/* El Worker publica la web cuando hay un cambio nuevo en el panel, y solo entonces. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const codigo = fs.readFileSync(path.join(__dirname, '../worker/publicar.js'), 'utf8');
const modulo = import('data:text/javascript,' + encodeURIComponent(codigo));
const AHORA = Date.parse('2026-12-25T15:00:00Z'), hace = min => new Date(AHORA - min * 60000).toISOString();
const GANCHO = 'https://gancho.prueba/x';

async function correr({ producto = hace(600), entrega = hace(600), publicada = hace(60), gancho = GANCHO, estado = 200 }) {
  const { revisarPanel } = await modulo; const llamadas = [];
  const pedir = async (url, op) => {
    if (url === GANCHO) { llamadas.push(op.method); return new Response('{}', { status: estado }); }
    const q = JSON.parse(op.body).structuredQuery, cat = q.from[0].collectionId === 'catalogo';
    if (cat) assert.equal(q.limit, 1, 'del catálogo se lee un solo producto');
    return Response.json([{ document: { fields: cat ? { actualizado: { stringValue: producto } } : { creado: { stringValue: entrega } } } }]);
  };
  const env = { GANCHO_PUBLICAR: gancho, ASSETS: { fetch: async () => Response.json({ generado: publicada }) } };
  return { texto: await revisarPanel(env, pedir, AHORA), veces: llamadas.length };
}

test('publica con un producto o una entrega más nuevos que la web', async () => {
  assert.equal((await correr({ producto: hace(3) })).veces, 1);
  assert.equal((await correr({ entrega: hace(3) })).veces, 1);
});
test('no publica sin cambios, ya publicado, viejo o con hora futura', async () => {
  assert.equal((await correr({})).veces, 0);
  assert.equal((await correr({ producto: hace(3), publicada: hace(1) })).veces, 0);
  assert.equal((await correr({ producto: hace(45) })).veces, 0, 'a la media hora deja de insistir');
  assert.equal((await correr({ producto: hace(-20) })).veces, 0);
});
test('sin el secreto no hace nada; si el gancho falla, avisa', async () => {
  const r = await correr({ producto: hace(3), gancho: '' });
  assert.equal(r.veces, 0); assert.match(r.texto, /GANCHO_PUBLICAR/);
  await assert.rejects(correr({ producto: hace(3), estado: 500 }), /deploy hook/);
});
test('la dirección del gancho no está en el código', () => assert.ok(!/deploy_hooks\//.test(codigo)));
