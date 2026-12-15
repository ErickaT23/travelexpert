/* Experiencia sin fronteras: el pasaporte llega cerrado, la tapa se abre y aparecen
   los sellos de los 22 países que hemos visitado. Se inclina con el mouse. Los sellos se dibujan en SVG con un filtro de tinta
   (bordes irregulares, grano y presión desigual) para que se vean como sellos reales. */
(function () {
  "use strict";
  var fig = document.querySelector("[data-pasaporte]");
  var destinos = window.TE_DESTINOS || [];
  if (!fig || !destinos.length) return;

  var hojas = fig.querySelectorAll("[data-sellos]");
  var libro = fig.querySelector(".pasaporte");
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NS = "http://www.w3.org/2000/svg";

  /* Código ISO de cada país y nombre corto para el sello */
  var CODIGOS = {
    "México": "MEX", "El Salvador": "SLV", "Honduras": "HND", "Costa Rica": "CRI", "Panamá": "PAN",
    "Colombia": "COL", "Perú": "PER", "Bolivia": "BOL", "Chile": "CHL", "Argentina": "ARG",
    "Uruguay": "URY", "Brasil": "BRA", "República Dominicana": "DOM", "España": "ESP", "Francia": "FRA",
    "Bélgica": "BEL", "Países Bajos": "NLD", "Noruega": "NOR", "República Checa": "CZE", "Suiza": "CHE",
    "Italia": "ITA", "Egipto": "EGY"
  };
  function corto(p) { return p.replace("República", "Rep.").toUpperCase(); }

  /* Filtros de tinta compartidos: 3 variantes para que no todos los sellos se gasten igual */
  var defs = document.createElementNS(NS, "svg");
  defs.setAttribute("width", "0"); defs.setAttribute("height", "0");
  defs.setAttribute("aria-hidden", "true");
  defs.style.position = "absolute";
  defs.innerHTML = [3, 17, 41].map(function (semilla, n) {
    return '<filter id="tinta-' + n + '" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">' +
      // bordes temblorosos, como goma sobre papel
      '<feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="' + semilla + '" result="ondas"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="ondas" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="movido"/>' +
      // grano fino: puntitos donde la tinta no agarró
      '<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="1" seed="' + (semilla + 5) + '" result="grano"/>' +
      '<feColorMatrix in="grano" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 0 0 0 2.62" result="huecos"/>' +
      // presión desigual: zonas más claras en un lado del sello
      '<feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="1" seed="' + (semilla + 9) + '" result="mano"/>' +
      '<feColorMatrix in="mano" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.4 0 0 0 -.05" result="presion"/>' +
      '<feComposite in="movido" in2="huecos" operator="in" result="a"/>' +
      '<feComposite in="a" in2="presion" operator="in"/>' +
      "</filter>";
  }).join("");
  fig.appendChild(defs);

  var AVION = '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" fill="currentColor"/>';
  function avion(x, y, s, giro) {
    return '<g transform="translate(' + x + " " + y + ") rotate(" + (giro || 0) + ") scale(" + s + ') translate(-12 -12)">' + AVION + "</g>";
  }
  function tamPais(txt, max, ancho) { return Math.min(max, Math.round(ancho / (txt.length * .68))); }

  /* Cuatro diseños de sello, como los de migración */
  function dibujo(forma, d, i) {
    var pais = corto(d.p), cod = CODIGOS[d.p] || "", id = "s" + i;
    var f = 'font-family="League Spartan, Poppins, sans-serif" font-weight="800"';
    if (forma === "circulo") {
      return '<circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" stroke-width="6"/>' +
        '<circle cx="100" cy="100" r="74" fill="none" stroke="currentColor" stroke-width="2"/>' +
        '<path id="' + id + 'a" d="M 34 100 A 66 66 0 0 1 166 100" fill="none"/>' +
        '<path id="' + id + 'b" d="M 26 100 A 74 74 0 0 0 174 100" fill="none"/>' +
        '<text ' + f + ' font-size="' + tamPais(pais, 22, 190) + '" letter-spacing="2" fill="currentColor" text-anchor="middle" dy="-4"><textPath href="#' + id + 'a" startOffset="50%">' + pais + "</textPath></text>" +
        '<text ' + f + ' font-size="12" letter-spacing="3" fill="currentColor" text-anchor="middle" dy="-4"><textPath href="#' + id + 'b" startOffset="50%">★ ENTRADA ★</textPath></text>' +
        avion(100, 82, 1.1, 0) +
        '<text x="100" y="132" ' + f + ' font-size="38" letter-spacing="3" fill="currentColor" text-anchor="middle">' + cod + "</text>";
    }
    if (forma === "rect") {
      return '<rect x="10" y="34" width="180" height="132" rx="10" fill="none" stroke="currentColor" stroke-width="6"/>' +
        '<rect x="20" y="44" width="160" height="112" rx="5" fill="none" stroke="currentColor" stroke-width="2"/>' +
        '<text x="100" y="72" ' + f + ' font-size="' + tamPais(pais, 22, 150) + '" letter-spacing="2" fill="currentColor" text-anchor="middle">' + pais + "</text>" +
        '<line x1="30" y1="82" x2="170" y2="82" stroke="currentColor" stroke-width="2"/>' +
        avion(52, 113, 1.15, 90) +
        '<text x="116" y="126" ' + f + ' font-size="40" letter-spacing="3" fill="currentColor" text-anchor="middle">' + cod + "</text>" +
        '<text x="100" y="149" ' + f + ' font-size="12" letter-spacing="4" fill="currentColor" text-anchor="middle">ADMITIDO</text>';
    }
    if (forma === "ovalo") {
      return '<ellipse cx="100" cy="100" rx="94" ry="70" fill="none" stroke="currentColor" stroke-width="6"/>' +
        '<ellipse cx="100" cy="100" rx="80" ry="57" fill="none" stroke="currentColor" stroke-width="2"/>' +
        '<text x="100" y="80" ' + f + ' font-size="' + tamPais(pais, 20, 140) + '" letter-spacing="2" fill="currentColor" text-anchor="middle">' + pais + "</text>" +
        '<text x="100" y="118" ' + f + ' font-size="36" letter-spacing="4" fill="currentColor" text-anchor="middle">' + cod + "</text>" +
        avion(100, 138, .85, 90);
    }
    // octágono
    return '<polygon points="62,14 138,14 186,62 186,138 138,186 62,186 14,138 14,62" fill="none" stroke="currentColor" stroke-width="6"/>' +
      '<polygon points="67,26 133,26 174,67 174,133 133,174 67,174 26,133 26,67" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<text x="100" y="64" ' + f + ' font-size="13" letter-spacing="4" fill="currentColor" text-anchor="middle">ENTRADA</text>' +
      '<text x="100" y="100" ' + f + ' font-size="' + tamPais(pais, 22, 140) + '" letter-spacing="1.5" fill="currentColor" text-anchor="middle">' + pais + "</text>" +
      '<rect x="56" y="112" width="88" height="34" rx="3" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
      '<text x="100" y="138" ' + f + ' font-size="26" letter-spacing="3" fill="currentColor" text-anchor="middle">' + cod + "</text>" +
      avion(100, 160, .62, 0);
  }

  /* Posiciones a mano (en % de la hoja): ordenado pero con sellos que se montan un poquito */
  var LUGARES = [
    [3, 3], [36, 1], [68, 5],
    [1, 27], [35, 28], [67, 24],
    [4, 51], [37, 52], [69, 48],
    [17, 73], [52, 74]
  ];
  var FORMAS = ["circulo", "rect", "octagono", "ovalo", "circulo", "rect", "ovalo", "octagono"];
  /* Tintas de migración: morado, azul, rojo, verde y negro */
  var TINTAS = ["#6B3FD1", "#1F4FA8", "#B83A32", "#2E6E4E", "#2A2733"];

  var sellos = destinos.map(function (d, i) {
    var hoja = hojas[i < 11 ? 0 : 1];
    var lugar = LUGARES[i % 11];
    var giro = ((i * 37) % 25) - 12;
    var forma = FORMAS[i % FORMAS.length];
    var el = document.createElement("span");
    el.className = "sello";
    el.style.left = lugar[0] + "%";
    el.style.top = lugar[1] + "%";
    el.style.width = (29 + (i * 7) % 5) + "%";
    el.style.color = TINTAS[(i * 3) % TINTAS.length];
    el.style.setProperty("--giro", giro + "deg");
    el.style.setProperty("--tono", (.84 + ((i * 13) % 14) / 100).toFixed(2));
    el.innerHTML = '<svg viewBox="0 0 200 200" aria-hidden="true"><g filter="url(#tinta-' + (i % 3) + ')">' + dibujo(forma, d, i) + "</g></svg>";
    hoja.appendChild(el);
    return el;
  });

  /* ---------- Inclinación 3D con el mouse, como el boarding pass ---------- */
  if (!sinMovimiento && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    fig.addEventListener("pointermove", function (e) {
      var r = fig.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      libro.style.setProperty("--ry", (px * 10).toFixed(2) + "deg");
      libro.style.setProperty("--rx", (-py * 8).toFixed(2) + "deg");
      libro.style.setProperty("--mx", ((px + .5) * 100).toFixed(1) + "%");
      libro.style.setProperty("--my", ((py + .5) * 100).toFixed(1) + "%");
      libro.classList.add("pasaporte--mano");
    });
    fig.addEventListener("pointerleave", function () {
      libro.style.setProperty("--ry", "0deg");
      libro.style.setProperty("--rx", "0deg");
      libro.classList.remove("pasaporte--mano");
    });
  }

  /* ---------- Entrada: llega cerrado, se abre la tapa y caen los sellos ---------- */
  function abrir() {
    if (fig.classList.contains("exp__pasaporte--abierto")) return;
    fig.classList.add("exp__pasaporte--abierto");
    if (sinMovimiento) { sellos.forEach(function (s) { s.classList.add("sello--puesto"); }); return; }
    // orden de aparición: en diagonal, de arriba a la izquierda hacia abajo a la derecha
    var orden = sellos.map(function (s, i) {
      var izq = i < 11 ? 0 : 1, l = LUGARES[i % 11];
      return { s: s, peso: izq * 60 + l[0] * .6 + l[1] };
    }).sort(function (a, b) { return a.peso - b.peso; });
    orden.forEach(function (o, n) {
      setTimeout(function () { o.s.classList.add("sello--puesto"); }, 1150 + n * 85);
    });
    setTimeout(function () { fig.classList.add("exp__pasaporte--listo"); }, 1150 + orden.length * 85 + 400);
  }
  if ("IntersectionObserver" in window && !sinMovimiento) {
    new IntersectionObserver(function (e, obs) {
      if (e[0].isIntersecting) { abrir(); obs.disconnect(); }
    }, { threshold: .35 }).observe(fig);
  } else {
    abrir();
  }
})();
