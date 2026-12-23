/* Funciones compartidas entre el navegador (app.js) y la compilación (build.js) */
window.MS = (function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pesos = function (n) { return '$ ' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var sinTilde = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var slug = function (s) { return sinTilde(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); };
  // rebajado: el panel tiene un precio promocional menor; es el precio que se cobra, sea grande o pequeña la rebaja.
  // enOferta: la rebaja llega al mínimo para llamarla «oferta» (sección, filtro y sello -X%). Una menor solo muestra el precio tachado.
  var MIN_OFERTA = 5;
  var rebajado = function (p) { return p.promo != null && p.promo > 0 && p.promo < p.contado; };
  var rebaja = function (p) { return rebajado(p) ? (p.contado - p.promo) * 100 / p.contado : 0; };
  var enOferta = function (p) { return rebaja(p) >= MIN_OFERTA; };
  var precioVigente = function (p) { return rebajado(p) ? p.promo : p.contado; };
  // Cuota estimada en el panel (aún sin confirmar): se dice en todo lugar donde sale la cifra. En WhatsApp va DESPUÉS de «x N meses», donde el bot ya terminó de leer.
  var aprox = function (p) { return p.estimado || p.aprox ? ' (aproximada)' : ''; };
  var cuota = function (p) { return (p.credito && p.meses) ? Math.round(p.credito / p.meses) : null; };
  var descuento = function (p) { return enOferta(p) ? Math.round(rebaja(p)) : 0; };

  // Fondo difuminado con la misma foto: cualquier proporción o fondo queda bien enmarcado
  function fondo(src) { return src ? ' style="--bg:url(\'' + esc(src) + '\')"' : ''; }
  function foto(p, ancho, extra) {
    if (p.imgs && p.imgs[0]) return '<img src="' + esc(p.imgs[0]) + '" alt="' + esc(p.nombre) + '" loading="lazy" decoding="async" width="' + ancho + '" height="' + ancho + '"' + (extra || '') + '>';
    // Muestra: imagen libre mientras no hay foto real (scripts/muestras.js). Nunca va en p.imgs: así no llega a Google, a Instagram ni a la portada.
    if (p.muestra) return '<img class="es-muestra" src="' + esc(p.muestra) + '" alt="Foto de referencia de ' + esc(p.nombre) + '" loading="lazy" decoding="async" width="' + ancho + '" height="' + ancho + '"><span class="letrero-muestra">Foto de referencia</span>';
    return '<span class="sin-foto"><svg aria-hidden="true"><use href="#d-' + esc(p.icono || 'hogar') + '"/></svg><span>Foto disponible por WhatsApp</span></span>';
  }

  // Aviso junto a la descripción cuando la imagen es de muestra
  function notaMuestra(p) { return p.muestra && !(p.imgs && p.imgs[0]) ? '<p class="nota-muestra">La foto es de referencia y el producto puede verse distinto. Pídenos una foto real por WhatsApp.</p>' : ''; }

  // Etiqueta de precio: la cuota manda, el contado va debajo
  function etiqueta(p, cls) {
    var c = cuota(p), d = rebajado(p);
    return '<span class="etiqueta' + (cls ? ' ' + cls : '') + '">' + (c
      ? '<span class="et-cuota"><b>' + pesos(c) + '</b><span>al mes × ' + p.meses + '</span></span>' + (p.estimado ? '<span class="et-aprox">(aproximada)</span>' : '') + '<span class="et-contado">Contado ' + (d ? '<s>' + pesos(p.contado) + '</s> ' : '') + '<b>' + pesos(precioVigente(p)) + '</b></span>'
      : '<span class="et-cuota"><b>' + pesos(precioVigente(p)) + '</b><span>de contado</span></span>' + (d ? '<span class="et-contado">Antes <s>' + pesos(p.contado) + '</s></span>' : '')) + '</span>';
  }

  function tarjeta(p) {
    var d = descuento(p);
    return '<article class="tarjeta">' +
      '<a class="foto' + (p.imgs && p.imgs[0] ? ' conf' : '') + '" href="' + esc(p.url) + '" data-ver="' + esc(p.slug) + '" tabindex="-1" aria-hidden="true"' + fondo(p.imgs && p.imgs[0]) + '>' + foto(p, 400) + (d ? '<span class="dto">-' + d + '%</span>' : '') + '</a>' +
      '<div class="cuerpo"><p class="meta">' + esc(p.marca || p.sub) + '</p>' +
      '<h3><a href="' + esc(p.url) + '" data-ver="' + esc(p.slug) + '">' + esc(p.nombre) + '</a></h3>' +
      '<div class="precios">' + etiqueta(p) + '</div>' +
      '<button class="agregar" type="button" data-agregar="' + esc(p.slug) + '"><span class="lg">Agregar a mi pedido</span><span class="ct">Agregar</span></button></div></article>';
  }

  // Ordenes
  var ORDENES = {
    relevancia: function (a, b) { return (Math.round(rebaja(b)) - Math.round(rebaja(a))) || ((b.imgs.length > 0) - (a.imgs.length > 0)) || a.nombre.localeCompare(b.nombre, 'es'); },
    menor: function (a, b) { return precioVigente(a) - precioVigente(b); },
    mayor: function (a, b) { return precioVigente(b) - precioVigente(a); },
    cuota: function (a, b) { return (cuota(a) || 1e12) - (cuota(b) || 1e12); },
    descuento: function (a, b) { return Math.round(rebaja(b)) - Math.round(rebaja(a)); }
  };
  // Buscador. Cada palabra vale si está en el producto o si lo está otra forma de llamarlo («abanico» es ventilador en la Costa).
  // Los sinónimos se buscan solo en el nombre y la categoría: el departamento «Televisores y audio» no convierte un parlante en televisor.
  var VACIAS = /^(de|del|para|con|el|la|los|las|un|una|en|y|a|al|por)$/;
  var SINONIMOS = {
    abanico: ['ventilador'], freezer: ['congelador'], frizer: ['congelador'], friser: ['congelador'], refrigerador: ['nevera'], refrigeradora: ['nevera'], heladera: ['nevera'],
    tv: ['televisor'], tele: ['televisor'], television: ['televisor'], pantalla: ['televisor'], bafle: ['parlante'], cabina: ['parlante'], bocina: ['parlante'], corneta: ['parlante'], sonido: ['parlante'],
    escaparate: ['closet'], armario: ['closet'], ropero: ['closet'], split: ['aire acondicionado'], minisplit: ['aire acondicionado'], fogon: ['estufa'], airfryer: ['freidora'], estante: ['estanteria'], repisa: ['estanteria'],
    casillero: ['locker'], pulgada: ['"', 'pulg'], bici: ['bicicleta'], cicla: ['bicicleta']
  };
  function singular(w) { return w.length > 4 && /s$/.test(w) ? [w, w.slice(0, -1), w.replace(/e?s$/, '')] : [w]; }
  function textosBusqueda(p) { var n = sinTilde(p.nombre), s = sinTilde(p.sub); return { nombre: n, corto: n + ' ' + s, todo: [n, s, sinTilde(p.dept), sinTilde(p.marca), sinTilde(p.color), sinTilde(p.desc)].join(' ') }; }
  // 0 = no coincide; 3 = en el nombre; 2 = en la categoría; 1 = solo en el departamento, la marca, el color o la descripción
  function puntosPalabra(t, w) {
    var formas = singular(w), otras = [], i, k = 0;
    formas.forEach(function (f) { if (Object.prototype.hasOwnProperty.call(SINONIMOS, f)) otras = otras.concat(SINONIMOS[f]); });
    for (i = 0; i < formas.length; i++) k = Math.max(k, t.nombre.indexOf(formas[i]) >= 0 ? 3 : t.corto.indexOf(formas[i]) >= 0 ? 2 : t.todo.indexOf(formas[i]) >= 0 ? 1 : 0);
    for (i = 0; i < otras.length; i++) k = Math.max(k, t.nombre.indexOf(otras[i]) >= 0 ? 3 : t.corto.indexOf(otras[i]) >= 0 ? 2 : 0);
    return k;
  }
  // Como suena: «nebera» y «nevera», «labadora» y «lavadora», «clozet» y «closet»
  function sonido(w) { return w.replace(/h/g, '').replace(/b/g, 'v').replace(/z|c(?=[ei])/g, 's').replace(/qu|k/g, 'c').replace(/(ng|m)$/, 'n').replace(/ll/g, 'y').replace(/(.)\1/g, '$1'); }
  function unaLetra(a, b) {   // ¿se diferencian en una letra como mucho?
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }
  // Devuelve los productos que coinciden con lo escrito, cada uno con sus puntos: [{ p, puntos }]. Si nada coincide, prueba a corregir la ortografía.
  function buscar(lista, texto) {
    var todas = sinTilde(texto).split(/[^a-z0-9.ñ]+/).filter(Boolean), palabras = todas.filter(function (w) { return !VACIAS.test(w); }); if (!palabras.length) palabras = todas;
    var fichas = lista.map(function (p) { return { p: p, t: textosBusqueda(p) }; });
    function pasar(ws) {
      return fichas.map(function (f) { var s = 0; for (var i = 0; i < ws.length; i++) { var k = puntosPalabra(f.t, ws[i]); if (!k) return null; s += k; } return { p: f.p, puntos: s }; }).filter(Boolean);
    }
    var r = pasar(palabras); if (r.length || !palabras.length) return r;
    var vocabulario = {}; fichas.forEach(function (f) { (f.t.corto + ' ' + sinTilde(f.p.marca)).split(/[^a-z0-9]+/).forEach(function (w) { if (w.length > 3) vocabulario[w] = 1; }); });
    Object.keys(SINONIMOS).forEach(function (w) { if (w.length > 3) vocabulario[w] = 1; });
    var voc = Object.keys(vocabulario), cambio = false;
    var corregidas = palabras.map(function (w) {
      if (w.length < 5 || /\d/.test(w) || fichas.some(function (f) { return puntosPalabra(f.t, w); })) return w;
      var formas = singular(w).map(sonido), hallada = '';
      [function (a, b) { return a === b; }, unaLetra].some(function (igual) { hallada = voc.filter(function (v) { return formas.some(function (x) { return igual(x, sonido(v)); }); })[0] || ''; return hallada; });
      if (hallada) cambio = true; return hallada || w;
    });
    return cambio ? pasar(corregidas) : r;
  }

  // Rangos de precio (contado vigente)
  var RANGOS = [
    { id: 'hasta-500', nombre: 'Hasta $ 500.000', min: 0, max: 500000 },
    { id: '500-1000', nombre: '$ 500.000 a $ 1.000.000', min: 500000, max: 1000000 },
    { id: '1000-2000', nombre: '$ 1.000.000 a $ 2.000.000', min: 1000000, max: 2000000 },
    { id: '2000-5000', nombre: '$ 2.000.000 a $ 5.000.000', min: 2000000, max: 5000000 },
    { id: 'mas-5000', nombre: 'Más de $ 5.000.000', min: 5000000, max: Infinity }
  ];
  function enRango(p, id) { for (var i = 0; i < RANGOS.length; i++) if (RANGOS[i].id === id) { var v = precioVigente(p); return v >= RANGOS[i].min && v < RANGOS[i].max; } return true; }

  // Mensajes de WhatsApp que arma la web. El bot de Ventas los reconoce por estas frases exactas
  // (metalicas-bot › lib/cotizacionWeb.js): «me interesa este producto» y «este es mi pedido de la página web» (el bot sigue entendiendo «quiero cotizar estos productos…» de la web anterior).
  // No cambiar el texto sin cambiar antes el bot; lo protege tests/mensajes-bot.test.js.
  function mensajeProducto(p, dominio) {
    var c = cuota(p);
    return 'Hola, ¡lo quiero! Me interesa este producto:\n• ' + p.nombre + (p.marca ? ' (' + p.marca + ')' : '') + '\nContado: ' + pesos(precioVigente(p)) + (c ? '\nCuota: ' + pesos(c) + ' x ' + p.meses + ' meses' + aprox(p) : '') + '\n' + dominio + p.url;
  }
  function mensajeCotizacion(items, total) {
    var lineas = items.map(function (x) { return '• ' + x.cant + ' × ' + x.nombre + (x.marca ? ' (' + x.marca + ')' : '') + ' — ' + pesos(x.precio) + ' contado' + (x.cuota ? ' / ' + pesos(x.cuota) + ' x ' + x.meses + ' meses' + aprox(x) : '') + (x.slug ? ' · cód. ' + x.slug : ''); });
    return 'Hola, ¡lo quiero! Este es mi pedido de la página web:\n' + lineas.join('\n') + '\n\nTotal de contado: ' + pesos(total) + '\n¿Me confirman disponibilidad, entrega y mi plan de crédito?';
  }

  return { etiqueta: etiqueta, fondo: fondo, esc: esc, pesos: pesos, sinTilde: sinTilde, slug: slug, MIN_OFERTA: MIN_OFERTA, rebajado: rebajado, enOferta: enOferta, precioVigente: precioVigente, cuota: cuota, descuento: descuento, foto: foto, notaMuestra: notaMuestra, tarjeta: tarjeta, ORDENES: ORDENES, RANGOS: RANGOS, enRango: enRango, buscar: buscar, aprox: aprox, mensajeProducto: mensajeProducto, mensajeCotizacion: mensajeCotizacion };
})();
