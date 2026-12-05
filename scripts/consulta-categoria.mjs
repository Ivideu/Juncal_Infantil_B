// Solo lectura: muestra el calendario y los partidos del equipo propio de una categoría tal como están en Firebase
const FB = "https://juncal-f0b64-default-rtdb.europe-west1.firebasedatabase.app";
const { FBKEY, FBMAIL, FBPASS } = process.env; const id = process.env.CAT || "aficionado-a";
const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FBKEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: FBMAIL, password: FBPASS, returnSecureToken: true }) });
const tok = (await r.json()).idToken; if (!tok) { console.error("login fallido"); process.exit(1); }
const raw = await (await fetch(`${FB}/cat-${id}.json?auth=${tok}`)).json();
const S = typeof raw === "string" ? JSON.parse(raw) : raw; const cfg = S.cfg;
const me = +Object.keys(cfg.COD).find(i => cfg.COD[i] === cfg.equipo);
console.log("equipo propio id", me, cfg.T[me]);
cfg.R.forEach((s, i) => { const [d, p] = s.split("|"); const par = p.split(",").find(x => x.split("-").map(Number).includes(me)); console.log("J" + (i + 1), d, "pares-juncal:", par || "—"); });
console.log("--- partidos guardados del equipo propio");
for (const [k, m] of Object.entries(S.m || {})) { const [j, h] = k.split("_").map(Number); const par = (cfg.R[j - 1] || "").split("|")[1]?.split(",").find(x => x.startsWith(h + "-")); if (par && par.split("-").map(Number).includes(me)) console.log(k, par, "d=" + m.d, "t=" + m.t, "res=" + m.h + "-" + m.a, "acta=" + (m.ac ? "sí" : "no")); }
console.log("--- tamaños (bytes) de cada nodo y parte de actas");
for (const n of ["juncal","cat-aficionado-a","cat-aficionado-b","cat-juvenil-a","cat-juvenil-b","cat-cadete-a","cat-cadete-b","cat-infantil-a","cat-alevin-a","cat-alevin-b","local_res"]) {
  const t = await (await fetch(`${FB}/${n}.json?auth=${tok}`)).text(); let ac = 0, claves = "";
  try { let o = JSON.parse(t); if (typeof o === "string") o = JSON.parse(o); for (const m of Object.values(o.m || {})) if (m && m.ac) ac += JSON.stringify(m.ac).length;
    claves = Object.entries(o).map(([k, v]) => k + ":" + JSON.stringify(v).length).sort((a, b) => b.split(":")[1] - a.split(":")[1]).slice(0, 6).join(" "); } catch {}
  console.log("TAM", n, t.length, "actas", ac, "|", claves);
}
