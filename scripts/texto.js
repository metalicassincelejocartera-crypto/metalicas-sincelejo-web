/* Arregla textos de especificaciones mal escritos en el panel al construir la web (sin tocar Firestore):
   «DobleTina-carga supeior» → «Doble tina, carga superior». Solo actúa si el texto trae palabras pegadas
   (minúscula+Mayúscula) o guiones sin espacios entre palabras; el texto que ya está bien queda igual. */
'use strict';
const MIN = 'a-záéíóúüñ', MAY = 'A-ZÁÉÍÓÚÜÑ';
const ERRORES = { supeior: 'superior' };

function normalizarTexto(t) {
  let s = String(t == null ? '' : t).trim();
  if (!s) return '';
  const pegadas = new RegExp(`[${MIN}][${MAY}]`).test(s);
  const guion = new RegExp(`[${MIN}${MAY}]-[${MIN}${MAY}]`, 'i').test(s) && !/\b(wi-fi|no-frost|tv-led)\b/i.test(s) && /[a-záéíóúñ]{4,}-[a-záéíóúñ]{3,}/i.test(s);
  if (pegadas) s = s.replace(new RegExp(`([${MIN}])([${MAY}])`, 'g'), '$1 $2');
  if (guion) s = s.replace(new RegExp(`([${MIN}${MAY}]{4,})-(?=[${MIN}${MAY}]{3,})`, 'gi'), '$1, ');
  if (pegadas || guion) {
    // texto con mayúsculas desordenadas: las palabras con inicial mayúscula pasan a minúscula (salvo siglas y la primera)
    s = s.replace(new RegExp(`(^|[^${MIN}${MAY}])([${MAY}])([${MIN}]+)`, 'g'), (m, pre, a, b, off) => pre + (off === 0 && pre === '' ? a : a.toLowerCase()) + b);
    s = s.replace(/^./, c => c.toUpperCase());
  }
  s = s.replace(new RegExp(`\\b([${MIN}]+)\\b`, 'gi'), w => ERRORES[w.toLowerCase()] ? (w[0] === w[0].toUpperCase() ? ERRORES[w.toLowerCase()].replace(/^./, c => c.toUpperCase()) : ERRORES[w.toLowerCase()]) : w);
  return s;
}
module.exports = { normalizarTexto };
