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
