/* Generador de PDF propio (sin librerías): texto con Helvetica, colores, rectángulos,
   líneas y fotos JPG. Lo usa "Guardar en PDF" de la cotización para descargar el archivo
   directamente, en compu y en celular. Medidas en puntos (A4 = 595 × 842), origen arriba a la izquierda. */
(function () {
  "use strict";
  var TE = (window.TE = window.TE || {});

  // Ancho de cada letra (de la 32 a la 255, codificación Windows-1252), en milésimas del tamaño
  var ANCHOS = { r: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 0, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0, 0, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500], b: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 761, 556, 0, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0, 0, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556] };
  var CP1252 = { 8364: 128, 8218: 130, 402: 131, 8222: 132, 8230: 133, 8224: 134, 8225: 135, 710: 136, 8240: 137, 352: 138, 8249: 139, 338: 140, 381: 142,
    8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8211: 150, 8212: 151, 732: 152, 8482: 153, 353: 154, 8250: 155, 339: 156, 382: 158, 376: 159 };
  var CAMBIOS = { "→": "-", "←": "-", "✓": "", "✕": "x", "−": "-", "\u00a0": " ", "\u202f": " ", "\u2009": " " };

  /* Convierte texto a bytes de Windows-1252 (un carácter = un byte) */
  function codificar(t) {
    var s = "";
    t = String(t == null ? "" : t);
    for (var i = 0; i < t.length; i++) {
      var ch = t.charAt(i), c = t.charCodeAt(i);
      if (CAMBIOS[ch] !== undefined) { s += CAMBIOS[ch]; continue; }
      if (c < 128 || (c >= 160 && c < 256)) s += ch;
      else if (CP1252[c]) s += String.fromCharCode(CP1252[c]);
      else if (c >= 0xD800 && c <= 0xDBFF) i++; // emojis: se omiten
      else s += "?";
    }
    return s;
  }
  function escaparPDF(s) {
    return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/[\x80-\xff]/g, function (ch) {
      return "\\" + ch.charCodeAt(0).toString(8);
    });
  }
  function hexRGB(h) {
    h = h.replace("#", "");
    return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255]
      .map(function (v) { return +v.toFixed(3); }).join(" ");
  }
  function n(v) { return +(+v).toFixed(2); }

  function PDF() {
    this.W = 595.28; this.H = 841.89;
    this.paginas = [];
    this.imagenes = [];
    this.nuevaPagina();
  }
  PDF.prototype.nuevaPagina = function () { this.pag = []; this.paginas.push(this.pag); return this; };
  PDF.prototype.ancho = function (texto, tam, negrita) {
    var s = codificar(texto), t = 0, tabla = negrita ? ANCHOS.b : ANCHOS.r;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); t += c >= 32 ? (tabla[c - 32] || 556) : 0; }
    return t * tam / 1000;
  };
  /* Corta un texto en líneas que caben en "max" puntos */
  PDF.prototype.partir = function (texto, tam, negrita, max) {
    var lineas = [], self = this;
    String(texto || "").split(/\n/).forEach(function (parrafo) {
      var palabras = parrafo.split(/\s+/).filter(Boolean), linea = "";
      if (!palabras.length) { lineas.push(""); return; }
      palabras.forEach(function (p) {
        var prueba = linea ? linea + " " + p : p;
        if (self.ancho(prueba, tam, negrita) <= max || !linea) linea = prueba;
        else { lineas.push(linea); linea = p; }
      });
      lineas.push(linea);
    });
    return lineas;
  };
  PDF.prototype.texto = function (x, y, texto, o) {
    o = o || {};
    var tam = o.tam || 10, fuente = o.negrita ? "/F2" : "/F1";
    if (o.alinear === "derecha") x -= this.ancho(texto, tam, o.negrita);
    if (o.alinear === "centro") x -= this.ancho(texto, tam, o.negrita) / 2;
    this.pag.push("BT " + fuente + " " + n(tam) + " Tf " + hexRGB(o.color || "#121212") + " rg " + n(x) + " " + n(this.H - y - tam * 0.8) + " Td (" + escaparPDF(codificar(texto)) + ") Tj ET");
    return this;
  };
  PDF.prototype.rect = function (x, y, w, h, color, borde) {
    if (color) this.pag.push(hexRGB(color) + " rg " + n(x) + " " + n(this.H - y - h) + " " + n(w) + " " + n(h) + " re f");
    if (borde) this.pag.push(hexRGB(borde) + " RG 0.8 w " + n(x) + " " + n(this.H - y - h) + " " + n(w) + " " + n(h) + " re S");
    return this;
  };
  /* Rectángulo con esquinas redondeadas */
  PDF.prototype.caja = function (x, y, w, h, r, color, borde) {
    var k = 0.5523 * r, Y = this.H - y - h;
    var p = n(x + r) + " " + n(Y) + " m " + n(x + w - r) + " " + n(Y) + " l " +
      n(x + w - r + k) + " " + n(Y) + " " + n(x + w) + " " + n(Y + r - k) + " " + n(x + w) + " " + n(Y + r) + " c " +
      n(x + w) + " " + n(Y + h - r) + " l " +
      n(x + w) + " " + n(Y + h - r + k) + " " + n(x + w - r + k) + " " + n(Y + h) + " " + n(x + w - r) + " " + n(Y + h) + " c " +
      n(x + r) + " " + n(Y + h) + " l " +
      n(x + r - k) + " " + n(Y + h) + " " + n(x) + " " + n(Y + h - r + k) + " " + n(x) + " " + n(Y + h - r) + " c " +
      n(x) + " " + n(Y + r) + " l " +
      n(x) + " " + n(Y + r - k) + " " + n(x + r - k) + " " + n(Y) + " " + n(x + r) + " " + n(Y) + " c h";
    if (color && borde) this.pag.push(hexRGB(color) + " rg " + hexRGB(borde) + " RG 0.8 w " + p + " B");
    else if (color) this.pag.push(hexRGB(color) + " rg " + p + " f");
    else if (borde) this.pag.push(hexRGB(borde) + " RG 0.8 w " + p + " S");
    return this;
  };
  PDF.prototype.linea = function (x1, y1, x2, y2, color, grosor, punteada) {
    this.pag.push("q " + hexRGB(color || "#D9D4E6") + " RG " + n(grosor || 0.8) + " w " + (punteada ? "[3 3] 0 d " : "") +
      n(x1) + " " + n(this.H - y1) + " m " + n(x2) + " " + n(this.H - y2) + " l S Q");
    return this;
  };
  PDF.prototype.circulo = function (cx, cy, r, color) {
    var k = 0.5523 * r, Y = this.H - cy;
    this.pag.push(hexRGB(color) + " rg " + n(cx + r) + " " + n(Y) + " m " +
      n(cx + r) + " " + n(Y + k) + " " + n(cx + k) + " " + n(Y + r) + " " + n(cx) + " " + n(Y + r) + " c " +
      n(cx - k) + " " + n(Y + r) + " " + n(cx - r) + " " + n(Y + k) + " " + n(cx - r) + " " + n(Y) + " c " +
      n(cx - r) + " " + n(Y - k) + " " + n(cx - k) + " " + n(Y - r) + " " + n(cx) + " " + n(Y - r) + " c " +
      n(cx + k) + " " + n(Y - r) + " " + n(cx + r) + " " + n(Y - k) + " " + n(cx + r) + " " + n(Y) + " c f");
    return this;
  };
  /* Agrega una foto JPG (bytes) y devuelve su número para dibujarla */
  PDF.prototype.agregarImagen = function (bytes, ancho, alto) {
    this.imagenes.push({ bytes: bytes, w: ancho, h: alto });
    return this.imagenes.length - 1;
  };
  /* Dibuja la foto recortada para llenar el cuadro (como object-fit: cover) */
  PDF.prototype.imagen = function (i, x, y, w, h, radio) {
    var im = this.imagenes[i];
    var esc = Math.max(w / im.w, h / im.h), iw = im.w * esc, ih = im.h * esc;
    var ix = x + (w - iw) / 2, iy = y + (h - ih) / 2;
    var clip = n(x) + " " + n(this.H - y - h) + " " + n(w) + " " + n(h) + " re W n ";
    this.pag.push("q " + clip + n(iw) + " 0 0 " + n(ih) + " " + n(ix) + " " + n(this.H - iy - ih) + " cm /Im" + i + " Do Q");
    return this;
  };

  /* Arma el archivo final y lo devuelve como Blob */
  PDF.prototype.blob = function () {
    var partes = [], largo = 0, offsets = [];
    function bytesDe(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
    function poner(x) { var b = typeof x === "string" ? bytesDe(x) : x; partes.push(b); largo += b.length; }
    var nObj = 0;
    function abrir() { nObj++; offsets[nObj] = largo; poner(nObj + " 0 obj\n"); return nObj; }
    poner("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
    var self = this;
    var idPaginas = 2, idF1 = 3, idF2 = 4;
    nObj = 4;
    // 1 catálogo, 2 páginas, 3-4 fuentes
    offsets[1] = largo; poner("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    var idsImg = this.imagenes.map(function () { return 0; });
    var cuerpoFuentes = function (nombre) { return "<< /Type /Font /Subtype /Type1 /BaseFont /" + nombre + " /Encoding /WinAnsiEncoding >>"; };
    offsets[3] = largo; poner("3 0 obj\n" + cuerpoFuentes("Helvetica") + "\nendobj\n");
    offsets[4] = largo; poner("4 0 obj\n" + cuerpoFuentes("Helvetica-Bold") + "\nendobj\n");
    this.imagenes.forEach(function (im, i) {
      var id = abrir();
      idsImg[i] = id;
      poner("<< /Type /XObject /Subtype /Image /Width " + im.w + " /Height " + im.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + im.bytes.length + " >>\nstream\n");
      poner(im.bytes); poner("\nendstream\nendobj\n");
    });
    var recursos = "<< /Font << /F1 3 0 R /F2 4 0 R >>" + (this.imagenes.length ? " /XObject << " + idsImg.map(function (id, i) { return "/Im" + i + " " + id + " 0 R"; }).join(" ") + " >>" : "") + " >>";
    var idsPag = [];
    this.paginas.forEach(function (contenido) {
      var flujo = contenido.join("\n");
      var idC = abrir();
      poner("<< /Length " + flujo.length + " >>\nstream\n" + flujo + "\nendstream\nendobj\n");
      var idP = abrir();
      idsPag.push(idP);
      poner("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + self.W + " " + self.H + "] /Resources " + recursos + " /Contents " + idC + " 0 R >>\nendobj\n");
    });
    offsets[2] = largo; poner("2 0 obj\n<< /Type /Pages /Kids [" + idsPag.map(function (id) { return id + " 0 R"; }).join(" ") + "] /Count " + idsPag.length + " >>\nendobj\n");
    var xref = largo;
    var tabla = "xref\n0 " + (nObj + 1) + "\n0000000000 65535 f \n";
    for (var i = 1; i <= nObj; i++) tabla += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    poner(tabla + "trailer\n<< /Size " + (nObj + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
    return new Blob(partes, { type: "application/pdf" });
  };

  /* Carga una imagen (link) y la convierte en JPG para el PDF. fondo: color detrás de los PNG transparentes. */
  PDF.jpgDe = function (url, maxLado, fondo) {
    return new Promise(function (ok) {
      if (!url) return ok(null);
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () {
        try {
          var k = Math.min(1, (maxLado || 1400) / Math.max(img.naturalWidth, img.naturalHeight));
          var cv = document.createElement("canvas");
          cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
          var cx = cv.getContext("2d");
          cx.fillStyle = fondo || "#ffffff"; cx.fillRect(0, 0, cv.width, cv.height);
          cx.drawImage(img, 0, 0, cv.width, cv.height);
          var datos = atob(cv.toDataURL("image/jpeg", 0.82).split(",")[1]);
          var u = new Uint8Array(datos.length);
          for (var i = 0; i < datos.length; i++) u[i] = datos.charCodeAt(i);
          ok({ bytes: u, w: cv.width, h: cv.height });
        } catch (e) { ok(null); }
      };
      img.onerror = function () { ok(null); };
      img.src = url;
    });
  };

  TE.PDF = PDF;
})();
