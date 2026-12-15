/* Aeropuertos frecuentes: código IATA → ciudad.
   Lo usa la cotización para poner la ciudad debajo del código (GUA → Ciudad de Guatemala)
   y para adivinar el código cuando la cotización no lleva vuelos (Punta Cana → PUJ).
   Si un destino no está aquí, el código igual se muestra; solo falta la ciudad debajo.
   Para agregar uno: "XXX": "Ciudad", */
(function () {
  "use strict";
  var TE = (window.TE = window.TE || {});

  var AEROPUERTOS = {
    // Guatemala
    GUA: "Guatemala", FRS: "Flores",
    // México
    CUN: "Cancún", TQO: "Tulum", CZM: "Cozumel", MID: "Mérida", MEX: "Ciudad de México", NLU: "Ciudad de México",
    GDL: "Guadalajara", MTY: "Monterrey", PVR: "Puerto Vallarta", SJD: "Los Cabos", OAX: "Oaxaca", HUX: "Huatulco",
    TAP: "Tapachula", VSA: "Villahermosa", CUU: "Chihuahua",
    // Caribe
    PUJ: "Punta Cana", SDQ: "Santo Domingo", LRM: "La Romana", POP: "Puerto Plata", HAV: "La Habana", VRA: "Varadero",
    MBJ: "Montego Bay", KIN: "Kingston", SJU: "San Juan", AUA: "Aruba", CUR: "Curazao", SXM: "San Martín", NAS: "Nassau",
    // Centroamérica
    SAL: "San Salvador", SAP: "San Pedro Sula", TGU: "Tegucigalpa", XPL: "Comayagua", RTB: "Roatán", BZE: "Belice",
    MGA: "Managua", SJO: "San José", LIR: "Liberia", PTY: "Panamá",
    // Sudamérica
    BOG: "Bogotá", MDE: "Medellín", CTG: "Cartagena", ADZ: "San Andrés", CLO: "Cali", LIM: "Lima", CUZ: "Cusco",
    UIO: "Quito", GYE: "Guayaquil", GPS: "Galápagos", SCL: "Santiago de Chile", EZE: "Buenos Aires", AEP: "Buenos Aires",
    GRU: "São Paulo", GIG: "Río de Janeiro", MVD: "Montevideo", CCS: "Caracas",
    // Estados Unidos y Canadá
    MIA: "Miami", FLL: "Fort Lauderdale", MCO: "Orlando", JFK: "Nueva York", EWR: "Newark", LGA: "Nueva York",
    LAX: "Los Ángeles", SFO: "San Francisco", LAS: "Las Vegas", IAH: "Houston", DFW: "Dallas", ATL: "Atlanta",
    ORD: "Chicago", IAD: "Washington", DCA: "Washington", BOS: "Boston", SEA: "Seattle", SAN: "San Diego",
    PHX: "Phoenix", DEN: "Denver", YYZ: "Toronto", YUL: "Montreal", YVR: "Vancouver",
    // Europa
    MAD: "Madrid", BCN: "Barcelona", CDG: "París", ORY: "París", LHR: "Londres", LGW: "Londres", FCO: "Roma",
    MXP: "Milán", VCE: "Venecia", AMS: "Ámsterdam", FRA: "Fráncfort", MUC: "Múnich", BER: "Berlín", LIS: "Lisboa",
    OPO: "Oporto", ATH: "Atenas", IST: "Estambul", ZRH: "Zúrich", VIE: "Viena", PRG: "Praga", BRU: "Bruselas", DUB: "Dublín",
    // Asia y Medio Oriente
    DXB: "Dubái", NRT: "Tokio", HND: "Tokio", ICN: "Seúl", BKK: "Bangkok", SIN: "Singapur", CAI: "El Cairo", TLV: "Tel Aviv"
  };

  // Destinos que se escriben distinto o que llegan a otro aeropuerto
  var ALIAS = {
    "riviera maya": "CUN", "playa del carmen": "CUN", "isla mujeres": "CUN", "holbox": "CUN",
    "bavaro": "PUJ", "cap cana": "PUJ", "los cabos": "SJD", "cabo san lucas": "SJD",
    "new york": "JFK", "nueva york": "JFK", "london": "LHR", "paris": "CDG", "rome": "FCO",
    "guatemala": "GUA", "ciudad de guatemala": "GUA", "peten": "FRS", "tikal": "FRS",
    "panama": "PTY", "ciudad de panama": "PTY", "costa rica": "SJO", "machu picchu": "CUZ",
    "republica dominicana": "PUJ", "aruba": "AUA", "curacao": "CUR", "cuba": "HAV",
    "disney": "MCO", "japon": "NRT", "corea": "ICN", "tailandia": "BKK"
  };

  function normal(t) {
    return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }

  /* País de cada aeropuerto (código de 2 letras) */
  var PAIS_DE = {};
  [["gt", "GUA FRS"], ["mx", "CUN TQO CZM MID MEX NLU GDL MTY PVR SJD OAX HUX TAP VSA CUU"], ["do", "PUJ SDQ LRM POP"], ["cu", "HAV VRA"],
   ["jm", "MBJ KIN"], ["pr", "SJU"], ["aw", "AUA"], ["cw", "CUR"], ["sx", "SXM"], ["bs", "NAS"], ["sv", "SAL"], ["hn", "SAP TGU XPL RTB"],
   ["bz", "BZE"], ["ni", "MGA"], ["cr", "SJO LIR"], ["pa", "PTY"], ["co", "BOG MDE CTG ADZ CLO"], ["pe", "LIM CUZ"], ["ec", "UIO GYE GPS"],
   ["cl", "SCL"], ["ar", "EZE AEP"], ["br", "GRU GIG"], ["uy", "MVD"], ["ve", "CCS"],
   ["us", "MIA FLL MCO JFK EWR LGA LAX SFO LAS IAH DFW ATL ORD IAD DCA BOS SEA SAN PHX DEN"], ["ca", "YYZ YUL YVR"],
   ["es", "MAD BCN"], ["fr", "CDG ORY"], ["gb", "LHR LGW"], ["it", "FCO MXP VCE"], ["nl", "AMS"], ["de", "FRA MUC BER"], ["pt", "LIS OPO"],
   ["gr", "ATH"], ["tr", "IST"], ["ch", "ZRH"], ["at", "VIE"], ["cz", "PRG"], ["be", "BRU"], ["ie", "DUB"], ["ae", "DXB"], ["jp", "NRT HND"],
   ["kr", "ICN"], ["th", "BKK"], ["sg", "SIN"], ["eg", "CAI"], ["il", "TLV"]
  ].forEach(function (p) { p[1].split(" ").forEach(function (c) { PAIS_DE[c] = p[0]; }); });

  /* Países con bandera (en el orden de la imagen compartido/img/banderas.png: 8 por fila) */
  TE.PAISES = [
    ["gt", "Guatemala"], ["mx", "México"], ["do", "República Dominicana"], ["cu", "Cuba"], ["jm", "Jamaica"], ["pr", "Puerto Rico"], ["aw", "Aruba"], ["cw", "Curazao"],
    ["sx", "San Martín"], ["bs", "Bahamas"], ["sv", "El Salvador"], ["hn", "Honduras"], ["bz", "Belice"], ["ni", "Nicaragua"], ["cr", "Costa Rica"], ["pa", "Panamá"],
    ["co", "Colombia"], ["pe", "Perú"], ["ec", "Ecuador"], ["cl", "Chile"], ["ar", "Argentina"], ["br", "Brasil"], ["uy", "Uruguay"], ["ve", "Venezuela"],
    ["us", "Estados Unidos"], ["ca", "Canadá"], ["es", "España"], ["fr", "Francia"], ["gb", "Reino Unido"], ["it", "Italia"], ["nl", "Países Bajos"], ["de", "Alemania"],
    ["pt", "Portugal"], ["gr", "Grecia"], ["tr", "Turquía"], ["ch", "Suiza"], ["at", "Austria"], ["cz", "Chequia"], ["be", "Bélgica"], ["ie", "Irlanda"],
    ["ae", "Emiratos Árabes Unidos"], ["jp", "Japón"], ["kr", "Corea del Sur"], ["th", "Tailandia"], ["sg", "Singapur"], ["eg", "Egipto"], ["il", "Israel"]
  ];
  TE.paisIATA = function (codigo) { return PAIS_DE[String(codigo || "").trim().toUpperCase()] || ""; };
  TE.nombrePais = function (iso) { var p = TE.PAISES.filter(function (x) { return x[0] === iso; })[0]; return p ? p[1] : ""; };
  /* Posición de la bandera dentro de la imagen, para usarla como fondo (porcentajes) */
  TE.posBandera = function (iso) {
    var i = -1; TE.PAISES.forEach(function (x, k) { if (x[0] === iso) i = k; });
    if (i < 0) return null;
    return { x: (i % 8) / 7 * 100, y: Math.floor(i / 8) / 5 * 100, i: i };
  };

  TE.aeropuertos = AEROPUERTOS;

  /* Ciudad de un código IATA ("puj" → "Punta Cana"), o "" si no está en la lista */
  TE.ciudadIATA = function (codigo) {
    return AEROPUERTOS[String(codigo || "").trim().toUpperCase()] || "";
  };

  /* Código IATA de un destino escrito ("Punta Cana, República Dominicana" → "PUJ"), o "" */
  TE.iataDeDestino = function (destino) {
    var partes = String(destino || "").split(/[,/(]/).map(normal).filter(Boolean);
    for (var i = 0; i < partes.length; i++) {
      var p = partes[i];
      if (ALIAS[p]) return ALIAS[p];
      for (var cod in AEROPUERTOS) {
        if (normal(AEROPUERTOS[cod]) === p) return cod;
      }
    }
    return "";
  };
})();
