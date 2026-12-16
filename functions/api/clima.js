/* =========================================================
   Pronóstico del clima para "Mi viaje" (Cloudflare Pages Function).
   Responde en /api/clima?lat=21.04&lon=-86.88 con un resumen por día.
   Los datos son de MET Norway (api.met.no, licencia CC BY 4.0), que
   permite uso comercial si cada consulta se identifica y se guarda en
   caché: por eso pasa por aquí y no directo desde el navegador.
   ========================================================= */
const IDENTIFICACION = "TravelExpertGT/1.0 (+https://travelexpertgt.com)";
const CACHE_SEGUNDOS = 3 * 60 * 60; // MET pide al menos 3 horas fuera de los países nórdicos

function json(cuerpo, estado, extra) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" }, extra || {})
  });
}

/* Agrupa el pronóstico por hora en días (hora local aproximada por la longitud) */
export function resumir(data, lon) {
  const offset = Math.round(Number(lon) / 15) * 3600 * 1000;
  const dias = {};
  const serie = (data && data.properties && data.properties.timeseries) || [];
  for (const t of serie) {
    const local = new Date(Date.parse(t.time) + offset);
    const fecha = local.toISOString().slice(0, 10), hora = local.getUTCHours();
    const det = (t.data && t.data.instant && t.data.instant.details) || {};
    const d = dias[fecha] || (dias[fecha] = { fecha, max: -99, min: 99, lluvia: 0, simbolo: "", horaSimbolo: 99 });
    if (typeof det.air_temperature === "number") {
      d.max = Math.max(d.max, det.air_temperature);
      d.min = Math.min(d.min, det.air_temperature);
    }
    const h1 = t.data && t.data.next_1_hours, h6 = t.data && t.data.next_6_hours;
    if (h1 && h1.details) d.lluvia += h1.details.precipitation_amount || 0;
    else if (h6 && h6.details && hora % 6 === 0) d.lluvia += h6.details.precipitation_amount || 0;
    // El ícono del día: el más cercano al mediodía
    const s = (h6 && h6.summary && h6.summary.symbol_code) || (h1 && h1.summary && h1.summary.symbol_code);
    if (s && Math.abs(hora - 12) < Math.abs(d.horaSimbolo - 12)) { d.simbolo = s; d.horaSimbolo = hora; }
  }
  return Object.values(dias)
    .filter((d) => d.max > -99 && d.simbolo)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((d) => ({ fecha: d.fecha, max: Math.round(d.max), min: Math.round(d.min), lluvia: Math.round(d.lluvia * 10) / 10, simbolo: d.simbolo }))
    .slice(0, 10);
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const lat = Number(url.searchParams.get("lat")), lon = Number(url.searchParams.get("lon"));
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json({ error: "Coordenadas no válidas" }, 400);
  const la = lat.toFixed(2), lo = lon.toFixed(2);
  const clave = new Request("https://clima.travelexpert/" + la + "," + lo);
  let cache = null;
  try { cache = caches.default; const guardado = await cache.match(clave); if (guardado) return guardado; } catch (e) { cache = null; }

  let r;
  try {
    r = await fetch("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" + la + "&lon=" + lo, {
      headers: { "User-Agent": IDENTIFICACION, "Accept": "application/json" },
      cf: { cacheTtl: CACHE_SEGUNDOS, cacheEverything: true }
    });
  } catch (e) { return json({ error: "Sin conexión con el servicio del clima" }, 502); }
  if (!r.ok) return json({ error: "El servicio del clima respondió " + r.status }, 502);

  const res = json({ fuente: "MET Norway", dias: resumir(await r.json(), lo) }, 200, { "Cache-Control": "public, max-age=" + CACHE_SEGUNDOS });
  if (cache) { try { await cache.put(clave, res.clone()); } catch (e) {} }
  return res;
}
