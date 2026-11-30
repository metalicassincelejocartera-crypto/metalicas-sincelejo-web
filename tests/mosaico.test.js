'use strict';
// Mosaico de productos reales de la portada (Julio, 30/11/2026): selección automática de las mejores fotos + control desde el panel.
// Aquí van las reglas puras (portada.js › seleccionarMosaico), la medición de fotos y la huella. El HTML y el navegador, en tests/mosaico-pagina.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['config.js', 'comun.js', 'portada.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/assets', f), 'utf8'), ctx);
const P = ctx.window.PORTADA, M = ctx.window.MS;
const fijo = () => 0.5;   // sin azar: la clasificación es estable

// Producto sintético: foto buena (800x800, 90 KB), crédito confirmado, sin oferta
const prod = (id, dept, extra) => Object.assign({
  id, slug: id, nombre: 'Producto ' + id, dept, url: '/producto/' + id + '/', imgs: ['/img/p/' + id + '.jpg'],
  ancho: 800, alto: 800, bytes: 90000, contado: 1000000, credito: 1500000, meses: 15, estimado: false, promo: null
}, extra || {});
const ids = l => l.map(p => p.id);

/* ---------- calidad de la foto ---------- */
test('calidadFoto: lado menor < LADO_MIN, proporción extrema y peso ínfimo o excesivo son «mala»; los umbrales salen de P.MOSAICO', () => {
  const U = P.MOSAICO;
  assert.equal(P.calidadFoto(prod('a', 'X')), 'buena');
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: 900, alto: U.LADO_MIN - 1 })), 'mala');
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: 600, alto: U.LADO_MIN })), 'buena', 'justo en el umbral (nevera vertical de 338 × 600 del panel entra)');
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: 338, alto: 600 })), 'buena');
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: U.LADO_MAYOR_MIN - 1, alto: U.LADO_MAYOR_MIN - 1 })), 'mala', 'el lado mayor debe acercarse a los 600 px del panel');
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: 1200, alto: 500 })), 'mala', 'más de 2:1 ancho');
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: 500, alto: 1200 })), 'mala', 'más de 2:1 alto');
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: 1000, alto: 500 })), 'buena', 'justo 2:1');
  assert.equal(P.calidadFoto(prod('a', 'X', { bytes: U.BYTES_MIN - 1 })), 'mala');
  assert.equal(P.calidadFoto(prod('a', 'X', { bytes: U.BYTES_MAX + 1 })), 'mala');
});
test('calidadFoto: sin ancho, alto o peso la calidad es «desconocida» (no se descarta)', () => {
  assert.equal(P.calidadFoto(prod('a', 'X', { ancho: undefined })), 'desconocida');
  assert.equal(P.calidadFoto(prod('a', 'X', { alto: null })), 'desconocida');
  assert.equal(P.calidadFoto(prod('a', 'X', { bytes: undefined })), 'desconocida');
  assert.equal(P.calidadFoto({ id: 'z', imgs: ['/x.jpg'] }), 'desconocida');
});

/* ---------- selección automática ---------- */
const deptos = ['Neveras', 'Lavadoras', 'Estufas', 'Televisores', 'Colchones', 'Camas'];
test('descarta las fotos de baja calidad y los productos sin foto o inactivos de foto', () => {
  const buenos = deptos.slice(0, 5).map((d, i) => prod('b' + i, d));
  const malos = [prod('chica', 'Camas', { ancho: 300, alto: 300 }), prod('larga', 'Camas', { ancho: 2000, alto: 500 }), prod('pesada', 'Camas', { bytes: 2e6 }), prod('vacia', 'Camas', { bytes: 100 }), prod('sinfoto', 'Camas', { imgs: [] })];
  const sel = P.seleccionarMosaico(malos.concat(buenos), { azar: fijo });
  assert.deepEqual(ids(sel).sort(), ['b0', 'b1', 'b2', 'b3', 'b4']);
});
test('prefiere oferta ≥ 10 %, crédito confirmado, más de una foto y foto más grande (con variedad por departamento aparte)', () => {
  const lista = [
    prod('oferta', 'Neveras', { promo: 800000 }),
    prod('estimado', 'Lavadoras', { estimado: true }),
    prod('confirmado', 'Estufas'),
    prod('dosfotos', 'Televisores', { imgs: ['/a.jpg', '/b.jpg'] }),
    prod('grande', 'Colchones', { ancho: 1200, alto: 1200 }),
    prod('chica', 'Camas', { ancho: 520, alto: 520, estimado: true }),
  ];
  const sel = ids(P.seleccionarMosaico(lista, { azar: fijo }));
  assert.equal(sel.length, 5);
  assert.ok(sel.includes('oferta') && sel.includes('dosfotos') && sel.includes('confirmado') && sel.includes('grande'));
  assert.ok(!sel.includes('chica'), 'la peor (estimada, foto chica, una foto) queda fuera');
  assert.equal(sel[0], 'oferta', 'la mejor va primero (será el recuadro grande)');
});
test('un artículo de precio alto (PRECIO_REF) suma frente a uno barato de igual foto', () => {
  const lista = [prod('barato', 'A', { contado: P.MOSAICO.PRECIO_REF - 1, credito: 600000 }), prod('caro', 'B', { contado: P.MOSAICO.PRECIO_REF })];
  assert.deepEqual(ids(P.seleccionarMosaico(lista, { n: 1, azar: fijo })), ['caro']);
});
test('un descuento menor al umbral no suma como oferta', () => {
  const lista = [prod('poco', 'Neveras', { promo: 950000 }), prod('mucho', 'Lavadoras', { promo: 850000 })];
  assert.deepEqual(ids(P.seleccionarMosaico(lista, { n: 1, azar: fijo })), ['mucho']);
});
test('variedad: máximo un producto por departamento mientras haya departamentos para llenar los 5', () => {
  const lista = [];
  deptos.forEach((d, i) => lista.push(prod('d' + i, d)));
  for (let k = 0; k < 4; k++) lista.push(prod('extra' + k, 'Neveras', { promo: 700000, imgs: ['/a.jpg', '/b.jpg'], ancho: 1200, alto: 1200 }));   // mejores, pero todas de Neveras
  const sel = P.seleccionarMosaico(lista, { azar: fijo });
  assert.equal(sel.length, 5);
  assert.equal(new Set(sel.map(p => p.dept)).size, 5, 'cinco departamentos distintos: ' + sel.map(p => p.dept));
  assert.equal(sel.filter(p => p.dept === 'Neveras').length, 1);
  assert.equal(sel[0].dept, 'Neveras', 'y la nevera elegida es una de las mejores');
  assert.match(sel[0].id, /^extra/);
});
test('si hay menos de 5 departamentos, se completa con los mejores aunque repitan departamento', () => {
  const lista = [prod('a1', 'A'), prod('a2', 'A'), prod('a3', 'A'), prod('b1', 'B'), prod('b2', 'B'), prod('b3', 'B')];
  const sel = P.seleccionarMosaico(lista, { azar: fijo });
  assert.equal(sel.length, 5);
  assert.equal(new Set(ids(sel)).size, 5, 'sin repetir productos');
});
test('rota: no repite los de la visita anterior cuando hay suficientes otros, y mantiene la variedad', () => {
  const lista = [];
  for (let i = 0; i < 12; i++) lista.push(prod('p' + i, deptos[i % 6], { promo: i % 2 ? 800000 : null }));
  const g = P.grupoMosaico(lista);
  let ultimo = [];
  for (let visita = 0; visita < 6; visita++) {
    const sel = P.seleccionarMosaico(g, { ultimo, azar: Math.random });
    assert.equal(sel.length, 5);
    assert.equal(new Set(ids(sel)).size, 5);
    assert.ok(!sel.some(p => ultimo.includes(p.id)), `visita ${visita}: repite alguno de ${ultimo}`);
    assert.equal(new Set(sel.map(p => p.dept)).size, 5, 'variedad por departamento');
    ultimo = ids(sel);
  }
});
test('rota aunque haya pocos candidatos: si no alcanzan los «nuevos», completa con los de antes (nunca deja el mosaico corto)', () => {
  const lista = ['a', 'b', 'c', 'd', 'e', 'f'].map((x, i) => prod(x, 'D' + i));
  const sel = P.seleccionarMosaico(lista, { ultimo: ['a', 'b', 'c', 'd', 'e'], azar: fijo });
  assert.equal(sel.length, 5);
  assert.ok(ids(sel).includes('f'), 'entra el que no se vio');
});
test('menos de 5 candidatos: muestra los que hay; 0 candidatos: lista vacía (la portada sigue sin mosaico)', () => {
  assert.equal(P.seleccionarMosaico([prod('a', 'A'), prod('b', 'B'), prod('c', 'C')], { azar: fijo }).length, 3);
  assert.equal(P.seleccionarMosaico([prod('a', 'A', { imgs: [] }), prod('b', 'B', { ancho: 100, alto: 100 })], { azar: fijo }).length, 0);
  assert.equal(P.seleccionarMosaico([], { azar: fijo }).length, 0);
  assert.equal(P.seleccionarMosaico(null).length, 0);
  assert.equal(P.seleccionarMosaico(undefined, {}).length, 0);
  assert.equal(P.mosaicoHtml([], M), '', 'sin productos no hay HTML (ni hueco)');
});
test('tolera la falta de ancho, alto y peso: no descarta, pero baja de prioridad frente a una foto medida igual de buena', () => {
  const lista = [prod('medida', 'A'), prod('sinmedir', 'B', { ancho: undefined, alto: undefined, bytes: undefined })];
  const sel = P.seleccionarMosaico(lista, { azar: fijo });
  assert.deepEqual(ids(sel), ['medida', 'sinmedir']);
  const dos = P.seleccionarMosaico([prod('sinmedir', 'B', { ancho: undefined, alto: undefined, bytes: undefined }), prod('medida', 'A')], { n: 1, azar: fijo });
  assert.deepEqual(ids(dos), ['medida']);
});
test('campos opcionales ausentes (destacado, portadaOrden, sinPortada, estimado, promo, imgs de más) no rompen nada', () => {
  const crudo = { id: 'x', slug: 'x', dept: 'A', url: '/x/', imgs: ['/x.jpg'], contado: 500000, nombre: 'X' };
  assert.deepEqual(ids(P.seleccionarMosaico([crudo], { azar: fijo })), ['x']);
  assert.doesNotThrow(() => P.grupoMosaico([crudo, null, undefined, {}]));
  assert.doesNotThrow(() => P.mosaicoHtml([crudo], M));
});

/* ---------- control desde el panel: destacado, portadaOrden, sinPortada ---------- */
test('panel: «sinPortada» nunca entra, aunque cumpla todo, sea destacado o tenga la mejor foto', () => {
  const lista = deptos.slice(0, 5).map((d, i) => prod('n' + i, d));
  lista.push(prod('vetado', 'Camas', { sinPortada: true, promo: 500000, imgs: ['/a.jpg', '/b.jpg'], ancho: 1500, alto: 1500 }));
  lista.push(prod('vetadoFijo', 'Camas', { destacado: true, portadaOrden: 1, sinPortada: true }));
  for (const azar of [fijo, Math.random]) {
    assert.ok(!ids(P.seleccionarMosaico(lista, { azar })).some(x => x.startsWith('vetado')));
    assert.ok(!ids(P.grupoMosaico(lista)).some(x => x.startsWith('vetado')));
  }
  assert.equal(P.seleccionarMosaico([prod('v', 'A', { sinPortada: true })], { azar: fijo }).length, 0);
  assert.equal(P.seleccionarMosaico([prod('v', 'A', { sinPortada: 'si' })], { azar: fijo }).length, 1, 'solo vale exactamente true');
});
test('panel: los fijados (destacado) van primero, ordenados por portadaOrden; los sin número, después de los numerados', () => {
  const lista = [
    prod('auto1', 'Neveras', { promo: 600000 }), prod('auto2', 'Estufas'),
    prod('f-sin', 'Camas', { destacado: true }), prod('f3', 'Colchones', { destacado: true, portadaOrden: 3 }), prod('f1', 'Lavadoras', { destacado: true, portadaOrden: 1 })
  ];
  const sel = ids(P.seleccionarMosaico(lista, { azar: fijo }));
  assert.deepEqual(sel.slice(0, 3), ['f1', 'f3', 'f-sin']);
});
test('panel: portadaOrden inválido (0, 100, decimal, texto) se trata como sin número', () => {
  const lista = ['0', '100', '2.5', 'a'].map((v, i) => prod('i' + i, 'D' + i, { destacado: true, portadaOrden: v === '0' ? 0 : v === '100' ? 100 : v === '2.5' ? 2.5 : v }))
    .concat([prod('ok', 'Z', { destacado: true, portadaOrden: 99 })]);
  assert.equal(ids(P.seleccionarMosaico(lista, { azar: fijo }))[0], 'ok', 'el único con número válido va primero (aunque sea 99)');
});
test('panel: con menos de 5 fijados se completa con la selección automática (calidad, oferta, variedad)', () => {
  const lista = [prod('f1', 'Neveras', { destacado: true, portadaOrden: 1 }), prod('f2', 'Neveras', { destacado: true, portadaOrden: 2 })]
    .concat(deptos.map((d, i) => prod('a' + i, d, { promo: i === 0 ? 700000 : null })), [prod('mala', 'Camas', { ancho: 200, alto: 200 })]);
  const sel = P.seleccionarMosaico(lista, { azar: fijo });
  assert.equal(sel.length, 5);
  assert.deepEqual(ids(sel).slice(0, 2), ['f1', 'f2']);
  assert.ok(!ids(sel).includes('mala'));
  assert.equal(sel.slice(2).filter(p => p.dept === 'Neveras').length, 0, 'ya hay neveras fijadas: los automáticos son de otros departamentos');
  assert.equal(new Set(sel.slice(2).map(p => p.dept)).size, 3);
});
test('panel: exactamente 5 fijados → esos 5, en su orden, sin nada automático', () => {
  const lista = [5, 4, 3, 2, 1].map(n => prod('f' + n, 'D' + n, { destacado: true, portadaOrden: n })).concat([prod('mejor', 'Z', { promo: 500000, imgs: ['/a.jpg', '/b.jpg'] })]);
  assert.deepEqual(ids(P.seleccionarMosaico(lista, { azar: fijo })), ['f1', 'f2', 'f3', 'f4', 'f5']);
});
test('panel: más de 5 fijados rotan entre ellos (sin repetir los de la visita anterior) y no entra nada automático', () => {
  const lista = [1, 2, 3, 4, 5, 6, 7, 8].map(n => prod('f' + n, 'D' + n, { destacado: true, portadaOrden: n })).concat([prod('auto', 'Z', { promo: 500000 })]);
  const a = P.seleccionarMosaico(lista, { azar: fijo });
  assert.deepEqual(ids(a), ['f1', 'f2', 'f3', 'f4', 'f5']);
  const b = P.seleccionarMosaico(lista, { ultimo: ids(a), azar: fijo });
  assert.equal(b.length, 5);
  assert.deepEqual(ids(b).slice(0, 3), ['f6', 'f7', 'f8'], 'primero los que no se vieron');
  assert.ok(!ids(b).includes('auto'));
  for (let i = 0; i < 20; i++) {
    const c = P.seleccionarMosaico(lista, { ultimo: ids(b), azar: Math.random });
    assert.ok(!ids(c).includes('auto'));
    assert.equal(new Set(ids(c)).size, 5);
    const faltaron = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'].filter(x => !ids(b).includes(x));
    assert.ok(faltaron.every(x => ids(c).includes(x)), 'entran todos los que no se vieron: ' + ids(c));
  }
});
test('panel: con 6 fijados la rotación alterna sin repetir el de la visita anterior donde se pueda', () => {
  const lista = [1, 2, 3, 4, 5, 6].map(n => prod('f' + n, 'D' + n, { destacado: true, portadaOrden: n }));
  const a = P.seleccionarMosaico(lista, { azar: fijo }), b = P.seleccionarMosaico(lista, { ultimo: ids(a), azar: fijo });
  assert.ok(ids(b).includes('f6'), 'entra el que no se vio');
  assert.equal(b.length, 5);
});
test('panel: un fijado con foto de baja calidad IGUAL se muestra (Julio manda); un fijado sin foto no entra', () => {
  const lista = [prod('chica', 'A', { destacado: true, ancho: 200, alto: 200, bytes: 900 }), prod('sinfoto', 'B', { destacado: true, imgs: [] }), prod('sinimgs', 'C', { destacado: true, imgs: undefined }), prod('auto', 'D')];
  const sel = ids(P.seleccionarMosaico(lista, { azar: fijo }));
  assert.equal(sel[0], 'chica');
  assert.ok(!sel.includes('sinfoto') && !sel.includes('sinimgs'));
  assert.ok(sel.includes('auto'));
  assert.ok(ids(P.grupoMosaico(lista)).includes('chica'), 'el grupo del navegador también la conserva');
});
test('grupoMosaico: hasta MOSAICO.GRUPO, con variedad, y conserva todos los fijados aunque pasen de 12', () => {
  const muchos = [];
  for (let i = 0; i < 40; i++) muchos.push(prod('p' + i, 'D' + (i % 9)));
  const g = P.grupoMosaico(muchos);
  assert.equal(g.length, P.MOSAICO.GRUPO);
  assert.ok(new Set(g.map(p => p.dept)).size >= 9, 'primero un producto de cada departamento');
  const fijados = []; for (let i = 0; i < 15; i++) fijados.push(prod('f' + i, 'D' + i, { destacado: true }));
  assert.equal(P.grupoMosaico(fijados.concat(muchos)).length, 15, 'más de 12 fijados: todos, ningún automático');
});

/* ---------- HTML de los recuadros ---------- */
test('mosaicoHtml: cada recuadro enlaza a su ficha, la foto lleva alt con el nombre y width/height; el «Crédito directo del almacén» solo con cuota real', () => {
  const con = prod('con', 'A', { nombre: 'Nevera "Fría" <1>' }), sin = prod('sin', 'B', { credito: null, meses: null, promo: 800000 });
  const h = P.mosaicoHtml([con, sin], M);
  assert.match(h, /<a class="mz-tile" href="\/producto\/con\/"/);
  assert.match(h, /<a class="mz-tile" href="\/producto\/sin\/"/);
  assert.match(h, /alt="Nevera &quot;Fría&quot; &lt;1&gt;" width="800" height="800"/);
  assert.equal((h.match(/Crédito directo del almacén/g) || []).length, 1);
  assert.match(h, /al mes × 15/);
  assert.match(h, /Antes <s>\$ 1\.000\.000<\/s>/, 'sin cuota: contado y «antes»');
  assert.match(h, /class="mz-grande"/);
  assert.equal((h.match(/mz-peq/g) || []).length, 1);
  assert.equal((h.match(/<img /g) || []).length, 2);
  assert.ok(!/\p{Extended_Pictographic}/u.test(h));
});

/* ---------- medir fotos ---------- */
const { medirImagen } = require('../scripts/medir-imagen.js');
const leerImg = f => fs.readFileSync(path.join(__dirname, '..', f));
test('medirImagen: JPEG, PNG y WebP reales (ancho, alto y peso)', () => {
  assert.deepEqual(medirImagen(leerImg('public/img/fachada.jpg')), { ancho: 647, alto: 400, bytes: 54006 });
  assert.deepEqual(medirImagen(leerImg('public/img/logo.png')), { ancho: 805, alto: 260, bytes: 85069 });
  assert.deepEqual(medirImagen(leerImg('portada-electrodomesticos-sincelejo.webp')), { ancho: 1584, alto: 672, bytes: 32202 });
});
test('medirImagen: basura, vacío y archivos recortados devuelven null sin lanzar', () => {
  for (const x of [null, undefined, 'texto', Buffer.alloc(0), Buffer.from('no soy una imagen, solo texto largo'), leerImg('public/img/fachada.jpg').subarray(0, 8), Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xC0, 0, 0])])
    assert.equal(medirImagen(x), null);
});

/* ---------- auditoría 30/11/2026: equipo industrial y fotos rotadas ---------- */
test('la selección AUTOMÁTICA excluye los departamentos de DEPTOS_FUERA_AUTO («Equipos para tu negocio»); los FIJADOS de ahí sí entran', () => {
  assert.deepEqual(Array.from(P.MOSAICO.DEPTOS_FUERA_AUTO), ['Equipos para tu negocio']);
  const eq = [prod('eq1', 'Equipos para tu negocio', { promo: 500000, contado: 1000000 }), prod('eq2', 'Equipos para tu negocio', { promo: 400000, contado: 1000000 })];
  const casa = ['L', 'N', 'E', 'T', 'C'].map((d, i) => prod('c' + i, 'Dept ' + d));
  const auto = P.seleccionarMosaico(eq.concat(casa), { azar: fijo });
  assert.deepEqual(ids(auto).sort(), ['c0', 'c1', 'c2', 'c3', 'c4'], 'con ofertas fuertes, el equipo de negocio no entra solo');
  assert.ok(!ids(P.grupoMosaico(eq.concat(casa))).some(i => i.startsWith('eq')), 'ni en el grupo de rotación');
  const pocos = P.seleccionarMosaico(eq.concat(casa.slice(0, 2)), { azar: fijo });
  assert.deepEqual(ids(pocos).sort(), ['c0', 'c1'], 'aunque falten productos no se completa con equipo industrial');
  const fijado = P.seleccionarMosaico(eq.map((p, i) => i ? p : Object.assign({}, p, { destacado: true })).concat(casa), { azar: fijo });
  assert.equal(ids(fijado)[0], 'eq1', 'el fijado por Julio sí entra');
  assert.equal(fijado.length, 5);
  assert.ok(!ids(fijado).includes('eq2'));
});
test('medirImagen: JPEG con orientación EXIF 5-8 (rotado) intercambia ancho y alto; 1-4 y sin EXIF no', () => {
  const jpegCon = (orient, an, al) => {
    const partes = [Buffer.from([0xFF, 0xD8])];
    if (orient) {
      const t = Buffer.alloc(8 + 2 + 12 + 4); // «II*\0», offset 8, 1 entrada, tag 0x0112 SHORT
      t.write('II', 0, 'latin1'); t.writeUInt16LE(42, 2); t.writeUInt32LE(8, 4); t.writeUInt16LE(1, 8);
      t.writeUInt16LE(0x0112, 10); t.writeUInt16LE(3, 12); t.writeUInt32LE(1, 14); t.writeUInt16LE(orient, 18);
      const cuerpo = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t]);
      const len = Buffer.alloc(2); len.writeUInt16BE(cuerpo.length + 2);
      partes.push(Buffer.from([0xFF, 0xE1]), len, cuerpo);
    }
    const sof = Buffer.alloc(19); sof[0] = 0xFF; sof[1] = 0xC0; sof.writeUInt16BE(17, 2); sof[4] = 8; sof.writeUInt16BE(al, 5); sof.writeUInt16BE(an, 7); sof[9] = 3;
    partes.push(sof, Buffer.alloc(40, 0));
    return Buffer.concat(partes);
  };
  assert.deepEqual(medirImagen(jpegCon(0, 600, 338)), { ancho: 600, alto: 338, bytes: jpegCon(0, 600, 338).length });
  for (const o of [1, 2, 3, 4]) assert.equal(medirImagen(jpegCon(o, 600, 338)).ancho, 600, 'orientación ' + o);
  for (const o of [5, 6, 7, 8]) { const r = medirImagen(jpegCon(o, 600, 338)); assert.deepEqual([r.ancho, r.alto], [338, 600], 'orientación ' + o); }
});

/* ---------- huella: el mosaico republica la web cuando Julio cambia algo ---------- */
const { itemCatalogo, huellaDe } = require('../scripts/huella-catalogo.js');
test('huella: destacado, portadaOrden y sinPortada entran en el elemento del producto y cambian la huella', () => {
  const doc = (campos) => ({ name: 'projects/x/databases/(default)/documents/catalogo/nevera-1', updateTime: '2026-11-30T10:00:00Z', fields: Object.assign({ estado: { stringValue: 'activo' } }, campos) });
  const base = itemCatalogo(doc({}));
  assert.match(base, /^nevera-1@2026-11-30T10:00:00Z/);
  const variantes = [
    itemCatalogo(doc({ destacado: { booleanValue: true } })),
    itemCatalogo(doc({ portadaOrden: { integerValue: '3' } })),
    itemCatalogo(doc({ portadaOrden: { integerValue: '4' } })),
    itemCatalogo(doc({ sinPortada: { booleanValue: true } })),
    itemCatalogo(doc({ estado: { stringValue: 'inactivo' } }))
  ];
  assert.equal(new Set([base].concat(variantes)).size, 6, 'cada cambio da un elemento distinto');
  for (const v of variantes) assert.notEqual(huellaDe([base], 'normal'), huellaDe([v], 'normal'));
  assert.equal(itemCatalogo(doc({ destacado: { booleanValue: false } })), base, 'false es igual a ausente');
  assert.equal(itemCatalogo(doc({ portadaOrden: { integerValue: '0' } })), base, 'un orden inválido no cuenta');
});
test('huella: cambiar solo la foto cambia la huella (la fecha de modificación del documento cambia)', () => {
  const doc = (t) => ({ name: 'projects/x/databases/(default)/documents/catalogo/p1', updateTime: t, fields: {} });
  assert.notEqual(huellaDe([itemCatalogo(doc('2026-11-30T10:00:00Z'))], 'normal'), huellaDe([itemCatalogo(doc('2026-11-30T10:05:00Z'))], 'normal'));
});
