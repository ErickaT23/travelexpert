/* =========================================================
   Mi viaje: lo que ve el cliente que ya compró.
   Cuenta regresiva, lo próximo que le toca, sus códigos de reserva,
   hotel, traslados y tours, clima, pagos, día a día, tips,
   sugerencias, documentos y a quién llamar.
   Se abre con /viaje/?id=CODIGO (o /viaje/index.html#CODIGO).
   ========================================================= */
(function () {
  "use strict";
  var TE = window.TE || {};
  var C = window.TE_CONFIG || {};
  var app = document.getElementById("app");
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function token() {
    var q = new URLSearchParams(location.search).get("id");
    if (q) return q;
    return location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : "";
  }
  function codigo(x) { return String(x || "").trim().toUpperCase(); }
  function ciudad(c) { return (TE.ciudadIATA && TE.ciudadIATA(c)) || codigo(c); }
  function tel(t) { var n = String(t || "").replace(/[^\d+]/g, ""); return n ? "tel:" + n : ""; }
  function waDe(t) { var n = String(t || "").replace(/\D/g, ""); if (n.length === 8) n = "502" + n; return n.length >= 10 ? "https://wa.me/" + n : ""; }
  function wa(msg) {
    var n = (C.WHATSAPP || "").replace(/\D/g, "");
    return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(msg) : "https://www.instagram.com/" + (C.INSTAGRAM || "travelexpertgt") + "/";
  }
  function mapa(direccion) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(direccion); }
  function diasEntre(a, b) { var pa = a.split("-"), pb = b.split("-"); return Math.round((new Date(+pb[0], pb[1] - 1, +pb[2]) - new Date(+pa[0], pa[1] - 1, +pa[2])) / 864e5); }
  function din(n, m) { return esc(TE.dinero(n, m)); }
  function fechaHora(fecha, hora) { if (!fecha) return null; var p = fecha.split("-"), h = String(hora || "").split(":"); return new Date(+p[0], p[1] - 1, +p[2], +h[0] || 0, +h[1] || 0); }

  var ICO = {
    copiar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    avion: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)"/></svg>',
    tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h3.5l1.7 4.3-2.2 1.5a11 11 0 0 0 6.2 6.2l1.5-2.2L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    mapa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l4 4v14H7z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M14 3v4h4M10 12h5M10 16h5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2-.2-.2-.5-.3z"/></svg>',
    hotel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V6M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="11" r="1.9" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    carro: '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H20l5.5 6.2 2.3.9A1.9 1.9 0 0 1 29 12.9V17a1 1 0 0 1-1 1h-1.6M8.6 18H20M4.4 18H3V6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18.3" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="23.3" cy="18.3" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    tour: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 5.8l2.3 6.2-2.3 6.2-2.3-6.2z" fill="currentColor"/></svg>',
    moneda: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M14.8 9.2c-.5-1-1.6-1.6-2.8-1.6-1.6 0-2.8.9-2.8 2.1 0 2.9 5.8 1.6 5.8 4.4 0 1.2-1.3 2.2-3 2.2-1.3 0-2.5-.6-3-1.6M12 6v1.6M12 16.4V18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    enchufe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3v4M16 3v4M6 7h12v4a6 6 0 0 1-12 0zM12 17v4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sirena: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17v-5a6 6 0 0 1 12 0v5M4 17h16v3H4zM12 3v2M4.5 6l1.4 1.4M19.5 6l-1.4 1.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    idea: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /* ---------- Clima: íconos con un poco de movimiento ---------- */
  function tipoClima(s) {
    s = String(s || "");
    if (/thunder/.test(s)) return ["tormenta", "Tormentas"];
    if (/snow|sleet/.test(s)) return ["nieve", "Nieve"];
    if (/fog/.test(s)) return ["niebla", "Niebla"];
    if (/rain/.test(s)) return [/light/.test(s) ? "llovizna" : "lluvia", /showers/.test(s) ? "Chubascos" : /light/.test(s) ? "Lluvia ligera" : "Lluvia"];
    if (/partlycloudy|fair/.test(s)) return ["parcial", "Parcialmente nublado"];
    if (/cloudy/.test(s)) return ["nublado", "Nublado"];
    return ["sol", "Despejado"];
  }
  function iconoClima(t) {
    var sol = '<g class="cl-sol"><circle cx="12" cy="12" r="4.2" fill="#FFC93C"/><g stroke="#FFC93C" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></g>';
    var nube = function (x, y, c) { return '<path class="cl-nube" transform="translate(' + x + " " + y + ')" d="M6 14h10a3.5 3.5 0 0 0 .2-7A5 5 0 0 0 6.6 8 3 3 0 0 0 6 14z" fill="' + c + '"/>'; };
    var gotas = '<g class="cl-gotas" stroke="#3BA7D9" stroke-width="1.8" stroke-linecap="round"><path d="M8 18.5l-.8 2M12 18.5l-.8 2M16 18.5l-.8 2"/></g>';
    var svg = {
      sol: sol,
      parcial: '<g transform="translate(-3 -3) scale(.85)">' + sol + "</g>" + nube(3, 4, "#E8E4F3"),
      nublado: nube(-1, 1, "#C9C2DE") + nube(3, 4, "#E8E4F3"),
      llovizna: nube(1, 0, "#D6D0E8") + gotas,
      lluvia: nube(1, 0, "#B9B1D4") + gotas,
      tormenta: nube(1, 0, "#9C93BD") + '<path class="cl-rayo" d="M12.5 15l-2 4h2.5l-1.5 3.5" fill="none" stroke="#FFC93C" stroke-width="1.8" stroke-linejoin="round"/>',
      nieve: nube(1, 0, "#D6D0E8") + '<g class="cl-gotas" fill="#9FD8F0"><circle cx="8" cy="19.5" r="1"/><circle cx="12" cy="20.5" r="1"/><circle cx="16" cy="19.5" r="1"/></g>',
      niebla: nube(1, -2, "#D6D0E8") + '<g stroke="#C9C2DE" stroke-width="1.8" stroke-linecap="round"><path class="cl-nube" d="M4 17h16M6 20h12"/></g>'
    }[t] || sol;
    return '<svg class="cl cl--' + t + '" viewBox="0 0 24 24" aria-hidden="true">' + svg + "</svg>";
  }

  /* El código de reserva en fichas, como pantalla de aeropuerto */
  function fichas(txt) {
    return '<span class="mv-fichas" aria-hidden="true">' + Array.from(txt).map(function (l, i) { return '<span style="--i:' + i + '">' + esc(l) + "</span>"; }).join("") + "</span>";
  }
  function botonCopiar(valor, que) {
    return '<button type="button" class="mv-copiar" data-copiar="' + esc(valor) + '" aria-label="Copiar ' + esc(que) + " " + esc(valor) + '">' + ICO.copiar + "<span>Copiar</span></button>";
  }

  /* ---------- Línea de tiempo: todo lo que pasa en el viaje, en orden ---------- */
  function eventos(d) {
    var ev = [];
    var tramos = d.vuelos.filter(function (v) { return v.fecha; });
    tramos.forEach(function (v) {
      ev.push({ cuando: fechaHora(v.fecha, v.sale), conHora: !!v.sale, fecha: v.fecha, tipo: "vuelo", titulo: "Vuelo " + codigo(v.origen) + " → " + codigo(v.destino),
        det: [v.aerolinea, codigo(v.vuelo), ciudad(v.origen) + " a " + ciudad(v.destino)].filter(Boolean).join(" · "), pnr: codigo(v.localizador), ir: "vuelos" });
    });
    d.traslados.forEach(function (t) { if (t.fecha) ev.push({ cuando: fechaHora(t.fecha, t.hora), conHora: !!t.hora, fecha: t.fecha, tipo: "traslado", titulo: "Traslado", det: t.trayecto, ir: "traslados" }); });
    d.tours.forEach(function (t) { if (t.fecha) ev.push({ cuando: fechaHora(t.fecha, ""), conHora: false, fecha: t.fecha, tipo: "tour", titulo: t.nombre, det: t.encuentro ? "Punto de encuentro: " + t.encuentro : t.duracion || "", ir: "traslados" }); });
    d.hoteles.forEach(function (h) {
      if (h.entrada) ev.push({ cuando: fechaHora(h.entrada, "15:00"), conHora: false, fecha: h.entrada, tipo: "hotel", titulo: "Check-in en " + h.nombre, det: h.confirmacion ? "Confirmación " + h.confirmacion : "", ir: "hotel" });
    });
    return ev.filter(function (e) { return e.cuando; }).sort(function (a, b) { return a.cuando - b.cuando; });
  }
  function cuando(e, ahora) {
    var hoyISO = TE.hoyISO(), n = diasEntre(hoyISO, e.fecha);
    var hora = e.conHora ? " a las " + String(e.cuando.getHours()).padStart(2, "0") + ":" + String(e.cuando.getMinutes()).padStart(2, "0") : "";
    if (n === 0) {
      if (e.conHora) { var min = Math.round((e.cuando - ahora) / 6e4); if (min > 0 && min < 180) return "En " + (min >= 60 ? Math.floor(min / 60) + " h " : "") + (min % 60) + " min"; }
      return "Hoy" + hora;
    }
    if (n === 1) return "Mañana" + hora;
    if (n < 7) return "El " + DIAS[e.cuando.getDay()] + " " + e.cuando.getDate() + hora;
    return "El " + TE.fecha(e.fecha, true) + hora;
  }
  function htmlProximo(d) {
    var ahora = new Date(), lista = eventos(d);
    var prox = lista.filter(function (e) { return e.conHora ? e.cuando > ahora : e.fecha >= TE.hoyISO(); })[0];
    if (!prox) return "";
    var ico = { vuelo: ICO.avion, traslado: ICO.carro, tour: ICO.tour, hotel: ICO.hotel }[prox.tipo];
    return '<section class="mv-prox mv-revelar" aria-labelledby="t-prox"><div class="mv-prox__ico">' + ico + "</div>" +
      '<div class="mv-prox__txt"><p class="mv-et" id="t-prox">Lo próximo</p><strong>' + esc(prox.titulo) + "</strong>" +
      "<span>" + esc(prox.det || "") + "</span>" + '<p class="mv-prox__cuando" data-prox-cuando>' + esc(cuando(prox, ahora)) + "</p>" +
      (prox.pnr ? '<p class="mv-prox__pnr">Código <b>' + esc(prox.pnr) + "</b> " + botonCopiar(prox.pnr, "código de reserva") + "</p>" : "") +
      '<a class="mv-enlace" href="#' + prox.ir + '">Ver detalles</a></div></section>';
  }

  /* ---------- Portada: un pase de abordar con la ruta y la cuenta regresiva ---------- */
  // La ida: desde el primer vuelo hasta el último antes del regreso (con sus escalas)
  function rutaPortada(d) {
    var v = d.vuelos.filter(function (x) { return x.origen && x.destino; });
    var ida = [];
    for (var i = 0; i < v.length; i++) { if (d.regreso && v[i].fecha && v[i].fecha >= d.regreso && ida.length) break; ida.push(v[i]); }
    if (!ida.length) return { desde: "GUA", hacia: TE.iataDeDestino ? TE.iataDeDestino(d.destino) : "", escalas: [], sale: "", llega: "" };
    var ult = ida[ida.length - 1];
    return {
      desde: codigo(ida[0].origen), hacia: codigo(ult.destino), sale: ida[0].sale || "", llega: ult.llega || "",
      escalas: ida.slice(0, -1).map(function (x) { return codigo(x.destino); }).filter(function (c) { return c && c !== codigo(ult.destino); }),
      vuelos: true
    };
  }
  function htmlRuta(d) {
    var r = rutaPortada(d);
    if (!r.hacia) return "";
    var esc0 = r.escalas.length;
    var nota = !r.vuelos ? "" : esc0 ? (esc0 === 1 ? "Escala en " : "Escalas en ") + r.escalas.map(function (c) { return '<abbr title="' + esc(ciudad(c)) + '">' + esc(c) + "</abbr>"; }).join(", ") : "Vuelo directo";
    var aria = "De " + ciudad(r.desde) + " a " + ciudad(r.hacia) + (esc0 ? ", con escala en " + r.escalas.map(ciudad).join(" y ") : "");
    // puntos de escala repartidos sobre el arco
    var puntos = r.escalas.map(function (c, k) {
      var t = (k + 1) / (esc0 + 1), u = 1 - t;
      var x = u * u * u * 8 + 3 * u * u * t * 62 + 3 * u * t * t * 138 + t * t * t * 192;
      var y = u * u * u * 54 + 3 * u * u * t * 2 + 3 * u * t * t * 2 + t * t * t * 54;
      return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.6" class="mv-boleto__escala"/>';
    }).join("");
    return '<div class="mv-boleto__ruta" role="img" aria-label="' + esc(aria) + '">' +
      '<div class="mv-boleto__p"><span class="mv-et">Sales de</span><strong>' + esc(r.desde) + "</strong><small>" + esc(ciudad(r.desde)) + "</small>" + (r.sale ? "<b>" + esc(r.sale) + "</b>" : "") + "</div>" +
      '<div class="mv-boleto__arco"><svg viewBox="0 0 200 60" aria-hidden="true">' +
        '<path id="mv-arco" d="M8 54 C 62 2, 138 2, 192 54" fill="none" stroke-width="2" stroke-dasharray="3 6" stroke-linecap="round"/>' + puntos +
        '<g class="mv-ruta__avion"' + (sinMovimiento ? ' transform="translate(100 15)"' : "") + '><g transform="translate(-10 -10) scale(.84)"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)"/></g>' +
          (sinMovimiento ? "" : '<animateMotion dur="6s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1"><mpath href="#mv-arco"/></animateMotion>') + "</g>" +
      "</svg>" + (nota ? "<p>" + nota + "</p>" : "") + "</div>" +
      '<div class="mv-boleto__p der"><span class="mv-et">Llegas a</span><strong>' + esc(r.hacia) + "</strong><small>" + esc(ciudad(r.hacia)) + "</small>" + (r.llega ? "<b>" + esc(r.llega) + "</b>" : "") + "</div></div>";
  }
  function htmlDatosBoleto(d, noches, viajeros) {
    var celdas = [
      ["Ida", d.salida ? TE.fecha(d.salida, true) : ""],
      ["Regreso", d.regreso ? TE.fecha(d.regreso, true) : ""],
      ["Noches", noches || ""],
      ["Viajeros", viajeros || ""]
    ].filter(function (x) { return x[1] !== ""; });
    if (!celdas.length) return "";
    return '<dl class="mv-boleto__datos">' + celdas.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(String(x[1])) + "</dd></div>"; }).join("") + "</dl>";
  }
  function inicioViaje(d) {
    var v = d.vuelos.filter(function (x) { return x.fecha; })[0];
    return v ? fechaHora(v.fecha, v.sale) : fechaHora(d.salida, "");
  }
  function htmlCuenta(d) {
    if (!d.salida) return "";
    var hoy = TE.hoyISO();
    if (hoy >= d.salida && (!d.regreso || hoy <= d.regreso)) {
      var total = d.regreso ? diasEntre(d.salida, d.regreso) + 1 : 1, dia = diasEntre(d.salida, hoy) + 1;
      return '<div class="mv-cuenta mv-cuenta--viaje"><p class="mv-et">Ya estás de viaje</p><p class="mv-cuenta__dia">Día <b>' + dia + "</b> de " + total + "</p>" +
        '<div class="mv-cuenta__barra"><span style="--f:' + (dia / total).toFixed(3) + '"></span></div></div>';
    }
    if (d.regreso && hoy > d.regreso) return '<div class="mv-cuenta mv-cuenta--fin"><p class="mv-et">Bienvenido de regreso</p><p>Esperamos que lo hayas disfrutado.</p></div>';
    var conVuelo = d.vuelos.some(function (x) { return x.fecha && x.sale; });
    var ficha = function (k, t) { return '<span class="mv-ficha"><b data-c="' + k + '">00</b><small>' + t + "</small></span>"; };
    return '<div class="mv-cuenta" data-cuenta><p class="mv-et">' + (conVuelo ? "Despegas en" : "Tu viaje empieza en") + "</p>" +
      '<div class="mv-cuenta__num" role="timer" aria-live="off">' + ficha("d", "días") + ficha("h", "horas") + ficha("m", "min") + ficha("s", "seg") + "</div></div>";
  }
  function tictac(d) {
    var caja = app.querySelector("[data-cuenta]");
    var meta = inicioViaje(d);
    if (!caja || !meta) return;
    var dos = function (n) { return n < 10 ? "0" + n : String(n); };
    var poner = function (k, v) {
      var el = caja.querySelector('[data-c="' + k + '"]');
      if (!el || el.textContent === v) return;
      el.textContent = v;
      if (!sinMovimiento) { el.classList.remove("cambia"); void el.offsetWidth; el.classList.add("cambia"); }
    };
    var paso = function () {
      var ms = Math.max(0, meta - new Date());
      poner("d", String(Math.floor(ms / 864e5))); poner("h", dos(Math.floor(ms / 36e5) % 24));
      poner("m", dos(Math.floor(ms / 6e4) % 60)); poner("s", dos(Math.floor(ms / 1e3) % 60));
    };
    paso();
    setInterval(paso, 1000);
  }

  /* ---------- Secciones ---------- */
  function htmlPagos(p, m, num) {
    if (!p) return "";
    var frac = p.total ? Math.min(1, p.cobrado / p.total) : 0;
    var pagado = p.estado === "pagado";
    var prox = p.proximo;
    return '<section class="mv-sec mv-pagos mv-revelar" id="pagos" aria-labelledby="t-pagos"><h2 id="t-pagos">Tus pagos</h2>' +
      '<div class="mv-tarjeta">' +
        (pagado ? '<p class="mv-pagos__listo">Tu viaje está pagado. ¡Gracias!</p>' : "") +
        '<div class="mv-barra" role="img" aria-label="Llevas pagado ' + Math.round(frac * 100) + ' por ciento"><span style="--f:' + frac.toFixed(3) + '"></span></div>' +
        '<dl class="mv-pagos__cifras">' +
          '<div><dt>Pagado</dt><dd data-contar="' + p.cobrado + '" data-moneda="' + esc(m) + '">' + din(p.cobrado, m) + "</dd></div>" +
          "<div><dt>Total</dt><dd>" + din(p.total, m) + "</dd></div>" +
          (pagado ? "" : '<div class="mv-pagos__saldo"><dt>Saldo pendiente</dt><dd>' + din(p.saldo, m) + "</dd></div>") +
        "</dl>" +
        (prox && !pagado ? '<p class="mv-pagos__prox' + (prox.vencida ? " mv-pagos__prox--tarde" : "") + '">' +
          (prox.vencida ? "Tienes un pago pendiente de <b>" + din(prox.monto, m) + "</b> desde el " : "Próximo pago: <b>" + din(prox.monto, m) + "</b> el ") +
          esc(TE.fechaLarga(prox.fecha)) + "</p>" : "") +
        (p.plan.length ? '<details class="mv-det"><summary>Ver tu plan de pagos</summary><ul class="mv-plan">' + p.plan.map(function (x) {
          return '<li class="' + (x.pagado ? "pagado" : "") + '"><span>' + esc(TE.fecha(x.fecha)) + "</span><span>" + esc(x.concepto || "Pago") + "</span><b>" + din(x.monto, m) + "</b><i>" + (x.pagado ? "Pagado" : "Pendiente") + "</i></li>";
        }).join("") + "</ul></details>" : "") +
        (p.cobros.length ? '<details class="mv-det"><summary>Pagos que recibimos</summary><ul class="mv-plan">' + p.cobros.map(function (x) {
          return '<li class="pagado"><span>' + esc(TE.fecha(x.fecha)) + "</span><span>Recibido</span><b>" + din(x.monto, x.moneda) + "</b><i>✓</i></li>";
        }).join("") + "</ul></details>" : "") +
        (!pagado ? '<a class="mv-enlace" href="' + esc(wa("Hola, quiero hacer un pago de mi viaje " + num)) + '" target="_blank" rel="noopener">¿Vas a pagar? Avísanos por WhatsApp</a>' : "") +
      "</div></section>";
  }

  function htmlVuelos(d) {
    if (!d.vuelos.length) return "";
    return '<section class="mv-sec" id="vuelos" aria-labelledby="t-vuelos"><h2 id="t-vuelos">Tus vuelos</h2>' +
      d.vuelos.map(function (v, i) {
        var loc = codigo(v.localizador);
        return '<article class="mv-pase mv-revelar" style="--k:' + i + '">' +
          '<header class="mv-pase__cab"><span>' + esc(v.tramo || "Vuelo " + (i + 1)) + "</span><span>" + esc([v.aerolinea, codigo(v.vuelo)].filter(Boolean).join(" · ")) + "</span></header>" +
          '<div class="mv-pase__ruta">' +
            '<div><strong>' + esc(codigo(v.origen)) + "</strong><small>" + esc(ciudad(v.origen)) + "</small>" + (v.sale ? "<b>" + esc(v.sale) + "</b>" : "") + "</div>" +
            '<span class="mv-pase__avion">' + ICO.avion + "</span>" +
            '<div class="der"><strong>' + esc(codigo(v.destino)) + "</strong><small>" + esc(ciudad(v.destino)) + "</small>" + (v.llega ? "<b>" + esc(v.llega) + "</b>" : "") + "</div>" +
          "</div>" +
          '<p class="mv-pase__meta">' + esc([v.fecha ? TE.fechaLarga(v.fecha) : "", v.escalas, v.asientos ? "Asientos " + v.asientos : ""].filter(Boolean).join(" · ")) + "</p>" +
          (v.equipaje ? '<p class="mv-pase__meta">Equipaje: ' + esc(v.equipaje) + "</p>" : "") +
          (loc ? '<div class="mv-pase__pnr"><span class="mv-et">Código de reserva</span><span class="solo-lectores">' + esc(loc) + "</span>" + fichas(loc) + botonCopiar(loc, "código de reserva") + "</div>"
            : '<div class="mv-pase__pnr mv-pase__pnr--falta"><span class="mv-et">Código de reserva</span><span>Te lo compartimos al emitir tu boleto.</span></div>') +
        "</article>";
      }).join("") +
      '<p class="mv-nota">Nosotros hacemos tu check-in en línea de ida y de regreso y te enviamos tus pases de abordar.</p></section>';
  }

  function htmlHoteles(d) {
    if (!d.hoteles.length) return "";
    return '<section class="mv-sec" id="hotel" aria-labelledby="t-hotel"><h2 id="t-hotel">' + (d.hoteles.length > 1 ? "Tus hoteles" : "Tu hotel") + "</h2>" +
      d.hoteles.map(function (h) {
        var foto = (h.fotos || []).filter(function (u) { return /^https?:|^\.\.\/|^\//.test(u); })[0];
        var n = TE.noches(h.entrada, h.salida);
        return '<article class="mv-tarjeta mv-hotel mv-revelar">' + (foto ? '<div class="mv-hotel__foto"><img src="' + esc(foto) + '" alt="" loading="lazy"></div>' : "") +
          '<div class="mv-hotel__txt"><h3>' + esc(h.nombre) + "</h3>" +
          '<p class="mv-hotel__fechas">' + esc([h.entrada ? "Entrada " + TE.fecha(h.entrada, true) : "", h.salida ? "salida " + TE.fecha(h.salida, true) : ""].filter(Boolean).join(", ")) + (n ? " · " + n + (n === 1 ? " noche" : " noches") : "") + "</p>" +
          '<p class="mv-hotel__det">' + esc([h.tipo_habitacion, h.regimen, h.habitacion].filter(Boolean).join(" · ")) + "</p>" +
          (h.confirmacion ? '<div class="mv-dato"><span class="mv-et">Confirmación</span><strong>' + esc(h.confirmacion) + "</strong>" + botonCopiar(h.confirmacion, "confirmación") + "</div>" : "") +
          '<div class="mv-acciones">' +
            (h.direccion ? '<a class="mv-boton" href="' + esc(mapa(h.direccion + (h.ciudad ? ", " + h.ciudad : ""))) + '" target="_blank" rel="noopener">' + ICO.mapa + "Cómo llegar</a>" : "") +
            (tel(h.telefono) ? '<a class="mv-boton" href="' + esc(tel(h.telefono)) + '">' + ICO.tel + "Llamar al hotel</a>" : "") +
          "</div></div></article>";
      }).join("") + "</section>";
  }

  function htmlTraslados(d) {
    var lista = d.traslados.map(function (t) { return { fecha: t.fecha, hora: t.hora, titulo: t.trayecto, ico: ICO.carro, det: [t.modalidad, t.detalle].filter(Boolean).join(". "), contacto: t.contacto, telefono: t.telefono }; })
      .concat(d.tours.map(function (t) { return { fecha: t.fecha, hora: "", titulo: t.nombre, ico: ICO.tour, det: [t.duracion, t.encuentro ? "Punto de encuentro: " + t.encuentro : ""].filter(Boolean).join(". "), telefono: t.telefono }; }))
      .sort(function (a, b) { return String(a.fecha || "9").localeCompare(String(b.fecha || "9")) || String(a.hora || "").localeCompare(String(b.hora || "")); });
    if (!lista.length) return "";
    return '<section class="mv-sec" id="traslados" aria-labelledby="t-tras"><h2 id="t-tras">Traslados y tours</h2><ul class="mv-lista">' +
      lista.map(function (x) {
        return '<li class="mv-tarjeta mv-revelar"><span class="mv-lista__ico">' + x.ico + "</span><div>" +
          '<p class="mv-lista__fecha">' + esc(x.fecha ? TE.fecha(x.fecha, true) : "Fecha por confirmar") + (x.hora ? " · <b>" + esc(x.hora) + "</b>" : "") + "</p>" +
          "<strong>" + esc(x.titulo) + "</strong>" + (x.det ? "<p>" + esc(x.det) + "</p>" : "") +
          (x.contacto ? "<p>Te atiende: " + esc(x.contacto) + "</p>" : "") +
          (tel(x.telefono) ? '<a class="mv-enlace" href="' + esc(tel(x.telefono)) + '">' + ICO.tel + esc(x.telefono) + "</a>" : "") + "</div></li>";
      }).join("") + "</ul></section>";
  }

  function htmlClima(d) {
    var c = d.clima;
    if (!c) return "";
    var buscar = "https://www.google.com/search?q=" + encodeURIComponent("clima " + (c.lugar || String(d.destino || "").split(",")[0]));
    return '<section class="mv-sec mv-revelar" id="clima" aria-labelledby="t-clima"><h2 id="t-clima">Clima' + (c.lugar ? " en " + esc(c.lugar) : "") + "</h2>" +
      '<div class="mv-tarjeta mv-clima">' +
        (c.lat != null ? '<div class="mv-clima__dias" data-clima><p class="mv-nota">Buscando el pronóstico…</p></div>' : "") +
        (c.nota ? '<p class="mv-clima__nota">' + esc(c.nota) + "</p>" : "") +
        '<a class="mv-enlace" href="' + esc(buscar) + '" target="_blank" rel="noopener">Ver el pronóstico completo</a>' +
      "</div></section>";
  }
  function cargarClima(d) {
    var caja = app.querySelector("[data-clima]"), c = d.clima;
    if (!caja || !c || c.lat == null) return;
    fetch("/api/clima?lat=" + c.lat + "&lon=" + c.lon).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (res) {
      var dias = (res.dias || []).filter(function (x) { return x.fecha >= TE.hoyISO(); });
      if (!dias.length) throw new Error("sin datos");
      var enViaje = dias.filter(function (x) { return x.fecha >= d.salida && (!d.regreso || x.fecha <= d.regreso); });
      var mostrar = enViaje.length ? enViaje : dias.slice(0, 5);
      var dSalida = diasEntre(TE.hoyISO(), d.salida || TE.hoyISO());
      caja.innerHTML = '<p class="mv-et">' + (enViaje.length ? "Pronóstico para tus días de viaje" : "Así se ve el clima estos días" + (dSalida > 9 ? ". El de tus fechas aparece unos 10 días antes de salir." : "")) + "</p>" +
        '<ul class="mv-clima__lista">' + mostrar.map(function (x, i) {
          var t = tipoClima(x.simbolo), f = fechaHora(x.fecha, "12:00");
          return '<li style="--k:' + i + '"><span class="mv-clima__dia">' + (x.fecha === TE.hoyISO() ? "Hoy" : DIAS[f.getDay()] + " " + f.getDate()) + "</span>" + iconoClima(t[0]) +
            '<span class="mv-clima__t"><b>' + x.max + "°</b> " + x.min + '°</span><span class="mv-clima__txt">' + esc(t[1]) + (x.lluvia >= 1 ? " · " + x.lluvia + " mm" : "") + "</span></li>";
        }).join("") + "</ul>" +
        '<p class="mv-fuente">Pronóstico: MET Norway (yr.no)</p>';
      caja.classList.add("listo");
    }).catch(function () { caja.remove(); });
  }

  function htmlItinerario(d) {
    if (!d.itinerario.length) return "";
    var hoy = TE.hoyISO();
    return '<section class="mv-sec" id="itinerario" aria-labelledby="t-it"><h2 id="t-it">Día a día</h2><ol class="mv-dias">' +
      d.itinerario.map(function (x, i) {
        if (!x.titulo && !x.detalle) return "";
        var f = d.salida ? TE.sumarDias(d.salida, i) : "";
        var estado = f && f < hoy ? " pasado" : f === hoy ? " hoy" : "";
        return '<li class="mv-revelar' + estado + '"><span class="mv-dias__n">Día ' + (i + 1) + (f ? "<small>" + esc(TE.fecha(f, true)) + "</small>" : "") + (estado === " hoy" ? '<em>Hoy</em>' : "") + "</span>" +
          "<div><strong>" + esc(x.titulo || "") + "</strong>" + (x.detalle ? "<p>" + esc(x.detalle) + "</p>" : "") + "</div></li>";
      }).join("") + "</ol></section>";
  }

  function iconoTip(l) {
    if (/^moneda|cambio|efectivo|tarjeta|banco|dólar|pesos|datáfono|cajero/i.test(l)) return ICO.moneda;
    if (/^enchufe|adaptador/i.test(l)) return ICO.enchufe;
    if (/emergencia/i.test(l)) return ICO.sirena;
    if (/propina/i.test(l)) return ICO.moneda;
    return ICO.idea;
  }
  function listaTips(lineas) {
    return '<ul class="mv-tips">' + lineas.map(function (l, i) {
      var m = /^([^:]{2,40}):\s*(.+)$/.exec(l);
      return '<li style="--k:' + i + '"><span class="mv-tips__ico">' + iconoTip(l) + "</span><p>" + (m ? "<b>" + esc(m[1]) + "</b>" + esc(m[2]) : esc(l)) + "</p></li>";
    }).join("") + "</ul>";
  }

  /* ---------- Qué hacer en el destino: recomendaciones por tipo ---------- */
  var CATS = { imperdible: "Imperdibles", fotos: "Spots para fotos", comer: "Qué probar", restaurante: "Dónde comer", compras: "Compras", tour: "Tours opcionales", otro: "Más ideas" };
  var ORDEN_CATS = ["imperdible", "fotos", "comer", "restaurante", "compras", "tour", "otro"];
  function htmlRecomendaciones(d, destino) {
    var lista = d.sugerencias;
    if (!lista.length) return "";
    var hay = ORDEN_CATS.filter(function (c) { return lista.some(function (x) { return (x.categoria || "imperdible") === c; }); });
    return '<section class="mv-sec mv-revelar" id="recomendaciones" aria-labelledby="t-sug"><h2 id="t-sug">Qué hacer en ' + esc(destino) + "</h2>" +
      '<p class="mv-sub">Lo que te recomendamos. Si quieres agregar algo a tu viaje, escríbenos y te ayudamos a reservarlo.</p>' +
      (hay.length > 1 ? '<div class="mv-chips" role="tablist" aria-label="Tipo de recomendación">' +
        '<button type="button" role="tab" aria-selected="true" class="activo" data-cat="">Todo <span>' + lista.length + "</span></button>" +
        hay.map(function (c) {
          var n = lista.filter(function (x) { return (x.categoria || "imperdible") === c; }).length;
          return '<button type="button" role="tab" aria-selected="false" data-cat="' + c + '">' + CATS[c] + " <span>" + n + "</span></button>";
        }).join("") + "</div>" : "") +
      '<ul class="mv-sug" tabindex="0" aria-label="Recomendaciones, desliza para ver más">' + lista.map(function (x, i) {
        var cat = x.categoria || "imperdible";
        var lugar = /fotos|restaurante|compras/.test(cat) && !x.link ? mapa(x.titulo + ", " + (d.destino || destino)) : "";
        var acciones = (x.link ? '<a class="mv-enlace" href="' + esc(x.link) + '" target="_blank" rel="noopener">' + (/maps|goo\.gl/.test(x.link) ? "Cómo llegar" : "Ver más") + "</a>" : "") +
          (lugar ? '<a class="mv-enlace" href="' + esc(lugar) + '" target="_blank" rel="noopener">Ver en el mapa</a>' : "") +
          (/imperdible|tour/.test(cat) ? '<a class="mv-enlace" href="' + esc(wa("Hola, me interesa agregar a mi viaje: " + x.titulo)) + '" target="_blank" rel="noopener">Me interesa</a>' : "");
        return '<li class="mv-sug__item mv-sug__item--' + cat + '" data-cat="' + cat + '" style="--k:' + i + '"><span class="mv-sug__cat">' + esc(CATS[cat] || "Idea") + "</span><strong>" + esc(x.titulo) + "</strong>" +
          (x.texto ? "<p>" + esc(x.texto) + "</p>" : "") + (acciones ? '<div class="mv-sug__acc">' + acciones + "</div>" : "") + "</li>";
      }).join("") + "</ul></section>";
  }

  /* ---------- Guía práctica: pestañas de dinero, ropa, maleta y tips ---------- */
  var claveMaleta = "";
  function htmlGuia(d) {
    var tabs = [
      ["dinero", "Dinero y tarjetas", TE.lineasTexto(d.dinero)],
      ["ropa", "Qué ropa llevar", TE.lineasTexto(d.ropa)],
      ["maleta", "Tu maleta", TE.lineasTexto(d.maleta)],
      ["tips", "Tips", TE.lineasTexto(d.tips)]
    ].filter(function (t) { return t[2].length; });
    if (!tabs.length) return "";
    var hechos = {};
    try { hechos = JSON.parse(localStorage.getItem(claveMaleta) || "{}"); } catch (e) {}
    return '<section class="mv-sec mv-revelar" id="guia" aria-labelledby="t-guia"><h2 id="t-guia">Guía práctica</h2>' +
      '<div class="mv-tabs" role="tablist" aria-label="Guía práctica">' + tabs.map(function (t, i) {
        return '<button type="button" role="tab" id="tab-' + t[0] + '" aria-controls="pan-' + t[0] + '" aria-selected="' + (i === 0) + '"' + (i === 0 ? ' class="activo"' : ' tabindex="-1"') + ' data-tab="' + t[0] + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      tabs.map(function (t, i) {
        var cuerpo;
        if (t[0] === "maleta") {
          var n = t[2].filter(function (l, k) { return hechos[k]; }).length;
          cuerpo = '<div class="mv-maleta__cab"><span class="mv-anillo" style="--f:' + (n / t[2].length).toFixed(3) + '" data-maleta-anillo><b data-maleta-n>' + n + "</b>/" + t[2].length + "</span>" +
            '<p data-maleta-txt>' + (n === t[2].length ? "¡Maleta lista!" : "Ve marcando lo que ya empacaste") + "</p></div>" +
            '<ul class="mv-antes">' + t[2].map(function (l, k) { return '<li><label><input type="checkbox" data-maleta="' + k + '"' + (hechos[k] ? " checked" : "") + "><span>" + esc(l) + "</span></label></li>"; }).join("") + "</ul>";
        } else cuerpo = listaTips(t[2]);
        return '<div class="mv-tarjeta mv-panel" role="tabpanel" id="pan-' + t[0] + '" aria-labelledby="tab-' + t[0] + '"' + (i === 0 ? "" : " hidden") + ">" + cuerpo + "</div>";
      }).join("") + "</section>";
  }

  function htmlIncluye(d) {
    var inc = TE.lineasTexto(d.incluye), no = TE.lineasTexto(d.no_incluye);
    if (!inc.length && !no.length) return "";
    return '<section class="mv-sec mv-revelar" aria-labelledby="t-inc"><details class="mv-det mv-det--sec"><summary id="t-inc">Qué incluye tu viaje</summary>' +
      (inc.length ? '<ul class="mv-check">' + inc.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>" : "") +
      (no.length ? '<p class="mv-et">No incluye</p><ul class="mv-check mv-check--no">' + no.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>" : "") +
      "</details></section>";
  }

  function htmlDocumentos(d) {
    if (!d.documentos.length) return "";
    return '<section class="mv-sec" id="documentos" aria-labelledby="t-docs"><h2 id="t-docs">Documentos</h2><ul class="mv-docs">' +
      d.documentos.map(function (x) {
        return '<li class="mv-revelar"><a class="mv-tarjeta" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + ICO.doc + "<span>" + esc(x.nombre) + "</span><small>Abrir</small></a></li>";
      }).join("") + "</ul></section>";
  }

  var claveChecks = "";
  function htmlAntes(d) {
    var lineas = TE.lineasTexto(d.antes);
    if (!lineas.length) return "";
    var hechos = {};
    try { hechos = JSON.parse(localStorage.getItem(claveChecks) || "{}"); } catch (e) {}
    var n = lineas.filter(function (l, i) { return hechos[i]; }).length;
    return '<section class="mv-sec mv-revelar" id="antes" aria-labelledby="t-antes"><h2 id="t-antes">Antes de viajar</h2><div class="mv-tarjeta">' +
      '<p class="mv-antes__cuenta" data-antes-cuenta>' + n + " de " + lineas.length + " listos</p>" +
      '<ul class="mv-antes">' + lineas.map(function (l, i) {
        return '<li><label><input type="checkbox" data-antes="' + i + '"' + (hechos[i] ? " checked" : "") + "><span>" + esc(l) + "</span></label></li>";
      }).join("") + '</ul><p class="mv-nota">Lo que marques se queda guardado en este teléfono.</p></div></section>';
  }

  function htmlAyuda(d, num) {
    var a = d.asistencia, cs = d.contactos || [];
    return '<section class="mv-sec" id="ayuda" aria-labelledby="t-ayuda"><h2 id="t-ayuda">¿Necesitas algo?</h2>' +
      '<a class="mv-wa mv-revelar" href="' + esc(wa("Hola, tengo una consulta sobre mi viaje" + (num ? " " + num : ""))) + '" target="_blank" rel="noopener">' + ICO.wa + "<span>Escríbenos por WhatsApp<small>Te acompañamos antes y durante tu viaje</small></span></a>" +
      (a ? '<div class="mv-tarjeta mv-asist mv-revelar"><p class="mv-et">Asistencia de viaje</p><strong>' + esc(a.empresa || "Asistencia") + "</strong>" +
        (a.poliza ? '<div class="mv-dato"><span class="mv-et">Póliza o voucher</span><strong>' + esc(a.poliza) + "</strong>" + botonCopiar(a.poliza, "póliza") + "</div>" : "") +
        (tel(a.telefono) ? '<a class="mv-boton" href="' + esc(tel(a.telefono)) + '">' + ICO.tel + "Llamar: " + esc(a.telefono) + "</a>" : "") +
        '<p class="mv-nota">Si tienes una emergencia médica durante el viaje, llama primero a tu asistencia.</p></div>' : "") +
      (cs.length ? '<h3 class="mv-h3">Contactos de tu viaje</h3><ul class="mv-contactos">' + cs.map(function (x) {
        return '<li class="mv-tarjeta mv-revelar"><div><strong>' + esc(x.nombre) + "</strong>" + (x.servicio ? "<small>" + esc(x.servicio) + "</small>" : "") + (x.nota ? "<p>" + esc(x.nota) + "</p>" : "") + "</div>" +
          '<div class="mv-contactos__acc">' + (tel(x.telefono) ? '<a class="mv-redondo" href="' + esc(tel(x.telefono)) + '" aria-label="Llamar a ' + esc(x.nombre) + '">' + ICO.tel + "</a>" : "") +
          (waDe(x.telefono) ? '<a class="mv-redondo mv-redondo--wa" href="' + esc(waDe(x.telefono)) + '" target="_blank" rel="noopener" aria-label="WhatsApp a ' + esc(x.nombre) + '">' + ICO.wa + "</a>" : "") + "</div></li>";
      }).join("") + "</ul>" : "") +
      "</section>";
  }

  /* ---------- Movimiento: aparecer al bajar, contar, menú que sigue la sección ---------- */
  function animar() {
    var items = app.querySelectorAll(".mv-revelar");
    if (sinMovimiento || !("IntersectionObserver" in window)) { items.forEach(function (el) { el.classList.add("visto"); }); return; }
    var obs = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("visto");
        obs.unobserve(e.target);
        var n = e.target.querySelector("[data-contar]");
        if (n) contar(n);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) { obs.observe(el); });
    // El menú marca la sección en la que vas
    var nav = app.querySelector(".mv-nav");
    if (nav) {
      var obsNav = new IntersectionObserver(function (en) {
        en.forEach(function (e) {
          if (!e.isIntersecting) return;
          nav.querySelectorAll("a").forEach(function (a) {
            var on = a.getAttribute("href") === "#" + e.target.id;
            a.classList.toggle("activo", on);
            if (on && a.scrollIntoView) nav.scrollTo({ left: a.offsetLeft - 16, behavior: "smooth" });
          });
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      app.querySelectorAll(".mv-sec[id]").forEach(function (s) { obsNav.observe(s); });
    }
  }
  function contar(el) {
    var meta = +el.getAttribute("data-contar"), m = el.getAttribute("data-moneda"), t0 = null;
    var paso = function (t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / 1100);
      el.textContent = TE.dinero(meta * (1 - Math.pow(1 - p, 3)), m);
      if (p < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }

  var viaje = null;
  function pintar(v) {
    viaje = v;
    var d = v.datos;
    ["vuelos", "hoteles", "traslados", "tours", "itinerario", "documentos", "sugerencias", "contactos"].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
    if (TE.registrarAeropuertos) TE.registrarAeropuertos(d.aeropuertos);
    var num = TE.numeroTxt ? TE.numeroTxt({ datos: { numero: d.numero } }) : "";
    var destino = String(d.destino || "").split(",")[0].trim() || ciudad(rutaPortada(d).hacia) || v.titulo;
    var viajeros = TE.viajeros(d), noches = TE.noches(d.salida, d.regreso);
    claveChecks = "te_viaje_" + token();
    claveMaleta = "te_maleta_" + token();
    document.title = "Mi viaje a " + destino + " | Travel Expert";
    var navs = [["vuelos", "Vuelos", d.vuelos.length], ["hotel", "Hotel", d.hoteles.length], ["clima", "Clima", d.clima], ["pagos", "Pagos", d.pagos], ["itinerario", "Día a día", d.itinerario.length],
      ["recomendaciones", "Qué hacer", d.sugerencias.length], ["guia", "Guía", TE.lineasTexto([d.dinero, d.ropa, d.maleta, d.tips].join("\n")).length], ["documentos", "Documentos", d.documentos.length],
      ["antes", "Antes de viajar", TE.lineasTexto(d.antes).length], ["ayuda", "Ayuda", true]].filter(function (x) { return x[2]; });
    app.innerHTML =
      '<header class="mv-barra-top"><a href="/" class="mv-marca"><img src="/compartido/img/logo-blanco.png" alt="Travel Expert" width="110" height="48"></a>' + (num ? "<span>" + esc(num) + "</span>" : "") + "</header>" +
      '<section class="mv-portada">' +
        '<p class="mv-hola">' + (v.cliente ? "Hola, " + esc(v.cliente) : "Hola") + "</p>" +
        "<h1>Tu viaje a <span>" + esc(destino) + "</span></h1>" +
        (d.opcion ? '<p class="mv-elegida">Elegiste la opción ' + esc(d.opcion.clave) + ": " + esc(d.opcion.nombre) + "</p>" : "") +
        '<article class="mv-boleto" aria-label="Resumen de tu viaje">' +
          '<div class="mv-boleto__cuerpo">' + htmlRuta(d) + htmlDatosBoleto(d, noches, viajeros) + "</div>" +
          (d.salida ? '<div class="mv-boleto__talon">' + htmlCuenta(d) + "</div>" : "") +
        "</article>" +
        (d.mensaje ? '<p class="mv-mensaje">' + esc(d.mensaje).replace(/\n/g, "<br>") + "<span>— " + esc(C.FIRMA || "Travel Expert") + "</span></p>" : "") +
      "</section>" +
      (navs.length > 2 ? '<nav class="mv-nav" aria-label="Secciones">' + navs.map(function (x) { return '<a href="#' + x[0] + '">' + x[1] + "</a>"; }).join("") + "</nav>" : "") +
      '<main class="mv-cuerpo">' +
        htmlProximo(d) + htmlVuelos(d) + htmlHoteles(d) + htmlClima(d) + htmlPagos(d.pagos, d.moneda, num) + htmlTraslados(d) + htmlItinerario(d) +
        htmlRecomendaciones(d, destino) + htmlGuia(d) + htmlIncluye(d) + htmlDocumentos(d) + htmlAntes(d) + htmlAyuda(d, num) +
      "</main>" +
      '<footer class="mv-pie"><img src="/compartido/img/logo-lema-blanco.png" alt="Travel Expert. Planeamos, tú disfrutas." width="215" height="100"><p>Guarda este link: tiene todo lo de tu viaje y lo actualizamos si algo cambia.</p></footer>';
    requestAnimationFrame(function () { app.classList.add("mv-listo"); animar(); });
    tictac(d);
    cargarClima(d);
    // "Lo próximo" se actualiza solo
    setInterval(function () {
      var el = app.querySelector("[data-prox-cuando]"), ev = eventos(d), ahora = new Date();
      var prox = ev.filter(function (e) { return e.conHora ? e.cuando > ahora : e.fecha >= TE.hoyISO(); })[0];
      if (el && prox) el.textContent = cuando(prox, ahora);
    }, 60000);
  }

  function noEncontrado() {
    document.title = "Viaje no encontrado | Travel Expert";
    app.innerHTML = '<div class="mv-vacio"><img src="/compartido/img/logo-blanco.png" alt="Travel Expert" width="130" height="57"><h1>No encontramos tu viaje</h1>' +
      "<p>Puede que el link esté incompleto o que ya no esté activo. Escríbenos y te lo enviamos de nuevo.</p>" +
      '<a class="mv-wa" href="' + esc(wa("Hola, no puedo abrir el link de mi viaje: " + location.href)) + '" target="_blank" rel="noopener">' + ICO.wa + "<span>Escribir por WhatsApp</span></a></div>";
  }

  app.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copiar]");
    if (!b) return;
    var txt = b.getAttribute("data-copiar");
    var listo = function () { b.classList.add("copiado"); var s = b.querySelector("span"); if (s) { s.textContent = "Copiado"; setTimeout(function () { s.textContent = "Copiar"; b.classList.remove("copiado"); }, 1800); } };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(listo, function () {});
    else { var t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); listo(); } catch (err) {} t.remove(); }
  });
  app.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-cat]");
    if (chip && chip.tagName === "BUTTON") {
      var cat = chip.getAttribute("data-cat");
      chip.parentNode.querySelectorAll("button").forEach(function (b) { var on = b === chip; b.classList.toggle("activo", on); b.setAttribute("aria-selected", on); });
      var lista = app.querySelector(".mv-sug");
      lista.querySelectorAll("li").forEach(function (li, k) {
        var ver = !cat || li.getAttribute("data-cat") === cat;
        li.hidden = !ver;
        if (ver && !sinMovimiento) { li.classList.remove("entra"); void li.offsetWidth; li.classList.add("entra"); }
      });
      lista.scrollTo({ left: 0, behavior: sinMovimiento ? "auto" : "smooth" });
      return;
    }
    var tab = e.target.closest("[data-tab]");
    if (tab) elegirTab(tab);
  });
  function elegirTab(tab) {
    var cont = tab.closest("section");
    cont.querySelectorAll("[data-tab]").forEach(function (b) { var on = b === tab; b.classList.toggle("activo", on); b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    cont.querySelectorAll("[role=tabpanel]").forEach(function (p) { p.hidden = p.id !== "pan-" + tab.getAttribute("data-tab"); if (!p.hidden && !sinMovimiento) { p.classList.remove("entra"); void p.offsetWidth; p.classList.add("entra"); } });
  }
  app.addEventListener("keydown", function (e) {
    var tab = e.target.closest && e.target.closest("[data-tab]");
    if (!tab || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    var tabs = Array.prototype.slice.call(tab.parentNode.querySelectorAll("[data-tab]")), k = tabs.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1);
    var sig = tabs[(k + tabs.length) % tabs.length]; elegirTab(sig); sig.focus(); e.preventDefault();
  });
  app.addEventListener("change", function (e) {
    var mz = e.target.closest("[data-maleta]");
    if (mz) {
      var hechosM = {};
      try { hechosM = JSON.parse(localStorage.getItem(claveMaleta) || "{}"); } catch (err) {}
      hechosM[mz.getAttribute("data-maleta")] = mz.checked;
      try { localStorage.setItem(claveMaleta, JSON.stringify(hechosM)); } catch (err) {}
      var tot = app.querySelectorAll("[data-maleta]").length, nm = app.querySelectorAll("[data-maleta]:checked").length;
      app.querySelector("[data-maleta-n]").textContent = nm;
      app.querySelector("[data-maleta-anillo]").style.setProperty("--f", (nm / tot).toFixed(3));
      app.querySelector("[data-maleta-txt]").textContent = nm === tot ? "¡Maleta lista!" : "Ve marcando lo que ya empacaste";
      return;
    }
  });
  app.addEventListener("change", function (e) {
    var c = e.target.closest("[data-antes]");
    if (!c) return;
    var hechos = {};
    try { hechos = JSON.parse(localStorage.getItem(claveChecks) || "{}"); } catch (err) {}
    hechos[c.getAttribute("data-antes")] = c.checked;
    try { localStorage.setItem(claveChecks, JSON.stringify(hechos)); } catch (err) {}
    var total = app.querySelectorAll("[data-antes]").length, n = app.querySelectorAll("[data-antes]:checked").length;
    var cuenta = app.querySelector("[data-antes-cuenta]");
    if (cuenta) cuenta.textContent = n === total ? "¡Todo listo para tu viaje!" : n + " de " + total + " listos";
  });

  async function iniciar() {
    var t = token();
    if (!t) return noEncontrado();
    try {
      var r = await Promise.all([TE.db.viaje(t), TE.sitio ? TE.sitio.listo() : null]);
      if (!r[0] || !r[0].datos) return noEncontrado();
      pintar(r[0]);
    } catch (e) {
      console.error(e);
      app.innerHTML = '<div class="mv-vacio"><h1>No se pudo cargar tu viaje</h1><p>Revisa tu conexión e intenta de nuevo.</p><button class="mv-wa" onclick="location.reload()">Intentar de nuevo</button></div>';
    }
  }
  window.addEventListener("hashchange", iniciar);
  iniciar();
})();
