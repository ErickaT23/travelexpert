/* Cloudflare Pages Function (middleware de la carpeta /paquete): /paquete/?id=...
   La página del paquete se arma en el navegador, pero WhatsApp, Facebook y Google leen solo el HTML.
   Esta función pone en ese HTML el nombre, el precio desde y la foto de cada paquete, para que el link
   se vea con su propia vista previa. Si algo falla, la página sale igual con la vista previa general. */

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const IMAGEN_GENERAL = "/web/img/compartir.jpg";

function fecha(iso) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return DIAS[f.getUTCDay()] + " " + d + " " + MESES[m - 1] + " " + a;
}
function dinero(n, m) {
  const v = (+n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return (m === "GTQ" ? "Q" : (m || "USD") + " ") + v;
}

/* Textos de la vista previa a partir de la copia pública del paquete */
export function metas(v, origen) {
  const grupo = v.tipo === "grupo";
  const partes = [];
  if (grupo) partes.push("Salida en grupo" + (v.salida ? " el " + fecha(v.salida) : ""));
  else partes.push("Paquete");
  if (+v.noches) partes.push(v.noches + (+v.noches === 1 ? " noche" : " noches"));
  if (+v.desde) partes.push("Desde " + dinero(v.desde, v.moneda) + " por persona");
  let descripcion = partes.join(" · ") + ".";
  if (v.frase) descripcion += " " + v.frase;
  let imagen = String(v.foto || "");
  if (/^\/[^\/]/.test(imagen)) imagen = origen + imagen;
  if (!/^https:\/\//.test(imagen)) imagen = origen + IMAGEN_GENERAL;
  return {
    titulo: (v.titulo || "Viaje") + " | Travel Expert",
    descripcion: descripcion.slice(0, 280),
    imagen,
    url: origen + "/paquete/?id=" + encodeURIComponent(v.slug || "")
  };
}

async function leerConfig(ctx, url) {
  const r = await ctx.env.ASSETS.fetch(new URL("/compartido/js/config.js", url));
  const t = await r.text();
  return { pid: (t.match(/projectId:\s*"([^"]+)"/) || [])[1], key: (t.match(/apiKey:\s*"([^"]+)"/) || [])[1] };
}

export async function onRequest(ctx) {
  const res = await ctx.next();
  if (ctx.request.method !== "GET") return res;
  try {
    const url = new URL(ctx.request.url);
    const slug = url.searchParams.get("id");
    if (!slug || !(res.headers.get("content-type") || "").includes("text/html") || typeof HTMLRewriter === "undefined") return res;
    const { pid, key } = await leerConfig(ctx, url);
    if (!pid || !key) return res;
    const doc = await fetch("https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(pid) +
      "/databases/(default)/documents/paquetes/" + encodeURIComponent(slug) + "?key=" + encodeURIComponent(key),
      { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!doc.ok) return res;
    const json = (await doc.json())?.fields?.json?.stringValue;
    if (!json) return res;
    const v = JSON.parse(json);
    if (!v.visible) return res;
    const m = metas(v, url.origin);
    const poner = (valor) => ({ element(e) { e.setAttribute("content", valor); } });
    return new HTMLRewriter()
      .on("title", { element(e) { e.setInnerContent(m.titulo); } })
      .on('meta[name="description"]', poner(m.descripcion))
      .on('meta[property="og:title"]', poner(m.titulo))
      .on('meta[property="og:description"]', poner(m.descripcion))
      .on('meta[property="og:image"]', poner(m.imagen))
      .on('meta[property="og:image:alt"]', poner(v.titulo || "Travel Expert"))
      .on('meta[name="twitter:title"]', poner(m.titulo))
      .on('meta[name="twitter:description"]', poner(m.descripcion))
      .on('meta[name="twitter:image"]', poner(m.imagen))
      .on('meta[name="twitter:image:alt"]', poner(v.titulo || "Travel Expert"))
      .on("head", { element(e) { e.append('<meta property="og:url" content="' + m.url.replace(/"/g, "&quot;") + '"><link rel="canonical" href="' + m.url.replace(/"/g, "&quot;") + '">', { html: true }); } })
      .transform(res);
  } catch (e) {
    return res;
  }
}
