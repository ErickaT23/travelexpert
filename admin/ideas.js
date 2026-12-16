/* =========================================================
   Ideas para llenar cada día del itinerario, por destino.
   Son puntos de partida: revisa horarios, precios y disponibilidad
   con tu proveedor antes de ofrecerlos. Para agregar un destino:
   { claves: ["ciudad", "otro nombre"], ideas: [["Título", "Detalle"], …] }
   ========================================================= */
(function () {
  var TE = (window.TE = window.TE || {});

  TE.IDEAS_DESTINO = [
    { claves: ["cancun", "riviera maya", "playa del carmen", "tulum", "isla mujeres", "cozumel", "quintana roo"], fotos: [
      ["Letras de Playa Delfines", "El letrero de colores de Cancún frente al Caribe, en la zona hotelera."],
      ["Tulum frente al mar", "El Templo del Dios del Viento sobre el acantilado, con el mar turquesa atrás."],
      ["Punta Sur, Isla Mujeres", "El punto más al oriente de México, con vista al mar abierto."]
    ], comer: [
      ["Cochinita pibil", "Cerdo marinado en achiote y cocinado lento; típico de la península de Yucatán."],
      ["Sopa de lima", "Caldo yucateco con pollo, lima y tortilla frita."],
      ["Marquesitas", "Crepa crujiente enrollada con queso de bola y dulce; se venden en la calle por la noche."]
    ], ideas: [
      ["Chichén Itzá y cenote", "Excursión de día completo a la zona arqueológica maya de Chichén Itzá, una de las maravillas del mundo moderno, con parada para nadar en un cenote."],
      ["Isla Mujeres en catamarán", "Navegación en catamarán a Isla Mujeres con snorkel y tiempo libre para recorrer la isla."],
      ["Tulum y Playa del Carmen", "Visita a la zona arqueológica de Tulum frente al mar Caribe y tarde para caminar la Quinta Avenida de Playa del Carmen."],
      ["Parque Xcaret", "Día completo en el parque: ríos subterráneos, playa, fauna y el espectáculo nocturno."],
      ["Parque Xel-Há", "Día de snorkel y actividades acuáticas en la caleta natural de Xel-Há."],
      ["Ruta de cenotes", "Recorrido por cenotes de la Riviera Maya para nadar en aguas cristalinas."]
    ] },
    { claves: ["punta cana", "bavaro", "cap cana", "la romana", "republica dominicana"], fotos: [
      ["Palmeras de Isla Saona", "Las palmeras inclinadas sobre el agua turquesa."],
      ["Zona Colonial de Santo Domingo", "Sus calles empedradas y fachadas de colores."]
    ], comer: [
      ["La bandera dominicana", "Arroz, habichuelas y carne: el almuerzo típico."],
      ["Mangú con los tres golpes", "Puré de plátano verde con huevo, salami y queso frito."]
    ], ideas: [
      ["Isla Saona", "Excursión en lancha y catamarán a Isla Saona, con playa, almuerzo y parada en la piscina natural."],
      ["Santo Domingo colonial", "Recorrido por la Zona Colonial de Santo Domingo, la primera ciudad europea de América."],
      ["Día de playa en Bávaro", "Día para disfrutar la playa de Bávaro y las instalaciones del hotel."],
      ["Aventura y cuevas", "Día de aventura en un parque con cenotes, cuevas y tirolesa."]
    ] },
    { claves: ["ciudad de mexico", "cdmx", "mexico df"], fotos: [
      ["Palacio de Bellas Artes", "Su fachada de mármol y cúpula, sobre todo al atardecer."],
      ["Trajineras de Xochimilco", "Las lanchas de colores en los canales."],
      ["Ángel de la Independencia", "El monumento en el Paseo de la Reforma."]
    ], comer: [
      ["Tacos al pastor", "El clásico de la ciudad, con piña y salsa."],
      ["Chilaquiles", "Totopos con salsa verde o roja, crema y queso; ideal para desayunar."],
      ["Churros con chocolate", "Para la tarde o la noche."]
    ], ideas: [
      ["Centro Histórico", "Zócalo, Catedral Metropolitana, Palacio Nacional y el Templo Mayor."],
      ["Teotihuacán", "Visita a las pirámides del Sol y de la Luna en la zona arqueológica de Teotihuacán."],
      ["Xochimilco y Coyoacán", "Paseo en trajinera por los canales de Xochimilco y tarde en Coyoacán, con su plaza y el barrio de Frida Kahlo."],
      ["Chapultepec y Antropología", "Bosque de Chapultepec y el Museo Nacional de Antropología."]
    ] },
    { claves: ["madrid"], fotos: [
      ["Templo de Debod al atardecer", "Un templo egipcio en pleno Madrid, con la puesta de sol."],
      ["Palacio de Cristal", "En el Parque del Retiro, rodeado de árboles y un lago."],
      ["Gran Vía desde una terraza", "La avenida más famosa de Madrid vista desde arriba."]
    ], comer: [
      ["Bocadillo de calamares", "Típico de los bares cerca de la Plaza Mayor."],
      ["Churros con chocolate", "Un clásico madrileño para el desayuno o la merienda."],
      ["Tapas y jamón ibérico", "Para ir de bar en bar."]
    ], ideas: [
      ["Prado y Retiro", "Mañana en el Museo del Prado y paseo por el Parque del Retiro."],
      ["Madrid de los Austrias", "Palacio Real, Plaza Mayor, Puerta del Sol y el Mercado de San Miguel."],
      ["Excursión a Toledo", "Día en Toledo, la ciudad de las tres culturas, con su casco histórico y su catedral."],
      ["Excursión a Segovia", "Acueducto romano, Alcázar y casco histórico de Segovia."]
    ] },
    { claves: ["barcelona"], fotos: [
      ["Búnkers del Carmel", "Vista panorámica de toda la ciudad."],
      ["Park Güell", "Los mosaicos de colores de Gaudí."]
    ], comer: [
      ["Pan con tomate", "Pan tostado con tomate, aceite de oliva y sal."],
      ["Crema catalana", "Postre de crema con azúcar quemada."]
    ], ideas: [
      ["Gaudí", "Sagrada Familia y Park Güell, las obras más conocidas de Antoni Gaudí."],
      ["Barrio Gótico y Las Ramblas", "Caminata por el Barrio Gótico, la Catedral, Las Ramblas y el Mercado de La Boquería."],
      ["Montserrat", "Excursión a la montaña de Montserrat y su monasterio."]
    ] },
    { claves: ["paris"], fotos: [
      ["Trocadéro", "La vista clásica de la Torre Eiffel."],
      ["Puente Alejandro III", "El puente más elegante de París, con la torre al fondo."],
      ["Escalinatas del Sacré-Cœur", "Vista de la ciudad desde Montmartre."]
    ], comer: [
      ["Croissant y pain au chocolat", "En cualquier panadería (boulangerie), recién hechos."],
      ["Crêpes", "Dulces o saladas, en puestos de la calle."],
      ["Macarons", "Galletas de almendra de muchos sabores."]
    ], ideas: [
      ["Torre Eiffel y el Sena", "Subida a la Torre Eiffel y paseo en barco por el río Sena."],
      ["Museo del Louvre", "Mañana en el Louvre y paseo por el Jardín de las Tullerías."],
      ["Montmartre", "Barrio de los pintores, la basílica del Sacré-Cœur y sus vistas de París."],
      ["Palacio de Versalles", "Excursión al Palacio de Versalles y sus jardines."]
    ] },
    { claves: ["roma"], fotos: [
      ["Fontana di Trevi temprano", "Ve muy temprano para encontrarla con menos gente."],
      ["Mirador del Gianicolo", "Vista de los techos y cúpulas de Roma."]
    ], comer: [
      ["Carbonara y cacio e pepe", "Las pastas típicas de Roma."],
      ["Gelato", "El helado italiano; busca los de colores naturales."]
    ], ideas: [
      ["Coliseo y Foro Romano", "Visita al Coliseo, el Foro Romano y el Palatino."],
      ["Vaticano", "Museos Vaticanos, Capilla Sixtina y Basílica de San Pedro."],
      ["Roma a pie", "Fontana di Trevi, el Panteón, Plaza Navona y la Escalinata de la Plaza de España."]
    ] },
    { claves: ["londres"], fotos: [
      ["Tower Bridge desde la orilla sur", "El puente más famoso de Londres."],
      ["Big Ben desde el puente de Westminster", "La foto clásica de la ciudad."]
    ], comer: [
      ["Fish and chips", "Pescado frito con papas."],
      ["Té de la tarde", "Té con sándwiches pequeños y scones."]
    ], ideas: [
      ["Westminster", "Big Ben, Abadía de Westminster, Palacio de Buckingham y el London Eye."],
      ["Torre de Londres", "Torre de Londres, las Joyas de la Corona y el Tower Bridge."],
      ["Museos y barrios", "Museo Británico y tarde en Covent Garden y Soho."]
    ] },
    { claves: ["nueva york", "new york", "manhattan"], fotos: [
      ["Washington Street en DUMBO", "El Puente de Manhattan enmarcado entre edificios de ladrillo."],
      ["Times Square de noche", "Con todas sus pantallas encendidas."],
      ["Mirador del Top of the Rock", "Con el Empire State de frente."]
    ], comer: [
      ["Pizza neoyorquina", "Por rebanada, grande y delgada."],
      ["Bagels", "Para desayunar, con queso crema."],
      ["Hot dogs de carrito", "El clásico de la calle."]
    ], ideas: [
      ["Midtown", "Times Square, Rockefeller Center, la Quinta Avenida y Central Park."],
      ["Estatua de la Libertad", "Ferry a la Estatua de la Libertad y Ellis Island, y caminata por el distrito financiero."],
      ["Brooklyn", "Cruce a pie del Puente de Brooklyn y tarde en DUMBO."],
      ["Mirador y Broadway", "Vista de la ciudad desde un mirador y noche de show en Broadway."]
    ] },
    { claves: ["orlando", "disney", "kissimmee"], fotos: [
      ["Castillo de Cenicienta", "Sobre todo con los fuegos artificiales de la noche."]
    ], ideas: [
      ["Magic Kingdom", "Día completo en Magic Kingdom, con el desfile y el castillo de Cenicienta."],
      ["Universal Studios", "Día en los parques de Universal Orlando."],
      ["EPCOT", "Día en EPCOT y su recorrido por pabellones de distintos países."],
      ["Día de compras", "Día de compras en los outlets de Orlando."]
    ] },
    { claves: ["miami", "fort lauderdale", "miami beach"], fotos: [
      ["Wynwood Walls", "Murales gigantes de artistas de todo el mundo."],
      ["Ocean Drive", "Los edificios Art Déco con luces de neón."]
    ], comer: [
      ["Sándwich cubano", "Típico de la Pequeña Habana."],
      ["Café cubano", "Corto y dulce, en las ventanitas de la Calle Ocho."]
    ], ideas: [
      ["South Beach", "Ocean Drive, el distrito Art Déco y la playa de South Beach."],
      ["Wynwood y Little Havana", "Murales de Wynwood y almuerzo en la Calle Ocho de Little Havana."],
      ["Everglades", "Paseo en aerobote por los Everglades."],
      ["Día de compras", "Día de compras en los centros comerciales y outlets de Miami."]
    ] },
    { claves: ["cartagena"], fotos: [
      ["Calles de Getsemaní", "Murales, paraguas y banderines de colores."],
      ["Torre del Reloj", "La entrada a la Ciudad Amurallada."],
      ["Murallas al atardecer", "La vista del mar desde las murallas."]
    ], comer: [
      ["Arepa de huevo", "Frita y rellena de huevo; típica de la costa."],
      ["Limonada de coco", "Refrescante para el calor del Caribe."]
    ], ideas: [
      ["Ciudad Amurallada", "Caminata por la Ciudad Amurallada y el barrio de Getsemaní."],
      ["Islas del Rosario", "Día de playa y snorkel en las Islas del Rosario."],
      ["Castillo San Felipe", "Visita al Castillo San Felipe de Barajas y atardecer en las murallas."]
    ] },
    { claves: ["san andres"], ideas: [
      ["Vuelta a la isla", "Recorrido por la isla con paradas en sus playas y miradores."],
      ["Johnny Cay y Acuario", "Lancha a Johnny Cay y al Acuario para nadar entre peces de colores."]
    ] },
    { claves: ["medellin"], comer: [
      ["Bandeja paisa", "Frijoles, arroz, carne, chicharrón, huevo, plátano y arepa."]
    ], ideas: [
      ["Comuna 13", "Recorrido por la Comuna 13, sus escaleras eléctricas y su arte urbano."],
      ["Guatapé", "Excursión a Guatapé y subida a la Piedra del Peñol."]
    ] },
    { claves: ["bogota"], comer: [
      ["Ajiaco", "Sopa de pollo con tres tipos de papa, típica de Bogotá."]
    ], ideas: [
      ["La Candelaria y Museo del Oro", "Centro histórico de La Candelaria y el Museo del Oro."],
      ["Monserrate", "Subida a Monserrate para ver Bogotá desde lo alto."],
      ["Catedral de Sal", "Excursión a la Catedral de Sal de Zipaquirá."]
    ] },
    { claves: ["cusco", "machu picchu", "valle sagrado"], fotos: [
      ["Casa del Guardián en Machu Picchu", "La vista clásica de toda la ciudadela."],
      ["Plaza de Armas de Cusco", "Con la Catedral y las montañas alrededor."]
    ], comer: [
      ["Lomo saltado", "Carne salteada con cebolla, tomate y papas."],
      ["Chicha morada", "Bebida de maíz morado."]
    ], ideas: [
      ["Machu Picchu", "Tren a Aguas Calientes y visita guiada a la ciudadela inca de Machu Picchu."],
      ["Valle Sagrado", "Recorrido por el Valle Sagrado de los Incas: Pisac, Ollantaytambo y sus mercados."],
      ["Cusco y Sacsayhuamán", "City tour por Cusco, el Qorikancha y la fortaleza de Sacsayhuamán."],
      ["Montaña de Colores", "Excursión de día completo a la Montaña de Colores (Vinicunca)."]
    ] },
    { claves: ["lima"], comer: [
      ["Ceviche", "Pescado marinado en limón; el plato bandera del Perú."],
      ["Ají de gallina", "Pollo en crema de ají amarillo."]
    ], ideas: [
      ["Lima histórica y Miraflores", "Centro histórico de Lima y tarde en el malecón de Miraflores."],
      ["Barranco y gastronomía", "Barrio bohemio de Barranco y experiencia gastronómica peruana."]
    ] },
    { claves: ["panama", "ciudad de panama"], ideas: [
      ["Canal de Panamá", "Visita a las esclusas de Miraflores para ver pasar los barcos."],
      ["Casco Antiguo", "Caminata por el Casco Antiguo y la Cinta Costera."],
      ["San Blas", "Excursión a las islas de San Blas (Guna Yala)."]
    ] },
    { claves: ["costa rica", "san jose", "liberia", "guanacaste", "arenal"], comer: [
      ["Gallo pinto", "Arroz con frijoles; el desayuno típico."]
    ], ideas: [
      ["Volcán Arenal", "Día en la zona del Volcán Arenal con aguas termales."],
      ["Manuel Antonio", "Parque Nacional Manuel Antonio: senderos, playas y fauna."],
      ["Aventura", "Canopy, puentes colgantes o rafting según el nivel de aventura."]
    ] },
    { claves: ["roatan", "islas de la bahia"], ideas: [
      ["Snorkel en West Bay", "Mañana de snorkel en el arrecife de West Bay."],
      ["West End", "Tarde para caminar West End y ver el atardecer."]
    ] },
    { claves: ["flores", "tikal", "peten"], ideas: [
      ["Tikal", "Visita al Parque Nacional Tikal y sus templos mayas en la selva."],
      ["Isla de Flores", "Paseo por la isla de Flores y atardecer en el lago Petén Itzá."]
    ] },
    { claves: ["buenos aires"], fotos: [
      ["Caminito, La Boca", "Casas de colores y artistas de tango en la calle."]
    ], comer: [
      ["Asado", "La parrilla argentina."],
      ["Empanadas", "Al horno, de carne o de muchos sabores."],
      ["Dulce de leche", "En alfajores o helados."]
    ], ideas: [
      ["La Boca y San Telmo", "Caminito en La Boca y el barrio de San Telmo."],
      ["Recoleta y Palermo", "Cementerio de la Recoleta y tarde en Palermo."],
      ["Noche de tango", "Cena y show de tango."]
    ] },
    { claves: ["las vegas"], ideas: [
      ["The Strip", "Recorrido por los hoteles del Strip y las fuentes del Bellagio."],
      ["Gran Cañón", "Excursión de día completo al Gran Cañón."]
    ] },
    { claves: ["los angeles", "hollywood"], ideas: [
      ["Hollywood", "Paseo de la Fama, Teatro Chino y mirador del letrero de Hollywood."],
      ["Santa Mónica", "Muelle de Santa Mónica y paseo por Venice Beach."],
      ["Universal Studios Hollywood", "Día en el parque de Universal Studios Hollywood."]
    ] },
    { claves: ["estambul", "istanbul"], fotos: [
      ["Mezquita Azul", "Su patio y sus seis minaretes."],
      ["Puente de Gálata", "Al atardecer, con los pescadores."]
    ], comer: [
      ["Kebab", "En sus muchas versiones."],
      ["Baklava", "Hojaldre con nueces y almíbar."],
      ["Té turco", "Se sirve en vasitos de cristal a toda hora."]
    ], ideas: [
      ["Sultanahmet", "Santa Sofía, la Mezquita Azul y la Cisterna Basílica."],
      ["Bósforo", "Crucero por el Bósforo entre Europa y Asia."],
      ["Gran Bazar", "Gran Bazar y Bazar de las Especias."]
    ] },
    { claves: ["dubai"], ideas: [
      ["Burj Khalifa", "Mirador del Burj Khalifa y el Dubai Mall con su fuente."],
      ["Safari en el desierto", "Safari en 4x4 por las dunas con cena en campamento."]
    ] }
  ];

  /* Ideas generales para cualquier destino */
  TE.IDEAS_GENERALES = [
    ["Día libre", "Día libre para recorrer {ciudad} a tu ritmo. Te podemos recomendar actividades y restaurantes."],
    ["Día de playa y descanso", "Día para disfrutar la playa, la piscina o el spa del hotel."],
    ["City tour", "Recorrido guiado por los puntos más importantes de {ciudad}."],
    ["Día de compras", "Día para hacer compras y probar la comida local."],
    ["Excursión de día completo", "Excursión de día completo a los alrededores de {ciudad}."],
    ["Llegada y descanso", "Llegada, traslado al hotel y resto del día libre para descansar."],
    ["Regreso a casa", "Check-out del hotel, traslado al aeropuerto y vuelo de regreso."]
  ];

  /* Tips por país para "Mi viaje". Datos generales: revísalos antes de cada viaje.
     m: moneda · e: enchufes y voltaje · igual: mismo enchufe que en Guatemala · s: emergencias · p: propinas */
  var TIPS_PAIS = {
    mx: { m: "peso mexicano (MXN)", e: "tipo A y B, 127 V", igual: true, s: "911", p: "En restaurantes se acostumbra dejar entre 10 % y 15 % de propina." },
    us: { m: "dólar estadounidense (USD)", e: "tipo A y B, 120 V", igual: true, s: "911", p: "En restaurantes se acostumbra dejar entre 15 % y 20 % de propina. Los precios del menú no incluyen impuestos." },
    ca: { m: "dólar canadiense (CAD)", e: "tipo A y B, 120 V", igual: true, s: "911", p: "En restaurantes se acostumbra dejar entre 15 % y 20 % de propina." },
    "do": { m: "peso dominicano (DOP)", e: "tipo A y B, 120 V", igual: true, s: "911" },
    cr: { m: "colón costarricense (CRC)", e: "tipo A y B, 120 V", igual: true, s: "911" },
    pa: { m: "balboa; se usan los billetes de dólar estadounidense (USD)", e: "tipo A y B, 120 V", igual: true, s: "911" },
    sv: { m: "dólar estadounidense (USD)", e: "tipo A y B, 115 V", igual: true, s: "911" },
    hn: { m: "lempira (HNL)", e: "tipo A y B, 120 V", igual: true, s: "911" },
    co: { m: "peso colombiano (COP)", e: "tipo A y B, 110 V", igual: true, s: "123" },
    pe: { m: "sol (PEN)", e: "tipo A y C, 220 V", s: "105 (policía)" },
    ar: { m: "peso argentino (ARS)", e: "tipo C e I, 220 V", s: "911" },
    cl: { m: "peso chileno (CLP)", e: "tipo C y L, 220 V", s: "133 (Carabineros)" },
    br: { m: "real (BRL)", e: "tipo N y C, 127 V o 220 V según la ciudad", s: "190 (policía)" },
    es: { m: "euro (EUR)", e: "tipo C y F, 230 V", s: "112" },
    fr: { m: "euro (EUR)", e: "tipo C y E, 230 V", s: "112" },
    it: { m: "euro (EUR)", e: "tipo C, F y L, 230 V", s: "112" },
    de: { m: "euro (EUR)", e: "tipo C y F, 230 V", s: "112" },
    pt: { m: "euro (EUR)", e: "tipo C y F, 230 V", s: "112" },
    nl: { m: "euro (EUR)", e: "tipo C y F, 230 V", s: "112" },
    gr: { m: "euro (EUR)", e: "tipo C y F, 230 V", s: "112" },
    be: { m: "euro (EUR)", e: "tipo C y E, 230 V", s: "112" },
    at: { m: "euro (EUR)", e: "tipo C y F, 230 V", s: "112" },
    ie: { m: "euro (EUR)", e: "tipo G, 230 V", s: "112 o 999" },
    cz: { m: "corona checa (CZK)", e: "tipo C y E, 230 V", s: "112" },
    gb: { m: "libra esterlina (GBP)", e: "tipo G, 230 V", s: "999 o 112" },
    ch: { m: "franco suizo (CHF)", e: "tipo C y J, 230 V", s: "112" },
    tr: { m: "lira turca (TRY)", e: "tipo C y F, 230 V", s: "112" },
    ae: { m: "dírham (AED)", e: "tipo G, 230 V", s: "999 (policía)" },
    jp: { m: "yen (JPY)", e: "tipo A y B, 100 V", igual: true, s: "110 (policía) y 119 (ambulancia)" }
  };
  /* Líneas de tips para el país del destino (iso de 2 letras) */
  TE.tipsDePais = function (iso) {
    var t = TIPS_PAIS[String(iso || "").toLowerCase()];
    var nombre = TE.nombrePais ? TE.nombrePais(iso) : "";
    var out = [];
    if (t) {
      out.push("Moneda" + (nombre ? " en " + nombre : "") + ": " + t.m + ".");
      out.push("Enchufes: " + t.e + (t.igual ? ". Son los mismos que en Guatemala: no necesitas adaptador." : ". Lleva un adaptador y revisa que tus cargadores digan 100-240 V."));
      out.push("Emergencias en el destino: " + t.s + ".");
      if (t.p) out.push("Propinas: " + t.p);
    }
    out.push("Guarda una foto de tu pasaporte en tu celular y en tu correo.");
    out.push("Tómale captura a tus códigos de reserva por si no tienes internet.");
    return out;
  };

  /* Recomendaciones de Mi viaje: categorías que ve el cliente */
  TE.CATEGORIAS_SUG = [["imperdible", "Imperdibles"], ["fotos", "Spots para fotos"], ["comer", "Qué probar"], ["restaurante", "Dónde comer"],
    ["compras", "Compras"], ["tour", "Tours opcionales"], ["otro", "Más ideas"]];
  TE.recomendacionesDelViaje = function (d) {
    var t = textoDestino(d), out = [];
    TE.IDEAS_DESTINO.forEach(function (g) {
      if (!g.claves.some(function (k) { return t.indexOf(k) >= 0; })) return;
      g.ideas.forEach(function (x) { out.push({ categoria: "imperdible", titulo: x[0], texto: x[1] }); });
      (g.fotos || []).forEach(function (x) { out.push({ categoria: "fotos", titulo: x[0], texto: x[1] }); });
      (g.comer || []).forEach(function (x) { out.push({ categoria: "comer", titulo: x[0], texto: x[1] }); });
    });
    return out;
  };

  /* Guía práctica: dinero y tarjetas, ropa, maleta y tips, según el país, el tipo de destino y el mes */
  var PLAYA = /cancun|riviera|playa del carmen|tulum|isla mujeres|cozumel|holbox|punta cana|bavaro|cap cana|la romana|samana|san andres|cartagena|santa marta|roatan|utila|guanacaste|tamarindo|manuel antonio|puerto vallarta|los cabos|huatulco|acapulco|ixtapa|mazatlan|miami|fort lauderdale|aruba|curazao|curacao|bahamas|nassau|jamaica|montego|varadero|cayo|san blas|bocas del toro|honolulu|hawai|maldivas|bali|phuket/;
  var CALIDO_EEUU = /miami|orlando|fort lauderdale|tampa|los angeles|san diego|las vegas|phoenix|honolulu|hawai|houston|disney/;
  var ALTURA = /cusco|machu picchu|valle sagrado|la paz|uyuni|quito|bogota/;
  var NORTE_TEMPLADO = ["us", "ca", "es", "fr", "it", "de", "pt", "nl", "gr", "be", "at", "ie", "cz", "gb", "ch", "tr", "jp", "kr", "cn"];
  var SUR_TEMPLADO = ["ar", "cl", "uy"];
  function textoDestino(d) {
    return normal([d.destino].concat((d.hoteles || []).map(function (h) { return h.ciudad; })).concat(TE.ciudadViaje ? [TE.ciudadViaje(d)] : []).join(" | "));
  }
  TE.guiaDestino = function (d, iso) {
    iso = String(iso || "").toLowerCase();
    var t = TIPS_PAIS[iso], txt = textoDestino(d);
    var mes = d.salida ? +d.salida.split("-")[1] : 0;
    var playa = PLAYA.test(txt), altura = ALTURA.test(txt);
    var frio = !playa && ((NORTE_TEMPLADO.indexOf(iso) >= 0 && !CALIDO_EEUU.test(txt) && [11, 12, 1, 2, 3].indexOf(mes) >= 0) ||
      (SUR_TEMPLADO.indexOf(iso) >= 0 && [6, 7, 8].indexOf(mes) >= 0));
    var templado = !playa && !frio && (NORTE_TEMPLADO.indexOf(iso) >= 0 || SUR_TEMPLADO.indexOf(iso) >= 0) && !CALIDO_EEUU.test(txt);
    var dias = d.salida && d.regreso ? TE.noches(d.salida, d.regreso) + 1 : 0;

    var dinero = [];
    if (t) dinero.push("Moneda: " + t.m + ".");
    dinero.push("Avisa a tu banco que vas a viajar y pregunta cuánto te cobran por usar tu tarjeta en el extranjero.");
    dinero.push("Si el datáfono o el cajero te deja elegir, paga en la moneda local y no en quetzales: la conversión del comercio suele salir más cara.");
    if (["us", "sv", "pa", "ec"].indexOf(iso) >= 0) dinero.push("Puedes llevar dólares desde Guatemala para tus gastos en efectivo.");
    else dinero.push("Lleva algo de efectivo para propinas, taxis y mercados. Cambia en el aeropuerto solo lo necesario: el tipo de cambio suele ser peor.");
    if (iso === "mx") dinero.push("En lugares turísticos a veces aceptan dólares, pero con un cambio desfavorable: mejor paga en pesos.");
    dinero.push("Lleva al menos dos tarjetas y guárdalas en lugares distintos.");

    var ropa = [];
    if (playa) ropa.push("Ropa ligera y fresca, de algodón o lino.", "Traje de baño y algo para cubrirte en el hotel.", "Sandalias y unos zapatos cómodos para caminar.");
    else if (frio) ropa.push("Abrigo o chamarra para el frío y ropa para usar en capas.", "Gorro, bufanda y guantes.", "Zapatos cerrados y cómodos, mejor si no les entra el agua.");
    else if (templado) ropa.push("Ropa para usar en capas y una chamarra ligera para las noches.", "Zapatos cómodos: vas a caminar mucho.");
    else ropa.push("Ropa ligera y cómoda.", "Un suéter o chamarra ligera para el aire acondicionado o la noche.");
    if (altura) ropa.push("En la altura hace frío por la noche aunque el día sea soleado: lleva capas y tómalo con calma el primer día.");
    if (/roma|vaticano/.test(txt)) ropa.push("Para entrar a iglesias y al Vaticano, lleva hombros y rodillas cubiertos.");
    ropa.push("Unos días antes, revisa el clima en esta misma página.");

    var maleta = ["Pasaporte y una copia", "Cargador del celular y batería portátil", "Medicinas que tomes y un pequeño botiquín"];
    if (dias) maleta.push("Ropa para " + dias + " días");
    maleta.push("Líquidos en envases de 100 ml o menos si van en equipaje de mano", "Lentes de sol");
    if (t && !t.igual) maleta.push("Adaptador de enchufe (" + t.e.split(",")[0] + ")");
    if (playa) maleta.push("Traje de baño", "Bloqueador solar (biodegradable si vas a cenotes o parques naturales)", "Sombrero o gorra", "Repelente de insectos", "Bolsa impermeable para el celular");
    if (frio) maleta.push("Abrigo", "Gorro, bufanda y guantes", "Calcetines gruesos");
    if (templado || altura) maleta.push("Suéter o chamarra para la noche");
    if (/orlando|disney/.test(txt)) maleta.push("Poncho para la lluvia");

    var tips = [];
    if (t) {
      tips.push("Enchufes: " + t.e + (t.igual ? ". Son los mismos que en Guatemala: no necesitas adaptador." : ". Lleva un adaptador y revisa que tus cargadores digan 100-240 V."));
      tips.push("Emergencias en el destino: " + t.s + ".");
      if (t.p) tips.push("Propinas: " + t.p);
    }
    tips.push("Guarda una foto de tu pasaporte en tu celular y en tu correo.");
    tips.push("Tómale captura a tus códigos de reserva por si no tienes internet.");
    return { dinero: dinero, ropa: ropa, maleta: maleta, tips: tips };
  };

  function normal(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }

  /* Ideas que aplican al viaje: por el destino y por la ciudad de cada hotel */
  TE.ideasDelViaje = function (d, dia) {
    var textos = [d.destino].concat((d.hoteles || []).map(function (h) { return h.ciudad; }));
    if (TE.ciudadViaje) textos.push(TE.ciudadViaje(d));
    var t = normal(textos.join(" | "));
    var out = [];
    TE.IDEAS_DESTINO.forEach(function (g) {
      if (g.claves.some(function (k) { return t.indexOf(k) >= 0; })) out = out.concat(g.ideas);
    });
    return out;
  };
})();
