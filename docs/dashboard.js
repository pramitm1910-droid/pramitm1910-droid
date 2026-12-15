'use strict';
(()=>{
 const data=ContourSnapshot,E=ContourEngine,el=k=>document.getElementById(k),panel=el('panel');
 let profiles={},appearance=document.documentElement.dataset.theme;
 try{profiles=JSON.parse(localStorage.getItem('contour-3')||'{}')||{}}catch{}
 const forms={"celestial": ["天の呼吸", "#090c2a", "#5053ca", "#110f32", "#6ceaff", "#ffa0cb", "#4733a6"], "water": ["水の呼吸", "#031430", "#1365bc", "#071c39", "#57ffff", "#87b8ff", "#045583"], "flame": ["炎の呼吸", "#230b24", "#cb3143", "#260c20", "#ffbd49", "#ff6251", "#9c3016"], "moon": ["月の呼吸", "#140d35", "#6d52b4", "#150e33", "#d2caff", "#b98dff", "#533384"], "thunder": ["雷の呼吸", "#0c1025", "#615695", "#141328", "#ffed7b", "#ffb134", "#794406"], "flower": ["花の呼吸", "#30143b", "#bb5799", "#341338", "#ffaddb", "#ffd1aa", "#94245c"]};
 const choose=el('form'),replay=el('replay'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const formKey=theme=>Object.keys(forms).find(k=>k.toLowerCase()+' breathing'===theme.toLowerCase());
 let lastArt='',replayId=0;
 function art(o,again=false){
   const key=formKey(o.theme)||'celestial';
   const [jp,sky,mid,land,a,b,deep]=forms[key];
   const light=appearance==='light',root=document.documentElement;
   choose.value=key;
   el('kana').textContent=jp;
   root.style.setProperty('--bg',light?E.mix('#ffffff',b,.08):sky);
   root.style.setProperty('--panel',light?E.mix('#ffffff',mid,.08):E.mix(sky,mid,.11));
   replay.hidden=reduced.matches;
   const token=key+'-'+appearance+'-'+reduced.matches;
   if(!again&&lastArt===token)return;
   lastArt=token;
   if(again)replayId++;
   for(const img of document.querySelectorAll('[data-scene]')){
     const src='sky/'+key+'-'+appearance+'-'+img.dataset.scene+(reduced.matches?'.svg':'.gif');
     img.src=again?src+'?replay='+replayId:src
   }
 }
 function current(){
   panel.dataset.light=appearance==='light';
   return E.clean(profiles[appearance]||{theme:'Celestial Breathing'},appearance==='light')
 }
 function applyDesign(o){
   art(o);
   const root=document.documentElement,{a,b}=E.colors(o),ink=appearance==='light'?'#16162b':'#fafbff';
   root.style.setProperty('--accent',E.mix(b,ink,appearance==='light'?.64:.6));
   root.style.setProperty('--lav',E.mix(a,ink,appearance==='light'?.51:.48));
   root.style.fontFamily=E.fonts[o.font]
 }
 function store(o){
   applyDesign(o);
   profiles[appearance]=o;
   try{localStorage.setItem('contour-3',JSON.stringify(profiles))}catch{}
 }
 el('asof').textContent='Through '+data.end;
 applyDesign(current());
 const initial=current();
 if(new URLSearchParams(location.search).get('view')==='skyline'){
   Object.assign(initial,{mode:1,range:'Year',filter:'All days'})
 }
 const ui=ContourPanel(panel,data.days,initial,store);
 choose.onchange=()=>{
   const next={...ui.get(),theme:choose.selectedOptions[0].textContent};
   ui.set(next);store(next)
 };
 replay.onclick=()=>art(ui.get(),true);
 reduced.addEventListener('change',()=>art(ui.get()));
 new MutationObserver(()=>{
   appearance=document.documentElement.dataset.theme;applyDesign(current());ui.set(current())
 }).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 for(const [language,value] of Object.entries(data.languages)){
   const row=document.createElement('div'),bar=document.createElement('progress');
   bar.max=data.publicRepositories;bar.value=value;bar.setAttribute('aria-label',language);
   row.append(language,bar,String(value));el('languages').append(row)
 }
 let expanded=false;
 function timeline(){
   const dates=data.days.filter(d=>d[1]).reverse();el('history').replaceChildren();
   for(const [date,n] of dates.slice(0,expanded?dates.length:5)){
     const button=document.createElement('button'),mark=document.createElement('i');
     mark.style.width=(100*n/Math.max(...dates.map(d=>d[1])))+'%';
     const track=document.createElement('span');track.append(mark);
     button.append(date,track,n+(n===1?' contribution':' contributions'),'↗');
     button.onclick=()=>{
       const o={...ui.get(),range:'Year',filter:'All days',mode:9};ui.set(o);store(o);
       const input=panel.shadowRoot.querySelector('#date');input.value=date;input.dispatchEvent(new Event('change'));
       panel.scrollIntoView({block:'center'});panel.shadowRoot.querySelector('canvas').focus({preventScroll:true})
     };
     el('history').append(button)
   }
   el('expand').hidden=dates.length<=5;el('expand').textContent=expanded?'Show recent days':'Show all '+dates.length+' active days'
 }
 el('expand').onclick=()=>{expanded=!expanded;timeline()};timeline()
})();
