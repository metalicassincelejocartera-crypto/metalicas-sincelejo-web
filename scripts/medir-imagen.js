/* Mide una imagen (ancho, alto y peso en bytes) leyendo solo su cabecera: JPEG, PNG, WebP y GIF.
   Sin dependencias. Si no la reconoce o está dañada devuelve null (el producto NO se descarta por eso: baja de prioridad en el mosaico).
   Lo usa build.js (para escribir ancho/alto/bytes en catalogo.json) y lo prueba tests/mosaico.test.js. */
'use strict';

// Orientación EXIF (1-8) de un segmento APP1 «Exif» que empieza en i (marcador FF E1), o 0 si no hay
function orientacionExif(b, i) {
  try {
    const fin = Math.min(b.length, i + 2 + b.readUInt16BE(i + 2)), t = i + 10;   // t = inicio de la cabecera TIFF (tras «Exif\0\0»)
    if (b.toString('latin1', i + 4, i + 8) !== 'Exif' || t + 8 > fin) return 0;
    const le = b.toString('latin1', t, t + 2) === 'II', u16 = o => le ? b.readUInt16LE(o) : b.readUInt16BE(o), u32 = o => le ? b.readUInt32LE(o) : b.readUInt32BE(o);
    const dir = t + u32(t + 4), n = u16(dir);
    for (let k = 0; k < n; k++) { const e = dir + 2 + k * 12; if (e + 12 > fin) break; if (u16(e) === 0x0112) return u16(e + 8); }
  } catch (err) { /* EXIF dañado: se ignora */ }
  return 0;
}
function jpeg(b) {
  let i = 2, orient = 0;
  while (i + 9 < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xFF) { i++; continue; }                       // relleno
    if (m === 0xD8 || (m >= 0xD0 && m <= 0xD7) || m === 0x01) { i += 2; continue; }   // marcadores sin longitud
    if (m === 0xE1 && !orient) orient = orientacionExif(b, i);
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      const ancho = b.readUInt16BE(i + 7), alto = b.readUInt16BE(i + 5);
      return orient >= 5 && orient <= 8 ? { ancho: alto, alto: ancho } : { ancho, alto };   // EXIF 5-8: el navegador la muestra girada 90°, así que ancho y alto se intercambian
    }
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
