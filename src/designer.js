const $=id=>document.getElementById(id);
const palette={
  '海盐':['#e8f9ff','#102242','#00cdb9'],
  '焰心':['#f5522a','#202233','#fff0bf'],
  '霓虹':['#30245f','#100d22','#f568ed'],
  '柠檬':['#e2f443','#16202c','#59d3ff']
};
const fields=['base','secondary','accent'];
const factory={base:'#ecf3f7',secondary:'#11253d',accent:'#ff5526',number:'07'};
const valid=c=>/^#[a-f0-9]{6}$/i.test(c);
export function mountDesigner(api){
 const dialog=document.createElement('section');
 dialog.setAttribute('role','dialog');dialog.setAttribute('aria-label','机身涂装工坊');dialog.id='designer';
 dialog.hidden=true;
 dialog.innerHTML='<div class="design-title">涂装工坊<button aria-label="取消修改" id="cancel-paint">×</button></div>'+
   '<div id="color-row">'+fields.map((key,i)=>'<label><input aria-label="'+['机身主色','副色','饰条'][i]+'" id="color-'+key+'" type="color"><span>'+['主色','副色','饰条'][i]+'</span></label>').join('')+'</div>'+
   '<div id="combos"></div>'+
   '<div class="number-line"><label for="serial">机身编号</label><div><button aria-label="编号减一" id="previous">−</button><input id="serial" value="07" maxlength="2" inputmode="numeric" autocomplete="off"><button aria-label="编号加一" id="next">+</button></div></div>'+
   '<div class="design-action"><button id="undo">还原</button><button id="commit">保存涂装</button></div>';
 document.body.appendChild(dialog);
 let old,initial,timer;
 function saved(){
   try{
     const spec=JSON.parse(api.get('design'));
     if(spec&&fields.every(k=>valid(spec[k]))&&/^\d{2}$/.test(spec.number))return spec;
   }catch{}
   return {...factory};
 }
 const serial=$('serial');
 const spec=()=>({
   base:$('color-base').value,secondary:$('color-secondary').value,accent:$('color-accent').value,
   number:serial.value.replace(/[^0-9]/g,'').slice(0,2).padStart(2,'0')
 });
 const refresh=()=>{
   clearTimeout(timer);
   if(!dialog.hidden)api.preview(spec());
 };
 function present(c){
   for(let k of fields)$('color-'+k).value=c[k];
   serial.value=c.number;refresh();
 }
 function open(){
   if(!dialog.hidden)return;
   old=api.current();
   let c=saved();
   const p=api.colors[old];
   if(p) c={base:p[1],secondary:p[3],accent:p[2],number:api.aircraft()==='racer'?'07':'03'};
   initial={...c};
   $('sky-pop').hidden=true;document.body.classList.add('designing');
   dialog.hidden=false;present(c);
 }
 function close(){
   clearTimeout(timer);dialog.hidden=true;
   document.body.classList.remove('designing');$('customize').focus({preventScroll:true});
 }
 function cancel(){close();api.restore(old)}
 function commit(){const v=spec();refresh();api.save('design',JSON.stringify(v));close();api.finish()}
 $('customize').onclick=open;
 $('cancel-paint').onclick=cancel;
 $('commit').onclick=commit;
 $('undo').onclick=()=>present(initial);
 for(const [name,[a,b,c]] of Object.entries(palette)){
   const btn=document.createElement('button');btn.title=name;btn.setAttribute('aria-label',name);
   btn.style.setProperty('--combo','linear-gradient(115deg,'+a+' 45%,'+b+' 46% 73%,'+c+' 74%)');
   btn.onclick=()=>present({base:a,secondary:b,accent:c,number:spec().number});
   $('combos').appendChild(btn);
 }
 $('previous').onclick=()=>present({...spec(),number:String((Number(spec().number)+99)%100).padStart(2,'0')});
 $('next').onclick=()=>present({...spec(),number:String((Number(spec().number)+1)%100).padStart(2,'0')});
 serial.onfocus=()=>serial.select();
 serial.onblur=()=>serial.value=spec().number;
 for(const el of dialog.querySelectorAll('input')){
   el.addEventListener('input',()=>{
     if(el===serial)serial.value=serial.value.replace(/\D/g,'');
     clearTimeout(timer);timer=setTimeout(refresh,80);
   });
   el.addEventListener('change',refresh);
 }
 return {open,cancel,commit,saved,isOpen:()=>!dialog.hidden};
}
