/* Escenas de temporada de la portada. Cada temporada tiene su propia historia, no las mismas partículas con otro color:
     navidad     la cuadra se enciende, un motocarro entrega electrodomésticos y los niños cantan la novena. Según la fecha: velitas en el andén,
                 la alcancía de la prima, el muñeco de Año Viejo y la vuelta a la manzana con maleta, o los Reyes en burro
     corraleja   Fiestas del 20 de Enero: palcos llenos, banda, el toro contra la manta y el fandango con velas
     carnaval    marimondas, cumbiambera y congo entre papelillo; la lavadora va de reina en la carroza
     madre       serenata vallenata en la puerta de la casa, ollas con cayenas y mariposas amarillas
     padre       papá con sombrero vueltiao en la mecedora viendo el partido con el hijo
     prima       la alcancía de marranito, con vueltiao, se llena y salta
     patria      20 de julio: la chiva cargada de electrodomésticos
     amistad     dos cajas de amigo secreto que se mandan regalos y se endulzan
     black       el picó costeño y avisos de neón que prenden y parpadean
   Reglas: el dibujo depende solo del tiempo (t, en segundos), así que «reducir movimiento» muestra un cuadro quieto (POSE) y las pruebas pueden
   pedir cualquier instante. No dibuja si no se ve, si la pestaña está oculta o si el visitante la pausó. No tapa productos ni botones.
   Para agregar una temporada: una función en ESCENAS y su POSE. La lee de body[data-tema] (lo ponen build.js y app.js › aplicarCampana). */
window.TEMPORADA = (function () {
  'use strict';
  var PI = Math.PI, DPI = PI * 2;

  /* ---------- Tiempo y curvas ---------- */
  function lim(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seg(t, a, d) { return lim((t - a) / d); }
  function sale(p) { return 1 - Math.pow(1 - p, 3); }
  function vaiven(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function resorte(p) { return p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(11 * p) * (1 - p); }
  function mezcla(a, b, p) { return a + (b - a) * p; }
  function azar(n) { var x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
  // Sacudida que se apaga: para golpes y aterrizajes
  function golpe(dt, fuerza) { return dt < 0 || dt > 1.4 ? 0 : fuerza * Math.exp(-5 * dt) * Math.sin(18 * dt); }

  /* ---------- Trazos básicos (y negativa = hacia arriba; 0 = el piso) ---------- */
  function caja(c, x, y, w, h, r, col) { c.fillStyle = col; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); }
  function bola(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, DPI); c.fill(); }
  function ovalo(c, x, y, rx, ry, col, g) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, g || 0, 0, DPI); c.fill(); }
  function linea(c, pts, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); }
  function forma(c, pts, col) { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
  function en(c, x, y, g, sx, sy, f) { c.save(); c.translate(x, y); if (g) c.rotate(g); if (sx !== 1 || sy !== 1) c.scale(sx, sy); f(c); c.restore(); }
  // Halo de luz: una imagen por color, mucho más barata que shadowBlur en cada cuadro
  var halos = {};
  function halo(c, x, y, r, rgb, a) {
    if (a <= .01) return;
    var h = halos[rgb];
    if (!h) {
      h = halos[rgb] = document.createElement('canvas'); h.width = h.height = 64;
      var k = h.getContext('2d'), g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(' + rgb + ',.85)'); g.addColorStop(.35, 'rgba(' + rgb + ',.28)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      k.fillStyle = g; k.fillRect(0, 0, 64, 64);
    }
    c.globalAlpha = lim(a); c.drawImage(h, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
  }

  /* ---------- Dibujos compartidos (el logo puede usarlos: TEMPORADA.dibujos) ---------- */
  function lazo(c, x, y, s, col, osc) {
    en(c, x, y, 0, s, s, function () {
      forma(c, [-1, 0, -4.5, 7, -1.5, 6, 0, 1], osc); forma(c, [1, 0, 4.5, 7, 1.5, 6, 0, 1], osc);
      c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-3, -6, -9, -6, -8, -1); c.bezierCurveTo(-7.5, 3, -3, 2, 0, 0); c.bezierCurveTo(3, -6, 9, -6, 8, -1); c.bezierCurveTo(7.5, 3, 3, 2, 0, 0); c.fill();
      bola(c, 0, -.4, 1.9, osc);
    });
  }
  function nevera(c) { caja(c, -9, -40, 18, 39, 2.5, '#E9EDF2'); caja(c, 4, -40, 5, 39, 2, '#C9D1DB'); caja(c, -9, -27.5, 18, 1, 0, '#9AA5B4'); caja(c, -6.5, -36, 1.4, 6, .7, '#7C8899'); caja(c, -6.5, -25, 1.4, 9, .7, '#7C8899'); caja(c, -7, -1.5, 3, 1.5, 0, '#4B5565'); caja(c, 4, -1.5, 3, 1.5, 0, '#4B5565'); }
  function lavadora(c, giro) {
    caja(c, -11, -25, 22, 24, 2.5, '#F1F4F8'); caja(c, 6, -25, 5, 24, 2, '#D3DAE3'); caja(c, -11, -25, 22, 5, 2, '#BFC9D6'); bola(c, 7, -22.4, 1.3, '#3B4657'); caja(c, -8.5, -23.4, 7, 2, 1, '#5B6B80');
    bola(c, -.5, -10.5, 7, '#7C8899'); bola(c, -.5, -10.5, 5.6, '#22384F');
    en(c, -.5, -10.5, giro || 0, 1, 1, function () { c.fillStyle = '#7CC4FF'; c.beginPath(); c.arc(0, 0, 5.2, .25, PI - .25); c.quadraticCurveTo(-1, 3.4, 5, 1.2); c.fill(); bola(c, 1.5, 2.6, .9, '#fff'); });
  }
  function tele(c, pinta) { caja(c, -17, -25, 34, 21, 1.8, '#11151F'); c.save(); c.beginPath(); c.rect(-15.6, -23.6, 31.2, 18.2); c.clip(); if (pinta) pinta(c); else { caja(c, -15.6, -23.6, 31.2, 18.2, 0, '#2B62B8'); forma(c, [-15.6, -5.4, -4, -23.6, 6, -23.6, -5, -5.4], 'rgba(255,255,255,.22)'); } c.restore(); caja(c, -9, -4, 3, 4, 0, '#2A3140'); caja(c, 6, -4, 3, 4, 0, '#2A3140'); }
  function ventilador(c, giro, mira) {
    caja(c, -8, -2.4, 16, 2.4, 1.2, '#39424F'); caja(c, -1, -30, 2, 28, 1, '#A9B4C2');
    en(c, 0, -38, 0, mira || 1, 1, function () {
      for (var i = 0; i < 3; i++) en(c, 0, 0, giro + i * DPI / 3, 1, 1, function () { ovalo(c, 0, -5.4, 3.2, 5.2, 'rgba(124,196,255,.9)', .35); });
      c.strokeStyle = '#DDE4EC'; c.lineWidth = .7; [11.5, 7.5].forEach(function (r) { c.beginPath(); c.arc(0, 0, r, 0, DPI); c.stroke(); });
      for (i = 0; i < 8; i++) { var a = i * PI / 4; linea(c, [Math.cos(a) * 2, Math.sin(a) * 2, Math.cos(a) * 11.5, Math.sin(a) * 11.5], 'rgba(221,228,236,.55)', .5); }
      bola(c, 0, 0, 2.2, '#DDE4EC');
    });
  }
  function moneda(c, x, y, r, giro) {
    var k = Math.abs(Math.cos(giro)); k = Math.max(k, .16);
    ovalo(c, x + (1 - k) * 1, y, r * k + .9, r, '#B4770C'); ovalo(c, x, y, r * k, r, '#FFCB3D');
    if (k > .45) { c.strokeStyle = '#D9940F'; c.lineWidth = r * .13; c.beginPath(); c.ellipse(x, y, r * k * .74, r * .74, 0, 0, DPI); c.stroke(); en(c, x, y, 0, k * r / 5, r / 5, function () { c.fillStyle = '#9A6208'; c.font = '800 7px "Bricolage Grotesque",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, .4); }); }
  }
  function corazon(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.7, y - s * .1, x - s * .95, y - s * 1.35, x, y - s * .45); c.bezierCurveTo(x + s * .95, y - s * 1.35, x + s * 1.7, y - s * .1, x, y + s); c.fill(); }
  function cayena(c, x, y, r, g, abre) {
    en(c, x, y, g, abre, abre, function () {
      for (var i = 0; i < 5; i++) en(c, 0, 0, i * DPI / 5, 1, 1, function () { c.fillStyle = i % 2 ? '#F0283C' : '#D8142C'; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-r * .85, -r * .35, -r * .75, -r * 1.12, -r * .12, -r * 1.02); c.quadraticCurveTo(0, -r * .9, r * .14, -r * 1.05); c.bezierCurveTo(r * .75, -r * 1.05, r * .75, -r * .35, 0, 0); c.fill(); linea(c, [0, -r * .2, 0, -r * .72], 'rgba(120,0,24,.4)', r * .06); });
      bola(c, 0, 0, r * .3, '#7E0A22');
      linea(c, [0, 0, r * .55, -r * .62], '#FFD9A0', r * .11); for (i = 0; i < 5; i++) bola(c, r * (.38 + i * .07) + (i % 2 ? .1 : -.1) * r, -r * (.42 + i * .07), r * .085, '#FFD21F');
    });
  }
  function mariposa(c, x, y, s, g, bate) {
    en(c, x, y, g, s, s, function () {
      [-1, 1].forEach(function (l) { en(c, 0, 0, 0, l * bate, 1, function () { ovalo(c, 3.3, -2.4, 3.6, 2.7, '#FFD21F', -.6); ovalo(c, 2.5, 1.9, 2.5, 2, '#FFB400', .5); bola(c, 4.9, -3.5, .7, '#8A5200'); }); });
      caja(c, -.45, -3, .9, 6, .45, '#3B2508');
    });
  }
  function vueltiao(c, x, y, s, g) {   // sombrero vueltiao: ala ancha y vueltas negras sobre caña clara
    en(c, x, y, g, s, s, function () {
      c.fillStyle = '#F3E3BE'; c.beginPath(); c.moveTo(-6, 0); c.bezierCurveTo(-6.4, -7, -4, -8.4, 0, -7.2); c.bezierCurveTo(4, -8.4, 6.4, -7, 6, 0); c.fill();
      caja(c, -6.1, -2.4, 12.2, 1.9, 0, '#1D1712'); [-4.4, -2.2, 0, 2.2, 4.4].forEach(function (k) { forma(c, [k - .8, -.7, k, -2.2, k + .8, -.7], '#F3E3BE'); }); linea(c, [-5.6, -4.8, 5.6, -4.8], '#1D1712', .7);
      c.fillStyle = '#F3E3BE'; c.beginPath(); c.moveTo(-13, -1.6); c.quadraticCurveTo(-7, 1, 0, .2); c.quadraticCurveTo(7, 1, 13, -1.6); c.quadraticCurveTo(8, 3.4, 0, 3); c.quadraticCurveTo(-8, 3.4, -13, -1.6); c.fill();
      c.strokeStyle = '#1D1712'; c.lineWidth = .75; c.beginPath(); c.moveTo(-11, .1); c.quadraticCurveTo(0, 3.4, 11, .1); c.stroke();
    });
  }

  /* ---------- NAVIDAD: la cuadra se enciende y llega el motocarro ---------- */
  var LUCES = [['255,72,72', '#FF5A5A'], ['255,200,70', '#FFD45A'], ['80,220,130', '#62E394'], ['90,170,255', '#74B8FF'], ['255,120,200', '#FF8ACB']];
  function motocarro(c, rueda, salto, carga) {
    // luz delantera
    var luz = c.createLinearGradient(56, 0, 104, 0); luz.addColorStop(0, 'rgba(255,226,140,.34)'); luz.addColorStop(1, 'rgba(255,226,140,0)');
    c.fillStyle = luz; c.beginPath(); c.moveTo(56, -26.5); c.lineTo(104, -36); c.lineTo(104, 0); c.lineTo(74, 0); c.closePath(); c.fill();
    en(c, 0, salto, 0, 1, 1, function () {
      if (carga) en(c, 15, -14, 0, 1, 1, carga);
      caja(c, -4, -21, 37, 11, 1.5, '#E4131F'); caja(c, -4, -21, 37, 2, 1, '#FF6A70'); caja(c, -4, -13, 37, 3, 0, '#A80C16'); caja(c, -5, -17, 2, 3, 1, '#FFD45A');
      linea(c, [32, -10, 44, -9, 50, -20], '#39424F', 2.6);
      caja(c, 34, -22, 12, 3.4, 1.6, '#161B26'); c.fillStyle = '#E4131F'; c.beginPath(); c.moveTo(43, -19); c.quadraticCurveTo(47, -27, 53, -24); c.lineTo(51, -17); c.closePath(); c.fill();
      linea(c, [50, -31, 56, -7], '#C9D1DB', 1.8); linea(c, [47, -32, 52, -31], '#161B26', 1.6); bola(c, 55, -25.5, 2.5, '#FFF3C4');
      // conductor con gorro
      linea(c, [40, -23, 47, -18, 45, -10], '#2B3F73', 3.8); caja(c, 43, -11, 6, 2.4, 1, '#161B26');
      linea(c, [39.5, -24, 41, -35], '#F4F5FA', 7); linea(c, [41.5, -34, 46, -29, 49, -31.5], '#D9DCE8', 2.6);
      bola(c, 43, -42, 4.4, '#9C6240'); forma(c, [38.4, -43, 47.4, -45, 41, -52, 35.5, -46.5], '#E4131F'); linea(c, [38.4, -43, 47.6, -45], '#fff', 2.2); bola(c, 35, -46, 1.7, '#fff');
    });
    [[9, 6.4], [57, 6.4]].forEach(function (r) { bola(c, r[0], -r[1], r[1], '#10131C'); bola(c, r[0], -r[1], 3.6, '#AEB8C6'); en(c, r[0], -r[1], rueda, 1, 1, function () { linea(c, [-3.4, 0, 3.4, 0], '#4B5565', .8); linea(c, [0, -3.4, 0, 3.4], '#4B5565', .8); }); });
    c.strokeStyle = '#E4131F'; c.lineWidth = 1.8; c.beginPath(); c.arc(57, -6.4, 8.2, PI * 1.05, PI * 1.75); c.stroke();
  }
  // un toque lanza un volador
  function voladores(c, t, toques) { toques.forEach(function (k) { var e = t - k.t, a = lim(1 - e / 1.3); for (var i = 0; i < 18; i++) { var g = i * DPI / 18, r = 26 * sale(lim(e / .9)) * (i % 2 ? 1 : .62), L = LUCES[(i % 2) + (k.n % 4)]; c.globalAlpha = 1; halo(c, k.x + Math.cos(g) * r, k.y + Math.sin(g) * r + e * e * 9, 5, L[0], a); c.globalAlpha = a; bola(c, k.x + Math.cos(g) * r, k.y + Math.sin(g) * r + e * e * 9, 1, '#fff'); } c.globalAlpha = 1; }); }
  var CARGAS = [function (c) { nevera(c); caja(c, -1.3, -40, 2.6, 39, 0, '#E4131F'); lazo(c, 0, -40.5, .95, '#FF3B46', '#B50D18'); },
    function (c) { lavadora(c, .3); caja(c, -1.3, -25, 2.6, 7.4, 0, '#E4131F'); lazo(c, 0, -25.5, 1, '#FF3B46', '#B50D18'); },
    function (c) { tele(c); caja(c, -1.3, -25, 2.6, 21, 0, '#E4131F'); lazo(c, 0, -25.5, 1, '#FF3B46', '#B50D18'); }];
  function navidad(W, invitado, sinMoto) {
    var casas = [], x = -8, i = 0, MUROS = ['#A8433F', '#C08A35', '#2F7D78', '#B7AD97', '#7A4E86'], TEJAS = ['#5E2320', '#6B4516', '#173F41', '#5B4A3A', '#3D2547'];
    while (x < W + 10) { var w = 46 + Math.round(azar(i + 3) * 16); casas.push({ x: x, w: w, h: 27 + azar(i + 9) * 9, k: i % 5, dos: i % 3 === 1 }); x += w + 5; i++; }
    // Entrega en la puerta más cercana al centro-izquierda: el motocarro queda a la derecha y la caja cae frente a la casa
    var meta = casas.reduce(function (a, b) { return Math.abs(b.x + b.w * .28 - W * .36) < Math.abs(a.x + a.w * .28 - W * .36) ? b : a; }), puerta = meta.x + meta.w * .28;
    var postes = [], n = Math.max(2, Math.round(W / 92)); for (i = 0; i <= n; i++) postes.push(i * W / n);
    var bombillos = []; for (i = 0; i < n; i++) { var m = Math.max(6, Math.round(W / n / 9.5)); for (var j = 0; j < m; j++) { var p = (j + .5) / m; bombillos.push({ x: mezcla(postes[i], postes[i + 1], p), y: -78 + 13 * 4 * p * (1 - p), k: bombillos.length }); } }
    var CICLO = 10.5;
    var para = puerta + (W < 300 ? 8 : 18), cae0 = puerta - (W < 300 ? 7 : 0);   // en pantallas angostas todo se junta un poco
    return function (c, t, toques) {
      var u = t - 1.4, vuelta = Math.floor(u / CICLO), q = u < 0 ? -1 : u - vuelta * CICLO, mx = -110, cae = 3.35;
      if (q >= 0) mx = q < 2.7 ? mezcla(-105, para, sale(q / 2.7)) : q < 4.5 ? para : para + (W + 130 - para) * Math.pow(seg(q, 4.5, 2.6), 2);
      var fiesta = q > cae + .5 && q < cae + 2.4 ? Math.sin(PI * seg(q, cae + .5, 1.9)) : 0;
      // casas
      casas.forEach(function (h, i) {
        var y = -h.h, luz = lim((t - .3 - i * .22) * 5) * (.88 + .12 * Math.sin(t * 2.3 + i * 2)), esta = h === meta;
        caja(c, h.x, y, h.w, h.h, 0, MUROS[h.k]); caja(c, h.x, -5, h.w, 5, 0, 'rgba(0,0,0,.24)');
        forma(c, [h.x - 3, y + 2, h.x + h.w / 2, y - 15, h.x + h.w + 3, y + 2], TEJAS[h.k]); linea(c, [h.x - 3, y + 2, h.x + h.w + 3, y + 2], 'rgba(255,255,255,.16)', 1);
        var px = h.x + h.w * .28, vx = h.x + h.w * .7;
        caja(c, px - 6, -21, 12, 21, 1, esta && q > 7.2 && q < 9 ? '#FFE3A0' : '#2A1712'); if (!(esta && q > 7.2 && q < 9)) bola(c, px + 3.6, -10, .8, '#E8B84A');
        c.fillStyle = '#1C2A2E'; c.fillRect(vx - 7, -20, 14, 11); c.globalAlpha = lim(luz); c.fillStyle = esta && fiesta ? '#FFF0BE' : '#FFD27A'; c.fillRect(vx - 7, -20, 14, 11); c.globalAlpha = 1;
        linea(c, [vx, -20, vx, -9], 'rgba(40,20,10,.65)', .8); linea(c, [vx - 7, -14.5, vx + 7, -14.5], 'rgba(40,20,10,.65)', .8);
        if (luz > .1) halo(c, vx, -14, 17, '255,200,110', .38 * luz);
        // bombillos del alero, en el color de cada casa
        for (var e = 0; e < 7; e++) { var ex = h.x + 2 + e * (h.w - 4) / 6, on = lim((t - .5 - i * .22 - e * .05) * 7) * (.45 + .55 * (Math.sin(t * 3 - e * 1.1 + i) > -.2 ? 1 : 0)), L = LUCES[(h.k + (h.dos ? e : 0)) % 5]; bola(c, ex, y + 4, 1.1, on > .3 ? L[1] : '#38504A'); halo(c, ex, y + 4, 5, L[0], .75 * on); }
        // farol de papel en el andén
        var fx = h.x + h.w + 2.5, F = LUCES[(i * 2 + 1) % 5], ll = lim((t - .8 - i * .25) * 4) * (.8 + .2 * Math.sin(t * 9 + i * 3) * Math.sin(t * 5.3 + i));
        caja(c, fx - 2.8, -9, 5.6, 9, .8, F[1]); caja(c, fx - 2.8, -9.8, 5.6, 1.4, .4, '#F4EBD2'); forma(c, [fx - 1, -2, fx, -6.6, fx + 1, -2], '#FFF6D0'); halo(c, fx, -4.5, 12, F[0], .6 * ll);
      });
      // guirnaldas de poste a poste, con algo de brisa
      var brisa = function (x) { return Math.sin(t * 1.15 + x * .02) * 1.6; };
      postes.forEach(function (x) { linea(c, [x, 0, x, -80], '#0C1A17', 2); });
      c.strokeStyle = '#1B3B32'; c.lineWidth = .9; c.beginPath(); c.moveTo(postes[0], -78);
      bombillos.forEach(function (b) { c.lineTo(b.x + brisa(b.x), b.y - 1.6); }); c.stroke();
      bombillos.forEach(function (b, i) {
        var pren = lim((t - .15 - i * .045) * 9), corre = Math.floor(t / 4) % 2, v = corre ? .35 + .65 * Math.pow(.5 + .5 * Math.sin(b.k * .75 - t * 4.2), 2) : .4 + .6 * ((Math.floor(t * 1.6) + b.k) % 2);
        v = pren * Math.max(v, fiesta); var L = LUCES[b.k % 5], bx = b.x + brisa(b.x);
        halo(c, bx, b.y + 1, 9 + 3 * fiesta, L[0], v * .9); ovalo(c, bx, b.y + 1, 1.7, 2.3, v > .2 ? L[1] : '#35524A'); if (v > .7) bola(c, bx - .4, b.y + .4, .7, '#fff');
      });
      if (invitado) invitado(c, q, para, false, t);
      if (sinMoto) { invitado(c, q, para, true, t); voladores(c, t, toques); return; }
      if (u < 0) return;
      // carga: va en el platón, salta a la puerta y al rato la entran
      var pinta = CARGAS[((vuelta % 3) + 3) % 3], cx = cae0, enMoto = q < cae;
      if (!enMoto && q < 8.6) {
        var s = seg(q, cae, .55), dt = q - cae - .55, ap = golpe(dt, .16), dentro = vaiven(seg(q, 7.5, 1));
        c.globalAlpha = 1 - seg(q, 8.1, .5);
        en(c, mezcla(para + 15, cx, s), mezcla(-14, 0, s * s) - 26 * 4 * s * (1 - s) - dentro * 1.5, golpe(dt, .05), (1 + ap * .6) * (1 - dentro * .42), (1 - ap) * (1 - dentro * .42), pinta);
        c.globalAlpha = 1;
      }
      var anda = q < 2.7 || q > 4.5 ? 1 : 0;
      if (q < 7.2) en(c, mx, 0, q > 2.3 && q < 3.2 ? golpe(q - 2.3, .03) : q > 4.5 && q < 5.1 ? -.05 * Math.sin(PI * seg(q, 4.5, .6)) : 0, 1, 1, function () { motocarro(c, mx / 6.4, anda ? Math.sin(t * 24) * .5 : Math.sin(t * 34) * .25, enMoto ? pinta : null); });
      if (invitado) invitado(c, q, para, true, t);
      voladores(c, t, toques);
    };
  }

  // Alcancía de marranito, de barro pintado
  function marranito(c, g, mira) {
    var a = 14 * g, b = 11 * g, y = -b - 3.5;
    [-.55, -.2, .3, .62].forEach(function (k, i) { caja(c, a * k - 2, -6, 4, 6, 1.4, i % 2 ? '#F58CAB' : '#D96A8C'); });
    c.strokeStyle = '#D96A8C'; c.lineWidth = 1.5; c.beginPath(); c.arc(-a - 2, y - 2, 2.4, -.6, PI * 1.5); c.stroke();
    ovalo(c, 0, y, a, b, '#F58CAB'); ovalo(c, -a * .1, y + b * .42, a * .72, b * .46, 'rgba(180,50,90,.16)');
    caja(c, -4, y - b + .5, 8, 1.7, .8, '#8C2F4E');
    forma(c, [a * .42, y - b * .72, a * .5, y - b * 1.28, a * .82, y - b * .62], '#D96A8C');
    ovalo(c, a * .98, y + 1, 3, 4.2, '#FFB3C8'); bola(c, a * .98 + .3, y - .4, .75, '#8C2F4E'); bola(c, a * .98 + .3, y + 2.2, .75, '#8C2F4E');
    if (mira) linea(c, [a * .6 - 1.4, y - b * .28, a * .6, y - b * .28 - 1.1, a * .6 + 1.4, y - b * .28], '#4A1428', .9); else { bola(c, a * .6, y - b * .28, 1.35, '#4A1428'); bola(c, a * .6 + .4, y - b * .28 - .5, .45, '#fff'); }
    for (var i = 0; i < 5; i++) bola(c, -a * .3 + Math.cos(i * DPI / 5) * 2.3, y - 1 + Math.sin(i * DPI / 5) * 2.3, 1.35, '#fff'); bola(c, -a * .3, y - 1, 1.2, '#FFCB3D');
  }

  /* ---------- NAVIDAD + PRIMA DE DICIEMBRE: la misma cuadra; al llegar cada entrega, el marranito paga la cuota con una moneda ---------- */
  function navidadPrima(W) {
    var x = W < 300 ? W - 29 : 0;
    return navidad(W, function (c, q, para, frente, t) {
      if (!frente) novena(c, t, W * (W < 300 ? .06 : .09));
      var px = x || para + 112, caja0 = para + 43, pag = seg(q, 3.7, .75), i;   // caja0: la mano del conductor
      if (!frente) {
        // le cae la prima (tres monedas), brinca cuando llega la caja y se aparta de un salto cuando arranca el motocarro
        var g = 1, ap = 0;
        for (i = 0; i < 3; i++) {
          var d = q - 7.9 - i * .45; if (d > 0 && d < .5) moneda(c, px + (i - 1) * 2 * (1 - d * 2), mezcla(-84, -27, d * d * 4), 4.2, d * 9 + i);
          ap += golpe(d - .5, .1); if (d > .5) g += .035;
        }
        if (q >= 0 && q < 3.9) g = 1.105 - .105 * seg(q, 3.6, .3);
        var salta = 9 * Math.sin(PI * seg(q, 3.55, .45)) + 7 * Math.sin(PI * seg(q, 5.1, .4)); ap += golpe(q - 4, .12) + golpe(q - 5.5, .1);
        en(c, px, -salta, 0, -(1 + ap * .7), 1 - ap, function () { marranito(c, g, q > 3.6 && q < 6.8); });
        return;
      }
      if (pag > 0 && pag < 1) moneda(c, mezcla(px, caja0, pag), mezcla(-28, -38, pag) - 27 * 4 * pag * (1 - pag), 4.6, pag * 12);
      if (pag === 1 && q < 5) for (i = 0; i < 6; i++) { var e = seg(q, 4.45, .5), a = i * DPI / 6; c.globalAlpha = 1 - e; linea(c, [caja0 + Math.cos(a) * (3 + 7 * e), -38 + Math.sin(a) * (3 + 7 * e), caja0 + Math.cos(a) * (5 + 9 * e), -38 + Math.sin(a) * (5 + 9 * e)], '#FFE27A', 1); c.globalAlpha = 1; }
    });
  }

  /* ---------- PRIMA: llueven monedas a la alcancía; se llena, brinca y a los electrodomésticos les cambia la cara ---------- */
  function prima(W) {
    var cx = W / 2, CICLO = 9, N = 11, ancho = W > 300, lados = ancho ? [-150, -100, -58, 58, 100, 150] : [-74, -43, 45, 75], pilas = [];
    lados.forEach(function (d, i) { if (cx + d > 14 && cx + d < W - 14) pilas.push({ x: cx + d, tipo: (ancho ? ['m', 'l', 'm', 'm', 'n', 'm'] : ['l', 'm', 'm', 'n'])[i], n: 3 + (i * 2) % 4 }); });
    return function (c, t, toques) {
      var q = t % CICLO, dentro = 0, ap = 0, i; banderines(c, W, W > 330 ? -90 : -97, t, TRICOLOR);
      for (i = 0; i < N; i++) { var d = q - .3 - i * .42; if (d > .55) { dentro++; ap += golpe(d - .55, .085); } }
      var sube = seg(q, 5.7, .95), alto = 26 * 4 * sube * (1 - sube), cae = q - 6.65, g = 1 + dentro * .03 - .33 * seg(q, 5.75, .5), carga = Math.sin(PI * seg(q, 5.35, .4)) * .16; ap += carga + golpe(cae, .22); var gr = ancho ? 1.55 : 1.4;
      pilas.forEach(function (p, i) {
        var s = golpe(cae - .04 - Math.abs(p.x - cx) / 900, .1), br = 7 * Math.sin(PI * seg(cae, .05 + Math.abs(p.x - cx) / 900, .34));
        if (p.tipo === 'm') {
          var n = Math.min(p.n + 2, Math.round(1 + (t > CICLO ? p.n + 2 : (p.n + 1) * seg(q, .5 + i * .3, 4))));
          for (var k = 0; k < n; k++) { var y = -2.4 - k * 4.1 - br * (k + 1) / n * 1.4, xx = p.x + Math.sin(k * 2.1 + i) * 1.3; caja(c, xx - 8, y - 1.6, 16, 4, 2, '#C98A12'); ovalo(c, xx, y - 1.6, 8, 2.3, '#FFCB3D'); ovalo(c, xx, y - 1.6, 5.4, 1.4, '#F0B024'); }
        } else en(c, p.x, -br, golpe(cae - .1, .06), 1.12 * (1 + s * .6), 1.12 * (1 - s), function () { if (p.tipo === 'l') lavadora(c, t * 2.4); else nevera(c); en(c, 0, 0, 0, 1, 1, function () { lazo(c, 0, p.tipo === 'l' ? -25.5 : -40.5, .8, '#43F08A', '#16A657'); }); });
      });
      en(c, cx, -alto, .1 * Math.sin(PI * 2 * sube), gr * (1 + ap * .7), gr * (1 - ap), function () { marranito(c, g, q > 5.3 && q < 7.6); });
      // el vueltiao del marranito sale volando con el brinco y le cae otra vez en la cabeza
      var vu = seg(q, 5.75, 1.25); vueltiao(c, cx + 13 * gr * g * .62, -alto * .4 - (26.5 * g - 1) * gr * (1 - ap) - 30 * 4 * vu * (1 - vu), 1.02, .24 + vu * DPI);
      for (i = 0; i < N; i++) {   // cada moneda entra por la ranura
        d = q - .3 - i * .42; if (d > 0 && d < .55) { var p = d / .55; moneda(c, cx + (azar(i + 1) - .5) * 60 * (1 - p), mezcla(-112, -40, p * p), 5.2, d * 11 + i); }
      }
      if (q > 5.95 && q < 7.9) for (i = 0; i < 15; i++) {   // fuente: salen al saltar y rebotan en el piso
        var e = q - 5.95 - azar(i) * .12, vx = (azar(i + 20) - .5) * (ancho ? 190 : 130), vy = 105 + azar(i + 40) * 60, yy = -44 - vy * e + 190 * e * e; if (e < 0) continue;
        if (yy > -5) { var tp = (vy + Math.sqrt(vy * vy + 4 * 190 * 39)) / 380, e2 = e - tp, v2 = vy * .34; yy = -5 - Math.max(0, v2 * e2 - 190 * e2 * e2); }
        c.globalAlpha = 1 - seg(q, 7.3, .6); moneda(c, cx + vx * e * .8, yy, 4.4, e * 10 + i); c.globalAlpha = 1;
      }
      toques.forEach(function (k) { var e = t - k.t; for (var i = 0; i < 6; i++) { c.globalAlpha = lim(1.6 - e); moneda(c, k.x + (i - 2.5) * 13 * e, Math.min(-5, k.y - (50 + azar(i) * 30) * e + 150 * e * e), 4, e * 10 + i); } c.globalAlpha = 1; });
    };
  }

  /* ---------- BLACK DAYS: avisos de neón. Como en los letreros de verdad, el movimiento es prender un tubo y apagar el otro ---------- */
  function black(W) {
    function tubo(c, pts, rgb, on, w) {   // apagado se ve el vidrio gris; prendido, halo ancho + color + alma blanca
      var pasa = function (col, g) { c.strokeStyle = col; c.lineWidth = g; c.beginPath(); pts.forEach(function (p) { if (p.length === 3) { c.moveTo(p[0] + p[2], p[1]); c.arc(p[0], p[1], p[2], 0, DPI); } else { c.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); } }); c.stroke(); };
      w = w || 1.7; if (on < .95) pasa('rgba(140,146,190,.28)', w * .8); if (on < .04) return;
      pasa('rgba(' + rgb + ',' + .1 * on + ')', w * 6.5); pasa('rgba(' + rgb + ',' + .22 * on + ')', w * 3.4); pasa('rgba(' + rgb + ',' + on + ')', w); pasa('rgba(255,255,255,' + .75 * on + ')', w * .36);
    }
    var AM = '255,210,31', CY = '70,220,255', RO = '255,70,110', VE = '90,255,160', LI = '190,130,255';
    var AVISOS = [
      { w: 50, d: function (c, t, on) { var ab = Math.floor(t / 1.1) % 3 === 2; // nevera que abre la puerta
        tubo(c, [[-13, -4, -13, -62, 13, -62, 13, -4, -13, -4]], CY, on); tubo(c, [[-13, -42, 13, -42], [-9, -55, -9, -48], [-9, -37, -9, -25]], CY, on * (ab ? 0 : 1)); tubo(c, [[13, -42, 22, -38, 22, -1, 13, -4], [-13, -29, 13, -29], [-13, -17, 13, -17]], AM, on * (ab ? 1 : 0)); } },
      { w: 46, d: function (c, t, on) { var k = Math.floor(t * 5) % 3; // lavadora: el agua gira
        tubo(c, [[-18, -4, -18, -46, 18, -46, 18, -4, -18, -4], [-18, -37, 18, -37]], RO, on); tubo(c, [[0, -20.5, 12]], AM, on); for (var i = 0; i < 3; i++) { var a = i * DPI / 3 + .4, o = []; for (var j = 0; j <= 6; j++) { var b = a + j * .24, r = 7.5 - j * .5; o.push(Math.cos(b) * r, -20.5 + Math.sin(b) * r); } tubo(c, [o], CY, on * (i === k ? 1 : .12), 1.5); } } },
      { w: 58, d: function (c, t, on) { var k = Math.floor(t * 2.4) % 4; // televisor con parlantes que suenan
        tubo(c, [[-25, -10, -25, -46, 25, -46, 25, -10, -25, -10], [-10, -10, -14, -3], [10, -10, 14, -3]], LI, on); tubo(c, [[-6, -36, -6, -20, 8, -28, -6, -36]], AM, on * (k % 2 ? .25 : 1)); tubo(c, [[-15, -33, -15, -23], [16, -33, 16, -23]], VE, on * (k > 0 ? 1 : .1), 1.4); tubo(c, [[-19.5, -36, -19.5, -20], [20.5, -36, 20.5, -20]], VE, on * (k > 1 ? 1 : .1), 1.4); } },
      { w: 42, d: function (c, t, on) { var k = Math.floor(t * 9) % 3; // ventilador: tres juegos de aspas
        tubo(c, [[0, -44, 17]], VE, on); tubo(c, [[0, -27, 0, -4], [-10, -3, 10, -3]], VE, on); for (var i = 0; i < 3; i++) { var p = []; for (var j = 0; j < 3; j++) { var a = j * DPI / 3 + i * DPI / 9; p.push([0, -44, Math.cos(a - .28) * 13, -44 + Math.sin(a - .28) * 13, Math.cos(a + .28) * 13, -44 + Math.sin(a + .28) * 13, 0, -44]); } if (i === k) tubo(c, p, CY, on, 1.3); } } },
      { w: 46, d: function (c, t, on) { var k = Math.floor(t * 6) % 2; // estufa: la llama baila
        tubo(c, [[-17, -4, -17, -36, 17, -36, 17, -4, -17, -4], [-11, -8, -11, -23, 11, -23, 11, -8, -11, -8]], AM, on); tubo(c, [[-11, -30, 1.6], [0, -30, 1.6], [11, -30, 1.6]], RO, on, 1.3); [-10, 0, 10].forEach(function (x, i) { var a = (k + i) % 2 ? 1.2 : -1.2; tubo(c, [[x - 2, -39.5, x - 3.6, -42.5, x - 2.4 + a * .4, -45.5, x + a, -50 - (i === 1 ? 3 : 0), x + 2.4 + a * .4, -45, x + 3.6, -42.5, x + 2, -39.5]], RO, on, 1.4); }); } }
    ];
    AVISOS.push({ w: 97, d: function (c, t, on) { pico(c, t, on, tubo); } });
    var hay = [], total = 0, i = 0, orden = [5, 0, 1, 2, 4, 3], alto = W < 330 ? 1.06 : 1.18;
    orden.forEach(function (k) { if (total + AVISOS[k].w * alto <= W) { hay.push(AVISOS[k]); total += AVISOS[k].w * alto; } });
    hay.splice(Math.floor(hay.length / 2), 0, hay.shift());   // el picó va en la mitad
    var esp = (W - total) / (hay.length + 1), x = esp; var pos = hay.map(function (a) { var p = x + a.w * alto / 2; x += a.w * alto + esp; return p; });
    return function (c, t, toques) {
      hay.forEach(function (a, i) {
        // encendido con parpadeo, uno tras otro; después, cada tanto a uno le falla el tubo
        var e = t - .35 - i * .42, on = e < 0 ? 0 : e > .7 ? 1 : (azar(Math.floor(e * 22) + i * 7) > .55 - e * .5 ? .25 + e : .04), f = (t * .37 + i * .618) % 5.2; if (e > 3 && f < .16) on = azar(Math.floor(t * 26) + i) > .5 ? .3 : 1;
        toques.forEach(function (k) { if (Math.abs(k.x - pos[i]) < a.w / 2 + 6) { var d = t - k.t; if (d < .8) on = azar(Math.floor(d * 20) + k.n) > .45 ? 1 : .05; } });
        en(c, pos[i], 0, 0, alto, alto, function () { a.d(c, t + i * .37, on); });
        c.fillStyle = 'rgba(255,255,255,' + .07 * on + ')'; c.beginPath(); c.ellipse(pos[i], -.6, a.w * .55, 1.6, 0, 0, DPI); c.fill();
      });
    };
  }

  /* ---------- DÍA DE LA MADRE: las ollas se destapan y de ellas crecen cayenas; llegan las mariposas amarillas ---------- */
  function madre(W, xs) {   // xs: dónde van las ollas (la serenata les deja sitio a la casa y a los músicos)
    var n = xs ? xs.length : Math.max(3, Math.round(W / 74)), ollas = [], COL = [['#D9DEE6', '#AEB7C4'], ['#F2B134', '#C98610'], ['#4FB6A8', '#2E8579'], ['#EC6A5E', '#B8433A']];
    for (var i = 0; i < n; i++) { var x = xs ? xs[i] : (i + .5) * W / n, tallos = []; for (var j = 0; j < 4; j++) tallos.push({ d: (j - 1.5) * 9.5 + (azar(i * 9 + j) - .5) * 4, h: 27 + azar(i * 5 + j * 3 + 1) * (j === 1 || j === 2 ? 34 : 17), r: 7 + azar(i + j * 7) * 3.2, tipo: (i + j) % 3 === 2 ? 'm' : 'c', a: 1 + i * .32 + j * .22 }); ollas.push({ x: x, w: 15 + (i % 2) * 2.5, h: 15 + azar(i + 4) * 5, c: COL[i % 4], t: tallos, a: .25 + i * .3 }); }
    var vuelan = []; for (i = 0; i < Math.max(4, Math.round(W / 62)); i++) vuelan.push({ i: i, flor: ollas[(i * 2 + 1) % n], v: .5 + azar(i + 2) * .35, a: azar(i + 6) * 6 });
    return function (c, t, toques) {
      var viento = function (x) { return Math.sin(t * .95 - x * .018) * .075 + Math.sin(t * 2.1 - x * .03) * .025; }, puntas = [];
      ollas.forEach(function (o, oi) {
        o.t.forEach(function (f, fi) {
          var p = sale(seg(t, f.a, 1.7)); if (!p) return; var g = viento(o.x + f.d) * (f.h / 40) + golpe(t - f.a - 1.3, .08), al = f.h * p, bx = o.x + f.d * .55, tx = o.x + f.d * (0.55 + .75 * p) + g * al, ty = -o.h - al;
          c.strokeStyle = '#3E9B57'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(bx, -o.h + 2); c.quadraticCurveTo(bx, -o.h - al * .55, tx, ty); c.stroke();
          [.35, .62].forEach(function (k, l) { var hp = sale(seg(p, k, .3)); if (hp) en(c, mezcla(bx, tx, k * k), -o.h - al * k, (l ? -1 : 1) * .75 + g, hp * (l ? -1 : 1), hp, function () { c.fillStyle = l ? '#57B86C' : '#3E9B57'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4, -6, 11, -3); c.quadraticCurveTo(6, 3, 0, 0); c.fill(); }); });
          var ab = resorte(seg(t, f.a + 1, 1.1)); if (ab > .02) { if (f.tipo === 'c') cayena(c, tx, ty, f.r, g * 2 + (f.d > 0 ? .3 : -.3), ab); else en(c, tx, ty, g * 2 + t * .04, ab, ab, function () { for (var k = 0; k < 9; k++) en(c, 0, 0, k * DPI / 9, 1, 1, function () { ovalo(c, 0, -f.r * .62, f.r * .2, f.r * .42, '#FFF6FA'); }); bola(c, 0, 0, f.r * .3, '#FFC21F'); }); }
          if (fi === 1) puntas[oi] = [tx, ty - f.r * .5];
        });
        var w = o.w, h = o.h; caja(c, o.x - w, -h, w * 2, h, [2, 2, 6, 6], o.c[0]); caja(c, o.x + w * .45, -h, w * .55, h, [0, 2, 6, 0], o.c[1]); caja(c, o.x - w - 1.5, -h - 1.4, w * 2 + 3, 2.8, 1.4, o.c[1]); caja(c, o.x - w - 5, -h * .72, 5.5, 3, 1.5, '#3B0F2C'); caja(c, o.x + w - .5, -h * .72, 5.5, 3, 1.5, '#3B0F2C'); caja(c, o.x - w * .7, -h * .72, 2.4, h * .45, 1.2, 'rgba(255,255,255,.5)');
        // la tapa tiembla, salta y queda recostada al lado de la olla
        var s = seg(t, o.a + .4, .6), tie = t < o.a + .4 ? Math.sin(t * 40) * .05 * seg(t, o.a - .2, .5) : 0, dt = t - o.a - 1;
        en(c, mezcla(o.x, o.x + w + 6, s), mezcla(-h - 2, -10.5, s * s) - 34 * 4 * s * (1 - s), tie + mezcla(0, DPI + 1.2, s) + golpe(dt, .12), 1, 1, function () { c.fillStyle = o.c[0]; c.beginPath(); c.moveTo(-w * .62, 1); c.quadraticCurveTo(0, -6, w * .62, 1); c.fill(); caja(c, -w * .66, .2, w * 1.32, 1.6, .8, o.c[1]); bola(c, 0, -3.7, 1.6, '#3B0F2C'); });
      });
      vuelan.forEach(function (m) {
        var e = t - 2.4 - m.i * .35; if (e < 0) return; var lado = m.i % 2 ? 1 : -1, ent = 1 - sale(lim(e / 2.6)), k = (e * m.v * .16 + m.a / 6) % 1, posa = k > .66, o = ollas.indexOf(m.flor), P = puntas[o] || [m.flor.x, -50];
        var vx = m.flor.x + Math.sin(e * m.v * 1.3 + m.a) * 38 + Math.sin(e * 2.3 + m.a) * 6 + lado * ent * W * .7, vy = -62 - Math.sin(e * m.v * 1.9 + m.a) * 17 + Math.sin(e * 5 + m.a) * 2.4, q = posa ? Math.min(vaiven(seg(k, .66, .08)), 1 - vaiven(seg(k, .92, .08))) : 0;
        q *= ent < .02 ? 1 : 0; toques.forEach(function (z) { var d = t - z.t; q *= lim(d / 1.5); vy -= 24 * Math.sin(PI * lim(d / 1.6)); });
        vx = mezcla(vx, P[0] + (m.i % 3 - 1) * 3, q); vy = mezcla(vy, P[1] - 1, q); vy = Math.max(vy, -88);
        mariposa(c, vx, vy, 1.12, .35 * Math.cos(e * 1.7 + m.a) * (1 - q), q > .95 ? .55 + .4 * Math.sin(t * 2.2 + m.i) : .25 + .75 * Math.abs(Math.sin(t * 11 + m.i)));
      });
    };
  }

  /* ---------- DÍA DEL PADRE: papá en la mecedora, el ventilador y el partido. Gol: brazos arriba y el sombrero vuela ---------- */
  function padre(W) {
    var CICLO = 9, GOL = 5.2, piel = '#A86B45';
    function cancha(q) { return function (c) {
      caja(c, -15.6, -23.6, 31.2, 18.2, 0, '#2FA35A'); for (var i = 0; i < 4; i++) caja(c, -15.6 + i * 8, -23.6, 4, 18.2, 0, '#289150'); linea(c, [-15.6, -9, 15.6, -9], 'rgba(255,255,255,.4)', .5);
      linea(c, [10.5, -9, 10.5, -18, 15.6, -18], '#fff', .9); for (i = 0; i < 3; i++) linea(c, [12 + i * 1.6, -9, 12 + i * 1.6, -18], 'rgba(255,255,255,.45)', .3);
      var tiro = seg(q, GOL - .55, .55), jx = mezcla(-12, -1, seg(q, 0, GOL - .55)), pie = Math.sin(q * 13) * 2.2 * (tiro ? .2 : 1);
      linea(c, [jx, -11.5, jx - pie, -8.6], '#fff', 1); linea(c, [jx, -11.5, jx + pie, -8.6], '#fff', 1); linea(c, [jx, -14.6, jx, -11.6], '#FFD21F', 2.6); bola(c, jx, -16.8, 1.3, '#7A4A2C');
      bola(c, tiro ? mezcla(jx + 2.4, 13, tiro) : jx + 2.6 + Math.abs(Math.sin(q * 6.5)) * 1.4, tiro ? -9.4 - 6 * Math.sin(PI * .6 * tiro) : -9.4, 1.05, '#fff');
      if (q > GOL && q < GOL + 2.4) { var k = resorte(seg(q, GOL + .1, .6)); caja(c, -15.6, -23.6, 31.2, 18.2, 0, Math.floor(q * 5) % 2 ? '#E4131F' : '#C90F1A'); en(c, 0, -14.5, 0, k, k, function () { c.fillStyle = '#fff'; c.font = '800 11px "Bricolage Grotesque",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('¡GOL!', 0, .5); }); }
    }; }
    function parlante(c, b) { caja(c, -11, -44, 22, 44, 2.5, '#101A2B'); [[-13, 7.6], [-31, 7.6]].forEach(function (p) { bola(c, 0, p[0], p[1], '#2B3B55'); bola(c, 0, p[0], (p[1] - 1.7) * (1 + b * .1), '#0A111D'); bola(c, 0, p[0], 2.6 * (1 + b * .3), '#7CC4FF'); }); }
    var amplio = W > 330, cx = W * .41, s = amplio ? 1.12 : 1.15, tx = cx + (amplio ? 104 : 80);
    return function (c, t, toques) {
      var q = t % CICLO, dg = q - GOL; toques.forEach(function (k) { if (t - k.t < 2.2 && (dg < 0 || dg > 2.2)) dg = t - k.t; });
      var gol = dg > 0 && dg < 2.4, alza = gol ? Math.min(resorte(seg(dg, 0, .4)), 1 - vaiven(seg(dg, 1.8, .5))) : 0, llega = sale(seg(t, 0, .9)), mece = (.07 + .05 * alza) * Math.sin(t * (gol ? 3.4 : 1.9)), ritmo = Math.pow(Math.max(0, Math.sin(t * 7.4)), 3);
      if (amplio) { en(c, 24, 0, 0, 1.15, 1.15, function () { parlante(c, ritmo); }); en(c, W - 26, 0, 0, 1.15, 1.15 * (1 + ritmo * .012), function () { nevera(c); }); if (W > 390) en(c, W - 58, 0, 0, 1.1, 1.1, function () { lavadora(c, t * 2); }); }
      en(c, cx - (amplio ? 62 : 54), 0, 0, s, s, function () { ventilador(c, t * 15, .72 + .28 * Math.sin(t * .8)); });
      // mesita y televisor (temblor en el gol)
      en(c, tx, 0, 0, s, s, function () { caja(c, -20, -15, 40, 3, 1, '#7A4A2C'); caja(c, -17, -13, 3, 13, 0, '#5E371F'); caja(c, 14, -13, 3, 13, 0, '#5E371F'); halo(c, 0, -30, 34, '124,196,255', .35); en(c, 0, -15, golpe(dg, .05), 1.08, 1.08, function () { tele(c, cancha(q)); }); });
      // el pelao ve el partido sentado en el piso y en el gol salta con la camiseta puesta
      en(c, cx + (amplio ? 50 : 38), -(gol ? Math.abs(Math.sin(dg * 7)) * 9 * (1 - seg(dg, 1.9, .4)) : 0) + (gol ? 0 : 5.6), 0, .8, .8, function () { persona(c, { pant: '#2B6BE0', camisa: '#FFD21F', piel: PIELES[1], sinSombrero: true, sentado: !gol, paso: .5, m1: gol ? [7, -13] : [6, 7], m2: gol ? [-7, -13] : [4, 8] }); });
      // la mecedora rueda sobre su arco: gira alrededor de un punto alto
      en(c, cx, 0, 0, s, s, function () { en(c, mece * 34, -46, mece, 1, 1, function () { c.translate(0, 46);
        c.strokeStyle = '#C98B4B'; c.lineWidth = 2; c.beginPath(); c.arc(0, -47, 46, PI * .5 - .5, PI * .5 + .52); c.stroke();
        linea(c, [-12, -3, -11, -19], '#C98B4B', 1.8); linea(c, [11, -3, 11, -26], '#C98B4B', 1.8); linea(c, [-11, -18, 12, -18], '#E0A766', 2.6); linea(c, [-11, -18, -19, -50], '#C98B4B', 2.2); linea(c, [-7.5, -18, -15, -49], '#E0A766', 1); linea(c, [-13, -27, 12, -27], '#C98B4B', 1.8);
        // papá
        linea(c, [-6, -21, 9, -22, 13, -6], '#2B3F73', 5); caja(c, 10.5, -5.5, 9, 3.2, 1.5, '#F3E3BE');
        linea(c, [-7, -22, -10, -37], '#FFD21F', 10.5); linea(c, [-12.6, -31, -3, -30], '#1B4FA0', 1.6);
        linea(c, [-9.6, -42, -9, -45], piel, 4); bola(c, -7.6, -49, 5.6, piel); c.fillStyle = '#4A4A50'; c.beginPath(); c.arc(-7.6, -49.4, 5.9, PI * .72, PI * 1.72); c.quadraticCurveTo(-8, -51, -11.5, -45); c.fill(); bola(c, -12.6, -48.6, 1.4, '#8E5736'); bola(c, -4.4, -50.2, .8, '#1D1712'); linea(c, [-5.6, -46.6, -2.4, -46.4], '#2A1A10', 1.7); if (alza > .3) ovalo(c, -3.6, -44.9, 1.3, 1, '#5A1A1A');
        var hx = mezcla(8, 3, alza), hy = mezcla(-28.5, -64, alza), ex = mezcla(-1, 1.5, alza), ey = mezcla(-28, -47, alza); linea(c, [-8, -36, ex, ey, hx, hy], piel, 3.1); linea(c, [-8, -36, mezcla(-8, ex, .55), mezcla(-36, ey, .55)], '#FFD21F', 4.6);
        if (alza > .05) linea(c, [-11, -37, mezcla(-12, -17, alza), mezcla(-32, -50, alza), mezcla(-10, -15, alza), mezcla(-28, -65, alza)], piel, 3.1);
        // el sombrero entra volando la primera vez; en el gol sale disparado y vuelve a caer en la cabeza
        var v = gol ? seg(dg, .05, 1.35) : 0, ini = 1 - llega; vueltiao(c, -7.4 - ini * 90, -53 - 19 * 4 * v * (1 - v) - ini * 30, .92, -.06 + v * DPI - ini * 7);
      }); });
      if (gol) for (var i = 0; i < 16; i++) { var e = dg - .05, vx = (azar(i) - .5) * 150, y = -46 - (55 + azar(i + 9) * 45) * e + 62 * e * e; if (y < -1) { c.globalAlpha = lim(2.4 - e); en(c, tx + vx * e * .8, y, e * 5 + i, 1, Math.cos(e * 9 + i), function () { caja(c, -1.8, -1.1, 3.6, 2.2, .3, ['#FFD21F', '#2B6BE0', '#E4131F'][i % 3]); }); c.globalAlpha = 1; } }
    };
  }

  /* ---------- AMOR Y AMISTAD: dos amigos secretos escondidos en sus cajas se mandan regalos en globos ---------- */
  function amistad(W) {
    var CICLO = 7, s = W > 330 ? 1.12 : 1.05, A = Math.max(44, W * .17), B = W - A, COL = [['#FF5C9A', '#D93877', '#FFD21F', '#E0A800'], ['#36C6C0', '#1E9691', '#FF7A59', '#D9502F']], REG = [function (c) { ventilador(c, 0, 1); }, function (c) { lavadora(c, .3); }, function (c) { tele(c); }, function (c) { nevera(c); }];
    function cajaR(c, k, abre, mirar, par) {
      if (abre > .02) {   // ojos del amigo secreto en lo oscuro, bajo la tapa
        caja(c, -17, -28 - 9 * abre, 34, 12, 1, '#1F0B45'); [-5, 5].forEach(function (x) { ovalo(c, x, -29.5 - 3.4 * abre + (1 - abre) * 5, 3.4, 3.7 * (par ? .12 : 1), '#fff'); if (!par) bola(c, x + mirar * 1.5, -29.5 - 3.4 * abre + (1 - abre) * 5, 1.7, '#1F0B45'); });
      }
      caja(c, -18, -27, 36, 27, 1.5, k[0]); caja(c, 8, -27, 10, 27, 1.5, k[1]); caja(c, -3, -27, 6, 27, 0, k[2]);
      caja(c, -15, -18, 30, 9, 1, '#FFF6E4'); c.fillStyle = '#3A1470'; c.font = '800 3.9px "Bricolage Grotesque",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Amigo secreto', 0, -13.3);
    }
    function tapa(c, k) { caja(c, -20, -7, 40, 7.5, 1.5, k[0]); caja(c, 10, -7, 10, 7.5, 1.5, k[1]); caja(c, -3, -7, 6, 7.5, 0, k[2]); lazo(c, 0, -7.5, 1.15, k[2], k[3]); }
    return function (c, t, toques) {
      var vuelta = Math.floor(t / CICLO), q = t - vuelta * CICLO, ida = vuelta % 2 === 0, X0 = ida ? A : B, X1 = ida ? B : A, reg = REG[vuelta % 4];
      var par = (t % 3.1) < .13, vuelo = seg(q, 1.1, 4), v = vaiven(vuelo), x = mezcla(X0, X1, v), sube = Math.min(sale(seg(q, 1.1, 1.3)), 1 - vaiven(seg(q, 4.1, 1.05))), y = -8 - 23 * sube + Math.sin(t * 2.2) * 1.8 * sube, inclina = Math.sin(PI * lim(vuelo)) * (ida ? -.16 : .16) + Math.sin(t * 1.7) * .05;
      var hay = q > 1.1 && q < 5.15;
      function regalo() {
        en(c, x, y, 0, s, s, function () {
          var gl = [[-11, -45, '#FF4F7B', 7.6], [11, -47, '#FFD21F', 7.2], [0, -55, '#FF8AC4', 8.4]], esc = .3 + .7 * resorte(seg(q, 1.1, .9)), k = .52;
          gl.forEach(function (g, i) { var gx = g[0] * esc + inclina * -60 + Math.sin(t * 2 + i * 2) * 1.6, gy = g[1] * esc * .84; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = .7; c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(gx * .2, gy * .6, gx, gy + g[3]); c.stroke(); });
          en(c, 0, -14, -inclina * .8, k, k, function () { c.translate(0, 38 - 16); reg(c); });
          gl.forEach(function (g, i) { var gx = g[0] * esc + inclina * -60 + Math.sin(t * 2 + i * 2) * 1.6, gy = g[1] * esc * .84; corazon(c, gx, gy, g[3] * esc, g[2]); ovalo(c, gx - g[3] * .5 * esc, gy - g[3] * .45 * esc, 1.5 * esc, 2.2 * esc, 'rgba(255,255,255,.6)', .6); });
        });
      }
      if (hay) regalo();
      [[A, COL[0], ida], [B, COL[1], !ida]].forEach(function (b, i) {
        var manda = b[2], ab = manda ? Math.min(resorte(seg(q, .55, .5)), 1 - vaiven(seg(q, 2.6, .4))) : Math.min(resorte(seg(q, 3.3, .5)), 1 - vaiven(seg(q, 5.2, .3))), asoma = manda ? .42 * vaiven(seg(q, 3.2, .4)) * (1 - seg(q, 6.4, .3)) : .42 * (1 - vaiven(seg(q, 5.3, .3))) * vaiven(seg(q, .8, .4)), ansia = manda ? Math.sin(t * 34) * .035 * seg(q, 0, .5) * (q < .55 ? 1 : 0) : 0, feliz = manda ? 0 : golpe(q - 5.45, .16) , brinco = manda ? 0 : 8 * Math.sin(PI * seg(q, 5.75, .4)); feliz += manda ? 0 : golpe(q - 6.15, .13);
        toques.forEach(function (k) { if (Math.abs(k.x - b[0]) < 32) { asoma = Math.max(asoma, .55 * (1 - seg(t - k.t, 1, .4))); brinco += 7 * Math.sin(PI * seg(t - k.t, 0, .35)); } });
        en(c, b[0], -brinco, ansia, s * (1 + feliz * .6), s * (1 - feliz), function () {
          var a = Math.max(ab > .05 ? ab : 0, asoma), l = i ? 1 : -1; cajaR(c, b[1], Math.min(1, a), i ? -1 : 1, par);
          en(c, l * 22 * ab, -26 - 9 * Math.min(1, asoma) * (1 - ab) - 12 * ab, l * 1.15 * ab, 1, 1, function () { tapa(c, b[1]); });
        });
        if (!manda && q > 5.3 && q < 7) for (var h = 0; h < 7; h++) { var e = q - 5.35 - h * .06; if (e > 0) { c.globalAlpha = lim(1.5 - e); if (h % 2) dulce(c, b[0] + (h - 3) * 10 * sale(lim(e)), -44 - 46 * e + 34 * e * e, .95, e * 5 + h, ['#FF4F7B', '#36C6C0', '#FF8A3D'][(h - 1) / 2]); else corazon(c, b[0] + (h - 3) * 8 * sale(lim(e)), -46 - 34 * sale(lim(e / 1.3)) - (h % 3) * 5, 2.6 + (h % 2), h % 2 ? '#FFD21F' : '#FF8AC4'); c.globalAlpha = 1; } }
      });
      toques.forEach(function (k) { var e = t - k.t; for (var i = 0; i < 6; i++) { c.globalAlpha = lim(1.2 - e); corazon(c, k.x + Math.cos(i) * 22 * sale(lim(e)), k.y - 26 * e + Math.sin(i * 2) * 12 * e, 3, i % 2 ? '#FFD21F' : '#FF8AC4'); } c.globalAlpha = 1; });
    };
  }

  /* ---------- FIESTAS DEL 20 DE ENERO (Sincelejo): la corraleja. El toro embiste la manta, se lleva el paraguas en los cachos y al final entra el fandango con velas.
     Al toro nadie lo hiere: solo corre. La banda toca desde el palco. ---------- */
  var CAMISAS = ['#F4F5FA', '#FFD21F', '#E4131F', '#2B6BE0', '#1FA57A', '#FF8A3D', '#FF8AC4'], PIELES = ['#A86B45', '#8A5232', '#C48A5E', '#6E4028'];
  function toro(c, paso, corre, cabeza, escarba) {   // mira a la derecha; paso = fase del galope
    var N = '#1B1412', O = '#0D0908', i;
    function pata(x, y, f, col, del) {
      var a = corre ? Math.sin(paso + f) * .85 * corre : 0, k = corre ? Math.max(0, Math.cos(paso + f)) * 1.1 * corre : 0; if (escarba && del) { a = -.35 - .5 * Math.sin(escarba); k = -.5 + .5 * Math.cos(escarba); }
      en(c, x, y, a, 1, 1, function () { linea(c, [0, -3, 0, 6], col, 4.6); en(c, 0, 6, k, 1, 1, function () { linea(c, [0, 0, 0, 6], col, 2.8); caja(c, -1.6, 5.4, 3.6, 2, .6, '#4A3A30'); }); });
    }
    var brinca = corre ? Math.sin(paso * 1 + .8) * 1.8 * corre : 0;
    en(c, 0, brinca - (corre ? 1 : 0), corre ? Math.sin(paso) * .05 * corre : 0, 1, 1, function () {
      pata(-14, -13.5, 2.6, O); pata(13, -13.5, .5, O, true);
      // cola
      c.strokeStyle = N; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-21, -23); var co = Math.sin(paso * .9) * 4; c.quadraticCurveTo(-29 - corre * 4, -24 - corre * 5 + co, -31 - corre * 5, -13 - corre * 10 + co); c.stroke(); ovalo(c, -31 - corre * 5, -12 - corre * 10 + co, 1.7, 3, N, .5);
      // cuerpo con morrillo
      c.fillStyle = N; c.beginPath(); c.moveTo(-22, -21); c.bezierCurveTo(-21, -29, -10, -28, -1, -27); c.bezierCurveTo(4, -35, 13, -36, 18, -28); c.bezierCurveTo(22, -24, 22, -16, 18, -12); c.bezierCurveTo(12, -8.5, 4, -11.5, -2, -10.5); c.bezierCurveTo(-9, -11.5, -16, -10, -20, -12.5); c.bezierCurveTo(-23, -15, -23, -18, -22, -21); c.fill();
      c.strokeStyle = 'rgba(255,205,140,.5)'; c.lineWidth = .9; c.beginPath(); c.moveTo(-20, -25); c.bezierCurveTo(-16, -28, -8, -27.4, -1, -26.4); c.bezierCurveTo(4, -34, 12, -35, 17, -28); c.stroke();
      pata(-17, -13.5, 0, N); pata(16, -13.5, 3.5, N, true);
      en(c, 18, -23, cabeza, 1, 1, function () {
        c.strokeStyle = '#B9A98A'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, -5); c.quadraticCurveTo(12, -7, 12.5, -13.5); c.stroke();
        c.fillStyle = N; c.beginPath(); c.moveTo(-6, -6); c.quadraticCurveTo(2, -8, 7, -5); c.lineTo(14, 5.5); c.quadraticCurveTo(14, 9.5, 9.5, 9); c.quadraticCurveTo(3, 8, -4, 9); c.fill();
        ovalo(c, 12.2, 6.8, 2.2, 1.9, '#6B5145', .5); bola(c, 13, 6.3, .6, O); ovalo(c, 1, -4, 3.4, 1.5, '#33251F', .5);
        bola(c, 7.2, -1, 1.25, '#fff'); bola(c, 7.6, -.8, .7, '#1B1412'); linea(c, [5.4, -2.6, 8.6, -2], O, .9);
        c.strokeStyle = '#F6EBD0'; c.lineWidth = 2.3; c.beginPath(); c.moveTo(3.6, -6); c.quadraticCurveTo(8, -10, 7.4, -16.5); c.stroke(); bola(c, 7.4, -16.6, .7, '#3A2C24');
      });
    });
  }
  // Persona de cuerpo entero, mirando a la derecha: manos = [x, y] de cada mano desde el hombro
  function persona(c, o) {
    var pz = o.paso == null ? 0 : Math.sin(o.paso), piel = o.piel || PIELES[0], h = o.hinca || 0;
    en(c, 0, 0, h, 1, 1, function () {
      if (o.sentado) { linea(c, [0, -17, 5.5, -15.6, 5, -7.5], o.pant, 3.6); linea(c, [0, -17, 3, -14.6, 1.6, -6.8], o.pant, 3.6); caja(c, 3.6, -7.6, 4.6, 2, .8, '#3A2418'); caja(c, .2, -6.9, 4.6, 2, .8, '#3A2418'); }
      else { linea(c, [0, -17, -pz * 4 - 1, -9, -pz * 7 - 1.5, -.8 - Math.max(0, pz) * 4], o.pant, 3.6); linea(c, [0, -17, pz * 4 + 1.6, -9, pz * 7 + 2, -.8 - Math.max(0, -pz) * 4], o.pant, 3.6); }
      if (o.m2) { linea(c, [-.5, -28, o.m2[0] * .5 - 1, -28 + o.m2[1] * .5 + 1.5, o.m2[0], -28 + o.m2[1]], piel, 2.3); linea(c, [-.5, -28, o.m2[0] * .45 - 1, -28 + o.m2[1] * .45 + 1.4], o.camisa, 3.4); }
      linea(c, [0, -18.5, .4, -27], o.camisa, 7.4); if (o.panuelo) forma(c, [-2.6, -31, 3.4, -31, 1, -26.6], o.panuelo);
      linea(c, [.4, -31, .6, -33], piel, 2.8); bola(c, 1, -35.6, 3.9, piel); bola(c, 3.2, -35.9, .55, '#1D1712');
      if (!o.sinSombrero) vueltiao(c, .8, -37.9, .6, -.05); else { c.fillStyle = '#1D1712'; c.beginPath(); c.arc(.7, -36.4, 4.1, PI * .95, PI * 1.95); c.fill(); }
      if (o.m1) { linea(c, [.8, -28, o.m1[0] * .5 + .6, -28 + o.m1[1] * .5 + 1.6, o.m1[0], -28 + o.m1[1]], piel, 2.4); linea(c, [.8, -28, o.m1[0] * .45 + .6, -28 + o.m1[1] * .45 + 1.5], o.camisa, 3.6); }
    });
  }
  function velas(c, x, y, t, k) {   // mazo de velas del fandango
    halo(c, x, y - 9, 24, '255,190,80', .8 + .12 * Math.sin(t * 11 + k));
    [-2.4, -.8, .8, 2.4].forEach(function (d, i) { linea(c, [x + d * .45, y, x + d, y - 6.5 - (i % 2)], '#FFF6DC', 1.4); var f = Math.sin(t * 13 + i * 2 + k) * .5; ovalo(c, x + d + f * .4, y - 9.3 - (i % 2), 1, 2.1 + f * .4, '#FFB32E', f * .3); ovalo(c, x + d + f * .3, y - 8.9 - (i % 2), .5, 1.1, '#FFF6D0'); });
    caja(c, x - 1.9, y - 2.2, 3.8, 2.4, .8, '#E4131F');
  }
  function fandanguera(c, t, k, col, sinVelas) {   // la pollera se abre y ondea con la vuelta
    var v = Math.sin(t * 3.1 + k), ab = 15 + 3.5 * Math.abs(v), i, m = [-12.5 - 2 * v, -17 + 3 * v];
    en(c, 0, -Math.abs(Math.sin(t * 6.2 + k)) * 1.4, v * .05, 1, 1, function () {
      function falda(y0, y1, a0, a1, cc) { c.fillStyle = cc; c.beginPath(); c.moveTo(-a0 + v, y0); c.lineTo(a0 + v, y0); c.lineTo(a1 + v * 2.5, y1); for (var j = 6; j >= 0; j--) { var p = j / 6; c.lineTo(mezcla(-a1, a1, p) + v * 2.5, y1 + Math.sin(p * 13 + t * 7 + k) * 1.1); } c.closePath(); c.fill(); }
      falda(-20, -2, 3, ab, '#FFFFFF'); falda(-20, -7.2, 3, ab * .74, col); falda(-20, -9.6, 3, ab * .62, '#FFFFFF'); falda(-20, -13.6, 3, ab * .4, col); falda(-20, -15.4, 3, ab * .31, '#FFFFFF');
      for (i = 0; i < 5; i++) bola(c, mezcla(-ab, ab, (i + .5) / 5) * .83 + v * 2, -4.6 + Math.sin(i * 2.6 + t * 7) * .6, 1, i % 2 ? '#FFD21F' : '#1FA57A');
      linea(c, [-1, -28, -7, -23, m[0], m[1]], PIELES[1], 2.1); forma(c, [m[0] - 1, m[1] - 1, m[0] + 2, m[1], -ab * .5, -6, -ab - 2 + v * 2.5, -4], '#FFFFFF');
      linea(c, [0, -20, .3, -26], '#FFFFFF', 5.6); ovalo(c, .3, -28.4, 5.4, 2.3, col); ovalo(c, .3, -29, 4.6, 1.5, '#FFFFFF');
      linea(c, [.4, -30, .5, -32.5], PIELES[1], 2.4); bola(c, -.6, -35.8, 4.4, '#1D1210'); bola(c, .9, -35.1, 3.6, PIELES[1]); bola(c, 3, -35.5, .5, '#1D1712'); linea(c, [1.8, -33.4, 3.6, -33.8], '#C4122A', .9); cayena(c, -2.8, -38, 2.6, v * .2, 1);
      if (sinVelas) linea(c, [1.4, -28, 6.5, -23.5, 2.2, -25], PIELES[1], 2.1); else { linea(c, [1.4, -28, 7.5, -32, 9, -40], PIELES[1], 2.1); velas(c, 9.2, -40.5, t, k); }
    });
  }
  function musico(c, tipo, t, k) {   // de la cintura para arriba, detrás de la baranda
    var g = Math.pow(Math.max(0, Math.sin(t * 6.2 + (k % 2) * PI)), 2), OR = '#FFC93A', OS = '#B87A12';
    en(c, 0, -g * 1.6, Math.sin(t * 3.1 + k) * .06, 1, 1, function () {
      linea(c, [0, 0, 0, -8], '#FFFFFF', 7); forma(c, [-2.2, -11.4, 2.2, -11.4, 0, -7.6], '#E4131F'); bola(c, 0, -14, 3.3, PIELES[k % 4]); vueltiao(c, 0, -16, .5, 0);
      if (tipo === 't') { en(c, 1, -12.6, -.25 - g * .2, 1, 1, function () { linea(c, [1, 0, 11, 0], OR, 1.5); linea(c, [4, 1.6, 9, 1.6], OS, 1.2); forma(c, [10, -.8, 15.5, -3.8, 15.5, 3.8, 10, .8], OR); }); }
      if (tipo === 'b') { linea(c, [2, -12, 5, -9], OR, 1.4); caja(c, 1.6, -11, 6.4, 11, 3, OS); caja(c, 2.8, -10, 4, 9, 2, OR); forma(c, [4, -11, 6.4, -11, 11.5, -21.5 - g, 1, -21.5 - g], OR); ovalo(c, 6.2, -21.5 - g, 5.3, 1.7, OS); }
      if (tipo === 'p') { var s = 1.4 + 6 * (1 - g); [-1, 1].forEach(function (l) { linea(c, [l * 3, -8, l * (s + 1.2), -9.5], PIELES[k % 4], 1.8); ovalo(c, l * s, -10, 1.2, 5.4, OR); }); }
      if (tipo === 'd') { bola(c, 1, -3.4, 7.6, '#E4131F'); bola(c, 1, -3.4, 6.1 + g * .4, '#FFF6E4'); linea(c, [6, -9.5, 2.5 + 3 * (1 - g), -5.5 - 4 * (1 - g)], '#5E371F', 1.2); bola(c, 2.3 + 3 * (1 - g), -5 - 4 * (1 - g), 1.7, '#C98B4B'); }
    });
  }
  function corraleja(W) {
    var CICLO = 15, i, gente = [], paso = 9.2, n = Math.ceil(W / paso), chico = W < 330, M = W * (chico ? .36 : .4), X0 = W * .82, P = W * (chico ? .72 : .7), BX = W * .5, BANDA = ['t', 'p', 'd', 'b', 't'], sepB = 15.5, mitad = BANDA.length * sepB / 2 + 2;
    var NX = W - (chico ? 34 : 46);   // palco con nevera y ventilador
    for (i = 0; i < n; i++) [0, 1].forEach(function (f) { var x = (i + .5) * paso + (azar(i * 3 + f) - .5) * 3; if (!f && Math.abs(x - BX) < mitad) return; if (f && Math.abs(x - NX) < 17) return; gente.push({ x: x, f: f, c: CAMISAS[Math.floor(azar(i * 7 + f * 31) * 7)], p: PIELES[Math.floor(azar(i + f * 13) * 4)], s: azar(i * 5 + f * 17) > .52, k: azar(i * 11 + f), b: azar(i * 13 + f * 3) }); });
    var postes = [], np = Math.max(4, Math.round(W / 46)); for (i = 0; i <= np; i++) postes.push(i * W / np);
    function paraguas(c, g) { en(c, 0, 0, g, 1, 1, function () { linea(c, [-12, 0, 3, 0], '#39424F', 1.2); for (var j = 0; j < 6; j++) { c.fillStyle = ['#E4131F', '#FFD21F', '#2B6BE0'][j % 3]; c.beginPath(); c.moveTo(7, 0); c.quadraticCurveTo(5, -14 + j * 4.7, -1.5 + Math.abs(j - 3) * -.6, -14 + j * 4.7); c.lineTo(-1.5 - Math.abs(j - 2) * .6, -14 + (j + 1) * 4.7); c.quadraticCurveTo(5, -14 + (j + 1) * 4.7, 7, 0); c.fill(); } }); }
    return function (c, t, toques) {
      var q = t % CICLO, baile = seg(q, 7.2, .8) * (1 - seg(q, 14.2, .7)), ole = Math.max(Math.sin(PI * seg(q, 3.5, 1.5)), .9 * Math.sin(PI * seg(q, 5.9, 1.3)));
      toques.forEach(function (k) { ole = Math.max(ole, Math.sin(PI * seg(t - k.t, 0, 1.1))); });
      /* palcos: dos pisos de madera, techo y banderines */
      caja(c, 0, -76, W, 76, 0, '#4A2412'); caja(c, 0, -73, W, 24, 0, '#331609'); caja(c, 0, -46, W, 24, 0, '#3B1A0B');
      function fila(f) {
        gente.forEach(function (g) { if (g.f !== f) return; var y0 = f ? -49 : -22, ola = Math.max(0, Math.sin(t * (4 + g.k * 3) + g.k * 6)) * (.6 + ole * 3.4) + ole * 1.2, y = y0 - ola;
          if (ole > .25 && g.b > .35) { linea(c, [g.x - 2.6, y - 7, g.x - 4, y - 14 - ole * 3], g.p, 1.4); linea(c, [g.x + 2.6, y - 7, g.x + 4, y - 14 - ole * 3], g.p, 1.4); }
          caja(c, g.x - 3.3, y - 8.4, 6.6, 12, 2.4, g.c); bola(c, g.x, y - 11.2, 2.6, g.p);
          if (g.s) vueltiao(c, g.x, y - 12.8 - (g.b > .8 ? ole * 5 : 0), .38, 0); else { c.fillStyle = '#1D1210'; c.beginPath(); c.arc(g.x, y - 11.7, 2.7, PI, DPI); c.fill(); } });
      }
      fila(1); en(c, NX - 6, -49, 0, .46, .46, function () { nevera(c); }); en(c, NX + 7, -49, 0, .46, .46, function () { ventilador(c, t * 14, .75 + .25 * Math.sin(t)); });
      caja(c, 0, -50, W, 4.4, 0, '#C98B4B'); caja(c, 0, -46.4, W, 1, 0, '#8A5426');
      fila(0); BANDA.forEach(function (b, j) { en(c, BX + (j - 2) * sepB, -23, 0, 1.06, 1.06, function () { musico(c, b, t, j); }); });
      // barrera de varetas
      caja(c, 0, -23, W, 23, 0, '#5E3316'); for (i = 0; i < 4; i++) { caja(c, 0, -23.6 + i * 5.7, W, 3.9, 0, i % 2 ? '#C98B4B' : '#D79A58'); caja(c, 0, -20.4 + i * 5.7, W, .7, 0, '#8A5426'); }
      postes.forEach(function (x) { caja(c, x - 1.5, -78, 3, 78, 0, '#A96B34'); caja(c, x + .6, -78, .9, 78, 0, '#7A4620'); [-21.6, -15.9, -10.2].forEach(function (y) { bola(c, x, y, .5, '#4A2412'); }); });
      forma(c, [-4, -74, W + 4, -74, W + 4, -79, -4, -79], '#B9C2CC'); for (i = 0; i < W; i += 5) linea(c, [i, -78.6, i, -74.4], 'rgba(60,70,85,.45)', .7);
      var nb = Math.round(W / 9); for (i = 0; i < nb; i++) { var bx = (i + .5) * W / nb, on = .55 + .45 * Math.sin(t * 3 + i * 1.7), al = Math.sin(t * 4 + i * .8) * 1.1; forma(c, [bx - 3.4, -73.6, bx + 3.4, -73.6, bx + al, -66.6], ['#E4131F', '#FFD21F', '#1FA57A', '#F4F5FA', '#2B6BE0'][i % 5]); if (i % 2) { bola(c, bx + 4.5, -72, 1, '#FFE9A8'); halo(c, bx + 4.5, -72, 8, '255,200,110', .55 * on); } }
      postes.forEach(function (x, j) { if (j % 2 === 0 && x > 8 && x < W - 8) { linea(c, [x, -78, x, -93], '#C9D1DB', 1); for (var z = 0; z < 3; z++) { c.fillStyle = ['#FFD21F', '#2B6BE0', '#E4131F'][z]; var h0 = [0, 3.6, 5.4][z], h1 = [3.6, 5.4, 7.2][z]; c.beginPath(); c.moveTo(x, -93 + h0); for (var s = 0; s <= 6; s++) c.lineTo(x + s * 2, -93 + h0 + Math.sin(t * 5 - s * .9 + j) * s * .22); for (s = 6; s >= 0; s--) c.lineTo(x + s * 2, -93 + h1 + Math.sin(t * 5 - s * .9 + j) * s * .22); c.fill(); } } });
      /* arena */
      caja(c, 0, -2.6, W, 3.4, 0, '#E0B271'); caja(c, 0, -2.6, W, .8, 0, 'rgba(90,45,15,.45)');

      /* toro: entra, escarba, embiste la manta; vuelve y se lleva el paraguas */
      var x = null, dir = -1, corre = 0, cab = .25, esca = 0;
      if (q > .3 && q < 1.6) { var e0 = seg(q, .3, 1.3); x = mezcla(W + 45, X0, sale(e0)); corre = 1 - e0 * e0; }
      else if (q >= 1.6 && q < 3.2) { x = X0 + Math.sin(PI * seg(q, 2.9, .3)) * 3; cab = .25 + .3 * seg(q, 1.7, .4); esca = q < 2.9 ? (q - 1.6) * 9 : 0; }
      else if (q >= 3.2 && q < 4.9) { var e1 = seg(q, 3.2, 1.35); x = X0 - (X0 + 60) * Math.pow(e1, 1.5); corre = 1; cab = .5 - .9 * Math.sin(PI * seg(q, 3.85, .5)); }
      else if (q >= 5.3 && q < 7.4) { dir = 1; x = mezcla(-55, W + 70, seg(q, 5.3, 1.7)); corre = 1; }
      var topa = 5.3 + 1.7 * (P - 22 + 55) / (W + 125);   // instante en que llega al paraguas
      if (dir === 1 && q >= topa) cab = -.25; else if (dir === 1) cab = .45;
      // Los hombres: abajo torean, arriba se sientan en la baranda y aplauden
      function sentado(xx, o, k) { en(c, xx, -23.5 - Math.abs(Math.sin(t * 6.2 + k)) * 1.2 * baile, 0, 1, 1, function () { var p = Math.sin(t * 9 + k) * 2.4; c.translate(0, 17.5); o.paso = null; o.sentado = true; o.m1 = [6, -6 + p * .4]; o.m2 = [6, -6 - p * .4]; persona(c, o); }); }
      var subeM = seg(q, 4.75, .5), bajaM = seg(q, 14.3, .5), mAbajo = subeM === 0 || bajaM > 0, mant = { pant: '#2B3F73', camisa: '#F4F5FA', piel: PIELES[0], panuelo: '#E4131F' };
      var pasa = q > 3.55 && q < 4.35 ? Math.sin(PI * seg(q, 3.55, .8)) : 0, llama = q > 1.2 && q < 3.6 ? Math.sin(t * 11) : Math.sin(t * 2.4) * .4;
      function mantero() {
        if (!mAbajo) { if (subeM >= 1) { sentado(M, mant, 0); return; } en(c, M, mezcla(0, -7, subeM) - 14 * Math.sin(PI * subeM), 0, 1, 1, function () { persona(c, { pant: mant.pant, camisa: mant.camisa, piel: mant.piel, panuelo: mant.panuelo, m1: [5, -9], m2: [-5, -9] }); }); return; }
        var alto = bajaM > 0 && bajaM < 1 ? mezcla(-7, 0, bajaM) - 8 * Math.sin(PI * bajaM) : 0, mx = 13 - 5 * pasa, my = -2 - 13 * pasa + llama * 1.1;
        en(c, M - 6 * pasa, alto, 0, 1, 1, function () {
          persona(c, { pant: mant.pant, camisa: mant.camisa, piel: mant.piel, panuelo: mant.panuelo, m1: [mx - 1, my], m2: [mx - 6, my + 1], hinca: -.12 * pasa + .05, paso: pasa ? 1.2 * pasa : .3 });
          // manta: tela roja que cuelga de las dos manos y se levanta cuando pasa el toro
          var x0 = mx - 5, y0 = -28 + my, L = 23 - 5 * pasa, sop = 17 * pasa, z; c.fillStyle = '#E4131F'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + 17, y0 - 1); for (z = 0; z <= 8; z++) { var p = 1 - z / 8; c.lineTo(x0 + p * 19 - sop * 1.5 + Math.sin(p * 9 + t * 10) * (1 + Math.abs(llama)), y0 + L - sop * .9 + Math.sin(p * 7 + t * 9) * 1.4); } c.closePath(); c.fill();
          for (z = 1; z < 4; z++) linea(c, [x0 + z * 4.4, y0 + 1, x0 + z * 4.7 - sop * 1.3 + Math.sin(z * 2.2 + t * 10) * 1.4, y0 + L - 3 - sop * .9], 'rgba(110,0,12,.45)', 1.1); linea(c, [x0 - 1, y0, x0 + 18, y0 - 1], '#FFD21F', 1.1);
        });
      }
      var subeP = seg(q, topa - .28, .42), entraP = seg(q, 4.5, .45), par = { pant: '#4B3A2E', camisa: '#FFD21F', piel: PIELES[1] };
      function paraguero() {
        if (q < 4.5 || subeP >= 1) { sentado(P + (chico ? 6 : 10), par, 2); return; }
        var y = entraP < 1 ? mezcla(-7, 0, entraP) - 8 * Math.sin(PI * entraP) : mezcla(0, -7, subeP) - 17 * Math.sin(PI * subeP), tiembla = subeP ? 0 : Math.sin(t * 22) * .5 * entraP;
        en(c, P + (chico ? 6 : 10) * Math.max(1 - entraP, subeP) + tiembla, y, 0, -1, 1, function () { persona(c, { pant: par.pant, camisa: par.camisa, piel: par.piel, m1: [9, subeP ? -10 : 2], m2: subeP ? [-7, -9] : [6, 4], paso: subeP ? t * 20 : .5, hinca: subeP ? 0 : -.1 }); if (!subeP && entraP > .5) en(c, 19, -25, 0, 1, resorte(seg(q, 4.75, .5)), function () { paraguas(c, .1); }); });
      }
      if (dir === -1) paraguero(); mantero(); if (dir === 1) paraguero();
      if (subeP > 0 && q < topa) en(c, P - 19, -25, 0, -1, 1, function () { paraguas(c, .1); });
      if (x != null) {
        // polvo
        for (i = 0; i < 9; i++) { var ed = (t * 1.6 + i / 9) % 1, fu = Math.max(corre, esca ? .55 : 0); if (fu > .1) { c.globalAlpha = .5 * (1 - ed) * fu; ovalo(c, x - dir * (18 + ed * 30 + azar(i) * 8), -2 - ed * 9 * azar(i + 3), 2 + ed * 6, 1.6 + ed * 4, '#E8C48E'); c.globalAlpha = 1; } }
        ovalo(c, x, -.4, 25, 1.7, 'rgba(70,30,8,.4)');
        en(c, x, 0, 0, dir * 1.12, 1.12, function () { toro(c, q * 15, corre, cab, esca); if (dir === 1 && q >= topa) en(c, 29, -36, -1.1 + Math.sin(t * 9) * .18, 1, 1, function () { paraguas(c, 0); }); });
      }
      // la manta vuelve a pasar por encima del lomo
      if (pasa > 0 && x != null && x < M + 34) { c.save(); mantero(); c.restore(); }

      /* fandango: parejas con velas; los hombres levantan el sombrero */
      if (q > 7.2 && q < 14.9) {
        var np2 = chico ? 2 : 3, COLP = ['#E4131F', '#1FA57A', '#2B6BE0'];
        for (i = 0; i < np2; i++) {
          var lado = i < np2 / 2 ? -1 : 1, meta = W * (i + 1) / (np2 + 1), ent = sale(seg(q, 7.2 + i * .15, 1.7)), sal = vaiven(seg(q, 13.6, 1.2)), px = mezcla(lado < 0 ? -40 : W + 40, meta, ent) + (lado > 0 ? 1 : -1) * sal * (W * .5 + 60), giro = t * 1.5 + i * 2, dx = Math.cos(giro) * (chico ? 15 : 17), frente = Math.sin(giro) > 0;
          var ella = function () { en(c, px + dx, frente ? 0 : -1.4, 0, dx > 0 ? -1 : 1, 1, function () { fandanguera(c, t, i, COLP[i]); }); };
          var el = function () { var s = Math.sin(t * 3.1 + i); en(c, px - dx, (frente ? -1.4 : 0) - Math.abs(Math.sin(t * 6.2 + i)) * 1.6, s * .06, dx > 0 ? 1 : -1, 1, function () { persona(c, { pant: '#FFFFFF', camisa: '#F1F3F8', piel: PIELES[(i + 1) % 4], panuelo: '#E4131F', sinSombrero: true, paso: t * 6.2 + i, m1: [8, -14 - 2 * s], m2: [-7, 5] }); vueltiao(c, 9, -43.5 - 2 * s, .72, .25 * s); }); };
          if (frente) { el(); ella(); } else { ella(); el(); }
        }
      }
      // un toque: vuelan sombreros
      toques.forEach(function (k) { var e = t - k.t; for (var i = 0; i < 5; i++) { c.globalAlpha = lim((1.5 - e) * 2); vueltiao(c, k.x + (i - 2) * 17 * e, k.y - (46 + azar(i + k.n) * 26) * e + 70 * e * e, .7, e * (i % 2 ? 6 : -6)); } c.globalAlpha = 1; });
    };
  }

  /* ---------- NAVIDAD COLOMBIANA: la misma cuadra, con lo que pasa en cada fecha ---------- */
  function bandera(c, x, y, w, h, t, k) {
    [[0, .5, '#FFD21F'], [.5, .75, '#2B6BE0'], [.75, 1, '#E4131F']].forEach(function (f) { c.fillStyle = f[2]; c.beginPath(); for (var s = 0; s <= 8; s++) { var o = Math.sin(t * 5 - s * .8 + k) * s * h * .02; if (s) c.lineTo(x + w * s / 8, y + h * f[0] + o); else c.moveTo(x, y + h * f[0]); } for (s = 8; s >= 0; s--) c.lineTo(x + w * s / 8, y + h * f[1] + Math.sin(t * 5 - s * .8 + k) * s * h * .02); c.fill(); });
  }
  function nota(c, x, y, s, col) { linea(c, [x, y, x, y - 7 * s, x + 4 * s, y - 8.2 * s, x + 4 * s, y - 1.4 * s], col, 1 * s); ovalo(c, x - 1.1 * s, y, 1.7 * s, 1.2 * s, col, -.3); ovalo(c, x + 2.9 * s, y - 1.4 * s, 1.7 * s, 1.2 * s, col, -.3); }
  function notas(c, t, x, y, n, col) { for (var i = 0; i < n; i++) { var e = (t * .38 + i / n) % 1; c.globalAlpha = Math.sin(PI * e); nota(c, x + (i % 2 ? 9 : -5) + Math.sin(e * 7 + i) * 4, y - e * 26, .9, col[i % col.length]); c.globalAlpha = 1; } }
  // Los niños de la novena, con maraca y pandereta
  function novena(c, t, x) {
    [0, 1].forEach(function (k) { var g = Math.sin(t * 9 + k * 2), b = Math.abs(Math.sin(t * 4.5 + k)) * 2.2; en(c, x + k * 17, -b, 0, k ? -.6 : .6, .6, function () {
      persona(c, { pant: k ? '#2B3F73' : '#7A4A2C', camisa: k ? '#FFD21F' : '#E4131F', piel: PIELES[k * 2], sinSombrero: true, m1: [10, -8 + g * 3], m2: [6, -1 - g * 2], paso: .4 });
      forma(c, [-3.6, -38, 5, -39.2, -1.5, -47], k ? '#1FA57A' : '#E4131F'); linea(c, [-3.6, -38, 5.2, -39.2], '#fff', 2); bola(c, -1.5, -47, 1.6, '#fff');
      if (k) { ovalo(c, 11, -37 + g * 3, 5, 5, '#C98B4B'); ovalo(c, 11, -37 + g * 3, 3.8, 3.8, '#FFF6E4'); for (var i = 0; i < 6; i++) bola(c, 11 + Math.cos(i * DPI / 6) * 4.5, -37 + g * 3 + Math.sin(i * DPI / 6) * 4.5, .9, '#FFD45A'); }
      else { linea(c, [10, -36 + g * 3, 12, -41 + g * 3], '#7A4A2C', 1.4); ovalo(c, 13, -44.5 + g * 3, 3.6, 4.4, '#1FA57A', .4); linea(c, [10, -45.5 + g * 3, 16, -43.6 + g * 3], '#FFD21F', 1.1); }
    }); });
    notas(c, t, x + 8, -30, 3, ['#FFD45A', '#FF8ACB', '#74B8FF']);
  }
  function navidadNovena(W) { return navidad(W, function (c, q, para, frente, t) { if (!frente) novena(c, t, W * (W < 300 ? .06 : .09)); }); }

  // NOCHE DE VELITAS (7 de diciembre): la familia prende la hilera de velas del andén, una por una
  function velitas(W) {
    var n = Math.floor((W - 12) / 11), V = 5.5, prende = function (i) { return 1.1 + i / n * V; };
    return navidad(W, function (c, q, para, frente, t) {
      if (!frente) return;
      var fin = seg(t, 1.1 + V, .8), lx = Math.min(W * .86, mezcla(4, W * .86, seg(t, 1.1, V))), i;
      // niño que corre con el farol y mamá que va prendiendo
      var p = (t * .11) % 2, ida = p < 1, fx = mezcla(W * .1, W * .72, vaiven(ida ? p : 2 - p));
      en(c, fx, -6 - Math.abs(Math.sin(t * 8)) * 1.4, 0, ida ? .62 : -.62, .62, function () { persona(c, { pant: '#2B3F73', camisa: '#FFD21F', piel: PIELES[2], sinSombrero: true, paso: t * 8, m1: [11, -9] }); var o = Math.sin(t * 5) * .14; en(c, 11, -37, o, 1, 1, function () { linea(c, [0, 0, 0, 5], '#F4EBD2', .8); caja(c, -5, 5, 10, 13, 1.4, '#FF8ACB'); caja(c, -5, 5, 10, 2, .8, '#fff'); forma(c, [-1.8, 16, 0, 8.5, 1.8, 16], '#FFF6D0'); }); });
      halo(c, fx + (ida ? 7 : -7), -20, 20, '255,170,120', .7);
      en(c, lx - 9, -4, 0, .84, .84, function () { var g = 1 - fin; persona(c, { pant: '#7A1F5C', camisa: '#1FA57A', piel: PIELES[0], sinSombrero: true, hinca: .34 * g, m1: [9 + g * 3, mezcla(-10, 13, g)], m2: [-5, 7] }); caja(c, -4.4, -20, 8.6, 14, 3, '#7A1F5C'); });
      en(c, W * .93, -4, 0, -.86, .86, function () { persona(c, { pant: '#39424F', camisa: '#F4F5FA', piel: PIELES[1], m1: [9, -11], m2: [6, 4] }); velas(c, 9.5, -40, t, 3); });
      caja(c, 0, -3.2, W, 3.2, 0, '#6B4A2E'); caja(c, 0, -3.2, W, .8, 0, '#A87B4E');
      for (i = 0; i < n; i++) { var x = 8 + i * 11, on = lim((t - prende(i)) * 4), h = 7 + (i * 5 % 3) * 1.4, f = Math.sin(t * 12 + i * 2.3) * .5, L = LUCES[i % 5];
        caja(c, x - 1.3, -3 - h, 2.6, h, .6, ['#FFF6DC', '#FFB3C8', '#FFE27A', '#BFE3FF', '#C6F0D2'][i % 5]); if (on) { halo(c, x, -5.5 - h, 13, i % 3 ? '255,190,80' : L[0], on * (.62 + .16 * f)); ovalo(c, x + f * .5, -5.6 - h, 1.25 * on, (2.9 + f * .4) * on, '#FFB32E', f * .3); ovalo(c, x + f * .3, -5 - h, .6 * on, 1.4 * on, '#FFF6D0'); } }
    }, true);
  }

  // FIN DE AÑO (25 al 31): el muñeco de Año Viejo en su silla y el que le da la vuelta a la manzana con la maleta
  function anoViejo(c, t) {
    linea(c, [-11, 0, -11, -36], '#A96B34', 2.4); linea(c, [9, 0, 9, -15], '#A96B34', 2.4); caja(c, -13, -17.5, 24, 3, 1, '#C98B4B');
    en(c, 0, 0, Math.sin(t * 1.3) * .035, 1, 1, function () {
      linea(c, [-4, -19, 9, -19, 11, -3], '#3E5C9A', 6.4); linea(c, [-5, -19, 5, -17.5, 6, -2], '#34508A', 6.4); caja(c, 8, -4, 8, 4, 1.8, '#3A2418'); caja(c, 3, -3, 8, 4, 1.8, '#2A1810');
      linea(c, [-5, -21, -6, -34], '#D9483B', 13); [[-9, -30], [-3, -26], [-8, -23]].forEach(function (p) { caja(c, p[0], p[1], 3.6, 3.6, .4, '#F0B24A'); }); linea(c, [-9, -34, -14, -26, -9, -20], '#D9483B', 4.6); linea(c, [-2, -34, 5, -28, 9, -22], '#D9483B', 4.6);
      [[-9, -20], [9, -22], [6, -4]].forEach(function (p) { for (var i = 0; i < 4; i++) linea(c, [p[0], p[1], p[0] - 2 + i * 1.5, p[1] + 3.4], '#F0D27A', .8); });
      bola(c, -5, -43, 6.6, '#E9C79A'); [-7.4, -2].forEach(function (x) { bola(c, x, -43.6, 1.7, '#3A2418'); bola(c, x - .5, -44, .4, '#E9C79A'); bola(c, x + .5, -43.2, .4, '#E9C79A'); }); linea(c, [-8.4, -39.6, -4.5, -38.2, -1, -39.8], '#A8302A', 1.2); linea(c, [-7.5, -40.6, -5, -41.3, -2.4, -40.6], '#7A7A80', 1.4);
      vueltiao(c, -5.2, -47.6, .82, -.12);
      caja(c, -13, -31.5, 21, 10, 1, '#FFF6DC'); c.fillStyle = '#3A2418'; c.font = '800 5px "Bricolage Grotesque",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Año', -2.5, -28.8); c.fillText('Viejo', -2.5, -24.2);
    });
  }
  function cohete(c, t, W) {   // luces de medianoche, arriba de la guirnalda
    for (var k = 0; k < 3; k++) { var T = t / 2.7 + k / 3, v = Math.floor(T), e = T - v, x = W * (.08 + .84 * azar(v * 3 + k * 7 + 1)), y = -66 - 16 * azar(v + k * 5), L = LUCES[(v + k) % 5], i;
      if (e < .22) linea(c, [x, mezcla(-34, y, e / .22) + 6, x, mezcla(-34, y, e / .22)], '#FFE9A8', 1); else for (i = 0; i < 14; i++) { var a = i * DPI / 14, r = 15 * sale(seg(e, .22, .5)) * (i % 2 ? 1 : .6), al = 1 - seg(e, .5, .45); c.globalAlpha = al; bola(c, x + Math.cos(a) * r, y + Math.sin(a) * r + e * e * 5, .8, L[1]); halo(c, x + Math.cos(a) * r, y + Math.sin(a) * r + e * e * 5, 4, L[0], al * .9); } c.globalAlpha = 1; }
  }
  function finDeAno(W) {
    var dx = W < 300 ? W - 27 : W * .8;
    return navidad(W, function (c, q, para, frente, t) {
      if (!frente) { cohete(c, t, W); en(c, dx, 0, 0, .92, .92, function () { anoViejo(c, t); }); return; }
      var p = ((t + 1.4) % 7.2) / 4.4; if (p < 1) en(c, mezcla(-24, W + 24, p), -Math.abs(Math.sin(t * 9)) * 2, .06, .88, .88, function () {
        en(c, -9, -21, Math.sin(t * 9) * .2, 1, 1, function () { caja(c, -8, 0, 15, 11.5, 1.6, '#1FA57A'); caja(c, -8, 2.2, 15, 1.4, 0, '#FFD21F'); caja(c, -8, 7.6, 15, 1.4, 0, '#FFD21F'); linea(c, [-3, 0, -3, -2.6, 2, -2.6, 2, 0], '#0F5A44', 1.2); });
        persona(c, { pant: '#F4F5FA', camisa: '#FFD21F', piel: PIELES[0], m1: [8, -8 + Math.sin(t * 9) * 3], m2: [-8.5, 5], paso: t * 9 });
      });
    });
  }

  // REYES (1 al 6 de enero): Melchor, Gaspar y Baltasar llegan en burro, como se anda en la sabana
  function burro(c, paso, anda) {
    var G = '#8D8A8C', O = '#6F6B70';
    [[-11, 2.2, O], [9, .2, O], [-13, 0, G], [11, 2.6, G]].forEach(function (p) { var a = Math.sin(paso + p[1]) * .4 * anda; en(c, p[0], -13, a, 1, 1, function () { linea(c, [0, -2, 0, 6, Math.max(0, Math.cos(paso + p[1])) * -2.5 * anda, 11.4], p[2], 3.2); caja(c, -1.8, 11, 3.6, 2, .5, '#3A3436'); }); });
    linea(c, [-16, -20, -20, -14, -19, -9], O, 1.4); ovalo(c, -19, -8, 1.3, 2.6, '#3A3436');
    ovalo(c, -1, -18, 16, 7, G); ovalo(c, -1, -14.6, 13, 3.4, '#B9B5B6');
    linea(c, [11, -21, 18, -31], G, 7.6); linea(c, [8, -25, 15.4, -35], '#3A3436', 1.8);
    en(c, 19, -33, .5 + Math.sin(paso) * .05 * anda, 1, 1, function () { ovalo(c, -2.6, -7, 1.7, 5.6, O, -.5); ovalo(c, .8, -7.6, 1.9, 6, G, -.15); ovalo(c, .8, -7.2, 1, 4.4, '#D8B7AC', -.15); ovalo(c, 3.6, .4, 7, 3.9, G); ovalo(c, 9, .8, 3, 3, '#D9D4D2'); bola(c, 10.8, -.2, .6, '#3A3436'); bola(c, 2.6, -1.2, 1, '#1D1712'); });
  }
  var REYES = [['#E4131F', '#FFD21F', 0, '#EDEDED'], ['#1FA57A', '#F4F5FA', 2, '#8A5232'], ['#6D3BD1', '#FF8A3D', 3, '']];
  function reyes(W) {
    var CICLO = 15, sep = W < 300 ? 56 : 72, s = W < 300 ? .82 : .9;
    return navidad(W, function (c, qq, para, frente, t) {
      if (!frente) return;
      var q = t % CICLO, medio = W / 2, x = mezcla(-sep - 40, medio, sale(seg(q, .2, 5))) + (W * .5 + sep + 60) * Math.pow(seg(q, 10, 4.4), 1.6), anda = q < 4.4 || q > 10 ? 1 : 0, paso = anda ? t * 7 : 0;
      var ex = mezcla(20, W * .72, sale(seg(t, 0, 6))) + Math.sin(t * .5) * 5, ey = -86; // la estrella que los guía
      for (var i = 0; i < 7; i++) { c.globalAlpha = .5 - i * .06; linea(c, [ex - 5 - i * 5, ey + i * .8, ex - 10 - i * 5, ey + .8 + i * .8], '#FFE9A8', 2.2 - i * .28); } c.globalAlpha = 1; halo(c, ex, ey, 22, '255,226,140', .8 + .15 * Math.sin(t * 6));
      en(c, ex, ey, t * .3, 1, 1, function () { c.fillStyle = '#FFF3C4'; c.beginPath(); for (var k = 0; k < 10; k++) { var r = k % 2 ? 2.4 : 6; c.lineTo(Math.cos(k * PI / 5) * r, Math.sin(k * PI / 5) * r); } c.fill(); });
      REYES.forEach(function (r, k) {
        var saluda = anda ? 0 : Math.max(0, Math.sin(PI * seg(q, 5 + k * .7, 2.6)));
        en(c, x + (1 - k) * sep, -Math.abs(Math.sin(paso + k)) * 1.1, 0, s, s, function () {
          burro(c, paso + k * 2, anda);
          caja(c, -18, -27, 14, 3, 1, '#7A4A2C'); en(c, -11, -26 - golpe(q - 5 - k * .7, 3), Math.sin(paso + k) * .03, .56, .56, CARGAS[k]);
          c.fillStyle = r[0]; c.beginPath(); c.moveTo(.5, -45); c.quadraticCurveTo(-7, -34, -5.5, -20); c.lineTo(8, -20); c.quadraticCurveTo(8, -36, 4.5, -45); c.fill(); linea(c, [4, -22, 7.5, -13], r[0], 4.4); caja(c, 6, -13, 5.4, 2.4, 1, '#3A2418'); linea(c, [-5.5, -20.4, 8, -20.4], '#FFF6E4', 1.6);
          linea(c, [3, -40, 10, mezcla(-33, -44, saluda), mezcla(13, 12, saluda), mezcla(-31, -54, saluda) + Math.sin(t * 10) * saluda], r[1], 3.4); bola(c, mezcla(13, 12, saluda), mezcla(-31, -54, saluda) + Math.sin(t * 10) * saluda, 1.7, PIELES[r[2]]);
          bola(c, 3, -49, 4.4, PIELES[r[2]]); if (r[3]) { c.fillStyle = r[3]; c.beginPath(); c.moveTo(-1, -48.6); c.quadraticCurveTo(2, -40, 5.5, -42.5); c.quadraticCurveTo(8.4, -45, 7, -48); c.quadraticCurveTo(4, -46, -1, -48.6); c.fill(); } bola(c, 5.4, -50, .6, '#1D1712');
          forma(c, [-1.8, -52, -2.6, -59, .4, -55.4, 3, -60.5, 5.4, -55.4, 8.4, -59, 7.6, -52], '#FFCB3D'); caja(c, -1.9, -53, 9.6, 1.8, .5, '#D9940F'); bola(c, 3, -60.6, 1, '#FF5A5A');
        });
      });
    }, true);
  }

  /* ---------- Piezas que comparten las fiestas ---------- */
  function banderines(c, W, y, t, cols) { var n = Math.round(W / 9), i; linea(c, [0, y, W, y], 'rgba(255,255,255,.35)', .7); for (i = 0; i < n; i++) { var x = (i + .5) * W / n; forma(c, [x - 3.4, y, x + 3.4, y, x + Math.sin(t * 4 + i * .8) * 1.1, y + 7], cols[i % cols.length]); } }
  function papelillo(c, W, t, n, cols) { for (var i = 0; i < n; i++) { var e = (t * (.16 + azar(i) * .1) + azar(i + 50)) % 1, x = azar(i + 9) * W + Math.sin(t * 1.6 + i) * 6; en(c, x, -96 + e * 96, t * 3 + i, 1, Math.cos(t * 6 + i), function () { caja(c, -1.5, -1, 3, 2, .3, cols[i % cols.length]); }); } }
  var TRICOLOR = ['#FFD21F', '#2B6BE0', '#E4131F'];
  function dulce(c, x, y, s, g, col) { en(c, x, y, g, s, s, function () { forma(c, [-3, 0, -7, -2.8, -7, 2.8], col); forma(c, [3, 0, 7, -2.8, 7, 2.8], col); bola(c, 0, 0, 3.8, col); linea(c, [-1.8, 2.6, 1.8, -2.6], 'rgba(255,255,255,.75)', 1.2); }); }

  /* ---------- DÍA DE LA MADRE: serenata con acordeón, caja y guacharaca en la puerta de la casa; mamá sale a oírla entre cayenas ---------- */
  function conjunto(c, x, sep, t, s) {   // vallenato: guacharaca, caja y acordeón
    var g = Math.sin(t * 9), f = (Math.sin(t * 3.2) + 1) / 2, base = { pant: '#F4F5FA', camisa: '#F4F5FA', panuelo: '#E4131F' };
    function uno(k, o, extra) { en(c, x + k * sep, 0, Math.sin(t * 3.2 + k) * .035, s, s, function () { persona(c, { pant: base.pant, camisa: base.camisa, panuelo: base.panuelo, piel: PIELES[k], m1: o[0], m2: o[1], sentado: false, paso: .35 + Math.sin(t * 3.2 + k) * .2 }); extra(); }); }
    uno(0, [[11, 3], [6, 9 + g * 1.4]], function () { en(c, 11, -24, .7, 1, 1, function () { caja(c, -1.7, -9, 3.4, 18, 1.7, '#C98B4B'); for (var i = 0; i < 7; i++) linea(c, [-1.7, -7 + i * 2.2, 1.7, -7 + i * 2.2], '#7A4A2C', .6); }); linea(c, [6, -19 + g * 1.4, 13.5, -21 + g * 1.4], '#C9D1DB', 1.2); });
    uno(1, [[8, 8 + Math.max(0, g) * 2.4], [3, 8 + Math.max(0, -g) * 2.4]], function () { forma(c, [.5, -18.5, 12, -18.5, 9.4, -4, 3, -4], '#B5472F'); ovalo(c, 6.2, -18.5, 5.8, 2, '#FFF6E4'); linea(c, [2, -14, 10.6, -14], '#FFD21F', 1); });
    uno(2, [[12 + f * 5, 3], [2, 4]], function () { var a = 7 + f * 6; caja(c, 0, -31, 4.6, 14, 1, '#C4122A'); for (var i = 0; i < 6; i++) caja(c, 4.6 + i * a / 6, -30.4 + (i % 2) * .8, a / 6 + .3, 12.6 - (i % 2) * 1.6, 0, i % 2 ? '#FFF6E4' : '#2B3F73'); caja(c, 4.6 + a, -31, 5, 14, 1, '#C4122A'); for (i = 0; i < 4; i++) bola(c, 7.2 + a, -28.6 + i * 3.2, .8, '#fff'); });
  }
  function madreSerenata(W) {
    var chico = W < 300, hx = W * (chico ? .71 : .74), sep = chico ? 25 : 32, mx = hx - (chico ? 50 : 62) - sep * 2, xs = [], x;
    for (x = 15; x < mx - 24; x += 46) xs.push(x); xs.push(hx + (chico ? 41 : 47)); for (x = hx + 96; x < W - 8; x += 48) xs.push(x);
    var flores = madre(W, xs);
    return function (c, t, toques) {
      // casa de colores con terraza
      var w = 58, i; caja(c, hx - w / 2, -56, w, 56, 0, '#F2B134'); caja(c, hx - w / 2, -11, w, 11, 0, '#1E8F86'); forma(c, [hx - w / 2 - 6, -54, hx, -80, hx + w / 2 + 6, -54], '#B5472F'); linea(c, [hx - w / 2 - 6, -54, hx + w / 2 + 6, -54], '#8A3220', 2);
      var ab = vaiven(seg(t, 1.4, .8)); caja(c, hx - 25.5, -44, 21, 44, 1, '#FFF6E4'); caja(c, hx - 24, -42.5, 18, 42.5, 0, ab > .1 ? '#FFDC8C' : '#6B3318'); if (ab > .1) halo(c, hx - 15, -22, 34, '255,214,130', .5 * ab); caja(c, hx - 24, -42.5, 18 * (1 - ab * .82), 42.5, 0, '#8A4A22'); bola(c, hx - 24 + 15.5 * (1 - ab * .82), -20, .9, '#FFD21F');
      caja(c, hx + 4, -41, 19, 18, 1, '#FFF6E4'); caja(c, hx + 5.5, -39.5, 16, 15, 0, '#8FD6F0'); for (i = 0; i < 4; i++) linea(c, [hx + 8 + i * 3.8, -39.5, hx + 8 + i * 3.8, -24.5], '#FFF6E4', 1); linea(c, [hx + 5.5, -32, hx + 21.5, -32], '#FFF6E4', 1); caja(c, hx + 3, -23.5, 21, 3, .8, '#8A3220'); for (i = 0; i < 4; i++) cayena(c, hx + 6 + i * 5, -25, 2.5, Math.sin(t + i) * .2, 1);
      flores(c, t, toques);
      var sale1 = sale(seg(t, 1.9, 1.3)); if (sale1 > .02) en(c, hx - 15 - sale1 * 4, 0, 0, -.94, .94, function () { c.globalAlpha = lim(sale1 * 3); fandanguera(c, t * .55, 1, '#E23B6E', true); c.globalAlpha = 1; });
      conjunto(c, mx, sep, t, .96); notas(c, t, mx + sep * 2 + 10, -42, 4, ['#FFD21F', '#FFB3D1', '#FFFFFF']);
      for (i = 0; i < 3; i++) { var e = (t * .3 + i / 3) % 1; if (t > 3) { c.globalAlpha = Math.sin(PI * e); corazon(c, hx - 24 + Math.sin(e * 6 + i * 2) * 5, -46 - e * 30, 2.4, '#FF6F91'); c.globalAlpha = 1; } }
    };
  }

  /* ---------- BLACK DAYS: el picó costeño, con su pintura de neón ---------- */
  function pico(c, t, on, tubo) {
    var AM = '255,210,31', CY = '70,220,255', RO = '255,70,110', VE = '90,255,160', NA = '255,140,40', b = Math.pow(Math.max(0, Math.sin(t * 6.4)), 3), i;
    caja(c, -47, -72, 94, 69, 3, '#0B0C24'); caja(c, -40, -3, 7, 3, 0, '#2A2D55'); caja(c, 33, -3, 7, 3, 0, '#2A2D55');
    [-25, 25].forEach(function (x) { bola(c, x, -24, 17.6, '#1A1D44'); bola(c, x, -24, 14.6 + b * .9, '#07081A'); bola(c, x, -24, 5.4 + b * 1.3, '#23275C'); tubo(c, [[x, -24, 17]], x < 0 ? RO : CY, on); tubo(c, [[x, -24, 9.5 + b * 2.4]], x < 0 ? AM : VE, on * (.35 + b * .65), 1.2); });
    tubo(c, [[-45, -5, -45, -70, 45, -70, 45, -5, -45, -5]], VE, on, 1.5);
    // rayos pintados entre los bafles y ecualizador
    for (i = 0; i < 5; i++) { var h = 4 + 15 * Math.abs(Math.sin(t * (5 + i) + i * 1.7)); tubo(c, [[-6 + i * 3, -8, -6 + i * 3, -8 - h]], [RO, NA, AM, VE, CY][i], on * .9, 1.5); }
    c.save(); c.font = '800 13px "Bricolage Grotesque",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    [['rgba(' + RO + ',' + .22 * on + ')', 6], ['rgba(' + RO + ',' + (.25 + .75 * on) + ')', 2.6]].forEach(function (p) { c.strokeStyle = p[0]; c.lineWidth = p[1]; c.strokeText('EL METÁLICO', 0, -56); }); c.fillStyle = on > .5 ? '#FFF3B8' : '#5B5F88'; c.fillText('EL METÁLICO', 0, -56); c.restore();
    for (i = 0; i < 13; i++) { var p = (Math.floor(t * 5) + i) % 3 === 0; bola(c, -42 + i * 7, -76, 1.5, p && on > .5 ? '#FFD21F' : '#4A4F86'); if (p) halo(c, -42 + i * 7, -76, 6, AM, on * .8); }
  }

  /* ---------- CARNAVAL: marimondas, cumbiambera y congo desfilan entre papelillo; la lavadora va de reina en la carroza ---------- */
  function marimonda(c, t, k, ca, cp, cc) {
    var g = Math.sin(t * 6.2 + k), b = Math.abs(g) * 3;
    en(c, 0, -b, g * .1, 1, 1, function () {
      linea(c, [-1, -17, -5 - g * 3, -8, -3 - g * 5, b - .8], cp, 5); linea(c, [1, -17, 6 - g * 3, -9, 6 - g * 5, b - .8 - Math.max(0, g) * 4], cp, 5);
      linea(c, [-2, -28, -10, -27 - g * 5, -13, -35 - g * 6], ca, 4.4); linea(c, [2, -28, 10, -27 + g * 5, 14, -34 + g * 6], ca, 4.4); bola(c, -13, -36 - g * 6, 2.2, '#FFFFFF'); bola(c, 14, -35 + g * 6, 2.2, '#FFFFFF');
      linea(c, [0, -19, 0, -27], ca, 10.5); [[-3, -20], [3, -24], [-2, -28]].forEach(function (p) { bola(c, p[0], p[1], 1.1, cc); }); forma(c, [-1.6, -30, 1.6, -30, 3.4 + g * 3, -15, .4 + g * 3, -12, -2.4 + g * 3, -15], cc);
      // capucha: orejas grandes, ojos de aro y la trompa larga que se mece
      ovalo(c, -9, -40, 5.4, 6.6, cc, -.2); ovalo(c, 9, -40, 5.4, 6.6, cc, .2); ovalo(c, -9, -40, 3.3, 4.4, '#FFFFFF', -.2); ovalo(c, 9, -40, 3.3, 4.4, '#FFFFFF', .2); ovalo(c, 0, -40, 7, 8, ca);
      [-3, 3].forEach(function (x) { bola(c, x, -42, 3, '#FFFFFF'); bola(c, x, -42, 1.7, '#1D1712'); }); c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, -34.8, 3, 1.4, 0, 0, DPI); c.stroke();
      c.strokeStyle = cc; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -39); c.quadraticCurveTo(1 + g * 4, -31, g * 9, -26); c.stroke(); bola(c, g * 9, -25.6, 2.3, cc);
    });
  }
  function congo(c, t, k) {
    var g = Math.sin(t * 6.2 + k), i; en(c, 0, -Math.abs(g) * 1.8, g * .05, 1, 1, function () {
      forma(c, [-3, -31, -14 - g * 2, -5, 5, -5, 4, -31], '#1FA57A'); linea(c, [-13.4 - g * 2, -5.6, 5, -5.6], '#FFD21F', 1.8); for (i = 0; i < 4; i++) cayena(c, -6 + (i % 2) * 5 - (i > 1 ? 3 : 0), -24 + i * 5, 2.2, i, 1);
      persona(c, { pant: '#E4131F', camisa: '#FFD21F', piel: '#F2D7C0', sinSombrero: true, paso: t * 6.2 + k, m1: [12, -4 - g * 3], m2: [-7, 3] }); linea(c, [12, -40 - g * 3, 13, -20 - g * 3], '#C98B4B', 2.6); forma(c, [-2, -29, 5, -29, 1.4, -18], '#2B6BE0');
      caja(c, -1.2, -37.6, 7.6, 2.8, 1.2, '#14163A'); caja(c, -4.4, -52, 11, 13.4, 3, '#E4131F'); [[-3, -42], [2, -43], [6, -42], [-3, -47], [2, -48], [6, -47], [-1, -53], [4, -53]].forEach(function (p, j) { bola(c, p[0], p[1], 2.6, ['#FFD21F', '#FF8AC4', '#FFFFFF', '#36C6C0'][j % 4]); bola(c, p[0], p[1], 1, '#E4131F'); });
      for (i = 0; i < 4; i++) linea(c, [-3, -44, -10 - i, -34 + i * 6 + g, -11 - i * 1.4 - g * 2, -16], TRICOLOR[i % 3], 1.5);
    });
  }
  function carnaval(W) {
    var F = [['m', 34], ['f', 38], ['g', 38], ['r', 66], ['m2', 46], ['f2', 38], ['m3', 36]], L = 0, pos = F.map(function (f) { var x = L + f[1] / 2; L += f[1]; return x; }), copias = Math.ceil((W + 80) / L) + 1, MUROS = ['#7E2F63', '#8A4A1F', '#1F6A70', '#5E4A9A', '#94702A'], casas = [], x = -6, i = 0;
    while (x < W) { var w = 36 + azar(i + 21) * 16; casas.push([x, w, 48 + azar(i + 5) * 16, MUROS[i % 5]]); x += w; i++; }
    return function (c, t, toques) {
      casas.forEach(function (h, i) { caja(c, h[0], -h[2], h[1], h[2], 0, h[3]); caja(c, h[0], -h[2], h[1], 3, 0, 'rgba(255,255,255,.22)'); caja(c, h[0], -26, h[1], 1.6, 0, 'rgba(0,0,0,.28)'); [.28, .72].forEach(function (p) { var vx = h[0] + h[1] * p; caja(c, vx - 5, -h[2] + 9, 10, 13, 5, '#FFD98A'); caja(c, vx - 6.5, -h[2] + 21, 13, 3, 0, 'rgba(20,0,30,.55)'); if ((i + (p > .5)) % 2) { var s = Math.abs(Math.sin(t * 5 + i)) * 1.6; caja(c, vx - 2.8, -h[2] + 15.4 - s, 5.6, 6, 2, CAMISAS[(i * 2 + 1) % 7]); bola(c, vx, -h[2] + 13 - s, 2.3, PIELES[i % 4]); } }); });
      banderines(c, W, -82, t, ['#FFD21F', '#FF4F9A', '#36C6C0', '#FF8A3D', '#B9F04A']); caja(c, 0, -3, W, 3, 0, '#2A0A2E');
      for (var v = -1; v < copias; v++) F.forEach(function (f, j) {
        var x = v * L + pos[j] + (t * 13) % L; if (x < -45 || x > W + 45) return; var k = j * 1.3;
        en(c, x, -1.5, 0, 1.06, 1.06, function () {
          if (f[0] === 'm') marimonda(c, t, k, '#FF4F9A', '#36C6C0', '#FFD21F'); if (f[0] === 'm2') marimonda(c, t, k, '#36C6C0', '#FF8A3D', '#E4131F'); if (f[0] === 'm3') marimonda(c, t, k, '#B9F04A', '#8B4DE8', '#FF4F9A');
          if (f[0] === 'f') fandanguera(c, t, k, '#E4131F'); if (f[0] === 'f2') fandanguera(c, t, k, '#8B4DE8'); if (f[0] === 'g') congo(c, t, k);
          if (f[0] === 'r') { caja(c, -29, -16, 58, 12, 2, '#FFD21F'); for (var i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#FF4F9A' : '#8B4DE8'; c.beginPath(); c.arc(-24 + i * 9.6, -15, 4.8, 0, PI); c.fill(); } bola(c, -18, -4, 4, '#14163A'); bola(c, 18, -4, 4, '#14163A'); bola(c, -18, -4, 1.6, '#C9D1DB'); bola(c, 18, -4, 1.6, '#C9D1DB');
            for (i = -4; i <= 4; i++) { var a = i * .33; ovalo(c, Math.sin(a) * 23, -32 - Math.cos(a) * 21, 4, 11, ['#FF4F9A', '#36C6C0', '#FFD21F'][(i + 6) % 3], a); }
            en(c, 0, -16 - Math.abs(Math.sin(t * 6.2)) * 1.5, Math.sin(t * 3.1) * .05, 1.12, 1.12, function () { lavadora(c, t * 4); forma(c, [-8, -25, -9, -33, -4, -28.6, 0, -35, 4, -28.6, 9, -33, 8, -25], '#FFCB3D'); bola(c, 0, -35, 1.3, '#E4131F'); caja(c, -11, -17.6, 22, 1.8, 0, '#E4131F'); }); }
        });
      });
      papelillo(c, W, t, Math.round(W / 6), ['#FFD21F', '#FF4F9A', '#36C6C0', '#FFFFFF', '#FF8A3D']);
      toques.forEach(function (k) { var e = t - k.t; for (var i = 0; i < 16; i++) { c.globalAlpha = lim(1.5 - e); en(c, k.x + (azar(i) - .5) * 90 * e, k.y - (50 + azar(i + 8) * 40) * e + 75 * e * e, e * 8 + i, 1, Math.cos(e * 9 + i), function () { caja(c, -1.8, -1.2, 3.6, 2.4, .3, ['#FFD21F', '#FF4F9A', '#36C6C0', '#FFFFFF'][i % 4]); }); } c.globalAlpha = 1; });
    };
  }

  /* ---------- FIESTAS PATRIAS (20 de julio): la chiva, cargada de trasteo y con la bandera al viento ---------- */
  function patria(W) {
    var s = W < 300 ? 1.06 : 1, cx = W * .5;
    function chiva(c, t) {
      var b = Math.sin(t * 13) * .5, i; ovalo(c, 0, -.6, 70, 2, 'rgba(0,0,0,.35)');
      en(c, 0, b, 0, 1, 1, function () {
        // carga en el capacete
        en(c, -44, -55, Math.sin(t * 6) * .02, .74, .74, function () { nevera(c); caja(c, -9.4, -22, 18.8, 1.6, 0, '#C98B4B'); }); en(c, -24, -55, 0, .74, .74, function () { lavadora(c, t * 3); }); en(c, 0, -55, 0, .7, .7, function () { tele(c); }); en(c, 20, -55, 0, .62, .62, function () { ventilador(c, t * 13, .8); });
        for (i = 0; i < 6; i++) ovalo(c, 32 + i * 2.6, -58.5 - (i % 3) * 2, 1.7, 5, i % 2 ? '#8CC63F' : '#6FA82E', -.5 + i * .16); linea(c, [42, -55, 42, -84], '#C9D1DB', 1.2); bandera(c, 42.6, -84, 24, 15, -t, 2);
        caja(c, -58, -56, 108, 3.4, 1.4, '#E4131F'); linea(c, [-56, -60.5, 29, -60.5], '#FFD21F', 1); for (i = 0; i < 6; i++) linea(c, [-56 + i * 17, -60.5, -56 + i * 17, -56], '#FFD21F', 1);
        // carrocería de madera pintada, sin ventanas: se ven los pasajeros
        caja(c, -58, -53, 104, 34, 0, '#3A1D10'); for (i = 0; i < 5; i++) { var x = -48 + i * 19, sa = Math.abs(Math.sin(t * 6.5 + i)) * 1.2; caja(c, x - 4, -35 - sa, 8, 12, 2.6, CAMISAS[(i * 3 + 1) % 7]); bola(c, x, -39 - sa, 3.5, PIELES[i % 4]); if (i % 2 === 0) vueltiao(c, x, -41.4 - sa, .52, 0); else { c.fillStyle = '#1D1210'; c.beginPath(); c.arc(x - .3, -39.6 - sa, 3.7, PI, DPI); c.fill(); } }
        for (i = 0; i < 7; i++) caja(c, -59 + i * 18.6, -53, 2.6, 30, 0, TRICOLOR[i % 3]);
        caja(c, -60, -27, 110, 19, 2, '#E4131F'); caja(c, -60, -27, 110, 3, 1, '#FFD21F'); caja(c, -60, -11.4, 110, 3, 1, '#2B6BE0');
        for (i = 0; i < 5; i++) { var rx = -49 + i * 19.5; en(c, rx, -17.8, PI / 4, 1, 1, function () { caja(c, -4.2, -4.2, 8.4, 8.4, .6, ['#FFD21F', '#1FA57A', '#FFFFFF', '#2B6BE0', '#FF8A3D'][i]); caja(c, -2.2, -2.2, 4.4, 4.4, .4, ['#2B6BE0', '#FFD21F', '#E4131F', '#FFFFFF', '#1FA57A'][i]); }); if (i < 4) bola(c, rx + 9.7, -17.8, 1.5, '#FFD21F'); }
        // trompa y parabrisas
        forma(c, [46, -53, 53, -53, 57, -29, 46, -29], '#BFE3FF'); linea(c, [46, -53, 53, -53, 57, -29], '#E4131F', 2); c.fillStyle = '#FFD21F'; c.beginPath(); c.moveTo(50, -29); c.lineTo(68, -28); c.quadraticCurveTo(74, -26, 74, -18); c.lineTo(74, -8); c.lineTo(50, -8); c.fill(); for (i = 0; i < 4; i++) linea(c, [72.4, -23 + i * 3.6, 66, -23 + i * 3.6], '#B8860B', 1); caja(c, 50, -11.4, 25, 3, 1, '#2B6BE0'); bola(c, 73, -21, 2.6, '#FFF6D0'); halo(c, 77, -21, 13, '255,236,160', .6); caja(c, 71, -9, 7, 3, 1, '#C9D1DB');
        bandera(c, 58, -31, 11, 7, -t, 1); linea(c, [58, -24, 58, -32], '#C9D1DB', .8);
      });
      [-38, 58].forEach(function (x) { bola(c, x, -7.4, 8.8, '#5A0E12'); bola(c, x, -7, 7, '#10131C'); bola(c, x, -7, 3.6, '#FFD21F'); en(c, x, -7, t * 9, 1, 1, function () { linea(c, [-3.2, 0, 3.2, 0], '#E4131F', 1); linea(c, [0, -3.2, 0, 3.2], '#E4131F', 1); }); });
    }
    return function (c, t, toques) {
      var v = 26, i; // montes, palmas y casas pasan a distinta velocidad
      function capa(sep, vel, f) { var o = (t * vel) % sep, n0 = Math.floor(t * vel / sep); for (var i = -1; i < W / sep + 2; i++) f(i * sep - o, i + n0); }
      capa(70, v * .18, function (x, k) { c.fillStyle = k % 2 ? '#14497A' : '#103D69'; c.beginPath(); c.moveTo(x - 50, 0); c.quadraticCurveTo(x, -66 - azar(k) * 26, x + 60, 0); c.fill(); });
      capa(58, v * .5, function (x, k) { if (((k % 3) + 3) % 3 === 0) { caja(c, x - 14, -21, 28, 21, 0, ['#C08A35', '#A8433F', '#2F7D78'][((k % 5) + 5) % 3]); forma(c, [x - 18, -20, x, -34, x + 18, -20], '#8A6A3A'); caja(c, x - 4, -14, 8, 14, 0, '#2A1712'); return; } var h = 42 + azar(k + 4) * 14, b = Math.sin(t * 1.3 + k) * .06; c.strokeStyle = '#6B4A2E'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 5, -h * .6, x + 2, -h); c.stroke(); for (var j = 0; j < 7; j++) en(c, x + 2, -h, -2.9 + j * .45 + b, 1, 1, function () { c.fillStyle = j % 2 ? '#2E9B57' : '#227A45'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(9, -6, 19, 3); c.quadraticCurveTo(9, -1, 0, 0); c.fill(); }); });
      caja(c, 0, -4, W, 4, 0, '#3B4152'); capa(26, v * 2.4, function (x) { caja(c, x, -2.4, 12, .9, 0, '#FFD21F'); });
      banderines(c, W, W > 330 ? -90 : -97, t, TRICOLOR);
      var ent = sale(seg(t, 0, 1.8)); for (i = 0; i < 5; i++) { var e = (t * 1.3 + i / 5) % 1; c.globalAlpha = .34 * (1 - e); ovalo(c, cx - 66 * s - e * 26, -5 - e * 8, 3 + e * 6, 2 + e * 4, '#C9D1DB'); c.globalAlpha = 1; }
      var br = 0; toques.forEach(function (k) { br += 7 * Math.sin(PI * seg(t - k.t, 0, .4)); });
      en(c, mezcla(-90, cx - 4 * s, ent) + Math.sin(t * .7) * 3, -1 - br, 0, s, s, function () { chiva(c, t); });
      toques.forEach(function (k) { notas(c, t, k.x, k.y, 3, TRICOLOR); });
    };
  }

  // Diciembre junta dos campañas: con la prima de diciembre la cuadra navideña lleva además la alcancía
  var ESCENAS = { navidad: navidadNovena, velitas: velitas, 'fin-de-ano': finDeAno, reyes: reyes, 'navidad-prima': navidadPrima, prima: prima, black: black, madre: madreSerenata, padre: padre, amistad: amistad, corraleja: corraleja, carnaval: carnaval, patria: patria };
  // Instante que se ve quieto con «reducir movimiento» o en pausa
  var POSE = { navidad: 5.6, velitas: 7.4, 'fin-de-ano': 4.3, reyes: 7, 'navidad-prima': 5.6, prima: 4.2, black: 4.4, madre: 8, padre: 6.1, amistad: 3, corraleja: 3.8, carnaval: 6, patria: 4 };
  // La Navidad cambia de historia según la fecha: misma cuadra y mismos colores, otra tradición
  var DE_NAVIDAD = { velitas: 'velitas', 'prima-diciembre': 'navidad-prima', 'fin-de-ano': 'fin-de-ano', reyes: 'reyes' };
  function escenaDe(tema, campana) { return tema === 'navidad' && Object.prototype.hasOwnProperty.call(DE_NAVIDAD, campana) ? DE_NAVIDAD[campana] : ESCENAS[tema] ? tema : ''; }

  /* ---------- Motor ---------- */
  var esc = null;
  function montar() {
    var txt = document.querySelector('body[data-pagina="inicio"] .hero-txt'); if (!txt || !document.createElement('canvas').getContext) return;
    var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)');
    var st = document.createElement('div'); st.className = 'escena'; st.setAttribute('data-escena', '');
    st.innerHTML = '<canvas aria-hidden="true"></canvas><button type="button" class="escena-pausa" aria-pressed="false" aria-label="Pausar la animación"><svg class="parar" viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M2 1h3v10H2zM7 1h3v10H7z"/></svg><svg class="ver" viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M3 1l8 5-8 5z"/></svg></button>';
    txt.appendChild(st);
    var cv = st.firstChild, bot = st.lastChild, c = cv.getContext('2d'), W = 0, H = 0, u = 1, tema = '', dibuja = null, t = 0, antes = 0, pedido = 0, visible = true, toques = [], pausa = false, nToque = 0;
    // Celulares sencillos: 30 cuadros por segundo y menos puntos; el resto, a la velocidad de la pantalla
    var sencillo = (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4), dpr = Math.min(sencillo ? 1.5 : 2, window.devicePixelRatio || 1);
    try { pausa = localStorage.getItem('ms_escena') === 'pausa'; } catch (e) {}
    function pintar() {
      if (!dibuja || !W) return;
      c.setTransform(dpr * u, 0, 0, dpr * u, 0, (H - (movil() ? 0 : 8)) * dpr); c.clearRect(0, -H / u - 10, W / u + 1, H / u + 40); c.lineCap = c.lineJoin = 'round';
      if (!movil()) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(0, 0, W / u, .6); }
      toques = toques.filter(function (k) { return t - k.t < 1.6; }); dibuja(c, t, toques);
    }
    function movil() { return W > 0 && H < 140; }
    function preparar() {
      var nuevo = escenaDe(document.body.getAttribute('data-tema'), document.body.getAttribute('data-campana')), w = 0, h = 0, cambia = nuevo !== tema;
      st.hidden = !nuevo; if (st.hidden) { tema = nuevo; dibuja = null; return; }
      w = cv.clientWidth; h = cv.clientHeight; if (!w || !h) return;
      if (!cambia && w === W && h === H) return;
      W = w; H = h; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); u = movil() ? H / 92 : H / 100;
      if (cambia) { t = 0; toques = []; } tema = nuevo; dibuja = ESCENAS[tema](W / u);
      if (parado()) { t = Math.max(t, POSE[tema]); pintar(); } else arrancar();
    }
    function parado() { return pausa || (quieto && quieto.matches); }
    function cuadro(ahora) {
      pedido = 0; if (!dibuja || parado() || !visible || document.hidden) return;
      pedido = requestAnimationFrame(cuadro); if (sencillo && ahora - antes < 30) return;
      t += Math.min(.05, Math.max(0, (ahora - antes) / 1000)); antes = ahora; pintar();
    }
    function arrancar() { if (!pedido && dibuja && !parado() && visible && !document.hidden) { antes = performance.now(); pedido = requestAnimationFrame(cuadro); } }
    function verPausa() { bot.setAttribute('aria-pressed', String(pausa)); bot.setAttribute('aria-label', pausa ? 'Reanudar la animación' : 'Pausar la animación'); }
    bot.addEventListener('click', function () { pausa = !pausa; try { localStorage.setItem('ms_escena', pausa ? 'pausa' : 'viva'); } catch (e) {} verPausa(); arrancar(); });
    cv.addEventListener('click', function (e) { if (parado()) return; var r = cv.getBoundingClientRect(); toques.push({ x: (e.clientX - r.left) / u, y: (e.clientY - r.bottom) / u, t: t, n: nToque++ }); });
    document.addEventListener('visibilitychange', arrancar);
    if (window.IntersectionObserver) new IntersectionObserver(function (l) { visible = l[l.length - 1].isIntersecting; arrancar(); }).observe(st);
    if (window.ResizeObserver) new ResizeObserver(preparar).observe(st); else window.addEventListener('resize', preparar);
    if (window.MutationObserver) new MutationObserver(preparar).observe(document.body, { attributes: true, attributeFilter: ['data-tema', 'data-campana'] });
    if (quieto && quieto.addEventListener) quieto.addEventListener('change', function () { if (parado()) { t = Math.max(t, POSE[tema] || 0); pintar(); } arrancar(); });
    verPausa(); preparar();
    // Para las pruebas y los videos: detener el reloj y pedir un instante exacto
    esc = { ir: function (s) { pausa = true; t = s; pintar(); }, tocar: function (x, y) { toques.push({ x: x, y: y, t: t, n: nToque++ }); }, tema: function () { return tema; }, pose: function () { return POSE[tema]; } };
    return esc;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();

  return { ESCENAS: ESCENAS, POSE: POSE, escenaDe: escenaDe, escena: function () { return esc; }, dibujos: { lazo: lazo, marranito: marranito, moneda: moneda, corazon: corazon, cayena: cayena, mariposa: mariposa, vueltiao: vueltiao, nevera: nevera, lavadora: lavadora, tele: tele, ventilador: ventilador } };
})();
