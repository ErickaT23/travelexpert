/* Página principal: "Próximas salidas", las salidas en grupo que publicas en el panel (Paquetes).
   Los paquetes no se listan aquí (se comparten por su link); los personalizados se piden con "Arma tu paquete".
   Se leen de Firestore sin cargar Firebase (más rápido). Si no hay salidas, sale un aviso con WhatsApp. */
(function () {
  var C = window.TE_CONFIG || {};
  var FB = C.FIREBASE || {};
  var sec = document.getElementById("paquetes");
  if (!sec) return;
  var lista = sec.querySelector("[data-pq-lista]");
  var vacio = sec.querySelector("[data-pq-vacio]");

  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hoyISO() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fecha(iso) { if (!iso) return null; var p = iso.split("-"); return new Date(+p[0], p[1] - 1, +p[2]); }
  function dinero(n, m) {
    var v = (+n || 0).toLocaleString("es-GT", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return (m === "GTQ" ? "Q" : (m || "USD") + " ") + v;
  }
  function urlFoto(u) { return /^(https?:\/\/|\/[^\/]|data:image\/(jpeg|png|webp);)/i.test(u || "") ? u : ""; }
  function linkDe(slug) { return "/paquete/?id=" + encodeURIComponent(slug); }

  /* Lo que la web puede mostrar hoy: lo vencido o ya salido se queda fuera aunque siga publicado */
  function vigente(t) {
    var hoy = hoyISO();
    if (!t || !t.slug || t.tipo !== "grupo") return false;
    if (t.ocultar_el && t.ocultar_el < hoy) return false;
    if (t.tipo === "grupo" && t.salida && t.salida < hoy) return false;
    return true;
  }
  function ordenar(a, b) {
    var oa = +a.orden || 999, ob = +b.orden || 999;
    if (oa !== ob) return oa - ob;
    if (a.tipo !== b.tipo) return a.tipo === "grupo" ? -1 : 1;
    return String(a.salida || "9999").localeCompare(String(b.salida || "9999"));
  }

  function tarjeta(t, i) {
    var grupo = t.tipo === "grupo", f = fecha(t.salida), foto = urlFoto(t.foto);
    var agotado = grupo && t.libres === 0;
    var noches = +t.noches ? t.noches + (+t.noches === 1 ? " noche" : " noches") : "";
    var cuando = f ? DIAS[f.getDay()] + " " + f.getDate() + " " + MESES[f.getMonth()] + " " + f.getFullYear() : "Tú eliges las fechas";
    var cupo = "";
    if (grupo && +t.cupos) {
      var ocup = Math.min(1, (t.cupos - (t.libres || 0)) / t.cupos);
      cupo = '<div class="pq__cupo' + (agotado ? " pq__cupo--lleno" : "") + '"><span>' + (agotado ? "Cupo lleno" : "Quedan <b>" + t.libres + "</b> de " + t.cupos + " lugares") + "</span>" +
        '<i aria-hidden="true"><b style="--f:' + ocup.toFixed(3) + '"></b></i></div>';
    }
    return '<li class="pq pq--' + (grupo ? "grupo" : "paquete") + (agotado ? " pq--agotado" : "") + '" data-tipo="' + (grupo ? "grupo" : "paquete") + '" style="--i:' + i + '">' +
      '<a class="pq__foto" href="' + esc(linkDe(t.slug)) + '" tabindex="-1" aria-hidden="true"' + (foto ? ' style="background-image:url(\'' + esc(foto).replace(/'/g, "%27") + '\')"' : "") + ">" +
        '<span class="pq__tipo">' + (grupo ? "Salida en grupo" : "Paquete") + "</span>" +
        (grupo && f ? '<span class="pq__fecha"><b>' + f.getDate() + "</b>" + MESES[f.getMonth()] + "</span>" : "") +
        (agotado ? '<span class="pq__agotado">Agotado</span>' : "") +
      "</a>" +
      '<div class="pq__cuerpo">' +
        '<p class="pq__donde">' + esc([String(t.destino || "").split(",")[0], noches].filter(Boolean).join(" · ")) + "</p>" +
        '<h3><a class="pq__ver" href="' + esc(linkDe(t.slug)) + '">' + esc(t.titulo || t.destino || "Viaje") + "</a></h3>" +
        (t.frase ? '<p class="pq__frase">' + esc(t.frase) + "</p>" : "") +
        '<p class="pq__cuando">' + esc(cuando) + "</p>" +
        cupo +
        '<div class="pq__pie">' +
          (+t.desde ? '<p class="pq__precio"><small>Desde</small><strong>' + esc(dinero(t.desde, t.moneda)) + "</strong><small>por persona</small></p>" : '<p class="pq__precio"><small>Precio</small><strong>Consúltanos</strong></p>') +
          '<span class="pq__flecha" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        "</div>" +
      "</div></li>";
  }

  /* Botón de WhatsApp del aviso, con el mensaje de grupos de Mi negocio */
  function linkWA() {
    var b = sec.querySelector("[data-pq-wa]");
    if (!b) return;
    var n = (C.WHATSAPP || "").replace(/\D/g, "");
    var msg = (C.TEXTOS || {}).msj_grupos || "Hola, quiero información de las próximas salidas en grupo";
    b.href = n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(msg) : "https://www.instagram.com/" + (C.INSTAGRAM || "travelexpertgt") + "/";
    b.target = "_blank"; b.rel = "noopener";
  }
  linkWA();
  if (window.TE && TE.sitio) TE.sitio.alCambiar(linkWA);

  function pintar(items) {
    items = items.filter(vigente).sort(ordenar);
    lista.innerHTML = items.map(tarjeta).join("");
    var hayG = items.length > 0;
    // Sin salidas en grupo publicadas: aviso con WhatsApp
    vacio.hidden = hayG;
  }

  function leerTarjeta(txt) { try { return JSON.parse(txt); } catch (e) { return null; } }

  if (!(FB.apiKey && FB.projectId)) {
    // Modo demo: lo publicado desde el panel de este navegador. Si nunca se abrió el panel,
    // se cargan los ejemplos (solo pasa en modo demo).
    var demo = function () {
      var o = {};
      try { o = JSON.parse(localStorage.getItem("te_paquetes_demo") || "{}"); } catch (e) {}
      pintar(Object.keys(o).map(function (k) { return o[k]; }).filter(function (x) { return x.visible; }).map(function (x) { return leerTarjeta(x.tarjeta); }).filter(Boolean));
    };
    if (localStorage.getItem("te_paquetes_demo") !== null) { demo(); return; }
    var cargar = function (src) { return new Promise(function (ok, mal) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); }); };
    cargar("/compartido/js/modelo.js").then(function () { return cargar("/compartido/js/data.js"); })
      .then(function () { return window.TE && TE.db ? TE.db.paquetesPublicos() : null; })
      .then(demo, demo);
    return;
  }
  var url = "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(FB.projectId) +
    "/databases/(default)/documents:runQuery?key=" + encodeURIComponent(FB.apiKey);
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: "paquetes" }],
      where: { fieldFilter: { field: { fieldPath: "visible" }, op: "EQUAL", value: { booleanValue: true } } },
      select: { fields: [{ fieldPath: "tarjeta" }] },
      limit: 40
    } })
  }).then(function (r) { return r.ok ? r.json() : []; }).then(function (filas) {
    if (!Array.isArray(filas)) filas = [];
    pintar((filas || []).map(function (f) {
      var c = f.document && f.document.fields && f.document.fields.tarjeta;
      return c && leerTarjeta(c.stringValue);
    }).filter(Boolean));
  }).catch(function () { pintar([]); });
})();
