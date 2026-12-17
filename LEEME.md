# Travel Expert: web y cotizaciones por link

Esta carpeta es tu página web completa:

| Qué | Dónde queda | Archivo |
|---|---|---|
| Página principal | travelexpertgt.com | `index.html` + `web/` |
| Cotización para el cliente | travelexpertgt.com/cotizacion/?id=nombre-del-viaje | `cotizacion/` |
| Tu panel privado | travelexpertgt.com/admin | `admin/` |


---

## Probarlo antes de publicar (modo demo)

Mientras no conectes Firebase, el panel funciona en **modo demo**: puedes crear, editar y ver cotizaciones, pero solo se guardan en tu navegador. Sirve para practicar; tus clientes todavía no podrían abrir los links.

Para probarlo en tu compu necesitas un servidor local (abrir el archivo con doble clic no funciona bien). Si tienes Python:

```
cd travelexpert-web
python3 -m http.server 8000
```

Luego abre http://localhost:8000/admin/

---

## Publicarlo (una sola vez, unos 30 a 45 minutos)

Los nombres de los menús pueden variar un poco si Firebase cambia su diseño.

### Paso 1. Crear el proyecto en Firebase

1. Entra a https://console.firebase.google.com con tu cuenta de Google y crea un proyecto (nombre: `travel-expert`). Google Analytics no hace falta.
2. **Authentication:** ábrelo, dale *Comenzar* y activa el proveedor **Correo electrónico/contraseña**.
   - En **Usuarios > Agregar usuario**, crea tu usuario con tu correo y una contraseña larga que no uses en otro lado.
   - Copia el **UID** de ese usuario (la columna "UID de usuario"); lo usas en el punto 4.
   - En **Configuración > Acciones del usuario**, desactiva que personas nuevas puedan **registrarse**. Aunque alguien lograra crear cuenta, no podría ver nada: solo entran los administradores del punto 4.
   - En **Configuración > Dominios autorizados**, agrega `travelexpertgt.com`.
3. **Firestore Database:** créala en **modo de producción**, en una ubicación de EE. UU.
   - En la pestaña **Reglas**, borra lo que haya, pega todo el contenido de `firebase/firestore.rules` y dale **Publicar**.
4. **Hazte administrador:** en Firestore, pestaña **Datos**, crea la colección `admins`. Como ID del documento pega tu **UID** del punto 2 y agrega un campo cualquiera, por ejemplo `nombre` = `Joaquín`. Sin este paso el panel te dirá que no tienes permiso.
5. **Tu app web:** en **Configuración del proyecto** (el engranaje) **> General > Tus apps**, agrega una app **Web** (`</>`), ponle un nombre y copia los valores de `firebaseConfig`. Estos valores pueden estar en tu web sin problema; lo que protege tus datos son las reglas del punto 3.
6. **Fotos (opcional):** para subir fotos desde tu compu o celular necesitas **Storage**, y Firebase lo pide con el plan **Blaze** (pago por uso, con una parte gratis cada mes; puedes poner un límite de presupuesto en Google Cloud). Si lo activas, pega `firebase/storage.rules` en **Storage > Reglas**. Si no, todo funciona igual y en las cotizaciones pegas el link de cada foto.

### Paso 2. Llenar `compartido/js/config.js`

Abre ese archivo con cualquier editor de texto y completa:

```js
FIREBASE: {
  apiKey: "AIza...",
  authDomain: "travel-expert-xxxx.firebaseapp.com",
  projectId: "travel-expert-xxxx",
  storageBucket: "travel-expert-xxxx.firebasestorage.app",   // solo si activaste Storage
  appId: "1:...:web:..."
},
SITE_URL: "",   // vacío: los links usan el dominio desde donde abres el panel
```

Tu WhatsApp, redes y textos ya no se ponen aquí: se llenan en el panel, en **Mi negocio**. Sin WhatsApp, los botones de "Cotizar" y "Confirmar" mandan a tu Instagram.

### Paso 3. Subir la web

Sube la carpeta completa `travelexpert-web` al hosting que elijas, tal como está (con sus carpetas). Es una web estática: no necesita configuración especial de servidor.

Cada vez que cambies algo de la web (textos, logo), vuelves a subir los archivos que cambiaste. **Las cotizaciones no necesitan esto**: se editan en el panel y se actualizan al instante.

---

## Uso diario

1. Entra a **travelexpertgt.com/admin** con tu correo y contraseña.
2. **Nueva cotización** o **Duplicar** una parecida (lo más rápido: duplicas y cambias cliente, fechas y precios).
3. Llena las secciones. El total se calcula solo.
4. Cambia el **Estado** a **Enviada** y dale **Guardar**.
5. **Copiar link** y pégalo en WhatsApp.

Los estados significan:

- **Borrador**: solo tú la ves (aparece con la etiqueta "Vista previa"). El cliente ve "No encontramos esta cotización".
- **Enviada**: el cliente la ve con el botón "Confirmar por WhatsApp".
- **Aceptada**: el cliente la ve marcada como confirmada, sin botón de confirmar.
- **Archivada**: deja de verse. Útil para cotizaciones viejas.

Si cambias algo después de enviarla, solo guarda: el cliente ve la versión nueva con el mismo link. Cuando pasa la fecha de **"Precio válido hasta"**, la cotización muestra un aviso de vencida y un botón para pedir actualización.

Atajo: **Ctrl + S** (o **Cmd + S** en Mac) guarda.

### Tu panel de negocio

El panel tiene menú con estas páginas:

- **Inicio:** lo que te toca hacer (seguimientos, cobros, pagos a proveedores y pendientes de cada viaje), tus números del mes por moneda, tus prospectos y las próximas salidas.
- **Seguimiento:** tablero con etapas (Nuevo, Cotizando, Cotización enviada, Negociando, Ganado, Perdido). Arrastra las tarjetas entre etapas. Desde cada tarjeta puedes escribirle por WhatsApp o crear la cotización con sus datos. Cuando guardas esa cotización como Enviada o Aceptada, la tarjeta avanza sola.
- **Clientes:** la ficha de cada cliente con sus viajes, pagos y notas.
- **Pagos:** lo que te deben tus clientes y lo que debes a tus proveedores, de viajes aceptados.
- **Contabilidad:** ingresos y gastos de cada mes, por moneda, con descarga en CSV (se abre en Excel) para tu contador: movimientos del mes, libro de ventas y facturas de proveedores.
- **Mi negocio:** tu WhatsApp, correo, Instagram, Facebook y TikTok, el mensaje que trae cada botón de WhatsApp de tu web, el título de la portada, tus cifras y la firma de tus notas. Al guardar se ve en tu web y en tus cotizaciones.
- **Ajustes:** formas de pago, rubros de la calculadora, impuestos, el check-list de cada viaje confirmado y con qué valores empieza cada cotización nueva (reserva, fecha límite, vigencia y lo que siempre incluyes o no).

En cada cotización, la sección **Pagos y pendientes** (solo la ves tú) lleva el plan de pagos del cliente, los pagos recibidos, los pagos a proveedores y el check-list del viaje. Nada de esto le llega al cliente.

**Viajes de grupo:** en Pagos y pendientes marca "Viaje de grupo". Cada participante lleva su precio, plan de pagos, pagos y factura. En Pagos ves quién va atrasado y le recuerdas por WhatsApp.

**Pagos en otra moneda:** cada pago guarda su moneda. Si cotizaste en dólares y te pagan en quetzales, escribe el tipo de cambio del día y el saldo se descuenta bien. En Contabilidad el dinero aparece en la moneda en que entró. El tipo de cambio que se propone lo pones en Ajustes.

**Número de cotización:** cada cotización recibe un número (TE-0001, TE-0002…) al guardarla por primera vez. El cliente lo ve en su link y sale en los mensajes de WhatsApp.

**Opciones para el cliente:** en Precio, "Dar opciones al cliente" te deja ofrecer hasta 3 opciones (por ejemplo, dos hoteles) con su precio. En Hospedaje eliges en qué opción va cada hotel. El cliente elige desde su link y ve el hospedaje y el precio de esa opción.

**Aceptación en línea:** el cliente puede aceptar la cotización desde su link con su nombre completo y aceptando los términos. Queda guardada la fecha, su nombre y la opción. Te sale en Inicio; al abrirla se carga su check-list y el total de la opción elegida.

**Comprobante de pago:** al registrar un pago se abre su comprobante, que puedes descargar en PDF o mandar por WhatsApp. Dice que no es una factura.

**Proveedores:** directorio con contactos, condiciones y comisión. Escribe el nombre igual en los costos de tus cotizaciones para ver lo que les has comprado, lo que les debes y las facturas pendientes.

**Reportes:** ventas por mes, destinos, mejores clientes, ganancia estimada y de qué canal llegan tus clientes.

**A tu calendario:** en Inicio, "A mi calendario" descarga tus pendientes de los próximos 60 días (cobros, pagos, seguimientos y check-list). Ábrelo en tu celular o impórtalo en Google Calendar y te avisa a las 9:00 de cada día. Vuelve a descargarlo cuando agregues pendientes.

**Llenar más rápido:**
- *Sugerencias:* al escribir en un campo te salen frases comunes y lo que ya usaste en otras cotizaciones. Con las flechas y Enter eliges. Si eliges un hotel o un tour que ya cotizaste, se copian sus fotos, régimen y detalle.
- *Aeropuertos del mundo:* en Vuelos escribe el código o la ciudad ("bogo", "queenstown") y elige. Debajo ves la ciudad, el país y el aeropuerto. El primer destino llena "Destino" si estaba vacío.
- *Mis tours:* en cada tour, "Guardar en mis tours". Después, "Agregar de mis tours" los trae a cualquier cotización con su fecha en un día libre (y su costo a la calculadora, si lo tenía). También aparecen los tours de tus cotizaciones anteriores.
- *Itinerario:* "Armar los días" escribe cada día con tus vuelos, hotel, traslados y tours, sin tocar lo que ya escribiste. En cada día, "Ideas para este día" te muestra lo que sale de tu cotización, tus días guardados, días de otros viajes al mismo destino e ideas para destinos frecuentes (Cancún, Punta Cana, Madrid, París, Nueva York, Cusco…). Con "Guardar en mis días" lo reusas después. Las ideas por destino están en `admin/ideas.js`: revisa horarios y precios con tu proveedor antes de ofrecerlas.
- *Aerolíneas:* están cargadas unas 960 aerolíneas activas. Escribe el nombre o el código (CM, AV, DM…). Si en "No. de vuelo" escribes "CM 123", la aerolínea se llena sola.
- *Qué incluye:* se llena solo la primera vez que entras, con vuelos, equipaje, noches de hotel, traslados, tours y tus líneas fijas de Ajustes.
- *Precio:* "Cargar vuelos, hoteles, traslados y tours" pone una línea de costo por cada uno; solo escribes lo que te cobra cada proveedor.
- *Pago y vigencia:* la reserva puede ser un %, un monto por viajero o un monto fijo. Hay atajos para la fecha límite (se mueve sola si cambias la salida) y para la vigencia, y un resumen con el saldo pendiente. El cliente ve su saldo pendiente y la fecha. Al pasar la cotización a Aceptada se arma su plan de pagos.

**Mi viaje (para el cliente que ya compró):** en cada cotización, la sección "Mi viaje (cliente)" crea un link distinto al de la cotización. Ahí tu cliente ve sus vuelos con el código de reserva en grande (y un botón para copiarlo), su hotel con la confirmación y "Cómo llegar", traslados y tours con punto de encuentro, el día a día, lo que lleva pagado y su próximo pago, los documentos que le pongas (links de Drive o Dropbox), una lista de "Antes de viajar" que puede ir marcando y los teléfonos de su asistencia de viaje. Además tiene una cuenta regresiva, "Lo próximo" (su siguiente vuelo, traslado o tour), el **clima** de su destino, **contactos de emergencia** de tus proveedores ("Traer de mis proveedores" los jala de tu directorio), **Qué hacer en el destino** (imperdibles, spots para fotos, qué probar, dónde comer, compras y tours opcionales, con filtros) y una **guía práctica** con pestañas: dinero y tarjetas, qué ropa llevar, su maleta (la va marcando) y tips. La guía se llena sola al crear el link según el país, el tipo de destino y el mes; "Llenar guía" completa lo que esté vacío. Son datos generales: revísalos antes de enviar. Los restaurantes agrégalos tú, con su link de Google Maps. Los códigos de reserva y confirmaciones **nunca** salen en el link de la cotización.

**Clima:** lo da una función pequeña de Cloudflare (`functions/api/clima.js`) que consulta a MET Norway (yr.no). Su servicio es gratis también para negocios, pide identificarse y citar la fuente, y eso ya está hecho. Cloudflare Pages la publica sola con tu repo; no hay que configurar nada. El pronóstico aparece unos 10 días antes de la salida; antes, tu cliente ve tu texto de "Qué clima esperar". Al guardar, su link se actualiza; "Desactivar" lo apaga. En viajes de grupo no se muestran pagos, porque el link lo comparten todos.

**Paquetes y salidas en grupo (en tu web):** en el panel, **Paquetes**. Ahí creas:
- **Nuevo paquete:** un viaje armado con precio "desde" por persona; las fechas son opcionales ("Tú eliges las fechas"). No es de ningún cliente, no cuenta en tus cotizaciones ni en tus números y lleva su propia numeración (P-001).
- **Nueva salida en grupo:** un viaje de grupo normal (con cupos, precio por persona, reserva y participantes en "Pagos y pendientes"). Sí cuenta como negocio.
Se editan con el mismo editor de siempre: fotos, vuelos, hotel, tours, día a día y qué incluye. En la sección **Publicar en la web** activas "Mostrar en la web" y pones el precio desde, una frase corta, el orden y, si quieres, el día en que se oculta solo. Una salida en grupo se oculta sola el día que sale, y cuando se llenan los cupos dice "Agotado".
Desde la lista de Paquetes puedes mostrar u ocultar, copiar el link, **duplicar** (para la salida de cada dos meses: duplicas la anterior, cambias fechas y precio y la activas) y, en los paquetes, **usar para un cliente** (crea una cotización normal con todo cargado).
En la página principal solo salen las **salidas en grupo**, en la sección "Próximas salidas", después de Servicios. El botón "Ver próximas salidas" de la tarjeta de Viajes en grupo (y "Salidas" en el menú) lleva ahí. Si no hay ninguna salida publicada, la sección muestra "Estamos armando las próximas salidas en grupo" con un botón a WhatsApp (su mensaje se cambia en Mi negocio). Los **paquetes** no salen en la página principal: tienen su página propia para compartir por link.

**Arma tu paquete:** el botón "Diseñar mi viaje" de la tarjeta de Paquetes personalizados abre un armador en 4 pasos (solo aparece al dar clic; también se abre con el link travelexpertgt.com/#arma-tu-paquete, útil para Instagram). La persona elige destino (o "ayúdenme a elegir"), mes o fechas, noches, adultos y niños con su edad, qué incluir (vuelos desde Guatemala, hotel y su tipo, traslados, tours, seguro, renta de auto), su estilo de viaje y un presupuesto aproximado. Al final se abre WhatsApp con la solicitud ordenada para ti. No calcula precios. El saludo del mensaje se cambia en Mi negocio ("Arma tu paquete: saludo de la solicitud"). Siempre manda a WhatsApp, al número que pongas en **Mi negocio** (si aún no lo pusiste, WhatsApp se abre para que la persona elija a quién mandarlo, así que llénalo antes de anunciarlo). Arriba del armador hay un pase de abordar que se va llenando mientras eligen: el destino cambia como pantalla de aeropuerto y el avión avanza con cada paso. Cada viaje tiene su página (travelexpertgt.com/paquete/?id=...) con botón a WhatsApp: "Lo quiero" en paquetes y "Aparta tu lugar" en grupos. Al compartir ese link en WhatsApp sale con su foto, nombre y precio (lo hace `functions/paquete/_middleware.js`).

**Si editas desde dos aparatos:** si una cotización cambió en otro dispositivo después de que la abriste, el panel te avisa antes de guardar para que no borres esos cambios.

**Respaldo:** en Ajustes, "Descargar respaldo" baja todo en un archivo. Hazlo seguido. "Restaurar un respaldo" lo vuelve a cargar; sirve para pasar lo que hiciste en modo demo a Firebase.

Si cambias algo de las reglas de seguridad, vuelve a pegar `firebase/firestore.rules` en Firestore > Reglas y dale Publicar. **Mi negocio, Mi viaje y Paquetes necesitan las reglas de diciembre 2026** (las que traen `match /sitio/`, `match /viajes/` y `match /paquetes/`): si al guardar te dice que no tienes permiso, o la sección de paquetes no aparece en tu web, vuelve a pegarlas.

---

## Cosas que te toca completar

- **WhatsApp y redes** en el panel, en **Mi negocio**.
- **Registro INGUAT:** cuando lo tengas, se puede agregar el número al pie de la página.
- **Testimonios:** no puse ninguno para no inventar. Cuando tengas reseñas reales de tus clientes, se puede agregar una sección.
- **Fotos de portada:** en cada cotización puedes pegar el link de una foto del destino. Usa fotos tuyas o de bancos gratuitos con permiso de uso (por ejemplo Unsplash o Pexels).

## Seguridad de tu cuenta

El panel guarda dinero, NIT y teléfonos de tus clientes. Usa una contraseña larga que no uses en otro lado, no compartas tu usuario y descarga un respaldo cada semana desde Ajustes. Para agregar a otra persona como administradora, créale su usuario en Authentication y agrega su UID en la colección `admins`.

## Privacidad

Cada link termina en 4 letras al azar (por ejemplo `cancun-familia-x7k2`) para que no se pueda adivinar. Las cotizaciones no aparecen en Google y solo se ven si están en **Enviada** o **Aceptada**. Aun así, quien tenga el link puede verla, así que no pongas datos sensibles (pasaportes, números de tarjeta).

## Archivos

Cada parte vive en su propia carpeta. Todas quedan en el mismo dominio.

```
index.html            Página principal (tiene que quedarse en la raíz)
web/                  Todo lo de la página principal
  css/                  Estilos de cada sección
  js/                   Animaciones; destinos.js = países del pasaporte; paquetes.js = próximas salidas; arma.js = Arma tu paquete
  img/                  Foto de portada y fotos de servicios
cotizacion/           Lo que ve tu cliente (travelexpertgt.com/cotizacion/?id=...)
  index.html            Plantilla (la llena la base de datos)
  cotizacion.css        Diseño
  cotizacion.js         Arma la página con los datos
admin/                Tu panel privado (travelexpertgt.com/admin)
  index.html, admin.css, admin.js
  crm.js                Inicio, seguimiento, clientes, pagos, contabilidad, proveedores y reportes
  negocio.js            Mi negocio (WhatsApp, redes y textos de la web)
  paquetes.js           Paquetes y salidas en grupo que se ven en tu web
  sugerencias.js        Sugerencias, itinerario y "qué incluye" automáticos
  ideas.js              Ideas por destino para cada día del itinerario
viaje/                Mi viaje: lo que ve el cliente que ya compró (travelexpertgt.com/viaje/?id=...)
paquete/              Página de cada paquete o salida en grupo (travelexpertgt.com/paquete/?id=...)
functions/paquete/_middleware.js   Pone la foto, el nombre y el precio de cada paquete al compartir su link
functions/api/clima.js   Pronóstico del clima para Mi viaje (función de Cloudflare)
compartido/           Lo que usan las tres partes
  js/config.js          <- datos de Firebase (WhatsApp y redes van en Mi negocio)
  js/sitio.js           Lee lo que guardas en Mi negocio
  js/aeropuertos.js     Aeropuertos frecuentes y búsqueda
  js/aeropuertos-mundo.js  Los ~8,000 aeropuertos del mundo (solo lo carga el panel)
  js/aerolineas.js      Las aerolíneas activas con su código (solo lo carga el panel)
  js/modelo.js          Estructura de una cotización y cálculos
  js/data.js            Conexión con la base de datos
  css/base.css          Colores y letras de la marca
  img/                  Logos oficiales e ícono
firebase/firestore.rules   Reglas de seguridad de la base de datos (se pegan en Firestore)
firebase/storage.rules     Reglas para las fotos (solo si activas Storage)
robots.txt            Le pide a Google no entrar al panel y le indica el sitemap
sitemap.xml           La lista de páginas públicas para Google
_headers              Cabeceras de seguridad que agrega Cloudflare Pages
404.html              La página que sale cuando un link no existe
web/img/compartir.jpg La imagen que se ve al compartir tus links en WhatsApp y redes
favicon.ico           El ícono de la pestaña del navegador
compartido/img/apple-touch-icon.png   El ícono si alguien guarda tu web en la pantalla de su iPhone
```
