/* =========================================================
   Datos de tu negocio que editas en el panel (Mi negocio):
   WhatsApp, redes, correo, firma y textos de la web.
   Se guardan en Firebase (sitio/publico) y cualquiera los puede leer.
   Lo que no hayas llenado en el panel sale de config.js.
   ========================================================= */
(function () {
  var C = (window.TE_CONFIG = window.TE_CONFIG || {});
  var TE = (window.TE = window.TE || {});
  var FB = C.FIREBASE || {};
  var oyentes = [];
  C.TEXTOS = C.TEXTOS || {};

  /* "+502 5555-5555" → "50255555555"; 8 dígitos se toman como número de Guatemala */
  function soloNumero(t) {
    var n = String(t || "").replace(/\D/g, "");
    return n.length === 8 ? "502" + n : n;
  }
  /* "@travelexpertgt", "instagram.com/travelexpertgt/" → "travelexpertgt" */
  function usuario(t) {
    var s = String(t || "").trim().replace(/[?#].*$/, "").replace(/\/+$/, "");
    if (/^https?:\/\//i.test(s) || /\.(com|net)\//i.test(s)) s = s.split("/").pop();
    return s.replace(/^@/, "");
  }
  function linkFacebook(t) {
    var s = String(t || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (/facebook\.com/i.test(s)) return "https://" + s.replace(/^\/+/, "");
    return "https://www.facebook.com/" + s.replace(/^@/, "");
  }

  function aplicar(o) {
    o = o || {};
    var hay = function (k) { return typeof o[k] === "string"; };
    if (hay("whatsapp")) C.WHATSAPP = soloNumero(o.whatsapp);
    if (hay("instagram")) C.INSTAGRAM = usuario(o.instagram);
    if (hay("facebook")) C.FACEBOOK = linkFacebook(o.facebook);
    if (hay("tiktok")) C.TIKTOK = usuario(o.tiktok);
    if (hay("correo")) C.CORREO = o.correo.trim();
    if (hay("firma") && o.firma.trim()) C.FIRMA = o.firma.trim();
    Object.keys(o).forEach(function (k) {
      if (/^(msj_|portada_|cifra_)/.test(k) && typeof o[k] === "string") C.TEXTOS[k] = o[k].trim();
    });
    TE.sitio.datos = o;
    oyentes.forEach(function (fn) { try { fn(C); } catch (e) { console.error(e); } });
  }

  var listo;
  TE.sitio = {
    datos: {},
    aplicar: aplicar,
    soloNumero: soloNumero, usuario: usuario, linkFacebook: linkFacebook,
    /* fn se llama ya y cada vez que llegan datos nuevos */
    alCambiar: function (fn) { oyentes.push(fn); try { fn(C); } catch (e) { console.error(e); } },
    /* Promesa que se cumple cuando llegaron los datos (o a los 2.5 s, lo que pase primero) */
    listo: function () { return listo; }
  };

  // Lo último que se vio en este navegador, para que no parpadee
  try { var cache = JSON.parse(localStorage.getItem("te_sitio_cache") || "null"); if (cache) aplicar(cache); } catch (e) {}

  function guardarCache(o) { try { localStorage.setItem("te_sitio_cache", JSON.stringify(o)); } catch (e) {} }

  var pedir;
  if (!(FB.apiKey && FB.projectId)) {
    // Modo demo: lo que guardaste en el panel de este navegador
    pedir = Promise.resolve().then(function () {
      try { var d = JSON.parse(localStorage.getItem("te_sitio_demo") || "null"); if (d) aplicar(d); } catch (e) {}
    });
  } else {
    var url = "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(FB.projectId) +
      "/databases/(default)/documents/sitio/publico?key=" + encodeURIComponent(FB.apiKey);
    pedir = fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (doc) {
      var txt = doc && doc.fields && doc.fields.json && doc.fields.json.stringValue;
      if (!txt) return;
      var o = JSON.parse(txt);
      guardarCache(o);
      aplicar(o);
    }).catch(function () {});
  }
  listo = Promise.race([pedir, new Promise(function (ok) { setTimeout(ok, 2500); })]);
})();
