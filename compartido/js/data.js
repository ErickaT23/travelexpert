/* =========================================================
   Capa de datos de cotizaciones
   - Con Firebase configurado: guarda en la nube (Firestore).
   - Sin Firebase: "modo demo", guarda en este navegador.
   Colecciones en Firestore:
     cotizaciones/{id}   todo, incluido lo interno (solo administradores)
     publicas/{slug}     copia sin datos internos que abre tu cliente
     registros/{id}      clientes, seguimientos, movimientos y proveedores
     ajustes/general     tus ajustes de pago
     sitio/publico       WhatsApp, redes y textos de la web (lo puede leer cualquiera)
     viajes/{token}      "Mi viaje": reservas, pagos y documentos del cliente que ya compró
     admins/{uid}        quién es administrador
   ========================================================= */
(function () {
  var C = window.TE_CONFIG || {};
  var TE = (window.TE = window.TE || {});
  var FB = C.FIREBASE || {};
  TE.modoDemo = !(FB.apiKey && FB.projectId);

  var CLAVE_DEMO = "te_cotizaciones_demo_v17";
  var fbx = null;
  var FB_VERSION = "13.5.1", FB_CDN = "https://www.gstatic.com/firebasejs/" + FB_VERSION + "/";

  function cargarScript(src) {
    return new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = function () { mal(new Error("No se pudo cargar " + src)); };
      document.head.appendChild(s);
    });
  }

  /* Firebase (SDK compat, sin herramientas de compilación) */
  async function fb(conAuth) {
    if (!fbx) {
      if (!window.firebase || !window.firebase.initializeApp) await cargarScript(FB_CDN + "firebase-app-compat.js");
      await cargarScript(FB_CDN + "firebase-firestore-compat.js");
      var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FB);
      fbx = { app: app, db: firebase.firestore(), auth: null, storage: null };
    }
    if (conAuth && !fbx.auth) {
      if (!firebase.auth) await cargarScript(FB_CDN + "firebase-auth-compat.js");
      fbx.auth = firebase.auth();
    }
    return fbx;
  }
  async function usuarioActual() {
    var f = await fb(true);
    if (f.auth.currentUser) return f.auth.currentUser;
    return await new Promise(function (ok) { var fin = f.auth.onAuthStateChanged(function (u) { fin(); ok(u); }); });
  }
  async function almacen() {
    var f = await fb(true);
    if (!FB.storageBucket) return null;
    if (!f.storage) {
      if (!firebase.storage) await cargarScript(FB_CDN + "firebase-storage-compat.js");
      f.storage = firebase.storage();
    }
    return f.storage;
  }
  function limpio(o) { var c = JSON.parse(JSON.stringify(o)); Object.keys(c).forEach(function (k) { if (k.charAt(0) === "_") delete c[k]; }); return c; }
  function iso(v) { return v && v.toDate ? v.toDate().toISOString() : v || ""; }
  /* Copia de la cotización que puede abrir el cliente (sin costos, ganancia, pagos ni datos de proveedores) */
  function publicaDe(q) {
    var v = TE.vistaCliente(JSON.parse(JSON.stringify(q)));
    var vig = q.datos && q.datos.pago && q.datos.pago.vigencia;
    return {
      cid: q.id, slug: q.slug, estado: q.estado, titulo: q.titulo || "", cliente: q.cliente || "",
      datos: limpio(v.datos), updated_at: q.updated_at,
      vence: /^\d{4}-\d{2}-\d{2}$/.test(vig || "") ? firebase.firestore.Timestamp.fromDate(new Date(vig + "T23:59:59-06:00")) : null
    };
  }
  function desdePublica(p) {
    var d = p.datos || {};
    if (p.aceptacion) d.aceptacion = { nombre: p.aceptacion.nombre, fecha: iso(p.aceptacion.fecha), opcion: p.aceptacion.opcion || null, terminos: true };
    return { id: p.cid, slug: p.slug, estado: p.estado, titulo: p.titulo, cliente: p.cliente, datos: d, updated_at: p.updated_at };
  }
  /* Link de Mi viaje: existe mientras esté activo; se borra al desactivarlo o eliminar la cotización */
  async function sincronizarViaje(db, q, borrar) {
    var v = q && q.datos && q.datos.interno && q.datos.interno.viaje;
    if (!v || !v.token) return;
    var ref = db.collection("viajes").doc(v.token);
    if (v.activo && !borrar) {
      await ref.set(Object.assign(limpio(TE.vistaViaje(q)), { token: v.token, cid: q.id, activo: true, updated_at: q.updated_at || new Date().toISOString() }));
    } else { try { await ref.delete(); } catch (e) {} }
  }
  function errorFirebase(e) {
    if (e && e.code === "permission-denied") return new Error("Tu usuario no tiene permiso. Revisa que tu UID esté en la colección admins (LEEME.md).");
    return e;
  }

  /* ---------- utilidades ---------- */
  TE.uid = function () {
    return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  };
  TE.slugify = function (txt) {
    return (txt || "cotizacion").toString().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "cotizacion";
  };
  TE.sufijo = function () {
    var abc = "abcdefghjkmnpqrstuvwxyz23456789", s = "";
    for (var i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return s;
  };
  /* Página pública de un paquete o salida en grupo */
  TE.linkPaquete = function (slug) {
    var local = TE.modoDemo || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === "file:";
    if (local) {
      var base = location.href.replace(/\/admin\/.*$/, "/").replace(/[^/]*$/, "");
      return base + "paquete/index.html#" + encodeURIComponent(slug);
    }
    return (C.SITE_URL || location.origin).replace(/\/$/, "") + "/paquete/?id=" + encodeURIComponent(slug);
  };
  TE.linkCotizacion = function (slug) {
    var local = TE.modoDemo || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === "file:";
    if (local) {
      var base = location.href.replace(/\/admin\/.*$/, "/").replace(/[^/]*$/, "");
      return base + "cotizacion/index.html#" + encodeURIComponent(slug);
    }
    return (C.SITE_URL || location.origin).replace(/\/$/, "") + "/cotizacion/?id=" + encodeURIComponent(slug);
  };

  TE.linkViaje = function (token) {
    var local = TE.modoDemo || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === "file:";
    if (local) return location.href.replace(/\/admin\/.*$/, "/").replace(/[^/]*$/, "") + "viaje/index.html#" + encodeURIComponent(token);
    return (C.SITE_URL || location.origin).replace(/\/$/, "") + "/viaje/?id=" + encodeURIComponent(token);
  };
  /* Código largo al azar para el link de Mi viaje (no se puede adivinar) */
  TE.tokenViaje = function () {
    var abc = "abcdefghjkmnpqrstuvwxyz23456789", a = new Uint32Array(20), t = "";
    crypto.getRandomValues(a);
    for (var i = 0; i < a.length; i++) t += abc[a[i] % abc.length];
    return t;
  };

  /* Achica una imagen en el navegador y la devuelve como JPG */
  TE.achicarImagen = function (archivo, max, calidad) {
    return new Promise(function (ok, mal) {
      var img = new Image(), url = URL.createObjectURL(archivo);
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
        cx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? ok(b) : mal(new Error("No se pudo leer la imagen.")); }, "image/jpeg", calidad);
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error("Ese archivo no es una imagen que se pueda abrir.")); };
      img.src = url;
    });
  };

  /* ---------- demo (localStorage) ---------- */
  function leerDemo() {
    try {
      var raw = localStorage.getItem(CLAVE_DEMO);
      if (raw) return conPaquetesEjemplo(JSON.parse(raw));
    } catch (e) {}
    var semilla = TE.ejemplo ? [TE.ejemplo(), TE.ejemploConfirmada(), TE.ejemploGrupo()] : [];
    try { guardarDemo(semilla); } catch (e) {}
    return conPaquetesEjemplo(semilla);
  }
  /* Modo demo: la primera vez que llega esta versión se suman los paquetes de ejemplo */
  function conPaquetesEjemplo(lista) {
    try {
      if (localStorage.getItem("te_paquetes_semilla_v1") || !TE.ejemploPaquete) return lista;
      localStorage.setItem("te_paquetes_semilla_v1", "1");
      if (!lista.some(TE.esPaquete)) {
        lista.push(TE.ejemploPaquete());
        var g = lista.find(function (q) { return q.id === "ejemplo-grupo"; });
        if (g) TE.publicarGrupoEjemplo(g);
        guardarDemo(lista);
      }
    } catch (e) {}
    return lista;
  }
  /* Modo demo: copia de lo que la web vería en Firestore (paquetes/{slug}) */
  var CLAVE_PAQ_DEMO = "te_paquetes_demo";
  function docPaquete(q) {
    var v = TE.vistaPaquete(q);
    var tarjeta = {};
    ["slug", "tipo", "numero", "titulo", "destino", "frase", "foto", "desde", "moneda", "salida", "regreso", "noches", "cupos", "libres", "orden", "ocultar_el"].forEach(function (k) { tarjeta[k] = v[k]; });
    tarjeta.titulo = v.titulo || "";
    return { slug: q.slug, cid: q.id, visible: v.visible, orden: v.orden, tarjeta: JSON.stringify(tarjeta), json: JSON.stringify(v), updated_at: v.updated_at };
  }
  function espejoPaquetesDemo(lista) {
    try {
      var o = {};
      lista.filter(TE.enWeb).forEach(function (q) { if (q.slug) o[q.slug] = docPaquete(q); });
      localStorage.setItem(CLAVE_PAQ_DEMO, JSON.stringify(o));
    } catch (e) {}
  }
  /* Firestore: la copia pública del paquete existe mientras sea paquete o salida en grupo publicable */
  async function sincronizarPaquete(db, q, slugAnterior, borrar) {
    if (slugAnterior && slugAnterior !== q.slug) { try { await db.collection("paquetes").doc(slugAnterior).delete(); } catch (e) {} }
    if (!q.slug) return;
    var ref = db.collection("paquetes").doc(q.slug);
    if (!borrar && TE.enWeb(q)) await ref.set(docPaquete(q));
    else { try { var ex = await ref.get(); if (ex.exists && ex.data().cid === q.id) await ref.delete(); } catch (e) {} }
  }
  function desdeDocPaquete(x) { try { return x && x.json ? JSON.parse(x.json) : null; } catch (e) { return null; } }

  var SIN_ESPACIO = "El navegador se quedó sin espacio para el modo demo y no guardó. Quita algunas fotos o conecta Firebase.";
  function guardarDemo(lista) {
    try { localStorage.setItem(CLAVE_DEMO, JSON.stringify(lista)); }
    catch (e) { throw new Error(SIN_ESPACIO); }
    espejoPaquetesDemo(lista);
  }

  /* ---------- sesión ---------- */
  TE.auth = {
    sesion: async function () {
      if (TE.modoDemo) return { user: { email: "modo demo" } };
      var u = await usuarioActual();
      return u ? { user: { email: u.email, uid: u.uid } } : null;
    },
    entrar: async function (email, clave) {
      var f = await fb(true);
      try { var r = await f.auth.signInWithEmailAndPassword(email, clave); return { user: r.user }; }
      catch (e) { throw new Error(e && e.code === "auth/too-many-requests" ? "Demasiados intentos. Espera unos minutos." : "Correo o contraseña incorrectos."); }
    },
    salir: async function () {
      if (TE.modoDemo) return;
      var f = await fb(true);
      await f.auth.signOut();
    }
  };

  /* ---------- registros del panel: clientes, seguimientos, movimientos y proveedores ----------
     En Firebase van en la colección "registros" (solo la ven los administradores). */
  var VERSION_REG = "v1";
  function claveReg(tipo) { return "te_reg_" + tipo + "_" + VERSION_REG; }
  function leerReg(tipo) {
    try { var raw = localStorage.getItem(claveReg(tipo)); if (raw) return JSON.parse(raw); } catch (e) {}
    var semilla = (TE.ejemploCRM ? TE.ejemploCRM()[tipo] : null) || [];
    try { localStorage.setItem(claveReg(tipo), JSON.stringify(semilla)); } catch (e) {}
    return semilla;
  }
  function guardarReg(tipo, lista) {
    try { localStorage.setItem(claveReg(tipo), JSON.stringify(lista)); }
    catch (e) { throw new Error("El navegador se quedó sin espacio para el modo demo y no guardó. Conecta Firebase."); }
  }

  function conflicto() {
    var e = new Error("Esta cotización cambió en otro dispositivo después de que la abriste.");
    e.code = "conflicto";
    return e;
  }

  /* ---------- cotizaciones ---------- */
  TE.db = {
    /* Tus cotizaciones (sin los paquetes de la web) */
    listar: async function () {
      return (await this.listarTodo()).filter(function (q) { return !TE.esPaquete(q); });
    },
    /* Paquetes y salidas en grupo publicables, para la sección Paquetes del panel */
    listarPaquetes: async function () {
      return (await this.listarTodo()).filter(TE.enWeb);
    },
    listarTodo: async function () {
      if (TE.modoDemo) {
        return leerDemo().sort(function (a, b) { return (b.updated_at || "").localeCompare(a.updated_at || ""); })
          .map(function (q) { q._version = q.updated_at; return q; });
      }
      var f = await fb(true);
      var lista;
      try { lista = (await f.db.collection("cotizaciones").get()).docs.map(function (d) { return d.data(); }); }
      catch (e) { throw errorFirebase(e); }
      // Aceptaciones que tus clientes hicieron desde su link: pasan a la cotización
      try {
        var pubs = (await f.db.collection("publicas").where("estado", "==", "aceptada").get()).docs.map(function (d) { return d.data(); });
        for (var k = 0; k < pubs.length; k++) {
          var p = pubs[k], q = lista.find(function (x) { return x.id === p.cid; });
          if (!p.aceptacion || !q || q.estado === "archivada" || (q.datos && q.datos.aceptacion)) continue;
          q.estado = "aceptada";
          q.datos.aceptacion = { nombre: p.aceptacion.nombre, fecha: iso(p.aceptacion.fecha), opcion: p.aceptacion.opcion || null, terminos: true };
          q.updated_at = new Date().toISOString();
          await f.db.collection("cotizaciones").doc(q.id).set(limpio(q));
        }
      } catch (e) { console.error(e); }
      return lista.sort(function (a, b) { return String(b.updated_at || "").localeCompare(String(a.updated_at || "")); })
        .map(function (q) { q._version = q.updated_at; return q; });
    },

    /* opc.forzar: guarda aunque haya cambiado en otro dispositivo.
       q._version: la fecha de la última versión que este dispositivo leyó o guardó. */
    guardar: async function (q, opc) {
      opc = opc || {};
      var version = q._version;
      if (TE.modoDemo) {
        var lista = leerDemo();
        var enDisco = lista.find(function (x) { return x.id === q.id; });
        if (version && enDisco && !opc.forzar && enDisco.updated_at !== version) throw conflicto();
        q.updated_at = new Date().toISOString();
        var choque = lista.find(function (x) { return x.slug === q.slug && x.id !== q.id; });
        if (choque) throw new Error("Ya existe otra cotización con ese link. Cambia el link.");
        var i = lista.findIndex(function (x) { return x.id === q.id; });
        var copia = JSON.parse(JSON.stringify(q)); delete copia._version;
        if (i >= 0) lista[i] = copia; else { q.created_at = copia.created_at = q.updated_at; lista.push(copia); }
        guardarDemo(lista);
        q._version = q.updated_at;
        return q;
      }
      var f = await fb(true), db = f.db;
      var choque = (await db.collection("cotizaciones").where("slug", "==", q.slug).get()).docs.some(function (d) { return d.id !== q.id; });
      if (choque) throw new Error("Ya existe otra cotización con ese link. Cambia el link.");
      // Si el cliente aceptó en línea mientras la tenías abierta, no se pierde
      var pubRef = db.collection("publicas").doc(q.slug), pub = null;
      try { var ps = await pubRef.get(); pub = ps.exists ? ps.data() : null; } catch (e) {}
      if (pub && pub.cid === q.id && pub.estado === "aceptada" && pub.aceptacion && q.estado === "enviada") {
        q.estado = "aceptada";
        q.datos.aceptacion = { nombre: pub.aceptacion.nombre, fecha: iso(pub.aceptacion.fecha), opcion: pub.aceptacion.opcion || null, terminos: true };
        q._aceptadaEnLinea = true;
      }
      var ref = db.collection("cotizaciones").doc(q.id), slugAnterior = null;
      try {
        await db.runTransaction(async function (tx) {
          var prev = await tx.get(ref);
          if (prev.exists) {
            slugAnterior = prev.data().slug;
            if (version && !opc.forzar && prev.data().updated_at !== version) throw conflicto();
          }
          q.updated_at = new Date().toISOString();
          q.created_at = q.created_at || (prev.exists && prev.data().created_at) || q.updated_at;
          tx.set(ref, limpio(q));
        });
      } catch (e) { throw e.code === "conflicto" ? e : errorFirebase(e); }
      // Copia pública: existe solo si la cotización está Enviada o Aceptada
      if (slugAnterior && slugAnterior !== q.slug) { try { await db.collection("publicas").doc(slugAnterior).delete(); } catch (e) {} }
      if (q.estado === "enviada" || q.estado === "aceptada") {
        var pubNueva = publicaDe(q);
        if (pub && pub.cid === q.id && pub.aceptacion) pubNueva.aceptacion = pub.aceptacion;
        await pubRef.set(pubNueva);
      } else { try { await pubRef.delete(); } catch (e) {} }
      try { await sincronizarViaje(db, q); } catch (e) { console.error(e); q._viajeError = true; }
      try { await sincronizarPaquete(db, q, slugAnterior); } catch (e) { console.error(e); q._webError = true; }
      q._version = q.updated_at;
      return JSON.parse(JSON.stringify(q));
    },

    eliminar: async function (id) {
      if (TE.modoDemo) {
        guardarDemo(leerDemo().filter(function (x) { return x.id !== id; }));
        return;
      }
      var f = await fb(true), ref = f.db.collection("cotizaciones").doc(id);
      var d = await ref.get();
      await ref.delete();
      if (d.exists && d.data().slug) { try { await f.db.collection("publicas").doc(d.data().slug).delete(); } catch (e) {} }
      if (d.exists) { try { await sincronizarViaje(f.db, d.data(), true); } catch (e) {} }
      if (d.exists) { try { await sincronizarPaquete(f.db, d.data(), null, true); } catch (e) {} }
    },

    reg: {
      listar: async function (tipo) {
        if (TE.modoDemo) return leerReg(tipo).slice();
        var f = await fb(true);
        try {
          var r = await f.db.collection("registros").where("tipo", "==", tipo).get();
          return r.docs.map(function (d) { var x = d.data(); return Object.assign({}, x.datos, { id: d.id, created_at: x.created_at, updated_at: x.updated_at }); })
            .sort(function (a, b) { return String(b.updated_at || "").localeCompare(String(a.updated_at || "")); });
        } catch (e) { throw errorFirebase(e); }
      },
      guardar: async function (tipo, obj) {
        obj.id = obj.id || TE.uid();
        obj.updated_at = new Date().toISOString();
        obj.created_at = obj.created_at || obj.updated_at;
        if (TE.modoDemo) {
          var lista = leerReg(tipo), i = lista.findIndex(function (x) { return x.id === obj.id; });
          if (i >= 0) lista[i] = obj; else lista.unshift(obj);
          guardarReg(tipo, lista);
          return obj;
        }
        var f = await fb(true);
        var datos = limpio(obj); delete datos.id; delete datos.created_at; delete datos.updated_at;
        try { await f.db.collection("registros").doc(obj.id).set({ tipo: tipo, datos: datos, created_at: obj.created_at, updated_at: obj.updated_at }); }
        catch (e) { throw errorFirebase(e); }
        return obj;
      },
      eliminar: async function (tipo, id) {
        if (TE.modoDemo) { guardarReg(tipo, leerReg(tipo).filter(function (x) { return x.id !== id; })); return; }
        var f = await fb(true);
        await f.db.collection("registros").doc(id).delete();
      }
    },

    /* Respaldo completo: todo lo del panel en un solo archivo */
    respaldo: async function () {
      var r = { app: "travel-expert", version: 1, fecha: new Date().toISOString(), modo: TE.modoDemo ? "demo" : "firebase" };
      r.cotizaciones = (await TE.db.listar()).map(function (q) { var c = JSON.parse(JSON.stringify(q)); delete c._version; return c; });
      r.clientes = await TE.db.reg.listar("clientes");
      r.seguimientos = await TE.db.reg.listar("seguimientos");
      r.movimientos = await TE.db.reg.listar("movimientos");
      r.proveedores = await TE.db.reg.listar("proveedores");
      r.tours = await TE.db.reg.listar("tours");
      r.dias = await TE.db.reg.listar("dias");
      r.ajustes = await TE.db.leerAjustes();
      r.sitio = await TE.db.leerSitio();
      return r;
    },
    /* Restaura un respaldo: agrega o reemplaza por id (no borra lo que no venga en el archivo) */
    restaurar: async function (r, avance) {
      if (!r || r.app !== "travel-expert") throw new Error("Ese archivo no es un respaldo de este panel.");
      var tipos = ["clientes", "seguimientos", "movimientos", "proveedores", "tours", "dias"];
      var n = 0, total = (r.cotizaciones || []).length + tipos.reduce(function (s, t) { return s + (r[t] || []).length; }, 0);
      for (var i = 0; i < (r.cotizaciones || []).length; i++) {
        var q = r.cotizaciones[i]; delete q._version;
        await TE.db.guardar(q, { forzar: true }); n++; avance && avance(n, total);
      }
      for (var t = 0; t < tipos.length; t++) {
        var lista = r[tipos[t]] || [];
        for (var k = 0; k < lista.length; k++) { await TE.db.reg.guardar(tipos[t], lista[k]); n++; avance && avance(n, total); }
      }
      if (r.ajustes) await TE.db.guardarAjustes(r.ajustes);
      if (r.sitio && Object.keys(r.sitio).length) await TE.db.guardarSitio(r.sitio);
      return n;
    },

    /* Ajustes de pago generales (recargo de tarjeta y cuotas) */
    leerAjustes: async function () {
      if (TE.modoDemo) {
        try { var g = JSON.parse(localStorage.getItem("te_ajustes_demo") || "null"); if (g) return TE.copiaAjustes(g); } catch (e) {}
        return TE.copiaAjustes();
      }
      var f = await fb(true), d;
      try { d = await f.db.collection("ajustes").doc("general").get(); } catch (e) { throw errorFirebase(e); }
      var a = d.exists ? d.data().datos : null;
      return TE.copiaAjustes(a && a.cuotas_lista ? a : null);
    },
    guardarAjustes: async function (a) {
      if (TE.modoDemo) {
        try { localStorage.setItem("te_ajustes_demo", JSON.stringify(a)); } catch (e) { throw new Error("El navegador se quedó sin espacio para el modo demo y no guardó."); }
        return a;
      }
      var f = await fb(true);
      try { await f.db.collection("ajustes").doc("general").set({ datos: limpio(a), updated_at: new Date().toISOString() }); }
      catch (e) { throw errorFirebase(e); }
      return a;
    },

    /* Datos de tu negocio para la web y las cotizaciones (WhatsApp, redes, textos).
       Se guardan como texto en sitio/publico: la web los lee sin iniciar sesión. */
    leerSitio: async function () {
      if (TE.modoDemo) {
        try { return JSON.parse(localStorage.getItem("te_sitio_demo") || "{}") || {}; } catch (e) { return {}; }
      }
      var f = await fb(true), d;
      try { d = await f.db.collection("sitio").doc("publico").get(); } catch (e) { throw errorFirebase(e); }
      try { return d.exists ? JSON.parse(d.data().json || "{}") : {}; } catch (e) { return {}; }
    },
    guardarSitio: async function (o) {
      var json = JSON.stringify(o || {});
      if (TE.modoDemo) {
        try { localStorage.setItem("te_sitio_demo", json); } catch (e) { throw new Error("El navegador se quedó sin espacio para el modo demo y no guardó."); }
      } else {
        var f = await fb(true);
        try { await f.db.collection("sitio").doc("publico").set({ json: json, updated_at: new Date().toISOString() }); }
        catch (e) { throw errorFirebase(e); }
      }
      try { localStorage.setItem("te_sitio_cache", json); } catch (e) {}
      if (TE.sitio) TE.sitio.aplicar(o);
      return o;
    },

    /* Sube una foto y devuelve su link. Antes la achica (máx. 1600 px) para que cargue rápido.
       En modo demo queda guardada dentro del navegador, más chica. */
    subirFoto: async function (archivo, carpeta) {
      var demo = TE.modoDemo;
      var blob = await TE.achicarImagen(archivo, demo ? 1000 : 1600, demo ? 0.72 : 0.82);
      if (demo) {
        return await new Promise(function (ok, mal) {
          var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = mal; r.readAsDataURL(blob);
        });
      }
      var NO_STORAGE = "Para subir fotos desde tu compu o celular activa Storage en Firebase (pide el plan Blaze, que tiene uso gratis; ver LEEME.md). Mientras, pega el link de la foto.";
      var st = await almacen();
      if (!st) throw new Error(NO_STORAGE);
      var ruta = "fotos/" + (carpeta || "general").replace(/[^a-z0-9-]/gi, "") + "/" + TE.uid() + ".jpg";
      try {
        var ref = st.ref(ruta);
        await ref.put(blob, { contentType: "image/jpeg", cacheControl: "public, max-age=31536000" });
        return await ref.getDownloadURL();
      } catch (e) { console.error(e); throw new Error(NO_STORAGE); }
    },

    /* El cliente acepta en línea desde su link: queda la fecha, su nombre y la opción */
    aceptar: async function (slug, nombre, opcion) {
      if (TE.modoDemo) {
        var lista = leerDemo(), q = lista.find(function (x) { return x.slug === slug; });
        if (!q || q.estado !== "enviada" || TE.vencida(q.datos)) return false;
        q.estado = "aceptada";
        q.datos.aceptacion = { nombre: nombre, fecha: new Date().toISOString(), opcion: opcion || null, terminos: true };
        q.updated_at = new Date().toISOString();
        guardarDemo(lista);
        return true;
      }
      var f = await fb(false);
      try {
        await f.db.collection("publicas").doc(slug).update({
          estado: "aceptada",
          aceptacion: { nombre: nombre, fecha: firebase.firestore.FieldValue.serverTimestamp(), opcion: opcion || null, terminos: true }
        });
        return true;
      } catch (e) {
        if (e && (e.code === "permission-denied" || e.code === "not-found")) return false;
        throw e;
      }
    },

    // Para la página pública. Solo devuelve cotizaciones publicadas,
    // salvo que quien la abre tenga sesión iniciada en el panel (vista previa).
    /* Mi viaje del cliente, por su token (no necesita sesión) */
    viaje: async function (token) {
      if (!token) return null;
      if (TE.modoDemo) {
        var q = leerDemo().find(function (x) { var v = x.datos && x.datos.interno && x.datos.interno.viaje; return v && v.activo && v.token === token; });
        return q ? TE.vistaViaje(q) : null;
      }
      var f = await fb(false);
      try {
        var d = await f.db.collection("viajes").doc(token).get();
        return d.exists ? d.data() : null;
      } catch (e) { return null; }
    },
    /* Paquetes visibles en la web, como los ve cualquier persona */
    paquetesPublicos: async function () {
      if (TE.modoDemo) {
        var o = {}; try { leerDemo(); o = JSON.parse(localStorage.getItem(CLAVE_PAQ_DEMO) || "{}"); } catch (e) {}
        return Object.keys(o).map(function (k) { return o[k]; }).filter(function (x) { return x.visible; }).map(desdeDocPaquete).filter(Boolean);
      }
      var f = await fb(false);
      try { return (await f.db.collection("paquetes").where("visible", "==", true).get()).docs.map(function (d) { return desdeDocPaquete(d.data()); }).filter(Boolean); }
      catch (e) { return []; }
    },
    paquete: async function (slug) {
      if (TE.modoDemo) {
        var o = {}; try { leerDemo(); o = JSON.parse(localStorage.getItem(CLAVE_PAQ_DEMO) || "{}"); } catch (e) {}
        return desdeDocPaquete(o[slug]);
      }
      var f = await fb(false);
      try { var d = await f.db.collection("paquetes").doc(slug).get(); if (d.exists) return desdeDocPaquete(d.data()); } catch (e) {}
      // Vista previa de un paquete oculto: solo con sesión en el panel
      try {
        var u = await usuarioActual(); if (!u) return null;
        var r = await f.db.collection("cotizaciones").where("slug", "==", slug).limit(1).get();
        return r.empty || !TE.enWeb(r.docs[0].data()) ? null : TE.vistaPaquete(r.docs[0].data());
      } catch (e) { return null; }
    },
    porSlug: async function (slug) {
      if (TE.modoDemo) {
        return TE.vistaCliente(leerDemo().find(function (x) { return x.slug === slug; }) || null);
      }
      var f = await fb(false);
      try {
        var d = await f.db.collection("publicas").doc(slug).get();
        if (d.exists) return desdePublica(d.data());
      } catch (e) { /* no existe o no está publicada */ }
      // Vista previa de un borrador: solo si tienes sesión en el panel
      try {
        var u = await usuarioActual();
        if (!u) return null;
        var r = await f.db.collection("cotizaciones").where("slug", "==", slug).limit(1).get();
        return r.empty ? null : TE.vistaCliente(r.docs[0].data());
      } catch (e) { return null; }
    }
  };
})();
