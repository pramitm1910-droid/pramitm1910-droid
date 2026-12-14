'use strict';
globalThis.ContourPanel=function(host,days,initial={},persist=()=>{},base='universe/'){
 const E=ContourEngine,root=host.attachShadow({mode:'open'}),style=new CSSStyleSheet();
 style.replaceSync(ContourStyle);root.adoptedStyleSheets=[style];
 root.innerHTML=`<div class="shell">
 <div class="bar"><div class="tools">
 <select aria-label="Visualization" id="view"></select><select aria-label="Date range" id="range"></select><select id="game" aria-label="Arcade animation"></select></div>
 <div class="tools"><select id="theme" aria-label="Color theme"></select><button id="play">Play</button><button aria-expanded="false" aria-controls="options" id="tune">Adjust</button><button id="full" aria-label="Toggle fullscreen" title="Fullscreen">⛶</button></div></div>
 <div id="options" hidden></div>
 <div class="numbers"><span><b id="count"></b><small>contributions</small></span><span><b id="active"></b><small>active days</small></span><span><b id="peak"></b><small>daily peak</small></span><div id="span"></div></div>
 <div class="stage"><canvas tabindex="0" role="img" aria-describedby="note"></canvas><div hidden id="tip"></div>
 <div class="cam"><button id="left" aria-label="Orbit left">↶</button><button id="right" aria-label="Orbit right">↷</button><button id="up" aria-label="Tilt up">↑</button><button id="down" aria-label="Tilt down">↓</button><button id="less" aria-label="Zoom out">−</button><button id="more" aria-label="Zoom in">+</button><button id="home" aria-label="Reset camera">⌂</button></div></div>
 <div id="note"><strong id="guide"></strong><span id="hint"></span>Low<span id="scale"></span>High</div>
 <div class="foot"><div class="readout"><input id="date" type="date" aria-label="Select day"><button id="prev" aria-label="Previous matching day">‹</button><button id="next" aria-label="Next matching day">›</button><span id="value" aria-live="polite"></span></div>
 <div class="tools"><select id="filter" aria-label="Filter days"></select><button id="png">PNG</button><button id="csv">CSV</button></div></div>
 </div>`;
 const $=s=>root.querySelector(s),id=k=>$('#'+k),canvas=$('canvas'),shell=$('.shell');
 let o=E.clean(initial),m,selected=days.at(-1)[0],camera={},playing=false,time=0,last=0,frame=0,viewing=true,dead=false,points=[],drag=null,loading=null;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const spatial=()=>[1,2,4,8].includes(o.mode);
 function add(key,name,type){
   const line=document.createElement('label'),control=document.createElement(type==='select'?'select':'input');
   line.className='field';line.textContent=name;control.id=key;if(type!=='select')control.type=type;
   line.append(control);id('options').append(line);return control
 }
 add('font','Typography','select');
 for(const [key,[min,max,step]] of Object.entries(E.sliders)){
   const c=add(key,({speed:'Speed',light:'Lighting',glow:'Glow',opacity:'Opacity'})[key],'range');
   Object.assign(c,{min,max,step});c.oninput=()=>{o[key]=+c.value;update()}
 }
 for(const [k,choices] of Object.entries({...E.choices,view:E.names})){
   const c=id(k);for(const [i,name] of choices.entries())c.add(new Option(name,k==='view'?i:name));
   c.onchange=()=>{if(k==='view'){o.mode=+c.value;camera={};time=0}else o[k]=c.value;update()}
 }
 for(let i=0;i<3;i++){
   const c=add('custom'+i,['Background','Low activity','High activity'][i],'color');
   c.oninput=()=>{o.theme='Custom';o.custom[i]=c.value;update()}
 }
 const reset=document.createElement('button');reset.textContent='Reset view';id('options').append(reset);
 reset.onclick=()=>{camera={};time=0;pause();o=E.defaults(host.dataset.light==='true');update()};
 function update(save=true){
   m=E.model(days,o);
   if(!m.visible.some(d=>d.date===selected))selected=m.visible.at(-1)?.date||'';
   const {bg,a,b,ink,muted,line}=E.colors(o);
   for(const [name,v] of Object.entries({base:bg,text:ink,dim:muted,edge:E.mix(bg,ink,.28),surface:E.mix(bg,ink,.066),low:a,high:b,face:E.fonts[o.font]}))shell.style.setProperty('--'+name,v);
   shell.classList.toggle('day',ink==='#000000');
   for(const k of [...Object.keys(E.choices),...Object.keys(E.sliders)])id(k).value=o[k];
   o.custom.forEach((v,i)=>id('custom'+i).value=v);id('view').value=o.mode;
   id('game').hidden=o.mode!==6;$('.cam').hidden=!spatial();canvas.classList.toggle('spatial',spatial());
   id('count').textContent=m.total;id('peak').textContent=m.active.length?m.peak:0;id('active').textContent=m.active.length;
   const lo=m.rows[0].date,hi=m.rows.at(-1).date;
   id('span').textContent=lo+' – '+hi;id('date').min=lo;id('date').max=hi;
   id('guide').textContent=E.descriptions[o.mode]+(spatial()?' Enter focuses a selected day.':'');
   id('hint').textContent='← → days · '+(spatial()?(matchMedia('(pointer: coarse)').matches?'Drag to orbit · Zoom in to pan':'Drag or Shift + arrows to orbit · Shift-drag or WASD to pan · +/− zoom'):o.mode===6?'Play to animate the route':o.mode===7?'Rows alternate direction':'Point or tap to inspect');
   canvas.setAttribute('aria-label',E.names[o.mode]+', '+m.total+' contributions. Use arrow keys to inspect dates.');
   if(save)persist(E.clean(o));id('tip').hidden=true;select(selected)
 }
 function select(date){
   const d=m.visible.find(d=>d.date===date);
   if(!d&&m.visible.length){id('value').textContent='Outside filter';id('date').value=selected;return}
   selected=d?.date||'';id('date').value=selected;
   id('value').textContent=d?d.n+' contribution'+(d.n===1?'':'s'):'No matches';
   render()
 }
 function move(delta){
   const i=m.visible.findIndex(d=>d.date===selected);
   if(i>=0)select(m.visible[(i+delta+m.visible.length)%m.visible.length].date)
 }
 id('date').onchange=e=>select(e.target.value);id('prev').onclick=()=>move(-1);id('next').onclick=()=>move(1);
 function render(){
   if(dead||!canvas.clientWidth)return;
   if(spatial()&&!globalThis.ContourSpace){
     loading??=new Promise((resolve,reject)=>{
       const s=document.createElement('script');s.src=base+'space.js';s.onload=resolve;s.onerror=reject;document.head.append(s)
     }).then(()=>render()).catch(()=>{o.mode=0;update(false);id('hint').textContent='3D unavailable · Calendar fallback'});
     return
   }
   const ratio=Math.min(devicePixelRatio||1,2,2048/Math.max(canvas.clientWidth,canvas.clientHeight));
   const width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   points=E.draw(canvas,o,m,time,selected,camera,ratio)
 }
 function animate(now){
   frame=0;if(!playing||dead||!viewing||document.hidden)return;
   if(now-last>=50){time+=Math.min(.1,(now-last)/1000);last=now;render()}
   frame=requestAnimationFrame(animate)
 }
 function schedule(){if(!frame&&playing&&!dead&&viewing&&!document.hidden){last=performance.now();frame=requestAnimationFrame(animate)}}
 function pause(){playing=false;id('play').textContent='Play';cancelAnimationFrame(frame);frame=0}
 id('play').onclick=()=>{if(playing)pause();else{id('tip').hidden=true;playing=true;id('play').textContent='Pause';schedule()}};
 reduce.addEventListener('change',pause);
 const visibility=new IntersectionObserver(e=>{viewing=e[0].isIntersecting;schedule()});visibility.observe(canvas);
 document.addEventListener('visibilitychange',schedule);
 const resize=new ResizeObserver(render);resize.observe(canvas);
 function frameDay(p){
   if(!spatial()||!p)return;
   pause();const z=camera.zoom||1,target=Math.min(8,z*1.8);
   camera.x=E.clamp(((camera.x||0)+.5-p.x/canvas.clientWidth)*target/z,-4,4);
   camera.y=E.clamp(((camera.y||0)+.5-p.y/canvas.clientHeight)*target/z,-4,4);
   camera.zoom=target;select(p.d.date)
 }
 function adjust(name){
   pause();
   if(name==='home'){camera={};time=0}
   if(name==='more'||name==='less')camera.zoom=E.clamp((camera.zoom||1)*(name==='more'?1.25:.8),.45,8);
   if(name==='left'||name==='right')camera.yaw=(camera.yaw||0)+(name==='left'?-.2:.2);
   if(name==='up'||name==='down')camera.pitch=E.clamp((camera.pitch||0)+(name==='up'?.12:-.12),-.49,1);
   if(name==='a'||name==='d')camera.x=E.clamp((camera.x||0)+(name==='a'?-.11:.11),-4,4);
   if(name==='w'||name==='s')camera.y=E.clamp((camera.y||0)+(name==='w'?-.11:.11),-4,4);
   render()
 }
 for(const k of ['left','right','more','less','home','up','down'])id(k).onclick=()=>adjust(k);
 canvas.onkeydown=e=>{
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   const cmd=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'more','=':'more','-':'less',Home:'home',w:'w',a:'a',s:'s',d:'d'})[e.key];
   if(e.key===' ')id('play').click();
   else if(e.key==='Enter'&&spatial())frameDay(points.find(p=>p.d.date===selected));
   else if(!e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowLeft'?-1:1);
   else if(spatial()&&cmd)adjust(cmd);else return;e.preventDefault()
 };
 function closest(e){
   let best,dist=Infinity;
   for(const p of points){const diff=Math.hypot(e.offsetX-p.x,(e.offsetY-p.y)*(o.mode===9?0:1));if(diff<dist){dist=diff;best=p}}
   return best&&dist<=Math.max(22,best.s*1.6)?best:null
 }
 canvas.ondblclick=e=>frameDay(closest(e));
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
   const tip=id('tip');tip.hidden=true;
   if(drag&&spatial()){
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<3)return;
     pause();drag={x:e.clientX,y:e.clientY,moved:true};
     if(e.shiftKey||e.buttons===2||e.pointerType==='touch'&&camera.zoom>1.2){
       camera.x=E.clamp((camera.x||0)+dx/canvas.clientWidth,-4,4);camera.y=E.clamp((camera.y||0)+dy/canvas.clientHeight,-4,4)
     }else{camera.yaw=(camera.yaw||0)+dx*.009;camera.pitch=E.clamp((camera.pitch||0)+dy*.008,-.49,1)}
     render();return
   }
   const p=closest(e);if(!p)return;
   tip.hidden=false;tip.textContent=p.d.date+' · '+p.d.n+' contribution'+(p.d.n===1?'':'s');
   tip.style.left=Math.max(0,Math.min(e.offsetX+12,canvas.clientWidth-tip.offsetWidth))+'px';
   tip.style.top=Math.max(0,e.offsetY-42)+'px'
 };
 canvas.onpointerup=e=>{if(drag&&!drag.moved){const p=closest(e);if(p)select(p.d.date)}drag=null};
 canvas.onpointercancel=()=>drag=null;canvas.onpointerleave=()=>id('tip').hidden=true;
 id('tune').onclick=()=>{const opt=id('options');opt.hidden=!opt.hidden;id('tune').setAttribute('aria-expanded',!opt.hidden)};
 id('full').hidden=!document.fullscreenEnabled;
 id('full').onclick=async()=>{try{if(root.fullscreenElement)await document.exitFullscreen();else await shell.requestFullscreen()}catch{ id('hint').textContent='Fullscreen unavailable in this browser' }};
 function download(blob,ext){
   if(!blob)return;
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='contour-'+o.mode+'-'+m.rows.at(-1).date+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 id('png').onclick=()=>canvas.toBlob(blob=>download(blob,'png'));
 id('csv').onclick=()=>download(new Blob(['date,contributions\n'+m.visible.map(d=>d.date+','+d.n).join('\n')],{type:'text/csv'}),'csv');
 update(false);
 return {get:()=>E.clean(o),set:value=>{o=E.clean(value);camera={};time=0;pause();update(false)},destroy(){dead=true;pause();visibility.disconnect();resize.disconnect();document.removeEventListener('visibilitychange',schedule);reduce.removeEventListener('change',pause);root.replaceChildren()}}
};
