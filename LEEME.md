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
SITE_URL: "https://travelexpertgt.com",
WHATSAPP: "502XXXXXXXX",   // tu número, solo dígitos, con 502 al inicio
```

Sin el WhatsApp, los botones de "Cotizar" y "Confirmar" mandan a tu Instagram.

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
- **Ajustes:** formas de pago, rubros de la calculadora, impuestos y el check-list que se carga en cada viaje confirmado.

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

**Si editas desde dos aparatos:** si una cotización cambió en otro dispositivo después de que la abriste, el panel te avisa antes de guardar para que no borres esos cambios.

**Respaldo:** en Ajustes, "Descargar respaldo" baja todo en un archivo. Hazlo seguido. "Restaurar un respaldo" lo vuelve a cargar; sirve para pasar lo que hiciste en modo demo a Firebase.

Si cambias algo de las reglas de seguridad, vuelve a pegar `firebase/firestore.rules` en Firestore > Reglas y dale Publicar.

---

## Cosas que te toca completar

- **WhatsApp** en `compartido/js/config.js`.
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
  js/                   Animaciones; destinos.js = países del pasaporte
  img/                  Foto de portada y fotos de servicios
cotizacion/           Lo que ve tu cliente (travelexpertgt.com/cotizacion/?id=...)
  index.html            Plantilla (la llena la base de datos)
  cotizacion.css        Diseño
  cotizacion.js         Arma la página con los datos
admin/                Tu panel privado (travelexpertgt.com/admin)
  index.html, admin.css, admin.js
compartido/           Lo que usan las tres partes
  js/config.js          <- lo único que editas (WhatsApp, Firebase, redes)
  js/modelo.js          Estructura de una cotización y cálculos
  js/data.js            Conexión con la base de datos
  css/base.css          Colores y letras de la marca
  img/                  Logos oficiales e ícono
firebase/firestore.rules   Reglas de seguridad de la base de datos (se pegan en Firestore)
firebase/storage.rules     Reglas para las fotos (solo si activas Storage)
robots.txt            Le pide a Google no mostrar cotizaciones ni el panel
```
