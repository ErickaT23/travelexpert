/* =========================================================
   Panel: Inicio, Seguimiento (CRM), Clientes, Pagos y Contabilidad.
   Usa lo que comparte admin.js en TE.panel (marco, toast, diálogos).
   Todo es interno: nada de esto llega a la página del cliente.
   ========================================================= */
(function () {
  var TE = (window.TE = window.TE || {});
  var P = function () { return TE.panel; };
  var esc = function (s) { return TE.panel.esc(s); };
  var hoy = function () { return TE.hoyISO(); };

  var datos = { clientes: [], seguimientos: [], movimientos: [], proveedores: [] }, tcAj = "", anioRep = "";
  var mesSel = "", filtroMov = "todos", tabPagos = "cobrar", tabConta = "movimientos", buscaSeg = "", buscaCli = "";

  async function cargar() {
    var r = await Promise.all(["clientes", "seguimientos", "movimientos", "proveedores"].map(function (t) {
      return TE.db.reg.listar(t).catch(function () { return []; });
    }));
    datos.clientes = r[0]; datos.seguimientos = r[1]; datos.movimientos = r[2]; datos.proveedores = r[3];
    try { tcAj = TE.copiaAjustes(await TE.db.leerAjustes()).tipo_cambio || ""; } catch (e) {}
  }
  function asignarRuta(o, ruta, v) {
    var p = ruta.split(".");
    for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null) o[p[i]] = /^\d+$/.test(p[i + 1]) ? [] : {}; o = o[p[i]]; }
    o[p[p.length - 1]] = v;
  }
  function cotizaciones() { return TE.panel.cotizaciones() || []; }
  function aceptadas() { return cotizaciones().filter(function (q) { return q.estado === "aceptada"; }); }
  function cliente(id) { return datos.clientes.filter(function (c) { return c.id === id; })[0] || null; }
  function cotizacion(id) { return cotizaciones().filter(function (q) { return q.id === id; })[0] || null; }
  function clienteDe(q) { return cliente(q && q.datos && q.datos.interno && q.datos.interno.cliente_id); }
  function nombreEtapa(k) { return (TE.ETAPAS.filter(function (e) { return e[0] === k; })[0] || ["", k])[1]; }
  function nombreOrigen(k) { return (TE.ORIGENES.filter(function (e) { return e[0] === k; })[0] || ["", k || ""])[1]; }
  function nombreForma(k) { return (TE.FORMAS_COBRO.filter(function (e) { return e[0] === k; })[0] || ["", k || ""])[1]; }
  function din(n, m) { return (+n < 0 ? "−" : "") + esc(TE.dinero(Math.abs(+n || 0), m)); }
  var DIAS_L = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  function fechaTitulo(iso) { var p = iso.split("-"), f = new Date(+p[0], p[1] - 1, +p[2]); return DIAS_L[f.getDay()] + " " + f.getDate() + " de " + MESES[f.getMonth()]; }
  function dias(iso) {
    if (!iso) return null;
    var a = iso.split("-"), b = hoy().split("-");
    return Math.round((new Date(+a[0], a[1] - 1, +a[2]) - new Date(+b[0], b[1] - 1, +b[2])) / 864e5);
  }
  function cuandoTxt(iso) {
    var n = dias(iso);
    if (n === null) return "";
    if (n === 0) return "Hoy";
    if (n === 1) return "Mañana";
    if (n === -1) return "Ayer";
    if (n < 0) return "Hace " + -n + " días";
    if (n < 7) return "En " + n + " días";
    return TE.fecha(iso, true);
  }
  function monedasDe(lista) { var m = {}; lista.forEach(function (x) { if (x) m[x] = 1; }); var r = Object.keys(m).sort(); return r.length ? r : ["USD"]; }
  function mesDe(iso) { return (iso || "").slice(0, 7); }
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function nombreMes(ym) { var p = ym.split("-"); return MESES[+p[1] - 1] + " " + p[0]; }
  function sumarMes(ym, n) { var p = ym.split("-"), f = new Date(+p[0], +p[1] - 1 + n, 1); return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0"); }

  /* ---------- Hoja lateral para formularios ---------- */
  function campoF(etiqueta, nombre, o) {
    o = o || {};
    var id = "f-" + nombre + "-" + Math.random().toString(36).slice(2, 7), v = o.valor == null ? "" : o.valor, c;
    var attrs = 'id="' + id + '" name="' + nombre + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : "") + (o.req ? " required" : "") + (o.extra || "");
    if (o.tipo === "select") c = "<select " + attrs + ">" + o.opciones.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(v) === String(x[0]) ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + "</select>";
    else if (o.tipo === "textarea") c = "<textarea " + attrs + ' rows="' + (o.filas || 3) + '">' + esc(v) + "</textarea>";
    else c = '<input type="' + (o.tipo || "text") + '" ' + attrs + ' value="' + esc(v) + '"' + (o.tipo === "number" ? ' step="any" inputmode="decimal"' : "") + ">";
    return '<div class="campo' + (o.ancho ? " campo--ancho" : "") + '"><label for="' + id + '">' + etiqueta + "</label>" + c + (o.ayuda ? '<p class="ayuda">' + o.ayuda + "</p>" : "") + "</div>";
  }
  function hoja(o) {
    cerrarHoja();
    var capa = document.createElement("div");
    capa.className = "hoja";
    capa.innerHTML = '<form class="hoja__caja" role="dialog" aria-modal="true" aria-labelledby="hoja-t" novalidate>' +
      '<header class="hoja__cab"><h2 id="hoja-t">' + esc(o.titulo) + '</h2><button type="button" class="hoja__x" data-hoja-cerrar aria-label="Cerrar">' + TE.panel.I.cerrar + "</button></header>" +
      '<div class="hoja__cuerpo">' + o.cuerpo + "</div>" +
      '<footer class="hoja__pie">' + (o.extra || "") + '<span class="hoja__esp"></span>' +
        '<button type="button" class="boton boton--borde boton--chico" data-hoja-cerrar>Cancelar</button>' +
        '<button type="submit" class="boton boton--principal boton--chico">' + esc(o.ok || "Guardar") + "</button></footer></form>";
    document.body.appendChild(capa);
    document.documentElement.classList.add("sin-scroll");
    var form = capa.querySelector("form");
    capa.addEventListener("click", function (e) {
      if (e.target === capa || e.target.closest("[data-hoja-cerrar]")) cerrarHoja();
      var acc = e.target.closest("[data-hoja-accion]");
      if (acc && o.alAccion) o.alAccion(acc.getAttribute("data-hoja-accion"), form, acc);
    });
    capa.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarHoja(); });
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var faltan = Array.prototype.filter.call(form.querySelectorAll("[required]"), function (x) { return !x.value.trim(); });
      if (faltan.length) { faltan[0].focus(); TE.panel.toast("Completa los campos marcados.", "error"); return; }
      var v = {};
      new FormData(form).forEach(function (val, k) { v[k] = typeof val === "string" ? val.trim() : val; });
      var btn = form.querySelector('[type="submit"]'); btn.disabled = true;
      try { var ok = await o.alGuardar(v, form); if (ok !== false) cerrarHoja(); }
      catch (err) { console.error(err); TE.panel.toast(err.message || "No se pudo guardar.", "error"); }
      finally { btn.disabled = false; }
    });
    if (o.alAbrir) o.alAbrir(form);
    var primero = form.querySelector("input:not([type=hidden]), select, textarea");
    if (primero && window.innerWidth > 700) primero.focus();
    return form;
  }
  function cerrarHoja() {
    var h = document.querySelector(".hoja");
    if (h) h.remove();
    document.documentElement.classList.remove("sin-scroll");
  }

  /* Guarda una cotización cambiada desde el tablero (cobros, pagos, pendientes) */
  async function guardarCotizacion(q) {
    var g;
    try { g = await TE.db.guardar(q); }
    catch (e) {
      if (e.code === "conflicto") throw new Error("Este viaje cambió en otro dispositivo. Recarga la página y vuelve a registrarlo.");
      throw e;
    }
    var lista = cotizaciones(), i = lista.findIndex(function (x) { return x.id === q.id; });
    if (i >= 0) lista[i] = g || q;
    return g;
  }

  /* ---------- Formularios ---------- */
  /* Moneda y tipo de cambio con equivalencia en vivo */
  function camposPagoMoneda(mQ, valorMoneda, valorTC) {
    return campoF("Moneda en que pagó", "moneda", { tipo: "select", opciones: TE.MONEDAS, valor: valorMoneda || mQ }) +
      '<div class="campo" data-tc' + ((valorMoneda || mQ) === mQ ? " hidden" : "") + '><label for="f-tc">Tipo de cambio (Q por US$1)</label>' +
        '<input id="f-tc" name="tipo_cambio" type="number" step="any" inputmode="decimal" value="' + esc(valorTC || tcAj || "") + '" placeholder="Ej: 7.70"><p class="ayuda" data-equiv></p></div>';
  }
  function activarPagoMoneda(form, mQ) {
    var act = function () {
      var otra = form.moneda.value !== mQ;
      form.querySelector("[data-tc]").hidden = !otra;
      var e = TE.equivalente({ monto: form.monto.value, moneda: form.moneda.value, tipo_cambio: form.tipo_cambio.value }, mQ);
      form.querySelector("[data-equiv]").textContent = otra ? (e === null ? "Escribe el tipo de cambio." : "Equivale a " + TE.dinero(e, mQ) + " en esta cotización.") : "";
    };
    ["moneda", "monto", "tipo_cambio"].forEach(function (n) { form[n].addEventListener("input", act); });
    act();
  }
  function pagoDeForm(v, mQ) {
    if (!(+v.monto > 0)) throw new Error("Escribe el monto.");
    if (v.moneda !== mQ && !(+v.tipo_cambio > 0)) throw new Error("Escribe el tipo de cambio del día.");
    return { fecha: v.fecha, monto: +v.monto, moneda: v.moneda, tipo_cambio: v.moneda !== mQ ? +v.tipo_cambio : "", forma: v.forma, referencia: v.referencia || "" };
  }
  /* pi: índice del participante si es viaje de grupo */
  function hojaCobro(q, alListo, pi) {
    var d = q.datos, mQ = d.precios.moneda, grupo = TE.esGrupo(d) && pi != null;
    var p = grupo ? d.interno.participantes[pi] : null;
    var ec = grupo ? TE.estadoParticipante(d, p) : TE.estadoCobro(q);
    var sug = ec.atrasado || (ec.proximo && ec.proximo.monto) || ec.saldo;
    var quien = grupo ? p.nombre : (clienteDe(q) || {}).nombre || q.cliente || "cliente";
    hoja({
      titulo: "Registrar pago de " + quien,
      cuerpo: '<p class="hoja__ctx">' + esc(q.titulo) + " · falta " + din(ec.saldo, mQ) + "</p>" +
        '<div class="rejilla">' +
        campoF("Fecha", "fecha", { tipo: "date", valor: hoy(), req: true }) +
        campoF("Monto", "monto", { tipo: "number", valor: sug || "", req: true }) +
        camposPagoMoneda(mQ) +
        campoF("Forma de pago", "forma", { tipo: "select", opciones: TE.FORMAS_COBRO, valor: "transferencia" }) +
        campoF("Boleta o referencia", "referencia", { ph: "No. de boleta" }) + "</div>",
      ok: "Registrar pago",
      alAbrir: function (form) { activarPagoMoneda(form, mQ); },
      alGuardar: async function (v) {
        var pago = pagoDeForm(v, mQ);
        d.interno = d.interno || {};
        if (grupo) (p.cobros = p.cobros || []).push(pago);
        else (d.interno.cobros = d.interno.cobros || []).push(pago);
        await guardarCotizacion(q);
        TE.panel.toast("Pago registrado: " + TE.dinero(pago.monto, pago.moneda) + ".");
        alListo && alListo();
        var k = grupo ? p.cobros.length - 1 : d.interno.cobros.length - 1;
        setTimeout(function () { hojaComprobante(q, k, grupo ? pi : null); }, 60);
      }
    });
  }

  /* ---------- Comprobante de pago (no es factura) ---------- */
  function datosComprobante(q, k, pi) {
    var d = q.datos, mQ = d.precios.moneda, grupo = pi != null;
    var p = grupo ? d.interno.participantes[pi] : null;
    var pago = (grupo ? p.cobros : d.interno.cobros)[k];
    var ec = grupo ? TE.estadoParticipante(d, p) : TE.estadoCobro(q);
    var c = grupo ? { nombre: p.nombre, telefono: p.telefono } : clienteDe(q) || { nombre: q.cliente, telefono: "" };
    var num = (TE.numeroTxt(q) || "TE") + (grupo ? "-" + (pi + 1) : "") + "-P" + (k + 1);
    return { q: q, d: d, mQ: mQ, pago: pago, ec: ec, c: c, num: num, eq: TE.equivalente(pago, mQ) };
  }
  function textoComprobante(x) {
    var m = x.pago.moneda || x.mQ;
    return "Hola " + String(x.c.nombre || "").split(" ")[0] + ", te confirmo que recibimos tu pago de " + TE.dinero(x.pago.monto, m) +
      (m !== x.mQ && x.eq != null ? " (equivale a " + TE.dinero(x.eq, x.mQ) + ")" : "") + " del " + TE.fechaLarga(x.pago.fecha) +
      " para tu viaje " + x.q.titulo + ".\n\nComprobante " + x.num + "\nTotal del viaje: " + TE.dinero(x.ec.total, x.mQ) +
      "\nPagado a la fecha: " + TE.dinero(x.ec.cobrado, x.mQ) + "\nSaldo pendiente: " + TE.dinero(x.ec.saldo, x.mQ) +
      (x.ec.proximo ? "\nPróximo pago: " + TE.dinero(x.ec.proximo.monto, x.mQ) + " el " + TE.fechaLarga(x.ec.proximo.fecha) : "") +
      "\n\n¡Gracias! Travel Expert";
  }
  async function pdfComprobante(x) {
    var doc = new TE.PDF(), W = doc.W, M = 48, y;
    var V = "#783EEC", N = "#2C1866", S = "#5B5670", L = "#DDD8EA", LIMA = "#E6FF6E";
    var logo = await TE.PDF.jpgDe("../compartido/img/logo-blanco.png", 600, N);
    doc.rect(0, 0, W, 96, N);
    if (logo) { var im = doc.agregarImagen(logo.bytes, logo.w, logo.h), lh = 44; doc.imagen(im, M, 26, logo.w / logo.h * lh, lh); }
    else doc.texto(M, 34, "Travel Expert", { tam: 20, negrita: true, color: "#FFFFFF" });
    doc.texto(W - M, 30, "Comprobante de pago", { tam: 14, negrita: true, color: "#FFFFFF", alinear: "derecha" });
    doc.texto(W - M, 50, "No. " + x.num, { tam: 10, color: "#CFC6F2", alinear: "derecha" });
    doc.rect(0, 96, W, 5, LIMA);
    y = 136;
    var m = x.pago.moneda || x.mQ;
    var fila = function (et, val, neg) { doc.texto(M, y, et, { tam: 10, color: S }); doc.texto(W - M, y, val, { tam: 11, negrita: !!neg, alinear: "derecha" }); y += 22; doc.linea(M, y - 8, W - M, y - 8, L, 0.6); };
    doc.texto(M, y, "Recibimos de", { tam: 10, color: S }); y += 16;
    doc.texto(M, y, x.c.nombre || "Cliente", { tam: 18, negrita: true }); y += 30;
    doc.texto(M, y, "Por el viaje", { tam: 10, color: S }); y += 16;
    doc.partir((x.q.titulo || "") + (TE.numeroTxt(x.q) ? " (" + TE.numeroTxt(x.q) + ")" : ""), 13, true, W - 2 * M).forEach(function (l) { doc.texto(M, y, l, { tam: 13, negrita: true }); y += 17; });
    y += 14;
    doc.caja(M, y, W - 2 * M, 78, 12, "#EEE8FE");
    doc.texto(M + 20, y + 16, "Monto recibido", { tam: 10, color: S });
    doc.texto(M + 20, y + 34, TE.dinero(x.pago.monto, m), { tam: 26, negrita: true, color: V });
    if (m !== x.mQ && x.eq != null) doc.texto(W - M - 20, y + 42, "Equivale a " + TE.dinero(x.eq, x.mQ) + " (tipo de cambio " + x.pago.tipo_cambio + ")", { tam: 9.5, color: S, alinear: "derecha" });
    y += 104;
    fila("Fecha del pago", TE.fechaLarga(x.pago.fecha));
    fila("Forma de pago", (TE.FORMAS_COBRO.filter(function (f) { return f[0] === x.pago.forma; })[0] || ["", x.pago.forma || ""])[1]);
    if (x.pago.referencia) fila("Boleta o referencia", x.pago.referencia);
    y += 14;
    doc.texto(M, y, "Estado de tu viaje", { tam: 13, negrita: true }); y += 24;
    fila("Total del viaje", TE.dinero(x.ec.total, x.mQ));
    fila("Pagado a la fecha", TE.dinero(x.ec.cobrado, x.mQ));
    fila("Saldo pendiente", TE.dinero(x.ec.saldo, x.mQ), true);
    if (x.ec.proximo) fila("Próximo pago", TE.dinero(x.ec.proximo.monto, x.mQ) + " el " + TE.fechaLarga(x.ec.proximo.fecha));
    y += 24;
    doc.partir("Este comprobante confirma que recibimos tu pago. No es una factura.", 9.5, false, W - 2 * M).forEach(function (l) { doc.texto(M, y, l, { tam: 9.5, color: S }); y += 13; });
    doc.texto(M, doc.H - 48, "Travel Expert · " + String((window.TE_CONFIG || {}).SITE_URL || "travelexpertgt.com").replace(/^https?:\/\//, ""), { tam: 9, color: S });
    doc.texto(W - M, doc.H - 48, "Emitido el " + TE.fechaLarga(hoy()), { tam: 9, color: S, alinear: "derecha" });
    return doc.blob();
  }
  function hojaComprobante(q, k, pi) {
    var x = datosComprobante(q, k, pi), m = x.pago.moneda || x.mQ;
    hoja({
      titulo: "Comprobante " + x.num,
      cuerpo: '<div class="comprobante">' +
          '<p class="comprobante__monto">' + din(x.pago.monto, m) + "</p>" +
          "<p>Recibido de <strong>" + esc(x.c.nombre || "") + "</strong> el " + esc(TE.fechaLarga(x.pago.fecha)) + "</p>" +
          (m !== x.mQ && x.eq != null ? "<p>Equivale a " + din(x.eq, x.mQ) + "</p>" : "") +
          '<div class="op-resumen op-resumen--hoja"><div><span>Total</span><b>' + din(x.ec.total, x.mQ) + "</b></div><div><span>Pagado</span><b>" + din(x.ec.cobrado, x.mQ) + "</b></div><div><span>Falta</span><b>" + din(x.ec.saldo, x.mQ) + "</b></div>" +
          (x.ec.proximo ? "<div><span>Próximo</span><b>" + esc(TE.fecha(x.ec.proximo.fecha)) + "</b></div>" : "") + "</div>" +
          '<p class="ayuda">Descarga el PDF y adjúntalo en el chat, o manda el resumen por WhatsApp. Dice claramente que no es una factura.</p></div>',
      ok: "Listo",
      extra: '<button type="button" class="boton boton--borde boton--chico" data-hoja-accion="pdf">Descargar PDF</button>' +
        '<a class="boton boton--borde boton--chico" href="' + esc(TE.linkWA(x.c.telefono, textoComprobante(x))) + '" target="_blank" rel="noopener">' + TE.panel.I.wa + "WhatsApp</a>",
      alAccion: async function (acc, form, btn) {
        if (acc !== "pdf") return;
        btn.disabled = true; btn.textContent = "Preparando…";
        try {
          var blob = await pdfComprobante(x), a = document.createElement("a");
          a.href = URL.createObjectURL(blob); a.download = "comprobante-" + x.num + ".pdf";
          document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
        } catch (e) { console.error(e); TE.panel.toast("No se pudo armar el PDF.", "error"); }
        btn.disabled = false; btn.textContent = "Descargar PDF";
      },
      alGuardar: function () { return true; }
    });
  }

  /* Participante de un viaje de grupo: datos, plan, pagos y factura.
     opc.enEditor: cambia la cotización abierta (se guarda con el botón Guardar del editor). */
  function hojaParticipante(q, i, opc) {
    opc = opc || {};
    var d = q.datos, mQ = d.precios.moneda, it = d.interno;
    var p = JSON.parse(JSON.stringify(it.participantes[i]));
    p.plan = p.plan || []; p.cobros = p.cobros || [];
    p.factura = Object.assign({ estado: "por_emitir", nit: "CF", nombre: "", serie: "", numero: "", fecha: "" }, p.factura || {});
    var cuerpo = function () {
      var e = TE.estadoParticipante(d, p), precioG = TE.precioGrupo(d);
      return '<div class="op-resumen op-resumen--hoja"><div><span>Precio</span><b>' + din(e.total, mQ) + "</b></div><div><span>Pagó</span><b>" + din(e.cobrado, mQ) + "</b></div>" +
          '<div><span>Falta</span><b>' + din(e.saldo, mQ) + '</b></div><div><span>Estado</span><b class="chip-cobro chip-cobro--' + e.estado + '">' + esc(e.atrasado ? "Atrasado " + TE.dinero(e.atrasado, mQ) : TE.ESTADOS_COBRO[e.estado]) + "</b></div></div>" +
        '<div class="rejilla">' +
          campoF("Nombre", "nombre", { valor: p.nombre, req: true, ancho: true }) +
          campoF("Teléfono", "telefono", { tipo: "tel", valor: p.telefono }) +
          campoF("Estado", "estado", { tipo: "select", opciones: TE.ESTADOS_PARTICIPANTE, valor: p.estado }) +
          campoF("Habitación", "habitacion", { valor: p.habitacion, ph: "Ej: Doble con María" }) +
          campoF("Precio (" + mQ + ")", "precio", { tipo: "number", valor: p.precio, ph: String(precioG || ""), ayuda: "Vacío: el precio por persona del grupo." }) +
          '<label class="check campo--ancho"><input type="checkbox" name="docs"' + (p.docs ? " checked" : "") + "> Datos y documentos completos</label>" +
          campoF("Notas", "notas", { tipo: "textarea", filas: 2, valor: p.notas, ph: "Alergias, asiento, con quién viaja…", ancho: true }) +
        "</div>" +
        '<h3 class="hoja__sub">Plan de pagos</h3>' +
        (p.plan.length ? "" : '<p class="ayuda">Sin plan. Ármalo con un botón o agrega filas.</p>') +
        p.plan.map(function (x, k) {
          return '<div class="hoja-fila">' + campoF("Fecha", "plan." + k + ".fecha", { tipo: "date", valor: x.fecha }) + campoF("Concepto", "plan." + k + ".concepto", { valor: x.concepto }) +
            campoF("Monto", "plan." + k + ".monto", { tipo: "number", valor: x.monto }) +
            '<button type="button" class="mini mini--quitar" data-hoja-accion="quitar-plan-' + k + '" aria-label="Quitar pago ' + (k + 1) + ' del plan">Quitar</button></div>';
        }).join("") +
        (e.planCuadra ? "" : '<p class="op-aviso">El plan suma ' + din(e.sumaPlan, mQ) + " y el precio es " + din(e.total, mQ) + ".</p>") +
        '<div class="botones-fila"><button type="button" class="mini" data-hoja-accion="plan-reserva">Reserva + saldo</button><button type="button" class="mini" data-hoja-accion="plan-quincenal">Quincenal</button>' +
          '<button type="button" class="mini" data-hoja-accion="plan-mensual">Mensual</button><button type="button" class="mini" data-hoja-accion="plan-unico">Un solo pago</button><button type="button" class="mini" data-hoja-accion="agregar-plan">Agregar fila</button></div>' +
        '<h3 class="hoja__sub">Pagos recibidos</h3>' +
        (p.cobros.length ? "" : '<p class="ayuda">Aún no ha pagado.</p>') +
        p.cobros.map(function (x, k) {
          var otra = (x.moneda || mQ) !== mQ, eq = TE.equivalente(x, mQ);
          return '<div class="hoja-fila hoja-fila--pago">' + campoF("Fecha", "cobros." + k + ".fecha", { tipo: "date", valor: x.fecha }) +
            campoF("Monto", "cobros." + k + ".monto", { tipo: "number", valor: x.monto }) +
            campoF("Moneda", "cobros." + k + ".moneda", { tipo: "select", opciones: TE.MONEDAS, valor: x.moneda || mQ }) +
            (otra ? campoF("Tipo de cambio", "cobros." + k + ".tipo_cambio", { tipo: "number", valor: x.tipo_cambio, ph: tcAj || "7.70" }) : "") +
            campoF("Forma", "cobros." + k + ".forma", { tipo: "select", opciones: TE.FORMAS_COBRO, valor: x.forma }) +
            campoF("Referencia", "cobros." + k + ".referencia", { valor: x.referencia }) +
            (otra ? '<p class="ayuda hoja-fila__eq">' + (eq === null ? "Escribe el tipo de cambio." : "Equivale a " + TE.dinero(eq, mQ)) + "</p>" : "") +
            (+x.monto > 0 ? '<button type="button" class="mini" data-hoja-accion="comprobante-' + k + '">Comprobante</button>' : "") +
            '<button type="button" class="mini mini--quitar" data-hoja-accion="quitar-cobro-' + k + '" aria-label="Quitar pago ' + (k + 1) + '">Quitar</button></div>';
        }).join("") +
        '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-hoja-accion="agregar-cobro">Agregar pago recibido</button></div>' +
        '<h3 class="hoja__sub">Su factura</h3>' +
        '<div class="rejilla">' +
          campoF("Factura", "factura.estado", { tipo: "select", opciones: TE.ESTADOS_FACTURA_CLIENTE, valor: p.factura.estado }) +
          campoF("NIT", "factura.nit", { valor: p.factura.nit, ph: "CF" }) +
          campoF("Nombre para la factura", "factura.nombre", { valor: p.factura.nombre, ph: p.nombre || "" }) +
          campoF("Serie", "factura.serie", { valor: p.factura.serie }) +
          campoF("Número de DTE", "factura.numero", { valor: p.factura.numero }) +
          campoF("Fecha de emisión", "factura.fecha", { tipo: "date", valor: p.factura.fecha }) +
        "</div>";
    };
    var NUM = /(^precio$|\.monto$|\.tipo_cambio$)/;
    var leer = function (form) {
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name) return;
        var v = el.type === "checkbox" ? el.checked : el.value;
        if (NUM.test(el.name)) v = v === "" ? "" : +v;
        asignarRuta(p, el.name, v);
      });
    };
    var repintarHoja = function (form) {
      var c = form.querySelector(".hoja__cuerpo"), y = c.scrollTop;
      c.innerHTML = cuerpo(); c.scrollTop = y;
    };
    hoja({
      titulo: p.nombre || "Participante",
      cuerpo: cuerpo(),
      ok: opc.enEditor ? "Listo" : "Guardar",
      alAbrir: function (form) {
        form.addEventListener("input", function (e) {
          var mm = (e.target.name || "").match(/^cobros\.(\d+)\.(monto|tipo_cambio)$/);
          if (!mm) return;
          leer(form);
          var fila = e.target.closest(".hoja-fila"), eqEl = fila && fila.querySelector(".hoja-fila__eq");
          if (!eqEl) return;
          var eq = TE.equivalente(p.cobros[+mm[1]], mQ);
          eqEl.textContent = eq === null ? "Escribe el tipo de cambio." : "Equivale a " + TE.dinero(eq, mQ);
        });
        form.addEventListener("change", function (e) {
          if (/\.moneda$|^estado$|^precio$/.test(e.target.name)) {
            leer(form);
            var mm = e.target.name.match(/^cobros\.(\d+)\.moneda$/);
            if (mm && p.cobros[+mm[1]].moneda !== mQ && !p.cobros[+mm[1]].tipo_cambio && tcAj) p.cobros[+mm[1]].tipo_cambio = +tcAj;
            repintarHoja(form);
          }
        });
      },
      alAccion: function (acc, form) {
        leer(form);
        var m;
        if ((m = acc.match(/^plan-(reserva|quincenal|mensual|unico)$/))) {
          var pl = TE.generarPlanMonto(d, +p.precio > 0 ? +p.precio : TE.precioGrupo(d), m[1], +(it.grupo && it.grupo.reserva) || 0);
          if (!pl.length) { TE.panel.toast("No alcanzan las fechas antes del viaje. Prueba otra forma.", "error"); return; }
          p.plan = pl;
        } else if (acc === "agregar-plan") p.plan.push({ fecha: hoy(), concepto: "", monto: "" });
        else if (acc === "agregar-cobro") { var e = TE.estadoParticipante(d, p); p.cobros.push({ fecha: hoy(), monto: e.atrasado || (e.proximo && e.proximo.monto) || e.saldo || "", moneda: mQ, tipo_cambio: "", forma: "transferencia", referencia: "" }); }
        else if ((m = acc.match(/^quitar-plan-(\d+)$/))) p.plan.splice(+m[1], 1);
        else if ((m = acc.match(/^quitar-cobro-(\d+)$/))) p.cobros.splice(+m[1], 1);
        else if ((m = acc.match(/^comprobante-(\d+)$/))) {
          var qc = JSON.parse(JSON.stringify(q)); qc.datos.interno.participantes[i] = JSON.parse(JSON.stringify(p));
          var kk = +m[1], abrirOtra = function () { hojaComprobante(qc, kk, i); };
          TE.panel.toast("Abriendo el comprobante; los cambios de este participante quedan en tu cotización.");
          it.participantes[i] = p; if (opc.alCambiar) opc.alCambiar();
          setTimeout(abrirOtra, 30); return;
        }
        repintarHoja(form);
      },
      alGuardar: async function (v, form) {
        leer(form);
        if (!String(p.nombre || "").trim()) throw new Error("Escribe el nombre.");
        if (p.cobros.some(function (x) { return (x.moneda || mQ) !== mQ && !(+x.tipo_cambio > 0); })) throw new Error("Falta el tipo de cambio de un pago en otra moneda.");
        try { await cargar(); var c = await asegurarCliente(p.nombre, p.telefono, "cliente"); p.cliente_id = c.id; } catch (e) {}
        it.participantes[i] = p;
        if (opc.enEditor) { opc.alCambiar && opc.alCambiar(); return; }
        await guardarCotizacion(q);
        TE.panel.toast("Participante guardado.");
        opc.alCambiar && opc.alCambiar();
      }
    });
  }
  function hojaPagoProveedor(q, i, alListo) {
    var l = TE.estadoProveedores(q).lineas[i], m = (q.datos.precios || {}).moneda;
    hoja({
      titulo: "Pago a " + (l.proveedor || "proveedor"),
      cuerpo: '<p class="hoja__ctx">' + esc(l.concepto) + " · " + esc(q.titulo) + " · falta " + din(l.saldo, m) + "</p>" +
        '<div class="rejilla">' +
        campoF("Fecha", "fecha", { tipo: "date", valor: hoy(), req: true }) +
        campoF("Monto", "monto", { tipo: "number", valor: l.saldo || "", req: true }) +
        camposPagoMoneda(m) +
        campoF("Forma de pago", "forma", { tipo: "select", opciones: TE.FORMAS_COBRO, valor: "transferencia" }) +
        campoF("Referencia", "referencia", { ph: "No. de transferencia" }) +
        campoF("Factura del proveedor", "factura", { tipo: "select", opciones: TE.ESTADOS_FACTURA_PROV, valor: l.factura }) +
        campoF("No. de factura", "factura_no", { valor: l.factura_no }) + "</div>",
      ok: "Registrar pago",
      alAbrir: function (form) { activarPagoMoneda(form, m); },
      alGuardar: async function (v) {
        var pago = pagoDeForm(v, m); pago.costo = i;
        var it = q.datos.interno;
        (it.pagos_prov = it.pagos_prov || []).push(pago);
        it.costos[i].factura = v.factura; it.costos[i].factura_no = v.factura_no;
        await guardarCotizacion(q);
        TE.panel.toast("Pago a proveedor registrado.");
        alListo && alListo();
      }
    });
  }
  function opcionesClientes() {
    return datos.clientes.slice().sort(function (a, b) { return (a.nombre || "").localeCompare(b.nombre || ""); });
  }
  function hojaSeguimiento(s, alListo) {
    var nuevo = !s;
    s = s || { etapa: "nuevo", origen: "whatsapp", moneda: "USD", proximo: TE.sumarDias(hoy(), 1), notas: [] };
    var cli = cliente(s.cliente_id);
    var q = s.cotizacion_id && cotizacion(s.cotizacion_id);
    var notas = (s.notas || []).slice().reverse();
    hoja({
      titulo: nuevo ? "Nuevo prospecto" : s.titulo || "Seguimiento",
      cuerpo:
        '<datalist id="dl-clientes">' + opcionesClientes().map(function (c) { return '<option value="' + esc(c.nombre) + '">'; }).join("") + "</datalist>" +
        '<div class="rejilla">' +
        campoF("Cliente", "cliente", { valor: cli ? cli.nombre : "", req: true, ph: "Nombre", extra: ' list="dl-clientes" autocomplete="off"' }) +
        campoF("Teléfono", "telefono", { tipo: "tel", valor: cli ? cli.telefono : "", ph: "Ej: 5555 0101", ayuda: "Para escribirle por WhatsApp desde el panel." }) +
        campoF("¿Qué busca?", "titulo", { valor: s.titulo, req: true, ph: "Ej: Cancún en familia", ancho: true }) +
        campoF("Destino", "destino", { valor: s.destino, ph: "Ej: Cancún" }) +
        campoF("¿Cuándo?", "cuando", { valor: s.cuando, ph: "Ej: Semana Santa" }) +
        campoF("Viajeros", "viajeros", { tipo: "number", valor: s.viajeros }) +
        campoF("Presupuesto", "presupuesto", { tipo: "number", valor: s.presupuesto }) +
        campoF("Moneda", "moneda", { tipo: "select", opciones: [["USD", "Dólares (USD)"], ["GTQ", "Quetzales (Q)"]], valor: s.moneda }) +
        campoF("¿Por dónde llegó?", "origen", { tipo: "select", opciones: TE.ORIGENES, valor: s.origen }) +
        campoF("Etapa", "etapa", { tipo: "select", opciones: TE.ETAPAS, valor: s.etapa }) +
        campoF("Próximo contacto", "proximo", { tipo: "date", valor: s.proximo }) +
        campoF("¿Qué hacer?", "accion", { valor: s.accion, ph: "Ej: Mandarle la cotización", ancho: true }) +
        '<div class="campo campo--ancho" data-motivo' + (s.etapa === "perdido" ? "" : " hidden") + ">" + '<label for="f-motivo">¿Por qué se perdió?</label><input id="f-motivo" name="motivo" value="' + esc(s.motivo || "") + '" placeholder="Ej: Compró por su cuenta"></div>' +
        campoF("Agregar una nota", "nota", { tipo: "textarea", filas: 2, ph: "Ej: Le interesa un hotel con club de niños", ancho: true }) +
        "</div>" +
        (notas.length ? '<div class="notas"><p class="notas__t">Historial</p>' + notas.map(function (n) { return '<p class="nota-h"><time>' + esc(TE.fecha(n.fecha)) + "</time>" + esc(n.texto) + "</p>"; }).join("") + "</div>" : ""),
      extra: nuevo ? "" :
        (q ? '<a class="boton boton--borde boton--chico" href="#/editar/' + encodeURIComponent(q.id) + '">Abrir cotización</a>'
          : '<a class="boton boton--borde boton--chico" href="#/nueva?seguimiento=' + encodeURIComponent(s.id) + '">Crear cotización</a>') +
        (cli && cli.telefono ? '<a class="boton boton--borde boton--chico" href="' + esc(TE.linkWA(cli.telefono, "Hola " + (cli.nombre || "").split(" ")[0] + ", te escribo de Travel Expert.")) + '" target="_blank" rel="noopener">' + TE.panel.I.wa + "WhatsApp</a>" : "") +
        '<button type="button" class="boton-texto boton-texto--peligro" data-hoja-accion="eliminar">Eliminar</button>',
      alAbrir: function (form) {
        form.etapa.addEventListener("change", function () { form.querySelector("[data-motivo]").hidden = form.etapa.value !== "perdido"; });
        form.cliente.addEventListener("change", function () {
          var c = datos.clientes.filter(function (x) { return (x.nombre || "").toLowerCase() === form.cliente.value.trim().toLowerCase(); })[0];
          if (c && c.telefono && !form.telefono.value) form.telefono.value = c.telefono;
        });
      },
      alAccion: async function (acc) {
        if (acc !== "eliminar") return;
        if (!(await TE.panel.dialogo("¿Eliminar este seguimiento? No se borra la cotización ni el cliente.", { ok: "Eliminar", peligro: true }))) return;
        await TE.db.reg.eliminar("seguimientos", s.id);
        datos.seguimientos = datos.seguimientos.filter(function (x) { return x.id !== s.id; });
        cerrarHoja(); TE.panel.toast("Seguimiento eliminado."); alListo && alListo();
      },
      alGuardar: async function (v) {
        var c = await asegurarCliente(v.cliente, v.telefono, v.origen);
        var antes = s.etapa;
        Object.assign(s, {
          cliente_id: c.id, titulo: v.titulo, destino: v.destino, cuando: v.cuando, viajeros: v.viajeros ? +v.viajeros : "",
          presupuesto: v.presupuesto ? +v.presupuesto : "", moneda: v.moneda, origen: v.origen, etapa: v.etapa,
          proximo: v.etapa === "ganado" || v.etapa === "perdido" ? "" : v.proximo, accion: v.accion, motivo: v.etapa === "perdido" ? v.motivo : ""
        });
        s.notas = s.notas || [];
        if (v.nota) s.notas.push({ fecha: hoy(), texto: v.nota });
        if (!nuevo && antes !== v.etapa) s.notas.push({ fecha: hoy(), texto: "Pasó de " + nombreEtapa(antes) + " a " + nombreEtapa(v.etapa) + "." });
        var g = await TE.db.reg.guardar("seguimientos", s);
        if (nuevo) datos.seguimientos.unshift(g);
        TE.panel.toast(nuevo ? "Prospecto agregado." : "Seguimiento guardado.");
        alListo && alListo();
      }
    });
  }
  async function asegurarCliente(nombre, telefono, origen) {
    var c = datos.clientes.filter(function (x) { return (x.nombre || "").toLowerCase() === (nombre || "").trim().toLowerCase(); })[0];
    if (c) {
      if (telefono && telefono !== c.telefono) { c.telefono = telefono; await TE.db.reg.guardar("clientes", c); }
      return c;
    }
    c = await TE.db.reg.guardar("clientes", { nombre: nombre.trim(), telefono: telefono || "", email: "", origen: origen || "whatsapp", cumple: "", notas: "" });
    datos.clientes.unshift(c);
    return c;
  }
  function hojaCliente(c, alListo) {
    var nuevo = !c; c = c || { origen: "whatsapp" };
    hoja({
      titulo: nuevo ? "Nuevo cliente" : "Editar cliente",
      cuerpo: '<div class="rejilla">' +
        campoF("Nombre", "nombre", { valor: c.nombre, req: true, ancho: true }) +
        campoF("Teléfono", "telefono", { tipo: "tel", valor: c.telefono, ph: "Ej: 5555 0101" }) +
        campoF("Correo", "email", { tipo: "email", valor: c.email }) +
        campoF("¿Por dónde llegó?", "origen", { tipo: "select", opciones: TE.ORIGENES, valor: c.origen }) +
        campoF("Cumpleaños", "cumple", { tipo: "date", valor: c.cumple, ayuda: "Para saludarle y ofrecerle su próximo viaje." }) +
        campoF("NIT para facturar", "nit", { valor: c.nit, ph: "CF" }) +
        campoF("Notas", "notas", { tipo: "textarea", filas: 3, valor: c.notas, ph: "Gustos, alergias, viaja con mascotas, asiento de ventana…", ancho: true }) + "</div>",
      extra: nuevo ? "" : '<button type="button" class="boton-texto boton-texto--peligro" data-hoja-accion="eliminar">Eliminar</button>',
      alAccion: async function (acc) {
        if (acc !== "eliminar") return;
        if (!(await TE.panel.dialogo("¿Eliminar la ficha de " + c.nombre + "? Sus cotizaciones no se borran.", { ok: "Eliminar", peligro: true }))) return;
        await TE.db.reg.eliminar("clientes", c.id);
        datos.clientes = datos.clientes.filter(function (x) { return x.id !== c.id; });
        cerrarHoja(); TE.panel.toast("Ficha eliminada."); location.hash = "#/clientes";
      },
      alGuardar: async function (v) {
        Object.assign(c, v);
        var g = await TE.db.reg.guardar("clientes", c);
        if (nuevo) datos.clientes.unshift(g);
        TE.panel.toast(nuevo ? "Cliente agregado." : "Ficha guardada.");
        alListo && alListo(g);
      }
    });
  }
  function hojaMovimiento(mv, tipo, alListo) {
    var nuevo = !mv;
    mv = mv || { tipo: tipo || "gasto", fecha: hoy(), moneda: "GTQ", metodo: "transferencia" };
    var cats = function (t) { return (t === "ingreso" ? TE.CATEGORIAS_INGRESO : TE.CATEGORIAS_GASTO).map(function (c) { return [c, c]; }); };
    hoja({
      titulo: nuevo ? (mv.tipo === "ingreso" ? "Registrar ingreso" : "Registrar gasto") : "Editar movimiento",
      cuerpo: '<div class="rejilla">' +
        campoF("Tipo", "tipo", { tipo: "select", opciones: [["gasto", "Gasto del negocio"], ["ingreso", "Otro ingreso"]], valor: mv.tipo }) +
        campoF("Fecha", "fecha", { tipo: "date", valor: mv.fecha, req: true }) +
        campoF("Categoría", "categoria", { tipo: "select", opciones: cats(mv.tipo), valor: mv.categoria }) +
        campoF("Descripción", "descripcion", { valor: mv.descripcion, req: true, ph: "Ej: Anuncio en Instagram" }) +
        campoF("Monto", "monto", { tipo: "number", valor: mv.monto, req: true }) +
        campoF("Moneda", "moneda", { tipo: "select", opciones: [["GTQ", "Quetzales (Q)"], ["USD", "Dólares (USD)"]], valor: mv.moneda }) +
        campoF("Forma de pago", "metodo", { tipo: "select", opciones: TE.FORMAS_COBRO, valor: mv.metodo }) +
        campoF(mv.tipo === "ingreso" ? "¿De quién?" : "¿A quién?", "tercero", { valor: mv.tercero, ph: "Ej: Meta, Claro, contador" }) +
        campoF("No. de factura o comprobante", "documento", { valor: mv.documento }) + "</div>",
      extra: nuevo ? "" : '<button type="button" class="boton-texto boton-texto--peligro" data-hoja-accion="eliminar">Eliminar</button>',
      alAbrir: function (form) {
        form.tipo.addEventListener("change", function () {
          form.categoria.innerHTML = cats(form.tipo.value).map(function (c) { return '<option value="' + esc(c[0]) + '">' + esc(c[1]) + "</option>"; }).join("");
        });
      },
      alAccion: async function (acc) {
        if (acc !== "eliminar") return;
        if (!(await TE.panel.dialogo("¿Eliminar este movimiento?", { ok: "Eliminar", peligro: true }))) return;
        await TE.db.reg.eliminar("movimientos", mv.id);
        datos.movimientos = datos.movimientos.filter(function (x) { return x.id !== mv.id; });
        cerrarHoja(); alListo && alListo();
      },
      alGuardar: async function (v) {
        if (!(+v.monto > 0)) throw new Error("Escribe el monto.");
        Object.assign(mv, v, { monto: +v.monto });
        var g = await TE.db.reg.guardar("movimientos", mv);
        if (nuevo) datos.movimientos.unshift(g);
        TE.panel.toast("Movimiento guardado.");
        alListo && alListo();
      }
    });
  }

  /* ---------- Agenda: todo lo que hay que hacer ---------- */
  function agenda(hasta) {
    var lim = TE.sumarDias(hoy(), hasta == null ? 7 : hasta), items = [];
    datos.seguimientos.forEach(function (s) {
      if (!s.proximo || s.etapa === "ganado" || s.etapa === "perdido" || s.proximo > lim) return;
      var c = cliente(s.cliente_id);
      items.push({ fecha: s.proximo, tipo: "seguimiento", titulo: (c ? c.nombre : "Prospecto") + ": " + (s.accion || "dar seguimiento"),
        detalle: s.titulo + " · " + nombreEtapa(s.etapa), tel: c && c.telefono, ref: s });
    });
    aceptadas().forEach(function (q) {
      var it = q.datos.interno || {}, c = clienteDe(q), m = q.datos.precios.moneda;
      TE.estadoCobro(q).pendientes.forEach(function (p) {
        if (p.fecha > lim) return;
        var part = p.participante != null ? it.participantes[p.participante] : null;
        items.push({ fecha: p.fecha, tipo: "cobro", titulo: "Cobrar " + TE.dinero(p.monto, m) + " a " + (part ? part.nombre : c ? c.nombre : q.cliente || "cliente"),
          detalle: q.titulo + (p.concepto ? " · " + p.concepto : ""), tel: part ? part.telefono : c && c.telefono, q: q, monto: p.monto, pi: part ? p.participante : null });
      });
      TE.estadoProveedores(q).lineas.forEach(function (l) {
        if (!l.vence || l.saldo <= 0 || l.vence > lim) return;
        items.push({ fecha: l.vence, tipo: "proveedor", titulo: "Pagar " + TE.dinero(l.saldo, m) + " a " + (l.proveedor || "proveedor"), detalle: l.concepto + " · " + q.titulo, q: q, i: l.i });
      });
      (it.checklist || []).forEach(function (t, i) {
        if (t.hecho || !t.fecha || t.fecha > lim) return;
        items.push({ fecha: t.fecha, tipo: "tarea", titulo: t.texto, detalle: q.titulo + (c ? " · " + c.nombre : q.cliente ? " · " + q.cliente : ""), q: q, i: i, tel: c && c.telefono });
      });
    });
    cotizaciones().forEach(function (q) {
      var ac = q.datos && q.datos.aceptacion;
      if (q.estado !== "aceptada" || !ac || ac.revisada) return;
      items.push({ fecha: String(ac.fecha || hoy()).slice(0, 10), tipo: "aceptacion", titulo: (ac.nombre || "Tu cliente") + " aceptó en línea", detalle: q.titulo + (ac.opcion ? " · opción " + ac.opcion : ""), q: q });
    });
    return items.sort(function (a, b) { return a.fecha.localeCompare(b.fecha) || a.tipo.localeCompare(b.tipo); });
  }
  var TIPOS_AGENDA = { seguimiento: ["Seguimiento", "tablero"], cobro: ["Cobro", "pagos"], proveedor: ["Proveedor", "pagos"], tarea: ["Pendiente", "lista"], aceptacion: ["¡Aceptó!", "lista"] };
  function htmlItem(x, k) {
    var I = TE.panel.I, acc = "";
    if (x.tipo === "tarea") acc += '<button type="button" class="ag-check" data-ag-hecho="' + k + '" aria-label="Marcar como hecho: ' + esc(x.titulo) + '"></button>';
    var botones = "";
    if (x.tipo === "cobro") botones += '<button type="button" class="mini" data-ag-cobrar="' + k + '">Registrar pago</button>';
    if (x.tipo === "proveedor") botones += '<button type="button" class="mini" data-ag-pagar="' + k + '">Registrar pago</button>';
    if (x.tipo === "seguimiento") botones += '<button type="button" class="mini" data-ag-seg="' + k + '">Actualizar</button>';
    if (x.tipo === "aceptacion") botones += '<a class="mini" href="#/editar/' + encodeURIComponent(x.q.id) + '?sec=operacion">Revisar y cargar su check-list</a>';
    if (x.tel) {
      var m = x.q && x.q.datos.precios.moneda;
      var txt = x.tipo === "cobro" ? "Hola, ¿cómo estás? Te escribo de Travel Expert para recordarte tu pago de " + TE.dinero(x.monto, m) + " para tu viaje " + x.q.titulo + ". Cualquier duda, aquí estoy." : "";
      botones += '<a class="icono icono--wa" href="' + esc(TE.linkWA(x.tel, txt)) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + I.wa + "</a>";
    }
    if (x.q) botones += '<a class="icono" href="#/editar/' + encodeURIComponent(x.q.id) + '?sec=operacion" aria-label="Abrir viaje">' + I.abrir + "</a>";
    return '<li class="ag ag--' + x.tipo + '">' + acc +
      '<div class="ag__txt"><span class="ag__tipo">' + TIPOS_AGENDA[x.tipo][0] + "</span><strong>" + esc(x.titulo) + "</strong><small>" + esc(x.detalle) + "</small></div>" +
      '<span class="ag__cuando">' + esc(cuandoTxt(x.fecha)) + "</span>" +
      '<div class="ag__acc">' + botones + "</div></li>";
  }

  /* ---------- Inicio ---------- */
  var agendaActual = [];
  function vistaInicio() {
    var raiz = TE.panel.raiz;
    agendaActual = agenda(7);
    var h = hoy(), grupos = [["Atrasado", function (x) { return x.fecha < h; }], ["Hoy", function (x) { return x.fecha === h; }], ["Próximos 7 días", function (x) { return x.fecha > h; }]];
    var ahora = new Date();
    var saludo = ahora.getHours() < 12 ? "Buenos días" : ahora.getHours() < 19 ? "Buenas tardes" : "Buenas noches";
    var mes = mesDe(h);
    var movs = TE.movimientos(cotizaciones(), datos.movimientos);
    var monedas = monedasDe(cotizaciones().map(function (q) { return q.datos.precios && q.datos.precios.moneda; }).concat(datos.movimientos.map(function (x) { return x.moneda; })));
    var numeros = monedas.map(function (m) {
      var acep = aceptadas().filter(function (q) { return q.datos.precios.moneda === m; });
      var porCobrar = acep.reduce(function (s, q) { return s + TE.estadoCobro(q).saldo; }, 0);
      var porPagar = acep.reduce(function (s, q) { return s + TE.estadoProveedores(q).saldo; }, 0);
      var delMes = movs.filter(function (x) { return x.moneda === m && mesDe(x.fecha) === mes; });
      var ing = delMes.filter(function (x) { return x.tipo === "ingreso"; }).reduce(function (s, x) { return s + x.monto; }, 0);
      var gas = delMes.filter(function (x) { return x.tipo === "gasto"; }).reduce(function (s, x) { return s + x.monto; }, 0);
      return '<div class="kpis__moneda"><p class="kpis__m">' + (m === "GTQ" ? "Quetzales" : "Dólares") + "</p>" +
        '<div class="kpi"><span>Entró este mes</span><b>' + din(ing, m) + "</b></div>" +
        '<div class="kpi"><span>Salió este mes</span><b>' + din(gas, m) + "</b></div>" +
        '<div class="kpi kpi--fuerte"><span>Resultado del mes</span><b class="' + (ing - gas < 0 ? "neg" : "") + '">' + din(ing - gas, m) + "</b></div>" +
        '<div class="kpi"><span>Te deben tus clientes</span><b>' + din(porCobrar, m) + "</b></div>" +
        '<div class="kpi"><span>Debes a proveedores</span><b>' + din(porPagar, m) + "</b></div></div>";
    }).join("");
    var abiertos = TE.ETAPAS.filter(function (e) { return e[0] !== "ganado" && e[0] !== "perdido"; });
    var ganados = datos.seguimientos.filter(function (s) { return s.etapa === "ganado"; }).length;
    var perdidos = datos.seguimientos.filter(function (s) { return s.etapa === "perdido"; }).length;
    var maxEt = Math.max(1, Math.max.apply(null, abiertos.map(function (e) { return datos.seguimientos.filter(function (s) { return s.etapa === e[0]; }).length; })));
    var salidas = aceptadas().filter(function (q) { var n = dias(q.datos.salida); return n !== null && n >= 0 && n <= 60; })
      .sort(function (a, b) { return a.datos.salida.localeCompare(b.datos.salida); });

    raiz.innerHTML = TE.panel.marco(
      '<main class="tab tab--inicio">' +
        '<div class="tab__cab"><div><p class="tab__saludo">' + saludo + "</p><h1>" + esc(fechaTitulo(h)) + "</h1></div>" +
          '<div class="tab__botones"><button type="button" class="boton boton--borde" data-c-ics title="Descarga tus pendientes de los próximos 60 días para tu calendario">' + TE.panel.I.calendario + "A mi calendario</button>" +
          '<button type="button" class="boton boton--borde" data-c-prospecto>' + TE.panel.I.mas + "Nuevo prospecto</button>" +
          '<a class="boton boton--principal tab__nueva" href="#/nueva">' + TE.panel.I.mas + "Nueva cotización</a></div></div>" +
        '<div class="inicio">' +
          '<section class="panel-caja agenda" aria-labelledby="t-agenda"><h2 id="t-agenda">Para hacer</h2>' +
            (agendaActual.length ? grupos.map(function (g) {
              var its = agendaActual.map(function (x, k) { return [x, k]; }).filter(function (p) { return g[1](p[0]); });
              return its.length ? '<h3 class="agenda__g' + (g[0] === "Atrasado" ? " agenda__g--mal" : "") + '">' + g[0] + " <span>" + its.length + "</span></h3><ul>" + its.map(function (p) { return htmlItem(p[0], p[1]); }).join("") + "</ul>" : "";
            }).join("") : '<p class="vacio-mini">Nada pendiente esta semana. Buen momento para escribirle a un cliente antiguo.</p>') +
          "</section>" +
          '<div class="inicio__lado">' +
            '<section class="panel-caja" aria-labelledby="t-num"><h2 id="t-num">Tus números de ' + esc(nombreMes(mes)) + '</h2><div class="kpis">' + numeros + "</div>" +
              '<a class="enlace-flecha" href="#/contabilidad">Ver contabilidad</a></section>' +
            '<section class="panel-caja" aria-labelledby="t-emb"><h2 id="t-emb">Tus prospectos</h2>' +
              '<div class="embudo">' + abiertos.map(function (e) {
                var n = datos.seguimientos.filter(function (s) { return s.etapa === e[0]; }).length;
                return '<a class="embudo__fila" href="#/seguimiento"><span>' + esc(e[1]) + '</span><i style="width:' + Math.max(4, n / maxEt * 100) + '%"></i><b>' + n + "</b></a>";
              }).join("") + "</div>" +
              '<p class="embudo__pie">Ganados <b>' + ganados + "</b> · Perdidos <b>" + perdidos + "</b>" + (ganados + perdidos ? " · Cierras <b>" + Math.round(ganados / (ganados + perdidos) * 100) + " %</b>" : "") + "</p></section>" +
            '<section class="panel-caja" aria-labelledby="t-sal"><h2 id="t-sal">Próximas salidas</h2>' +
              (salidas.length ? '<ul class="salidas">' + salidas.map(function (q) {
                var it = q.datos.interno || {}, ck = it.checklist || [], hechos = ck.filter(function (c) { return c.hecho; }).length, ec = TE.estadoCobro(q);
                return '<li><a href="#/editar/' + encodeURIComponent(q.id) + '?sec=operacion"><span class="salidas__f"><b>' + esc(TE.fecha(q.datos.salida).split(" ")[0]) + "</b>" + esc(TE.fecha(q.datos.salida).split(" ")[1] || "") + "</span>" +
                  '<span class="salidas__t"><strong>' + esc(q.titulo) + "</strong><small>" + esc(ec.grupo ? "Grupo · " + ec.inscritos + (ec.cupos ? " de " + ec.cupos : "") + " inscritos" : q.cliente || "") + (ck.length ? " · pendientes " + hechos + "/" + ck.length : "") + "</small></span>" +
                  '<span class="chip-cobro chip-cobro--' + ec.estado + '">' + (ec.estado === "pagado" ? "Pagado" : "Falta " + din(ec.saldo, ec.moneda)) + "</span></a></li>";
              }).join("") + "</ul>" : '<p class="vacio-mini">No hay viajes confirmados en los próximos 60 días.</p>') +
            "</section>" +
          "</div>" +
        "</div>" +
      "</main>", "inicio");
  }

  /* ---------- Seguimiento: tablero por etapas ---------- */
  function vistaSeguimiento(abrirId) {
    var raiz = TE.panel.raiz, b = buscaSeg.toLowerCase();
    var lista = datos.seguimientos.filter(function (s) {
      var c = cliente(s.cliente_id);
      return !b || [s.titulo, s.destino, c && c.nombre].join(" ").toLowerCase().indexOf(b) >= 0;
    });
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab tab--ancho tab--seg">' +
        '<div class="tab__cab"><div><h1>Seguimiento</h1><p class="tab__sub">Arrastra cada tarjeta a su etapa. Toca una para ver su historial, escribirle o crear la cotización.</p></div>' +
          '<button type="button" class="boton boton--principal" data-c-prospecto>' + TE.panel.I.mas + "Nuevo prospecto</button></div>" +
        '<div class="tab__barra"><label class="buscar">' + TE.panel.I.buscar + '<input type="search" id="buscar-seg" placeholder="Buscar cliente, viaje o destino" value="' + esc(buscaSeg) + '" aria-label="Buscar"></label></div>' +
        '<div class="kanban">' + TE.ETAPAS.map(function (e) {
          var its = lista.filter(function (s) { return s.etapa === e[0]; })
            .sort(function (a, c) { return (a.proximo || "9999").localeCompare(c.proximo || "9999"); });
          var sumas = {};
          its.forEach(function (s) { if (+s.presupuesto) sumas[s.moneda || "USD"] = (sumas[s.moneda || "USD"] || 0) + +s.presupuesto; });
          return '<section class="kanban__col kanban__col--' + e[0] + '" data-etapa="' + e[0] + '" aria-label="' + esc(e[1]) + '">' +
            '<header><h2>' + esc(e[1]) + "</h2><span>" + its.length + "</span>" +
              (Object.keys(sumas).length ? "<small>" + Object.keys(sumas).map(function (m) { return din(sumas[m], m); }).join(" · ") + "</small>" : "") + "</header>" +
            '<div class="kanban__lista">' + its.map(function (s) {
              var c = cliente(s.cliente_id), n = dias(s.proximo), q = s.cotizacion_id && cotizacion(s.cotizacion_id);
              return '<article class="tarjeta-seg" draggable="true" data-seg="' + esc(s.id) + '" tabindex="0" role="button" aria-label="' + esc((c ? c.nombre + ": " : "") + s.titulo) + '">' +
                '<p class="tarjeta-seg__cli">' + esc(c ? c.nombre : "Sin cliente") + "</p>" +
                "<strong>" + esc(s.titulo || "Sin título") + "</strong>" +
                '<p class="tarjeta-seg__dat">' + esc([s.destino, s.cuando, s.viajeros ? s.viajeros + (s.viajeros == 1 ? " viajero" : " viajeros") : ""].filter(Boolean).join(" · ")) + "</p>" +
                '<div class="tarjeta-seg__pie">' +
                  (+s.presupuesto ? "<b>" + din(s.presupuesto, s.moneda) + "</b>" : "") +
                  (q ? '<span class="mini-chip">Cotización ' + esc((TE.ESTADOS[q.estado] || q.estado).toLowerCase()) + "</span>" : "") +
                  (s.proximo ? '<span class="cuando' + (n < 0 ? " cuando--mal" : n === 0 ? " cuando--hoy" : "") + '">' + esc(cuandoTxt(s.proximo)) + "</span>" : "") +
                  (s.etapa === "perdido" && s.motivo ? '<span class="tarjeta-seg__motivo">' + esc(s.motivo) + "</span>" : "") +
                "</div></article>";
            }).join("") + (its.length ? "" : '<p class="kanban__vacio">Suelta aquí</p>') + "</div></section>";
        }).join("") + "</div>" +
      "</main>", "seguimiento");

    var inp = raiz.querySelector("#buscar-seg");
    inp.addEventListener("input", function () { var p = inp.selectionStart; buscaSeg = inp.value; vistaSeguimiento(); var n = TE.panel.raiz.querySelector("#buscar-seg"); n.focus(); n.setSelectionRange(p, p); });
    // Arrastrar y soltar
    raiz.querySelectorAll(".tarjeta-seg").forEach(function (t) {
      t.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", t.getAttribute("data-seg")); t.classList.add("arrastrando"); });
      t.addEventListener("dragend", function () { t.classList.remove("arrastrando"); });
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t.click(); } });
    });
    raiz.querySelectorAll(".kanban__col").forEach(function (col) {
      col.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("encima"); });
      col.addEventListener("dragleave", function () { col.classList.remove("encima"); });
      col.addEventListener("drop", async function (e) {
        e.preventDefault(); col.classList.remove("encima");
        var id = e.dataTransfer.getData("text/plain"), et = col.getAttribute("data-etapa");
        var s = datos.seguimientos.filter(function (x) { return x.id === id; })[0];
        if (!s || s.etapa === et) return;
        var antes = s.etapa;
        if (et === "perdido") {
          var mot = await TE.panel.dialogo("¿Por qué se perdió? (opcional)", { pedir: "Ej: Compró por su cuenta", ok: "Mover a Perdido" });
          if (mot === false) return;
          s.motivo = typeof mot === "string" ? mot : "";
        }
        s.etapa = et;
        if (et === "ganado" || et === "perdido") s.proximo = "";
        (s.notas = s.notas || []).push({ fecha: hoy(), texto: "Pasó de " + nombreEtapa(antes) + " a " + nombreEtapa(et) + "." });
        await TE.db.reg.guardar("seguimientos", s);
        TE.panel.toast("Movido a " + nombreEtapa(et) + ".");
        vistaSeguimiento();
      });
    });
    if (abrirId) {
      var s = datos.seguimientos.filter(function (x) { return x.id === abrirId; })[0];
      if (s) hojaSeguimiento(s, function () { history.replaceState(null, "", "#/seguimiento"); vistaSeguimiento(); });
    }
  }

  /* ---------- Clientes ---------- */
  function partDe(q, c) { return ((q.datos.interno || {}).participantes || []).map(function (p, i) { return { p: p, i: i }; }).filter(function (x) { return x.p.cliente_id === c.id; })[0]; }
  function resumenCliente(c) {
    var qs = cotizaciones().filter(function (q) { return q.datos.interno && (q.datos.interno.cliente_id === c.id || partDe(q, c)); });
    var acep = qs.filter(function (q) { return q.estado === "aceptada"; });
    var porM = {};
    acep.forEach(function (q) {
      var pp = q.datos.interno.cliente_id === c.id ? null : partDe(q, c);
      var ec = pp ? TE.estadoParticipante(q.datos, pp.p) : TE.estadoCobro(q), m = ec.moneda;
      porM[m] = porM[m] || { total: 0, cobrado: 0, saldo: 0 };
      porM[m].total += ec.total; porM[m].cobrado += ec.cobrado; porM[m].saldo += ec.saldo;
    });
    return { cotizaciones: qs, aceptadas: acep, porMoneda: porM, seguimientos: datos.seguimientos.filter(function (s) { return s.cliente_id === c.id; }) };
  }
  function vistaClientes() {
    var raiz = TE.panel.raiz, b = buscaCli.toLowerCase();
    var lista = opcionesClientes().filter(function (c) { return !b || [c.nombre, c.telefono, c.email].join(" ").toLowerCase().indexOf(b) >= 0; });
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab">' +
        '<div class="tab__cab"><div><h1>Clientes</h1><p class="tab__sub">Cada ficha junta sus viajes, pagos y notas, para atenderle mejor y volver a venderle.</p></div>' +
          '<button type="button" class="boton boton--principal" data-c-cliente>' + TE.panel.I.mas + "Nuevo cliente</button></div>" +
        '<div class="tab__barra"><label class="buscar">' + TE.panel.I.buscar + '<input type="search" id="buscar-cli" placeholder="Buscar por nombre, teléfono o correo" value="' + esc(buscaCli) + '" aria-label="Buscar"></label></div>' +
        (lista.length ? '<ul class="clientes">' + lista.map(function (c) {
          var r = resumenCliente(c);
          var abierto = r.seguimientos.filter(function (s) { return s.etapa !== "ganado" && s.etapa !== "perdido"; })[0];
          return '<li class="cli"><a class="cli__link" href="#/clientes/' + encodeURIComponent(c.id) + '">' +
            '<span class="cli__ini" aria-hidden="true">' + esc((c.nombre || "?").trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join("").toUpperCase()) + "</span>" +
            '<span class="cli__txt"><strong>' + esc(c.nombre) + "</strong><small>" + esc([c.telefono, nombreOrigen(c.origen)].filter(Boolean).join(" · ")) + "</small></span>" +
            '<span class="cli__dat"><b>' + r.aceptadas.length + "</b> " + (r.aceptadas.length === 1 ? "viaje" : "viajes") + "</span>" +
            '<span class="cli__dat">' + (Object.keys(r.porMoneda).map(function (m) { return din(r.porMoneda[m].total, m); }).join(" · ") || "—") + "</span>" +
            (abierto ? '<span class="mini-chip">' + esc(nombreEtapa(abierto.etapa)) + "</span>" : "<span></span>") + "</a>" +
            (c.telefono ? '<a class="icono icono--wa" href="' + esc(TE.linkWA(c.telefono)) + '" target="_blank" rel="noopener" aria-label="WhatsApp a ' + esc(c.nombre) + '">' + TE.panel.I.wa + "</a>" : "") + "</li>";
        }).join("") + "</ul>" : '<div class="vacio"><p>' + (datos.clientes.length ? "Ningún cliente coincide con la búsqueda." : "Aún no tienes clientes. Se crean solos cuando agregas un prospecto, o agrégalos aquí.") + "</p></div>") +
      "</main>", "clientes");
    var inp = raiz.querySelector("#buscar-cli");
    inp.addEventListener("input", function () { var p = inp.selectionStart; buscaCli = inp.value; vistaClientes(); var n = TE.panel.raiz.querySelector("#buscar-cli"); n.focus(); n.setSelectionRange(p, p); });
  }
  function vistaFicha(id) {
    var c = cliente(id), raiz = TE.panel.raiz, I = TE.panel.I;
    if (!c) { TE.panel.toast("No se encontró ese cliente.", "error"); location.hash = "#/clientes"; return; }
    var r = resumenCliente(c);
    var cobros = [];
    r.cotizaciones.forEach(function (q) {
      var pp = q.datos.interno.cliente_id === c.id ? null : partDe(q, c);
      ((pp ? pp.p.cobros : (q.datos.interno || {}).cobros) || []).forEach(function (x) { cobros.push({ q: q, c: x }); });
    });
    cobros.sort(function (a, b) { return (b.c.fecha || "").localeCompare(a.c.fecha || ""); });
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab">' +
        '<a class="volver" href="#/clientes">' + I.atras + "Clientes</a>" +
        '<div class="ficha__cab"><span class="cli__ini cli__ini--g" aria-hidden="true">' + esc((c.nombre || "?").trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join("").toUpperCase()) + "</span>" +
          '<div><h1>' + esc(c.nombre) + "</h1><p class=\"tab__sub\">" + esc([c.telefono, c.email, nombreOrigen(c.origen) && "Llegó por " + nombreOrigen(c.origen), c.cumple && "Cumple el " + TE.fecha(c.cumple), c.nit && "NIT " + c.nit].filter(Boolean).join(" · ")) + "</p></div>" +
          '<div class="tab__botones">' + (c.telefono ? '<a class="boton boton--borde" href="' + esc(TE.linkWA(c.telefono)) + '" target="_blank" rel="noopener">' + I.wa + "WhatsApp</a>" : "") +
            '<button type="button" class="boton boton--borde" data-c-editar-cliente="' + esc(c.id) + '">Editar</button>' +
            '<button type="button" class="boton boton--principal" data-c-prospecto-de="' + esc(c.id) + '">' + I.mas + "Nuevo viaje</button></div></div>" +
        '<div class="ficha__nums">' +
          '<div class="kpi"><span>Viajes confirmados</span><b>' + r.aceptadas.length + "</b></div>" +
          Object.keys(r.porMoneda).map(function (m) {
            var x = r.porMoneda[m];
            return '<div class="kpi"><span>Ha comprado (' + m + ")</span><b>" + din(x.total, m) + '</b></div><div class="kpi"><span>Le falta pagar (' + m + ")</span><b>" + din(x.saldo, m) + "</b></div>";
          }).join("") + "</div>" +
        (c.notas ? '<section class="panel-caja"><h2>Notas</h2><p class="ficha__notas">' + esc(c.notas) + "</p></section>" : "") +
        '<section class="panel-caja"><h2>Viajes y cotizaciones</h2>' +
          (r.cotizaciones.length ? '<ul class="filas">' + r.cotizaciones.map(function (q) {
            var ec = TE.estadoCobro(q);
            return '<li><a href="#/editar/' + encodeURIComponent(q.id) + '"><span><strong>' + esc(q.titulo) + "</strong><small>" + esc([q.datos.destino, q.datos.salida && TE.fecha(q.datos.salida) + " " + q.datos.salida.slice(0, 4)].filter(Boolean).join(" · ")) + "</small></span>" +
              '<span class="estado estado--' + esc(q.estado) + '">' + esc(TE.ESTADOS[q.estado]) + "</span>" +
              "<b>" + din(ec.total, ec.moneda) + "</b>" + (q.estado === "aceptada" ? '<span class="chip-cobro chip-cobro--' + ec.estado + '">' + esc(TE.ESTADOS_COBRO[ec.estado]) + "</span>" : "<span></span>") + "</a></li>";
          }).join("") + "</ul>" : '<p class="vacio-mini">Aún no tiene cotizaciones ligadas. En cada cotización, en Pagos y pendientes, elige su ficha.</p>') + "</section>" +
        '<section class="panel-caja"><h2>Seguimientos</h2>' +
          (r.seguimientos.length ? '<ul class="filas">' + r.seguimientos.map(function (s) {
            return '<li><a href="#/seguimiento/' + encodeURIComponent(s.id) + '"><span><strong>' + esc(s.titulo) + "</strong><small>" + esc((s.notas || []).length ? s.notas[s.notas.length - 1].texto : s.accion || "") + "</small></span>" +
              '<span class="mini-chip">' + esc(nombreEtapa(s.etapa)) + "</span>" + (s.proximo ? "<b>" + esc(cuandoTxt(s.proximo)) + "</b>" : "<span></span>") + "<span></span></a></li>";
          }).join("") + "</ul>" : '<p class="vacio-mini">Sin seguimientos.</p>') + "</section>" +
        '<section class="panel-caja"><h2>Pagos recibidos</h2>' +
          (cobros.length ? '<ul class="filas">' + cobros.map(function (x) {
            return "<li><div><span><strong>" + din(x.c.monto, x.c.moneda || x.q.datos.precios.moneda) + "</strong><small>" + esc(x.q.titulo + " · " + nombreForma(x.c.forma) + (x.c.referencia ? " · " + x.c.referencia : "")) + "</small></span><span></span><b>" + esc(TE.fecha(x.c.fecha) + " " + (x.c.fecha || "").slice(0, 4)) + "</b><span></span></div></li>";
          }).join("") + "</ul>" : '<p class="vacio-mini">Sin pagos registrados.</p>') + "</section>" +
      "</main>", "clientes");
  }

  /* ---------- Pagos ---------- */
  function vistaPagos() {
    var raiz = TE.panel.raiz, I = TE.panel.I;
    var acep = aceptadas();
    var cobrar = acep.map(function (q) { return { q: q, ec: TE.estadoCobro(q), c: clienteDe(q) }; }).filter(function (x) { return x.ec.saldo > 0.005; })
      .sort(function (a, b) { return (b.ec.atrasado > 0) - (a.ec.atrasado > 0) || ((a.ec.proximo || {}).fecha || "9").localeCompare((b.ec.proximo || {}).fecha || "9"); });
    var pagar = [];
    acep.forEach(function (q) { TE.estadoProveedores(q).lineas.forEach(function (l) { if (l.saldo > 0.005) pagar.push({ q: q, l: l, m: q.datos.precios.moneda }); }); });
    pagar.sort(function (a, b) { return (a.l.vence || "9").localeCompare(b.l.vence || "9"); });
    function total(arr, f) { var r = {}; arr.forEach(function (x) { var m = x.m || x.ec.moneda; r[m] = (r[m] || 0) + f(x); }); return Object.keys(r).map(function (m) { return din(r[m], m); }).join(" · ") || din(0); }
    var cuerpo;
    if (tabPagos === "cobrar") {
      cuerpo = '<p class="tab__total">Te deben en total: <b>' + total(cobrar, function (x) { return x.ec.saldo; }) + "</b>" +
        (cobrar.some(function (x) { return x.ec.atrasado; }) ? ' · Atrasado: <b class="neg">' + total(cobrar.filter(function (x) { return x.ec.atrasado; }), function (x) { return x.ec.atrasado; }) + "</b>" : "") + "</p>" +
        (cobrar.length ? '<ul class="pagos">' + cobrar.map(function (x, k) {
          var ec = x.ec, m = ec.moneda, pct = ec.total ? Math.min(100, ec.cobrado / ec.total * 100) : 0;
          if (ec.grupo) return htmlPagoGrupo(x);
          var txt = "Hola" + (x.c ? " " + x.c.nombre.split(" ")[0] : "") + ", ¿cómo estás? Te escribo de Travel Expert para recordarte " +
            (ec.atrasado ? "tu pago pendiente de " + TE.dinero(ec.atrasado, m) : ec.proximo ? "tu próximo pago de " + TE.dinero(ec.proximo.monto, m) + " del " + TE.fecha(ec.proximo.fecha) : "el saldo de " + TE.dinero(ec.saldo, m)) +
            " para tu viaje " + x.q.titulo + ". Cualquier duda, aquí estoy.";
          return '<li class="pago pago--' + ec.estado + '">' +
            '<div class="pago__quien"><strong>' + esc(x.q.titulo) + "</strong><small>" + esc((x.c ? x.c.nombre : x.q.cliente) || "") + (x.q.datos.salida ? " · sale " + esc(TE.fecha(x.q.datos.salida)) : "") + "</small></div>" +
            '<div class="pago__barra"><div class="op-barra"><i style="width:' + pct + '%"></i></div><small>Pagó ' + din(ec.cobrado, m) + " de " + din(ec.total, m) + "</small></div>" +
            '<div class="pago__falta"><span>Falta</span><b>' + din(ec.saldo, m) + "</b>" +
              '<small class="chip-cobro chip-cobro--' + ec.estado + '">' + (ec.atrasado ? "Atrasado " + din(ec.atrasado, m) : ec.proximo ? "Próximo " + esc(cuandoTxt(ec.proximo.fecha).toLowerCase()) : esc(TE.ESTADOS_COBRO[ec.estado])) + "</small></div>" +
            '<div class="pago__acc"><button type="button" class="mini" data-p-cobrar="' + esc(x.q.id) + '">Registrar pago</button>' +
              (x.c && x.c.telefono ? '<a class="icono icono--wa" href="' + esc(TE.linkWA(x.c.telefono, txt)) + '" target="_blank" rel="noopener" aria-label="Recordarle por WhatsApp">' + I.wa + "</a>" : "") +
              '<a class="icono" href="#/editar/' + encodeURIComponent(x.q.id) + '?sec=operacion" aria-label="Abrir viaje">' + I.abrir + "</a></div></li>";
        }).join("") + "</ul>" : '<div class="vacio"><p>Nadie te debe. Los viajes aparecen aquí cuando su cotización está Aceptada y tiene saldo.</p></div>');
    } else {
      cuerpo = '<p class="tab__total">Debes en total: <b>' + total(pagar, function (x) { return x.l.saldo; }) + "</b></p>" +
        (pagar.length ? '<ul class="pagos">' + pagar.map(function (x) {
          var l = x.l, n = dias(l.vence);
          return '<li class="pago' + (l.vencida ? " pago--atrasado" : "") + '">' +
            '<div class="pago__quien"><strong>' + esc(l.proveedor || "Sin proveedor") + "</strong><small>" + esc(l.concepto + " · " + x.q.titulo) + "</small></div>" +
            '<div class="pago__barra"><small>Pagado ' + din(l.pagado, x.m) + " de " + din(l.costo, x.m) + "</small>" +
              '<small class="fx fx--' + esc(l.factura) + '">' + esc((TE.ESTADOS_FACTURA_PROV.filter(function (e) { return e[0] === l.factura; })[0] || ["", ""])[1]) + (l.factura === "sin" ? "" : " factura") + "</small></div>" +
            '<div class="pago__falta"><span>Falta</span><b>' + din(l.saldo, x.m) + "</b>" +
              (l.vence ? '<small class="cuando' + (n < 0 ? " cuando--mal" : n <= 3 ? " cuando--hoy" : "") + '">Vence ' + esc(cuandoTxt(l.vence).toLowerCase()) + "</small>" : '<small class="cuando">Sin fecha límite</small>') + "</div>" +
            '<div class="pago__acc"><button type="button" class="mini" data-p-pagar="' + esc(x.q.id) + '" data-i="' + l.i + '">Registrar pago</button>' +
              '<a class="icono" href="#/editar/' + encodeURIComponent(x.q.id) + '?sec=operacion" aria-label="Abrir viaje">' + I.abrir + "</a></div></li>";
        }).join("") + "</ul>" : '<div class="vacio"><p>No le debes nada a tus proveedores. Aquí salen los costos de viajes aceptados que aún no pagas.</p></div>');
    }
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab">' +
        '<div class="tab__cab"><div><h1>Pagos</h1><p class="tab__sub">Lo que te deben tus clientes y lo que debes a tus proveedores, de los viajes ya confirmados.</p></div></div>' +
        '<div class="pestanas" role="tablist">' +
          '<button type="button" role="tab" aria-selected="' + (tabPagos === "cobrar") + '" class="' + (tabPagos === "cobrar" ? "activa" : "") + '" data-p-tab="cobrar">Por cobrar <span>' + cobrar.length + "</span></button>" +
          '<button type="button" role="tab" aria-selected="' + (tabPagos === "pagar") + '" class="' + (tabPagos === "pagar" ? "activa" : "") + '" data-p-tab="pagar">Por pagar a proveedores <span>' + pagar.length + "</span></button>" +
        "</div>" + cuerpo +
      "</main>", "pagos");
  }

  function htmlPagoGrupo(x) {
    var ec = x.ec, m = ec.moneda, I = TE.panel.I, q = x.q;
    var deben = ec.participantes.filter(function (e) { return !e.cancelado && e.saldo > 0.005; })
      .sort(function (a, b) { return (b.atrasado > 0) - (a.atrasado > 0) || ((a.proximo || {}).fecha || "9").localeCompare((b.proximo || {}).fecha || "9"); });
    return '<li class="pago pago--grupo pago--' + ec.estado + '">' +
      '<div class="pago__quien"><strong>' + esc(q.titulo) + ' <span class="mini-chip">Grupo</span></strong><small>' + ec.inscritos + (ec.cupos ? " de " + ec.cupos : "") + " inscritos" + (q.datos.salida ? " · sale " + esc(TE.fecha(q.datos.salida)) : "") + "</small></div>" +
      '<div class="pago__barra"><div class="op-barra"><i style="width:' + (ec.total ? Math.min(100, ec.cobrado / ec.total * 100) : 0) + '%"></i></div><small>Cobrado ' + din(ec.cobrado, m) + " de " + din(ec.total, m) + "</small></div>" +
      '<div class="pago__falta"><span>Falta</span><b>' + din(ec.saldo, m) + "</b>" + (ec.atrasados ? '<small class="chip-cobro chip-cobro--atrasado">' + ec.atrasados + (ec.atrasados === 1 ? " atrasado" : " atrasados") + "</small>" : "") + "</div>" +
      '<div class="pago__acc"><a class="icono" href="#/editar/' + encodeURIComponent(q.id) + '?sec=operacion" aria-label="Abrir viaje">' + I.abrir + "</a></div>" +
      '<ul class="pago__part">' + deben.map(function (e) {
        var txt = "Hola " + (e.nombre || "").split(" ")[0] + ", ¿cómo estás? Te escribo de Travel Expert para recordarte " +
          (e.atrasado ? "tu pago pendiente de " + TE.dinero(e.atrasado, m) : e.proximo ? "tu próximo pago de " + TE.dinero(e.proximo.monto, m) + " del " + TE.fecha(e.proximo.fecha) : "el saldo de " + TE.dinero(e.saldo, m)) +
          " para el viaje " + q.titulo + ". Cualquier duda, aquí estoy.";
        return "<li><button type=\"button\" class=\"pago__nombre\" data-p-part=\"" + esc(q.id) + "\" data-i=\"" + e.i + "\">" + esc(e.nombre) + "</button>" +
          '<small>Pagó ' + din(e.cobrado, m) + " de " + din(e.total, m) + "</small>" +
          '<span class="chip-cobro chip-cobro--' + e.estado + '">' + (e.atrasado ? "Atrasado " + din(e.atrasado, m) : e.proximo ? "Próximo " + esc(cuandoTxt(e.proximo.fecha).toLowerCase()) : esc(TE.ESTADOS_COBRO[e.estado])) + "</span>" +
          '<span class="pago__acc"><button type="button" class="mini" data-p-cobrar="' + esc(q.id) + '" data-i="' + e.i + '">Registrar pago</button>' +
          (e.p.telefono ? '<a class="icono icono--wa" href="' + esc(TE.linkWA(e.p.telefono, txt)) + '" target="_blank" rel="noopener" aria-label="Recordarle a ' + esc(e.nombre) + '">' + I.wa + "</a>" : "") + "</span></li>";
      }).join("") + "</ul></li>";
  }

  /* ---------- Contabilidad ---------- */
  function csv(nombre, filas) {
    var txt = "﻿" + filas.map(function (f) {
      return f.map(function (c) { var s = c == null ? "" : String(c); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",");
    }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
    a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    TE.panel.toast("Descargando " + nombre);
  }
  function ventasDelMes(mes) {
    var lista = [];
    aceptadas().forEach(function (q) {
      var it = q.datos.interno || {}, m = q.datos.precios.moneda;
      if (TE.esGrupo(q.datos)) {
        (it.participantes || []).forEach(function (p, i) {
          if (p.estado === "cancelado") return;
          lista.push({ q: q, f: p.factura || { estado: "por_emitir" }, c: { nombre: p.nombre }, total: TE.estadoParticipante(q.datos, p).total, m: m, pi: i });
        });
      } else lista.push({ q: q, f: it.factura || {}, c: clienteDe(q), total: TE.estadoCobro(q).total, m: m });
    });
    return lista.filter(function (x) { return x.f.estado === "por_emitir" || mesDe(x.f.fecha) === mes; });
  }
  function vistaContabilidad() {
    var raiz = TE.panel.raiz, I = TE.panel.I, mes = mesSel || (mesSel = mesDe(hoy()));
    var todos = TE.movimientos(cotizaciones(), datos.movimientos);
    var movs = todos.filter(function (x) { return mesDe(x.fecha) === mes; });
    var monedas = monedasDe(movs.map(function (x) { return x.moneda; }));
    var resumen = monedas.map(function (m) {
      var e = movs.filter(function (x) { return x.moneda === m; });
      var ing = e.filter(function (x) { return x.tipo === "ingreso"; }).reduce(function (s, x) { return s + x.monto; }, 0);
      var prov = e.filter(function (x) { return x.origen === "proveedor"; }).reduce(function (s, x) { return s + x.monto; }, 0);
      var gas = e.filter(function (x) { return x.tipo === "gasto" && x.origen !== "proveedor"; }).reduce(function (s, x) { return s + x.monto; }, 0);
      return '<div class="kpis__moneda"><p class="kpis__m">' + (m === "GTQ" ? "Quetzales" : "Dólares") + "</p>" +
        '<div class="kpi"><span>Ingresos</span><b>' + din(ing, m) + "</b></div>" +
        '<div class="kpi"><span>Pagos a proveedores</span><b>' + din(prov, m) + "</b></div>" +
        '<div class="kpi"><span>Gastos del negocio</span><b>' + din(gas, m) + "</b></div>" +
        '<div class="kpi kpi--fuerte"><span>Resultado</span><b class="' + (ing - prov - gas < 0 ? "neg" : "") + '">' + din(ing - prov - gas, m) + "</b></div></div>";
    }).join("");
    // Ganancia de los viajes que salen este mes (con la calculadora)
    var viajes = aceptadas().filter(function (q) { return mesDe(q.datos.salida) === mes && TE.esCalculadora(q.datos); });
    var ganV = {};
    viajes.forEach(function (q) { var m = q.datos.precios.moneda; ganV[m] = (ganV[m] || 0) + TE.gananciaReal(q); });

    var cuerpo;
    if (tabConta === "movimientos") {
      var vis = movs.filter(function (x) { return filtroMov === "todos" || x.tipo === filtroMov; });
      cuerpo = '<div class="tab__barra">' +
          '<div class="chips">' + [["todos", "Todos"], ["ingreso", "Ingresos"], ["gasto", "Gastos"]].map(function (c) {
            return '<button type="button" class="chip' + (filtroMov === c[0] ? " activa" : "") + '" data-k-filtro="' + c[0] + '">' + c[1] + "</button>";
          }).join("") + "</div>" +
          '<span class="hoja__esp"></span>' +
          '<button type="button" class="boton boton--borde boton--chico" data-k-nuevo="ingreso">' + I.mas + "Ingreso</button>" +
          '<button type="button" class="boton boton--principal boton--chico" data-k-nuevo="gasto">' + I.mas + "Gasto</button>" +
        "</div>" +
        (vis.length ? '<div class="libro" role="table" aria-label="Movimientos de ' + esc(nombreMes(mes)) + '">' +
          '<div class="libro__fila libro__cab" role="row"><span role="columnheader">Fecha</span><span role="columnheader">Concepto</span><span role="columnheader">Categoría</span><span role="columnheader">Documento</span><span role="columnheader" class="der">Monto</span></div>' +
          vis.map(function (x) {
            var abrir = x.origen === "manual" ? ' data-k-mov="' + esc(x.id) + '"' : ' data-k-cot="' + esc(x.qid) + '"';
            return '<button type="button" class="libro__fila libro__fila--' + x.tipo + '" role="row"' + abrir + ">" +
              '<span role="cell">' + esc(TE.fecha(x.fecha)) + "</span>" +
              '<span role="cell"><strong>' + esc(x.descripcion) + "</strong><small>" + esc([x.tercero, nombreForma(x.metodo), x.tipo_cambio && "TC " + x.tipo_cambio].filter(Boolean).join(" · ")) + "</small></span>" +
              '<span role="cell">' + esc(x.categoria) + "</span>" +
              '<span role="cell">' + esc(x.documento || "—") + "</span>" +
              '<span role="cell" class="der"><b>' + (x.tipo === "ingreso" ? "+" : "−") + din(x.monto, x.moneda) + "</b></span></button>";
          }).join("") + "</div>" : '<div class="vacio"><p>Sin movimientos en ' + esc(nombreMes(mes)) + ". Los cobros y pagos a proveedores que registras en cada viaje aparecen aquí solos; los demás gastos agrégalos con el botón.</p></div>") +
        '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-k-exportar="movimientos">Descargar movimientos del mes (CSV)</button></div>';
    } else {
      var ventas = ventasDelMes(mes);
      var porEmitir = ventas.filter(function (x) { return x.f.estado === "por_emitir"; });
      var emitidas = ventas.filter(function (x) { return x.f.estado !== "por_emitir"; });
      var provPend = [];
      aceptadas().forEach(function (q) { TE.estadoProveedores(q).lineas.forEach(function (l) { if (l.factura === "pendiente") provPend.push({ q: q, l: l }); }); });
      var filaV = function (x) {
        return '<li><a href="#/editar/' + encodeURIComponent(x.q.id) + (x.pi != null ? "?sec=operacion" : "?sec=precio") + '"><span><strong>' + esc(x.f.nombre || (x.c && x.c.nombre) || x.q.cliente || "Sin nombre") + "</strong><small>" + esc(["NIT " + (x.f.nit || "CF"), x.q.titulo, x.f.serie && "Serie " + x.f.serie, x.f.numero && "No. " + x.f.numero].filter(Boolean).join(" · ")) + "</small></span>" +
          '<span class="mini-chip">' + esc((TE.ESTADOS_FACTURA_CLIENTE.filter(function (e) { return e[0] === x.f.estado; })[0] || ["", "Por emitir"])[1]) + "</span><b>" + din(x.total, x.m) + "</b><span>" + esc(x.f.fecha ? TE.fecha(x.f.fecha) : "") + "</span></a></li>";
      };
      cuerpo = '<section class="panel-caja"><h2>Facturas por emitir</h2>' + (porEmitir.length ? '<ul class="filas">' + porEmitir.map(filaV).join("") + "</ul>" : '<p class="vacio-mini">Todas tus ventas confirmadas tienen factura.</p>') + "</section>" +
        '<section class="panel-caja"><h2>Libro de ventas de ' + esc(nombreMes(mes)) + "</h2>" + (emitidas.length ? '<ul class="filas">' + emitidas.map(filaV).join("") + "</ul>" : '<p class="vacio-mini">Sin facturas con fecha en este mes.</p>') +
          '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-k-exportar="ventas">Descargar libro de ventas (CSV)</button></div></section>' +
        '<section class="panel-caja"><h2>Facturas que te deben tus proveedores</h2>' + (provPend.length ? '<ul class="filas">' + provPend.map(function (x) {
          return '<li><a href="#/editar/' + encodeURIComponent(x.q.id) + '?sec=precio"><span><strong>' + esc(x.l.proveedor || "Sin proveedor") + "</strong><small>" + esc(x.l.concepto + " · " + x.q.titulo) + '</small></span><span class="fx fx--pendiente">Pendiente</span><b>' + din(x.l.costo, x.q.datos.precios.moneda) + "</b><span></span></a></li>";
        }).join("") + "</ul>" : '<p class="vacio-mini">No te falta ninguna factura de proveedores.</p>') +
          '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-k-exportar="compras">Descargar facturas de proveedores (CSV)</button></div></section>';
    }

    raiz.innerHTML = TE.panel.marco(
      '<main class="tab">' +
        '<div class="tab__cab"><div><h1>Contabilidad</h1><p class="tab__sub">Lo que entra y sale cada mes, por moneda. Descarga los archivos para tu contador.</p></div>' +
          '<div class="mes" role="group" aria-label="Mes"><button type="button" class="icono" data-k-mes="-1" aria-label="Mes anterior">' + I.atras + "</button><strong>" + esc(nombreMes(mes)) + '</strong><button type="button" class="icono icono--sig" data-k-mes="1" aria-label="Mes siguiente">' + I.atras + "</button></div></div>" +
        '<section class="panel-caja"><div class="kpis kpis--fila">' + resumen + "</div>" +
          (Object.keys(ganV).length ? '<p class="kpis__nota">Ganancia estimada de los ' + viajes.length + (viajes.length === 1 ? " viaje que sale" : " viajes que salen") + " este mes, según tu calculadora: <b>" + Object.keys(ganV).map(function (m) { return din(ganV[m], m); }).join(" · ") + "</b>.</p>" : "") +
          '<p class="kpis__nota">El resultado es lo que entró menos lo que salió de tu cuenta en el mes. Los anticipos de viajes futuros cuentan el mes en que los cobras.</p></section>' +
        '<div class="pestanas" role="tablist">' +
          '<button type="button" role="tab" aria-selected="' + (tabConta === "movimientos") + '" class="' + (tabConta === "movimientos" ? "activa" : "") + '" data-k-tab="movimientos">Movimientos <span>' + movs.length + "</span></button>" +
          '<button type="button" role="tab" aria-selected="' + (tabConta === "facturas") + '" class="' + (tabConta === "facturas" ? "activa" : "") + '" data-k-tab="facturas">Ventas y facturas</button></div>' +
        cuerpo +
      "</main>", "contabilidad");
  }
  function exportar(tipo) {
    var mes = mesSel, todos = TE.movimientos(cotizaciones(), datos.movimientos);
    if (tipo === "movimientos") {
      csv("movimientos-" + mes + ".csv", [["Fecha", "Tipo", "Categoría", "Descripción", "Cliente o proveedor", "Documento", "Forma de pago", "Moneda", "Monto", "Tipo de cambio"]].concat(
        todos.filter(function (x) { return mesDe(x.fecha) === mes; }).sort(function (a, b) { return a.fecha.localeCompare(b.fecha); }).map(function (x) {
          return [x.fecha, x.tipo === "ingreso" ? "Ingreso" : "Gasto", x.categoria, x.descripcion, x.tercero, x.documento, nombreForma(x.metodo), x.moneda, (x.tipo === "gasto" ? -1 : 1) * x.monto, x.tipo_cambio || ""];
        })));
    } else if (tipo === "ventas") {
      csv("libro-de-ventas-" + mes + ".csv", [["Fecha", "Serie", "Número de DTE", "NIT", "Nombre", "Viaje", "Estado", "Moneda", "Total"]].concat(
        ventasDelMes(mes).filter(function (x) { return x.f.estado !== "por_emitir"; }).map(function (x) {
          return [x.f.fecha, x.f.serie, x.f.numero, x.f.nit || "CF", x.f.nombre || (x.c && x.c.nombre) || x.q.cliente, x.q.titulo, (TE.ESTADOS_FACTURA_CLIENTE.filter(function (e) { return e[0] === x.f.estado; })[0] || ["", ""])[1], x.m, x.total];
        })));
    } else {
      var filas = [["Proveedor", "Concepto", "Viaje", "Factura", "No. de factura", "Costo", "Pagado", "Moneda"]];
      aceptadas().forEach(function (q) { TE.estadoProveedores(q).lineas.forEach(function (l) {
        filas.push([l.proveedor, l.concepto, q.titulo, (TE.ESTADOS_FACTURA_PROV.filter(function (e) { return e[0] === l.factura; })[0] || ["", ""])[1], l.factura_no, l.costo, l.pagado, q.datos.precios.moneda]);
      }); });
      csv("facturas-de-proveedores.csv", filas);
    }
  }

  /* ---------- Calendario (.ics): tus pendientes con alerta en el celular ---------- */
  function descargarICS() {
    var items = agenda(60).filter(function (x) { return x.fecha >= hoy(); });
    var limpio = function (t) { return String(t || "").replace(/\\/g, "\\\\").replace(/[,;]/g, function (c) { return "\\" + c; }).replace(/\n/g, "\\n"); };
    var sello = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Travel Expert//Panel//ES", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Travel Expert"];
    items.forEach(function (x) {
      var f = x.fecha.replace(/-/g, "");
      var uid = [x.tipo, x.q ? x.q.id : "", x.ref ? x.ref.id : "", x.i != null ? x.i : "", x.pi != null ? x.pi : "", x.titulo.length].join("-").replace(/[^a-z0-9-]/gi, "") + "-" + f + "@travelexpertgt";
      lineas.push("BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + sello, "DTSTART:" + f + "T090000", "DTEND:" + f + "T091500",
        "SUMMARY:" + limpio(TIPOS_AGENDA[x.tipo][0] + ": " + x.titulo), "DESCRIPTION:" + limpio(x.detalle),
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + limpio(x.titulo), "TRIGGER:-PT0M", "END:VALARM", "END:VEVENT");
    });
    lineas.push("END:VCALENDAR");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lineas.join("\r\n")], { type: "text/calendar;charset=utf-8" }));
    a.download = "travel-expert-pendientes.ics";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    TE.panel.toast(items.length + " pendientes descargados. Ábrelo en tu celular o en Google Calendar para que te avise a las 9:00.");
  }

  /* ---------- Proveedores ---------- */
  var TIPOS_PROV = [["aerolinea", "Aerolínea"], ["hotel", "Hotel"], ["operador", "Operador local"], ["consolidador", "Consolidador"], ["seguro", "Seguro de viaje"], ["transporte", "Transporte"], ["otro", "Otro"]];
  var buscaProv = "";
  function claveProv(n) { return String(n || "").trim().toLowerCase(); }
  function comprasDe(nombre) {
    var k = claveProv(nombre), lineas = [];
    aceptadas().forEach(function (q) {
      TE.estadoProveedores(q).lineas.forEach(function (l) { if (claveProv(l.proveedor) === k) lineas.push({ q: q, l: l, m: q.datos.precios.moneda }); });
    });
    var porM = {};
    lineas.forEach(function (x) { var t = porM[x.m] = porM[x.m] || { costo: 0, saldo: 0 }; t.costo += x.l.costo; t.saldo += x.l.saldo; });
    return { lineas: lineas, porMoneda: porM, pendientes: lineas.filter(function (x) { return x.l.factura === "pendiente"; }).length };
  }
  function hojaProveedor(pv, alListo) {
    var nuevo = !pv; pv = pv || { tipo: "operador" };
    hoja({
      titulo: nuevo ? "Nuevo proveedor" : "Editar proveedor",
      cuerpo: '<div class="rejilla">' +
        campoF("Nombre", "nombre", { valor: pv.nombre, req: true, ancho: true, ayuda: "Escríbelo igual que en los costos de tus cotizaciones para que se junten sus compras." }) +
        campoF("Tipo", "tipo", { tipo: "select", opciones: TIPOS_PROV, valor: pv.tipo }) +
        campoF("Persona de contacto", "contacto", { valor: pv.contacto }) +
        campoF("Teléfono", "telefono", { tipo: "tel", valor: pv.telefono }) +
        campoF("Correo", "email", { tipo: "email", valor: pv.email }) +
        campoF("Condiciones de pago", "condiciones", { valor: pv.condiciones, ph: "Ej: pago 30 días antes de la salida" }) +
        campoF("Comisión que te da (%)", "comision", { tipo: "number", valor: pv.comision }) +
        campoF("Notas", "notas", { tipo: "textarea", filas: 3, valor: pv.notas, ph: "Horarios, cómo reservar, contactos de emergencia…", ancho: true }) + "</div>",
      extra: nuevo ? "" : '<button type="button" class="boton-texto boton-texto--peligro" data-hoja-accion="eliminar">Eliminar</button>',
      alAccion: async function (acc) {
        if (acc !== "eliminar") return;
        if (!(await TE.panel.dialogo("¿Eliminar la ficha de " + pv.nombre + "? Sus costos en las cotizaciones no se borran.", { ok: "Eliminar", peligro: true }))) return;
        await TE.db.reg.eliminar("proveedores", pv.id);
        datos.proveedores = datos.proveedores.filter(function (x) { return x.id !== pv.id; });
        cerrarHoja(); location.hash = "#/proveedores";
      },
      alGuardar: async function (v) {
        Object.assign(pv, v, { comision: v.comision ? +v.comision : "" });
        var g = await TE.db.reg.guardar("proveedores", pv);
        if (nuevo) datos.proveedores.unshift(g);
        TE.panel.toast(nuevo ? "Proveedor agregado." : "Proveedor guardado.");
        alListo && alListo(g);
      }
    });
  }
  function vistaProveedores() {
    var raiz = TE.panel.raiz, b = buscaProv.toLowerCase();
    var conocidos = {};
    datos.proveedores.forEach(function (p) { conocidos[claveProv(p.nombre)] = 1; });
    var sinFicha = {};
    cotizaciones().forEach(function (q) { ((q.datos.interno || {}).costos || []).forEach(function (l) { var k = claveProv(l.proveedor); if (k && !conocidos[k]) sinFicha[k] = l.proveedor.trim(); }); });
    var lista = datos.proveedores.slice().sort(function (a, c) { return (a.nombre || "").localeCompare(c.nombre || ""); })
      .filter(function (p) { return !b || [p.nombre, p.contacto, p.tipo].join(" ").toLowerCase().indexOf(b) >= 0; });
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab">' +
        '<div class="tab__cab"><div><h1>Proveedores</h1><p class="tab__sub">Tus aerolíneas, hoteles y operadores con sus contactos, condiciones, lo que les has comprado y lo que les debes.</p></div>' +
          '<button type="button" class="boton boton--principal" data-c-proveedor>' + TE.panel.I.mas + "Nuevo proveedor</button></div>" +
        '<div class="tab__barra"><label class="buscar">' + TE.panel.I.buscar + '<input type="search" id="buscar-prov" placeholder="Buscar proveedor" value="' + esc(buscaProv) + '" aria-label="Buscar"></label></div>' +
        (lista.length ? '<ul class="clientes">' + lista.map(function (p) {
          var r = comprasDe(p.nombre);
          return '<li class="cli"><a class="cli__link" href="#/proveedores/' + encodeURIComponent(p.id) + '">' +
            '<span class="cli__ini cli__ini--prov" aria-hidden="true">' + esc((p.nombre || "?").trim().slice(0, 2).toUpperCase()) + "</span>" +
            '<span class="cli__txt"><strong>' + esc(p.nombre) + "</strong><small>" + esc([(TIPOS_PROV.filter(function (t) { return t[0] === p.tipo; })[0] || ["", ""])[1], p.contacto, p.condiciones].filter(Boolean).join(" · ")) + "</small></span>" +
            '<span class="cli__dat">' + (Object.keys(r.porMoneda).map(function (m) { return din(r.porMoneda[m].costo, m); }).join(" · ") || "—") + "</span>" +
            '<span class="cli__dat">' + (Object.keys(r.porMoneda).some(function (m) { return r.porMoneda[m].saldo > 0.005; }) ? "Debes " + Object.keys(r.porMoneda).map(function (m) { return din(r.porMoneda[m].saldo, m); }).join(" · ") : "Al día") + "</span>" +
            (r.pendientes ? '<span class="fx fx--pendiente">' + r.pendientes + (r.pendientes === 1 ? " factura" : " facturas") + "</span>" : "<span></span>") + "</a>" +
            (p.telefono ? '<a class="icono icono--wa" href="' + esc(TE.linkWA(p.telefono)) + '" target="_blank" rel="noopener" aria-label="WhatsApp a ' + esc(p.nombre) + '">' + TE.panel.I.wa + "</a>" : "") + "</li>";
        }).join("") + "</ul>" : '<div class="vacio"><p>' + (datos.proveedores.length ? "Ningún proveedor coincide." : "Aún no tienes proveedores en tu directorio.") + "</p></div>") +
        (Object.keys(sinFicha).length ? '<section class="panel-caja"><h2>En tus cotizaciones, sin ficha</h2><div class="botones-fila">' + Object.keys(sinFicha).map(function (k) {
          return '<button type="button" class="mini" data-c-prov-de="' + esc(sinFicha[k]) + '">' + TE.panel.I.mas + " " + esc(sinFicha[k]) + "</button>";
        }).join("") + "</div></section>" : "") +
      "</main>", "proveedores");
    var inp = raiz.querySelector("#buscar-prov");
    inp.addEventListener("input", function () { var p = inp.selectionStart; buscaProv = inp.value; vistaProveedores(); var n = TE.panel.raiz.querySelector("#buscar-prov"); n.focus(); n.setSelectionRange(p, p); });
  }
  function vistaFichaProveedor(id) {
    var p = datos.proveedores.filter(function (x) { return x.id === id; })[0], raiz = TE.panel.raiz, I = TE.panel.I;
    if (!p) { TE.panel.toast("No se encontró ese proveedor.", "error"); location.hash = "#/proveedores"; return; }
    var r = comprasDe(p.nombre);
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab">' +
        '<a class="volver" href="#/proveedores">' + I.atras + "Proveedores</a>" +
        '<div class="ficha__cab"><span class="cli__ini cli__ini--g cli__ini--prov" aria-hidden="true">' + esc((p.nombre || "?").trim().slice(0, 2).toUpperCase()) + "</span>" +
          '<div><h1>' + esc(p.nombre) + '</h1><p class="tab__sub">' + esc([(TIPOS_PROV.filter(function (t) { return t[0] === p.tipo; })[0] || ["", ""])[1], p.contacto, p.telefono, p.email, p.condiciones, p.comision && "Comisión " + p.comision + " %"].filter(Boolean).join(" · ")) + "</p></div>" +
          '<div class="tab__botones">' + (p.telefono ? '<a class="boton boton--borde" href="' + esc(TE.linkWA(p.telefono)) + '" target="_blank" rel="noopener">' + I.wa + "WhatsApp</a>" : "") +
            (p.email ? '<a class="boton boton--borde" href="mailto:' + esc(p.email) + '">Correo</a>' : "") +
            '<button type="button" class="boton boton--principal" data-c-editar-prov="' + esc(p.id) + '">Editar</button></div></div>' +
        '<div class="ficha__nums">' + Object.keys(r.porMoneda).map(function (m) {
          return '<div class="kpi"><span>Le has comprado (' + m + ")</span><b>" + din(r.porMoneda[m].costo, m) + '</b></div><div class="kpi"><span>Le debes (' + m + ")</span><b>" + din(r.porMoneda[m].saldo, m) + "</b></div>";
        }).join("") + '<div class="kpi"><span>Facturas que te debe</span><b>' + r.pendientes + "</b></div></div>" +
        (p.notas ? '<section class="panel-caja"><h2>Notas</h2><p class="ficha__notas">' + esc(p.notas) + "</p></section>" : "") +
        '<section class="panel-caja"><h2>Servicios en tus viajes confirmados</h2>' +
          (r.lineas.length ? '<ul class="filas">' + r.lineas.map(function (x) {
            return '<li><a href="#/editar/' + encodeURIComponent(x.q.id) + '?sec=operacion"><span><strong>' + esc(x.l.concepto || "Servicio") + "</strong><small>" + esc(x.q.titulo + (x.l.vence ? " · pagar antes del " + TE.fecha(x.l.vence) : "")) + "</small></span>" +
              '<span class="fx fx--' + esc(x.l.factura) + '">' + esc((TE.ESTADOS_FACTURA_PROV.filter(function (e) { return e[0] === x.l.factura; })[0] || ["", ""])[1]) + "</span>" +
              "<b>" + din(x.l.costo, x.m) + "</b><span>" + (x.l.saldo > 0.005 ? "Falta " + din(x.l.saldo, x.m) : "Pagado") + "</span></a></li>";
          }).join("") + "</ul>" : '<p class="vacio-mini">Aún no aparece en costos de viajes aceptados. Escribe su nombre igual en la calculadora de precio.</p>') + "</section>" +
      "</main>", "proveedores");
  }

  /* ---------- Reportes ---------- */
  function fechaVenta(q) { var it = q.datos.interno || {}; return it.aceptada_el || String((q.datos.aceptacion || {}).fecha || q.created_at || q.updated_at || "").slice(0, 10); }
  function barras(filas, m, maxV) {
    maxV = maxV || Math.max.apply(null, filas.map(function (f) { return f.v; }).concat([1]));
    return '<div class="barras">' + filas.map(function (f) {
      return '<div class="barras__fila"><span class="barras__et">' + esc(f.et) + '</span><span class="barras__pista"><i style="width:' + (f.v > 0 ? Math.max(2, f.v / maxV * 100) : 0) + '%"></i></span>' +
        '<span class="barras__v"><b>' + (f.v ? din(f.v, m) : "—") + "</b>" + (f.extra ? "<small>" + f.extra + "</small>" : "") + "</span></div>";
    }).join("") + "</div>";
  }
  function vistaReportes() {
    var raiz = TE.panel.raiz, I = TE.panel.I, anio = anioRep || (anioRep = hoy().slice(0, 4));
    var vendidas = aceptadas().filter(function (q) { return fechaVenta(q).slice(0, 4) === anio; });
    var monedas = monedasDe(vendidas.map(function (q) { return q.datos.precios.moneda; }));
    var MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    var movs = TE.movimientos(cotizaciones(), datos.movimientos).filter(function (x) { return x.fecha.slice(0, 4) === anio; });
    var segs = datos.seguimientos.filter(function (s) { return String(s.created_at || "").slice(0, 4) === anio; });
    var porMoneda = monedas.map(function (m) {
      var qs = vendidas.filter(function (q) { return q.datos.precios.moneda === m; });
      var venta = function (q) { return TE.estadoCobro(q).total; };
      var gan = function (q) { return TE.gananciaReal(q); };
      var total = qs.reduce(function (s, q) { return s + venta(q); }, 0), ganTot = qs.reduce(function (s, q) { return s + gan(q); }, 0);
      var publicidad = movs.filter(function (x) { return x.moneda === m && x.categoria === "Publicidad y redes"; }).reduce(function (s, x) { return s + x.monto; }, 0);
      var meses = MES.map(function (et, i) {
        var mq = qs.filter(function (q) { return +fechaVenta(q).slice(5, 7) === i + 1; });
        var g = mq.reduce(function (s, q) { return s + gan(q); }, 0);
        return { et: et, v: mq.reduce(function (s, q) { return s + venta(q); }, 0), extra: mq.length ? mq.length + (mq.length === 1 ? " viaje" : " viajes") + (g ? " · ganancia " + TE.dinero(g, m) : "") : "" };
      });
      var dest = {};
      qs.forEach(function (q) { var k = (q.datos.destino || "Sin destino").split(",")[0].trim(); var x = dest[k] = dest[k] || { v: 0, n: 0 }; x.v += venta(q); x.n++; });
      var destinos = Object.keys(dest).map(function (k) { return { et: k, v: dest[k].v, extra: dest[k].n + (dest[k].n === 1 ? " viaje" : " viajes") }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 8);
      var cli = {};
      qs.forEach(function (q) { var c = clienteDe(q), k = c ? c.nombre : q.cliente || "Sin cliente"; cli[k] = (cli[k] || 0) + venta(q); });
      var top = Object.keys(cli).map(function (k) { return { et: k, v: cli[k] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 5);
      return '<section class="panel-caja"><h2>' + (m === "GTQ" ? "En quetzales" : "En dólares") + "</h2>" +
        '<div class="ficha__nums">' +
          '<div class="kpi"><span>Ventas del año</span><b>' + din(total, m) + "</b></div>" +
          '<div class="kpi"><span>Viajes vendidos</span><b>' + qs.length + "</b></div>" +
          '<div class="kpi"><span>Venta promedio</span><b>' + din(qs.length ? total / qs.length : 0, m) + "</b></div>" +
          '<div class="kpi"><span>Ganancia estimada</span><b>' + din(ganTot, m) + "</b></div>" +
          (publicidad ? '<div class="kpi"><span>Gasto en publicidad</span><b>' + din(publicidad, m) + "</b></div>" : "") +
        "</div>" +
        '<div class="rep-rejilla"><div><h3 class="rep-h3">Ventas por mes</h3>' + barras(meses, m) + "</div>" +
          "<div><h3 class=\"rep-h3\">Destinos que más vendes</h3>" + (destinos.length ? barras(destinos, m) : '<p class="vacio-mini">Sin ventas este año.</p>') +
          '<h3 class="rep-h3">Tus mejores clientes</h3>' + (top.length ? barras(top, m) : '<p class="vacio-mini">Sin ventas este año.</p>') + "</div></div></section>";
    }).join("");
    // Canales: de dónde llegan tus clientes
    var canales = TE.ORIGENES.map(function (o) {
      var ss = segs.filter(function (s) { return (s.origen || "otro") === o[0]; });
      var g = ss.filter(function (s) { return s.etapa === "ganado"; }).length, p = ss.filter(function (s) { return s.etapa === "perdido"; }).length;
      return { o: o[1], n: ss.length, g: g, p: p };
    }).filter(function (c) { return c.n; }).sort(function (a, b) { return b.g - a.g || b.n - a.n; });
    var maxN = Math.max.apply(null, canales.map(function (c) { return c.n; }).concat([1]));
    var motivos = {};
    segs.filter(function (s) { return s.etapa === "perdido" && s.motivo; }).forEach(function (s) { motivos[s.motivo] = (motivos[s.motivo] || 0) + 1; });
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab">' +
        '<div class="tab__cab"><div><h1>Reportes</h1><p class="tab__sub">Cuánto vendes, qué destinos y de dónde llegan tus clientes. Cuenta los viajes aceptados por la fecha en que se aceptaron.</p></div>' +
          '<div class="mes" role="group" aria-label="Año"><button type="button" class="icono" data-r-anio="-1" aria-label="Año anterior">' + I.atras + "</button><strong>" + anio + '</strong><button type="button" class="icono icono--sig" data-r-anio="1" aria-label="Año siguiente">' + I.atras + "</button></div></div>" +
        (vendidas.length ? porMoneda : '<div class="vacio"><p>No hay viajes aceptados en ' + anio + ".</p></div>") +
        '<section class="panel-caja"><h2>¿De dónde llegan tus clientes?</h2>' +
          (canales.length ? '<div class="canales"><div class="canales__fila canales__cab"><span>Canal</span><span>Prospectos</span><span>Ganados</span><span>Cierras</span></div>' + canales.map(function (c) {
            return '<div class="canales__fila"><span><strong>' + esc(c.o) + '</strong></span><span class="canales__n"><i style="width:' + (c.n / maxN * 100) + '%"></i><b>' + c.n + "</b></span><span><b>" + c.g + "</b></span><span>" + (c.g + c.p ? Math.round(c.g / (c.g + c.p) * 100) + " %" : "—") + "</span></div>";
          }).join("") + "</div>" : '<p class="vacio-mini">Sin prospectos registrados en ' + anio + ". Anótalos en Seguimiento con su canal.</p>") +
          (Object.keys(motivos).length ? '<h3 class="rep-h3">Por qué se pierden</h3><ul class="motivos">' + Object.keys(motivos).sort(function (a, b) { return motivos[b] - motivos[a]; }).map(function (k) { return "<li>" + esc(k) + " <b>" + motivos[k] + "</b></li>"; }).join("") + "</ul>" : "") +
        "</section>" +
      "</main>", "reportes");
  }

  /* ---------- Clics de estas vistas ---------- */
  var vistaActual = null;
  function repintar() { if (vistaActual) vistaActual(); }
  document.addEventListener("click", async function (e) {
    var t = e.target.closest("button, a, article");
    if (!t || !TE.panel || !TE.panel.raiz.contains(t)) return;
    var A = function (n) { return t.getAttribute(n); };
    if (t.hasAttribute("data-c-prospecto")) return hojaSeguimiento(null, repintar);
    if (t.hasAttribute("data-c-ics")) return descargarICS();
    if (t.hasAttribute("data-c-proveedor")) return hojaProveedor(null, function (g) { location.hash = "#/proveedores/" + encodeURIComponent(g.id); });
    if (t.hasAttribute("data-c-prov-de")) { hojaProveedor(null, repintar); var fp = document.querySelector(".hoja form"); if (fp) fp.nombre.value = A("data-c-prov-de"); return; }
    if (t.hasAttribute("data-c-editar-prov")) return hojaProveedor(datos.proveedores.filter(function (x) { return x.id === A("data-c-editar-prov"); })[0], repintar);
    if (t.hasAttribute("data-r-anio")) { anioRep = String(+anioRep + +A("data-r-anio")); return vistaReportes(); }
    if (t.hasAttribute("data-c-prospecto-de")) {
      var c0 = cliente(A("data-c-prospecto-de"));
      hojaSeguimiento(null, repintar);
      var fm = document.querySelector(".hoja form"); if (fm && c0) { fm.cliente.value = c0.nombre; fm.telefono.value = c0.telefono || ""; fm.origen.value = "cliente"; }
      return;
    }
    if (t.hasAttribute("data-c-cliente")) return hojaCliente(null, function (g) { location.hash = "#/clientes/" + encodeURIComponent(g.id); });
    if (t.hasAttribute("data-c-editar-cliente")) return hojaCliente(cliente(A("data-c-editar-cliente")), repintar);
    if (t.hasAttribute("data-seg")) { var s = datos.seguimientos.filter(function (x) { return x.id === A("data-seg"); })[0]; return hojaSeguimiento(s, repintar); }
    if (t.hasAttribute("data-ag-cobrar")) { var a1 = agendaActual[+A("data-ag-cobrar")]; return hojaCobro(a1.q, repintar, a1.pi); }
    if (t.hasAttribute("data-ag-pagar")) { var a2 = agendaActual[+A("data-ag-pagar")]; return hojaPagoProveedor(a2.q, a2.i, repintar); }
    if (t.hasAttribute("data-ag-seg")) { var a3 = agendaActual[+A("data-ag-seg")]; return hojaSeguimiento(a3.ref, repintar); }
    if (t.hasAttribute("data-ag-hecho")) {
      var a4 = agendaActual[+A("data-ag-hecho")];
      t.classList.add("hecho");
      a4.q.datos.interno.checklist[a4.i].hecho = true;
      try { await guardarCotizacion(a4.q); TE.panel.toast("Hecho: " + a4.q.datos.interno.checklist[a4.i].texto); } catch (err) { TE.panel.toast("No se pudo guardar.", "error"); }
      setTimeout(repintar, 350); return;
    }
    if (t.hasAttribute("data-p-tab")) { tabPagos = A("data-p-tab"); return vistaPagos(); }
    if (t.hasAttribute("data-p-cobrar")) return hojaCobro(cotizacion(A("data-p-cobrar")), repintar, t.hasAttribute("data-i") ? +A("data-i") : null);
    if (t.hasAttribute("data-p-part")) return hojaParticipante(cotizacion(A("data-p-part")), +A("data-i"), { alCambiar: repintar });
    if (t.hasAttribute("data-p-pagar")) return hojaPagoProveedor(cotizacion(A("data-p-pagar")), +A("data-i"), repintar);
    if (t.hasAttribute("data-k-mes")) { mesSel = sumarMes(mesSel, +A("data-k-mes")); return vistaContabilidad(); }
    if (t.hasAttribute("data-k-tab")) { tabConta = A("data-k-tab"); return vistaContabilidad(); }
    if (t.hasAttribute("data-k-filtro")) { filtroMov = A("data-k-filtro"); return vistaContabilidad(); }
    if (t.hasAttribute("data-k-nuevo")) return hojaMovimiento(null, A("data-k-nuevo"), repintar);
    if (t.hasAttribute("data-k-mov")) return hojaMovimiento(datos.movimientos.filter(function (x) { return x.id === A("data-k-mov"); })[0], null, repintar);
    if (t.hasAttribute("data-k-cot")) { location.hash = "#/editar/" + encodeURIComponent(A("data-k-cot")) + "?sec=operacion"; return; }
    if (t.hasAttribute("data-k-exportar")) return exportar(A("data-k-exportar"));
  });

  // Si cambias de página (por ejemplo, con "Crear cotización"), la hoja se cierra
  window.addEventListener("hashchange", cerrarHoja);

  /* ---------- Lo que usa admin.js ---------- */
  TE.panelVistas = {
    hoja: hoja, cerrarHoja: cerrarHoja,
    comprobante: function (q, k, pi) { return cargar().then(function () { hojaComprobante(q, k, pi); }); },
    nombresProveedores: function () { return TE.db.reg.listar("proveedores").then(function (l) { return l.map(function (p) { return p.nombre; }); }).catch(function () { return []; }); },
    /* Al borrar una cotización: sus seguimientos dejan de apuntar a ella */
    alEliminar: async function (id) {
      try {
        await cargar();
        for (var i = 0; i < datos.seguimientos.length; i++) {
          var s = datos.seguimientos[i];
          if (s.cotizacion_id !== id) continue;
          s.cotizacion_id = ""; (s.notas = s.notas || []).push({ fecha: hoy(), texto: "Se eliminó su cotización." });
          await TE.db.reg.guardar("seguimientos", s);
        }
      } catch (e) { console.error(e); }
    },
    hojaParticipante: function (q, i, opc) { return cargar().then(function () { hojaParticipante(q, i, opc); }); },
    resolver: function (h) {
      var m;
      var envolver = function (fn) { return async function () { await cargar(); vistaActual = fn; fn(); }; };
      if (h === "#/" || h === "#/inicio" || h === "") return envolver(vistaInicio);
      if (h === "#/seguimiento") return envolver(function () { vistaSeguimiento(); });
      if ((m = h.match(/^#\/seguimiento\/(.+)$/))) { var id = decodeURIComponent(m[1]); return async function () { await cargar(); vistaActual = function () { vistaSeguimiento(); }; vistaSeguimiento(id); }; }
      if (h === "#/clientes") return envolver(vistaClientes);
      if ((m = h.match(/^#\/clientes\/(.+)$/))) { var cid = decodeURIComponent(m[1]); return envolver(function () { vistaFicha(cid); }); }
      if (h === "#/pagos") return envolver(vistaPagos);
      if (h === "#/proveedores") return envolver(vistaProveedores);
      if ((m = h.match(/^#\/proveedores\/(.+)$/))) { var pid = decodeURIComponent(m[1]); return envolver(function () { vistaFichaProveedor(pid); }); }
      if (h === "#/reportes") return envolver(vistaReportes);
      if (h === "#/contabilidad") return envolver(vistaContabilidad);
      return null;
    },
    /* Nueva cotización desde un seguimiento: trae cliente, destino y viajeros */
    prellenar: async function (q, segId) {
      await cargar();
      var s = datos.seguimientos.filter(function (x) { return x.id === segId; })[0];
      if (!s) return;
      var c = cliente(s.cliente_id);
      q.titulo = s.titulo || ""; q.cliente = c ? c.nombre : "";
      q.datos.destino = s.destino || "";
      if (+s.viajeros) q.datos.adultos = +s.viajeros;
      if (s.moneda) q.datos.precios.moneda = s.moneda;
      q.datos.interno.cliente_id = s.cliente_id || "";
      q.datos.interno.seguimiento_id = s.id;
    },
    /* Al guardar una cotización: liga el seguimiento y mueve su etapa */
    alGuardar: async function (q) {
      try {
        await cargar();
        var it = q.datos.interno || {};
        var s = datos.seguimientos.filter(function (x) { return x.cotizacion_id === q.id || (it.seguimiento_id && x.id === it.seguimiento_id); })[0];
        if (!s) return;
        var cambio = false, antes = s.etapa;
        if (!s.cotizacion_id) { s.cotizacion_id = q.id; cambio = true; }
        if (!s.cliente_id && it.cliente_id) { s.cliente_id = it.cliente_id; cambio = true; }
        var orden = TE.ETAPAS.map(function (e) { return e[0]; });
        var meta = q.estado === "aceptada" ? "ganado" : q.estado === "enviada" ? "enviada" : "cotizando";
        if (s.etapa !== "perdido" && orden.indexOf(meta) > orden.indexOf(s.etapa)) {
          s.etapa = meta; cambio = true;
          if (meta === "ganado") s.proximo = "";
          (s.notas = s.notas || []).push({ fecha: hoy(), texto: "Pasó de " + nombreEtapa(antes) + " a " + nombreEtapa(meta) + " al guardar la cotización." });
        }
        if (cambio) await TE.db.reg.guardar("seguimientos", s);
      } catch (e) { console.error(e); }
    }
  };
})();
