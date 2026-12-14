import * as THREE from 'three';
import {createHangar} from './hangar.js';
import {createCabin} from './cabin.js';
import {mountDesigner} from './designer.js';

const models = {
 fighter:['J-X','逐光 · 双发喷气机','M50 1Q54 4 55 26L66 32 66 37 56 35 86 64 86 70 63 67 68 80 74 88 74 92 54 87 54 94 46 94 46 87 26 92 26 88 32 80 37 67 14 70 14 64 44 35 34 37 34 32 45 26Q46 4 50 1Z'],
 swing:['VF-88','游隼 · 可变后掠翼','M50 2Q55 8 56 30L63 26 64 39 94 61 93 66 63 57 64 76 76 86 76 92 54 88 54 95 46 95 46 88 24 92 24 86 36 76 37 57 7 66 6 61 36 39 37 26 44 30Q45 8 50 2Z'],
 hypersonic:['HX-6','暗星 · 试验飞行器','M50 0 59 23 65 44 91 83 78 79 73 92 59 84 50 96 41 84 27 92 22 79 9 83 35 44 41 23Z'],
 airliner:['A-929','远洋 · 四发宽体客机','M50 3Q56 4 55 35L68 42 68 35 72 35 72 44 83 51 83 44 87 44 87 53 98 60 98 65 55 51 53 77 69 87 69 91 52 87 50 96 48 87 31 91 31 87 47 77 45 51 2 65 2 60 13 53 13 44 17 44 17 51 28 44 28 35 32 35 32 42 45 35Q44 4 50 3Z'],
 prop:['EX-X','流星 · 螺旋桨特技机','M50 4 53 9 73 9 73 11 54 12 57 29 94 33Q98 41 94 48L56 50 53 78 68 82Q70 90 68 92L50 89 32 92Q30 90 32 82L47 78 44 50 6 48Q2 41 6 33L43 29 46 12 27 11 27 9 47 9Z'],
 racer:['NX-7','流光 · 双尾撑竞速机','M50 3 Q55 5 57 28L65 31 68 19 71 32 96 43 98 51 72 45 69 75 74 79 74 84 68 84 67 94 65 84 35 84 33 94 32 84 26 84 26 79 31 75 28 45 2 51 4 43 29 32 32 19 35 31 43 28 Q45 5 50 3Z M36 45 35 76H65L64 45 57 44 53 58H47L43 44 Z']
};
const names=Object.keys(models);
const colors={aurora:['极光竞速','#f7f8fa','#fd592f','#152440'],tactical:['钛灰','#65778b','#35465b','#283342'],splinter:['深海迷彩','#5399b7','#10233d','#285986'],ace_gold:['曜石金','#17191e','#e8b966','#494955'],arctic:['极地白','#f7fcff','#acc8db','#819aaf']};
const weather={
 day:['晴空','<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>'],
 sunset:['晚霞','<path d="M2 18h20M5 21h14M6 15a6 6 0 0 1 12 0M12 2v4M3 7l2 2m14 0 2-2"/>'],
 night:['星夜','<path d="M20 15A9 9 0 0 1 9 4 9 9 0 1 0 20 15Zm-3-12v6m-3-3h6"/>'],
 storm:['雷暴','<path d="M6 16c-5 0-5-8 0-8a6 6 0 0 1 12 1c6 0 5 7 0 7M13 10l-4 6h5l-4 6"/>']
};
const cameraNames={chase:'尾追',orbit:'环绕',cockpit:'座舱',formation:'编队',flyby:'掠影',wing:'翼侧'};
const qualityNames={low:'流畅',medium:'均衡',high:'精细'};
const $=id=>document.getElementById(id),body=document.body;
const svg=key=>'<svg viewBox="0 0 24 24">'+weather[key][1]+'</svg>';
function save(key,value){try{localStorage.setItem('aerox31.'+key,value)}catch{}}
function get(key){try{return localStorage.getItem('aerox31.'+key)}catch{return null}}
function makeSky(preset){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d'),fill=g.createLinearGradient(0,0,0,256);
  const ramps={
    day:['#3675b0','#76baf0','#fffdfa','#8cacb2','#4d644a','#274253'],
    sunset:['#434d85','#e59f99','#ffe6ad','#b69682','#655962','#393546'],
    night:['#06132b','#233362','#5397cf','#172743','#14203a','#121925'],
    storm:['#172f47','#788593','#e1e4ed','#435d73','#3c505a','#1c3141']
  };
  [0,.31,.489,.503,.57,1].forEach((p,i)=>fill.addColorStop(p,ramps[preset][i]));
  g.fillStyle=fill;g.fillRect(0,0,512,256);
  const glow=g.createRadialGradient(136,99,1,136,99,63);
  glow.addColorStop(0,'#fff7dc');glow.addColorStop(1,'#fff7dc00');
  g.fillStyle=glow;g.fillRect(0,5,512,140);
  const m=new THREE.CanvasTexture(c);m.mapping=THREE.EquirectangularReflectionMapping;m.colorSpace=THREE.SRGBColorSpace;return m;
}
export function mountStudio(ctx){
 const {renderer,scene,pmrem,flight:s,rig,world,controls,classic,api}=ctx;
 const hall=createHangar(renderer,pmrem),skies={},cabin=createCabin();
 let designer;
 let parked=true,paused=false,legacy=false,ready=false,notifyAt,guideAt,picture=false;
 let quality=Object.hasOwn(qualityNames,get('quality'))?get('quality'):'medium';
 let prefSound=true;
 const notice=(msg,ms=2050)=>{clearTimeout(notifyAt);$('mini-notice').textContent=msg;notifyAt=setTimeout(()=>$('mini-notice').textContent='',ms)};
 function sky(id){
   if(!weather[id])id='day';
   scene.environment=skies[id]??(skies[id]=makeSky(id));
   scene.environmentIntensity={day:.93,sunset:1.05,night:.65,storm:.87}[id];
   $('sky-label').textContent=weather[id][0];document.querySelector('.sun-icon').innerHTML=svg(id);
   document.querySelectorAll('[data-sky]').forEach(e=>e.classList.toggle('active',id===e.dataset.sky));
   save('weather',id);
 }
 function updateQuality(id){
   quality=id;
   $('quality').querySelector('span').textContent=qualityNames[id];
   $('quality').title='画质 '+qualityNames[id]+' · 点击切换';
   hall.setQuality(id);world.setQuality?.(id);
   api.quality(id);
   save('quality',id);
 }
 function overlay(on){
   body.classList.toggle('clean',!on);s.hudVisible=on;
   $('hud-canvas').style.opacity=on?'1':'0';
   world.gateGroup.visible=on&&s.missionMode==='cruise'&&legacy;
 }
 function paint(id){
   if(id==='custom'&&designer){api.custom(designer.saved());sync();return}
   if(!colors[id])id='aurora';
   api.paint(id);save('paint',id);sync();
 }
 function sync(){
   const name=api.current().type,[type,desc]=models[name];
   $('counter').textContent='0'+(1+names.indexOf(name));$('type').textContent=type;
   $('type').classList.toggle('long',type.length>3);
   $('desc').textContent=desc;
   const finishName=colors[api.color()]?.[0]||'个人涂装';
   $('finish').textContent=finishName;
   $('customize').classList.toggle('active',api.color()==='custom');
   $('classic').disabled=name==='racer';
   $('classic').textContent=name==='racer'?'经典沙盒 · 需换机':'经典沙盒';
   $('classic').title=name==='racer'?'NX-7 用于自由飞行和竞速表演':'';
   $('choices').querySelectorAll('button').forEach(n=>n.classList.toggle('active',n.dataset.model===name));
   $('finishes').querySelectorAll('button').forEach(n=>n.classList.toggle('active',n.dataset.paint===api.color()));
   body.classList.toggle('cockpit',s.cameraMode==='cockpit'&&!parked);
   $('quick-auto').classList.toggle('active',s.autopilot);
   $('quick-auto').textContent=s.autopilot?'自动飞行':'手动飞行';
   $('quick-cam').textContent=cameraNames[s.cameraMode]+'视角';
   $('quick-pause').textContent=paused?'继续':'暂停';
   $('quick-pause').setAttribute('aria-label',paused?'继续':'暂停');
   $('tag').textContent=paused?'已暂停':s.missionMode==='cruise'?(legacy?'经典沙盒':'群岛巡航'):s.missionMode==='runway_ils'?'机场进近':'海上进近';
   for(const e of document.querySelectorAll('.btn')){
     if(e.id==='btn-autopilot')e.textContent=s.autopilot?'自动飞行 (P)':'手动操控 (P)';
     if(e.id==='btn-livery')e.textContent=finishName+' (V)';
     if(e.id==='btn-mouse')e.title='鼠标控制方向';
     if(e.id==='btn-hud')e.textContent=s.hudVisible?'隐藏界面 (H)':'显示界面 (H)';
     e.textContent=e.textContent.replace(/^[^A-Za-z0-9\u4e00-\u9fff]+/u,'');
   }
   if(parked)hall.refresh();
   save('paint',api.color());save('aircraft',name);
 }
 function choose(id){
   if(!models[id]||id===api.current().type)return;
   if(parked)hall.leave(rig);
   api.select(id);
   if(parked)hall.park(api.current());
   sync();
 }
 function menu(on){
   $('tray').hidden=$('veil').hidden=!on;
   if(on){api.clearKeys();$('close').focus({preventScroll:true})}
   controls.enabled=!parked&&!on&&s.cameraMode==='orbit';
 }
 function silence(off){
   if(off){prefSound=api.soundOn();if(prefSound)api.toggleAudio()}
   else if(prefSound&&!api.soundOn())api.toggleAudio();
 }
 function pause(){
   if(parked)return;
   paused=!paused;api.clearKeys();silence(paused);sync();
 }
 function setMode(original){
   if(original && api.current().type==='racer')return;
   legacy=original;classic.visible=original;
   body.classList.toggle('legacy',original);
   $('classic').classList.toggle('active',original);
   $('tour').classList.toggle('active',!original);
   api.clearKeys();overlay(true);sync();
 }
 function garage(){
   if(parked)return;
   menu(false);if(!paused)silence(true);
   paused=false;parked=true;controls.enabled=false;
   api.clearKeys();body.classList.add('hangar');overlay(true);
   hall.park(api.current());sync();$('mini-notice').textContent='';
 }
 function fly(){
   if(!parked)return;
   $('sky-pop').hidden=true;
   if(designer?.isOpen())designer.commit();
   hall.leave(rig);parked=false;paused=false;
   body.classList.remove('hangar');
   api.start();silence(false);api.unlock();
   setMode(legacy);sync();
   $('flight-guide').style.opacity='1';clearTimeout(guideAt);
   guideAt=setTimeout(()=>$('flight-guide').style.opacity='0',4600);
 }
 const planes=$('choices'),paints=$('finishes');
 names.forEach((name,k)=>{
   const e=document.createElement('button');e.type='button';e.className='variant';e.dataset.model=name;e.dataset.key='0'+(k+1);
   e.title=models[name][1]+' ('+(k+1)+')';e.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path fill-rule="evenodd" d="'+models[name][2]+'"/></svg>'+models[name][0];
   e.onclick=()=>choose(name);planes.appendChild(e);
 });
 Object.entries(colors).forEach(([id,[label,a,b,c]])=>{
   const e=document.createElement('button');e.className='paint';e.dataset.paint=id;e.title=label;
   e.setAttribute('aria-label',label);e.style.cssText='--a:'+a+';--b:'+b+';--c:'+c;e.onclick=()=>paint(id);paints.appendChild(e);
 });
 Object.entries(weather).forEach(([id,[label]])=>{
   const e=document.createElement('button');e.dataset.sky=id;e.innerHTML=svg(id)+label;
   e.onclick=()=>{api.setSky(id);$('sky-pop').hidden=true};$('sky-pop').appendChild(e);
 });
 $('weather').onclick=()=>$('sky-pop').hidden=!$('sky-pop').hidden;
 window.addEventListener('pointerdown',e=>{if(!e.target.closest('.go'))$('sky-pop').hidden=true});
 $('quality').onclick=()=>{updateQuality(({low:'medium',medium:'high',high:'low'})[quality]);notice('画质已切换为'+qualityNames[quality],1400)};
 $('photo').onclick=()=>picture=true;
 $('fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('当前窗口不支持全屏')}};
 if(!document.documentElement.requestFullscreen)$('fs').hidden=true;
 $('fly').onclick=fly;$('toHangar').onclick=$('back').onclick=garage;
 $('quick-cam').onclick=api.cycleCamera;
 $('quick-auto').onclick=()=>api.auto(!s.autopilot);
 $('quick-pause').onclick=pause;
 $('close').onclick=$('veil').onclick=()=>menu(false);$('options').onclick=()=>menu(true);
 $('tour').onclick=()=>setMode(false);$('classic').onclick=()=>setMode(true);
 renderer.domElement.addEventListener('dblclick',()=>{if(!s.hudVisible)overlay(true);else if(parked)hall.reset()});
 window.addEventListener('keydown',e=>{
   const k=e.code;
   if(e.altKey||e.metaKey)return;
   if(designer?.isOpen()){
     if(k==='Escape')designer.cancel();
     else if(k==='Enter'&&e.target.tagName==='INPUT'&&e.target.type!=='color')designer.commit();
     e.stopImmediatePropagation();return;
   }
   let block=true;
   if(!e.repeat){
     if(k==='Escape'){
       if(!$('sky-pop').hidden)$('sky-pop').hidden=true;
       else if(!$('tray').hidden)menu(false);
       else if(body.classList.contains('clean'))overlay(true);
       else if(parked)hall.reset();else garage();
     }else if(k==='KeyI')picture=true;
     else if(k==='Tab'&&!parked)menu($('tray').hidden);
     else if(k==='KeyH'){overlay(!s.hudVisible);api.sync()}
     else if(parked){
       if(k==='Enter'&&e.target.tagName==='BUTTON')return;
       if(k==='KeyE')designer.open();
       else if(k==='Enter'||k==='Space')fly();
       else if(k==='KeyV')api.cyclePaint();
       else if(k==='ArrowLeft'||k==='ArrowRight')choose(names[(names.indexOf(api.current().type)+(k==='ArrowLeft'?5:1))%6]);
       else if(/^Digit[1-6]$/.test(k))choose(names[+k.slice(-1)-1]);
       else if(k==='Tab'||k==='F11')return;
     }else if(k==='KeyZ')pause();
     else if(k==='KeyN'&&$('tray').hidden)api.wing();
     else if(paused||!$('tray').hidden){if(k==='Enter'&&e.target.tagName==='BUTTON')return}
     else if(/^Digit[1-6]$/.test(k))choose(names[+k.slice(-1)-1]);
     else block=false;
   }
   if(block){e.stopImmediatePropagation();if(k!=='F11')e.preventDefault()}
 },true);
 if(window.matchMedia('(pointer:coarse)').matches){
    document.querySelector('.hint').innerHTML='<span>拖动旋转　·　双指缩放　·　双击复位</span>';
    $('flight-guide').textContent='拖动屏幕操纵飞机　·　轻点菜单切换视角';
    let pointerId=null;
    const surface=renderer.domElement;
    function steer(e){
      s.mouseX=THREE.MathUtils.clamp((e.clientX/innerWidth-.5)*2.7,-1,1);
      s.mouseY=THREE.MathUtils.clamp((e.clientY/innerHeight-.5)*2.7,-1,1);
    }
    surface.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch'||parked||paused||legacy||!e.isPrimary||s.cameraMode==='orbit')return;
      if(!s.hudVisible){overlay(true);return}
      pointerId=e.pointerId;surface.setPointerCapture(pointerId);
      s.mouseStick=true;api.auto(false);steer(e);
    });
    surface.addEventListener('pointermove',e=>{if(e.pointerId===pointerId)steer(e)});
    surface.addEventListener('lostpointercapture',e=>{
      if(pointerId===e.pointerId){pointerId=null;s.mouseX=s.mouseY=0;s.mouseStick=false;api.sync()}
    });
 }
 window.addEventListener('blur',api.clearKeys);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!parked&&!paused)pause()});
 window.addEventListener('resize',()=>{if(parked)hall.resize();updateQuality(quality)});
 document.querySelectorAll('[data-detail]').forEach(e=>e.onclick=()=>hall.inspect(e.dataset.detail));
 $('spin').onclick=()=>hall.spin();
 $('bench').onclick=()=>hall.preview();
 function showPersonal(){
   if(!get('design'))return;
   const spec=designer.saved();
   let e=$('personal');
   if(!e){
     e=document.createElement('button');e.type='button';e.id='personal';e.className='paint';e.dataset.paint='custom';e.title='个人涂装';
     e.setAttribute('aria-label','个人涂装');e.onclick=()=>paint('custom');paints.appendChild(e);
   }
   e.style.cssText='--a:'+spec.base+';--b:'+spec.accent+';--c:'+spec.secondary;
 }
 const pref={type:get('aircraft'),color:get('paint'),weather:get('weather')};
 api.select(names.includes(pref.type)?pref.type:'racer');
 designer=mountDesigner({
   get,save,colors,current:api.color,aircraft:()=>api.current().type,
   preview(spec){api.custom(spec);hall.refresh()},
   finish(){showPersonal();sync();notice('已保存个人涂装',1250)},
   restore(id){if(id==='custom'){api.custom(designer.saved());sync()}else paint(id)}
 });
 showPersonal();
 paint(pref.color==='custom'||colors[pref.color]?pref.color:'aurora');
 api.setSky(weather[pref.weather]?pref.weather:'day');sky(world.getPreset());
 hall.park(api.current());updateQuality(quality);setMode(false);sync();
 function overhead(){
   if(!picture)return;
   picture=false;
   renderer.domElement.toBlob(b=>{
     if(!b){notice('截图未保存');return}
     const path=URL.createObjectURL(b),link=document.createElement('a');
     link.href=path;link.download='AERO-X_'+models[api.current().type][0]+'_'+Date.now()+'.png';link.click();
     setTimeout(()=>URL.revokeObjectURL(path),30000);notice('照片已生成',1600);
   });
 }
 function drawHangar(){
   hall.render(picture);overhead();
   if(!ready){ready=true;requestAnimationFrame(()=>{$('boot').style.opacity='0';setTimeout(()=>$('boot').hidden=true,600)})}
 }
 function flight(time,dt){
   const heading=(-s.yaw*180/Math.PI%360+360)%360;
   const alt=Math.max(0,Math.round(rig.position.y*4.2));
   const speed=Math.round(s.speed*3.65);
   if(s.cameraMode==='cockpit')cabin.render(renderer,s,api.current().type,world.getPreset(),time,dt,heading,alt,speed);
   $('tas').textContent=speed;$('msl').textContent=alt;
   overhead();
 }
 return {restore(){updateQuality('low');hall.refresh();notice('画面已恢复，已切换为流畅画质',2200)},overlay,setMode,get parked(){return parked},get paused(){return paused},get legacy(){return legacy},get menu(){return !$('tray').hidden},get quality(){return quality},drawHangar,flight,sky,sync,notice};
}
