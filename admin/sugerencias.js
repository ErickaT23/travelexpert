/* =========================================================
   Panel: ayudas para llenar más rápido.
   - TE.generarIncluye: arma "Qué incluye" y "No incluye" con los datos de la cotización.
   - TE.generarItinerario / TE.sugerirDia: arma los días con vuelos, hotel, traslados y tours.
   - TE.sug: lista de sugerencias debajo de un campo (frases comunes + lo que ya
     escribiste en otras cotizaciones). Se activa con data-sug="tipo" en el campo.
   Todo es del panel: nada de esto le llega al cliente.
   ========================================================= */
(function () {
  var TE = (window.TE = window.TE || {});

  function normal(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }
  function codigo(x) { return String(x || "").trim().toUpperCase(); }
  function ciudad(c) { c = codigo(c); return (TE.ciudadIATA && TE.ciudadIATA(c)) || c; }
  function unicas(lista) {
    var vistas = {};
    return lista.filter(function (x) { var k = normal(x); if (!k || vistas[k]) return false; vistas[k] = 1; return true; });
  }
  function mayus1(t) { t = String(t || ""); return t.charAt(0).toUpperCase() + t.slice(1); }
  function lista(arr) { return arr.length <= 1 ? arr.join("") : arr.slice(0, -1).join(", ") + " y " + arr[arr.length - 1]; }

  /* Ciudad principal del viaje: lo escrito en Destino o, si no, a donde llega la ida */
  TE.ciudadViaje = function (d) {
    var c = String(d.destino || "").split(",")[0].trim();
    if (c) return /^[A-Z]{3}$/.test(c) ? ciudad(c) : c;
    var ida = tramosIda(d);
    return ida.length ? ciudad(ida[ida.length - 1].destino) : "";
  };
  /* Tramos de la ida: hasta el primero que diga regreso o que salga en la fecha de regreso */
  function tramosIda(d) {
    var t = (d.vuelos || []).filter(function (v) { return v.origen && v.destino; });
    for (var i = 1; i < t.length; i++) {
      if (/regreso|vuelta|retorno/i.test(t[i].tramo || "") || (d.regreso && t[i].fecha && t[i].fecha >= d.regreso)) return t.slice(0, i);
    }
    if (t.length > 1 && codigo(t[t.length - 1].destino) === codigo(t[0].origen)) return t.slice(0, Math.ceil(t.length / 2));
    return t;
  }

  /* ---------- Qué incluye ---------- */
  TE.generarIncluye = function (datos, aj) {
    var d = TE.datosVisibles ? TE.datosVisibles(datos) : datos;
    aj = aj || {};
    var inc = [], no = [];
    var vuelos = (d.vuelos || []).filter(function (v) { return v.origen && v.destino; });
    if (vuelos.length) {
      var ida = tramosIda(d), primero = codigo(vuelos[0].origen), ultimo = codigo(vuelos[vuelos.length - 1].destino);
      var hacia = ida.length ? codigo(ida[ida.length - 1].destino) : ultimo;
      if (vuelos.length > 1 && primero === ultimo) inc.push("Boletos aéreos de ida y regreso " + ciudad(primero) + " (" + primero + ") – " + ciudad(hacia) + " (" + hacia + ")");
      else {
        var ruta = [primero];
        vuelos.forEach(function (v) { if (codigo(v.origen) !== ruta[ruta.length - 1]) ruta.push(codigo(v.origen)); ruta.push(codigo(v.destino)); });
        inc.push("Boletos aéreos " + ruta.join(" – "));
      }
      inc.push("Impuestos de los boletos aéreos");
      var equipajes = unicas(vuelos.map(function (v) { return v.equipaje; }));
      if (equipajes.length === 1) inc.push("Equipaje: " + equipajes[0]);
      else vuelos.forEach(function (v) { if (v.equipaje) inc.push("Equipaje " + (v.tramo ? "de " + v.tramo.toLowerCase() : codigo(v.origen) + "–" + codigo(v.destino)) + ": " + v.equipaje); });
      inc.push("Check-in en línea de ida y de regreso");
    }
    (d.hoteles || []).filter(function (h) { return h.nombre; }).forEach(function (h) {
      var n = TE.noches(h.entrada, h.salida);
      var partes = [(n ? n + (n === 1 ? " noche" : " noches") + " en " : "Hospedaje en ") + h.nombre];
      if (h.tipo_habitacion) partes.push(h.tipo_habitacion);
      if (h.regimen) partes.push(h.regimen.toLowerCase());
      var txt = partes.join(", ") + (h.habitacion ? " (" + h.habitacion + ")" : "");
      inc.push((h.opcion ? "Opción " + h.opcion + ": " : "") + txt);
    });
    var tr = (d.traslados || []).filter(function (t) { return t.trayecto; });
    var aeropuerto = tr.filter(function (t) { return /aeropuerto/i.test(t.trayecto); });
    if (tr.length === 2 && aeropuerto.length === 2 && (tr[0].modalidad || "") === (tr[1].modalidad || "")) {
      inc.push("Traslados aeropuerto – hotel – aeropuerto" + (tr[0].modalidad ? " en servicio " + tr[0].modalidad.toLowerCase() : ""));
    } else tr.forEach(function (t) { inc.push("Traslado: " + t.trayecto + (t.modalidad ? " (" + t.modalidad.toLowerCase() + ")" : "")); });
    (d.tours || []).filter(function (t) { return t.nombre; }).forEach(function (t) { inc.push("Tour: " + t.nombre + (t.duracion ? " (" + t.duracion + ")" : "")); });
    inc = inc.concat(TE.lineasTexto(aj.incluye_siempre));

    if (!vuelos.length) no.push("Boletos aéreos");
    if (vuelos.length && !(d.hoteles || []).some(function (h) { return h.nombre; })) no.push("Hospedaje");
    if (!tr.length && (d.hoteles || []).length) no.push("Traslados");
    no.push((d.tours || []).some(function (t) { return t.nombre; }) ? "Tours no especificados" : "Tours y excursiones");
    no = no.concat(TE.lineasTexto(aj.no_incluye_siempre));
    return { incluye: unicas(inc).join("\n"), no_incluye: unicas(no).join("\n") };
  };

  /* ---------- Itinerario ---------- */
  function hotelDelDia(d, dia) {
    return (d.hoteles || []).filter(function (h) { return h.entrada && h.salida && h.entrada <= dia && dia < h.salida; })[0] || null;
  }
  var LIBRE = [
    "Día libre para recorrer {ciudad} a tu ritmo.",
    "Día libre para descansar o salir a conocer por tu cuenta. Pregúntanos por tours opcionales y restaurantes recomendados.",
    "Día para hacer compras, probar la comida local o simplemente relajarte."
  ];
  var LIBRE_TODO_INCLUIDO = [
    "Día para disfrutar tu hotel todo incluido: playa, piscina y descanso.",
    "Día libre para relajarte en el hotel o salir a conocer por tu cuenta.",
    "Día de descanso. Si quieres agregar una excursión, te ayudamos a reservarla."
  ];
  TE.sugerirDia = function (d, i, total) {
    if (!d.salida) return null;
    var dia = TE.sumarDias(d.salida, i);
    var n = total || (d.regreso ? TE.noches(d.salida, d.regreso) + 1 : (d.itinerario || []).length);
    var esUltimo = i === n - 1;
    var vuelos = (d.vuelos || []).filter(function (v) { return v.fecha === dia && v.origen && v.destino; });
    var tras = (d.traslados || []).filter(function (t) { return t.fecha === dia && t.trayecto; });
    var tours = (d.tours || []).filter(function (t) { return t.fecha === dia && t.nombre; });
    var entra = (d.hoteles || []).filter(function (h) { return h.entrada === dia && h.nombre; })[0];
    var sale = (d.hoteles || []).filter(function (h) { return h.salida === dia && h.nombre; })[0];
    var hotel = hotelDelDia(d, dia);
    var origenViaje = (d.vuelos || [])[0] && codigo(d.vuelos[0].origen);
    var c = (hotel && hotel.ciudad && hotel.ciudad.split(",")[0]) || TE.ciudadViaje(d) || "tu destino";
    var titulo = "", frases = [];

    function fraseVuelo() {
      var a = vuelos[0], b = vuelos[vuelos.length - 1];
      var escalas = vuelos.slice(0, -1).map(function (v) { return ciudad(v.destino); });
      return "Vuelo de " + ciudad(a.origen) + " a " + ciudad(b.destino) +
        (escalas.length ? " con conexión en " + lista(escalas) : "") +
        (a.sale ? ", sale a las " + a.sale : "") + (b.llega ? " y llega a las " + b.llega : "") + ".";
    }
    var trasladoA = tras.filter(function (t) { return /^aeropuerto/i.test(normal(t.trayecto)) || /al hotel|a tu hotel|a hotel/i.test(t.trayecto); })[0];
    var trasladoB = tras.filter(function (t) { return t !== trasladoA; })[0];
    var regresa = vuelos.length && (esUltimo || codigo(vuelos[vuelos.length - 1].destino) === origenViaje);

    if (vuelos.length && regresa) {
      titulo = "Regreso a casa";
      if (sale) frases.push("Check-out de " + sale.nombre + ".");
      if (tras.length) frases.push("Traslado " + (tras[0].modalidad ? tras[0].modalidad.toLowerCase() + " " : "") + "al aeropuerto.");
      frases.push(fraseVuelo());
      frases.push("¡Gracias por viajar con nosotros!");
    } else if (vuelos.length) {
      var llega = ciudad(vuelos[vuelos.length - 1].destino);
      titulo = i === 0 ? "Llegada a " + llega : "Vuelo a " + llega;
      if (sale && i > 0) frases.push("Check-out de " + sale.nombre + ".");
      frases.push(fraseVuelo());
      if (trasladoA || tras.length) frases.push("Te recogen en el aeropuerto para llevarte a tu hotel" + ((trasladoA || tras[0]).modalidad ? " en traslado " + (trasladoA || tras[0]).modalidad.toLowerCase() : "") + ".");
      if (entra) frases.push("Check-in en " + entra.nombre + ".");
      if (!tours.length) frases.push("Resto del día libre para descansar.");
    } else if (entra && sale && entra !== sale) {
      titulo = "Cambio de hotel" + (entra.ciudad ? ": " + entra.ciudad.split(",")[0] : "");
      frases.push("Check-out de " + sale.nombre + (trasladoB || tras[0] ? " y traslado" : "") + ". Check-in en " + entra.nombre + ".");
    } else if (tours.length) {
      titulo = lista(tours.map(function (t) { return t.nombre; }));
    } else {
      var esTI = hotel && /todo incluido|all inclusive/i.test(hotel.regimen || "");
      var opciones = esTI ? LIBRE_TODO_INCLUIDO : LIBRE;
      titulo = esTI ? ["Día de playa y descanso", "Día libre", "Día para disfrutar el hotel"][i % 3] : (i % 2 ? "Día libre" : "Día libre en " + c);
      frases.push(opciones[i % opciones.length].replace("{ciudad}", c));
    }
    tours.forEach(function (t) {
      frases.push(t.detalle ? t.detalle.trim().replace(/([^.!?])$/, "$1.") : "Tour: " + t.nombre + (t.duracion ? " (" + t.duracion + ")" : "") + ".");
    });
    return { titulo: titulo, detalle: frases.join(" ") };
  };
  /* Días completos del viaje. Respeta lo que ya escribiste: solo llena títulos y detalles vacíos */
  TE.generarItinerario = function (d) {
    var n = d.salida && d.regreso ? TE.noches(d.salida, d.regreso) + 1 : (d.itinerario || []).length;
    var actuales = d.itinerario || [], out = [];
    for (var i = 0; i < n; i++) {
      var x = Object.assign({ titulo: "", detalle: "" }, actuales[i] || {});
      var s = TE.sugerirDia(d, i, n);
      if (s) {
        if (!String(x.titulo || "").trim()) x.titulo = s.titulo;
        if (!String(x.detalle || "").trim()) x.detalle = s.detalle;
      }
      out.push(x);
    }
    return out.concat(actuales.slice(n));
  };

  /* =========================================================
     Sugerencias debajo de los campos
     ========================================================= */
  var COMUNES = {
    titulo: ["{destino}", "{destino} en familia", "{destino} en pareja", "Luna de miel en {destino}", "Escapada a {destino}", "{destino} con amigos", "Viaje de graduación a {destino}"],
    intro: [
      "¡Hola! Preparamos esta propuesta para tu viaje a {destino}. Revisa los detalles y cualquier cambio lo ajustamos juntos.",
      "¡Qué emoción tu viaje a {destino}! Aquí tienes todo lo que incluye tu propuesta. Si quieres cambiar algo, escríbenos.",
      "Esta es la propuesta que armamos para ustedes. Cuéntanos qué les parece y la dejamos perfecta."
    ],
    nota: ["¡Este viaje les va a encantar!", "Cualquier duda, escríbeme por WhatsApp. Te acompaño antes y durante tu viaje.", "¡Gracias por confiar en Travel Expert! ✈️", "Reserva pronto: las tarifas aéreas cambian todos los días."],
    tramo: ["Ida", "Regreso", "Conexión", "Ida (conexión)", "Regreso (conexión)", "Vuelo interno"],
    aerolinea: ["Avianca", "Copa Airlines", "Aeroméxico", "Volaris", "Arajet", "TAG Airlines", "United Airlines", "American Airlines", "Delta Air Lines", "Spirit Airlines",
      "JetBlue", "Iberia", "Air Europa", "LATAM Airlines", "Viva Aerobús", "Wingo", "Volaris El Salvador", "Volaris Costa Rica", "Avianca Guatemala", "Air Canada",
      "Alaska Airlines", "Frontier Airlines", "Southwest Airlines", "Air France", "KLM", "Lufthansa", "Turkish Airlines", "Emirates", "Qatar Airways", "British Airways",
      "Aerolíneas Argentinas", "JetSMART", "Sky Airline", "GOL", "Azul", "TAP Air Portugal", "ITA Airways", "Swiss", "Edelweiss Air", "Condor"],
    escalas: ["Directo", "1 escala", "1 escala en Panamá (PTY)", "1 escala en San Salvador (SAL)", "1 escala en Ciudad de México (MEX)", "1 escala en Bogotá (BOG)", "1 escala en Miami (MIA)", "2 escalas"],
    equipaje: ["Artículo personal", "Artículo personal + carry-on de 10 kg", "Maleta de 23 kg + carry-on de 10 kg", "2 maletas de 23 kg + carry-on de 10 kg", "Solo artículo personal (maleta con costo adicional)"],
    habitacion: ["1 habitación", "2 habitaciones", "3 habitaciones", "1 habitación doble", "1 habitación triple", "1 habitación cuádruple"],
    tipo_habitacion: ["Estándar", "Estándar vista al jardín", "Superior", "Deluxe", "Deluxe vista al mar", "Junior suite", "Junior suite vista al mar", "Suite", "Habitación familiar", "Doble con 2 camas", "King"],
    regimen: ["Todo incluido", "Desayuno incluido", "Solo hospedaje", "Media pensión (desayuno y cena)", "Pensión completa"],
    trayecto: ["Aeropuerto a tu hotel", "Tu hotel al aeropuerto", "Aeropuerto de {destino} a tu hotel", "Tu hotel al aeropuerto de {destino}", "Hotel a hotel", "Puerto a tu hotel"],
    detalle_traslado: ["Te esperan a la salida con un letrero con tu nombre.", "Te recogen en el lobby de tu hotel 3 horas antes de tu vuelo.", "Vehículo con aire acondicionado, solo para ustedes.", "Servicio compartido con otros viajeros."],
    duracion: ["Medio día (4 horas)", "Día completo", "Día completo (8 a 10 horas)", "2 horas", "3 horas", "Tarde", "Noche", "2 días, 1 noche"],
    concepto: ["Boletos aéreos", "Hospedaje", "Traslados", "Tour", "Asistencia de viaje", "Fee de emisión"],
    dia_titulo: ["Llegada a {destino}", "Día libre en {destino}", "Día de playa y descanso", "City tour", "Día de compras", "Excursión de día completo", "Regreso a casa"],
    incluye: ["Boletos aéreos", "Impuestos de los boletos aéreos", "Check-in en línea de ida y de regreso", "Hospedaje", "Desayunos diarios", "Plan todo incluido", "Traslados aeropuerto – hotel – aeropuerto", "Asistencia de viaje", "Asesoría antes y durante tu viaje", "Equipaje de mano"],
    no_incluye: ["Gastos personales", "Propinas", "Alimentos y bebidas no especificados", "Tours y excursiones", "Seguro de viaje", "Equipaje documentado", "Impuestos o tasas que se cobran en el destino", "Visas y documentos de viaje"]
  };

  /* Lo que ya escribiste en tus cotizaciones anteriores, por tipo de campo */
  var PREVIOS = {
    titulo: function (q) { return [q.titulo]; },
    cliente: function (q) { return [q.cliente]; },
    destino: function (q) { return [q.datos.destino]; },
    intro: function (q) { return [q.datos.intro]; },
    nota: function (q) { return [q.datos.nota]; },
    tramo: function (q) { return (q.datos.vuelos || []).map(function (v) { return v.tramo; }); },
    aerolinea: function (q) { return (q.datos.vuelos || []).map(function (v) { return v.aerolinea; }); },
    escalas: function (q) { return (q.datos.vuelos || []).map(function (v) { return v.escalas; }); },
    equipaje: function (q) { return (q.datos.vuelos || []).map(function (v) { return v.equipaje; }); },
    hotel: function (q) { return (q.datos.hoteles || []).map(function (h) { return h.nombre; }); },
    hotel_ciudad: function (q) { return (q.datos.hoteles || []).map(function (h) { return h.ciudad; }); },
    habitacion: function (q) { return (q.datos.hoteles || []).map(function (h) { return h.habitacion; }); },
    tipo_habitacion: function (q) { return (q.datos.hoteles || []).map(function (h) { return h.tipo_habitacion; }); },
    regimen: function (q) { return (q.datos.hoteles || []).map(function (h) { return h.regimen; }); },
    trayecto: function (q) { return (q.datos.traslados || []).map(function (t) { return t.trayecto; }); },
    detalle_traslado: function (q) { return (q.datos.traslados || []).map(function (t) { return t.detalle; }); },
    duracion: function (q) { return (q.datos.tours || []).map(function (t) { return t.duracion; }); },
    concepto: function (q) { return ((q.datos.interno || {}).costos || []).map(function (l) { return l.concepto; }); },
    incluye: function (q) { return TE.lineasTexto(q.datos.incluye); },
    no_incluye: function (q) { return TE.lineasTexto(q.datos.no_incluye); }
  };

  /* Cada fuente devuelve [{ valor, txt, sub, alElegir }] para lo escrito */
  function deLista(tipo, ctx) {
    var d = ctx.d || {}, dest = TE.ciudadViaje(d);
    var plantillas = (COMUNES[tipo] || []).map(function (t) {
      if (/\{destino\}/.test(t)) return dest ? t.replace(/\{destino\}/g, dest) : "";
      return t;
    }).filter(Boolean);
    var prev = [];
    var extraer = PREVIOS[tipo];
    if (extraer) {
      var cuenta = {};
      (ctx.cotizaciones || []).forEach(function (q) {
        if (!q || !q.datos || (ctx.q && q.id === ctx.q.id)) return;
        unicas(extraer(q).filter(Boolean).map(String)).forEach(function (v) { var k = normal(v); cuenta[k] = cuenta[k] || [v, 0]; cuenta[k][1]++; });
      });
      prev = Object.keys(cuenta).map(function (k) { return cuenta[k]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0]; });
    }
    var vistos = {};
    var out = [];
    prev.forEach(function (v) { vistos[normal(v)] = 1; out.push({ valor: v, sub: "Ya lo usaste" }); });
    plantillas.forEach(function (v) { if (!vistos[normal(v)]) { vistos[normal(v)] = 1; out.push({ valor: v }); } });
    return out;
  }

  /* Aerolíneas del mundo (compartido/js/aerolineas.js) */
  var AEROL = null;
  function aerolineas() {
    if (AEROL) return AEROL;
    var w = window.TE_AEROLINEAS;
    if (!w) return [];
    AEROL = w.lista.split("\n").map(function (l) {
      var p = l.split("|");
      return { codigo: p[0], nombre: p[1], pais: p[2], paisNombre: (w.paises || {})[p[2]] || "", n: normal(p[1]) };
    });
    return AEROL;
  }
  TE.aerolineaPorCodigo = function (c) {
    c = String(c || "").trim().toUpperCase();
    return aerolineas().filter(function (a) { return a.codigo === c; })[0] || null;
  };
  TE.aerolineaPorNombre = function (n) {
    n = normal(n);
    return n ? aerolineas().filter(function (a) { return a.n === n; })[0] || null : null;
  };

  var FUENTES = {
    /* Aerolíneas: las que ya usaste primero; luego por nombre o por código (CM, AV, DM…) */
    aerolinea: function (txt, ctx) {
      var q = normal(txt), cod = String(txt || "").trim().toUpperCase(), out = [], vistos = {};
      var etiqueta = function (a) { return a ? a.codigo + (a.paisNombre ? " · " + a.paisNombre : "") : ""; };
      deLista("aerolinea", ctx).forEach(function (o) {
        if (!o.sub) return;  // solo las que ya usaste
        if (q && normal(o.valor).indexOf(q) < 0 && (TE.aerolineaPorNombre(o.valor) || {}).codigo !== cod) return;
        vistos[normal(o.valor)] = 1;
        var a = TE.aerolineaPorNombre(o.valor);
        out.push({ valor: o.valor, sub: [etiqueta(a), "ya la usaste"].filter(Boolean).join(" · ") });
      });
      if (!q) {
        COMUNES.aerolinea.forEach(function (n) {
          if (vistos[normal(n)]) return;
          vistos[normal(n)] = 1;
          out.push({ valor: n, sub: etiqueta(TE.aerolineaPorNombre(n)) });
        });
        return out;
      }
      var puntos = [];
      aerolineas().forEach(function (a) {
        var p = 0;
        if (a.codigo === cod) p = 100;
        else if (a.n.indexOf(q) === 0) p = 50;
        else if (q.length > 2 && a.n.indexOf(q) >= 0) p = 30;
        if (p) puntos.push([p + (COMUNES.aerolinea.indexOf(a.nombre) >= 0 ? 10 : 0), a]);
      });
      puntos.sort(function (x, y) { return y[0] - x[0] || x[1].nombre.localeCompare(y[1].nombre); });
      puntos.forEach(function (x) {
        if (vistos[x[1].n]) return;
        vistos[x[1].n] = 1;
        out.push({ valor: x[1].nombre, sub: etiqueta(x[1]) });
      });
      return out;
    },
    /* Aeropuertos: código, ciudad o nombre */
    iata: function (txt) {
      if (!txt || !TE.buscarAeropuertos) return [];
      return TE.buscarAeropuertos(txt, 8).map(function (a) {
        return { valor: a.codigo, txt: a.codigo + " · " + a.ciudad + (a.paisNombre ? ", " + a.paisNombre : ""), sub: a.nombre };
      });
    },
    /* Destino: ciudades del mundo y los que ya usaste */
    destino: function (txt, ctx) {
      var out = deLista("destino", ctx);
      if (txt && txt.length >= 2 && TE.buscarAeropuertos) {
        var ya = {};
        out.forEach(function (o) { ya[normal(o.valor)] = 1; });
        TE.buscarAeropuertos(txt, 12).forEach(function (a) {
          var v = a.ciudad + (a.paisNombre ? ", " + a.paisNombre : "");
          if (!ya[normal(v)]) { ya[normal(v)] = 1; out.push({ valor: v, sub: a.codigo }); }
        });
      }
      return out;
    },
    /* Clientes de tu directorio (se liga su ficha) y los nombres de otras cotizaciones */
    cliente: function (txt, ctx) {
      var out = [], vistos = {};
      (ctx.clientes || []).forEach(function (c) {
        if (!c.nombre || vistos[normal(c.nombre)]) return;
        vistos[normal(c.nombre)] = 1;
        out.push({ valor: c.nombre, sub: c.telefono ? "Tu cliente · " + c.telefono : "Tu cliente", clienteId: c.id });
      });
      deLista("cliente", ctx).forEach(function (o) { if (!vistos[normal(o.valor)]) { vistos[normal(o.valor)] = 1; out.push(o); } });
      return out;
    },
    /* Hoteles y tours que ya cotizaste: al elegirlos se copian sus datos (fotos, régimen, detalle…) */
    hotel: function (txt, ctx) { return previosConDatos(ctx, "hoteles", "ciudad"); },
    tour: function (txt, ctx) { return previosConDatos(ctx, "tours", "duracion"); },
    /* Títulos del día: los de otras cotizaciones traen su detalle */
    dia_titulo: function (txt, ctx) {
      var out = [];
      var i = ctx.i, d = ctx.d;
      var s = i != null && TE.sugerirDia(d, i);
      if (s && s.titulo) out.push({ valor: s.titulo, sub: "Según tus vuelos, hotel y tours", detalle: s.detalle });
      var dest = normal(TE.ciudadViaje(d)), vistos = {};
      (ctx.cotizaciones || []).forEach(function (q) {
        if (!q || !q.datos || (ctx.q && q.id === ctx.q.id)) return;
        var mismo = dest && normal(TE.ciudadViaje(q.datos)) === dest;
        (q.datos.itinerario || []).forEach(function (x) {
          if (!x.titulo || vistos[normal(x.titulo)]) return;
          vistos[normal(x.titulo)] = 1;
          out.push({ valor: x.titulo, sub: (mismo ? "De otro viaje a " + TE.ciudadViaje(q.datos) : "De " + (q.titulo || "otra cotización")), detalle: x.detalle, orden: mismo ? 0 : 1 });
        });
      });
      out.sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); });
      deLista("dia_titulo", ctx).forEach(function (o) { if (!vistos[normal(o.valor)]) out.push(o); });
      return out;
    }
  };
  function previosConDatos(ctx, lista, campoSub) {
    var dest = normal(TE.ciudadViaje(ctx.d || {})), vistos = {}, out = [];
    (ctx.cotizaciones || []).forEach(function (q) {
      if (!q || !q.datos || (ctx.q && q.id === ctx.q.id)) return;
      var mismo = dest && normal(TE.ciudadViaje(q.datos)) === dest;
      (q.datos[lista] || []).forEach(function (x) {
        if (!x.nombre || vistos[normal(x.nombre)]) return;
        vistos[normal(x.nombre)] = 1;
        out.push({ valor: x.nombre, sub: [x[campoSub], "ya lo cotizaste"].filter(Boolean).join(" · "), copiar: x, orden: mismo ? 0 : 1 });
      });
    });
    return out.sort(function (a, b) { return a.orden - b.orden; });
  }
  function fuente(tipo, txt, ctx) {
    var f = FUENTES[tipo];
    var todos = f ? f(txt, ctx) : deLista(tipo, ctx);
    if (tipo === "iata") return todos;
    if (tipo === "aerolinea") return todos.filter(function (o) { return normal(o.valor) !== normal(txt); });
    var q = normal(ctx.palabra != null ? ctx.palabra : txt);
    var actual = normal(txt);
    return todos.filter(function (o) {
      var v = normal(o.valor);
      return v !== actual && (!q || v.indexOf(q) >= 0);
    });
  }

  /* ---------- La lista desplegable ---------- */
  var caja = null, campoAct = null, items = [], marcado = -1, opciones = {};
  function cerrar() { if (caja) caja.remove(); caja = null; campoAct = null; items = []; marcado = -1; }
  function contexto(el) {
    var c = opciones.contexto ? opciones.contexto(el) : {};
    var m = (el.getAttribute("data-ruta") || "").match(/\.(\d+)\./);
    if (m && c.i == null) c.i = +m[1];
    return c;
  }
  /* En listas de varias líneas (Incluye) se sugiere y se agrega una línea a la vez */
  function lineaActual(el) {
    var v = el.value, pos = el.selectionStart == null ? v.length : el.selectionStart;
    var ini = v.lastIndexOf("\n", pos - 1) + 1, fin = v.indexOf("\n", pos);
    if (fin < 0) fin = v.length;
    return { ini: ini, fin: fin, txt: v.slice(ini, fin) };
  }
  function abrir(el) {
    var tipo = el.getAttribute("data-sug"), multi = el.hasAttribute("data-sug-lineas");
    var ctx = contexto(el);
    var linea = multi ? lineaActual(el) : null;
    ctx.palabra = multi ? linea.txt : null;
    var txt = multi ? linea.txt : el.value;
    var todos = fuente(tipo, txt, ctx);
    if (multi) {
      var ya = {};
      TE.lineasTexto(el.value).forEach(function (l) { ya[normal(l)] = 1; });
      todos = todos.filter(function (o) { return !ya[normal(o.valor)]; });
    }
    items = todos.slice(0, 8);
    if (!items.length) { cerrar(); return; }
    var cont = el.closest(".campo") || el.parentNode;
    if (!caja || caja.parentNode !== cont) {
      if (caja) caja.remove();
      caja = document.createElement("ul");
      caja.className = "sug";
      caja.setAttribute("role", "listbox");
      caja.id = "sug-lista";
      cont.appendChild(caja);
      caja.addEventListener("mousedown", function (e) { e.preventDefault(); });
      caja.addEventListener("click", function (e) {
        var li = e.target.closest("[data-sug-i]");
        if (li) elegir(+li.getAttribute("data-sug-i"));
      });
    }
    campoAct = el;
    marcado = -1;
    el.setAttribute("aria-controls", "sug-lista");
    el.setAttribute("aria-expanded", "true");
    caja.style.top = (el.offsetTop + el.offsetHeight + 4) + "px";
    caja.innerHTML = '<li class="sug__cab" aria-hidden="true">' + (multi ? "Agregar una línea" : "Sugerencias") + "</li>" + items.map(function (o, k) {
      return '<li role="option" class="sug__item" data-sug-i="' + k + '"><span>' + TE.panel.esc(o.txt || o.valor) + "</span>" +
        (o.sub ? "<small>" + TE.panel.esc(o.sub) + "</small>" : "") + "</li>";
    }).join("");
  }
  function marcar(k) {
    if (!caja) return;
    var lis = caja.querySelectorAll("[data-sug-i]");
    marcado = (k + lis.length) % lis.length;
    lis.forEach(function (li, j) { li.classList.toggle("activo", j === marcado); li.setAttribute("aria-selected", j === marcado); });
    if (lis[marcado]) lis[marcado].scrollIntoView({ block: "nearest" });
  }
  function elegir(k) {
    var o = items[k], el = campoAct;
    if (!o || !el) return;
    if (el.hasAttribute("data-sug-lineas")) {
      var l = lineaActual(el), v = el.value;
      var antes = v.slice(0, l.ini), despues = v.slice(l.fin);
      el.value = antes + o.valor + (despues ? despues : "\n");
      var pos = (antes + o.valor + "\n").length;
      el.setSelectionRange(Math.min(pos, el.value.length), Math.min(pos, el.value.length));
    } else el.value = o.valor;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    if (opciones.alElegir) opciones.alElegir(el, o, contexto(el));
    if (el.hasAttribute("data-sug-lineas")) { setTimeout(function () { abrir(el); }, 0); return; }
    cerrar();
  }

  TE.sug = {
    /* opc.contexto(el) → { d, q, cotizaciones }; opc.alElegir(el, item, ctx) */
    iniciar: function (raiz, opc) {
      opciones = opc || {};
      raiz.addEventListener("focusin", function (e) {
        var el = e.target;
        if (el.hasAttribute && el.hasAttribute("data-sug")) abrir(el);
      });
      raiz.addEventListener("input", function (e) {
        var el = e.target;
        if (el.hasAttribute && el.hasAttribute("data-sug") && document.activeElement === el) abrir(el);
      });
      raiz.addEventListener("click", function (e) {
        var el = e.target;
        if (el.hasAttribute && el.hasAttribute("data-sug-lineas") && document.activeElement === el) abrir(el);
      });
      raiz.addEventListener("focusout", function (e) {
        if (e.target === campoAct) setTimeout(function () { if (document.activeElement !== campoAct) { if (campoAct) campoAct.setAttribute("aria-expanded", "false"); cerrar(); } }, 120);
      });
      raiz.addEventListener("keydown", function (e) {
        if (!caja || e.target !== campoAct) return;
        if (e.key === "ArrowDown") { e.preventDefault(); marcar(marcado + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); marcar(marcado - 1); }
        else if (e.key === "Enter" && marcado >= 0) { e.preventDefault(); elegir(marcado); }
        else if (e.key === "Escape") { e.stopPropagation(); cerrar(); }
        else if (e.key === "Tab" && marcado >= 0 && !campoAct.hasAttribute("data-sug-lineas")) { elegir(marcado); }
      });
    },
    cerrar: cerrar
  };
})();
