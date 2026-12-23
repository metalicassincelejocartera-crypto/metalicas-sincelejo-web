'use strict';
// Festivos de Colombia (fijos, los que pasan al lunes por la Ley Emiliani y los de Semana Santa). Mismo cálculo que metalicas-bot › lib/horarioCobro.js.
const iso = d => d.toISOString().slice(0, 10);
const mas = (d, n) => new Date(d.getTime() + n * 864e5);
const lunes = d => mas(d, (8 - d.getUTCDay()) % 7);

function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1));
}
function festivos(y) {
  const dia = ([m, d]) => new Date(Date.UTC(y, m - 1, d)), p = pascua(y);
  return [...new Set([
    ...[[1, 1], [5, 1], [7, 20], [8, 7], [12, 8], [12, 25]].map(dia),
    ...[[1, 6], [3, 19], [6, 29], [8, 15], [10, 12], [11, 1], [11, 11]].map(x => lunes(dia(x))),
    mas(p, -3), mas(p, -2), ...[39, 60, 68].map(n => lunes(mas(p, n)))
  ].map(iso))].sort();
}
// Festivos desde hoy (hora de Colombia) hasta dentro de «dias» días
function proximosFestivos(ahora, dias) {
  const co = new Date(ahora.getTime() - 5 * 3600e3), hoy = iso(co), fin = iso(mas(co, dias)), y = co.getUTCFullYear();
  return [...festivos(y), ...festivos(y + 1)].filter(f => f >= hoy && f <= fin);
}
module.exports = { festivos, proximosFestivos };
