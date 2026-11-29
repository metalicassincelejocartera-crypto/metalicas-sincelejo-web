/* Versiona los archivos propios de /assets (css y js) con la huella de su contenido: /assets/app.js → /assets/app.js?v=3f9a1c0b2d.
   Así, cuando se publica una versión nueva de la página, el navegador pide los archivos nuevos y no mezcla la página nueva con
   estilos o funciones viejas guardadas en su memoria (los /assets se guardan 1 h). Lo usa build.js sobre todo el HTML de dist/. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Huella de los css y js de una carpeta (nombre + contenido, en orden). Las imágenes no cuentan.
function huellaAssets(dir) {
  const h = crypto.createHash('sha1');
  for (const f of fs.readdirSync(dir).filter(n => /\.(css|js)$/i.test(n)).sort()) { h.update(f); h.update(fs.readFileSync(path.join(dir, f))); }
  return h.digest('hex').slice(0, 10);
}

// Añade ?v=<ver> a las direcciones /assets/*.css|js (entre comillas) que aún no lleven versión
function versionarAssets(html, ver) {
  return String(html).replace(/(["'])(\/assets\/[\w.-]+\.(?:css|js))\1/gi, (m, q, ruta) => q + ruta + '?v=' + ver + q);
}

module.exports = { huellaAssets, versionarAssets };
