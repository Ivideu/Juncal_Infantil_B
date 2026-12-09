// scripts/webpush-suscribir.mjs — suscribe los móviles/navegadores de la PWA (app.html) a los temas de avisos.
// Cada dispositivo guarda en la base de datos  webpush/<token> = {t:"id1,id2,…", ts}  (equipos elegidos).
// Aquí se compara con lo ya aplicado (campo s) y se suscribe / desuscribe a juncal-<id> con la API de FCM.
// Va ANTES de los pasos que envían avisos, para que un dispositivo nuevo ya los reciba.
const { FCM_SERVICE_ACCOUNT } = process.env;
if (!FCM_SERVICE_ACCOUNT) { console.log("Sin FCM_SERVICE_ACCOUNT: nada que hacer"); process.exit(0); }
const FB = "https://juncal-f0b64-default-rtdb.europe-west1.firebasedatabase.app";
const sa = JSON.parse(FCM_SERVICE_ACCOUNT);
const b64u = b => Buffer.from(b).toString("base64url");
const { createSign } = await import("node:crypto");
const now = Math.floor(Date.now() / 1000);
const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
const body = b64u(JSON.stringify({ iss: sa.client_email, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  scope: "https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email" }));
const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(sa.private_key, "base64url");
const o = await (await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${sig}` }) })).json();
if (!o.access_token) { console.error("OAuth:", JSON.stringify(o)); process.exit(1); }
const T = o.access_token, q = "?access_token=" + T;
const all = await (await fetch(`${FB}/webpush.json${q}`)).json() || {};
const toks = Object.keys(all);
console.log(toks.length, "dispositivos web registrados");
const lista = s => new Set(String(s || "").split(",").filter(Boolean));
const add = {}, del = {}, borrar = [];   // tema -> [tokens]
const caducado = Date.now() - 120 * 864e5;
for (const k of toks) {
  const r = all[k]; if (!r || typeof r.t !== "string" || (r.ts || 0) < caducado) { borrar.push(k); continue; }
  const want = lista(r.t), have = lista(r.s);
  for (const id of want) if (!have.has(id)) (add[id] ||= []).push(k);
  for (const id of have) if (!want.has(id)) (del[id] ||= []).push(k);
}
const invalidos = new Set();
async function lote(op, id, tokens) {
  for (let i = 0; i < tokens.length; i += 1000) {
    const part = tokens.slice(i, i + 1000);
    const r = await fetch(`https://iid.googleapis.com/iid/v1:${op}`, { method: "POST",
      headers: { Authorization: `Bearer ${T}`, "Content-Type": "application/json", access_token_auth: "true" },
      body: JSON.stringify({ to: "/topics/" + (id === "pruebas" ? "pruebas" : "juncal-" + id), registration_tokens: part }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error(op, id, r.status, JSON.stringify(j)); continue; }
    (j.results || []).forEach((x, n) => { if (x && x.error) { if (/NOT_FOUND|INVALID/.test(x.error)) invalidos.add(part[n]); else console.error(op, id, x.error); } });
  }
}
for (const [id, t] of Object.entries(add)) await lote("batchAdd", id, t);
for (const [id, t] of Object.entries(del)) await lote("batchRemove", id, t);
for (const k of toks) {
  if (borrar.includes(k) || invalidos.has(k)) { await fetch(`${FB}/webpush/${encodeURIComponent(k)}.json${q}`, { method: "DELETE" }); continue; }
  const r = all[k]; if (r.s === r.t) continue;
  await fetch(`${FB}/webpush/${encodeURIComponent(k)}.json${q}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: r.t }) });
}
console.log("Suscripciones nuevas:", Object.values(add).reduce((a, x) => a + x.length, 0), "· bajas:", Object.values(del).reduce((a, x) => a + x.length, 0), "· borrados:", borrar.length + invalidos.size);
