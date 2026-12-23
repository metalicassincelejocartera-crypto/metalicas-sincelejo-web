/* Escenas de temporada de la portada. Cada temporada tiene su propia historia, no las mismas partículas con otro color:
     navidad  la cuadra se enciende casa por casa y un motocarro entrega electrodomésticos con moño
     prima    la alcancía de marranito se llena y salta
     black    avisos de neón de electrodomésticos que prenden, parpadean y se mueven por cuadros
     madre    ollas que se destapan, cayenas que crecen y mariposas amarillas
     padre    papá con sombrero vueltiao en la mecedora viendo el partido
     amistad  dos cajas de amigo secreto que se mandan regalos con globos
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
  var CARGAS = [function (c) { nevera(c); caja(c, -1.3, -40, 2.6, 39, 0, '#E4131F'); lazo(c, 0, -40.5, .95, '#FF3B46', '#B50D18'); },
    function (c) { lavadora(c, .3); caja(c, -1.3, -25, 2.6, 7.4, 0, '#E4131F'); lazo(c, 0, -25.5, 1, '#FF3B46', '#B50D18'); },
    function (c) { tele(c); caja(c, -1.3, -25, 2.6, 21, 0, '#E4131F'); lazo(c, 0, -25.5, 1, '#FF3B46', '#B50D18'); }];
  function navidad(W, invitado) {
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
      if (invitado) invitado(c, q, para, false);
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
      if (invitado) invitado(c, q, para, true);
      // un toque lanza un volador
      toques.forEach(function (k) { var e = t - k.t, a = lim(1 - e / 1.3); for (var i = 0; i < 18; i++) { var g = i * DPI / 18, r = 26 * sale(lim(e / .9)) * (i % 2 ? 1 : .62), L = LUCES[(i % 2) + (k.n % 4)]; c.globalAlpha = 1; halo(c, k.x + Math.cos(g) * r, k.y + Math.sin(g) * r + e * e * 9, 5, L[0], a); c.globalAlpha = a; bola(c, k.x + Math.cos(g) * r, k.y + Math.sin(g) * r + e * e * 9, 1, '#fff'); } c.globalAlpha = 1; });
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
    return navidad(W, function (c, q, para, frente) {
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
      var q = t % CICLO, dentro = 0, ap = 0, i;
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
    var hay = [], total = 0, i = 0, orden = [0, 1, 2, 3, 4], alto = W < 330 ? 1.15 : 1.18;
    orden.forEach(function (k) { if (total + AVISOS[k].w * alto <= W) { hay.push(AVISOS[k]); total += AVISOS[k].w * alto; } });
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
  function madre(W) {
    var n = Math.max(3, Math.round(W / 74)), ollas = [], COL = [['#D9DEE6', '#AEB7C4'], ['#F2B134', '#C98610'], ['#4FB6A8', '#2E8579'], ['#EC6A5E', '#B8433A']];
    for (var i = 0; i < n; i++) { var x = (i + .5) * W / n, tallos = []; for (var j = 0; j < 4; j++) tallos.push({ d: (j - 1.5) * 9.5 + (azar(i * 9 + j) - .5) * 4, h: 27 + azar(i * 5 + j * 3 + 1) * (j === 1 || j === 2 ? 34 : 17), r: 7 + azar(i + j * 7) * 3.2, tipo: (i + j) % 3 === 2 ? 'm' : 'c', a: 1 + i * .32 + j * .22 }); ollas.push({ x: x, w: 15 + (i % 2) * 2.5, h: 15 + azar(i + 4) * 5, c: COL[i % 4], t: tallos, a: .25 + i * .3 }); }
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
        if (!manda && q > 5.3 && q < 7) for (var h = 0; h < 7; h++) { var e = q - 5.35 - h * .06; if (e > 0) { c.globalAlpha = lim(1.5 - e); corazon(c, b[0] + (h - 3) * 8 * sale(lim(e)), -46 - 34 * sale(lim(e / 1.3)) - (h % 3) * 5, 2.6 + (h % 2), h % 2 ? '#FFD21F' : '#FF8AC4'); c.globalAlpha = 1; } }
      });
      toques.forEach(function (k) { var e = t - k.t; for (var i = 0; i < 6; i++) { c.globalAlpha = lim(1.2 - e); corazon(c, k.x + Math.cos(i) * 22 * sale(lim(e)), k.y - 26 * e + Math.sin(i * 2) * 12 * e, 3, i % 2 ? '#FFD21F' : '#FF8AC4'); } c.globalAlpha = 1; });
    };
  }

  // Diciembre junta dos campañas: con la prima de diciembre la cuadra navideña lleva además la alcancía
  var ESCENAS = { navidad: navidad, 'navidad-prima': navidadPrima, prima: prima, black: black, madre: madre, padre: padre, amistad: amistad };
  // Instante que se ve quieto con «reducir movimiento» o en pausa
  var POSE = { navidad: 5.6, 'navidad-prima': 5.6, prima: 4.2, black: 4.4, madre: 8, padre: 6.1, amistad: 3 };
  function escenaDe(tema, campana) { return tema === 'navidad' && campana === 'prima-diciembre' ? 'navidad-prima' : ESCENAS[tema] ? tema : ''; }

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
