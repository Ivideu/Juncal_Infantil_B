/* Vista 3D de la pizarra táctica (Three.js). Se carga bajo demanda desde pizarra.html.
   Pista en metros: x 0..40 (largo), y 0..20 (ancho) -> en 3D x, z. Los jugadores son figuras articuladas
   con ciclo de carrera, giro hacia donde corren o hacia el balón y golpeo al pasar/chutar. */
(()=>{
"use strict";
const W=40,H=20,M=1.6;
let T,R,scene,cam,sun,ready=false,camName="aerea",linesG,lastRef=null,lastSig="",lastT=0,clock=0;
const items=new Map(),tcache={},mcache={};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

const CAMS={
  aerea:{label:"Aérea",pos:[20,31,17.2],look:[20,0,10.2],fov:38,up:[0,0,-1]},
  perspectiva:{label:"Perspectiva (tras la portería)",pos:[-9,6.5,10],look:[15,0,10],fov:54,up:[0,1,0]},
  lateral:{label:"Lateral (banda)",pos:[20,16.5,36],look:[20,0,10],fov:46,up:[0,1,0]}
};

const mat=(c,o={})=>{const k=c+"|"+(o.r??.8)+"|"+(o.e??0);return mcache[k]||(mcache[k]=new T.MeshStandardMaterial({color:c,roughness:o.r??.8,metalness:0,emissive:o.e??0}))};
function canvasTex(w,h,fn,srgb=true){
  const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);
  const t=new T.CanvasTexture(c);if(srgb&&T.SRGBColorSpace)t.colorSpace=T.SRGBColorSpace;t.anisotropy=R?Math.min(8,R.capabilities.getMaxAnisotropy()):1;return t;
}

/* ---------- escena fija ---------- */
function courtTexture(){
  const k=50,w=Math.round((W+2*M)*k),h=Math.round((H+2*M)*k);
  return canvasTex(w,h,(c)=>{
    const px=v=>(v+M)*k;
    c.fillStyle="#12306f";c.fillRect(0,0,w,h);
    c.fillStyle="#2b69b7";c.fillRect(px(0),px(0),W*k,H*k);
    c.fillStyle="rgba(255,255,255,.05)";for(let i=0;i<8;i+=2)c.fillRect(px(i*5),px(0),5*k,H*k);
    c.strokeStyle="#fff";c.lineWidth=.09*k;c.lineCap="round";c.strokeRect(px(0),px(0),W*k,H*k);
    const L=(a,b,d,e)=>{c.beginPath();c.moveTo(px(a),px(b));c.lineTo(px(d),px(e));c.stroke()};
    const A=(x,y,r,a,b)=>{c.beginPath();c.arc(px(x),px(y),r*k,a,b);c.stroke()};
    L(20,0,20,H);A(20,10,3,0,Math.PI*2);
    A(0,8.5,6,-Math.PI/2,0);A(0,11.5,6,0,Math.PI/2);L(6,8.5,6,11.5);
    A(40,8.5,6,Math.PI,Math.PI*1.5);A(40,11.5,6,Math.PI/2,Math.PI);L(34,8.5,34,11.5);
    A(0,0,.25,0,Math.PI/2);A(40,0,.25,Math.PI/2,Math.PI);A(0,20,.25,-Math.PI/2,0);A(40,20,.25,Math.PI,Math.PI*1.5);
    c.fillStyle="#fff";[[20,10,.14],[6,10,.14],[34,10,.14],[10,10,.1],[30,10,.1]].forEach(([x,y,r])=>{c.beginPath();c.arc(px(x),px(y),r*k,0,7);c.fill()});
  });
}
function netTex(){
  return tcache.net||(tcache.net=canvasTex(64,64,(c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle="rgba(255,255,255,.75)";c.lineWidth=3;c.strokeRect(0,0,w,h)}));
}
function makeGoal(gw,gh,gd){
  /* boca hacia +x; la red se extiende hacia -x */
  const g=new T.Group(),white=mat(0xffffff,{r:.4}),pr=.045;
  const post=(x,z)=>{const m=new T.Mesh(new T.CylinderGeometry(pr,pr,gh,10),white);m.position.set(x,gh/2,z);m.castShadow=true;g.add(m)};
  post(0,-gw/2);post(0,gw/2);
  const bar=(len,x,y,z,ax)=>{const m=new T.Mesh(new T.CylinderGeometry(pr,pr,len,10),white);m.position.set(x,y,z);if(ax==="z")m.rotation.x=Math.PI/2;if(ax==="x")m.rotation.z=Math.PI/2;m.castShadow=true;g.add(m)};
  bar(gw,0,gh,0,"z");bar(gw,-gd,gh*.55,0,"z");bar(gw,-gd,.03,0,"z");
  [-gw/2,gw/2].forEach(z=>{bar(gd,-gd/2,gh*.78,z,"x");bar(gd,-gd/2,.03,z,"x")});
  const nm=(rx,ry)=>{const t=netTex().clone();t.needsUpdate=true;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide,depthWrite:false,opacity:.9})};
  const back=new T.Mesh(new T.PlaneGeometry(gw,gh*.55+ .0),nm(Math.round(gw/.12),Math.round(gh*.55/.12)));
  back.rotation.y=Math.PI/2;back.position.set(-gd,gh*.275,0);back.scale.set(1,1,1);g.add(back);
  const top=new T.Mesh(new T.PlaneGeometry(gd,gw),nm(Math.round(gd/.12),Math.round(gw/.12)));
  top.rotation.x=-Math.PI/2;top.position.set(-gd/2,gh*.9,0);top.rotation.z=0;g.add(top);
  [-gw/2,gw/2].forEach(z=>{const s=new T.Mesh(new T.PlaneGeometry(gd,gh*.8),nm(Math.round(gd/.12),Math.round(gh*.8/.12)));s.position.set(-gd/2,gh*.4,z);g.add(s)});
  return g;
}
function buildScene(){
  scene=new T.Scene();scene.background=new T.Color(0x0c1633);
  scene.add(new T.HemisphereLight(0xffffff,0x8a93a8,.95));
  sun=new T.DirectionalLight(0xffffff,.75);sun.position.set(6,32,-4);sun.target.position.set(20,0,10);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  const sc=sun.shadow.camera;sc.left=-32;sc.right=32;sc.top=26;sc.bottom=-26;sc.near=5;sc.far=80;sun.shadow.bias=-.0006;
  scene.add(sun,sun.target);
  const ground=new T.Mesh(new T.PlaneGeometry(140,110),mat(0xb48f63,{r:.95}));
  ground.rotation.x=-Math.PI/2;ground.position.set(20,-.02,10);ground.receiveShadow=true;scene.add(ground);
  const court=new T.Mesh(new T.PlaneGeometry(W+2*M,H+2*M),new T.MeshStandardMaterial({map:courtTexture(),roughness:.55,metalness:0}));
  court.rotation.x=-Math.PI/2;court.position.set(20,0,10);court.receiveShadow=true;scene.add(court);
  /* porterías */
  const gl=makeGoal(3,2,1);gl.position.set(0,0,10);scene.add(gl);
  const gr=makeGoal(3,2,1);gr.position.set(40,0,10);gr.rotation.y=Math.PI;scene.add(gr);
  /* gradas */
  const m1=mat(0x1d2029),m2=mat(0x383e4c),st=new T.Group();
  for(const s of[-1,1])for(let i=0;i<6;i++){
    const b=new T.Mesh(new T.BoxGeometry(56,.5*(i+1),1.4),i%2?m1:m2);
    b.position.set(20,.25*(i+1),10+s*(H/2+M+2.2+i*1.4));b.receiveShadow=true;st.add(b);
  }
  for(const s of[-1,1])for(let i=0;i<6;i++){
    const b=new T.Mesh(new T.BoxGeometry(1.4,.5*(i+1),H+2*M+10),i%2?m1:m2);
    b.position.set(20+s*(W/2+M+2.2+i*1.4),.25*(i+1),10);st.add(b);
  }
  scene.add(st);
  linesG=new T.Group();scene.add(linesG);
  cam=new T.PerspectiveCamera(40,1.86,.1,300);
}

/* ---------- elementos ---------- */
const TEAM={
  j:{shirt:0xffd23f,shorts:0x0b2a6f,sock:0xffd23f,num:"#0b2a6f",hair:0x2b1b10},
  r:{shirt:0xd62828,shorts:0xf4f4f4,sock:0xd62828,num:"#ffffff",hair:0x111111},
  gj:{shirt:0x1fb77a,shorts:0x052e1f,sock:0x052e1f,num:"#052e1f",hair:0x5a3a1c,gk:1},
  gr:{shirt:0x8b3fd0,shorts:0x2a1048,sock:0x2a1048,num:"#ffffff",hair:0x8a5a2b,gk:1}
};
const SKIN=[0xf0c29c,0xd9a37c,0xb97d56,0x8d5a3b];
function numTex(n,col){
  const k=n+"|"+col;
  return tcache[k]||(tcache[k]=canvasTex(128,128,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle=col;c.font="800 "+(String(n).length>2?66:96)+"px system-ui,sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText(n,w/2,h/2+4)}));
}
function tagTex(n){
  const k="tag|"+n;
  return tcache[k]||(tcache[k]=canvasTex(128,64,(c,w,h)=>{c.clearRect(0,0,w,h);c.font="800 52px system-ui,sans-serif";c.textAlign="center";c.textBaseline="middle";c.lineWidth=9;c.strokeStyle="rgba(0,0,0,.85)";c.fillStyle="#fff";c.strokeText(n,w/2,h/2+3);c.fillText(n,w/2,h/2+3)}));
}
function limb(r1,r2,len,m){const g=new T.CylinderGeometry(r1,r2,len,10);const s=new T.Mesh(g,m);s.position.y=-len/2;s.castShadow=true;return s}
function makePlayer(t,seed){
  const tm=TEAM[t],skin=mat(SKIN[seed%SKIN.length],{r:.7}),sh=mat(tm.shirt),sr=mat(tm.shorts),so=mat(tm.sock),shoe=mat(0x15171c,{r:.5});
  const root=new T.Group(),U={};
  const upper=new T.Group();upper.position.y=.8;root.add(upper);U.upper=upper;
  const torso=new T.Mesh(new T.CapsuleGeometry(.15,.3,6,12),sh);torso.scale.z=.72;torso.position.y=.3;torso.castShadow=true;upper.add(torso);
  const waist=new T.Mesh(new T.CylinderGeometry(.155,.15,.2,14),sr);waist.scale.z=.74;waist.position.y=.02;waist.castShadow=true;upper.add(waist);
  const head=new T.Mesh(new T.SphereGeometry(.115,16,12),skin);head.position.y=.73;head.castShadow=true;upper.add(head);U.head=head;
  const hair=new T.Mesh(new T.SphereGeometry(.123,16,10,0,Math.PI*2,0,Math.PI*.58),mat(tm.hair,{r:.9}));hair.position.y=.74;hair.rotation.x=-.25;hair.castShadow=true;upper.add(hair);
  const nose=new T.Mesh(new T.SphereGeometry(.02,6,6),skin);nose.position.set(0,.72,.115);upper.add(nose);
  const neck=new T.Mesh(new T.CylinderGeometry(.045,.05,.08,8),skin);neck.position.y=.63;upper.add(neck);
  const back=new T.Mesh(new T.PlaneGeometry(.24,.24),new T.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  back.rotation.y=Math.PI;back.position.set(0,.34,-.112);upper.add(back);U.back=back;
  /* brazos */
  [-1,1].forEach(d=>{
    const arm=new T.Group();arm.position.set(d*.205,.52,0);upper.add(arm);
    arm.add(limb(.05,.042,.27,tm.gk?sh:sh));
    const el=new T.Group();el.position.y=-.27;arm.add(el);
    el.add(limb(.04,.034,.25,tm.gk?sh:skin));
    const hd=new T.Mesh(new T.SphereGeometry(.045,8,8),tm.gk?mat(0xffffff):skin);hd.position.y=-.27;hd.castShadow=true;el.add(hd);
    U[d<0?"armL":"armR"]=arm;U[d<0?"elL":"elR"]=el;
  });
  /* piernas */
  [-1,1].forEach(d=>{
    const leg=new T.Group();leg.position.set(d*.095,.8,0);root.add(leg);
    leg.add(limb(.075,.062,.26,sr));
    const th2=limb(.06,.055,.16,skin);th2.position.y=-.26-.08;leg.add(th2);
    const kn=new T.Group();kn.position.y=-.4;leg.add(kn);
    kn.add(limb(.05,.042,.4,so));
    const ft=new T.Mesh(new T.BoxGeometry(.1,.07,.23),shoe);ft.position.set(0,-.42,.05);ft.castShadow=true;kn.add(ft);
    U[d<0?"legL":"legR"]=leg;U[d<0?"knL":"knR"]=kn;
  });
  const tag=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false}));tag.scale.set(.62,.31,1);tag.position.y=1.95;root.add(tag);U.tag=tag;
  root.scale.setScalar(1.3);
  root.userData=U;return root;
}
function makeBall(){
  const tx=canvasTex(128,64,(c,w,h)=>{c.fillStyle="#fff";c.fillRect(0,0,w,h);c.fillStyle="#1a1a1a";
    for(let i=0;i<8;i++)for(let j=0;j<3;j++){const x=(i+ (j%2?.5:0))*w/8+8,y=h*(j+.5)/3;c.beginPath();for(let a=0;a<5;a++){const an=-Math.PI/2+a*Math.PI*2/5;c.lineTo(x+Math.cos(an)*9,y+Math.sin(an)*9)}c.fill()}});
  const m=new T.Mesh(new T.SphereGeometry(.14,18,14),new T.MeshStandardMaterial({map:tx,roughness:.5}));m.castShadow=true;m.position.y=.14;
  const g=new T.Group();g.add(m);g.userData={ball:m};return g;
}
function makeCone(){
  const g=new T.Group(),c=new T.Mesh(new T.ConeGeometry(.15,.34,16),mat(0xfb7a1c));c.position.y=.17;c.castShadow=true;g.add(c);
  const b=new T.Mesh(new T.CylinderGeometry(.19,.19,.02,16),mat(0xfb7a1c));b.position.y=.01;g.add(b);
  const w=new T.Mesh(new T.CylinderGeometry(.088,.1,.07,16),mat(0xffffff));w.position.y=.19;g.add(w);return g;
}

function stateFor(it){
  let st=items.get(it.id);
  if(st&&st.t!==it.t){scene.remove(st.obj);items.delete(it.id);st=null}
  if(!st){
    let obj;
    if(it.t==="ball")obj=makeBall();else if(it.t==="cone")obj=makeCone();
    else if(it.t==="goal")obj=makeGoal(3,1.3,.8);
    else obj=makePlayer(it.t,it.id);
    scene.add(obj);
    st={t:it.t,obj,x:it.x,y:it.y,ang:null,ph:Math.random()*6,kick:0,nk:null,sp:0};items.set(it.id,st);
  }
  return st;
}
function setNum(st,it){
  const key=String(it.n??"");if(st.nk===key)return;st.nk=key;
  const U=st.obj.userData,tm=TEAM[it.t];
  U.back.material.map=numTex(key,tm.num);U.back.material.needsUpdate=true;U.back.visible=!!key;
  U.tag.material.map=tagTex(key);U.tag.material.needsUpdate=true;U.tag.visible=!!key;
}

/* ---------- líneas (pases, desplazamientos, conducciones) ---------- */
const LC={pass:0xffffff,run:0xffffff,drib:0xffd23f,free:0x7dd3fc};
function wavy(a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,n=Math.max(4,Math.ceil(len/.1)),nx=-dy/len,ny=dx/len,o=[];
  for(let i=0;i<=n;i++){const t=i/n,d=t*len,tp=Math.min(1,d/.7,(len-d)/.7),off=Math.sin(d/.85*Math.PI*2)*.24*Math.max(0,tp);o.push([a[0]+dx*t+nx*off,a[1]+dy*t+ny*off])}
  return o;
}
function dashes(p,on,off){
  const out=[];let cur=[p[0]],draw=true,left=on;
  for(let i=1;i<p.length;i++){
    let a=p[i-1],b=p[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),pos=0;
    while(len-pos>1e-6){
      const step=Math.min(left,len-pos);pos+=step;left-=step;const q=[a[0]+(b[0]-a[0])*pos/len,a[1]+(b[1]-a[1])*pos/len];
      if(draw)cur.push(q);
      if(left<=1e-6){if(draw){out.push(cur);cur=[]}else cur=[q];draw=!draw;left=draw?on:off}
    }
  }
  if(draw&&cur.length>1)out.push(cur);
  return out;
}
function ribbon(path,w,color,y){
  const pos=[],idx=[];
  for(let i=0;i<path.length;i++){
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    pos.push(path[i][0]-dz*w/2,y,path[i][1]+dx*w/2,path[i][0]+dz*w/2,y,path[i][1]-dx*w/2);
    if(i)idx.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i);
  }
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  return new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
}
function arrow(b,an,color,y){
  const h=.7,v=[b[0],y,b[1]];[-.45,.45].forEach(d=>v.push(b[0]-Math.cos(an+d)*h,y,b[1]-Math.sin(an+d)*h));
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.setIndex([0,1,2]);
  return new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
}
function buildLines(lines){
  while(linesG.children.length){const m=linesG.children.pop();m.geometry&&m.geometry.dispose();m.material&&m.material.dispose()}
  lines.forEach(l=>{
    const p=l.pts;if(!p||p.length<2)return;const col=LC[l.k]||0xffffff,y=.03;
    let path=l.k==="drib"?wavy(p[0],p[p.length-1]):p;
    if(l.k==="run")dashes(path,.5,.36).forEach(s=>s.length>1&&linesG.add(ribbon(s,.2,col,y)));
    else linesG.add(ribbon(path,.2,col,y));
    if(l.k!=="free"){const a=p[0],b=p[p.length-1];linesG.add(arrow(b,Math.atan2(b[1]-a[1],b[0]-a[0]),col,y))}
  });
}

/* ---------- animación ---------- */
const angDiff=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
function pose(st,speed,dt){
  const U=st.obj.userData,amp=clamp(speed/4.2,0,1),run=speed>.15;
  if(run)st.ph+=speed*dt/1.9*Math.PI*2*.9;
  st.sp+=(amp-st.sp)*Math.min(1,dt*14);const a=st.sp,s=Math.sin(st.ph),c=Math.cos(st.ph);
  const kick=st.kick>0?st.kick/.4:0;let kr=0,kk=0;
  if(st.kick>0){const k=1-kick;kr=k<.35?(k/.35)*.7:-1.5*Math.sin(clamp((k-.35)/.65,0,1)*Math.PI*.9);kk=k<.35?.8*(k/.35):.4}
  U.legL.rotation.x=-s*.95*a;U.legR.rotation.x=s*.95*a+(st.kick>0?kr:0);
  U.knL.rotation.x=Math.max(0,c)*1.15*a+.04;U.knR.rotation.x=Math.max(0,-c)*1.15*a+.04+(st.kick>0?kk:0);
  U.armL.rotation.x=s*.85*a;U.armR.rotation.x=-s*.85*a;
  U.armL.rotation.z=.12;U.armR.rotation.z=-.12;
  U.elL.rotation.x=-(.25+.9*a);U.elR.rotation.x=-(.25+.9*a);
  U.upper.rotation.x=.04+.2*a;U.upper.rotation.z=s*.05*a;
  st.obj.position.y=Math.abs(c)*.05*a;
  U.upper.position.y=.8+(run?0:Math.sin(clock*2+st.ph)*.004);
}
function render(v,w,h,animate){
  if(!ready)return null;
  const now=performance.now();let dt=clamp((now-lastT)/1000,.001,.1);lastT=now;clock+=dt;
  if(R.domElement.width!==w||R.domElement.height!==h){R.setPixelRatio(1);R.setSize(w,h,false)}
  cam.aspect=w/h;cam.updateProjectionMatrix();
  const seen=new Set(),ballIt=v.items.find(i=>i.t==="ball");
  /* balón: velocidad para detectar un golpeo */
  let bsp=0;
  v.items.forEach(it=>{
    seen.add(it.id);const st=stateFor(it),dx=it.x-st.x,dz=it.y-st.y,dist=Math.hypot(dx,dz);
    const moving=animate&&dist<8;const speed=moving?dist/dt:0;
    const o=st.obj;o.position.x=it.x;o.position.z=it.y;
    const sc=clamp(it.a??1,.001,1);o.scale.setScalar(it.t==="goal"||it.t==="cone"?sc:sc*(TEAM[it.t]?1.3:1));
    if(it.t==="ball"){
      if(moving&&dist>1e-4)o.userData.ball.rotateOnWorldAxis(new T.Vector3(dz,0,-dx).normalize(),dist/.14);
      st.bsp=speed;bsp=speed;
    }else if(it.t==="goal"){o.rotation.y=-(it.rot||0)*Math.PI/2}
    else if(TEAM[it.t]){
      setNum(st,it);
      /* orientación: hacia donde corre; si está parado, hacia el balón; sin balón, hacia la portería rival */
      let tgt=null;
      if(speed>.8)tgt=Math.atan2(dx,dz);
      else if(ballIt&&Math.hypot(ballIt.x-it.x,ballIt.y-it.y)>.4)tgt=Math.atan2(ballIt.x-it.x,ballIt.y-it.y);
      else tgt=(it.t==="r"||it.t==="gr")?-Math.PI/2:Math.PI/2;
      if(st.ang==null)st.ang=tgt;else st.ang+=angDiff(st.ang,tgt)*Math.min(1,dt*(speed>.8?12:6));
      o.rotation.y=st.ang;
      st.kick=Math.max(0,st.kick-dt);
      pose(st,speed,dt);
    }
    st.nx=it.x;st.ny=it.y;st.speed=speed;
  });
  /* golpeo: el balón sale rápido y hay un jugador pegado a su posición anterior */
  if(ballIt){
    const bs=items.get(ballIt.id);
    if(bs&&bsp>5&&!(bs.fast)){let best=null,bd=1.6;items.forEach((s,id)=>{if(!TEAM[s.t])return;const d=Math.hypot(s.x-bs.x,s.y-bs.y);if(d<bd){bd=d;best=s}});if(best)best.kick=.4}
    if(bs)bs.fast=bsp>5;
  }
  items.forEach((s,id)=>{if(seen.has(id)){s.x=s.nx;s.y=s.ny}else{scene.remove(s.obj);items.delete(id)}});
  /* líneas */
  const sig=v.lines===lastRef?lastSig:JSON.stringify(v.lines);
  if(sig!==lastSig||v.lines!==lastRef){if(sig!==lastSig)buildLines(v.lines);lastSig=sig;lastRef=v.lines}
  R.render(scene,cam);
  return R.domElement;
}

function setCam(n){
  const c=CAMS[n]||CAMS.aerea;camName=CAMS[n]?n:"aerea";
  if(!cam)return;
  cam.fov=c.fov;cam.up.set(...c.up);cam.position.set(...c.pos);cam.lookAt(...c.look);cam.updateProjectionMatrix();
}
function init(){
  if(ready)return;
  T=window.THREE;if(!T)throw new Error("Three.js no cargado");
  R=new T.WebGLRenderer({antialias:true,alpha:false});
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
  buildScene();setCam(camName);ready=true;
}
window.Pz3D={init,render,setCam,CAMS,get ready(){return ready},get cam(){return camName},reset(){items.forEach(s=>scene&&scene.remove(s.obj));items.clear()}};
})();
