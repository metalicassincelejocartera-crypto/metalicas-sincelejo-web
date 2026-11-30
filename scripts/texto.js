/* Arregla errores de tecleo conocidos en los textos de especificaciones del panel al construir la web (sin tocar Firestore).
   Solo hay correcciones EXPLÍCITAS y exactas; todo texto que no coincida con una se devuelve IDÉNTICO
   (sin tocar mayúsculas, guiones ni comas: «iPhone 15 Pro», «WiFi», «Bluetooth-USB» quedan como están). */
'use strict';
const MIN = 'a-záéíóúüñ', MAY = 'A-ZÁÉÍÓÚÜÑ';
// Palabra mal tecleada → palabra correcta (palabra completa; se respeta la mayúscula inicial)
const ERRORES = {
  supeior: 'superior', gabetas: 'gavetas', gabeta: 'gaveta', comprensor: 'compresor',
  exibidor: 'exhibidor', horinzontal: 'horizontal', renfrigerador: 'refrigerador'
};
const PALABRAS = new RegExp(`(^|[^${MIN}${MAY}])([${MIN}${MAY}]+)(?![${MIN}${MAY}])`, 'gi');

function normalizarTexto(t) {
  let s = String(t == null ? '' : t).trim();
  if (!s) return '';
  s = s.replace(/DobleTina-carga supeior/gi, 'Doble tina, carga superior');
  s = s.replace(/DobleTina-carga/gi, 'Doble tina, carga');           // «DobleTina-carga» pegado por el guion
  s = s.replace(PALABRAS, (m, pre, w) => {
    const ok = ERRORES[w.toLowerCase()];
    if (!ok) return m;
    return pre + (w[0] === w[0].toUpperCase() ? ok.replace(/^./, c => c.toUpperCase()) : ok);
  });
  return s;
}
module.exports = { normalizarTexto };
