/* Página principal: enlaces, cabecera, parallax y pase de abordar */
(function () {
  var C = window.TE_CONFIG || {};
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- WhatsApp, Instagram y textos (se editan en el panel, en Mi negocio) ---------- */
  function aplicarNegocio() {
    var wa = (C.WHATSAPP || "").replace(/\D/g, "");
    var ig = "https://www.instagram.com/" + (C.INSTAGRAM || "travelexpertgt") + "/";
    var T = C.TEXTOS || {};
    document.querySelectorAll("[data-wa]").forEach(function (a) {
      var msg = T[a.getAttribute("data-wa-msj")] || a.getAttribute("data-wa") || "";
      // Sin número configurado, mandamos a Instagram para no dejar un botón roto
      a.href = wa ? "https://wa.me/" + wa + "?text=" + encodeURIComponent(msg) : ig;
      a.target = "_blank";
      a.rel = "noopener";
    });
    document.querySelectorAll("[data-ig]").forEach(function (a) { a.href = ig; });
    document.querySelectorAll("[data-texto]").forEach(function (el) {
      var t = T[el.getAttribute("data-texto")];
      if (t) el.textContent = t;
    });
    document.querySelectorAll("[data-cifra]").forEach(function (el) {
      var t = T[el.getAttribute("data-cifra")];
      if (!t) return;
      var m = String(t).match(/^(\d+)(.*)$/);
      el.setAttribute("data-cuenta", m ? m[1] : t);
      el.setAttribute("data-sufijo", m ? m[2] : "");
      el.textContent = t;
    });
  }
  if (window.TE && TE.sitio) TE.sitio.alCambiar(aplicarNegocio); else aplicarNegocio();
  document.querySelectorAll("[data-anio]").forEach(function (s) { s.textContent = new Date().getFullYear(); });

  /* ---------- Menú de celular ---------- */
  var cabMenu = document.querySelector("[data-cabecera]");
  var botonMenu = document.querySelector("[data-menu-boton]");
  if (cabMenu && botonMenu) {
    var cerrarMenu = function () {
      cabMenu.classList.remove("cabecera--abierta");
      botonMenu.setAttribute("aria-expanded", "false");
      botonMenu.setAttribute("aria-label", "Abrir menú");
    };
    botonMenu.addEventListener("click", function () {
      var abierto = cabMenu.classList.toggle("cabecera--abierta");
      botonMenu.setAttribute("aria-expanded", abierto ? "true" : "false");
      botonMenu.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
    });
    cabMenu.querySelectorAll(".menu__links a").forEach(function (a) { a.addEventListener("click", cerrarMenu); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarMenu(); });
    document.addEventListener("click", function (e) { if (!cabMenu.contains(e.target)) cerrarMenu(); });
  }

  /* ---------- Cabecera y parallax de la foto ---------- */
  var cab = document.querySelector("[data-cabecera]");
  var foto = document.querySelector("[data-parallax]");
  var pendiente = false;
  function alDesplazar() {
    var y = window.scrollY || 0;
    if (cab) cab.classList.toggle("cabecera--solida", y > 24);
    if (foto && !sinMovimiento && y < window.innerHeight * 1.2) {
      foto.style.transform = "translate3d(0," + (y * 0.28).toFixed(1) + "px,0)";
    }
    pendiente = false;
  }
  window.addEventListener("scroll", function () {
    if (!pendiente) { pendiente = true; requestAnimationFrame(alDesplazar); }
  }, { passive: true });
  alDesplazar();

  /* ---------- Código de barras del talón ---------- */
  var barras = document.querySelector("[data-barras]");
  if (barras) {
    var semilla = 7, x = 0, svg = "";
    function azar() { semilla = (semilla * 9301 + 49297) % 233280; return semilla / 233280; }
    while (x < 120) {
      var ancho = 0.8 + Math.floor(azar() * 4) * 0.8;
      if (azar() > 0.35) svg += '<rect x="' + x.toFixed(1) + '" y="0" width="' + ancho.toFixed(1) + '" height="34" fill="currentColor"/>';
      x += ancho + 0.8;
    }
    barras.innerHTML = svg;
  }

  /* ---------- Destino tipo pantalla de aeropuerto ---------- */
  var flap = document.querySelector("[data-flap]");
  var ciudad = document.querySelector("[data-flap-ciudad]");
  var DESTINOS = [
    ["CUN", "Cancún"], ["MAD", "Madrid"], ["JFK", "Nueva York"], ["BOG", "Bogotá"],
    ["CDG", "París"], ["LIM", "Lima"], ["MIA", "Miami"], ["NRT", "Tokio"],
    ["SJO", "San José"], ["???", "A donde quieras ir"]
  ];
  var LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function girar(celda, final, retraso) {
    var pasos = 5 + Math.floor(Math.random() * 3);
    for (var p = 0; p <= pasos; p++) {
      (function (p) {
        setTimeout(function () {
          celda.textContent = p === pasos ? final : LETRAS[Math.floor(Math.random() * LETRAS.length)];
          celda.classList.remove("gira"); void celda.offsetWidth; celda.classList.add("gira");
        }, retraso + p * 70);
      })(p);
    }
  }
  if (flap && ciudad && !sinMovimiento) {
    var celdas = flap.querySelectorAll("span");
    var indice = 0;
    setInterval(function () {
      if (document.hidden) return;
      var d = DESTINOS[indice++ % DESTINOS.length];
      ciudad.style.opacity = 0;
      for (var i = 0; i < celdas.length; i++) girar(celdas[i], d[0][i], i * 110);
      setTimeout(function () { ciudad.textContent = d[1]; ciudad.style.opacity = 1; }, 650);
    }, 2800);
  }

  /* ---------- Inclinación 3D del pase con el mouse ---------- */
  var pase = document.querySelector("[data-pase]");
  if (pase && !sinMovimiento && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    pase.addEventListener("pointermove", function (e) {
      var r = pase.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      pase.classList.add("pase--activo");
      pase.style.setProperty("--ry", ((px - 0.5) * 12).toFixed(2) + "deg");
      pase.style.setProperty("--rx", ((0.5 - py) * 10).toFixed(2) + "deg");
      pase.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      pase.style.setProperty("--my", (py * 100).toFixed(1) + "%");
    });
    pase.addEventListener("pointerleave", function () {
      pase.classList.remove("pase--activo");
      pase.style.setProperty("--rx", "0deg");
      pase.style.setProperty("--ry", "0deg");
    });
  }
  /* ---------- Servicios en celular: acordeón (una abierta a la vez) ---------- */
  var tarjetasSrv = Array.prototype.slice.call(document.querySelectorAll(".srv-rejilla .srv"));
  if (tarjetasSrv.length) {
    var abrirSrv = function (card, desplazar) {
      tarjetasSrv.forEach(function (t) {
        var abierta = t === card;
        t.classList.toggle("srv--abierta", abierta);
        var b = t.querySelector(".srv__abrir");
        b.setAttribute("aria-expanded", abierta ? "true" : "false");
        b.setAttribute("aria-label", (abierta ? "Cerrar " : "Ver ") + t.querySelector("h3").textContent.trim());
      });
      if (card && desplazar) {
        setTimeout(function () { card.scrollIntoView({ behavior: sinMovimiento ? "auto" : "smooth", block: "start" }); }, 60);
      }
    };
    tarjetasSrv.forEach(function (card, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "srv__abrir";
      card.insertBefore(b, card.firstChild);
      b.addEventListener("click", function () {
        abrirSrv(card.classList.contains("srv--abierta") ? null : card, true);
      });
    });
    abrirSrv(tarjetasSrv[0], false);
  }

  /* ---------- Aparecer al bajar ---------- */
  var revelables = document.querySelectorAll("[data-revelar]");
  if (!sinMovimiento && "IntersectionObserver" in window && revelables.length) {
    document.documentElement.classList.add("js-revelar");
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    revelables.forEach(function (el) { obs.observe(el); });
  }

  /* Si falta una foto, se queda el degradado de marca en su lugar */
  document.querySelectorAll(".srv__foto img").forEach(function (img) {
    var ocultar = function () { img.style.visibility = "hidden"; };
    img.addEventListener("error", ocultar);
    if (img.complete && img.naturalWidth === 0) ocultar();
  });
  /* ---------- Inclinación 3D de las tarjetas de servicios ---------- */
  if (!sinMovimiento && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".srv").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        if (window.innerWidth <= 680) return; // en el carrusel de celular no se inclina
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.add("srv--inclinada");
        card.style.setProperty("--ry", ((px - 0.5) * 7).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - py) * 6).toFixed(2) + "deg");
        card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      });
      card.addEventListener("pointerleave", function () {
        card.classList.remove("srv--inclinada");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }
  /* ---------- Cómo funciona: pasos que avanzan solos o al tocarlos ---------- */
  var como = document.querySelector("[data-como]");
  if (como) {
    var tabs = Array.prototype.slice.call(como.querySelectorAll(".como__paso"));
    var ruta = como.querySelector(".como__ruta");
    var actual = 0, visible = false, tocado = false;

    function activar(n, enfocar) {
      var anterior = actual;
      actual = (n + tabs.length) % tabs.length;
      tabs.forEach(function (t, i) {
        var si = i === actual;
        t.setAttribute("aria-selected", si ? "true" : "false");
        t.tabIndex = si ? 0 : -1;
        t.classList.toggle("como__paso--hecho", i < actual);
        document.getElementById(t.getAttribute("aria-controls")).hidden = !si;
      });
      ruta.style.setProperty("--avance", (actual / (tabs.length - 1)).toFixed(3));
      if (anterior !== actual && !sinMovimiento) {
        como.classList.remove("como--viajando"); void como.offsetWidth; como.classList.add("como--viajando");
      }
      if (enfocar) tabs[actual].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { tocado = true; activar(i); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); tocado = true; activar(actual + 1, true); }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); tocado = true; activar(actual - 1, true); }
        if (e.key === "Home") { e.preventDefault(); activar(0, true); }
        if (e.key === "End") { e.preventDefault(); activar(tabs.length - 1, true); }
      });
      // al terminar la barra de tiempo del paso, pasa al siguiente
      t.querySelector(".como__barra i").addEventListener("animationend", function () {
        if (i === actual && visible) activar(actual + 1);
      });
    });
    activar(0);

    if (!sinMovimiento) {
      como.classList.add("como--auto");
      // pausa mientras el mouse o el teclado están dentro, y cuando no se ve la sección
      como.addEventListener("pointerenter", function () { como.classList.add("como--pausa"); });
      como.addEventListener("pointerleave", function () { if (!como.contains(document.activeElement)) como.classList.remove("como--pausa"); });
      como.addEventListener("focusin", function () { como.classList.add("como--pausa"); });
      como.addEventListener("focusout", function () { if (!como.matches(":hover")) como.classList.remove("como--pausa"); });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (e) {
          visible = e[0].isIntersecting;
          como.classList.toggle("como--fuera", !visible);
          if (visible && !tocado) activar(actual);
        }, { threshold: 0.35 }).observe(como);
      } else { visible = true; }
    }
  }
  /* ---------- Tu cotización: el teléfono recorre la cotización ---------- */
  var cot = document.querySelector("[data-cot]");
  if (cot) {
    var tel = cot.querySelector(".tel");
    var scroller = cot.querySelector(".tel__scroll");
    var pantalla = cot.querySelector(".tel__pantalla");
    var botones = Array.prototype.slice.call(cot.querySelectorAll("[data-etapa-btn]"));
    var destinos = [null, ".mq__precio", ".mq__precio", ".mq__boton"];
    var etapa = -1;

    function moverA(e) {
      if (e === etapa) return;
      etapa = e;
      cot.setAttribute("data-etapa", e);
      botones.forEach(function (b, i) {
        if (i === e) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
      var y = 0;
      if (destinos[e]) {
        var el = scroller.querySelector(destinos[e]);
        var max = scroller.offsetHeight - pantalla.clientHeight;
        y = Math.min(max, Math.max(0, el.offsetTop - 140));
      }
      scroller.style.setProperty("--y", (-y) + "px");
    }
    moverA(0);

    // Las etapas cambian solas mientras la sección está a la vista (sin atrapar el scroll).
    // Al tocar una etapa se muestra esa y el ciclo vuelve a empezar desde ahí.
    var visibleCot = false, reloj = null;
    var siguiente = function () { if (visibleCot && !document.hidden) moverA((etapa + 1) % 4); };
    var reiniciar = function () { clearInterval(reloj); if (!sinMovimiento) reloj = setInterval(siguiente, 3600); };
    botones.forEach(function (b, i) { b.addEventListener("click", function () { moverA(i); reiniciar(); }); });
    // en computadora el teléfono gira un poquito según el paso
    var giros = [-14, -6, 2, 10];
    var observarGiro = new MutationObserver(function () {
      if (tel && window.matchMedia("(min-width: 961px)").matches) tel.style.setProperty("--giro", giros[etapa] + "deg");
    });
    observarGiro.observe(cot, { attributes: true, attributeFilter: ["data-etapa"] });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visibleCot = en[0].isIntersecting; }, { threshold: 0.3 }).observe(cot);
    } else { visibleCot = true; }
    reiniciar();
  }
  /* ---------- Cifras que cuentan hacia arriba al aparecer ---------- */
  var cifras = document.querySelectorAll("[data-cuenta]");
  if (cifras.length && "IntersectionObserver" in window && !sinMovimiento) {
    var obsC = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        obsC.unobserve(e.target);
        var meta = parseInt(e.target.getAttribute("data-cuenta"), 10);
        if (isNaN(meta)) return; // "XX" u otro texto: se deja tal cual
        var t0 = null, dur = 1400;
        var paso = function (t) {
          if (!t0) t0 = t;
          var p = Math.min(1, (t - t0) / dur);
          e.target.textContent = Math.round(meta * (1 - Math.pow(1 - p, 3))) + (e.target.getAttribute("data-sufijo") || "");
          if (p < 1) requestAnimationFrame(paso);
        };
        requestAnimationFrame(paso);
      });
    }, { threshold: 0.6 });
    cifras.forEach(function (c) { obsC.observe(c); });
  }
})();
