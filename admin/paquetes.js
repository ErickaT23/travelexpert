/* =========================================================
   Panel: Paquetes. Los viajes que se ven en tu web:
   paquetes con precio "desde" y salidas en grupo con cupos.
   Cada uno se edita con el mismo editor de las cotizaciones.
   ========================================================= */
(function () {
  var TE = (window.TE = window.TE || {});
  var P = function () { return TE.panel; };
  var lista = [];

  function esc(s) { return P().esc(s); }
  function estadoWeb(q) {
    var v = TE.vistaPaquete(q), w = TE.webDe(q);
    if (!w.activo) return ["oculto", "Oculto"];
    if (!v.visible) return ["vencido", "Ya pasó"];
    if (v.libres === 0) return ["agotado", "Agotado"];
    return ["web", "En la web"];
  }
  function fechas(v) {
    if (!v.salida) return "Fechas a elegir" + (v.noches ? " · " + v.noches + (v.noches === 1 ? " noche" : " noches") : "");
    return TE.fecha(v.salida, true) + (v.regreso ? " – " + TE.fechaLarga(v.regreso) : "");
  }
  function tarjeta(q) {
    var v = TE.vistaPaquete(q), e = estadoWeb(q), grupo = v.tipo === "grupo";
    return '<li class="tarjeta paq" data-id="' + esc(q.id) + '">' +
      '<a class="tarjeta__foto" href="#/editar/' + encodeURIComponent(q.id) + '"' + (v.foto ? ' style="background-image:url(\'' + esc(v.foto).replace(/'/g, "%27") + '\')"' : "") + ' aria-label="Editar ' + esc(q.titulo || "paquete") + '">' +
        '<span class="paq__estado paq__estado--' + e[0] + '">' + e[1] + "</span>" +
        '<span class="paq__tipo">' + (grupo ? "Salida en grupo" : "Paquete") + "</span>" +
        (v.foto ? "" : '<span class="tarjeta__codigo">' + esc((TE.iataDeDestino && TE.iataDeDestino(v.destino)) || "") + "</span>") +
      "</a>" +
      '<div class="tarjeta__cuerpo">' +
        '<a class="tarjeta__titulo" href="#/editar/' + encodeURIComponent(q.id) + '">' + esc(q.titulo || "Sin nombre") + "</a>" +
        '<p class="tarjeta__datos">' + esc([v.destino, fechas(v)].filter(Boolean).join(" · ")) + "</p>" +
        (grupo && v.cupos ? '<p class="tarjeta__datos"><b>' + v.libres + " de " + v.cupos + "</b> lugares libres</p>" : "") +
        '<div class="tarjeta__pie">' + (v.desde ? "<span>Desde <strong>" + esc(TE.dinero(v.desde, v.moneda)) + "</strong></span>" : '<span class="tarjeta__sin">Sin precio desde</span>') +
          '<span class="tarjeta__editada">' + esc(v.numero || "") + "</span></div>" +
      "</div>" +
      '<div class="tarjeta__acciones">' +
        '<button type="button" class="icono" data-paq-web title="' + (TE.webDe(q).activo ? "Ocultar de la web" : "Mostrar en la web") + '" aria-label="' + (TE.webDe(q).activo ? "Ocultar de la web" : "Mostrar en la web") + '">' + (TE.webDe(q).activo ? P().I.ojoNo : P().I.ojo) + "</button>" +
        '<button type="button" class="icono" data-paq-duplicar title="Duplicar para otra salida" aria-label="Duplicar">' + P().I.copia + "</button>" +
        '<button type="button" class="icono" data-paq-link title="Copiar link" aria-label="Copiar link">' + P().I.link + "</button>" +
        (grupo ? "" : '<button type="button" class="icono" data-paq-cliente title="Usar para un cliente" aria-label="Usar para un cliente">' + P().I.clientes + "</button>") +
        '<a class="tarjeta__editar" href="#/editar/' + encodeURIComponent(q.id) + '">Editar</a>' +
      "</div></li>";
  }
  function orden(a, b) {
    var ea = estadoWeb(a)[0] === "web" || estadoWeb(a)[0] === "agotado" ? 0 : 1, eb = estadoWeb(b)[0] === "web" || estadoWeb(b)[0] === "agotado" ? 0 : 1;
    if (ea !== eb) return ea - eb;
    var oa = +TE.webDe(a).orden || 999, ob = +TE.webDe(b).orden || 999;
    if (oa !== ob) return oa - ob;
    return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
  }
  function pintar() {
    var main = P().raiz.querySelector(".tab");
    var paqs = lista.filter(TE.esPaquete).sort(orden), grupos = lista.filter(function (q) { return !TE.esPaquete(q); }).sort(orden);
    var enWeb = grupos.filter(function (q) { return TE.vistaPaquete(q).visible; }).length;
    var bloque = function (titulo, items, vacio) {
      return '<section class="paq-bloque"><h2>' + titulo + "</h2>" +
        (items.length ? '<ul class="tarjetas">' + items.map(tarjeta).join("") + "</ul>" : '<p class="paq-vacio">' + vacio + "</p>") + "</section>";
    };
    main.innerHTML =
      '<div class="tab__cab"><div><p class="tab__saludo">' + (enWeb ? enWeb + (enWeb === 1 ? " salida se ve" : " salidas se ven") + " en tu web" : "Ninguna salida publicada todavía") + "</p><h1>Paquetes y salidas</h1></div>" +
        '<div class="paq-nuevos">' +
          '<button type="button" class="boton boton--borde" data-paq-nuevo="grupo">' + P().I.mas + "Nueva salida en grupo</button>" +
          '<button type="button" class="boton boton--principal" data-paq-nuevo="paquete">' + P().I.mas + "Nuevo paquete</button>" +
        "</div></div>" +
      '<p class="paq-intro">Las salidas en grupo que actives salen en "Próximas salidas" de tu web. Para la de cada dos meses, duplica la anterior y cambia fechas y precio. Los paquetes no salen en la página principal: tienen su página propia para compartir por link. Las solicitudes de "Arma tu paquete" te llegan por WhatsApp.</p>' +
      bloque("Salidas en grupo", grupos, "Aún no tienes salidas en grupo. Crea una con fecha, cupos y precio por persona.") +
      bloque("Paquetes", paqs, "Aún no tienes paquetes. Crea uno con su precio desde; las fechas son opcionales.");
  }
  async function cargar() {
    try { lista = await TE.db.listarPaquetes(); }
    catch (e) { console.error(e); P().toast("No se pudieron cargar los paquetes.", "error"); lista = []; }
  }
  async function vista() {
    P().raiz.innerHTML = P().marco('<main class="tab"><p class="cargando">Cargando paquetes…</p></main>', "paquetes");
    await cargar();
    pintar();
  }
  function buscar(el) {
    var li = el.closest("[data-id]");
    return li && lista.find(function (q) { return q.id === li.getAttribute("data-id"); });
  }
  document.addEventListener("click", async function (ev) {
    var t = ev.target.closest("[data-paq-nuevo],[data-paq-web],[data-paq-duplicar],[data-paq-link],[data-paq-cliente]");
    if (!t || !P() || !P().raiz.contains(t)) return;
    if (t.hasAttribute("data-paq-nuevo")) { location.hash = t.getAttribute("data-paq-nuevo") === "paquete" ? "#/nuevo-paquete" : "#/nueva-salida"; return; }
    var q = buscar(t);
    if (!q) return;
    try {
      if (t.hasAttribute("data-paq-web")) {
        var c = JSON.parse(JSON.stringify(q)); c._version = q._version;
        var w = TE.webDe(c); w.activo = !w.activo;
        var g = await TE.db.guardar(c);
        if (g._webError) P().toast("No se pudo actualizar la web. Intenta de nuevo.", "error");
        else P().toast(w.activo ? (TE.vistaPaquete(c).visible ? "Ya se ve en tu web." : "Activado, pero no se ve: revisa sus fechas.") : "Ya no se ve en tu web.");
        await cargar(); pintar(); return;
      }
      if (t.hasAttribute("data-paq-link")) {
        try { await navigator.clipboard.writeText(TE.linkPaquete(q.slug)); } catch (e) {}
        P().toast(TE.vistaPaquete(q).visible ? "Link copiado." : "Link copiado. Ojo: aún no se ve en la web."); return;
      }
      if (t.hasAttribute("data-paq-duplicar")) {
        var d = TE.duplicar(q);
        await P().guardarCopia(d);
        P().toast("Duplicado. Cambia las fechas y el precio, y actívalo en Publicar en la web.");
        location.hash = "#/editar/" + encodeURIComponent(d.id); return;
      }
      if (t.hasAttribute("data-paq-cliente")) {
        var n = TE.paqueteParaCliente(q);
        await P().guardarCopia(n);
        P().toast("Lista como cotización. Pon el nombre del cliente, las fechas y guarda.");
        location.hash = "#/editar/" + encodeURIComponent(n.id); return;
      }
    } catch (e) { P().toast(e.message || "No se pudo hacer.", "error"); }
  });

  TE.panelPaquetes = { vista: vista };
})();
