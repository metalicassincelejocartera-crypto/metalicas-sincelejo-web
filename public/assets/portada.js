/* Lógica de portada y campañas (sin DOM). La usan el navegador (app.js), la compilación (build.js) y las pruebas (tests/portada.test.js).
   Zona horaria de las campañas: Bogotá (UTC-5, sin horario de verano). */
window.PORTADA = (function () {
  'use strict';
  var UMBRAL_OFERTA = 10;
  var TEMAS = ['normal', 'black', 'navidad', 'madre', 'padre', 'amistad', 'prima'];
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

  function campanasPorDefecto(anio) {
    var madre = nDia(anio, 4, 0, 2), padre = nDia(anio, 5, 0, 3), amistad = nDia(anio, 8, 6, 3), bf = nDia(anio, 10, 4, 4) + 1;
    return [
      camp('madre', 'Día de la Madre', 'madre', 3, ini(anio, 4, madre - 14), fin(anio, 4, madre), 'Para mamá, lo mejor del hogar', 'Regálale algo para su casa y págalo en cuotas'),
      camp('padre', 'Día del Padre', 'padre', 3, ini(anio, 5, padre - 14), fin(anio, 5, padre), 'Para papá, que no le falte nada', 'Llévalo hoy y págalo en cuotas'),
      camp('prima-junio', 'Prima de junio', 'prima', 2, ini(anio, 5, 15), fin(anio, 5, 30), 'Estrena con tu prima', 'Llévalo hoy y págalo en cuotas'),
      camp('amistad', 'Amor y Amistad', 'amistad', 3, ini(anio, 8, amistad - 14), fin(anio, 8, amistad), 'Amor y amistad en tu hogar', 'Llévalo hoy y págalo en cuotas'),
      camp('black', 'Black Days', 'black', 4, ini(anio, 10, bf - 7), fin(anio, 10, bf + 3), 'Black Days en Almacén Metálicas Sincelejo', 'Llévalo hoy y págalo en cuotas'),
      camp('navidad', 'Navidad', 'navidad', 2, ini(anio, 11, 1), fin(anio, 11, 24), 'Estrena en Navidad, paga en cuotas', 'Llévalo hoy y págalo en cuotas'),
      camp('prima-diciembre', 'Prima de diciembre', 'prima', 3, ini(anio, 11, 15), fin(anio, 11, 24), 'Tu prima rinde más con crédito directo', 'Llévalo hoy y págalo en cuotas')
    ];
  }

  // Orden: mayor prioridad; a igual prioridad, la que empezó más tarde
  function mejor(arr) { return arr.slice().sort(function (a, b) { return (b.prioridad - a.prioridad) || (b.inicio.getTime() - a.inicio.getTime()); })[0]; }

  // Estilo del logo animado por temporada (colores RGB de las cintas de luz y de las chispas, y forma de la chispa)
  var FORMAS = ['punto', 'corazon', 'estrella', 'copo', 'moneda'];
  var ESTILOS = {
    normal:  { cintas: ['255,214,120', '170,200,255'], chispas: ['255,235,170', '255,255,255'], forma: 'punto' },
    black:   { cintas: ['255,214,120', '150,200,255'], chispas: ['255,235,170', '255,255,255'], forma: 'estrella' },
    navidad: { cintas: ['255,90,90', '255,214,120'], chispas: ['255,255,255', '200,255,220'], forma: 'copo' },
    madre:   { cintas: ['255,150,200', '255,214,170'], chispas: ['255,200,225', '255,255,255'], forma: 'corazon' },
    padre:   { cintas: ['124,196,255', '220,230,255'], chispas: ['200,225,255', '255,255,255'], forma: 'estrella' },
    amistad: { cintas: ['190,140,255', '255,210,90'], chispas: ['255,170,220', '255,230,120'], forma: 'corazon' },
    prima:   { cintas: ['90,240,150', '255,214,120'], chispas: ['255,225,130', '160,255,200'], forma: 'moneda' }
  };
  function estiloLogo(tema) { return ESTILOS[tema] || ESTILOS.normal; }

  function campanaVigente(ahora, lista) {
    var t = ahora.getTime(); lista = lista || [];
    var anio = new Date(t - 5 * 3600000).getUTCFullYear();
    function enRango(c) { return t >= c.inicio.getTime() && (c.fin == null || t <= c.fin.getTime()); }
    var forzadas = lista.filter(function (c) { return c.modo === 'forzar'; });
    if (forzadas.length) return mejor(forzadas);
    var panel = lista.filter(function (c) { return c.modo !== 'apagar' && enRango(c); });
    if (panel.length) return mejor(panel);
    var porDefecto = campanasPorDefecto(anio).filter(enRango);
    if (porDefecto.length) return mejor(porDefecto);
    return normal(anio);
  }

  function descuento(p) { return (p.promo != null && p.promo > 0 && p.promo < p.contado) ? Math.round((1 - p.promo / p.contado) * 100) : 0; }

  // Nivel 1: con foto y oferta >= umbral; nivel 2: con foto y destacado; nivel 3: todo lo que tenga foto
  function candidatosPortada(productos) {
    var conFoto = (productos || []).filter(function (p) { return p.imgs && p.imgs.length; });
    var ofertas = conFoto.filter(function (p) { return descuento(p) >= UMBRAL_OFERTA; });
    if (ofertas.length) return ofertas;
    var destacados = conFoto.filter(function (p) { return p.destacado === true; });
    return destacados.length ? destacados : conFoto;
  }

  function sacar(lista, azar) { return lista[Math.min(lista.length - 1, Math.floor(azar() * lista.length))]; }

  function elegirProducto(productos, ultimo, azar) {
    var cand = candidatosPortada(productos);
    if (!cand.length) return null;
    var ud = ultimo && ultimo.dept, ui = ultimo && ultimo.id;
    var otros = cand.filter(function (p) { return p.dept !== ud; });
    if (otros.length) {
      var depts = otros.map(function (p) { return p.dept; }).filter(function (d, i, a) { return a.indexOf(d) === i; });
      var d = sacar(depts, azar);
      return sacar(otros.filter(function (p) { return p.dept === d; }), azar);
    }
    var sinMismo = cand.filter(function (p) { return p.id !== ui; });
    return sacar(sinMismo.length ? sinMismo : cand, azar);
  }

  function cuentaRegresiva(finC, ahora) {
    if (!finC) return null;
    var ms = finC.getTime() - ahora.getTime();
    if (ms <= 0) return null;
    var s = Math.floor(ms / 1000);
    return { dias: Math.floor(s / 86400), horas: Math.floor(s % 86400 / 3600), min: Math.floor(s % 3600 / 60), seg: s % 60 };
  }

  return { UMBRAL_OFERTA: UMBRAL_OFERTA, TEMAS: TEMAS, campanasPorDefecto: campanasPorDefecto, campanaVigente: campanaVigente,
    candidatosPortada: candidatosPortada, elegirProducto: elegirProducto, cuentaRegresiva: cuentaRegresiva, titularHtml: titularHtml, estiloLogo: estiloLogo, FORMAS: FORMAS };
})();
