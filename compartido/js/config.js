/* =========================================================
   Configuración de Travel Expert
   Este es el ÚNICO archivo que necesitas editar para conectar
   la web. Sigue los pasos de LEEME.md.
   ========================================================= */
window.TE_CONFIG = {
  // 1) Datos de tu proyecto de Firebase (Configuración del proyecto > General > Tus apps > Web).
  //    Copia aquí los valores de firebaseConfig. Mientras apiKey y projectId estén vacíos,
  //    el panel funciona en "modo demo": todo se guarda solo en tu navegador.
  //    storageBucket solo hace falta si activas Storage para subir fotos (ver LEEME.md).
  FIREBASE: {
    apiKey: "AIzaSyBK83ekTxoLJ1W4vGKeqpu1fk4GEYtsvaQ",
    authDomain: "travel-expert-9146a.firebaseapp.com",
    projectId: "travel-expert-9146a",
    // Vacío mientras no actives Storage (plan Blaze). Cuando lo actives, pon:
    // "travel-expert-9146a.firebasestorage.app"
    storageBucket: "",
    messagingSenderId: "390471047282",
    appId: "1:390471047282:web:9160ba5cb1a2dd0fc80aeb"
  },

  // 2) Tu dominio (sin "/" al final). Se usa para armar los links de cotización.
  SITE_URL: "https://travelexpertgt.com",

  // 3) y 4) WhatsApp y redes: ahora se llenan en el panel, en "Mi negocio".
  //    Lo de aquí solo se usa si en Mi negocio están vacíos.
  WHATSAPP: "",

  INSTAGRAM: "travelexpertgt",   // usuario, sin @
  FACEBOOK: "",                   // link completo de tu página, ej. "https://www.facebook.com/..."
  TIKTOK: "",                     // usuario, sin @

  // 5) Cómo firmas las notas de las cotizaciones (también se cambia en Mi negocio)
  FIRMA: "Travel Expert",

  // Moneda por defecto de las cotizaciones nuevas
  MONEDA: "USD"
};
