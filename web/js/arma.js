/* "Arma tu paquete": solo aparece al dar clic en "Diseñar mi viaje" (o con el link #arma-tu-paquete).
   En 4 pasos la persona elige destino, cuándo y cuántos, qué incluir y su presupuesto,
   y al final se abre WhatsApp con la solicitud ordenada. No calcula precios. */
(function () {
  "use strict";
  var C = window.TE_CONFIG || {};
  var dlg = document.getElementById("arma-tu-paquete");
  if (!dlg) return;

  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var POPULARES = ["Cancún", "Punta Cana", "Cartagena", "San Andrés", "Medellín", "Orlando", "Nueva York", "Madrid", "Cusco", "Roatán"];
  var INCLUIR = ["Vuelos desde Guatemala", "Hotel", "Traslados", "Tours", "Seguro de viaje", "Renta de auto"];
  var HOTEL = ["Económico", "Intermedio", "Todo incluido", "Lujo"];
  var ESTILO = ["Playa", "Aventura", "Cultura", "Gastronomía", "Compras", "Parques", "Descanso", "Romántico"];
  var PRESUPUESTO = ["Menos de USD 800", "USD 800 a 1,500", "USD 1,500 a 2,500", "Más de USD 2,500", "Que me recomienden"];

  var e = {
    destino: "", ayuda: false, mes: "", exactas: false, ida: "", vuelta: "", flexible: false,
    noches: 5, adultos: 2, ninos: 0, edades: [],
    incluir: ["Vuelos desde Guatemala", "Hotel"], hotel: "", estilo: [], presupuesto: "", nombre: "", comentario: ""
  };
  var paso = 1, TOTAL = 4;
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Código de aeropuerto para el pase (si no lo conocemos, las 3 primeras letras) */
  var CODIGOS = {
    "cancun": "CUN", "riviera maya": "CUN", "playa del carmen": "CUN", "tulum": "TQO", "punta cana": "PUJ", "cartagena": "CTG",
    "san andres": "ADZ", "medellin": "MDE", "bogota": "BOG", "orlando": "MCO", "miami": "MIA", "nueva york": "JFK", "new york": "JFK",
    "los angeles": "LAX", "las vegas": "LAS", "houston": "IAH", "dallas": "DFW", "chicago": "ORD", "toronto": "YYZ",
    "madrid": "MAD", "barcelona": "BCN", "paris": "CDG", "roma": "FCO", "londres": "LHR", "estambul": "IST", "dubai": "DXB",
    "cusco": "CUZ", "lima": "LIM", "roatan": "RTB", "panama": "PTY", "san jose": "SJO", "costa rica": "SJO",
    "ciudad de mexico": "MEX", "cdmx": "MEX", "guadalajara": "GDL", "monterrey": "MTY", "san salvador": "SAL", "el salvador": "SAL",
    "belice": "BZE", "aruba": "AUA", "curazao": "CUR", "san juan": "SJU", "puerto rico": "SJU", "buenos aires": "EZE",
    "santiago": "SCL", "rio de janeiro": "GIG", "sao paulo": "GRU", "tokio": "NRT", "seul": "ICN", "cairo": "CAI", "egipto": "CAI"
  };
  function limpio(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/,.*$/, "").trim(); }
  function codigo() {
    if (!e.destino.trim()) return "???";
    var k = limpio(e.destino);
    if (CODIGOS[k]) return CODIGOS[k];
    var l = k.replace(/[^a-z]/g, "").toUpperCase();
    return (l + "???").slice(0, 3);
  }
  var LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  var flapActual = "???";
  function girarFlap(final) {
    if (final === flapActual) return;
    flapActual = final;
    var celdas = dlg.querySelectorAll("[data-pase-flap] span");
    celdas.forEach(function (c, i) {
      if (sinMovimiento) { c.textContent = final[i]; return; }
      var pasos = 4 + i * 2;
      for (var p = 0; p <= pasos; p++) (function (p) {
        setTimeout(function () {
          c.textContent = p === pasos ? final[i] : LETRAS[Math.floor(Math.random() * 26)];
          c.classList.remove("gira"); void c.offsetWidth; c.classList.add("gira");
        }, p * 55);
      })(p);
    });
  }
  /* El pase se llena mientras eligen */
  var tFlap;
  function pase() {
    clearTimeout(tFlap);
    tFlap = setTimeout(function () { girarFlap(codigo()); }, sinMovimiento ? 0 : 220);
    var ciudad = dlg.querySelector("[data-pase-ciudad]");
    if (ciudad) ciudad.textContent = e.destino.trim() ? e.destino.trim().replace(/,.*$/, "") : e.ayuda ? "Te ayudamos a elegir" : "A donde quieras ir";
    var cuando = e.exactas && e.ida ? fechaCorta(e.ida, true) + (e.vuelta ? " – " + fechaCorta(e.vuelta, true) : "") : e.mes ? e.mes.charAt(0).toUpperCase() + e.mes.slice(1) : "Fechas por elegir";
    dlg.querySelector("[data-pase-cuando]").textContent = cuando + " · " + e.noches + (e.noches === 1 ? " noche" : " noches");
    dlg.querySelector("[data-pase-quien]").textContent = e.adultos + (e.adultos === 1 ? " adulto" : " adultos") + (e.ninos ? " · " + e.ninos + (e.ninos === 1 ? " niño" : " niños") : "");
    var inc = dlg.querySelector("[data-pase-incluye]");
    var quiero = e.incluir.map(function (x) { return x === "Vuelos desde Guatemala" ? "Vuelos" : x === "Hotel" && e.hotel ? "Hotel " + e.hotel.toLowerCase() : x; });
    var hay = [].map.call(inc.children, function (c) { return c.getAttribute("data-k"); });
    [].slice.call(inc.children).forEach(function (c) { if (quiero.indexOf(c.getAttribute("data-k")) < 0) c.remove(); });
    quiero.forEach(function (x, i) {
      if (hay.indexOf(x) >= 0) return;
      var sp = document.createElement("span"); sp.setAttribute("data-k", x); sp.textContent = x;
      var ref = inc.children[i]; inc.insertBefore(sp, ref || null);
    });
    var av = dlg.querySelector("[data-pase-avion]");
    if (av) av.style.setProperty("--p", ((paso - 1) / (TOTAL - 1)).toFixed(3));
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function chip(attr, valor, activo, tipo) {
    return '<button type="button" class="arma-chip" ' + attr + '="' + esc(valor) + '" role="' + (tipo || "checkbox") + '" aria-checked="' + !!activo + '">' + esc(valor) + "</button>";
  }
  function stepper(clave, texto, min, max, ayuda) {
    return '<div class="arma-cuenta"><div><b>' + texto + "</b>" + (ayuda ? "<small>" + ayuda + "</small>" : "") + "</div>" +
      '<div class="arma-cuenta__ctl"><button type="button" data-menos="' + clave + '" aria-label="Menos ' + texto.toLowerCase() + '">−</button>' +
      '<output data-valor="' + clave + '" aria-live="polite">' + e[clave] + "</output>" +
      '<button type="button" data-mas="' + clave + '" aria-label="Más ' + texto.toLowerCase() + '">+</button></div></div>';
  }
  function opcionesMes() {
    var h = new Date(), o = '<option value="">Aún no sé</option>';
    for (var i = 0; i < 13; i++) {
      var d = new Date(h.getFullYear(), h.getMonth() + i, 1);
      var t = MESES[d.getMonth()] + " " + d.getFullYear();
      o += '<option value="' + t + '"' + (e.mes === t ? " selected" : "") + ">" + t.charAt(0).toUpperCase() + t.slice(1) + "</option>";
    }
    return o;
  }

  function htmlPaso() {
    if (paso === 1) return '<div class="arma__paso" data-arma-paso="1">' +
      '<h3 tabindex="-1">¿A dónde quieres ir?</h3>' +
      '<label class="arma-campo"><span>Destino</span><input id="arma-destino" list="arma-sug" autocomplete="off" placeholder="Ej: Cartagena, Colombia" value="' + esc(e.destino) + '"></label>' +
      '<datalist id="arma-sug">' + POPULARES.map(function (d) { return '<option value="' + d + '">'; }).join("") + "</datalist>" +
      '<p class="arma-sub">Ideas que nos piden seguido</p><div class="arma-chips">' + POPULARES.slice(0, 6).map(function (d) { return chip("data-pop", d, e.destino === d, "radio"); }).join("") + "</div>" +
      '<button type="button" class="arma-chip arma-chip--ayuda" data-ayuda role="checkbox" aria-checked="' + e.ayuda + '">Aún no sé, ayúdenme a elegir</button>' +
      '<p class="arma__error" role="alert"></p></div>';
    if (paso === 2) return '<div class="arma__paso" data-arma-paso="2">' +
      '<h3 tabindex="-1">¿Cuándo y quiénes viajan?</h3>' +
      '<label class="arma-campo" ' + (e.exactas ? "hidden" : "") + ' data-solo-mes><span>Mes del viaje</span><select id="arma-mes">' + opcionesMes() + "</select></label>" +
      '<div class="arma-fechas" ' + (e.exactas ? "" : "hidden") + ' data-solo-fechas>' +
        '<label class="arma-campo"><span>Salida</span><input type="date" id="arma-ida" value="' + esc(e.ida) + '"></label>' +
        '<label class="arma-campo"><span>Regreso</span><input type="date" id="arma-vuelta" value="' + esc(e.vuelta) + '"></label></div>' +
      '<div class="arma-checks"><label><input type="checkbox" id="arma-exactas"' + (e.exactas ? " checked" : "") + "> Ya tengo fechas exactas</label>" +
        '<label><input type="checkbox" id="arma-flexible"' + (e.flexible ? " checked" : "") + "> Mis fechas son flexibles</label></div>" +
      stepper("noches", "Noches", 1, 30) + stepper("adultos", "Adultos", 1, 20) + stepper("ninos", "Niños", 0, 8) +
      '<div class="arma-edades" data-edades>' + htmlEdades() + "</div>" +
      '<p class="arma__error" role="alert"></p></div>';
    if (paso === 3) return '<div class="arma__paso" data-arma-paso="3">' +
      '<h3 tabindex="-1">¿Qué incluimos?</h3>' +
      '<div class="arma-chips">' + INCLUIR.map(function (x) { return chip("data-incluir", x, e.incluir.indexOf(x) >= 0); }).join("") + "</div>" +
      '<div data-solo-hotel ' + (e.incluir.indexOf("Hotel") >= 0 ? "" : "hidden") + '><p class="arma-sub">¿Qué tipo de hotel?</p><div class="arma-chips">' +
        HOTEL.map(function (x) { return chip("data-hotel", x, e.hotel === x, "radio"); }).join("") + "</div></div>" +
      '<p class="arma-sub">¿Cómo te gusta viajar? <small>Elige las que quieras</small></p><div class="arma-chips">' +
        ESTILO.map(function (x) { return chip("data-estilo", x, e.estilo.indexOf(x) >= 0); }).join("") + "</div>" +
      '<p class="arma__error" role="alert"></p></div>';
    return '<div class="arma__paso" data-arma-paso="4">' +
      '<h3 tabindex="-1">Casi listo</h3>' +
      '<p class="arma-sub">Presupuesto aproximado por persona</p><div class="arma-chips">' +
        PRESUPUESTO.map(function (x) { return chip("data-presupuesto", x, e.presupuesto === x, "radio"); }).join("") + "</div>" +
      '<label class="arma-campo"><span>Tu nombre</span><input id="arma-nombre" autocomplete="name" placeholder="Para saber cómo llamarte" value="' + esc(e.nombre) + '"></label>' +
      '<label class="arma-campo"><span>¿Algo más que debamos saber? <small>Opcional</small></span><textarea id="arma-comentario" rows="2" placeholder="Ej: es nuestra luna de miel, viajamos con abuelos…">' + esc(e.comentario) + "</textarea></label>" +
      '<div class="arma__resumen" aria-live="polite"></div>' +
      '<p class="arma__error" role="alert"></p></div>';
  }
  function htmlEdades() {
    if (!e.ninos) return "";
    var h = '<p class="arma-sub">Edad de cada niño</p><div class="arma-edades__fila">';
    for (var i = 0; i < e.ninos; i++) h += '<label><span class="solo-lectores">Edad del niño ' + (i + 1) + '</span><input type="number" min="0" max="17" inputmode="numeric" data-edad="' + i + '" placeholder="Edad" value="' + esc(e.edades[i] || "") + '"></label>';
    return h + "</div>";
  }

  /* ---------- La solicitud que llega por WhatsApp ---------- */
  function lineas() {
    var l = [];
    l.push("📍 Destino: " + (e.destino || (e.ayuda ? "Aún no sé, ayúdenme a elegir" : "")));
    var cuando = e.exactas && e.ida ? fechaCorta(e.ida) + (e.vuelta ? " al " + fechaCorta(e.vuelta) : "") : e.mes || "Aún no sé";
    l.push("🗓️ Cuándo: " + cuando + (e.flexible ? " (flexible)" : "") + " · " + e.noches + (e.noches === 1 ? " noche" : " noches"));
    var v = e.adultos + (e.adultos === 1 ? " adulto" : " adultos");
    if (e.ninos) {
      var ed = e.edades.slice(0, e.ninos).filter(function (x) { return x !== "" && x != null; });
      v += ", " + e.ninos + (e.ninos === 1 ? " niño" : " niños") + (ed.length ? " (" + ed.join(", ") + (ed.length === 1 && ed[0] == 1 ? " año" : " años") + ")" : "");
    }
    l.push("👥 Viajeros: " + v);
    var inc = e.incluir.map(function (x) { return x === "Hotel" && e.hotel ? "hotel " + e.hotel.toLowerCase() : x.charAt(0).toLowerCase() + x.slice(1); });
    if (inc.length) l.push("✈️ Incluir: " + inc.join(", ").replace(/^./, function (c) { return c.toUpperCase(); }));
    if (e.estilo.length) l.push("✨ Estilo: " + e.estilo.join(", "));
    if (e.presupuesto) l.push("💵 Presupuesto por persona: " + e.presupuesto);
    if (e.nombre) l.push("🙋 Nombre: " + e.nombre);
    if (e.comentario.trim()) l.push("💬 Comentario: " + e.comentario.trim());
    return l;
  }
  function fechaCorta(iso, sinAnio) { var p = iso.split("-"); return +p[2] + " " + MESES[+p[1] - 1].slice(0, 3) + (sinAnio ? "" : " " + p[0]); }
  function mensaje() {
    var saludo = (C.TEXTOS || {}).msj_medida || "Hola, quiero diseñar mi viaje a la medida";
    return saludo.replace(/[.:!]*\s*$/, "") + ":\n\n" + lineas().join("\n");
  }
  function numeroWA() { var n = String(C.WHATSAPP || "").replace(/\D/g, ""); return n.length === 8 ? "502" + n : n; }
  /* Siempre a WhatsApp, al número que pongas en el panel (Mi negocio) */
  function linkEnvio() { return "https://wa.me/" + numeroWA() + "?text=" + encodeURIComponent(mensaje()); }

  /* ---------- Pintar ---------- */
  function pintar(enfocar, dir) {
    var cuerpo = dlg.querySelector("[data-arma-cuerpo]");
    cuerpo.innerHTML = htmlPaso();
    if (dir && !sinMovimiento) { var nuevo = cuerpo.firstChild; nuevo.classList.add(dir > 0 ? "entra-der" : "entra-izq"); cuerpo.scrollTop = 0; }
    dlg.querySelector("[data-arma-num]").textContent = "Paso " + paso + " de " + TOTAL;
    dlg.querySelectorAll(".arma__barra i").forEach(function (b, i) { b.classList.toggle("hecho", i < paso); });
    dlg.querySelector("[data-arma-atras]").hidden = paso === 1;
    dlg.querySelector("[data-arma-sig]").hidden = paso === TOTAL;
    dlg.querySelector("[data-arma-enviar]").hidden = paso !== TOTAL;
    if (paso === TOTAL) actualizarEnvio();
    if (enfocar) { var h = dlg.querySelector("h3"); if (h) h.focus({ preventScroll: true }); }
    pase();
  }
  /* Repinta el paso actual y hace "pop" en la opción tocada */
  function repintar(attr, valor) {
    pintar();
    if (!attr || sinMovimiento) return;
    var b = dlg.querySelector("[" + attr + '="' + String(valor).replace(/"/g, '\\"') + '"]');
    if (b) b.classList.add("pop");
  }
  function actualizarEnvio() {
    var res = dlg.querySelector(".arma__resumen");
    if (res) res.innerHTML = '<p class="arma-sub">Así nos llega tu solicitud</p><ul>' + lineas().map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
    var b = dlg.querySelector("[data-arma-enviar]");
    var listo = !!e.nombre.trim();
    b.href = linkEnvio();
    b.setAttribute("aria-disabled", String(!listo));
  }
  function error(txt) { var p = dlg.querySelector(".arma__error"); if (p) { p.classList.remove("arma__ok"); p.textContent = txt || ""; } }
  function validar() {
    if (paso === 1 && !e.destino.trim() && !e.ayuda) { error("Escribe un destino o elige “Aún no sé, ayúdenme a elegir”."); dlg.querySelector("#arma-destino").focus(); return false; }
    if (paso === 2 && e.exactas && e.ida && e.vuelta && e.vuelta < e.ida) { error("La fecha de regreso tiene que ser después de la salida."); return false; }
    if (paso === 3 && !e.incluir.length) { error("Elige al menos una cosa para incluir."); return false; }
    return true;
  }
  function sincronizarNoches() {
    if (e.exactas && e.ida && e.vuelta && e.vuelta > e.ida) {
      var n = Math.round((new Date(e.vuelta) - new Date(e.ida)) / 864e5);
      if (n > 0) { e.noches = n; var o = dlg.querySelector('[data-valor="noches"]'); if (o) o.textContent = n; }
    }
  }

  /* ---------- Eventos ---------- */
  dlg.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t === dlg) { cerrar(); return; } // clic fuera de la tarjeta
    var b = t.closest("button, a");
    if (!b) return;
    if (b.hasAttribute("data-arma-cerrar")) return cerrar();
    if (b.hasAttribute("data-arma-sig")) { if (validar()) { paso++; pintar(true, 1); } return; }
    if (b.hasAttribute("data-arma-atras")) { paso--; pintar(true, -1); return; }
    if (b.hasAttribute("data-arma-enviar")) {
      if (!e.nombre.trim()) { ev.preventDefault(); error("Escribe tu nombre para enviar la solicitud."); dlg.querySelector("#arma-nombre").focus(); return; }
      // El avión despega y avisamos que se abrió WhatsApp
      dlg.classList.add("arma--enviado");
      var nota = dlg.querySelector(".arma__error");
      if (nota) { nota.classList.add("arma__ok"); nota.textContent = "¡Listo! Te abrimos WhatsApp con tu solicitud. Solo dale enviar y te respondemos."; }
      setTimeout(function () { dlg.classList.remove("arma--enviado"); }, 1600);
      return;
    }
    if (b.hasAttribute("data-pop")) { e.destino = b.getAttribute("data-pop"); e.ayuda = false; error(""); repintar("data-pop", e.destino); return; }
    if (b.hasAttribute("data-ayuda")) { e.ayuda = !e.ayuda; if (e.ayuda) e.destino = ""; error(""); pintar(); var ay = dlg.querySelector("[data-ayuda]"); if (ay && !sinMovimiento) ay.classList.add("pop"); return; }
    var toggle = function (lista, v) { var i = lista.indexOf(v); if (i >= 0) lista.splice(i, 1); else lista.push(v); };
    if (b.hasAttribute("data-incluir")) { toggle(e.incluir, b.getAttribute("data-incluir")); error(""); repintar("data-incluir", b.getAttribute("data-incluir")); return; }
    if (b.hasAttribute("data-estilo")) { toggle(e.estilo, b.getAttribute("data-estilo")); repintar("data-estilo", b.getAttribute("data-estilo")); return; }
    if (b.hasAttribute("data-hotel")) { var h = b.getAttribute("data-hotel"); e.hotel = e.hotel === h ? "" : h; repintar("data-hotel", h); return; }
    if (b.hasAttribute("data-presupuesto")) { var p = b.getAttribute("data-presupuesto"); e.presupuesto = e.presupuesto === p ? "" : p; repintar("data-presupuesto", p); return; }
    var k = b.getAttribute("data-mas") || b.getAttribute("data-menos");
    if (k) {
      var lim = { noches: [1, 30], adultos: [1, 20], ninos: [0, 8] }[k];
      e[k] = Math.min(lim[1], Math.max(lim[0], e[k] + (b.hasAttribute("data-mas") ? 1 : -1)));
      var out = dlg.querySelector('[data-valor="' + k + '"]');
      out.textContent = e[k];
      if (!sinMovimiento) { out.classList.remove("tic"); void out.offsetWidth; out.classList.add("tic"); }
      if (k === "ninos") dlg.querySelector("[data-edades]").innerHTML = htmlEdades();
      pase();
    }
  });
  dlg.addEventListener("input", function (ev) {
    var t = ev.target;
    if (t.id === "arma-destino") { e.destino = t.value; if (t.value) e.ayuda = false; var a = dlg.querySelector("[data-ayuda]"); if (a) a.setAttribute("aria-checked", e.ayuda); dlg.querySelectorAll("[data-pop]").forEach(function (c) { c.setAttribute("aria-checked", c.getAttribute("data-pop") === t.value); }); error(""); }
    if (t.id === "arma-mes") e.mes = t.value;
    if (t.id === "arma-ida") { e.ida = t.value; sincronizarNoches(); }
    if (t.id === "arma-vuelta") { e.vuelta = t.value; sincronizarNoches(); }
    if (t.id === "arma-flexible") e.flexible = t.checked;
    if (t.id === "arma-mes" || t.id === "arma-flexible") { /* se ve en el pase */ }
    if (t.id === "arma-exactas") {
      e.exactas = t.checked;
      dlg.querySelector("[data-solo-mes]").hidden = e.exactas;
      dlg.querySelector("[data-solo-fechas]").hidden = !e.exactas;
    }
    if (t.hasAttribute("data-edad")) e.edades[+t.getAttribute("data-edad")] = t.value;
    if (t.id === "arma-nombre") e.nombre = t.value;
    if (t.id === "arma-comentario") e.comentario = t.value;
    if (paso === TOTAL) { actualizarEnvio(); if (e.nombre.trim()) error(""); }
    pase();
  });
  dlg.addEventListener("close", function () {
    if (location.hash === "#arma-tu-paquete") history.replaceState(null, "", location.pathname + location.search);
    document.documentElement.classList.remove("arma-abierto");
  });

  /* ---------- Abrir y cerrar ---------- */
  function abrir() {
    if (dlg.open) return;
    paso = 1; pintar();
    document.documentElement.classList.add("arma-abierto");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    var i = dlg.querySelector("#arma-destino"); if (i && window.matchMedia("(hover: hover)").matches) i.focus();
  }
  function cerrar() { if (dlg.close) dlg.close(); else { dlg.removeAttribute("open"); dlg.dispatchEvent(new Event("close")); } }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest('[data-arma-abrir], a[href="#arma-tu-paquete"]');
    if (!a) return;
    ev.preventDefault();
    abrir();
  });
  window.addEventListener("hashchange", function () { if (location.hash === "#arma-tu-paquete") abrir(); });
  if (location.hash === "#arma-tu-paquete") abrir();
  if (window.TE && TE.sitio) TE.sitio.alCambiar(function () { if (dlg.open && paso === TOTAL) actualizarEnvio(); });
})();
