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

/* Notas de trabajo de quien cargó el catálogo («verificar que…», «Foto tomada al revés…») que no debe leer el comprador.
   Se quita la frase completa que contiene la nota, o solo el paréntesis si va entre paréntesis; lo demás queda idéntico. */
const NOTA = /razonable confianza|misma tanda|foto tomada al rev[eé]s|no ten[ií]a precio|verificar que/i;
function quitarNotasInternas(t) {
  const s = String(t == null ? '' : t);
  if (!NOTA.test(s)) return s;
  return s.replace(/\s*\([^()]*\)/g, m => NOTA.test(m) ? '' : m)
    .split(/(?<=[.!?])\s+/).filter(f => !NOTA.test(f)).join(' ').trim();
}
module.exports = { normalizarTexto, quitarNotasInternas };
