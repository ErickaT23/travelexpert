/* Estructura de una cotización, cálculos y formato. Lo usan el panel y la página pública. */
(function () {
  var TE = (window.TE = window.TE || {});
  var C = window.TE_CONFIG || {};

  TE.ESTADOS = {
    borrador: "Borrador",
    enviada: "Enviada",
    aceptada: "Aceptada",
    archivada: "Archivada"
  };

  /* Opciones de pago que ve el cliente. Estos valores son solo de ejemplo:
     los tuyos se definen en el panel, en "Ajustes de pago", y cada cotización
     nueva se crea con una copia (así un cambio de tarifas no altera cotizaciones ya enviadas). */
  TE.TERMINOS_BASE = [
    "Esta cotización es informativa: los espacios no quedan reservados hasta confirmar la reserva y recibir el pago correspondiente.",
    "Tarifas, disponibilidad, horarios e impuestos están sujetos a cambio sin previo aviso hasta la emisión de los boletos y la confirmación de los servicios.",
    "Una vez emitidos, los boletos aéreos se rigen por las condiciones de cada aerolínea para cambios, cancelaciones y reembolsos, que pueden tener cargos o no ser reembolsables.",
    "Hoteles, traslados y tours se rigen por las políticas de cada proveedor.",
    "Cada viajero es responsable de contar con pasaporte vigente, visas y demás documentos que pida su destino.",
    "Con Travel Cuotas, el viaje debe quedar pagado a más tardar un mes antes de la salida."
  ].join("\n");

  /* Formas de pago que ve el cliente. Los porcentajes son solo de ejemplo:
     los tuyos se definen en el panel, en "Ajustes de pago", y cada cotización nueva
     se crea con una copia (así un cambio de tarifas no altera cotizaciones ya enviadas).
     - efectivo: efectivo o transferencia (precio base; puede tener promoción)
     - travel: Travel Cuotas, pagos quincenales o mensuales sin recargo, que terminan
       "travel_meses_antes" meses antes del viaje
     - tarjeta / cuotas: tarjeta de crédito en un solo pago (con recargo_tarjeta) o en cuotas */
  TE.AJUSTES_PAGO_BASE = {
    efectivo: true,
    travel: true,
    travel_quincenal: true,
    travel_mensual: true,
    travel_meses_antes: 1,
    tarjeta: true,
    recargo_tarjeta: 5,
    cuotas: true,
    cuotas_lista: [
      { n: 3, recargo: 6 },
      { n: 6, recargo: 9 },
      { n: 10, recargo: 12 },
      { n: 12, recargo: 14 }
    ],
    info_pago: "",
    terminos: TE.TERMINOS_BASE,
    // Rubros internos con los que armas el precio (tu cliente nunca los ve)
    rubros: [
      { nombre: "Fee Travel Expert", tipo: "ganancia", calculo: "viajero", valor: 30 },
      { nombre: "Mi margen", tipo: "ganancia", calculo: "costo", valor: 0 },
      { nombre: "Comisión de banco", tipo: "gasto", calculo: "venta", valor: 0 },
      { nombre: "Marketing", tipo: "gasto", calculo: "venta", valor: 0 },
      { nombre: "Regalo adicional", tipo: "gasto", calculo: "fijo", valor: 0 },
      { nombre: "Descuento", tipo: "descuento", calculo: "venta", valor: 0 }
    ],
    // Impuestos: vacíos hasta que elijas tu régimen (se agregan en Ajustes de pago)
    impuestos: [],
    // Quetzales por 1 dólar, para registrar pagos en otra moneda. Vacío hasta que lo pongas.
    tipo_cambio: "",
    // Valores con los que empieza "Pago y vigencia" en cada cotización nueva
    reserva_modo: "pct",      // "pct" (% del total), "viajero" (monto por viajero), "monto" (fijo) o "" (sin reserva)
    reserva_valor: 30,
    limite_dias: 30,          // fecha límite de pago: tantos días antes de la salida
    vigencia_dias: 7,         // el precio vale tantos días desde que creas la cotización
    // Líneas que se agregan siempre al llenar "Qué incluye" (además de lo que sale de la cotización)
    incluye_siempre: "Asesoría antes y durante tu viaje",
    no_incluye_siempre: "Gastos personales\nPropinas\nAlimentos y bebidas no especificados\nImpuestos o tasas que se cobran en el destino",
    // Pendientes de cada viaje confirmado. dias: cuántos días antes (-) o después (+) de la salida o el regreso
    checklist: [
      { texto: "Enviar confirmación de reserva y vouchers", n: 15, cuando: "antes_salida" },
      { texto: "Hacer declaración jurada", n: 3, cuando: "antes_salida" },
      { texto: "Enviar itinerario final y contactos de emergencia", n: 2, cuando: "antes_salida" },
      { texto: "Confirmar traslados", n: 2, cuando: "antes_salida" },
      { texto: "Hacer check-in en línea", n: 1, cuando: "antes_salida" },
      { texto: "Hacer check-in del regreso", n: 1, cuando: "antes_regreso" },
      { texto: "Preguntar cómo le fue y pedir una reseña", n: 2, cuando: "despues_regreso" }
    ]
  };
  TE.copiaAjustes = function (a) {
    var c = JSON.parse(JSON.stringify(a || TE.AJUSTES_PAGO_BASE));
    // Ajustes guardados antes de Travel Cuotas: se completan con los valores base
    Object.keys(TE.AJUSTES_PAGO_BASE).forEach(function (k) { if (c[k] === undefined) c[k] = JSON.parse(JSON.stringify(TE.AJUSTES_PAGO_BASE[k])); });
    return c;
  };

  function centavos(n) { return Math.round((+n || 0) * 100) / 100; }

  /* ---------- Calculadora interna del precio ----------
     Costo base (lo que te cobran los proveedores) + rubros = precio de venta.
     Tipos:   ganancia (es para ti), gasto (sale de tu bolsa), descuento (le baja el precio al cliente)
     Cálculo: % de la venta, % del costo, monto fijo o monto por viajero.
     Todo esto vive en datos.interno: el cliente nunca lo recibe. */
  TE.TIPOS_RUBRO = [["ganancia", "Mi ganancia"], ["gasto", "Gasto"], ["descuento", "Descuento al cliente"]];
  TE.CALCULOS_RUBRO = [["venta", "% de la venta"], ["costo", "% del costo"], ["fijo", "Monto fijo"], ["viajero", "Monto por viajero"]];
  /* Partes de los Ajustes que son solo tuyas y nunca van dentro de la cotización del cliente */
  TE.CLAVES_INTERNAS_AJUSTES = ["rubros", "impuestos", "checklist", "tipo_cambio", "reserva_modo", "reserva_valor", "limite_dias", "vigencia_dias", "incluye_siempre", "no_incluye_siempre"];
  TE.limpiarAjustesInternos = function (o) {
    if (o) TE.CLAVES_INTERNAS_AJUSTES.forEach(function (k) { delete o[k]; });
    return o;
  };
  TE.esCalculadora = function (d) { return !!(d && d.precios && d.precios.modo === "calculadora"); };
  /* Impuestos: se calculan sobre la venta y entran en el precio sugerido, salvo los que van
     sobre la ganancia (como el ISR sobre utilidades), que solo se restan de tu ganancia. */
  TE.CALCULOS_IMPUESTO = [
    ["incluido", "Incluido en el precio (como el IVA)"],
    ["venta", "% de la venta"],
    ["venta_neta", "% de la venta sin IVA"],
    ["ganancia", "% de la ganancia"]
  ];
  TE.REGIMENES = [
    ["pequeno", "Pequeño contribuyente", [{ nombre: "IVA pequeño contribuyente", calculo: "venta", valor: 5 }]],
    ["simplificado", "General: IVA + ISR simplificado", [{ nombre: "IVA", calculo: "incluido", valor: 12, credito: true }, { nombre: "ISR simplificado", calculo: "venta_neta", valor: 5 }]],
    ["utilidades", "General: IVA + ISR sobre utilidades", [{ nombre: "IVA", calculo: "incluido", valor: 12, credito: true }, { nombre: "ISR sobre utilidades", calculo: "ganancia", valor: 25 }]]
  ];
  TE.ESTADOS_FACTURA_PROV = [["pendiente", "Pendiente"], ["recibida", "Recibida"], ["sin", "Sin factura"]];
  TE.ESTADOS_FACTURA_CLIENTE = [["por_emitir", "Por emitir"], ["emitida", "Emitida"], ["anulada", "Anulada"], ["no_lleva", "No lleva factura"]];

  TE.calculoPrecio = function (d) {
    var it = (d && d.interno) || {};
    var n = TE.viajeros(d);
    var costos = (it.costos || []).map(function (l) { return { sub: (+l.cantidad || 0) * (+l.unitario || 0), factura: l.factura || "pendiente" }; });
    var costo = costos.reduce(function (s, l) { return s + l.sub; }, 0);
    var conFactura = costos.reduce(function (s, l) { return s + (l.factura === "sin" ? 0 : l.sub); }, 0);
    var fijos = 0, pctVenta = 0, descPct = 0, descFijo = 0;
    var rubros = (it.rubros || []).map(function (r) {
      var v = +r.valor || 0, c = r.calculo || "fijo";
      var monto = c === "viajero" ? v * n : c === "costo" ? costo * v / 100 : c === "venta" ? null : v;
      if (r.tipo === "descuento") { if (c === "venta") descPct += v / 100; else descFijo += monto; }
      else if (c === "venta") pctVenta += v / 100;
      else fijos += monto;
      return { nombre: r.nombre || "", tipo: r.tipo || "gasto", calculo: c, valor: v, monto: monto };
    });
    // Tasa del IVA (para "venta sin IVA"): la del primer impuesto incluido en el precio
    var iva = 0;
    (it.impuestos || []).some(function (x) { if (x.calculo === "incluido" && +x.valor > 0) { iva = +x.valor; return true; } return false; });
    var impuestos = (it.impuestos || []).map(function (x) {
      var v = +x.valor || 0, c = x.calculo || "venta", o = { nombre: x.nombre || "Impuesto", calculo: c, valor: v, credito: !!x.credito };
      if (c === "incluido") { pctVenta += v / (100 + v); if (x.credito) { o.creditoMonto = conFactura * v / (100 + v); fijos -= o.creditoMonto; } }
      else if (c === "venta") pctVenta += v / 100;
      else if (c === "venta_neta") pctVenta += (v / 100) / (1 + iva / 100);
      return o;
    });
    var lista = pctVenta < 1 ? Math.max(0, (costo + fijos) / (1 - pctVenta)) : 0;
    var sugerido = Math.max(0, lista * (1 - descPct) - descFijo);
    var manual = +it.precio_manual > 0 ? +it.precio_manual : 0;
    var venta = centavos(manual || sugerido);
    var hayDescuento = descPct > 0 || descFijo > 0;
    var antes = hayDescuento ? centavos(manual ? (venta + descFijo) / (1 - Math.min(descPct, .99)) : lista) : 0;
    var gastos = 0, planGanancia = 0;
    rubros.forEach(function (r) {
      if (r.monto === null) r.monto = venta * r.valor / 100;
      if (r.tipo === "descuento") r.monto = r.calculo === "venta" ? antes * r.valor / 100 : r.monto;
      r.monto = centavos(r.monto);
      if (r.tipo === "gasto") gastos += r.monto;
      if (r.tipo === "ganancia") planGanancia += r.monto;
    });
    var impVenta = 0;
    impuestos.forEach(function (o) {
      if (o.calculo === "incluido") {
        o.debito = centavos(venta * o.valor / (100 + o.valor));
        o.creditoMonto = centavos(o.creditoMonto || 0);
        o.monto = centavos(o.debito - o.creditoMonto);
      } else if (o.calculo === "venta") o.monto = centavos(venta * o.valor / 100);
      else if (o.calculo === "venta_neta") o.monto = centavos(venta / (1 + iva / 100) * o.valor / 100);
      if (o.calculo !== "ganancia") impVenta += o.monto;
    });
    var gananciaAntes = centavos(venta - costo - gastos - impVenta);
    var impGanancia = 0;
    impuestos.forEach(function (o) {
      if (o.calculo === "ganancia") { o.monto = centavos(Math.max(0, gananciaAntes) * o.valor / 100); impGanancia += o.monto; }
    });
    var ganancia = centavos(gananciaAntes - impGanancia);
    return {
      costo: centavos(costo), conFactura: centavos(conFactura), lista: centavos(lista), sugerido: centavos(sugerido), manual: manual, venta: venta,
      antes: antes > venta ? antes : 0, descuento: antes > venta ? centavos(antes - venta) : 0,
      rubros: rubros, gastos: centavos(gastos), planGanancia: centavos(planGanancia),
      impuestos: impuestos, impuestosTotal: centavos(impVenta + impGanancia), gananciaAntes: gananciaAntes,
      ganancia: ganancia, margen: venta ? ganancia / venta : 0, ajuste: centavos(gananciaAntes - planGanancia)
    };
  };
  /* Guarda el precio final (y el precio antes del descuento) en campos que sí ve el cliente */
  TE.sincronizarPrecio = function (d) {
    if (!TE.esCalculadora(d) || !d.interno) return d;
    var r = TE.calculoPrecio(d);
    d.precios.venta = r.venta;
    d.precios.antes = r.antes;
    return d;
  };
  /* Precio antes del descuento de la calculadora (0 si no hay) */
  TE.precioAntes = function (d, base) {
    if (!TE.esCalculadora(d)) return 0;
    var a = d.interno ? TE.calculoPrecio(d).antes : +(d.precios && d.precios.antes) || 0;
    return a > base ? a : 0;
  };
  TE.hoyISO = function () {
    var h = new Date();
    return h.getFullYear() + "-" + String(h.getMonth() + 1).padStart(2, "0") + "-" + String(h.getDate()).padStart(2, "0");
  };
  TE.sumarMeses = function (iso, n) {
    if (!iso) return "";
    var p = iso.split("-"), y = +p[0], m = +p[1] - 1 + n, dia = +p[2];
    var f = new Date(y, m, 1);
    var ultimo = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
    f.setDate(Math.min(dia, ultimo));
    return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0") + "-" + String(f.getDate()).padStart(2, "0");
  };
  /* Promoción en efectivo o transferencia: activa si tiene descuento y no ha pasado su fecha final */
  TE.promoActiva = function (d) {
    var pr = d && d.opciones_pago && d.opciones_pago.promo;
    return !!(pr && pr.activa && +pr.descuento > 0 && +pr.descuento < 100 && (!pr.hasta || TE.hoyISO() <= pr.hasta)) ? pr : null;
  };

  /* Monto para reservar (lo que pones en "Pago y vigencia"); 0 si no hay o si no es menor que el total */
  TE.montoReserva = function (d, total) {
    var p = d.pago || {}, r = +p.anticipo_monto || 0;
    // También puede ser un % del total o un monto por viajero (se recalcula si cambia el precio)
    if (!r && +p.anticipo_pct > 0 && total) r = Math.ceil(total * +p.anticipo_pct / 100);
    if (!r && +p.anticipo_viajero > 0) r = +p.anticipo_viajero * (TE.viajeros(d) || 1);
    return r > 0 && (!total || r < total) ? centavos(r) : 0;
  };
  /* Pago y vigencia de una cotización nueva, con los valores de tus Ajustes */
  TE.aplicarPagoInicial = function (d, aj) {
    aj = aj || {};
    var p = d.pago = d.pago || {};
    var v = +aj.reserva_valor || 0;
    p.reserva_modo = v > 0 ? aj.reserva_modo || "" : "";
    if (v > 0 && aj.reserva_modo === "pct") p.anticipo_pct = v;
    else if (v > 0 && aj.reserva_modo === "viajero") p.anticipo_viajero = v;
    else if (v > 0 && aj.reserva_modo === "monto") p.anticipo_monto = v;
    if (+aj.limite_dias > 0) p.limite_dias = +aj.limite_dias;
    if (+aj.vigencia_dias > 0) p.vigencia = TE.sumarDias(TE.hoyISO(), +aj.vigencia_dias);
    TE.ajustarFechaLimite(d);
  };
  /* Fecha límite = salida menos los días elegidos (nunca antes de hoy) */
  TE.ajustarFechaLimite = function (d) {
    var p = d.pago || {};
    if (!(+p.limite_dias > 0) || !d.salida) return false;
    var f = TE.sumarDias(d.salida, -p.limite_dias), hoy = TE.hoyISO();
    if (f < hoy) f = hoy;
    if (p.fecha_limite === f) return false;
    p.fecha_limite = f;
    return true;
  };
  /* Travel Cuotas: desde hoy, cada 15 días o cada mes, hasta la fecha límite (la salida
     menos los meses indicados). Si hay monto para reservar, ese es el primer pago (hoy)
     y el resto se divide en partes iguales. El último pago ajusta los centavos. */
  TE.planTravel = function (base, d, frecuencia, desde) {
    var o = d.opciones_pago || {};
    if (!d.salida || !base) return null;
    var limite = TE.sumarMeses(d.salida, -(+o.travel_meses_antes >= 0 && o.travel_meses_antes !== "" ? +o.travel_meses_antes : 1));
    var inicio = desde || TE.hoyISO();
    var fechas = [];
    for (var k = 0; k < 120; k++) {
      var f = frecuencia === "quincenal" ? TE.sumarDias(inicio, 15 * k) : TE.sumarMeses(inicio, k);
      if (f > limite) break;
      fechas.push(f);
    }
    if (fechas.length < 2) return null;
    var n = fechas.length, reserva = TE.montoReserva(d, base);
    var resto = reserva ? base - reserva : base, partes = reserva ? n - 1 : n;
    var monto = Math.floor(resto / partes * 100) / 100;
    var ultimo = centavos(resto - monto * (partes - 1));
    return {
      frecuencia: frecuencia, n: n, cuotas: partes, monto: monto, reserva: reserva, limite: limite,
      pagos: fechas.map(function (f, i) {
        return { fecha: f, monto: reserva && i === 0 ? reserva : i === n - 1 ? ultimo : monto, reserva: !!(reserva && i === 0) };
      })
    };
  };

  /* Precio en cada forma de pago. El precio base (lo que suman las líneas) es el de efectivo o transferencia. */
  TE.preciosPorForma = function (d, desde) {
    var base = TE.totales(d).total;
    var o = d.opciones_pago;
    if (!o) return { base: base, opciones: [{ tipo: "efectivo", total: base }] };
    var lista = [];
    var pr = TE.promoActiva(d);
    var antesCalc = TE.precioAntes(d, base);
    if (o.efectivo !== false) {
      if (pr) {
        var conPromo = centavos(base * (1 - +pr.descuento / 100)), antesP = antesCalc || base;
        lista.push({ tipo: "efectivo", total: conPromo, antes: centavos(antesP), descuento: Math.round((1 - conPromo / antesP) * 100), hasta: pr.hasta || "", etiqueta: pr.etiqueta || "" });
      } else if (antesCalc) {
        lista.push({ tipo: "efectivo", total: centavos(base), antes: centavos(antesCalc), descuento: Math.max(1, Math.round((1 - base / antesCalc) * 100)), hasta: "", etiqueta: "Precio especial" });
      } else lista.push({ tipo: "efectivo", total: centavos(base) });
    }
    if (o.travel) {
      var planes = [];
      if (o.travel_quincenal !== false) planes.push(TE.planTravel(base, d, "quincenal", desde));
      if (o.travel_mensual !== false) planes.push(TE.planTravel(base, d, "mensual", desde));
      planes = planes.filter(Boolean);
      if (planes.length) lista.push({ tipo: "travel", total: centavos(base), planes: planes, limite: planes[0].limite });
    }
    var plazos = [];
    if (o.tarjeta) plazos.push({ n: 1, recargo: +o.recargo_tarjeta || 0, total: centavos(base * (1 + (+o.recargo_tarjeta || 0) / 100)) });
    (o.cuotas ? (o.cuotas_lista || []) : [])
      .filter(function (c) { return +c.n > 1; })
      .forEach(function (c) {
        var total = centavos(base * (1 + (+c.recargo || 0) / 100));
        plazos.push({ n: +c.n, recargo: +c.recargo || 0, total: total });
      });
    plazos.forEach(function (c) { c.cuota = centavos(c.total / c.n); });
    plazos.sort(function (a, b) { return a.n - b.n; });
    if (plazos.length) lista.push({ tipo: "credito", plazos: plazos });
    if (!lista.length) lista.push({ tipo: "efectivo", total: centavos(base) });
    return { base: base, opciones: lista };
  };

  TE.nueva = function () {
    var q = {
      id: TE.uid(),
      slug: "",
      estado: "borrador",
      titulo: "",
      cliente: "",
      datos: {
        destino: "",
        salida: "",
        regreso: "",
        adultos: 2,
        ninos: 0,
        infantes: 0,
        portada: "",
        intro: "",
        vuelos: [],
        ocultar_aerolinea: false,
        hoteles: [],
        traslados: [],
        tours: [],
        itinerario: [],
        precios: { moneda: C.MONEDA || "USD", modo: "calculadora", lineas: [], por_persona: true, mostrar_desglose: false, nota: "" },
        interno: { costos: [], rubros: [], impuestos: [], precio_manual: "", factura: { estado: "por_emitir", nit: "CF", nombre: "", serie: "", numero: "", fecha: "" } },
        opciones_pago: TE.copiaAjustes(),
        incluye: "",
        no_incluye: "",
        pago: { anticipo: "", anticipo_monto: "", fecha_limite: "", formas: "", vigencia: "", condiciones: "" },
        nota: ""
      }
    };
    // Los rubros vienen con los ajustes, pero van en la parte interna de la cotización
    q.datos.interno.rubros = q.datos.opciones_pago.rubros || [];
    q.datos.interno.impuestos = q.datos.opciones_pago.impuestos || [];
    TE.limpiarAjustesInternos(q.datos.opciones_pago);
    return q;
  };

  /* Secciones que puedes mostrar u ocultar en cada cotización (desde el panel) */
  TE.SECCIONES = [
    ["resumen", "Resumen en la portada (boarding pass)"],
    ["vuelos", "Vuelos"],
    ["hospedaje", "Hospedaje"],
    ["traslados", "Traslados"],
    ["tours", "Tours"],
    ["itinerario", "Itinerario día a día"],
    ["incluye", "Qué incluye"],
    ["precio", "Precio y formas de pago"],
    ["pago", "Pago y vigencia"],
    ["nota", "Nota personal"]
  ];
  /* Atajos para empezar: después puedes prender o apagar cada sección */
  TE.PLANTILLAS = [
    ["completo", "Paquete completo", ["resumen", "vuelos", "hospedaje", "traslados", "tours", "itinerario", "incluye", "precio", "pago", "nota"]],
    ["boleto", "Solo boleto aéreo", ["resumen", "vuelos", "incluye", "precio", "pago", "nota"]],
    ["hospedaje", "Solo hospedaje", ["resumen", "hospedaje", "incluye", "precio", "pago", "nota"]],
    ["terrestre", "Hotel, traslados y tours", ["resumen", "hospedaje", "traslados", "tours", "itinerario", "incluye", "precio", "pago", "nota"]]
  ];
  TE.visible = function (d, clave) { return !(d && d.secciones && d.secciones[clave] === false); };
  /* Copia de los datos sin lo que está oculto: así nada oculto aparece en la página, en el PDF
     ni en los íconos del itinerario, y tampoco le llega al cliente */
  TE.datosVisibles = function (datos) {
    var d = JSON.parse(JSON.stringify(datos || {}));
    if (!TE.visible(d, "vuelos")) d.vuelos = [];
    if (!TE.visible(d, "hospedaje")) d.hoteles = [];
    if (!TE.visible(d, "traslados")) d.traslados = [];
    if (!TE.visible(d, "tours")) d.tours = [];
    if (!TE.visible(d, "itinerario")) d.itinerario = [];
    if (!TE.visible(d, "incluye")) { d.incluye = ""; d.no_incluye = ""; }
    if (!TE.visible(d, "precio")) { d.precios = Object.assign({}, d.precios, { lineas: [], venta: 0, antes: 0 }); delete d.opciones_pago; }
    if (!TE.visible(d, "pago")) d.pago = {};
    if (!TE.visible(d, "nota")) d.nota = "";
    return d;
  };

  /* Lo que ve el cliente: si la aerolínea está oculta, se quitan la aerolínea,
     el número de vuelo y el logo de cada tramo (no solo se esconden en pantalla) */
  TE.vistaCliente = function (q) {
    if (!q || !q.datos) return q;
    var copia = JSON.parse(JSON.stringify(q));
    TE.sincronizarPrecio(copia.datos);
    copia.datos = TE.datosVisibles(copia.datos);
    var d = copia.datos;
    // Costos, rubros y ganancia son solo tuyos: nunca le llegan al cliente
    delete d.interno;
    // Datos de reservas (localizadores, confirmaciones): solo van en el link de Mi viaje
    Object.keys(TE.CAMPOS_RESERVA).forEach(function (k) {
      (d[k] || []).forEach(function (x) { TE.CAMPOS_RESERVA[k].forEach(function (c) { delete x[c]; }); });
    });
    // Ciudad y país de cada aeropuerto (la página del cliente no carga la lista del mundo)
    if (TE.aeropuertosDe) d.aeropuertos = Object.assign({}, d.aeropuertos || {}, TE.aeropuertosDe(d));
    TE.limpiarAjustesInternos(d.opciones_pago);
    if (d.ocultar_aerolinea) {
      d.vuelos = (d.vuelos || []).map(function (v) {
        delete v.aerolinea; delete v.vuelo; delete v.logo;
        return v;
      });
    }
    // Sin desglose: el cliente recibe solo el total, no el precio de cada cosa
    if (TE.esCalculadora(d)) {
      var venta = +d.precios.venta || 0;
      d.precios.lineas = venta ? [{ concepto: "Total", cantidad: 1, unitario: venta }] : [];
      d.precios.mostrar_desglose = false;
    } else if (d.precios && !d.precios.mostrar_desglose) {
      var total = TE.totales(d).total;
      d.precios.lineas = total ? [{ concepto: "Total", cantidad: 1, unitario: total }] : [];
    }
    return copia;
  };

  /* ---------- Mi viaje: el link del cliente que ya compró ---------- */
  /* Datos de cada reserva que solo aparecen en Mi viaje (nunca en el link de la cotización) */
  TE.CAMPOS_RESERVA = {
    vuelos: ["localizador", "asientos"],
    hoteles: ["confirmacion", "direccion", "telefono"],
    traslados: ["contacto", "telefono"],
    tours: ["encuentro", "telefono"]
  };
  TE.ANTES_VIAJAR_BASE = [
    "Pasaporte vigente (revisa cuánto tiempo de vigencia pide tu destino)",
    "Visa o permisos de entrada, si tu destino los pide",
    "Formularios migratorios o declaración jurada que pida tu destino",
    "Llegar al aeropuerto 3 horas antes en vuelos internacionales",
    "Avisar a tu banco que vas a viajar para usar tus tarjetas",
    "Tener a mano los códigos de reserva de esta página"
  ].join("\n");
  /* Lo que ve el viajero en su link: reservas, itinerario, pagos (sin nada interno), documentos y contactos */
  /* Dónde se busca el clima: el aeropuerto del destino (el panel conoce sus coordenadas) */
  function climaDe(d, v) {
    if (v.mostrar_clima === false) return v.clima ? { nota: v.clima } : null;
    var g = v.lugar_clima;  // lo guarda el panel al guardar (ahí sí conoce las coordenadas)
    if (g && g.lat != null) return { nota: v.clima || "", lugar: g.lugar, lat: g.lat, lon: g.lon };
    if (!TE.infoIATA) return v.clima ? { nota: v.clima } : null;
    var cod = TE.iataDeDestino ? TE.iataDeDestino(d.destino) : "";
    if (!cod) {
      var ida = (d.vuelos || []).filter(function (x) { return x.destino && (!d.regreso || !x.fecha || x.fecha < d.regreso); });
      cod = ida.length ? String(ida[ida.length - 1].destino).toUpperCase() : "";
    }
    var a = cod && TE.infoIATA(cod);
    var c = { nota: v.clima || "" };
    if (a && a.lat != null) { c.lugar = a.ciudad; c.lat = a.lat; c.lon = a.lon; }
    return c.lugar || c.nota ? c : null;
  }
  TE.vistaViaje = function (q) {
    var orig = q, c = JSON.parse(JSON.stringify(q)), d = c.datos || {};
    var it = d.interno || {}, v = it.viaje || {}, m = (d.precios && d.precios.moneda) || C.MONEDA || "USD";
    var op = (d.aceptacion && d.aceptacion.opcion) || (d.opcion_elegida && d.opcion_elegida.clave);
    var opcion = null;
    if (op && TE.opcionesValidas(d).length > 1) { c = TE.conOpcion(c, op); d = c.datos; opcion = d.opcion_elegida; }
    var pagos = null;
    if (v.mostrar_pagos !== false && !TE.esGrupo(orig.datos || {})) {
      var e = TE.estadoCobro(orig);
      if (e.total > 0) pagos = {
        total: e.total, cobrado: e.cobrado, saldo: e.saldo, estado: e.estado, atrasado: e.atrasado,
        proximo: e.proximo ? { fecha: e.proximo.fecha, monto: e.proximo.monto, vencida: !!e.proximo.vencida } : null,
        plan: e.plan.map(function (p) { return { fecha: p.fecha, concepto: p.concepto, monto: p.monto, pagado: p.acumulado <= e.cobrado + 0.005 }; }),
        cobros: (it.cobros || []).filter(function (x) { return +x.monto > 0; }).map(function (x) { return { fecha: x.fecha || "", monto: +x.monto, moneda: x.moneda || m }; })
          .sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); })
      };
    }
    var url = function (u) { return /^https:\/\//i.test(String(u || "").trim()) ? String(u).trim() : ""; };
    var sinVacios = function (lista, campo) { return (lista || []).filter(function (x) { return x && x[campo]; }); };
    var datos = {
      numero: d.numero || "", destino: d.destino || "", salida: d.salida || "", regreso: d.regreso || "",
      adultos: d.adultos, ninos: d.ninos, infantes: d.infantes, portada: url(d.portada), moneda: m, opcion: opcion,
      vuelos: sinVacios(d.vuelos, "origen").map(function (x) { delete x.logo; return x; }),
      hoteles: sinVacios(d.hoteles, "nombre"), traslados: sinVacios(d.traslados, "trayecto"), tours: sinVacios(d.tours, "nombre"),
      itinerario: (d.itinerario || []).filter(function (x) { return x.titulo || x.detalle; }).length ? d.itinerario : [],
      incluye: d.incluye || "", no_incluye: d.no_incluye || "",
      aeropuertos: Object.assign({}, d.aeropuertos || {}, TE.aeropuertosDe ? TE.aeropuertosDe(d) : {}),
      documentos: (v.documentos || []).filter(function (x) { return url(x.url); }).map(function (x) { return { nombre: x.nombre || "Documento", url: url(x.url) }; }),
      asistencia: v.asistencia && (v.asistencia.empresa || v.asistencia.telefono) ? v.asistencia : null,
      antes: v.antes || "", mensaje: v.mensaje || "", pagos: pagos,
      contactos: (v.contactos || []).filter(function (x) { return x.nombre || x.telefono; }),
      tips: v.tips || "", dinero: v.dinero || "", ropa: v.ropa || "", maleta: v.maleta || "",
      sugerencias: (v.sugerencias || []).filter(function (x) { return x.titulo; }).map(function (x) { return { categoria: x.categoria || "imperdible", titulo: x.titulo, texto: x.texto || "", link: url(x.link) }; }),
      clima: climaDe(d, v)
    };
    return { titulo: c.titulo || "", cliente: c.cliente || "", datos: JSON.parse(JSON.stringify(datos)) };
  };

  TE.duplicar = function (q) {
    var copia = JSON.parse(JSON.stringify(q));
    copia.id = TE.uid();
    copia.estado = "borrador";
    copia.titulo = (q.titulo || "Cotización") + " (copia)";
    copia.slug = TE.slugify(q.titulo) + "-" + TE.sufijo();
    delete copia.created_at; delete copia.updated_at; delete copia._version;
    // Una copia es una cotización nueva: sin número, aceptación, pagos ni pendientes del viaje original
    var d = copia.datos || {};
    delete d.numero; delete d.aceptacion; delete d.opcion_elegida;
    if (d.interno) {
      ["plan", "cobros", "pagos_prov", "checklist"].forEach(function (k) { d.interno[k] = []; });
      delete d.interno.viaje;
      Object.keys(TE.CAMPOS_RESERVA).forEach(function (k) { (d[k] || []).forEach(function (x) { TE.CAMPOS_RESERVA[k].forEach(function (c) { delete x[c]; }); }); });
      delete d.interno.aceptada_el; delete d.interno.total_acordado; delete d.interno.seguimiento_id;
      d.interno.factura = { estado: "por_emitir", nit: "CF", nombre: "", serie: "", numero: "", fecha: "" };
      (d.interno.costos || []).forEach(function (l) { delete l.vence; l.factura = "pendiente"; l.factura_no = ""; });
      if (d.interno.participantes) d.interno.participantes = [];
      // Una copia de un paquete o salida en grupo no aparece en la web hasta que la revises
      if (d.interno.web) d.interno.web.activo = false;
    }
    return copia;
  };

  /* ---------- Paquetes y salidas en grupo para la web ----------
     Un paquete es una cotización con tipo "paquete": no es de ningún cliente, no cuenta en tus
     cotizaciones ni en tus números y lleva su propia numeración (P-001).
     Una salida en grupo es una cotización de grupo normal (sí es negocio) que además se publica. */
  TE.esPaquete = function (q) { return !!(q && q.tipo === "paquete"); };
  TE.webDe = function (q) {
    var it = q.datos.interno = q.datos.interno || {};
    it.web = Object.assign({ activo: false, tipo: TE.esPaquete(q) ? "paquete" : "grupo", desde: "", frase: "", orden: "", ocultar_el: "" }, it.web || {});
    return it.web;
  };
  TE.enWeb = function (q) { return TE.esPaquete(q) || !!(q && q.datos && q.datos.interno && q.datos.interno.web && TE.esGrupo(q.datos)); };
  TE.nuevoPaquete = function (tipo) {
    var q = TE.nueva();
    q.titulo = ""; q.cliente = "";
    if (tipo === "paquete") { q.tipo = "paquete"; q.datos.adultos = 2; }
    else {
      q.datos.interno.grupo = { activo: true, cupos: "", precio: "", reserva: "" };
      q.datos.interno.participantes = [];
    }
    TE.webDe(q).tipo = tipo === "paquete" ? "paquete" : "grupo";
    return q;
  };
  /* Cotización normal para un cliente a partir de un paquete */
  TE.paqueteParaCliente = function (q) {
    var c = TE.duplicar(q);
    delete c.tipo;
    if (c.datos.interno) delete c.datos.interno.web;
    c.titulo = q.titulo || "Cotización";
    return c;
  };
  /* Lo que se publica en la web: la vista del cliente (sin nada interno) más los datos de la tarjeta */
  TE.vistaPaquete = function (q) {
    var w = TE.webDe(JSON.parse(JSON.stringify(q)));
    var d = q.datos || {}, grupo = TE.esGrupo(d) && !TE.esPaquete(q);
    var hoy = TE.hoyISO(), m = (d.precios && d.precios.moneda) || C.MONEDA || "USD";
    var desde = +w.desde > 0 ? +w.desde : grupo ? TE.precioGrupo(d) : centavos(TE.totales(d).total / (TE.viajeros(d) || 1));
    var cupos = 0, libres = null;
    if (grupo) {
      cupos = +(d.interno.grupo.cupos) || 0;
      var inscritos = (d.interno.participantes || []).filter(function (p) { return p.estado !== "cancelado"; }).length;
      libres = cupos ? Math.max(0, cupos - inscritos) : null;
    }
    var vencido = (w.ocultar_el && w.ocultar_el < hoy) || (grupo && d.salida && d.salida < hoy);
    var vc = TE.vistaCliente(q);
    delete vc.cliente; delete vc.id; delete vc.datos.aceptacion; delete vc.datos.opcion_elegida;
    vc.estado = "web";
    var g = d.interno && d.interno.grupo;
    return Object.assign(vc, {
      slug: q.slug, tipo: grupo ? "grupo" : "paquete", numero: TE.numeroTxt(q),
      visible: !!(w.activo && q.slug && !vencido),
      desde: desde || 0, moneda: m, frase: String(w.frase || ""), orden: +w.orden || 0, ocultar_el: w.ocultar_el || "",
      destino: d.destino || "", salida: d.salida || "", regreso: d.regreso || "",
      noches: d.salida && d.regreso ? TE.noches(d.salida, d.regreso) : (d.itinerario || []).length ? Math.max(0, d.itinerario.length - 1) : 0,
      foto: d.portada || ((d.hoteles || []).map(function (h) { return (h.fotos || [])[0]; }).filter(Boolean)[0]) || ((d.tours || []).map(function (t) { return (t.fotos || [])[0]; }).filter(Boolean)[0]) || "",
      cupos: cupos, libres: libres,
      reserva: grupo && +(g.reserva) > 0 ? +g.reserva : 0,
      limite: d.pago && d.pago.fecha_limite || "",
      updated_at: q.updated_at || new Date().toISOString()
    });
  };

  TE.viajeros = function (d) {
    return (+d.adultos || 0) + (+d.ninos || 0) + (+d.infantes || 0);
  };

  TE.totales = function (d) {
    var lineas = (d.precios && d.precios.lineas) || [];
    var total = TE.esCalculadora(d)
      ? (d.interno ? TE.calculoPrecio(d).venta : +d.precios.venta || 0)
      : lineas.reduce(function (s, l) { return s + (+l.cantidad || 0) * (+l.unitario || 0); }, 0);
    var n = TE.viajeros(d);
    return { total: total, porPersona: n ? total / n : 0, viajeros: n };
  };

  TE.dinero = function (n, moneda) {
    var m = moneda || C.MONEDA || "USD";
    var simbolo = m === "GTQ" ? "Q" : m + " ";
    var num = (+n || 0).toLocaleString("es-GT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return simbolo + num;
  };

  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  TE.fecha = function (iso, conDia) {
    if (!iso) return "";
    var p = iso.split("-");
    var f = new Date(+p[0], +p[1] - 1, +p[2]);
    if (isNaN(f)) return iso;
    var txt = f.getDate() + " " + MESES[f.getMonth()];
    if (conDia) txt = DIAS[f.getDay()] + " " + txt;
    return txt;
  };
  TE.fechaLarga = function (iso) {
    if (!iso) return "";
    var p = iso.split("-");
    return TE.fecha(iso) + " " + p[0];
  };
  /* Etiquetas de cada día del itinerario.
     Salen solas cruzando la fecha del día con vuelos, traslados, hoteles y tours;
     en el panel se pueden sumar a mano (comidas, día libre, o un vuelo/tour que no está cargado). */
  TE.ETIQUETAS_EXTRA = [
    ["vuelo", "Vuelo"], ["traslado", "Traslado"], ["hotel", "Hospedaje"],
    ["tour", "Tour"], ["comidas", "Comidas incluidas"], ["libre", "Día libre"]
  ];
  TE.etiquetasDelDia = function (d, i) {
    var x = (d.itinerario || [])[i] || {};
    var dia = d.salida ? TE.sumarDias(d.salida, i) : "";
    var ciudad = function (c) { c = String(c || "").trim().toUpperCase(); return (TE.ciudadIATA && TE.ciudadIATA(c)) || c; };
    var antes = [], despues = [], hay = {};
    function poner(lista, tipo, texto) { lista.push({ tipo: tipo, texto: texto }); hay[tipo === "checkin" || tipo === "checkout" ? "hotel" : tipo] = true; }
    if (dia) {
      var hoteles = (d.hoteles || []).filter(function (h) { return h.nombre || h.entrada; });
      var sale = hoteles.some(function (h) { return h.salida === dia; });
      // Vuelos del día: uno por destino final del día
      var tramos = (d.vuelos || []).filter(function (v) { return v.fecha === dia && (v.origen || v.destino); });
      var vuelo = tramos.length ? { tipo: "vuelo", texto: "Vuelo a " + ciudad(tramos[tramos.length - 1].destino) } : null;
      var traslados = (d.traslados || []).filter(function (t) { return t.fecha === dia && t.trayecto; }).map(function (t) {
        return { tipo: "traslado", texto: "Traslado" + (t.modalidad ? " " + t.modalidad.toLowerCase() : "") + (t.hora ? ", " + t.hora : "") };
      });
      var hotel = [];
      hoteles.forEach(function (h) {
        if (h.salida === dia) hotel.push({ tipo: "checkout", texto: "Check-out" });
        if (h.entrada === dia) hotel.push({ tipo: "checkin", texto: "Check-in" + (h.nombre ? " en " + h.nombre : "") });
        else if (h.entrada && h.salida && h.entrada < dia && dia < h.salida) hotel.push({ tipo: "hotel", texto: h.nombre || "Hospedaje" });
      });
      // Orden lógico: el día que llegas, vuelo → traslado → check-in; el día que te vas, check-out → traslado → vuelo
      var orden = sale ? hotel.concat(traslados, vuelo ? [vuelo] : []) : (vuelo ? [vuelo] : []).concat(traslados, hotel);
      orden.forEach(function (e) { poner(antes, e.tipo, e.texto); });
      (d.tours || []).forEach(function (t) { if (t.fecha === dia && t.nombre) poner(despues, "tour", t.nombre); });
    }
    var extra = x.extra || {};
    TE.ETIQUETAS_EXTRA.forEach(function (p) {
      if (extra[p[0]] && !hay[p[0]]) poner(despues, p[0], p[1]);
    });
    return antes.concat(despues);
  };

  /* País de cada día del itinerario (para la bandera): donde terminas ese día.
     Los días con vuelo toman el país del último aeropuerto al que llegas; los demás siguen
     en el país del día anterior. En el panel se puede elegir a mano ("pais") o quitar ("ninguno"). */
  TE.paisDelDia = function (d, i, sinManual) {
    var it = d.itinerario || [];
    var manual = !sinManual && it[i] && it[i].pais;
    if (manual) return manual === "ninguno" ? "" : manual;
    if (!TE.paisIATA) return "";
    var pais = TE.paisIATA(TE.iataDeDestino ? TE.iataDeDestino(d.destino) : "");
    if (!d.salida) return pais;
    for (var k = 0; k <= i; k++) {
      var dia = TE.sumarDias(d.salida, k);
      var tramos = (d.vuelos || []).filter(function (v) { return v.fecha === dia && v.destino; });
      if (tramos.length) pais = TE.paisIATA(tramos[tramos.length - 1].destino) || pais;
      if (k < i && it[k] && it[k].pais && it[k].pais !== "ninguno") pais = it[k].pais;
    }
    return pais;
  };

  TE.sumarDias = function (iso, n) {
    if (!iso) return "";
    var p = iso.split("-");
    var f = new Date(+p[0], +p[1] - 1, +p[2] + n);
    return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0") + "-" + String(f.getDate()).padStart(2, "0");
  };
  TE.noches = function (a, b) {
    if (!a || !b) return 0;
    var pa = a.split("-"), pb = b.split("-");
    var d = (new Date(+pb[0], +pb[1] - 1, +pb[2]) - new Date(+pa[0], +pa[1] - 1, +pa[2])) / 864e5;
    return d > 0 ? Math.round(d) : 0;
  };
  TE.vencida = function (d) {
    var v = d.pago && d.pago.vigencia;
    if (!v) return false;
    var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    var p = v.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]) < hoy;
  };
  TE.lineasTexto = function (txt) {
    return (txt || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
  };

  /* Cotización de ejemplo para el modo demo. Todos los datos son ficticios. */
  /* =====================================================================
     Seguimiento (CRM), cobros, pagos a proveedores, pendientes y contabilidad.
     Todo vive en datos.interno o en registros del panel: el cliente nunca lo recibe.
     ===================================================================== */
  TE.ETAPAS = [["nuevo", "Nuevo"], ["cotizando", "Cotizando"], ["enviada", "Cotización enviada"], ["negociando", "Negociando"], ["ganado", "Ganado"], ["perdido", "Perdido"]];
  TE.ORIGENES = [["whatsapp", "WhatsApp"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["tiktok", "TikTok"], ["referido", "Referido"], ["web", "Página web"], ["cliente", "Ya era cliente"], ["otro", "Otro"]];
  TE.FORMAS_COBRO = [["transferencia", "Transferencia"], ["deposito", "Depósito"], ["efectivo", "Efectivo"], ["tarjeta", "Tarjeta"], ["link", "Link de pago"], ["otro", "Otro"]];
  TE.CATEGORIAS_GASTO = ["Publicidad y redes", "Teléfono e internet", "Software y suscripciones", "Comisiones bancarias", "Transporte", "Papelería y oficina", "Servicios profesionales", "Impuestos pagados", "Capacitación", "Otros gastos"];
  TE.CATEGORIAS_INGRESO = ["Comisiones de proveedores", "Fee de asesoría", "Otros ingresos"];

  function suma(arr, f) { return (arr || []).reduce(function (s, x) { return s + (+f(x) || 0); }, 0); }

  /* ---------- Monedas: cada pago guarda su moneda y el tipo de cambio (quetzales por 1 dólar) ---------- */
  TE.MONEDAS = [["USD", "Dólares (USD)"], ["GTQ", "Quetzales (Q)"]];
  /* Lo que vale un pago en la moneda de la cotización. null si falta el tipo de cambio. */
  TE.equivalente = function (pago, monedaQ) {
    var m = pago.moneda || monedaQ, monto = +pago.monto || 0;
    if (m === monedaQ) return monto;
    var tc = +pago.tipo_cambio || 0;
    if (!tc) return null;
    if (m === "GTQ" && monedaQ === "USD") return centavos(monto / tc);
    if (m === "USD" && monedaQ === "GTQ") return centavos(monto * tc);
    return monto;
  };

  /* Estado de pagos de una persona o de un viaje: total, cobrado, saldo y lo atrasado según el plan */
  TE.estadoPagos = function (total, planIn, cobros, monedaQ) {
    var hoy = TE.hoyISO(), sinTC = 0;
    var cobrado = centavos(suma(cobros, function (c) { var e = TE.equivalente(c, monedaQ); if (e === null) sinTC++; return e || 0; }));
    var acum = 0, esperadoHoy = 0;
    var plan = (planIn || []).filter(function (p) { return p.fecha && +p.monto > 0; })
      .slice().sort(function (a, b) { return a.fecha.localeCompare(b.fecha); })
      .map(function (p) { acum += +p.monto; if (p.fecha <= hoy) esperadoHoy = acum; return { fecha: p.fecha, concepto: p.concepto || "", monto: +p.monto, acumulado: centavos(acum) }; });
    var pendientes = plan.filter(function (p) { return p.acumulado > cobrado + 0.005; }).map(function (p) {
      return { fecha: p.fecha, concepto: p.concepto, monto: centavos(Math.min(p.monto, p.acumulado - cobrado)), vencida: p.fecha < hoy, hoy: p.fecha === hoy };
    });
    var atrasado = centavos(Math.max(0, esperadoHoy - cobrado));
    var saldo = centavos(Math.max(0, total - cobrado));
    return {
      total: centavos(total), moneda: monedaQ, cobrado: cobrado, saldo: saldo, plan: plan, sumaPlan: centavos(acum),
      planCuadra: !plan.length || Math.abs(acum - total) < 0.01, pendientes: pendientes, atrasado: atrasado, proximo: pendientes[0] || null, sinTC: sinTC,
      estado: total > 0 && saldo <= 0.005 ? "pagado" : atrasado > 0.005 ? "atrasado" : plan.length ? "al_dia" : "sin_plan"
    };
  };

  /* ---------- Viajes grupales: cada participante paga por su cuenta ---------- */
  TE.ESTADOS_PARTICIPANTE = [["apartado", "Apartado"], ["confirmado", "Confirmado"], ["cancelado", "Cancelado"]];
  TE.esGrupo = function (d) { return !!(d && d.interno && d.interno.grupo && d.interno.grupo.activo); };
  TE.precioGrupo = function (d) {
    var g = (d.interno && d.interno.grupo) || {};
    if (+g.precio > 0) return +g.precio;
    var n = TE.viajeros(d) || +g.cupos || 1;
    return centavos(TE.totales(d).total / n);
  };
  TE.estadoParticipante = function (d, p) {
    var m = (d.precios && d.precios.moneda) || C.MONEDA || "USD";
    var e = TE.estadoPagos(+p.precio > 0 ? +p.precio : TE.precioGrupo(d), p.plan, p.cobros, m);
    e.nombre = p.nombre || "Participante"; e.cancelado = p.estado === "cancelado";
    return e;
  };

  /* Cobros al cliente (o a todos los participantes si es grupo) */
  TE.estadoCobro = function (q) {
    var d = q.datos || {}, it = d.interno || {};
    var m = (d.precios && d.precios.moneda) || C.MONEDA || "USD";
    if (TE.esGrupo(d)) {
      var ps = (it.participantes || []).map(function (p, i) { var e = TE.estadoParticipante(d, p); e.i = i; e.p = p; return e; });
      var activos = ps.filter(function (e) { return !e.cancelado; });
      var total = suma(activos, function (e) { return e.total; }), cobrado = suma(ps, function (e) { return e.cobrado; });
      var atrasado = suma(activos, function (e) { return e.atrasado; });
      var pendientes = [];
      activos.forEach(function (e) { e.pendientes.forEach(function (x) { pendientes.push(Object.assign({ participante: e.i, nombre: e.nombre }, x)); }); });
      pendientes.sort(function (a, b) { return a.fecha.localeCompare(b.fecha); });
      var saldo = centavos(Math.max(0, total - suma(activos, function (e) { return e.cobrado; })));
      return {
        grupo: true, participantes: ps, inscritos: activos.length, cupos: +(it.grupo.cupos) || 0,
        total: centavos(total), moneda: m, cobrado: centavos(cobrado), saldo: saldo, plan: [], planCuadra: activos.every(function (e) { return e.planCuadra; }),
        pendientes: pendientes, atrasado: centavos(atrasado), proximo: pendientes[0] || null,
        atrasados: activos.filter(function (e) { return e.atrasado > 0.005; }).length,
        sinTC: suma(ps, function (e) { return e.sinTC; }),
        estado: total > 0 && saldo <= 0.005 ? "pagado" : atrasado > 0.005 ? "atrasado" : activos.some(function (e) { return e.plan.length; }) ? "al_dia" : "sin_plan"
      };
    }
    var totalU = +it.total_acordado > 0 ? +it.total_acordado : TE.totales(d).total;
    return TE.estadoPagos(totalU, it.plan, it.cobros, m);
  };
  TE.CUANDO_CHECKLIST = [["antes_salida", "días antes de la salida"], ["despues_salida", "días después de la salida"], ["antes_regreso", "días antes del regreso"], ["despues_regreso", "días después del regreso"]];
  TE.ESTADOS_COBRO = { pagado: "Pagado", atrasado: "Atrasado", al_dia: "Al día", sin_plan: "Sin plan de pagos" };

  /* Plan de cobro sugerido para un monto: reserva + saldo, Travel Cuotas o un solo pago */
  TE.generarPlanMonto = function (d, total, tipo, reservaFija) {
    var hoy = TE.hoyISO();
    if (!total) return [];
    if (tipo === "unico") return [{ fecha: hoy, concepto: "Pago total", monto: centavos(total) }];
    var dd = Object.assign({}, d, { pago: Object.assign({}, d.pago, reservaFija != null ? { anticipo_monto: reservaFija } : {}) });
    if (tipo === "reserva") {
      var r = TE.montoReserva(dd, total) || centavos(total * 0.3);
      var limite = (d.pago && d.pago.fecha_limite) || (d.salida ? TE.sumarDias(d.salida, -30) : TE.sumarDias(hoy, 30));
      return [{ fecha: hoy, concepto: "Reserva", monto: centavos(r) }, { fecha: limite < hoy ? hoy : limite, concepto: "Saldo", monto: centavos(total - r) }];
    }
    var p = TE.planTravel(total, dd, tipo === "quincenal" ? "quincenal" : "mensual", hoy);
    if (!p) return [];
    return p.pagos.map(function (x, i) { return { fecha: x.fecha, concepto: x.reserva ? "Reserva" : "Cuota " + (i + (p.reserva ? 0 : 1)) + " de " + (p.pagos.length - (p.reserva ? 1 : 0)), monto: x.monto }; });
  };
  TE.generarPlan = function (d, tipo) {
    var total = (d.interno && +d.interno.total_acordado > 0) ? +d.interno.total_acordado : TE.totales(d).total;
    return TE.generarPlanMonto(d, total, tipo);
  };

  /* Pagos a proveedores por cada costo de la calculadora */
  TE.estadoProveedores = function (q) {
    var d = q.datos || {}, it = d.interno || {}, hoy = TE.hoyISO(), m = (d.precios && d.precios.moneda) || "USD";
    var lineas = (it.costos || []).map(function (l, i) {
      var costo = (+l.cantidad || 0) * (+l.unitario || 0);
      var pagado = suma((it.pagos_prov || []).filter(function (p) { return String(p.costo) === String(i); }), function (p) { return TE.equivalente(p, m) || 0; });
      var saldo = centavos(Math.max(0, costo - pagado));
      return { i: i, proveedor: l.proveedor || "", concepto: l.concepto || "", costo: centavos(costo), pagado: centavos(pagado), saldo: saldo,
        vence: l.vence || "", vencida: !!(l.vence && l.vence < hoy && saldo > 0), factura: l.factura || "pendiente", factura_no: l.factura_no || "" };
    });
    return { lineas: lineas, costo: centavos(suma(lineas, function (l) { return l.costo; })), pagado: centavos(suma(lineas, function (l) { return l.pagado; })),
      saldo: centavos(suma(lineas, function (l) { return l.saldo; })), moneda: m };
  };

  /* Check-list del viaje. Cada pendiente guarda su regla (días antes/después) para moverse si cambian las fechas. */
  TE.fechaChecklist = function (d, c) {
    var cuando = c.cuando || "antes_salida";
    var ref = cuando.indexOf("regreso") >= 0 ? (d.regreso || d.salida) : d.salida;
    return ref ? TE.sumarDias(ref, (cuando.indexOf("antes") === 0 ? -1 : 1) * (+c.n || 0)) : "";
  };
  TE.generarChecklist = function (d, base) {
    return (base || []).filter(function (b) { return b.texto; }).map(function (b) {
      return { texto: b.texto, fecha: TE.fechaChecklist(d, b), hecho: false, n: +b.n || 0, cuando: b.cuando || "antes_salida" };
    });
  };
  /* Vuelve a calcular las fechas de los pendientes que tienen regla. Devuelve cuántos cambiaron. */
  TE.recalcularChecklist = function (d) {
    var n = 0;
    ((d.interno && d.interno.checklist) || []).forEach(function (c) {
      if (!c.cuando) return;
      var f = TE.fechaChecklist(d, c);
      if (f && f !== c.fecha) { c.fecha = f; n++; }
    });
    return n;
  };

  /* Libro de movimientos: cobros y pagos de cada cotización + movimientos que registras a mano.
     Cada movimiento va en la moneda en que realmente entró o salió el dinero. */
  TE.movimientos = function (cotizaciones, manuales) {
    var lista = [];
    (cotizaciones || []).forEach(function (q) {
      var d = q.datos || {}, it = d.interno || {}, m = (d.precios && d.precios.moneda) || "USD";
      var cobro = function (c, i, tercero, pi) {
        if (!+c.monto) return;
        lista.push({ fecha: c.fecha || "", tipo: "ingreso", categoria: "Cobro de viaje", descripcion: q.titulo || "Cotización", tercero: tercero || "",
          documento: c.referencia || "", metodo: c.forma || "", moneda: c.moneda || m, monto: +c.monto, tipo_cambio: c.tipo_cambio || "", origen: "cobro", qid: q.id, i: i, participante: pi });
      };
      if (TE.esGrupo(d)) (it.participantes || []).forEach(function (p, pi) { (p.cobros || []).forEach(function (c, i) { cobro(c, i, p.nombre, pi); }); });
      else (it.cobros || []).forEach(function (c, i) { cobro(c, i, q.cliente); });
      (it.pagos_prov || []).forEach(function (p, i) {
        if (!+p.monto) return;
        var l = (it.costos || [])[p.costo] || {};
        lista.push({ fecha: p.fecha || "", tipo: "gasto", categoria: "Pago a proveedor", descripcion: (l.concepto || "Costo") + " · " + (q.titulo || ""), tercero: l.proveedor || "",
          documento: p.referencia || l.factura_no || "", metodo: p.forma || "", moneda: p.moneda || m, monto: +p.monto, tipo_cambio: p.tipo_cambio || "", origen: "proveedor", qid: q.id, i: i });
      });
    });
    (manuales || []).forEach(function (x) {
      lista.push({ fecha: x.fecha || "", tipo: x.tipo || "gasto", categoria: x.categoria || "", descripcion: x.descripcion || "", tercero: x.tercero || "",
        documento: x.documento || "", metodo: x.metodo || "", moneda: x.moneda || "GTQ", monto: +x.monto || 0, origen: "manual", id: x.id });
    });
    return lista.sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
  };

  /* Ganancia estimada con lo que de verdad se cobra (total acordado o suma de participantes) */
  TE.gananciaReal = function (q) {
    if (!TE.esCalculadora(q.datos) || !q.datos.interno) return 0;
    var r = TE.calculoPrecio(q.datos);
    return centavos(r.ganancia + (TE.estadoCobro(q).total - r.venta));
  };

  /* Número correlativo de la cotización: TE-0007 */
  TE.numeroTxt = function (q) {
    var n = q && q.datos && +q.datos.numero;
    if (!n) return "";
    return TE.esPaquete(q) ? "P-" + String(n).padStart(3, "0") : "TE-" + String(n).padStart(4, "0");
  };
  TE.siguienteNumero = function (lista) { return (lista || []).reduce(function (mx, q) { return Math.max(mx, +(q.datos && q.datos.numero) || 0); }, 0) + 1; };

  /* ---------- Opciones dentro de una cotización (A, B, C) ----------
     datos.opciones_cliente = [{ clave: "A", nombre, precio }]; cada hotel puede tener opcion: "A" (vacío = todas). */
  TE.LETRAS = ["A", "B", "C"];
  TE.opcionesValidas = function (d) { return ((d && d.opciones_cliente) || []).filter(function (o) { return o.clave && +o.precio > 0; }); };
  /* Copia de la cotización como la ve el cliente con una opción elegida */
  TE.conOpcion = function (q, clave) {
    var ops = TE.opcionesValidas(q.datos);
    if (ops.length < 2) return q;
    var op = ops.filter(function (o) { return o.clave === clave; })[0] || ops[0];
    var c = JSON.parse(JSON.stringify(q)), d = c.datos;
    d.hoteles = (d.hoteles || []).filter(function (h) { return !h.opcion || h.opcion === op.clave; });
    d.precios = Object.assign({}, d.precios, { modo: "calculadora", venta: +op.precio, antes: 0, lineas: [{ concepto: "Total", cantidad: 1, unitario: +op.precio }], mostrar_desglose: false });
    delete d.interno;
    d.opcion_elegida = { clave: op.clave, nombre: op.nombre || "Opción " + op.clave };
    return c;
  };

  /* Teléfono a link de WhatsApp (8 dígitos = Guatemala) */
  TE.linkWA = function (tel, texto) {
    var n = String(tel || "").replace(/\D/g, "");
    if (n.length === 8) n = "502" + n;
    return "https://wa.me/" + n + (texto ? "?text=" + encodeURIComponent(texto) : "");
  };

  TE.ejemplo = function () {
    var q = TE.nueva();
    q.id = "ejemplo-demo";
    q.slug = "ejemplo-cancun";
    q.estado = "enviada";
    q.titulo = "Cancún en familia";
    q.cliente = "Familia Ejemplo";
    var d = q.datos;
    d.destino = "Cancún, México";
    d.salida = "2027-03-22";
    d.regreso = "2027-03-27";
    d.adultos = 2; d.ninos = 2;
    d.intro = "Cinco noches todo incluido en la Riviera Maya, con vuelos desde Guatemala. Es un ejemplo: los datos, vuelos y precios son ficticios.";
    d.portada = "/compartido/img/ejemplo/portada-cancun.jpg";
    d.vuelos = [
      { tramo: "Ida", fecha: "2027-03-22", aerolinea: "Copa Airlines", vuelo: "CM 123", origen: "GUA", sale: "06:15", destino: "PTY", llega: "09:10", escalas: "", equipaje: "Artículo personal, maleta de mano y maleta de 23 kg", logo: "/compartido/img/aerolineas/CM.png" },
      { tramo: "Conexión", fecha: "2027-03-22", aerolinea: "Copa Airlines", vuelo: "CM 456", origen: "PTY", sale: "10:35", destino: "CUN", llega: "13:20", escalas: "", equipaje: "", logo: "/compartido/img/aerolineas/CM.png" },
      { tramo: "Regreso", fecha: "2027-03-27", aerolinea: "Avianca", vuelo: "AV 789", origen: "CUN", sale: "13:05", destino: "SAL", llega: "14:05", escalas: "", equipaje: "Artículo personal, maleta de mano y maleta de 23 kg", logo: "/compartido/img/aerolineas/AV.png" },
      { tramo: "Conexión", fecha: "2027-03-27", aerolinea: "Avianca", vuelo: "AV 321", origen: "SAL", sale: "15:40", destino: "GUA", llega: "16:25", escalas: "", equipaje: "", logo: "/compartido/img/aerolineas/AV.png" }
    ];
    d.hoteles = [
      { nombre: "Hotel Xcaret México", ciudad: "Playa del Carmen, Riviera Maya", entrada: "2027-03-22", salida: "2027-03-27",
        habitacion: "1 habitación", tipo_habitacion: "Suite con terraza y hamaca", regimen: "Todo incluido", enlace: "",
        fotos: ["/compartido/img/ejemplo/hotel-1.jpg", "/compartido/img/ejemplo/hotel-2.jpg", "/compartido/img/ejemplo/hotel-3.jpg"] }
    ];
    d.traslados = [
      { trayecto: "Aeropuerto de Cancún a tu hotel", fecha: "2027-03-22", hora: "13:45", modalidad: "Privado", detalle: "Te esperan a la salida del aeropuerto con un letrero con tu nombre." },
      { trayecto: "Tu hotel al aeropuerto de Cancún", fecha: "2027-03-27", hora: "09:30", modalidad: "Privado", detalle: "" }
    ];
    d.tours = [
      { nombre: "Isla Mujeres en catamarán", fecha: "2027-03-23", duracion: "8 horas", detalle: "Snorkel en el arrecife, barra libre y almuerzo en la isla.", fotos: [] },
      { nombre: "Parque Xcaret", fecha: "2027-03-25", duracion: "Día completo", detalle: "Entrada al parque con transporte desde el hotel: ríos subterráneos, playa y espectáculo nocturno.", fotos: ["/compartido/img/ejemplo/tour-parque.jpg"] }
    ];
    d.itinerario = [
      { titulo: "Llegada a Cancún", detalle: "Traslado del aeropuerto al hotel. Check-in y tarde libre." },
      { titulo: "Isla Mujeres", detalle: "Tour en catamarán con snorkel y almuerzo incluido.", extra: { comidas: true } },
      { titulo: "Día libre", detalle: "Disfruten las instalaciones del hotel.", extra: { libre: true } },
      { titulo: "Xcaret", detalle: "Entrada al parque con transporte desde el hotel." },
      { titulo: "Día libre", detalle: "Últimas compras y playa.", extra: { libre: true } },
      { titulo: "Regreso a casa", detalle: "Traslado al aeropuerto. Nosotros hacemos tu check-in en línea." }
    ];
    d.precios.moneda = "USD";
    d.opciones_pago.promo = { activa: true, descuento: 10, hasta: TE.sumarDias(TE.hoyISO(), 6), etiqueta: "" };
    // Precio armado con la calculadora interna (costos y rubros ficticios de ejemplo)
    d.precios.modo = "calculadora";
    d.interno = {
      costos: [
        { proveedor: "Copa Airlines y Avianca", concepto: "Boletos aéreos ida y regreso", cantidad: 4, unitario: 300, factura: "recibida", factura_no: "A-1001" },
        { proveedor: "Hotel Xcaret México", concepto: "Hotel todo incluido, 5 noches", cantidad: 1, unitario: 1600, factura: "sin", factura_no: "" },
        { proveedor: "Operador local", concepto: "Tours y traslados", cantidad: 4, unitario: 100, factura: "pendiente", factura_no: "" }
      ],
      impuestos: [{ nombre: "IVA pequeño contribuyente", calculo: "venta", valor: 5 }],
      factura: { estado: "por_emitir", nit: "CF", nombre: "", serie: "", numero: "", fecha: "" },
      rubros: [
        { nombre: "Fee Travel Expert", tipo: "ganancia", calculo: "viajero", valor: 30 },
        { nombre: "Mi margen", tipo: "ganancia", calculo: "costo", valor: 8 },
        { nombre: "Comisión de banco", tipo: "gasto", calculo: "venta", valor: 3 },
        { nombre: "Marketing", tipo: "gasto", calculo: "venta", valor: 2 },
        { nombre: "Regalo adicional", tipo: "gasto", calculo: "fijo", valor: 25 },
        { nombre: "Descuento", tipo: "descuento", calculo: "venta", valor: 0 }
      ],
      precio_manual: 3800
    };
    TE.sincronizarPrecio(d);
    d.incluye = "Boletos aéreos ida y regreso\nHotel todo incluido\nTraslados aeropuerto-hotel-aeropuerto\nTour a Isla Mujeres y entrada a Xcaret\nCheck-in de ida y regreso\nAsesoría antes y durante el viaje";
    d.no_incluye = "Seguro de viaje\nPropinas\nGastos personales";
    d.pago = { anticipo: "", anticipo_monto: 1000, fecha_limite: "2027-02-20", formas: "Transferencia o depósito bancario.\nTe enviamos los datos de la cuenta por WhatsApp al confirmar.", vigencia: "2027-01-31", condiciones: TE.TERMINOS_BASE };
    d.nota = "¡Este viaje les va a encantar! Cualquier duda, escríbanme.";
    q.created_at = q.updated_at = new Date().toISOString();
    d.interno.cliente_id = "cli-ejemplo-1";
    d.numero = 1;
    // Dos opciones para que el cliente elija (la B es un hotel ficticio de ejemplo)
    d.hoteles[0].opcion = "A";
    d.hoteles.push({ nombre: "Hotel Playa Ejemplo", ciudad: "Cancún, zona hotelera", entrada: d.hoteles[0].entrada, salida: d.hoteles[0].salida,
      habitacion: "1 habitación", tipo_habitacion: "Habitación estándar", regimen: "Todo incluido", enlace: "", fotos: [], opcion: "B" });
    d.opciones_cliente = [
      { clave: "A", nombre: "Hotel Xcaret México", precio: 3800 },
      { clave: "B", nombre: "Hotel Playa Ejemplo", precio: 3200 }
    ];
    return q;
  };

  /* Segunda cotización de ejemplo, ya confirmada, para ver cobros, proveedores y pendientes */
  TE.ejemploConfirmada = function () {
    var q = TE.ejemplo(), d = q.datos, hoy = TE.hoyISO();
    q.id = "ejemplo-confirmada"; q.slug = "ejemplo-cancun-pareja"; q.estado = "aceptada";
    d.numero = 2; d.opciones_cliente = []; d.hoteles = d.hoteles.filter(function (h) { return h.opcion !== "B"; }); delete d.hoteles[0].opcion;
    d.interno.aceptada_el = TE.sumarDias(hoy, -20);
    q.titulo = "Cancún en pareja"; q.cliente = "Pareja Ejemplo";
    d.adultos = 2; d.ninos = 0;
    var dif = Math.round((new Date(TE.sumarDias(hoy, 40)) - new Date(d.salida)) / 864e5);
    var mover = function (iso) { return iso ? TE.sumarDias(iso, dif) : iso; };
    d.salida = mover(d.salida); d.regreso = mover(d.regreso);
    d.vuelos.forEach(function (v) { v.fecha = mover(v.fecha); });
    d.hoteles.forEach(function (h) { h.entrada = mover(h.entrada); h.salida = mover(h.salida); });
    (d.traslados || []).forEach(function (t) { if (t.fecha) t.fecha = mover(t.fecha); });
    (d.tours || []).forEach(function (t) { if (t.fecha) t.fecha = mover(t.fecha); });
    d.opciones_pago.promo = { activa: false, descuento: 0, hasta: "", etiqueta: "" };
    d.pago.vigencia = TE.sumarDias(hoy, -15); d.pago.fecha_limite = TE.sumarDias(d.salida, -30);
    d.interno.costos[0].cantidad = 2; d.interno.costos[2].cantidad = 2;
    d.interno.costos[0].vence = TE.sumarDias(hoy, -18);
    d.interno.costos[1].vence = TE.sumarDias(hoy, 5);
    d.interno.costos[2].vence = TE.sumarDias(d.salida, -7);
    d.interno.precio_manual = 2900;
    TE.sincronizarPrecio(d);
    d.interno.cliente_id = "cli-ejemplo-2";
    d.interno.plan = [
      { fecha: TE.sumarDias(hoy, -20), concepto: "Reserva", monto: 1000 },
      { fecha: TE.sumarDias(hoy, -3), concepto: "Cuota 1 de 2", monto: 950 },
      { fecha: TE.sumarDias(hoy, 12), concepto: "Cuota 2 de 2", monto: 950 }
    ];
    d.interno.cobros = [{ fecha: TE.sumarDias(hoy, -20), monto: 1000, forma: "transferencia", referencia: "Boleta 000123", nota: "" }];
    d.interno.pagos_prov = [{ fecha: TE.sumarDias(hoy, -18), costo: 0, monto: 600, forma: "tarjeta", referencia: "" }];
    d.interno.checklist = TE.generarChecklist(d, TE.AJUSTES_PAGO_BASE.checklist);
    d.interno.factura = { estado: "emitida", nit: "CF", nombre: "Pareja Ejemplo", serie: "A1B2C3D4", numero: "1234567890", fecha: TE.sumarDias(hoy, -20) };
    return q;
  };

  /* Tercera cotización de ejemplo: viaje de grupo con participantes que pagan por su cuenta */
  /* Paquete de ejemplo para la web (modo demo): sin fechas fijas, con precio "desde" */
  TE.ejemploPaquete = function () {
    var q = TE.ejemplo(), d = q.datos;
    q.id = "ejemplo-paquete"; q.tipo = "paquete"; q.slug = "ejemplo-paquete-cancun"; q.estado = "borrador";
    q.titulo = "Cancún todo incluido"; q.cliente = "";
    d.numero = 1; d.salida = ""; d.regreso = ""; d.adultos = 2; d.ninos = 0;
    d.intro = "Cinco noches todo incluido en la Riviera Maya, con vuelos desde Guatemala y dos tours. Es un ejemplo: los datos y precios son ficticios.";
    ["vuelos", "traslados", "tours"].forEach(function (k) { (d[k] || []).forEach(function (x) { x.fecha = ""; }); });
    if (d.opciones_pago) d.opciones_pago.promo = { activa: false, descuento: 0, hasta: "", etiqueta: "" };
    d.pago.vigencia = "";
    TE.webDe(q);
    Object.assign(d.interno.web, { activo: true, tipo: "paquete", desde: 899, frase: "Hotel todo incluido, vuelos y dos tours", orden: 1 });
    return q;
  };
  TE.publicarGrupoEjemplo = function (g) {
    TE.webDe(g);
    Object.assign(g.datos.interno.web, { activo: true, tipo: "grupo", frase: "Salida desde Guatemala con tour leader", orden: 2 });
    return g;
  };
  TE.ejemploGrupo = function () {
    var q = TE.ejemploConfirmada(), d = q.datos, hoy = TE.hoyISO();
    q.id = "ejemplo-grupo"; q.slug = "ejemplo-grupo-cancun"; q.estado = "aceptada";
    d.numero = 3; d.interno.aceptada_el = TE.sumarDias(hoy, -25);
    q.titulo = "Viaje de grupo a Cancún"; q.cliente = "Grupo Ejemplo";
    d.adultos = 12; d.ninos = 0;
    d.interno.cliente_id = "cli-ejemplo-3";
    d.adultos = 6;
    d.interno.costos[0].cantidad = 6; d.interno.costos[1].cantidad = 3; d.interno.costos[1].unitario = 700; d.interno.costos[2].cantidad = 6;
    d.interno.costos.forEach(function (l) { l.vence = TE.sumarDias(hoy, 20); });
    d.interno.precio_manual = 6600;
    TE.sincronizarPrecio(d);
    d.interno.plan = []; d.interno.cobros = []; d.interno.pagos_prov = [];
    d.interno.factura = { estado: "no_lleva", nit: "", nombre: "", serie: "", numero: "", fecha: "" };
    d.interno.grupo = { activo: true, cupos: 15, precio: 1100, reserva: 300 };
    var plan = function (dias1) { return [
      { fecha: TE.sumarDias(hoy, dias1), concepto: "Reserva", monto: 300 },
      { fecha: TE.sumarDias(hoy, dias1 + 15), concepto: "Cuota 1 de 2", monto: 400 },
      { fecha: TE.sumarDias(hoy, dias1 + 30), concepto: "Cuota 2 de 2", monto: 400 }
    ]; };
    var p = function (n, estado, dias1, pagos, docs) {
      return { nombre: "Participante Ejemplo " + n, telefono: "5555020" + n, precio: "", estado: estado, habitacion: "Doble", docs: !!docs, notas: "",
        plan: plan(dias1), cobros: pagos.map(function (x) { return { fecha: TE.sumarDias(hoy, x[0]), monto: x[1], moneda: x[2] || "USD", tipo_cambio: x[3] || "", forma: "transferencia", referencia: "" }; }),
        factura: { estado: "por_emitir", nit: "CF", nombre: "", serie: "", numero: "", fecha: "" } };
    };
    d.interno.participantes = [
      p(1, "confirmado", -20, [[-20, 300], [-5, 400]], true),
      p(2, "confirmado", -20, [[-20, 300]], true),
      p(3, "confirmado", -18, [[-18, 2310, "GTQ", 7.7]], false),
      p(4, "apartado", -2, [], false),
      p(5, "confirmado", -10, [[-10, 1100]], true),
      p(6, "cancelado", -25, [[-25, 300]], false)
    ];
    d.interno.participantes[5].precio = 300;
    d.interno.checklist = TE.generarChecklist(d, TE.AJUSTES_PAGO_BASE.checklist);
    return q;
  };

  /* Registros de ejemplo del panel (modo demo) */
  TE.ejemploCRM = function () {
    var hoy = TE.hoyISO(), ahora = new Date().toISOString();
    var c = function (id, nombre, tel, origen, notas) { return { id: id, nombre: nombre, telefono: tel, email: "", origen: origen, cumple: "", notas: notas, created_at: ahora, updated_at: ahora }; };
    var t = function (id, cli, titulo, destino, etapa, extra) {
      return Object.assign({ id: id, cliente_id: cli, titulo: titulo, destino: destino, cuando: "", viajeros: "", presupuesto: "", moneda: "USD", origen: "whatsapp", etapa: etapa,
        proximo: "", accion: "", cotizacion_id: "", motivo: "", notas: [], created_at: ahora, updated_at: ahora }, extra);
    };
    return {
      clientes: [
        c("cli-ejemplo-1", "Familia Ejemplo", "55550101", "instagram", "Viajan con niños; prefieren todo incluido."),
        c("cli-ejemplo-2", "Pareja Ejemplo", "55550102", "referido", "Luna de miel."),
        c("cli-ejemplo-3", "Grupo Ejemplo", "55550103", "facebook", ""),
        c("cli-ejemplo-4", "Ana Ejemplo", "55550104", "instagram", ""),
        c("cli-ejemplo-5", "Carlos Ejemplo", "55550105", "whatsapp", "")
      ],
      seguimientos: [
        t("seg-1", "cli-ejemplo-4", "Madrid y París en mayo", "Madrid y París", "nuevo", { origen: "instagram", cuando: "Mayo", viajeros: 2, presupuesto: 4000, proximo: hoy, accion: "Preguntarle fechas y presupuesto", notas: [{ fecha: hoy, texto: "Escribió por Instagram preguntando por Europa." }] }),
        t("seg-2", "cli-ejemplo-3", "Grupo a Perú", "Cusco y Machu Picchu", "cotizando", { origen: "facebook", cuando: "Julio", viajeros: 12, presupuesto: 18000, proximo: TE.sumarDias(hoy, 2), accion: "Mandar cotización del grupo" }),
        t("seg-3", "cli-ejemplo-1", "Cancún en familia", "Cancún, México", "enviada", { origen: "instagram", cuando: "Marzo", viajeros: 4, presupuesto: 3800, cotizacion_id: "ejemplo-demo", proximo: TE.sumarDias(hoy, -1), accion: "Preguntar si tienen dudas de la cotización" }),
        t("seg-4", "cli-ejemplo-2", "Cancún en pareja", "Cancún, México", "ganado", { origen: "referido", viajeros: 2, presupuesto: 2600, cotizacion_id: "ejemplo-confirmada" }),
        t("seg-5", "cli-ejemplo-5", "Miami de compras", "Miami", "perdido", { viajeros: 1, presupuesto: 900, motivo: "Compró el boleto por su cuenta" })
      ],
      movimientos: [
        { id: "mov-1", fecha: TE.sumarDias(hoy, -10), tipo: "gasto", categoria: "Publicidad y redes", descripcion: "Anuncio en Instagram", tercero: "Meta", documento: "", metodo: "tarjeta", moneda: "GTQ", monto: 350, created_at: ahora, updated_at: ahora },
        { id: "mov-2", fecha: TE.sumarDias(hoy, -5), tipo: "gasto", categoria: "Teléfono e internet", descripcion: "Plan de teléfono", tercero: "", documento: "", metodo: "transferencia", moneda: "GTQ", monto: 250, created_at: ahora, updated_at: ahora },
        { id: "mov-3", fecha: TE.sumarDias(hoy, -2), tipo: "ingreso", categoria: "Fee de asesoría", descripcion: "Asesoría de visa", tercero: "Ana Ejemplo", documento: "", metodo: "transferencia", moneda: "GTQ", monto: 200, created_at: ahora, updated_at: ahora }
      ]
    };
  };
})();
