#!/usr/bin/env python3
"""Genera Categorias/Locales/<Categoría>.html (competición local de Torrejón de Ardoz).

Reutiliza el aspecto de las páginas de federados (cabecera, CSS, tarjetas, tabla, menú de categorías, acceso de
entrenadores) tomándolo de Categorias/InfantilA.html, pero con los datos de datos-local/<id>.json (Ayuntamiento)
y los resultados anotados por los entrenadores (local_res, scripts/local-manual.js).
Solo tiene Jornadas, Clasificación y Entrenadores. Están enlazadas desde local.html, app.html y la página de la escuela, y en el sitemap.

Uso:  python3 scripts/generar_locales.py
"""
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PLANTILLA = RAIZ / "Categorias" / "InfantilA.html"
SALIDA = RAIZ / "Categorias" / "Locales"
CATS = [("cadete", "Cadete", "Cadete"), ("infantil", "Infantil", "Infantil"), ("alevin", "Alevin", "Alevín"),
        ("benjamin", "Benjamin", "Benjamín"), ("prebenjamin", "Prebenjamin", "Prebenjamín")]

src = PLANTILLA.read_text(encoding="utf-8").replace("\r\n", "\n")
L = src.split("\n")


def linea(txt, desde=0):
    for i in range(desde, len(L)):
        if txt in L[i]:
            return i
    raise SystemExit("No encuentro en la plantilla: " + txt)


i_style_fin = linea("</style>")                       # fin del CSS
i_cat = linea("<script>const CAT=")                   # línea del objeto CAT (se sustituye)
i_bg = linea("(function(){const b=document.getElementById(\"bg\")")
i_menu = linea("(function(){const tt=document.getElementById(\"tt\")")
i_menu_fin = linea("})();", i_menu)
i_mlog = linea('<div id="mLog"')

# cabecera: de <!DOCTYPE> a </style>, sin title/description/canonical/og (se rehacen)
cab = L[: i_style_fin + 1]
cab = [x for x in cab if not re.search(r'<title>|name="description"|rel="canonical"|property="og:(title|description|url)"', x)]
cab = [x.replace('href="../', 'href="../../').replace('src="../', 'src="../../') for x in cab]
cab = [x.replace("Juncal_InfantilA", "Juncal_Local") for x in cab]

# modal de acceso (se copia tal cual hasta cerrar el bloque)
mlog = []
d = 0
for x in L[i_mlog:]:
    mlog.append(x)
    d += x.count("<div") - x.count("</div>")
    if d == 0:
        break
MLOG = "\n".join(mlog)

bg = L[i_bg]
menu = "\n".join(L[i_menu: i_menu_fin + 1])

JS = r'''
const CATL=__CATL__;
const $q=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const esJuncal=n=>/jun?cal/i.test(n||"");   // incluye la errata «Jucal» del Ayuntamiento
const ambos=p=>esJuncal(p.local)&&esJuncal(p.visitante);
const fmt=d=>{const s=new Date(d+"T12:00").toLocaleDateString("es-ES",{weekday:"short",day:"numeric",month:"short"}).replace(/\./g,"");return s[0].toUpperCase()+s.slice(1)};
const hoy=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Madrid"}).format(new Date());
const NURIA="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent("TORREJON DE ARDOZ - P.M. NURIA FERNANDEZ");
const esNuria=c=>/nuria/i.test(c||"");
const campoTxt=c=>{const m=String(c||"").match(/nuria[^\d]*(\d)/i);return esNuria(c)?"Nuria Fernández"+(m?" · Pab. "+m[1]:""):String(c||"")};
const campoUrl=c=>esNuria(c)?NURIA:"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(c);
let D=null,tab="jor",jn=1,jnAuto=true,PH=[],pi=0;
/* Fases del campeonato (p. ej. «Campeón de invierno» y «Liga de campeón»): la última es la vigente; las anteriores están en <id>-fase<k>.json.
   Los resultados del entrenador de la fase vigente se guardan aparte (<id>~f<n>) para no mezclarlos con los mismos cruces de la fase anterior. */
function CK(){return PH.length>1&&pi===PH.length-1?CATL.id+"~f"+PH.length:CATL.id}
function selFase(k){pi=k;D=PH[k];jnAuto=true;tab="jor";if(pi===PH.length-1)try{LM.apply(CK(),D.jornadas)}catch(e){}render()}   /* las fases cerradas solo muestran el dato oficial del Ayuntamiento: sin resultados provisionales */
function fasesHtml(){if(PH.length<2)return"";return`<div style="display:flex;gap:6px;margin:0 0 12px;flex-wrap:wrap">${PH.map((x,k)=>`<button onclick="selFase(${k})" style="flex:1;min-width:130px;padding:9px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.35);font-weight:700;font-size:14px;font-family:inherit;cursor:pointer;${k===pi?"background:#f7c600;color:#0b2a6b;border-color:#f7c600":"background:#fff;color:#0b2a6b;border-color:#fff"}">${k===PH.length-1?"▶ ":""}${esc(x.fase_nombre||("Fase "+(k+1)))}</button>`).join("")}</div>`}
const E=()=>!!(window.LM&&LM.canEdit());

const ZZ=`<span class="b zz" title="Descansa"><svg viewBox="0 0 24 24" width="62%" height="62%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg></span>`;
const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h};
const bd=n=>{const j=esJuncal(n),ini=j?"TJ":String(n).replace(/["“”']/g,"").split(/\s+/).filter(Boolean).map(w=>w[0]).join("").slice(0,2).toUpperCase();
 return`<span class="b" style="background:${j?"#2f7bff":`hsl(${hash(n)%360} 55% 38%)`}">${esc(ini)}${j?`<img src="../../Images/escudo.png" alt="" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">`:""}</span>`};

function oficial(p){return p.man===2?p.ig:(p.ga!=null&&!p.ini&&!p.man?[p.ga,p.gb]:null)}   // resultado que publicó el Ayuntamiento
function editor(p,n){
 if(!E()||!(esJuncal(p.local)||esJuncal(p.visitante)))return"";
 const of=oficial(p),t=p.man===2?"Corregir o quitar la corrección":of?"Corregir según el acta":(p.ga!=null?"Corregir":"Anotar")+" resultado";
 return`<div class="ed edl"><button type="button" class="edb" data-n="${n}" data-l="${esc(p.local)}" data-v="${esc(p.visitante)}" data-a="${p.ga!=null?p.ga:""}" data-b="${p.gb!=null?p.gb:""}" data-of="${of?of.join(","):""}" data-co="${p.man===2?1:0}">✎ ${t}</button></div>`}

function card(p,n,i){
 const me=esJuncal(p.local)||esJuncal(p.visitante),pl=p.ga!=null;
 let pill="",rc="";
 if(me&&pl&&!ambos(p)){const g=esJuncal(p.local)?p.ga-p.gb:p.gb-p.ga;rc=g>0?"rw":g<0?"rl":"rd";pill=g>0?`<span class="pill w">VICTORIA</span>`:g<0?`<span class="pill l">DERROTA</span>`:`<span class="pill d">EMPATE</span>`}
 const mid=pl?`${p.ga} - ${p.gb}`:(p.hora||"–:–");
 return`<div class="card ${me?"me":""} ${rc}" style="--i:${Math.min(i,12)}"><div class="top"><span>${me?`<b>Jornada ${n}</b> · <span class="dt">${fmt(p.fecha)}${p.hora?" · "+esc(p.hora)+" h":""}</span>`:fmt(p.fecha)+(p.hora?" · "+esc(p.hora)+" h":"")}</span>${pill}</div>`+
 `<div class="mt"><div class="tm">${bd(p.local)}${esc(p.local)}</div><div class="sc ${pl?"":"t"}">${mid}</div><div class="tm r">${bd(p.visitante)}${esc(p.visitante)}</div></div>`+
 `${p.man===2?`<div class="cbn"><b>⚠️ Resultado corregido con el acta del club</b><span>Ayuntamiento publicó: <b>${p.ig[0]} - ${p.ig[1]}</b> &nbsp;→&nbsp; Acta: <b>${p.ga} - ${p.gb}</b></span><small>Se retira sola cuando el Ayuntamiento cambie su resultado.</small></div>`:""}<div class="meta">${p.campo?`<span>📍 <a target="_blank" rel="noopener" href="${campoUrl(p.campo)}">${esc(campoTxt(p.campo))}</a></span>`:""}${!p.hora&&!pl?"<span>⏳ Hora por confirmar</span>":""}${p.man===2?"":p.man?`<span title="Resultado anotado por el club; se sustituye por el oficial cuando el Ayuntamiento lo publique">✍️ Anotado por el club</span>`:""}</div>`+
 `${editor(p,n)}</div>`}

function descanso(j){
 if(!j.descansa)return"";const f=j.partidos[0]?j.partidos[0].fecha:"";
 return`<div class="card rest ${esJuncal(j.descansa)?"me":""}"><div class="top"><span><b>Jornada ${j.n}</b>${f?` · <span class="dt">${fmt(f)}</span>`:""}</span></div><div class="tm">${ZZ} ${esc(j.descansa)} descansa esta jornada</div></div>`}

function jsel(J,k){const j=J[k];
 return`<div class="jsel"><button aria-label="Jornada anterior" ${k<=0?"disabled":""} onclick="jn=${k>0?J[k-1].n:j.n};jnAuto=false;render()">‹</button><select aria-label="Elegir jornada" onchange="jn=+this.value;jnAuto=false;render()">${J.map(x=>{const f=x.partidos[0]?x.partidos[0].fecha:"";return`<option value="${x.n}" ${x.n===j.n?"selected":""}>Jornada ${x.n}${f?" · "+f.slice(8)+"/"+f.slice(5,7):""}${x.n===actual()?" · actual":""}</option>`}).join("")}</select><button aria-label="Jornada siguiente" ${k>=J.length-1?"disabled":""} onclick="jn=${k<J.length-1?J[k+1].n:j.n};jnAuto=false;render()">›</button></div>`}
function actual(){const t=hoy(),h=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Madrid",hour:"2-digit",minute:"2-digit"}).format(new Date()),w=new Date(t+"T12:00:00Z"),dw=w.getUTCDay();w.setUTCDate(w.getUTCDate()-((dw+6)%7)-(dw===1&&h<"08:00"?7:0));const c=w.toISOString().slice(0,10),p=D.jornadas.find(j=>j.partidos.some(x=>x.fecha>=c));return(p||D.jornadas[D.jornadas.length-1]||{n:1}).n}

function vistaJor(){
 const J=D.jornadas;if(!J.length)return`<div class="empty">Todavía no hay jornadas publicadas para esta categoría.</div>`;
 if(jnAuto)jn=actual();
 const k=Math.max(0,J.findIndex(x=>x.n===jn)),j=J[k];
 const ps=[...j.partidos].sort((a,b)=>(esJuncal(b.local+b.visitante)-esJuncal(a.local+a.visitante))||(a.fecha+(a.hora||"99")).localeCompare(b.fecha+(b.hora||"99")));
 return jsel(J,k)+ps.map((p,i)=>card(p,j.n,i)).join("")+descanso(j)}

function vistaCla(){
 const C=D.clasificacion||[];
 if(!C.length)return`<div class="empty">La clasificación todavía no está publicada para esta categoría.</div>`;
 const R=window.LM&&LM.clas?LM.clas(D):{filas:C,ajustes:[]};
 return`<table><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>DG</th><th>Pts</th></tr>${R.filas.map(f=>`<tr class="${esJuncal(f.equipo)?"me":""}"><td>${f.pos}</td><td>${esc(f.equipo)}${f.aj?" *":""}</td><td>${f.pj}</td><td>${f.g}</td><td>${f.e}</td><td>${f.p}</td><td>${f.gf}</td><td>${f.gc}</td><td>${f.dg>0?"+":""}${f.dg}</td><td><b>${f.pts}</b></td></tr>`).join("")}</table>`+
 (R.ajustes.length?`<div class="cnt"><b>⚠️ Clasificación ajustada por el club con el acta</b><br>${R.ajustes.map(a=>`Jornada ${a.j}: ${esc(a.local)} ${a.club[0]}-${a.club[1]} ${esc(a.visitante)} · el Ayuntamiento publicó <b>${a.of[0]}-${a.of[1]}</b>`).join("<br>")}<br><small>Las filas con * están ajustadas. Se corrige sola cuando el Ayuntamiento cambie ese resultado.</small></div>`:"")}

function setTb(){const tb=document.getElementById("topbar"),sp=document.getElementById("tbsp");if(tb&&sp&&tb.offsetHeight>0)sp.style.height=(tb.offsetHeight+4)+"px"}
function render(){
 document.body.classList.toggle("edit",E());
 const tabs=[["jor","🗓 Jornadas"]];if(D&&((D.clasificacion||[]).length||PH.length>1))tabs.push(["cla","🏆 Clasificación"]);
 if(!tabs.some(t=>t[0]===tab))tab="jor";
 tabs.push(E()?["out","🔓 Salir"]:["log","🔒 Entrenadores"]);
 const SH={jor:"Jornadas",cla:"Clasif.",log:"Entrenadores",out:"Salir"};
 const nv=document.getElementById("nav");nv.style.setProperty("--c",Math.ceil(tabs.length/2));
 nv.innerHTML=tabs.map(([k,l])=>{const ic=l.split(" ")[0],oc=k=="log"?"unlock()":k=="out"?"LM.logout()":`tab='${k}';if(tab=='jor')jnAuto=true;render()`;
  return`<button class="${tab==k?"on":""}${k=="out"?" out":""}" onclick="${oc}"><span>${ic}</span><span>${SH[k]}</span></button>`}).join("");
 const app=document.getElementById("app");
 if(!D){app.innerHTML=`<div class="empty">${esc(MSG||"Cargando…")}</div>`}
 else app.innerHTML=fasesHtml()+(tab=="cla"?vistaCla():vistaJor())+`<p class="gap" style="text-align:center;margin:18px 0">Datos del <a href="https://deportes.ayto-torrejon.es/campeonatos-locales" target="_blank" rel="noopener" style="color:#fff;font-weight:700">Ayuntamiento de Torrejón de Ardoz</a>${D.actualizado?" · actualizado "+esc(new Date(D.actualizado).toLocaleString("es-ES",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Madrid"})):""}</p>`;
 setTb()}
let MSG="";
addEventListener("resize",setTb);

/* ===== Acceso de entrenadores de la competición local (cuenta local@torrejonjuncal.es) ===== */
function unlock(){if(E())return;$q("#lgCat").textContent=CATL.nombre+" · competición local";$q("#lgErr").hidden=true;$q("#mLog").hidden=false;setTimeout(()=>$q("#lgPw").focus(),50)}
$q("#lgX").onclick=()=>{$q("#mLog").hidden=true};
$q("#mLog").addEventListener("click",e=>{if(e.target.id==="mLog")$q("#mLog").hidden=true});
$q("#lgTog").onclick=e=>{e.preventDefault();const a=$q("#lgAdm");a.hidden=!a.hidden;$q("#lgTog").textContent=a.hidden?"Entrar con correo de entrenador":"Entrar con la contraseña de local"};
$q("#fLog").onsubmit=async ev=>{
 ev.preventDefault();
 const pw=$q("#lgPw").value.trim(),mail=$q("#lgAdm").hidden?"local@torrejonjuncal.es":$q("#lgMail").value.trim(),b=$q("#lgGo");
 if(!pw||!mail)return;
 b.disabled=true;b.textContent="Entrando…";
 let ok=false,er=false;try{ok=await LM._signIn(mail,pw)}catch(e){er=true}
 b.disabled=false;b.textContent="Entrar";
 if(!ok){const x=$q("#lgErr");x.textContent=er?"No se pudo conectar. Revisa tu conexión.":"Contraseña incorrecta.";x.hidden=false;return}
 $q("#lgPw").value="";$q("#mLog").hidden=true;LM.onchange&&LM.onchange()};

/* Anotar o corregir resultado de un partido de Juncal. Si el Ayuntamiento ya lo publicó, la corrección (con el acta) se ve en la jornada y en la
   clasificación mientras el Ayuntamiento siga publicando ese mismo resultado; si lo cambia, vuelve a lo oficial. */
document.getElementById("app").addEventListener("click",e=>{
 const b=e.target.closest(".edb");if(!b)return;const r=b.parentElement,of=b.dataset.of?b.dataset.of.split(",").map(Number):null,co=b.dataset.co==="1";
 r.innerHTML=`<form class="edf" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;width:100%"><span style="flex:1 1 100%;font-weight:600">${esc(b.dataset.l)} - ${esc(b.dataset.v)}</span>${of?`<span style="flex:1 1 100%;font-size:.88rem;color:#92400e">El Ayuntamiento publicó <b>${of[0]}-${of[1]}</b>. Si el acta dice otra cosa, anótala: se verá en la jornada y en la clasificación hasta que el Ayuntamiento lo corrija.</span>`:""}<input class="g" type="number" min="0" max="99" inputmode="numeric" required value="${esc(b.dataset.a)}" aria-label="Goles local"><b>-</b><input class="g" type="number" min="0" max="99" inputmode="numeric" required value="${esc(b.dataset.b)}" aria-label="Goles visitante"><button type="submit" class="on">Guardar</button>${(co||(!of&&b.dataset.a!==""))?`<button type="button" class="q">${co?"Quitar corrección":"Quitar"}</button>`:""}<button type="button" class="c">✕</button><em class="er" style="color:#b91c1c;flex:1 1 100%" hidden></em></form>`;
 const f=r.querySelector("form"),er=r.querySelector(".er"),ins=f.querySelectorAll("input");ins[0].focus();
 const guardar=async(ga,gb)=>{try{
   if(of&&ga!==null&&ga===of[0]&&gb===of[1]){ga=null;gb=null}   // igual que el oficial: no hay nada que corregir
   await LM.save(CK(),+b.dataset.n,b.dataset.l,b.dataset.v,ga,gb,of);LM.apply(CK(),D.jornadas);render()}
  catch(x){er.hidden=false;er.textContent=x.message==="permiso"?"No se pudo guardar: la cuenta no tiene permiso (reglas de Firebase).":x.message==="sesión"?"La sesión ha caducado: vuelve a entrar.":"No se pudo guardar. Revisa la conexión."}};
 f.onsubmit=ev=>{ev.preventDefault();guardar(parseInt(ins[0].value,10),parseInt(ins[1].value,10))};
 const q=f.querySelector(".q");if(q)q.onclick=()=>guardar(null,null);
 f.querySelector(".c").onclick=()=>render()});

/* ===== Carga de datos ===== */
render();
const listo=new Promise(r=>document.readyState==="complete"?r():addEventListener("load",r,{once:true}));
fetch("../../datos-local/"+CATL.id+".json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>listo.then(()=>d)).then(d=>{
 const n=+d.fase_anteriores||0;
 return Promise.all(Array.from({length:n},(_,i)=>fetch("../../datos-local/"+CATL.id+"-fase"+(i+1)+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null))).then(ar=>{PH=[...ar.filter(Boolean),d];pi=PH.length-1;D=d;render();
 try{LM.onchange=()=>render();LM.load().then(()=>{LM.apply(CK(),D.jornadas);render()}).catch(()=>{});LM.restore().then(()=>render()).catch(()=>{})}catch(e){}})
}).catch(()=>{MSG="Los datos de esta categoría todavía no se han cargado.";render()});
'''

PIE_MENU = menu
# menú de categorías: solo las 5 páginas locales y «Ir al inicio» a la portada
L_LIST = "[" + ",".join('["%s","%s"]' % (f, n) for _, f, n in CATS) + "]"
PIE_MENU = re.sub(r"const L=\[.*?\];", "const L=" + L_LIST + ";", PIE_MENU, count=1, flags=re.S)
ESMOVIL = 'const esMovil=()=>{try{const u=navigator.userAgentData;if(u&&typeof u.mobile==="boolean")return u.mobile}catch(e){}return /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent)};\n'
ENAPP = r'''const jbFrom=(()=>{try{const r=document.referrer||"",o=location.origin;if(r.indexOf(o)===0){const p=r.slice(o.length).split(/[?#]/)[0];if(p==="/app.html")sessionStorage.setItem("jb_from","app");else if(p==="/"||p==="/index.html")sessionStorage.setItem("jb_from","index")}return sessionStorage.getItem("jb_from")||""}catch(e){return ""}})();
const enApp=()=>{try{if(jbFrom)return jbFrom==="app";return !!(window.Capacitor&&((Capacitor.isNativePlatform&&Capacitor.isNativePlatform())||(Capacitor.Plugins&&Capacitor.Plugins.FirebaseMessaging)))||(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true}catch(e){return false}};''' + "\n"
PIE_MENU = ESMOVIL + ENAPP + PIE_MENU.replace("volverTop()", 'location.href=enApp()?"../../app.html":"../../index.html"')
PIE_MENU = PIE_MENU.replace('"Cambiar de categoría"', '"Cambiar de categoría local"')

SALIDA.mkdir(parents=True, exist_ok=True)
for cid, fichero, nombre in CATS:
    titulo = "%s · Competición local · Torrejón Juncal" % nombre
    head = list(cab)
    # <title> y robots justo tras el charset (no se indexan por ahora)
    k = next(i for i, x in enumerate(head) if 'name="viewport"' in x)
    url = "https://torrejonjuncal.es/Categorias/Locales/%s.html" % fichero
    desc = "%s en la competición local de fútbol sala de Torrejón de Ardoz: jornadas, resultados, horarios, pabellones y clasificación. Torrejón Juncal, temporada 2026-27." % nombre
    head[k + 1:k + 1] = ["<title>%s</title>" % titulo, '<meta name="description" content="%s">' % desc, '<link rel="canonical" href="%s">' % url,
                         '<meta property="og:title" content="%s">' % titulo, '<meta property="og:description" content="%s">' % desc, '<meta property="og:url" content="%s">' % url,
                         '<meta property="og:image" content="https://torrejonjuncal.es/Images/og-juncal.jpg">', "<style>.cbn{margin-top:10px;background:#fef3c7;border:2px solid #f59e0b;border-radius:12px;padding:8px 12px;color:#78350f;display:flex;flex-direction:column;gap:2px;font-size:.95rem}.cbn b{font-weight:800}.cbn span{font-size:1.05rem}.cbn small{font-size:.8rem;opacity:.85}.cnt{margin:12px 4px;background:#fef3c7;border:2px solid #f59e0b;border-radius:12px;padding:10px 12px;color:#78350f;font-size:.92rem}#app table{font-size:.84rem}#app th,#app td{padding:9px 5px}#app td:nth-child(2){padding-left:8px}</style>"]
    topbar = ('<div id="bg" aria-hidden="true"><i></i><i></i><i></i><i></i></div>\n<div id="topbar">\n <div class="dock">\n'
              '  <div id="tt" class="brand" aria-label="Torrejón Juncal %s local. Pulsa para cambiar de categoría">\n'
              '   <img class="logo" src="../../Images/escudo.png" alt="Torrejón Juncal">\n'
              '   <b class="cn">%s LOCAL</b>\n   <span class="arr" aria-hidden="true"></span>\n  </div>\n  <nav id="nav"></nav>\n </div>\n</div>' % (nombre.upper(), nombre.upper()))
    html = "\n".join(head) + "\n</head>\n<body>\n" + topbar + '\n<div class="wrap">\n<div id="tbsp"></div>\n<main id="app"></main>\n</div>\n' + \
        MLOG + "\n<script>\n" + bg + "\n</script>\n" + \
        '<script src="../../scripts/local-manual.js"></script>\n<script>' + \
        JS.replace("__CATL__", '{"id":"%s","nombre":"%s"}' % (cid, nombre)) + "\n" + PIE_MENU + "\n</script>\n</body>\n</html>\n"
    (SALIDA / (fichero + ".html")).write_text(html, encoding="utf-8")
    print("OK", SALIDA / (fichero + ".html"), len(html))
