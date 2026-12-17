/* Página pública de cotización: /cotizacion/?id=<slug>
   Diseño "tu viaje como boarding pass": portada con el pase del viaje, menú de secciones,
   vuelos como pases de abordar, itinerario en línea de tiempo, precio como recibo
   y botón para confirmar por WhatsApp. */
(function () {
  "use strict";
  var C = window.TE_CONFIG || {};
  var app = document.getElementById("app");
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Vista previa dentro del panel: recibe la cotización mientras editas, sin animaciones
  var modoVista = /[?&]vista=panel\b/.test(location.search) && window.parent !== window;
  if (modoVista) { sinMovimiento = true; document.documentElement.classList.add("cq-vista-panel"); }
  // Página de un paquete o salida en grupo de la web (/paquete/): precio desde, cupos y WhatsApp
  var modoPaquete = !!window.TE_MODO_PAQUETE;
  var paqActual = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function urlSegura(u) { return /^(https?:\/\/|\/[^\/]|\.\.\/|data:image\/(jpeg|png|webp);)/i.test(u || "") ? u : ""; }
  function slugActual() {
    var q = new URLSearchParams(location.search).get("id");
    if (q) return q;
    if (location.hash.length > 1) return decodeURIComponent(location.hash.slice(1));
    var m = location.pathname.match(/\/c\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function wa(mensaje) {
    var n = (C.WHATSAPP || "").replace(/\D/g, "");
    if (!n) return "https://www.instagram.com/" + (C.INSTAGRAM || "travelexpertgt") + "/";
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(mensaje);
  }

  var AVION = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)"/></svg>';
  var WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2-.2-.2-.5-.3z"/></svg>';
  var ICO = {
    vuelos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>',
    hospedaje: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M3 20V6M3 13h18v7M21 13v-2a3 3 0 0 0-3-3h-7v5M7 10.5a1.5 1.5 0 1 0 0-.01"/></svg>',
    itinerario: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    precio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M6 3h12v18l-2.5-1.5L13 21l-1.5-1.5L10 21l-2.5-1.5L6 21zM9 8h6M9 12h6M9 16h3"/></svg>',
    incluye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 12.5l5 5L20 6.5"/></svg>',
    traslados: '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H20l5.5 6.2 2.3.9A1.9 1.9 0 0 1 29 12.9V17a1 1 0 0 1-1 1h-1.6M8.6 18H20M4.4 18H3V6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18.3" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="23.3" cy="18.3" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    tours: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 5.5l2.4 6.5-2.4 6.5-2.4-6.5z" fill="currentColor"/></svg>',
    pago: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 10h18M7 15h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  function viajerosTexto(d, corto) {
    var n = TE.viajeros(d);
    if (!n) return "";
    if (corto) return n + (n === 1 ? " viajero" : " viajeros");
    var partes = [];
    if (+d.adultos) partes.push(d.adultos + (+d.adultos === 1 ? " adulto" : " adultos"));
    if (+d.ninos) partes.push(d.ninos + (+d.ninos === 1 ? " niño" : " niños"));
    if (+d.infantes) partes.push(d.infantes + (+d.infantes === 1 ? " infante" : " infantes"));
    return partes.join(", ");
  }
  function diasHasta(iso) {
    if (!iso) return null;
    var p = iso.split("-"), f = new Date(+p[0], +p[1] - 1, +p[2]);
    var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    return Math.round((f - hoy) / 864e5);
  }
  function barras(semilla, alto) {
    var x = 0, svg = "";
    var azar = function () { semilla = (semilla * 9301 + 49297) % 233280; return semilla / 233280; };
    while (x < 120) {
      var a = 0.8 + Math.floor(azar() * 4) * 0.8;
      if (azar() > 0.35) svg += '<rect x="' + x.toFixed(1) + '" y="0" width="' + a.toFixed(1) + '" height="' + alto + '" fill="currentColor"/>';
      x += a + 0.8;
    }
    return '<svg class="cq-barras" viewBox="0 0 120 ' + alto + '" preserveAspectRatio="none" aria-hidden="true">' + svg + "</svg>";
  }
  function letrasFlap(txt) {
    return '<span class="cq-flap" data-flap="' + esc(txt) + '">' + Array.from(txt).map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("") + "</span>";
  }

  function encabezado(id, titulo, nota) {
    return '<header class="cq-sec__cab" data-revelar>' +
      '<span class="cq-sec__ico">' + ICO[id] + "</span>" +
      "<h2>" + titulo + "</h2>" +
      (nota ? '<span class="cq-sec__nota">' + nota + "</span>" : "") +
    "</header>";
  }
  function seccion(id, titulo, contenido, nota) {
    if (!contenido) return "";
    return '<section class="cq-sec cq-sec--' + id + '" id="' + id + '" data-seccion>' + encabezado(id, titulo, nota) + contenido + "</section>";
  }

  /* ---------- Ruta del viaje: de dónde sale y a qué aeropuerto llega ----------
     "Hacia" es el último aeropuerto de la ida (si hay conexión GUA→PTY→PUJ, sale PUJ).
     La ida termina donde empieza un tramo de regreso (por nombre o por fecha).
     Sin vuelos, se adivina el código por el destino escrito (Punta Cana → PUJ). */
  function iata(x) { return String(x || "").trim().toUpperCase(); }
  function rutaViaje(d) {
    var tramos = (d.vuelos || []).filter(function (x) { return iata(x.origen) && iata(x.destino); });
    if (!tramos.length) return { desde: "GUA", hacia: TE.iataDeDestino ? TE.iataDeDestino(d.destino) : "" };
    var desde = iata(tramos[0].origen), corte = -1;
    for (var i = 1; i < tramos.length; i++) {
      var x = tramos[i];
      if (/regreso|vuelta|retorno/i.test(x.tramo || "") || (d.regreso && x.fecha && x.fecha >= d.regreso)) { corte = i; break; }
    }
    var ida = corte > 0 ? tramos.slice(0, corte) : tramos;
    if (corte < 0 && tramos.length > 1 && iata(tramos[tramos.length - 1].destino) === desde) {
      ida = tramos.slice(0, Math.ceil(tramos.length / 2));
    }
    return { desde: desde, hacia: iata(ida[ida.length - 1].destino) };
  }
  function ciudadDe(codigo) { return TE.ciudadIATA ? TE.ciudadIATA(codigo) : ""; }

  /* ---------- Portada: foto del destino y boarding pass del viaje ---------- */
  function htmlPortada(q, d, t, m) {
    var ruta = rutaViaje(d);
    var ef = TE.preciosPorForma(d).opciones.filter(function (o) { return o.tipo === "efectivo"; })[0] || { total: t.total };
    var desde = ruta.desde, hacia = ruta.hacia;
    var noches = TE.noches(d.salida, d.regreso);
    var portada = urlSegura(d.portada);
    var vig = d.pago && d.pago.vigencia;
    var destinoCiudad = (d.destino || "").split(",")[0].trim();
    var ciudadDesde = ciudadDe(desde);
    var ciudadHacia = ciudadDe(hacia) || destinoCiudad;
    return '<section class="cq-portada' + (portada ? " cq-portada--foto" : "") + (TE.visible(d, "resumen") ? "" : " cq-portada--sin-pase") + '">' +
      vueloDeFondo() +
      (portada ? '<img class="cq-portada__foto" src="' + esc(portada) + '" alt="' + esc(destinoCiudad ? "Foto de " + destinoCiudad : "") + '" fetchpriority="high" onerror="this.parentNode.classList.remove(\'cq-portada--foto\');this.remove()">' : "") +
      '<div class="cq-ancho cq-portada__rejilla">' +
        '<div class="cq-portada__texto">' +
          (q.cliente && !paqActual ? '<p class="cq-portada__para">Preparada para ' + esc(q.cliente) + "</p>" : "") +
          (paqActual ? '<p class="cq-portada__para">' + (paqActual.tipo === "grupo" ? "Salida en grupo desde Guatemala" : "Paquete") + "</p>" : "") +
          tituloAnimado(q.titulo || d.destino || "Tu viaje") +
          (d.intro ? '<p class="cq-portada__intro">' + esc(d.intro) + "</p>" : "") +
          (q.estado !== "aceptada" ? '<p class="cq-portada__aviso"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v5.5M12 7.6v.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
            "<span>Tarifas, disponibilidad y horarios sujetos a cambio sin previo aviso hasta confirmar y emitir tu reserva.</span></p>" : "") +
        "</div>" +
        (TE.visible(d, "resumen") ? '<div class="cq-pase-mov" data-inclinar><article class="cq-pase" aria-label="Resumen del viaje">' +
          '<div class="cq-pase__principal">' +
            '<header class="cq-pase__cab"><img src="/compartido/img/logo-blanco.png" alt="" width="96" height="24"><span>Tu viaje</span>' +
              (q.estado === "aceptada" ? '<span class="cq-pase__ok">Confirmado ✓</span>' : "") + "</header>" +
            '<div class="cq-pase__cuerpo">' +
              '<div class="cq-pase__ruta">' +
                '<div><span class="cq-et">Desde</span><strong class="cq-pase__iata">' + letrasFlap(desde) + "</strong>" +
                  (ciudadDesde ? '<span class="cq-pase__ciudad">' + esc(ciudadDesde) + "</span>" : "") + "</div>" +
                '<div class="cq-pase__trayecto">' + AVION + "</div>" +
                '<div class="cq-pase__fin"><span class="cq-et">Hacia</span>' +
                  (hacia ? '<strong class="cq-pase__iata cq-pase__iata--destino">' + letrasFlap(hacia) + "</strong>" : '<strong class="cq-pase__destino">' + esc(destinoCiudad || "Tu destino") + "</strong>") +
                  (hacia && ciudadHacia ? '<span class="cq-pase__ciudad">' + esc(ciudadHacia) + "</span>" : "") +
                "</div>" +
              "</div>" +
              '<dl class="cq-pase__datos">' +
                (d.salida ? "<div><dt>Salida</dt><dd>" + esc(TE.fecha(d.salida, true)) + "</dd></div>" : "") +
                (d.regreso ? "<div><dt>Regreso</dt><dd>" + esc(TE.fecha(d.regreso, true)) + "</dd></div>" : "") +
                (noches ? "<div><dt>Noches</dt><dd>" + noches + "</dd></div>" : "") +
                (paqActual && !d.salida ? "<div><dt>Fechas</dt><dd>A elegir</dd></div>" : "") +
                (paqActual && paqActual.tipo === "grupo" && paqActual.cupos ? "<div><dt>Lugares</dt><dd>" + (paqActual.libres === 0 ? "Agotado" : paqActual.libres + " de " + paqActual.cupos) + "</dd></div>" : "") +
                (TE.viajeros(d) && !paqActual ? "<div><dt>Viajeros</dt><dd>" + esc(viajerosTexto(d, true)) + "</dd></div>" : "") +
              "</dl>" +
            "</div>" +
          "</div>" +
          '<div class="cq-pase__talon">' +
            '<header class="cq-pase__cab cq-pase__cab--talon">' + (paqActual ? "Desde" : "Total") + "</header>" +
            '<div class="cq-pase__talon-cuerpo">' + (paqActual ? (paqActual.desde ?
              '<span class="cq-pase__pp">Desde</span><strong class="cq-pase__total" data-contar="' + paqActual.desde + '" data-moneda="' + esc(paqActual.moneda) + '">' + esc(TE.dinero(paqActual.desde, paqActual.moneda)) + "</strong>" +
              '<span class="cq-pase__pp">por persona</span>' : '<strong class="cq-pase__total">Consúltanos</strong>') + barras(41, 30) + "</div>" : "") +
            (paqActual ? "" : 
              (t.total && ef.antes ? '<s class="cq-pase__antes">' + esc(TE.dinero(ef.antes, m)) + "</s>" : "") +
              (t.total ? '<strong class="cq-pase__total" data-contar="' + ef.total + '" data-moneda="' + esc(m) + '">' + esc(TE.dinero(ef.total, m)) + "</strong>" : "") +
              (t.total && d.precios && d.precios.por_persona && t.viajeros > 1 ? '<span class="cq-pase__pp">' + esc(TE.dinero(ef.total / t.viajeros, m)) + " por persona</span>" : "") +
              (vig && !TE.vencida(d) ? '<span class="cq-pase__vig">Válido hasta el ' + esc(TE.fecha(vig)) + "</span>" : "") +
              barras(41, 30) +
            "</div>") +
          "</div>" +
        "</article></div>" : "") +
      "</div>" +
    "</section>";
  }

  /* Título que sube palabra por palabra */
  function tituloAnimado(txt) {
    var palabras = String(txt).split(/\s+/).filter(Boolean);
    return '<h1 aria-label="' + esc(txt) + '">' + palabras.map(function (p, i) {
      return '<span class="cq-palabra" aria-hidden="true"><span style="--p:' + i + '">' + esc(p) + "</span></span>";
    }).join(" ") + "</h1>";
  }

  /* Ruta de vuelo que cruza la portada, con un avión que la recorre */
  function vueloDeFondo() {
    var ruta = "M-60 500 C 180 360 420 590 660 430 S 1010 110 1290 150";
    return '<svg class="cq-portada__vuelo" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<path id="cq-ruta-fondo" class="cq-portada__ruta" d="' + ruta + '"/>' +
      (sinMovimiento ? "" :
        '<g class="cq-portada__avion" opacity="0">' +
          '<path transform="rotate(90) scale(1.15) translate(-12 -12)" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" fill="#fff"/>' +
          '<set attributeName="opacity" to="1" begin="1.6s" fill="freeze"/>' +
          '<animateMotion dur="12s" begin="1.6s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .25 1"><mpath href="#cq-ruta-fondo"/></animateMotion>' +
        "</g>") +
    "</svg>";
  }

  /* ---------- Vuelos ----------
     Los tramos se agrupan en viajes: "Ida" y "Regreso" abren un viaje nuevo, y un tramo
     marcado "Conexión" o "Escala" (o que sale del aeropuerto donde llegó el anterior, sin
     nombre propio) se suma al viaje en curso. Cada viaje es un pase de abordar con su ruta,
     sus escalas con tiempo de espera y el logo de cada aerolínea. */
  function minutosDe(fecha, hora) {
    if (!fecha || !/^\d{1,2}:\d{2}/.test(hora || "")) return null;
    var p = fecha.split("-"), h = hora.split(":");
    return Date.UTC(+p[0], +p[1] - 1, +p[2], +h[0], +h[1]) / 6e4;
  }
  function llegaOtroDia(x) { return /^\d/.test(x.sale || "") && /^\d/.test(x.llega || "") && x.llega < x.sale; }
  function duracionTexto(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return (h ? h + " h" : "") + (h && m ? " " : "") + (m ? m + " min" : "");
  }
  function viajesDeVuelos(d) {
    var tramos = (d.vuelos || []).filter(function (x) { return x.origen || x.destino || x.aerolinea; });
    var viajes = [];
    tramos.forEach(function (x) {
      var actual = viajes[viajes.length - 1];
      var previo = actual && actual.tramos[actual.tramos.length - 1];
      var nombre = (x.tramo || "").trim();
      var sigue = actual && (/conexi|escala/i.test(nombre) ||
        (!nombre && iata(previo.destino) === iata(x.origen) && (!x.fecha || !previo.fecha || Math.abs(minutosDe(x.fecha, "00:00") - minutosDe(previo.fecha, "00:00")) <= 1440)));
      if (sigue) actual.tramos.push(x);
      else viajes.push({ nombre: nombre || "Vuelo", tramos: [x] });
    });
    viajes.forEach(function (v) {
      v.escalas = [];
      for (var i = 1; i < v.tramos.length; i++) {
        var a = v.tramos[i - 1], b = v.tramos[i];
        var llegada = minutosDe(a.fecha, a.llega);
        if (llegada !== null && llegaOtroDia(a)) llegada += 1440;
        var salida = minutosDe(b.fecha || a.fecha, b.sale);
        var espera = llegada !== null && salida !== null ? salida - llegada : null;
        v.escalas.push({ lugar: iata(a.destino), espera: espera > 0 && espera < 2880 ? espera : null });
      }
    });
    return viajes;
  }
  function codigoAerolinea(x) {
    var m = String(x.vuelo || "").trim().toUpperCase().match(/^([A-Z0-9]{2})\s*-?\s*\d/);
    return m && m[1] !== "XX" ? m[1] : "";
  }
  function logoAerolinea(x) {
    var cod = codigoAerolinea(x);
    var src = urlSegura(x.logo) || (cod ? "https://pics.avs.io/240/96/" + cod + ".png" : "");
    var letras = cod || String(x.aerolinea || "").replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, "").split(/\s+/).map(function (p) { return p.charAt(0); }).join("").slice(0, 2).toUpperCase() || "✈";
    return '<span class="cq-logo' + (src ? "" : " cq-logo--sin") + '" data-letras="' + esc(letras) + '">' +
      (src ? '<img src="' + esc(src) + '" alt="' + esc(x.aerolinea || cod) + '" loading="lazy" onload="this.parentNode.classList.add(\'cq-logo--ok\')" onerror="this.parentNode.classList.add(\'cq-logo--sin\');this.remove()">' : "") +
    "</span>";
  }
  function htmlVuelos(d) {
    var viajes = viajesDeVuelos(d);
    if (!viajes.length) return "";
    var oculta = !!d.ocultar_aerolinea;
    var RELOJ = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path class="cq-reloj__aguja" d="M12 12V7.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 12l3 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    var aviso = '<p class="cq-vuelos__aviso" data-revelar>' + RELOJ.replace("<svg", '<svg class="cq-reloj"') +
      "<span><strong>Itinerario propuesto.</strong> Sujeto a confirmación al momento de la emisión.</span></p>";

    return aviso + '<div class="cq-vuelos">' + viajes.map(function (v, i) {
      var t = v.tramos, primero = t[0], ultimo = t[t.length - 1];
      var n = t.length - 1;
      var tecnico = n === 0 && primero.escalas && !/directo/i.test(primero.escalas) ? primero.escalas : "";
      var tipo = n ? n + (n === 1 ? " escala" : " escalas") : (tecnico || "Directo");
      var otroDia = t.some(llegaOtroDia) || (ultimo.fecha && primero.fecha && ultimo.fecha > primero.fecha);

      // Línea de la ruta: puntos en cada escala, repartidos a lo largo
      var paradas = v.escalas.map(function (e, k) {
        var pos = ((k + 1) / (n + 1) * 100).toFixed(1);
        return '<span class="cq-parada" style="--pos:' + pos + '%;--f:' + (pos / 100).toFixed(3) + '"><i></i><b>' + esc(e.lugar) + "</b></span>";
      }).join("");

      var lista = t.map(function (x, k) {
        var esc_ = v.escalas[k];
        var de = ciudadDe(x.origen) || iata(x.origen), a = ciudadDe(x.destino) || iata(x.destino);
        return '<li class="cq-tramo" style="--k:' + k + '">' +
          (oculta
            ? '<span class="cq-logo cq-logo--avion" aria-hidden="true">' + AVION + "</span>" +
              '<div class="cq-tramo__aero"><strong>' + esc(de) + " a " + esc(a) + "</strong>" +
                (t.length > 1 ? "<span>Vuelo " + (k + 1) + " de " + t.length + "</span>" : "") + "</div>"
            : logoAerolinea(x) +
              '<div class="cq-tramo__aero"><strong>' + esc(x.aerolinea || "Aerolínea") + "</strong>" +
                (x.vuelo ? "<span>Vuelo " + esc(x.vuelo) + "</span>" : "") + "</div>") +
          '<div class="cq-tramo__horas"><span><b>' + esc(iata(x.origen)) + "</b> " + esc(x.sale || "") + "</span>" +
            '<i aria-hidden="true">' + AVION + "</i>" +
            "<span><b>" + esc(iata(x.destino)) + "</b> " + esc(x.llega || "") + (llegaOtroDia(x) ? '<sup title="Llega al día siguiente">+1</sup>' : "") + "</span></div>" +
        "</li>" +
        (esc_ ? '<li class="cq-escala" style="--k:' + k + '">' + RELOJ.replace("<svg", '<svg class="cq-reloj"') +
          "<span>Escala en " + esc(ciudadDe(esc_.lugar) || esc_.lugar) + (ciudadDe(esc_.lugar) ? " (" + esc(esc_.lugar) + ")" : "") + "</span>" +
          (esc_.espera ? "<strong>" + duracionTexto(esc_.espera) + "</strong>" : "") + "</li>" : "");
      }).join("");

      var numeros = t.map(function (x) { return x.vuelo; }).filter(Boolean);
      return '<article class="cq-vuelo" data-revelar data-viaje style="--i:' + i + ";--n:" + n + '">' +
        '<div class="cq-vuelo__principal">' +
          '<header class="cq-vuelo__cab"><strong>' + esc(v.nombre) + "</strong>" +
            (primero.fecha ? "<span>" + esc(TE.fecha(primero.fecha, true)) + "</span>" : "") +
            '<em class="cq-vuelo__tipo' + (n ? " cq-vuelo__tipo--escala" : "") + '">' + esc(tipo) + "</em></header>" +
          '<div class="cq-vuelo__ruta">' +
            '<div><strong class="cq-vuelo__iata">' + esc(iata(primero.origen)) + '</strong><span class="cq-vuelo__hora">' + esc(primero.sale || "") + "</span>" +
              '<span class="cq-vuelo__ciudad">' + esc(ciudadDe(primero.origen)) + "</span></div>" +
            '<div class="cq-vuelo__trayecto"><span class="cq-vuelo__linea"></span>' + paradas + '<span class="cq-vuelo__avion">' + AVION + "</span></div>" +
            '<div class="cq-vuelo__fin"><strong class="cq-vuelo__iata">' + esc(iata(ultimo.destino)) + '</strong><span class="cq-vuelo__hora">' + esc(ultimo.llega || "") +
              (otroDia ? '<sup title="Llega otro día">+1</sup>' : "") + "</span>" +
              '<span class="cq-vuelo__ciudad">' + esc(ciudadDe(ultimo.destino)) + "</span></div>" +
          "</div>" +
          '<ol class="cq-tramos' + (oculta ? " cq-tramos--sin-aerolinea" : "") + '">' + lista + "</ol>" +
          (primero.equipaje ? '<p class="cq-vuelo__equipaje"><span>Equipaje</span>' + esc(primero.equipaje) + "</p>" : "") +
        "</div>" +
        '<div class="cq-vuelo__talon">' +
          '<span class="cq-et">Fecha</span><strong>' + esc(TE.fecha(primero.fecha, true) || "—") + "</strong>" +
          (oculta
            ? (primero.sale ? '<span class="cq-et">Sale</span><strong>' + esc(primero.sale) + "</strong>" : "") +
              (ultimo.llega ? '<span class="cq-et">Llega</span><strong>' + esc(ultimo.llega) + (otroDia ? " +1" : "") + "</strong>" : "")
            : (numeros.length ? '<span class="cq-et">' + (numeros.length > 1 ? "Vuelos" : "Vuelo") + "</span><strong>" + numeros.map(esc).join("<br>") + "</strong>" : "")) +
          barras(7 + i * 13, 26) +
        "</div>" +
      "</article>";
    }).join("") + "</div>";
  }

  /* ---------- Galería de fotos (hotel y tours) ----------
     Las fotos se cambian solas con un fundido mientras la galería está a la vista;
     se pueden pasar con flechas, miniaturas o deslizando, y al tocarlas se abren en grande. */
  function fotosDe(x) {
    return (Array.isArray(x.fotos) ? x.fotos : []).map(urlSegura).filter(Boolean);
  }
  function htmlGaleria(fotos, nombre, opc) {
    opc = opc || {};
    if (!fotos.length) return "";
    var varias = fotos.length > 1;
    var FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<div class="cq-galeria' + (opc.compacta ? " cq-galeria--compacta" : "") + '" data-galeria data-nombre="' + esc(nombre) + '" data-fotos="' + esc(JSON.stringify(fotos)) + '">' +
      '<div class="cq-galeria__marco">' +
        fotos.map(function (u, k) {
          return '<img class="cq-galeria__foto' + (k === 0 ? " activa" : "") + '" src="' + esc(u) + '" alt="' + esc(nombre + ", foto " + (k + 1) + " de " + fotos.length) + '"' + (k ? ' loading="lazy"' : "") + ">";
        }).join("") +
        '<button type="button" class="cq-galeria__abrir" data-galeria-abrir aria-label="Ver las fotos de ' + esc(nombre) + ' en grande"></button>' +
        (varias
          ? '<button type="button" class="cq-galeria__flecha cq-galeria__flecha--ant" data-galeria-paso="-1" aria-label="Foto anterior">' + FLECHA + "</button>" +
            '<button type="button" class="cq-galeria__flecha cq-galeria__flecha--sig" data-galeria-paso="1" aria-label="Foto siguiente">' + FLECHA + "</button>" +
            '<span class="cq-galeria__contador" aria-hidden="true"><b data-galeria-n>1</b> / ' + fotos.length + "</span>" +
            '<span class="cq-galeria__progreso" aria-hidden="true"><i></i></span>'
          : "") +
        '<span class="cq-galeria__lupa" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
      "</div>" +
      (varias && !opc.compacta
        ? '<div class="cq-galeria__miniaturas">' + fotos.map(function (u, k) {
            return '<button type="button" class="cq-galeria__mini' + (k === 0 ? " activa" : "") + '" data-galeria-ir="' + k + '" aria-label="Ver foto ' + (k + 1) + '"><img src="' + esc(u) + '" alt="" loading="lazy"></button>';
          }).join("") + "</div>"
        : "") +
    "</div>";
  }

  function iniciarGalerias() {
    app.querySelectorAll("[data-galeria]").forEach(function (g) {
      var fotos = g.querySelectorAll(".cq-galeria__foto");
      var minis = g.querySelectorAll(".cq-galeria__mini");
      var num = g.querySelector("[data-galeria-n]");
      var lista = JSON.parse(g.getAttribute("data-fotos"));
      var actual = 0, timer = null, visible = false, encima = false;
      var ESPERA = 4800;
      function ir(n, dir) {
        if (fotos.length < 2) return;
        n = (n + fotos.length) % fotos.length;
        if (n === actual) return;
        fotos[actual].classList.remove("activa");
        fotos[actual].classList.add(dir < 0 ? "sale-der" : "sale-izq");
        var vieja = fotos[actual];
        setTimeout(function () { vieja.classList.remove("sale-izq", "sale-der"); }, 900);
        actual = n;
        fotos[n].classList.add("activa");
        minis.forEach(function (m, k) { m.classList.toggle("activa", k === n); });
        if (num) num.textContent = n + 1;
        reiniciar();
      }
      function reiniciar() {
        clearTimeout(timer);
        g.classList.remove("corre"); void g.offsetWidth;
        if (visible && !encima && !sinMovimiento && fotos.length > 1) {
          g.classList.add("corre");
          timer = setTimeout(function () { ir(actual + 1, 1); }, ESPERA);
        }
      }
      g.style.setProperty("--espera", ESPERA + "ms");
      g.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        if (b.hasAttribute("data-galeria-paso")) ir(actual + (+b.getAttribute("data-galeria-paso")), +b.getAttribute("data-galeria-paso"));
        else if (b.hasAttribute("data-galeria-ir")) ir(+b.getAttribute("data-galeria-ir"), +b.getAttribute("data-galeria-ir") - actual);
        else if (b.hasAttribute("data-galeria-abrir")) abrirVisor(lista, actual, g.getAttribute("data-nombre"));
      });
      g.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { encima = true; reiniciar(); } });
      g.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { encima = false; reiniciar(); } });
      // deslizar con el dedo
      var x0 = null, marco = g.querySelector(".cq-galeria__marco");
      marco.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      marco.addEventListener("touchend", function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 40) ir(actual + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (en) {
          visible = en[0].isIntersecting;
          g.classList.toggle("a-la-vista", visible);
          reiniciar();
        }, { threshold: 0.35 }).observe(g);
      } else { visible = true; g.classList.add("a-la-vista"); reiniciar(); }
    });
  }

  /* Visor de fotos en pantalla completa */
  function abrirVisor(fotos, inicio, nombre) {
    var previo = document.activeElement;
    var v = document.createElement("div");
    v.className = "cq-visor";
    v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", "Fotos de " + nombre);
    var FL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    v.innerHTML =
      '<div class="cq-visor__cab"><span class="cq-visor__nombre">' + esc(nombre) + '</span><span class="cq-visor__n"></span>' +
        '<button type="button" class="cq-visor__cerrar" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div>' +
      '<div class="cq-visor__escena"><img class="cq-visor__foto" alt=""></div>' +
      (fotos.length > 1 ? '<button type="button" class="cq-visor__flecha cq-visor__flecha--ant" data-paso="-1" aria-label="Foto anterior">' + FL + "</button>" +
        '<button type="button" class="cq-visor__flecha cq-visor__flecha--sig" data-paso="1" aria-label="Foto siguiente">' + FL + "</button>" : "");
    document.body.appendChild(v);
    document.documentElement.classList.add("cq-sin-scroll");
    var img = v.querySelector(".cq-visor__foto"), n = v.querySelector(".cq-visor__n"), i = inicio;
    function mostrar(k, dir) {
      i = (k + fotos.length) % fotos.length;
      img.classList.remove("entra-izq", "entra-der"); void img.offsetWidth;
      if (dir) img.classList.add(dir > 0 ? "entra-der" : "entra-izq");
      img.src = fotos[i]; img.alt = nombre + ", foto " + (i + 1) + " de " + fotos.length;
      n.textContent = fotos.length > 1 ? (i + 1) + " / " + fotos.length : "";
    }
    function cerrar() {
      v.classList.add("cerrando");
      document.removeEventListener("keydown", tecla);
      setTimeout(function () { v.remove(); document.documentElement.classList.remove("cq-sin-scroll"); if (previo) previo.focus(); }, sinMovimiento ? 0 : 260);
    }
    function tecla(e) {
      if (e.key === "Escape") cerrar();
      if (e.key === "ArrowRight" && fotos.length > 1) mostrar(i + 1, 1);
      if (e.key === "ArrowLeft" && fotos.length > 1) mostrar(i - 1, -1);
    }
    v.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b && b.hasAttribute("data-cerrar")) return cerrar();
      if (b && b.hasAttribute("data-paso")) return mostrar(i + (+b.getAttribute("data-paso")), +b.getAttribute("data-paso"));
      if (e.target.classList.contains("cq-visor__escena")) cerrar();
    });
    var x0 = null;
    v.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    v.addEventListener("touchend", function (e) {
      if (x0 === null || fotos.length < 2) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) mostrar(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
    document.addEventListener("keydown", tecla);
    mostrar(i, 0);
    v.querySelector("[data-cerrar]").focus();
  }

  /* ---------- Hospedaje ---------- */
  function htmlHoteles(d) {
    var h = (d.hoteles || []).filter(function (x) { return x.nombre; });
    if (!h.length) return "";
    var PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>';
    return '<div class="cq-hoteles">' + h.map(function (x, i) {
      var n = TE.noches(x.entrada, x.salida);
      var enlace = urlSegura(x.enlace);
      var fotos = fotosDe(x);
      var datos = [
        ["Entrada", x.entrada ? TE.fecha(x.entrada, true) : ""],
        ["Salida", x.salida ? TE.fecha(x.salida, true) : ""],
        ["Habitaciones", x.habitacion],
        ["Tipo de habitación", x.tipo_habitacion],
        ["Alimentación", x.regimen]
      ].filter(function (p) { return p[1]; });
      return '<article class="cq-hotel' + (fotos.length ? " cq-hotel--fotos" : "") + '" data-revelar style="--i:' + i + '">' +
        htmlGaleria(fotos, x.nombre) +
        '<div class="cq-hotel__info">' +
          '<div class="cq-hotel__cab">' +
            '<div><h3>' + esc(x.nombre) + "</h3>" + (x.ciudad ? '<p class="cq-hotel__ciudad">' + PIN + esc(x.ciudad) + "</p>" : "") + "</div>" +
            (n ? '<span class="cq-hotel__noches"><strong>' + n + "</strong>" + (n === 1 ? "noche" : "noches") + "</span>" : "") +
          "</div>" +
          (datos.length ? '<dl class="cq-hotel__datos">' + datos.map(function (p, k) {
            return '<div style="--k:' + k + '"' + (p[0] === "Tipo de habitación" ? ' class="cq-hotel__dato--ancho"' : "") + "><dt>" + p[0] + "</dt><dd>" + esc(p[1]) + "</dd></div>";
          }).join("") + "</dl>" : "") +
          (enlace ? '<a class="cq-hotel__enlace" href="' + esc(enlace) + '" target="_blank" rel="noopener">Ver el hotel <span aria-hidden="true">↗</span></a>' : "") +
        "</div>" +
      "</article>";
    }).join("") + "</div>";
  }

  /* ---------- Traslados ---------- */
  function htmlTraslados(d) {
    var tr = (d.traslados || []).filter(function (x) { return x.trayecto; });
    if (!tr.length) return "";
    var VAN = '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H20l5.5 6.2 2.3.9A1.9 1.9 0 0 1 29 12.9V17a1 1 0 0 1-1 1h-1.6M8.6 18H20M4.4 18H3V6.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 7.5h5v3.5H6zM13.5 7.5h5.2v3.5h-5.2zM21 7.5h1.3l2.6 3.5H21z" fill="currentColor" opacity=".25"/><circle cx="6.5" cy="18.3" r="2.2" fill="#fff" stroke="currentColor" stroke-width="1.9"/><circle cx="23.3" cy="18.3" r="2.2" fill="#fff" stroke="currentColor" stroke-width="1.9"/></svg>';
    return '<div class="cq-traslados">' + tr.map(function (x, i) {
      var cuando = [x.fecha ? TE.fecha(x.fecha, true) : "", x.hora ? x.hora : ""].filter(Boolean).join(", ");
      return '<article class="cq-traslado" data-revelar style="--i:' + i + '">' +
        '<span class="cq-traslado__ico">' + VAN + '<i class="cq-traslado__camino"></i></span>' +
        '<div class="cq-traslado__txt"><h3>' + esc(x.trayecto) + "</h3>" +
          (cuando ? '<span class="cq-traslado__cuando">' + esc(cuando) + "</span>" : "") +
          (x.detalle ? "<p>" + esc(x.detalle) + "</p>" : "") + "</div>" +
        (x.modalidad ? '<em class="cq-traslado__tipo">' + esc(x.modalidad) + "</em>" : "") +
      "</article>";
    }).join("") + "</div>";
  }

  /* ---------- Tours ---------- */
  function htmlTours(d) {
    var to = (d.tours || []).filter(function (x) { return x.nombre; });
    if (!to.length) return "";
    var BRUJULA = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="2.4"/><path class="cq-tour__aguja" d="M24 10l5 14-5 14-5-14z" fill="currentColor"/><circle cx="24" cy="24" r="2.6" fill="#fff"/></svg>';
    var RELOJ_P = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    return '<div class="cq-tours' + (to.length === 1 ? " cq-tours--uno" : "") + '">' + to.map(function (x, i) {
      var fotos = fotosDe(x);
      return '<article class="cq-tour" data-revelar style="--i:' + i + '">' +
        (fotos.length ? htmlGaleria(fotos, x.nombre, { compacta: true }) : '<div class="cq-tour__sin-foto">' + BRUJULA + "</div>") +
        '<div class="cq-tour__cuerpo">' +
          '<div class="cq-tour__chips">' +
            (x.fecha ? '<span class="cq-tour__fecha">' + esc(TE.fecha(x.fecha, true)) + "</span>" : "") +
            (x.duracion ? '<span class="cq-tour__duracion">' + RELOJ_P + esc(x.duracion) + "</span>" : "") +
          "</div>" +
          "<h3>" + esc(x.nombre) + "</h3>" +
          (x.detalle ? "<p>" + esc(x.detalle).replace(/\n/g, "<br>") + "</p>" : "") +
        "</div>" +
      "</article>";
    }).join("") + "</div>";
  }

  /* Íconos de las etiquetas de cada día */
  var ICONOS_DIA = {
    vuelo: AVION,
    traslado: '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H20l5.5 6.2 2.3.9A1.9 1.9 0 0 1 29 12.9V17a1 1 0 0 1-1 1h-1.6M8.6 18H20M4.4 18H3V6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18.3" r="2.3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="23.3" cy="18.3" r="2.3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
    checkin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 12l8.5-8.5M16.5 6.5l2.3 2.3M14.3 8.7l1.8 1.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    hotel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V6M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="11" r="1.9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    checkout: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="8" width="11" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 8V5.5h4V8M9 12v4M12.5 12v4M16 14h5M19 11.5l2.5 2.5-2.5 2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tour: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 5.8l2.3 6.2-2.3 6.2-2.3-6.2z" fill="currentColor"/></svg>',
    comidas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M8 3v5M17 21V3c-2.2 1.3-3 3.8-3 7 0 1.3.8 2 2 2h1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    libre: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  function htmlEtiquetasDia(d, i) {
    var et = TE.etiquetasDelDia(d, i);
    if (!et.length) return "";
    return '<ul class="cq-dia__etiquetas" aria-label="Incluye este día">' + et.map(function (e, k) {
      return '<li class="cq-etq cq-etq--' + e.tipo + '" style="--e:' + k + '"><span class="cq-etq__ico">' + (ICONOS_DIA[e.tipo] || "") + "</span>" + esc(e.texto) + "</li>";
    }).join("") + "</ul>";
  }

  /* ---------- Itinerario: línea de tiempo que se dibuja al bajar ---------- */
  function htmlItinerario(d) {
    var todos = d.itinerario || [];
    var it = todos.filter(function (x) { return x.titulo || x.detalle; });
    if (!it.length) return "";
    return '<ol class="cq-itinerario" data-itinerario>' +
      '<span class="cq-itinerario__linea" aria-hidden="true"><span data-itinerario-avance></span></span>' +
      it.map(function (x, i) {
        var f = d.salida ? TE.fecha(TE.sumarDias(d.salida, i), true) : "";
        var pais = TE.paisDelDia(d, todos.indexOf(x)), pos = pais && TE.posBandera(pais), nombre = pais ? TE.nombrePais(pais) : "";
        return '<li class="cq-dia" data-revelar>' +
          '<span class="cq-dia__num" aria-hidden="true">' + (i + 1) +
            (pos ? '<span class="cq-bandera" style="background-position:' + pos.x.toFixed(3) + "% " + pos.y.toFixed(3) + '%"></span>' : "") + "</span>" +
          '<div class="cq-dia__tarjeta">' +
            '<div class="cq-dia__texto"><span class="cq-dia__fecha">Día ' + (i + 1) + (f ? " · " + esc(f) : "") + (nombre ? '<span class="cq-dia__pais"> · ' + esc(nombre) + "</span>" : "") + "</span>" +
            "<h3>" + esc(x.titulo) + "</h3>" +
            (x.detalle ? "<p>" + esc(x.detalle) + "</p>" : "") + "</div>" +
            htmlEtiquetasDia(d, todos.indexOf(x)) +
          "</div>" +
        "</li>";
      }).join("") + "</ol>";
  }

  /* ---------- Precio ----------
     Recibo con el total y las formas de pago: efectivo o transferencia, Travel Cuotas
     (pagos quincenales o mensuales sin recargo) y tarjeta de crédito (un pago o cuotas).
     En tarjeta el cliente mueve un control para ver cuánto le queda cada cuota. */
  var NOMBRE_FORMA = { efectivo: "Efectivo o transferencia", travel: "Travel Cuotas", credito: "Tarjeta de crédito" };
  var ICO_FORMA = {
    efectivo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M6 9.5v5M18 9.5v5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    travel: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3 9.5h18M8 2.8v3.4M16 2.8v3.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M7.5 15.5l2.5 0 4.5-2.6.9.5-2.4 2.1h3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    credito: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M2.5 9.5h19M6 15h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'
  };
  var NOMBRE_FREC = { quincenal: "Quincenal", mensual: "Mensual" };
  var PLURAL_FREC = { quincenal: "pagos quincenales", mensual: "pagos mensuales" };
  function leyendaPrecio(d) {
    var n = TE.viajeros(d);
    var hab = [];
    (d.hoteles || []).forEach(function (h) { var x = String(h.habitacion || "").trim(); if (x && hab.indexOf(x) < 0) hab.push(x); });
    var txt = n
      ? "Precio calculado para " + n + (n === 1 ? " persona" : " personas") + (n > 1 && viajerosTexto(d) ? " (" + viajerosTexto(d) + ")" : "") +
        (hab.length ? " en " + hab.join(" y ") : "") + "."
      : "Precio calculado según los servicios de esta cotización.";
    return txt + " Si hay algún cambio o modificación (personas, habitaciones, fechas o servicios), el precio también cambia.";
  }
  /* Lo que se ve debajo de cada forma de pago para compararlas de un vistazo */
  function desdeForma(o, m) {
    if (o.tipo === "efectivo") return TE.dinero(o.total, m);
    if (o.tipo === "travel") {
      var min = o.planes.reduce(function (a, p) { return !a || p.monto < a.monto ? p : a; }, null);
      return "Desde " + TE.dinero(min.monto, m) + (min.frecuencia === "quincenal" ? " cada 15 días" : " al mes");
    }
    var mayor = o.plazos[o.plazos.length - 1];
    return mayor.n > 1 ? "Hasta " + mayor.n + " cuotas de " + TE.dinero(mayor.cuota, m) : TE.dinero(mayor.total, m);
  }
  function htmlPrecio(d) {
    var p = d.precios || {};
    var t = TE.totales(d);
    if (!t.total) return "";
    var m = p.moneda;
    var f = TE.preciosPorForma(d);
    var ops = f.opciones;
    var pp = p.por_persona && t.viajeros > 1 ? t.viajeros : 0;
    var lineas = (p.lineas || []).filter(function (l) { return l.concepto || +l.unitario; });
    var desglose = p.mostrar_desglose && lineas.length;
    var inicial = ops[0];
    var datos = { m: m, pp: pp, ops: ops };
    return '<div class="cq-recibo cq-precio" data-revelar data-precio="' + esc(JSON.stringify(datos)) + '">' +
      '<p class="cq-recibo__cab"><img src="/compartido/img/logo.png" alt="" width="110" height="48"><span>Precio de tu viaje</span></p>' +
      (desglose ? '<table class="cq-recibo__tabla"><tbody>' + lineas.map(function (l) {
          var cant = +l.cantidad || 0;
          return '<tr><th scope="row">' + esc(l.concepto) +
            (cant > 1 ? '<span class="cq-recibo__det">' + cant + " × " + esc(TE.dinero(l.unitario, m)) + "</span>" : "") +
            "</th><td>" + esc(TE.dinero(cant * (+l.unitario || 0), m)) + "</td></tr>";
        }).join("") + "</tbody></table>" : "") +
      (ops.length > 1
        ? '<div class="cq-formas" role="tablist" aria-label="Forma de pago"><span class="cq-formas__pastilla" aria-hidden="true"></span>' +
            ops.map(function (o, k) {
              return '<button type="button" role="tab" class="cq-forma' + (k === 0 ? " activa" : "") + '" aria-selected="' + (k === 0) + '" data-forma="' + o.tipo + '">' +
                ICO_FORMA[o.tipo] + '<span class="cq-forma__txt"><span>' + NOMBRE_FORMA[o.tipo] + '</span><small class="cq-forma__desde">' + esc(desdeForma(o, m)) + "</small></span></button>";
            }).join("") + "</div>"
        : "") +
      '<div class="cq-precio__panel" role="tabpanel" aria-live="polite">' +
        '<div class="cq-promo" data-promo hidden></div>' +
        '<div class="cq-frec" data-frec-box role="radiogroup" aria-label="Cada cuánto pagas" hidden></div>' +
        '<p class="cq-precio__et" data-et>Total del viaje</p>' +
        '<s class="cq-precio__antes" data-antes hidden></s>' +
        '<strong class="cq-precio__monto" data-monto>' + esc(TE.dinero(inicial.total || 0, m)) + "</strong>" +
        '<p class="cq-precio__sub" data-sub></p>' +
        '<div class="cq-cuotas" data-cuotas hidden>' +
          '<input type="range" class="cq-cuotas__rango" data-cuotas-rango min="0" step="1" aria-label="Número de cuotas">' +
          '<div class="cq-cuotas__marcas" data-cuotas-marcas></div>' +
        "</div>" +
        '<div class="cq-cuotas__bloques" data-cuotas-bloques aria-hidden="true"></div>' +
        '<p class="cq-precio__nota-forma" data-nota-forma></p>' +
      "</div>" +
      // Para imprimir o guardar en PDF: todas las formas a la vista
      '<ul class="cq-precio__resumen">' + ops.map(function (o) {
        if (o.tipo === "credito") return o.plazos.map(function (c) { return "<li>Tarjeta de crédito, " + (c.n === 1 ? "un solo pago: " + esc(TE.dinero(c.total, m)) : c.n + " cuotas de " + esc(TE.dinero(c.cuota, m)) + " (total " + esc(TE.dinero(c.total, m)) + ")") + "</li>"; }).join("");
        if (o.tipo === "travel") return o.planes.map(function (pl) { return "<li>Travel Cuotas: " + (pl.reserva ? "reserva de " + esc(TE.dinero(pl.reserva, m)) + " y " : "") + pl.cuotas + " " + PLURAL_FREC[pl.frecuencia] + " de " + esc(TE.dinero(pl.monto, m)) + "</li>"; }).join("");
        return "<li>" + NOMBRE_FORMA[o.tipo] + ": " + esc(TE.dinero(o.total, m)) + (o.antes ? " (promoción, " + o.descuento + " % de descuento" + (o.hasta ? " hasta el " + esc(TE.fecha(o.hasta)) : "") + ")" : "") + "</li>";
      }).join("") + "</ul>" +
      '<p class="cq-precio__leyenda"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v5.5M12 7.6v.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
        "<span>" + esc(leyendaPrecio(d)) + (p.nota ? " " + esc(p.nota) : "") + "</span></p>" +
      barras(23, 22) +
    "</div>";
  }

  /* La frecuencia de Travel Cuotas (quincenal o mensual) se comparte entre el precio y el calendario de pagos */
  var frecuenciaTravel = null;
  function cambiarFrecuencia(fr, origen) {
    if (frecuenciaTravel === fr) return;
    frecuenciaTravel = fr;
    window.dispatchEvent(new CustomEvent("te:frecuencia", { detail: { frecuencia: fr, origen: origen } }));
  }

  /* Interacción del precio: pestañas, frecuencia, control de cuotas y montos que se animan */
  function iniciarPrecio() {
    var caja = app.querySelector("[data-precio]");
    if (!caja) return;
    var info = JSON.parse(caja.getAttribute("data-precio"));
    var m = info.m, ops = info.ops;
    var $ = function (sel) { return caja.querySelector(sel); };
    var et = $("[data-et]"), monto = $("[data-monto]"), sub = $("[data-sub]"), nota = $("[data-nota-forma]");
    var cuotasBox = $("[data-cuotas]"), rango = $("[data-cuotas-rango]"), marcas = $("[data-cuotas-marcas]"), bloques = $("[data-cuotas-bloques]");
    var antes = $("[data-antes]"), promoBox = $("[data-promo]"), frecBox = $("[data-frec-box]"), pastilla = $(".cq-formas__pastilla");
    var formas = caja.querySelectorAll("[data-forma]");
    var op = function (tipo) { return ops.filter(function (o) { return o.tipo === tipo; })[0]; };
    var opCredito = op("credito"), opTravel = op("travel");
    var hayOtras = ops.some(function (o) { return o.tipo !== "efectivo"; });
    var valor = null, animacion = null, reloj = null;
    var forma = ops[0].tipo, iPlazo = 0;
    if (opTravel) frecuenciaTravel = opTravel.planes[0].frecuencia;

    function plan() { return opTravel ? (opTravel.planes.filter(function (p) { return p.frecuencia === frecuenciaTravel; })[0] || opTravel.planes[0]) : null; }
    function animarMonto(destino) {
      if (valor === null || sinMovimiento) { valor = destino; monto.textContent = TE.dinero(destino, m); return; }
      var desde = valor, t0 = performance.now(), dur = 520;
      cancelAnimationFrame(animacion);
      monto.classList.remove("salta"); void monto.offsetWidth; monto.classList.add("salta");
      (function paso(ahora) {
        var x = Math.min(1, (ahora - t0) / dur), e = 1 - Math.pow(1 - x, 3);
        valor = desde + (destino - desde) * e;
        monto.textContent = TE.dinero(x < 1 ? valor : destino, m);
        if (x < 1) animacion = requestAnimationFrame(paso); else valor = destino;
      })(t0);
    }
    function pintarBloques(n) {
      var h = "";
      for (var k = 0; k < Math.min(n, 36); k++) h += '<i style="--b:' + k + '"></i>';
      bloques.innerHTML = n > 1 ? h : "";
    }
    function textoForma() {
      if (forma === "travel") { var pl = plan(); return "Travel Cuotas, " + (pl.reserva ? "reserva de " + TE.dinero(pl.reserva, m) + " y " : "") + pl.cuotas + " " + PLURAL_FREC[pl.frecuencia] + " de " + TE.dinero(pl.monto, m) + " (último pago el " + TE.fechaLarga(pl.pagos[pl.n - 1].fecha) + ")"; }
      if (forma === "credito") { var c = opCredito.plazos[iPlazo]; return c.n === 1 ? "tarjeta de crédito en un solo pago (" + TE.dinero(c.total, m) + ")" : "tarjeta de crédito en " + c.n + " cuotas de " + TE.dinero(c.cuota, m) + " (total " + TE.dinero(c.total, m) + ")"; }
      var o = op("efectivo");
      return "efectivo o transferencia" + (o.antes ? " con " + o.descuento + " % de descuento" : "") + " (" + TE.dinero(o.total, m) + ")";
    }
    function avisarResto() {
      var barra = app.querySelector(".cq-accion__total");
      if (barra) {
        var e = "", v = 0;
        if (forma === "travel") { var pl = plan(); e = pl.reserva ? "Reserva con" : pl.n + " pagos de"; v = pl.reserva || pl.monto; }
        else if (forma === "credito") { var c = opCredito.plazos[iPlazo]; e = c.n === 1 ? "Con tarjeta de crédito" : c.n + " cuotas de"; v = c.n === 1 ? c.total : c.cuota; }
        else { e = "Total del viaje"; v = op("efectivo").total; }
        barra.innerHTML = "<span>" + e + "</span><strong>" + esc(TE.dinero(v, m)) + "</strong>";
      }
      var base = app.getAttribute("data-msg-confirmar");
      if (base && ops.length > 1) app.querySelectorAll("[data-wa-confirmar]").forEach(function (a) { a.href = wa(base + "\nForma de pago: " + textoForma()); });
    }
    function pintar() {
      formas.forEach(function (b) { var on = b.getAttribute("data-forma") === forma; b.classList.toggle("activa", on); b.setAttribute("aria-selected", on); });
      moverPastilla();
      cuotasBox.hidden = forma !== "credito";
      frecBox.hidden = !(forma === "travel" && opTravel.planes.length > 1);
      nota.innerHTML = "";
      if (forma === "travel") {
        var pl = plan();
        frecBox.querySelectorAll("button").forEach(function (b) { var on = b.getAttribute("data-frec") === pl.frecuencia; b.classList.toggle("activa", on); b.setAttribute("aria-checked", on); });
        et.textContent = (pl.reserva ? "Reservas con " + TE.dinero(pl.reserva, m) + " y luego " : "") + pl.cuotas + " " + PLURAL_FREC[pl.frecuencia] + " de";
        animarMonto(pl.monto);
        sub.textContent = "Sin recargo. Total: " + TE.dinero(opTravel.total, m);
        nota.innerHTML = "Tu viaje queda pagado el " + esc(TE.fechaLarga(pl.pagos[pl.n - 1].fecha)) + '. <a href="#pago" data-ir-pago>Ver calendario de pagos</a>';
        pintarBloques(pl.n);
        if (pl.reserva && bloques.firstChild) bloques.firstChild.className = "reserva";
      } else if (forma === "credito") {
        var c = opCredito.plazos[iPlazo];
        et.textContent = c.n === 1 ? "Un solo pago de" : c.n + " cuotas de";
        animarMonto(c.n === 1 ? c.total : c.cuota);
        sub.textContent = c.n === 1 ? (info.pp ? TE.dinero(c.total / info.pp, m) + " por persona" : "") : "Total en cuotas: " + TE.dinero(c.total, m);
        rango.value = iPlazo;
        rango.setAttribute("aria-valuetext", c.n === 1 ? "Un solo pago" : c.n + " cuotas");
        rango.style.setProperty("--lleno", (opCredito.plazos.length > 1 ? iPlazo / (opCredito.plazos.length - 1) * 100 : 100) + "%");
        marcas.querySelectorAll("button").forEach(function (b, k) { b.classList.toggle("activa", k === iPlazo); });
        pintarBloques(c.n);
      } else {
        var o = op("efectivo");
        et.textContent = o.antes ? (o.etiqueta || "Precio de promoción") : "Total del viaje";
        animarMonto(o.total);
        sub.textContent = info.pp ? TE.dinero(o.total / info.pp, m) + " por persona" : "";
        if (hayOtras && !o.antes) nota.innerHTML = '<span class="cq-precio__mejor">El mejor precio</span>';
        pintarBloques(0);
      }
      // Promoción: precio anterior tachado y cuenta regresiva (solo en efectivo o transferencia)
      var ef = op("efectivo");
      var promo = forma === "efectivo" && ef && ef.antes ? ef : null;
      antes.hidden = !promo;
      if (promo) antes.textContent = TE.dinero(promo.antes, m);
      caja.classList.toggle("cq-precio--promo", !!promo);
      promoBox.hidden = !promo;
      clearInterval(reloj);
      if (promo) {
        promoBox.innerHTML = '<span class="cq-promo__off">' + promo.descuento + "&nbsp;% de descuento</span>" +
          (promo.hasta ? '<span class="cq-promo__tiempo" data-promo-tiempo></span>' : "");
        if (promo.hasta) { cuentaPromo(promo.hasta); reloj = setInterval(function () { cuentaPromo(promo.hasta); }, 30000); }
      }
      avisarResto();
    }
    function cuentaPromo(hasta) {
      var el = caja.querySelector("[data-promo-tiempo]"); if (!el) return;
      var p = hasta.split("-"), fin = new Date(+p[0], +p[1] - 1, +p[2], 23, 59, 59);
      var ms = fin - new Date();
      if (ms <= 0) { el.textContent = "La promoción terminó"; return; }
      var dias = Math.floor(ms / 864e5), horas = Math.floor(ms % 864e5 / 36e5), min = Math.floor(ms % 36e5 / 6e4);
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v4l2.5 1.5M9.5 2.5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
        "Termina en " + (dias ? dias + (dias === 1 ? " día" : " días") + (horas ? " y " + horas + " h" : "") : horas ? horas + " h " + min + " min" : min + " min");
    }
    function moverPastilla() {
      var act = caja.querySelector(".cq-forma.activa");
      if (!pastilla || !act) return;
      pastilla.style.width = act.offsetWidth + "px";
      pastilla.style.height = act.offsetHeight + "px";
      pastilla.style.transform = "translate(" + act.offsetLeft + "px," + act.offsetTop + "px)";
    }
    if (opCredito) {
      rango.max = opCredito.plazos.length - 1;
      if (opCredito.plazos.length < 2) rango.hidden = true;
      marcas.innerHTML = opCredito.plazos.map(function (c, k) {
        return '<button type="button" data-cuota-i="' + k + '">' + (c.n === 1 ? "1 pago" : c.n) + "</button>";
      }).join("");
      rango.addEventListener("input", function () { iPlazo = +rango.value; pintar(); });
      marcas.addEventListener("click", function (e) {
        var b = e.target.closest("[data-cuota-i]"); if (!b) return;
        iPlazo = +b.getAttribute("data-cuota-i"); pintar();
      });
    }
    if (opTravel && opTravel.planes.length > 1) {
      frecBox.innerHTML = opTravel.planes.map(function (pl) {
        return '<button type="button" role="radio" data-frec="' + pl.frecuencia + '">' + NOMBRE_FREC[pl.frecuencia] + "</button>";
      }).join("");
      frecBox.addEventListener("click", function (e) {
        var b = e.target.closest("[data-frec]"); if (!b) return;
        cambiarFrecuencia(b.getAttribute("data-frec"), "precio"); pintar();
      });
    }
    window.addEventListener("te:frecuencia", function (e) { if (e.detail.origen !== "precio" && forma === "travel") pintar(); });
    caja.addEventListener("click", function (e) {
      var a = e.target.closest("[data-ir-pago]"); if (!a) return;
      e.preventDefault();
      var dest = document.getElementById("pago");
      if (dest) window.scrollTo({ top: dest.getBoundingClientRect().top + scrollY - 70, behavior: sinMovimiento ? "auto" : "smooth" });
    });
    formas.forEach(function (b) {
      b.addEventListener("click", function () { forma = b.getAttribute("data-forma"); pintar(); });
      b.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        var lista = Array.prototype.slice.call(formas), i = lista.indexOf(b) + (e.key === "ArrowRight" ? 1 : -1);
        var sig = lista[(i + lista.length) % lista.length]; sig.focus(); sig.click();
      });
    });
    window.addEventListener("resize", moverPastilla);
    pintar();
    requestAnimationFrame(moverPastilla);
  }

  /* ---------- Incluye ----------
     Cada línea lleva un ícono según lo que dice (boletos, hotel, traslado, tour, comidas,
     check-in, asesoría, seguro…), igual que en el itinerario. */
  var ICONOS_INCLUYE = {
    telefono: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 12.5l1.8 1.8 3.4-3.6M10.5 18.5h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 9.5h.01M12 9.5h.01M15.5 9.5h.01" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    escudo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l7.5 3v5.6c0 4.6-3.1 8.4-7.5 9.8-4.4-1.4-7.5-5.2-7.5-9.8V5.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 8.5v6M9 11.5h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    monedas: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="9" cy="7" rx="5.5" ry="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 7v4c0 1.4 2.5 2.6 5.5 2.6M3.5 11v4c0 1.4 2.5 2.6 5.5 2.6" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="15.5" cy="13" rx="5" ry="2.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 13v4.4c0 1.3 2.2 2.4 5 2.4s5-1.1 5-2.4V13" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    bolsa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 10.5V6.5a3 3 0 0 1 6 0v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    recibo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-2.5-1.5L13 21l-1.5-1.5L10 21l-2.5-1.5L6 21z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8h6M9 12h6M9 16h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    maleta: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="7" width="15" height="12.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 7V4.5h6V7M9 11v5M15 11v5M7.5 19.5v1.5M16.5 19.5v1.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    pasaporte: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.6 10h6.8M12 6.6c1.2 1 1.2 5.8 0 6.8M12 6.6c-1.2 1-1.2 5.8 0 6.8M9 17h6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    estrella: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.6l-5.2 2.8 1-5.9L3.5 9.4l5.9-.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  function tipoIncluye(texto) {
    var t = String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    if (/check.?in|web ?check|pase de abordar/.test(t)) return "telefono";
    if (/seguro|asistencia medica/.test(t)) return "escudo";
    if (/boleto|aere|vuelo|avion|tiquete|ticket/.test(t)) return "vuelo";
    if (/traslado|transporte|shuttle|transfer/.test(t)) return "traslado";
    if (/hotel|hosped|noche|habitaci|alojam|resort|cabana|airbnb/.test(t)) return "hotel";
    if (/tour|entrada|parque|excursi|catamar|visita|crucero|boleto de ingreso/.test(t)) return "tour";
    if (/todo incluido|comida|desayuno|almuerzo|cena|alimenta|bebida/.test(t)) return "comidas";
    if (/asesor|acompan|atencion|soporte|asistencia|guia|tour leader|coordinador/.test(t)) return "chat";
    if (/propina/.test(t)) return "monedas";
    if (/gasto|personal|compra|souvenir/.test(t)) return "bolsa";
    if (/impuesto|tasa|fee|cargo|comision/.test(t)) return "recibo";
    if (/maleta|equipaje|valija/.test(t)) return "maleta";
    if (/visa|pasaporte|documento|migra|declaraci/.test(t)) return "pasaporte";
    return "estrella";
  }
  function htmlIncluye(d) {
    var si = TE.lineasTexto(d.incluye), no = TE.lineasTexto(d.no_incluye);
    if (!si.length && !no.length) return "";
    var CHECK = '<svg class="cq-inc__marca" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var EQUIS = '<svg class="cq-inc__marca" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
    function lista(items, incluido) {
      return '<ul class="cq-inc__lista">' + items.map(function (x, i) {
        var tipo = tipoIncluye(x);
        var ico = ICONOS_DIA[tipo] || ICONOS_INCLUYE[tipo] || "";
        return '<li class="cq-inc cq-inc--' + tipo + '" style="--i:' + i + '">' +
          '<span class="cq-inc__ico">' + ico + '<span class="cq-inc__sello">' + (incluido ? CHECK : EQUIS) + "</span></span>" +
          "<span>" + esc(x) + "</span></li>";
      }).join("") + "</ul>";
    }
    return '<div class="cq-incluye">' +
      (si.length ? '<div class="cq-incluye__col" data-revelar><h3>Incluye <span class="cq-incluye__n">' + si.length + "</span></h3>" + lista(si, true) + "</div>" : "") +
      (no.length ? '<div class="cq-incluye__col cq-incluye__col--no" data-revelar><h3>No incluye</h3>' + lista(no, false) + "</div>" : "") +
    "</div>";
  }


  /* ---------- Pago y vigencia ----------
     Fechas clave, cómo pagar con cada forma, el calendario de Travel Cuotas,
     los términos y condiciones (desplegables) y el aviso de cambios. */
  var ICO_PAGO = {
    anticipo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 12.5l-8 8a2 2 0 0 1-2.8 0l-6.2-6.2a2 2 0 0 1 0-2.8l8-8H19a1.5 1.5 0 0 1 1.5 1.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="8" r="1.6" fill="currentColor"/></svg>',
    limite: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 9.5h18M8 2.8v3.4M16 2.8v3.4M12 13v3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="18.3" r=".6" fill="currentColor" stroke="currentColor"/></svg>'
  };
  function htmlCalendario(opTravel, m, salida) {
    return '<div class="cq-cal" data-revelar data-calendario>' +
      '<div class="cq-cal__cab"><h3>Tu calendario de Travel Cuotas</h3>' +
        (opTravel.planes.length > 1 ? '<div class="cq-frec" role="radiogroup" aria-label="Cada cuánto pagas">' + opTravel.planes.map(function (pl, k) {
          return '<button type="button" role="radio" data-cal-frec="' + pl.frecuencia + '"' + (k === 0 ? ' class="activa" aria-checked="true"' : ' aria-checked="false"') + ">" + NOMBRE_FREC[pl.frecuencia] + "</button>";
        }).join("") + "</div>" : "") +
      "</div>" +
      opTravel.planes.map(function (pl, k) {
        return '<div class="cq-cal__plan' + (k === 0 ? " activo" : "") + '" data-plan="' + pl.frecuencia + '">' +
          '<p class="cq-cal__resumen">' + (pl.reserva ? "Reservas hoy con <strong>" + esc(TE.dinero(pl.reserva, m)) + "</strong> y luego <strong>" + pl.cuotas + " " + PLURAL_FREC[pl.frecuencia] + " de " + esc(TE.dinero(pl.monto, m)) + "</strong>, sin recargo."
            : "<strong>" + pl.n + " " + PLURAL_FREC[pl.frecuencia] + " de " + esc(TE.dinero(pl.monto, m)) + "</strong> sin recargo, empezando hoy.") + "</p>" +
          '<ol class="cq-cal__pagos">' + pl.pagos.map(function (x, i) {
            var nro = pl.reserva ? i : i + 1;
            return '<li class="cq-cal__pago' + (x.reserva ? " cq-cal__pago--reserva" : "") + '" style="--i:' + i + '"><span class="cq-cal__num">' + (x.reserva ? "R" : nro) + "</span>" +
              '<span class="cq-cal__fecha">' + esc(x.reserva ? "Hoy, para reservar" : i === 0 ? "Hoy" : TE.fecha(x.fecha, true)) + "</span>" +
              '<strong class="cq-cal__monto">' + esc(TE.dinero(x.monto, m)) + "</strong></li>";
          }).join("") +
            '<li class="cq-cal__pago cq-cal__pago--listo" style="--i:' + pl.n + '"><span class="cq-cal__num"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
              '<span class="cq-cal__fecha">' + esc(TE.fecha(pl.pagos[pl.n - 1].fecha, true)) + '</span><strong class="cq-cal__monto">Viaje pagado</strong></li>' +
            (salida ? '<li class="cq-cal__pago cq-cal__pago--salida" style="--i:' + (pl.n + 1) + '"><span class="cq-cal__num">' + AVION + "</span>" +
              '<span class="cq-cal__fecha">' + esc(TE.fecha(salida, true)) + '</span><strong class="cq-cal__monto">¡A viajar!</strong></li>' : "") +
          "</ol></div>";
      }).join("") +
      '<p class="cq-cal__nota">El calendario empieza el día que confirmas. Si confirmas otro día, las fechas se corren, pero el viaje siempre queda pagado un mes antes de salir.</p>' +
    "</div>";
  }
  function htmlPago(d) {
    var p = d.pago || {};
    var m = d.precios && d.precios.moneda;
    var f = TE.preciosPorForma(d);
    var opTravel = f.opciones.filter(function (o) { return o.tipo === "travel"; })[0];
    var opCredito = f.opciones.filter(function (o) { return o.tipo === "credito"; })[0];
    var ofrece = f.base && d.opciones_pago;
    var vence = diasHasta(p.vigencia);
    var condiciones = TE.lineasTexto(p.condiciones);
    var tarjetas = [];
    var reserva = TE.montoReserva(d, f.base);
    if (reserva || p.anticipo) tarjetas.push('<div class="cq-pago__item" style="--i:0"><span class="cq-pago__ico">' + ICO_PAGO.anticipo + '</span><span class="cq-et">Para reservar</span><strong>' +
      (reserva ? esc(TE.dinero(reserva, m)) : esc(p.anticipo)) + "</strong>" +
      (reserva ? '<span class="cq-pago__det">Saldo pendiente: ' + esc(TE.dinero(f.base - reserva, m)) + (p.fecha_limite ? ", a más tardar el " + esc(TE.fechaLarga(p.fecha_limite)) : "") + ".</span>" : "") + "</div>");
    if (p.fecha_limite) tarjetas.push('<div class="cq-pago__item" style="--i:1"><span class="cq-pago__ico">' + ICO_PAGO.limite + '</span><span class="cq-et">Fecha límite de pago</span><strong>' + esc(TE.fechaLarga(p.fecha_limite)) + "</strong></div>");
    if (p.vigencia) {
      var frac = vence === null ? 0 : Math.max(0, Math.min(1, vence / 30));
      tarjetas.push('<div class="cq-pago__item cq-pago__item--vigencia' + (vence !== null && vence <= 3 ? " cq-pago__item--pronto" : "") + '" style="--i:2;--frac:' + frac.toFixed(3) + '">' +
        '<span class="cq-anillo" aria-hidden="true"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" class="cq-anillo__fondo"/><circle cx="22" cy="22" r="18" class="cq-anillo__barra"/></svg>' +
          "<b>" + (vence === null || vence < 0 ? "0" : vence) + "</b></span>" +
        '<span class="cq-et">Precio válido hasta</span><strong>' + esc(TE.fechaLarga(p.vigencia)) + "</strong>" +
        '<span class="cq-pago__cuenta">' + (vence < 0 ? "Vencida" : vence === 0 ? "Vence hoy" : vence === 1 ? "Queda 1 día" : "Quedan " + vence + " días") + "</span></div>");
    }

    var formas = [];
    if (ofrece) f.opciones.forEach(function (o) {
      if (o.tipo === "efectivo") formas.push(["efectivo", "Efectivo o transferencia",
        (TE.lineasTexto(p.formas).length ? TE.lineasTexto(p.formas).map(esc).join("<br>") : "Paga en efectivo o con transferencia o depósito bancario.") +
        (o.antes ? '<span class="cq-pago__extra">Con ' + o.descuento + " % de descuento" + (o.hasta ? " hasta el " + esc(TE.fecha(o.hasta)) : "") + ".</span>" : "")]);
      if (o.tipo === "travel") formas.push(["travel", "Travel Cuotas",
        (o.planes[0].reserva ? "Reservas con " + esc(TE.dinero(o.planes[0].reserva, m)) + " y el resto en pagos " : "Pagos ") + o.planes.map(function (pl) { return pl.frecuencia === "quincenal" ? "quincenales" : "mensuales"; }).join(" o ") + " sin recargo. Tu viaje queda pagado a más tardar el " + esc(TE.fechaLarga(o.limite)) + ", un mes antes de salir."]);
      if (o.tipo === "credito") {
        var hayUno = o.plazos.some(function (c) { return c.n === 1; });
        var cuotas = o.plazos.filter(function (c) { return c.n > 1; }).map(function (c) { return c.n; });
        formas.push(["credito", "Tarjeta de crédito",
          (hayUno ? "En un solo pago" : "") + (hayUno && cuotas.length ? " o en " : cuotas.length ? "En " : "") +
          (cuotas.length ? (cuotas.length > 1 ? cuotas.slice(0, -1).join(", ") + " o " + cuotas[cuotas.length - 1] : cuotas[0]) + " cuotas" : "") + "."]);
      }
    });
    else if (p.formas) formas.push(["efectivo", "Formas de pago", TE.lineasTexto(p.formas).map(esc).join("<br>")]);

    if (!tarjetas.length && !formas.length && !condiciones.length) return "";
    return '<div class="cq-pagos">' +
      (tarjetas.length ? '<div class="cq-pago" data-revelar>' + tarjetas.join("") + "</div>" : "") +
      (formas.length ? '<div class="cq-formas-info" data-revelar><h3>Cómo puedes pagar</h3><div class="cq-formas-info__lista">' + formas.map(function (x, i) {
        return '<div class="cq-forma-info cq-forma-info--' + x[0] + '" style="--i:' + i + '"><span class="cq-forma-info__ico">' + ICO_FORMA[x[0]] + "</span>" +
          "<div><strong>" + x[1] + "</strong><p>" + x[2] + "</p></div></div>";
      }).join("") + "</div></div>" : "") +
      (opTravel ? htmlCalendario(opTravel, m, d.salida) : "") +
      (condiciones.length ? '<details class="cq-terminos" data-revelar><summary><span>Términos y condiciones</span><i aria-hidden="true"></i></summary>' +
        '<div class="cq-terminos__cuerpo"><div><ol>' + condiciones.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ol></div></div></details>" : "") +
      '<p class="cq-pago__aviso" data-revelar><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9.5 16.5h-19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v4.5M12 17.3v.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>' +
        "<span>Todo está sujeto a cambios sin previo aviso hasta confirmar y emitir tu reserva: tarifas, disponibilidad, horarios y condiciones de cada proveedor.</span></p>" +
    "</div>";
  }

  /* Calendario: cambia entre quincenal y mensual, sincronizado con el precio */
  function iniciarCalendario() {
    var cal = app.querySelector("[data-calendario]");
    if (!cal) return;
    function mostrar() {
      var fr = frecuenciaTravel;
      if (!cal.querySelector('[data-plan="' + fr + '"]')) return;
      cal.querySelectorAll("[data-plan]").forEach(function (pl) { pl.classList.toggle("activo", pl.getAttribute("data-plan") === fr); });
      cal.querySelectorAll("[data-cal-frec]").forEach(function (b) { var on = b.getAttribute("data-cal-frec") === fr; b.classList.toggle("activa", on); b.setAttribute("aria-checked", on); });
    }
    cal.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cal-frec]"); if (!b) return;
      cambiarFrecuencia(b.getAttribute("data-cal-frec"), "calendario"); mostrar();
    });
    window.addEventListener("te:frecuencia", function (e) { if (e.detail.origen !== "calendario") mostrar(); });
    mostrar();
  }

  /* ---------- Guardar en PDF ----------
     Arma un PDF con los datos de la cotización (no una captura de la página) y lo descarga. */
  async function generarPDF(q) {
    var d = TE.datosVisibles(q.datos || {}), m = d.precios && d.precios.moneda;
    var C2 = { violeta: "#783EEC", lima: "#E6FF6E", turq: "#087C90", tinta: "#121212", suave: "#5B5670", lavanda: "#EEE8FE", papel: "#F4F3F7", noche: "#2C1866", linea: "#DDD8EA", verde: "#1E8A4C" };
    var doc = new TE.PDF(), M = 42, W = doc.W, AN = W - 2 * M, y = 0, ABAJO = doc.H - 56;
    var base = location.pathname.indexOf("/cotizacion/") >= 0 && !/^\/cotizacion\//.test(location.pathname) ? "../" : "/";
    function rutaImg(u) { return /^\//.test(u) && base === "../" ? ".." + u : u; }
    var fotoHotel = (d.hoteles || []).map(function (h) { return fotosDe(h)[0]; })[0];
    var cargas = await Promise.all([
      TE.PDF.jpgDe(rutaImg("/compartido/img/logo-blanco.png"), 600, C2.noche),
      TE.PDF.jpgDe(urlSegura(d.portada) ? rutaImg(urlSegura(d.portada)) : "", 1400),
      TE.PDF.jpgDe(fotoHotel ? rutaImg(fotoHotel) : "", 900)
    ]);
    var IM = cargas.map(function (c) { return c ? doc.agregarImagen(c.bytes, c.w, c.h) : null; });
    var imLogo = IM[0], imPortada = IM[1], imHotel = IM[2];

    function espacio(h) { if (y + h > ABAJO) { doc.nuevaPagina(); y = 46; } }
    function parrafo(txt, o) {
      o = o || {};
      var tam = o.tam || 10, lh = tam * (o.lh || 1.45), x = o.x || M;
      doc.partir(txt, tam, o.negrita, o.ancho || AN - (x - M)).forEach(function (l) {
        espacio(lh); doc.texto(x, y, l, { tam: tam, negrita: o.negrita, color: o.color || C2.tinta }); y += lh;
      });
    }
    function seccion(t) {
      espacio(70); y += 18;
      doc.caja(M, y, 5, 18, 2.5, C2.violeta);
      doc.texto(M + 13, y + 1, t, { tam: 15, negrita: true }); y += 30;
    }
    function dato(x, yy, et, val, ancho) {
      doc.texto(x, yy, et, { tam: 7.5, color: C2.suave });
      doc.partir(val, 10, true, ancho).slice(0, 2).forEach(function (l, i) { doc.texto(x, yy + 11 + i * 12, l, { tam: 10, negrita: true }); });
    }

    // Portada: franja de marca, foto del destino y datos del viaje
    doc.rect(0, 0, W, 92, C2.noche);
    if (imLogo !== null) { var lg = doc.imagenes[imLogo]; var lh = 44, lw = lg.w / lg.h * lh; doc.imagen(imLogo, M, 24, lw, lh); }
    else doc.texto(M, 32, "Travel Expert", { tam: 20, negrita: true, color: "#FFFFFF" });
    doc.texto(W - M, 30, "Cotización de viaje", { tam: 11, negrita: true, color: "#FFFFFF", alinear: "derecha" });
    doc.texto(W - M, 47, "Generada el " + TE.fechaLarga(TE.hoyISO()), { tam: 8.5, color: "#CFC6F2", alinear: "derecha" });
    y = 92;
    if (imPortada !== null) { doc.imagen(imPortada, 0, y, W, 190); y += 190; }
    doc.rect(0, y, W, 5, C2.lima); y += 28;
    if (q.cliente) { doc.texto(M, y, "Preparada para " + q.cliente, { tam: 11, negrita: true, color: C2.violeta }); y += 18; }
    parrafo(q.titulo || d.destino || "Tu viaje", { tam: 24, negrita: true, lh: 1.15 });
    y += 4;
    if (d.intro) parrafo(d.intro, { tam: 10.5, color: C2.suave });

    // Resumen: ruta, fechas, viajeros y total
    var t = TE.totales(d), ruta = rutaViaje(d), f = TE.preciosPorForma(d);
    var ef = f.opciones.filter(function (o) { return o.tipo === "efectivo"; })[0];
    if (TE.visible(d, "resumen")) {
    y += 12; espacio(120);
    var alto = 104;
    doc.caja(M, y, AN, alto, 12, C2.papel);
    var colTot = t.total ? 150 : 0;
    if (colTot) doc.caja(M + AN - colTot, y, colTot, alto, 12, C2.lima);
    var x0 = M + 18;
    if (ruta.desde && ruta.hacia) {
      doc.texto(x0, y + 14, ruta.desde, { tam: 22, negrita: true, color: C2.violeta });
      var wDesde = doc.ancho(ruta.desde, 22, true);
      doc.linea(x0 + wDesde + 10, y + 26, x0 + wDesde + 70, y + 26, C2.violeta, 1.2, true);
      doc.texto(x0 + wDesde + 80, y + 14, ruta.hacia, { tam: 22, negrita: true, color: C2.turq });
      doc.texto(x0, y + 40, [ciudadDe(ruta.desde), ciudadDe(ruta.hacia) || (d.destino || "").split(",")[0]].filter(Boolean).join(" a "), { tam: 8.5, color: C2.suave });
    } else doc.texto(x0, y + 16, d.destino || "", { tam: 16, negrita: true, color: C2.violeta });
    var datosRes = [["Salida", d.salida ? TE.fecha(d.salida, true) : "—"], ["Regreso", d.regreso ? TE.fecha(d.regreso, true) : "—"],
      ["Noches", String(TE.noches(d.salida, d.regreso) || "—")], ["Viajeros", viajerosTexto(d, true) || "—"]];
    var colW = (AN - colTot - 36) / 4;
    datosRes.forEach(function (p, i) { dato(x0 + i * colW, y + 62, p[0], p[1], colW - 6); });
    var xt = M + AN - colTot + 16;
    if (colTot) {
      doc.texto(xt, y + 14, "Total", { tam: 9, negrita: true });
      if (ef && ef.antes) doc.texto(xt, y + 30, "Antes " + TE.dinero(ef.antes, m), { tam: 8.5, color: C2.suave });
      doc.texto(xt, y + 44, TE.dinero(ef ? ef.total : t.total, m), { tam: 16, negrita: true });
      if (d.precios && d.precios.por_persona && t.viajeros > 1) doc.texto(xt, y + 66, TE.dinero((ef ? ef.total : t.total) / t.viajeros, m) + " por persona", { tam: 8.5, negrita: true });
      if (d.pago && d.pago.vigencia) doc.texto(xt, y + 80, "Válido hasta el " + TE.fecha(d.pago.vigencia), { tam: 8, color: C2.suave });
    }
    y += alto + 12;
    }
    parrafo("Tarifas, disponibilidad y horarios sujetos a cambio sin previo aviso hasta confirmar y emitir tu reserva.", { tam: 8.5, color: C2.suave });

    // Vuelos
    var viajes = viajesDeVuelos(d);
    if (viajes.length) {
      seccion("Vuelos");
      parrafo("Itinerario propuesto. Sujeto a confirmación al momento de la emisión.", { tam: 8.5, color: C2.suave });
      y += 4;
      viajes.forEach(function (v) {
        var n = v.tramos.length - 1, filas = v.tramos.length + n;
        var h = 30 + filas * 18 + (v.tramos[0].equipaje ? 16 : 0) + 8;
        espacio(h + 8);
        doc.caja(M, y, AN, h, 10, "#FFFFFF", C2.linea);
        doc.caja(M, y, AN, 24, 10, C2.lavanda); doc.rect(M, y + 14, AN, 10, C2.lavanda);
        doc.texto(M + 12, y + 7, v.nombre.toUpperCase(), { tam: 9, negrita: true, color: C2.violeta });
        doc.texto(M + 12 + doc.ancho(v.nombre.toUpperCase(), 9, true) + 10, y + 7, v.tramos[0].fecha ? TE.fecha(v.tramos[0].fecha, true) : "", { tam: 9, color: C2.suave });
        doc.texto(M + AN - 12, y + 7, n ? n + (n === 1 ? " escala" : " escalas") : "Directo", { tam: 9, negrita: true, color: C2.turq, alinear: "derecha" });
        var yy = y + 32;
        v.tramos.forEach(function (x, k) {
          doc.texto(M + 12, yy, iata(x.origen) + "  " + (x.sale || ""), { tam: 10, negrita: true });
          doc.linea(M + 92, yy + 6, M + 130, yy + 6, C2.violeta, 1, true);
          doc.texto(M + 138, yy, iata(x.destino) + "  " + (x.llega || "") + (llegaOtroDia(x) ? " (+1)" : ""), { tam: 10, negrita: true });
          var aero = [x.aerolinea, x.vuelo ? "Vuelo " + x.vuelo : ""].filter(Boolean).join(", ");
          if (aero) doc.texto(M + AN - 12, yy, aero, { tam: 9, color: C2.suave, alinear: "derecha" });
          yy += 18;
          var e = v.escalas[k];
          if (e) {
            doc.caja(M + 12, yy - 3, 260, 15, 7, "#F7FFD6");
            doc.texto(M + 20, yy, "Escala en " + (ciudadDe(e.lugar) || e.lugar) + (e.espera ? ": " + duracionTexto(e.espera) : ""), { tam: 8.5, negrita: true, color: "#4D5A00" });
            yy += 18;
          }
        });
        if (v.tramos[0].equipaje) doc.texto(M + 12, yy, "Equipaje: " + v.tramos[0].equipaje, { tam: 8.5, color: C2.suave });
        y += h + 10;
      });
    }

    // Hospedaje
    var hoteles = (d.hoteles || []).filter(function (h) { return h.nombre; });
    if (hoteles.length) {
      seccion("Hospedaje");
      hoteles.forEach(function (h, i) {
        var conFoto = i === 0 && imHotel !== null, fw = conFoto ? 170 : 0;
        var tx = M + (conFoto ? fw + 16 : 14), tw = AN - (tx - M) - 14;
        var datos = [["Entrada", h.entrada ? TE.fecha(h.entrada, true) : ""], ["Salida", h.salida ? TE.fecha(h.salida, true) : ""],
          ["Habitaciones", h.habitacion], ["Tipo de habitación", h.tipo_habitacion], ["Alimentación", h.regimen]].filter(function (p) { return p[1]; });
        var hCaja = Math.max(conFoto ? 120 : 0, 48 + Math.ceil(datos.length / 2) * 30);
        espacio(hCaja + 10);
        doc.caja(M, y, AN, hCaja, 10, "#FFFFFF", C2.linea);
        if (conFoto) doc.imagen(imHotel, M + 1, y + 1, fw, hCaja - 2);
        doc.texto(tx, y + 12, h.nombre, { tam: 13, negrita: true });
        if (h.ciudad) doc.texto(tx, y + 29, h.ciudad, { tam: 9, color: C2.suave });
        var noches = TE.noches(h.entrada, h.salida);
        if (noches) { doc.circulo(M + AN - 30, y + 26, 18, C2.lima); doc.texto(M + AN - 30, y + 15, String(noches), { tam: 12, negrita: true, alinear: "centro" }); doc.texto(M + AN - 30, y + 29, noches === 1 ? "noche" : "noches", { tam: 6.5, negrita: true, alinear: "centro" }); }
        datos.forEach(function (p, k) { dato(tx + (k % 2) * (tw / 2), y + 50 + Math.floor(k / 2) * 30, p[0], p[1], tw / 2 - 8); });
        y += hCaja + 10;
      });
    }

    // Traslados
    var tras = (d.traslados || []).filter(function (x) { return x.trayecto; });
    if (tras.length) {
      seccion("Traslados");
      tras.forEach(function (x) {
        espacio(40);
        doc.circulo(M + 6, y + 6, 4, C2.turq);
        doc.texto(M + 18, y, x.trayecto, { tam: 10.5, negrita: true });
        y += 14;
        parrafo([x.fecha ? TE.fecha(x.fecha, true) : "", x.hora, x.modalidad].filter(Boolean).join(", ") + (x.detalle ? ". " + x.detalle : ""), { tam: 9, color: C2.suave, x: M + 18 });
        y += 6;
      });
    }

    // Tours
    var tours = (d.tours || []).filter(function (x) { return x.nombre; });
    if (tours.length) {
      seccion("Tours");
      tours.forEach(function (x) {
        espacio(40);
        doc.circulo(M + 6, y + 6, 4, C2.violeta);
        doc.texto(M + 18, y, x.nombre, { tam: 10.5, negrita: true });
        y += 14;
        parrafo([x.fecha ? TE.fecha(x.fecha, true) : "", x.duracion].filter(Boolean).join(", ") + (x.detalle ? ". " + x.detalle : ""), { tam: 9, color: C2.suave, x: M + 18 });
        y += 6;
      });
    }

    // Itinerario
    var it = (d.itinerario || []);
    if (it.some(function (x) { return x.titulo || x.detalle; })) {
      seccion("Itinerario día a día");
      it.forEach(function (x, i) {
        if (!x.titulo && !x.detalle) return;
        espacio(46);
        doc.circulo(M + 10, y + 9, 10, C2.violeta);
        doc.texto(M + 10, y + 4, String(i + 1), { tam: 9, negrita: true, color: "#FFFFFF", alinear: "centro" });
        var fd = d.salida ? TE.fecha(TE.sumarDias(d.salida, i), true) : "";
        var paisPDF = TE.nombrePais(TE.paisDelDia(d, i));
        doc.texto(M + 30, y, "Día " + (i + 1) + (fd ? ", " + fd : "") + (paisPDF ? ", " + paisPDF : ""), { tam: 8, negrita: true, color: C2.turq });
        y += 12;
        if (x.titulo) parrafo(x.titulo, { tam: 11, negrita: true, x: M + 30 });
        if (x.detalle) parrafo(x.detalle, { tam: 9, color: C2.suave, x: M + 30 });
        var et = TE.etiquetasDelDia(d, i);
        if (et.length) parrafo("Incluye: " + et.map(function (e) { return e.texto; }).join(", "), { tam: 8.5, color: C2.violeta, x: M + 30 });
        y += 8;
      });
    }

    // Qué incluye
    var si = TE.lineasTexto(d.incluye), no = TE.lineasTexto(d.no_incluye);
    if (si.length || no.length) {
      seccion("Qué incluye");
      var colA = (AN - 20) / 2, y0 = y, yA = y, yB = y;
      function lista(items, x, marca, colorMarca) {
        var yl = y0;
        items.forEach(function (it2) {
          var ls = doc.partir(it2, 9.5, false, colA - 22);
          doc.circulo(x + 6, yl + 5.5, 5.5, colorMarca);
          doc.texto(x + 6, yl + 1.6, marca, { tam: 7, negrita: true, alinear: "centro", color: marca === "x" ? "#C0392B" : C2.tinta });
          ls.forEach(function (l, k) { doc.texto(x + 18, yl + k * 13, l, { tam: 9.5 }); });
          yl += ls.length * 13 + 5;
        });
        return yl;
      }
      espacio(Math.max(si.length, no.length) * 18 + 30);
      y0 = y;
      if (si.length) { doc.texto(M, y0, "Incluye", { tam: 10.5, negrita: true }); }
      if (no.length) { doc.texto(M + colA + 20, y0, "No incluye", { tam: 10.5, negrita: true }); }
      y0 += 18;
      yA = si.length ? lista(si, M, "+", C2.lima) : y0;
      yB = no.length ? lista(no, M + colA + 20, "x", "#FFDCD8") : y0;
      y = Math.max(yA, yB) + 4;
    }

    // Precio y formas de pago
    if (t.total) {
      seccion("Precio");
      f.opciones.forEach(function (o) {
        if (o.tipo === "efectivo") {
          espacio(50);
          doc.caja(M, y, AN, 42, 10, C2.papel);
          doc.texto(M + 14, y + 8, "Efectivo o transferencia" + (o.antes ? ", con " + o.descuento + " % de descuento" + (o.hasta ? " hasta el " + TE.fecha(o.hasta) : "") : ""), { tam: 9.5, negrita: true, color: C2.violeta });
          doc.texto(M + 14, y + 23, TE.dinero(o.total, m) + (o.antes ? "  (antes " + TE.dinero(o.antes, m) + ")" : ""), { tam: 13, negrita: true, color: o.antes ? C2.verde : C2.tinta });
          if (d.precios.por_persona && t.viajeros > 1) doc.texto(M + AN - 14, y + 23, TE.dinero(o.total / t.viajeros, m) + " por persona", { tam: 9, color: C2.suave, alinear: "derecha" });
          y += 50;
        }
        if (o.tipo === "travel") {
          o.planes.forEach(function (pl) {
            var filas = Math.ceil(pl.pagos.length / 3);
            var hh = 46 + filas * 15;
            espacio(hh + 8);
            doc.caja(M, y, AN, hh, 10, C2.papel);
            doc.texto(M + 14, y + 8, "Travel Cuotas " + (pl.frecuencia === "quincenal" ? "quincenales" : "mensuales") + ", sin recargo", { tam: 9.5, negrita: true, color: C2.violeta });
            doc.texto(M + 14, y + 23, (pl.reserva ? "Reserva de " + TE.dinero(pl.reserva, m) + " y " : "") + pl.cuotas + " pagos de " + TE.dinero(pl.monto, m), { tam: 12, negrita: true });
            pl.pagos.forEach(function (x, k) {
              var cx = M + 14 + (k % 3) * ((AN - 28) / 3), cy = y + 44 + Math.floor(k / 3) * 15;
              doc.texto(cx, cy, (x.reserva ? "Reserva" : TE.fecha(x.fecha, true)) + ": " + TE.dinero(x.monto, m), { tam: 8.5, color: C2.suave });
            });
            y += hh + 8;
          });
        }
        if (o.tipo === "credito") {
          var hh2 = 30 + o.plazos.length * 14;
          espacio(hh2 + 8);
          doc.caja(M, y, AN, hh2, 10, C2.papel);
          doc.texto(M + 14, y + 8, "Tarjeta de crédito", { tam: 9.5, negrita: true, color: C2.violeta });
          o.plazos.forEach(function (c, k) {
            doc.texto(M + 14, y + 26 + k * 14, c.n === 1 ? "Un solo pago: " + TE.dinero(c.total, m) : c.n + " cuotas de " + TE.dinero(c.cuota, m) + " (total " + TE.dinero(c.total, m) + ")", { tam: 9.5, negrita: c.n === 1 });
          });
          y += hh2 + 8;
        }
      });
      parrafo(leyendaPrecio(d) + (d.precios.nota ? " " + d.precios.nota : ""), { tam: 8.5, color: C2.suave });
    }

    // Pago y vigencia
    var p = d.pago || {}, reserva = TE.montoReserva(d, f.base);
    var lineasPago = [
      reserva || p.anticipo ? ["Para reservar", reserva ? TE.dinero(reserva, m) : p.anticipo] : null,
      reserva ? ["Saldo pendiente", TE.dinero(f.base - reserva, m)] : null,
      p.fecha_limite ? ["Fecha límite de pago", TE.fechaLarga(p.fecha_limite)] : null,
      p.vigencia ? ["Precio válido hasta", TE.fechaLarga(p.vigencia)] : null
    ].filter(Boolean);
    var condiciones = TE.lineasTexto(p.condiciones);
    if (lineasPago.length || p.formas || condiciones.length) {
      seccion("Pago y vigencia");
      if (lineasPago.length) {
        espacio(46);
        var cw = AN / lineasPago.length;
        lineasPago.forEach(function (l, i) {
          doc.caja(M + i * cw + (i ? 4 : 0), y, cw - (i ? 4 : 0) - (i < lineasPago.length - 1 ? 4 : 0), 40, 10, C2.lavanda);
          dato(M + i * cw + 14, y + 8, l[0], l[1], cw - 28);
        });
        y += 52;
      }
      if (TE.lineasTexto(p.formas).length) {
        parrafo("Información para pagar", { tam: 10, negrita: true });
        parrafo(TE.lineasTexto(p.formas).join("\n"), { tam: 9, color: C2.suave });
        y += 6;
      }
      if (condiciones.length) {
        parrafo("Términos y condiciones", { tam: 10, negrita: true });
        condiciones.forEach(function (c, i) {
          var ls = doc.partir(c, 8.5, false, AN - 18);
          espacio(ls.length * 12);
          doc.texto(M, y, (i + 1) + ".", { tam: 8.5, negrita: true, color: C2.violeta });
          ls.forEach(function (l) { doc.texto(M + 16, y, l, { tam: 8.5, color: C2.suave }); y += 12; });
          y += 2;
        });
      }
      y += 4;
      espacio(34);
      doc.caja(M, y, AN, 30, 8, "#FFF6CC");
      doc.texto(M + 12, y + 10, "Todo está sujeto a cambios sin previo aviso hasta confirmar y emitir tu reserva.", { tam: 8.5, negrita: true, color: "#5C4500" });
      y += 40;
    }

    // Nota personal y contacto
    if (d.nota) { y += 6; parrafo(d.nota, { tam: 11, color: C2.violeta }); parrafo("Travel Expert", { tam: 9, negrita: true, color: C2.violeta }); }
    espacio(60); y += 10;
    doc.caja(M, y, AN, 46, 12, C2.noche);
    doc.texto(M + 16, y + 10, "¿Listo para viajar?", { tam: 12, negrita: true, color: "#FFFFFF" });
    var contacto = (C.WHATSAPP ? "WhatsApp +" + String(C.WHATSAPP).replace(/\D/g, "") + "   " : "") + "Instagram @" + (C.INSTAGRAM || "travelexpertgt");
    doc.texto(M + 16, y + 27, "Confírmanos y empezamos con tu reserva.  " + contacto, { tam: 8.5, color: "#CFC6F2" });

    // Pie en cada página
    var total = doc.paginas.length;
    doc.paginas.forEach(function (pg, i) {
      doc.pag = pg;
      doc.linea(M, doc.H - 34, W - M, doc.H - 34, C2.linea, 0.6);
      doc.texto(M, doc.H - 26, "Travel Expert. Planeamos, tú disfrutas.", { tam: 7.5, color: C2.suave });
      doc.texto(W - M, doc.H - 26, "Página " + (i + 1) + " de " + total, { tam: 7.5, color: C2.suave, alinear: "derecha" });
    });
    return doc.blob();
  }
  function nombrePDF(q) {
    var t = String(q.titulo || "cotizacion").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 _-]/g, "").trim() || "cotizacion";
    return "Cotizacion " + t + ".pdf";
  }
  async function descargarPDF(q, boton) {
    var txt = boton ? boton.textContent : "";
    if (boton) { boton.disabled = true; boton.textContent = "Preparando PDF…"; }
    try {
      var blob = await generarPDF(q);
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = nombrePDF(q); a.rel = "noopener";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 8000);
    } catch (e) {
      console.error(e);
      window.print();
    } finally {
      if (boton) { boton.disabled = false; boton.textContent = txt; }
    }
  }

  var opcionSel = "", ultimoQ = null;
  /* Precio de un paquete: desde, por persona; en grupos, reserva, fecha límite y cupos */
  function htmlPrecioPaquete(P, d) {
    var m = P.moneda, grupo = P.tipo === "grupo";
    var filas = [];
    if (grupo && P.cupos) filas.push(["Lugares", P.libres === 0 ? "Agotado" : "Quedan " + P.libres + " de " + P.cupos + " lugares"]);
    if (grupo && P.reserva) filas.push(["Para apartar tu lugar", TE.dinero(P.reserva, m)]);
    if (grupo && P.limite) filas.push(["Saldo a más tardar", TE.fechaLarga(P.limite)]);
    if (d.salida) filas.push(["Salida", TE.fecha(d.salida, true) + (d.regreso ? " · regreso " + TE.fecha(d.regreso, true) : "")]);
    else filas.push(["Fechas", "Tú eliges cuándo viajar"]);
    return '<div class="cq-recibo cq-precio cq-precio--paquete" data-revelar>' +
      '<p class="cq-recibo__cab"><img src="/compartido/img/logo.png" alt="" width="110" height="48"><span>' + (grupo ? "Precio de la salida" : "Precio del paquete") + "</span></p>" +
      '<div class="cq-paq-precio"><span>Desde</span><strong>' + (P.desde ? esc(TE.dinero(P.desde, m)) : "Consúltanos") + "</strong>" + (P.desde ? "<span>por persona</span>" : "") + "</div>" +
      '<dl class="cq-paq-datos">' + filas.map(function (f) { return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd></div>"; }).join("") + "</dl>" +
      '<p class="cq-paq-nota">' + (grupo ? "El precio es por persona. Te confirmamos disponibilidad y formas de pago por WhatsApp." :
        "El precio final depende de tus fechas, de cuántos viajan y de la disponibilidad al reservar. Te armamos tu cotización exacta por WhatsApp.") + "</p>" +
    "</div>";
  }
  function htmlCierrePaquete(P, pasado, agotado, msgP, botonP, msgDudas) {
    var grupo = P.tipo === "grupo";
    return '<section class="cq-cierre" data-revelar>' +
      (pasado ? "<h2>Busquemos tu próxima salida</h2><p>Este viaje ya pasó o ya no está disponible. Escríbenos y te contamos qué viene.</p>"
        : agotado ? "<h2>Esta salida se llenó</h2><p>Déjanos tu nombre y te avisamos si se abre un lugar o cuándo es la próxima salida.</p>"
        : grupo ? "<h2>¿Te apuntas?</h2><p>Escríbenos por WhatsApp para apartar tu lugar. Te mandamos cómo pagar tu reserva y lo que necesitas para viajar.</p>"
        : "<h2>¿Te gusta este viaje?</h2><p>Escríbenos por WhatsApp con tus fechas y cuántos viajan. Te armamos tu cotización exacta.</p>") +
      '<div class="cq-cierre__acciones">' +
        '<a class="cq-boton-wa" href="' + esc(wa(msgP)) + '" target="_blank" rel="noopener"><span>' + WA + "</span>" + esc(botonP) + "</a>" +
        (pasado ? "" : '<a class="cq-boton-borde" href="' + esc(wa(msgDudas)) + '" target="_blank" rel="noopener">Tengo una pregunta</a>') +
      "</div>" +
      '<div class="cq-cierre__util"><button type="button" data-compartir>Compartir este viaje</button></div>' +
    "</section>";
  }

  function pintar(q) {
    // Ciudad y país de los aeropuertos de esta cotización (los guarda el panel)
    if (q && q.datos && TE.registrarAeropuertos) TE.registrarAeropuertos(q.datos.aeropuertos);
    // Opciones A/B/C: se muestra la que el cliente elige (o la que aceptó)
    var qOrig = q, opsCli = TE.opcionesValidas(q.datos || {});
    ultimoQ = qOrig;
    var P = paqActual = q && q.estado === "web" ? q : null;
    var hoyP = TE.hoyISO();
    var pasado = !!(P && ((P.ocultar_el && P.ocultar_el < hoyP) || (P.tipo === "grupo" && P.salida && P.salida < hoyP)));
    var agotado = !!(P && P.tipo === "grupo" && P.libres === 0);
    if (opsCli.length > 1) {
      var acOp = q.datos.aceptacion && q.datos.aceptacion.opcion;
      if (acOp) opcionSel = acOp;
      if (!opsCli.some(function (o) { return o.clave === opcionSel; })) opcionSel = opsCli[0].clave;
      q = TE.conOpcion(q, opcionSel);
    }
    var d = TE.datosVisibles(q.datos || {});
    var t = TE.totales(d);
    var m = d.precios && d.precios.moneda;
    var vencida = P ? false : TE.vencida(d);
    var link = location.href;
    document.title = (q.titulo || "Tu cotización") + " | Travel Expert";

    var etOp = q.datos.opcion_elegida ? " (opción " + q.datos.opcion_elegida.clave + (q.datos.opcion_elegida.nombre ? ": " + q.datos.opcion_elegida.nombre : "") + ")" : "";
    var numTxt = TE.numeroTxt(qOrig) ? " " + TE.numeroTxt(qOrig) : "";
    var msgConfirmar = "Hola, quiero confirmar la cotización" + numTxt + " \"" + (q.titulo || "") + "\"" + etOp + ": " + link;
    var msgDudas = "Hola, tengo una pregunta sobre la cotización" + numTxt + " \"" + (q.titulo || "") + "\": " + link;
    var ac = qOrig.datos && qOrig.datos.aceptacion;
    var msgAceptada = "Hola, acabo de aceptar en línea la cotización" + numTxt + " \"" + (q.titulo || "") + "\"" + etOp + ". ¿Cómo seguimos con el pago? " + link;
    var msgActualizar = "Hola, mi cotización \"" + (q.titulo || "") + "\" venció. ¿Me la pueden actualizar? " + link;
    var nombreP = P ? "\"" + (q.titulo || "") + "\"" + (P.tipo !== "grupo" && P.numero ? " (" + P.numero + ")" : "") : "";
    var msgP = !P ? "" : pasado ? "Hola, vi el viaje " + nombreP + " y ya no está disponible. ¿Tienen una próxima salida parecida? " + link
      : agotado ? "Hola, la salida en grupo " + nombreP + " está llena. Avísame si se abre un lugar o cuándo es la próxima: " + link
      : P.tipo === "grupo" ? "Hola, quiero apartar mi lugar en la salida en grupo " + nombreP + (d.salida ? " del " + TE.fecha(d.salida, true) : "") + ": " + link
      : "Hola, me interesa el paquete " + nombreP + ". ¿Me ayudas con fechas y precio? " + link;
    var botonP = !P ? "" : pasado ? "Preguntar por la próxima" : agotado ? "Avísame si se abre un lugar" : P.tipo === "grupo" ? "Aparta tu lugar" : "Lo quiero";
    if (P) msgDudas = "Hola, tengo una pregunta sobre el viaje " + nombreP + ": " + link;

    var bloques = [
      ["vuelos", "Vuelos", htmlVuelos(d)],
      ["hospedaje", "Hospedaje", htmlHoteles(d)],
      ["traslados", "Traslados", htmlTraslados(d)],
      ["tours", "Tours", htmlTours(d)],
      ["itinerario", "Itinerario día a día", htmlItinerario(d)],
      ["incluye", "Qué incluye", htmlIncluye(d)],
      ["precio", P ? "Precio" : d.precios && d.precios.mostrar_desglose ? "Precio desglosado" : "Precio", P ? htmlPrecioPaquete(P, d) : htmlPrecio(d)],
      ["pago", "Pago y vigencia", P ? "" : htmlPago(d)]
    ].filter(function (b) { return b[2]; });
    var nombresMenu = { vuelos: "Vuelos", hospedaje: "Hospedaje", traslados: "Traslados", tours: "Tours", itinerario: "Itinerario", precio: "Precio", incluye: "Incluye", pago: "Pago" };

    app.innerHTML =
      '<header class="cq-barra"><div class="cq-ancho cq-barra__fila">' +
        '<a class="cq-barra__marca" href="/"><img src="/compartido/img/logo-blanco.png" alt="Travel Expert" width="120" height="52"></a>' +
        (P ? '<span class="cq-barra__num">' + (P.tipo === "grupo" ? "Salida en grupo" : "Paquete" + (P.numero ? " " + esc(P.numero) : "")) + "</span>"
          : TE.numeroTxt(qOrig) ? '<span class="cq-barra__num">Cotización ' + esc(TE.numeroTxt(qOrig)) + "</span>" : "") +
        (q.estado === "borrador" ? '<span class="cq-chip cq-chip--borrador">Vista previa, aún no enviada</span>' : "") +
        (q.estado === "aceptada" ? '<span class="cq-chip cq-chip--ok">Viaje confirmado ✓</span>' : "") +
        '<button type="button" class="cq-barra__compartir" data-compartir><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="6" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="19" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4" stroke="currentColor" stroke-width="1.8"/></svg><span>Compartir</span></button>' +
      "</div></header>" +

      htmlPortada(q, d, t, m) +

      (opsCli.length > 1 && q.estado !== "aceptada" ? '<section class="cq-opciones" aria-labelledby="cq-op-t"><div class="cq-ancho">' +
        '<p class="cq-opciones__t" id="cq-op-t">' + (P ? "Este viaje tiene " + opsCli.length + " opciones. Elige una para ver su hospedaje:" : "Te preparamos " + opsCli.length + " opciones. Elige una para ver su hospedaje y su precio:") + "</p>" +
        '<div class="cq-opciones__lista" role="radiogroup" aria-labelledby="cq-op-t">' + opsCli.map(function (o) {
          var activa = o.clave === opcionSel;
          return '<button type="button" role="radio" aria-checked="' + activa + '" class="cq-opcion' + (activa ? " activa" : "") + '" data-opcion="' + esc(o.clave) + '">' +
            '<span class="cq-opcion__letra">' + esc(o.clave) + '</span><span class="cq-opcion__txt"><strong>' + esc(o.nombre || "Opción " + o.clave) + "</strong>" + (P ? "" : "<small>" + esc(TE.dinero(o.precio, m)) + "</small>") + "</span></button>";
        }).join("") + "</div></div></section>" : "") +

      (bloques.length > 1 ? '<nav class="cq-menu" aria-label="Secciones de la cotización"><div class="cq-ancho cq-menu__fila">' +
        bloques.map(function (b) { return '<a href="#' + b[0] + '" data-menu="' + b[0] + '">' + nombresMenu[b[0]] + "</a>"; }).join("") +
      "</div></nav>" : "") +

      '<main class="cq-ancho cq-cuerpo">' +
        (pasado ? '<div class="cq-aviso" role="status"><strong>Este viaje ya no está disponible.</strong> <a href="' + esc(wa(msgP)) + '" target="_blank" rel="noopener">Pregúntanos por la próxima salida</a>.</div>' : "") +
        (vencida ? '<div class="cq-aviso" role="status"><strong>Esta cotización venció el ' + esc(TE.fechaLarga(d.pago.vigencia)) + '.</strong> Los precios pueden haber cambiado. <a href="' + esc(wa(msgActualizar)) + '" target="_blank" rel="noopener">Pide una actualización</a>.</div>' : "") +
        bloques.map(function (b) { return seccion(b[0], b[1], b[2]); }).join("") +
        (d.nota ? '<aside class="cq-nota" data-revelar><p>' + esc(d.nota).replace(/\n/g, "<br>") + '</p><span class="cq-nota__firma">— ' + esc(C.FIRMA || "Travel Expert") + "</span></aside>" : "") +

        (P ? htmlCierrePaquete(P, pasado, agotado, msgP, botonP, msgDudas) :
        '<section class="cq-cierre" data-revelar>' +
          (q.estado === "aceptada" && ac
            ? "<h2>¡Aceptaste tu cotización!</h2><p>La aceptaste el " + esc(TE.fechaLarga(String(ac.fecha || "").slice(0, 10))) + " a nombre de " + esc(ac.nombre || "") + esc(etOp) + ". Avísanos por WhatsApp y te enviamos los pasos para tu pago.</p>"
            : q.estado === "aceptada"
            ? "<h2>¡Tu viaje está confirmado!</h2><p>Gracias por viajar con nosotros. Te escribimos por WhatsApp con los siguientes pasos.</p>"
            : vencida
              ? "<h2>Pidamos precios actualizados</h2><p>Escríbenos y te enviamos esta cotización con los precios de hoy.</p>"
              : "<h2>¿Listo para viajar?</h2><p>Confírmanos por WhatsApp y empezamos con tu reserva. Si tienes dudas o quieres cambiar algo, también escríbenos.</p>") +
          '<div class="cq-cierre__acciones">' +
            '<a class="cq-boton-wa" href="' + esc(wa(vencida ? msgActualizar : q.estado === "aceptada" ? (ac ? msgAceptada : msgDudas) : msgConfirmar)) + '"' + (vencida || q.estado === "aceptada" ? "" : " data-wa-confirmar") + ' target="_blank" rel="noopener"><span>' + WA + "</span>" +
              (vencida ? "Pedir actualización" : q.estado === "aceptada" ? "Escribir por WhatsApp" : "Confirmar por WhatsApp") + "</a>" +
            (vencida || q.estado !== "enviada" ? "" : '<button type="button" class="cq-boton-borde cq-boton-aceptar" data-aceptar>Aceptar en línea</button>') +
            (vencida || q.estado === "aceptada" ? "" : '<a class="cq-boton-borde" href="' + esc(wa(msgDudas)) + '" target="_blank" rel="noopener">Tengo una pregunta</a>') +
          "</div>" +
          '<div class="cq-cierre__util">' +
            '<button type="button" data-compartir>Compartir con mis compañeros de viaje</button>' +
            '<button type="button" data-imprimir>Guardar en PDF</button>' +
          "</div>" +
        "</section>") +
      "</main>" +

      '<footer class="cq-pie"><div class="cq-ancho cq-pie__fila"><img src="/compartido/img/logo-lema-blanco.png" alt="Travel Expert. Planeamos, tú disfrutas." width="430" height="200"><span>Agencia de viajes guatemalteca, con atención 100&nbsp;% en línea.</span></div></footer>' +

      (P ? (pasado || !P.desde ? "" : '<div class="cq-accion" data-accion><div class="cq-ancho cq-accion__fila">' +
          '<div class="cq-accion__total"><span>Desde, por persona</span><strong>' + esc(TE.dinero(P.desde, P.moneda)) + "</strong></div>" +
          '<a class="cq-boton-wa cq-boton-wa--chico" href="' + esc(wa(msgP)) + '" target="_blank" rel="noopener"><span>' + WA + "</span>" + (agotado ? "Avísame" : P.tipo === "grupo" ? "Apartar" : "Lo quiero") + "</a>" +
        "</div></div>") :
      vencida || q.estado === "aceptada" || !t.total ? "" :
        '<div class="cq-accion" data-accion><div class="cq-ancho cq-accion__fila">' +
          '<div class="cq-accion__total"><span>Total del viaje</span><strong>' + esc(TE.dinero(t.total, m)) + "</strong></div>" +
          '<a class="cq-boton-wa cq-boton-wa--chico" href="' + esc(wa(msgConfirmar)) + '" data-wa-confirmar target="_blank" rel="noopener"><span>' + WA + "</span>Confirmar</a>" +
        "</div></div>");

    app.setAttribute("data-msg-confirmar", P || vencida || q.estado === "aceptada" ? "" : msgConfirmar);
    activar(q);
  }

  /* ---------- Interacción y animaciones ---------- */
  /* Aceptar en línea: nombre completo y términos. Queda registrado con fecha. */
  function abrirAceptar(q) {
    if (modoVista) { alert("En la vista previa del panel no se puede aceptar."); return; }
    var d = q.datos || {}, t = TE.totales(d), m = d.precios && d.precios.moneda, op = d.opcion_elegida;
    var capa = document.createElement("div");
    capa.className = "cq-modal";
    capa.innerHTML = '<form class="cq-modal__caja" role="dialog" aria-modal="true" aria-labelledby="cq-ac-t" novalidate>' +
      '<h2 id="cq-ac-t">Aceptar la cotización</h2>' +
      '<p class="cq-modal__viaje"><strong>' + esc(q.titulo || "Tu viaje") + "</strong>" + (op ? "<br>Opción " + esc(op.clave) + (op.nombre ? ": " + esc(op.nombre) : "") : "") + "<br>Total: " + esc(TE.dinero(t.total, m)) + "</p>" +
      '<label class="cq-modal__campo">Tu nombre completo<input name="nombre" autocomplete="name" required maxlength="120"></label>' +
      '<label class="cq-modal__check"><input type="checkbox" name="terminos" required><span>Leí y acepto los <a href="#pago" data-ver-terminos>términos y condiciones</a>. Entiendo que tarifas y disponibilidad se confirman al hacer la reserva.</span></label>' +
      '<p class="cq-modal__error" role="alert" hidden></p>' +
      '<div class="cq-modal__botones"><button type="button" class="cq-modal__no" data-cerrar>Cancelar</button><button type="submit" class="cq-modal__si">Aceptar cotización</button></div>' +
    "</form>";
    document.body.appendChild(capa);
    var form = capa.querySelector("form"), err = capa.querySelector(".cq-modal__error");
    var cerrar = function () { capa.remove(); document.removeEventListener("keydown", tecla); };
    var tecla = function (e) { if (e.key === "Escape") cerrar(); };
    document.addEventListener("keydown", tecla);
    capa.addEventListener("click", function (e) {
      if (e.target === capa || e.target.closest("[data-cerrar]")) cerrar();
      if (e.target.closest("[data-ver-terminos]")) {
        e.preventDefault(); cerrar();
        var det = app.querySelector(".cq-terminos"); if (det) { det.open = true; det.scrollIntoView({ block: "start" }); }
      }
    });
    form.nombre.focus();
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      err.hidden = true;
      var nombre = form.nombre.value.trim();
      if (nombre.length < 3) { err.textContent = "Escribe tu nombre completo."; err.hidden = false; form.nombre.focus(); return; }
      if (!form.terminos.checked) { err.textContent = "Para aceptar, marca que leíste los términos y condiciones."; err.hidden = false; return; }
      var btn = form.querySelector(".cq-modal__si"); btn.disabled = true; btn.textContent = "Enviando…";
      try {
        var ok = await TE.db.aceptar(slugActual(), nombre, op ? op.clave : null);
        if (!ok) { err.textContent = "Esta cotización ya no se puede aceptar en línea (venció o ya fue aceptada). Escríbenos por WhatsApp."; err.hidden = false; btn.disabled = false; btn.textContent = "Aceptar cotización"; return; }
        cerrar();
        var nueva = await TE.db.porSlug(slugActual());
        pintar(nueva || q);
        var cierre = app.querySelector(".cq-cierre"); if (cierre) cierre.scrollIntoView({ block: "center" });
      } catch (ex) {
        console.error(ex);
        err.textContent = "No se pudo enviar. Revisa tu conexión e intenta de nuevo, o escríbenos por WhatsApp."; err.hidden = false;
        btn.disabled = false; btn.textContent = "Aceptar cotización";
      }
    });
  }

  function activar(q) {
    // Elegir opción A/B/C
    app.querySelectorAll("[data-opcion]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-opcion") === opcionSel) return;
        opcionSel = b.getAttribute("data-opcion");
        var y = window.scrollY;
        pintar(ultimoQ);
        window.scrollTo(0, y);
        var nb = app.querySelector('[data-opcion="' + opcionSel + '"]'); if (nb) nb.focus();
      });
    });
    app.querySelectorAll("[data-aceptar]").forEach(function (b) { b.addEventListener("click", function () { abrirAceptar(q); }); });
    // Compartir
    app.querySelectorAll("[data-compartir]").forEach(function (btn) {
      var original = btn.innerHTML;
      btn.addEventListener("click", async function () {
        var url = location.href;
        if (navigator.share) { try { await navigator.share({ title: q.titulo || "Cotización", url: url }); } catch (e) {} return; }
        try {
          await navigator.clipboard.writeText(url);
          btn.classList.add("copiado"); btn.innerHTML = "<span>¡Link copiado!</span>";
          setTimeout(function () { btn.classList.remove("copiado"); btn.innerHTML = original; }, 2200);
        } catch (e) { window.prompt("Copia este link:", url); }
      });
    });
    var imp = app.querySelector("[data-imprimir]");
    if (imp) imp.addEventListener("click", function () { TE.PDF ? descargarPDF(q, imp) : window.print(); });

    // Letras tipo pantalla de aeropuerto en el pase de la portada
    if (!sinMovimiento) {
      var LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      app.querySelectorAll("[data-flap]").forEach(function (flap, f) {
        flap.querySelectorAll("span").forEach(function (celda, i) {
          var final = celda.textContent;
          for (var p = 0; p <= 6; p++) {
            (function (p) {
              setTimeout(function () {
                celda.textContent = p === 6 ? final : LETRAS[Math.floor(Math.random() * 26)];
                celda.classList.remove("gira"); void celda.offsetWidth; celda.classList.add("gira");
              }, 700 + f * 350 + i * 110 + p * 70);
            })(p);
          }
        });
      });
    }

    // Total que cuenta desde cero cuando el pase termina de entrar
    var total = app.querySelector("[data-contar]");
    if (total && !sinMovimiento) {
      var meta = +total.getAttribute("data-contar"), mon = total.getAttribute("data-moneda");
      total.style.minWidth = total.offsetWidth + "px";
      total.textContent = TE.dinero(0, mon);
      setTimeout(function () {
        var t0 = performance.now(), dur = 1300;
        (function paso(ahora) {
          var x = Math.min(1, (ahora - t0) / dur), e = 1 - Math.pow(1 - x, 3);
          total.textContent = TE.dinero(x < 1 ? Math.round(meta * e) : meta, mon);
          if (x < 1) requestAnimationFrame(paso);
        })(t0);
      }, 1250);
    }

    // El pase se inclina con el mouse (solo en compu)
    var mov = app.querySelector("[data-inclinar]");
    var portadaEl = app.querySelector(".cq-portada");
    if (mov && portadaEl && !sinMovimiento && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      portadaEl.addEventListener("pointermove", function (e) {
        var r = mov.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) / r.width, y = (e.clientY - (r.top + r.height / 2)) / r.height;
        mov.style.setProperty("--ry", Math.max(-1, Math.min(1, x)) * 7 + "deg");
        mov.style.setProperty("--rx", Math.max(-1, Math.min(1, y)) * -6 + "deg");
      });
      portadaEl.addEventListener("pointerleave", function () {
        mov.style.setProperty("--ry", "0deg"); mov.style.setProperty("--rx", "0deg");
      });
    }

    // La foto baja más lento que la página al hacer scroll
    var foto = app.querySelector(".cq-portada__foto");
    if (foto && portadaEl && !sinMovimiento) {
      var pendiente = false;
      window.addEventListener("scroll", function () {
        if (pendiente) return; pendiente = true;
        requestAnimationFrame(function () {
          pendiente = false;
          var y = window.scrollY;
          if (y < portadaEl.offsetHeight + 200) foto.style.translate = "0 " + (y * 0.28).toFixed(1) + "px";
        });
      }, { passive: true });
    }

    iniciarGalerias();
    iniciarPrecio();
    iniciarCalendario();

    // Aparecer al bajar
    var revelables = app.querySelectorAll("[data-revelar]");
    if (!sinMovimiento && "IntersectionObserver" in window) {
      document.documentElement.classList.add("cq-js");
      var obs = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); } });
      }, { rootMargin: "0px 0px -10% 0px" });
      revelables.forEach(function (el) { obs.observe(el); });
    }

    // Menú de secciones: resalta dónde vas
    var enlaces = app.querySelectorAll("[data-menu]");
    var secciones = app.querySelectorAll("[data-seccion]");
    var menu = app.querySelector(".cq-menu__fila");
    // los enlaces desplazan sin cambiar el link (el link identifica la cotización)
    enlaces.forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var destino = document.getElementById(a.getAttribute("data-menu"));
        if (destino) destino.scrollIntoView({ behavior: sinMovimiento ? "auto" : "smooth", block: "start" });
      });
    });
    if (enlaces.length && "IntersectionObserver" in window) {
      var actual = null;
      var marcar = function (id) {
        if (id === actual) return;
        actual = id;
        enlaces.forEach(function (a) {
          var si = a.getAttribute("data-menu") === id;
          a.classList.toggle("activo", si);
          if (si && menu && menu.scrollWidth > menu.clientWidth) menu.scrollTo({ left: a.offsetLeft - 16, behavior: "smooth" });
        });
      };
      var espia = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) marcar(e.target.id); });
      }, { rootMargin: "-35% 0px -60% 0px" });
      secciones.forEach(function (s) { espia.observe(s); });
    }

    // Itinerario: la línea se dibuja según lo que llevas bajado
    var it = app.querySelector("[data-itinerario]");
    var avance = app.querySelector("[data-itinerario-avance]");
    // Barra inferior: aparece después de la portada y se esconde al llegar al cierre
    var accion = app.querySelector("[data-accion]");
    var portada = app.querySelector(".cq-portada");
    var cierre = app.querySelector(".cq-cierre");
    var pendiente = false;
    function alBajar() {
      pendiente = false;
      var vh = window.innerHeight;
      if (it && avance) {
        var r = it.getBoundingClientRect();
        var p = Math.min(1, Math.max(0, (vh * .6 - r.top) / r.height));
        avance.style.transform = "scaleY(" + p.toFixed(3) + ")";
      }
      if (accion) {
        var trasPortada = portada ? portada.getBoundingClientRect().bottom < 0 : true;
        var antesCierre = cierre ? cierre.getBoundingClientRect().top > vh * .85 : true;
        accion.classList.toggle("cq-accion--visible", trasPortada && antesCierre);
      }
    }
    window.addEventListener("scroll", function () { if (!pendiente) { pendiente = true; requestAnimationFrame(alBajar); } }, { passive: true });
    window.addEventListener("resize", alBajar);
    alBajar();
  }

  function noEncontrada() {
    if (modoPaquete) {
      document.title = "Viaje no encontrado | Travel Expert";
      app.innerHTML = '<div class="cq-vacio">' +
        '<a class="cq-barra__marca" href="/"><img src="/compartido/img/logo-blanco.png" alt="Travel Expert" width="120" height="52"></a>' +
        '<p class="cq-vacio__codigo">' + letrasFlap("???") + "</p>" +
        "<h1>No encontramos este viaje</h1>" +
        "<p>Puede que el link esté incompleto o que el viaje ya no esté publicado. Mira las salidas que tenemos ahora o escríbenos.</p>" +
        '<a class="cq-boton-wa" href="/#paquetes">Ver próximas salidas</a>' +
      "</div>";
      return;
    }
    document.title = "Cotización no encontrada | Travel Expert";
    app.innerHTML =
      '<div class="cq-vacio">' +
        '<a class="cq-barra__marca" href="/"><img src="/compartido/img/logo-blanco.png" alt="Travel Expert" width="120" height="52"></a>' +
        '<p class="cq-vacio__codigo">' + letrasFlap("???") + "</p>" +
        "<h1>No encontramos esta cotización</h1>" +
        "<p>Puede que el link esté incompleto o que la cotización ya no esté disponible. Escríbenos y te la enviamos de nuevo.</p>" +
        '<a class="cq-boton-wa" href="' + esc(wa("Hola, no puedo abrir mi cotización: " + location.href)) + '" target="_blank" rel="noopener"><span>' + WA + "</span>Escribir por WhatsApp</a>" +
      "</div>";
  }

  async function iniciar() {
    var slug = slugActual();
    if (!slug) return noEncontrada();
    try {
      // WhatsApp y firma de Mi negocio llegan en paralelo con la cotización
      var r = await Promise.all([modoPaquete ? TE.db.paquete(slug) : TE.db.porSlug(slug), TE.sitio ? TE.sitio.listo() : null]);
      var q = r[0];
      if (!q) return noEncontrada();
      pintar(q);
    } catch (e) {
      console.error(e);
      app.innerHTML = '<div class="cq-vacio"><h1>No se pudo cargar la cotización</h1><p>Revisa tu conexión e intenta de nuevo.</p><button class="cq-boton-wa" onclick="location.reload()">Intentar de nuevo</button></div>';
    }
  }
  function irASeccion(clave) {
    var el = clave === "nota" ? app.querySelector(".cq-nota") : document.getElementById(clave);
    if (!el || clave === "datos" || clave === "secciones") { window.scrollTo(0, 0); return; }
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64);
  }
  if (modoVista) {
    app.innerHTML = '<div class="cq-vacio"><p>Cargando vista previa…</p></div>';
    window.addEventListener("message", function (e) {
      if (e.source !== window.parent || !e.data) return;
      if (e.data.tipo === "te-vista" && e.data.q) {
        var y = window.scrollY;
        pintar(e.data.q);
        if (e.data.ir) irASeccion(e.data.ir); else window.scrollTo(0, y);
      }
      if (e.data.tipo === "te-ir") irASeccion(e.data.seccion);
    });
    window.parent.postMessage({ tipo: "te-vista-lista" }, location.origin === "null" ? "*" : location.origin);
  } else {
    window.addEventListener("hashchange", iniciar);
    iniciar();
  }
})();
