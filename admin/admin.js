/* Panel privado de cotizaciones */
(function () {
  var raiz = document.getElementById("panel");
  var toastEl = document.getElementById("aviso");
  var actual = null;       // cotización en edición
  var sucio = false;       // hay cambios sin guardar
  var slugManual = false;  // el link fue editado a mano
  var cache = [];

  /* ---------- utilidades ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toast(msg, tipo) {
    toastEl.textContent = msg;
    toastEl.className = "toast toast--visible" + (tipo === "error" ? " toast--error" : "");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.className = "toast"; }, Math.max(2800, String(msg).length * 55));
  }
  function obtener(obj, ruta) {
    return ruta.split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }
  function asignar(obj, ruta, valor) {
    var p = ruta.split("."), o = obj;
    for (var i = 0; i < p.length - 1; i++) {
      if (o[p[i]] == null) o[p[i]] = /^\d+$/.test(p[i + 1]) ? [] : {};
      o = o[p[i]];
    }
    o[p[p.length - 1]] = valor;
  }
  // Diálogo propio (los navegadores bloquean confirm/prompt en algunos contextos)
  function dialogo(mensaje, opc) {
    opc = opc || {};
    return new Promise(function (resolver) {
      var capa = document.createElement("div");
      capa.className = "modal";
      capa.innerHTML = '<div class="modal__caja" role="dialog" aria-modal="true" aria-labelledby="modal-txt">' +
        '<p id="modal-txt">' + esc(mensaje) + "</p>" +
        (opc.valor ? '<input class="modal__valor" readonly value="' + esc(opc.valor) + '">' : "") +
        (opc.pedir ? '<input class="modal__valor modal__valor--pedir" type="url" placeholder="' + esc(opc.pedir) + '">' : "") +
        '<div class="modal__botones">' +
          (opc.soloOk ? "" : '<button type="button" class="boton boton--borde boton--chico" data-no>' + esc(opc.cancelar || "Cancelar") + "</button>") +
          '<button type="button" class="boton boton--chico ' + (opc.peligro ? "boton--peligro" : "boton--principal") + '" data-si>' + esc(opc.ok || "Aceptar") + "</button>" +
        "</div></div>";
      document.body.appendChild(capa);
      var cerrar = function (v) { capa.remove(); document.removeEventListener("keydown", tecla); resolver(v); };
      var tecla = function (e) { if (e.key === "Escape") cerrar(false); };
      document.addEventListener("keydown", tecla);
      capa.addEventListener("click", function (e) {
        if (e.target === capa || e.target.hasAttribute("data-no")) cerrar(false);
        if (e.target.hasAttribute("data-si")) cerrar(opc.pedir ? capa.querySelector(".modal__valor").value : true);
      });
      if (opc.pedir) capa.querySelector(".modal__valor").addEventListener("keydown", function (e) {
        if (e.key === "Enter") cerrar(e.target.value);
      });
      var v = capa.querySelector(".modal__valor");
      if (v) { v.focus(); v.select(); } else capa.querySelector("[data-si]").focus();
    });
  }
  async function copiar(txt) {
    try { await navigator.clipboard.writeText(txt); return true; }
    catch (e) { await dialogo("Copia este link y pégalo en WhatsApp:", { valor: txt, ok: "Listo", soloOk: true }); return false; }
  }
  function abrir(url) {
    // En modo demo se abre en la misma pestaña para no perder los datos de prueba
    if (TE.modoDemo) { location.href = url; return; }
    var w = window.open(url, "_blank", "noopener");
    if (!w) location.href = url;
  }
  function fechaCorta(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return d.toLocaleDateString("es-GT", { day: "numeric", month: "short" });
  }

  /* ---------- campos de formulario ---------- */
  var nId = 0;
  function campo(etiqueta, ruta, opc) {
    opc = opc || {};
    var id = "c" + (++nId);
    var v = obtener(actual, ruta);
    var tipo = opc.tipo || "text";
    var attrs = 'id="' + id + '" data-ruta="' + ruta + '"' + (opc.num ? ' data-num="1"' : "") +
      (opc.sug ? ' data-sug="' + opc.sug + '" autocomplete="off"' : "") + (opc.lineas ? " data-sug-lineas" : "") +
      (opc.ph ? ' placeholder="' + esc(opc.ph) + '"' : "") + (opc.extra || "");
    var control;
    if (tipo === "textarea") {
      control = "<textarea " + attrs + ' rows="' + (opc.filas || 3) + '">' + esc(v) + "</textarea>";
    } else if (tipo === "select") {
      control = "<select " + attrs + ">" + opc.opciones.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(v) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>";
    } else if (tipo === "check") {
      return '<label class="check"><input type="checkbox" ' + attrs + (v ? " checked" : "") + "> " + etiqueta + "</label>";
    } else {
      control = '<input type="' + tipo + '" ' + attrs + ' value="' + esc(v) + '"' + (tipo === "number" ? ' inputmode="decimal" step="any" min="0"' : "") + ">";
    }
    return '<div class="campo' + (opc.clase ? " " + opc.clase : "") + '"><label for="' + id + '"' + (opc.sinEtiqueta ? ' class="solo-lectores"' : "") + ">" + etiqueta + "</label>" + control +
      (opc.ayuda ? '<p class="ayuda">' + opc.ayuda + "</p>" : "") + "</div>";
  }

  /* Fotos: miniaturas + subir desde la compu o pegar un link.
     una=true para un solo campo de texto (portada); si no, es una lista. */
  function campoFotos(ruta, opc) {
    opc = opc || {};
    var v = obtener(actual, ruta);
    var fotos = opc.una ? (v ? [v] : []) : (v || []);
    var maximo = opc.una ? 1 : 8;
    return '<div class="fotos' + (opc.clase ? " " + opc.clase : "") + '" data-fotos="' + ruta + '"' + (opc.una ? ' data-una="1"' : "") + ">" +
      (opc.etiqueta ? '<span class="fotos__etiqueta">' + opc.etiqueta + "</span>" : "") +
      '<div class="fotos__fila">' +
        fotos.map(function (u, i) {
          return '<figure class="fotos__item">' + '<img src="' + esc(u) + '" alt="" loading="lazy">' +
            (i === 0 && !opc.una && fotos.length > 1 ? '<span class="fotos__principal">Principal</span>' : "") +
            '<div class="fotos__botones">' +
              (i > 0 ? '<button type="button" class="mini" data-foto-mover="' + ruta + '" data-i="' + i + '" aria-label="Mover a la izquierda">◀</button>' : "") +
              '<button type="button" class="mini mini--quitar" data-foto-quitar="' + ruta + '" data-i="' + i + '" aria-label="Quitar foto">✕</button>' +
            "</div></figure>";
        }).join("") +
        (fotos.length < maximo
          ? '<label class="fotos__subir"><input type="file" accept="image/*"' + (opc.una ? "" : " multiple") + ' data-subir-fotos="' + ruta + '" hidden>' +
              '<span class="fotos__mas" aria-hidden="true">+</span><span>' + (opc.una ? "Subir foto" : "Subir fotos") + "</span></label>" +
            '<button type="button" class="fotos__link" data-foto-link="' + ruta + '">o pega un link</button>'
          : "") +
      "</div>" +
      (opc.ayuda ? '<p class="ayuda">' + opc.ayuda + "</p>" : "") +
    "</div>";
  }
  function refrescarFotos(ruta) {
    var w = raiz.querySelector('[data-fotos="' + ruta + '"]');
    if (!w) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = campoFotos(ruta, { una: w.hasAttribute("data-una"), etiqueta: (w.querySelector(".fotos__etiqueta") || {}).textContent, clase: w.className.replace(/^fotos\s*/, "").replace("fotos--subiendo", "").trim(), ayuda: (w.querySelector(".ayuda") || {}).innerHTML });
    w.replaceWith(tmp.firstChild);
  }
  function listaFotos(ruta) {
    var v = obtener(actual, ruta);
    if (!Array.isArray(v)) { v = []; asignar(actual, ruta, v); }
    return v;
  }
  function ponerFoto(ruta, url, una) {
    if (una) asignar(actual, ruta, url); else listaFotos(ruta).push(url);
  }

  function botonesFila(lista, i, total) {
    return '<div class="fila__acciones">' +
      '<button type="button" class="mini" data-mover="' + lista + '" data-i="' + i + '" data-dir="-1"' + (i === 0 ? " disabled" : "") + ' aria-label="Subir">Subir</button>' +
      '<button type="button" class="mini" data-mover="' + lista + '" data-i="' + i + '" data-dir="1"' + (i === total - 1 ? " disabled" : "") + ' aria-label="Bajar">Bajar</button>' +
      '<button type="button" class="mini mini--quitar" data-quitar="' + lista + '" data-i="' + i + '">Quitar</button>' +
    "</div>";
  }

  /* ---------- vistas ---------- */
  /* ---------- Íconos del panel ---------- */
  var I = {
    paquete: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12.2V5a1.5 1.5 0 0 1 1.5-1.5h7.2l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-7.1 7.1a1.5 1.5 0 0 1-2.1 0z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="8.3" cy="8.3" r="1.6" fill="currentColor"/></svg>',
    lista: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M7.5 9h9M7.5 12.5h9M7.5 16h5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    ajustes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="16" cy="7" r="2.3" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="10" cy="17" r="2.3" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    salir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2-.2-.2-.5-.3z"/></svg>',
    copia: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    ojo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    ojoNo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M10.6 6A10 10 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.5M6.6 7.7A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    abrir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    atras: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    puntos: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="18.5" cy="12" r="1.8" fill="currentColor"/></svg>',
    celular: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M10.5 18.5h3" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    compu: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8.5 20h7M12 16.5V20" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    cerrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    inicio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    tablero: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="9.5" y="4" width="5" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="16" y="4" width="5" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    clientes: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 7.2M18.2 14.8c1.9.7 3 2.4 3.3 5.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    pagos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M2.5 9.5h19M6 15h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    libro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 8h6M9 11.5h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    calendario: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3 9.5h18M8 2.8v3.4M16 2.8v3.4M12 13v4M10 15h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    proveedor: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10l1.6-5.2A1.2 1.2 0 0 1 5.8 4h12.4a1.2 1.2 0 0 1 1.2.8L21 10M3 10h18v1.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13.5V20h14v-6.5M10 20v-4h4v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    reportes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V4M4 20h16" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M8 16v-4M12 16V8M16 16v-6M20 16V6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    negocio: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="8.5" cy="11" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 16.5c.5-1.7 1.6-2.6 3-2.6s2.5.9 3 2.6M14 10h4M14 13.5h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>',
    buscar: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };

  /* Lo que comparten las otras vistas del panel (admin/crm.js) */
  TE.panel = {
    raiz: raiz, esc: esc, toast: toast, dialogo: dialogo, I: I, abrir: abrir, fechaCorta: fechaCorta,
    marco: function () { return marco.apply(null, arguments); },
    cotizaciones: function () { return cache.filter(function (q) { return !TE.esPaquete(q); }); },
    setCotizaciones: function (l) { cache = l; },
    setSucio: function (v) { sucio = !!v; },
    campo: function () { return campo.apply(null, arguments); },
    guardarCopia: async function (q) { await TE.db.guardar(q); if (!TE.esPaquete(q)) cache.unshift(JSON.parse(JSON.stringify(q))); return q; }
  };

  /* Marco del panel: menú lateral en compu y barra de pestañas abajo en celular */
  function marco(contenido, activo) {
    function item(href, clave, icono, txt) {
      return '<a class="app-nav__item' + (activo === clave ? " activo" : "") + '" href="' + href + '"' + (activo === clave ? ' aria-current="page"' : "") + ">" + icono + "<span>" + txt + "</span></a>";
    }
    return '<div class="app">' +
      '<aside class="app-lado">' +
        '<a class="app-marca" href="#/"><img src="/compartido/img/logo-blanco.png" alt="Travel Expert"></a>' +
        '<a class="app-nueva" href="#/nueva">' + I.mas + "<span>Nueva cotización</span></a>" +
        '<nav class="app-nav" aria-label="Panel">' +
          item("#/", "inicio", I.inicio, "Inicio") + item("#/seguimiento", "seguimiento", I.tablero, "Seguimiento") + item("#/clientes", "clientes", I.clientes, "Clientes") +
          item("#/cotizaciones", "lista", I.lista, "Cotizaciones") + item("#/paquetes", "paquetes", I.paquete, "Paquetes") + item("#/pagos", "pagos", I.pagos, "Pagos") + item("#/contabilidad", "contabilidad", I.libro, "Contabilidad") +
          item("#/proveedores", "proveedores", I.proveedor, "Proveedores") + item("#/reportes", "reportes", I.reportes, "Reportes") +
          item("#/negocio", "negocio", I.negocio, "Mi negocio") + item("#/ajustes", "ajustes", I.ajustes, "Ajustes") + "</nav>" +
        '<div class="app-lado__pie">' +
          (TE.modoDemo ? '<p class="app-demo"><strong>Modo demo.</strong> Todo se guarda solo en este navegador. Conecta Firebase (LEEME.md) para que tus clientes abran los links.</p>'
            : '<button type="button" class="app-nav__item" data-salir>' + I.salir + "<span>Salir</span></button>") +
        "</div>" +
      "</aside>" +
      '<div class="app-main">' +
        '<header class="app-top"><a class="app-marca" href="#/"><img src="/compartido/img/logo-blanco.png" alt="Travel Expert"></a>' +
          (TE.modoDemo ? '<span class="app-top__demo">Modo demo</span>' : '<button type="button" class="app-top__salir" data-salir aria-label="Salir">' + I.salir + "</button>") + "</header>" +
        contenido +
      "</div>" +
      '<nav class="app-tabs" aria-label="Panel">' +
        item("#/", "inicio", I.inicio, "Inicio") +
        item("#/seguimiento", "seguimiento", I.tablero, "Seguimiento") +
        '<a class="app-tabs__nueva" href="#/nueva" aria-label="Nueva cotización">' + I.mas + "</a>" +
        item("#/cotizaciones", "lista", I.lista, "Cotizaciones") +
        '<details class="app-mas' + (/^(clientes|paquetes|pagos|contabilidad|proveedores|reportes|negocio|ajustes)$/.test(activo) ? " activo" : "") + '"><summary class="app-nav__item">' + I.puntos + "<span>Más</span></summary>" +
          '<div class="app-mas__menu">' + item("#/clientes", "clientes", I.clientes, "Clientes") + item("#/paquetes", "paquetes", I.paquete, "Paquetes") + item("#/pagos", "pagos", I.pagos, "Pagos") +
            item("#/contabilidad", "contabilidad", I.libro, "Contabilidad") + item("#/proveedores", "proveedores", I.proveedor, "Proveedores") +
            item("#/reportes", "reportes", I.reportes, "Reportes") + item("#/negocio", "negocio", I.negocio, "Mi negocio") + item("#/ajustes", "ajustes", I.ajustes, "Ajustes de pago") + "</div></details>" +
      "</nav>" +
    "</div>";
  }

  function vistaLogin(error) {
    raiz.innerHTML =
      '<main class="login">' +
        '<div class="login__caja">' +
          '<img class="login__logo" src="/compartido/img/logo.png" alt="Travel Expert">' +
          "<h1>Panel de cotizaciones</h1>" +
          '<p class="login__sub">Entra con tu correo para crear y editar cotizaciones.</p>' +
          '<form id="f-login" class="login__form">' +
            '<div class="campo"><label for="l-email">Correo</label><input id="l-email" type="email" autocomplete="username" required></div>' +
            '<div class="campo"><label for="l-clave">Contraseña</label><input id="l-clave" type="password" autocomplete="current-password" required></div>' +
            (error ? '<p class="error">' + esc(error) + "</p>" : "") +
            '<button class="boton boton--principal" type="submit">Entrar</button>' +
          "</form>" +
        "</div>" +
      "</main>";
    document.getElementById("f-login").addEventListener("submit", async function (e) {
      e.preventDefault();
      var b = e.target.querySelector("button");
      b.disabled = true; b.textContent = "Entrando…";
      try {
        await TE.auth.entrar(document.getElementById("l-email").value.trim(), document.getElementById("l-clave").value);
        ruta();
      } catch (err) { vistaLogin(err.message); }
    });
  }

  /* ---------- Tablero de cotizaciones ---------- */
  var filtroLista = { busca: "", estado: "todas" };
  function diasPara(iso) {
    if (!iso) return null;
    var p = iso.split("-"), f = new Date(+p[0], +p[1] - 1, +p[2]), h = new Date();
    h.setHours(0, 0, 0, 0);
    return Math.round((f - h) / 864e5);
  }
  function porVencer(q) { var n = diasPara(q.datos && q.datos.pago && q.datos.pago.vigencia); return q.estado === "enviada" && n !== null && n >= 0 && n <= 7; }
  function vencidaQ(q) { return q.estado === "enviada" && TE.vencida(q.datos || {}); }
  function fotoDe(q) {
    var d = q.datos || {};
    return d.portada || ((d.hoteles || []).map(function (h) { return (h.fotos || [])[0]; }).filter(Boolean)[0]) || "";
  }
  function linkDe(q) { return TE.esPaquete(q) ? TE.linkPaquete(q.slug) : TE.linkCotizacion(q.slug); }
  function linkWhatsApp(q) {
    if (TE.esPaquete(q)) return "https://wa.me/?text=" + encodeURIComponent("Mira este viaje: " + (q.titulo || "") + " " + TE.linkPaquete(q.slug));
    var texto = "Hola" + (q.cliente ? " " + q.cliente : "") + ", aquí está tu cotización" + (q.titulo ? " de " + q.titulo : "") + ": " + TE.linkCotizacion(q.slug);
    return "https://wa.me/?text=" + encodeURIComponent(texto);
  }

  async function vistaLista() {
    actual = null; sucio = false;
    raiz.innerHTML = marco('<main class="tab"><p class="cargando">Cargando cotizaciones…</p></main>', "lista");
    try { cache = await TE.db.listar(); }
    catch (e) { console.error(e); toast("No se pudieron cargar las cotizaciones.", "error"); cache = []; }
    cache = cache.filter(function (q) { return !TE.esPaquete(q); });
    cache.sort(function (a, b) { return String(b.updated_at || "").localeCompare(String(a.updated_at || "")); });
    pintarLista();
  }

  function pintarLista() {
    var main = raiz.querySelector(".tab");
    var b = filtroLista.busca.toLowerCase(), est = filtroLista.estado;
    var cuenta = { borrador: 0, enviada: 0, aceptada: 0, vencer: 0, vencidas: 0 };
    cache.forEach(function (q) {
      if (cuenta[q.estado] !== undefined) cuenta[q.estado]++;
      if (porVencer(q)) cuenta.vencer++;
      if (vencidaQ(q)) cuenta.vencidas++;
    });
    var items = cache.filter(function (q) {
      var ok = est === "todas" || (est === "vencer" ? porVencer(q) || vencidaQ(q) : q.estado === est);
      var texto = [q.titulo, q.cliente, q.datos && q.datos.destino].join(" ").toLowerCase();
      return ok && (!b || texto.indexOf(b) >= 0);
    });
    var hoy = new Date();
    var saludo = hoy.getHours() < 12 ? "Buenos días" : hoy.getHours() < 19 ? "Buenas tardes" : "Buenas noches";
    function stat(clave, num, txt, extra) {
      return '<button type="button" class="stat stat--' + clave + (est === clave ? " activa" : "") + '" data-filtro="' + clave + '">' +
        "<strong>" + num + "</strong><span>" + txt + "</span>" + (extra ? "<small>" + extra + "</small>" : "") + "</button>";
    }
    var chips = [["todas", "Todas"], ["borrador", "Borradores"], ["enviada", "Enviadas"], ["aceptada", "Aceptadas"], ["vencer", "Por vencer"], ["archivada", "Archivadas"]];

    main.innerHTML =
      '<div class="tab__cab"><div><p class="tab__saludo">' + saludo + "</p><h1>Tus cotizaciones</h1></div>" +
        '<a class="boton boton--principal tab__nueva" href="#/nueva">' + I.mas + "Nueva cotización</a></div>" +
      '<div class="stats">' +
        stat("borrador", cuenta.borrador, "Borradores", "Aún no las ve el cliente") +
        stat("enviada", cuenta.enviada, "Enviadas", "Esperando respuesta") +
        stat("aceptada", cuenta.aceptada, "Aceptadas", "Viajes confirmados") +
        stat("vencer", cuenta.vencer + cuenta.vencidas, "Por vencer", cuenta.vencidas ? cuenta.vencidas + (cuenta.vencidas === 1 ? " ya vencida" : " ya vencidas") : "En los próximos 7 días") +
      "</div>" +
      '<div class="tab__barra">' +
        '<label class="buscar">' + I.buscar + '<input type="search" id="buscar" placeholder="Buscar por cliente, viaje o destino" value="' + esc(filtroLista.busca) + '" aria-label="Buscar"></label>' +
        '<div class="chips" role="tablist" aria-label="Filtrar">' + chips.map(function (c) {
          return '<button type="button" role="tab" class="chip' + (est === c[0] ? " activa" : "") + '" aria-selected="' + (est === c[0]) + '" data-filtro="' + c[0] + '">' + c[1] + "</button>";
        }).join("") + "</div>" +
      "</div>" +
      (cache.length === 0
        ? '<div class="vacio"><div class="vacio__ico">' + I.lista + '</div><h2>Aún no tienes cotizaciones</h2><p>Crea la primera. Cuando la guardes tendrás un link listo para mandar por WhatsApp.</p><a class="boton boton--principal" href="#/nueva">Nueva cotización</a></div>'
        : items.length === 0
          ? '<div class="vacio"><p>Ninguna cotización coincide con la búsqueda.</p></div>'
          : '<ul class="tarjetas">' + items.map(function (q, i) {
              var d = q.datos || {};
              var t = TE.totales(d), foto = fotoDe(q);
              var n = diasPara(d.pago && d.pago.vigencia);
              var vig = q.estado !== "enviada" || n === null ? "" : n < 0 ? '<span class="tarjeta__vig tarjeta__vig--mal">Vencida</span>'
                : n <= 7 ? '<span class="tarjeta__vig tarjeta__vig--pronto">' + (n === 0 ? "Vence hoy" : "Vence en " + n + (n === 1 ? " día" : " días")) + "</span>"
                : '<span class="tarjeta__vig">Vigente ' + n + " días</span>";
              var codigo = TE.iataDeDestino ? TE.iataDeDestino(d.destino) : "";
              return '<li class="tarjeta" style="--i:' + i + '">' +
                '<a class="tarjeta__foto" href="#/editar/' + encodeURIComponent(q.id) + '"' + (foto ? ' style="background-image:url(\'' + esc(foto).replace(/'/g, "%27") + '\')"' : "") + ' aria-label="Editar ' + esc(q.titulo || "cotización") + '">' +
                  (foto ? "" : '<span class="tarjeta__codigo">' + esc(codigo || (d.destino || "?").slice(0, 3).toUpperCase()) + "</span>") +
                  '<span class="estado estado--' + esc(q.estado) + '">' + esc(TE.ESTADOS[q.estado] || q.estado) + "</span>" + vig +
                "</a>" +
                '<div class="tarjeta__cuerpo">' +
                  '<a class="tarjeta__titulo" href="#/editar/' + encodeURIComponent(q.id) + '">' + esc(q.titulo || "Sin título") + "</a>" +
                  '<p class="tarjeta__cliente">' + (TE.numeroTxt(q) ? '<span class="tarjeta__num">' + esc(TE.numeroTxt(q)) + "</span>" : "") + esc(q.cliente || "Sin cliente") + "</p>" +
                  '<p class="tarjeta__datos">' + esc([d.destino, d.salida ? TE.fecha(d.salida) + (d.regreso ? " al " + TE.fecha(d.regreso) : "") : ""].filter(Boolean).join(", ") || "Sin destino ni fechas") + "</p>" +
                  '<div class="tarjeta__pie"><strong>' + (t.total ? esc(TE.dinero(t.total, d.precios && d.precios.moneda)) : '<span class="tarjeta__sin">Sin precio</span>') + "</strong>" +
                    '<span class="tarjeta__editada">Editada ' + esc(fechaCorta(q.updated_at)) + "</span></div>" +
                "</div>" +
                '<div class="tarjeta__acciones">' +
                  '<button type="button" class="icono" data-copiar="' + esc(q.id) + '" title="Copiar link" aria-label="Copiar link de ' + esc(q.titulo) + '">' + I.link + "</button>" +
                  '<a class="icono icono--wa" href="' + esc(linkWhatsApp(q)) + '" target="_blank" rel="noopener" data-wa="' + esc(q.id) + '" title="Enviar por WhatsApp" aria-label="Enviar por WhatsApp">' + I.wa + "</a>" +
                  '<button type="button" class="icono" data-duplicar="' + esc(q.id) + '" title="Duplicar" aria-label="Duplicar ' + esc(q.titulo) + '">' + I.copia + "</button>" +
                  '<a class="icono" href="' + esc(TE.linkCotizacion(q.slug)) + '"' + (TE.modoDemo ? "" : ' target="_blank" rel="noopener"') + ' title="Ver como cliente" aria-label="Ver como cliente">' + I.ojo + "</a>" +
                  '<a class="tarjeta__editar" href="#/editar/' + encodeURIComponent(q.id) + '">Editar</a>' +
                "</div>" +
              "</li>";
            }).join("") + "</ul>");

    var inp = main.querySelector("#buscar");
    inp.addEventListener("input", function () {
      var pos = inp.selectionStart;
      filtroLista.busca = inp.value;
      pintarLista();
      var nI = raiz.querySelector("#buscar"); nI.focus(); nI.setSelectionRange(pos, pos);
    });
  }

  /* ---------- editor ---------- */
  function vistaEditor(q, esNueva) {
    actual = q; sucio = !!esNueva; slugManual = !esNueva;
    nId = 0;
    var d = q.datos;
    ['vuelos', 'hoteles', 'traslados', 'tours', 'itinerario'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
    var sec = {}; TE.SECCIONES.forEach(function (s) { sec[s[0]] = true; });
    d.secciones = Object.assign(sec, d.secciones || {});
    var est = Object.keys(TE.ESTADOS).map(function (k) { return [k, TE.ESTADOS[k]]; });
    var esPaq = TE.esPaquete(q);
    SECS = secsPara(q);

    seccionActiva = "datos";
    vistaLista_ = false;
    raiz.innerHTML =
      '<div class="ed">' +
        '<header class="ed-barra">' +
          (esPaq ? '<a class="ed-volver" href="#/paquetes" aria-label="Volver a tus paquetes">' + I.atras + "<span>Paquetes</span></a>"
            : '<a class="ed-volver" href="#/cotizaciones" aria-label="Volver a tus cotizaciones">' + I.atras + "<span>Cotizaciones</span></a>") +
          '<div class="ed-titulo"><strong data-ed-titulo>' + esc(q.titulo || (esNueva ? (esPaq ? "Nuevo paquete" : TE.esGrupo(d) ? "Nueva salida en grupo" : "Nueva cotización") : "Sin título")) + "</strong>" +
            '<span class="ed-sub"><span class="ed-num" data-ed-num>' + esc(TE.numeroTxt(q)) + "</span>" +
            '<span class="ed-guardado' + (esNueva ? " ed-guardado--pendiente" : "") + '" data-ed-guardado>' + (esNueva ? "Sin guardar" : "Todo guardado") + "</span></span></div>" +
          '<div class="ed-acciones">' +
            (esPaq ? "" : campo("Estado", "estado", { tipo: "select", opciones: est, clase: "campo--estado" })) +
            '<button type="button" class="boton boton--borde boton--chico ed-ancho" data-copiar-actual>' + I.link + "<span>Copiar link</span></button>" +
            '<button type="button" class="boton boton--principal boton--chico" data-guardar>Guardar</button>' +
            '<details class="ed-mas"><summary aria-label="Más opciones">' + I.puntos + "</summary>" +
              '<div class="ed-mas__menu">' +
                '<button type="button" data-copiar-actual>' + I.link + "Copiar link</button>" +
                '<button type="button" data-wa-actual>' + I.wa + "Enviar por WhatsApp</button>" +
                '<button type="button" data-ver>' + I.abrir + (esPaq ? "Ver en la web" : "Abrir como cliente") + "</button>" +
                (esNueva ? "" : '<button type="button" data-duplicar-actual>' + I.copia + "Duplicar</button>" +
                  '<button type="button" class="peligro" data-eliminar>' + I.cerrar + (esPaq ? "Eliminar paquete" : "Eliminar cotización") + "</button>") +
              "</div></details>" +
          "</div>" +
        "</header>" +
        '<div class="ed-cuerpo">' +
          '<nav class="ed-nav" aria-label="Secciones de la cotización" data-ed-nav></nav>' +
          '<main class="ed-form">' +
            '<div class="ed-sec-cab" data-sec-cab></div>' +
        '<section class="bloque" id="b-datos"><h2>Datos del viaje</h2>' +
          (esPaq ? "" : '<div class="solo-cel">' + campo("Estado de la cotización", "estado", { tipo: "select", opciones: est, ayuda: "En borrador tu cliente aún no puede abrir el link." }) + "</div>") +
          '<div class="rejilla">' +
          campo(esPaq ? "Nombre del paquete" : "Nombre del viaje", "titulo", { ph: esPaq ? "Ej: Cancún todo incluido" : "Ej: Cancún en familia", clase: "ancho-2", sug: "titulo" }) +
          (esPaq ? "" : campo(TE.esGrupo(d) ? "Nombre del grupo" : "Cliente", "cliente", { ph: TE.esGrupo(d) ? "Ej: Grupo Perú marzo" : "Ej: Familia López", sug: "cliente" })) +
          campo("Destino", "datos.destino", { ph: "Ej: Cancún, México", sug: "destino" }) +
          campo(esPaq ? "Fecha de salida (opcional)" : "Fecha de salida", "datos.salida", { tipo: "date" }) +
          campo(esPaq ? "Fecha de regreso (opcional)" : "Fecha de regreso", "datos.regreso", { tipo: "date" }) +
          campo("Adultos", "datos.adultos", { tipo: "number", num: true }) +
          campo("Niños", "datos.ninos", { tipo: "number", num: true }) +
          campo("Infantes", "datos.infantes", { tipo: "number", num: true }) +
          campoFotos("datos.portada", { una: true, etiqueta: "Foto de portada (opcional)", clase: "ancho-3", ayuda: "Una foto del destino. Si no pones ninguna, la portada sale en color morado." }) +
          campo("Mensaje de bienvenida (opcional)", "datos.intro", { tipo: "textarea", filas: 2, clase: "ancho-3", sug: "intro" }) +
          '<div class="campo ancho-3"><label for="slug">' + (esPaq ? "Link del paquete" : "Link de la cotización") + '</label>' +
            '<div class="slug"><span class="slug__base">' + esc((esPaq ? TE.linkPaquete("") : TE.linkCotizacion("")).replace(/(\?id=|\/c\/)$/, "$1")) + '</span><input id="slug" data-ruta="slug" value="' + esc(q.slug) + '"></div>' +
            '<p class="ayuda">Se arma solo con el nombre del viaje. Puedes cambiarlo; usa letras, números y guiones.</p></div>' +
        "</div></section>" +

        '<section class="bloque bloque--secciones" id="b-secciones"></section>' +
        '<section class="bloque" id="b-vuelos"></section>' +
        '<section class="bloque" id="b-hoteles"></section>' +
        '<section class="bloque" id="b-traslados"></section>' +
        '<section class="bloque" id="b-tours"></section>' +
        '<section class="bloque" id="b-itinerario"></section>' +
        '<section class="bloque" id="b-incluye"></section>' +

        '<section class="bloque" id="b-precio"></section>' +

        '<section class="bloque" id="b-pago"></section>' +

        '<section class="bloque" id="b-nota"><h2>Nota personal</h2>' +
          campo("Aparece con letra a mano al final de la cotización", "datos.nota", { tipo: "textarea", filas: 3, ph: "Ej: ¡Este viaje les va a encantar!", sug: "nota" }) +
        "</section>" +
        '<section class="bloque" id="b-operacion"><h2>Pagos y pendientes</h2></section>' +
        '<section class="bloque" id="b-viaje"></section>' +
        '<section class="bloque" id="b-web"></section>' +

            '<div class="ed-pasos" data-pasos></div>' +
          "</main>" +
          '<aside class="ed-vista" aria-label="Vista previa de la cotización">' +
            '<div class="ed-vista__barra"><span class="ed-vista__titulo">' + I.ojo + "Vista previa</span>" +
              '<div class="ed-disp" role="radiogroup" aria-label="Ver como">' +
                '<button type="button" role="radio" aria-checked="true" class="activa" data-disp="celular" title="Como celular">' + I.celular + "<span>Celular</span></button>" +
                '<button type="button" role="radio" aria-checked="false" data-disp="compu" title="Como compu">' + I.compu + "<span>Compu</span></button>" +
              "</div>" +
              '<button type="button" class="ed-vista__cerrar" data-vista-cerrar aria-label="Cerrar vista previa">' + I.cerrar + "</button>" +
            "</div>" +
            '<div class="ed-vista__marco"><div class="ed-vista__pantalla"><iframe title="Vista previa de la cotización" src="../cotizacion/index.html?vista=panel"></iframe></div></div>' +
          "</aside>" +
        "</div>" +
        '<button type="button" class="ed-vista-boton" data-vista-abrir>' + I.ojo + "<span>Vista previa</span></button>" +
      "</div>";

    vistaPreviaLista = false;
    pintarSecciones(); pintarVuelos(); pintarHoteles(); pintarTraslados(); pintarTours(); pintarItinerario(); pintarIncluye(); pintarPrecio(); pintarPago(); pintarOperacion(); pintarViaje(); pintarWeb(); aplicarSecciones();
    cargarClientesEditor();
    irSeccion(/[?&]sec=operacion/.test(location.hash) ? "operacion" : "datos", true);
    ajustarVista();
  }

  /* ---------- Pagos y pendientes (solo para ti) ---------- */
  var clientesEd = [], seguimientosEd = [], tcAjustes = "", provDirectorio = [], ajustesEd = null, toursBiblio = [], diasBiblio = [];
  async function cargarClientesEditor() {
    try { clientesEd = await TE.db.reg.listar("clientes"); seguimientosEd = await TE.db.reg.listar("seguimientos"); } catch (e) { clientesEd = []; seguimientosEd = []; }
    try { ajustesEd = TE.copiaAjustes(await TE.db.leerAjustes()); tcAjustes = ajustesEd.tipo_cambio || ""; } catch (e) {}
    try { toursBiblio = await TE.db.reg.listar("tours"); } catch (e) { toursBiblio = []; }
    try { diasBiblio = await TE.db.reg.listar("dias"); } catch (e) { diasBiblio = []; }
    // Sin cotizaciones en memoria (entraste directo a una), se cargan para las sugerencias
    if (!cache.length) { try { cache = await TE.db.listar(); } catch (e) {} }
    if (TE.panelVistas) {
      provDirectorio = await TE.panelVistas.nombresProveedores();
      var dl = document.getElementById("dl-proveedores");
      if (dl) dl.innerHTML = proveedoresConocidos().map(function (p) { return '<option value="' + esc(p) + '">'; }).join("");
    }
    if (actual && !actual._ajustes && document.getElementById("b-operacion")) pintarOperacion();
  }
  function filasLista(nombre, filas) { return filas.length ? '<div class="op-lista">' + filas.join("") + "</div>" : ""; }
  /* Campos de un pago (cobro o pago a proveedor) con moneda y tipo de cambio si es otra moneda */
  function camposMoneda(r, p, mQ) {
    var otra = p.moneda && p.moneda !== mQ;
    return campo("Moneda", r + "moneda", { tipo: "select", opciones: TE.MONEDAS }) +
      (otra ? campo("Tipo de cambio", r + "tipo_cambio", { tipo: "number", num: true, ph: tcAjustes ? String(tcAjustes) : "Q por US$1", clase: "op-tc" }) : "");
  }
  function htmlCobrosEditor() {
    var d = actual.datos, it = d.interno, m = d.precios.moneda;
    var cli = clientesEd.filter(function (c) { return c.id === it.cliente_id; })[0];
    return '<h3 class="interno__titulo">Cobros al cliente</h3>' +
      '<div class="op-resumen" data-op-cobro></div>' +
      '<div class="rejilla">' + campo("Total acordado con el cliente", "datos.interno.total_acordado", { tipo: "number", num: true, ph: String(TE.totales(d).total || ""), ayuda: "Déjalo vacío para usar el precio de la cotización. Cámbialo si, por ejemplo, pagó con tarjeta y se sumó el recargo." }) + "</div>" +
      '<p class="op-sub">Plan de pagos acordado</p>' +
      '<div data-op-cuadra></div>' +
      filasLista("plan", it.plan.map(function (p, i) {
        var r = "datos.interno.plan." + i + ".";
        return '<div class="op-fila op-fila--plan">' + campo("Fecha", r + "fecha", { tipo: "date" }) + campo("Concepto", r + "concepto", { ph: "Ej: Cuota 1" }) +
          campo("Monto (" + m + ")", r + "monto", { tipo: "number", num: true }) +
          '<button type="button" class="mini mini--quitar" data-quitar="plan" data-i="' + i + '" aria-label="Quitar pago ' + (i + 1) + ' del plan">Quitar</button></div>';
      })) +
      '<div class="botones-fila"><span class="regimenes__etq">Armar plan:</span>' +
        '<button type="button" class="mini" data-op-plan="reserva">Reserva + saldo</button>' +
        '<button type="button" class="mini" data-op-plan="quincenal">Travel Cuotas quincenal</button>' +
        '<button type="button" class="mini" data-op-plan="mensual">Travel Cuotas mensual</button>' +
        '<button type="button" class="mini" data-op-plan="unico">Un solo pago</button>' +
        '<button type="button" class="mini" data-agregar="plan">Agregar fila</button></div>' +
      '<p class="op-sub">Pagos recibidos</p>' +
      filasLista("cobros", it.cobros.map(function (c, i) {
        var r = "datos.interno.cobros." + i + ".", otra = c.moneda && c.moneda !== m;
        return '<div class="op-fila op-fila--cobro' + (otra ? " op-fila--tc" : "") + '">' + campo("Fecha", r + "fecha", { tipo: "date" }) + campo("Monto", r + "monto", { tipo: "number", num: true }) +
          camposMoneda(r, c, m) +
          campo("Forma", r + "forma", { tipo: "select", opciones: TE.FORMAS_COBRO }) + campo("Boleta o referencia", r + "referencia", { ph: "No. de boleta" }) +
          (otra ? '<span class="op-equiv" data-op-equiv="cobros.' + i + '"></span>' : "") +
          (+c.monto > 0 ? '<button type="button" class="mini" data-op-comprobante="' + i + '">Comprobante</button>' : "") +
          '<button type="button" class="mini mini--quitar" data-quitar="cobros" data-i="' + i + '" aria-label="Quitar pago recibido ' + (i + 1) + '">Quitar</button></div>';
      })) +
      (it.cobros.length ? "" : '<p class="ayuda">Aún no registras pagos de este cliente.</p>') +
      '<div class="botones-fila"><button type="button" class="boton boton--principal boton--chico" data-agregar="cobros">Registrar pago recibido</button>' +
        (cli && cli.telefono ? '<a class="boton boton--borde boton--chico" data-op-wa-cobro href="#" target="_blank" rel="noopener">' + I.wa + "Recordarle su pago</a>" : "") + "</div>";
  }
  function htmlGrupoEditor() {
    var d = actual.datos, it = d.interno, m = d.precios.moneda;
    it.grupo = Object.assign({ activo: true, cupos: "", precio: "", reserva: "" }, it.grupo || {});
    if (!Array.isArray(it.participantes)) it.participantes = [];
    var precioG = TE.precioGrupo(d);
    return '<h3 class="interno__titulo">Participantes <small>Cada uno con su precio, plan de pagos, pagos y factura</small></h3>' +
      '<div class="op-resumen op-resumen--grupo" data-op-cobro></div>' +
      '<div class="rejilla">' +
        campo("Cupos del viaje", "datos.interno.grupo.cupos", { tipo: "number", num: true, ph: "Ej: 15" }) +
        campo("Precio por persona (" + m + ")", "datos.interno.grupo.precio", { tipo: "number", num: true, ph: String(precioG || ""), ayuda: "Vacío: precio de la cotización entre los viajeros." }) +
        campo("Reserva por persona (" + m + ")", "datos.interno.grupo.reserva", { tipo: "number", num: true, ph: "Ej: 300", ayuda: "Se usa al armar los planes de pago." }) +
      "</div>" +
      '<div class="op-part">' + it.participantes.map(function (p, i) {
        var r = "datos.interno.participantes." + i + ".";
        return '<div class="op-part__fila' + (p.estado === "cancelado" ? " cancelado" : "") + '" data-op-part="' + i + '">' +
          campo("Nombre", r + "nombre", { ph: "Nombre completo" }) + campo("Teléfono", r + "telefono", { tipo: "tel", ph: "5555 0101" }) +
          campo("Estado", r + "estado", { tipo: "select", opciones: TE.ESTADOS_PARTICIPANTE }) +
          campo("Precio", r + "precio", { tipo: "number", num: true, ph: String(precioG || "") }) +
          '<div class="op-part__num" data-op-part-num></div>' +
          '<div class="op-part__acc"><button type="button" class="mini" data-op-part-abrir="' + i + '">Pagos y datos</button>' +
            (p.telefono ? '<a class="icono icono--wa" href="' + esc(TE.linkWA(p.telefono)) + '" target="_blank" rel="noopener" aria-label="WhatsApp a ' + esc(p.nombre || "participante") + '">' + I.wa + "</a>" : "") +
            '<button type="button" class="mini mini--quitar" data-quitar="participantes" data-i="' + i + '" aria-label="Quitar a ' + esc(p.nombre || "participante " + (i + 1)) + '">Quitar</button></div>' +
        "</div>";
      }).join("") + "</div>" +
      (it.participantes.length ? "" : '<p class="ayuda">Aún no hay participantes. Agrégalos conforme se inscriben.</p>') +
      '<div class="botones-fila"><button type="button" class="boton boton--principal boton--chico" data-agregar="participantes">Agregar participante</button>' +
        '<span class="regimenes__etq">Plan a quien no tiene:</span>' +
        '<button type="button" class="mini" data-op-plan-todos="reserva">Reserva + saldo</button>' +
        '<button type="button" class="mini" data-op-plan-todos="quincenal">Quincenal</button>' +
        '<button type="button" class="mini" data-op-plan-todos="mensual">Mensual</button></div>';
  }
  function pintarOperacion() {
    var b = document.getElementById("b-operacion");
    if (!b || !actual || actual._ajustes) return;
    var d = actual.datos, it = d.interno = d.interno || {};
    ["plan", "cobros", "pagos_prov", "checklist"].forEach(function (k) { if (!Array.isArray(it[k])) it[k] = []; });
    it.grupo = it.grupo || { activo: false };
    var m = d.precios.moneda, ep = TE.estadoProveedores(actual);
    var cli = clientesEd.filter(function (c) { return c.id === it.cliente_id; })[0];
    var seg = seguimientosEd.filter(function (x) { return x.cotizacion_id === actual.id; })[0];
    var opsCli = [["", "Sin ficha de cliente"]].concat(clientesEd.slice().sort(function (a, c) { return (a.nombre || "").localeCompare(c.nombre || ""); }).map(function (c) { return [c.id, c.nombre + (c.telefono ? " · " + c.telefono : "")]; }));
    var lineasProv = ep.lineas.map(function (l) { return [String(l.i), (l.proveedor || "Proveedor") + " · " + (l.concepto || "")]; });
    var tel = cli && cli.telefono;
    var hoyISO = TE.hoyISO();

    b.innerHTML = "<h2>Pagos y pendientes</h2>" +
      '<div class="interno">' +
      '<p class="interno__aviso">' + CANDADO + "<span><strong>Solo lo ves tú.</strong> Aquí llevas el cliente, lo que te paga, lo que pagas a proveedores y los pendientes del viaje. Todo esto alimenta tu Inicio, Pagos y Contabilidad.</span></p>" +

      '<h3 class="interno__titulo">' + (TE.esGrupo(d) ? "Responsable del grupo" : "Cliente") + "</h3>" +
      '<div class="op-cliente">' +
        campo("Ficha del cliente", "datos.interno.cliente_id", { tipo: "select", opciones: opsCli }) +
        '<div class="op-cliente__acciones">' +
          (cli ? '<a class="boton boton--borde boton--chico" href="#/clientes/' + encodeURIComponent(cli.id) + '">Ver ficha</a>' +
              (tel ? '<a class="boton boton--borde boton--chico" href="' + esc(TE.linkWA(tel)) + '" target="_blank" rel="noopener">' + I.wa + "WhatsApp</a>" : "")
            : '<button type="button" class="boton boton--borde boton--chico" data-op-crear-ficha>Crear ficha' + (actual.cliente ? " de «" + esc(actual.cliente) + "»" : "") + "</button>") +
        "</div>" +
        (seg ? '<p class="ayuda">En tu seguimiento: <a href="#/seguimiento/' + encodeURIComponent(seg.id) + '">' + esc(seg.titulo || "Ver") + "</a> · etapa " + esc((TE.ETAPAS.filter(function (e) { return e[0] === seg.etapa; })[0] || ["", seg.etapa])[1]) + "</p>" : "") +
      "</div>" +
      '<div class="op-grupo-sw">' + campo("Viaje de grupo: cada participante paga por su cuenta", "datos.interno.grupo.activo", { tipo: "check" }) + "</div>" +
      (TE.esGrupo(d) ? htmlGrupoEditor() : htmlCobrosEditor()) +

      '<h3 class="interno__titulo">Pagos a proveedores</h3>' +
      (ep.lineas.length ? '<div class="op-prov">' + ep.lineas.map(function (l) {
        return '<div class="op-prov__fila" data-op-prov="' + l.i + '">' +
          '<div class="op-prov__quien"><strong>' + esc(l.proveedor || "Sin proveedor") + "</strong><span>" + esc(l.concepto) + "</span></div>" +
          '<div class="op-prov__num"><span>Costo</span><b>' + esc(TE.dinero(l.costo, m)) + "</b></div>" +
          '<div class="op-prov__num"><span>Pagado</span><b data-op-pagado>' + esc(TE.dinero(l.pagado, m)) + "</b></div>" +
          '<div class="op-prov__num"><span>Falta</span><b data-op-falta>' + esc(TE.dinero(l.saldo, m)) + "</b></div>" +
          campo("Pagar antes de", "datos.interno.costos." + l.i + ".vence", { tipo: "date" }) +
          '<button type="button" class="mini" data-op-pagar="' + l.i + '">Registrar pago</button>' +
        "</div>";
      }).join("") + "</div>" : '<p class="ayuda">Agrega tus costos en la sección Precio (calculadora) para llevar lo que le debes a cada proveedor.</p>') +
      (it.pagos_prov.length ? '<p class="op-sub">Pagos hechos a proveedores</p>' : "") +
      filasLista("pagos_prov", it.pagos_prov.map(function (p, i) {
        var r = "datos.interno.pagos_prov." + i + ".", otra = p.moneda && p.moneda !== m;
        return '<div class="op-fila op-fila--prov' + (otra ? " op-fila--tc" : "") + '">' + campo("Fecha", r + "fecha", { tipo: "date" }) +
          campo("Proveedor", r + "costo", { tipo: "select", opciones: lineasProv.length ? lineasProv : [["0", "Proveedor"]] }) +
          campo("Monto", r + "monto", { tipo: "number", num: true }) + camposMoneda(r, p, m) +
          campo("Forma", r + "forma", { tipo: "select", opciones: TE.FORMAS_COBRO }) +
          campo("Referencia", r + "referencia", { ph: "No. de transferencia" }) +
          (otra ? '<span class="op-equiv" data-op-equiv="pagos_prov.' + i + '"></span>' : "") +
          '<button type="button" class="mini mini--quitar" data-quitar="pagos_prov" data-i="' + i + '" aria-label="Quitar pago a proveedor ' + (i + 1) + '">Quitar</button></div>';
      })) +

      '<h3 class="interno__titulo">Check-list del viaje <small>Tus pendientes con fecha; salen en tu Inicio</small></h3>' +
      '<div class="op-check">' + it.checklist.map(function (c, i) {
        var r = "datos.interno.checklist." + i + ".";
        var vencido = !c.hecho && c.fecha && c.fecha < hoyISO;
        return '<div class="op-check__fila' + (c.hecho ? " hecho" : "") + (vencido ? " vencido" : "") + '">' +
          '<label class="op-check__marca"><input type="checkbox" data-ruta="' + r + 'hecho"' + (c.hecho ? " checked" : "") + ' aria-label="Hecho"><span></span></label>' +
          campo("Pendiente", r + "texto", { ph: "Ej: Hacer check-in" }) + campo("Fecha", r + "fecha", { tipo: "date" }) +
          '<button type="button" class="mini mini--quitar" data-quitar="checklist" data-i="' + i + '" aria-label="Quitar pendiente ' + esc(c.texto || i + 1) + '">Quitar</button></div>';
      }).join("") + "</div>" +
      (it.checklist.length ? "" : '<p class="ayuda">Sin pendientes. Carga tu check-list y las fechas se calculan con la salida y el regreso del viaje.</p>') +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-op-checklist>Cargar mi check-list</button>' +
        '<button type="button" class="boton boton--borde boton--chico" data-agregar="checklist">Agregar pendiente</button>' +
        (it.checklist.some(function (c) { return c.cuando; }) ? '<button type="button" class="boton-texto" data-op-recalcular>Recalcular fechas con la salida y el regreso</button>' : "") + "</div>" +
      "</div>";
    refrescarOperacion();
  }
  function refrescarOperacion() {
    var box = raiz.querySelector("[data-op-cobro]");
    if (!box || !actual) return;
    var d = actual.datos, m = d.precios.moneda, ec = TE.estadoCobro(actual), ep = TE.estadoProveedores(actual);
    var din = function (n) { return esc(TE.dinero(n, m)); };
    var pct = Math.min(100, ec.total ? ec.cobrado / ec.total * 100 : 0);
    var barra = '<div class="op-barra" role="img" aria-label="Cobrado ' + Math.round(pct) + ' %"><i style="width:' + pct + '%"></i></div>';
    if (ec.grupo) {
      var docs = ec.participantes.filter(function (e) { return !e.cancelado && e.p.docs; }).length;
      box.innerHTML =
        "<div><span>Inscritos</span><b>" + ec.inscritos + (ec.cupos ? " de " + ec.cupos : "") + "</b>" + (ec.cupos ? "<small>" + Math.max(0, ec.cupos - ec.inscritos) + " lugares libres</small>" : "") + "</div>" +
        "<div><span>Total esperado</span><b>" + din(ec.total) + "</b></div>" +
        "<div><span>Cobrado</span><b>" + din(ec.cobrado) + "</b><small>Falta " + din(ec.saldo) + "</small></div>" +
        '<div><span>Atrasados</span><b class="' + (ec.atrasados ? "neg" : "") + '">' + ec.atrasados + "</b><small>Documentos listos " + docs + "/" + ec.inscritos + "</small></div>" + barra;
      ec.participantes.forEach(function (e) {
        var f = raiz.querySelector('[data-op-part="' + e.i + '"] [data-op-part-num]');
        if (!f) return;
        f.innerHTML = e.cancelado ? '<span class="chip-cobro">Cancelado</span>' + (e.cobrado ? "<small>Pagó " + din(e.cobrado) + "</small>" : "")
          : '<span class="chip-cobro chip-cobro--' + e.estado + '">' + esc(e.atrasado ? "Atrasado " + TE.dinero(e.atrasado, m) : TE.ESTADOS_COBRO[e.estado]) + "</span>" +
            "<small>Pagó " + din(e.cobrado) + " de " + din(e.total) + (e.sinTC ? " · falta tipo de cambio" : "") + "</small>";
        f.parentNode.classList.toggle("cancelado", e.cancelado);
      });
    } else {
      box.innerHTML =
        '<div><span>Total</span><b>' + din(ec.total) + "</b></div>" +
        '<div><span>Cobrado</span><b>' + din(ec.cobrado) + "</b>" + (ec.sinTC ? '<small class="neg">Falta tipo de cambio en ' + ec.sinTC + (ec.sinTC === 1 ? " pago" : " pagos") + "</small>" : "") + "</div>" +
        '<div><span>Falta cobrar</span><b>' + din(ec.saldo) + "</b></div>" +
        '<div><span>Estado</span><b class="chip-cobro chip-cobro--' + ec.estado + '">' + esc(TE.ESTADOS_COBRO[ec.estado]) + "</b>" +
          (ec.atrasado ? '<small>Atrasado ' + din(ec.atrasado) + "</small>" : ec.proximo ? "<small>Próximo: " + din(ec.proximo.monto) + " el " + esc(TE.fecha(ec.proximo.fecha)) + "</small>" : "") + "</div>" + barra;
      var cu = raiz.querySelector("[data-op-cuadra]");
      if (cu) cu.innerHTML = ec.planCuadra ? "" :
        '<p class="op-aviso">El plan suma <b>' + din(ec.sumaPlan) + "</b> y el total es <b>" + din(ec.total) + "</b>. " +
        '<button type="button" class="mini" data-op-cuadrar>Ajustar el último pago</button></p>';
      var wa = raiz.querySelector("[data-op-wa-cobro]");
      if (wa) {
        var cli = clientesEd.filter(function (c) { return c.id === d.interno.cliente_id; })[0];
        var nombre = (cli && cli.nombre) || actual.cliente || "";
        var p = ec.atrasado ? { monto: ec.atrasado, fecha: "" } : ec.proximo;
        var txt = "Hola" + (nombre ? " " + nombre.split(" ")[0] : "") + ", ¿cómo estás? Te escribo de Travel Expert para recordarte " +
          (p ? (ec.atrasado ? "tu pago pendiente de " + TE.dinero(p.monto, m) : "tu próximo pago de " + TE.dinero(p.monto, m) + " del " + TE.fecha(p.fecha)) : "el saldo de " + TE.dinero(ec.saldo, m)) +
          " para tu viaje" + (actual.titulo ? " " + actual.titulo : "") + ". Cualquier duda, aquí estoy.";
        wa.href = TE.linkWA(cli && cli.telefono, txt);
      }
    }
    // Equivalencias de pagos en otra moneda
    raiz.querySelectorAll("[data-op-equiv]").forEach(function (el) {
      var k = el.getAttribute("data-op-equiv").split("."), pago = d.interno[k[0]][+k[1]];
      var e = pago && TE.equivalente(pago, m);
      el.textContent = e === null ? "Escribe el tipo de cambio" : "Equivale a " + TE.dinero(e, m);
      el.classList.toggle("neg", e === null);
    });
    ep.lineas.forEach(function (l) {
      var f = raiz.querySelector('[data-op-prov="' + l.i + '"]');
      if (!f) return;
      f.querySelector("[data-op-pagado]").textContent = TE.dinero(l.pagado, m);
      f.querySelector("[data-op-falta]").textContent = TE.dinero(l.saldo, m);
      f.classList.toggle("pagado", l.saldo <= 0.005 && l.costo > 0);
      f.classList.toggle("vencido", l.vencida);
    });
  }

  /* ---------- Editor por secciones ---------- */
  var seccionActiva = "datos", vistaLista_ = false, vistaPreviaLista = false, tVista = null, tNav = null;
  var SECS_BASE = [
    ["datos", "Datos del viaje", "b-datos", "Nombre, cliente, fechas, viajeros, foto de portada y link."],
    ["secciones", "Qué se muestra", "b-secciones", "Elige qué partes de la cotización aparecen."],
    ["vuelos", "Vuelos", "b-vuelos", "Un vuelo por cada tramo: ida, conexiones y regreso."],
    ["hospedaje", "Hospedaje", "b-hoteles", "Hoteles con fechas, habitación y fotos."],
    ["traslados", "Traslados", "b-traslados", "Del aeropuerto al hotel y de regreso."],
    ["tours", "Tours", "b-tours", "Actividades con fecha, duración y fotos."],
    ["itinerario", "Itinerario", "b-itinerario", "Qué harán cada día, con íconos y bandera."],
    ["incluye", "Qué incluye", "b-incluye", "Lo que incluye y lo que no, una cosa por línea."],
    ["precio", "Precio", "b-precio", "Arma el precio y elige las formas de pago."],
    ["pago", "Pago y vigencia", "b-pago", "Monto para reservar, fechas, información para pagar y términos."],
    ["nota", "Nota personal", "b-nota", "Un mensaje tuyo con letra a mano al final."],
    ["operacion", "Pagos y pendientes", "b-operacion", "Solo para ti: cliente, cobros, pagos a proveedores y check-list del viaje."],
    ["viaje", "Mi viaje (cliente)", "b-viaje", "Cuando compre: un link con sus códigos de reserva, pagos, documentos y contactos."]
  ];
  var SEC_WEB = ["web", "Publicar en la web", "b-web", "Muéstralo en travelexpertgt.com con su precio desde y su página propia."];
  var SECS = SECS_BASE;
  /* Un paquete no tiene cliente, pagos ni Mi viaje; un paquete o una salida en grupo se publican en la web */
  function secsPara(q) {
    if (TE.esPaquete(q)) {
      var l = SECS_BASE.filter(function (s) { return s[0] !== "operacion" && s[0] !== "viaje"; });
      l.splice(1, 0, SEC_WEB);
      return l;
    }
    if (TE.esGrupo(q.datos)) {
      var g = SECS_BASE.slice(), i = g.findIndex(function (s) { return s[0] === "operacion"; });
      g.splice(i, 0, SEC_WEB);
      return g;
    }
    return SECS_BASE;
  }
  var ICO_SEC = {
    datos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    secciones: I.ojo,
    vuelos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>',
    hospedaje: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V6M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="11" r="1.9" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
    traslados: '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H20l5.5 6.2 2.3.9A1.9 1.9 0 0 1 29 12.9V17a1 1 0 0 1-1 1h-1.6M8.6 18H20M4.4 18H3V6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18.3" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="23.3" cy="18.3" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    tours: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 5.8l2.3 6.2-2.3 6.2-2.3-6.2z" fill="currentColor"/></svg>',
    itinerario: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3 9.5h18M8 2.8v3.4M16 2.8v3.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    incluye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    precio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-2.5-1.5L13 21l-1.5-1.5L10 21l-2.5-1.5L6 21zM9 8h6M9 12h6M9 16h3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pago: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M2.5 9.5h19M6 15h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    nota: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M13.5 6.5l4 4" stroke="currentColor" stroke-width="1.9"/></svg>',
    operacion: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M9 4V2.8h6V4M8.5 12.5l2.2 2.2 4.8-4.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    web: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
    viaje: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="16" height="12.5" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M9 7V5.3A1.3 1.3 0 0 1 10.3 4h3.4A1.3 1.3 0 0 1 15 5.3V7M8 7v12.5M16 7v12.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'
  };
  /* Estado de cada sección para el menú: lista, vacía, oculta o le falta algo */
  function estadoSeccion(k) {
    var d = actual.datos, sec = d.secciones || {};
    var cuenta = function (arr, campo) { return (arr || []).filter(function (x) { return campo ? x[campo] : true; }).length; };
    if (k === "datos") {
      var faltan = [!String(actual.titulo || "").trim() && "nombre", !d.destino && "destino", !d.salida && !TE.esPaquete(actual) && "fecha de salida"].filter(Boolean);
      return faltan.length ? { estado: "falta", texto: "Falta: " + faltan.join(", ") } : { estado: "ok" };
    }
    if (k === "secciones") {
      var vis = TE.SECCIONES.filter(function (s) { return sec[s[0]] !== false; }).length;
      return { estado: "ok" };
    }
    if (k === "web") {
      var vw = TE.vistaPaquete(actual), w = TE.webDe(actual);
      if (!w.activo) return { estado: "vacia" };
      if (!vw.desde) return { estado: "falta", texto: "Falta el precio desde" };
      return vw.visible ? { estado: "ok" } : { estado: "falta", texto: "Ya no se ve: revisa las fechas" };
    }
    if (sec[k] === false) return { estado: "oculta", texto: "Oculta para el cliente" };
    var n = 0;
    if (k === "vuelos") n = cuenta(d.vuelos, "origen");
    if (k === "hospedaje") n = cuenta(d.hoteles, "nombre");
    if (k === "traslados") n = cuenta(d.traslados, "trayecto");
    if (k === "tours") n = cuenta(d.tours, "nombre");
    if (k === "itinerario") n = (d.itinerario || []).filter(function (x) { return x.titulo || x.detalle; }).length;
    if (k === "incluye") n = TE.lineasTexto(d.incluye).length;
    if (k === "precio") return TE.totales(d).total ? { estado: "ok" } : { estado: "falta", texto: "Falta el precio" };
    if (k === "pago" && TE.esPaquete(actual) && !(d.pago || {}).vigencia) return { estado: "vacia" };
    if (k === "pago") { var p = d.pago || {}; return p.vigencia ? (p.vigencia < TE.hoyISO() && actual.estado !== "aceptada" ? { estado: "falta", texto: "El precio ya venció" } : { estado: "ok" }) : (p.anticipo_monto || p.anticipo_pct || p.anticipo_viajero || p.formas || p.condiciones ? { estado: "falta", texto: "Falta la vigencia" } : { estado: "vacia" }); }
    if (k === "nota") return d.nota ? { estado: "ok" } : { estado: "vacia" };
    if (k === "viaje") {
      var vj = (d.interno || {}).viaje || {};
      if (vj.activo) return { estado: "ok" };
      return actual.estado === "aceptada" ? { estado: "falta", texto: "Crea el link de su viaje" } : { estado: "vacia" };
    }
    if (k === "operacion") {
      var itO = d.interno || {}, ec = TE.estadoCobro(actual);
      if (ec.estado === "atrasado") return { estado: "falta", texto: "Hay un cobro atrasado" };
      var pend = (itO.checklist || []).filter(function (c) { return !c.hecho; }).length;
      if ((itO.cobros || []).length || (itO.plan || []).length || (itO.checklist || []).length) return { estado: "ok", n: pend || "" };
      return { estado: "vacia" };
    }
    return n ? { estado: "ok", n: n } : { estado: "vacia" };
  }
  function pintarNav() {
    var nav = raiz.querySelector("[data-ed-nav]");
    if (!nav || !actual) return;
    SECS = secsPara(actual);
    nav.innerHTML = SECS.map(function (s) {
      var e = estadoSeccion(s[0]);
      var marca = e.estado === "ok" ? '<i class="ed-nav__marca ed-nav__marca--ok">' + I.ok + "</i>"
        : e.estado === "falta" ? '<i class="ed-nav__marca ed-nav__marca--falta" title="' + esc(e.texto) + '"></i>'
        : e.estado === "oculta" ? '<i class="ed-nav__marca ed-nav__marca--oculta" title="Oculta para el cliente">' + I.ojoNo + "</i>" : "";
      return '<button type="button" class="ed-nav__item ed-nav__item--' + e.estado + (seccionActiva === s[0] ? " activa" : "") + '" data-ir-sec="' + s[0] + '"' + (seccionActiva === s[0] ? ' aria-current="step"' : "") + ">" +
        '<span class="ed-nav__ico">' + ICO_SEC[s[0]] + "</span><span class=\"ed-nav__txt\">" + s[1] + "</span>" +
        (e.n ? '<span class="ed-nav__n">' + e.n + "</span>" : "") + marca + "</button>";
    }).join("");
  }
  function pintarCabSeccion() {
    var cab = raiz.querySelector("[data-sec-cab]");
    if (!cab) return;
    var s = SECS.filter(function (x) { return x[0] === seccionActiva; })[0];
    var ocultable = ["vuelos", "hospedaje", "traslados", "tours", "itinerario", "incluye", "precio", "pago", "nota"].indexOf(s[0]) >= 0;
    var visible = (actual.datos.secciones || {})[s[0]] !== false;
    var e = estadoSeccion(s[0]);
    cab.innerHTML = '<div class="ed-sec-cab__ico">' + ICO_SEC[s[0]] + "</div>" +
      '<div class="ed-sec-cab__txt"><h2>' + s[1] + "</h2><p>" + s[3] + "</p>" +
        (e.estado === "falta" ? '<p class="ed-sec-cab__falta">' + esc(e.texto) + "</p>" : "") + "</div>" +
      (ocultable ? '<label class="interruptor' + (visible ? "" : " interruptor--off") + '"><input type="checkbox" data-ruta="datos.secciones.' + s[0] + '"' + (visible ? " checked" : "") + "><span></span>" +
        "<b>" + (visible ? "Visible para el cliente" : "Oculta para el cliente") + "</b></label>" : "");
    var i = SECS.indexOf(s), ant = SECS[i - 1], sig = SECS[i + 1];
    raiz.querySelector("[data-pasos]").innerHTML =
      (ant ? '<button type="button" class="ed-paso" data-ir-sec="' + ant[0] + '">' + I.atras + "<span><small>Anterior</small>" + ant[1] + "</span></button>" : "<span></span>") +
      (sig ? '<button type="button" class="ed-paso ed-paso--sig" data-ir-sec="' + sig[0] + '"><span><small>Siguiente</small>' + sig[1] + "</span>" + I.atras + "</button>"
        : '<button type="button" class="boton boton--principal" data-guardar>Guardar cotización</button>');
  }
  function irSeccion(k, sinScroll) {
    seccionActiva = k;
    var dI = actual && actual.datos;
    if (k === "incluye" && dI && !TE.lineasTexto(dI.incluye).length && !TE.lineasTexto(dI.no_incluye).length &&
      ((dI.vuelos || []).length || (dI.hoteles || []).length || (dI.tours || []).length || (dI.traslados || []).length)) {
      llenarIncluye("todo");
      setTimeout(function () { toast("Llené Incluye y No incluye con los datos de tu cotización. Revísalo y ajusta lo que quieras."); }, 50);
    }
    SECS.forEach(function (s) {
      var b = document.getElementById(s[2]);
      if (b) b.classList.toggle("activo", s[0] === k);
    });
    pintarNav(); pintarCabSeccion();
    var activo = raiz.querySelector(".ed-nav__item.activa");
    if (activo && activo.scrollIntoView && window.innerWidth < 1000) activo.scrollIntoView({ block: "nearest", inline: "center" });
    if (!sinScroll) {
      var form = raiz.querySelector(".ed-form");
      if (form) window.scrollTo({ top: Math.max(0, form.getBoundingClientRect().top + window.scrollY - (window.innerWidth < 1000 ? 120 : 80)), behavior: "auto" });
    }
    enviarVista(k);
  }
  /* Vista previa: le manda la cotización a la página del cliente dentro del panel */
  function enviarVista(ir) {
    clearTimeout(tVista);
    tVista = setTimeout(function () {
      var fr = raiz.querySelector(".ed-vista iframe");
      if (!fr || !vistaPreviaLista || !actual || actual._ajustes || !fr.contentWindow) return;
      fr.contentWindow.postMessage({ tipo: "te-vista", q: TE.esPaquete(actual) ? TE.vistaPaquete(actual) : TE.vistaCliente(actual), ir: ir || null }, location.origin === "null" ? "*" : location.origin);
    }, ir ? 30 : 380);
  }
  function ajustarVista() {
    var ed = raiz.querySelector(".ed");
    var pant = raiz.querySelector(".ed-vista__pantalla"), fr = pant && pant.querySelector("iframe");
    if (!fr || !ed) return;
    var compu = ed.classList.contains("ed--compu");
    var base = compu ? 1280 : 390;
    var w = pant.clientWidth, h = pant.clientHeight;
    if (!w || !h) return;
    var k = Math.min(1, w / base);
    fr.style.width = base + "px";
    fr.style.height = Math.round(h / k) + "px";
    fr.style.transform = "scale(" + k + ")";
  }
  function marcarCambios() {
    var g = raiz.querySelector("[data-ed-guardado]");
    if (g && sucio) { g.textContent = "Cambios sin guardar"; g.className = "ed-guardado ed-guardado--pendiente"; }
    clearTimeout(tNav);
    tNav = setTimeout(function () { pintarNav(); pintarEstadoWeb(); if (raiz.querySelector("[data-sec-cab]") && document.activeElement && !raiz.querySelector("[data-sec-cab]").contains(document.activeElement)) pintarCabSeccion(); }, 250);
    enviarVista();
  }
  window.addEventListener("message", function (e) {
    var fr = raiz.querySelector(".ed-vista iframe");
    if (!fr || e.source !== fr.contentWindow || !e.data) return;
    if (e.data.tipo === "te-vista-lista") { vistaPreviaLista = true; enviarVista(seccionActiva); }
  });
  window.addEventListener("resize", function () { ajustarVista(); });

  /* Ciudad, país y nombre del aeropuerto debajo del código */
  function infoAeropuerto(c) {
    c = String(c || "").trim().toUpperCase();
    if (!c) return "Escribe el código o la ciudad y elige de la lista.";
    var a = TE.infoIATA && TE.infoIATA(c);
    if (!a) return /^[A-Z]{3}$/.test(c) ? '<span class="aviso-txt">No encuentro ' + esc(c) + ". Revisa el código.</span>" : "Elige un aeropuerto de la lista.";
    return '<b class="iata-ok">' + esc(a.ciudad) + (a.paisNombre ? ", " + esc(a.paisNombre) : "") + "</b>" + (a.nombre ? " · " + esc(a.nombre) : "");
  }
  function pintarVuelos() {
    var v = actual.datos.vuelos;
    document.getElementById("b-vuelos").innerHTML = "<h2>Vuelos</h2>" +
      campo("Ocultar al cliente la aerolínea y el número de vuelo", "datos.ocultar_aerolinea", { tipo: "check" }) +
      '<p class="ayuda">El cliente verá la ruta, las fechas, los horarios y las escalas, pero no con qué aerolínea ni qué vuelo. Tú los sigues viendo aquí.</p>' +
      (v.length ? "" : '<p class="ayuda">Sin vuelos. Agrega uno por cada tramo (ida, regreso, conexiones).</p>') +
      v.map(function (x, i) {
        var r = "datos.vuelos." + i + ".";
        return '<div class="fila"><div class="fila__cab"><strong>Vuelo ' + (i + 1) + "</strong>" + botonesFila("vuelos", i, v.length) + "</div>" +
          '<div class="rejilla rejilla--4">' +
            campo("Tramo", r + "tramo", { ph: "Ida, Regreso, Conexión", sug: "tramo" }) +
            campo("Fecha", r + "fecha", { tipo: "date" }) +
            campo("Aerolínea", r + "aerolinea", { sug: "aerolinea" }) +
            campo("No. de vuelo", r + "vuelo", { ph: "CM 123", extra: ' class="mayus"' }) +
            campo("Sale de (código)", r + "origen", { ph: "GUA", extra: ' maxlength="30" class="mayus"', sug: "iata", ayuda: infoAeropuerto(x.origen) }) +
            campo("Hora de salida", r + "sale", { tipo: "time" }) +
            campo("Llega a (código)", r + "destino", { ph: "MIA", extra: ' maxlength="30" class="mayus"', sug: "iata", ayuda: infoAeropuerto(x.destino) }) +
            campo("Hora de llegada", r + "llega", { tipo: "time" }) +
            campo("Escalas", r + "escalas", { ph: "Directo, 1 escala en…", clase: "ancho-2", sug: "escalas" }) +
            campo("Equipaje", r + "equipaje", { ph: "Maleta de 23 kg + carry-on", clase: "ancho-2", sug: "equipaje" }) +
          "</div></div>";
      }).join("") +
      '<button type="button" class="boton boton--borde boton--chico" data-agregar="vuelos">Agregar vuelo</button>';
  }

  function pintarHoteles() {
    var h = actual.datos.hoteles;
    document.getElementById("b-hoteles").innerHTML = "<h2>Hospedaje</h2>" +
      (h.length ? "" : '<p class="ayuda">Sin hospedaje.</p>') +
      h.map(function (x, i) {
        var r = "datos.hoteles." + i + ".";
        return '<div class="fila"><div class="fila__cab"><strong>Hotel ' + (i + 1) + "</strong>" + botonesFila("hoteles", i, h.length) + "</div>" +
          '<div class="rejilla rejilla--4">' +
            campo("Nombre del hotel", r + "nombre", { clase: "ancho-2", sug: "hotel" }) +
            campo("Ciudad o zona", r + "ciudad", { clase: "ancho-2", sug: "destino" }) +
            campo("Entrada", r + "entrada", { tipo: "date" }) +
            campo("Salida", r + "salida", { tipo: "date" }) +
            campo("Habitaciones", r + "habitacion", { ph: "1 habitación", sug: "habitacion" }) +
            campo("Tipo de habitación", r + "tipo_habitacion", { ph: "Junior suite vista al mar", sug: "tipo_habitacion" }) +
            campo("Alimentación", r + "regimen", { ph: "Todo incluido, desayuno…", clase: "ancho-2", sug: "regimen" }) +
            (TE.opcionesValidas(actual.datos).length > 1 || h.opcion ? campo("¿En qué opción va?", r + "opcion", { tipo: "select", opciones: [["", "En todas las opciones"]].concat(TE.opcionesValidas(actual.datos).map(function (o) { return [o.clave, "Solo en la opción " + o.clave + (o.nombre ? ": " + o.nombre : "")]; })), clase: "ancho-2" }) : "") +
            campo("Link del hotel (opcional)", r + "enlace", { ph: "https://…", clase: "ancho-4" }) +
            campoFotos(r + "fotos", { etiqueta: "Fotos del hotel", clase: "ancho-4", ayuda: "Hasta 8 fotos. La primera es la principal; usa ◀ para cambiar el orden." }) +
          "</div></div>";
      }).join("") +
      '<button type="button" class="boton boton--borde boton--chico" data-agregar="hoteles">Agregar hotel</button>';
  }

  /* Qué ve tu cliente: atajos por tipo de venta y un interruptor por sección */
  var BLOQUE_DE = { vuelos: "b-vuelos", hospedaje: "b-hoteles", traslados: "b-traslados", tours: "b-tours", itinerario: "b-itinerario", incluye: "b-incluye", precio: "b-precio", pago: "b-pago", nota: "b-nota" };
  function pintarSecciones() {
    var sec = actual.datos.secciones;
    document.getElementById("b-secciones").innerHTML = "<h2>Qué ve tu cliente</h2>" +
      '<p class="ayuda">Elige qué secciones aparecen en esta cotización. Lo que apagues no se muestra, no sale en el PDF y no le llega al cliente; tus datos se quedan guardados por si lo vuelves a prender.</p>' +
      '<div class="plantillas"><span>Empezar con:</span>' + TE.PLANTILLAS.map(function (p) {
        var activa = TE.SECCIONES.every(function (s) { return (p[2].indexOf(s[0]) >= 0) === (sec[s[0]] !== false); });
        return '<button type="button" class="plantilla' + (activa ? " activa" : "") + '" data-plantilla="' + p[0] + '">' + p[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="secciones">' + TE.SECCIONES.map(function (s) {
        return '<label class="sec-chip"><input type="checkbox" data-ruta="datos.secciones.' + s[0] + '"' + (sec[s[0]] !== false ? " checked" : "") + "><span>" + s[1] + "</span></label>";
      }).join("") + "</div>";
  }
  function aplicarSecciones() {
    var sec = actual.datos.secciones || {};
    Object.keys(BLOQUE_DE).forEach(function (k) {
      var b = document.getElementById(BLOQUE_DE[k]);
      if (b) b.classList.toggle("bloque--oculto", sec[k] === false);
    });
    raiz.querySelectorAll("[data-plantilla]").forEach(function (b) {
      var p = TE.PLANTILLAS.filter(function (x) { return x[0] === b.getAttribute("data-plantilla"); })[0];
      b.classList.toggle("activa", TE.SECCIONES.every(function (s) { return (p[2].indexOf(s[0]) >= 0) === (sec[s[0]] !== false); }));
    });
  }

  function pintarTraslados() {
    var tr = actual.datos.traslados;
    document.getElementById("b-traslados").innerHTML = "<h2>Traslados</h2>" +
      (tr.length ? "" : '<p class="ayuda">Sin traslados. Si no agregas ninguno, la sección no aparece.</p>') +
      tr.map(function (x, i) {
        var r = "datos.traslados." + i + ".";
        return '<div class="fila"><div class="fila__cab"><strong>Traslado ' + (i + 1) + "</strong>" + botonesFila("traslados", i, tr.length) + "</div>" +
          '<div class="rejilla rejilla--4">' +
            campo("De dónde a dónde", r + "trayecto", { ph: "Aeropuerto de Cancún a tu hotel", clase: "ancho-2", sug: "trayecto" }) +
            campo("Fecha", r + "fecha", { tipo: "date" }) +
            campo("Hora (opcional)", r + "hora", { tipo: "time" }) +
            campo("Tipo", r + "modalidad", { tipo: "select", opciones: [["Privado", "Privado"], ["Compartido", "Compartido"], ["", "Sin especificar"]] }) +
            campo("Detalle (opcional)", r + "detalle", { ph: "Te esperan con un letrero con tu nombre", clase: "ancho-3c", sug: "detalle_traslado" }) +
          "</div></div>";
      }).join("") +
      '<button type="button" class="boton boton--borde boton--chico" data-agregar="traslados">Agregar traslado</button>';
  }

  function pintarTours() {
    var to = actual.datos.tours;
    document.getElementById("b-tours").innerHTML = "<h2>Tours</h2>" +
      '<div class="biblio-barra"><button type="button" class="boton boton--borde boton--chico" data-biblio-abrir>' + I.libro + "<span>Agregar de mis tours</span></button>" +
        '<span class="ayuda">Tus tours guardados y los que ya cotizaste antes. Así no empiezas de cero.</span></div>' +
      (to.length ? "" : '<p class="ayuda">Sin tours. Si no agregas ninguno, la sección no aparece.</p>') +
      to.map(function (x, i) {
        var r = "datos.tours." + i + ".";
        return '<div class="fila"><div class="fila__cab"><strong>Tour ' + (i + 1) + "</strong>" + botonesFila("tours", i, to.length) + "</div>" +
          '<div class="rejilla rejilla--4">' +
            campo("Nombre del tour", r + "nombre", { ph: "Isla Mujeres en catamarán", clase: "ancho-2", sug: "tour" }) +
            campo("Fecha", r + "fecha", { tipo: "date" }) +
            campo("Duración", r + "duracion", { ph: "Día completo, 4 horas…", sug: "duracion" }) +
            campo("Qué incluye o qué harán", r + "detalle", { tipo: "textarea", filas: 2, clase: "ancho-4" }) +
            campoFotos(r + "fotos", { etiqueta: "Fotos del tour", clase: "ancho-4" }) +
          "</div>" +
          '<div class="fila__pie"><button type="button" class="mini" data-biblio-guardar="' + i + '">' + I.libro + (x.biblioteca_id ? "Actualizar en mis tours" : "Guardar en mis tours") + "</button></div></div>";
      }).join("") +
      '<button type="button" class="boton boton--borde boton--chico" data-agregar="tours">Agregar tour</button>';
  }

  function pintarItinerario() {
    var it = actual.datos.itinerario;
    var d = actual.datos;
    var nDias = d.salida && d.regreso ? TE.noches(d.salida, d.regreso) + 1 : 0;
    var vacios = it.filter(function (x) { return !String(x.titulo || "").trim() || !String(x.detalle || "").trim(); }).length;
    document.getElementById("b-itinerario").innerHTML = "<h2>Itinerario día a día</h2>" +
      (nDias && (!it.length || vacios || it.length < nDias)
        ? '<div class="llenar"><div><strong>' + (it.length ? "Completa los días que faltan" : "Arma el itinerario en un clic") + "</strong>" +
            "<span>Uso tus vuelos, hotel, traslados y tours para escribir cada día. Lo que ya escribiste no se toca.</span></div>" +
            '<button type="button" class="boton boton--principal boton--chico" data-llenar-itinerario>' + (it.length ? "Completar " + Math.max(vacios, nDias - it.length) + (Math.max(vacios, nDias - it.length) === 1 ? " día" : " días") : "Armar " + nDias + " días") + "</button></div>"
        : "") +
      (it.length || nDias ? "" : '<p class="ayuda">Sin itinerario. Pon las fechas de salida y regreso en Datos del viaje y te lo armo, o agrega los días a mano.</p>') +
      it.map(function (x, i) {
        var r = "datos.itinerario." + i + ".";
        var f = d.salida ? " (" + TE.fecha(TE.sumarDias(d.salida, i), true) + ")" : "";
        return '<div class="fila fila--dia"><div class="fila__cab"><strong>Día ' + (i + 1) + f + "</strong>" +
          '<button type="button" class="mini mini--sugerir" data-ideas-dia="' + i + '">Ideas para este día</button>' + botonesFila("itinerario", i, it.length) + "</div>" +
          '<div class="rejilla">' +
            campo("Título del día", r + "titulo", { clase: "ancho-3", sug: "dia_titulo" }) +
            campo("Detalle", r + "detalle", { tipo: "textarea", filas: 2, clase: "ancho-3" }) +
            campo("Bandera del día", r + "pais", { tipo: "select", opciones: opcionesPais(i) }) +
          "</div>" + etiquetasAdmin(i) +
          (String(x.titulo || "").trim() && String(x.detalle || "").trim() ? '<div class="fila__pie"><button type="button" class="mini" data-guardar-dia="' + i + '">' + I.libro + "Guardar en mis días</button></div>" : "") + "</div>";
      }).join("") +
      '<div class="botones-fila">' +
        '<button type="button" class="boton boton--borde boton--chico" data-agregar="itinerario">Agregar día</button>' +
      "</div>";
  }

  /* Qué incluye: se arma con los datos de la cotización y tus textos fijos de Ajustes */
  function pintarIncluye() {
    document.getElementById("b-incluye").innerHTML = "<h2>Qué incluye</h2>" +
      '<div class="llenar llenar--suave"><div><strong>Llénalo con tu cotización</strong>' +
        "<span>Vuelos, equipaje, noches de hotel, traslados y tours, más tus líneas fijas de Ajustes. Al escribir te sugiero más líneas.</span></div>" +
        '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-llenar-incluye="agregar">Agregar lo que falta</button>' +
        '<button type="button" class="boton-texto" data-llenar-incluye="todo">Volver a armar</button></div></div>' +
      '<div class="rejilla">' +
        campo("Incluye", "datos.incluye", { tipo: "textarea", filas: 9, ayuda: "Una cosa por línea.", clase: "ancho-15", sug: "incluye", lineas: true }) +
        campo("No incluye", "datos.no_incluye", { tipo: "textarea", filas: 9, ayuda: "Una cosa por línea.", clase: "ancho-15", sug: "no_incluye", lineas: true }) +
      "</div>";
  }
  function llenarIncluye(modo) {
    var d = actual.datos, g = TE.generarIncluye(d, ajustesEd || TE.copiaAjustes());
    if (modo === "todo") { d.incluye = g.incluye; d.no_incluye = g.no_incluye; }
    else {
      var juntar = function (a, b) {
        var ya = {}; TE.lineasTexto(a).forEach(function (l) { ya[l.toLowerCase()] = 1; });
        return TE.lineasTexto(a).concat(TE.lineasTexto(b).filter(function (l) { return !ya[l.toLowerCase()]; })).join("\n");
      };
      d.incluye = juntar(d.incluye, g.incluye); d.no_incluye = juntar(d.no_incluye, g.no_incluye);
    }
    sucio = true; pintarIncluye(); marcarCambios();
  }

  /* ---------- Pago y vigencia ---------- */
  var MODOS_RESERVA = [["", "Sin reserva (paga todo de una vez)"], ["pct", "Un porcentaje del total"], ["viajero", "Un monto por viajero"], ["monto", "Un monto fijo"]];
  function modoReserva(p) {
    if (p.reserva_modo != null) return p.reserva_modo;
    return +p.anticipo_pct > 0 ? "pct" : +p.anticipo_viajero > 0 ? "viajero" : +p.anticipo_monto > 0 ? "monto" : "";
  }
  function pintarPago() {
    var b = document.getElementById("b-pago");
    if (!b) return;
    var d = actual.datos, p = d.pago = d.pago || {}, m = d.precios.moneda, modo = modoReserva(p);
    p.reserva_modo = modo;
    var sim = m === "GTQ" ? "Q" : "$";
    var chips = function (attr, lista, actualV) {
      return '<div class="chips-rapidos">' + lista.map(function (c) {
        var on = actualV != null && String(actualV) === String(c[0]);
        return '<button type="button" class="mini' + (on ? " mini--activo" : "") + '" ' + attr + '="' + c[0] + '"' + (on ? ' aria-pressed="true"' : "") + ">" + c[1] + "</button>";
      }).join("") + "</div>";
    };
    var valorReserva = modo === "pct" ? campo("Porcentaje del total", "datos.pago.anticipo_pct", { tipo: "number", num: true, ph: "30", extra: ' min="1" max="99" step="1"' }) + chips("data-reserva-valor", [[20, "20 %"], [30, "30 %"], [50, "50 %"]], p.anticipo_pct)
      : modo === "viajero" ? campo("Por viajero (" + m + ")", "datos.pago.anticipo_viajero", { tipo: "number", num: true, ph: "200" }) + chips("data-reserva-valor", [[100, sim + "100"], [200, sim + "200"], [300, sim + "300"]], p.anticipo_viajero)
      : modo === "monto" ? campo("Monto (" + m + ")", "datos.pago.anticipo_monto", { tipo: "number", num: true, ph: "Ej: 1000" }) : "";
    b.innerHTML = "<h2>Pago y vigencia</h2>" +
      '<div class="pago-rapido">' +
        '<div class="pago-rapido__bloque"><h3>Para reservar</h3>' +
          campo("Cuánto paga tu cliente para reservar", "datos.pago.reserva_modo", { tipo: "select", opciones: MODOS_RESERVA, sinEtiqueta: true }) + valorReserva +
          '<p class="ayuda">En Travel Cuotas es el primer pago. El % y el monto por viajero se ajustan solos si cambia el precio.</p></div>' +
        '<div class="pago-rapido__bloque"><h3>Fecha límite de pago</h3>' +
          campo("Fecha límite de pago", "datos.pago.fecha_limite", { tipo: "date", sinEtiqueta: true }) +
          chips("data-limite-dias", [[15, "15 días antes de salir"], [30, "30 días antes"], [45, "45 días antes"]], p.limite_dias) +
          '<p class="ayuda" data-limite-ayuda>' + (+p.limite_dias > 0 ? "Se mueve sola si cambias la fecha de salida (" + p.limite_dias + " días antes)." : "Elige un atajo o pon la fecha a mano.") + "</p></div>" +
        '<div class="pago-rapido__bloque"><h3>Precio válido hasta</h3>' +
          campo("Precio válido hasta", "datos.pago.vigencia", { tipo: "date", sinEtiqueta: true }) +
          chips("data-vigencia-dias", [[3, "3 días"], [7, "7 días"], [15, "15 días"], ["limite", "Hasta la fecha límite"]]) +
          '<p class="ayuda">Después, la cotización muestra que venció y ya no se puede aceptar en línea.</p></div>' +
      "</div>" +
      '<div class="pago-resumen" data-pago-resumen></div>' +
      '<div class="rejilla">' +
        campo("Información para pagar en efectivo o transferencia", "datos.pago.formas", { tipo: "textarea", filas: 3, ph: "Ej: Transferencia o depósito a Banco X, cuenta monetaria…", clase: "ancho-3" }) +
        campo("Términos y condiciones", "datos.pago.condiciones", { tipo: "textarea", filas: 7, clase: "ancho-3", ayuda: "Uno por línea. El cliente los ve en una sección desplegable. Los de cada cotización nueva salen de tus Ajustes de pago." }) +
      "</div>";
    refrescarResumenPago();
  }
  /* Resumen en vivo: precio, reserva, saldo pendiente y fechas, con avisos si algo no cuadra */
  function refrescarResumenPago() {
    var box = raiz.querySelector("[data-pago-resumen]");
    if (!box || !actual || actual._ajustes) return;
    var d = actual.datos, p = d.pago || {}, m = d.precios.moneda, hoy = TE.hoyISO();
    var base = TE.preciosPorForma(d).base || 0;
    var din = function (n) { return esc(TE.dinero(n, m)); };
    if (!base) { box.innerHTML = '<p class="ayuda">Cuando tengas el precio, aquí ves cuánto paga tu cliente para reservar y cuánto queda pendiente.</p>'; return; }
    var reserva = TE.montoReserva(d, base), saldo = Math.max(0, base - reserva);
    var dias = function (iso) { var n = TE.noches(hoy, iso); return iso < hoy ? -TE.noches(iso, hoy) : n; };
    var filas = [
      ["Precio en efectivo o transferencia", din(base) + (TE.opcionesValidas(d).length > 1 ? " <small>opción A</small>" : "")],
      ["Para reservar", reserva ? din(reserva) + (modoReserva(p) === "pct" ? " <small>" + (+p.anticipo_pct) + " %</small>" : modoReserva(p) === "viajero" ? " <small>" + din(+p.anticipo_viajero) + " × " + (TE.viajeros(d) || 1) + "</small>" : "") : "<small>Sin reserva: paga el total</small>"],
      ["Saldo pendiente", "<b>" + din(reserva ? saldo : base) + "</b>" + (p.fecha_limite ? " <small>a más tardar el " + esc(TE.fechaLarga(p.fecha_limite)) + "</small>" : "")],
      ["Precio válido", p.vigencia ? esc(TE.fechaLarga(p.vigencia)) + " <small>" + (dias(p.vigencia) < 0 ? "ya venció" : dias(p.vigencia) === 0 ? "vence hoy" : "quedan " + dias(p.vigencia) + " días") + "</small>" : "<small>Sin fecha</small>"]
    ];
    var avisos = [];
    if (+p.anticipo_monto > 0 && +p.anticipo_monto >= base) avisos.push("El monto para reservar es igual o mayor que el precio: tu cliente no verá reserva.");
    if (p.fecha_limite && d.salida && p.fecha_limite > d.salida) avisos.push("La fecha límite de pago es después de la salida.");
    if (p.fecha_limite && p.fecha_limite < hoy) avisos.push("La fecha límite de pago ya pasó.");
    if (p.vigencia && p.vigencia < hoy) avisos.push("El precio ya venció: cambia la vigencia antes de enviarla.");
    if (p.vigencia && p.fecha_limite && p.vigencia > p.fecha_limite) avisos.push("El precio sigue vigente después de la fecha límite de pago.");
    if (!p.vigencia) avisos.push("Falta la fecha hasta la que vale el precio.");
    box.innerHTML = '<dl class="pago-resumen__filas">' + filas.map(function (f) { return "<div><dt>" + f[0] + "</dt><dd>" + f[1] + "</dd></div>"; }).join("") + "</dl>" +
      (avisos.length ? '<ul class="pago-resumen__avisos">' + avisos.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "");
  }

  function norm(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }

  /* Si escribiste una ciudad ("cancun") en vez del código, al salir del campo se pone el código */
  function normalizarIATA(el) {
    var v = String(el.value || "").trim().toUpperCase();
    if (!v) return;
    if (!(/^[A-Z]{3}$/.test(v) && TE.infoIATA(v))) {
      var hallado = TE.buscarAeropuertos(v, 1)[0];
      if (!hallado) return;
      v = hallado.codigo;
    }
    el.value = v;
    asignar(actual, el.getAttribute("data-ruta"), v);
    var ay = el.closest(".campo").querySelector(".ayuda"); if (ay) ay.innerHTML = infoAeropuerto(v);
    // El primer destino que pongas llena "Destino" si estaba vacío
    var d = actual.datos;
    if (!String(d.destino || "").trim() && /^datos\.vuelos\.0\.destino$/.test(el.getAttribute("data-ruta"))) {
      var a = TE.infoIATA(v);
      d.destino = a.ciudad + (a.paisNombre ? ", " + a.paisNombre : "");
      var cd = raiz.querySelector('[data-ruta="datos.destino"]'); if (cd) cd.value = d.destino;
      toast("Puse " + d.destino + " como destino del viaje.");
    }
    sucio = true;
  }

  /* Plan de pagos al confirmar el viaje: reserva + saldo (o un solo pago), si aún no hay */
  function planAutomatico(d) {
    var it = d.interno = d.interno || {};
    if ((it.plan || []).length || TE.esGrupo(d)) return false;
    var total = +it.total_acordado > 0 ? +it.total_acordado : TE.totales(d).total;
    if (!total) return false;
    it.plan = TE.generarPlanMonto(d, total, TE.montoReserva(d, total) ? "reserva" : "unico");
    return it.plan.length > 0;
  }

  /* Calculadora: una línea de costo por cada vuelo, hotel, traslado y tour de la cotización */
  function cargarCostos() {
    var d = actual.datos, it = d.interno, n = TE.viajeros(d) || 1, ya = {}, nuevos = [];
    (it.costos || []).forEach(function (l) { ya[norm(l.concepto)] = 1; });
    var poner = function (l) { if (!ya[norm(l.concepto)]) { ya[norm(l.concepto)] = 1; nuevos.push(Object.assign({ proveedor: "", cantidad: 1, unitario: "", factura: "pendiente", factura_no: "" }, l)); } };
    var vuelos = (d.vuelos || []).filter(function (v) { return v.origen && v.destino; });
    if (vuelos.length) {
      var ruta = [String(vuelos[0].origen).toUpperCase()];
      vuelos.forEach(function (v) { var o = String(v.origen).toUpperCase(), de = String(v.destino).toUpperCase(); if (o !== ruta[ruta.length - 1]) ruta.push(o); ruta.push(de); });
      var aerolineas = vuelos.map(function (v) { return v.aerolinea; }).filter(function (a, i, arr) { return a && arr.indexOf(a) === i; });
      poner({ proveedor: aerolineas.join(" / "), concepto: "Boletos aéreos " + ruta.join("–"), cantidad: n });
    }
    (d.hoteles || []).filter(function (h) { return h.nombre; }).forEach(function (h) {
      var no = TE.noches(h.entrada, h.salida);
      poner({ concepto: "Hospedaje " + h.nombre + (no ? " (" + no + (no === 1 ? " noche" : " noches") + ")" : "") + (h.opcion ? " · opción " + h.opcion : "") });
    });
    (d.traslados || []).filter(function (t) { return t.trayecto; }).forEach(function (t) { poner({ concepto: "Traslado: " + t.trayecto }); });
    (d.tours || []).filter(function (t) { return t.nombre; }).forEach(function (t) {
      var b = toursBiblio.filter(function (x) { return x.id === t.biblioteca_id; })[0];
      var usar = b && +b.costo > 0 && (b.moneda || d.precios.moneda) === d.precios.moneda;
      poner({ proveedor: usar ? b.proveedor || "" : "", concepto: "Tour: " + t.nombre, cantidad: n, unitario: usar ? +b.costo : "" });
    });
    if (!nuevos.length) { toast(vuelos.length || (d.hoteles || []).length ? "Ya están todos en tu calculadora." : "Primero agrega vuelos, hoteles, traslados o tours."); return; }
    it.costos = (it.costos || []).concat(nuevos);
    sucio = true; pintarPrecio(); marcarCambios();
    var vacio = Array.prototype.filter.call(raiz.querySelectorAll('#b-precio [data-ruta$=".unitario"]'), function (x) { return /costos/.test(x.dataset.ruta) && !x.value; })[0];
    if (vacio) vacio.focus();
    toast("Agregué " + nuevos.length + (nuevos.length === 1 ? " costo" : " costos") + ". Solo pon cuánto te cobra cada proveedor.");
  }

  /* ---------- Mis tours: guardarlos y jalarlos a cualquier cotización ---------- */
  function diaLibreParaTour(d) {
    if (!d.salida || !d.regreso) return "";
    var n = TE.noches(d.salida, d.regreso);
    for (var k = 1; k < n; k++) {
      var f = TE.sumarDias(d.salida, k);
      if (!(d.tours || []).some(function (t) { return t.fecha === f; }) && !(d.vuelos || []).some(function (v) { return v.fecha === f; })) return f;
    }
    return "";
  }
  function toursParaElegir() {
    var d = actual.datos, dest = norm(TE.ciudadViaje(d)), out = [], vistos = {};
    toursBiblio.forEach(function (t) {
      vistos[norm(t.nombre)] = 1;
      out.push({ t: t, guardado: true, mismo: !!(dest && norm(t.destino).indexOf(dest) >= 0) });
    });
    (cache || []).forEach(function (q) {
      if (!q.datos || q.id === actual.id) return;
      var qd = q.datos, mismo = !!(dest && norm(TE.ciudadViaje(qd)) === dest);
      (qd.tours || []).forEach(function (t) {
        if (!t.nombre || vistos[norm(t.nombre)]) return;
        vistos[norm(t.nombre)] = 1;
        out.push({ t: Object.assign({ destino: TE.ciudadViaje(qd) }, t), de: q.titulo, mismo: mismo });
      });
    });
    return out.sort(function (a, b) { return (b.mismo - a.mismo) || (b.guardado ? 1 : 0) - (a.guardado ? 1 : 0) || String(a.t.nombre).localeCompare(String(b.t.nombre)); });
  }
  function agregarTour(t, bibId) {
    var d = actual.datos, extra = "";
    d.tours.push({ nombre: t.nombre || "", fecha: diaLibreParaTour(d), duracion: t.duracion || "", detalle: t.detalle || "", fotos: (t.fotos || []).slice(), biblioteca_id: bibId || "" });
    if (TE.esCalculadora(d) && +t.costo > 0 && (t.moneda || d.precios.moneda) === d.precios.moneda) {
      d.interno.costos.push({ proveedor: t.proveedor || "", concepto: "Tour: " + t.nombre, cantidad: TE.viajeros(d) || 1, unitario: +t.costo, factura: "pendiente", factura_no: "" });
      extra = " y su costo en tu calculadora";
      pintarPrecio();
    }
    sucio = true; pintarTours(); if (d.itinerario.length) pintarItinerario(); marcarCambios();
    return extra;
  }
  function abrirBiblioteca() {
    if (!TE.panelVistas || !TE.panelVistas.hoja) return;
    var lista = toursParaElegir();
    var dest = TE.ciudadViaje(actual.datos);
    var cuerpo = (lista.length
      ? '<label class="buscar buscar--hoja">' + I.buscar + '<input type="search" data-biblio-buscar placeholder="Buscar por nombre o destino" aria-label="Buscar tour"></label>' +
        '<ul class="biblio">' + lista.map(function (x, k) {
          var t = x.t, foto = (t.fotos || [])[0];
          return '<li class="biblio__item" data-biblio-txt="' + esc(norm([t.nombre, t.destino, t.detalle].join(" "))) + '">' +
            (foto ? '<img src="' + esc(foto) + '" alt="" loading="lazy">' : '<span class="biblio__sin" aria-hidden="true">' + I.libro + "</span>") +
            '<div class="biblio__txt"><strong>' + esc(t.nombre) + "</strong>" +
              "<small>" + esc([t.destino, t.duracion, x.guardado ? (+t.costo > 0 ? "costo " + TE.dinero(+t.costo, t.moneda || actual.datos.precios.moneda) + " c/u" : "") : "de " + (x.de || "otra cotización")].filter(Boolean).join(" · ")) + "</small>" +
              (t.detalle ? "<p>" + esc(String(t.detalle).slice(0, 110)) + (String(t.detalle).length > 110 ? "…" : "") + "</p>" : "") + "</div>" +
            '<div class="biblio__acc"><button type="button" class="mini" data-hoja-accion="agregar|' + k + '">Agregar</button>' +
              (x.guardado ? '<button type="button" class="mini mini--quitar" data-hoja-accion="quitar|' + k + '">Quitar</button>' : '<span class="biblio__etq">ya cotizado</span>') + "</div></li>";
        }).join("") + "</ul>" +
        '<p class="ayuda" data-biblio-nada hidden>Ningún tour coincide.</p>'
      : '<p class="ayuda">Aún no tienes tours guardados. En cada tour de tus cotizaciones tienes el botón <b>Guardar en mis tours</b>: lo que guardes aparece aquí para jalarlo con un clic.</p>');
    TE.panelVistas.hoja({
      titulo: "Mis tours" + (dest ? " · " + dest + " primero" : ""), ok: "Listo", cuerpo: cuerpo,
      alGuardar: function () { return true; },
      alAbrir: function (form) {
        var b = form.querySelector("[data-biblio-buscar]");
        if (b) b.addEventListener("input", function () {
          var q = norm(b.value), hay = 0;
          form.querySelectorAll("[data-biblio-txt]").forEach(function (li) { var ok = !q || li.getAttribute("data-biblio-txt").indexOf(q) >= 0; li.hidden = !ok; if (ok) hay++; });
          form.querySelector("[data-biblio-nada]").hidden = !!hay;
        });
      },
      alAccion: async function (acc, form, btn) {
        var partes = acc.split("|"), x = lista[+partes[1]];
        if (!x) return;
        if (partes[0] === "agregar") {
          var extra = agregarTour(x.t, x.guardado ? x.t.id : "");
          btn.textContent = "Agregado ✓"; btn.disabled = true;
          toast("Agregué “" + x.t.nombre + "”" + extra + ".");
        }
        if (partes[0] === "quitar") {
          if (btn.getAttribute("data-seguro") !== "1") { btn.setAttribute("data-seguro", "1"); btn.textContent = "¿Seguro?"; return; }
          try {
            await TE.db.reg.eliminar("tours", x.t.id);
            toursBiblio = toursBiblio.filter(function (b) { return b.id !== x.t.id; });
            btn.closest("li").remove();
            toast("Quitado de tus tours. Las cotizaciones que lo usan no cambian.");
          } catch (err) { toast(err.message || "No se pudo quitar.", "error"); }
        }
      }
    });
  }
  async function guardarEnBiblioteca(i) {
    var d = actual.datos, x = d.tours[i];
    if (!x || !String(x.nombre || "").trim()) { toast("Ponle nombre al tour antes de guardarlo.", "error"); return; }
    var previo = toursBiblio.filter(function (b) { return b.id === x.biblioteca_id; })[0];
    var linea = ((d.interno || {}).costos || []).filter(function (l) { return norm(l.concepto).indexOf(norm(x.nombre)) >= 0 && +l.unitario > 0; })[0];
    var obj = Object.assign({}, previo || {}, {
      nombre: x.nombre.trim(), destino: TE.ciudadViaje(d) || (previo && previo.destino) || "", duracion: x.duracion || "", detalle: x.detalle || "", fotos: (x.fotos || []).slice()
    });
    if (linea) { obj.proveedor = linea.proveedor || ""; obj.costo = +linea.unitario; obj.moneda = d.precios.moneda; }
    try {
      var g = await TE.db.reg.guardar("tours", obj);
      x.biblioteca_id = g.id;
      toursBiblio = [g].concat(toursBiblio.filter(function (b) { return b.id !== g.id; }));
      sucio = true; pintarTours(); marcarCambios();
      toast((previo ? "Actualicé “" : "Guardé “") + g.nombre + "” en tus tours" + (linea ? ", con su proveedor y costo" : "") + ". Lo encuentras en “Agregar de mis tours”.");
    } catch (err) { console.error(err); toast(err.message || "No se pudo guardar el tour.", "error"); }
  }

  /* ---------- Mi viaje: link para el cliente que ya compró ---------- */
  /* ---------- Publicar en la web (paquetes y salidas en grupo) ---------- */
  function pintarWeb() {
    var b = document.getElementById("b-web");
    if (!b || !actual) return;
    if (!TE.esPaquete(actual) && !TE.esGrupo(actual.datos)) { b.innerHTML = ""; return; }
    var w = TE.webDe(actual), d = actual.datos, grupo = !TE.esPaquete(actual);
    var m = (d.precios && d.precios.moneda) || "USD";
    var calc = grupo ? TE.precioGrupo(d) : Math.round(TE.totales(d).total / (TE.viajeros(d) || 1) * 100) / 100;
    b.innerHTML = '<h2>Publicar en la web</h2>' +
      '<div class="web-pub">' +
        campo("Mostrar en la web", "datos.interno.web.activo", { tipo: "check" }) +
        '<div class="rejilla">' +
          campo("Precio desde, por persona", "datos.interno.web.desde", { tipo: "number", num: true, ph: calc ? String(calc) : "Ej: 899",
            ayuda: "Sale en la tarjeta como “Desde " + esc(m) + " …”." + (calc ? " Si lo dejas vacío uso " + esc(TE.dinero(calc, m)) + (grupo ? ", el precio por persona del grupo." : ", el precio de tu cotización entre " + (TE.viajeros(d) || 1) + " viajeros.") : "") }) +
          campo("Ocultar solo el", "datos.interno.web.ocultar_el", { tipo: "date", ayuda: grupo ? "Opcional. Una salida en grupo se oculta sola el día que sale." : "Opcional. Útil cuando el precio tiene vigencia." }) +
          campo("Orden en la web", "datos.interno.web.orden", { tipo: "number", num: true, ph: "1", ayuda: "El 1 sale primero." }) +
          campo("Frase para la tarjeta", "datos.interno.web.frase", { clase: "ancho-3", ph: grupo ? "Ej: Salida desde Guatemala con tour leader" : "Ej: Hotel todo incluido, vuelos y dos tours", ayuda: "Una línea corta. El resto de la información sale de las demás secciones." }) +
        "</div>" +
        (grupo ? '<p class="ayuda">Los lugares libres se calculan con los cupos y los participantes que registras en Pagos y pendientes.</p>' : '<p class="ayuda">La foto, el día a día, el hotel, los vuelos y lo que incluye salen de las demás secciones de este paquete.</p>') +
        '<div class="web-estado" data-web-estado></div>' +
      "</div>";
    pintarEstadoWeb();
  }
  function pintarEstadoWeb() {
    var caja = raiz.querySelector("[data-web-estado]");
    if (!caja || !actual) return;
    var v = TE.vistaPaquete(actual), w = TE.webDe(actual);
    var motivo = !w.activo ? "No se muestra en la web." : !actual.slug && !actual.titulo ? "Ponle nombre y guarda." :
      v.visible ? (TE.esPaquete(actual) ? "Su página está activa. Los paquetes no salen en la página principal: comparte su link (por ejemplo en Instagram)." : "Se ve en Próximas salidas" + (v.libres === 0 ? ", como Agotado." : ".")) :
      w.ocultar_el && w.ocultar_el < TE.hoyISO() ? "Ya no se ve: la fecha para ocultarlo pasó." : "Ya no se ve: la fecha de salida pasó.";
    caja.className = "web-estado" + (v.visible ? " web-estado--ok" : "");
    caja.innerHTML = "<p><b>" + esc(motivo) + "</b>" + (v.visible && v.libres != null ? " Quedan " + v.libres + " de " + v.cupos + " lugares." : "") + (v.visible && !v.desde ? " Falta el precio desde." : "") + "</p>" +
      (actual.slug ? '<div class="web-estado__acc"><button type="button" class="boton boton--borde boton--chico" data-ver-web>' + I.abrir + "Ver en la web</button>" +
        '<button type="button" class="boton boton--borde boton--chico" data-copiar-web>' + I.link + "Copiar link</button></div>" : "") +
      (sucio ? '<p class="ayuda">Guarda para que los cambios lleguen a la web.</p>' : "");
  }

  function pintarViaje() {
    var b = document.getElementById("b-viaje");
    if (!b || !actual || actual._ajustes) return;
    var d = actual.datos, v = (d.interno || {}).viaje || {};
    var codigo = function (c) { return String(c || "").toUpperCase(); };
    if (!v.activo) {
      b.innerHTML = "<h2>Mi viaje</h2>" +
        '<div class="llenar"><div><strong>' + (v.token ? "El link de Mi viaje está desactivado" : "Crea el link de su viaje") + "</strong>" +
          "<span>Un link distinto al de la cotización, para cuando ya compró: sus vuelos con código de reserva, hotel, traslados, tours, itinerario, lo que lleva pagado, documentos y a quién llamar. Tú decides qué códigos y documentos pones." +
          (actual.estado === "aceptada" ? "" : " Normalmente se crea cuando la cotización ya está Aceptada.") + "</span></div>" +
          '<button type="button" class="boton boton--principal boton--chico" data-viaje-activar>' + (v.token ? "Activar de nuevo" : "Crear link de Mi viaje") + "</button></div>";
      return;
    }
    var r = function (lista, i) { return "datos." + lista + "." + i + "."; };
    var vuelos = (d.vuelos || []).map(function (x, i) {
      return x.origen || x.destino ? '<div class="reserva"><p class="reserva__tit">' + esc(codigo(x.origen) + " → " + codigo(x.destino)) + "<small>" + esc([x.aerolinea, x.vuelo, x.fecha ? TE.fecha(x.fecha, true) : ""].filter(Boolean).join(" · ")) + "</small></p>" +
        '<div class="rejilla">' + campo("Código de reserva (localizador)", r("vuelos", i) + "localizador", { ph: "Ej: ABC123", extra: ' class="mayus" maxlength="12"',
          ayuda: i === 0 && (d.vuelos || []).length > 1 ? '<button type="button" class="boton-texto" data-viaje-mismo-pnr>Usar este código en todos los vuelos</button>' : "" }) +
        campo("Asientos (opcional)", r("vuelos", i) + "asientos", { ph: "Ej: 14A, 14B", clase: "ancho-2" }) + "</div></div>" : "";
    }).join("");
    var hoteles = (d.hoteles || []).map(function (x, i) {
      return x.nombre ? '<div class="reserva"><p class="reserva__tit">' + esc(x.nombre) + (x.opcion ? " <small>opción " + esc(x.opcion) + "</small>" : "") + "<small>" + esc([x.entrada ? TE.fecha(x.entrada) : "", x.salida ? TE.fecha(x.salida) : ""].filter(Boolean).join(" – ")) + "</small></p>" +
        '<div class="rejilla">' + campo("No. de confirmación", r("hoteles", i) + "confirmacion", { ph: "Ej: 84512367" }) +
        campo("Dirección", r("hoteles", i) + "direccion", { ph: "Para abrirla en el mapa" }) + campo("Teléfono del hotel", r("hoteles", i) + "telefono", { tipo: "tel" }) + "</div></div>" : "";
    }).join("");
    var traslados = (d.traslados || []).map(function (x, i) {
      return x.trayecto ? '<div class="reserva"><p class="reserva__tit">' + esc(x.trayecto) + "<small>" + esc([x.fecha ? TE.fecha(x.fecha) : "", x.hora].filter(Boolean).join(" · ")) + "</small></p>" +
        '<div class="rejilla">' + campo("Empresa o contacto", r("traslados", i) + "contacto", { ph: "Quién lo recoge", clase: "ancho-2" }) + campo("Teléfono", r("traslados", i) + "telefono", { tipo: "tel" }) + "</div></div>" : "";
    }).join("");
    var tours = (d.tours || []).map(function (x, i) {
      return x.nombre ? '<div class="reserva"><p class="reserva__tit">' + esc(x.nombre) + "<small>" + esc(x.fecha ? TE.fecha(x.fecha, true) : "") + "</small></p>" +
        '<div class="rejilla">' + campo("Punto de encuentro y hora", r("tours", i) + "encuentro", { ph: "Ej: Lobby del hotel a las 7:00", clase: "ancho-2" }) + campo("Teléfono del operador", r("tours", i) + "telefono", { tipo: "tel" }) + "</div></div>" : "";
    }).join("");
    var docs = (v.documentos || []);
    var link = v.token ? TE.linkViaje(v.token) : "";
    b.innerHTML = "<h2>Mi viaje</h2>" +
      '<div class="viaje-link"><div class="viaje-link__txt"><strong>Link de Mi viaje</strong><span>' + esc(link) + "</span>" +
        '<small>Al guardar, tu cliente ve los cambios en ese link. Está separado del link de la cotización.</small></div>' +
        '<div class="botones-fila"><button type="button" class="boton boton--principal boton--chico" data-viaje-wa>' + I.wa + "<span>Enviar por WhatsApp</span></button>" +
          '<button type="button" class="boton boton--borde boton--chico" data-viaje-copiar>' + I.link + "<span>Copiar</span></button>" +
          '<button type="button" class="boton boton--borde boton--chico" data-viaje-abrir>' + I.abrir + "<span>Ver como cliente</span></button>" +
          '<button type="button" class="boton-texto" data-viaje-desactivar>Desactivar</button></div></div>' +
      '<div class="llenar"><div><strong>Guía de ' + esc(TE.ciudadViaje(d) || "su destino") + "</strong>" +
        "<span>Recomendaciones (imperdibles, spots para fotos, qué probar), dinero y tarjetas, qué ropa llevar, su maleta y tips. Se llena sola al crear el link; este botón completa lo que esté vacío y suma recomendaciones nuevas. Revisa todo antes de enviarlo.</span></div>" +
        '<button type="button" class="boton boton--principal boton--chico" data-viaje-guia>Llenar guía</button></div>' +
      (vuelos ? '<h3 class="interno__titulo">Vuelos <small>El localizador sale en grande para que lo copie</small></h3>' + vuelos : "") +
      (hoteles ? '<h3 class="interno__titulo">Hospedaje</h3>' + hoteles : "") +
      (traslados ? '<h3 class="interno__titulo">Traslados</h3>' + traslados : "") +
      (tours ? '<h3 class="interno__titulo">Tours</h3>' + tours : "") +
      (vuelos || hoteles || traslados || tours ? "" : '<p class="ayuda">Agrega vuelos, hotel, traslados o tours en sus secciones y aquí les pones sus códigos de reserva.</p>') +
      '<h3 class="interno__titulo">Asistencia de viaje <small>Opcional</small></h3>' +
      '<div class="rejilla">' + campo("Empresa", "datos.interno.viaje.asistencia.empresa", { ph: "Ej: Assist Card" }) +
        campo("Teléfono de emergencia", "datos.interno.viaje.asistencia.telefono", { tipo: "tel" }) + campo("No. de póliza o voucher", "datos.interno.viaje.asistencia.poliza") + "</div>" +
      '<h3 class="interno__titulo">Contactos de emergencia <small>Proveedores a los que tu cliente puede llamar si algo pasa</small></h3>' +
      filasLista("contactos", (v.contactos || []).map(function (x, i) {
        var rr = "datos.interno.viaje.contactos." + i + ".";
        return '<div class="op-fila op-fila--contacto">' + campo("Nombre", rr + "nombre", { ph: "Ej: Traslados del Caribe" }) + campo("Para qué", rr + "servicio", { ph: "Ej: Traslados" }) +
          campo("Teléfono o WhatsApp", rr + "telefono", { tipo: "tel" }) + campo("Nota (opcional)", rr + "nota", { ph: "Ej: Atienden 24 horas" }) +
          '<button type="button" class="mini mini--quitar" data-quitar="contactos" data-i="' + i + '" aria-label="Quitar contacto ' + (i + 1) + '">Quitar</button></div>';
      })) +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="contactos">Agregar contacto</button>' +
        '<button type="button" class="boton boton--borde boton--chico" data-viaje-provs>Traer de mis proveedores</button></div>' +
      '<h3 class="interno__titulo">Recomendaciones en destino <small>Imperdibles, spots para fotos, qué probar, restaurantes, compras y tours opcionales</small></h3>' +
      filasLista("sugerencias", (v.sugerencias || []).map(function (x, i) {
        var rr = "datos.interno.viaje.sugerencias." + i + ".";
        if (!x.categoria) x.categoria = "imperdible";
        return '<div class="op-fila op-fila--sug">' + campo("Tipo", rr + "categoria", { tipo: "select", opciones: TE.CATEGORIAS_SUG }) + campo("Qué", rr + "titulo", { ph: "Ej: Cenote Ik Kil" }) +
          campo("Por qué te lo recomendamos", rr + "texto") + campo("Link (opcional)", rr + "link", { ph: "Google Maps, Instagram…" }) +
          '<button type="button" class="mini mini--quitar" data-quitar="sugerencias" data-i="' + i + '" aria-label="Quitar recomendación ' + (i + 1) + '">Quitar</button></div>';
      })) +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="sugerencias">Agregar recomendación</button></div>' +
      '<p class="ayuda">Para restaurantes, agrega los que tú conoces con su link de Google Maps: así tu cliente llega directo.</p>' +
      '<h3 class="interno__titulo">Guía práctica <small>Una cosa por línea</small></h3>' +
      '<div class="rejilla">' +
        campo("Dinero y tarjetas", "datos.interno.viaje.dinero", { tipo: "textarea", filas: 5, clase: "ancho-15" }) +
        campo("Qué ropa llevar", "datos.interno.viaje.ropa", { tipo: "textarea", filas: 5, clase: "ancho-15" }) +
        campo("Su maleta (la puede ir marcando)", "datos.interno.viaje.maleta", { tipo: "textarea", filas: 6, clase: "ancho-15" }) +
        campo("Tips: enchufes, emergencias, propinas…", "datos.interno.viaje.tips", { tipo: "textarea", filas: 6, clase: "ancho-15" }) +
      "</div>" +
      '<h3 class="interno__titulo">Clima</h3>' +
      campo("Mostrarle el pronóstico del clima en su destino" + (climaLugar() ? " (" + esc(climaLugar()) + ")" : ""), "datos.interno.viaje.mostrar_clima", { tipo: "check" }) +
      '<p class="ayuda">El pronóstico se actualiza solo y aparece unos 10 días antes de la salida y durante el viaje. Datos de MET Norway.</p>' +
      '<div class="rejilla">' + campo("Qué clima esperar (opcional)", "datos.interno.viaje.clima", { tipo: "textarea", filas: 2, clase: "ancho-3", ph: "Ej: Calor y humedad, con lluvias cortas por la tarde. Lleva ropa ligera, bloqueador y repelente." }) + "</div>" +
      '<h3 class="interno__titulo">Documentos <small>Vouchers, boletos o seguro: pega el link (Google Drive, Dropbox…) con permiso para verlo</small></h3>' +
      filasLista("documentos", docs.map(function (x, i) {
        var rr = "datos.interno.viaje.documentos." + i + ".";
        return '<div class="op-fila op-fila--doc">' + campo("Nombre", rr + "nombre", { ph: "Ej: Voucher del hotel" }) + campo("Link (https://…)", rr + "url", { ph: "https://drive.google.com/…" }) +
          '<button type="button" class="mini mini--quitar" data-quitar="documentos" data-i="' + i + '" aria-label="Quitar documento ' + (i + 1) + '">Quitar</button></div>';
      })) +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="documentos">Agregar documento</button></div>' +
      '<h3 class="interno__titulo">Para tu cliente</h3>' +
      '<div class="rejilla">' +
        campo("Antes de viajar (una cosa por línea, la puede ir marcando)", "datos.interno.viaje.antes", { tipo: "textarea", filas: 6, clase: "ancho-15" }) +
        campo("Mensaje de bienvenida", "datos.interno.viaje.mensaje", { tipo: "textarea", filas: 6, clase: "ancho-15", ph: "Ej: ¡Todo listo para tu viaje! Cualquier cosa, escríbenos." }) +
      "</div>" +
      campo("Mostrarle lo que lleva pagado, su saldo y su próximo pago", "datos.interno.viaje.mostrar_pagos", { tipo: "check" }) +
      (TE.esGrupo(d) ? '<p class="ayuda">En viajes de grupo no se muestran pagos: el link lo comparten todos los participantes.</p>' : "");
  }

  /* Llena la guía del destino: solo lo vacío y las recomendaciones que falten */
  function llenarGuia(v, callado) {
    if (!TE.guiaDestino) return "";
    var d = actual.datos, g = TE.guiaDestino(d, TE.paisIATA(codigoDestino())), hecho = [];
    [["dinero", "dinero y tarjetas"], ["ropa", "ropa"], ["maleta", "maleta"], ["tips", "tips"]].forEach(function (k) {
      if (!TE.lineasTexto(v[k[0]]).length && g[k[0]].length) { v[k[0]] = g[k[0]].join("\n"); hecho.push(k[1]); }
    });
    v.sugerencias = v.sugerencias || [];
    var ya = {}; (d.itinerario || []).concat(v.sugerencias).forEach(function (x) { if (x.titulo) ya[norm(x.titulo)] = 1; });
    var nuevas = TE.recomendacionesDelViaje(d).filter(function (x) { return !ya[norm(x.titulo)]; });
    nuevas.forEach(function (x) { v.sugerencias.push({ categoria: x.categoria, titulo: x.titulo, texto: x.texto, link: "" }); });
    if (nuevas.length) hecho.unshift(nuevas.length + " recomendaciones");
    return hecho.join(", ");
  }
  function codigoDestino() {
    var d = actual.datos, c = TE.iataDeDestino(d.destino);
    if (!c) { var ida = (d.vuelos || []).filter(function (x) { return x.destino && (!d.regreso || !x.fecha || x.fecha < d.regreso); }); c = ida.length ? String(ida[ida.length - 1].destino).toUpperCase() : ""; }
    return c;
  }
  function nombrePaisViaje() { var c = codigoDestino(); return c ? TE.nombrePais(TE.paisIATA(c)) : ""; }
  function climaLugar() { var a = TE.infoIATA(codigoDestino()); return a && a.lat != null ? a.ciudad : ""; }

  /* ---------- Ideas para cada día del itinerario ---------- */
  function ideasParaDia(i) {
    var d = actual.datos, ciudad = TE.ciudadViaje(d) || "tu destino", dest = norm(TE.ciudadViaje(d)), grupos = [], vistos = {};
    var poner = function (lista, titulo, detalle, sub, extra) {
      var k = norm(titulo) + "|" + norm(detalle);
      if (!titulo || vistos[k]) return;
      vistos[k] = 1;
      lista.push(Object.assign({ titulo: titulo, detalle: detalle || "", sub: sub || "" }, extra || {}));
    };
    var s = d.salida && TE.sugerirDia(d, i);
    if (s && s.titulo) { var g0 = []; poner(g0, s.titulo, s.detalle, "Con tus vuelos, hotel, traslados y tours"); grupos.push(["Según tu cotización", g0]); }
    var g1 = [];
    diasBiblio.slice().sort(function (a, b) { return (norm(b.destino) === dest) - (norm(a.destino) === dest); })
      .forEach(function (x) { poner(g1, x.titulo, x.detalle, x.destino || "", { id: x.id, guardado: true }); });
    if (g1.length) grupos.push(["Mis días guardados", g1]);
    var g2 = [];
    if (dest) (cache || []).forEach(function (q) {
      if (!q.datos || q.id === actual.id || norm(TE.ciudadViaje(q.datos)) !== dest) return;
      (q.datos.itinerario || []).forEach(function (x) { if (x.detalle) poner(g2, x.titulo, x.detalle, "de " + (q.titulo || "otra cotización")); });
    });
    if (g2.length) grupos.push(["De otros viajes a " + TE.ciudadViaje(d), g2]);
    var g3 = [];
    TE.ideasDelViaje(d).forEach(function (x) { poner(g3, x[0], x[1]); });
    if (g3.length) grupos.push(["Ideas para " + (TE.ciudadViaje(d) || "tu destino"), g3]);
    var g4 = [];
    TE.IDEAS_GENERALES.forEach(function (x) { poner(g4, x[0], x[1].replace(/\{ciudad\}/g, ciudad)); });
    grupos.push(["Para cualquier destino", g4]);
    return grupos;
  }
  function abrirIdeas(i) {
    if (!TE.panelVistas || !TE.panelVistas.hoja) return;
    var d = actual.datos, dia = d.itinerario[i];
    if (!dia) return;
    var grupos = ideasParaDia(i), todas = [];
    var tiene = String(dia.titulo || "").trim() || String(dia.detalle || "").trim();
    var cuerpo = '<p class="hoja__ctx">' + (d.salida ? TE.fecha(TE.sumarDias(d.salida, i), true) + ". " : "") +
        (tiene ? "<b>Usar</b> reemplaza lo que tiene el día; <b>Sumar</b> lo agrega al final del detalle." : "Elige una idea y la ajustas después.") + "</p>" +
      '<label class="buscar buscar--hoja">' + I.buscar + '<input type="search" data-biblio-buscar placeholder="Buscar idea" aria-label="Buscar idea"></label>' +
      grupos.map(function (g) {
        return '<section class="ideas"><h3>' + esc(g[0]) + "</h3><ul class=\"biblio\">" + g[1].map(function (x) {
          var k = todas.push(x) - 1;
          return '<li class="biblio__item biblio__item--idea" data-biblio-txt="' + esc(norm(x.titulo + " " + x.detalle)) + '"><div class="biblio__txt"><strong>' + esc(x.titulo) + "</strong>" +
            (x.sub ? "<small>" + esc(x.sub) + "</small>" : "") + (x.detalle ? "<p>" + esc(x.detalle) + "</p>" : "") + "</div>" +
            '<div class="biblio__acc"><button type="button" class="mini" data-hoja-accion="usar|' + k + '">Usar</button>' +
            (tiene ? '<button type="button" class="mini" data-hoja-accion="sumar|' + k + '">Sumar</button>' : "") +
            (x.guardado ? '<button type="button" class="mini mini--quitar" data-hoja-accion="quitar|' + k + '">Quitar</button>' : "") + "</div></li>";
        }).join("") + "</ul></section>";
      }).join("") + '<p class="ayuda" data-biblio-nada hidden>Ninguna idea coincide.</p>';
    TE.panelVistas.hoja({
      titulo: "Ideas para el día " + (i + 1), ok: "Listo", cuerpo: cuerpo,
      alGuardar: function () { return true; },
      alAbrir: function (form) {
        var b = form.querySelector("[data-biblio-buscar]");
        b.addEventListener("input", function () {
          var q = norm(b.value), hay = 0;
          form.querySelectorAll("[data-biblio-txt]").forEach(function (li) { var ok = !q || li.getAttribute("data-biblio-txt").indexOf(q) >= 0; li.hidden = !ok; if (ok) hay++; });
          form.querySelectorAll(".ideas").forEach(function (sec) { sec.hidden = !sec.querySelector("li:not([hidden])"); });
          form.querySelector("[data-biblio-nada]").hidden = !!hay;
        });
      },
      alAccion: async function (acc, form, btn) {
        var p = acc.split("|"), x = todas[+p[1]];
        if (!x) return;
        if (p[0] === "quitar") {
          if (btn.getAttribute("data-seguro") !== "1") { btn.setAttribute("data-seguro", "1"); btn.textContent = "¿Seguro?"; return; }
          try { await TE.db.reg.eliminar("dias", x.id); diasBiblio = diasBiblio.filter(function (y) { return y.id !== x.id; }); btn.closest("li").remove(); toast("Quitado de tus días guardados."); }
          catch (err) { toast(err.message || "No se pudo quitar.", "error"); }
          return;
        }
        if (p[0] === "usar") { dia.titulo = x.titulo; dia.detalle = x.detalle; }
        if (p[0] === "sumar") {
          if (!String(dia.titulo || "").trim()) dia.titulo = x.titulo;
          dia.detalle = [String(dia.detalle || "").trim(), x.detalle].filter(Boolean).join(" ");
        }
        sucio = true; TE.panelVistas.cerrarHoja(); pintarItinerario(); marcarCambios();
        var campoT = raiz.querySelector('[data-ruta="datos.itinerario.' + i + '.detalle"]');
        if (campoT) campoT.closest(".fila").scrollIntoView({ block: "center" });
        toast(p[0] === "usar" ? "Listo, el día " + (i + 1) + " quedó con “" + x.titulo + "”." : "Lo sumé al detalle del día " + (i + 1) + ".");
      }
    });
  }
  async function guardarDia(i) {
    var d = actual.datos, x = d.itinerario[i];
    if (!x || !String(x.titulo || "").trim()) return;
    var dest = TE.ciudadViaje(d);
    var previo = diasBiblio.filter(function (y) { return norm(y.titulo) === norm(x.titulo) && norm(y.destino) === norm(dest); })[0];
    try {
      var g = await TE.db.reg.guardar("dias", Object.assign({}, previo || {}, { titulo: x.titulo.trim(), detalle: String(x.detalle || "").trim(), destino: dest }));
      diasBiblio = [g].concat(diasBiblio.filter(function (y) { return y.id !== g.id; }));
      toast((previo ? "Actualicé “" : "Guardé “") + g.titulo + "” en tus días. Lo encuentras en “Ideas para este día”.");
    } catch (err) { console.error(err); toast(err.message || "No se pudo guardar el día.", "error"); }
  }

  /* Bandera de cada día: automática (según los vuelos) o elegida a mano */
  function opcionesPais(i) {
    var auto = TE.paisDelDia(actual.datos, i, true);
    return [["", "Automática" + (auto ? " (" + TE.nombrePais(auto) + ")" : "")], ["ninguno", "Sin bandera"]]
      .concat(TE.PAISES.slice().sort(function (a, b) { return a[1].localeCompare(b[1], "es"); }));
  }

  /* Íconos del día: los automáticos (según vuelos, traslados, hotel y tours) y los que marcas tú */
  function etiquetasAdmin(i) {
    var d = actual.datos;
    var auto = TE.etiquetasDelDia(Object.assign({}, d, { itinerario: d.itinerario.map(function () { return {}; }) }), i);
    var r = "datos.itinerario." + i + ".extra.";
    return '<div class="etiquetas-dia">' +
      '<p class="etiquetas-dia__auto"><span>Íconos automáticos:</span> ' +
        (auto.length ? auto.map(function (e) { return '<span class="chip-auto">' + esc(e.texto) + "</span>"; }).join("") : '<em>ninguno para esta fecha</em>') + "</p>" +
      '<div class="etiquetas-dia__extra"><span>Agregar:</span>' +
        TE.ETIQUETAS_EXTRA.map(function (p) { return campo(p[1], r + p[0], { tipo: "check" }); }).join("") +
      "</div></div>";
  }

  /* ---------- Precio: calculadora interna o líneas ---------- */
  var CANDADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>';
  function pintarPrecio() {
    var d = actual.datos, p = d.precios;
    var calc = TE.esCalculadora(d);
    if (calc && !d.interno) d.interno = { costos: [], rubros: [], precio_manual: "" };
    var t = TE.totales(d);
    document.getElementById("b-precio").innerHTML = "<h2>Precio</h2>" +
      '<div class="modo-precio" role="radiogroup" aria-label="Cómo armas el precio">' +
        '<button type="button" role="radio" aria-checked="' + calc + '" class="' + (calc ? "activa" : "") + '" data-modo-precio="calculadora"><strong>Calculadora</strong><span>Costo de proveedores + tus rubros</span></button>' +
        '<button type="button" role="radio" aria-checked="' + !calc + '" class="' + (calc ? "" : "activa") + '" data-modo-precio="lineas"><strong>Líneas de precio</strong><span>Escribes el precio de cada cosa</span></button>' +
      "</div>" +
      '<div class="rejilla rejilla--precio-cab">' +
        campo("Moneda", "datos.precios.moneda", { tipo: "select", opciones: [["USD", "Dólares (USD)"], ["GTQ", "Quetzales (Q)"]] }) +
        campo("Mostrar precio por persona", "datos.precios.por_persona", { tipo: "check" }) +
        (calc ? "" : campo("Mostrar al cliente el precio de cada cosa (desglose)", "datos.precios.mostrar_desglose", { tipo: "check" })) +
      "</div>" +
      (calc ? htmlCalculadora() : htmlLineas(t)) +
      htmlOpcionesCliente() +
      '<div class="rejilla">' +
        campo("Nota del precio (opcional)", "datos.precios.nota", { tipo: "textarea", filas: 2, clase: "ancho-3",
          ph: "Se agrega a la leyenda automática. Ej: Tarifa de temporada baja.",
          ayuda: "El cliente siempre ve: “Precio calculado para X personas en Y habitación. Si hay algún cambio o modificación, el precio también cambia.”" }) +
      "</div>" +
      '<div id="b-opciones"></div>';
    if (calc) refrescarCalc();
    pintarOpciones();
  }

  /* Opciones A/B/C que el cliente puede elegir desde su link */
  function htmlOpcionesCliente() {
    var d = actual.datos, m = d.precios.moneda;
    if (!Array.isArray(d.opciones_cliente)) d.opciones_cliente = [];
    var ops = d.opciones_cliente;
    return '<div class="opc-cli">' +
      '<h3 class="interno__titulo">Opciones para tu cliente <small>Opcional: por ejemplo dos hoteles con distinto precio. El cliente elige desde su link.</small></h3>' +
      ops.map(function (o, i) {
        var r = "datos.opciones_cliente." + i + ".";
        return '<div class="opc-cli__fila"><span class="opc-cli__letra">' + esc(o.clave) + "</span>" +
          campo("Nombre de la opción", r + "nombre", { ph: i === 0 ? "Ej: Hotel Xcaret, todo incluido" : "Ej: Hotel más económico" }) +
          campo("Precio total (" + m + ")", r + "precio", { tipo: "number", num: true, ph: i === 0 ? String(TE.totales(d).total || "") : "" }) +
          '<button type="button" class="mini mini--quitar" data-quitar="opciones_cliente" data-i="' + i + '" aria-label="Quitar opción ' + esc(o.clave) + '">Quitar</button></div>';
      }).join("") +
      (ops.length ? '<p class="ayuda">En Hospedaje, a cada hotel le eliges en qué opción va. El cliente ve el precio de la opción que elija; el de la opción A suele ser el de tu calculadora.</p>' : "") +
      (ops.length < 3 ? '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="opciones_cliente">' + (ops.length ? "Agregar opción " + TE.LETRAS[ops.length] : "Dar opciones al cliente") + "</button></div>" : "") +
    "</div>";
  }

  function htmlLineas(t) {
    var p = actual.datos.precios;
    return '<p class="ayuda">Las líneas son para que tú armes el precio. Si no marcas "desglose", el cliente solo ve el total: ni los conceptos ni los montos le llegan.</p>' +
      '<div class="lineas">' +
        '<div class="lineas__cab" aria-hidden="true"><span>Concepto</span><span>Cantidad</span><span>Precio unitario</span><span>Subtotal</span><span></span></div>' +
        p.lineas.map(function (l, i) {
          var r = "datos.precios.lineas." + i + ".";
          return '<div class="linea">' +
            campo("Concepto", r + "concepto", { ph: "Ej: Boletos aéreos", sug: "concepto" }) +
            campo("Cantidad", r + "cantidad", { tipo: "number", num: true }) +
            campo("Precio unitario", r + "unitario", { tipo: "number", num: true }) +
            '<span class="linea__sub" data-sub="' + i + '">' + esc(TE.dinero((+l.cantidad || 0) * (+l.unitario || 0), p.moneda)) + "</span>" +
            '<button type="button" class="mini mini--quitar" data-quitar="lineas" data-i="' + i + '" aria-label="Quitar línea ' + (i + 1) + '">Quitar</button>' +
          "</div>";
        }).join("") +
      "</div>" +
      '<div class="botones-fila">' +
        '<button type="button" class="boton boton--borde boton--chico" data-agregar="lineas">Agregar línea</button>' +
        '<button type="button" class="boton boton--borde boton--chico" data-agregar-fee>Agregar fee de emisión ($30 por viajero)</button>' +
      "</div>" +
      '<div class="total-vivo"><span>Total</span><strong data-total>' + esc(TE.dinero(t.total, p.moneda)) + "</strong>" +
        '<span data-pp>' + (t.viajeros > 1 ? esc(TE.dinero(t.porPersona, p.moneda)) + " por persona" : "") + "</span></div>";
  }

  /* Filas de rubros: se usan en cada cotización y en Ajustes de pago */
  function htmlRubros(base, lista, conMonto) {
    return '<div class="rubros">' +
      '<div class="rubros__cab" aria-hidden="true"><span>Rubro</span><span>Tipo</span><span>Cómo se calcula</span><span>Valor</span>' + (conMonto ? "<span>Monto</span>" : "") + "<span></span></div>" +
      lista.map(function (r, i) {
        var ru = base + i + ".";
        var esPct = r.calculo === "venta" || r.calculo === "costo";
        return '<div class="rubro rubro--' + esc(r.tipo || "gasto") + (conMonto ? "" : " rubro--sin-monto") + '">' +
          campo("Rubro", ru + "nombre", { ph: "Ej: Comisión de banco" }) +
          campo("Tipo", ru + "tipo", { tipo: "select", opciones: TE.TIPOS_RUBRO }) +
          campo("Cómo se calcula", ru + "calculo", { tipo: "select", opciones: TE.CALCULOS_RUBRO }) +
          '<div class="campo rubro__valor"><label for="rv' + nId + '">' + (esPct ? "Porcentaje" : "Monto") + "</label>" +
            '<div class="con-unidad"><input id="rv' + (nId++) + '" type="number" step="any" inputmode="decimal" data-ruta="' + ru + 'valor" data-num="1" value="' + esc(r.valor === undefined ? "" : r.valor) + '"><span>' + (esPct ? "%" : actual.datos.precios.moneda === "GTQ" ? "Q" : "$") + "</span></div></div>" +
          (conMonto ? '<span class="rubro__monto" data-rmonto="' + i + '">—</span>' : "") +
          '<button type="button" class="mini mini--quitar" data-quitar="rubros" data-i="' + i + '" aria-label="Quitar rubro ' + esc(r.nombre || i + 1) + '">Quitar</button>' +
        "</div>";
      }).join("") +
      "</div>" +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="rubros">Agregar rubro</button>' +
        (conMonto ? '<button type="button" class="boton-texto" data-rubros-ajustes>Usar mis rubros de Ajustes</button>' : "") + "</div>";
  }

  /* Impuestos: se usan en cada cotización y en Ajustes de pago */
  function htmlImpuestos(base, lista, conMonto) {
    var m = actual.datos.precios ? actual.datos.precios.moneda : "USD";
    return (lista.length ? "" : '<p class="ayuda">Aún no tienes impuestos. Elige tu régimen para cargarlos, o agrega uno a mano.</p>') +
      '<div class="rubros">' + lista.map(function (x, i) {
        var ru = base + i + ".";
        return '<div class="impuesto' + (conMonto ? "" : " impuesto--sin-monto") + (x.calculo === "incluido" ? " impuesto--iva" : "") + '">' +
          campo("Impuesto", ru + "nombre", { ph: "Ej: IVA" }) +
          campo("Cómo se calcula", ru + "calculo", { tipo: "select", opciones: TE.CALCULOS_IMPUESTO }) +
          '<div class="campo rubro__valor"><label for="iv' + nId + '">Porcentaje</label>' +
            '<div class="con-unidad"><input id="iv' + (nId++) + '" type="number" step="any" inputmode="decimal" data-ruta="' + ru + 'valor" data-num="1" value="' + esc(x.valor === undefined ? "" : x.valor) + '"><span>%</span></div></div>' +
          (conMonto ? '<span class="rubro__monto" data-imonto="' + i + '">—</span>' : "") +
          '<button type="button" class="mini mini--quitar" data-quitar="impuestos" data-i="' + i + '" aria-label="Quitar impuesto ' + esc(x.nombre || i + 1) + '">Quitar</button>' +
          (x.calculo === "incluido" ? '<div class="impuesto__credito">' + campo("Restar el IVA de las facturas de proveedores (crédito fiscal)", ru + "credito", { tipo: "check" }) +
            (conMonto ? '<span class="impuesto__detalle" data-idetalle="' + i + '"></span>' : "") + "</div>" : "") +
        "</div>";
      }).join("") + "</div>" +
      '<div class="botones-fila"><span class="regimenes__etq">Cargar régimen:</span>' + TE.REGIMENES.map(function (r) {
        return '<button type="button" class="mini" data-regimen="' + r[0] + '">' + esc(r[1]) + "</button>";
      }).join("") + "</div>" +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="impuestos">Agregar impuesto</button>' +
        (conMonto ? '<button type="button" class="boton-texto" data-impuestos-ajustes>Usar mis impuestos de Ajustes</button>' : "") + "</div>" +
      '<p class="ayuda">Porcentajes de referencia en Guatemala: IVA general 12 % (incluido en el precio, con crédito fiscal), pequeño contribuyente 5 % sobre lo que facturas, ISR simplificado 5 % sobre la venta sin IVA (7 % en lo que pase de Q30,000 al mes) o 25 % sobre utilidades. Confírmalos con tu contador cuando tengas tu registro.</p>';
  }

  function proveedoresConocidos() {
    var vistos = {};
    (cache || []).concat(actual ? [actual] : []).forEach(function (q) {
      ((q.datos && q.datos.interno && q.datos.interno.costos) || []).forEach(function (l) { if (l.proveedor) vistos[l.proveedor.trim()] = 1; });
    });
    provDirectorio.forEach(function (n) { if (n) vistos[n.trim()] = 1; });
    return Object.keys(vistos).sort();
  }

  function htmlCalculadora() {
    var it = actual.datos.interno;
    if (!Array.isArray(it.costos)) it.costos = [];
    if (!Array.isArray(it.rubros)) it.rubros = [];
    if (!Array.isArray(it.impuestos)) it.impuestos = [];
    it.factura = Object.assign({ estado: "por_emitir", nit: "CF", nombre: "", serie: "", numero: "", fecha: "" }, it.factura || {});
    var m = actual.datos.precios.moneda;
    return '<div class="interno">' +
      '<p class="interno__aviso">' + CANDADO + "<span><strong>Solo lo ves tú.</strong> Tu cliente ve únicamente el precio final: ni proveedores, ni costos, ni rubros, ni impuestos, ni tu ganancia le llegan.</span></p>" +
      '<h3 class="interno__titulo">Costo base <small>Lo que te cobran aerolíneas, hoteles y operadores</small></h3>' +
      '<datalist id="dl-proveedores">' + proveedoresConocidos().map(function (p) { return '<option value="' + esc(p) + '">'; }).join("") + "</datalist>" +
      '<div class="rubros">' +
        it.costos.map(function (l, i) {
          var r = "datos.interno.costos." + i + ".";
          return '<div class="costo costo--' + esc(l.factura || "pendiente") + '">' +
            campo("Proveedor", r + "proveedor", { ph: "Ej: Copa Airlines", extra: ' list="dl-proveedores" autocomplete="off"' }) +
            campo("Concepto", r + "concepto", { ph: "Ej: Boletos aéreos", sug: "concepto" }) +
            campo("Cantidad", r + "cantidad", { tipo: "number", num: true }) +
            campo("Costo unitario", r + "unitario", { tipo: "number", num: true }) +
            campo("Factura", r + "factura", { tipo: "select", opciones: TE.ESTADOS_FACTURA_PROV }) +
            campo("No. de factura", r + "factura_no", { ph: "Serie y número" }) +
            '<span class="rubro__monto costo__sub" data-csub="' + i + '">' + esc(TE.dinero((+l.cantidad || 0) * (+l.unitario || 0), m)) + "</span>" +
            '<button type="button" class="mini mini--quitar" data-quitar="costos" data-i="' + i + '" aria-label="Quitar costo ' + (i + 1) + '">Quitar</button>' +
          "</div>";
        }).join("") +
        (it.costos.length ? "" : '<p class="ayuda">Aún no hay costos. Agrega uno por cada proveedor o servicio.</p>') +
      "</div>" +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="costos">Agregar costo</button>' +
        '<button type="button" class="boton boton--borde boton--chico" data-cargar-costos>Cargar vuelos, hoteles, traslados y tours</button>' +
        '<span class="interno__suma">Costo base: <strong data-costo-total></strong></span></div>' +
      '<h3 class="interno__titulo">Rubros <small>Tu ganancia, tus gastos y los descuentos</small></h3>' +
      htmlRubros("datos.interno.rubros.", it.rubros, true) +
      '<h3 class="interno__titulo">Impuestos <small>Se incluyen en el precio sugerido; los de la ganancia se restan de lo que te queda</small></h3>' +
      htmlImpuestos("datos.interno.impuestos.", it.impuestos, true) +
      '<div class="resultado" data-resultado>' +
        '<div class="resultado__precio">' +
          '<span class="resultado__etq">Precio para tu cliente</span>' +
          '<s class="resultado__antes" data-r-antes hidden></s>' +
          '<strong class="resultado__venta" data-r-venta></strong>' +
          '<span class="resultado__sug" data-r-sug></span>' +
          '<div class="campo resultado__manual"><label for="precio-manual">Precio final a mano (opcional)</label>' +
            '<div class="con-unidad"><input id="precio-manual" type="number" step="any" inputmode="decimal" data-ruta="datos.interno.precio_manual" data-num="1" value="' + esc(it.precio_manual || "") + '"><span>' + (m === "GTQ" ? "Q" : "$") + "</span></div></div>" +
          '<div class="botones-fila"><button type="button" class="mini" data-redondear="10">Redondear a 10</button><button type="button" class="mini" data-redondear="50">a 50</button><button type="button" class="mini" data-redondear="100">a 100</button>' +
            '<button type="button" class="mini" data-sin-manual hidden>Usar el sugerido</button></div>' +
        "</div>" +
        '<div class="resultado__cuentas" data-r-cuentas></div>' +
      "</div>" +
      '<h3 class="interno__titulo">Facturación <small>Tu factura al cliente y las de tus proveedores</small></h3>' +
      '<div class="facturacion">' +
        '<div class="rejilla">' +
          campo("Factura al cliente", "datos.interno.factura.estado", { tipo: "select", opciones: TE.ESTADOS_FACTURA_CLIENTE }) +
          campo("NIT", "datos.interno.factura.nit", { ph: "CF", ayuda: "CF si es consumidor final." }) +
          campo("Nombre para la factura", "datos.interno.factura.nombre", { ph: actual.cliente || "Como aparece en su NIT" }) +
          campo("Serie", "datos.interno.factura.serie", { ph: "Serie del DTE" }) +
          campo("Número de DTE", "datos.interno.factura.numero", { ph: "Número de autorización" }) +
          campo("Fecha de emisión", "datos.interno.factura.fecha", { tipo: "date" }) +
        "</div>" +
        '<div class="facturacion__resumen" data-r-facturas></div>' +
      "</div>" +
    "</div>";
  }

  function refrescarCalc() {
    var box = raiz.querySelector("[data-resultado]");
    if (!box || !TE.esCalculadora(actual.datos)) return;
    var d = actual.datos, m = d.precios.moneda, r = TE.calculoPrecio(d);
    var $ = function (sel) { return box.querySelector(sel); };
    var din = function (n) { return esc(TE.dinero(n, m)); };
    (d.interno.costos || []).forEach(function (l, i) {
      var sEl = raiz.querySelector('[data-csub="' + i + '"]');
      if (sEl) sEl.textContent = TE.dinero((+l.cantidad || 0) * (+l.unitario || 0), m);
      if (sEl) sEl.parentNode.className = "costo costo--" + (l.factura || "pendiente");
    });
    raiz.querySelector("[data-costo-total]").textContent = TE.dinero(r.costo, m);
    r.rubros.forEach(function (x, i) {
      var el = raiz.querySelector('[data-rmonto="' + i + '"]');
      if (el) el.textContent = (x.tipo === "descuento" ? "−" : "") + TE.dinero(x.monto, m);
    });
    r.impuestos.forEach(function (x, i) {
      var el = raiz.querySelector('[data-imonto="' + i + '"]');
      if (el) el.textContent = TE.dinero(x.monto, m);
      var det = raiz.querySelector('[data-idetalle="' + i + '"]');
      if (det) det.textContent = "IVA de la venta " + TE.dinero(x.debito, m) + (x.credito ? " − IVA de proveedores con factura " + TE.dinero(x.creditoMonto, m) : "") + " = " + TE.dinero(x.monto, m) + " por pagar";
    });
    $("[data-r-venta]").textContent = TE.dinero(r.venta, m);
    var an = $("[data-r-antes]"); an.hidden = !r.antes; an.textContent = r.antes ? TE.dinero(r.antes, m) : "";
    $("[data-r-sug]").textContent = r.manual ? "Sugerido por la calculadora: " + TE.dinero(r.sugerido, m) : "Calculado con tu costo, tus rubros y tus impuestos";
    $("[data-sin-manual]").hidden = !r.manual;
    var inp = $("#precio-manual"); if (inp) inp.placeholder = r.sugerido ? String(r.sugerido) : "";

    var filas = ['<div class="cuenta cuenta--venta"><span>Precio para tu cliente</span><b>' + din(r.venta) + "</b></div>",
      '<div class="cuenta"><span>Costo base</span><b>−' + din(r.costo) + "</b></div>"];
    r.rubros.filter(function (x) { return x.tipo === "gasto" && x.monto; }).forEach(function (x) {
      filas.push('<div class="cuenta"><span>' + esc(x.nombre || "Gasto") + (x.calculo === "venta" || x.calculo === "costo" ? " <small>" + x.valor + "&nbsp;%</small>" : "") + "</span><b>−" + din(x.monto) + "</b></div>");
    });
    var impV = r.impuestos.filter(function (x) { return x.calculo !== "ganancia" && x.valor; });
    var impG = r.impuestos.filter(function (x) { return x.calculo === "ganancia" && x.valor; });
    impV.forEach(function (x) {
      filas.push('<div class="cuenta cuenta--imp"><span>' + esc(x.nombre) + " <small>" + x.valor + "&nbsp;%</small></span><b>" + (x.monto < 0 ? "+" : "−") + din(Math.abs(x.monto)) + "</b></div>");
    });
    var chips = r.rubros.filter(function (x) { return x.tipo === "ganancia" && x.monto; }).map(function (x) {
      return "<span>" + esc(x.nombre || "Ganancia") + " " + din(x.monto) + "</span>";
    });
    if (Math.abs(r.ajuste) >= 0.01) chips.push('<span class="' + (r.ajuste < 0 ? "menos" : "mas") + '">' +
      (r.descuento ? (r.manual ? "Descuento y precio a mano" : "Descuento") : "Precio a mano") + " " + (r.ajuste > 0 ? "+" : "−") + din(Math.abs(r.ajuste)) + "</span>");
    if (impG.length) {
      filas.push('<div class="cuenta cuenta--sub"><span>Ganancia antes de ' + esc(impG.map(function (x) { return x.nombre; }).join(" y ")) + "</span><b>" + (r.gananciaAntes < 0 ? "−" : "") + din(Math.abs(r.gananciaAntes)) + "</b></div>");
      impG.forEach(function (x) { filas.push('<div class="cuenta cuenta--imp"><span>' + esc(x.nombre) + " <small>" + x.valor + "&nbsp;%</small></span><b>−" + din(x.monto) + "</b></div>"); });
    }
    var pierde = r.ganancia < 0;
    filas.push('<div class="cuenta cuenta--ganancia' + (pierde ? " cuenta--pierde" : "") + '"><span>' + (r.impuestosTotal ? "Tu ganancia después de impuestos" : "Tu ganancia") + "</span><b>" + (pierde ? "−" : "") + din(Math.abs(r.ganancia)) +
      (r.venta ? " <small>" + (r.margen * 100).toFixed(1).replace(".", ",") + " % de la venta</small>" : "") + "</b></div>");
    if (chips.length) filas.push('<p class="cuenta__chips">' + chips.join("") + "</p>");
    if (pierde) filas.push('<p class="cuenta__alerta">Con este precio pierdes dinero. Sube el precio o revisa tus rubros.</p>');
    else if (!r.costo) filas.push('<p class="cuenta__nota">Agrega el costo base para ver tu ganancia real.</p>');
    else if (!(d.interno.impuestos || []).length) filas.push('<p class="cuenta__nota">Sin impuestos. Agrégalos abajo de los rubros para ver tu ganancia real.</p>');
    $("[data-r-cuentas]").innerHTML = filas.join("");

    // Facturas de proveedores
    var fx = raiz.querySelector("[data-r-facturas]");
    if (fx) {
      var grupos = { recibida: [0, 0], pendiente: [0, 0], sin: [0, 0] };
      (d.interno.costos || []).forEach(function (l) {
        var g = grupos[l.factura || "pendiente"] || grupos.pendiente;
        g[0]++; g[1] += (+l.cantidad || 0) * (+l.unitario || 0);
      });
      var txt = function (k, sing, plur) { var g = grupos[k]; return g[0] ? '<span class="fx fx--' + k + '"><b>' + g[0] + "</b> " + (g[0] === 1 ? sing : plur) + " · " + din(g[1]) + "</span>" : ""; };
      var iva = r.impuestos.filter(function (x) { return x.calculo === "incluido"; })[0];
      fx.innerHTML = '<p class="facturacion__titulo">Facturas de proveedores</p>' +
        ((d.interno.costos || []).length ? '<div class="fx-lista">' + txt("recibida", "recibida", "recibidas") + txt("pendiente", "pendiente", "pendientes") + txt("sin", "sin factura", "sin factura") + "</div>" : '<p class="ayuda">Aún no hay costos.</p>') +
        (iva ? '<p class="ayuda">' + esc(iva.nombre) + ": de la venta " + din(iva.debito) + (iva.credito ? ", crédito fiscal " + din(iva.creditoMonto) + " (de facturas recibidas y pendientes)" : "") + ", por pagar " + din(iva.monto) + ".</p>" : "") +
        (grupos.pendiente[0] && iva && iva.credito ? '<p class="cuenta__nota">Pide las facturas pendientes: sin ellas no puedes usar ese crédito fiscal.</p>' : "");
    }
    refrescarTotales();
  }

  /* Rubros por defecto en Ajustes de pago */
  function pintarChecklistAjustes() {
    var cont = document.getElementById("b-checklist");
    if (!cont) return;
    var o = actual.datos.opciones_pago;
    if (!Array.isArray(o.checklist)) o.checklist = JSON.parse(JSON.stringify(TE.AJUSTES_PAGO_BASE.checklist));
    cont.innerHTML = '<div class="interno">' +
      '<p class="interno__aviso">' + CANDADO + "<span><strong>Solo lo ves tú.</strong> Cuando una cotización pasa a Aceptada, estos pendientes se cargan con su fecha y te aparecen en Inicio el día que toca.</span></p>" +
      '<div class="rubros">' + o.checklist.map(function (c, i) {
        var r = "datos.opciones_pago.checklist." + i + ".";
        return '<div class="check-aj">' + campo("Pendiente", r + "texto", { ph: "Ej: Hacer check-in en línea" }) +
          campo("Días", r + "n", { tipo: "number", num: true }) +
          campo("Cuándo", r + "cuando", { tipo: "select", opciones: TE.CUANDO_CHECKLIST }) +
          '<button type="button" class="mini mini--quitar" data-quitar="checklist" data-i="' + i + '" aria-label="Quitar pendiente ' + esc(c.texto || i + 1) + '">Quitar</button></div>';
      }).join("") + "</div>" +
      '<div class="botones-fila"><button type="button" class="boton boton--borde boton--chico" data-agregar="checklist">Agregar pendiente</button></div></div>';
  }
  function pintarImpuestosAjustes() {
    var cont = document.getElementById("b-impuestos");
    if (!cont) return;
    var o = actual.datos.opciones_pago;
    if (!Array.isArray(o.impuestos)) o.impuestos = [];
    cont.innerHTML = '<div class="interno">' +
      '<p class="interno__aviso">' + CANDADO + "<span><strong>Solo los ves tú.</strong> Cada cotización nueva trae estos impuestos para calcular el precio y tu ganancia real.</span></p>" +
      htmlImpuestos("datos.opciones_pago.impuestos.", o.impuestos, false) + "</div>";
  }
  function pintarRubrosAjustes() {
    var cont = document.getElementById("b-rubros");
    if (!cont) return;
    var o = actual.datos.opciones_pago;
    if (!Array.isArray(o.rubros)) o.rubros = JSON.parse(JSON.stringify(TE.AJUSTES_PAGO_BASE.rubros));
    cont.innerHTML = '<div class="interno">' +
      '<p class="interno__aviso">' + CANDADO + "<span><strong>Solo los ves tú.</strong> Cada cotización nueva trae estos rubros para su calculadora de precio, y en cada una los puedes cambiar.</span></p>" +
      htmlRubros("datos.opciones_pago.rubros.", o.rubros, false) +
      '<p class="ayuda"><strong>Mi ganancia:</strong> lo que es para ti (fee, margen). <strong>Gasto:</strong> lo que sale de tu bolsa (comisión de banco, marketing, regalos). <strong>Descuento al cliente:</strong> le baja el precio y el cliente ve el precio anterior tachado.</p>' +
    "</div>";
  }

  /* Formas de pago que ve el cliente: efectivo/transferencia, tarjeta de contado y cuotas.
     Se usa en cada cotización y en "Ajustes de pago" (mismos campos). */
  function pintarOpciones() {
    var cont = document.getElementById("b-opciones");
    if (!cont) return;
    if (!actual.datos.opciones_pago) actual.datos.opciones_pago = TE.copiaAjustes();
    var o = actual.datos.opciones_pago;
    if (!Array.isArray(o.cuotas_lista)) o.cuotas_lista = [];
    if (o.travel_meses_antes === undefined) o.travel_meses_antes = 1;
    var r = "datos.opciones_pago.";
    cont.innerHTML = '<div class="opciones-pago">' +
      "<h3>Formas de pago que verá el cliente</h3>" +
      '<div class="opciones-pago__fila">' +
        campo("Efectivo o transferencia (precio base)", r + "efectivo", { tipo: "check" }) +
      "</div>" +
      (actual._ajustes ? "" :
        '<div class="promo-admin">' +
          '<div class="opciones-pago__fila">' +
            campo("Promoción en efectivo o transferencia", r + "promo.activa", { tipo: "check" }) +
            campo("Descuento (%)", r + "promo.descuento", { tipo: "number", num: true, ph: "10", extra: ' min="1" max="90" step="0.5"' }) +
            campo("Válida hasta", r + "promo.hasta", { tipo: "date" }) +
            '<button type="button" class="boton boton--borde boton--chico" data-promo-semana>Una semana desde hoy</button>' +
          "</div>" +
          '<div class="opciones-pago__fila">' +
            campo("Texto sobre el precio (opcional)", r + "promo.etiqueta", { ph: "Precio de promoción" }) +
          "</div>" +
          '<p class="ayuda">El cliente ve el precio anterior tachado, el descuento y cuánto falta para que termine. Al pasar la fecha, la promoción desaparece sola y vuelve el precio normal. Solo aplica a efectivo o transferencia.</p>' +
        "</div>") +
      '<h4 class="opciones-pago__sub">Travel Cuotas <span>pagos sin recargo</span></h4>' +
      '<div class="opciones-pago__fila">' +
        campo("Ofrecer Travel Cuotas", r + "travel", { tipo: "check" }) +
        campo("Quincenal", r + "travel_quincenal", { tipo: "check" }) +
        campo("Mensual", r + "travel_mensual", { tipo: "check" }) +
        campo("Pagado cuántos meses antes del viaje", r + "travel_meses_antes", { tipo: "number", num: true, ph: "1", extra: ' min="0" max="12" step="1"' }) +
      "</div>" +
      '<p class="ayuda opciones-pago__ayuda">El cliente ve cuántos pagos le tocan desde el día que abre la cotización hasta esa fecha, y un calendario con cada pago. Necesita la fecha de salida del viaje.</p>' +
      '<h4 class="opciones-pago__sub">Tarjeta de crédito</h4>' +
      '<div class="opciones-pago__fila">' +
        campo("Un solo pago", r + "tarjeta", { tipo: "check" }) +
        campo("Recargo en un solo pago (%)", r + "recargo_tarjeta", { tipo: "number", num: true, ph: "0", extra: ' step="0.1" min="0"' }) +
      "</div>" +
      '<div class="opciones-pago__fila">' + campo("En cuotas", r + "cuotas", { tipo: "check" }) + "</div>" +
      '<div class="cuotas">' +
        '<div class="cuotas__cab" aria-hidden="true"><span>Número de cuotas</span><span>Recargo (%)</span><span></span></div>' +
        o.cuotas_lista.map(function (c, i) {
          var rr = r + "cuotas_lista." + i + ".";
          return '<div class="cuota">' +
            campo("Número de cuotas", rr + "n", { tipo: "number", num: true, ph: "12", extra: ' min="2" step="1"' }) +
            campo("Recargo (%)", rr + "recargo", { tipo: "number", num: true, ph: "0", extra: ' min="0" step="0.1"' }) +
            '<button type="button" class="mini mini--quitar" data-quitar="cuotas" data-i="' + i + '">Quitar</button>' +
          "</div>";
        }).join("") +
        '<div class="botones-fila">' +
          '<button type="button" class="boton boton--borde boton--chico" data-agregar="cuotas">Agregar plazo</button>' +
          (actual._ajustes ? "" : '<button type="button" class="boton-texto" data-usar-ajustes>Usar mis ajustes de pago</button>') +
        "</div>" +
      "</div>" +
      (actual._ajustes
        ? '<h4 class="opciones-pago__sub">Textos para cada cotización nueva</h4>' +
          '<div class="rejilla">' +
            campo("Información para pagar", r + "info_pago", { tipo: "textarea", filas: 3, clase: "ancho-3", ph: "Ej: Transferencia o depósito a Banco X, cuenta monetaria…", ayuda: "Se copia en “Pago y vigencia” de cada cotización nueva. El cliente la ve en “Efectivo o transferencia”." }) +
            campo("Términos y condiciones", r + "terminos", { tipo: "textarea", filas: 8, clase: "ancho-3", ayuda: "Uno por línea. Es un borrador de ejemplo: revísalo y ajústalo a tus condiciones." }) +
          "</div>"
        : "") +
      '<div class="vista-pagos" data-vista-pagos></div>' +
    "</div>";
    refrescarVistaPagos();
  }
  function refrescarVistaPagos() {
    var v = raiz.querySelector("[data-vista-pagos]");
    if (!v) return;
    var d = actual._ajustes
      ? { salida: TE.sumarMeses(TE.hoyISO(), 6), precios: { moneda: actual.datos.precios.moneda, lineas: [{ cantidad: 1, unitario: 1000 }] }, opciones_pago: actual.datos.opciones_pago }
      : actual.datos;
    var m = d.precios.moneda;
    var f = TE.preciosPorForma(d);
    if (!f.base) { v.innerHTML = '<p class="ayuda">Agrega líneas de precio para ver cuánto queda en cada forma de pago.</p>'; return; }
    v.innerHTML = "<p><strong>" + (actual._ajustes ? "Ejemplo con un viaje de " + esc(TE.dinero(1000, m)) + " que sale en 6 meses" : "Así lo verá tu cliente hoy") + ':</strong> <span class="ayuda">Los porcentajes de recargo solo los ves tú.</span></p><ul>' +
      f.opciones.map(function (op) {
        if (op.tipo === "efectivo") return "<li>Efectivo o transferencia: <b>" + esc(TE.dinero(op.total, m)) + "</b>" +
          (op.antes ? " <s>" + esc(TE.dinero(op.antes, m)) + "</s> (promoción −" + op.descuento + " %" + (op.hasta ? " hasta el " + esc(TE.fecha(op.hasta)) : "") + ")" : "") + "</li>";
        if (op.tipo === "travel") return op.planes.map(function (pl) {
          return "<li>Travel Cuotas: " + (pl.reserva ? "reserva de <b>" + esc(TE.dinero(pl.reserva, m)) + "</b> y " : "") + pl.cuotas + (pl.frecuencia === "quincenal" ? " pagos quincenales" : " pagos mensuales") + " de <b>" + esc(TE.dinero(pl.monto, m)) + "</b> (último el " + esc(TE.fecha(pl.pagos[pl.n - 1].fecha)) + ")</li>";
        }).join("");
        return op.plazos.map(function (c) {
          return "<li>Tarjeta de crédito, " + (c.n === 1 ? "un solo pago: <b>" + esc(TE.dinero(c.total, m)) + "</b>" : c.n + " cuotas de <b>" + esc(TE.dinero(c.cuota, m)) + "</b> (total " + esc(TE.dinero(c.total, m)) + ")") + (c.recargo ? " +" + c.recargo + " %" : "") + "</li>";
        }).join("");
      }).join("") + "</ul>";
  }

  /* Ajustes de pago generales: cada cotización nueva se crea con una copia */
  async function vistaAjustes() {
    sucio = false;
    var a;
    try { a = await TE.db.leerAjustes(); } catch (e) { console.error(e); a = TE.copiaAjustes(); toast("No se pudieron leer tus ajustes; se muestran los de ejemplo.", "error"); }
    actual = { _ajustes: true, datos: { opciones_pago: a, precios: { moneda: (window.TE_CONFIG || {}).MONEDA || "USD", lineas: [] } } };
    raiz.innerHTML = marco(
      '<main class="tab tab--ajustes">' +
        '<div class="tab__cab"><div><h1>Ajustes de pago</h1><p class="tab__sub">Tus formas de pago, recargos, información para pagar y términos. Cada cotización nueva empieza con estos valores y en cada una los puedes cambiar. Las que ya enviaste no cambian.</p></div>' +
          '<button type="button" class="boton boton--principal tab__nueva" data-guardar-ajustes>Guardar ajustes</button></div>' +
        '<div class="ajustes-cuerpo" id="b-opciones"></div>' +
        '<h2 class="tab__h2">Así empieza cada cotización nueva</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno">' +
          '<p class="ayuda">Con esto “Pago y vigencia” ya viene lleno. En cada cotización lo puedes cambiar con un clic.</p>' +
          '<div class="rejilla rejilla--4">' +
            campo("Para reservar", "datos.opciones_pago.reserva_modo", { tipo: "select", opciones: MODOS_RESERVA, clase: "ancho-2" }) +
            campo("Valor de la reserva", "datos.opciones_pago.reserva_valor", { tipo: "number", num: true, ph: "30", ayuda: "% del total, monto por viajero o monto fijo, según lo que elijas." }) +
            campo("Fecha límite: días antes de salir", "datos.opciones_pago.limite_dias", { tipo: "number", num: true, ph: "30" }) +
            campo("El precio vale (días)", "datos.opciones_pago.vigencia_dias", { tipo: "number", num: true, ph: "7", ayuda: "Desde el día que creas la cotización." }) +
          "</div>" +
          '<div class="rejilla">' +
            campo("Siempre en “Incluye”", "datos.opciones_pago.incluye_siempre", { tipo: "textarea", filas: 4, clase: "ancho-15", ayuda: "Una por línea. Se suman a lo que sale de vuelos, hoteles, traslados y tours.", sug: "incluye", lineas: true }) +
            campo("Siempre en “No incluye”", "datos.opciones_pago.no_incluye_siempre", { tipo: "textarea", filas: 4, clase: "ancho-15", ayuda: "Una por línea.", sug: "no_incluye", lineas: true }) +
          "</div>" +
        "</div></div>" +
        '<h2 class="tab__h2">Rubros para tu calculadora de precio</h2>' +
        '<div class="ajustes-cuerpo" id="b-rubros"></div>' +
        '<h2 class="tab__h2">Impuestos</h2>' +
        '<div class="ajustes-cuerpo" id="b-impuestos"></div>' +
        '<h2 class="tab__h2">Check-list de cada viaje</h2>' +
        '<div class="ajustes-cuerpo" id="b-checklist"></div>' +
        '<h2 class="tab__h2">Tipo de cambio</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno"><div class="rejilla">' +
          campo("Quetzales por 1 dólar", "datos.opciones_pago.tipo_cambio", { tipo: "number", num: true, ph: "Ej: 7.70", ayuda: "Se propone al registrar un pago en otra moneda. En cada pago lo puedes cambiar por el del día." }) +
        "</div></div></div>" +
        '<h2 class="tab__h2">Respaldo</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno">' +
          '<p class="ayuda">Descarga todo lo del panel (cotizaciones, clientes, seguimientos, movimientos y ajustes) en un archivo. Guárdalo en tu compu o en tu nube. Con <strong>Restaurar</strong> lo vuelves a cargar, por ejemplo para pasar lo que hiciste en modo demo a Firebase: agrega o reemplaza, no borra nada.</p>' +
          '<div class="botones-fila"><button type="button" class="boton boton--principal boton--chico" data-respaldo>Descargar respaldo</button>' +
            '<label class="boton boton--borde boton--chico restaurar">Restaurar un respaldo<input type="file" accept="application/json,.json" data-restaurar hidden></label></div>' +
        "</div></div>" +
        '<div class="tab__pie"><button type="button" class="boton boton--principal" data-guardar-ajustes>Guardar ajustes</button></div>' +
      "</main>", "ajustes");
    pintarOpciones();
    pintarRubrosAjustes();
    pintarImpuestosAjustes();
    pintarChecklistAjustes();
  }

  function refrescarTotales() {
    var p = actual.datos.precios;
    var t = TE.totales(actual.datos);
    var tot = raiz.querySelector("[data-total]");
    if (!tot) return;
    tot.textContent = TE.dinero(t.total, p.moneda);
    raiz.querySelector("[data-pp]").textContent = t.viajeros > 1 ? TE.dinero(t.porPersona, p.moneda) + " por persona" : "";
    p.lineas.forEach(function (l, i) {
      var s = raiz.querySelector('[data-sub="' + i + '"]');
      if (s) s.textContent = TE.dinero((+l.cantidad || 0) * (+l.unitario || 0), p.moneda);
    });
  }

  function listaPorNombre(n) {
    if (n === "cuotas") return actual.datos.opciones_pago.cuotas_lista;
    if (n === "rubros") return actual._ajustes ? actual.datos.opciones_pago.rubros : actual.datos.interno.rubros;
    if (n === "costos") return actual.datos.interno.costos;
    if (n === "impuestos") return actual._ajustes ? actual.datos.opciones_pago.impuestos : actual.datos.interno.impuestos;
    if (n === "checklist") return actual._ajustes ? actual.datos.opciones_pago.checklist : (actual.datos.interno.checklist = actual.datos.interno.checklist || []);
    if (n === "opciones_cliente") return (actual.datos.opciones_cliente = actual.datos.opciones_cliente || []);
    if (n === "contactos" || n === "sugerencias") { var vC = actual.datos.interno.viaje = actual.datos.interno.viaje || {}; return (vC[n] = vC[n] || []); }
    if (n === "documentos") { var vD = actual.datos.interno.viaje = actual.datos.interno.viaje || {}; return (vD.documentos = vD.documentos || []); }
    if (n === "plan" || n === "cobros" || n === "pagos_prov" || n === "participantes") return (actual.datos.interno[n] = actual.datos.interno[n] || []);
    return n === "lineas" ? actual.datos.precios.lineas : actual.datos[n];
  }
  function repintar(n) {
    ({ vuelos: pintarVuelos, hoteles: pintarHoteles, traslados: pintarTraslados, tours: pintarTours, itinerario: pintarItinerario, lineas: pintarPrecio, costos: pintarPrecio, rubros: actual._ajustes ? pintarRubrosAjustes : pintarPrecio, impuestos: actual._ajustes ? pintarImpuestosAjustes : pintarPrecio, cuotas: pintarOpciones,
      checklist: actual._ajustes ? pintarChecklistAjustes : pintarOperacion, plan: pintarOperacion, cobros: pintarOperacion, pagos_prov: pintarOperacion, participantes: pintarOperacion,
      opciones_cliente: function () { pintarPrecio(); pintarHoteles(); }, documentos: pintarViaje, contactos: pintarViaje, sugerencias: pintarViaje })[n]();
  }

  function nuevoElemento(n) {
    var d = actual.datos;
    if (n === "vuelos") {
      var prev = d.vuelos[d.vuelos.length - 1];
      return d.vuelos.length === 0
        ? { tramo: "Ida", fecha: d.salida || "", origen: "GUA" }
        : { tramo: "Regreso", fecha: d.regreso || "", origen: prev ? prev.destino : "", destino: prev ? prev.origen : "", aerolinea: prev ? prev.aerolinea : "", equipaje: prev ? prev.equipaje : "" };
    }
    if (n === "hoteles") return { ciudad: d.destino || "", entrada: d.salida || "", salida: d.regreso || "", fotos: [] };
    if (n === "traslados") return d.traslados.length === 0
      ? { trayecto: "Aeropuerto a tu hotel", fecha: d.salida || "", modalidad: "Privado" }
      : { trayecto: "Tu hotel al aeropuerto", fecha: d.regreso || "", modalidad: d.traslados[0].modalidad || "Privado" };
    if (n === "tours") return { nombre: "", fecha: "", duracion: "", detalle: "", fotos: [] };
    if (n === "cuotas") return { n: "", recargo: "" };
    if (n === "itinerario") return { titulo: "", detalle: "" };
    if (n === "lineas") return { concepto: "", cantidad: 1, unitario: 0 };
    if (n === "costos") return { proveedor: "", concepto: "", cantidad: 1, unitario: "", factura: "pendiente", factura_no: "" };
    if (n === "impuestos") return { nombre: "", calculo: "venta", valor: "" };
    if (n === "rubros") return { nombre: "", tipo: "gasto", calculo: "venta", valor: "" };
    if (n === "checklist") return actual._ajustes ? { texto: "", n: 1, cuando: "antes_salida" } : { texto: "", fecha: d.salida || "", hecho: false };
    if (n === "plan") return { fecha: TE.hoyISO(), concepto: "", monto: "" };
    if (n === "cobros") { var ecN = TE.estadoCobro(actual); return { fecha: TE.hoyISO(), monto: ecN.atrasado || (ecN.proximo ? ecN.proximo.monto : ecN.saldo) || "", moneda: d.precios.moneda, tipo_cambio: "", forma: "transferencia", referencia: "", nota: "" }; }
    if (n === "pagos_prov") { var epN = TE.estadoProveedores(actual).lineas.filter(function (l) { return l.saldo > 0; })[0]; return { fecha: TE.hoyISO(), costo: epN ? epN.i : 0, monto: epN ? epN.saldo : "", moneda: d.precios.moneda, tipo_cambio: "", forma: "transferencia", referencia: "" }; }
    if (n === "opciones_cliente") {
      var usadas = (d.opciones_cliente || []).map(function (o) { return o.clave; });
      var libre = TE.LETRAS.filter(function (l) { return usadas.indexOf(l) < 0; })[0] || "C";
      if (!(d.opciones_cliente || []).length) {
        d.opciones_cliente = [{ clave: "A", nombre: (d.hoteles[0] && d.hoteles[0].nombre) || "", precio: TE.totales(d).total || "" }];
        return { clave: "B", nombre: "", precio: "" };
      }
      return { clave: libre, nombre: "", precio: "" };
    }
    if (n === "documentos") return { nombre: "", url: "" };
    if (n === "contactos") return { nombre: "", servicio: "", telefono: "", nota: "" };
    if (n === "sugerencias") return { titulo: "", texto: "", link: "" };
    if (n === "participantes") return { nombre: "", telefono: "", precio: "", estado: "apartado", habitacion: "", docs: false, notas: "", plan: [], cobros: [],
      factura: { estado: "por_emitir", nit: "CF", nombre: "", serie: "", numero: "", fecha: "" } };
  }

  async function guardar() {
    if (!actual) return;
    if (!actual.titulo.trim()) { toast("Ponle un nombre al viaje antes de guardar.", "error"); raiz.querySelector('[data-ruta="titulo"]').focus(); return; }
    actual.slug = TE.slugify(actual.slug || actual.titulo);
    delete actual._suf;
    var inpSlug = raiz.querySelector("#slug"); if (inpSlug) inpSlug.value = actual.slug;
    var b = raiz.querySelector("[data-guardar]");
    b.disabled = true; b.textContent = "Guardando…";
    TE.sincronizarPrecio(actual.datos);
    var vjG = actual.datos.interno && actual.datos.interno.viaje;
    if (vjG && vjG.activo) { var lugG = TE.infoIATA(codigoDestino()); vjG.lugar_clima = lugG && lugG.lat != null ? { lugar: lugG.ciudad, lat: lugG.lat, lon: lugG.lon } : null; }
    if (!+actual.datos.numero) {
      if (TE.esPaquete(actual)) {
        // Los paquetes llevan su propia numeración (P-001) y no gastan números de cotización
        try { actual.datos.numero = TE.siguienteNumero((await TE.db.listarPaquetes()).filter(TE.esPaquete)); } catch (e) { actual.datos.numero = 1; }
      } else {
        try { var todas = await TE.db.listar(); actual.datos.numero = TE.siguienteNumero(todas.concat(cache)); } catch (e) { actual.datos.numero = TE.siguienteNumero(cache); }
      }
    }
    try {
      var guardada;
      try { guardada = await TE.db.guardar(actual); }
      catch (err) {
        if (err.code !== "conflicto") throw err;
        var pisar = await dialogo("Esta cotización se cambió en otro dispositivo después de que la abriste. Si guardas, se pierden esos cambios. Para verlos, cancela y recarga la página.", { ok: "Guardar los míos encima", cancelar: "Cancelar", peligro: true });
        if (!pisar) { toast("No se guardó. Recarga la página para ver la otra versión."); return; }
        guardada = await TE.db.guardar(actual, { forzar: true });
      }
      actual.created_at = guardada.created_at || actual.created_at;
      sucio = false; slugManual = true;
      if (location.hash !== "#/editar/" + encodeURIComponent(actual.id)) {
        history.replaceState(null, "", "#/editar/" + encodeURIComponent(actual.id));
        hashAnterior = location.hash;
      }
      var i = cache.findIndex(function (x) { return x.id === actual.id; });
      var limpia = JSON.parse(JSON.stringify(actual));
      if (TE.esPaquete(actual)) { if (i >= 0) cache.splice(i, 1); }
      else if (i >= 0) cache[i] = limpia; else cache.unshift(limpia);
      if (guardada._webError) toast("Se guardó, pero no se pudo actualizar en la web. Revisa tu conexión y vuelve a guardar.", "error");
      var g = raiz.querySelector("[data-ed-guardado]");
      if (g) { g.textContent = "Guardado"; g.className = "ed-guardado ed-guardado--ok"; }
      var nEl = raiz.querySelector("[data-ed-num]"); if (nEl) nEl.textContent = TE.numeroTxt(actual);
      if (actual._aceptadaEnLinea) {
        delete actual._aceptadaEnLinea;
        raiz.querySelectorAll('[data-ruta="estado"]').forEach(function (s) { s.value = "aceptada"; });
        setTimeout(function () { toast("Tu cliente ya la había aceptado en línea. Quedó como Aceptada y se guardaron tus cambios."); }, 2900);
      }
      var menuEd = raiz.querySelector(".ed-mas__menu");
      if (menuEd && !menuEd.querySelector("[data-eliminar]")) menuEd.insertAdjacentHTML("beforeend",
        '<button type="button" data-duplicar-actual>' + I.copia + "Duplicar</button>" +
        '<button type="button" class="peligro" data-eliminar>' + I.cerrar + "Eliminar cotización</button>");
      pintarNav();
      if (TE.panelVistas) TE.panelVistas.alGuardar(limpia).then(function () { cargarClientesEditor(); });
      toast(actual.estado === "borrador" ? "Guardada. Está en borrador: cámbiala a Enviada para que tu cliente la vea." : "Cambios guardados. El link ya muestra esta versión.");
      if (actual._viajeError) {
        delete actual._viajeError;
        setTimeout(function () { toast("La cotización se guardó, pero no se pudo actualizar su link de Mi viaje. Publica las reglas nuevas de Firestore (LEEME.md).", "error"); }, 2600);
      }
      pintarViaje();
    } catch (e) {
      console.error(e);
      toast(e.message || "No se pudo guardar. Revisa tu conexión.", "error");
    } finally {
      b.disabled = false; b.textContent = "Guardar";
    }
  }

  /* ---------- eventos (delegados) ---------- */
  raiz.addEventListener("input", function (e) {
    var el = e.target, r = el.getAttribute("data-ruta");
    if (!r || !actual) return;
    var v = el.type === "checkbox" ? el.checked : el.value;
    if (el.classList.contains("mayus")) { v = v.toUpperCase(); el.value = v; }
    if (el.hasAttribute("data-num")) v = v === "" ? "" : +v;
    asignar(actual, r, v);
    sucio = true;
    if (r === "slug") slugManual = true;
    if (r === "titulo" && !slugManual) {
      actual.slug = TE.slugify(v) + "-" + (actual._suf || (actual._suf = TE.sufijo()));
      var s = raiz.querySelector("#slug"); if (s) s.value = actual.slug;
    }
    if (/precios|adultos|ninos|infantes/.test(r)) refrescarTotales();
    if (/precios|opciones_pago|interno|adultos|ninos|infantes|datos\.salida|anticipo_monto/.test(r)) refrescarVistaPagos();
    if (r === "datos.salida" || r === "datos.regreso") { pintarItinerario(); }
    if (/interno|adultos|ninos|infantes/.test(r)) { refrescarCalc(); refrescarOperacion(); }
    if (r === "datos.interno.cliente_id" || r === "datos.interno.grupo.activo") pintarOperacion();
    if (/^datos\.opciones_cliente\.\d+\.precio$/.test(r) && el.dataset.antes !== String(TE.opcionesValidas(actual.datos).length)) { el.dataset.antes = String(TE.opcionesValidas(actual.datos).length); pintarHoteles(); }
    if (r === "estado" && v === "aceptada" && !actual.datos.interno.aceptada_el) actual.datos.interno.aceptada_el = TE.hoyISO();
    if (r === "estado" && v === "aceptada" && planAutomatico(actual.datos)) { pintarOperacion(); setTimeout(function () { toast("Armé su plan de pagos con la reserva y el saldo pendiente. Lo ves en Pagos y pendientes."); }, 3200); }
    if (/(cobros|pagos_prov)\.\d+\.moneda$/.test(r)) {
      var pagoM = obtener(actual, r.replace(/\.moneda$/, ""));
      if (pagoM && v !== actual.datos.precios.moneda && !pagoM.tipo_cambio && tcAjustes) pagoM.tipo_cambio = +tcAjustes;
      pintarOperacion();
    }
    if ((r === "datos.salida" || r === "datos.regreso") && TE.recalcularChecklist(actual.datos)) { pintarOperacion(); toast("Moví las fechas del check-list con las nuevas fechas del viaje."); }
    if (/checklist\.\d+\.hecho$/.test(r)) { var filaC = el.closest(".op-check__fila"); if (filaC) filaC.classList.toggle("hecho", el.checked); }
    if (r === "estado") raiz.querySelectorAll('[data-ruta="estado"]').forEach(function (x) { if (x !== el) x.value = v; });
    if (r === "estado" && v === "aceptada" && !(actual.datos.interno.checklist || []).length && actual.datos.salida) {
      TE.db.leerAjustes().then(function (aj) {
        actual.datos.interno.checklist = TE.generarChecklist(actual.datos, TE.copiaAjustes(aj).checklist);
        pintarOperacion(); pintarNav();
        toast("Viaje confirmado: cargué tu check-list con fechas. Lo ves en Pagos y pendientes.");
      });
    }
    if (r === "titulo") { var tt = raiz.querySelector("[data-ed-titulo]"); if (tt) tt.textContent = v || "Sin título"; }
    // Si cambias la aerolínea o el vuelo, el logo se vuelve a buscar con el código nuevo
    var mL = /^datos\.vuelos\.(\d+)\.(aerolinea|vuelo)$/.exec(r); if (mL && actual.datos.vuelos[+mL[1]]) delete actual.datos.vuelos[+mL[1]].logo;
    // "CM 123" en el número de vuelo pone la aerolínea si está vacía
    var mV = /^datos\.vuelos\.(\d+)\.vuelo$/.exec(r), cV = mV && /^([A-Z0-9]{2})\s?\d/.exec(String(v));
    if (cV && TE.aerolineaPorCodigo && !String(actual.datos.vuelos[+mV[1]].aerolinea || "").trim()) {
      var aV = TE.aerolineaPorCodigo(cV[1]);
      if (aV) { actual.datos.vuelos[+mV[1]].aerolinea = aV.nombre; var fA = raiz.querySelector('[data-ruta="datos.vuelos.' + mV[1] + '.aerolinea"]'); if (fA) fA.value = aV.nombre; }
    }
    if (el.getAttribute("data-sug") === "iata") { var ay = el.closest(".campo").querySelector(".ayuda"); if (ay) ay.innerHTML = infoAeropuerto(v); }
    if (r === "datos.pago.fecha_limite") { delete actual.datos.pago.limite_dias; var la = raiz.querySelector("[data-limite-ayuda]"); if (la) la.textContent = "Elige un atajo o pon la fecha a mano."; }
    if (r === "datos.salida" && TE.ajustarFechaLimite(actual.datos)) { var fl = raiz.querySelector('[data-ruta="datos.pago.fecha_limite"]'); if (fl) fl.value = actual.datos.pago.fecha_limite; }
    if (!actual._ajustes && /precios|pago|interno|adultos|ninos|infantes|salida|opciones_/.test(r)) refrescarResumenPago();
    if (!actual._ajustes) marcarCambios();
  });
  raiz.addEventListener("change", async function (e) {
    if (e.target.hasAttribute("data-restaurar")) {
      var arch = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!arch) return;
      try {
        var datosR = JSON.parse(await arch.text());
        var nR = (datosR.cotizaciones || []).length;
        var okR = await dialogo("Vas a cargar " + nR + " cotizaciones, " + (datosR.clientes || []).length + " clientes, " + (datosR.seguimientos || []).length + " seguimientos y " + (datosR.movimientos || []).length + " movimientos del " + TE.fecha((datosR.fecha || "").slice(0, 10)) + ". Lo que tenga el mismo registro se reemplaza. ¿Seguir?", { ok: "Restaurar" });
        if (!okR) return;
        var cargados = await TE.db.restaurar(datosR, function (n, tot) { toast("Restaurando… " + n + " de " + tot); });
        cache = await TE.db.listar();
        toast("Listo: se restauraron " + cargados + " registros.");
        vistaAjustes();
      } catch (err) { console.error(err); toast(err.message || "No se pudo leer ese archivo.", "error"); }
      return;
    }
    var sub = e.target.getAttribute("data-subir-fotos");
    if (sub) {
      var archivos = Array.prototype.slice.call(e.target.files || []);
      var w = e.target.closest("[data-fotos]"), una = w.hasAttribute("data-una");
      if (!archivos.length) return;
      w.classList.add("fotos--subiendo");
      var txt = w.querySelector(".fotos__subir span:last-child"); if (txt) txt.textContent = "Subiendo…";
      var carpeta = actual.id;
      for (var k = 0; k < archivos.length; k++) {
        try { ponerFoto(sub, await TE.db.subirFoto(archivos[k], carpeta), una); sucio = true; }
        catch (err) { toast(err.message || "No se pudo subir la foto.", "error"); }
        if (una) break;
      }
      refrescarFotos(sub);
      if (!actual._ajustes) marcarCambios();
      return;
    }
    var r = e.target.getAttribute("data-ruta");
    if (r && e.target.getAttribute("data-sug") === "iata") normalizarIATA(e.target);
    if (r === "datos.pago.reserva_modo") {
      var pm = actual.datos.pago, nuevoModo = e.target.value;
      ["anticipo_pct", "anticipo_viajero", "anticipo_monto"].forEach(function (k) { delete pm[k]; });
      var aj = ajustesEd || {};
      if (aj.reserva_modo === nuevoModo && +aj.reserva_valor > 0) pm[nuevoModo === "pct" ? "anticipo_pct" : nuevoModo === "viajero" ? "anticipo_viajero" : "anticipo_monto"] = +aj.reserva_valor;
      sucio = true; pintarPago(); refrescarVistaPagos(); marcarCambios();
      var cv = raiz.querySelector('#b-pago [data-ruta^="datos.pago.anticipo_"]'); if (cv && !cv.value) cv.focus();
    }
    if (r === "datos.precios.moneda") { pintarPrecio(); pintarPago(); }
    if (r && e.target.type === "checkbox") { asignar(actual, r, e.target.checked); sucio = true; refrescarTotales(); refrescarVistaPagos(); }
    if (r && /rubros\.\d+\.(tipo|calculo)$/.test(r)) repintar("rubros");
    if (r && /impuestos\.\d+\.calculo$/.test(r)) repintar("impuestos");
    if (r && r.indexOf("datos.secciones.") === 0) {
      aplicarSecciones(); pintarSecciones(); aplicarSecciones(); pintarCabSeccion(); pintarNav();
    }
    // Las fechas y nombres de vuelos, traslados, hoteles y tours cambian los íconos automáticos del itinerario
    if (r && /^datos\.(salida|(vuelos|traslados|hoteles|tours)\.\d+\.(fecha|entrada|salida|destino|nombre|hora|modalidad|trayecto))$/.test(r)) {
      if (actual.datos.itinerario.length) pintarItinerario();
    }
  });

  raiz.addEventListener("click", async function (e) {
    var t = e.target.closest("button, a");
    if (!t) return;

    if (t.hasAttribute("data-salir")) { await TE.auth.salir(); return vistaLogin(); }
    var menuMas = t.closest(".ed-mas"); if (menuMas && t.tagName === "BUTTON") menuMas.open = false;

    if (t.hasAttribute("data-filtro")) {
      var fv = t.getAttribute("data-filtro");
      filtroLista.estado = filtroLista.estado === fv && t.classList.contains("stat") ? "todas" : fv;
      pintarLista(); return;
    }
    if (t.hasAttribute("data-ir-sec")) { irSeccion(t.getAttribute("data-ir-sec")); return; }
    if (t.hasAttribute("data-modo-precio")) {
      var modo = t.getAttribute("data-modo-precio"), dp = actual.datos;
      if (dp.precios.modo === modo || (modo === "lineas" && !dp.precios.modo)) return;
      dp.precios.modo = modo;
      if (modo === "calculadora") {
        dp.interno = dp.interno || { costos: [], rubros: [], impuestos: [], precio_manual: "" };
        if (!(dp.interno.rubros || []).length) {
          try { var ajM = TE.copiaAjustes(await TE.db.leerAjustes()); dp.interno.rubros = JSON.parse(JSON.stringify(ajM.rubros)); if (!(dp.interno.impuestos || []).length) dp.interno.impuestos = JSON.parse(JSON.stringify(ajM.impuestos || [])); }
          catch (err) { dp.interno.rubros = JSON.parse(JSON.stringify(TE.AJUSTES_PAGO_BASE.rubros)); }
        }
      }
      sucio = true; pintarPrecio(); return;
    }
    if (t.hasAttribute("data-redondear")) {
      var rc = TE.calculoPrecio(actual.datos), paso = +t.getAttribute("data-redondear");
      var baseR = rc.manual || rc.sugerido;
      if (!baseR) { toast("Primero agrega el costo base."); return; }
      actual.datos.interno.precio_manual = Math.ceil(baseR / paso - 1e-9) * paso;
      var pm = raiz.querySelector("#precio-manual"); if (pm) pm.value = actual.datos.interno.precio_manual;
      sucio = true; refrescarCalc(); refrescarVistaPagos(); return;
    }
    if (t.hasAttribute("data-sin-manual")) {
      actual.datos.interno.precio_manual = "";
      var pm2 = raiz.querySelector("#precio-manual"); if (pm2) pm2.value = "";
      sucio = true; refrescarCalc(); refrescarVistaPagos(); return;
    }
    if (t.hasAttribute("data-op-plan")) {
      var tipoP = t.getAttribute("data-op-plan");
      if (actual.datos.interno.plan.length && !(await dialogo("¿Cambiar el plan de pagos por uno nuevo?", { ok: "Cambiar" }))) return;
      var planN = TE.generarPlan(actual.datos, tipoP);
      if (!planN.length) { toast(tipoP === "mensual" || tipoP === "quincenal" ? "No alcanzan las fechas para cuotas antes del viaje. Prueba quincenal o reserva + saldo." : "Primero pon el precio y la fecha de salida.", "error"); return; }
      actual.datos.interno.plan = planN; sucio = true; pintarOperacion(); return;
    }
    if (t.hasAttribute("data-respaldo")) {
      try {
        var resp = await TE.db.respaldo();
        var aR = document.createElement("a");
        aR.href = URL.createObjectURL(new Blob([JSON.stringify(resp, null, 1)], { type: "application/json" }));
        aR.download = "respaldo-travel-expert-" + TE.hoyISO() + ".json";
        document.body.appendChild(aR); aR.click(); setTimeout(function () { URL.revokeObjectURL(aR.href); aR.remove(); }, 500);
        toast("Respaldo descargado: " + resp.cotizaciones.length + " cotizaciones y " + resp.clientes.length + " clientes.");
      } catch (err) { toast(err.message || "No se pudo armar el respaldo.", "error"); }
      return;
    }
    if (t.hasAttribute("data-op-cuadrar")) {
      var ecC = TE.estadoCobro(actual), planC = actual.datos.interno.plan;
      var ult = planC.filter(function (p) { return p.fecha && +p.monto > 0; }).sort(function (a, c) { return a.fecha.localeCompare(c.fecha); }).pop();
      var nuevoM = ult ? Math.round((+ult.monto + ecC.total - ecC.sumaPlan) * 100) / 100 : 0;
      if (!ult || nuevoM <= 0) { toast("No se puede ajustar solo el último pago. Arma el plan de nuevo.", "error"); return; }
      ult.monto = nuevoM; sucio = true; pintarOperacion(); toast("Listo: el último pago quedó en " + TE.dinero(nuevoM, actual.datos.precios.moneda) + "."); return;
    }
    if (t.hasAttribute("data-op-recalcular")) {
      var nR = TE.recalcularChecklist(actual.datos);
      sucio = sucio || nR > 0; pintarOperacion();
      toast(nR ? "Actualicé " + nR + (nR === 1 ? " fecha." : " fechas.") : "Las fechas ya coinciden con el viaje."); return;
    }
    if (t.hasAttribute("data-op-plan-todos")) {
      var tipoT = t.getAttribute("data-op-plan-todos"), dT = actual.datos, nT = 0;
      (dT.interno.participantes || []).forEach(function (p) {
        if (p.estado === "cancelado" || (p.plan || []).length) return;
        var pl = TE.generarPlanMonto(dT, +p.precio > 0 ? +p.precio : TE.precioGrupo(dT), tipoT, +(dT.interno.grupo.reserva) || 0);
        if (pl.length) { p.plan = pl; nT++; }
      });
      if (!nT) { toast("Todos ya tienen plan, o no alcanzan las fechas antes del viaje.", "error"); return; }
      sucio = true; pintarOperacion(); toast("Armé el plan de " + nT + (nT === 1 ? " participante." : " participantes.")); return;
    }
    if (t.hasAttribute("data-op-comprobante")) {
      TE.panelVistas.comprobante(JSON.parse(JSON.stringify(actual)), +t.getAttribute("data-op-comprobante"), null);
      return;
    }
    if (t.hasAttribute("data-op-part-abrir")) {
      TE.panelVistas.hojaParticipante(actual, +t.getAttribute("data-op-part-abrir"), { enEditor: true, alCambiar: function () { sucio = true; pintarOperacion(); pintarNav(); marcarCambios(); } });
      return;
    }
    if (t.hasAttribute("data-op-pagar")) {
      var iP = +t.getAttribute("data-op-pagar"), lP = TE.estadoProveedores(actual).lineas[iP];
      actual.datos.interno.pagos_prov.push({ fecha: TE.hoyISO(), costo: iP, monto: lP ? lP.saldo : "", moneda: actual.datos.precios.moneda, tipo_cambio: "", forma: "transferencia", referencia: "" });
      sucio = true; pintarOperacion();
      var nuevosP = raiz.querySelectorAll(".op-fila--prov"); if (nuevosP.length) { var ultP = nuevosP[nuevosP.length - 1].querySelector('[data-ruta$=".monto"]'); if (ultP) ultP.focus(); }
      return;
    }
    if (t.hasAttribute("data-op-checklist")) {
      if (!actual.datos.salida) { toast("Pon la fecha de salida en Datos del viaje para calcular las fechas.", "error"); }
      if (actual.datos.interno.checklist.length && !(await dialogo("¿Agregar tu check-list a los pendientes que ya tiene este viaje?", { ok: "Agregar" }))) return;
      try {
        var ajC = TE.copiaAjustes(await TE.db.leerAjustes());
        actual.datos.interno.checklist = actual.datos.interno.checklist.concat(TE.generarChecklist(actual.datos, ajC.checklist));
        sucio = true; pintarOperacion();
      } catch (err) { toast("No se pudieron leer tus ajustes.", "error"); }
      return;
    }
    if (t.hasAttribute("data-op-crear-ficha")) {
      var fichaN = { nombre: actual.cliente || "", telefono: "", email: "", origen: "whatsapp", cumple: "", notas: "" };
      if (!fichaN.nombre) { toast("Escribe el nombre del cliente en Datos del viaje.", "error"); irSeccion("datos"); return; }
      try { fichaN = await TE.db.reg.guardar("clientes", fichaN); clientesEd.unshift(fichaN); actual.datos.interno.cliente_id = fichaN.id; sucio = true; pintarOperacion(); toast("Ficha creada. Agrega su teléfono desde Clientes."); }
      catch (err) { toast("No se pudo crear la ficha.", "error"); }
      return;
    }
    if (t.hasAttribute("data-regimen")) {
      var rg = TE.REGIMENES.filter(function (x) { return x[0] === t.getAttribute("data-regimen"); })[0];
      var listaI = listaPorNombre("impuestos");
      if (listaI.length && !(await dialogo("¿Cambiar los impuestos por los de «" + rg[1] + "»?", { ok: "Cambiar" }))) return;
      listaI.splice.apply(listaI, [0, listaI.length].concat(JSON.parse(JSON.stringify(rg[2]))));
      sucio = true; repintar("impuestos"); toast("Listo: cargué «" + rg[1] + "». Revisa los porcentajes con tu contador.");
      return;
    }
    if (t.hasAttribute("data-impuestos-ajustes")) {
      try { actual.datos.interno.impuestos = JSON.parse(JSON.stringify(TE.copiaAjustes(await TE.db.leerAjustes()).impuestos || [])); sucio = true; pintarPrecio(); toast("Listo: se usaron tus impuestos de Ajustes."); }
      catch (err) { toast("No se pudieron leer tus ajustes.", "error"); }
      return;
    }
    if (t.hasAttribute("data-rubros-ajustes")) {
      var okR = !(actual.datos.interno.rubros || []).length || await dialogo("¿Cambiar los rubros de esta cotización por los de tus Ajustes de pago?", { ok: "Usar mis rubros" });
      if (!okR) return;
      try { actual.datos.interno.rubros = JSON.parse(JSON.stringify(TE.copiaAjustes(await TE.db.leerAjustes()).rubros)); sucio = true; pintarPrecio(); toast("Listo: se usaron tus rubros de Ajustes."); }
      catch (err) { toast("No se pudieron leer tus ajustes.", "error"); }
      return;
    }
    if (t.hasAttribute("data-vista-abrir")) {
      raiz.querySelector(".ed").classList.add("ed--vista-abierta");
      document.documentElement.classList.add("sin-scroll");
      setTimeout(ajustarVista, 20); enviarVista(seccionActiva); return;
    }
    if (t.hasAttribute("data-vista-cerrar")) {
      raiz.querySelector(".ed").classList.remove("ed--vista-abierta");
      document.documentElement.classList.remove("sin-scroll"); return;
    }
    if (t.hasAttribute("data-disp")) {
      var compu = t.getAttribute("data-disp") === "compu";
      raiz.querySelector(".ed").classList.toggle("ed--compu", compu);
      raiz.querySelectorAll("[data-disp]").forEach(function (b) { var on = b === t; b.classList.toggle("activa", on); b.setAttribute("aria-checked", on); });
      ajustarVista(); return;
    }
    if (t.hasAttribute("data-wa-actual")) {
      if (sucio) await guardar();
      if (sucio) return;
      if (actual.estado === "borrador" && !TE.esPaquete(actual)) toast("Ojo: está en borrador. Cámbiala a Enviada para que tu cliente la pueda abrir.");
      abrir(linkWhatsApp(actual)); return;
    }
    if (t.hasAttribute("data-duplicar-actual")) {
      if (sucio) await guardar();
      if (sucio) return;
      var copiaA = TE.duplicar(actual);
      try { await TE.panel.guardarCopia(copiaA); toast(TE.enWeb(copiaA) ? "Duplicado. Cambia las fechas y el precio, y actívalo en Publicar en la web." : "Duplicada. Ahora cambia los datos del nuevo cliente."); location.hash = "#/editar/" + encodeURIComponent(copiaA.id); }
      catch (err) { toast(err.message || "No se pudo duplicar.", "error"); }
      return;
    }

    if (t.hasAttribute("data-agregar")) {
      var n = t.getAttribute("data-agregar");
      listaPorNombre(n).push(nuevoElemento(n)); sucio = true; repintar(n);
      var bloque = n === "lineas" || n === "costos" ? "b-precio" : n === "rubros" ? (actual._ajustes ? "b-rubros" : "b-precio") : n === "impuestos" ? (actual._ajustes ? "b-impuestos" : "b-precio") : n === "checklist" ? (actual._ajustes ? "b-checklist" : "b-operacion") : /^(plan|cobros|pagos_prov|participantes)$/.test(n) ? "b-operacion" : n === "opciones_cliente" ? "b-precio" : /^(documentos|contactos|sugerencias)$/.test(n) ? "b-viaje" : "b-" + n;
      var campos = document.querySelectorAll("#" + bloque + " [data-ruta]");
      var primero = Array.prototype.filter.call(campos, function (c) { return c.dataset.ruta.indexOf((n === "cuotas" ? "cuotas_lista" : n) + "." + (listaPorNombre(n).length - 1) + ".") >= 0; })[0];
      if (primero) primero.focus();
      return;
    }
    if (t.hasAttribute("data-foto-quitar")) {
      var rq = t.getAttribute("data-foto-quitar"), wq = t.closest("[data-fotos]");
      if (wq.hasAttribute("data-una")) asignar(actual, rq, ""); else listaFotos(rq).splice(+t.getAttribute("data-i"), 1);
      sucio = true; refrescarFotos(rq); return;
    }
    if (t.hasAttribute("data-foto-mover")) {
      var rm = t.getAttribute("data-foto-mover"), fm = listaFotos(rm), im = +t.getAttribute("data-i");
      var x = fm[im]; fm[im] = fm[im - 1]; fm[im - 1] = x; sucio = true; refrescarFotos(rm); return;
    }
    if (t.hasAttribute("data-foto-link")) {
      var rl = t.getAttribute("data-foto-link"), wl = t.closest("[data-fotos]");
      var u = await dialogo("Pega el link de la foto:", { pedir: "https://…", ok: "Agregar" });
      u = typeof u === "string" ? u.trim() : "";
      if (!u) return;
      if (!/^https?:\/\//i.test(u)) { toast("El link debe empezar con https://", "error"); return; }
      ponerFoto(rl, u, wl.hasAttribute("data-una")); sucio = true; refrescarFotos(rl); return;
    }
    if (t.hasAttribute("data-agregar-fee")) {
      actual.datos.precios.lineas.push({ concepto: "Fee de emisión Travel Expert", cantidad: TE.viajeros(actual.datos) || 1, unitario: 30 });
      sucio = true; pintarPrecio(); return;
    }
    if (t.hasAttribute("data-quitar")) {
      var lq = listaPorNombre(t.getAttribute("data-quitar"));
      lq.splice(+t.getAttribute("data-i"), 1); sucio = true; repintar(t.getAttribute("data-quitar")); return;
    }
    if (t.hasAttribute("data-mover")) {
      var lm = listaPorNombre(t.getAttribute("data-mover")), i = +t.getAttribute("data-i"), j = i + (+t.getAttribute("data-dir"));
      if (j < 0 || j >= lm.length) return;
      var tmp = lm[i]; lm[i] = lm[j]; lm[j] = tmp; sucio = true; repintar(t.getAttribute("data-mover")); return;
    }
    if (t.hasAttribute("data-plantilla")) {
      var pl = TE.PLANTILLAS.filter(function (x) { return x[0] === t.getAttribute("data-plantilla"); })[0];
      TE.SECCIONES.forEach(function (s) { actual.datos.secciones[s[0]] = pl[2].indexOf(s[0]) >= 0; });
      sucio = true; pintarSecciones(); aplicarSecciones();
      toast("Listo: " + pl[1].toLowerCase() + ". Puedes prender o apagar cada sección.");
      return;
    }
    if (t.hasAttribute("data-promo-semana")) {
      var o = actual.datos.opciones_pago;
      o.promo = o.promo || {};
      o.promo.activa = true;
      o.promo.hasta = TE.sumarDias(TE.hoyISO(), 7);
      if (!+o.promo.descuento) o.promo.descuento = "";
      sucio = true; pintarOpciones();
      var campoDesc = raiz.querySelector('[data-ruta="datos.opciones_pago.promo.descuento"]');
      if (campoDesc && !campoDesc.value) campoDesc.focus();
      return;
    }
    if (t.hasAttribute("data-usar-ajustes")) {
      try {
        var promoActual = actual.datos.opciones_pago && actual.datos.opciones_pago.promo;
        actual.datos.opciones_pago = TE.copiaAjustes(await TE.db.leerAjustes());
        TE.limpiarAjustesInternos(actual.datos.opciones_pago);
        if (promoActual) actual.datos.opciones_pago.promo = promoActual;
        sucio = true; pintarOpciones(); toast("Listo: se aplicaron tus ajustes de pago.");
      } catch (err) { toast("No se pudieron leer tus ajustes de pago.", "error"); }
      return;
    }
    if (t.hasAttribute("data-guardar-ajustes")) {
      var a = actual.datos.opciones_pago;
      a.cuotas_lista = (a.cuotas_lista || []).filter(function (c) { return +c.n > 1; });
      try { await TE.db.guardarAjustes(a); sucio = false; pintarOpciones(); toast("Ajustes de pago guardados."); }
      catch (err) { console.error(err); toast("No se pudieron guardar los ajustes.", "error"); }
      return;
    }
    if (t.hasAttribute("data-llenar-itinerario")) {
      var dd = actual.datos, antesN = dd.itinerario.filter(function (x) { return x.titulo && x.detalle; }).length;
      dd.itinerario = TE.generarItinerario(dd);
      sucio = true; pintarItinerario(); marcarCambios();
      toast("Listo: armé " + (dd.itinerario.length - antesN) + " días con tus vuelos, hotel y tours. Revísalos y cámbiales lo que quieras.");
      return;
    }
    if (t.hasAttribute("data-sugerir-dia")) {
      var di = +t.getAttribute("data-sugerir-dia"), dia = actual.datos.itinerario[di];
      var sd = TE.sugerirDia(actual.datos, di);
      if (!sd || !dia) return;
      if ((String(dia.titulo || "").trim() || String(dia.detalle || "").trim()) && !(await dialogo("¿Reemplazar lo que escribiste en el día " + (di + 1) + " por: “" + sd.titulo + "”?", { ok: "Reemplazar" }))) return;
      dia.titulo = sd.titulo; dia.detalle = sd.detalle;
      sucio = true; pintarItinerario(); marcarCambios(); return;
    }
    if (t.hasAttribute("data-llenar-incluye")) {
      var modoI = t.getAttribute("data-llenar-incluye");
      if (modoI === "todo" && (TE.lineasTexto(actual.datos.incluye).length || TE.lineasTexto(actual.datos.no_incluye).length) &&
        !(await dialogo("Se borra lo que tienes en Incluye y No incluye y se arma de nuevo con los datos de la cotización. ¿Seguir?", { ok: "Volver a armar" }))) return;
      llenarIncluye(modoI);
      toast(modoI === "todo" ? "Listo: armé Incluye y No incluye con tu cotización." : "Agregué lo que faltaba. Lo que ya tenías no se tocó.");
      return;
    }
    if (t.hasAttribute("data-reserva-valor")) {
      var pR = actual.datos.pago, mR = modoReserva(pR);
      pR[mR === "pct" ? "anticipo_pct" : mR === "viajero" ? "anticipo_viajero" : "anticipo_monto"] = +t.getAttribute("data-reserva-valor");
      sucio = true; pintarPago(); marcarCambios(); refrescarVistaPagos(); return;
    }
    if (t.hasAttribute("data-limite-dias")) {
      var pL = actual.datos.pago;
      if (!actual.datos.salida) { toast("Primero pon la fecha de salida en Datos del viaje.", "error"); return; }
      pL.limite_dias = +t.getAttribute("data-limite-dias");
      TE.ajustarFechaLimite(actual.datos);
      sucio = true; pintarPago(); marcarCambios(); return;
    }
    if (t.hasAttribute("data-vigencia-dias")) {
      var pV = actual.datos.pago, vd = t.getAttribute("data-vigencia-dias");
      if (vd === "limite") {
        if (!pV.fecha_limite) { toast("Primero elige la fecha límite de pago.", "error"); return; }
        pV.vigencia = pV.fecha_limite;
      } else pV.vigencia = TE.sumarDias(TE.hoyISO(), +vd);
      sucio = true; pintarPago(); marcarCambios(); return;
    }
    if (t.hasAttribute("data-cargar-costos")) { cargarCostos(); return; }
    if (t.hasAttribute("data-biblio-abrir")) { abrirBiblioteca(); return; }
    if (t.hasAttribute("data-viaje-activar")) {
      var vA = actual.datos.interno.viaje = actual.datos.interno.viaje || {};
      vA.activo = true; vA.token = vA.token || TE.tokenViaje();
      if (vA.antes == null) vA.antes = TE.ANTES_VIAJAR_BASE;
      if (vA.mostrar_pagos == null) vA.mostrar_pagos = true;
      if (vA.mostrar_clima == null) vA.mostrar_clima = true;
      llenarGuia(vA, true);
      sucio = true; pintarViaje(); pintarNav(); marcarCambios();
      toast("Listo. Llena los códigos de reserva que tengas y guarda: al guardar, el link queda activo.");
      return;
    }
    if (t.hasAttribute("data-viaje-guia")) {
      var resG = llenarGuia(actual.datos.interno.viaje, false);
      sucio = true; pintarViaje(); marcarCambios();
      toast(resG ? "Listo: " + resG + ". Revísalo y quita lo que no aplique." : "La guía ya estaba completa. Puedes editar cada parte a mano.");
      return;
    }
    if (t.hasAttribute("data-viaje-tips")) {
      var vT = actual.datos.interno.viaje, nuevosT = TE.tipsDePais(TE.paisIATA(codigoDestino()));
      var yaT = {}; TE.lineasTexto(vT.tips).forEach(function (l) { yaT[norm(l)] = 1; });
      var sumar = nuevosT.filter(function (l) { return !yaT[norm(l)]; });
      vT.tips = TE.lineasTexto(vT.tips).concat(sumar).join("\n");
      sucio = true; pintarViaje(); marcarCambios();
      toast(sumar.length ? "Agregué " + sumar.length + " tips. Revísalos antes de enviarlo." : "Ya tenías esos tips."); return;
    }
    if (t.hasAttribute("data-viaje-sug")) {
      var dS = actual.datos, vS = dS.interno.viaje; vS.sugerencias = vS.sugerencias || [];
      var enUso = {}; (dS.itinerario || []).concat(vS.sugerencias).forEach(function (x) { if (x.titulo) enUso[norm(x.titulo)] = 1; });
      var nuevasS = TE.ideasDelViaje(dS).filter(function (x) { return !enUso[norm(x[0])]; });
      nuevasS.forEach(function (x) { vS.sugerencias.push({ titulo: x[0], texto: x[1], link: "" }); });
      sucio = true; pintarViaje(); marcarCambios();
      toast(nuevasS.length ? "Agregué " + nuevasS.length + " sugerencias que no están en su itinerario. Quita las que no apliquen." : "Esas ideas ya están en su itinerario o en sus sugerencias."); return;
    }
    if (t.hasAttribute("data-viaje-provs")) {
      var dP = actual.datos, vP = dP.interno.viaje; vP.contactos = vP.contactos || [];
      var usados = {};
      ((dP.interno || {}).costos || []).forEach(function (l) { if (l.proveedor) usados[norm(l.proveedor)] = 1; });
      (dP.hoteles || []).forEach(function (h) { if (h.nombre) usados[norm(h.nombre)] = 1; });
      (dP.vuelos || []).forEach(function (x) { if (x.aerolinea) usados[norm(x.aerolinea)] = 1; });
      var lista = [];
      try { lista = await TE.db.reg.listar("proveedores"); } catch (err) {}
      var yaC = {}; vP.contactos.forEach(function (c) { yaC[norm(c.nombre)] = 1; });
      var nuevosP = lista.filter(function (p) { return usados[norm(p.nombre)] && p.telefono && !yaC[norm(p.nombre)]; });
      var TIPOS = { aerolinea: "Aerolínea", hotel: "Hotel", operador: "Operador local", consolidador: "Consolidador", seguro: "Seguro de viaje", transporte: "Transporte" };
      nuevosP.forEach(function (p) { vP.contactos.push({ nombre: p.nombre, servicio: TIPOS[p.tipo] || "", telefono: p.telefono, nota: p.contacto ? "Contacto: " + p.contacto : "" }); });
      sucio = true; pintarViaje(); marcarCambios();
      toast(nuevosP.length ? "Agregué " + nuevosP.length + (nuevosP.length === 1 ? " proveedor" : " proveedores") + " de esta cotización. Quita los que tu cliente no deba llamar."
        : "No encontré proveedores de esta cotización con teléfono en tu directorio. Agrégalos en Proveedores o escríbelos aquí."); return;
    }
    if (t.hasAttribute("data-viaje-mismo-pnr")) {
      var pnr = String((actual.datos.vuelos[0] || {}).localizador || "").trim().toUpperCase();
      if (!pnr) { toast("Primero escribe el código del primer vuelo.", "error"); return; }
      actual.datos.vuelos.forEach(function (x) { if (x.origen || x.destino) x.localizador = pnr; });
      sucio = true; pintarViaje(); marcarCambios(); toast("Puse " + pnr + " en todos los vuelos. Cambia el de alguno si es de otra reserva."); return;
    }
    if (t.hasAttribute("data-viaje-desactivar")) {
      if (!(await dialogo("Tu cliente ya no podrá abrir su link de Mi viaje. Tus datos se quedan guardados y lo puedes volver a activar con el mismo link. ¿Desactivar?", { ok: "Desactivar" }))) return;
      actual.datos.interno.viaje.activo = false;
      sucio = true; pintarViaje(); pintarNav(); await guardar(); return;
    }
    if (t.hasAttribute("data-viaje-copiar") || t.hasAttribute("data-viaje-wa") || t.hasAttribute("data-viaje-abrir")) {
      var vL = actual.datos.interno.viaje || {};
      if (sucio) await guardar();
      if (sucio || !vL.token) return;
      var linkV = TE.linkViaje(vL.token);
      if (t.hasAttribute("data-viaje-copiar")) { await copiar(linkV); toast("Link de Mi viaje copiado."); }
      if (t.hasAttribute("data-viaje-abrir")) abrir(linkV);
      if (t.hasAttribute("data-viaje-wa")) {
        var cliV = clientesEd.filter(function (c) { return c.id === actual.datos.interno.cliente_id; })[0];
        var txtV = "¡Hola" + (actual.cliente ? " " + actual.cliente : "") + "! Aquí tienes toda la información de tu viaje" + (TE.ciudadViaje(actual.datos) ? " a " + TE.ciudadViaje(actual.datos) : "") +
          ": vuelos con tus códigos de reserva, hotel, itinerario, pagos y documentos. Guárdalo para tenerlo a mano: " + linkV;
        abrir(cliV && cliV.telefono ? TE.linkWA(cliV.telefono, txtV) : "https://wa.me/?text=" + encodeURIComponent(txtV));
      }
      return;
    }
    if (t.hasAttribute("data-ideas-dia")) { abrirIdeas(+t.getAttribute("data-ideas-dia")); return; }
    if (t.hasAttribute("data-guardar-dia")) { guardarDia(+t.getAttribute("data-guardar-dia")); return; }
    if (t.hasAttribute("data-biblio-guardar")) { guardarEnBiblioteca(+t.getAttribute("data-biblio-guardar")); return; }
    if (t.hasAttribute("data-guardar")) return guardar();

    if (t.hasAttribute("data-ver")) {
      if (sucio) await guardar();
      if (!sucio) abrir(linkDe(actual));
      return;
    }
    if (t.hasAttribute("data-ver-web") || t.hasAttribute("data-copiar-web")) {
      if (sucio) await guardar();
      if (sucio) return;
      if (t.hasAttribute("data-ver-web")) abrir(TE.linkPaquete(actual.slug));
      else { await copiar(TE.linkPaquete(actual.slug)); toast(TE.vistaPaquete(actual).visible ? "Link copiado." : "Link copiado. Ojo: aún no se ve en la web."); }
      return;
    }
    if (t.hasAttribute("data-copiar-actual")) {
      if (sucio) await guardar();
      if (sucio) return;
      await copiar(linkDe(actual));
      toast(TE.esPaquete(actual) ? (TE.vistaPaquete(actual).visible ? "Link copiado." : "Link copiado. Ojo: aún no se ve en la web.") : actual.estado === "borrador" ? "Link copiado. Ojo: en borrador tu cliente aún no la puede ver." : "Link copiado. Pégalo en WhatsApp.");
      return;
    }
    if (t.hasAttribute("data-copiar")) {
      var qc = cache.find(function (x) { return x.id === t.getAttribute("data-copiar"); });
      await copiar(TE.linkCotizacion(qc.slug));
      toast(qc.estado === "borrador" ? "Link copiado. Ojo: en borrador tu cliente aún no la puede ver." : "Link copiado. Pégalo en WhatsApp.");
      return;
    }
    if (t.hasAttribute("data-duplicar")) {
      var qd = cache.find(function (x) { return x.id === t.getAttribute("data-duplicar"); });
      var copia = TE.duplicar(qd);
      try {
        await TE.db.guardar(copia);
        toast("Duplicada. Ahora cambia los datos del nuevo cliente.");
        location.hash = "#/editar/" + encodeURIComponent(copia.id);
      } catch (err) { toast(err.message || "No se pudo duplicar.", "error"); }
      return;
    }
    if (t.hasAttribute("data-eliminar")) {
      var ok = await dialogo("¿Eliminar \"" + (actual.titulo || "esta cotización") + "\"? El link dejará de funcionar y no se puede deshacer.", { ok: "Eliminar", peligro: true });
      if (!ok) return;
      try {
        await TE.db.eliminar(actual.id); sucio = false;
        cache = cache.filter(function (x) { return x.id !== actual.id; });
        if (TE.panelVistas) await TE.panelVistas.alEliminar(actual.id);
        toast(TE.esPaquete(actual) ? "Paquete eliminado." : "Cotización eliminada."); location.hash = TE.esPaquete(actual) ? "#/paquetes" : "#/cotizaciones";
      }
      catch (err) { toast("No se pudo eliminar.", "error"); }
      return;
    }
  });

  // Cualquier botón que cambie la cotización (agregar, quitar, mover, fotos…) refresca menú y vista previa
  raiz.addEventListener("click", function () {
    setTimeout(function () { if (actual && !actual._ajustes && sucio && raiz.querySelector(".ed")) marcarCambios(); }, 0);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { var ed = raiz.querySelector(".ed--vista-abierta"); if (ed) { ed.classList.remove("ed--vista-abierta"); document.documentElement.classList.remove("sin-scroll"); } }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && actual) { e.preventDefault(); guardar(); }
  });
  window.addEventListener("beforeunload", function (e) {
    if (sucio) { e.preventDefault(); e.returnValue = ""; }
  });

  /* ---------- rutas ---------- */
  var hashAnterior = location.hash;
  /* Sugerencias debajo de los campos (admin/sugerencias.js) */
  if (TE.sug) TE.sug.iniciar(raiz, {
    contexto: function () { return { d: actual ? actual.datos || {} : {}, q: actual, cotizaciones: cache, clientes: clientesEd }; },
    alElegir: function (el, o) {
      var r = el.getAttribute("data-ruta") || "";
      if (!actual || actual._ajustes) return;
      var base = r.replace(/[^.]+$/, ""), obj = obtener(actual, base.slice(0, -1));
      // Un título de otro viaje trae su detalle si el día no tiene
      if (o.detalle && /itinerario\.\d+\.titulo$/.test(r) && obj && !String(obj.detalle || "").trim()) {
        obj.detalle = o.detalle;
        var det = raiz.querySelector('[data-ruta="' + base + 'detalle"]'); if (det) det.value = o.detalle;
      }
      // Un hotel o tour que ya cotizaste copia lo que le falte (fotos, régimen, detalle…)
      if (o.copiar && obj && /(hoteles|tours)\.\d+\.nombre$/.test(r)) {
        var campos = /hoteles/.test(r) ? ["ciudad", "habitacion", "tipo_habitacion", "regimen", "enlace", "fotos"] : ["duracion", "detalle", "fotos"];
        var copiados = 0;
        campos.forEach(function (k) {
          var vacio = Array.isArray(obj[k]) ? !obj[k].length : !String(obj[k] || "").trim();
          var tiene = Array.isArray(o.copiar[k]) ? o.copiar[k].length : String(o.copiar[k] || "").trim();
          if (vacio && tiene) { obj[k] = JSON.parse(JSON.stringify(o.copiar[k])); copiados++; }
        });
        if (copiados) { if (/hoteles/.test(r)) pintarHoteles(); else pintarTours(); toast("Copié los datos que tenías de “" + o.valor + "”. Revisa que sigan vigentes."); }
      }
      // Cliente de tu directorio: se liga su ficha
      if (o.clienteId && r === "cliente" && !actual.datos.interno.cliente_id) { actual.datos.interno.cliente_id = o.clienteId; pintarOperacion(); }
      if (el.getAttribute("data-sug") === "iata") normalizarIATA(el);
      sucio = true; marcarCambios();
    }
  });

  async function ruta() {
    document.documentElement.classList.remove("sin-scroll");
    var ses = await TE.auth.sesion();
    if (!ses) return vistaLogin();

    var h = location.hash || "#/";
    if (h === "#/ajustes") return vistaAjustes();
    if (h === "#/negocio" && TE.panelNegocio) { actual = null; return TE.panelNegocio.vista(); }
    if (h === "#/cotizaciones") return vistaLista();
    if (h === "#/paquetes" && TE.panelPaquetes) { actual = null; sucio = false; return TE.panelPaquetes.vista(); }
    actual = null;
    var vCRM = TE.panelVistas && TE.panelVistas.resolver(h);
    if (vCRM) { cache = await TE.db.listar().catch(function () { return cache; }); return vCRM(); }
    if (h.indexOf("#/nueva") === 0 || h === "#/nuevo-paquete") {
      var tipoWeb = h === "#/nuevo-paquete" ? "paquete" : h.indexOf("#/nueva-salida") === 0 ? "grupo" : "";
      var q = tipoWeb ? TE.nuevoPaquete(tipoWeb) : TE.nueva();
      var deSeg = (h.match(/[?&]seguimiento=([^&]+)/) || [])[1];
      q.datos.precios.moneda = (window.TE_CONFIG || {}).MONEDA || "USD";
      try {
        var aj = TE.copiaAjustes(await TE.db.leerAjustes());
        q.datos.interno.rubros = JSON.parse(JSON.stringify(aj.rubros || []));
        q.datos.interno.impuestos = JSON.parse(JSON.stringify(aj.impuestos || []));
        TE.aplicarPagoInicial(q.datos, aj);
        TE.limpiarAjustesInternos(aj);
        q.datos.opciones_pago = aj;
        q.datos.pago.formas = aj.info_pago || "";
        q.datos.pago.condiciones = aj.terminos || "";
      } catch (e) {}
      if (deSeg && TE.panelVistas) await TE.panelVistas.prellenar(q, decodeURIComponent(deSeg));
      return vistaEditor(q, true);
    }
    var m = h.match(/^#\/editar\/([^?]+)/);
    if (m) {
      if (!cache.length) { try { cache = await TE.db.listar(); } catch (e) {} }
      var id = decodeURIComponent(m[1]);
      var enc = cache.find(function (x) { return x.id === id; });
      if (!enc) {
        try { cache = await TE.db.listar(); } catch (e) {}
        enc = cache.find(function (x) { return x.id === id; });
      }
      if (!enc) { try { enc = (await TE.db.listarPaquetes()).find(function (x) { return x.id === id; }); } catch (e) {} }
      if (!enc) { toast("No se encontró esa cotización.", "error"); location.hash = "#/cotizaciones"; return; }
      var copia = JSON.parse(JSON.stringify(enc));
      var base = TE.nueva().datos;  // completa campos que falten en cotizaciones viejas
      copia.datos = Object.assign(base, copia.datos || {});
      copia.datos.precios = Object.assign(TE.nueva().datos.precios, copia.datos.precios || {});
      copia.datos.pago = Object.assign(TE.nueva().datos.pago, copia.datos.pago || {});
      var ac = copia.datos.aceptacion, avisoAc = "";
      if (copia.estado === "aceptada" && ac && !ac.revisada) {
        ac.revisada = true;
        var itA = copia.datos.interno = copia.datos.interno || {};
        itA.aceptada_el = itA.aceptada_el || String(ac.fecha || "").slice(0, 10);
        var opA = TE.opcionesValidas(copia.datos).filter(function (o) { return o.clave === ac.opcion; })[0];
        if (opA && !+itA.total_acordado && !TE.esGrupo(copia.datos)) itA.total_acordado = +opA.precio;
        var conPlan = planAutomatico(copia.datos);
        if (!(itA.checklist || []).length && copia.datos.salida) {
          try { itA.checklist = TE.generarChecklist(copia.datos, TE.copiaAjustes(await TE.db.leerAjustes()).checklist); } catch (e) {}
        }
        avisoAc = (ac.nombre || "Tu cliente") + " aceptó en línea el " + TE.fecha(String(ac.fecha).slice(0, 10)) + (opA ? ", opción " + opA.clave + (opA.nombre ? " (" + opA.nombre + ")" : "") : "") + ". Cargué su check-list" + (opA ? ", el total de esa opción" : "") + (conPlan ? " y su plan de pagos" : "") + ". Guarda para confirmar.";
      }
      vistaEditor(copia, false);
      if (avisoAc) { sucio = true; marcarCambios(); toast(avisoAc); }
      return;
    }
    return TE.panelVistas ? TE.panelVistas.resolver("#/")() : vistaLista();
  }
  window.addEventListener("hashchange", async function () {
    if (sucio) {
      var destino = location.hash;
      history.replaceState(null, "", hashAnterior);
      var salir = await dialogo("Tienes cambios sin guardar. ¿Salir sin guardar?", { ok: "Salir sin guardar", cancelar: "Seguir editando", peligro: true });
      if (!salir) return;
      sucio = false;
      history.replaceState(null, "", destino);
    }
    sucio = false;
    hashAnterior = location.hash;
    ruta();
  });
  ruta();
})();
