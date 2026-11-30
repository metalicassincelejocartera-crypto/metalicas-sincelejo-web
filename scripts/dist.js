/* Valida DIST_DIR (solo para pruebas) antes de que el build borre esa carpeta: debe estar BAJO la carpeta temporal
   del sistema; se rechaza la raíz del repo, «/», la propia carpeta temporal y cualquier ruta fuera de ella. */
'use strict';
const path = require('path');
const fs = require('fs');
function real(p) { try { return fs.realpathSync(p); } catch (e) { return path.resolve(p); } }
function validarDist(ruta, raiz, tmp) {
  const r = path.resolve(ruta), R = real(raiz), T = real(tmp);
  const rr = real(r);
  const mal = m => { throw new Error(`DIST_DIR inválido (${r}): ${m}. Solo se admite una carpeta dentro de ${T}.`); };
  if (rr === path.parse(rr).root) mal('es la raíz del disco');
  if (rr === R || R.startsWith(rr + path.sep)) mal('es la raíz del repositorio o una carpeta que la contiene');
  if (rr === T) mal('es la carpeta temporal misma');
  if (!rr.startsWith(T + path.sep)) mal('no está bajo la carpeta temporal');
  return r;
}
module.exports = { validarDist };
