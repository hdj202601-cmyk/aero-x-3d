import * as THREE from 'three';

// A closed sightseeing path. Distance parametrization keeps motion even in the turns.
export function createCruise(getHeight){
 const V=THREE.Vector3,clamp=THREE.MathUtils.clamp;
 const tour=new THREE.CatmullRomCurve3([
   [0,132,397],[0,91,58],[0,74,-320],[-91,129,-645],[-176,172,-923],
   [25,206,-1160],[275,225,-1020],[367,196,-669],[435,182,-82],
   [540,214,556],[1020,365,1195],[821,378,1800],[154,330,1710],[0,208,988]
 ].map(p=>new V(...p)),true);
 tour.arcLengthDivisions=900;
 const n=660;
 const profile=Array.from({length:n},(_,i)=>{
   const v=tour.getPointAt(i/n);
   v.y=Math.max(v.y,getHeight(v.x,v.z)+70);return v;
 });
 for(let j=0;j<4;j++){
   for(let i=0;i<n;i++){
     const at=(i+j%2*n)%n,l=(at+n-1)%n,r=(at+1)%n;
     profile[at].y=Math.max(profile[at].y,profile[l].y-2.35,profile[r].y-2.35);
   }
   for(let i=n-1;i>=0;i--)profile[i].y=Math.max(profile[i].y,profile[(i+1)%n].y-2.35);
 }
 for(let it=0;it<3;it++){
   const alt=profile.map((_,i)=>{
     let q=0;for(let j=-9;j<=9;j++)q+=profile[(i+j+n)%n].y;return q/19;
   });
   profile.forEach((p,i)=>p.y=alt[i]);
 }
 const track=new THREE.CatmullRomCurve3(profile,true);
 track.arcLengthDivisions=2048;
 const len=track.getLength(),tan=new V(),lead=new V(),v=new V(),drift=new V();
 let u=0,live=true;
 function reset(){u=0;live=true;drift.setScalar(0)}
 function update(dt,state,rig,model){
   if(!live){
     let best=Infinity,at=0;
     for(let i=0;i<n;i++){
       track.getPointAt(i/n,v);
       let d=rig.position.distanceToSquared(v);
       if(d<best){at=i;best=d}
     }
     u=at/n;drift.copy(rig.position).sub(track.getPointAt(u,v));live=true;
   }
   const smooth=k=>1-Math.exp(-dt*k);
   const rate=state.airbrake?.51:1;
   const target=rate*(state.boost?model.maxBoostSpeed:Math.min(model.maxBaseSpeed*.79,134));
   state.speed=THREE.MathUtils.lerp(state.speed,target,smooth(1.6));
   state.throttle=THREE.MathUtils.lerp(state.throttle,state.boost?1:.72,smooth(2));
   u=(u+dt*state.speed/len)%1;
   track.getTangentAt(u,tan);track.getTangentAt((u+.012)%1,lead);
   const oldY=rig.position.y;
   track.getPointAt(u,v);drift.multiplyScalar(Math.exp(-dt*.45));
   rig.position.copy(v).add(drift);
   rig.position.y=Math.max(rig.position.y,getHeight(rig.position.x,rig.position.z)+32);
   const want=Math.atan2(-tan.x,-tan.z);
   const delta=Math.atan2(Math.sin(want-state.yaw),Math.cos(want-state.yaw));
   const turn=tan.z*lead.x-tan.x*lead.z;
   const pitch=Math.asin(clamp(tan.y,-1,1));
   state.yaw+=delta*smooth(7.8);
   state.pitch+=(pitch-state.pitch)*smooth(4.3);
   state.roll+=(clamp(turn*1.52,-.82,.82)-state.roll)*smooth(3.6);
   state.rollInput=state.roll*.36;state.pitchInput=clamp((pitch-state.pitch)*2,-.5,.5);state.yawInput=turn*.32;
   state.verticalSpeed=dt>0?(rig.position.y-oldY)/dt:0;
   state.gForce=1/Math.cos(state.roll);
   state.mach=state.speed*3.65/661.5;state.prevMach=state.mach;
   rig.rotation.set(state.pitch,state.yaw,state.roll,'YXZ');
 }
 return {update,reset,release:()=>live=false};
}
