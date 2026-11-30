/* Mide una imagen (ancho, alto y peso en bytes) leyendo solo su cabecera: JPEG, PNG, WebP y GIF.
   Sin dependencias. Si no la reconoce o está dañada devuelve null (el producto NO se descarta por eso: baja de prioridad en el mosaico).
   Lo usa build.js (para escribir ancho/alto/bytes en catalogo.json) y lo prueba tests/mosaico.test.js. */
'use strict';

function jpeg(b) {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xFF) { i++; continue; }                       // relleno
    if (m === 0xD8 || (m >= 0xD0 && m <= 0xD7) || m === 0x01) { i += 2; continue; }   // marcadores sin longitud
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { ancho: b.readUInt16BE(i + 7), alto: b.readUInt16BE(i + 5) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
function png(b) { return b.length >= 24 && b.toString('latin1', 12, 16) === 'IHDR' ? { ancho: b.readUInt32BE(16), alto: b.readUInt32BE(20) } : null; }
function gif(b) { return b.length >= 10 ? { ancho: b.readUInt16LE(6), alto: b.readUInt16LE(8) } : null; }
function webp(b) {
  if (b.length < 30) return null;
  const t = b.toString('latin1', 12, 16);
  if (t === 'VP8 ') return { ancho: b.readUInt16LE(26) & 0x3FFF, alto: b.readUInt16LE(28) & 0x3FFF };
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return { ancho: (v & 0x3FFF) + 1, alto: ((v >> 14) & 0x3FFF) + 1 }; }
  if (t === 'VP8X') return { ancho: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), alto: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  return null;
}

// buffer → { ancho, alto, bytes } o null
function medirImagen(buf) {
  try {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
    let d = null;
    if (buf[0] === 0xFF && buf[1] === 0xD8) d = jpeg(buf);
    else if (buf.toString('latin1', 1, 4) === 'PNG') d = png(buf);
    else if (buf.toString('latin1', 0, 3) === 'GIF') d = gif(buf);
    else if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') d = webp(buf);
    if (!d || !(d.ancho > 0) || !(d.alto > 0)) return null;
    return { ancho: d.ancho, alto: d.alto, bytes: buf.length };
  } catch (e) { return null; }
}

module.exports = { medirImagen };
