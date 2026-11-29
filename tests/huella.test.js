'use strict';
// La huella del catálogo debe cambiar cuando cambia la campaña vigente (si no, la web publicada se queda con la campaña vencida)
const test = require('node:test');
const assert = require('node:assert/strict');
const { huellaDe, campanaDe } = require('../scripts/huella-catalogo.js');

test('huellaDe: misma entrada y misma campaña → misma huella, sin importar el orden', () => {
  assert.equal(huellaDe(['b@2', 'a@1'], 'black'), huellaDe(['a@1', 'b@2'], 'black'));
});
test('huellaDe: cambia al cambiar la campaña aunque el catálogo sea igual', () => {
  assert.notEqual(huellaDe(['a@1'], 'black'), huellaDe(['a@1'], 'navidad'));
});
test('huellaDe: cambia al cambiar el catálogo con la misma campaña', () => {
  assert.notEqual(huellaDe(['a@1'], 'black'), huellaDe(['a@2'], 'black'));
});
test('campanaDe: usa la hora de Bogotá (30 nov 22:00 Bogotá = 1 dic 03:00 UTC sigue en black; 1 dic 00:00 Bogotá ya es navidad)', () => {
  assert.equal(campanaDe(new Date('2026-12-01T03:00:00Z')), 'black');
  assert.equal(campanaDe(new Date('2026-12-01T05:00:00Z')), 'navidad');
});

test('campanaDe con campañas del panel: apagar «black» quita Black Days; personalizar no cambia cuál campaña es', () => {
  const ahora = new Date('2026-11-28T17:00:00Z');
  assert.equal(campanaDe(ahora, []), 'black');
  assert.equal(campanaDe(ahora, [{ id: 'black', modo: 'apagar' }]), 'normal');
  assert.equal(campanaDe(ahora, [{ id: 'oferta-relampago', nombre: 'Relámpago', tema: 'black', inicio: '2026-11-25' }]), 'oferta-relampago');
});

test('huellaDe cambia si una campaña del panel se edita (cambia su fecha de actualización) aunque la campaña vigente sea la misma', () => {
  assert.notEqual(huellaDe(['campana:black@2026-11-29T10:00:00Z'], 'black'), huellaDe(['campana:black@2026-11-29T11:00:00Z'], 'black'));
});
