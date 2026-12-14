import * as THREE from 'three';

const installed = new WeakSet();
const { clamp, smoothstep } = THREE.MathUtils;
const moveToward = (v, target, delta) => v + clamp(target-v, -delta, delta);

function pivotAt(root, name, x, y, z) {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.set(x,y,z);
  root.add(pivot);
  return pivot;
}

// Parent and pivot share the same axes before animation. This also works for
// details such as the diagonal braces whose coordinates are baked into the mesh.
function mount(pivot, part) {
  part.position.sub(pivot.position);
  pivot.add(part);
}

function undercarriage(plane) {
  const root = plane.gearGroup;
  if (!root) return;
  const items = [...root.children];
  const struts = items.filter(m => m.geometry?.type === 'CylinderGeometry' &&
    m.geometry.parameters.height > 1);
  const mid = struts.find(m => m.position.x === 0);
  const main = struts.find(m => m.position.x > 0);
  if (!mid || !main) return;

  const nose = pivotAt(root,'noseWheelCarrier',0,-.2,mid.position.z);
  const mainX=main.position.x;
  const sides = [-1,1].map(sign => {
    const x = mainX*sign, z = main.position.z;
    const leg = pivotAt(root,'wheelCarrier',x,-.15,z);
    const cover = pivotAt(root,'wheelCover',x-.25*sign,-.23,z);
    return {sign,leg,cover};
  });
  const lights = [];
  const aft = items.filter(part => part.isGroup).map(part => ({
    part, y:part.position.y, angle:part.rotation.x
  }));
  for (const part of items) {
    if (part.isGroup) continue;
    if (part.isSprite || part.geometry?.type === 'ConeGeometry') {
      lights.push({part, opacity:part.material.opacity});
      continue;
    }
    let x = part.position.x;
    if (part.geometry?.type === 'TubeGeometry') {
      part.geometry.computeBoundingBox();
      const b = part.geometry.boundingBox;
      x = (b.min.x+b.max.x)*.5;
    }
    if (Math.abs(x)<.4) {
      mount(nose, part);
    } else {
      const side = sides[x>0 ? 1 : 0];
      mount(part.geometry.type === 'BoxGeometry' ? side.cover : side.leg, part);
    }
  }
  const duration = plane.type === 'airliner' ? 2.15 : plane.type === 'prop' ? 1.5 : 1.72;
  let travel;
  return (dt,s) => {
    const end = s.gearDown ? 1 : 0;
    // A parked model is photographed after a single update.
    if (s.parked || travel === undefined) travel = end;
    else travel = moveToward(travel,end,dt/duration);
    root.visible = travel>0;
    const folded = 1-smoothstep(travel,.12,.96);
    const front = 1-smoothstep(travel,.19,1);
    const closed = 1-smoothstep(travel,0,.41);
    const tuck = 1-smoothstep(travel,0,.28);
    const compact = plane.type==='prop';
    for(const {part,y,angle} of aft) {
      part.rotation.x=angle*(1-folded);
      part.position.y=y*(1-folded);
      part.visible=travel>.11;
    }
    nose.rotation.x = -1.54*front;
    nose.position.y = -.2 + .21*front*front;
    for (const {sign,leg,cover} of sides) {
      leg.rotation.z = -sign*1.51*folded;
      // The low wing has less depth. Tuck the exposed braces under it
      // before drawing the folded assembly in behind the outer cover.
      leg.position.y = -.15 + (compact ? -.25 : -.05)*folded;
      leg.position.y += (compact ? .19 : .14)*tuck;
      leg.position.x = sign*(mainX-Math.max(0,mainX-1.48)*tuck);
      cover.rotation.z = -sign*1.53*closed;
      cover.position.y = -.23 + (compact ? -.024 : .21)*closed;
      cover.visible=travel>.003;
    }
    for (const {part,opacity} of lights) {
      part.material.opacity = opacity*smoothstep(travel,.82,.99);
      part.visible = !s.parked && travel>.82;
    }
  };
}

// The original swept wing is one extrusion. Cut its triangles along common
// span stations once, including the custom registration panel, so no cracks
// appear on the bevels. A single GPU morph then bends both skin and normals.
function bendable(mesh, frame, side) {
  const src=mesh.geometry;
  const {position,normal,uv}=src.attributes;
  const corners=[],p=[],n=[],uvs=[],dp=[],dn=[];
  const up=new THREE.Vector3(0,1,0).transformDirection(frame.clone().invert());
  const across=new THREE.Vector3(side,0,0).transformDirection(frame.clone().invert());
  const tmp=new THREE.Vector3();
  for (let i=0;i<position.count;i++) {
    tmp.fromBufferAttribute(position,i).applyMatrix4(frame);
    corners.push([position.getX(i),position.getY(i),position.getZ(i),
      normal.getX(i),normal.getY(i),normal.getZ(i),uv.getX(i),uv.getY(i),side*tmp.x]);
  }
  function emit(v) {
    p.push(v[0],v[1],v[2]); n.push(v[3],v[4],v[5]); uvs.push(v[6],v[7]);
    const u=Math.max(0,(v[8]-.95)/8.4);
    const d=u*u;
    const pitch=-(v[3]*up.x+v[4]*up.y+v[5]*up.z)*2*u/8.4;
    dp.push(up.x*d,up.y*d,up.z*d);
    dn.push(across.x*pitch,across.y*pitch,across.z*pitch);
  }
  function fan(poly) {
    for(let j=2;j<poly.length;j++){
      emit(poly[0]);emit(poly[j-1]);emit(poly[j]);
    }
  }
  for(let i=0;i<(src.index?.count ?? position.count);i+=3) {
    let poly=[0,1,2].map(j=>corners[src.index ? src.index.getX(i+j) : i+j]);
    const min=Math.min(...poly.map(v=>v[8]));
    const max=Math.max(...poly.map(v=>v[8]));
    for(let cut=1.475;cut<max;cut+=.525) {
      if(cut<=min) continue;
      const left=[],right=[];
      let prev=poly.at(-1);
      for(const curr of poly) {
        if((prev[8]-cut)*(curr[8]-cut)<0) {
          const f=(cut-prev[8])/(curr[8]-prev[8]);
          const point=prev.map((v,k)=>v+(curr[k]-v)*f);
          left.push(point);right.push(point);
        }
        if(curr[8]<=cut) left.push(curr);
        if(curr[8]>=cut) right.push(curr);
        prev=curr;
      }
      fan(left);
      poly=right;
    }
    fan(poly);
  }
  const geo=new THREE.BufferGeometry();
  const attr=values=>new THREE.Float32BufferAttribute(values,3);
  geo.setAttribute('position',attr(p));
  geo.setAttribute('normal',attr(n));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[attr(dp)];
  geo.morphAttributes.normal=[attr(dn)];
  mesh.geometry=geo;
  mesh.updateMorphTargets();
  src.dispose();
}

function wings(plane){
  const root=plane.mesh, wide=plane.type==='airliner';
  if(!wide && plane.type!=='prop')return;
  const surfaces=[...root.children];
  const wings=[-1,1].map(side=>{
    const tip=side<0?plane.wingtipLeft:plane.wingtipRight;
    const skin=[], fixtures=[];
    const hinge=wide ? null : pivotAt(root,'wingFlex',side*.72,-.22,0);
    for(const part of surfaces){
      const x=side*part.position.x;
      if(part.geometry?.type==='ExtrudeGeometry' && Math.abs(part.rotation.x+Math.PI/2)<.01){
        part.geometry.computeBoundingBox();
        const b=part.geometry.boundingBox;
        if(Math.max(side*b.max.x,side*b.min.x)<(wide?8:5.5)) continue;
        if(!wide){mount(hinge,part);continue;}
        part.updateMatrix();
        bendable(part,part.matrix,side);
        skin.push(part);
        for(const detail of part.children){
          if(detail.geometry?.type!=='PlaneGeometry')continue;
          detail.updateMatrix();
          bendable(detail,new THREE.Matrix4().multiplyMatrices(part.matrix,detail.matrix),side);
          skin.push(detail);
        }
      }else if(x>2.9 && Math.abs(part.position.z)<4){
        if(!wide){mount(hinge,part);continue;}
        // Rigid attachments sit on the tangent at their mounting station.
        const u=(x-.95)/8.4;
        fixtures.push({part,y:part.position.y,angle:part.rotation.z,lift:u*u,slope:side*2*u/8.4});
      }
    }
    return {side,tip,restY:tip.y,skin,fixtures,hinge,deflection:0,velocity:0};
  });
  return (dt,time,s)=>{
    const weight=s.parked || s.onDeck ? 0 : smoothstep(s.speed ?? 0,12,115);
    const lift=clamp(s.gForce ?? 1,-1,3.5);
    for(const w of wings){
      const side=w.side;
      const gust=.037*Math.sin(time*3.6+side*.6)+.021*Math.sin(time*6.1)+.009*Math.sin(time*14.83+side*1.7);
      const load=.31+lift*.135+gust-side*(s.rollInput||0)*.072;
      const target=weight*load*(wide ? 1 : .22);
      if(s.parked)w.velocity=w.deflection=0;
      // Stable for slow frames, while retaining a slight elastic overshoot.
      for(let left=Math.min(dt,.18);left>0;left-=1/90){
        const h=Math.min(left,1/90);
        w.velocity+=((target-w.deflection)*97-w.velocity*11.7)*h;
        w.deflection+=w.velocity*h;
      }
      const d=w.deflection;
      if(wide){
        for(const mesh of w.skin)mesh.morphTargetInfluences[0]=d;
        for(const f of w.fixtures){
          f.part.position.y=f.y+d*f.lift;
          f.part.rotation.z=f.angle+Math.atan(f.slope*d);
        }
      }else w.hinge.rotation.z=side*Math.atan(d/5.73);
      w.tip.y=w.restY+d;
    }
  };
}

// Short translucent sectors follow the original rotating hubs. They bridge
// successive blade positions on slower displays, particularly in formation.
const rotorCache=new Map();
function streakGeometry(prop) {
  if(rotorCache.has(prop)) return rotorCache.get(prop);
  const count=prop?4:10, radius=prop?1.65:.47;
  const positions=[],colors=[],indices=[];
  const rows=prop?[.18,.51,.87,.90,1]:[.28,.46,.83,.98,1];
  for(let k=0;k<count;k++){
    const start=k*2*Math.PI/count+(prop?Math.PI/2:0);
    for(let j=0;j<=16;j++){
      const t=j/16;
      for(let b=0;b<rows.length;b++){
        const r=rows[b];
        const angle=start-t*(prop?1.09:.54)-(prop?0:r*.075);
        const vertex=positions.length/3;
        positions.push(Math.cos(angle)*r*radius,Math.sin(angle)*r*radius,0);
        const opacity=(1-t)**1.8*(b===0 || b===4 ? .18:1);
        if(prop && r>=.90)colors.push(.96,.56,.036,opacity);
        else if(prop)colors.push(.031,.055,.08,opacity);
        else colors.push(.41,.53,.62,opacity);
        if(j && b)indices.push(vertex-6,vertex-5,vertex,vertex-6,vertex,vertex-1);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  rotorCache.set(prop,geometry);
  return geometry;
}

function rotors(plane) {
  const prop=plane.type==='prop';
  if(!prop && plane.type!=='airliner')return;
  const hubs=[];
  plane.mesh.traverse(part=>{
    if(!part.isGroup || !part.children.some(c=>c.geometry?.type==='ConeGeometry'))return;
    if(prop ? part.children.some(c=>c.geometry?.type==='CircleGeometry')
      : part.children.filter(c=>c.geometry?.type==='BoxGeometry').length===10) hubs.push(part);
  });
  if(hubs.length===0)return;
  const mat=new THREE.MeshBasicMaterial({
    transparent:true,depthWrite:false,vertexColors:true,side:THREE.DoubleSide
  });
  mat.forceSinglePass=true;
  for(const hub of hubs){
    const arc=new THREE.Mesh(streakGeometry(prop),mat);
    arc.name='bladeExposure';
    arc.position.z=prop?-.047:-.042;
    hub.add(arc);
  }
  let speed=0;
  return (dt,time,s)=>{
    const target=s.boost ? 1 : .32+.56*clamp(s.throttle||0,0,1);
    speed=s.parked ? 0 : moveToward(speed,target,dt*1.78);
    mat.visible=speed>.001;
    mat.opacity=(prop ? .54 : .38)*speed;
  };
}

/** Adds visual motion once, without changing inputs or replacing the model. */
export function enhanceMotion(aircraft) {
  if(!aircraft || aircraft.type==='racer' || installed.has(aircraft))return aircraft;
  const original=aircraft.update;
  if(typeof original!=='function')return aircraft;
  const moveGear=undercarriage(aircraft);
  const flex=wings(aircraft);
  const spin=rotors(aircraft);
  aircraft.update=function(dt,time,state){
    const result=original.call(this,dt,time,state);
    moveGear?.(dt,state);
    flex?.(dt,time,state);
    spin?.(dt,time,state);
    return result;
  };
  installed.add(aircraft);
  return aircraft;
}
