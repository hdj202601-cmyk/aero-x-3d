import * as T from 'three';

// Purpose-drawn panels use longitudinal and plan-view UVs, shared by every plane in the formation.
const maps = new Map();
export function clearDesignerMaps(id='custom'){
  for(const [key,tex] of maps)if(key.endsWith(id)){tex.dispose();maps.delete(key)}
}
const ink = '#0d2138', pearl = '#edf4f7', vermilion = '#ff481b';
function paint(zone, id, cfg) {
  const key = zone + id;
  if (maps.has(key)) return maps.get(key);
  const isAurora = id === 'aurora';
  const base = isAurora ? pearl : cfg.base, navy = isAurora ? ink : cfg.secondary;
  const accent = isAurora ? vermilion : '#' + cfg.accent.toString(16).padStart(6,'0');
  const pen = document.createElement('canvas');
  const broad = zone.startsWith('hull');
  pen.width = broad ? 2048 : zone === 'wing' ? 1024 : 512;
  pen.height = broad ? 512 : pen.width;
  const p = pen.getContext('2d');
  p.scale(pen.width/1024, pen.height/(broad?256:1024));
  const box=(x,y,w,h,c)=>{ p.fillStyle=c; p.fillRect(x,y,w,h) };
  const fill=(d,c)=>{ p.fillStyle=c; p.fill(new Path2D(d)) };
  const rule=(d,w=1,c='rgba(8,26,43,.38)')=>{
    p.strokeStyle=c; p.lineWidth=w; p.stroke(new Path2D(d));
  };
  const label=(text,x,y,sz,col,stretch=1,reverse=false)=>{
    p.save(); p.translate(x,y); p.transform((reverse?-1:1)*stretch,0,-.15,1,0,0);
    p.font='900 '+sz+'px Arial, sans-serif'; p.textBaseline='middle'; p.textAlign='center';
    p.fillStyle=col; p.fillText(text,0,0);p.restore();
  };
  const dots=(x,y,n,dx=0,dy=0)=>{
    for(let i=0;i<n;i++)box(x+dx*i,y+dy*i,1.5,1.5,'rgba(20,34,50,.48)');
  };
  box(0,0,1024,1024,base);
  if (id==='splinter'||id==='arctic') {
    fill('M0 92 L195 12 463 64 265 151 415 283 0 356Z M297 405L892 220 693 452 975 703 106 660Z',cfg.tertiary);
    fill('M46 5L379 50 290 84Z M660 0L726 95 912 26 941 188 1010 225 1024 0Z M30 447L363 589 293 812 888 703 621 1024 0 978Z',navy);
  }
  if (broad) {
    // Long painted shoulder and pinstripes, following the compound curvature of the shell.
    fill('M0 0H151L194 68 163 256H0Z',navy);
    fill('M169 0H181L212 67 182 256H170L201 67Z',accent);
    fill('M0 197L360 213 611 201 716 234 1001 175 1024 256H0Z','#2a405564');
    fill('M162 83L384 102Q455 106 572 63L743 0H1024V52L749 71 502 146 289 112Z',navy);
    fill('M231 82L369 93Q475 98 564 58L690 0H720L565 61Q463 103 388 100Z',accent);
    fill('M244 129L481 154 722 87 555 149 469 168Z',accent);
    fill('M575 34L643 0H656L579 38Z M120 146L138 148 149 201 135 199Z',pearl);
    for(let i=0;i<9;i++){
      const x=233+i*87;
      rule('M'+x+' 0 l8 31 0 27 12 12 0 69 -19 22 0 95',.75);
      dots(x+4,185,11,0,6);
    }
    for(const x of [610,755,900]) {
      rule('M'+x+' 67h53l10 6v41l-12 10h-51z',1);
      for(let k=0;k<7;k++)box(x+14+k*6,83,3,22,ink);
      dots(x+6,114,9,6,0);
    }
    rule('M0 181L430 195 497 199 583 168H1024 M0 59L229 63 246 48H420L475 28H563L639 52H954',.8);
    rule('M128 0L156 68 133 256 M508 0L559 80 617 114V256',.6,'#ffffff76');
    fill('M486 112h51l-7 6h-42Z',pearl);
    for(let i=0;i<9;i++)box(381+i*5,113,2,11,pearl);
    label(cfg.number || '03',302,68,43,isAurora||new T.Color(base).getHSL({}).l>.52?ink:pearl,.92,zone==='hullR');
    label('AX   /   FLIGHT SERIES',306,91,5,ink,1,zone==='hullR');
    for(const x of [216,505,779,931]) {
      rule('M'+x+' 18h22l6 6v23l-6 6h-22z',.8);
      dots(x+5,22,4,5,0); dots(x+5,48,4,5,0);
    }
    rule('M196 53L276 54 286 44H338L361 24H469L476 17V0',.88);
    fill('M341 59h37l-9 5h-28Z M341 67h26l-9 5h-17Z',accent);
    fill('M492 120l22 0 -10 13Z',accent);
    box(945,0,8,256,accent);box(966,0,58,256,navy);
    box(957,0,4,256,navy);
    for(let k=0;k<22;k++)box(970,k*12,45,1.1,'#8594a2');
  } else if (zone==='wing') {
    // Left and right wings are mirrored using the same map. Marks are intentionally symmetric.
    fill('M0 0L1024 609V861L398 434 148 377 0 294Z',navy);
    fill('M180 301L1024 864V904L347 458 172 388Z',accent);
    fill('M414 516L881 834 382 519Z',navy);
    fill('M678 1006L904 559 1024 615V1024H658Z',navy);
    fill('M575 1008L810 539 873 584 666 1008Z',accent);
    fill('M542 1000L744 612 768 619 572 1008Z',navy);
    fill('M714 1000L893 720 906 726 741 1000Z',pearl);
    box(980,0,40,1024,accent);
    fill('M0 5L1024 690 1024 710 0 24Z',pearl);
    fill('M263 345L470 478 270 367Z',pearl);
    for(let i=0;i<8;i++)box(275+8*i,564+4*i,4,30,ink);
    rule('M351 403L390 431 386 472 357 443Z',2,'#a0afbb');
    rule('M125 310L716 666 748 627',1.5,'#576783');
    for(const x of [332,423,562]){
      const z=x*.49+462;
      rule('M'+x+' '+z+'h32l5 5v41l-6 6h-27l-6 -6z',2);
      dots(x+9,z+6,3,8,0);
    }
    for (const x of [176,293,385,488,596,686,798,904]) {
      rule('M'+x+' 0v602l-14 30v146l18 65v181',1.7);
      dots(x-6,552,40,0,8);
    }
    rule('M0 341L269 493 305 550 664 776 1024 944 M0 717L189 803 252 756 481 830 810 862 1024 877 M272 0V506L408 597 438 652V926 M0 853L1024 1003',2);
    rule('M0 202L1024 833 M240 875L851 941',1.45,'#f8fbff82');
    for(let i=0;i<3;i++) {
      const x=300+i*80,y=625+i*40;
      rule('M'+x+' '+y+'l34 12 8 12v35l-8 5 -34 -12 -8 -9v-36z',1.5);
      dots(x,y+7,3,13,4.5);
    }
    for(let i=0;i<5;i++)box(237+5*i,563+4*i,2.5,42,ink);
    for(let i=0;i<4;i++)fill('M'+(842+i*22)+' 887l14 -22h12l-14 22z',pearl);
  } else {
    // Vertical tail. Both outer faces have readable lettering.
    box(0,0,1024,1024,navy);
    fill('M64 0H776L0 1024H0Z',accent);
    fill('M806 0H951L0 849V677Z',base);
    fill('M0 675L992 0 994 26 0 761Z',accent);
    box(0,0,1024,81,accent);box(0,93,1024,14,pearl);
    box(0,890,1024,134,base);
    rule('M0 277H960L920 941M0 797H1024 M362 0L498 990',4,'#cce2ea55');
    label(cfg.number || '03',736,583,325,new T.Color(navy).getHSL({}).l>.57?ink:pearl,.94,zone==='finR');
    label('A E R O   /   X',718,766,49,pearl,1,zone==='finR');
    for(let i=0;i<9;i++)box(615+i*23,817,12,18,accent);
  }
  const tex=new T.CanvasTexture(pen);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6;
  maps.set(key,tex);
  return tex;
}

function geometry(rows,columns,vert,reverse=false) {
  const pos=[],uv=[],index=[];
  for(let i=0;i<=rows;i++){
    for(let j=0;j<=columns;j++){
      const [x,y,z,u,v]=vert(i,j/columns);
      pos.push(x,y,z); uv.push(u,v);
      const a=i*(columns+1)+j,b=a+columns+1;
      if(i<rows&&j<columns) {
        if(reverse)index.push(a,a+1,b,b,a+1,b+1);
        else index.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  return geo;
}
function place(parent,geometry,material) {
  if (Array.isArray(material)) {
    // Split the opposite sides into contiguous index ranges for readable decals on both faces.
    const sets=[[],[]], idx=geometry.index.array, pos=geometry.attributes.position;
    for(let i=0;i<idx.length;i+=3){
      const x=pos.getX(idx[i])+pos.getX(idx[i+1])+pos.getX(idx[i+2]);
      sets[x>0?1:0].push(idx[i],idx[i+1],idx[i+2]);
    }
    geometry.setIndex(sets[0].concat(sets[1]));
    geometry.addGroup(0,sets[0].length,0);geometry.addGroup(sets[0].length,sets[1].length,1);
  }
  const m=new T.Mesh(geometry,material);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
}
function tube(parent,points,r,mat){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return place(parent,new T.TubeGeometry(path,Math.max(12,points.length*2),r,7,false),mat);
}
function surface(parent,stations,material,power=1,custom=null){
  const first=stations[0][0],last=stations.at(-1)[0];
  const curves=[1,2,3,4].map(k=>new T.SplineCurve(stations.map(s=>new T.Vector2(s[0],s[k]||0))));
  const samples=curves.map(c=>c.getPoints((stations.length-1)*3));
  const geo=geometry(samples[0].length-1,48,(i,t)=>{
    const [r,up,down,y0]=samples.map(a=>a[i].y),z=samples[0][i].x;
    const a=t*2*Math.PI,cs=Math.cos(a),sn=Math.sin(a);
    const x=Math.sign(sn)*Math.pow(Math.abs(sn),power)*r;
    const y=y0+(cs>0?up:down)*Math.sign(cs)*Math.pow(Math.abs(cs),power);
    return [x,y+(custom?custom(x,z,cs):0),z,(z-first)/(last-first),Math.abs(t*2-1)];
  });
  return place(parent,geo,material);
}
export function installRaceSkin(mats) {
  const parts={};
  for(const tag of ['hull','hullR','wing','finL','finR']) {
    parts[tag]=new T.MeshPhysicalMaterial({clearcoat:.22,clearcoatRoughness:.36});
  }
  parts.white=new T.MeshStandardMaterial({color:0xeff4f6,roughness:.35,metalness:.36});
  parts.ink=new T.MeshStandardMaterial({color:0x112238,roughness:.28,metalness:.48});
  parts.bright=new T.MeshStandardMaterial({color:0xcddce6,roughness:.25,metalness:.73});
  mats.race=parts;
  mats.setPaint=(id,cfg)=>{
    for(const tag of ['hull','hullR','wing','finL','finR']) {
      const m=parts[tag];
      m.map=paint(tag,id,cfg);
      m.roughness=cfg.roughness+.115;
      m.metalness=cfg.metalness*.8; m.needsUpdate=true;
    }
    parts.white.color.set(cfg.base);parts.ink.color.set(cfg.secondary);
  };
  return parts;
}
export function raceBody(root,mats) {
  const p=mats.race;
  // Upper shell narrows in front of the cockpit, flares into the wing shoulder,
  // then splits visually into two rounded fairings across the rear deck.
  surface(root,[
    [-8.6,.003,.005,.005,.015],[-8.29,.129,.11,.115,.014],[-7.45,.37,.26,.268,.026],
    [-6.25,.57,.396,.38,.037],[-5.12,.765,.48,.5,.044],[-4,.92,.54,.568,.044],
    [-3,1.04,.58,.628,.044],[-2,1.32,.625,.666,.043],[-1,1.71,.65,.66,.04],
    [.33,1.976,.626,.644,.04],[1.9,2.084,.55,.596,.04],[3.3,2.062,.442,.496,.04],
    [4.45,1.82,.32,.38,.04],[5.05,1.413,.168,.312,.05],[5.39,1.05,.092,.18,.058],
    [5.65,.27,.035,.047,.07],[5.78,.01,.01,.01,.07]
  ],[p.hull,p.hullR],.92,(x,z,c)=>Math.max(0,c)*.128*Math.cos(Math.min(1,Math.abs(x)/1.42)*Math.PI)*T.MathUtils.smoothstep(z,-5,-.35)*(1-T.MathUtils.smoothstep(z,-.35,2.5)));
  for(const s of [-1,1]){
    const pod=surface(root,[[-2.29,.322,.163,.203,-.142],[-2.02,.412,.312,.298,-.128],
      [-1.64,.482,.422,.368,-.092],[-.34,.549,.52,.48,-.02],
      [1.55,.607,.589,.567,.047],[3.41,.598,.572,.548,.078],[4.71,.535,.536,.542,.08],
      [5.12,.507,.509,.51,.08],[5.43,.466,.466,.466,.08]],p.white,.91);
    const a=pod.geometry.attributes.position;
    for(let i=0;i<a.count;i++) a.setX(i,a.getX(i)+s*(.68+.575*(1-T.MathUtils.smoothstep(a.getZ(i),-2.3,2.2))));
    pod.geometry.computeVertexNormals();
    const cap=place(root,new T.CircleGeometry(1,24).rotateY(Math.PI),mats.darkCompositeMat);
    cap.scale.set(.324,.189,1);cap.position.set(s*1.255,-.159,-2.292);
    for(const [z,len,r,mat] of [[4.86,.045,.554,p.ink],[5.19,.45,.537,mats.titaniumMat],[5.355,.072,.545,p.bright],[4.954,.046,.552,mats.accentStripeMat]]){
      const band=place(root,new T.CylinderGeometry(r*.968,r,len,40).rotateX(Math.PI/2),mat);
      band.position.set(.68*s,.08,z);
    }
  }
}
export function raceWing(parent,side,mats) {
  const ribs=[
    [.92,-2.50,4.76,.425],[1.18,-2.38,4.58,.36],[1.47,-2.13,4.31,.265],
    [1.84,-1.72,3.94,.19],[2.32,-1.29,3.18,.144],[3.4,-.382,3.32,.111],
    [4.55,.582,3.465,.086],[5.63,1.484,3.56,.068],[6.48,2.242,3.691,.052],
    [6.57,2.362,3.647,.041],[6.62,2.48,3.596,.022]
  ];
  const geo=geometry(ribs.length-1,38,(i,t)=>{
    const [x,start,end,th]=ribs[i],a=t*2*Math.PI,f=(1-Math.cos(a))*.5;
    const z=T.MathUtils.lerp(start,end,f);
    const h=.04+th*Math.sin(a)*(1.22-.6*f);
    return [x*side,h,z,(x-.9)/5.74,1-(z+2.52)/7.3];
  },side>0);
  place(parent,geo,mats.race.wing);
}
export function raceTail(group,side,mats) {
  const ribs=[[0,-1.64,1.56,.122],[.35,-1.185,1.53,.092],[1.72,.044,1.43,.059],[2.07,.36,1.402,.046],[2.22,.52,1.362,.037],[2.245,.55,1.33,.011]];
  const geo=geometry(ribs.length-1,28,(i,t)=>{
    const [y,start,end,th]=ribs[i], a=t*Math.PI*2;
    const z=T.MathUtils.lerp(start,end,(1-Math.cos(a))*.5);
    return [th*Math.sin(a),y,z,(z+1.64)/3.2,y/2.245];
  });
  place(group,geo,[mats.race.finL,mats.race.finR]);
}


export function canopyShell(root,zCenter,yBase,mats) {
  const rim=mats.darkCompositeMat;
  const archMat=new T.MeshStandardMaterial({color:0x374856,roughness:.28,metalness:.54});
  const points=[
    [-2.04,.057,.04,.047],[-1.74,.291,.15,.058],[-1.28,.402,.345,.075],
    [-.79,.497,.529,.091],[-.33,.556,.67,.103],[.23,.576,.746,.108],
    [.72,.534,.712,.117],[1.1,.46,.598,.139],[1.46,.348,.425,.165],
    [1.76,.223,.24,.18],[2,.05,.076,.19]
  ];
  const paths=[0,1,2,3].map(k=>new T.SplineCurve(points.map((s,i)=>new T.Vector2(i,s[k]))).getPoints(40));
  const loc=(i,f)=>{
    const [z,x,y,h]=paths.map(a=>a[i].y);
    return [Math.sin(f*1.74)*x,yBase+h+Math.cos(f*1.74)*y,zCenter+z];
  };
  const geo=geometry(40,32,(i,t)=>[...loc(i,2*t-1),i/40,t]);
  const glass=place(root,geo,mats.canopyMat);glass.castShadow=false;
  for(const side of [-1,1]) {
    const edge=Array.from({length:41},(_,i)=>loc(i,side*.84));
    tube(root,edge,.037,rim);
    tube(root,edge.map(([x,y,z])=>[x*1.025,y+.036,z]),.0105,mats.titaniumMat);
  }
  for(const i of [12,32]){
    const pts=Array.from({length:17},(_,k)=>loc(i,(k-8)/8));
    tube(root,pts,.025,archMat);
    tube(root,pts.map(([x,y,z])=>[x,y,z-.025]),.014,rim);
  }
  const chair=place(root,new T.BoxGeometry(.41,.47,.21),rim);
  chair.position.set(0,yBase+.38,zCenter+.634);chair.rotation.x=.18;
  for(const s of [-1,1]){
    const strap=place(root,new T.BoxGeometry(.069,.31,.069),mats.accentStripeMat);
    strap.position.set(.137*s,yBase+.29,zCenter+.50);
    strap.rotation.x=.21;
  }
}

// Polished hub faces and layered tyres, visible in the gallery and during takeoff.
export function dressWheels(root,mainX,mainZ,noseZ,metal,rubber) {
  const silver=new T.MeshStandardMaterial({color:0xd4dfe4,metalness:.56,roughness:.28});
  const graphite=new T.MeshStandardMaterial({color:0x253343,metalness:.45,roughness:.38});
  const axis=(p,geo,mat)=>{
    const item=place(root,geo,mat);item.position.copy(p);return item;
  };
  for(const s of [-1,1]){
    for(const [x,y,z,r] of [[mainX+.13,-1.35,mainZ,.33],[.015,-1.46,noseZ,.22]]){
      const hub=new T.Vector3(s*(x+.105),y,z);
      const disk=(radius,dist,mat)=>{
        const geo=new T.CylinderGeometry(radius,radius,.024,24).rotateZ(Math.PI/2);
        axis(hub.clone().add(new T.Vector3(s*dist,0,0)),geo,mat);
      };
      disk(r*.59,0,silver);disk(r*.475,.014,graphite);disk(r*.23,.028,silver);
      axis(hub,new T.TorusGeometry(r*.775,r*.143,8,24).rotateY(Math.PI/2),rubber);
      const collar=place(root,new T.CylinderGeometry(.081,.084,.24,12),silver);
      collar.position.set(s*x,-1.064,z);
    }
    tube(root,[[s*(mainX-.4),-.38,mainZ-.36],[s*(mainX-.176),-.667,mainZ-.167],[s*(mainX+.09),-1,mainZ]],.045,metal);
  }
}

