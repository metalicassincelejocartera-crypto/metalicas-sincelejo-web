/* Lógica de portada y campañas (sin DOM). La usan el navegador (app.js), la compilación (build.js) y las pruebas (tests/portada.test.js).
   Zona horaria de las campañas: Bogotá (UTC-5, sin horario de verano). */
window.PORTADA = (function () {
  'use strict';
  var UMBRAL_OFERTA = 10;
  var TEMAS = ['normal', 'black', 'navidad', 'madre', 'padre', 'amistad', 'prima', 'corraleja', 'carnaval', 'patria'];
  var SUB = 'Electrodomésticos y muebles con crédito directo del almacén y domicilio en Sucre y Córdoba.';

  // 00:00 y 23:59:59 de Bogotá para una fecha de calendario (mes 0-11; el día puede desbordar: d-14 retrocede de mes)
  function ini(y, m, d) { return new Date(Date.UTC(y, m, d, 5, 0, 0)); }
  function fin(y, m, d) { return new Date(Date.UTC(y, m, d + 1, 4, 59, 59)); }
  // Día del mes del n-ésimo día de la semana (0 = domingo) de un mes
  function nDia(y, m, sem, n) { var primero = new Date(Date.UTC(y, m, 1)).getUTCDay(); return 1 + ((sem - primero + 7) % 7) + (n - 1) * 7; }

  function camp(id, nombre, tema, prioridad, inicio, finC, titular, textoCinta) {
    return { id: id, nombre: nombre, tema: tema, inicio: inicio, fin: finC, titular: titular, subtitulo: SUB, textoCinta: textoCinta,
      hastaPct: null, contador: false, departamento: null, modo: 'auto', prioridad: prioridad };
  }
  function normal(anio) {
    var c = camp('normal', 'Crédito directo', 'normal', 0, ini(anio, 0, 1), null, 'Llévalo hoy, págalo en cuotas.', 'Entrega a domicilio en Sucre y Córdoba');
    c.subtitulo = 'Electrodomésticos y muebles con crédito directo del almacén y domicilio en Sucre y Córdoba.'; // texto original del sitio
    return c;
  }
  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  // Titular de la portada: la campaña normal conserva el subrayado rojo del diseño; las demás van como texto simple
  function titularHtml(c) {
    return c.id === 'normal' ? 'Llévalo hoy,<br><span class="linea-roja">págalo en cuotas.</span>' : escHtml(c.titular);
  }

  // Subtítulo de la portada: solo el que Julio escribe en el panel. El de fábrica repite la línea fija «Electrodomésticos y muebles a crédito directo en Sincelejo»
  function subtituloPortada(c) { var s = String(c.subtitulo || ''); return /^Electrodomésticos y muebles/i.test(s) ? '' : s; }

  // Domingo de Pascua (cálculo gregoriano): el sábado de Carnaval cae 50 días antes y el martes, 47
  function pascua(a) { var g = a % 19, s = Math.floor(a / 100), h = (s - Math.floor(s / 4) - Math.floor((8 * s + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - s + Math.floor(s / 4)) % 7; return Date.UTC(a, 2, 28 + i - j); }

  // Calendario colombiano. Cada fecha se calcula sola todos los años; el estudio con las fuentes está en DESIGN.md › «Calendario colombiano»
  function campanasPorDefecto(anio) {
    var martes = new Date(pascua(anio) - 47 * 864e5), mm = martes.getUTCMonth(), md = martes.getUTCDate();   // martes de Carnaval
    var madre = nDia(anio, 4, 0, 2), padre = nDia(anio, 5, 0, 3), amistad = nDia(anio, 8, 6, 3), bf = nDia(anio, 10, 4, 4) + 1;
    return [
      camp('madre', 'Día de la Madre', 'madre', 3, ini(anio, 4, madre - 14), fin(anio, 4, madre), 'Para mamá, serenata y estreno', 'Regálale algo para su casa y págalo en cuotas'),
      camp('padre', 'Día del Padre', 'padre', 3, ini(anio, 5, padre - 14), fin(anio, 5, padre), 'Papá también estrena', 'Llévalo hoy y págalo en cuotas'),
      camp('prima-junio', 'Prima de junio', 'prima', 2, ini(anio, 5, 15), fin(anio, 5, 30), 'Haz rendir la prima de junio', 'Llévalo hoy y págalo en cuotas'),
      camp('amistad', 'Amor y Amistad', 'amistad', 3, ini(anio, 8, amistad - 14), fin(anio, 8, amistad), 'Sorprende a tu amigo secreto', 'Llévalo hoy y págalo en cuotas'),
      camp('black', 'Black Days', 'black', 4, ini(anio, 10, bf - 7), fin(anio, 10, bf + 3), 'Black Days a ritmo de picó', 'Llévalo hoy y págalo en cuotas'),
      camp('carnaval', 'Carnaval', 'carnaval', 4, ini(anio, mm, md - 8), fin(anio, mm, md), 'Goza el Carnaval y estrena', 'Llévalo hoy y págalo en cuotas'),
      camp('veinte-de-julio', 'Fiestas patrias', 'patria', 3, ini(anio, 6, 10), fin(anio, 6, 20), 'Una chiva cargada de estrenos', 'Llévalo hoy y págalo en cuotas'),
      camp('velitas', 'Noche de Velitas', 'navidad', 3, ini(anio, 11, 5), fin(anio, 11, 8), 'Prende las velitas y estrena', 'Llévalo hoy y págalo en cuotas'),
      camp('navidad', 'Navidad', 'navidad', 2, ini(anio, 11, 1), fin(anio, 11, 24), 'Estrena en Navidad, paga en cuotas', 'Llévalo hoy y págalo en cuotas'),
      // Navidad y prima caen en la misma época: del 15 al 24 van juntas en una sola portada (Julio, 22/12/2026). Colores de Navidad; la escena suma la alcancía (temporada.js)
      camp('prima-diciembre', 'Navidad y prima', 'navidad', 3, ini(anio, 11, 15), fin(anio, 11, 24), 'Esta Navidad tu prima rinde más', 'Llévalo hoy y págalo en cuotas'),
      // La Navidad va hasta el 6 de enero, Día de Reyes (Julio, 22/12/2026). Desde el 25 la escena sigue, pero los textos ya no hablan de la prima ni de una Navidad por venir.
      // Son dos campañas, una por año, para que ninguna cruce el 31 de diciembre: campanaVigente arma el calendario del año en curso
      camp('fin-de-ano', 'Fin de año', 'navidad', 3, ini(anio, 11, 25), fin(anio, 11, 31), 'Despide el año viejo estrenando', 'Llévalo hoy y págalo en cuotas'),
      camp('reyes', 'Año Nuevo y Reyes', 'navidad', 3, ini(anio, 0, 1), fin(anio, 0, 6), 'Los Reyes llegan con estreno', 'Llévalo hoy y págalo en cuotas'),
      // Fiestas del 20 de Enero de Sincelejo (Julio, 22/12/2026). Pasado el 20, los textos ya no anuncian la fecha
      camp('veinte-de-enero', 'Fiestas del 20 de Enero', 'corraleja', 3, ini(anio, 0, 7), fin(anio, 0, 20), 'Este 20 de enero, estrena en casa', 'Llévalo hoy y págalo en cuotas'),
      camp('enero-en-fiesta', 'Enero sabanero', 'corraleja', 3, ini(anio, 0, 21), fin(anio, 0, 31), 'Que la fiesta siga en tu casa', 'Llévalo hoy y págalo en cuotas')
    ];
  }

  // Orden: mayor prioridad; a igual prioridad, la que empezó más tarde
  function mejor(arr) { return arr.slice().sort(function (a, b) { return (b.prioridad - a.prioridad) || (b.inicio.getTime() - a.inicio.getTime()); })[0]; }

  /* Logo vivo: dibujo que va encima del logo (mismas medidas del archivo, 805 × 260). Una luz recorre el marco rojo y cada temporada
     cuelga su adorno en la esquina de arriba a la derecha, donde el logo no tiene letras. El movimiento está en styles.css › «Logo vivo». */
  var MARCO = 'M98 4H770Q809 4 797 40L738 212Q722 256 680 256H36Q-3 256 7 220L58 46Q71 4 98 4Z';
  function guirnalda(color, n) { return '<path class="lv-bombillo lv-b' + n + '" d="' + MARCO + '" pathLength="120" stroke="' + color + '" stroke-dasharray="0 12" stroke-dashoffset="' + (-4 * n) + '"/>'; }
  var CORAZON = 'M0 40C-52 6-46-38-20-38-8-38-2-30 0-22 2-30 8-38 20-38 46-38 52 6 0 40Z';
  var PETALO = '<path d="M0 2C-34-12-30-54 0-52 30-54 34-12 0 2Z" fill="#D7263D" stroke="#9E1328" stroke-width="3"/>';
  var ADORNOS = {
    normal: '',
    navidad: '<g class="lv-mueve lv-mono"><path d="M-8 6-34 52-16 46-8 60 4 14ZM8 6 34 52 16 46 8 60-4 14Z" fill="#B00D1E"/><path d="M0 0C-22-34-58-36-56-4-56 28-22 26 0 0ZM0 0C22-34 58-36 56-4 56 28 22 26 0 0Z" fill="#E4131F" stroke="#8E0A17" stroke-width="3"/><circle r="13" fill="#FFD21F" stroke="#8E0A17" stroke-width="3"/></g>',
    prima: '<g class="lv-chica lv-c1"><circle r="20" fill="#FFC928" stroke="#B87A00" stroke-width="5"/></g><g class="lv-chica lv-c2"><circle r="15" fill="#FFC928" stroke="#B87A00" stroke-width="5"/></g><g class="lv-mueve lv-moneda"><circle r="50" fill="#FFC928" stroke="#B87A00" stroke-width="6"/><circle r="37" fill="none" stroke="#E39F00" stroke-width="4"/><path d="M15-14C10-24-16-24-16-10-16 4 17-4 17 11 17 25-12 25-17 14M0-30V31" fill="none" stroke="#7A4E00" stroke-width="8" stroke-linecap="round"/></g>',
    black: '<g class="lv-mueve lv-rayo"><path d="M12-60-36 10H-6L-14 60 38-14H6Z" fill="#FFD21F" stroke="#14163A" stroke-width="7" stroke-linejoin="round"/></g>',
    madre: '<g class="lv-mueve lv-cayena">' + [0, 72, 144, 216, 288].map(function (g) { return '<g transform="rotate(' + g + ')">' + PETALO + '</g>'; }).join('') + '<circle r="11" fill="#7D0B1E"/><path d="M0 0 26-30" stroke="#FFD21F" stroke-width="7" stroke-linecap="round"/><circle cx="28" cy="-32" r="7" fill="#FFD21F"/></g><g class="lv-vuela"><g class="lv-alas"><path d="M0 0C-10-32-42-28-34-4-40 20-12 24 0 4 12 24 40 20 34-4 42-28 10-32 0 0Z" fill="#FFC928" stroke="#8A5A00" stroke-width="4"/></g><path d="M0-14V16" stroke="#3B2600" stroke-width="6" stroke-linecap="round"/></g>',
    padre: '<g class="lv-mueve lv-sombrero"><ellipse cy="20" rx="70" ry="21" fill="#F3E3BC" stroke="#2A1A0C" stroke-width="5"/><ellipse cy="18" rx="54" ry="13" fill="none" stroke="#2A1A0C" stroke-width="5" stroke-dasharray="12 7"/><path d="M-35 18C-34-38-20-42 0-34 20-42 34-38 35 18 20 28-20 28-35 18Z" fill="#F3E3BC" stroke="#2A1A0C" stroke-width="5"/><path d="M-35 6C-18 15 18 15 35 6M-33-10C-16-2 16-2 33-10" fill="none" stroke="#2A1A0C" stroke-width="8"/></g>',
    amistad: '<g class="lv-mueve lv-globo lv-g2"><path d="M0 40Q-8 62 4 84" fill="none" stroke="#5B21B6" stroke-width="4"/><path d="' + CORAZON + '" fill="#8B4DE8" stroke="#5B21B6" stroke-width="4"/></g><g class="lv-mueve lv-globo lv-g1"><path d="M0 40Q9 62-2 88" fill="none" stroke="#9E1328" stroke-width="4"/><path d="' + CORAZON + '" fill="#F0384F" stroke="#9E1328" stroke-width="4"/><path d="M-27-14Q-26-25-17-27" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>'
  };
  ADORNOS.carnaval = '<g class="lv-mueve lv-mono"><ellipse cx="-42" cy="-2" rx="25" ry="30" fill="#FFD21F" stroke="#8A2A5C" stroke-width="4"/><ellipse cx="42" cy="-2" rx="25" ry="30" fill="#FFD21F" stroke="#8A2A5C" stroke-width="4"/><ellipse rx="33" ry="39" fill="#FF4F9A" stroke="#8A2A5C" stroke-width="4"/><circle cx="-14" cy="-12" r="12" fill="#fff"/><circle cx="14" cy="-12" r="12" fill="#fff"/><circle cx="-14" cy="-12" r="6" fill="#1D1712"/><circle cx="14" cy="-12" r="6" fill="#1D1712"/><path d="M0 2Q4 30 18 46" fill="none" stroke="#36C6C0" stroke-width="15" stroke-linecap="round"/></g>';   // marimonda
  ADORNOS.patria = '<g class="lv-mueve lv-mono"><path d="M-44-48V60" stroke="#7A4A2C" stroke-width="8" stroke-linecap="round"/><path d="M-42-46Q-14-60 10-46T62-46V-16Q36-4 10-16T-42-16Z" fill="#FFD21F"/><path d="M-42-16Q-14-28 10-16T62-16V0Q36 12 10 0T-42 0Z" fill="#2B4BC0"/><path d="M-42 0Q-14-12 10 0T62 0V16Q36 28 10 16T-42 16Z" fill="#E4131F"/></g>';
  ADORNOS.corraleja = ADORNOS.padre;   // el sombrero vueltiao también es el símbolo de las Fiestas del 20 de Enero
  function logoVivoHtml(tema) {
    var t = Object.prototype.hasOwnProperty.call(ADORNOS, tema) ? tema : 'normal';
    return '<svg class="logo-marco lv-' + t + '" viewBox="0 0 805 260" focusable="false">' +
      (t === 'navidad' ? '<g>' + guirnalda('#FFC21A', 0) + guirnalda('#12924F', 1) + guirnalda('#1F6FE0', 2) + '</g>' :
        '<path class="lv-luz lv-halo" d="' + MARCO + '" pathLength="100"/><path class="lv-luz" d="' + MARCO + '" pathLength="100"/>') +
      (ADORNOS[t] ? '<g transform="translate(775 24)"><g class="lv-adorno">' + ADORNOS[t] + '</g></g>' : '') + '</svg>';
  }

  /* Asesor virtual: un personaje con la forma del letrero del almacén por cabeza. No es una persona ni lleva nombre, para que se entienda que es virtual.
     Saluda, parpadea, mira hacia donde va el visitante y habla cuando sale su mensaje; en campaña lleva el adorno de la temporada.
     El movimiento está en styles.css › «Asesor virtual» y la mirada en app.js › seguirMirada. */
  function asesorHtml(tema) {
    var t = Object.prototype.hasOwnProperty.call(ADORNOS, tema) ? tema : 'normal';
    return '<svg class="asesor as-' + t + '" viewBox="0 0 160 150" aria-hidden="true" focusable="false">' +
      '<ellipse class="as-sombra" cx="78" cy="144" rx="38" ry="4.5"/>' +
      '<g class="as-cuerpo">' +
        '<g class="as-brazo"><path d="M112 112Q130 106 132 86" fill="none" stroke="#2E3095" stroke-width="13" stroke-linecap="round"/><circle cx="132" cy="80" r="9.5" fill="#fff" stroke="#2E3095" stroke-width="4"/><path d="M127 73 124 65M133 71V62M139 74 143 66" stroke="#2E3095" stroke-width="4.5" stroke-linecap="round"/></g>' +
        '<path d="M42 138Q40 98 78 98 116 98 114 138 114 141 110 141H46Q42 141 42 138Z" fill="#2E3095"/>' +
        '<path d="M43 122Q34 128 36 138" fill="none" stroke="#24267A" stroke-width="12" stroke-linecap="round"/>' +
        '<path d="M64 99 78 115 92 99Z" fill="#fff"/><path d="M88 122H106L103 131H85Z" fill="#fff" stroke="#E4131F" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<g class="as-cabeza">' +
          '<path d="M46 24H128Q141 24 137 37L123 84Q119 96 107 96H25Q12 96 16 83L30 36Q34 24 46 24Z" fill="#fff" stroke="#E4131F" stroke-width="5.5"/>' +
          '<path d="M24 50Q36 12 82 12 122 12 133 42" fill="none" stroke="#2E3095" stroke-width="5" stroke-linecap="round"/><rect x="12" y="46" width="13" height="26" rx="6.5" fill="#2E3095" transform="rotate(12 18 59)"/><rect x="128" y="42" width="13" height="26" rx="6.5" fill="#2E3095" transform="rotate(12 134 55)"/>' +
          '<g class="as-mirada" data-as-mirada><g class="as-ojos"><rect x="55" y="42" width="12" height="20" rx="6" fill="#2E3095"/><rect x="91" y="42" width="12" height="20" rx="6" fill="#2E3095"/><circle cx="63.5" cy="47.5" r="2.6" fill="#fff"/><circle cx="99.5" cy="47.5" r="2.6" fill="#fff"/></g>' +
          '<path class="as-sonrisa" d="M64 73Q76 85 90 73" fill="none" stroke="#E4131F" stroke-width="5" stroke-linecap="round"/><ellipse class="as-boca" cx="77" cy="77" rx="9" ry="7" fill="#E4131F"/></g>' +
          (ADORNOS[t] ? '<g transform="translate(' + (ADORNOS[t] === ADORNOS.padre ? '84 14) scale(.62)' : '126 22) scale(.34)') + '"><g class="lv-adorno">' + ADORNOS[t] + '</g></g>' : '') +
        '</g>' +
      '</g></svg>';
  }

  function campanaVigente(ahora, lista) {
    var t = ahora.getTime(); lista = lista || [];
    var anio = new Date(t - 5 * 3600000).getUTCFullYear();
    function enRango(c) { return t >= c.inicio.getTime() && (c.fin == null || t <= c.fin.getTime()); }
    var forzadas = lista.filter(function (c) { return c.modo === 'forzar'; });
    if (forzadas.length) return mejor(forzadas);
    var panel = lista.filter(function (c) { return c.modo !== 'apagar' && enRango(c); });
    if (panel.length) return mejor(panel);
    // Una del panel con el mismo id que una por defecto la reemplaza (personalizada) o la quita (apagada): esa por defecto ya no cuenta
    var enPanel = {}; lista.forEach(function (c) { enPanel[c.id] = true; });
    var porDefecto = campanasPorDefecto(anio).filter(function (c) { return !enPanel[c.id] && enRango(c); });
    if (porDefecto.length) return mejor(porDefecto);
    return normal(anio);
  }

  function descuento(p) { return (p.promo != null && p.promo > 0 && p.promo < p.contado) ? Math.round((1 - p.promo / p.contado) * 100) : 0; }

  /* ── Mosaico de la portada: los productos reales con mejores fotos ──
     Una sola regla, pura, que usan build.js (HTML prerenderizado), el navegador (rotación en cada visita) y tests/mosaico.test.js.
     Julio la controla desde el panel (Catálogo): «Destacado» fija un producto, «Orden en portada» ordena los fijados y «No mostrar en portada» lo excluye.
     Sin eso, entran solas las mejores fotos del catálogo. Todos los umbrales están aquí, en un solo lugar. */
  var MOSAICO = {
    N: 5,               // productos que se muestran
    GRUPO: 12,          // candidatos que el navegador conserva para rotar entre visitas
    LADO_MIN: 300,      // px: el lado menor de la foto no puede ser menor (se vería borrosa). El panel guarda las fotos con 600 px en el lado largo, así que una nevera vertical mide ~340 de ancho: con 400 saldrían todas
    LADO_MAYOR_MIN: 500,// px: el lado mayor debe estar cerca de los 600 px que guarda el panel; una foto más chica se ve pixelada en el recuadro grande
    ASPECTO_MAX: 2,     // proporción máxima ancho:alto o alto:ancho (más extrema deja el producto diminuto dentro del recuadro)
    PRECIO_REF: 400000, // contado vigente desde el cual el producto suma como «artículo de crédito» (un parlante o un ventilador no representan lo que vende el almacén)
    BYTES_MIN: 5000,    // peso ínfimo: foto casi vacía o rota
    BYTES_MAX: 400000,  // peso excesivo: tarda demasiado en llegar al celular
    DEPTOS_FUERA_AUTO: ['Equipos para tu negocio'],   // equipo industrial: no entra en la selección AUTOMÁTICA (el hero dice «Electrodomésticos y muebles»); un producto FIJADO («Destacado») de aquí sí puede entrar
    VARIACION: 1.5      // azar en la clasificación para que las visitas no repitan siempre los mismos
  };
  function idDe(p) { return p.id != null ? String(p.id) : String(p.slug); }
  function tieneFoto(p) { return !!(p && p.imgs && p.imgs.length && p.imgs[0]); }
  function entero1a99(n) { return typeof n === 'number' && n % 1 === 0 && n >= 1 && n <= 99; }
  function medidas(p) { var a = Number(p.ancho), h = Number(p.alto), b = Number(p.bytes); return { ancho: a > 0 ? a : 0, alto: h > 0 ? h : 0, bytes: b > 0 ? b : 0 }; }
  // 'buena' | 'mala' (se descarta) | 'desconocida' (falta ancho, alto o peso: no se descarta, pero baja de prioridad)
  function calidadFoto(p) {
    var m = medidas(p), mala = false;
    if (m.ancho && m.alto && (Math.min(m.ancho, m.alto) < MOSAICO.LADO_MIN || Math.max(m.ancho, m.alto) < MOSAICO.LADO_MAYOR_MIN || Math.max(m.ancho, m.alto) / Math.min(m.ancho, m.alto) > MOSAICO.ASPECTO_MAX)) mala = true;
    if (m.bytes && (m.bytes < MOSAICO.BYTES_MIN || m.bytes > MOSAICO.BYTES_MAX)) mala = true;
    return mala ? 'mala' : (m.ancho && m.alto && m.bytes ? 'buena' : 'desconocida');
  }
  // Más puntos = mejor: oferta ≥ umbral, crédito confirmado con cuota real, más de una foto y foto más grande
  function puntaje(p) {
    var s = 0, d = descuento(p), m = medidas(p);
    if (d >= UMBRAL_OFERTA) s += 3 + Math.min(d, 40) / 40;
    if (!p.estimado && p.credito > 0 && p.meses > 0) s += 2;
    if (p.imgs && p.imgs.length > 1) s += 1;
    if ((p.promo > 0 && p.promo < p.contado ? p.promo : p.contado) >= MOSAICO.PRECIO_REF) s += 1;
    s += m.ancho && m.alto ? Math.min(Math.min(m.ancho, m.alto), 1200) / 1200 * 1.5 : -1.5;
    return s;
  }
  function barajar(lista, azar) { var a = lista.slice(), i, j, t; for (i = a.length - 1; i > 0; i--) { j = Math.floor(azar() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function porPuntaje(lista, azar) {
    return lista.map(function (p) { return { p: p, s: puntaje(p) + (azar() - 0.5) * MOSAICO.VARIACION }; })
      .sort(function (a, b) { return (b.s - a.s) || (idDe(a.p) < idDe(b.p) ? -1 : 1); }).map(function (x) { return x.p; });
  }
  // Fijados (destacado con foto, sin «no mostrar»): primero los numerados (menor primero), luego por la regla automática
  function ordenFijados(fijados) {
    return fijados.slice().sort(function (a, b) {
      var oa = entero1a99(a.portadaOrden) ? a.portadaOrden : 100, ob = entero1a99(b.portadaOrden) ? b.portadaOrden : 100;
      return (oa - ob) || (puntaje(b) - puntaje(a)) || (idDe(a) < idDe(b) ? -1 : 1);
    });
  }
  // Completa con automáticos: un producto por departamento hasta donde alcancen los departamentos y luego los mejores que queden; sin repetir los de la visita anterior si hay otros
  function elegirAutomaticos(base, fijados, k, ultimo, azar) {
    if (k <= 0) return [];
    var cand = base.filter(function (p) { return p.destacado !== true && calidadFoto(p) !== 'mala' && MOSAICO.DEPTOS_FUERA_AUTO.indexOf(p.dept) < 0; }), rk = porPuntaje(cand, azar);
    var nuevos = rk.filter(function (p) { return !ultimo[idDe(p)]; });
    var pool = nuevos.length >= k ? nuevos : nuevos.concat(rk.filter(function (p) { return ultimo[idDe(p)]; }));
    var deptos = {}, out = [], i;
    fijados.forEach(function (p) { deptos[p.dept] = true; });
    for (i = 0; i < pool.length && out.length < k; i++) if (!deptos[pool[i].dept]) { deptos[pool[i].dept] = true; out.push(pool[i]); }
    for (i = 0; i < pool.length && out.length < k; i++) if (out.indexOf(pool[i]) < 0) out.push(pool[i]);
    return out;
  }
  function idsDe(ultimo) { var o = {}; (ultimo || []).forEach(function (x) { o[String(x)] = true; }); return o; }
  function baseMosaico(productos) { return (productos || []).filter(function (p) { return p && tieneFoto(p) && p.sinPortada !== true; }); }
  // → productos del mosaico (hasta opc.n). opc.ultimo: ids de la visita anterior; opc.azar: función 0..1 (en build.js fija, para que el HTML sea estable)
  function seleccionarMosaico(productos, opc) {
    opc = opc || {};
    var n = opc.n || MOSAICO.N, azar = opc.azar || Math.random, ultimo = idsDe(opc.ultimo);
    var base = baseMosaico(productos), fijados = ordenFijados(base.filter(function (p) { return p.destacado === true; }));
    if (fijados.length === n) return fijados;
    if (fijados.length > n) { // más fijados que lugares: rotan entre ellos y no entra nada automático
      var frescos = fijados.filter(function (p) { return !ultimo[idDe(p)]; });
      if (frescos.length >= n) return frescos.slice(0, n);
      return frescos.concat(barajar(fijados.filter(function (p) { return ultimo[idDe(p)]; }), azar).slice(0, n - frescos.length));
    }
    return fijados.concat(elegirAutomaticos(base, fijados, n - fijados.length, ultimo, azar));
  }
  // Grupo amplio (los fijados y hasta MOSAICO.GRUPO candidatos) que el navegador usa para rotar sin depender de las fotos mediocres
  function grupoMosaico(productos, opc) {
    opc = opc || {};
    var base = baseMosaico(productos), fijados = ordenFijados(base.filter(function (p) { return p.destacado === true; }));
    return fijados.concat(elegirAutomaticos(base, fijados, (opc.grupo || MOSAICO.GRUPO) - fijados.length, {}, opc.azar || function () { return 0.5; }));
  }
  // HTML de los recuadros (build.js y app.js lo comparten; M = window.MS). Cada recuadro es un enlace a la ficha del producto.
  function mosaicoHtml(items, M) {
    if (!items || !items.length) return '';
    return '<ul class="mz-grid" data-n="' + items.length + '">' + items.map(function (p, k) {
      var d = M.descuento(p), w = p.ancho > 0 ? p.ancho : 600, h = p.alto > 0 ? p.alto : 450;
      return '<li class="' + (k === 0 ? 'mz-grande' : 'mz-peq') + '"><a class="mz-tile" href="' + M.esc(p.url) + '" data-mosaico-item="' + M.esc(p.slug) + '">' +
        '<span class="mz-foto"><img src="' + M.esc(p.imgs[0]) + '" alt="' + M.esc(p.nombre) + '" width="' + w + '" height="' + h + '"' + (k === 0 ? ' fetchpriority="high"' : ' decoding="async"') + '>' + (d >= 10 ? '<span class="mz-dto">-' + d + '%</span>' : '') + '</span>' +
        '<span class="mz-info"><span class="mz-nom">' + M.esc(p.nombre) + '</span>' + M.etiqueta(p, 'mini') + '</span></a></li>';
    }).join('') + '</ul>';
  }

  function cuentaRegresiva(finC, ahora) {
    if (!finC) return null;
    var ms = finC.getTime() - ahora.getTime();
    if (ms <= 0) return null;
    var s = Math.floor(ms / 1000);
    return { dias: Math.floor(s / 86400), horas: Math.floor(s % 86400 / 3600), min: Math.floor(s % 3600 / 60), seg: s % 60 };
  }

  /* ── Campañas del panel (colección campanas_web de Firestore) ── */
  function fsValor(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue; if ('integerValue' in v) return Number(v.integerValue); if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue; return null;
  }
  // Respuesta REST de Firestore (lista de documentos) → [{ id, ...campos, _actualizado }]
  function docsDeFirestore(json) {
    return ((json && json.documents) || []).map(function (d) {
      var o = { id: String(d.name || '').split('/').pop() };
      Object.keys(d.fields || {}).forEach(function (k) { o[k] = fsValor(d.fields[k]); });
      o._actualizado = d.updateTime || '';
      return o;
    });
  }
  function txt(s, max) { return String(s == null ? '' : s).trim().slice(0, max); }
  function entero(n, min, max) { return typeof n === 'number' && n % 1 === 0 && n >= min && n <= max; }
  function dia(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return null;
    var y = +m[1], mes = +m[2] - 1, d = +m[3], c = new Date(Date.UTC(y, mes, d));
    return c.getUTCFullYear() === y && c.getUTCMonth() === mes && c.getUTCDate() === d ? { y: y, m: mes, d: d } : null;
  }
  // Documentos del panel → campañas listas para campanaVigente(ahora, lista).
  // Con el id de una por defecto: personaliza (lo vacío, incluidas las fechas, queda como el calendario) o la apaga. Con otro id: campaña propia (necesita inicio).
  function desdeFirestore(docs, anio) {
    var defs = {}; campanasPorDefecto(anio).forEach(function (c) { defs[c.id] = c; });
    var out = [];
    (docs || []).forEach(function (d) {
      if (!d || !d.id) return;
      var base = defs[d.id] || null, i = dia(d.inicio), f = dia(d.fin);
      if (!base && !i) return;
      var modo = d.modo === 'forzar' || d.modo === 'apagar' ? d.modo : 'auto';
      var nombre = txt(d.nombre, 40) || (base ? base.nombre : d.id);
      out.push({
        id: d.id, nombre: nombre, tema: TEMAS.indexOf(d.tema) >= 0 ? d.tema : (base ? base.tema : 'normal'),
        inicio: i ? ini(i.y, i.m, i.d) : base.inicio, fin: f ? fin(f.y, f.m, f.d) : (base ? base.fin : null),
        titular: txt(d.titular, 60) || (base ? base.titular : nombre), subtitulo: txt(d.subtitulo, 140) || (base ? base.subtitulo : SUB),
        textoCinta: txt(d.textoCinta, 90) || (base ? base.textoCinta : 'Llévalo hoy y págalo en cuotas'),
        hastaPct: entero(d.hastaPct, 1, 90) ? d.hastaPct : null, contador: d.contador === true, departamento: txt(d.departamento, 40) || null,
        modo: modo, prioridad: entero(d.prioridad, 1, 9) ? d.prioridad : (base ? base.prioridad : 3)
      });
    });
    return out;
  }

  // Contenido de la cinta de campaña (lo usan build.js y app.js): etiqueta, texto, «Hasta -X %» solo si se escribió, y el reloj (oculto)
  function cintaHtml(c) {
    return '<b class="camp-tag">' + escHtml(c.nombre) + '</b><span data-camp-texto>' + escHtml(c.textoCinta) + '</span>' +
      (c.hastaPct ? '<em class="camp-pct">Hasta -' + Number(c.hastaPct) + ' %</em>' : '') + '<span class="camp-reloj" data-camp-reloj hidden></span>';
  }

  return { UMBRAL_OFERTA: UMBRAL_OFERTA, docsDeFirestore: docsDeFirestore, desdeFirestore: desdeFirestore, cintaHtml: cintaHtml, TEMAS: TEMAS, campanasPorDefecto: campanasPorDefecto, campanaVigente: campanaVigente,
    MOSAICO: MOSAICO, calidadFoto: calidadFoto, seleccionarMosaico: seleccionarMosaico, grupoMosaico: grupoMosaico, mosaicoHtml: mosaicoHtml, cuentaRegresiva: cuentaRegresiva, titularHtml: titularHtml, subtituloPortada: subtituloPortada, logoVivoHtml: logoVivoHtml, asesorHtml: asesorHtml };
})();
