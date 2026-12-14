import * as THREE from 'three';

export function outerHeight(x,z,fbm) {
  const d = Math.hypot(x,z);
  if (d<2700 || d>17500) return -28;
  const band = Math.min(1,(d-2700)/1450,(17500-d)/2400);
  const ranges = fbm(x*.00034+5,z*.00034-2,4);
  const ridge = 1-Math.abs(fbm(x*.00069,z*.00069,5));
  const crest = Math.max(0,ranges*.92 + ridge*.56-.35);
  return -28 + band*crest*crest*(1300+Math.min(1500,d*.15));
}

// Turbulent density and overhead optical depth, periodic in the horizontal plane.
function weatherTexture(random){
  const side=128, layers=32, stride=side*side;
  const noise = new Float32Array(stride*layers);
  for(let size=4;size<=128;size*=2){
    const grid=Float32Array.from({length:size*size*Math.max(2,size/4+1)},()=>random()-.5);
    let i=0;
    const amp=Math.pow(4/size,.71);
    for(let z=0;z<layers;z++){
      const f=z*size/side, low=(f|0)*size*size;
      let t=f%1; t=t*t*(3-2*t);
      const high=low+size*size;
      for(let y=0;y<side;y++){
        const v=y*size/side, a=(v|0)*size, b=(a+size)%(size*size);
        let s=v%1; s=s*s*(3-2*s);
        for(let x=0;x<side;x++){
          const u=x*size/side,l=u|0,r=(l+1)%size;
          let p=u%1; p=p*p*(3-2*p);
          const u0=a+l,u1=a+r,v0=b+l,v1=b+r;
          const k=(grid[low+u0]*(1-p)+grid[low+u1]*p)*(1-s)+(grid[low+v0]*(1-p)+grid[low+v1]*p)*s;
          const m=(grid[high+u0]*(1-p)+grid[high+u1]*p)*(1-s)+(grid[high+v0]*(1-p)+grid[high+v1]*p)*s;
          noise[i++]+=amp*(k*(1-t)+m*t);
        }
      }
    }
  }
  const bytes=new Uint8Array(noise.length*2);
  for(let j=0;j<stride;j++){
    let shadow=0;
    for(let z=layers-1;z>=0;z--){
      const i=j+z*stride,h=z/(layers-1);
      const base=noise[i]+.36-.68*Math.pow(Math.abs(h-.36)*1.7,2)-Math.max(0,.17-h)*4.8;
      bytes[2*i]=255*Math.min(1,Math.max(0,base));
      bytes[2*i+1]=255*Math.exp(-shadow*.65);
      shadow+=Math.max(0,base-.41);
    }
  }
  const tex=new THREE.Data3DTexture(bytes,side,side,layers);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.format=THREE.RGFormat;
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

const air=`
uniform float t,density,storm,lightPower,steps;
uniform vec3 sun,zenith,haze,lightTint,ambient,cloud;
uniform sampler2D grain;
uniform highp sampler3D deck;
float n(vec2 p){return texture2D(grain,p/256.).x;}
vec3 aerial(vec3 col,float d){
  float x=d*density;
  float amount=1.-exp(-x*(x+.48));
  return mix(col,haze,amount);
}
vec3 atmosphere(vec3 ray, float endDistance, vec3 background){
  float low=635.-storm*230., depth=960.;
  float y=ray.y;
  if(abs(y)<.0001)y=.0001;
  float a=(low-cameraPosition.y)/y,b=(low+depth-cameraPosition.y)/y;
  float enter=max(0.,min(a,b)), leave=min(min(endDistance,14200.),max(a,b));
  if(enter>=leave || steps<1.)return background;
  float samples=min(52.,steps*(1.+.65*smoothstep(2200.,7600.,leave-enter)));
  float stride=(leave-enter)/samples;
  float distant=smoothstep(82.,310.,stride);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  // Shorter steps and subpixel jitter suppress bands at grazing angles.
  float tr=1.;
  vec3 outLight=vec3(0.);
  float forward=pow(max(dot(ray,sun),0.),8.);
  for(int i=0;i<52;i++){
    if(float(i)>=samples || tr<.018)break;
    float d=enter+(float(i)+.50+(jitter-.5)*(.25+.57*distant))*stride;
    vec3 p=cameraPosition+ray*d;
    vec3 st=vec3((p.xz+t*vec2(4.,-1.4))/6580.,(p.y-low)/depth);
    vec2 cell=texture(deck,st).rg;
    float mask=cell.x-.605+storm*.41;
    if(mask<-.045)continue;
    // Erosion at cloud edges on a shorter, differently oriented wavelength.
    float micro=texture(deck,vec3(st.yx*6.25,st.z*.74+.07)).r-.35;
    mask+=micro*.12*(1.-distant);
    float alpha=1.-exp(-max(0.,mask)*min(120.,stride)*.021);
    alpha*=1.-smoothstep(9300.,14200.,d);
    float lit=cell.y*(.74+.26*st.z);
    vec3 shadow=cloud*vec3(.34,.45,.60);
    vec3 color=mix(shadow,cloud*(2.2+forward*.7),lit);
    color+=cloud*pow(max(1.-cell.x,0.),3.)*1.25;
    outLight+=tr*alpha*mix(color,haze,.43*smoothstep(3000.,14000.,d));
    tr*=1.-alpha;
  }
  return background*tr+outLight;
}
`;
const finish=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

export function addScenery(scene,height){
  let seed=4291;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const grain=new THREE.DataTexture(Uint8Array.from({length:256*256*4},()=>random()*256),256,256);
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  grain.generateMipmaps=true;
  grain.minFilter=THREE.LinearMipMapLinearFilter;
  grain.magFilter=THREE.LinearFilter;
  grain.needsUpdate=true;
  const uniforms={};
  for(const key of ['sun','zenith','haze','lightTint','ambient','cloud','deep','shallow','seaSky']) uniforms[key]={value:new THREE.Color()};
  uniforms.sun.value=new THREE.Vector3();
  for(const key of ['density','storm','t','lightPower','steps','night']) uniforms[key]={value:0};
  uniforms.steps.value=20;
  uniforms.deck={value:weatherTexture(random)};
  uniforms.grain={value:grain};

  const sky=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,uniforms,
    vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:air+`
      varying vec3 dir;
      uniform float night;
      void main(){
        vec3 ray=normalize(dir);
        float h=max(0.,ray.y);
        vec3 col=mix(haze,zenith,1.-exp(-6.4*h));
        float s=max(0.,dot(ray,sun));
        col+=lightTint*(pow(s,8.)*.13+pow(s,240.)*.4+smoothstep(.99994,.99997,s)*6.)*(1.-.97*storm);
        vec2 p=ray.xz/(h+.06)*vec2(6.,13.)+t*.022;
        float high=n(p)*.52+n(p*2.3)*.30+n(p*6.8)*.18;
        col=mix(col,cloud,clamp((high-.5)*.52,0.,.25)*smoothstep(.025,.3,h));
        gl_FragColor=vec4(atmosphere(ray,24000.,col),1.);
        ${finish}
      }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=900;
  scene.add(sky);

  const vertex=`
    varying vec3 wp, wn;
    void main(){
      wp=(modelMatrix*vec4(position,1.)).xyz;
      wn=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`;
  const surface=air+`
    varying vec3 wp,wn;
    void composite(vec3 color){
      vec3 ray=wp-cameraPosition;
      float d=length(ray);
      vec3 c=aerial(color,d);
      if(max(wp.y,cameraPosition.y)>400.) c=atmosphere(ray/d,d,c);
      gl_FragColor=vec4(c,1.);
      ${finish}
    }`;
  const terrainMat=new THREE.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:surface+`
    void main(){
      vec3 normalW=normalize(wn);
      vec2 p=wp.xz+wp.y*vec2(.14,-.082);
      vec2 face=vec2(wp.x+.62*wp.z,wp.y+.25*wp.z);
      float geology=n(face*.107)*.49+n(face*.39)*.29+n(face*1.11)*.15+n(p*.761)*.07;
      vec3 fine=texture2D(grain,p/670.).xyz-.5;
      float biome=n(p*.008)*.6+n(p*.033)*.3+n(p*.18)*.10;
      float strata=geology*.78+n(p*.045)*.34+fine.z*.21-.06;
      vec3 N=normalW;
      float alt=wp.y+biome*45.+fine.x*12.-22.;
      float steep=1.-N.y;
      float cliffs=smoothstep(.14,.39,steep+.28*(strata-.48)+.33*smoothstep(130.,460.,alt));
      float snow=smoothstep(310.,420.,alt+strata*86.-steep*225.);
      vec3 meadow=mix(vec3(.024,.080,.044),vec3(.29,.39,.095),smoothstep(.20,.87,biome));
      meadow*=.58+fine.g*.55+.40*n(p*.096)+.33*n(p*1.22);
      vec3 rock=mix(vec3(.068,.070,.079),vec3(.34,.31,.256),smoothstep(.18,.84,strata));
      vec3 base=mix(meadow,rock,cliffs);
      base=mix(base,vec3(.72,.81,.90),snow);
      base=mix(vec3(.74,.62,.365),base,smoothstep(1.5,4.5,wp.y+fine.z*1.9));
      N=normalize(N+fine*(.18+cliffs*.38));
      float shade=.66+.40*smoothstep(.15,.68,n(wp.xz*.003+t*.004));
      vec3 c=base*(ambient+lightTint*lightPower*max(0.,dot(N,sun))*shade);
      c*=.84+.31*n(p*1.14);
      c*=.79+.21*smoothstep(0.,220.,wp.y);
      composite(c);
    }`
  });
  const segments=320;
  let heights;
  const shore=new Uint8Array((segments+1)**2);
  function land(size,res,outer){
    const geo=new THREE.PlaneGeometry(size,size,res,res).rotateX(-Math.PI/2);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      const y=outer&&Math.hypot(x,z)<2700?-28:height(x,z);
      pos.setY(i,y);
      if(!outer)shore[i]=Math.round(255*Math.min(1,Math.max(0,(y+28)/36)));
    }
    if(!outer)heights=pos;
    const idx=geo.index.array, keep=[];
    for(let i=0;i<idx.length;i+=3){
      if(Math.max(pos.getY(idx[i]),pos.getY(idx[i+1]),pos.getY(idx[i+2]))>-3)keep.push(idx[i],idx[i+1],idx[i+2]);
    }
    geo.setIndex(keep);
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo,terrainMat));
  }
  land(5400,segments,false);
  land(35000,264,true);
  const shoreTex=new THREE.DataTexture(shore,segments+1,segments+1,THREE.RedFormat);
  shoreTex.minFilter=shoreTex.magFilter=THREE.LinearFilter;
  shoreTex.needsUpdate=true;
  uniforms.coast={value:shoreTex};
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(64000,64000).rotateX(-Math.PI/2),new THREE.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:surface+`
    uniform vec3 deep,shallow,seaSky;
    uniform sampler2D coast;
    void main(){
      vec2 p=wp.xz;
      vec3 V=normalize(cameraPosition-wp);
      vec2 swell=texture2D(grain,(p+t*vec2(3.,-1.))/8100.).rg-.5;
      vec2 waves=texture2D(grain,p/1310.+swell*.009+t*.0015).rg-.5;
      vec2 ripples=texture2D(grain,p/283.-t*.003).rg-.5;
      vec2 shift=(swell*.094+waves*.21+ripples*.16)*(1.+storm*1.5);
      vec3 N=normalize(vec3(shift.x,1.,shift.y));
      float reef=texture2D(coast,(p+shift*29.)/5416.875+.5).x;
      float lagoon=.45*(1.-smoothstep(420.,2800.,length(p)))+.67*reef;
      float fresnel=pow(1.-clamp(dot(N,V),0.,1.),4.);
      vec3 c=mix(deep,shallow,clamp(lagoon+.13*swell.x,0.,1.));
      c*=.74+.5*n(p*.0019);
      c=mix(c,seaSky,.73*fresnel);
      float spec=max(0.,dot(normalize(V+sun),N));
      c+=lightTint*(pow(spec,430.)*2.7+pow(spec,45.)*.14)*(1.-.87*storm);
      float foam=smoothstep(.56,.79,reef+shift.x*.37)*(.24+.75*n(p*.23+t*.35));
      composite(mix(c,cloud,foam));
    }`
  }));
  sea.frustumCulled=false;
  sea.renderOrder=800;
  scene.add(sea);

  // A single instanced draw for the pine forest. Crossed planes preserve
  // parallax when banking or looking along the rows of trees.
  const treeGeo=new THREE.BufferGeometry();
  const vertices=[], uvs=[], indices=[];
  for(let i=0;i<3;i++){
    const x=Math.cos(i*Math.PI/3)*.45,z=Math.sin(i*Math.PI/3)*.45;
    vertices.push(-x,0,-z,x,0,z,x,1,z,-x,1,-z);
    uvs.push(0,0,1,0,1,1,0,1);
    const k=i*4;
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  treeGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  treeGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  treeGeo.setIndex(indices);
  const trees=new THREE.InstancedMesh(treeGeo,new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,vertexShader:`
      varying vec2 leaf;
      varying vec3 base;
      varying float heightFactor;
      void main(){
        leaf=uv;
        base=(instanceMatrix*vec4(position,1.)).xyz;
        heightFactor=instanceMatrix[1][1];
        gl_Position=projectionMatrix*viewMatrix*vec4(base,1.);
      }`,
    fragmentShader:air+`
      varying vec2 leaf;
      varying vec3 base;
      varying float heightFactor;
      void main(){
        float x=abs(leaf.x-.5),y=leaf.y;
        float rand=n(leaf*vec2(22.,45.));
        float width=(1.-y)*(.35+.12*rand+.12*fract(6.*y-x*2.));
        if((x>width||y<.24)&&x>.025)discard;
        float exposure=clamp(y-x*.45+.3*rand,.12,1.);
        vec3 c=mix(vec3(.012,.049,.028),vec3(.094,.209,.067),exposure*heightFactor*.061);
        c*=ambient+lightTint*lightPower*exposure*.67;
        vec3 ray=base-cameraPosition;
        float d=length(ray);
        c=aerial(c,d);
        if(cameraPosition.y>400.)c=atmosphere(ray/d,d,c);
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`
  }),22000);
  const obj=new THREE.Object3D();
  function put(mesh,x,y,z,sx,sy,sz,r=0){
    obj.scale.set(sx,sy,sz);
    obj.position.set(x,y,z);
    obj.rotation.y=r;
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count++,obj.matrix);
  }
  trees.count=0;
  for(let i=0;i<600;i++){
    const cx=-905+random()*2640,cz=-1640+random()*3120;
    for(let j=0;j<117 && trees.count<22000;j++){
      const x=cx+(random()+random()-1)*115,z=cz+(random()+random()-1)*130;
      if(Math.abs(x)<104 && Math.abs(z)<(z>0?720:544) || Math.abs(z+640)<26 && Math.abs(x+95)<235)continue;
      if(towns.some(([u,v,w,d])=>Math.abs(x-u)<w && Math.abs(z-v)<d))continue;
      // Snap roots to the actual terrain triangle, even on steep slopes.
      const u=(x/5400+.5)*segments,v=(z/5400+.5)*segments;
      const id=(v|0)*(segments+1)+(u|0), a=u%1,b=v%1;
      const h=a+b<1 ? heights.getY(id)*(1-a-b)+heights.getY(id+1)*a+heights.getY(id+segments+1)*b :
        heights.getY(id+segments+2)*(a+b-1)+heights.getY(id+1)*(1-b)+heights.getY(id+segments+1)*(1-a);
      if(h<6 || h>195+105*random())continue;
      const s=8+9*random();
      put(trees,x,h-2.7,z,s*.84,s,s*.84,random()*Math.PI);
    }
  }
  const pineCount=trees.count;
  scene.add(trees);

  const building=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.ShaderMaterial({
    uniforms,vertexShader:`
      varying vec3 wp,wn;
      varying vec2 st;
      varying float id;
      void main(){
        wp=(instanceMatrix*vec4(position,1.)).xyz;
        wn=normal;
        st=vec2(wp.x+wp.z,wp.y)/3.4;
        id=dot(instanceMatrix[3].xyz,vec3(.13,.07,.23));
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:air+`
      uniform float night;
      varying vec3 wp,wn;
      varying vec2 st;
      varying float id;
      void main(){
        float h=fract(id);
        vec3 wall=mix(vec3(.54,.51,.46),vec3(.94,.87,.73),h);
        vec3 roof=mix(vec3(.055,.074,.10),vec3(.39,.112,.046),step(.6,h));
        vec2 tile=abs(fract(st)-.5);
        float win=(1.-step(.318,tile.x))*(1.-step(.285,tile.y))*(1.-step(.1,wn.y));
        vec3 base=mix(wall,roof,step(.1,wn.y));
        base=mix(base,vec3(.047,.113,.15),win);
        vec3 c=base*(ambient+lightTint*lightPower*max(0.,dot(wn,sun)));
        c+=vec3(1.32,.58,.116)*win*night*step(.42,n(floor(st)+.5));
        vec3 ray=wp-cameraPosition;
        float d=length(ray);
        c=aerial(c,d);
        if(cameraPosition.y>400.)c=atmosphere(ray/d,d,c);
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`
  }),2100);
  building.count=0;
  const lights=[];
  const roadMat=new THREE.MeshLambertMaterial({color:0x55575c});
  const roads=new THREE.InstancedMesh(new THREE.BoxGeometry(),roadMat,200);
  roads.count=0;
  for(const [cx,cz,w,d,h] of towns){
    for(let x=-w+17;x<w-16;x+=28){
      if(x+28<w-16)put(roads,cx+x+14,h+.06,cz,5,.10,2*d-22);
      for(let z=-d+17;z<d-16;z+=26){
        if(x===-w+17 && z+26<d-16)put(roads,cx,h+.04,cz+z+13,2*w-22,.10,4);
        if(random()<.17)continue;
        const tall=7+random()**3*(cx<0?16:48);
        put(building,cx+x,h+tall/2-1,cz+z,11+random()*9,tall+2,10+random()*8);
        if(random()<.77)lights.push(cx+x+10,h+3.2,cz+z+10);
      }
    }
  }
  const lightGeo=new THREE.BufferGeometry();
  lightGeo.setAttribute('position',new THREE.Float32BufferAttribute(lights,3));
  const lamps=new THREE.Points(lightGeo,new THREE.PointsMaterial({
    color:new THREE.Color(2.8,1.13,.34),size:4.7,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
  }));
  scene.add(building,roads,lamps);
  return {
    update(time,pos){
      uniforms.t.value=time;
      sea.position.set(pos.x,0,pos.z);
    },
    setQuality(level){
      uniforms.steps.value=level==='low'?11:level==='medium'?20:32;
      trees.count=Math.round(pineCount*(level==='low' ? .32 : level==='medium' ? .7 : 1));
    },
    apply(mode,p,sun){
      const params={
        day:[0x1253ae,0x8199ae,1.18,0],
        sunset:[0x4b68a2,0x596182,1.17,.7],
        night:[0x070f28,0x384564,.38,1],
        storm:[0x283e56,0x5e6f88,.62,.77]
      }[mode];
      const colors={zenith:params[0],ambient:params[1],haze:p.fogColor,lightTint:p.sunColor,
        cloud:p.cloudTint,deep:p.oceanDeep,shallow:p.oceanShallow,seaSky:p.oceanSky};
      for(const key in colors)uniforms[key].value.setHex(colors[key]);
      uniforms.sun.value.copy(sun);
      uniforms.storm.value=mode==='storm'?1:0;
      uniforms.night.value=params[3];
      uniforms.density.value=p.fogDensity;
      uniforms.lightPower.value=params[2];
      lamps.visible=params[3]>0;
      lamps.material.opacity=params[3];
    }
  };
}

export const towns=[
  [-364,80,121,208,15],
  [660,718,202,124,9],
  [1300,-1020,174,156,8],
  [1065,1230,148,112,10]
];

// Airfield pavement in metre coordinates. The typography faces each approach.
export function paving(apron=false){
  const canvas=document.createElement('canvas');
  const w=canvas.width=apron?768:256,h=canvas.height=apron?2048:4096;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(w,h);
  let seed=41;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<pixels.data.length;i+=4){
    const value=(apron?161:83)+(rand()+rand()-1)*51;
    pixels.data[i]=value;
    pixels.data[i+1]=value+3;
    pixels.data[i+2]=value+5;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const sx=apron?86:46, sz=apron?296:940;
  ctx.scale(w/sx,h/sz);
  for(let i=0;i<sx;i+=5.75){
    for(let j=0;j<sz;j+=9.5){
      ctx.fillStyle=rand()<.5?'#10141e13':'#eff6ff0e';
      ctx.fillRect(i,j,5.73,9.45);
      ctx.strokeStyle='#252b344f';
      ctx.lineWidth=.09;
      ctx.strokeRect(i,j,5.75,9.5);
    }
  }
  if(!apron){
    ctx.fillStyle='#f8fafc';
    for(const x of [1,44.5])ctx.fillRect(x,0,.55,940);
    for(let z=91;z<855;z+=31)ctx.fillRect(22.64,z,.72,17);
    for(const number of ['36','18']){
      ctx.fillStyle='#f8fafc';
      ctx.fillRect(1,935,44,.7);
      for(const side of [-1,1]){
        for(let j=0;j<6;j++)ctx.fillRect(23+side*(3+j*3)-.9,906,1.8,25);
        ctx.fillRect(23+side*12-2.2,757,4.4,28);
        for(let j=0;j<3;j++)ctx.fillRect(23+side*(8+j*2.6)-.75,829,1.5,19);
        for(let j=0;j<2;j++)ctx.fillRect(23+side*(8+j*2.6)-.75,672,1.5,19);
      }
      ctx.textAlign='center';
      ctx.font='900 21px Arial';
      ctx.fillText(number,23,889,21);
      for(let i=0;i<180;i++){
        const x=23+(i%2?1:-1)*(2.3+rand()*4);
        ctx.fillStyle='rgba(11,14,18,.091)';
        ctx.fillRect(x,655+rand()*126,.12+rand()*.38,9+rand()*108);
      }
      ctx.translate(46,940);
      ctx.rotate(Math.PI);
    }
  }else{
    ctx.lineWidth=.24;
    ctx.strokeStyle='#ffd73b';
    ctx.beginPath();
    ctx.moveTo(0,18);
    ctx.quadraticCurveTo(17,18,17,36);
    ctx.lineTo(17,260);
    ctx.quadraticCurveTo(17,278,0,278);
    for(const y of [74,130,186]){
      ctx.moveTo(17,y-17);
      ctx.quadraticCurveTo(17,y,32,y);
      ctx.lineTo(61,y);
      ctx.moveTo(43,y-2.3);
      ctx.lineTo(43,y+2.3);
    }
    ctx.stroke();
    for(const y of [74,130,186]){
      ctx.strokeStyle='#f8fafc';
      ctx.lineWidth=.17;
      ctx.strokeRect(27,y-19,52,38);
      ctx.strokeStyle='#bc442b';
      ctx.strokeRect(41,y-18,35,36);
      ctx.fillStyle='#1424335a';
      ctx.fillRect(42,y-16,38,36);
      for(let i=0;i<8;i++)ctx.fillRect(43-i*.5,y-16-i*.5,36+i,34+i);
    }
    for(let j=0;j<2;j++){
      const y=36+j*224;
      for(let i=0;i<17;i++){
        ctx.fillStyle=i%2?'#f8fafc':'#d44927';
        ctx.fillRect(24+3*i,y,3,1);
      }
    }
    ctx.fillStyle='#18313b38';ctx.fillRect(33,220,31,39);
    ctx.strokeStyle='#f8fafc';ctx.lineWidth=.24;
    ctx.strokeRect(68,4,11,284);
    ctx.setLineDash([2,2]);ctx.strokeRect(73.5,4,.1,284);
    ctx.setLineDash([]);
    ctx.strokeStyle='#f5c928';
    ctx.beginPath();ctx.arc(47,19,11,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#fff';ctx.font='bold 13px Arial';ctx.textAlign='center';ctx.fillText('H',47,24);
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=8;
  return tex;
}

export function airfield(group){
  const ramp=new THREE.Mesh(new THREE.PlaneGeometry(86,296).rotateX(-Math.PI/2),
    new THREE.MeshStandardMaterial({map:paving(true),roughness:.94}));
  // Bake light pools into one small emission map instead of adding many spotlights.
  const illumination=document.createElement('canvas');
  illumination.width=172;illumination.height=592;
  const pen=illumination.getContext('2d');
  pen.fillStyle='#030610'; pen.fillRect(0,0,172,592);
  pen.globalCompositeOperation='lighter';
  function pool(x,z,r,hex){
    const c=(x-23)*2,d=(z+194)*2;
    const g=pen.createRadialGradient(c,d,0,c,d,r*2);
    g.addColorStop(0,hex);g.addColorStop(1,'rgba(0,0,0,0)');
    pen.fillStyle=g;pen.fillRect(c-r*2,d-r*2,4*r,4*r);
  }
  for(const z of [-164,-98,-40,11,82])pool(86,z,31,'#696350');
  for(const z of [-120,-64,-8,23,42,64])pool(60,z,23,'#7a6441');
  for(let i=0;i<27;i++)pool(26,-157+i*10,5.7,'#225881');
  const glow=new THREE.CanvasTexture(illumination);
  glow.colorSpace=THREE.SRGBColorSpace;
  ramp.material.emissiveMap=glow;
  ramp.material.emissive.setHex(0xffffff);
  ramp.position.set(66,-.04,-46);
  ramp.receiveShadow=true;
  group.add(ramp);
  const walls=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial({
    emissive:0x0a1016
  }),650);
  const glassMat=new THREE.MeshStandardMaterial({color:0x18384e,metalness:.28,roughness:.18,emissive:0x3a657b});
  const panes=new THREE.InstancedMesh(new THREE.BoxGeometry(),glassMat,340);
  const signal=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({color:0xffffff}),240);
  walls.count=panes.count=signal.count=0;
  const obj=new THREE.Object3D(),tone=new THREE.Color();
  function box(x,y,z,a,b,c,color,bank=0,yaw=0,mesh=walls){
    obj.position.set(x,y,z);obj.scale.set(a,b,c);obj.rotation.set(bank,yaw,0,'YXZ');
    obj.updateMatrix();
    if(mesh!==panes)mesh.setColorAt(mesh.count,tone.setHex(color));
    mesh.setMatrixAt(mesh.count++,obj.matrix);
  }
  const snow=0xe5e8e1,blue=0x225078,ink=0x243544,red=0xf15335,steel=0x8093a2,amber=0xffab29;
  for(let bay=0;bay<3;bay++){
    const z=-120+56*bay;
    box(81,5,z,28,10,34,snow);
    box(81,1,z,28.4,2,34.3,blue);
    box(81,9.2,z,28.4,.9,34.4,red);
    for(const side of [-1,1]){
      box(81,11.6,z+8.8*side,30,.56,18,snow,side*.159);
      for(let i=0;i<14;i++)box(66.9+i*2.16,11.93,z+8.8*side,.17,.15,18,steel,side*.159);
      for(let j=0;j<8;j++){
        box(68.8+3.45*j,6.85,z+side*17.1,2.95,1.26,.24,0,0,0,panes);
        box(67.1+3.47*j,4.5,z+side*17.15,.19,8.8,.32,steel);
      }
      box(66.55,4.6,z+side*14.7,1.08,9.2,.88,blue);
    }
    box(81,13.25,z,30,.48,.55,blue);
    box(66.93,5,z,.24,7.8,28,ink);
    for(let j=0;j<12;j++){
      if(bay===1 && j>=3 && j<9)continue;
      box(66.71,4.35,z-12.6+j*2.29,.28,8.4,2.19,steel);
      box(66.5,5.7,z-12.6+j*2.29,.16,1.44,2.1,0,0,0,panes);
    }
    for(let s=-1;s<=1;s+=2){
      box(67,11.12,z+8.7*s,1,1.47,16.9,snow,.16*s);
      box(67,10.49,z+8.7*s,.8,1,16.7,snow,.07*s);
      box(66.15,9.12,z+10*s,.45,.31,3.75,0xffe4a4,0,0,signal);
    }
  }
  // Fire-coloured trim, clerestories and the terminal arcade.
  box(72,4.4,45,23,8.8,53,snow);
  box(72,9.04,45,25,.68,55,blue);
  box(72,9.51,45,24,.26,54,snow);
  box(72,4.36,45,25,.48,55,red);
  for(let j=0;j<12;j++)for(let k=0;k<2;k++){
    box(60.45,2.22+k*4.45,21+j*4.34,.28,2.55,3.96,0,0,0,panes);
    if(j<5)box(64+j*4.1,2.22+k*4.45,71.54,3.65,2.55,.28,0,0,0,panes);
  }
  // Terminal ventilation stacks, roof hatches and a strip of skylights.
  for(let j=0;j<4;j++){
    box(79.5,10.22,26+j*12,4.3,1.34,7,steel);
    for(let l=0;l<5;l++)box(79.5,10.92,23.9+j*12+l,3.55,.11,.54,ink);
    box(63.7,9.86,24+j*13,3,.47,8,blue);
  }
  function ring(y,top,bottom,h,material){
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,12),material);
    mesh.position.set(68,y,38);group.add(mesh);
  }
  const whiteMat=new THREE.MeshLambertMaterial({color:snow,emissive:0x243647});
  const redMat=new THREE.MeshLambertMaterial({color:red,emissive:0x441909});
  box(68,18.55,38,8,18.5,8,snow);
  for(const side of [-1,1]){
    box(68,18.55,38+4.1*side,3.6,18.5,.31,blue);
    box(68+4.1*side,18.55,38,.31,18.5,3.6,blue);
    for(let i=0;i<5;i++){
      box(68,11+i*3,38+4.32*side,2.5,1.52,.23,0,0,0,panes);
      box(68+4.32*side,11+i*3,38,.23,1.52,2.5,0,0,0,panes);
    }
  }
  ring(25.8,7.5,5,2.2,whiteMat);
  ring(27.2,8.5,8.5,.68,redMat);
  ring(27.75,8.6,8.6,.5,whiteMat);
  ring(30.4,7.76,6.55,4.86,glassMat);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(68+7.16*Math.sin(a),30.4,38+7.16*Math.cos(a),.35,5,.36,snow,.24,a);
  }
  ring(33,8.58,8.58,.66,whiteMat);
  ring(33.7,7.85,8.34,.76,redMat);
  ring(34.5,2.15,3,.96,whiteMat);
  box(72,36.2,38,.16,5,.16,snow);
  box(72,38.8,38,.47,.44,.47,0xff3111,0,0,signal);
  for(const [x,z] of [[54,43],[54,51],[54,-92],[54,-37],[43,-82],[89,54],[89,4]]){
    box(x,.9,z,2.1,1.2,4.8,snow);
    box(x,1.16,z+.95,2.2,.58,3.24,amber);
    box(x,1.9,z-1.3,1.89,1,1.75,blue);
    box(x,2.48,z-1.3,2,.15,1.82,snow);
    for(const dx of [-1,1])for(const dz of [-1.47,1.47])box(x+dx,.4,z+dz,.38,.75,.75,ink);
  }
  for(const z of [-164,-98,-40,11,82]){
    box(93,8,z,.3,16,.3,steel);
    box(93,16,z,1,1,4,snow);
    box(92.4,16,z,.21,.81,3.82,0xffefb7,0,0,signal);
  }
  for(let i=0;i<27;i++)box(26,.24,-157+i*10,.4,.53,.4,0x47b7ff,0,0,signal);
  for(const mesh of [walls,panes,signal]){
    mesh.receiveShadow=mesh!==signal;
    mesh.castShadow=mesh===walls;
    group.add(mesh);
  }
  return mode=>{
    const night=mode==='night'||mode==='storm';
    glassMat.emissive.setHex(night?0xffbc5d:mode==='sunset'?0xea9556:0x356475);
    glassMat.emissiveIntensity=night ? 1.14 : mode==='sunset' ? .75 : .58;
    ramp.material.emissiveIntensity=night ? .98 : mode==='sunset' ? .52 : 0;
    signal.material.color.setScalar(night?3:1.4);
    whiteMat.emissive.setHex(night?0x10182b:0x243647);
  };
}
