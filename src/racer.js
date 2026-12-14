import * as T from 'three';

// NX-7 • a single-seat racing special. Local +Z is aft, +Y is up.
const PI=Math.PI, TAU=2*PI, {sin,cos,abs,sqrt,min,max}=Math;
const {lerp,clamp,smoothstep}=T.MathUtils;
const START={base:'#eff5fa',secondary:'#0b223d',accent:'#ff4926',number:'07'};
const geomCache=new Map();
const point=(x,y,z)=>new T.Vector3(x,y,z);
function cached(name,make) {
  if (!geomCache.has(name)) geomCache.set(name,make());
  return geomCache.get(name);
}
function grid(n,m,fn,flip=false) {
  const pos=[],uv=[],index=[];
  for(let i=0;i<=n;i++){
    for(let j=0;j<=m;j++){
      const [x,y,z,u,v]=fn(i/n,j/m,i,j);
      pos.push(x,y,z);uv.push(u,1-v);
      const a=i*(m+1)+j,b=a+m+1;
      if(i<n&&j<m)index.push(...(flip?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,b,b+1,a+1]));
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}
function fit(stations,steps=4){
  const count=steps*(stations.length-1);
  const columns=stations[0].map((_,i)=>new T.SplineCurve(stations.map(r=>new T.Vector2(r[0],r[i]))).getPoints(count));
  return Array.from({length:count+1},(_,i)=>columns.map(c=>c[i].y));
}
function set(group,obj,x=0,y=0,z=0) {
  obj.position.set(x,y,z);group.add(obj);return obj;
}
function put(group,geometry,material,...loc) {
  const m=set(group,new T.Mesh(geometry,material),...loc);
  m.castShadow=m.receiveShadow=true;return m;
}
function part(group,material,w,h,l,...loc){
  const m=put(group,cached('cube',()=>new T.BoxGeometry()),material,...loc);m.scale.set(w,h,l);return m;
}
function bead(group,material,w,h,l,...loc){
  const m=put(group,cached('bead',()=>new T.SphereGeometry(1,20,14)),material,...loc);m.scale.set(w,h,l);return m;
}
function tube(group,mat,points,r){
  const curve=new T.CatmullRomCurve3(points.map(p=>point(...p)));
  return put(group,new T.TubeGeometry(curve,max(12,points.length),r,7,false),mat);
}
function round(group,mat,r,len,axis,...loc){
  const m=put(group,cached('disc',()=>new T.CylinderGeometry(1,1,1,28)),mat,...loc);
  m.scale.set(r,len,r);
  if(axis==='x')m.rotation.z=PI/2;
  if(axis==='z')m.rotation.x=PI/2;
  return m;
}
function arc(group,mat,r,t,axis,...loc) {
  const m=put(group,cached('ring'+r+','+t,()=>new T.TorusGeometry(r,t,10,36)),mat,...loc);
  if(axis==='x')m.rotation.y=PI/2;
  return m;
}
function physical(color,roughness=.34,metalness=.27,extra={}){
  return new T.MeshStandardMaterial({color,roughness,metalness,...extra});
}

// Each texture is a pair of independently lettered port/starboard panels.
// The painted coordinates stay fixed in model space as the palette changes.
function panel(name,w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h*2;
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const material=new T.MeshPhysicalMaterial({map,roughness:.355,metalness:.235,
    clearcoat:.34,clearcoatRoughness:.245});
  function repaint(p){
    const c=canvas.getContext('2d');
    for(let side=0;side<2;side++){
      c.save();c.translate(0,side*h);c.scale(w/1024,h/512);
      c.beginPath();c.rect(0,0,1024,512);c.clip();
      drawSkin(c,name,p,side===1);
      c.restore();
    }
    map.needsUpdate=true;
  }
  return {material,repaint};
}
function drawSkin(c,zone,p,mirror){
  const {base:B,secondary:D,accent:A,number:N}=p;
  const light='#f5fbff',dark='#091929';
  const lum=s=>{let x=new T.Color(s);return x.r*.3+x.g*.56+x.b*.14};
  const contrast=s=>lum(s)<.34?light:dark;
  const textD=contrast(D),textB=contrast(B);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const path=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const line=(d,w=1.25,col='#1020367a')=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d))};
  const screws=(x,y,n,dx,dy,r=1.5)=>{
    for(let j=0;j<n;j++)rect(x+dx*j,y+dy*j,r,r,'#101f33a8');
  };
  const word=(s,x,y,size,color,stretch=1,rev=mirror)=>{
    c.save();c.translate(x,y);c.scale((rev?-1:1)*stretch,1);c.transform(1,0,-.165,1,0,0);
    c.fillStyle=color;c.font='900 '+size+'px "Arial Black",Arial,sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,0,0);c.restore();
  };
  rect(0,0,1024,512,B);
  if(p.camouflage){
    path('M0 0H395L213 71 247 194 0 114Z M486 176L682 46 974 224 624 346Z M22 424L305 334 533 512H0Z',p.camouflage);
    path('M451 0H838L724 56 652 44 487 135 283 86Z M1024 173L755 363 895 437 778 512H1024Z',D);
  }
  if(zone==='pod'){
    path('M0 0H136L175 149 157 291 205 512H0Z',A);
    path('M0 0H51L92 146 63 347 144 512H0Z',D);
    path('M172 490L89 342Q340 365 568 264L783 166 1024 162V512Z',D);
    path('M183 338Q424 316 670 172L869 58 1024 88V138L784 148Q443 332 183 338Z',A);
    path('M186 321L380 273 301 313Z',D);
    path('M136 25L261 135 466 106 274 76Z',D);
    path('M420 346L971 139 896 199Z',light);
    path('M619 0H849L735 62Z M833 0H1024V52L882 67Z',D);
    rect(936,0,88,512,D);rect(924,0,8,512,A);
    for(const x of [115,186,347,494,610,771,913]){
      line('M'+x+' 0v71l10 17v82l-10 15v108l15 12v98l-15 16v93',1);
      screws(x+4,191,10,0,10);screws(x+5,422,7,0,11);
    }
    for(const x of [211,360,539,790]){
      line('M'+x+' 131h40l9 8v28l-8 7h-42z',1);
      screws(x+3,136,4,11,0);
    }
    line('M0 372L292 399 449 393 730 273 973 241',1,'#e8f3ff58');
    word(N,262,227,87,textB,.94);
    word('NX-7',414,193,51,textB,.93);
    word('A E R O   /   R A C I N G',415,228,10,textB,.92);
    for(let j=0;j<7;j++)rect(785+j*13,118-j*2,7,57,'#0d192e');
    for(let j=0;j<6;j++)rect(209+10*j,282,6,5,A);
  }
  if(zone==='boom'){
    path('M0 0H196L131 202 188 512H0Z',D);
    path('M0 343Q175 386 508 255L932 50 1024 0V512H0Z',D);
    path('M0 314Q246 345 568 213L939 14 748 135Q480 302 175 341Z',A);
    path('M163 0H443L273 64 114 174Z',A);
    path('M339 0H518L259 78Z',D);
    rect(731,0,31,512,A);rect(775,0,10,512,A);
    for(let i=0;i<6;i++)rect(134+9*i,219,4,56,dark);
    for(let x of [115,221,437,620,738,925]){
      line('M'+x+' 0v127l8 16v209l-8 26v134',1.5);
      screws(x+3,165,10,0,14,2);
    }
    word('NX-7',289,167,94,textB,.554);
    word('AIR RACING',289,227,22,textB,.58);
    path('M513 181L739 47 573 180Z',A);
    path('M527 161L581 100 716 44Z',D);
    for(let k=0;k<7;k++)rect(610+k*8,106-k*4,4,10,D);
    for(let k=0;k<4;k++)rect(492+k*11,344,7,28,light);
  }
  if(zone==='wing'){
    path('M0 0H1024V416L500 175 0 156Z',D);
    path('M0 92L225 115 985 387 342 223 0 195Z',A);
    path('M0 141L150 160 325 213 103 182Z',B);
    path('M776 0H1024V512H851L924 305Z',D);
    path('M450 512L883 0H1024L663 512Z',A);
    path('M382 512L844 0H858L434 512Z',D);
    path('M871 512L1024 290V512Z',A);
    path('M570 512L828 254 643 512Z',B);
    line('M0 274L220 227 755 378 999 372 M354 248L532 295 685 338',1.1);
    line('M0 171L844 391 1024 424',.9,'#ffffff88');
    for(const x of [202,356,465,568,756,900]){
      line('M'+x+' 0v244l17 21v115l-9 14v118',1.15);
      screws(x+3,109,16,0,8);
    }
    for(const x of [160,350,493,651,845]){
      line('M'+x+' 289l37 6 6 6v19l-7 4 -36 -5z',1);
      screws(x+4,293,4,9,1.5);
    }
    for(let i=0;i<6;i++)rect(396+9*i,230+i*2,5,18,dark);
    word(N,481,352,83,textB,.85,mirror);
    for(let k=0;k<5;k++)rect(136+k*8,236+k*1.5,4,31,D);
    for(let k=0;k<3;k++)rect(749+k*11,364,5,26,D);
  }
  if(zone==='tail'){
    rect(0,0,1024,512,D);
    path('M0 0H642L301 512H0Z',A);
    path('M0 355L897 0H1024L92 482Z',B);
    path('M0 444L868 45 514 257Z',A);
    rect(0,0,1024,42,A); rect(0,50,1024,8,B);
    rect(0,459,1024,53,A);
    line('M0 119H964V470 M0 389H1024',1.8,'#87a4bf91');
    word(N,706,257,181,textD,1.18);
    word('NX-7   /   SPORT',686,380,24,textD,1.1);
    for(let i=0;i<9;i++)rect(582+25*i,417,12,12,A);
  }
  // Faint, irregular tonal shifts across neighbouring inspection panels.
  for(let i=0;i<17;i++)rect((i*149)%1024,(i*97)%496,78,39,i%2?'#eff6ff0a':'#08193508');
}

// Formation members have a common livery. They share four canvases and GPU textures.
let formationPanels, lastPanelPalette;
function paintSet(){
  const airframeMat=physical(0xffffff),accentStripeMat=physical(START.accent,.31,.29,{emissive:0x792412,emissiveIntensity:.18});
  const base=physical(START.base,.38,.28),trim=physical(START.secondary,.34,.32);
  const panels=formationPanels??={
    pod:panel('pod',1536,512),boom:panel('boom',1024,320),
    wing:panel('wing',1024,512),tail:panel('tail',512,512)
  };
  let key='';
  function coat(p){
    const current=JSON.stringify(p);
    if(key===current)return;
    key=current;
    if(lastPanelPalette!==current){
      lastPanelPalette=current;
      for(const k of Object.keys(panels))panels[k].repaint(p);
    }
    base.color.set(p.base);trim.color.set(p.secondary);
    accentStripeMat.color.set(p.accent);accentStripeMat.emissive.copy(accentStripeMat.color).multiplyScalar(.4);
  }
  function setPaint(id,cfg){
    coat({base:cfg.base,secondary:cfg.secondary,accent:'#'+cfg.accent.toString(16).padStart(6,'0'),
      camouflage:id==='splinter'||id==='arctic'?cfg.tertiary:null,number:'07'});
  }
  function customPaint({base,secondary,accent,number}){
    const valid=(s,fallback)=>/^#[0-9a-f]{6}$/i.test(s)?s:fallback;
    coat({base:valid(base,START.base),secondary:valid(secondary,START.secondary),accent:valid(accent,START.accent),
      number:String(number??'07').replace(/\D/g,'').slice(-2).padStart(2,'0')});
  }
  coat(START);
  return {base,trim,accentStripeMat,airframeMat,setPaint(id,cfg) { setPaint(id,cfg);this.onTint?.() },
    customPaint(settings) { customPaint(settings);this.onTint?.() },
    pod:panels.pod.material,wing:panels.wing.material,boom:panels.boom.material,tail:panels.tail.material};
}


// Circumferential coordinates keep graphics continuous over the curved shell.
function hull(parent,key,stations,mat) {
  for(const side of [-1,1]) {
    const geo=cached(key+side,()=>{
      const ribs=fit(stations);
      return grid(ribs.length-1,24,(_,v,i)=>{
        const [z,r,h,y]=ribs[i],ang=PI*v;
        const X=side*max(.0001,r)*sin(ang), Y=y+h*cos(ang);
        const U=(z-ribs[0][0])/(ribs.at(-1)[0]-ribs[0][0]);
        return [X,Y,z,U,(v+(side>0?1:0))*.5];
      },side<0);
    });
    put(parent,geo,mat);
  }
}
function wing(root,s,m) {
  const geo=cached('main'+s,()=>{
    const sections=[
      [.42,-3.35,1.28,.354,-.018],[.89,-3.05,1.17,.294,-.021],
      [1.42,-2.22,1.028,.238,-.036],[2.26,-1.668,.966,.198,-.042],
      [2.71,-1.42,.912,.177,-.038],[3.15,-1.194,.842,.159,-.032],
      [4.4,-.572,1.077,.115,.007],[5.72,.176,1.327,.081,.085],
      [6.19,.472,1.412,.061,.15],[6.46,.694,1.468,.047,.221],
      [6.66,1.011,1.556,.034,.416],[6.793,1.427,1.747,.021,.672],
      [6.867,1.703,1.851,.012,.811],[6.9,1.897,1.918,.004,.932]
    ];
    const ribs=fit(sections,3);
    return grid(ribs.length-1,32,(_,t,i)=>{
      const [x,a,b,h,y]=ribs[i],f=.5-.5*cos(t*TAU);
      const z=lerp(a,b,f),v=y+sin(TAU*t)*h*(1.24-.62*f);
      return [x*s,v,z,(x-.42)/6.48,((z+3.36)/5.32+(s===-1?1:0))*.5];
    },s===1);
  });
  put(root,geo,m.wing);
  const roll=set(root,new T.Group(),s*3.14,-.032,.851);
  roll.rotation.order='ZYX';roll.rotation.z=s*.051;roll.rotation.y=-s*.186;
  const moving=cached('flap'+s,()=>grid(5,18,(_,t,i)=>{
    const [x,y,a,l,h]=[[0,0,0,.341,.033],[.25,-.003,0,.34,.053],[1.1,-.02,0,.31,.049],[2.33,-.019,0,.256,.04],[2.85,.02,0,.21,.035],[3.04,.036,0,.166,.022]][i];
    const f=.5-.5*cos(t*TAU);
    return [x*s,y+sin(t*TAU)*h,a+f*l,x/3.04,f];
  },s===1));
  put(roll,moving,m.trim);
  return roll;
}
function boom(root,s,m,metal,glass,ice) {
  const line=set(root,new T.Group(),s*2.26,0,0);
  hull(line,'boom',[
    [-3.114,.008,.007,.015],[-3.02,.125,.109,.008],[-2.778,.266,.212,.003],
    [-2.31,.372,.334,.009],[-1.57,.435,.434,.034],[-.43,.455,.479,.045],
    [.85,.413,.435,.067],[2.24,.327,.35,.139],[3.87,.243,.262,.231],
    [4.86,.213,.218,.298],[5.54,.19,.159,.355],[6.025,.105,.104,.403],
    [6.237,.003,.005,.417]],m.boom);
  // Recessed looking position lamps on each nacelle.
  bead(line,glass,.222,.107,.295,0,.077,-2.857);
  bead(line,ice,.16,.034,.14,0,.092,-3.03);
  const fin=set(line,new T.Group(),0,.274,4.064);
  fin.rotation.z=-s*.255;
  const finRibs=[
    [0,-1.12,1.87,.163],[.16,-.627,1.883,.152],[.58,.008,1.829,.103],
    [1.26,.497,1.757,.069],[1.954,.961,1.827,.049],
    [2.21,1.16,1.832,.04],[2.277,1.28,1.802,.034],[2.296,1.49,1.682,.015]
  ];
  const tail=cached('fin',()=>{
    const ribs=fit(finRibs,3);
    return grid(ribs.length-1,32,(_,t,i)=>{
      const [y,start,end,w]=ribs[i],z=lerp(start,end,.5-.5*cos(t*TAU));
      const a=sin(t*TAU);
      return [w*a,y,z,(z+.755)/2.79,(1-y/2.309+(t<.5?1:0))*.5];
    });
  });
  put(fin,tail,m.tail);
  const rudder=set(fin,new T.Group(),0,.247,1.813);
  const surface=cached('rudder',()=>grid(4,16,(_,t,i)=>{
    const [y,start,end,w]=[[0,.046,.26,.024],[.11,.05,.275,.045],[.87,-.018,.222,.035],[1.23,.002,.163,.025],[1.37,.006,.117,.015]][i];
    return [sin(TAU*t)*w,y,lerp(start,end,.5-.5*cos(TAU*t)),t,y/1.4];
  }));
  put(rudder,surface,m.trim);
  bead(fin,metal,.064,.053,.262,0,2.278,1.536);
  bead(fin,ice,.052,.046,.18,0,2.298,1.539);
  return rudder;
}
function bridge(root,m) {
  // Continuous arched tailplane with a separate articulated trailing surface.
  const data=[[-3.095,5.77,5.836,.018,1.932],[-2.921,5.39,6.027,.061,1.94],
    [-2.64,5.07,6.025,.084,1.949],[-1.88,4.884,5.921,.103,1.985],
    [-.94,4.757,5.802,.11,2.014],[0,4.711,5.802,.12,2.02],
    [.94,4.757,5.802,.11,2.014],[1.88,4.884,5.921,.103,1.985],
    [2.64,5.07,6.025,.084,1.949],[2.921,5.39,6.027,.061,1.94],[3.095,5.77,5.836,.018,1.932]];
  const partGeo=cached('bridge',()=>{
    const ribs=fit(data,3);
    return grid(ribs.length-1,24,(_,t,i)=>{
      const [x,a,b,h,y]=ribs[i],f=.5-.5*cos(t*TAU);
      return [x,y+sin(t*TAU)*h,lerp(a,b,f),x/6.2+.5,f];
    },true);
  });
  put(root,partGeo,m.base);
  const pivot=set(root,new T.Group(),0,2.015,5.822);
  put(pivot,cached('lift',()=>grid(12,18,(t,k)=>{
    const x=(2*t-1)*2.42,u=x*x/5.9;
    return [x,-.057*u+.049*sin(TAU*k),.149*u+(.373-.17*u)*(.5-.5*cos(k*TAU)),t,k];
  },true)),m.accentStripeMat);
  const edge=data.map(([x,a,b,h,y])=>[x,y,a+.008]);
  tube(root,m.trim,edge,.025);
  return pivot;
}
function cockpit(root,m,metal) {
  const glass=new T.MeshPhysicalMaterial({color:0x143b54,metalness:.51,roughness:.118,
    opacity:.9,transparent:true,depthWrite:false,clearcoat:1,clearcoatRoughness:.047,
    iridescence:.46,iridescenceIOR:1.35,iridescenceThicknessMinimum:130,iridescenceThicknessMaximum:380});
  const ribs=fit([[-4.45,.023,.014,.373],[-4.04,.324,.228,.482],
    [-3.62,.468,.404,.559],[-3.03,.613,.628,.62],[-2.44,.676,.744,.651],
    [-1.78,.68,.762,.685],[-1.09,.613,.61,.709],[-.43,.441,.403,.722],
    [.018,.235,.189,.704],[.327,.011,.011,.677]]);
  const xyz=(i,t)=>{
    const [z,r,h,y]=ribs[i],a=t*1.677;
    return [r*sin(a),y+h*cos(a),z];
  };
  const dome=put(root,cached('bubble',()=>grid(ribs.length-1,34,(_,t,i)=>[...xyz(i,t*2-1),i/(ribs.length-1),t])),glass);
  dome.castShadow=false;
  for(const s of [-1,1]){
    const edge=ribs.map((r,i)=>xyz(i,s));
    tube(root,m.trim,edge,.053);
    tube(root,metal,edge.map(([x,y,z])=>[x*1.022,y+.042,z]),.014);
    tube(root,m.accentStripeMat,edge.map(([x,y,z])=>[x*1.055,y-.031,z]),.021);
  }
  for(const k of [11,28]){
    const arch=Array.from({length:20},(_,i)=>xyz(k,(i/19)*2-1));
    tube(root,m.trim,arch,.03);
    tube(root,metal,arch.map(([x,y,z])=>[x,y,z+.025]),.009);
  }
  bead(root,m.trim,.53,.179,1.665,0,.653,-2.185);
  part(root,m.trim,.482,.405,.203,0,.975,-1.614).rotation.x=.25;
  bead(root,m.base,.205,.245,.226,0,1.078,-2.01);
  bead(root,m.trim,.218,.148,.176,0,1.091,-2.11);
  bead(root,m.trim,.413,.197,.313,0,.744,-3.199);
  for(const s of [-1,1]){
    bead(root,m.trim,.118,.237,.745,s*.882,.055,-1.629);
    bead(root,metal,.046,.147,.478,s*.967,.036,-1.633);
    bead(root,m.trim,.045,.131,.451,s*.976,.038,-1.64);
  }
}


// A swept, twisted propeller blade is lofted through eight chord sections.
// Vertex colors put the blade-tip paint on the actual rotating geometry.
function propeller(root,m,metal) {
  const mount=set(root,new T.Group(),0,.153,1.85);
  round(mount,m.trim,.432,.192,'z',0,0,-.036);
  arc(mount,metal,.415,.024,'z',0,0,.063);
  arc(mount,m.accentStripeMat,.408,.018,'z',0,0,-.031);
  const hub=set(mount,new T.Group(),0,0,.19);
  hub.rotation.z=.24;
  round(hub,metal,.301,.202,'z');
  bead(hub,m.trim,.288,.288,.405,0,0,.056);
  arc(hub,m.accentStripeMat,.245,.034,'z',0,0,.258);
  bead(hub,m.accentStripeMat,.142,.142,.104,0,0,.393);
  const blade=cached('crescent',()=>{
    const ribs=fit([[.173,0,.059,.029,.72],[.31,.007,.103,.031,.61],
      [.57,-.008,.169,.027,.438],[.975,-.087,.166,.026,.35],
      [1.28,-.21,.124,.022,.29],[1.425,-.311,.078,.015,.24],
      [1.49,-.399,.039,.011,.21],[1.506,-.466,.002,.004,.19]]);
    const g=grid(ribs.length-1,14,(_,t,i)=>{
      const [y,x,w,h,a]=ribs[i],u=w*cos(TAU*t),v=h*sin(TAU*t);
      return [x+u*cos(a)-v*sin(a),y,u*sin(a)+v*cos(a),t,y/1.51];
    });
    const colors=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const y=g.attributes.position.getY(i);
      const col=new T.Color(y>1.354?0xff612d:y>1.273?0xfafcff:y>.34?0x162436:0x8998a6);
      colors.push(col.r,col.g,col.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    return g;
  });
  // Preserve the shared blade topology while allowing a unique tip color per aircraft.
  const active=blade.clone(),attr=active.getAttribute('color');
  const tint=()=>{
    const col=m.accentStripeMat.color;
    for(let i=0;i<attr.count;i++)if(active.attributes.position.getY(i)>1.354)attr.setXYZ(i,col.r,col.g,col.b);
    attr.needsUpdate=true;
  };
  m.onTint=tint;
  tint();
  const paint=physical(0xffffff,.32,.48,{vertexColors:true,side:T.DoubleSide});
  for(let i=0;i<5;i++){
    const b=put(hub,active,paint);b.rotation.z=TAU*i/5;
  }
  const ghosts=new T.MeshBasicMaterial({color:0xbac9e4,transparent:true,opacity:0,
    depthWrite:false,side:T.DoubleSide});
  const fan=put(mount,cached('discBlur',()=>new T.RingGeometry(.3,1.56,64)),ghosts,0,0,.19);
  fan.castShadow=false;
  const halo=put(mount,cached('tipBlur',()=>new T.RingGeometry(1.376,1.57,64)),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}),0,0,.197);
  halo.castShadow=false;
  let speed=0;
  return (dt,state)=>{
    const {boost,throttle=.5}=state, parked=state.parked&&!state.preview;
    speed=parked?0:lerp(speed,boost?59:12+throttle*37,1-Math.exp(-dt*6.5));
    hub.rotation.z=parked?.24:(hub.rotation.z+speed*dt)%TAU;
    const blur=smoothstep(speed,11,53);
    ghosts.opacity=blur*.097; halo.material.opacity=blur*.18;
    halo.material.color.copy(m.accentStripeMat.color);
    fan.visible=halo.visible=blur>0;
  };
}

function drawGear(root,m,chrome,rubber) {
  const group=set(root,new T.Group());group.name='NX-7 • landing gear';
  const legs=[];
  for(let s of [-1,0,1]){
    const r=s?.303:.238,h=-1.68+r;
    const x=s*2.26,z=s?.327:-3.64,y=s?-.209:-.32;
    const leg=set(group,new T.Group(),x,y,z);
    const length=y-h;
    round(leg,chrome,.048,length,'y',0,-length/2,0);
    round(leg,m.base,.078,.49,'y',0,-.226,0);
    round(leg,m.trim,.072,.127,'y',0,-length+.143,0);
    round(leg,m.accentStripeMat,.084,.069,'y',0,-.421,0);
    const brace=round(leg,chrome,.033,.699,'y',0,-.253,.214);
    brace.rotation.x=.635;
    const wheel=set(leg,new T.Group(),0,-length,0);
    arc(wheel,rubber,r*.713,r*.287,'x');
    round(wheel,chrome,r*.512,.17,'x');
    for(let side of [-1,1]) {
      round(wheel,m.trim,r*.398,.02,'x',side*.09,0,0);
      round(wheel,chrome,r*.204,.02,'x',side*.101,0,0);
    }
    legs.push({leg,wheel,s});
  }
  let open=1,init=true;
  return {
    gearGroup:group,
    move(dt,state) {
      const wanted=state.parked||state.gearDown?1:0;
      open=state.parked||init?wanted:clamp(open+Math.sign(wanted-open)*dt*.97,0,1);
      init=false;group.visible=open>.002;
      for(const {leg,wheel,s} of legs){
        const f=smoothstep(open,s?.09:0,s?1:.883);
        const a=(1-f)*PI*.52;
        leg.rotation.x=(s?1:-1)*a;
        leg.position.y=(s?-.209:-.32)+.262*(1-f);
        leg.visible=f>.002;
        if(state.speed>0&&!state.parked)wheel.rotation.x+=dt*min(38,state.speed*2.3);
      }
    }
  };
}
export function createRacer(){
  const root=new T.Group();root.name='NX-7 • 流光';
  const m=paintSet();
  const metal=physical(0xc9d5de,.23,.83);
  const rubber=physical(0x101822,.77,.04);
  const glass=physical(0x091a2e,.14,.57);
  const ice=new T.MeshBasicMaterial({color:0xcaf7ff});
  hull(root,'pod',[
    [-6.224,.004,.005,-.069],[-6.151,.116,.093,-.069],
    [-5.789,.321,.212,-.067],[-5.246,.517,.365,-.059],
    [-4.589,.672,.477,-.041],[-3.935,.788,.583,-.013],
    [-3.273,.893,.68,.008],[-2.565,.956,.76,.028],[-1.749,.966,.798,.05],
    [-1.054,.895,.789,.081],[-.22,.803,.693,.112],[.551,.687,.573,.134],
    [1.182,.555,.479,.146],[1.542,.469,.427,.15],[1.789,.399,.398,.153]],m.pod);
  cockpit(root,m,metal);
  const moveProp=propeller(root,m,metal);
  const roll=[],yaw=[];
  for(const s of [-1,1]){
    roll.push(wing(root,s,m));
    yaw.push(boom(root,s,m,metal,glass,ice));
    const light=new T.MeshBasicMaterial({color:s<0?0xff5647:0x45ffc0});
    bead(root,light,.039,.037,.084,s*6.861,.79,1.766);
    tube(root,m.accentStripeMat,[[s*.64,-.22,-4.4],[s*.805,-.249,-3.446],
      [s*.913,-.21,-2.648],[s*.959,-.124,-1.149]],.017);
  }
  const lift=bridge(root,m);
  const gears=drawGear(root,m,metal,rubber);
  let rollAngle=0,pitchAngle=0,yawAngle=0;
  return {
    mesh:root,mats:m,type:'racer',
    maxBaseSpeed:158,maxBoostSpeed:231,agility:1.47,
    wingtipLeft:point(-6.894,.905,1.913),wingtipRight:point(6.894,.905,1.913),
    cockpitCamPos:point(0,1.058,-2.415),cockpitLookOffset:point(0,.816,-17),
    gearGroup:gears.gearGroup,
    update(dt,time,state={}) {
      const {rollInput=0,pitchInput=0,yawInput=0,airbrake=false}=state, parked=state.parked&&!state.preview;
      const rate=1-Math.exp(-dt*13);
      rollAngle=parked?0:lerp(rollAngle,clamp(rollInput,-1,1)*.47,rate);
      pitchAngle=parked?0:lerp(pitchAngle,clamp(pitchInput,-1,1)*.432,rate);
      yawAngle=parked?0:lerp(yawAngle,clamp(yawInput,-1,1)*.39,rate);
      for(let i=0;i<2;i++){
        roll[i].rotation.x=rollAngle*(i?-1:1)-(airbrake&&!parked?.36:0);
        yaw[i].rotation.y=yawAngle;
      }
      lift.rotation.x=-pitchAngle;
      moveProp(dt,state);
      gears.move(dt,state);
    }
  };
}

