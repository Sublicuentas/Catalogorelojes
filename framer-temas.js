/* Sublicuentas · Temas para el sitio de Framer (claro / oscuro) + decoración navideña.
   Se carga desde Framer → Site Settings → Custom Code → End of <body>:
   <script src="https://catalogo.imitatiko.lat/framer-temas.js" defer></script>
   El sitio está diseñado en oscuro; el tema claro se arma recoloreando en vivo los fondos
   oscuros, textos claros y bordes. Las fotos, banners con imagen y botones rojos no se tocan. */
(function () {
  'use strict';
  if (window.__subliTemas) return;
  window.__subliTemas = true;

  var KEY_TEMA = 'subli-tema';
  var KEY_NAV = 'subli-navidad';
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- Colores ---------- */
  var CLARO = {
    fondo: '#ffffff',      // fondos casi negros (página, header, secciones)
    tarjeta: '#f5f5f6',    // tarjetas (#1c-#2a)
    control: '#ebebee',    // chips, inputs, botones grises (#2a-#46)
    texto: '#16161a',
    textoSuave: '#55555f',
    borde: '#e2e2e6'
  };

  function parseRGB(str) {
    if (!str) return null;
    var m = str.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function lum(c) { return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; }
  function sat(c) {
    var mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
    return mx === 0 ? 0 : (mx - mn) / mx;
  }
  function esGris(c) { return sat(c) < 0.18; }

  /* ---------- Estado ---------- */
  var claro = false;
  var programado = false;

  /* Se marca cada elemento con un atributo data-sb-*; una hoja de estilos activa solo en
     html[data-subli-tema="claro"] pone los colores. Framer/React reescriben style y class al
     cambiar de variante, pero no tocan estos atributos, así que el tema no se pierde. */
  var ATTR = { 'background-color': 'data-sb-bg', 'color': 'data-sb-c', 'border-color': 'data-sb-b', 'fill': 'data-sb-f', 'stroke': 'data-sb-s' };
  function poner(el, prop, valor) {
    if (el.getAttribute(ATTR[prop]) !== valor) el.setAttribute(ATTR[prop], valor);
  }

  function esPropio(el) { return el.closest && el.closest('#subli-temas-ui, #subli-nieve, #subli-luces'); }

  /* ¿El elemento es un recuadro de logo (fondo oscuro con una imagen dentro)? Se deja oscuro:
     los logos de las apps están pensados para fondo oscuro. */
  function esRecuadroDeImagen(el) {
    if (el.children.length > 3) return false;
    if ((el.textContent || '').trim().length > 1) return false; // tiene texto: es una tarjeta, no un recuadro de logo
    for (var i = 0; i < el.children.length; i++) {
      var t = el.children[i].tagName;
      if (t === 'IMG' || t === 'PICTURE' || t === 'VIDEO') return true;
    }
    return false;
  }

  /* Solo se recolorea el texto de elementos que tienen texto propio: si se pinta un contenedor,
     el color se hereda a tarjetas que pueden seguir oscuras. */
  function tieneTextoPropio(el) {
    var tg = el.tagName;
    if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA' || tg === 'BUTTON' || tg === 'OPTION') return true;
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    }
    return false;
  }

  /* ¿Tiene una foto (o capa sobre foto) posicionada que lo cubre casi todo? Ej.: el banner del
     inicio, que es una <img> absoluta detrás del texto. Entonces su texto se deja como está. */
  function tieneFotoDeFondo(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 80) return false;
    var area = r.width * r.height, cand = [];
    for (var i = 0; i < el.children.length; i++) {
      cand.push(el.children[i]);
      var c = el.children[i].children;
      for (var j = 0; j < c.length && j < 6; j++) cand.push(c[j]);
    }
    for (var k = 0; k < cand.length; k++) {
      var h = cand[k], tag = h.tagName;
      var cs = getComputedStyle(h);
      if (cs.position !== 'absolute' && cs.position !== 'fixed' && tag !== 'IMG' && tag !== 'VIDEO') continue;
      var esFoto = tag === 'IMG' || tag === 'VIDEO' || tag === 'PICTURE' ||
        (cs.backgroundImage && /url\(/.test(cs.backgroundImage)) ||
        (h.children.length <= 2 && h.querySelector && h.querySelector(':scope > img, :scope > picture, :scope > video'));
      if (!esFoto) continue;
      var hr = h.getBoundingClientRect();
      var w = Math.min(hr.right, r.right) - Math.max(hr.left, r.left);
      var hh = Math.min(hr.bottom, r.bottom) - Math.max(hr.top, r.top);
      if (w > 0 && hh > 0 && (w * hh) / area > 0.7) return true;
    }
    return false;
  }

  /* Clasifica el fondo propio del elemento: 'imagen', 'oscuro', 'claro-o-color', o null (transparente). */
  function fondoDe(el) {
    if (el.__subliFondo !== undefined) return el.__subliFondo;
    if (el.hasAttribute('data-sb-bg')) { el.__subliFondo = 'oscuro'; return 'oscuro'; }
    var cs = getComputedStyle(el), tipo = null;
    if (el !== document.body && el !== document.documentElement && tieneFotoDeFondo(el)) { el.__subliFondo = 'imagen'; return 'imagen'; }
    if (cs.backgroundImage && cs.backgroundImage !== 'none') tipo = 'imagen'; // foto o degradado: su texto se deja
    else if (el.tagName === 'IMG' || el.tagName === 'VIDEO' || el.tagName === 'CANVAS') tipo = 'imagen';
    else {
      var c = parseRGB(cs.backgroundColor);
      if (c && c.a > 0.45) {
        var oscuroGris = lum(c) < 0.3 && esGris(c);
        // capa oscura semitransparente (sombra sobre una foto): se deja y su texto sigue claro
        var esCapa = (cs.position === 'absolute' || cs.position === 'fixed') && parseFloat(cs.opacity) < 0.95;
        if (oscuroGris && (c.a < 0.92 || esCapa)) tipo = 'imagen';
        else tipo = oscuroGris ? 'oscuro' : 'claro-o-color';
      }
    }
    el.__subliFondo = tipo;
    return tipo;
  }

  /* Fondo efectivo detrás de un elemento (subiendo por los padres). */
  function fondoEfectivo(el) {
    var n = el;
    while (n && n.nodeType === 1) {
      var t = fondoDe(n);
      if (t) return { tipo: t, el: n };
      n = n.parentElement;
    }
    return { tipo: 'oscuro', el: document.body };
  }

  function recolorear(el) {
    if (esPropio(el)) return;
    var tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IMG' || tag === 'VIDEO' || tag === 'CANVAS' || tag === 'IFRAME') return;
    var cs = getComputedStyle(el);

    // 1) Fondo propio oscuro → claro
    var bg = parseRGB(cs.backgroundColor);
    var fondoPropio = fondoDe(el);
    var yaPintado = el.hasAttribute('data-sb-bg');
    if (yaPintado && el !== document.body && el !== document.documentElement && tieneFotoDeFondo(el)) { el.removeAttribute('data-sb-bg'); yaPintado = false; fondoPropio = 'imagen'; el.__subliFondo = 'imagen'; }
    if (fondoPropio === 'oscuro' && bg && !yaPintado && !esRecuadroDeImagen(el)) {
      var L = lum(bg);
      var nuevo = L < 0.105 ? 'fondo' : (L < 0.17 ? 'tarjeta' : 'control');
      poner(el, 'background-color', nuevo);
    }

    // 2) Texto claro sobre algo que ahora es claro → oscuro
    var detras = fondoEfectivo(el);
    var detrasAhoraClaro = detras.tipo === 'oscuro' && !esRecuadroDeImagen(detras.el);
    if (detrasAhoraClaro) {
      var fg = (el.hasAttribute('data-sb-c') || !tieneTextoPropio(el)) ? null : parseRGB(cs.color);
      if (fg && fg.a > 0.2 && esGris(fg)) {
        var lf = lum(fg);
        if (lf > 0.72) poner(el, 'color', 'texto');
        else if (lf > 0.38) poner(el, 'color', 'suave');
      }
      // íconos SVG blancos (menú hamburguesa, flechas)
      if (tag === 'svg' || tag === 'path' || tag === 'circle' || tag === 'rect' || tag === 'line' || tag === 'polyline' || tag === 'polygon') {
        ['fill', 'stroke'].forEach(function (p) {
          if (el.hasAttribute(ATTR[p])) return;
          var v = parseRGB(cs[p]);
          if (v && v.a > 0.2 && esGris(v) && lum(v) > 0.72) poner(el, p, 'texto');
        });
      }
    }

    // 3) Bordes oscuros → gris claro
    if (cs.borderTopWidth !== '0px' || cs.borderBottomWidth !== '0px' || cs.borderLeftWidth !== '0px') {
      var bc = el.hasAttribute('data-sb-b') ? null : (parseRGB(cs.borderTopColor) || parseRGB(cs.borderLeftColor));
      if (bc && bc.a > 0.2 && esGris(bc) && lum(bc) < 0.45) poner(el, 'border-color', 'borde');
    }
    // Separadores hechos con box-shadow inset oscuro: se dejan; el contraste ya cambia.
  }

  function pasada(raiz) {
    if (!claro) return;
    var lista = (raiz || document.body).querySelectorAll('*');
    // pasada completa: se vuelve a clasificar todo (al cargar, las tarjetas aún no tienen su tamaño final)
    if (!raiz) { for (var z = 0; z < lista.length; z++) lista[z].__subliFondo = undefined; }
    if (raiz && raiz.nodeType === 1) recolorear(raiz);
    for (var i = 0; i < lista.length; i++) recolorear(lista[i]);
    // html/body
    [document.documentElement, document.body].forEach(function (el) { poner(el, 'background-color', 'fondo'); });
  }

  var pendientes = new Set();
  function programar(nodo) {
    if (!claro) return;
    if (nodo) pendientes.add(nodo);
    if (programado) return;
    programado = true;
    requestAnimationFrame(function () {
      programado = false;
      var nodos = Array.from(pendientes);
      pendientes.clear();
      if (!nodos.length) { pasada(); return; }
      nodos.forEach(function (n) {
        if (n.isConnected) {
          // invalida la caché del nodo nuevo y sus hijos
          n.__subliFondo = undefined;
          n.querySelectorAll && n.querySelectorAll('*').forEach(function (h) { h.__subliFondo = undefined; });
          pasada(n);
        }
      });
    });
  }

  var observador = new MutationObserver(function (muts) {
    if (!claro) return;
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'childList') {
        m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && !esPropio(n)) programar(n); });
      } else if (m.type === 'attributes' && m.target.nodeType === 1 && !esPropio(m.target)) {
        // Framer cambia clases/estilos al pasar entre pantallas o al hacer hover
        if (m.attributeName === 'class') programar(m.target);
      }
    }
  });

  function aplicarTema(modo) {
    claro = modo === 'claro';
    document.documentElement.setAttribute('data-subli-tema', modo);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = claro ? '#ffffff' : '#171717';
    if (claro) {
      pasada();
      // Framer termina de montar componentes de código después de la carga
      setTimeout(function () { pasada(); }, 600);
      setTimeout(function () { pasada(); }, 1800);
      observador.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    } else {
      observador.disconnect();
    }
    actualizarUI();
  }

  /* ---------- Navidad ---------- */
  function temporadaNavidad() {
    var d = new Date(), m = d.getMonth(), dia = d.getDate();
    return (m === 11) || (m === 0 && dia <= 6); // diciembre al 6 de enero
  }
  var nieveAnim = null;
  function iniciarNieve() {
    if (document.getElementById('subli-nieve')) return;
    var reducir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cv = document.createElement('canvas');
    cv.id = 'subli-nieve';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), copos = [];
    function medir() {
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(70, Math.max(28, W / 18)));
      while (copos.length < n) copos.push(nuevo(true));
      copos.length = n;
    }
    function nuevo(inicio) {
      return { x: Math.random() * W, y: inicio ? Math.random() * H : -6, r: 1 + Math.random() * 2.4,
        v: 0.35 + Math.random() * 0.9, o: Math.random() * Math.PI * 2, a: 0.55 + Math.random() * 0.4 };
    }
    function dibujar() {
      ctx.clearRect(0, 0, W, H);
      var colorCopo = claro ? '160,196,230' : '255,255,255';
      for (var i = 0; i < copos.length; i++) {
        var c = copos[i];
        if (!reducir) { c.y += c.v; c.o += 0.012; c.x += Math.sin(c.o) * 0.35; }
        if (c.y > H + 6) copos[i] = c = nuevo(false);
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + colorCopo + ',' + c.a + ')';
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reducir) nieveAnim = requestAnimationFrame(dibujar);
    }
    medir();
    addEventListener('resize', medir);
    dibujar();
    cv.__medir = medir;
  }
  function pararNieve() {
    if (nieveAnim) cancelAnimationFrame(nieveAnim);
    nieveAnim = null;
    var cv = document.getElementById('subli-nieve');
    if (cv) { removeEventListener('resize', cv.__medir); cv.remove(); }
  }
  function luces(on) {
    var ya = document.getElementById('subli-luces');
    if (!on) { if (ya) ya.remove(); return; }
    if (ya) return;
    var tira = document.createElement('div');
    tira.id = 'subli-luces';
    tira.setAttribute('aria-hidden', 'true');
    var colores = ['#E2231A', '#1FA34A', '#F5B800', '#2F7DE1'];
    var n = Math.ceil(innerWidth / 34) + 2, html = '';
    for (var i = 0; i < n; i++) html += '<span style="--c:' + colores[i % 4] + ';--d:' + (i % 4) * 0.35 + 's"></span>';
    tira.innerHTML = html;
    document.body.appendChild(tira);
  }
  function aplicarNavidad(on) {
    document.documentElement.setAttribute('data-subli-navidad', on ? 'si' : 'no');
    if (on) { iniciarNieve(); luces(true); } else { pararNieve(); luces(false); }
    actualizarUI();
  }

  /* ---------- Interfaz (botón flotante) ---------- */
  var T = 'html[data-subli-tema="claro"] ';
  var cssTema =
    T + '[data-sb-bg="fondo"]{background-color:' + CLARO.fondo + '!important}' +
    T + '[data-sb-bg="tarjeta"]{background-color:' + CLARO.tarjeta + '!important}' +
    T + '[data-sb-bg="control"]{background-color:' + CLARO.control + '!important}' +
    T + '[data-sb-c="texto"]{color:' + CLARO.texto + '!important}' +
    T + '[data-sb-c="suave"]{color:' + CLARO.textoSuave + '!important}' +
    T + '[data-sb-c]::placeholder{color:' + CLARO.textoSuave + '!important;opacity:1}' +
    T + 'select[data-sb-c] option{color:' + CLARO.texto + ';background:#fff}' +
    T + '[data-sb-b]{border-color:' + CLARO.borde + '!important}' +
    T + '[data-sb-f]{fill:' + CLARO.texto + '!important}' +
    T + '[data-sb-s]{stroke:' + CLARO.texto + '!important}';
  var css = cssTema +
    '#subli-temas-ui{position:fixed;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:2147483000;display:flex;gap:6px;padding:5px;border-radius:999px;background:#ffffff;border:1px solid #e2e2e6;box-shadow:0 4px 14px rgba(0,0,0,.18);font-family:Inter,system-ui,Arial,sans-serif}' +
    'html[data-subli-tema="oscuro"] #subli-temas-ui{background:#1f1f22;border-color:#3a3a40}' +
    '#subli-temas-ui button{all:unset;box-sizing:border-box;width:38px;height:38px;border-radius:999px;display:grid;place-items:center;cursor:pointer;font-size:18px;line-height:1;color:#16161a}' +
    'html[data-subli-tema="oscuro"] #subli-temas-ui button{color:#f4f4f5}' +
    '#subli-temas-ui button[aria-pressed="true"]{background:#E2231A;color:#fff!important}' +
    '#subli-temas-ui button:focus-visible{outline:2px solid #E2231A;outline-offset:2px}' +
    '#subli-temas-ui svg{width:19px;height:19px}' +
    '@media (min-width:900px){#subli-temas-ui{bottom:20px;right:20px}}' +
    '#subli-nieve{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482000}' +
    '#subli-luces{position:fixed;left:0;right:0;top:0;height:16px;pointer-events:none;z-index:2147482500;display:flex;justify-content:space-between;padding:0 6px;border-top:2px solid #2b5d34}' +
    '#subli-luces span{width:8px;height:11px;margin-top:2px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;background:var(--c);box-shadow:0 0 6px var(--c);animation:subliBrillo 1.4s ease-in-out infinite;animation-delay:var(--d)}' +
    '@keyframes subliBrillo{0%,100%{opacity:1}50%{opacity:.35}}' +
    '@media (prefers-reduced-motion:reduce){#subli-luces span{animation:none}}';

  var iconoSol = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
  var iconoLuna = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  var iconoCopo = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5M3.6 10.4l3.6-1-1-3.6M20.4 13.6l-3.6 1 1 3.6M3.6 13.6l3.6 1-1 3.6M20.4 10.4l-3.6-1 1-3.6"/></svg>';

  var ui;
  function crearUI() {
    var st = document.createElement('style');
    st.id = 'subli-temas-css';
    st.textContent = css;
    document.head.appendChild(st);
    ui = document.createElement('div');
    ui.id = 'subli-temas-ui';
    ui.setAttribute('role', 'group');
    ui.setAttribute('aria-label', 'Apariencia del sitio');
    ui.innerHTML =
      '<button type="button" data-t="claro" aria-label="Tema claro" title="Tema claro">' + iconoSol + '</button>' +
      '<button type="button" data-t="oscuro" aria-label="Tema oscuro" title="Tema oscuro">' + iconoLuna + '</button>' +
      (temporadaNavidad() ? '<button type="button" data-n="1" aria-label="Decoración navideña" title="Decoración navideña">' + iconoCopo + '</button>' : '');
    ui.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.t) { store.set(KEY_TEMA, b.dataset.t); aplicarTema(b.dataset.t); }
      if (b.dataset.n) {
        var on = document.documentElement.getAttribute('data-subli-navidad') !== 'si';
        store.set(KEY_NAV, on ? 'si' : 'no');
        aplicarNavidad(on);
      }
    });
    document.body.appendChild(ui);
  }
  function actualizarUI() {
    if (!ui) return;
    ui.querySelectorAll('button[data-t]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.t === (claro ? 'claro' : 'oscuro')));
    });
    var bn = ui.querySelector('button[data-n]');
    if (bn) bn.setAttribute('aria-pressed', String(document.documentElement.getAttribute('data-subli-navidad') === 'si'));
  }

  function iniciar() {
    crearUI();
    var tema = store.get(KEY_TEMA) || 'claro';
    aplicarTema(tema === 'oscuro' ? 'oscuro' : 'claro');
    var nav = store.get(KEY_NAV);
    aplicarNavidad(temporadaNavidad() && nav !== 'no');
    // Framer navega entre páginas sin recargar: repasar al cambiar de ruta
    var ultima = location.pathname + location.search;
    setInterval(function () {
      var ahora = location.pathname + location.search;
      if (ahora !== ultima) { ultima = ahora; if (claro) { setTimeout(pasada, 300); setTimeout(pasada, 1200); } }
    }, 400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
