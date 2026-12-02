/* categoria-extra.js · se carga DESPUÉS del script principal de cada categoría.
   Añade: cromos creados desde el admin (jugadores de campo sobre la camiseta del 20 aniversario, porteros sobre Images/portero-trasera.jpg; entrenadores desde Images/Entrenadores), contraseña propia por categoría, barra inferior solo para el propietario. */
(function(){
const OWN=()=>document.body.classList.contains("owner");
/* Páginas con el login nuevo (ventana con acceso de administrador, Jugadas y Pizarra): ese login manda; aquí no se sobrescribe. */
const PORT=typeof openLogin==="function";
let AUTH_EMAIL=CAT.email;try{AUTH_EMAIL=sessionStorage.getItem("em")||CAT.email}catch(e){}
if(AUTH_EMAIL===FBMAIL)document.body.classList.add("owner");
document.head.insertAdjacentHTML("beforeend","<style>body.edit:not(.owner) #adm{display:none!important}.cvf{display:inline-flex;gap:6px;align-items:center;background:#e9f0ff;border-radius:99px;padding:2px 4px 2px 12px;font-weight:600}.cvf button{padding:0 8px;border-radius:99px}.cvf.ed2{background:#ffd23f}.cvc img{aspect-ratio:auto;max-width:170px}.cvph{aspect-ratio:992/1072;max-width:170px}</style>");

/* ---------- Login antiguo (solo en páginas sin el login nuevo) ---------- */
if(!PORT){
window.fbLogin=async function(pw,em){const r=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+FBKEY,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:em||AUTH_EMAIL,password:pw,returnSecureToken:true})}),d=await r.json();
 if(!d.idToken)return false;idt=d.idToken;exp=Date.now()+(d.expiresIn-120)*1000;return true};
window.unlock=async function(){const p=(prompt("Contraseña de entrenador")||"").trim();if(!p)return;
 let ok=false,own=false;
 try{ok=await fbLogin(p,CAT.email);if(!ok){ok=own=await fbLogin(p,FBMAIL)}}catch(e){return alert("Error de conexión")}
 if(!ok)return alert("Contraseña incorrecta");
 AUTH_EMAIL=own?FBMAIL:CAT.email;PW=p;
 try{sessionStorage.setItem("adm","1");sessionStorage.setItem("pw",p);sessionStorage.setItem("em",AUTH_EMAIL)}catch(e){}
 document.body.classList.add("edit");document.body.classList.toggle("owner",own);render()};
const _se=window.setEdit;
window.setEdit=function(on){if(!on){document.body.classList.remove("owner");AUTH_EMAIL=CAT.email;try{sessionStorage.removeItem("em")}catch(e){}}_se(on)};
}

/* ---------- Calendario que llega de la sincronización (S.cfg) ---------- */
function cfg2(){const c=S.cfg;if(!c||CAT.me)return;
 Object.keys(T).forEach(k=>{if(k<100&&k!=99)delete T[k]});Object.keys(COD).forEach(k=>delete COD[k]);
 Object.assign(T,c.T||{});Object.assign(COD,c.COD||{});J.length=0;
 (c.R||[]).forEach((s,i)=>{const[d,p]=s.split("|");J.push({n:i+1,d:d.split("-").reverse().join("-"),p:p.split(",").map(x=>x.split("-").map(Number))})});
 ME=+Object.keys(COD).find(k=>String(COD[k])===String(c.equipo||CAT.equipo))||0}

/* ---------- Cromos de jugadores: nombre y número escritos sobre la camiseta (campo) o sobre la equipación de portero ---------- */
const POS={portero:"PORTERO",cierre:"CIERRE",ala:"ALA",pivot:"PÍVOT",entrenador:"ENTRENADOR"};
const BLANK="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const RAIZ=CROMOS_DIR.replace(/Cromos\/$/,"");                       // raíz de la web vista desde esta página (normalmente "../")
const rutaImg=p=>RAIZ+p.split("/").map(encodeURIComponent).join("/"); // "Images/Entrenadores/Ivan.jpg" -> URL

/* ===== Cromo = camiseta trasera 20 aniversario (jugadores de campo) ===== */
const BASE={img:null};let memo={};
const refresca=()=>{memo={};render()};
(function(){const r=[RAIZ+"Images/cromo-camiseta.jpg?v=4",RAIZ+"Cromos/camiseta-base.jpg",RAIZ+"Images/camiseta-base.jpg"];let n=0;const i=new Image();
 i.onload=()=>{BASE.img=i;refresca()};i.onerror=()=>{if(++n<r.length)i.src=r[n]};i.src=r[0]})();
/* ===== Cromo de portero = Images/cromo-portero.jpg (si no carga, se usa la camiseta de campo) ===== */
const BPOR={img:null};
(function(){const r=[RAIZ+"Images/cromo-portero.jpg?v=1",RAIZ+"Images/portero-trasera.jpg"];let n=0;const i=new Image();
 i.onload=()=>{BPOR.img=i;refresca()};i.onerror=()=>{if(++n<r.length)i.src=r[n]};i.src=r[0]})();
/* Tipografías (Google Fonts): nombre = Knewave (pincel deportivo), dorsal = Russo One. Se re-dibuja cuando terminan de cargar */
(function(){const l=document.createElement("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Knewave&family=Russo+One&family=Fredoka:wght@700&family=Montserrat:wght@800&display=swap";
 l.onload=()=>Promise.all([document.fonts.load('60px "Knewave"',"ABCÑÓ"),document.fonts.load('700 360px "Fredoka"',"0123456789"),document.fonts.load('800 100px "Montserrat"',"ABCÑÓ0123456789")]).then(refresca).catch(()=>{});
 document.head.appendChild(l)})();
/* Texto distinto del nombre en la camiseta (opcional): CAM_TXT["Ivan"]="I.BLASCO" */
const CAM_TXT=window.CAM_TXT||(window.CAM_TXT={});
/* Posiciones sobre la imagen escalada a 992 px de ancho (en la camiseta de campo, 992x1072).
   col = color del nombre; fill = relleno del dorsal; edge = línea exterior del dorsal; navy = sombra y línea interior del dorsal */
const CAM={out:640,
 nom:{font:'"Montserrat","Poppins","Arial Black",sans-serif',fw:"800",ls:.05,cx:518,base:318,cap:40,maxW:470,sx:1,skew:0,col:"#fff"},
 num:{font:'800 {s}px "Montserrat","Poppins","Arial Black",sans-serif',plain:1,cx:518,base:582,size:311,maxW:440,skew:0,fill:"#fff"}};
/* Portero: AJUSTA AQUÍ las posiciones y colores para portero-trasera.jpg (se escala a 992 px de ancho; el alto sale de sus proporciones).
   Ahora son una copia de los de la camiseta de campo: cx/base = centro y línea base del texto; cap/size = tamaño del nombre/dorsal. */
const CAMP={out:640,
 nom:{font:'"Montserrat","Poppins","Arial Black",sans-serif',fw:"800",ls:.05,cx:488,base:300,cap:40,maxW:400,sx:1,skew:0,col:"#502674",sh:"rgba(255,255,255,.0)"},
 num:{font:'800 {s}px "Montserrat","Poppins","Arial Black",sans-serif',plain:1,cx:488,base:548,size:311,maxW:360,skew:0,fill:"#502674",sh:"rgba(60,20,110,.18)"}};
function cromoImg(c){
 const por=!c.coach&&c.pos==="portero"&&!!BPOR.img,img=por?BPOR.img:BASE.img;
 if(!img)return BLANK;
 const Z=por?CAMP:CAM,W=992,H=Math.round(992*img.naturalHeight/img.naturalWidth);
 const key=JSON.stringify([c.id,c.name,c.num,c.coach,CAM_TXT[c.name]||"",por?"P2":"J4"]);
 if(memo[key])return memo[key];
 const k=Z.out/W,cv=document.createElement("canvas");cv.width=Z.out;cv.height=Math.round(H*k);
 const g=cv.getContext("2d");g.scale(k,k);g.drawImage(img,0,0,W,H);
 g.textAlign="center";g.textBaseline="alphabetic";g.lineJoin="round";
 /* Nombre: pincel condensado, con sombra suave; se encoge solo si es largo */
 const t=String(CAM_TXT[c.name]||c.name||"").toUpperCase();
 if(t){const n=Z.nom,fw=n.fw?n.fw+" ":"",ls=n.ls||0;let s=n.cap/(n.fw?.7:.74);g.font=fw+s+"px "+n.font;if("letterSpacing"in g)g.letterSpacing=(ls*s)+"px";const w=g.measureText(t).width*n.sx;if(w>n.maxW){s*=n.maxW/w;g.font=fw+s+"px "+n.font;if("letterSpacing"in g)g.letterSpacing=(ls*s)+"px"}
  g.save();g.translate(n.cx,n.base);g.transform(n.sx,0,n.skew*n.sx,1,0,0);
  g.fillStyle=n.col||"#fff";g.shadowColor=n.sh||"rgba(8,20,70,.6)";g.shadowBlur=5;g.shadowOffsetY=3;g.fillText(t,0,0);g.restore();if("letterSpacing"in g)g.letterSpacing="0px"}
 /* Dorsal: sombra, línea exterior, línea interior y relleno (doble línea como la camiseta) */
 const d=c.coach?"":String(c.num||"").trim();
 if(d){const n=Z.num;let s=n.size;g.font=n.font.replace("{s}",s);const w=g.measureText(d).width;if(w>n.maxW){s*=n.maxW/w;g.font=n.font.replace("{s}",s)}
  g.save();g.translate(n.cx,n.base);g.transform(1,0,n.skew,1,0,0);g.lineJoin="round";
  if(n.plain){g.fillStyle=n.fill||"#fff";g.shadowColor=n.sh||"rgba(5,15,60,.35)";g.shadowBlur=8;g.shadowOffsetY=4;g.fillText(d,0,0);g.restore();return memo[key]=cv.toDataURL("image/jpeg",.9)}
  g.fillStyle=n.navy;g.strokeStyle=n.navy;g.lineWidth=s*.06;g.fillText(d,14,14);g.strokeText(d,14,14);   // sombra
  g.strokeStyle=n.edge||"#fff";g.lineWidth=s*.075;g.strokeText(d,0,0);                                  // línea exterior
  g.strokeStyle=n.navy;g.lineWidth=s*.04;g.strokeText(d,0,0);                                            // línea interior
  g.fillStyle=n.fill||"#fff";g.fillText(d,0,0);g.restore()}
 return memo[key]=cv.toDataURL("image/jpeg",.9)}

/* Entrenador con imagen propia (c.img) -> se muestra tal cual; el resto se dibuja sobre la camiseta (portero: sobre portero-trasera.jpg) */
function buildCromos(){CROMOS.length=0;
 (S.cromos||[]).forEach(c=>CROMOS.push({file:"g_"+c.id,key:"g_"+c.id,name:c.name,num:c.num||"",pos:c.pos,coach:!!c.coach,src:(c.coach&&c.img)?rutaImg(c.img):cromoImg(c)}));
 CROMOS.sort((a,b)=>a.coach-b.coach||(a.pos==="portero"?0:1)-(b.pos==="portero"?0:1)||(+a.num||0)-(+b.num||0))}

/* ---------- Entrenadores: se eligen de Images/Entrenadores/<nombre>.jpg ---------- */
const ENT={list:null,started:false};
/* Lista los archivos de la carpeta con la API de GitHub (sin token si el repositorio es público; si no, usa el token guardado) */
async function cargaEnt(){
 if(ENT.started)return;ENT.started=true;
 let tk="";try{tk=localStorage.getItem("ghtk")||""}catch(e){}
 const heads=tk?[{Authorization:"Bearer "+tk},{}]:[{}];
 for(const d of ["Images","images"])for(const h of heads){
  try{const r=await fetch(`https://api.github.com/repos/${GH_USER}/${GH_REPO}/contents/${d}/Entrenadores`,{headers:h});
   if(!r.ok)continue;const a=await r.json();
   if(Array.isArray(a)){ENT.list=a.filter(f=>f.type==="file"&&/\.(jpe?g|png|webp)$/i.test(f.name)).map(f=>({name:f.name.replace(/\.[^.]+$/,""),path:f.path})).sort((x,y)=>x.name.localeCompare(y.name));break}
  }catch(e){}
  if(ENT.list)break}
 if(!ENT.list)ENT.list=[];
 render()}
const existe=u=>new Promise(ok=>{const i=new Image();i.onload=()=>ok(true);i.onerror=()=>ok(false);i.src=u});
/* Si no se puede listar la carpeta, se escribe el nombre y se busca el archivo */
async function buscaImg(nombre){
 const n=nombre.trim(),cap=n.charAt(0).toUpperCase()+n.slice(1).toLowerCase();
 for(const d of ["Images","images"])for(const nm of [...new Set([n,cap,n.toLowerCase()])])for(const e of [".jpg",".jpeg",".png",".webp"]){
  const p=`${d}/Entrenadores/${nm}${e}`;if(await existe(rutaImg(p)))return p}
 return ""}

/* ---------- Crear / editar / borrar ---------- */
let EDIT="",PRE=null;
function renameP(a,b){const i=S.pl.indexOf(a);if(i>-1)S.pl[i]=b;
 if(S.dn[a]!==undefined){S.dn[b]=S.dn[a];delete S.dn[a]}
 if(S.off&&S.off[a]){S.off[b]=S.off[a];delete S.off[a]}
 Object.values(S.m).forEach(m=>["g","gm"].forEach(f=>{if(m[f]&&m[f][a]!==undefined){m[f][b]=m[f][a];delete m[f][a]}}));
 S.pl.sort((p,q)=>p.localeCompare(q))}
function quitaP(a){const i=S.pl.indexOf(a);if(i>-1)S.pl.splice(i,1);delete S.dn[a];if(S.off)delete S.off[a]}
/* Jugadores nuevos: se crean con cromo por defecto (camiseta, posición Ala). Si es portero, se edita después. */
window.addP=function(){
 S.cromos=S.cromos||[];let k=0;
 document.getElementById("np").value.split(/[,\n]/).map(x=>x.trim()).filter(Boolean).forEach(x=>{
  const r=x.match(/^#?(\d{1,2})[\s.\-–]+(.+)$/),n=(r?r[2]:x).trim().replace(/[.$#\[\]\/]/g,"");if(!n)return;
  if(!S.pl.includes(n))S.pl.push(n);if(r)S.dn[n]=r[1];
  if(!S.cromos.some(c=>!c.coach&&c.name===n))S.cromos.push({id:Date.now().toString(36)+(k++),name:n,num:S.dn[n]||"",pos:"ala",coach:false})});
 S.pl.sort((a,b)=>a.localeCompare(b));save()};
window.cnPos=function(v){const co=v==="entrenador";document.getElementById("cn_pl").style.display=co?"none":"contents";document.getElementById("cn_co").style.display=co?"contents":"none"};
window.addCromo=async function(){
 const g=i=>{const e=document.getElementById(i);return e?e.value.trim():""},pos=g("cn_pos"),coach=pos==="entrenador";
 let name=g("cn_name").replace(/[.$#\[\]\/]/g,""),num=g("cn_num"),img="";
 if(coach){
  const cs=document.getElementById("cn_cs");
  if(cs){img=cs.value;name=cs.options[cs.selectedIndex]?cs.options[cs.selectedIndex].textContent:""}
  else{name=g("cn_ci").replace(/[.$#\[\]\/]/g,"");if(!name)return alert("Escribe el nombre del entrenador (el del archivo)");
   img=await buscaImg(name);if(!img)return alert("No encuentro Images/Entrenadores/"+name+".jpg en la web. Revisa el nombre del archivo.");name=img.split("/").pop().replace(/\.[^.]+$/,"")}
  if(!img)return alert("Elige un entrenador");
  num="";
 }else if(!name||num==="")return alert("Pon el nombre y, si es jugador, el número");
 S.cromos=S.cromos||[];
 if(coach&&S.cromos.some(z=>z.coach&&z.img===img&&z.id!==EDIT))return alert("Ese entrenador ya está añadido");
 const c=EDIT&&S.cromos.find(z=>z.id===EDIT);
 if(!c&&!coach&&PRE&&PRE.old&&name!==PRE.old)renameP(PRE.old,name);
 if(c){if(!c.coach&&!coach&&c.name!==name)renameP(c.name,name);
  if(!c.coach&&coach)quitaP(c.name);
  Object.assign(c,{name,num,pos,coach});if(coach)c.img=img;else delete c.img;delete c.foto}
 else S.cromos.push(Object.assign({id:Date.now().toString(36),name,num,pos,coach},coach?{img}:{}));
 if(!coach){if(!S.pl.includes(name)){S.pl.push(name);S.pl.sort((a,b)=>a.localeCompare(b))}S.dn[name]=num}
 EDIT="";PRE=null;save()};
window.editCromo=function(id){const c=(S.cromos||[]).find(x=>x.id===id);if(!c)return;EDIT=id;PRE=null;render();window.scrollTo({top:0,behavior:"smooth"})};
window.editPl=function(i){const p=S.pl[i];if(!p)return;const q=pn(p);
 const c=(S.cromos||[]).find(z=>!z.coach&&z.name===q.name);
 if(c){EDIT=c.id;PRE=null}else{EDIT="";PRE={old:p,name:q.name,num:q.num}}
 render();window.scrollTo({top:0,behavior:"smooth"})};
window.delP=function(i){const n=S.pl[i];if(!n)return;if(!confirm("¿Eliminar a "+n+" de la plantilla?"))return;
 const q=pn(n);
 (S.cromos||[]).filter(c=>!c.coach&&c.name===q.name).forEach(c=>{if(S.estado)delete S.estado["g_"+c.id]});
 S.cromos=(S.cromos||[]).filter(c=>c.coach||c.name!==q.name);
 delete S.dn[n];if(S.off)delete S.off[n];if(S.estado)delete S.estado["p_"+n];S.pl.splice(i,1);save()};
window.cancelCromo=function(){EDIT="";PRE=null;render()};
window.delCromo=function(id){const c=(S.cromos||[]).find(x=>x.id===id);if(!c||!confirm("¿Borrar el cromo de "+c.name+"?"))return;
 S.cromos=S.cromos.filter(x=>x.id!==id);if(EDIT===id)EDIT="";
 if(!c.coach)quitaP(c.name);if(S.estado)delete S.estado["g_"+id];save()};
function cromoForm(){
 const ec=EDIT?(S.cromos||[]).find(x=>x.id===EDIT):null,v=ec||(PRE?{name:PRE.name,num:PRE.num,pos:"ala"}:{name:"",num:"",pos:"ala"}),co=v.pos==="entrenador",mod=!!(ec||PRE);
 const opts=Object.keys(POS).map(k=>`<option value="${k}" ${v.pos===k?"selected":""}>${k==="pivot"?"Pívot":k[0].toUpperCase()+k.slice(1)}</option>`).join("");
 const picker=ENT.list&&ENT.list.length
  ?`<select id="cn_cs" aria-label="Entrenador">${ENT.list.map(e=>`<option value="${esc(e.path)}" ${v.img===e.path?"selected":""}>${esc(e.name)}</option>`).join("")}</select>`
  :`<input id="cn_ci" placeholder="Nombre del entrenador (como el archivo)" value="${esc(co?v.name:"")}" style="min-width:230px">`;
 const L=(S.cromos||[]).map(c=>`<span class="cvf ${c.id===EDIT?"ed2":""}">${esc(c.name)} ${c.coach?"· entrenador":"· "+esc(c.num)+" · "+esc(POS[c.pos]||c.pos)}<button onclick="editCromo('${c.id}')" aria-label="Editar">✎</button><button onclick="delCromo('${c.id}')" aria-label="Borrar">✕</button></span>`).join("");
 return`<div class="card"><h2 style="font-size:1.5rem;color:#0f2a6b">${ec?"Editar cromo":PRE?"Cromo de "+esc(PRE.name):"Crear cromo"}</h2>
 <div class="ed" style="display:flex"><span id="cn_pl" style="display:${co?"none":"contents"}"><input id="cn_name" placeholder="Nombre (sin apellido)" value="${esc(co?"":v.name)}"><input id="cn_num" class="g" type="number" min="0" max="99" placeholder="Nº" value="${esc(v.num)}"></span><span id="cn_co" style="display:${co?"contents":"none"}">${picker}</span><select id="cn_pos" onchange="cnPos(this.value)">${opts}</select></div>
 <div class="ed" style="display:flex"><button class="on" onclick="addCromo()">${mod?"💾 Guardar cambios":"＋ Crear cromo"}</button>${mod?'<button onclick="cancelCromo()">Cancelar</button>':""}</div>
 <small class="gap" style="display:block;margin-top:6px">Jugadores: el nombre y el número se escriben solos sobre Cromos/camiseta-base.jpg (porteros: sobre Images/portero-trasera.jpg). Entrenadores: se elige uno de Images/Entrenadores.</small>
 <div class="cvsum">${L||'<small class="gap">Aún no hay cromos.</small>'}</div></div>`}
/* Cuerpo técnico dentro de la pestaña Plantilla */
function cuerpoTecnico(){
 const l=CROMOS.filter(c=>c.coach);if(!l.length)return"";
 return`<div class="cvhd"><h2>Cuerpo técnico</h2></div>`+l.map(c=>{const id=c.key.slice(2);
  return`<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span style="display:flex;align-items:center;gap:12px"><img src="${c.src}" alt="Cromo de ${esc(c.name)}" style="width:56px;aspect-ratio:535/1000;object-fit:contain;border-radius:8px"><b>${esc(c.name)}</b><span class="gap">Entrenador</span></span><span style="display:flex;gap:8px"><button onclick="editCromo('${id}')">✎ Cambiar</button><button onclick="delCromo('${id}')">Quitar</button></span></div>`}).join("")}

/* ---------- Guardado en Firebase: si falla, se avisa (antes solo se veía en la barra del administrador) ---------- */
if(typeof push==="function"&&typeof fbTok==="function"&&FB){
 window.push=function(){clearTimeout(pt);setSt("Guardando…");
  pt=setTimeout(async()=>{
   try{const t=await fbTok(),raw=JSON.stringify(S);lastRaw=raw;
    const r=await fetch(FB+"/"+CAT.node+".json?auth="+t,{method:"PUT",body:JSON.stringify(raw)});
    if(r.ok){setSt("✓ Guardado");return}
    const m=(r.status===401||r.status===403)?"No se ha guardado: Firebase no permite escribir en «"+CAT.node+"». Hay que revisar las reglas.":"No se ha guardado (Firebase "+r.status+").";
    setSt("⚠ "+m);toast(m)
   }catch(e){const m=e===0?"La sesión ha caducado. Sal y vuelve a entrar para guardar.":"No se ha guardado: error de conexión.";setSt("⚠ "+m);toast(m)}
  },150)}}

/* ---------- Selector de goleador: cada camiseta lleva debajo una casilla con número y nombre legibles ---------- */
document.head.insertAdjacentHTML("beforeend","<style>#pickOv .pk-t{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;width:auto;height:auto;padding:0;background:none;border:0;border-radius:14px;box-shadow:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s}#pickOv .pk-t:active{transform:scale(.95)}#pickOv .pk-t .pk-i{flex:none;display:block;width:auto;height:auto;object-fit:contain;border-radius:12px;box-shadow:0 6px 18px #0009}#pickOv .pk-ph,#pickOv .pk-ball{display:grid;place-items:center;background:linear-gradient(160deg,#1d3a8a,#0a1a4d);border:2px solid #7aa9ff}#pickOv .pk-ph svg{width:55%;height:auto}#pickOv .pk-ball{font-size:5em;line-height:1;color:#fff}#pickOv .pk-b{display:flex;align-items:center;justify-content:center;gap:.4em;max-width:100%;padding:.18em .5em;background:#fff;border:3px solid #ffd23f;border-radius:.7em;box-shadow:0 .12em 0 #b8860b;color:#0a1a4d;overflow:hidden}#pickOv .pk-n{flex:none;display:grid;place-items:center;min-width:1.7em;height:1.7em;padding:0 .3em;border-radius:99px;background:#0f2a6b;color:#ffd23f;font:700 .8em/1 Fredoka,'Barlow Condensed',sans-serif}#pickOv .pk-m{min-width:0;font:800 1em/1.1 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pickOv .pk-o .pk-b{background:#e6eaf5;border-color:#9aa5c4;box-shadow:0 .12em 0 #6b7392}#pickOv .pk-o .pk-m{font-size:.7em;white-space:normal;text-align:center}</style>");
window.pickGol=function(j,h){
 closePick();
 const jug=jugList().filter(c=>cEst(c)==="convocado");
 const ov=document.createElement("div");ov.id="pickOv";
 if(FS&&innerHeight>innerWidth)ov.classList.add("rot");
 const tile=c=>`<button class="pk-c pk-t" ${c.extra?`data-p="${esc(c.pl)}"`:`data-f="${esc(c.file)}"`} aria-label="${esc(c.name)}">${c.extra?`<div class="pk-i pk-ph">${shirt(c.num,"#2f7bff")}</div>`:`<img class="pk-i" src="${cSrc(c)}" alt="">`}<div class="pk-b"><b class="pk-n">${esc(c.num||"–")}</b><span class="pk-m">${esc(c.name)}</span></div></button>`;
 ov.innerHTML=`<div class="pk-h">¿QUIÉN HA MARCADO?</div><div class="pk-g">${jug.map(tile).join("")}<button class="pk-c pk-t pk-o" data-o="1"><div class="pk-i pk-ball">⚽</div><div class="pk-b"><span class="pk-m">En propia puerta del rival</span></div></button></div><button class="pk-x">Cancelar</button>`;
 ov.onclick=e=>{const b=e.target.closest("button");
  if(b&&b.dataset.f)goalBy(j,h,b.dataset.f);
  else if(b&&b.dataset.p!==undefined)goalBy(j,h,"",b.dataset.p);
  else if(b&&b.dataset.o)goalBy(j,h,"");
  else if((b&&b.classList.contains("pk-x"))||e.target===ov)closePick()};
 document.body.appendChild(ov);fitPick();ov.querySelectorAll("img").forEach(i=>{if(!i.complete)i.onload=fitPick})};
/* Reparte las camisetas para que quepan todas con la casilla de nombre lo más grande posible */
window.fitPick=function(){const ov=document.getElementById("pickOv");if(!ov)return;ov.classList.toggle("rot",FS&&innerHeight>innerWidth);
 const g=ov.querySelector(".pk-g"),t=[...g.children],n=t.length,W=g.clientWidth,H=g.clientHeight,gap=Math.max(8,Math.min(W,H)*.02),ar=992/1072;
 const L=Math.max(5,...t.filter(b=>!b.classList.contains("pk-o")).map(b=>b.querySelector(".pk-m").textContent.length));
 const emW=.9+1.4+.4+L*.5;let best=null;
 for(let c=1;c<=n;c++){const r=Math.ceil(n/c),w=(W-gap*(c-1))/c,h=(H-gap*(r-1))/r,f=Math.min(w/emW,h*.17),ih=h-f*1.9-12;if(ih<=0)continue;
  const iw=Math.min(w,ih*ar),sc=f*iw;if(!best||sc>best.sc)best={c,w,h,f,iw,sc}}
 if(!best)best={c:n,w:W/n,h:H,f:12,iw:W/n,sc:0};
 g.style.gap=gap+"px";g.style.gridTemplateColumns=`repeat(${best.c},${Math.floor(best.w)}px)`;g.style.gridAutoRows=Math.floor(best.h)+"px";
 t.forEach(b=>{b.style.width=Math.floor(best.w)+"px";b.style.height=Math.floor(best.h)+"px";
  const i=b.querySelector(".pk-i");i.style.width=Math.floor(best.iw)+"px";i.style.height=Math.floor(best.iw/ar)+"px";
  if(i.classList.contains("pk-ball"))i.style.fontSize=Math.floor(best.iw*.4)+"px";
  b.querySelector(".pk-b").style.fontSize=Math.floor(best.f)+"px"})};

/* ---------- Enganche en render ---------- */
const _rn=window.render;
window.render=function(){cfg2();buildCromos();
 if(PORT)document.body.classList.toggle("owner",E()&&ACC===FBMAIL); // administrador del club: ve la barra completa
 _rn();
 if(!E())return;
 if(tab=="pla"){const a=document.getElementById("app");a.insertAdjacentHTML("afterbegin",cromoForm());a.insertAdjacentHTML("beforeend",cuerpoTecnico());cargaEnt();
  a.querySelectorAll('button[onclick^="delP("]').forEach(b=>{const m=b.getAttribute("onclick").match(/delP\((\d+)\)/);if(!m)return;const i=+m[1];
   const e=document.createElement("button");e.textContent="✎ Editar";e.setAttribute("onclick","editPl("+i+")");b.parentNode.insertBefore(e,b);
   const p=S.pl[i],c=p&&cromoFor(p),row=b.closest(".card"),sv=row&&row.querySelector("svg");
   if(c&&sv){const im=document.createElement("img");im.src=c.src;im.alt="";im.style.cssText="width:40px;aspect-ratio:992/1072;object-fit:contain;border-radius:5px";sv.replaceWith(im)}})}

 if(!PORT&&!OWN())document.getElementById("nav").insertAdjacentHTML("beforeend",'<button onclick="setEdit(false)"><span>🔓</span><span>Salir</span></button>')};
render();
})();