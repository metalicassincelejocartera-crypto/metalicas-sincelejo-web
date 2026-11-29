'use strict';
// Contrato con el bot de Ventas (repo metalicas-bot › lib/cotizacionWeb.js › detectar/leerProducto/leerLineaCotizacion).
// Los mensajes de WhatsApp que arma la web DEBEN seguir siendo reconocidos por esas expresiones. Desde el 29/11/2026 («Mi pedido») el bot
// acepta «este es mi pedido de la página web» y sigue aceptando «quiero cotizar estos productos…»; este contrato copia la regla NUEVA del bot.
// Los mensajes de WhatsApp que arma la web DEBEN seguir siendo reconocidos por esas expresiones. Si cambias un texto de mensaje, cambia primero el bot.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/assets/comun.js'), 'utf8'), ctx);
const MS = ctx.window.MS;

// --- copia de las funciones del bot (misma lógica) ---
const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const aNumero = t => { const d = String(t == null ? '' : t).replace(/[^\d]/g, ''); return d ? Number(d) : null; };
function leerProductoBot(t) {
  const bala = String(t).split(/\r?\n/).filter(l => /^\s*[•\-*]\s*\S/.test(l))[0];
  if (!bala) return null;
  const mp = String(t).match(/contado:\s*\$\s*([\d.,]+)/i);
  const mq = String(t).match(/cuota:\s*\$\s*([\d.,]+)\s*(?:x|×)\s*(\d{1,3})\s*meses/i);
  const mu = String(t).match(/\/producto\/([a-z0-9][a-z0-9-]*)\/?/i);
  return { nombre: bala.replace(/^\s*[•\-*]\s*/, ''), precio: mp ? aNumero(mp[1]) : null, cuota: mq ? aNumero(mq[1]) : null, meses: mq ? Number(mq[2]) : null, codigo: mu ? mu[1].toLowerCase() : null };
}
function leerLineaCotizacionBot(linea) {
  const s = String(linea || '').replace(/^\s*[•\-*·]\s*/, '').trim();
  const mc = s.match(/^(\d{1,3})\s*[×xX*]\s*(.+)$/); if (!mc) return null;
  const resto = mc[2], i = resto.lastIndexOf(' — '), der = i === -1 ? '' : resto.slice(i + 3);
  const mcod = String(der).match(/c[oó]d(?:igo)?\.?\s*:?\s*([a-z0-9][a-z0-9-]*)/i);
  const mp = der.match(/\$\s*([\d.,]+)\s*(?:de\s+)?contado/i);
  const mq = der.match(/\$\s*([\d.,]+)\s*(?:x|×|al mes ×?)\s*(\d{1,3})\s*meses/i);
  return { cantidad: Number(mc[1]), precio: mp ? aNumero(mp[1]) : null, cuota: mq ? aNumero(mq[1]) : null, meses: mq ? Number(mq[2]) : null, codigo: mcod ? mcod[1].toLowerCase() : null };
}

const p = { slug: 'lavadora-mabe-11-kilos', nombre: 'Lavadora Mabe 11 Kilos semiautomática', marca: 'Mabe', contado: 860000, promo: 630000, credito: 1460000, meses: 15, url: '/producto/lavadora-mabe-11-kilos/' };

test('MS.mensajeProducto existe y el bot lo reconoce como «producto» con código, precio y cuota', () => {
  assert.equal(typeof MS.mensajeProducto, 'function');
  const t = MS.mensajeProducto(p, 'https://metalicassincelejo.com');
  assert.match(norm(t), /me interesa este producto/);
  assert.match(t, /^Hola, ¡lo quiero! Me interesa este producto:/, 'empieza con la intención de compra');
  const r = leerProductoBot(t);
  assert.equal(r.codigo, 'lavadora-mabe-11-kilos');
  assert.equal(r.precio, 630000);
  assert.equal(r.cuota, 97333);
  assert.equal(r.meses, 15);
  assert.match(r.nombre, /Lavadora Mabe 11 Kilos semiautomática \(Mabe\)/);
});

test('MS.mensajeProducto sin cuota (sin crédito) sigue siendo reconocido', () => {
  const t = MS.mensajeProducto({ ...p, credito: null, meses: null }, 'https://metalicassincelejo.com');
  assert.match(norm(t), /me interesa este producto/);
  assert.equal(leerProductoBot(t).codigo, 'lavadora-mabe-11-kilos');
});

test('MS.mensajeCotizacion lo reconoce el bot como «cotización», una línea por producto con su cód.', () => {
  assert.equal(typeof MS.mensajeCotizacion, 'function');
  const items = [{ cant: 2, nombre: 'Ventilador Samurai', marca: 'Samurai', precio: 189000, cuota: 21000, meses: 10, slug: 'ven-1' }, { cant: 1, nombre: 'Estufa X', marca: '', precio: 500000, cuota: null, meses: null, slug: 'estufa-x' }];
  const t = MS.mensajeCotizacion(items, 878000);
  assert.match(norm(t), /(quiero cotizar estos productos|este es mi pedido) de la pagina web/, 'regla del bot (acepta la frase vieja y la nueva)');
  assert.match(t, /^Hola, ¡lo quiero! Este es mi pedido de la página web:/, 'la web ya no dice «cotizar»: dice pedido');
  assert.doesNotMatch(t, /cotiz/i);
  const lineas = t.split(/\r?\n/).map(leerLineaCotizacionBot).filter(Boolean);
  assert.equal(lineas.length, 2);
  assert.deepEqual(lineas.map(l => l.codigo), ['ven-1', 'estufa-x']);
  assert.deepEqual([lineas[0].cantidad, lineas[0].precio, lineas[0].cuota, lineas[0].meses], [2, 189000, 21000, 10]);
  assert.match(t, /Total de contado:\s*\$\s*878\.000/i);
});

test('el texto «cotizar este producto» (singular) NO lo reconocería el bot: no debe usarse', () => {
  assert.doesNotMatch(norm(MS.mensajeProducto(p, 'https://x.co')), /quiero cotizar este producto/);
});
