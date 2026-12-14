'use strict';
(()=>{
 const data=ContourSnapshot,E=ContourEngine,el=k=>document.getElementById(k),panel=el('panel');
 let profiles={},appearance=document.documentElement.dataset.theme;
 try{profiles=JSON.parse(localStorage.getItem('contour-3')||'{}')||{}}catch{}
 function current(){
   panel.dataset.light=appearance==='light';
   return E.clean(profiles[appearance],appearance==='light')
 }
 function applyDesign(o){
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
