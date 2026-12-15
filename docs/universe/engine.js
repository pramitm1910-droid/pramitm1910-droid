'use strict';
globalThis.ContourEngine=(()=>{
 const names=['Aurora Heatmap','Isometric Skyline','Cyber City','Contribution Galaxy','Activity Terrain','Orbital Calendar','Arcade','Matrix','Holographic','Developer Timeline'];
 const themes={

 "Celestial Breathing": [
  "#090c2a",
  "#6ceaff",
  "#ffa0cb"
 ],
 "Water Breathing": [
  "#031430",
  "#57ffff",
  "#87b8ff"
 ],
 "Flame Breathing": [
  "#230b24",
  "#ffbd49",
  "#ff6251"
 ],
 "Moon Breathing": [
  "#140d35",
  "#d2caff",
  "#b98dff"
 ],
 "Thunder Breathing": [
  "#0c1025",
  "#ffed7b",
  "#ffb134"
 ],
 "Flower Breathing": [
  "#30143b",
  "#ffaddb",
  "#ffd1aa"
 ]
,
 'Aurora Obsidian':['#090f1d','#9488ff','#43efcf'],
 'Tokyo Night':['#16182a','#728df9','#f695de'],
 'Catppuccin Mocha':['#1e1e2e','#cba6f7','#f9e2af'],
 'Cyberpunk':['#100724','#fc25ad','#20fafa'],
 'Crimson OLED':['#000000','#e81c47','#ffa58e'],
 'Matrix':['#020e09','#068549','#77ff99'],
 'Sakura':['#fff1f5','#e57594','#8c296e'],
 'Glacier':['#edf6fc','#5e92df','#006674'],
 'Solar Flare':['#210c12','#f45337','#ffdd64'],
 'Custom':['#10152e','#8174ff','#ffc891']};
 const descriptions=[
   'One column per week. Brighter squares mark busier days.',
   'Each block represents one day. Height is proportional to the count.',
   'One address per day. Double-click a rooftop to center and zoom.',
   'Stars represent days. Lines connect active days in sequence.',
   'Interpolated surface. Dots mark observed activity.',
   'Dates advance clockwise from the top. Longer marks mean more activity.',
   'Follow a winding route through the days. Larger lights mark busier days.',
   'Digits are daily counts. Rows alternate direction.',
   'One translucent column per day. Taller columns mark busier days.',
   'Time runs left to right. Points mark days with contributions.'
 ];
 const tau=Math.PI*2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 function mix(a,b,t){
   let h='#'; for(let i=1;i<=5;i+=2)h+=Math.round(parseInt(a.slice(i,i+2),16)*(1-clamp(t))+parseInt(b.slice(i,i+2),16)*clamp(t)).toString(16).padStart(2,'0');return h
 }
 function colors(o){
   const [bg,a,b]=o.theme==='Custom'?o.custom:themes[o.theme];
   const l=[1,3,5].map(i=>parseInt(bg.slice(i,i+2),16)/255).map(v=>v<.04045?v/12.92:((v+.055)/1.055)**2.4);
   const ink=l[0]*.2126+l[1]*.7152+l[2]*.0722>.179?'#000000':'#ffffff';
   return {bg,a:mix(bg,a,o.light),b:mix(bg,b,o.light),ink,muted:mix(bg,ink,.72),line:mix(bg,ink,.14)}
 }
 function defaults(light=false){return {mode:2,theme:light?'Glacier':'Aurora Obsidian',custom:themes.Custom.slice(),font:'System',speed:1,light:1,glow:.65,opacity:.91,game:'Snake',range:'Year',filter:'All days'}}
 const fonts={System:'system-ui',Mono:'ui-monospace, monospace',Serif:'Georgia, serif'};
 const choices={font:Object.keys(fonts),theme:Object.keys(themes),game:['Snake','Maze chase'],range:['Year','91 days','30 days'],filter:['All days','Active only','5 or more']};
 const sliders={speed:[.25,3,.25],light:[.3,1,.05],glow:[0,1,.05],opacity:[.35,1,.05]};
 function clean(input,light){
   const o=defaults(light);if(!input)return o;
   for(const key in choices)if(choices[key].includes(input[key]))o[key]=input[key];
   for(const [k,[min,max]] of Object.entries(sliders))if(Number.isFinite(input[k]))o[k]=clamp(input[k],min,max);
   if(Number.isInteger(input.mode)&&names[input.mode])o.mode=input.mode;
   if(Array.isArray(input.custom)&&input.custom.length===3&&input.custom.every(c=>typeof c==='string'&&/^#[\da-f]{6}$/i.test(c)))o.custom=input.custom.slice();
   return o
 }
 function model(all,o){
   const min={'Active only':1,'5 or more':5}[o.filter]||0;
   const rows=all.slice(-(parseInt(o.range)||all.length)).map(([date,n],i)=>({date,n,i,match:n>=min}));
   const visible=rows.filter(d=>d.match),active=visible.filter(d=>d.n);
   const peak=Math.max(1,...active.map(d=>d.n));
   for(const d of rows)d.v=d.match?d.n/peak:0;
   return {rows,active,visible,peak,total:active.reduce((a,d)=>a+d.n,0)}
 }
 function draw(canvas,o,m,time=0,selected='',camera={},ratio=1){
   const ctx=canvas.getContext('2d'),w=canvas.width/ratio,h=canvas.height/ratio;
   const {bg,a,b,ink,line,muted}=colors(o),{rows,active,visible,peak,total}=m,n=rows.length,mode=o.mode;
   const cx=w/2,cy=h/2,r=Math.min(cx,cy),hits=[],phase=time*o.speed;
   ctx.setTransform(ratio,0,0,ratio,0,0);ctx.lineJoin='round';ctx.lineCap='butt';
   ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
   const glow=(x,y,size,c,alpha)=>{
     if(!o.glow)return;
     const g=ctx.createRadialGradient(x,y,0,x,y,size);g.addColorStop(0,c);g.addColorStop(1,c+'00');ctx.save();ctx.globalAlpha*=alpha*o.glow;ctx.fillStyle=g;ctx.fillRect(x-size,y-size,2*size,2*size);ctx.restore()
   };
   glow(.26*w,.57*h,.56*w,a,.21);glow(.82*w,.27*h,.48*w,b,.14);
   function path(ps,fill,stroke,width=1,close=true){
     ctx.beginPath();for(const p of ps)ctx.lineTo(...p);if(close)ctx.closePath();
     if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
   }
   function dot(x,y,s,c,stroke){ctx.beginPath();ctx.arc(x,y,s,0,tau);if(c){ctx.fillStyle=c;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
   function text(t,x,y,size=11,c=muted,align='center'){ctx.fillStyle=c;ctx.font='550 '+size+'px '+fonts[o.font];ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(t,x,y)}
   const tone=d=>d.v?mix(a,b,Math.sqrt(d.v)):line;
   function hit(d,x,y,s=5){if(d.match)hits.push({d,x,y,s})}
   ctx.save();ctx.globalAlpha=o.opacity;
   if([1,2,4,8].includes(mode)){
     if(globalThis.ContourSpace)ContourSpace({ctx,rows,phase,mode,camera,w,h,bg,a,b,ink,line,path,dot,glow,hit,tone,mix,clamp});
   }else if(mode===3){
     const rad=Math.min(h*.41,w*.42),wide=Math.min(2.2,w*.43/rad);
     for(let j=0;j<5;j++){
       const arm=Array.from({length:90},(_,k)=>{
         const t=k/90,u=t*6.5+j*tau/5+phase*.09;
         return [cx+rad*wide*t*Math.cos(u),cy+rad*t*(Math.sin(u)-.15*Math.cos(u))]
       });
       path(arm,null,a+'24',1,false)
     }
     for(let k=1;k<=4;k++){ctx.beginPath();ctx.ellipse(cx,cy,rad*wide*k/4,rad*k/4,-.1,0,tau);ctx.strokeStyle=line;ctx.lineWidth=.6;ctx.stroke()}
     glow(cx,cy,rad,a,.55);
     const pos=rows.map(d=>{
       const t=Math.sqrt((d.i+1)/n),u=t*6.5+(d.i%5)*tau/5+Math.sin(d.i*61)*.23+phase*.09;
       return [cx+rad*wide*t*Math.cos(u),cy+rad*t*(Math.sin(u)-.15*Math.cos(u))]
     });
     path(active.map(d=>pos[d.i]),null,mix(bg,a,.7),1,false);
     for(const d of rows){
       const [x,y]=pos[d.i],s=d.v?2.2+6*Math.sqrt(d.v):.7+(d.i%4)*.2;
       if(d.v){glow(x,y,s*5,tone(d),.7);path([[x-s*2,y],[x+s*2,y]],null,tone(d));path([[x,y-s*2],[x,y+s*2]],null,tone(d))}
       dot(x,y,s,d.v?tone(d):mix(bg,ink,d.match?.45:.09));hit(d,x,y,s+3)
     }
   }else if(mode===5){
     const R=r*.71;
     for(let i=1;i<4;i++)dot(cx,cy,R*i/3,null,line);
     for(const d of rows){
       const t=d.i*tau/n-tau/4,x=Math.cos(t),y=Math.sin(t),end=R*(1+.29*Math.sqrt(d.v));
       path([[cx+x*R*.71,cy+y*R*.71],[cx+x*end,cy+y*end]],null,d.match?tone(d):line,Math.max(1,R*3.6/n));
       if(d.v)glow(cx+x*end,cy+y*end,14,b,.55);
       if(n>300&&d.date.endsWith('-01')&&r>145)text(new Date(d.date).toLocaleString('en',{month:'short',timeZone:'UTC'}),cx+x*R*1.29,cy+y*R*1.29,10);
       hit(d,cx+x*R*.9,cy+y*R*.9)
     }
     dot(cx+R*Math.sin(phase*.52),cy-R*Math.cos(phase*.52),3,b);
     text(total,cx,cy-8,r*.22,ink);text('CONTRIBUTIONS',cx,cy+21,Math.min(11,r*.061))
   }else if(mode===9){
     const dx=w*.88/n,base=h*.77;let lastLabel=-60;
     for(const tick of new Set([0,Math.round(peak/3),Math.round(2*peak/3),peak])){
       const y=base-tick/peak*h*.54;path([[w*.06,y],[w*.94,y]],null,line);text(tick,w*.043,y,10)
     }
     for(const d of rows){
       const x=w*.06+dx*(d.i+.5),y=base-d.v*h*.54;
       if(d.v){ctx.fillStyle=tone(d);ctx.fillRect(x-dx*.37,y,dx*.74,base-y);dot(x,y,3,tone(d));glow(x,y,17,b,.6)}
       if((n<60?d.i%7===0:d.date.endsWith('-01'))&&x-lastLabel>40){text(d.date.slice(5),x,h*.87,10);lastLabel=x}
       hit(d,x,y,dx*.5)
     }
     const x=w*(.06+.88*((phase*.08)%1));path([[x,h*.17],[x,base]],null,a);
   }else{
     const arcade=mode===6,matrix=mode===7,maze=arcade&&o.game!=='Snake';
     const offset=mode===0?new Date(rows[0].date).getUTCDay():0;
     const split=mode===0&&w<650&&n>182;
     const cols=mode===0?Math.ceil((n+offset)/(split?14:7)):Math.ceil(Math.sqrt(n*w/h)),nr=mode===0?(split?17:7):Math.ceil((n+offset)/cols);
     const size=Math.min((w-42)/cols,(h-50)/nr),left=cx-cols*size/2,top=cy-nr*size/2;
     const positions=rows.map(d=>{
       const i=d.i+offset,j=mode===0?Math.floor(i/7):Math.floor(i/cols);
       const x=mode===0?j%cols:j%2?cols-1-i%cols:i%cols,y=mode===0?i%7+10*Math.floor(j/cols):j;
       return [left+(x+.5)*size,top+(y+.5)*size]
     });
     const step=Math.floor(n*.82+phase*16),head=(n-1)-Math.abs((step%(2*Math.max(n-1,1)))-(n-1));
     let last=-90;
     for(const d of rows){
       const [x,y]=positions[d.i],s=size*.81,c=tone(d);
       if(!d.match&&mode!==0){dot(x,y,1,line);continue}
       if(d.v)glow(x,y,size*1.45,c,.45);
       if(matrix){
         const trail=((y/size+Math.sin(x)*11-phase*4)%nr+nr)%nr;
         text(d.match?String(d.n):'·',x,y,Math.min(17,size*.65),d.v?c:mix(bg,b,.18+.67*Math.exp(-trail*.6)) )
       }else if(arcade){
         if(maze){
           const col=Math.round((x-left)/size-.5),row=Math.round((y-top)/size-.5),u=size*.49;
           if(row===0||(row%2?col!==cols-1:col!==0))path([[x-u,y-u],[x+u,y-u]],null,mix(bg,a,.61),1.6);
           if(row===nr-1)path([[x-u,y+u],[x+u,y+u]],null,a,1.6);
           if(col===0||col===cols-1){const side=col?u:-u;path([[x+side,y-u],[x+side,y+u]],null,a,1.6)}
         }
         dot(x,y,size*(d.v?.18+.16*d.v:.07),d.v?c:line)
       }else{
         if(split&&d.i+offset===7*cols)last=-90;
         if(d.date.endsWith('-01')&&x-last>35){text(new Date(d.date).toLocaleString('en',{month:'short',timeZone:'UTC'}),x,top-14+(split&&d.i+offset>=7*cols?10*size:0),10);last=x}
         ctx.beginPath();ctx.roundRect(x-s/2,y-s/2,s,s,s*.24);ctx.fillStyle=d.match?c:mix(bg,line,.35);ctx.fill();
         if(Math.floor(phase*15)%n===d.i){ctx.strokeStyle=b;ctx.lineWidth=1;ctx.stroke()}
       }
       hit(d,x,y,size*.5)
     }
     if(arcade){
       const [x,y]=positions[head],q=size*.45;
       const day=rows[head];
       text(day.date+'   /   '+(day.match?day.n+' contribution'+(day.n===1?'':'s'):'Filtered day'),cx,top-12,11,ink);
       if(day.v){glow(x,y,size*2.1,b,1);dot(x,y,q*1.5,null,b)}
       if(maze){
         const s=q*(.9+.1*Math.sin(phase*12));path([[x,y-s],[x+s,y],[x,y+s],[x-s,y]],b,ink);dot(x,y,s*.36,bg);
         for(const lag of [7,13]){const [u,v]=positions[(head+n-lag%n)%n];dot(u,v,q*.73,a);dot(u,v,q*.35,bg)}
       }else{
         const turn=step%(2*Math.max(1,n-1)),trail=[];
         for(let j=9;j>=0;j--)trail.push(positions[n-1-Math.abs(((turn-j+2*Math.max(1,n-1))%(2*Math.max(1,n-1)))-(n-1))]||positions[0]);
         ctx.lineCap='round';ctx.lineJoin='round';path(trail,null,b,size*.62,false);dot(x,y,q,b);dot(x,y-q*.2,q*.18,bg)
       }
     }
   }
   ctx.restore();
   const point=hits.find(p=>p.d.date===selected);
   if(point){
     const {x,y,d,s}=point;
     dot(x,y,Math.max(6,s+2),null,ink);dot(x,y,2,ink);
     if(w>680&&[1,2,4,8].includes(mode)&&x>0&&x<w&&y>0&&y<h){
       const dir=x>w*.56?-1:1,side=dir===1?'left':'right',ty=y>70?y-30:y+34;
       path([[x+dir*7,y],[x+dir*31,ty],[x+dir*51,ty]],null,muted,1,false);
       text(d.date,x+dir*57,ty-7,11,ink,side);
       text(d.n+' contribution'+(d.n===1?'':'s'),x+dir*57,ty+10,11,muted,side)
     }
   }
   if(!visible.length)text('No matching days',cx,cy,15,ink);
   return hits
 }
 return {names,descriptions,themes,defaults,clean,model,draw,colors,fonts,sliders,choices,clamp,mix}
})();
