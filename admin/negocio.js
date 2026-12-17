/* =========================================================
   Panel: Mi negocio. WhatsApp, correo, redes, mensajes de WhatsApp
   y textos de tu web. Se guardan en Firebase (sitio/publico) y la web
   y las cotizaciones los leen solos: no hay que tocar config.js.
   ========================================================= */
(function () {
  var TE = (window.TE = window.TE || {});
  var esc = function (s) { return TE.panel.esc(s); };
  var datos = {}, original = "";

  var MENSAJES = [
    ["msj_cotizar", "Botón “Cotizar” (arriba, portada y contacto)", "Hola, quiero cotizar un viaje"],
    ["msj_boletos", "Servicio: boletos", "Hola, quiero cotizar un boleto"],
    ["msj_medida", "Arma tu paquete: saludo de la solicitud", "Hola, quiero diseñar mi viaje a la medida"],
    ["msj_asesoria", "Servicio: asesoría", "Hola, quiero planificar mi viaje con asesoría personalizada"],
    ["msj_grupos", "Viajes en grupo: botón “Avísenme de la próxima salida”", "Hola, quiero información de las próximas salidas en grupo"]
  ];
  var CIFRAS = [
    ["cifra_continentes", "Continentes explorados", "3"],
    ["cifra_paises", "Países visitados", "22"],
    ["cifra_ciudades", "Ciudades recorridas", "45+"],
    ["cifra_anios", "Años de experiencia en turismo", "8+"]
  ];

  function campo(etq, k, opc) {
    opc = opc || {};
    var v = datos[k] == null ? "" : datos[k];
    var id = "n-" + k;
    var control = opc.filas
      ? '<textarea id="' + id + '" data-n="' + k + '" rows="' + opc.filas + '"' + (opc.ph ? ' placeholder="' + esc(opc.ph) + '"' : "") + ">" + esc(v) + "</textarea>"
      : '<input id="' + id + '" data-n="' + k + '" value="' + esc(v) + '"' + (opc.ph ? ' placeholder="' + esc(opc.ph) + '"' : "") + (opc.tipo ? ' type="' + opc.tipo + '"' : "") + (opc.extra || "") + ">";
    return '<div class="campo' + (opc.clase ? " " + opc.clase : "") + '"><label for="' + id + '">' + etq + "</label>" + control +
      (opc.ayuda ? '<p class="ayuda" data-n-ayuda="' + k + '">' + opc.ayuda + "</p>" : "") + "</div>";
  }

  /* Cómo queda cada dato ya limpio: así lo verá tu cliente */
  function vistaPrevia(k) {
    var S = TE.sitio, v = datos[k] || "";
    if (k === "whatsapp") {
      var n = S.soloNumero(v);
      if (!v) return "Sin número, los botones de WhatsApp llevan a tu Instagram.";
      if (n.length < 10) return '<span class="aviso-txt">Revisa el número: le faltan dígitos.</span>';
      return 'Queda así: <a href="https://wa.me/' + n + '" target="_blank" rel="noopener">wa.me/' + n + "</a> · Ábrelo para probar.";
    }
    if (k === "instagram") return v ? 'Queda así: <a href="https://www.instagram.com/' + esc(S.usuario(v)) + '/" target="_blank" rel="noopener">instagram.com/' + esc(S.usuario(v)) + "</a>" : "Vacío: se usa @travelexpertgt.";
    if (k === "facebook") return v ? 'Queda así: <a href="' + esc(S.linkFacebook(v)) + '" target="_blank" rel="noopener">' + esc(S.linkFacebook(v).replace(/^https?:\/\/(www\.)?/, "")) + "</a>" : "Vacío: en tu web sale como “Próximamente”.";
    if (k === "tiktok") return v ? 'Queda así: <a href="https://www.tiktok.com/@' + esc(S.usuario(v)) + '" target="_blank" rel="noopener">tiktok.com/@' + esc(S.usuario(v)) + "</a>" : "Vacío: en tu web sale como “Próximamente”.";
    if (k === "correo") return v ? (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? "Aparece en el pie de tu web." : '<span class="aviso-txt">Revisa el correo.</span>') : "Opcional. Si lo pones, aparece en el pie de tu web.";
    return "";
  }

  function pintar() {
    var raiz = TE.panel.raiz;
    raiz.innerHTML = TE.panel.marco(
      '<main class="tab tab--ajustes">' +
        '<div class="tab__cab"><div><h1>Mi negocio</h1><p class="tab__sub">Tu WhatsApp, redes y textos. Lo que cambies aquí se ve en tu web y en tus cotizaciones apenas guardes, sin tocar archivos.</p></div>' +
          '<button type="button" class="boton boton--principal tab__nueva" data-n-guardar>Guardar</button></div>' +

        '<h2 class="tab__h2">Contacto</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno"><div class="rejilla">' +
          campo("WhatsApp", "whatsapp", { ph: "+502 5555 5555", tipo: "tel", clase: "ancho-15", ayuda: vistaPrevia("whatsapp") }) +
          campo("Correo", "correo", { ph: "hola@travelexpertgt.com", tipo: "email", clase: "ancho-15", ayuda: vistaPrevia("correo") }) +
        "</div><p class=\"ayuda\">Escribe el WhatsApp con el código de país. Si pones solo 8 dígitos, se toma como número de Guatemala (+502).</p></div></div>" +

        '<h2 class="tab__h2">Redes sociales</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno"><div class="rejilla">' +
          campo("Instagram", "instagram", { ph: "travelexpertgt", ayuda: vistaPrevia("instagram") }) +
          campo("Facebook", "facebook", { ph: "Link de tu página", ayuda: vistaPrevia("facebook") }) +
          campo("TikTok", "tiktok", { ph: "usuario", ayuda: vistaPrevia("tiktok") }) +
        "</div><p class=\"ayuda\">Puedes pegar el link completo o solo el usuario, con o sin @.</p></div></div>" +

        '<h2 class="tab__h2">Mensajes de WhatsApp de tu web</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno"><p class="ayuda">Es el texto que ya le aparece escrito a quien toca cada botón. Si lo dejas vacío, se usa el que ves en gris.</p><div class="rejilla">' +
          MENSAJES.map(function (m) { return campo(m[1], m[0], { ph: m[2], clase: "ancho-15" }); }).join("") +
        "</div></div></div>" +

        '<h2 class="tab__h2">Textos de la portada</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno"><div class="rejilla">' +
          campo("Título", "portada_titulo", { ph: "Planeamos, tú disfrutas.", clase: "ancho-3" }) +
          campo("Texto debajo del título", "portada_bajada", { filas: 2, ph: "Armamos tu viaje, te acompañamos antes y durante, y hasta hacemos tu check-in de ida y de regreso.", clase: "ancho-3" }) +
        "</div></div></div>" +

        '<h2 class="tab__h2">Cifras de tu experiencia</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno"><p class="ayuda">Los números que cuentan hacia arriba debajo de la portada. Puedes agregar “+”, por ejemplo 45+.</p><div class="rejilla rejilla--4">' +
          CIFRAS.map(function (c) { return campo(c[1], c[0], { ph: c[2], extra: ' maxlength="8"' }); }).join("") +
        "</div></div></div>" +

        '<h2 class="tab__h2">Cotizaciones</h2>' +
        '<div class="ajustes-cuerpo"><div class="interno"><div class="rejilla">' +
          campo("Firma de tu nota personal", "firma", { ph: "Travel Expert", clase: "ancho-15", ayuda: "Sale con letra a mano al final de cada cotización, debajo de tu nota." }) +
        "</div></div></div>" +

        '<div class="tab__pie"><span class="tab__estado" data-n-estado></span><a class="boton boton--borde" href="/" target="_blank" rel="noopener">Ver mi web</a>' +
          '<button type="button" class="boton boton--principal" data-n-guardar>Guardar</button></div>' +
      "</main>", "negocio");
    estado();
  }

  function cambiado() { return JSON.stringify(limpiar(datos)) !== original; }
  function estado() {
    var el = TE.panel.raiz.querySelector("[data-n-estado]");
    if (el) el.textContent = cambiado() ? "Cambios sin guardar" : "";
    TE.panel.setSucio(cambiado());
  }
  function limpiar(o) {
    var c = {};
    Object.keys(o).forEach(function (k) { if (typeof o[k] === "string") c[k] = o[k].trim(); });
    return c;
  }

  async function guardar() {
    var limpio = limpiar(datos);
    var n = TE.sitio.soloNumero(limpio.whatsapp);
    if (limpio.whatsapp && n.length < 10) { TE.panel.toast("Revisa el WhatsApp: escríbelo con código de país, por ejemplo +502 5555 5555.", "error"); return; }
    if (limpio.correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(limpio.correo)) { TE.panel.toast("Revisa el correo, parece incompleto.", "error"); return; }
    try {
      await TE.db.guardarSitio(limpio);
      original = JSON.stringify(limpio);
      estado();
      TE.panel.toast("Guardado. Tu web y tus cotizaciones ya usan estos datos.");
    } catch (e) { console.error(e); TE.panel.toast(e.message || "No se pudo guardar.", "error"); }
  }

  TE.panelNegocio = {
    vista: async function () {
      try { datos = await TE.db.leerSitio(); } catch (e) { console.error(e); datos = {}; TE.panel.toast("No se pudieron leer tus datos. Si es la primera vez, publica las reglas nuevas de Firestore (LEEME.md).", "error"); }
      original = JSON.stringify(limpiar(datos));
      pintar();
      var raiz = TE.panel.raiz;
      var main = raiz.querySelector(".tab--ajustes");
      main.addEventListener("input", function (e) {
        var k = e.target.getAttribute("data-n");
        if (!k) return;
        datos[k] = e.target.value;
        var ay = raiz.querySelector('[data-n-ayuda="' + k + '"]');
        if (ay && /^(whatsapp|correo|instagram|facebook|tiktok)$/.test(k)) ay.innerHTML = vistaPrevia(k);
        estado();
      });
      main.addEventListener("click", function (e) {
        if (e.target.closest("[data-n-guardar]")) guardar();
      });
    }
  };
})();
