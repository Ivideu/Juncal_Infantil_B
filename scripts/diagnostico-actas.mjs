// DIAGNÓSTICO DE SOLO LECTURA: lee de la RFFM los partidos de la última jornada jugada y, de cada acta,
// goles y tarjetas de los jugadores. NO escribe en Firebase ni toca ninguna página: solo imprime y deja un JSON.
import fs from "node:fs";
const cfg = JSON.parse(fs.readFileSync("scripts/categorias.json", "utf8"));
const SOLO = process.env.SOLO || "";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, json) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "es-ES,es;q=0.9", Accept: json ? "application/json" : "text/html,*/*", Referer: "https://www.rffm.es/" }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return json ? await r.json() : await r.text();
      console.log("  HTTP", r.status, url);
      if (r.status === 404) return null;
    } catch (e) { console.log("  error", String(e).slice(0, 100)); }
    await sleep(1500 * (i + 1));
  }
  return null;
}
// Extrae el objeto "game":{...} del HTML de la página del acta (recorrido de llaves respetando textos)
function extraeGame(html) {
  const k = html.indexOf('"game":{'); if (k < 0) return null;
  let i = k + 7, d = 0, s = false, e = false;
  for (let j = i; j < html.length; j++) {
    const c = html[j];
    if (s) { if (e) e = false; else if (c === "\\") e = true; else if (c === '"') s = false; continue; }
    if (c === '"') s = true; else if (c === "{") d++; else if (c === "}" && --d === 0) { try { return JSON.parse(html.slice(i, j + 1)); } catch { return null; } }
  }
  return null;
}
const AMON = { "100": "amarilla", "101": "roja" };
const out = [], resumen = [];
for (const cat of cfg.categorias.filter(c => c.grupo && (!SOLO || c.id === SOLO))) {
  console.log(`\n=== ${cat.nombre} (grupo ${cat.grupo}) ===`);
  let ult = 0, partidos = [];
  for (let n = 1; n <= 40; n++) {
    const d = await get(`https://www.rffm.es/api/results?idGroup=${cat.grupo}&round=${n}`, true);
    if (!d || !Array.isArray(d.partidos) || !d.partidos.length) break;
    if (d.partidos.some(p => String(p.acta_cerrada) === "1")) { ult = n; partidos = d.partidos; }
    await sleep(400);
  }
  if (!ult) { console.log("  sin jornadas jugadas"); continue; }
  console.log(`  jornada anterior: ${ult} (${partidos.length} partidos)`);
  for (const p of partidos) {
    const etq = `${p.Nombre_equipo_local} ${p.Goles_casa}-${p.Goles_visitante} ${p.Nombre_equipo_visitante}`;
    if (String(p.acta_cerrada) !== "1" || !p.codacta) { console.log(`  - ${etq}: sin acta cerrada`); continue; }
    let g = null, usada = "";
    for (const q of [`temporada=22&grupo=${cat.grupo}`, `grupo=${cat.grupo}`, ""]) {
      const html = await get(`https://www.rffm.es/acta-partido/${p.codacta}${q ? "?" + q : ""}`, false);
      g = html && extraeGame(html); if (g) { usada = q; break; }
    }
    if (!g) { console.log(`  - ${etq}: NO se pudo leer el acta ${p.codacta}`); resumen.push({ cat: cat.nombre, partido: etq, ok: false }); continue; }
    const ev = (arr, lado) => (arr || []).map(x => `${x.nombre_jugador} ${x.minuto}'`);
    const tj = [...(g.tarjetas_equipo_local || []).map(x => ({ ...x, lado: "local" })), ...(g.tarjetas_equipo_visitante || []).map(x => ({ ...x, lado: "visitante" }))];
    const gl = [...(g.goles_equipo_local || []).map(x => ({ ...x, lado: "local" })), ...(g.goles_equipo_visitante || []).map(x => ({ ...x, lado: "visitante" }))];
    console.log(`  - ${etq} [acta ${p.codacta}, url: ?${usada || "sin parámetros"}]`);
    console.log(`      goles: ${gl.map(x => `${x.nombre_jugador} ${x.minuto}'${x.tipo_gol === "102" ? " (p.p.)" : ""}`).join("; ") || "ninguno"}`);
    console.log(`      tarjetas: ${tj.map(x => `${AMON[x.codigo_tipo_amonestacion] || "tipo " + x.codigo_tipo_amonestacion}${x.segunda_amarilla === "1" ? " (2ª amarilla)" : ""} ${x.nombre_jugador} ${x.minuto}'`).join("; ") || "ninguna"}`);
    resumen.push({ cat: cat.nombre, partido: etq, ok: true, goles: gl.length, amarillas: tj.filter(x => x.codigo_tipo_amonestacion === "100").length, rojas: tj.filter(x => x.codigo_tipo_amonestacion === "101").length });
    out.push({ cat: cat.id, jornada: ult, codacta: p.codacta, local: g.equipo_local, visitante: g.equipo_visitante, goles_local: g.goles_local, goles_visitante: g.goles_visitante,
      goles: gl.map(x => ({ lado: x.lado, codjugador: x.codjugador, nombre: x.nombre_jugador, minuto: x.minuto, propia_puerta: x.tipo_gol === "102" })),
      tarjetas: tj.map(x => ({ lado: x.lado, codjugador: x.codjugador, nombre: x.nombre_jugador, minuto: x.minuto, tipo: AMON[x.codigo_tipo_amonestacion] || x.codigo_tipo_amonestacion, segunda_amarilla: x.segunda_amarilla === "1" })),
      jugadores: { local: (g.jugadores_equipo_local || []).map(x => ({ cod: x.codjugador, dorsal: x.dorsal, nombre: x.nombre_jugador, portero: x.portero === "1" })), visitante: (g.jugadores_equipo_visitante || []).map(x => ({ cod: x.codjugador, dorsal: x.dorsal, nombre: x.nombre_jugador, portero: x.portero === "1" })) } });
    await sleep(800);
  }
}
fs.mkdirSync("diagnostico-actas", { recursive: true });
fs.writeFileSync("diagnostico-actas/actas.json", JSON.stringify(out, null, 1));
const okN = resumen.filter(r => r.ok).length;
console.log(`\n##### RESUMEN: ${okN} de ${resumen.length} actas leídas · ${resumen.reduce((a, r) => a + (r.goles || 0), 0)} goles · ${resumen.reduce((a, r) => a + (r.amarillas || 0), 0)} amarillas · ${resumen.reduce((a, r) => a + (r.rojas || 0), 0)} rojas`);
resumen.filter(r => r.rojas).forEach(r => console.log(`  ROJA en ${r.cat}: ${r.partido}`));
if (SOLO !== "" || true) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY || "/dev/null", `### Diagnóstico de actas\n${okN} de ${resumen.length} actas leídas\n`);
