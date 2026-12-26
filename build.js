#!/usr/bin/env node
/* =====================================================================
   build.js — genera la vitrina publicable en /dist
   - Lee el catálogo de Firestore (colección 'catalogo')
   - Agrupa las categorías en departamentos (config.js)
   - Inicio corto + páginas por departamento y categoría con paginación
   - Página por producto, buscador, sitemap, robots, feeds Google/Meta
   Uso:   node build.js                      (lee Firestore)
          node build.js --local datos.json   (prueba con un JSON local)
   Requiere Node 18+. Sin dependencias.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { huellaAssets, versionarAssets } = require('./scripts/versionar-assets.js');
const { proximosFestivos } = require('./scripts/festivos.js');
const { normalizarTexto, quitarNotasInternas } = require('./scripts/texto.js');
const { validarDist } = require('./scripts/dist.js');
const { medirImagen } = require('./scripts/medir-imagen.js');

const RAIZ = __dirname;
const PUB = path.join(RAIZ, 'public');
const DIST = process.env.DIST_DIR ? validarDist(process.env.DIST_DIR, RAIZ, require('os').tmpdir()) : path.join(RAIZ, 'dist');   // DIST_DIR solo para pruebas (tests/sprint1.test.js)

/* ---------- Configuración + funciones compartidas ---------- */
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(PUB, 'assets/config.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(PUB, 'assets/comun.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(PUB, 'assets/portada.js'), 'utf8'), ctx);
const T = ctx.window.TIENDA;
const MS = ctx.window.MS;
const PORTADA = ctx.window.PORTADA;
const { cuotaDesdeSegura, productoCuotaDesde, cuentaParaCuotaDesde } = require('./scripts/cuota-desde.js');   // regla única de «Cuotas desde» (franja, mosaicos e intros)
const { MUESTRAS } = require('./scripts/muestras.js');
const { esc, pesos, sinTilde, slug, rebajado, enOferta, precioVigente, cuota, descuento, tarjeta, ORDENES, fondo } = MS;
const DOM = (process.env.DOMINIO || T.dominio).replace(/\/$/, '');
const POR_PAGINA = T.productosPorPagina || 24;
const num = v => (v === null || v === undefined || v === '') ? null : Number(v);
const ld = o => JSON.stringify(o).replace(/</g, '\\u003c');
const abs = u => /^https?:/.test(u) ? u : DOM + u;

function copiar(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    const a = path.join(src, f), b = path.join(dst, f);
    if (fs.statSync(a).isDirectory()) copiar(a, b); else fs.copyFileSync(a, b);
  }
}
function escribir(rel, contenido) {
  const f = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, contenido);
}

/* ---------- Firestore ---------- */
function decodificar(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodificar);
  if ('mapValue' in v) { const o = {}; for (const [k, x] of Object.entries(v.mapValue.fields || {})) o[k] = decodificar(x); return o; }
  return null;
}
const INICIO = new Date().toISOString();   // antes de leer el panel: un cambio hecho durante la construcción cuenta como nuevo (worker/index.js)
const MODIFICADO = new Map();   // id del producto → fecha (AAAA-MM-DD) de su último cambio en el panel; la usa el sitemap
async function leerFirestore() {
  const base = `https://firestore.googleapis.com/v1/projects/${T.firebase.projectId}/databases/(default)/documents/catalogo`;
  const out = []; let token = '';
  do {
    const r = await fetch(`${base}?pageSize=300&key=${T.firebase.apiKey}${token ? '&pageToken=' + token : ''}`);
    if (!r.ok) throw new Error(`Firestore respondió ${r.status}: ${await r.text()}`);
    const j = await r.json();
    for (const d of j.documents || []) {
      const f = {}; for (const [k, v] of Object.entries(d.fields || {})) f[k] = decodificar(v);
      out.push({ id: d.name.split('/').pop(), ...f });
      if (d.updateTime) MODIFICADO.set(out[out.length - 1].id, d.updateTime.slice(0, 10));
    }
    token = j.nextPageToken || '';
  } while (token);
  return out;
}

// Entregas reales (panel → colección 'entregas'). Solo las marcadas para publicar.
async function leerEntregas() {
  const url = `https://firestore.googleapis.com/v1/projects/${T.firebase.projectId}/databases/(default)/documents:runQuery?key=${T.firebase.apiKey}`;
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'entregas' }], where: { fieldFilter: { field: { fieldPath: 'publicar' }, op: 'EQUAL', value: { booleanValue: true } } }, limit: 60 } }) });
  if (!r.ok) throw new Error(`Firestore respondió ${r.status}: ${await r.text()}`);
  return (await r.json()).filter(x => x.document).map(x => {
    const f = {}; for (const [k, v] of Object.entries(x.document.fields || {})) f[k] = decodificar(v);
    return { id: x.document.name.split('/').pop(), ...f };
  });
}
// Campañas de la web (panel → colección 'campanas_web', lectura pública). Si no se pueden leer (p. ej. aún sin las reglas), manda el calendario por defecto.
async function leerCampanasWeb() {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${T.firebase.projectId}/databases/(default)/documents/campanas_web?pageSize=100&key=${T.firebase.apiKey}`);
  if (!r.ok) throw new Error(`Firestore respondió ${r.status}`);
  return PORTADA.docsDeFirestore(await r.json());
}
function linkInstagram(u) {
  try { const x = new URL(String(u || '').trim()); return /^https:$/.test(x.protocol) && /(^|\.)instagram\.com$/i.test(x.hostname) ? x.origin + x.pathname : ''; } catch (e) { return ''; }
}
function normalizarEntregas(docs) {
  return docs.filter(e => e.publicar && e.foto && e.municipio)
    .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')) || String(b.creado || '').localeCompare(String(a.creado || '')))
    .slice(0, 12)
    .map(e => ({ municipio: municipioBonito(e.municipio), producto: oracion(e.producto), fecha: String(e.fecha || ''), instagram: linkInstagram(e.instagram), foto: guardarFoto(e.foto, 'entrega-' + slug(e.id) + '-' + require('crypto').createHash('md5').update(String(e.foto)).digest('hex').slice(0, 6)) }))
    .filter(e => e.foto);
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesAnio = f => { const m = /^(\d{4})-(\d{2})/.exec(f || ''); return m ? `${MESES[+m[2] - 1]} ${m[1]}` : ''; };


/* ---------- Limpieza de textos que vienen del panel ---------- */
// Corrige errores frecuentes al escribir el nombre (no cambia el slug ni la URL).
const CORRECCIONES = [
  [/\bno\s*fro[st]{1,2}s?\b/gi, 'No Frost'], [/\bhisence\b/gi, 'Hisense'], [/\bhorizonta\b/gi, 'Horizontal'],
  [/\bsemiautom[aá]tic[ao]s?\b/gi, 'semiautomática'], [/\bsmar\s?tv\b/gi, 'Smart TV'], [/\bsmart\s?tv\b/gi, 'Smart TV']
];
function limpiarNombre(n) {
  let s = String(n || '').trim().replace(/\s+/g, ' ');
  s = s.replace(/\s*-\s*(?=[A-Za-zÁÉÍÓÚáéíóúÑñ(])/g, ' ')      // "11 Kilos-Semiautomatica" → "11 Kilos Semiautomatica"
       .replace(/\s+-\s*$/, '');
  for (const [re, v] of CORRECCIONES) s = s.replace(re, v);
  return s.replace(/\s+/g, ' ').trim();
}
// "TUCHIN" / "corozal" → "Tuchín" / "Corozal"
const TILDES = { tuchin: 'Tuchín', 'san andres': 'San Andrés', 'san andres de sotavento': 'San Andrés de Sotavento', sampues: 'Sampués', since: 'Sincé', chinu: 'Chinú', sahagun: 'Sahagún', monteria: 'Montería', cerete: 'Cereté', covenas: 'Coveñas', tolu: 'Tolú', 'santiago de tolu': 'Santiago de Tolú', 'cienaga de oro': 'Ciénaga de Oro', purisima: 'Purísima', 'san onofre': 'San Onofre', 'san marcos': 'San Marcos', 'san pedro': 'San Pedro', 'la union': 'La Unión', 'san benito abad': 'San Benito Abad', 'caimito': 'Caimito', 'el roble': 'El Roble', 'buenavista': 'Buenavista', 'momil': 'Momil', 'chima': 'Chimá', 'cotorra': 'Cotorra', 'san antero': 'San Antero', 'lorica': 'Lorica', 'santa cruz de lorica': 'Santa Cruz de Lorica' };
const PEQ = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'el']);
function municipioBonito(m) {
  const k = sinTilde(m).replace(/\s+/g, ' ').trim();
  if (TILDES[k]) return TILDES[k];
  return k.split(' ').map((w, i) => i && PEQ.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
function oracion(t) {   // "TELEVISOR SMARTV" → "Televisor Smart TV"
  let s = String(t || '').trim(); if (!s) return '';
  if (s === s.toUpperCase()) s = s.toLowerCase();
  s = limpiarNombre(s);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- Taxonomía ---------- */
const DEPTOS = T.departamentos.map(d => ({ ...d, claves: new Set(d.categorias.map(c => sinTilde(c).trim())) }));
const ALIAS = {}; for (const [k, v] of Object.entries(T.aliasCategorias || {})) ALIAS[sinTilde(k).trim()] = v;
const capital = s => { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'General'; };
function clasificar(categoria) {
  const k = sinTilde(categoria).trim();
  const nombreSub = ALIAS[k] || capital(categoria);
  const kSub = sinTilde(nombreSub).trim();
  const d = DEPTOS.find(x => x.claves.has(k) || x.claves.has(kSub)) || DEPTOS[DEPTOS.length - 1];
  return { d, sub: nombreSub, subSlug: slug(nombreSub) };
}

/* ---------- Normalización + fotos ---------- */
const MEDIDAS = new Map();   // ruta de la foto → { ancho, alto, bytes } (solo las que se guardan aquí; las de otro sitio no se miden)
function guardarFoto(src, nombreBase) {
  if (!src) return null;
  if (/^https?:\/\//i.test(src)) return src;
  const m = /^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/i.exec(src);
  if (!m) return null;
  const ext = m[1].toLowerCase().replace('jpeg', 'jpg');
  const rel = `/img/p/${nombreBase}.${ext}`;
  const buf = Buffer.from(m[2], 'base64');
  escribir(rel, buf);
  const med = medirImagen(buf); if (med) MEDIDAS.set(rel, med);
  return rel;
}
function normalizar(docs) {
  const conNotas = [];   // productos con notas internas en la descripción: no se publican y el build avisa
  const usados = new Set();
  const lista = docs.filter(d => d.estado !== 'inactivo' && d.nombre).map(d => {
    let s = slug(d.id || `${d.nombre}-${d.marca || ''}`) || slug(d.nombre);
    while (usados.has(s)) s += '-2';
    usados.add(s);
    const fuentes = (Array.isArray(d.imagenes) && d.imagenes.length ? d.imagenes : (d.imagen ? [d.imagen] : [])).filter(Boolean);
    const imgs = fuentes.map((src, i) => guardarFoto(src, `${s}-${i + 1}`)).filter(Boolean);
    const c = clasificar(d.categoria || 'General');
    const marca = String(d.marca || '').trim();
    const textoPanel = normalizarTexto(d.desc), desc = quitarNotasInternas(textoPanel);
    if (desc !== textoPanel) conNotas.push(limpiarNombre(d.nombre));
    const med = imgs.length ? MEDIDAS.get(imgs[0]) : null;   // medida de la primera foto (la del mosaico); si no se pudo leer, queda sin ancho/alto/bytes y baja de prioridad, no se descarta
    return {
      id: d.id, slug: s, nombre: limpiarNombre(d.nombre),
      categoriaOriginal: d.categoria || '', dept: c.d.nombre, deptSlug: c.d.slug, icono: c.d.icono, sub: c.sub, subSlug: c.subSlug,
      marca: marca ? marca.charAt(0).toUpperCase() + marca.slice(1) : '', color: d.color || '',
      contado: num(d.contado) || 0, credito: num(d.credito), meses: num(d.mesesCredito),
      estimado: !!d.creditoEstimado, promo: num(d.promoHoy), desc, imgs, url: `/producto/${s}/`,
      destacado: d.destacado === true,   // «Destacado en la portada» del panel (Catálogo): fija el producto en el mosaico (prioridad máxima)
      ...(Number.isInteger(d.portadaOrden) && d.portadaOrden >= 1 && d.portadaOrden <= 99 ? { portadaOrden: d.portadaOrden } : {}),   // orden entre los fijados (1-99); lo demás se ignora
      ...(d.sinPortada === true ? { sinPortada: true } : {}),   // «No mostrar en portada»: nunca entra al mosaico
      ...(med ? { ancho: med.ancho, alto: med.alto, bytes: med.bytes } : {})   // opcionales: los usa portada.js › seleccionarMosaico; el panel y el bot no leen este archivo
    };
  }).filter(p => p.contado > 0);
  for (const p of lista) if (!p.imgs.length && MUESTRAS[p.slug]) p.muestra = `/img/muestras/${MUESTRAS[p.slug]}.jpg`;   // al subir una foto real en el panel, la muestra desaparece sola
  if (conNotas.length) console.warn(`⚠ Notas internas ocultas en ${conNotas.length} producto(s), corrígelas en el panel: ${conNotas.join('; ')}`);
  return lista;
}

/* ---------- Fragmentos ---------- */
function marcaHTML() {
  // El logo siempre se ve entero; encima van el brillo, la luz del marco y el adorno de la temporada (portada.js › logoVivoHtml, lo cambia app.js › aplicarCampana)
  if (T.logo) return `<span class="logo-vivo"><img class="logo" src="${esc(T.logo)}" alt="${esc(T.nombre)}" width="180" height="58"><span class="logo-brillo" aria-hidden="true"></span><span class="logo-capa" data-logo-vivo aria-hidden="true">${PORTADA.logoVivoHtml('normal')}</span></span>`;
  return `<span class="marca-txt"><strong>${esc(T.nombreCorto)}</strong><span>${esc(T.lema)}</span></span>`;
}
function redesHTML() {
  const r = T.redes || {}, ic = { facebook: ['fb', 'Facebook'], instagram: ['ig', 'Instagram'], tiktok: ['tt', 'TikTok'], youtube: ['yt', 'YouTube'] };
  // Icono + nombre visible (antes era solo el icono, sin nombre para quien no lo reconoce ni para el lector de pantalla)
  return Object.keys(ic).filter(k => r[k]).map(k => `<a href="${esc(r[k])}" target="_blank" rel="noopener" aria-label="${ic[k][1]} de ${esc(T.nombre)}"><svg class="ico" aria-hidden="true"><use href="#i-${ic[k][0]}"/></svg><span class="red-txt">${ic[k][1]}</span></a>`).join('');
}
const icono = (id, cls) => `<svg class="${cls || 'ico'}" aria-hidden="true"><use href="#d-${esc(id)}"/></svg>`;
function riel(items, id) {
  return `<div class="riel" data-riel><button class="riel-btn ant" type="button" data-riel-ant aria-label="Anteriores" aria-controls="${id}"><svg class="ico"><use href="#i-flecha"/></svg></button>` +
    `<div class="carril" id="${id}">${items.map(tarjeta).join('')}</div>` +
    `<button class="riel-btn sig" type="button" data-riel-sig aria-label="Siguientes" aria-controls="${id}"><svg class="ico"><use href="#i-flecha"/></svg></button></div>`;
}

/* ---------- Preguntas frecuentes ---------- */
const FAQ = [
  ['¿Cómo saco un producto a crédito?', `Escoge el producto y escríbenos por WhatsApp o visita la tienda en ${T.direccion.calle}. Un asesor revisa tu solicitud, te indica los documentos que necesitas y te propone un plan de cuotas.`],
  ['¿Las cuotas que aparecen en la página son definitivas?', 'Son una referencia. La cuota final depende del estudio de crédito y del plazo que elijas; un asesor te la confirma antes de cerrar la compra.'],
  ['¿Hacen entregas a domicilio? ¿A qué municipios llegan?', `Sí. Entregamos en ${T.direccion.ciudad} y en gran parte de los municipios de Sucre y Córdoba. El domicilio es gratis en las zonas con cobertura: escríbenos por WhatsApp con tu municipio y te confirmamos si llegamos y qué día.`],
  ['¿Qué medios de pago reciben?', 'Efectivo, transferencia bancaria y algunas tarjetas de crédito. Pregúntanos antes si recibimos la tuya. También puedes comprar con crédito directo del almacén.'],
  ['¿Dónde pago las cuotas de mi crédito?', 'Puedes pagar en la tienda o por transferencia bancaria. Pide los datos de la transferencia, tu saldo y tus cuotas pendientes por la línea de WhatsApp de pagos y cartera.'],
  ['¿Qué hago si un producto que compré presenta una falla?', 'Escríbenos a la línea de servicio técnico con tu número de contrato y una descripción de la falla para gestionar la revisión.'],
  ['¿Puedo ver los productos en persona?', `Claro. Estamos en ${T.direccion.calle}, ${T.direccion.ciudad}. ${T.horarioTexto ? 'Horario: ' + T.horarioTexto.replace(/\.$/, '') + '.' : ''}`.trim()]
];

/* ---------- Datos estructurados ---------- */
function negocio() {
  const n = {
    '@type': ['Store', 'LocalBusiness'], '@id': DOM + '/#tienda', name: T.nombre, slogan: T.lema, url: DOM + '/',
    image: [DOM + '/img/fachada.jpg', DOM + '/img/og-portada.jpg'], logo: abs(T.logo || '/img/icono-512.png'), telephone: T.telefono, priceRange: '$$',
    currenciesAccepted: 'COP', paymentAccepted: 'Efectivo, transferencia bancaria, tarjeta de crédito, crédito directo',
    address: { '@type': 'PostalAddress', streetAddress: T.direccion.calle, addressLocality: T.direccion.ciudad, addressRegion: T.direccion.departamento, postalCode: T.direccion.codigoPostal, addressCountry: T.direccion.pais },
    areaServed: [{ '@type': 'City', name: T.direccion.ciudad }, { '@type': 'State', name: 'Sucre' }, { '@type': 'State', name: 'Córdoba' }],
    sameAs: [T.googlePerfil, ...Object.values(T.redes || {})].filter(Boolean)
  };
  if (T.correo) n.email = T.correo;
  if (T.geo && T.geo.lat) n.geo = { '@type': 'GeoCoordinates', latitude: T.geo.lat, longitude: T.geo.lng };
  if (T.horario && T.horario.length) n.openingHoursSpecification = T.horario.map(h => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.dias.map(d => 'https://schema.org/' + ({ Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' }[d])), opens: h.abre, closes: h.cierra }));
  // Festivos cerrados: 00:00 a 00:00 en esa fecha, como pide Google. Solo los de los próximos 90 días; cada publicación los renueva
  if (n.openingHoursSpecification && T.cierraFestivos) n.openingHoursSpecification.push(...proximosFestivos(new Date(), 90).map(f => ({ '@type': 'OpeningHoursSpecification', opens: '00:00', closes: '00:00', validFrom: f, validThrough: f })));
  if (T.nit) n.taxID = T.nit;
  return n;
}
function productoLD(p) {
  const o = {
    '@type': 'Product', '@id': DOM + p.url + '#producto', name: p.nombre, sku: p.slug, url: DOM + p.url, category: `${p.dept} > ${p.sub}`,
    description: p.desc || `${p.nombre} disponible en ${T.nombre}, ${T.direccion.ciudad}. Crédito directo y entrega a domicilio en Sucre y Córdoba.`,
    image: p.imgs.map(abs),
    offers: { '@type': 'Offer', url: DOM + p.url, priceCurrency: 'COP', price: precioVigente(p), availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition', seller: { '@id': DOM + '/#tienda' } }
  };
  if (p.marca) o.brand = { '@type': 'Brand', name: p.marca };
  if (p.color) o.color = p.color;
  if (!o.image.length) delete o.image;
  return o;
}

/* ---------- Plantilla común ---------- */
const PLANTILLA = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
const corte = (a, b) => PLANTILLA.slice(PLANTILLA.indexOf(a), PLANTILLA.indexOf(b) + b.length);
const CABECERA = corte('<!--CABECERA-->', '<!--/CABECERA-->');
const PIE = corte('<!--PIE-->', '<!--/PIE-->');
const FUENTES = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Figtree:wght@400;600;700;800&display=swap" rel="stylesheet">';

let COMUNES = {};
function headExtra() {
  let h = '';
  if (T.googleVerificacion) h += `<meta name="google-site-verification" content="${esc(T.googleVerificacion)}">`;
  if (T.metaVerificacion) h += `<meta name="facebook-domain-verification" content="${esc(T.metaVerificacion)}">`;
  return h;
}
function datosPolitica() {
  const d = T.datosPersonales || {}, wa = T.whatsapp || {}, c = T.condiciones || {};
  const bonito = n => String(n || '').replace(/^57/, '').replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
  return {
    RAZON_SOCIAL: esc(d.razonSocial || T.nombre), CORREO_DATOS: esc(d.correo || T.correo || ''), TEL_DATOS: esc(d.telefono || T.telefono),
    AREA_DATOS: esc(d.area || 'Administración'), POLITICA_VERSION: esc(d.version || '1'), POLITICA_FECHA: esc(d.vigenteDesde || ''),
    CONDICIONES_VERSION: esc(c.version || '1'), CONDICIONES_FECHA: esc(c.vigenteDesde || ''),
    WA_VENTAS_TXT: bonito(wa.ventas), WA_CARTERA_TXT: bonito(wa.cartera), WA_SOPORTE_TXT: bonito(wa.soporte)
  };
}
function fichas(html, extra) {
  const mapaQ = encodeURIComponent(`${T.nombre}, ${T.direccion.calle}, ${T.direccion.ciudad}, ${T.direccion.departamento}`);
  const t = Object.assign({
    NOMBRE: esc(T.nombre), CORREO: esc(T.correo || ''), LEMA: esc(T.lema), ANIOS: T.anios, TEL: esc(T.telefono), TEL_LINK: T.telefono.replace(/[^\d+]/g, ''),
    DIR: esc(T.direccion.calle), CIUDAD: esc(T.direccion.ciudad), DEPTO: esc(T.direccion.departamento), DOMINIO: DOM,
    WA_VENTAS: (T.whatsapp || {}).ventas || '', HORARIO: esc(T.horarioTexto || ''), NIT: esc(T.nit || ''), ANIO: new Date().getFullYear(),
    GOOGLE_PERFIL: esc(T.googlePerfil || ''), MAPA_Q: mapaQ, ...datosPolitica(), HEAD_EXTRA: headExtra(), MARCA: marcaHTML(), REDES: redesHTML()
  }, COMUNES, extra || {});
  // dos pasadas: algunos fragmentos contienen fichas
  let out = html;
  for (let i = 0; i < 2; i++) out = out.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in t ? t[k] : ''));
  return out;
}
function pagina({ titulo, descripcion, url, imagen, tipoOG, schema, cuerpo, bodyAttrs, extra, noindex }) {
  return fichas(`<!doctype html>
<html lang="es-CO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${DOM}${url}">
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<meta name="theme-color" content="#2E3095">
<meta property="og:type" content="${tipoOG || 'website'}">
<meta property="og:locale" content="es_CO">
<meta property="og:site_name" content="{{NOMBRE}}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:url" content="${DOM}${url}">
<meta property="og:image" content="${esc(imagen || DOM + '/img/og-portada.jpg')}">
<meta name="twitter:card" content="summary_large_image">
{{HEAD_EXTRA}}
<link rel="icon" href="/img/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/img/icono-192.png">
<link rel="manifest" href="/manifest.webmanifest">
${FUENTES}
<link rel="stylesheet" href="/assets/styles.css">
<script type="application/ld+json">${ld({ '@context': 'https://schema.org', '@graph': schema })}</script>
</head>
<body ${bodyAttrs || ''}>
<a class="sr" href="#contenido">Saltar al contenido</a>
${CABECERA}
<main id="contenido">
${cuerpo}
</main>
${PIE}
<script src="/assets/config.js"></script>
<script src="/assets/comun.js"></script>
<script src="/assets/portada.js"></script>
${extra || ''}
<script src="/assets/app.js" defer></script>
</body>
</html>`);
}
function migas(items) {
  const html = '<nav class="migas" aria-label="Ruta"><ol>' + items.map((it, i) => i < items.length - 1 ? `<li><a href="${esc(it[1])}">${esc(it[0])}</a></li>` : `<li aria-current="page">${esc(it[0])}</li>`).join('') + '</ol></nav>';
  const schema = { '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: DOM + it[1] })) };
  return { html, schema };
}

/* ---------- Título de Google de una ficha ---------- */
// Termina siempre en « | Almacén Metálicas Sincelejo» (la marca corta se confunde con artículos metálicos) y mide ≤ 70 caracteres reales.
// Qué se sacrifica, en este orden, cuando el nombre no cabe: (1) «a crédito»; (2) palabras de relleno del nombre (de derecha a izquierda);
// (3) la marca añadida al final; (4) la marca que ya viene dentro del nombre. NUNCA se quitan litros, kilos, pulgadas, medidas ni el modelo
// (palabras con número, unidades que siguen a un número, siglas y códigos), porque son lo que distingue una ficha de otra.
// Los títulos de todas las fichas son ÚNICOS (titulosProductos): si dos quedan iguales se protegen las palabras que las distinguen y, si aun así
// coinciden, se añade al final el modelo que trae la dirección (slug) de la ficha.
const TITULO_MAX = 70, TITULO_SUFIJO = ` | ${T.nombre}`;
const T_CONECTOR = /^(de|del|con|y|e|para|a|en|por|x|sin|la|el|los|las|un|una|al)$/i;
const T_UNIDAD = /^(l|lt|lts|litro|litros|kg|kilo|kilos|libra|libras|pulgada|pulgadas|btu|btus|puesto|puestos|puerta|puertas|cm|mm|m|mt|mts|metro|metros|botella|botellas|cubeta|cubetas|gaveta|gavetas|kw|w|v|hp|hz|gb|tb|pie|pies|bandeja|bandejas|nivel|niveles|cuerpo|cuerpos|hornilla|hornillas|quemador|quemadores|velocidad|velocidades|plaza|plazas|años|meses|cuotas)$/i;
const T_ETIQUETA = /^(calibre|modelo|ref|referencia|serie|tipo|capacidad|no|nro)$/i;
const SOLO_LETRAS = w => w.replace(/[^\p{L}\p{N}]/gu, '');
const tPal = w => sinTilde(w).replace(/[^\p{L}\p{N}.]/gu, '').toLowerCase();
const tTieneNum = w => /\d/.test(w);
function tProtegida(w, i, ws, marcaN) {
  if (i === 0) return true;                                   // el tipo de producto («Nevera», «Lavadora»)
  if (i === 1 && SOLO_LETRAS(ws[0]).length <= 4 && !tTieneNum(w)) return true;   // «Aire Acondicionado», «Juego de…»: el tipo tiene dos palabras
  if (tTieneNum(w)) return true;                              // 211, 700L, CH-100, 1.50, 200x90x27
  const ant = ws[i - 1] || '', sig = ws[i + 1] || '', n = SOLO_LETRAS(w);
  if (tTieneNum(ant) && T_UNIDAD.test(n)) return true;       // «litros» tras 211, «Puertas» tras 2
  if (/^x$/i.test(n) && (tTieneNum(ant) || tTieneNum(sig) || T_UNIDAD.test(SOLO_LETRAS(ant)))) return true;   // «1 M x 1.50 CM»
  if (T_ETIQUETA.test(n) && tTieneNum(sig)) return true;      // «Calibre 22», «Modelo 5»
  if (/^[A-ZÁÉÍÓÚÜÑ0-9-]{2,6}$/.test(n) && tPal(n) !== marcaN) return true;   // siglas y modelos: NF, QLED, SCH, HD
  return false;
}
function tituloNombre(nombre, marca, extra, cola) {
  const cupo = TITULO_MAX - TITULO_SUFIJO.length;
  const prot = extra || new Set();
  const ws = String(nombre).trim().split(/\s+/);
  const marcaN = tPal(marca || '');
  const enNombre = marcaN && ws.some(w => { const q = tPal(w); return q === marcaN || (q.length >= 4 && marcaN.length >= 4 && q.slice(0, 4) === marcaN.slice(0, 4)); });   // «Hisense» y «Hisence» son la misma marca: no se repite
  let add = marca && !enNombre ? marca : '';
  const colaW = String(cola || '').split(/\s+/).filter(Boolean);
  let cred = true;
  const lista = ws.map((w, i) => ({ w, i, fija: tProtegida(w, i, ws, marcaN) || prot.has(tPal(w)), marca: !!marcaN && tPal(w) === marcaN, vivo: true }));
  colaW.forEach((w, k) => lista.push({ w, i: ws.length + k, fija: true, marca: false, vivo: true }));   // lo que distingue esta ficha de otra igual: no se quita
  const armar = () => lista.filter(x => x.vivo).map(x => x.w).join(' ') + (add ? ' ' + add : '') + (cred ? ' a crédito' : '');
  if (armar().length > cupo) cred = false;
  const ultimo = f => { for (let k = lista.length - 1; k >= 0; k--) if (lista[k].vivo && f(lista[k])) return lista[k]; return null; };
  while (armar().length > cupo) {
    const sal = ultimo(x => x.i > 0 && !x.fija && !x.marca);
    if (sal) { sal.vivo = false; continue; }
    if (add) { add = ''; continue; }
    const mw = ultimo(x => x.i > 0 && x.marca);
    if (mw) { mw.vivo = false; continue; }
    const ult = ultimo(x => x.i > 0);   // último recurso (nombres con demasiados números): de derecha a izquierda, sin cortar palabras
    if (!ult) break; ult.vivo = false;
  }
  let ult; while ((ult = ultimo(x => x.i > 0)) && T_CONECTOR.test(SOLO_LETRAS(ult.w)) && !ult.fija) ult.vivo = false;   // nunca termina en «de», «con», «y»…
  return armar().replace(/[\s,;:.\-–]+$/, '');
}
// Títulos de TODAS las fichas, sin repetir ninguno. Devuelve Map slug → título (sin el sufijo de la marca).
function titulosProductos(productos) {
  const out = new Map(), clave = t => sinTilde(t).toLowerCase();
  for (const p of productos) out.set(p.slug, tituloNombre(p.nombre, p.marca));
  const grupos = () => { const g = new Map(); for (const p of productos) { const k = clave(out.get(p.slug)); if (!g.has(k)) g.set(k, []); g.get(k).push(p); } return [...g.values()].filter(x => x.length > 1); };
  // 1) protege las palabras que distinguen cada ficha de las otras del grupo
  for (const gr of grupos()) {
    for (const p of gr) {
      const otras = new Set(); for (const q of gr) if (q !== p) for (const w of q.nombre.split(/\s+/)) otras.add(tPal(w));
      const dif = new Set(p.nombre.split(/\s+/).map(tPal).filter(w => w && !otras.has(w)));
      if (dif.size) out.set(p.slug, tituloNombre(p.nombre, p.marca, dif));
    }
  }
  // 2) si aun así coinciden, se añade al final lo que trae la dirección de la ficha y no está en el título (el modelo, en minúsculas y legible);
  //    la ficha que no trae nada nuevo queda como está: basta con que las otras se distingan de ella
  for (const gr of grupos()) {
    for (const p of gr) {
      const ya = new Set(p.nombre.split(/\s+/).map(tPal)); for (const w of out.get(p.slug).split(/\s+/)) ya.add(tPal(w)); if (p.marca) ya.add(tPal(p.marca));
      const resto = p.slug.split('-').filter(x => x && !ya.has(tPal(x)));
      if (resto.length) out.set(p.slug, tituloNombre(p.nombre, p.marca, null, resto.join(' ')));
    }
  }
  // 3) último recurso (nombres iguales y direcciones sin nada nuevo): se numera
  const vistos = new Map();
  for (const p of productos) { let t = out.get(p.slug), k = clave(t); if (vistos.has(k)) { const n = vistos.get(k) + 1; vistos.set(k, n); t = `${t} (${n})`; out.set(p.slug, t); k = clave(t); } vistos.set(k, vistos.get(k) || 1); }
  return out;
}

/* ---------- Página de producto ---------- */
function detalleHTML(p) {
  const c = cuota(p), d = descuento(p);
  const gal = `<div class="galeria"><div class="principal${p.imgs[0] ? ' conf' : ''}"${fondo(p.imgs[0])}>${p.imgs[0] ? `<img data-foto-principal src="${esc(p.imgs[0])}" alt="${esc(p.nombre)}" width="700" height="700" fetchpriority="high">` : MS.foto(p, 700)}${d ? `<span class="dto grande">-${d}%</span>` : ''}</div>${p.imgs.length > 1 ? '<div class="miniaturas">' + p.imgs.map((src, i) => `<button type="button" data-mini="${i}" aria-label="Foto ${i + 1}" aria-current="${i === 0}"><img src="${esc(src)}" alt="${esc(p.nombre)}, foto ${i + 1}" loading="lazy"></button>`).join('') + '</div>' : ''}</div>`;
  const precio = `<div class="caja-precio">${c ? `<div class="credito"><small>Cuota a crédito${p.estimado ? ' (aproximada)' : ''}</small><strong>${pesos(c)}</strong> <span>al mes × ${p.meses} meses</span></div>` : ''}<div class="contado-l"><span>Precio de contado</span><span>${rebajado(p) ? `<s>${pesos(p.contado)}</s> ` : ''}<b>${pesos(precioVigente(p))}</b></span></div></div>`;
  const ft = [['Marca', p.marca], ['Color', p.color], ['Categoría', p.sub]].filter(x => x[1]);
  const msg = encodeURIComponent(`Hola, me interesa este producto:\n• ${p.nombre}${p.marca ? ' (' + p.marca + ')' : ''}\nContado: ${pesos(precioVigente(p))}${c ? `\nCuota: ${pesos(c)} x ${p.meses} meses${MS.aprox(p)}` : ''}\n${DOM}${p.url}`);
  return `${gal}<div class="detalle">${p.marca ? `<p class="meta">${esc(p.marca)}</p>` : ''}<h1>${esc(p.nombre)}</h1>${precio}${MS.notaMuestra(p)}${p.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}${ft.length ? '<dl class="ficha-tecnica">' + ft.map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('') + '</dl>' : ''}<div class="botones"><a class="btn btn-wa" target="_blank" rel="noopener" data-wa-producto="${esc(p.slug)}" href="https://wa.me/${(T.whatsapp || {}).ventas}?text=${msg}"><svg class="ico"><use href="#i-wa"/></svg>¡Lo quiero!</a><button class="btn btn-sec" type="button" data-agregar="${esc(p.slug)}">Agregar a mi pedido</button></div><ul class="garantias"><li><svg class="ico"><use href="#i-cuota"/></svg>Crédito directo con el almacén</li><li><svg class="ico"><use href="#i-camion"/></svg>Domicilio gratis en Sucre y Córdoba (en zonas con cobertura)</li><li><svg class="ico"><use href="#i-tienda"/></svg>Míralo en la tienda: ${esc(T.direccion.calle)}</li><li><svg class="ico"><use href="#i-sello"/></svg><a href="/terminos-y-condiciones/#garantia">Cómo funcionan la garantía y las devoluciones</a></li></ul><p class="nota">Precios en COP. La cuota depende del estudio de crédito; un asesor la confirma.</p></div><div class="barra-compra">${MS.etiqueta(p, 'mini')}<a class="btn btn-wa" target="_blank" rel="noopener" data-wa-producto="${esc(p.slug)}" href="https://wa.me/${(T.whatsapp || {}).ventas}?text=${msg}"><svg class="ico"><use href="#i-wa"/></svg>¡Lo quiero!</a></div>`;
}

/* ---------- Página de listado (departamento, categoría, búsqueda) ---------- */
function htmlPaginacion(total, actual, base) {
  const n = Math.ceil(total / POR_PAGINA); if (n <= 1) return '';
  const url = k => k === 1 ? base : `${base}pagina/${k}/`;
  let h = '<nav class="paginacion" aria-label="Páginas">';
  if (actual > 1) h += `<a class="pag-flecha" href="${url(actual - 1)}" rel="prev">Anterior</a>`;
  for (let k = 1; k <= n; k++) {
    if (n > 7 && k !== 1 && k !== n && Math.abs(k - actual) > 1) { if (k === 2 || k === n - 1) h += '<span class="pag-puntos">…</span>'; continue; }
    h += k === actual ? `<span class="pag-num" aria-current="page">${k}</span>` : `<a class="pag-num" href="${url(k)}">${k}</a>`;
  }
  if (actual < n) h += `<a class="pag-flecha" href="${url(actual + 1)}" rel="next">Siguiente</a>`;
  return h + '</nav>';
}
function htmlListado({ h1, intro, chips, items, actual, base, alcance }) {
  const ini = (actual - 1) * POR_PAGINA;
  const pagina = items.slice(ini, ini + POR_PAGINA);
  const total = items.length;
  return `<section class="listado" data-listado data-alcance='${esc(JSON.stringify(alcance))}' data-pagina-actual="${actual}" data-base="${esc(base)}">
<div class="envoltura">
  <header class="listado-cab"><h1>${esc(h1)}</h1>${intro ? `<p>${intro}</p>` : ''}</header>
  ${chips ? `<nav class="subcats" aria-label="Categorías">${chips}</nav>` : ''}
  <div class="listado-cuerpo">
    <aside class="filtros" data-filtros aria-label="Filtros">
      <div class="filtros-cab"><strong>Filtrar</strong><button class="cerrar" type="button" data-cerrar-filtros aria-label="Cerrar filtros">×</button></div>
      <div data-facetas><p class="nota">Cargando filtros…</p></div>
      <div class="filtros-pie"><button class="btn btn-azul" type="button" data-cerrar-filtros>Ver productos</button></div>
    </aside>
    <div class="resultados">
      <div class="barra-res">
        <button class="btn-filtrar" type="button" data-abrir-filtros><svg class="ico"><use href="#i-filtro"/></svg>Filtrar</button>
        <span class="total" data-total aria-live="polite">${total} ${total === 1 ? 'producto' : 'productos'}</span>
        <label class="orden"><span>Ordenar por</span><select data-orden>
          <option value="relevancia">Recomendados</option><option value="descuento">Mayor descuento</option><option value="cuota">Menor cuota</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option>
        </select></label>
      </div>
      <div class="chips-activos" data-activos></div>
      <div class="rejilla" data-rejilla>${pagina.map(tarjeta).join('')}</div>
      <div data-paginacion>${htmlPaginacion(total, actual, base)}</div>
    </div>
  </div>
</div>
</section>`;
}

/* ---------- Programa principal ---------- */
(async function () {
  const i = process.argv.indexOf('--local');
  let docs;
  if (i > -1) docs = JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8'));
  else {
    try { docs = await leerFirestore(); }
    catch (e) {
      console.error('⚠️  No se pudo leer Firestore:', e.message);
      console.error('    El sitio se publicará sin productos. Revisa las reglas (firestore.rules).');
      docs = [];
    }
  }

  let docsEntregas = [];
  const ie = process.argv.indexOf('--entregas');
  if (ie > -1) docsEntregas = JSON.parse(fs.readFileSync(process.argv[ie + 1], 'utf8'));
  else if (i === -1) {
    try { docsEntregas = await leerEntregas(); }
    catch (e) { console.error('⚠️  No se pudieron leer las entregas (revisa firestore.rules):', e.message); }
  }

  let docsCampanas = [];
  if (i === -1) {
    try { docsCampanas = await leerCampanasWeb(); console.log(`✔ ${docsCampanas.length} campañas del panel`); }
    catch (e) { console.error('⚠️  No se pudieron leer las campañas del panel; se usa el calendario por defecto:', e.message); }
  }

  fs.rmSync(DIST, { recursive: true, force: true });
  copiar(PUB, DIST);
  const productos = normalizar(docs).sort(ORDENES.relevancia);
  const entregas = normalizarEntregas(docsEntregas);
  console.log(`✔ ${entregas.length} entregas publicadas`);
  console.log(`✔ ${productos.length} productos activos`);

  /* --- Árbol departamento → categorías --- */
  const arbol = DEPTOS.map(d => {
    const items = productos.filter(p => p.deptSlug === d.slug);
    const subs = {};
    items.forEach(p => { (subs[p.subSlug] = subs[p.subSlug] || { slug: p.subSlug, nombre: p.sub, items: [] }).items.push(p); });
    const lista = Object.values(subs).sort((a, b) => b.items.length - a.items.length || a.nombre.localeCompare(b.nombre, 'es'));
    return { ...d, items, subs: lista, url: `/categoria/${d.slug}/` };
  }).filter(d => d.items.length);
  const conSubs = d => d.subs.length > 1;
  const urlSub = (d, s) => conSubs(d) ? `${d.url}${s.slug}/` : d.url;
  productos.forEach(p => { const d = arbol.find(x => x.slug === p.deptSlug); const s = d.subs.find(x => x.slug === p.subSlug); p.subUrl = urlSub(d, s); p.deptUrl = d.url; });

  /* --- Fragmentos comunes (menú, pie) --- */
  const NAV_DEPTOS = arbol.map(d => `<a href="${d.url}" data-dept="${d.slug}">${esc(d.nombre)}</a>`).join('');
  const MEGA = arbol.map(d => `<div class="mega-col"><a class="mega-dept" href="${d.url}">${icono(d.icono)}<span>${esc(d.nombre)}</span></a>${conSubs(d) ? '<ul>' + d.subs.map(s => `<li><a href="${urlSub(d, s)}">${esc(s.nombre)} <small>${s.items.length}</small></a></li>`).join('') + `<li><a class="mega-todo" href="${d.url}">Ver todo</a></li></ul>` : ''}</div>`).join('');
  const PIE_CATS = arbol.map(d => `<li><a href="${d.url}">${esc(d.nombre)}</a></li>`).join('') || '<li><a href="/">Inicio</a></li>';
  COMUNES = { NAV_DEPTOS, MEGA, PIE_CATS };

  /* --- catalogo.json (lo usa el navegador) --- */
  escribir('version.json', JSON.stringify({ generado: INICIO }));
  escribir('catalogo.json', JSON.stringify({ generado: INICIO, porPagina: POR_PAGINA, productos }));

  /* --- Inicio --- */
  const conFoto = productos.filter(p => p.imgs.length);
  const ofertas = productos.filter(enOferta).sort(ORDENES.descuento);
  const cuotaMin = cuotaDesdeSegura(productos);   // null → la franja no se muestra
  { // Aviso (no falla el build): una cifra con pocos productos válidos es frágil
    const validos = productos.filter(cuentaParaCuotaDesde).length;
    if (!cuotaMin) console.warn('⚠ Cuotas desde: ningún producto válido (con foto, crédito confirmado, plazo coherente y contado ≥ piso); la franja de portada no se muestra.');
    else if (validos < 3) { const f = productoCuotaDesde(productos).producto; console.warn(`⚠ Cuotas desde: solo ${validos} producto(s) válido(s); la cifra (${pesos(cuotaMin)}) la fija «${f.nombre}». Revisa que su crédito sea correcto.`); }
  }
  // Mosaico de portada: los 5 productos reales con mejores fotos (portada.js › seleccionarMosaico: calidad, «Destacado» y orden del panel, oferta, crédito confirmado, variedad).
  // El HTML prerenderizado (Google y quien no tiene JavaScript) usa un azar fijo; el navegador rota en cada visita (app.js › iniciarMosaico) con el grupo amplio de catalogo.json.
  const MOSAICO_SEL = PORTADA.seleccionarMosaico(productos, { azar: () => 0.5 });
  { // Aviso (no falla el build): qué entró al mosaico y cuántos candidatos hubo
    const hay = productos.filter(p => p.imgs.length), malas = hay.filter(p => PORTADA.calidadFoto(p) === 'mala' && p.destacado !== true), vetados = hay.filter(p => p.sinPortada === true);
    console.log(`Mosaico de portada: ${MOSAICO_SEL.length} producto(s) de ${hay.length} con foto (${malas.length} con foto de baja calidad, ${vetados.length} excluidos desde el panel): ${MOSAICO_SEL.map(p => p.slug).join(', ') || '—'}`);
    if (!MOSAICO_SEL.length) console.warn('⚠ Mosaico de portada: ningún producto cumple (con foto de calidad); la portada sale sin mosaico.');
  }
  // Fachada real: sello de confianza al pie del mosaico, enlace a la sección de la tienda (#tienda: datos y mapa). Una sola imagen de 480 px (se muestra a 96-120 px: 4x para pantallas densas)
  const SELLO_TIENDA = `<a class="mz-tienda" href="#tienda"><img src="/img/fachada-sello-480.jpg" alt="Fachada de {{NOMBRE}} en la Avenida Okola, Sincelejo: edificio de dos pisos con el letrero del almacén y marcas de electrodomésticos" width="480" height="360" loading="lazy" decoding="async"><span><b>Visítanos en la Avenida Okola</b><small>Más de {{ANIOS}} años en Sucre</small></span></a>`;
  const heroMosaico = `<section class="hero-mosaico" data-entrar="1" aria-label="Productos del almacén con crédito directo"><div class="mz-lista" data-mosaico>${PORTADA.mosaicoHtml(MOSAICO_SEL, MS)}</div>${SELLO_TIENDA}</section>`;
  // Campaña vigente al compilar (lo que ve Google y quien no tiene JavaScript); el navegador la recalcula al cargar (app.js › iniciarCampana)
  const CAMP = PORTADA.campanaVigente(new Date(), PORTADA.desdeFirestore(docsCampanas, new Date(Date.now() - 5 * 3600000).getUTCFullYear()));
  const CINTA_CAMPANA = `<div class="camp-cinta" data-camp-cinta>${PORTADA.cintaHtml(CAMP)}</div>`;
  // El H1 es lo que vende la tienda (fijo, lo lee Google); el titular de campaña, que cambia con la temporada, va grande pero no es el H1
  const SLIDER = `<div class="hero envoltura">
    <div class="hero-txt"><div class="hero-titular" data-entrar="0">${PORTADA.titularHtml(CAMP)}</div>
    <p data-entrar="1" data-camp-sub${PORTADA.subtituloPortada(CAMP) ? '' : ' hidden'}>${esc(PORTADA.subtituloPortada(CAMP))}</p>
    <h1 class="hero-vende" data-entrar="1">Electrodomésticos y muebles a crédito directo en Sincelejo</h1>
    <div class="ctas" data-entrar="1"><a class="btn btn-rojo" href="#departamentos">Ver productos</a><a class="btn btn-borde-claro" href="https://wa.me/{{WA_VENTAS}}?text=Hola%2C%20quiero%20saber%20c%C3%B3mo%20sacar%20un%20cr%C3%A9dito" target="_blank" rel="noopener" data-wa="ventas" data-origen="portada" data-wa-portada><span class="lq">¡Lo quiero!</span><small>Habla con un asesor por WhatsApp</small></a></div></div>
    ${heroMosaico}</div>`;

  // Franja propia bajo el hero (fuera de .hero-txt y de la tarjeta del producto): así no se lee como si fuera del producto de la tarjeta
  const FRANJA_CUOTAS = cuotaMin ? `<p class="franja-cuotas"><span class="envoltura">Productos seleccionados con cuota confirmada desde <b>${pesos(cuotaMin)}</b> al mes. La cuota de cada producto puede variar: mírala antes de decidir.</span></p>` : '';

  // Cinta de entregas reales bajo la portada: prueba social apenas entra el cliente
  // No dice «hace poco»: la página no se vuelve a armar sola con el paso de los días, y la frase dejaría de ser cierta
  const TICKER = entregas.length >= 3 ? (() => {
    const chip = e => `<li><img src="${esc(e.foto)}" alt="" width="40" height="40" loading="lazy"><span><b>${esc(e.municipio)}</b>${e.producto ? ' · ' + esc(e.producto) : ''}</span></li>`;
    const lista = entregas.map(chip).join('');
    return `<section class="cinta" aria-label="Entregas a clientes"><div class="cinta-cab"><span class="cinta-punto" aria-hidden="true"></span>Ya entregamos en</div><div class="cinta-vista"><ul class="cinta-pista">${lista}<li class="cinta-fin"><a href="#entregas">Ver entregas</a></li></ul><ul class="cinta-pista" aria-hidden="true">${lista}<li class="cinta-fin"><a href="#entregas" tabindex="-1">Ver entregas</a></li></ul></div></section>`;
  })() : '';

  const DEPTOS_HTML = arbol.map(d => {
    const conImg = d.items.find(p => p.imgs.length) || d.items.find(p => p.muestra);
    const cuotaD = cuotaDesdeSegura(d.items);
    const desde = cuotaD ? `Cuota confirmada desde <b>${pesos(cuotaD)}</b>` : `Desde <b>${pesos(Math.min(...d.items.map(precioVigente)))}</b>`;
    // Foto real del primer producto del departamento (encuadre uniforme por CSS); si no hay, una de muestra; sin ninguna, un panel neutro con el icono del departamento
    return `<a class="depto${conImg ? '' : ' sin-img'}" href="${d.url}"><span class="depto-foto">${conImg ? `<img src="${esc(conImg.imgs[0] || conImg.muestra)}" alt="" width="320" height="320" loading="lazy">${conImg.imgs.length ? '' : '<span class="letrero-muestra">Foto de referencia</span>'}` : icono(d.icono, 'depto-ico')}</span><span class="depto-txt"><strong>${esc(d.nombre)}</strong><small>${desde}</small></span></a>`;
  }).join('');

  const OFERTAS = ofertas.length ? `<section class="seccion ofertas" id="ofertas" aria-labelledby="t-ofertas"><div class="envoltura"><div class="titulo-sec"><div><h2 id="t-ofertas">Ofertas de hoy</h2><p>Precios especiales mientras haya existencias.</p></div>${ofertas.length > 5 ? `<a class="btn btn-blanco" href="/buscar/?ofertas=1">Ver todas (${ofertas.length})</a>` : ''}</div>${riel(ofertas.slice(0, 12), 'riel-ofertas')}</div></section>` : '';

  const negocioD = arbol.find(d => d.slug === 'equipos-para-negocio');
  const NEGOCIO = negocioD ? `<section class="seccion" aria-labelledby="t-negocio"><div class="envoltura"><div class="banda-negocio">
    <div class="bn-txt"><h2 id="t-negocio">¿Tienes tienda, restaurante o negocio?</h2><p>${esc(negocioD.descripcion || '')} También a crédito directo.</p><a class="btn btn-rojo" href="${negocioD.url}">Ver equipos para negocio</a></div>
    <div class="bn-fotos">${negocioD.items.filter(p => p.imgs.length).slice(0, 3).map(p => `<a class="conf" href="${p.url}"${fondo(p.imgs[0])}><img src="${esc(p.imgs[0])}" alt="${esc(p.nombre)}" width="200" height="200" loading="lazy"></a>`).join('')}</div>
  </div></div></section>` : '';

  // No repetir en las vitrinas lo que ya se vio en "Ofertas de hoy": antes salían las mismas lavadoras dos veces seguidas.
  const yaVistos = new Set(ofertas.slice(0, 12).map(p => p.slug));
  const restantes = d => d.items.filter(p => !yaVistos.has(p.slug));
  const conFotoNuevas = d => restantes(d).filter(p => p.imgs.length).length;
  const rielDeptos = [...arbol].filter(d => d.slug !== 'equipos-para-negocio' && conFotoNuevas(d) >= 4).sort((a, b) => conFotoNuevas(b) - conFotoNuevas(a) || b.items.length - a.items.length).slice(0, 2)
    .map(d => ({ ...d, vitrina: [...restantes(d).filter(p => p.imgs.length), ...restantes(d).filter(p => !p.imgs.length)].slice(0, 10) }));
  const RIELES = rielDeptos.map((d, k) => `<section class="seccion${k % 2 === 1 ? ' gris' : ''}" aria-labelledby="t-r-${d.slug}"><div class="envoltura"><div class="titulo-sec"><div><h2 id="t-r-${d.slug}">${esc(d.nombre)}</h2>${conSubs(d) ? `<p class="mini-subs">${d.subs.slice(0, 5).map(s => `<a href="${urlSub(d, s)}">${esc(s.nombre)}</a>`).join('')}</p>` : ''}</div><a class="btn btn-ver" href="${d.url}">Ver todos (${d.items.length})</a></div>${riel(d.vitrina, 'riel-' + d.slug)}</div></section>`).join('');

  // "Así compras": cada paso con su imagen (producto real, conversación de WhatsApp, entrega)
  const enMosaico = new Set(MOSAICO_SEL), ejemplo = conFoto.find(p => !enMosaico.has(p) && cuota(p)) || MOSAICO_SEL[0] || conFoto[0];   // un ejemplo que no repita lo que ya se ve en el mosaico
  const ejC = ejemplo && cuota(ejemplo);
  const PASOS = `<ol class="pasos">
    <li><div class="paso-vis paso-prod">${ejemplo ? `<img src="${esc(ejemplo.imgs[0])}" alt="" width="220" height="220" loading="lazy"><span class="paso-chip">${ejC ? `<b>${pesos(ejC)}</b> al mes` : `<b>${pesos(precioVigente(ejemplo))}</b>`}</span>` : icono('hogar', 'paso-ico')}</div>
      <h3>Arma tu pedido</h3><p>Toca «Agregar a mi pedido» en lo que te guste. Puedes llevar varios.</p></li>
    <li><div class="paso-vis paso-chat" aria-hidden="true"><span class="chat-cab"><svg class="ico"><use href="#i-wa"/></svg>Ventas · {{NOMBRE}}</span>
      <span class="burbuja yo">Hola, ¡lo quiero!<br>Este es mi pedido:<br>• 1 × ${esc(ejemplo ? ejemplo.nombre : 'Nevera')}${ejC ? `<br>${pesos(ejC)} x ${ejemplo.meses} meses${MS.aprox(ejemplo)}` : ''}</span>
      <span class="burbuja ellos">¡Hola! Con gusto te ayudamos con tu crédito.</span></div>
      <h3>Envía tu pedido por WhatsApp</h3><p>Un asesor confirma disponibilidad, entrega y la cuota que te sirve.</p></li>
    <li>${entregas[0] ? `<div class="paso-vis paso-foto"><img src="${esc(entregas[0].foto)}" alt="Entrega en ${esc(entregas[0].municipio)}" width="420" height="300" loading="lazy"><span class="paso-chip">${esc(entregas[0].municipio)}</span></div>` : `<div class="paso-vis paso-entrega"><svg class="camion" aria-hidden="true"><use href="#i-camion"/></svg><span class="ruta" aria-hidden="true"></span><span class="paso-chip">Sucre y Córdoba</span></div>`}
      <h3>Recíbelo en tu casa</h3><p>Te lo llevamos a tu casa en Sincelejo y en gran parte de Sucre y Córdoba (sujeto a cobertura), o lo recoges en la tienda.</p></li>
  </ol>`;

  // Entregas reales: foto + municipio; el video vive en Instagram
  const IG = (T.redes || {}).instagram || '';
  const ENTREGAS = entregas.length ? `<section class="seccion entregas" id="entregas" aria-labelledby="t-entregas"><div class="envoltura">
    <div class="titulo-sec"><div><h2 id="t-entregas">Entregas reales</h2><p>Clientes que ya recibieron su producto en Sucre y Córdoba.</p></div>${IG ? `<a class="btn btn-ig" href="${esc(IG)}" target="_blank" rel="noopener" data-evento="ver_instagram"><svg class="ico"><use href="#i-ig"/></svg>Síguenos en Instagram</a>` : ''}</div>
    <div class="riel" data-riel><button class="riel-btn ant" type="button" data-riel-ant aria-label="Anteriores" aria-controls="riel-entregas"><svg class="ico"><use href="#i-flecha"/></svg></button>
    <div class="carril carril-entregas" id="riel-entregas">${entregas.map(e => {
      const cuerpo = `<img src="${esc(e.foto)}" alt="Entrega${e.producto ? ' de ' + esc(e.producto) : ''} en ${esc(e.municipio)}" width="360" height="450" loading="lazy"><span class="ent-info"><strong>${esc(e.municipio)}</strong>${e.producto || e.fecha ? `<small>${esc([e.producto, mesAnio(e.fecha)].filter(Boolean).join(' · '))}</small>` : ''}</span>`;
      return e.instagram
        ? `<a class="entrega" href="${esc(e.instagram)}" target="_blank" rel="noopener" data-evento="ver_video_entrega">${cuerpo}<span class="ent-play"><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>Ver video</span></a>`
        : `<figure class="entrega">${cuerpo}</figure>`;
    }).join('')}</div>
    <button class="riel-btn sig" type="button" data-riel-sig aria-label="Siguientes" aria-controls="riel-entregas"><svg class="ico"><use href="#i-flecha"/></svg></button></div>
  </div></section>` : '';

  const faqHTML = FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  const schemaInicio = {
    '@context': 'https://schema.org', '@graph': [
      negocio(),
      { '@type': 'WebSite', '@id': DOM + '/#web', url: DOM + '/', name: T.nombre, inLanguage: 'es-CO', publisher: { '@id': DOM + '/#tienda' }, potentialAction: { '@type': 'SearchAction', target: DOM + '/buscar/?q={search_term_string}', 'query-input': 'required name=search_term_string' } },
      { '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'ItemList', name: 'Departamentos', itemListElement: arbol.map((d, n) => ({ '@type': 'ListItem', position: n + 1, url: DOM + d.url, name: d.nombre })) }
    ]
  };
  escribir('index.html', fichas(PLANTILLA, { SCHEMA_ORG: ld(schemaInicio), SLIDER, FRANJA_CUOTAS, CAMPANA_CINTA: CINTA_CAMPANA, CAMPANA_ID: CAMP.id, CAMPANA_TEMA: CAMP.tema, DEPTOS: DEPTOS_HTML, OFERTAS, NEGOCIO, RIELES, PASOS, ENTREGAS, FAQ_HTML: faqHTML, TICKER }));

  /* --- Departamentos y categorías (con paginación) --- */
  const urlsListado = [];
  // Fecha real del último cambio, para el sitemap. Google deja de confiar en <lastmod> si siempre dice «hoy»; sin fecha conocida no se escribe.
  const ultimoCambio = items => items.map(p => MODIFICADO.get(p.id)).filter(Boolean).sort().pop() || '';
  function generarListado({ base, titulo, descripcion, h1, intro, chips, items, alcance, migasItems, extraSchema }) {
    const n = Math.max(1, Math.ceil(items.length / POR_PAGINA));
    for (let k = 1; k <= n; k++) {
      const url = k === 1 ? base : `${base}pagina/${k}/`;
      const m = migas(k === 1 ? migasItems : [...migasItems, [`Página ${k}`, url]]);
      const ini = (k - 1) * POR_PAGINA;
      escribir(url.slice(1) + 'index.html', pagina({
        titulo: k === 1 ? titulo : `${titulo.replace(/ \|.*$/, '')} – página ${k} | ${T.nombre}`,
        descripcion: k === 1 ? descripcion : `${descripcion} Página ${k}.`, url, imagen: (items.find(p => p.imgs.length) || {}).imgs ? abs(items.find(p => p.imgs.length).imgs[0]) : null,
        schema: [negocio(), { '@type': 'CollectionPage', name: h1, url: DOM + url, mainEntity: { '@type': 'ItemList', itemListElement: items.slice(ini, ini + POR_PAGINA).map((p, x) => ({ '@type': 'ListItem', position: ini + x + 1, url: DOM + p.url, name: p.nombre })) } }, m.schema, ...(extraSchema || [])],
        cuerpo: `<div class="envoltura">${m.html}</div>` + htmlListado({ h1: k === 1 ? h1 : `${h1} – página ${k}`, intro: k === 1 ? intro : '', chips, items, actual: k, base, alcance }),
        bodyAttrs: 'data-pagina="listado"'
      }));
      urlsListado.push([url, k === 1 ? '0.8' : '0.4', null, ultimoCambio(items)]);
    }
  }
  for (const d of arbol) {
    const marcas = [...new Set(d.items.map(p => p.marca).filter(Boolean))].slice(0, 5);
    const cuotaD = cuotaDesdeSegura(d.items);
    const chip = (s, activo) => `<a class="subcat${activo ? ' activa' : ''}" href="${urlSub(d, s)}"${activo ? ' aria-current="page"' : ''}>${esc(s.nombre)} <small>${s.items.length}</small></a>`;
    const chipsDept = conSubs(d) ? `<a class="subcat activa" href="${d.url}" aria-current="page">Todo <small>${d.items.length}</small></a>` + d.subs.map(s => chip(s, false)).join('') : '';
    // Si una categoría se llama igual que el departamento («Aires acondicionados»), el título del departamento nombra también las otras: dos páginas no deben competir con el mismo título
    const nombreD = conSubs(d) && d.subs.some(s => s.slug === d.slug) ? [d.nombre, ...d.subs.filter(s => s.slug !== d.slug).map(s => s.nombre.toLowerCase())].join(', ').replace(/, ([^,]*)$/, ' y $1') : d.nombre;
    generarListado({
      base: d.url, titulo: `${nombreD} a crédito en Sincelejo | ${T.nombre}`,
      descripcion: `${nombreD} en ${T.direccion.ciudad} con crédito directo y entrega a domicilio. ${d.items.length} opciones${marcas.length ? ': ' + marcas.join(', ') : ''}.`,
      h1: `${nombreD} en Sincelejo`,
      intro: `${d.descripcion ? esc(d.descripcion) + ' ' : ''}${d.items.length} ${d.items.length === 1 ? 'producto' : 'productos'}${cuotaD ? `, cuotas confirmadas desde ${pesos(cuotaD)} al mes` : ''}. Crédito directo y domicilio en Sucre y Córdoba (sujeto a cobertura).`,
      chips: chipsDept, items: d.items, alcance: { dept: d.slug }, migasItems: [['Inicio', '/'], [d.nombre, d.url]]
    });
    if (conSubs(d)) for (const s of d.subs) {
      const chipsSub = `<a class="subcat" href="${d.url}">Todo <small>${d.items.length}</small></a>` + d.subs.map(x => chip(x, x === s)).join('');
      generarListado({
        base: urlSub(d, s), titulo: `${s.nombre} a crédito en Sincelejo | ${T.nombre}`,
        descripcion: `Compra ${s.nombre.toLowerCase()} en ${T.direccion.ciudad} con crédito directo y entrega a domicilio. ${s.items.length} ${s.items.length === 1 ? 'opción' : 'opciones'} desde ${pesos(Math.min(...s.items.map(precioVigente)))}.`,
        h1: `${s.nombre} en Sincelejo`, intro: `${s.items.length} ${s.items.length === 1 ? 'producto' : 'productos'} con crédito directo y domicilio en Sucre y Córdoba (sujeto a cobertura).`,
        chips: chipsSub, items: s.items, alcance: { dept: d.slug, sub: s.slug }, migasItems: [['Inicio', '/'], [d.nombre, d.url], [s.nombre, urlSub(d, s)]]
      });
    }
  }

  /* --- Buscador --- */
  escribir('buscar/index.html', pagina({
    titulo: `Buscar productos${TITULO_SUFIJO}`, descripcion: `Busca electrodomésticos y muebles en ${T.nombre}.`, url: '/buscar/', noindex: true, schema: [negocio()],
    cuerpo: `<div class="envoltura">${migas([['Inicio', '/'], ['Buscar', '/buscar/']]).html}</div>` + htmlListado({ h1: 'Buscar productos', intro: '', chips: '', items: [], actual: 1, base: '/buscar/', alcance: { buscar: true } }),
    bodyAttrs: 'data-pagina="buscar"'
  }));

  /* --- Productos --- */
  const TITULOS = titulosProductos(productos);   // títulos de Google únicos entre todas las fichas
  for (const p of productos) {
    const d = arbol.find(x => x.slug === p.deptSlug);
    const rutas = [['Inicio', '/'], [p.dept, p.deptUrl]];
    if (conSubs(d)) rutas.push([p.sub, p.subUrl]);
    rutas.push([p.nombre, p.url]);
    const m = migas(rutas);
    const mismos = d.items.filter(x => x !== p && x.subSlug === p.subSlug);
    const relacionados = [...mismos, ...d.items.filter(x => x !== p && x.subSlug !== p.subSlug)].slice(0, 10);
    const c = cuota(p);
    const titulo = TITULOS.get(p.slug) + TITULO_SUFIJO;
    const desc = `${p.nombre} en ${T.direccion.ciudad}: ${pesos(precioVigente(p))} de contado${c ? ` o ${pesos(c)} al mes × ${p.meses}` : ''}. Crédito directo y domicilio en Sucre y Córdoba. Cotiza por WhatsApp.`;
    const cuerpo = `<div class="envoltura">${m.html}<div class="pagina-producto" data-detalle-producto data-slug="${esc(p.slug)}">${detalleHTML(p)}</div></div>` +
      (relacionados.length ? `<section class="seccion"><div class="envoltura"><div class="titulo-sec"><div><h2>También te puede interesar</h2></div><a class="btn btn-ver" href="${p.subUrl}">Ver todo en ${esc(conSubs(d) ? p.sub : p.dept)}</a></div>${riel(relacionados, 'riel-rel')}</div></section>` : '');
    escribir(`producto/${p.slug}/index.html`, pagina({
      titulo, descripcion: desc, url: p.url, imagen: p.imgs[0] ? abs(p.imgs[0]) : null, tipoOG: 'product',
      schema: [negocio(), productoLD(p), m.schema], cuerpo, bodyAttrs: 'data-pagina="producto"',
      extra: `<script>window.__PRODUCTO=${ld(p)};</script>`
    }));
  }

  /* --- Política de privacidad y términos y condiciones --- */
  for (const carpeta of ['politica-de-privacidad', 'terminos-y-condiciones']) {
    const f = path.join(DIST, carpeta, 'index.html');
    if (fs.existsSync(f)) fs.writeFileSync(f, fichas(fs.readFileSync(f, 'utf8').replace('<!--INCLUIR_CABECERA-->', CABECERA).replace('<!--INCLUIR_PIE-->', PIE)));
  }

  /* --- 404 --- */
  escribir('404.html', pagina({
    titulo: `Página no encontrada${TITULO_SUFIJO}`, descripcion: 'Esta página no existe.', url: '/404', schema: [negocio()], noindex: true,
    cuerpo: `<section class="seccion"><div class="envoltura" style="text-align:center;max-width:640px"><h1 style="font-family:var(--f-disp);font-size:40px;letter-spacing:-.03em">No encontramos esta página</h1><p>Puede que el producto ya no esté publicado. Mira los departamentos o pregúntale a un asesor.</p><div class="deptos" style="margin:24px 0">${DEPTOS_HTML}</div><p style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn btn-azul" href="/">Ir al inicio</a><a class="btn btn-wa" href="https://wa.me/${(T.whatsapp || {}).ventas}" target="_blank" rel="noopener">Escribir por WhatsApp</a></p></div></section>`,
    bodyAttrs: 'data-pagina="404"'
  }));

  /* --- Redirecciones de las direcciones anteriores --- */
  const nuevas = new Set(['/', ...urlsListado.map(u => u[0])]);
  const redir = new Map();
  productos.forEach(p => { const vieja = `/categoria/${slug(p.categoriaOriginal || 'General')}/`; if (!nuevas.has(vieja) && !redir.has(vieja)) redir.set(vieja, p.subUrl); });
  // Los televisores («SMART TV» en el panel) salían en «Más para tu hogar» hasta el 22/12/2026
  if (nuevas.has('/categoria/televisores-y-audio/televisores/')) redir.set('/categoria/mas-para-tu-hogar/smart-tv/', '/categoria/televisores-y-audio/televisores/');
  redir.set('/datos', '/politica-de-privacidad/');   // enlace corto para WhatsApp y recibos
  redir.set('/terminos', '/terminos-y-condiciones/');
  escribir('_redirects', [...redir].map(([a, b]) => `${a} ${b} 301`).join('\n') + '\n');

  /* --- Sitemap y robots --- */
  const urls = [['/', '1.0', null, ultimoCambio(productos)], ...urlsListado, ...productos.map(p => [p.url, '0.7', p.imgs.map(abs), ultimoCambio([p])]), ['/politica-de-privacidad/', '0.2'], ['/terminos-y-condiciones/', '0.2']];
  escribir('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(([u, pr, imgs, mod]) => `<url><loc>${DOM}${u}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}<priority>${pr}</priority>${(imgs || []).map(im => `<image:image><image:loc>${esc(im)}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>`);
  escribir('robots.txt', `User-agent: *\nAllow: /\nDisallow: /buscar/\nDisallow: /*?*orden=\nDisallow: /*?*marca=\n\nSitemap: ${DOM}/sitemap.xml\n`);

  /* --- Feed Google Merchant Center --- */
  const gItem = p => {
    const tit = `${p.nombre}${p.marca && !sinTilde(p.nombre).includes(sinTilde(p.marca)) ? ' ' + p.marca : ''}`.slice(0, 150);
    const d = (p.desc || `${p.nombre}${p.color ? ' color ' + p.color : ''}. Disponible en ${T.nombre}, ${T.direccion.ciudad}. Crédito directo y entrega a domicilio en Sucre y Córdoba.`).slice(0, 4900);
    return `<item>
<g:id>${esc(p.slug)}</g:id><g:title>${esc(tit)}</g:title><g:description>${esc(d)}</g:description>
<g:link>${DOM}${p.url}</g:link><g:image_link>${esc(abs(p.imgs[0]))}</g:image_link>${p.imgs.slice(1, 10).map(im => `<g:additional_image_link>${esc(abs(im))}</g:additional_image_link>`).join('')}
<g:availability>in_stock</g:availability><g:condition>new</g:condition>
<g:price>${Math.round(p.contado)} COP</g:price>${rebajado(p) ? `<g:sale_price>${Math.round(p.promo)} COP</g:sale_price>` : ''}
${p.marca ? `<g:brand>${esc(p.marca)}</g:brand>` : ''}<g:identifier_exists>no</g:identifier_exists>
<g:product_type>${esc(p.dept + ' > ' + p.sub)}</g:product_type>${p.color ? `<g:color>${esc(p.color)}</g:color>` : ''}
</item>`;
  };
  escribir('feeds/google.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>${esc(T.nombre)}</title><link>${DOM}/</link><description>Catálogo de ${esc(T.nombre)}</description>
${conFoto.map(gItem).join('\n')}
</channel></rss>`);

  /* --- Feed Meta (Facebook / Instagram / WhatsApp) --- */
  const csv = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const filas = [['id', 'title', 'description', 'availability', 'condition', 'price', 'sale_price', 'link', 'image_link', 'additional_image_link', 'brand', 'product_type', 'color']]
    .concat(conFoto.map(p => [p.slug, p.nombre.slice(0, 200), (p.desc || `${p.nombre}. Crédito directo y entrega a domicilio en ${T.direccion.ciudad}.`).slice(0, 9000), 'in stock', 'new', `${Math.round(p.contado)} COP`, rebajado(p) ? `${Math.round(p.promo)} COP` : '', DOM + p.url, abs(p.imgs[0]), p.imgs.slice(1, 10).map(abs).join(','), p.marca || T.nombre, `${p.dept} > ${p.sub}`, p.color]));
  escribir('feeds/meta.csv', '﻿' + filas.map(f => f.map(csv).join(',')).join('\n'));

  /* --- Caché --- */
  escribir('_headers', `/assets/*\n  Cache-Control: public, max-age=3600\n/img/*\n  Cache-Control: public, max-age=604800\n/catalogo.json\n  Cache-Control: public, max-age=300\n/version.json\n  Cache-Control: no-cache\n/feeds/*\n  Cache-Control: public, max-age=3600\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n`);

  // Versión de los archivos propios: cada página pide /assets/app.js?v=<huella>, así nunca se mezcla página nueva con estilos o funciones viejos guardados en el navegador
  const VER_ASSETS = huellaAssets(path.join(DIST, 'assets'));
  let htmlVersionados = 0;
  (function recorrer(dir) {
    for (const f of fs.readdirSync(dir)) {
      const ruta = path.join(dir, f);
      if (fs.statSync(ruta).isDirectory()) recorrer(ruta);
      else if (/\.html$/i.test(f)) { const t = fs.readFileSync(ruta, 'utf8'), n = versionarAssets(t, VER_ASSETS); if (n !== t) { fs.writeFileSync(ruta, n); htmlVersionados++; } }
    }
  })(DIST);
  console.log(`✔ ${arbol.length} departamentos · ${arbol.reduce((t, d) => t + d.subs.length, 0)} categorías · ${urlsListado.length} páginas de listado`);
  console.log(`✔ ${conFoto.length}/${productos.length} productos con foto en los feeds`);
  if (conFoto.length < productos.length) console.log(`  ⚠️  ${productos.length - conFoto.length} productos sin foto: no aparecerán en Google Shopping ni en Instagram hasta que les subas una.`);
  if (redir.size) console.log(`✔ ${redir.size} redirecciones desde direcciones anteriores`);
  console.log(`✔ archivos de /assets versionados (v=${VER_ASSETS}) en ${htmlVersionados} páginas`);
  console.log('✔ dist/ listo para publicar');
})().catch(e => { console.error(e); process.exit(1); });
