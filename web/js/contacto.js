/* Cierre "¿Cuál es tu próximo destino?": el pase de abordar se imprime al llegar,
   el destino cambia como pantalla de aeropuerto y las redes salen de config.js */
(function () {
  "use strict";
  var sec = document.querySelector("[data-contacto]");
  if (!sec) return;
  var C = window.TE_CONFIG || {};
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Redes: Instagram siempre; las demás cuando las llenes en el panel (Mi negocio) ---------- */
  function aplicarRedes() {
    var redes = {
      instagram: "https://www.instagram.com/" + (C.INSTAGRAM || "travelexpertgt") + "/",
      facebook: C.FACEBOOK || "",
      tiktok: C.TIKTOK ? "https://www.tiktok.com/@" + String(C.TIKTOK).replace(/^@/, "") : "",
      correo: C.CORREO ? "mailto:" + C.CORREO : ""
    };
    // también aplica a los enlaces del pie de página
    document.querySelectorAll("[data-red]").forEach(function (a) {
      var url = redes[a.getAttribute("data-red")];
      if (url) {
        a.href = url; a.removeAttribute("aria-disabled"); a.removeAttribute("title");
        if (!/^mailto:/.test(url)) { a.target = "_blank"; a.rel = "noopener"; }
      } else {
        a.removeAttribute("href");
        a.setAttribute("aria-disabled", "true");
        a.title = "Próximamente";
      }
    });
    document.querySelectorAll("[data-solo-si]").forEach(function (el) { el.hidden = !redes[el.getAttribute("data-solo-si")]; });
  }
  if (window.TE && TE.sitio) TE.sitio.alCambiar(aplicarRedes); else aplicarRedes();

  /* ---------- Código de barras del talón ---------- */
  var barras = sec.querySelector("[data-pf-barras]");
  if (barras) {
    var semilla = 30, x = 0, svg = "";
    var azar = function () { semilla = (semilla * 9301 + 49297) % 233280; return semilla / 233280; };
    while (x < 120) {
      var ancho = 0.8 + Math.floor(azar() * 4) * 0.8;
      if (azar() > 0.35) svg += '<rect x="' + x.toFixed(1) + '" y="0" width="' + ancho.toFixed(1) + '" height="30" fill="currentColor"/>';
      x += ancho + 0.8;
    }
    barras.innerHTML = svg;
  }

  /* ---------- Destino tipo pantalla de salidas: ciudades que ya recorrimos ---------- */
  var flap = sec.querySelector("[data-pf-flap]");
  var pais = sec.querySelector("[data-pf-pais]");
  var CIUDADES = [
    ["PARÍS", "Francia"], ["CUSCO", "Perú"], ["ROMA", "Italia"], ["UYUNI", "Bolivia"],
    ["PRAGA", "República Checa"], ["MADRID", "España"], ["ROATÁN", "Honduras"],
    ["LUXOR", "Egipto"], ["BOGOTÁ", "Colombia"], ["TROMSØ", "Noruega"], ["MILÁN", "Italia"],
    ["??????", "A donde quieras ir"]
  ];
  var LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  var celdas = flap ? flap.querySelectorAll("span") : [];
  function centrar(txt) {
    var n = celdas.length, letras = Array.from(txt);
    var izq = Math.floor((n - letras.length) / 2);
    var out = [];
    for (var i = 0; i < n; i++) out.push(letras[i - izq] || " ");
    return out;
  }
  function girar(celda, final, retraso) {
    var pasos = 4 + Math.floor(Math.random() * 3);
    for (var p = 0; p <= pasos; p++) {
      (function (p) {
        setTimeout(function () {
          var letra = p === pasos ? final : LETRAS[Math.floor(Math.random() * LETRAS.length)];
          celda.textContent = letra;
          celda.classList.toggle("vacia", letra === " ");
          celda.classList.remove("gira"); void celda.offsetWidth; celda.classList.add("gira");
        }, retraso + p * 65);
      })(p);
    }
  }
  var indice = 0, reloj = null;
  function cambiarDestino() {
    if (document.hidden || sec.classList.contains("contacto--fuera")) return;
    var d = CIUDADES[indice++ % CIUDADES.length];
    var letras = centrar(d[0]);
    pais.style.opacity = 0;
    for (var i = 0; i < celdas.length; i++) girar(celdas[i], letras[i], i * 80);
    setTimeout(function () { pais.textContent = d[1]; pais.style.opacity = 1; }, 700);
  }
  function arrancarDestinos() {
    if (!flap || reloj || sinMovimiento) return;
    cambiarDestino();
    reloj = setInterval(cambiarDestino, 2600);
  }

  /* ---------- Inclinación 3D del pase con el mouse ---------- */
  var pase = sec.querySelector("[data-pf]");
  if (pase && !sinMovimiento && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    pase.addEventListener("pointermove", function (e) {
      var r = pase.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      pase.classList.add("pf--activo");
      pase.style.setProperty("--ry", ((px - .5) * 10).toFixed(2) + "deg");
      pase.style.setProperty("--rx", ((.5 - py) * 8).toFixed(2) + "deg");
      pase.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      pase.style.setProperty("--my", (py * 100).toFixed(1) + "%");
    });
    pase.addEventListener("pointerleave", function () {
      pase.classList.remove("pf--activo");
      pase.style.setProperty("--rx", "0deg");
      pase.style.setProperty("--ry", "0deg");
    });
  }

  /* ---------- Entrada: título palabra por palabra y el pase se imprime ---------- */
  function entrar() {
    if (sec.classList.contains("contacto--visible")) return;
    sec.classList.add("contacto--visible");
    setTimeout(function () { sec.classList.add("contacto--asentado"); arrancarDestinos(); }, sinMovimiento ? 0 : 2300);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) {
      e.forEach(function (x) {
        if (x.isIntersecting) entrar();
        sec.classList.toggle("contacto--fuera", !x.isIntersecting);
      });
    }, { threshold: .25 }).observe(sec);
  } else {
    entrar();
  }
})();
