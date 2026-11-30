/* Regla única de «Cuotas desde» (Julio, 30/11/2026). La cifra de la franja de portada, los mosaicos de departamento
   y las intros de departamento salen SOLO de aquí, para que no haya dos criterios.
   Un producto cuenta únicamente si cumple TODO a la vez:
   (a) tiene foto; (b) tiene crédito y meses > 0; (c) crédito confirmado (estimado no es true);
   (d) plazo coherente: si nombre o descripción dicen «N meses» o «N cuotas», N debe ser igual a meses;
   (e) contado >= PISO_CONTADO_CUOTA_DESDE; (f) crédito >= contado (un dedazo de crédito menor al contado no fija la cifra);
   (g) la cuota redondeada es > 0.
   Sin válidos → null (la franja no se muestra). */
'use strict';
const PISO_CONTADO_CUOTA_DESDE = 100000;

function plazoCoherente(p) {
  const texto = `${p.nombre || ''} ${p.desc || ''}`;
  const re = /(\d+)\s*(?:meses|cuotas)\b/gi;
  let m;
  while ((m = re.exec(texto))) if (Number(m[1]) !== Number(p.meses)) return false;
  return true;
}
function cuentaParaCuotaDesde(p) {
  if (!p) return false;
  if (!(Array.isArray(p.imgs) && p.imgs[0])) return false;
  if (!(p.credito > 0 && p.meses > 0)) return false;
  if (p.estimado === true) return false;
  if (!plazoCoherente(p)) return false;
  if (!((p.contado || 0) >= PISO_CONTADO_CUOTA_DESDE)) return false;
  if (!(p.credito >= p.contado)) return false;
  return Math.round(p.credito / p.meses) > 0;
}
/* { producto, cuota } del que da hoy el mínimo, o null */
function productoCuotaDesde(items) {
  let mejor = null;
  for (const p of items || []) {
    if (!cuentaParaCuotaDesde(p)) continue;
    const c = Math.round(p.credito / p.meses);
    if (!mejor || c < mejor.cuota) mejor = { producto: p, cuota: c };
  }
  return mejor;
}
function cuotaDesdeSegura(items) { const r = productoCuotaDesde(items); return r ? r.cuota : null; }

module.exports = { PISO_CONTADO_CUOTA_DESDE, cuotaDesdeSegura, productoCuotaDesde, cuentaParaCuotaDesde };
