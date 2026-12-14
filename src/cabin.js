import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cabinEdition } from './cabinEditions.js';

// 独立座舱相机。仪表玻璃中央距视点 1000 个局部单位，视锥在此处高 1000。
const clamp = THREE.MathUtils.clamp;
const D = Math.PI / 180;
const styles = {
  fighter:    [0x96facf, 0x376785, '#85ffda', '#2a7b94', '#4c423b'],
  swing:      [0x5c9393, 0xb98455, '#a9fbd7', '#38768d', '#5c4633'],
  hypersonic: [0x759eff, 0x536cb1, '#85edff', '#2c5997', '#353552'],
  airliner:   [0x96bfd8, 0x547a90, '#92f2ff', '#2779c1', '#67503e'],
  racer:      [0xffb42c, 0xff841d, '#ffab22', '#168eb7', '#4c3941'],
  prop:       [0xebb05b, 0xb2753d, '#ffda92', '#278694', '#795136']
};

// 各紧固件、面板和龙骨在创建时合批。把金属、橡胶及灯带分开保留不同高光。
function parts(parent) {
  const chunks = new Map();
  const paint = new Map();
  function add(g, hex, material, x=0, y=0, z=0, rx=0, ry=0, rz=0) {
    if (!paint.has(hex)) paint.set(hex, new THREE.Color(hex));
    const c = paint.get(hex);
    if (!chunks.has(material)) chunks.set(material,{p:[], n:[], rgb:[]});
    const {p,n,rgb} = chunks.get(material);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)));
    const pos = g.attributes.position, norm = g.attributes.normal;
    for(let i=0; i<(g.index?.count ?? pos.count); i++) {
      const j = g.index ? g.index.getX(i) : i;
      p.push(pos.getX(j)+x,pos.getY(j)+y,pos.getZ(j)+z);
      n.push(norm.getX(j),norm.getY(j),norm.getZ(j));
      rgb.push(c.r,c.g,c.b);
    }
    g.dispose();
  }
  const box = (x,y,z,w,h,d,r,col,mat,rz=0) => add(
    r ? new RoundedBoxGeometry(w,h,d,1,r) : new THREE.BoxGeometry(w,h,d),
    col,mat,x,y,z,0,0,rz);
  const disk = (x,y,z,a,b,d,col,mat,n=20) => add(
    new THREE.CylinderGeometry(a,b,d,n),col,mat,x,y,z,Math.PI/2);
  function section(outline, z, thickness, bevel, color, mat) {
    const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
    add(new THREE.ExtrudeGeometry(shape,{
      depth:thickness,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2
    }),color,mat,0,0,z-thickness);
  }
  function done() {
    for(const [mat, data] of chunks){
      const g=new THREE.BufferGeometry();
      for(const [k,a] of [['position',data.p],['normal',data.n],['color',data.rgb]])
        g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));
      parent.add(new THREE.Mesh(g,mat));
    }
    chunks.clear();
  }
  return { add,box,disk,section,done };
}

function makeDashboard(panel, mats) {
  const {alloy,matte,trim,lamp,white} = mats;
  const {box,disk,section,done}=parts(panel);
  const outer=[[-560,-240],[-560,32],[-470,106],[-216,106],[-183,121],[183,121],[216,106],[470,106],[560,32],[560,-240]];
  section(outer,-20,115,10,0x242e36,matte);
  section(outer,-15,4,4,0x38434e,alloy);
  // 防眩遮光罩的厚包边、机型饰条和外侧紧固点
  section([[-576,26],[-468,115],[-215,115],[-184,130],[184,130],[215,115],[468,115],[576,26],
    [572,19],[464,99],[207,99],[178,114],[-178,114],[-207,99],[-464,99],[-572,19]],18,115,4,0x17212b,matte);
  section([[-188,118],[-176,124],[176,124],[188,118]],24,7,1.2,0xb5c0c8,trim);
  box(0,100,-5,298,6,6,2,0x070e16,matte);
  for(let i=-13;i<=13;i++) box(i*10,100,-1,3,5,3,0,0x56606d,alloy);
  for(const s of [-1,1]) {
    box(s*355,108,23,201,2,3,0,0x9ca3af,trim);
    box(s*514,68,21,108,4,3,0,0x8c989f,trim,-.67*s);
    box(s*252,108,24,17,2,2,0,0xd7cbbb,white);
    for(let j=0;j<5;j++) box(s*(458+j*5),106,23,2,5,2,0,0xa7abb1,alloy,-.48*s);
  }
  // 三块独立下沉式屏幕，共用一张动态贴图
  for(const [x,w] of [[-328,280],[0,340],[328,280]]){
    box(x,0,-11,w+16,189,23,7,0x0d1218,matte);
    box(x,0,-6,w+11,180,20,5,0x303945,alloy);
    box(x,0,-3,w+5,174,17,4,0x091116,matte);
    for(let j=-2;j<=2;j++){
      box(x+j*41,-108,0,33,20,15,3,0x121821,matte);
      box(x+j*41,-108,7,28,15,8,2,0x484f56,alloy);
      box(x+j*41,-108,11,10,1.6,2,0,0x88999a,white);
    }
  }
  for(const s of [-1,1]){
    for(const sy of [-1,1]) {
      for(const sx of [179,482]){
        const x=s*sx,y=sy*(sx>400?54:77);
        disk(x,y,2,4.5,5,3,0x090d15,matte,10);
        disk(x,y,4,3.25,3.25,3,0x8e9297,alloy,10);
        box(x,y,5.8,5,1.2,1,0,0x151920,matte,s*sy*.52);
      }
    }
    for(let j=0;j<4;j++){
      const x=s*508, y=40-j*20;
      box(x,y,-8,39,16,17,2,0x12161b,matte);
      box(x,y,1,28,6,2,0,j===0?0xe9994b:0x36525b,j===0?white:lamp);
    }
    // 铣纹旋钮和环形刻度
    const x=s*518,y=-72;
    disk(x,y,-6,37,40,18,0x0c121a,matte,44);
    for(let j=-11;j<=11;j++){
      const a=j*.212;
      box(x+32*Math.sin(a),y+32*Math.cos(a),4,1.6,j%3===0?7:4,2,0,0x89969d,white,-a);
    }
    disk(x,y,12,25,26,23,0x393f44,alloy,44);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      box(x+25*Math.sin(a),y+25*Math.cos(a),16,2.7,2.5,18,0,0x171d24,matte,-a);
    }
    disk(x,y,26,21,25,6,0x10151c,matte,36);
    box(x-s*7,y+11,29,3,17,2,0,0xf5bf76,white,s*.58);
  }
  done();
}

function makeConsoles(root,mats) {
  const {matte,alloy,white,lamp,trim}=mats;
  const {box,disk,section,done}=parts(root);
  for(const s of [-1,1]){
    const border=[[250,-45],[455,66],[1050,5],[1560,-140],[1560,-465],[250,-470]];
    section(border.map(([x,y])=>[s*x,y]),-25,175,15,0x202936,matte);
    box(721*s,44,-14,524,18,118,7,0x111820,matte,-.095*s);
    box(725*s,39,41,509,3,5,0,0x6c7c89,trim,-.095*s);
    for(const x of [586,743,900]){
      const y=-(x-586)*.095;
      box(s*x,y-73,-8,146,187,43,11,0x35404b,alloy,-s*.092);
      for(const sy of [-1,1])
        for(const sx of [-1,1]){
          disk(s*(x+sx*61),y-73+sy*78-sx*6,13,4,5,4,0x818e9b,alloy,8);
          disk(s*(x+sx*61),y-73+sy*78-sx*6,15,2.2,2,1,0x0e121a,matte,6);
        }
      if(x!==743){
        box(s*x,y-35,15,104,60,17,6,0x090f16,matte);
        for(let j=0;j<6;j++){
          box(s*x,y-13-9*j,22,94,4,11,1,0x45505b,alloy);
        }
        for(const k of [-1,1]){
          const q=s*x+k*27;
          disk(q,y-105,20,20,23,23,0x192129,matte);
          disk(q,y-105,33,15,19,13,0x626f76,alloy);
          disk(q,y-105,40,12,13,2,0x182029,matte);
          box(q-2,y-96,42,3,10,1,0,0xb7c5bd,white,.3);
        }
      } else {
        for(let j=0;j<3;j++){
          for(let k=0;k<2;k++){
            const a=x*s+(k-.5)*53, b=y-20-48*j;
            box(a,b,18,45,40,15,4,0x060c12,matte);
            box(a,b,27,40,33,12,4,0x27313d,alloy);
            box(a,b+8,34,23,4,3,0,(j===1&&k===1)?0xf7a75e:0x8aafb5,j===1&&k===1?white:lamp);
            box(a,b-6,34,13,2,2,0,0x879097,white);
          }
        }
      }
    }
  }
  done();
}

function makeFrame(frame,mats) {
  const {matte,alloy,trim,white}=mats;
  const {box,disk,add,done}=parts(frame);
  for(const s of [-1,1]){
    const centers=[[315,585,-1060],[536,509,-1050],[698,358,-1030],
      [808,118,-1010],[835,-73,-980],[795,-244,-926],[770,-390,-875]];
    const rail=(offset,dz,r,color,mat)=>{
      const curve=new THREE.CatmullRomCurve3(centers.map(([x,y,z],i)=>
        new THREE.Vector3((x+offset*Math.min(.45+i*.25,1))*s,y+offset*Math.max(0,1-i*.34),z+dz)));
      add(new THREE.TubeGeometry(curve,52,r,10,false),color,mat);
    };
    rail(0,0,25,0x19232e,matte);
    rail(24,-8,18,0x46505d,alloy);
    rail(-21,-4,8,0x090d11,matte);
    rail(-15,16,4,0x8e9fa9,alloy);
    rail(14,17,3,0x627184,trim);
    rail(-28,-1,1.4,0x636d72,white);
    const curve=new THREE.CatmullRomCurve3(centers.map(([x,y,z])=>new THREE.Vector3(x*s,y,z)));
    for(let i=1;i<11;i++){
      const p=curve.getPointAt(i/12);
      const tangent=curve.getTangentAt(i/12);
      const a=Math.atan2(tangent.y,tangent.x)+Math.PI/2;
      if(i===4||i===8){
        box(p.x,p.y,p.z+19,68,32,26,5,0x2e3943,alloy,a);
        box(p.x,p.y,p.z+32,48,6,3,0,0x0e141c,matte,a);
      } else {
        disk(p.x,p.y,p.z+24,6.5,7.5,4,0x0b1016,matte,12);
        disk(p.x,p.y,p.z+27,4.7,5,4,0x737d81,alloy,8);
        box(p.x,p.y,p.z+29,6,1.6,1,0,0x0c151a,matte,a+.43);
      }
    }
    // 两侧舱沿
    box(804*s,-323,-937,548,113,112,16,0x202936,matte,.47*s);
    box(800*s,-280,-884,512,13,20,5,0x6a7882,alloy,.47*s);
    box(809*s,-307,-879,435,10,14,4,0x11161e,matte,.47*s);
    for(let j=0;j<5;j++)
      disk(s*(646+j*69),-390+j*35,-871,6,8,9,0x5e6b75,alloy,8);
  }
  done();
}

// 一个小型动态纹理驱动三个玻璃显示器。所有量值均来自游戏当前帧。
function displays(panel) {
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{alpha:false});
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.generateMipmaps=false;
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
  for(const [x,w] of [[-328,280],[0,340],[328,280]]){
    const g=new THREE.PlaneGeometry(w,166);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setX(i,(468+x+w*(uv.getX(i)-.5))/936);
    const face=new THREE.Mesh(g,mat);
    face.position.set(x,0,6);
    panel.add(face);
  }
  const white='#e6ffff', amber='#ffd188', muted='#91b6c2';
  let unit=0;
  const label=(s,x,y,sz,color=white,align='left',bold=600)=>{
    ctx.font=bold+' '+sz+'px "Consolas","SFMono-Regular",monospace';
    ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(s,x,y);
  };
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  function line(x,y,x1,y1,c,w=1) {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);
    ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();
  }
  function arc(x,y,r,start,end,w,c){
    ctx.beginPath();ctx.arc(x,y,r,start,end);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();
  }
  function readout(st,hdg,alt,speed,style,height,compact) {
    const scale=height>1240?2:height>850?1.5:1;
    if(unit!==scale){
      // WebGL2 texture storage is immutable once the first image uploads.
      if(unit)tex.dispose();
      unit=scale;canvas.width=936*unit;canvas.height=166*unit;
      ctx.setTransform(unit,0,0,unit,0,0);
    }
    const accent=style[2];
    const title=compact?22:17;
    const bg=ctx.createLinearGradient(0,0,0,166);
    bg.addColorStop(0,'#112431');bg.addColorStop(.6,'#041219');bg.addColorStop(1,'#08131a');
    rect(0,0,936,166,bg);
    // 左屏，速度和动力
    label('SPD',14,29,title,accent);
    label('KTS',164,29,title,muted,'right');
    const v=String(Math.round(Math.max(0,speed)));
    label(v,162,94,v.length>3?60:72,white,'right');
    const throttle=clamp(st.throttle||0,0,1);
    const a=2.35,range=Math.PI*1.5;
    arc(221,66,42,a,a+range,7,'#274556');
    arc(221,66,42,a,a+range*throttle,7,throttle>.92?amber:accent);
    for(let j=0;j<=10;j++){
      const r=a+j*range/10, x=Math.cos(r),y=Math.sin(r);
      line(221+x*47,66+y*47,221+x*51,66+y*51,muted,1.5);
    }
    label(Math.round(throttle*100)+'%',221,74,compact?26:23,white,'center');
    label('THR',221,103,17,muted,'center');
    line(13,116,266,116,'#315160',2);
    label('M '+Number(st.mach??speed/661.5).toFixed(2),14,149,title+5,accent);
    label(Number(st.gForce??1).toFixed(1)+' G',265,149,title+5,white,'right');
    // 主飞行显示器。地平线与俯仰刻度共用旋转中心。
    const roll=(st.roll||0)+(st.barrelRollAngle||0);
    const pitch=(st.pitch||0)/D;
    ctx.save();
    ctx.beginPath();ctx.rect(298,0,340,166);ctx.clip();
    ctx.translate(468,98);ctx.rotate(roll);
    ctx.translate(0,pitch*2.55);
    const horizon=ctx.createLinearGradient(0,-80,0,86);
    horizon.addColorStop(0,style[3]);horizon.addColorStop(.49,'#5899ab');
    horizon.addColorStop(.495,style[4]);horizon.addColorStop(1,'#13212c');
    rect(-560,-560,1120,1120,horizon);
    rect(-560,-1,1120,2,white);
    const nearest=Math.round(pitch/10);
    for(let j=nearest-6;j<=nearest+6;j++){
      if(!j) continue;
      const y=-25.5*j;
      for(let k of [-1,1]){
        line(13*k,y,39*k,y,'#defaff',1.4);
        line(39*k,y,39*k,y+Math.sign(j)*4,'#defaff',1.4);
        if(Math.abs(j)%2===0)label(Math.abs(j)*10,k*54,y+5,13,white,'center');
      }
      line(-10,y+12.75,10,y+12.75,'#defaff',1.3);
    }
    ctx.restore();
    // 固定机翼符号、滚转角和俯仰角
    for(let k of [-1,1]){
      for(const [col,w] of [['#132a32',8],[amber,4]]){
        line(468+68*k,98,468+28*k,98,col,w);
        line(468+28*k,98,468+28*k,109,col,w);
        line(468,97,468+11*k,105,col,w);
      }
    }
    const bank=Math.atan2(Math.sin(roll),Math.cos(roll))/D;
    rect(298,131,92,35,'#041119bf');rect(546,131,92,35,'#041119bf');
    label('P '+Math.round(pitch)+'°',344,155,title,white,'center');
    label('R '+Math.round(bank)+'°',592,155,title,white,'center');
    // 动态航向尺
    rect(298,0,340,36,'#041019eb');
    const norm=n=>((Math.round(n)%360)+360)%360;
    for(let v=Math.floor(hdg/5)*5-25;v<hdg+26;v+=5){
      const x=468+(v-hdg)*6.4;
      if(x<302||x>634)continue;
      line(x,35,x,v%10===0?24:29,muted,2);
      if(v%10===0&&x>314&&x<622&&Math.abs(x-468)>61)
        label(({0:'N',90:'E',180:'S',270:'W'})[norm(v)]||String(norm(v)).padStart(3,'0'),x,19,16,muted,'center');
    }
    rect(421,0,94,36,'#07232d');
    rect(428,34,80,2,accent);
    label(String(norm(hdg)).padStart(3,'0')+'°',468,28,compact?32:29,accent,'center');
    // 右屏，高度和升降趋势
    label('ALT',671,29,title,accent);
    label('M',871,29,title,muted,'right');
    const al=String(Math.round(alt));
    label(al,871,94,al.length>=6?53:65,white,'right');
    const vs=st.verticalSpeed||0;
    const vy=65-clamp(vs/85,-1,1)*48;
    for(let j=0;j<11;j++) rect(892,14+j*10,j===5?23:j%2===0?16:9,2,muted);
    rect(886,16,3,100,'#315160');
    rect(886,65,3,vy-65,vs>=0?accent:amber);
    ctx.fillStyle=vs>=0?accent:amber;
    ctx.beginPath();ctx.moveTo(899,vy);ctx.lineTo(920,vy+7);ctx.lineTo(920,vy-7);ctx.fill();
    line(669,116,922,116,'#315160',2);
    label((Math.round(vs)>0?'+':'')+Math.round(vs)+' M/S',671,149,title+4,vs<0?amber:accent);
    label(st.autopilot?'AUTO':'MAN',921,149,title+4,st.autopilot?accent:muted,'right');
    // 玻璃边缘的柔光
    const gloss=ctx.createLinearGradient(0,0,55,164);
    gloss.addColorStop(0,'#bde9ff11');gloss.addColorStop(.68,'#a9ccdf06');
    gloss.addColorStop(.69,'#6a99b200');gloss.addColorStop(1,'#46566006');
    rect(0,0,936,166,gloss);
    tex.needsUpdate=true;
  }
  return readout;
}

// 玻璃的边缘光、微弱的仪表虚像和风挡上的水滴不需要拷贝主场景缓冲。
function canopy(scene) {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{sun:{value:new THREE.Vector3()},flex:{value:new THREE.Vector2()}},
    vertexShader:`varying vec2 q;
      void main(){q=position.xy;gl_Position=vec4(q,0.999,1.);}`,
    fragmentShader:`varying vec2 q;
      uniform vec3 sun;uniform vec2 flex;
      void main(){
        vec2 uv=q+flex;
        float edge=pow(max(abs(uv.x),abs(uv.y)*0.84),4.);
        float ray=uv.x+0.53*uv.y-0.18*uv.y*uv.y;
        float sheen=exp(-abs(ray+.51)*11.)*.04 + exp(-abs(ray+.41)*95.)*.042;
        float ghost=abs(uv.y+.47+.14*uv.x*uv.x);
        float blink=step(.6,fract(uv.x*56.))*smoothstep(.18,.53,abs(uv.x));
        float mirror=(1.-smoothstep(.003,.024,ghost))*blink*.092;
        float glow=.012+.15*edge+sheen+mirror;
        vec3 col=mix(sun,vec3(.35,.84,.94),clamp(mirror*12.+.29*edge,0.,1.));
        gl_FragColor=vec4(col,glow);
      }`
  }));
  mesh.frustumCulled=false;mesh.renderOrder=1;scene.add(mesh);
  const n=670;
  const g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
  g.setIndex([0,1,2,1,3,2]);
  const data=new Float32Array(n*4);
  for(let i=0;i<data.length;i++)data[i]=Math.random();
  g.setAttribute('seed',new THREE.InstancedBufferAttribute(data,4));
  g.instanceCount=n;
  const drops=new THREE.Mesh(g,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{time:{value:0},speed:{value:0},aspect:{value:1}},
    vertexShader:`attribute vec4 seed;
      uniform float time,speed,aspect;
      varying vec2 q; varying float alpha;
      void main(){
        q=position.xy;
        float t=fract(seed.z+time*(.34+.42*seed.w));
        float size=.0011+pow(seed.w,4.)*.0074;
        vec2 origin=seed.xy*2.2-1.1;
        vec2 dir=normalize(vec2(origin.x*aspect,origin.y*.51+.72));
        float travel=step(.36,seed.z)*(.07+speed*.54);
        vec2 center=origin+dir*vec2(1./aspect,1.)*travel*t*t;
        float stretch=1.42+travel*7.*t;
        vec2 delta=vec2(dir.y,-dir.x)*q.x*size+dir*q.y*size*stretch;
        alpha=smoothstep(0.,.14,t)*(1.-smoothstep(.65,1.,t))*(.3+.34*seed.z);
        gl_Position=vec4(center+delta*vec2(1./aspect,1.),.998,1.);
      }`,
    fragmentShader:`varying vec2 q; varying float alpha;
      void main(){
        vec2 p=vec2(q.x*(1.1-.4*q.y),q.y);
        float r=length(p);
        float rim=smoothstep(.51,.9,r);
        float light=clamp(.29+p.y*.44+rim*.5+exp(-14.*length(p-vec2(-.37,.43)))*1.6,0.,1.);
        gl_FragColor=vec4(mix(vec3(.025,.09,.15),vec3(.91,.98,1.),light),
          alpha*(1.-smoothstep(.87,1.,r))*(.53+.47*rim));
      }`
  }));
  drops.frustumCulled=false;drops.renderOrder=2;scene.add(drops);
  return {glass:mesh.material.uniforms,drops};
}

const atmosphere={
  day:[0xe0f1ff,0xffefd9,2.28,2.1,.78,.87,.94],
  sunset:[0x9ecbf9,0xffb879,1.88,2.64,.9,.71,.58],
  storm:[0x85aed4,0xccdcf9,1.46,1.28,.38,.53,.67],
  night:[0x4b79b3,0x739fde,1.3,1.18,.11,.33,.58]
};

export function createCabin(){
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(2*Math.atan(.5)/D,1,90,3100);
  const base=new THREE.Group(), panel=new THREE.Group(), frame=new THREE.Group(), consoleWings=new THREE.Group();
  panel.rotation.x=-.20;
  consoleWings.position.set(0,-380,-1040);
  consoleWings.rotation.x=-.17;
  base.add(frame,panel,consoleWings);
  scene.add(base);
  const lit=(specular,shininess)=>new THREE.MeshPhongMaterial({
    vertexColors:true,specular,shininess,toneMapped:false
  });
  const lamps=()=>new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const mats={
    alloy:lit(0x526275,37),matte:lit(0x1b242e,10),trim:lit(0x8294a4,55),
    lamp:lamps(),white:lamps()
  };
  makeFrame(frame,mats);
  makeDashboard(panel,mats);
  makeConsoles(consoleWings,mats);
  const readout=displays(panel);
  // 按需创建各款驾驶舱，换机时复用材质和已准备好的几何体。
  const standard={root:base,panel,frame,readout};
  const editions=new Map();
  let current=standard;
  const {glass,drops}=canopy(scene);
  const rain=drops.material.uniforms;
  const sky=new THREE.HemisphereLight(0xdcefff,0x465261,2);
  const key=new THREE.DirectionalLight(0xffe3c4,1.6);
  const bounce=new THREE.PointLight(0x72e4e8,33000,720);
  bounce.position.set(0,-241,-688);
  scene.add(sky,key,bounce);
  const sizes=new THREE.Vector2();
  let previousType,previousPreset,previousUpdate=-1,previousFrame=-1;
  let width=0,height=0,compact=false;
  let lean=0,dip=0,back=0;
  function render(renderer,st,type,preset,elapsed,dt,headingDeg,altitudeM,speedKts) {
    renderer.getDrawingBufferSize(sizes);
    if(!(sizes.x>0&&sizes.y>0))return;
    const style=styles[type]||styles.fighter;
    const reset=elapsed-previousFrame>.2||elapsed<previousFrame||previousFrame<0;
    let refresh=reset;
    if(type!==previousType) {
      current.root.visible=false;
      if(type==='racer'||type==='prop'||type==='airliner') {
        if(!editions.has(type)){
          const variant=cabinEdition(type,parts,mats,displays);
          editions.set(type,variant);
          scene.add(variant.root);
        }
        current=editions.get(type);
      }else current=standard;
      current.root.visible=true;
    }
    if(width!==sizes.x||height!==sizes.y||type!==previousType) {
      width=sizes.x;height=sizes.y;
      const aspect=width/height;
      camera.aspect=aspect;
      camera.updateProjectionMatrix();
      compact=aspect<1;
      const sx=Math.min(1,aspect/1.085);
      const sy=type==='racer'||type==='prop'
        ?Math.min(1,.16+aspect*.82):Math.min(1,.32+aspect*.66);
      // 给舱沿留出真实的前后深度，窄屏时也不会压住仪表的两端。
      const depth=.814;
      current.panel.position.set(0,(-(current.center??380)-(1-sy)*90)*depth,-1000*depth);
      current.panel.scale.set(sx*depth,sy*depth,depth);
      current.frame.scale.set(aspect/1.78,1,1);
      consoleWings.scale.x=Math.max(.76,aspect/1.78);
      rain.aspect.value=aspect;
      refresh=true;
    }
    if(type!==previousType||preset!==previousPreset||reset){
      const [a,b,e,k,r,g,blue]=atmosphere[preset]||atmosphere.day;
      sky.color.set(a);sky.intensity=e;key.color.set(b);key.intensity=k;
      glass.sun.value.set(r,g,blue);
      drops.visible=preset==='storm';
      mats.lamp.color.set(style[0]);mats.trim.color.set(style[1]);
      bounce.color.set(style[0]);
      previousType=type;previousPreset=preset;refresh=true;
    }
    const roll=(st.roll||0)+(st.barrelRollAngle||0);
    const bank=Math.sin(roll), t=elapsed;
    const follow=reset?1:1-Math.exp(-Math.min(.1,dt)*6.8);
    const rapid=clamp(speedKts/900,0,1);
    lean+=(clamp((st.rollInput||0)*9+bank*4,-14,14)-lean)*follow;
    dip+=(clamp((st.pitchInput||0)*6-((st.gForce||1)-1)*1.85,-11,8)-dip)*follow;
    back+=((st.boost?13:0)+rapid*4-back)*follow;
    const jitter=(st.boost ? .55 : .19)*rapid;
    camera.position.set(lean+Math.sin(t*21)*jitter,dip+.86*Math.sin(t*1.5)+Math.sin(t*35)*jitter,back);
    camera.rotation.z=lean*.00052;
    key.position.set(-1.1*Math.cos(roll)+.46*bank,1.25*Math.cos(roll)+.7*bank,.86);
    glass.flex.value.set(lean*.002+Math.sin((st.yaw||0)*2)*.1,dip*.003);
    if(drops.visible){
      rain.time.value=elapsed;
      rain.speed.value=rapid;
    }
    // 限制贴图上传频率，摄像机和玻璃仍按渲染帧率更新。
    if(refresh||elapsed-previousUpdate>=1/30-1e-4) {
      current.readout(st,headingDeg,altitudeM,speedKts,style,height,compact);
      previousUpdate=elapsed;
    }
    previousFrame=elapsed;
    const autoClear=renderer.autoClear;
    try{
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,camera);
    } finally {
      renderer.autoClear=autoClear;
    }
  }
  function dispose(){
    const materials=new Set();
    scene.traverse(obj=>{
      if(!obj.isMesh)return;
      obj.geometry.dispose();materials.add(obj.material);
    });
    for(const mat of materials){mat.map?.dispose();mat.dispose()}
    scene.clear();
  }
  return {render,dispose};
}
