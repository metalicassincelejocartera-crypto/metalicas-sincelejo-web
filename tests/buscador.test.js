// Buscador: como habla la gente (sinónimos), errores de ortografía y orden de los resultados
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/assets/comun.js'), 'utf8'), ctx);
const { buscar } = ctx.window.MS;
const p = (nombre, sub, dept, marca, desc) => ({ nombre, sub, dept, marca: marca || '', color: '', desc: desc || '' });
const LISTA = [
  p('Ventilador', 'Ventiladores', 'Aires acondicionados', 'Kalley'), p('Aire Acondicionado Mabe 12000 BTU 220V', 'Aires acondicionados', 'Aires acondicionados', 'Mabe'),
  p('Nevera Mabe 320 litros', 'Neveras', 'Neveras y congeladores', 'Mabe'), p('Congelador Challenger CH-396 Horizontal', 'Congeladores', 'Neveras y congeladores', 'Challenger'),
  p('Televisor Smart TV 50"', 'Televisores', 'Televisores y audio', 'Challenger'), p('Parlante de Sonido SPK-180', 'Audio y parlantes', 'Televisores y audio', 'Kalley'),
  p('Lavadora Mabe 11 Kilos', 'Lavadoras', 'Lavadoras', 'Mabe'), p('Clóset RAM 2 Metros', 'Clósets', 'Muebles y descanso', 'RAM'), p('Estufa Abba 4 Puestos', 'Estufas', 'Estufas y cocina', 'Abba', 'gas natural')
];
const nombres = q => Array.from(buscar(LISTA, q)).sort((a, b) => b.puntos - a.puntos).map(x => x.p.nombre.split(' ')[0]);

test('las palabras de la región encuentran el producto', () => {
  for (const [q, n] of [['abanico', 'Ventilador'], ['abanicos', 'Ventilador'], ['frizer', 'Congelador'], ['escaparate', 'Clóset'], ['bafle', 'Parlante'], ['cabina', 'Parlante']]) assert.deepEqual(nombres(q), [n], q);
  assert.deepEqual(nombres('tv'), ['Televisor'], 'un parlante no es un televisor');
});
test('los errores de ortografía frecuentes encuentran el producto', () => {
  for (const [q, n] of [['nebera', 'Nevera'], ['labadora', 'Lavadora'], ['clozet', 'Clóset'], ['telebisor', 'Televisor'], ['conjelador', 'Congelador'], ['estufas a gas', 'Estufa'], ['nebera mabe', 'Nevera'], ['televisor de 50 pulgadas', 'Televisor']]) assert.equal(nombres(q)[0], n, q);
});
test('primero lo que se llama como lo buscado', () => {
  assert.equal(nombres('congelador')[0], 'Congelador'); assert.equal(nombres('nevera')[0], 'Nevera'); assert.equal(nombres('televisor')[0], 'Televisor');
});
test('lo que no se vende sigue sin resultados (no se inventa un parecido)', () => {
  for (const q of ['licuadora', 'plancha', 'celular', 'computador', 'moto']) assert.deepEqual(nombres(q), [], q);
});
