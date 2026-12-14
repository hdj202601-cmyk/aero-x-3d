import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const pi=Math.PI, tau=2*pi;
function mapFrom(w,h,draw){
  const a=document.createElement('canvas');
  a.width=w; a.height=h;
  draw(a.getContext('2d'),w,h);
  const m=new THREE.CanvasTexture(a);
  m.colorSpace=THREE.SRGBColorSpace;
  m.anisotropy=4;
  return m;
}
function deckArt(){
  return mapFrom(2048,2048,(c,w,h)=>{
    let seed=827;
    function noise(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
    c.translate(w/2,h/2);
    const g=c.createRadialGradient(0,0,170,0,0,1110);
    g.addColorStop(0,'#627180');g.addColorStop(.5,'#465363');g.addColorStop(1,'#1b2839');c.fillStyle=g;c.fillRect(-1024,-1024,2048,2048);
    for(let i=-8;i<8;i++)for(let j=-8;j<8;j++){
      let x=i*128,y=j*128;
      c.fillStyle='rgba(4,12,21,'+(noise()*.105)+')';c.fillRect(x,y,128,128);
      c.strokeStyle='#09162071';c.lineWidth=1.25;c.strokeRect(x,y,128,128);
      c.strokeStyle='#aebed227';c.lineWidth=.8;c.strokeRect(x+1.3,y+1.3,125.4,125.4);
      c.fillStyle='#0a17255c';
      for(let u of [4,124])for(let v of [4,124])c.fillRect(x+u,y+v,1.7,1.7);
    }
    function ring(r,size,color){
      c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    }
    ring(478,2.3,'#162434');ring(487,2,'#8998a5');ring(495,6,'#ec772c');
    ring(508,2,'#233042');ring(534,1,'#c6d2d9');
    c.setLineDash([22,19]);ring(579,2,'#8fa7b9');c.setLineDash([]);
    for(let i=0;i<240;i++){
      c.save();c.rotate(tau*i/240);
      c.fillStyle=i%5?'#a4bbcc':'#ffd5a0';
      c.fillRect(-.85,-531,i%5?1.32:2.1,i%5?5:15);
      if(i%20===0){
        c.fillStyle='#c2cccfbd';c.textAlign='center';c.font='bold 17px Consolas';c.fillText(String(30*i/20).padStart(3,'0'),0,-545);
      }
      if(i%60===0){
        c.fillStyle='#f88836';c.fillRect(-4,-868,8,278);
        c.fillStyle='#e3ecf3';c.fillRect(-23,-865,2,271);c.fillRect(21,-865,2,271);
        c.fillRect(-3,-457,6,68);
      }
      if(i%60===30){
        c.fillStyle='#141f2a';c.fillRect(-121,-722,242,42);
        c.fillStyle='#596775';
        for(let k=-116;k<117;k+=5)c.fillRect(k,-720,2,38);
      }
      c.restore();
    }
    for(let i=0;i<62000;i++){
      c.fillStyle=noise()>.5?'#d1e2ea0b':'#0c192411';
      c.fillRect(noise()*2048-1024,noise()*2048-1024,.5+noise()*2,1+noise()*5);
    }
    c.lineWidth=.75;
    for(let i=0;i<330;i++)ring(470+noise()*88,noise()*1.1,'#0e12180d');
  });
}
export function createHangar(renderer,pmrem) {
  const hall=new THREE.Scene(), eye=new THREE.PerspectiveCamera(32,1,.1,156);
  hall.background=new THREE.Color(0x192b40);
  hall.fog=new THREE.FogExp2(0x324966,.019);
  let dirty=4;
  const frame=new OrbitControls(eye,renderer.domElement);
  frame.addEventListener('change',()=>dirty=3);
  frame.enablePan=false;frame.enableDamping=true;frame.dampingFactor=.092;
  frame.minPolarAngle=.14;frame.maxPolarAngle=pi*.495;
  frame.enableZoom=true;frame.zoomSpeed=.92;frame.rotateSpeed=.61;
  const stand=new THREE.Group();hall.add(stand);
  const std=(c,m=.35,r=.51)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
  const lit=(c,k=1)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k)});
  const white=lit(0xdaf3ff,3.5),blue=lit(0x55bef9,2.6),amber=lit(0xff7a25,2.2);
  const concrete=std(0x243549),iron=std(0x15202c),edge=std(0x536274),line=std(0xf67425,.12);
  const store=new Map(),matrix=new THREE.Matrix4(),tmp=new THREE.Object3D();
  function box(p,mat,x,y,z,w,h,d,a=0){
    tmp.position.set(x,y,z);tmp.rotation.set(0,0,a);tmp.scale.set(w,h,d);tmp.updateMatrix();
    matrix.multiplyMatrices(p,tmp.matrix);
    if(!store.has(mat))store.set(mat,[]);
    store.get(mat).push(matrix.clone());
  }
  function panel(parent,map,w,h,x,y,z){
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    sign.position.set(x,y,z);parent.add(sign);
  }
  const glass=mapFrom(1024,384,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#6d9cb8');g.addColorStop(.3,'#aecfdb');g.addColorStop(.72,'#e7f6fa');g.addColorStop(1,'#8eb7c9');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(0,h);
      for(let i=0;i<=w;i+=4)c.lineTo(i,258+33*j+20*Math.sin(i*.022-j*2.2)+Math.sin(i*.065)*6+7*Math.random());
      c.lineTo(w,h);c.fillStyle=['#b3c9d2','#98b1c3','#7490ac'][j];c.fill();
    }
  });
  const number=mapFrom(768,384,(c,w,h)=>{
    c.font='italic 900 245px Arial';c.fillStyle='#e4f5ff';c.fillText('03',292,266);
    c.fillStyle='#ff8126';c.transform(1,0,-.3,1,0,0);
    for(let i=0;i<3;i++)c.fillRect(197+i*54,91,32,177);
    c.resetTransform();c.fillStyle='#b1ceeb';c.font='bold 32px Consolas';c.fillText('A E R O   /   F L I G H T   B A Y',115,333);
  });
  const root=new THREE.Matrix4();
  const glowMap=mapFrom(256,128,(c,w,h)=>{
    c.scale(1,.5);
    const g=c.createRadialGradient(128,128,0,128,128,127);
    g.addColorStop(0,'#fff');g.addColorStop(.11,'#efffff9e');g.addColorStop(.48,'#ddeeff28');g.addColorStop(1,'#deefff00');
    c.fillStyle=g;c.fillRect(0,0,w,256);
  });
  function halo(parent,x,y,z,w,h,color,op){
    const s=new THREE.Sprite(new THREE.SpriteMaterial({color,map:glowMap,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:op}));
    s.position.set(x,y,z);s.scale.set(w,h,1);parent.add(s);
  }
  // Steel portal frames and mezzanine around a twelve-sided maintenance hall.
  for(let i=0;i<12;i++){
    const g=new THREE.Group();g.rotation.y=tau*i/12+.13;
    g.position.set(0,0,-26).applyQuaternion(g.quaternion);g.updateMatrix();hall.add(g);
    const p=g.matrix;
    box(p,concrete,0,8,-.3,14.1,16,.55);
    for(let j=0;j<9;j++)box(p,iron,-6.6+1.65*j,3,.04,.042,5.9,.096);
    box(p,iron,0,5.6,.33,14,.34,1.25);box(p,edge,0,5.91,.89,14,.08,.08);
    for(let j=-6;j<=6;j+=2)box(p,edge,j,6.26,.82,.06,.83,.06);
    box(p,edge,0,6.63,.82,14,.054,.056);
    box(p,edge,0,6.24,.82,14,.033,.035);
    box(p,iron,0,.32,.14,14,.64,.26);
    box(p,line,0,.72,.17,14,.09,.18);
    for(const side of [-1,1]){
      box(p,iron,side*6.68,7,.24,.55,14,1.32);
      box(p,edge,side*6.6,7,.95,.46,14,.07);
      box(p,iron,side*5.27,11.98,1.05,.24,6,.32,side*.62);
      box(p,edge,side*5.49,5.18,.25,.25,10.36,.66);
      box(p,blue,side*5.48,3.7,.6,.065,2.7,.08);
      box(p,amber,side*6.63,1.53,1.02,.14,1.79,.07);
      box(p,line,side*6.65,.53,1.01,.56,.88,.08);
      box(p,white,side*3.79,5.26,.85,3.95,.095,.1);
    }
    if(i%3===2){
      panel(g,number,8.6,4.3,0,3,.21);
      for(let j=0;j<5;j++)box(p,edge,0,9+j*1.05,.1,12,.05,.19);
    }else{
      box(p,iron,0,2.55,.08,8,4.8,.25);
      for(let j=0;j<13;j++)box(p,concrete,0,.41+j*.352,.24,7.84,.31,.14);
      box(p,white,0,4.88,.38,7,.12,.2);
      for(let j=-2;j<=2;j++)box(p,litGlass(),j*1.48,3.43,.34,1.36,.7,.03);
    }
    panel(g,glass,13.3,4.38,0,9.25,.18);
    for(let j=-6;j<=6;j++)box(p,iron,j,9.28,.25,.08,4.7,.15);
    for(let j=0;j<4;j++)box(p,iron,0,7.1+j*1.42,.28,13.7,.1,.13);
    box(p,white,0,11.74,.34,10.73,.092,.16);
    halo(g,0,9.25,1,22,12,0x8dccff,.27);
    halo(g,0,5.2,1.04,15,1.9,0x92e4ff,.42);
    halo(g,-6.5,1.37,1.06,1.65,2.3,0xff7d39,.47);
    // Alternating equipment bays.
    if(i%3!==2)for(let j=0;j<4;j++){
      const x=3.3+j%2*1.16,y=.5+Math.floor(j/2)*.9;
      box(p,iron,x,y,1,1.1,.86,1.06);box(p,edge,x,y,1.55,.91,.53,.035);
      box(p,j%2?line:concrete,x,y+.09,1.59,.72,.08,.03);
    }
  }
  function litGlass(){return glassMat|| (glassMat=lit(0x77a6c2,1.2))}
  var glassMat;
  box(root,iron,0,14.85,0,58,.6,58);
  for(let k=-4;k<=4;k++){
    box(root,edge,k*5.8,13.55,0,.28,.4,53);
    box(root,white,k*5.8,13.3,0,.09,.07,45);
  }
  const block=new THREE.BoxGeometry();
  for(const [m,items] of store){
    const b=new THREE.InstancedMesh(block,m,items.length);
    items.forEach((v,i)=>b.setMatrixAt(i,v));hall.add(b);
  }
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(54,54),new THREE.MeshStandardMaterial({map:deckArt(),metalness:.35,roughness:.45}));
  floor.rotation.x=-pi/2;floor.receiveShadow=true;hall.add(floor);
  const mirror=new Reflector(new THREE.PlaneGeometry(51,51),{color:0x758aa2,textureWidth:768,textureHeight:448,clipBias:.003,multisample:0});
  mirror.material.transparent=true;
  mirror.material.fragmentShader=mirror.material.fragmentShader.replace(/gl_FragColor = vec4\( blendOverlay\( base.rgb, color \), 1.0 \);/,'gl_FragColor = vec4( base.rgb, .13 );');
  mirror.rotation.x=-pi/2;mirror.position.y=.007;mirror.renderOrder=-4;
  mirror.material.depthWrite=false;hall.add(mirror);
  const shade=mapFrom(512,512,(c,w,h)=>{
    const g=c.createRadialGradient(256,256,0,256,256,254);
    g.addColorStop(0,'#000a13');g.addColorStop(.35,'#000a13c6');g.addColorStop(.74,'#000a133d');g.addColorStop(1,'#000a1300');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  function shadow(x,z,w,h,a){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,opacity:a}));
    m.position.set(x,.016,z);m.rotation.x=-pi/2;stand.add(m);
  }
  shadow(0,-.46,8.8,21,.85);shadow(0,1.2,16.7,7.9,.72);
  for(let s of [-1,1])shadow(s*1.62,1.55,1.24,1.7,.98);
  shadow(0,-4.16,1.1,1.35,.98);
  hall.add(new THREE.HemisphereLight(0xe3f4ff,0x778999,1.14));
  const sun=new THREE.DirectionalLight(0xfff0df,2.35);
  sun.position.set(6,14,-7);sun.castShadow=true;hall.add(sun);
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.1,far:45});
  sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00018;sun.shadow.normalBias=.015;
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  const rim=new THREE.DirectionalLight(0x99dfff,2.35);rim.position.set(-7,4,5);hall.add(rim);
  const fill=new THREE.DirectionalLight(0xc5e6ff,1.05);fill.position.set(1,3,-5);hall.add(fill);
  mirror.visible=false;
  const env=pmrem.fromScene(hall,.036,.2,105);
  hall.environment=env.texture;hall.environmentIntensity=.89;
  let bound=null,quality='medium',scale=1,transition=null,spin=false;
  const homeTarget=new THREE.Vector3(),homeVector=new THREE.Vector3();
  const mark=mode=>{for(const el of document.querySelectorAll('[data-detail]'))el.classList.toggle('chosen',el.dataset.detail===mode)};
  function spinMode(on){
    spin=on;frame.autoRotate=spin;frame.autoRotateSpeed=.84;
    document.getElementById('spin').setAttribute('aria-pressed',String(on));dirty=3;
  }
  frame.addEventListener('start',()=>{spinMode(false);transition=null});
  function inspect(mode){
    if(!bound)return;
    spinMode(false);
    const cockpit=bound.cockpitCamPos||new THREE.Vector3(0,.7,-2);
    const left=bound.wingtipLeft;
    const sideWidth=Math.abs(left.x);
    const eyeTo=new THREE.Vector3(),center=new THREE.Vector3();
    const cfg={fighter:[4.12,1.15],racer:[3.62,.74],swing:[4.55,1.26],hypersonic:[4.54,.71],airliner:[6.6,1.34],prop:[3.9,.81]}[bound.type];
    let extent=10;
    if(mode==='pilot'){
      center.set(0,1.68+cockpit.y*.7,cockpit.z);
      eyeTo.set(-.81,.30,-.54);extent=bound.type==='airliner'?10.2:8.05;
    }else if(mode==='wing'){
      center.set(-sideWidth*.52,1.92,(left.z*.49)+.1);
      eyeTo.set(-.6,.90,.52);extent=Math.max(11.8,sideWidth*1.53);
    }else if(mode==='tail'){
      center.set(0,1.7+cfg[1]*.6,cfg[0]);
      eyeTo.set(-.68,.38,.92);extent=bound.type==='racer'?13.2:12.75;
    }else{
      mode='full';center.copy(homeTarget);eyeTo.copy(homeVector);
    }
    if(mode!=='full'){
      const fov=Math.tan(eye.fov*pi/360);
      eyeTo.setLength(Math.max(5.05,extent/(2*fov*eye.aspect),extent*.41/fov));
    }
    frame.minDistance=mode==='full'?6.5*scale:3.65;
    const startV=eye.position.clone().sub(frame.target);
    const from=new THREE.Spherical().setFromVector3(startV),to=new THREE.Spherical().setFromVector3(eyeTo);
    const delta=to.theta-from.theta;to.theta=from.theta+Math.atan2(Math.sin(delta),Math.cos(delta));
    transition={at:performance.now(),initial:frame.target.clone(),center,from,to};
    mark(mode);dirty=4;
  }
  function tween(){
    if(!transition)return;
    const {initial,center,from,to,at}=transition;
    let k=Math.min(1,Math.max(0,(performance.now()-at)/790));
    if(k===1)transition=null;
    k=k*k*(3-2*k);
    const mix=(a,b)=>a+(b-a)*k;
    frame.target.lerpVectors(initial,center,k);
    eye.position.setFromSphericalCoords(mix(from.radius,to.radius),mix(from.phi,to.phi),mix(from.theta,to.theta)).add(frame.target);
    eye.lookAt(frame.target);dirty=3;
  }
  function resize(reset=true) {
    dirty=3;
    const w=window.innerWidth,h=window.innerHeight,a=w/h,portrait=a<=1;
    const span=Math.max(portrait?20.6:26.3,11.55*a)*scale;
    // Keep the camera inside the bay. A wider lens fits the same model on a narrow screen.
    const dist=Math.min(21.35,21.4*scale);
    eye.aspect=a;eye.fov=360/pi*Math.atan(span/(2*dist*a));
    const xOffset=portrait?-.028:.087;
    eye.setViewOffset(w,h,-w*xOffset,h*(portrait?.003:.029),w,h);
    frame.minDistance=6.85*scale;frame.maxDistance=22.6;
    if(reset){
      spinMode(false);mark('full');transition=null;
      homeTarget.set(0,1.58,bound?.type==='racer'?-.32:-.95*scale);
      homeVector.set(-.708,.321,-.636).normalize().multiplyScalar(dist);
      frame.target.copy(homeTarget);eye.position.copy(homeVector).add(frame.target);
      frame.update();
    }
  }
  let previewing=false,animationTime=0;
  const stationary={parked:true,throttle:0,boost:false,airbrake:false,pitchInput:0,rollInput:0,yawInput:0,gearDown:true,speed:0,mach:0,gForce:1,bayOpenTimer:0};
  function preview(on){
    previewing=on;animationTime=0;dirty=3;
    const button=document.getElementById('bench');
    button.classList.toggle('playing',on);
    button.querySelector('span').textContent=on?'停止展示':'动作展示';
    button.setAttribute('aria-pressed',String(on));
    if(!on&&bound){
      for(let i=0;i<14;i++)bound.update(.05,0,stationary);
      sun.shadow.needsUpdate=true;
    }
  }
  function park(a){
    dirty=3;
    if(bound&&bound!==a)throw Error('First return the active aircraft');
    bound=a;
    stand.add(a.mesh);a.mesh.visible=true;a.mesh.position.y=1.68;
    preview(false);
    a.mesh.traverse(o=>{if(o.isMesh&&o.material?.isMeshStandardMaterial&&!o.material.transparent)o.castShadow=true});
    scale={fighter:1,swing:1.1,hypersonic:1.06,airliner:1.26,prop:.71,racer:.91}[a.type]||1;
    sun.shadow.needsUpdate=true;
    resize(true);
    frame.enabled=true;
  }
  function leave(rig){
    if(!bound)return;
    if(previewing)preview(false);
    bound.mesh.position.y=0;rig.add(bound.mesh);bound=null;frame.enabled=false;
  }
  function render(force=false){
    tween();
    const now=performance.now();
    const d=Math.min(.065, Math.max(0,(now-(render.prev??now))/1000));
    render.prev=now;
    frame.update(d);
    if(previewing&&bound){
      animationTime+=d;
      const t=animationTime;
      bound.update(d,t,{...stationary,preview:true,throttle:.18+.18*Math.sin(t*.9),pitchInput:.83*Math.sin(t*1.9),
        rollInput:.88*Math.sin(t*1.48),yawInput:.83*Math.sin(t*1.17),airbrake:bound.type==='airliner'&&t%7>3.6});
      dirty=3;
      if(quality==='high')sun.shadow.needsUpdate=true;
    }
    if(!force&&dirty<=0)return;
    if(dirty>0)dirty--;
    const near=Math.max(.095,eye.position.y-11.8);
    if(eye.near!==near){eye.near=near;eye.updateProjectionMatrix()}
    mirror.visible=quality!=='low';
    let exposure=renderer.toneMappingExposure;
    renderer.toneMappingExposure=1.12;
    renderer.render(hall,eye);renderer.toneMappingExposure=exposure;
  }
  return {park,leave,resize,render,inspect,preview:()=>preview(!previewing),spin:()=>spinMode(!spin),reset:()=>resize(true),refresh(){dirty=3},setQuality(v){quality=v;dirty=3;sun.shadow.needsUpdate=true;},enable(value){frame.enabled=value;}};
}
