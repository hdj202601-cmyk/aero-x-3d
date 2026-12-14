import * as THREE from 'three';

const D = Math.PI/180, TAU=2*Math.PI;
const clamp=THREE.MathUtils.clamp;
const cream='#ffeab9', orange='#ffab16', white='#f3fcff', aqua='#8de7e6';
const hdg=n=>String((Math.round(n)%360+360)%360).padStart(3,'0');
const power=s=>clamp(s.throttle||0,0,1);
const roll=s=>(s.roll||0)+(s.barrelRollAngle||0);

// 由一张前面板贴图切出若干圆形及矩形表面，外圈和压环另用实体几何体。
function instruments(panel,w,h) {
  const canvas=document.createElement('canvas');
  const c=canvas.getContext('2d',{alpha:false});
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
  const mat=new THREE.MeshBasicMaterial({map,toneMapped:false});
  const geometry=new THREE.BufferGeometry(),p=[],uv=[],indices=[];
  function face(x,y,z,width,height=width,circle=true){
    const g=circle?new THREE.CircleGeometry(width/2,64):new THREE.PlaneGeometry(width,height);
    const pos=g.attributes.position;
    const offset=p.length/3;
    for(let i=0;i<pos.count;i++){
      const u=x+pos.getX(i),v=y+pos.getY(i);
      p.push(u,v,z);uv.push(.5+u/w,.5+v/h);
    }
    for(const k of g.index.array)indices.push(offset+k);
    g.dispose();
  }
  function finish(){
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    panel.add(new THREE.Mesh(geometry,mat));
  }
  let unit=0;
  function update(height) {
    const k=height>1020?2:height>630?1.5:1;
    if(k!==unit) {
      if(unit)map.dispose();
      unit=k;canvas.width=w*k;canvas.height=h*k;
      c.setTransform(k,0,0,k,canvas.width/2,canvas.height/2);
    }
    c.fillStyle='#080d12';c.fillRect(-w/2,-h/2,w,h);
    map.needsUpdate=true;
  }
  return {face,finish,update,c};
}

// 烘焙面板材质。用局部平面坐标展开织纹与木纹，避免在每帧上传。
function finishPlate(panel,profile,sport){
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=384;
  const c=canvas.getContext('2d');
  c.fillStyle=sport?'#121921':'#794127';
  c.fillRect(0,0,1536,384);
  if(sport){
    c.translate(768,192);c.rotate(-.59);
    for(let i=-157;i<=157;i++) for(let j=-111;j<=111;j++) {
      const first=((j-i+1024)%4)<2;
      const x=i*6,y=j*6;
      c.fillStyle=first?'#26303b':'#171d26';c.fillRect(x,y,6,6);
      c.fillStyle=first?'#37424e':'#242b33';
      if(first)c.fillRect(x,y+1,6,1.5);
      else c.fillRect(x+1,y,1.5,6);
    }
  }else{
    for(let j=-16;j<402;j++){
      c.beginPath();
      for(let i=0;i<1550;i+=8){
        const y=j+9*Math.sin(i*.0075+j*.018)+3*Math.sin(i*.024+j*.065)+1.5*Math.sin(i*.042+j*.17);
        c.lineTo(i,y);
      }
      c.strokeStyle=j%4?'#4b1a0d6e':'#ffa8566b';c.lineWidth=1+Math.sin(j*74)*.83;c.stroke();
    }
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  const shape=new THREE.Shape(profile.map(([x,y])=>new THREE.Vector2(x,y)));
  const g=new THREE.ShapeGeometry(shape);
  const pos=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/1100+.5,pos.getY(i)/280+.5);
  const plate=new THREE.Mesh(g,new THREE.MeshPhongMaterial({
    map:tex,specular:0x373333,shininess:23,emissiveMap:tex,emissive:0x909090,toneMapped:false
  }));
  plate.position.z=-1;panel.add(plate);
}

function mark(c,str,x,y,size,color=white,bold=600,face='Consolas,monospace'){
  c.fillStyle=color;c.font=bold+' '+size+'px '+face;
  c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y);
}
function stroke(c,x,y,xx,yy,color,w=1){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
}
function arc(c,r,start,end,w,color){
  c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function disk(c,r,col){
  c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
}
function scale(c,r,from,to,n,major,col,w=1.4) {
  for(let i=0;i<=n;i++){
    const a=from+(to-from)*i/n;
    const x=Math.cos(a),y=Math.sin(a),big=i%major===0;
    const k=r-(big?10:4);
    stroke(c,x*k,y*k,x*r,y*r,col,big?w*1.72:w);
  }
}
function attitude(c,r,st,sport){
  c.save();c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
  c.save();c.rotate(roll(st));c.translate(0,(st.pitch||0)/D*2.1);
  const fill=c.createLinearGradient(0,-85,0,85);
  fill.addColorStop(0,sport?'#04375e':'#124467');
  fill.addColorStop(.499,sport?'#44b6dd':'#68a6bd');
  fill.addColorStop(.501,sport?'#7c4933':'#a17149');
  fill.addColorStop(1,sport?'#201c21':'#382c21');
  c.fillStyle=fill;c.fillRect(-150,-500,300,1000);
  stroke(c,-130,0,130,0,white,2);
  for(let j=-9;j<=9;j++){
    if(!j)continue;
    const y=-j*21;
    for(const s of [-1,1])stroke(c,s*8,y,s*24,y,white,1.7);
    stroke(c,-6,y-10,6,y-10,white);
    if(!(j%2))for(const s of [-1,1])mark(c,Math.abs(j*10),34*s,y,12);
  }
  c.restore();
  arc(c,r-7,0,TAU,15,'#0214217e');
  scale(c,r-2,-150*D,-30*D,12,3,cream,1.65);
  c.save();c.rotate(roll(st));
  c.fillStyle=orange;c.beginPath();c.moveTo(0,9-r);c.lineTo(-6,19-r);c.lineTo(6,19-r);c.fill();
  c.restore();
  for(const s of [-1,1])for(const [col,w] of [['#081723',8],[sport?'#ffbd28':cream,4]]){
    stroke(c,52*s,0,22*s,0,col,w);
    stroke(c,22*s,0,22*s,8,col,w);
    stroke(c,0,-2,10*s,6,col,w);
  }
  if(sport){
    c.fillStyle='#030f19cf';c.fillRect(-36,34,72,25);
    mark(c,(st.pitch>0?'+':'')+Math.round((st.pitch||0)/D)+'°',0,47,20);
  }
  c.restore();
}

function sportGauge(c,r,label,val,fraction,c1){
  const from=138*D,to=402*D;
  const a=from+clamp(fraction,0,1)*(to-from);
  const shade=c.createLinearGradient(0,-r,0,r);
  shade.addColorStop(0,'#142632');shade.addColorStop(.84,'#050c15');
  disk(c,r,shade);
  arc(c,r-7,from,to,9,'#263645');arc(c,r-7,from,a,9,c1);
  scale(c,r-15,from,to,40,5,'#cce3ed',1.3);
  c.save();c.rotate(a);
  c.fillStyle=white;c.beginPath();c.moveTo(r-25,0);c.lineTo(r,-4.4);c.lineTo(r,4.4);c.fill();
  c.restore();
  mark(c,label,0,-30,16,c1);
  mark(c,val,0,6,String(val).length>4?34:String(val).length>3?43:52,white,700);
  for(let j=-2;j<=2;j++)stroke(c,j*9-3,51,j*9+3,40,c1,4);
}

function classicGauge(c,r,name,value,max,step,factor=1){
  const from=147*D,to=393*D;
  const a=from+clamp(value/max,0,1)*(to-from);
  disk(c,r,'#10161b');
  const n=Math.round(max/step);
  scale(c,r-4,from,to,n*4,4,cream,1.1);
  arc(c,r-2,to-27*D,to,3,'#e85732');
  for(let j=0;j<=n;j++){
    const a=from+(to-from)*j/n;
    mark(c,j*step/factor,(r-23)*Math.cos(a),(r-23)*Math.sin(a),j*step/factor<100?14:12,cream);
  }
  mark(c,name,0,-23,name.length>6?11:13,'#dccda5',700,'Georgia,serif');
  c.save();c.rotate(a);
  c.fillStyle='#fff3d1';c.beginPath();c.moveTo(-13,3.8);c.lineTo(-13,-3.8);c.lineTo(r-8,0);c.fill();
  stroke(c,r-27,0,r-9,0,'#ff5b33',3.2);
  c.restore();disk(c,8,'#080908');disk(c,4,'#a48963');
  c.fillStyle='#050707';c.fillRect(-31,29,62,27);
  mark(c,Math.round(value),0,43,value>=10000?20:24,cream);
}
function compass(c,r,heading){
  disk(c,r,'#10161b');
  c.save();c.rotate(-heading*D);
  scale(c,r-3,0,TAU,72,3,cream);
  for(let i=0;i<12;i++){
    mark(c,i%3===0?'NESW'[i/3]:i*3,0,23-r,i%3===0?17:13,i===0?'#ff7b49':cream);
    c.rotate(Math.PI/6);
  }
  c.restore();
  c.fillStyle='#ffc066';c.beginPath();c.moveTo(-6,5-r);c.lineTo(6,5-r);c.lineTo(0,18-r);c.fill();
  mark(c,hdg(heading)+'°',0,1,26,cream);
  mark(c,'HDG',0,24,12,'#bd9b68');
}

function roundDeck(panel,sport,parts,mats){
  const {box,disk:stud,section,done}=parts(panel);
  const {alloy,matte,white:lit}=mats;
  const board=instruments(panel,1024,288);
  const {c}=board;
  const x1=sport?184:188, x2=sport?354:370;
  const profile=sport?
    [[-545,-168],[-535,-17],[-435,97],[-282,97],[-232,52],[-141,52],[-74,118],[74,118],[141,52],[232,52],[282,97],[435,97],[535,-17],[545,-168]]:
    [[-542,-160],[-531,5],[-459,86],[-273,99],[-137,97],[-79,113],[79,113],[137,97],[273,99],[459,86],[531,5],[542,-160]];
  section(profile,-12,105,9,sport?0x1b2028:0x3e231a,matte);
  finishPlate(panel,profile,sport);
  const edge=profile.slice(1,-1);
  section(edge.concat([...edge].reverse().map(([x,y])=>[x,y-9])),7,19,3,sport?0x252b31:0x513727,matte);
  section(edge.map(([x,y])=>[x,y-7]).concat([...edge].reverse().map(([x,y])=>[x,y-10])),11,4,0.6,
    sport?0xff9a15:0xb19664,sport?lit:alloy);
  for(const x of [-x2,-x1,0,x1,x2]){
    const mid=x===0, inner=Math.abs(x)===x1;
    if(inner&&sport)continue;
    const r=mid?88:inner?68:76;
    const brass=sport?0x66717a:0xc39958;
    stud(x,0,1,r+13,r+16,8,0x070b0f,matte,64);
    stud(x,0,7,r+9,r+13,9,brass,alloy,64);
    stud(x,0,12,r+6,r+9,6,0x19202a,matte,64);
    stud(x,0,15,r+2,r+5,2,sport?0x94610c:0x998164,alloy,64);
    board.face(x,0,16.6,r*2);
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const d=(r+10)*.71;
      stud(x+sx*d,sy*d,13,3,3.8,3,0xc2bba6,alloy,8);
      box(x+sx*d,sy*d,15,4.7,1,1,0,0x15191e,matte,.62*sx*sy);
    }
  }
  for(const s of [-1,1]){
    const x=x1*s;
    if(sport){
      box(x,-9,4,138,100,14,7,0x454951,alloy);
      box(x,-9,11,133,94,8,4,0x070c12,matte);
      board.face(x,-9,15.5,126,88,false);
      for(let k=0;k<3;k++)box(x+(k-1)*20,-75,5,13,9,9,0,0xff9816,lit,.44);
      for(let k=0;k<4;k++)box(s*(463+k*10),-8,4,6,42,6,1,0x15181c,matte,-s*.57);
    }
    const x0=s*470;
    stud(x0,-57,4,23,26,17,0x18202a,matte,32);
    stud(x0,-57,16,19,21,12,sport?0xeca420:0xb49971,alloy,32);
    stud(x0,-57,21,15,17,8,0x18202a,matte,32);
    box(x0-3,-50,26,3,13,2,0,sport?0xffc74e:0xedd4a7,lit,.48);
    for(let i=0;i<3;i++){
      const x=s*(128+i*51);
      stud(x,-92,3,7,8,8,0x8d9ba4,alloy,12);
      stud(x,-92,8,4,5,4,0x252629,matte,6);
    }
  }
  if(sport){
    box(0,104,15,137,18,7,3,0x080d10,matte);
    board.face(0,104,19.5,132,13,false);
  }
  board.finish();done();
  return function readout(st,heading,alt,speed,style,height) {
    board.update(height);
    for(const x of [-x2,-x1,0,x1,x2]){
      c.save();c.translate(x,0);
      const r=x===0?88:Math.abs(x)===x1?68:76;
      if(Math.abs(x)!==x1||!sport){
        c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
      }
      if(x===0) attitude(c,r,st,sport);
      else if(sport){
        if(x===-x2)sportGauge(c,r,'KTS',Math.round(speed),speed/650,orange);
        if(x===x2)sportGauge(c,r,'ALT M',Math.round(alt),alt/4500,aqua);
        if(x===-x1){
          mark(c,'NX-7',0,-18,24,orange,900,'Arial,sans-serif');
          mark(c,hdg(heading)+'°',0,13,34);
          mark(c,st.autopilot?'AUTO':'MANUAL',0,39,16,aqua);
        }
        if(x===x1){
          mark(c,'PWR',0,-18,17,orange);
          mark(c,Math.round(power(st)*100)+'%',0,13,34);
          mark(c,(st.gForce??1).toFixed(1)+' G',0,39,17,aqua);
        }
      } else {
        if(x===-x2)classicGauge(c,r,'KNOTS',speed,500,50);
        if(x===-x1)compass(c,r,heading);
        if(x===x1)classicGauge(c,r,'M ×1000',alt,10000,1000,1000);
        if(x===x2)classicGauge(c,r,'PWR %',power(st)*100,100,10);
      }
      const g=c.createLinearGradient(-20,-r,20,r);
      g.addColorStop(0,'#d0f3ff25');g.addColorStop(.56,'#e1f6ff09');g.addColorStop(.57,'#c5edff00');
      c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
    }
    if(sport)for(let j=0;j<13;j++){
      c.fillStyle=j<Math.round(power(st)*13)?(j<9?'#ffb41b':'#ff5c1f'):'#342319';
      c.fillRect(-64+10*j,-108,8,8);
    }
  };
}

function linerDeck(panel,parts,mats,displays){
  const {box,disk,done}=parts(panel);
  const {matte,alloy,white:lit}=mats;
  box(0,-42,-51,3660,347,73,16,0x4a6173,matte);
  box(0,139,-40,3660,24,128,9,0x15222d,matte);
  box(0,130,16,3640,6,9,2,0x617687,alloy);
  box(0,108,-1,3640,43,19,4,0x50667b,alloy);
  for(const [x,w] of [[-328,280],[0,340],[328,280]]) {
    box(x,0,-9,w+15,188,19,6,0x243442,alloy);
    box(x,0,-4,w+6,175,18,4,0x080e13,matte);
  }
  const panelText=instruments(panel,1456,256);
  const c=panelText.c;
  for(const x of [-347,-156,0,156,347]){
    box(x,108.5,9,139,31,11,3,0x23323d,matte);
    panelText.face(x,108,15,131,26,false);
  }
  for(const s of [-1,1]){
    for(const k of [78,249,448,500,562,624,687]){
      disk(s*k,107,11,16,19,14,0x23313b,matte);
      disk(s*k,107,21,10,14,13,0x9eb5c7,alloy);
      box(s*k,110,28,2,11,1,0,0xe2e9ee,lit,s*.54);
    }
    box(599*s,-21,-5,226,221,32,7,0x263844,matte);
    box(599*s,1,7,207,170,16,6,0x101c23,matte);
    panelText.face(599*s,1,16,194,156,false);
    for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      const x=(749+i*47)*s,y=65-j*41;
      box(x,y,6,43,33,18,4,0x1a2733,matte);
      box(x,y,17,35,27,11,4,0x485967,alloy);
      box(x,y+4,24,18,3,2,0,(i+j)%4?0x91afb7:0x78dcc2,lit);
    }
    for(let i=0;i<12;i++){
      const x=(40+i*38)*s;
      box(x,-105,6,27,18,15,2,0x252f38,alloy);
      box(x,-105,14,12,2,2,0,0xa4c1cc,lit);
    }
  }
  panelText.finish();done();
  const main=displays(panel);
  return function readout(st,heading,alt,speed,style,height,compact){
    main(st,heading,alt,speed,style,height,compact);
    panelText.update(height);
    for(const [x,str] of [[-347,'SPD '+Math.round(speed)],[-156,'HDG '+hdg(heading)],
      [0,st.autopilot?'AP  ON':'MANUAL'],[156,'ALT '+Math.round(alt)],[347,'V/S '+Math.round(st.verticalSpeed||0)]]){
      mark(c,str,x,-108,20,x===0?aqua:'#ffce80');
    }
    for(const side of [-1,1]){
      c.save();c.translate(599*side,0);
      mark(c,side<0?'ENGINE  1–2':'ENGINE  3–4',0,-57,16,aqua);
      for(const x of [-44,44]){
        c.save();c.translate(x,-4);
        arc(c,34,155*D,385*D,3,'#3a5265');
        arc(c,34,155*D,(155+230*power(st))*D,4,'#83efad');
        mark(c,Math.round(power(st)*100)+'%',0,0,21);
        c.restore();
        for(let j=0;j<9;j++){
          c.fillStyle=j<power(st)*9?'#8de7e6':'#2a4051';c.fillRect(x-31+j*7,34,5,10);
        }
      }
      mark(c,'THRUST',0,61,14,'#9dbdcb');
      c.restore();
    }
  };
}

function makeWindows(frame,type,parts,mats){
  const {box,disk,add,done}=parts(frame);
  const {matte,alloy,white:lit}=mats;
  const racer=type==='racer',liner=type==='airliner';
  const color=racer?0xff9318:liner?0x71889a:0xc59c5c;
  if(liner){
    // 视点偏向左席，保留正前方视野。封条、立柱和顶部遮光板分别建模。
    box(0,545,-1060,2540,169,132,24,0x253443,matte);
    box(0,463,-995,2430,12,14,4,0x576b7f,alloy);
    for (const [x,angle,w] of [[-699,-.28,58],[245,.045,37],[707,.28,58]]){
      box(x,70,-1048,w+16,980,72,8,0x0c1319,matte,angle);
      box(x,70,-1005,w,980,37,9,0x425667,alloy,angle);
      box(x,70,-985,w-16,980,15,5,0x263543,matte,angle);
      for(let j=-3;j<=3;j++){
        const y=102*j;
        disk(x-Math.sin(angle)*y,70+Math.cos(angle)*y,-976,4,5,6,0x7d8993,alloy,10);
      }
    }
    for(const s of [-1,1]){
      box(765*s,455,-1001,606,87,57,11,0x3f5060,matte,.16*s);
      box(521*s,-212,-1050,492,9,10,2,0x111a1f,matte,-.07*s);
      box(470*s,-301,-1039,274,11,16,4,0x24303b,matte,.74*s);
      disk(570*s,-209,-1029,7,8,6,0x617486,alloy);
    }
    done();return;
  }
  for(const s of [-1,1]){
    const rail=(side,depth,r,col,mat)=>{
      const nodes=racer?[[772,550],[833,375],[870,80],[849,-137],[744,-298],[483,-395]]:
        [[368,554],[651,414],[792,170],[818,-66],[745,-211],[518,-366]];
      const curve=new THREE.CatmullRomCurve3(nodes.map(([x,y],i)=>
        new THREE.Vector3((x+side)*s,y+(i<2?side*.54:0),-1050+depth+14*i)));
      add(new THREE.TubeGeometry(curve,35,r,10,false),col,mat);
    };
    rail(8,0,racer?19:27,0x111720,matte);
    rail(-10,16,6,racer?0x99734e:0x766149,alloy);
    rail(-13,21,racer?2.6:1.6,color,lit);
    box(800*s,-470,-1045,992,322,121,34,racer?0x1a2630:0x44261c,matte,.14*s);
    box(804*s,-328,-948,882,35,64,10,racer?0x202d39:0x623421,matte,.14*s);
    box(806*s,-319,-917,837,7,9,2,color,racer?lit:alloy,.14*s);
    box(781*s,-356,-920,742,8,8,2,0x131923,matte,.14*s);
    for(let i=0;i<7;i++){
      const x=489+50*i;
      disk(x*s,-421+i*7,-950,8,10,14,0x7a8286,alloy,10);
      disk(x*s,-421+i*7,-941,4,4,5,0x171c21,matte,6);
    }
    if(racer){
      for(let j=0;j<5;j++)
        box(s*(580+j*29),-395+j*4,-927,14,33,4,0,j<2?0xff9021:0x50606a,lit,-s*.59);
      box(836*s,-198,-986,444,50,75,12,0x242a36,alloy,.82*s);
      box(833*s,-194,-943,389,7,7,3,color,lit,.82*s);
    }else {
      box(657*s,-178,-1012,512,24,36,8,0x342119,matte,.95*s);
      box(657*s,-178,-992,501,6,8,2,color,alloy,.95*s);
      disk(722*s,-87,-994,15,19,20,0x66543f,alloy,18);
      disk(722*s,-87,-981,6,9,7,0x151719,matte,8);
    }
  }
  done();
}

export function cabinEdition(type,parts,mats,displays){
  const root=new THREE.Group(), panel=new THREE.Group(), frame=new THREE.Group();
  root.add(panel,frame);
  panel.rotation.x=-.14;
  makeWindows(frame,type,parts,mats);
  const readout=type==='airliner'?linerDeck(panel,parts,mats,displays):roundDeck(panel,type==='racer',parts,mats);
  return {root,panel,frame,readout,center:type==='airliner'?378:370};
}
