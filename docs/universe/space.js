'use strict';
// Camera space has a positive vertical axis and looks toward negative Z.
globalThis.ContourSpace=function({ctx,rows,phase,mode,camera,w,h,bg,a,b,ink,line,path,dot,glow,hit,tone,mix,clamp}){
 const city=mode===2,terrain=mode===4,sky=mode===1,glass=mode===8;
 const yaw=(camera.yaw||0)+(sky?-.46:-.69)+phase*.082;
 const view=ContourMath.view(yaw,clamp((camera.pitch||0)+(sky?.57:city?.39:.62),.08,1.45));
 const fold=sky&&rows.length>180,weekRows=fold?14:7;
 const cols=sky?Math.ceil(rows.length/weekRows):Math.ceil(Math.sqrt(rows.length*1.8)),depth=Math.ceil(rows.length/cols);
 const height=sky?Math.min(cols*.24,11):Math.min(cols*.36,8);
 const sites=rows.map(d=>{
   const i=d.i,x=sky?Math.floor(i/weekRows):i%cols,z=sky?i%weekRows:Math.floor(i/cols);
   const v=d.v, y=sky?v*height:Math.sqrt(v)*height;
   return {d,x:x-(cols-1)/2,z:z-(depth-1)/2,y}
 });
 // The mesh interpolates only between measured activity samples.
 function mountain(x,z){
   let v=0;
   for(const p of peaks)v+=p.y*Math.exp(-((x-p.x)**2+(z-p.z)**2)*.74);
   return v
 }
 const peaks=sites.filter(p=>p.y);
 function raw(x,y,z){
   const [X,Y,Z]=view(x,y,z);
   const f=city?1/(1-Z/(cols*1.52)):1;
   return [X*f,-Y*f,Z]
 }
 let l=Infinity,t=Infinity,r=-Infinity,bt=-Infinity;
 for(const site of sites){
   site.zOrder=raw(site.x,0,site.z)[2];
   for(const level of [0,site.y+.14]){
     const [x,y]=raw(site.x,level,site.z);l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);bt=Math.max(bt,y)
   }
 }
 const scale=Math.min(w*.91/(r-l+1.5),h*.84/(bt-t+1.6))*(camera.zoom||1);
 const px=w*(.5+(camera.x||0))-(r+l)*scale/2,py=h*(.5+(camera.y||0))-(bt+t)*scale/2;
 const P=(x,y,z)=>{const [u,v]=raw(x,y,z);return [px+scale*u,py+scale*v]};
 if(city){
   for(let ring=0;ring<3;ring++){
     const orbit=Array.from({length:90},(_,i)=>{
       const t=2*Math.PI*i/90;
       return P((cols*.65+ring*1.4)*Math.cos(t),-.18,(depth*.86+ring*1.4)*Math.sin(t))
     });
     path(orbit,null,mix(bg,a,.23-ring*.045),1);
     const pos=orbit[Math.floor(phase*5+ring*23)%90];
     dot(...pos,1.7,ring?a:b);glow(...pos,8,b,.8)
   }
   for(let k=0;k<96;k++)dot((k*127.4)%w,(k*k*6.73)%h,k%3*.36+.24,mix(bg,b,.32));
   for(let j=0;j<2;j++){
     const u=(j?cols:depth)/2;
     for(let i=-u;i<=u;i++){
       const ends=j?[P(i,0,-depth/2),P(i,0,depth/2)]:[P(-cols/2,0,i),P(cols/2,0,i)];
       path(ends,null,mix(bg,a,.36),.85);
       const f=(phase*.28+i*1.74+100)%1;
       if(Math.floor(i)%3===0)dot(...ends[0].map((v,k)=>v+(ends[1][k]-v)*f),1.25,b)
     }
   }
 }
 const order=sites.slice().sort((p,q)=>p.zOrder-q.zOrder);
 if(terrain){
   // A fine wire mesh for sparse histories, with bounded work for dense ones.
   const res=peaks.length<65?3:1,mesh=[];
   for(let i=0;i<=(cols-1)*res;i++){
     mesh[i]=[];
     for(let j=0;j<=(depth-1)*res;j++){
       const x=i/res-(cols-1)/2,z=j/res-(depth-1)/2;
       const y=mountain(x,z);
       mesh[i][j]={p:P(x,y,z),y,z:raw(x,0,z)[2]};
     }
   }
   const faces=[];
   for(let i=1;i<mesh.length;i++)for(let j=1;j<mesh[i].length;j++){
     const cell=[mesh[i-1][j-1],mesh[i][j-1],mesh[i][j],mesh[i-1][j]];
     faces.push({ps:cell.map(pt=>pt.p),z:cell[0].z,v:cell[0].y/height})
   }
   for(const cell of faces.sort((p,q)=>p.z-q.z)){
     const c=mix(a,b,cell.v);
     path(cell.ps,mix(bg,c,.08+cell.v*.65),mix(bg,c,.41+cell.v),.64)
   }
   for(const {d,x,z} of sites){
     const pt=P(x,mountain(x,z),z);
     if(d.v){glow(...pt,12,b,.55);dot(...pt,2,b)}
     hit(d,...pt)
   }
   return
 }
 const size=city?.37:glass?.39:.43;
 for(const {d,x,y,z} of order){
   const level=(sky?.17:.09)+y,roof=P(x,level,z);
   if(roof[0]<-scale*2||roof[0]>w+scale*2||roof[1]>h+scale*2){hit(d,...roof);continue}
   const c=tone(d),v=d.v;
   if(v)glow(...roof,Math.min(100,scale*2.3),c,glass?.9:.52);
   const dims=[[-size,-size],[size,-size],[size,size],[-size,size]];
   const corners=dy=>dims.map(([dx,dz])=>P(x+dx,dy,z+dz)),top=corners(level),bottom=corners(0);
   const edge=mix(bg,c,glass?.93:.76);
   if(!d.match){path(bottom,null,line,.55);continue}
   for(let i=0;i<4;i++){
     const j=(i+1)%4,lo=bottom[i],hi=top[i],right=top[j];
     if((right[0]-hi[0])*(lo[1]-hi[1])-(right[1]-hi[1])*(lo[0]-hi[0])>0)continue;
     const dark=i%2?.26:.54;
     const fill=city?mix(bg,a,dark*.56):mix(bg,c,dark);
     const face=[hi,right,bottom[j],lo];
     path(face,glass?fill+'85':fill,glass?edge:null,.66);
     if(v&&scale>5){
       const bands=Math.min(32,Math.floor(y*(city?4:2)));
       for(let row=1;row<=bands;row++){
         const u=row/(bands+1);
         const points=[hi,right].map((p,k)=>p.map((v,axis)=>v+((k?bottom[j]:lo)[axis]-v)*u));
         if(city&&row%4===0)continue;
         if(city&&scale>14){
           const slots=Math.min(7,Math.floor(scale/5));
           const slot=f=>points[0].map((v,k)=>v+f*(points[1][k]-v));
           for(let k=0;k<slots;k++){
             const strength=.57+.41*Math.sin(row*13+d.i*117+k*4);
             path([slot((k+.13)/slots),slot((k+.77)/slots)],null,mix(fill,c,strength),Math.min(2.3,scale*.055),false)
           }
         }else path(points,null,mix(fill,c,city?.48+.42*Math.sin(row*13+d.i):.55),city?1:.52,false)
       }
       if(city||glass)path([lo,hi,right],null,c,.9,false)
     }
   }
   const tile=city?mix(bg,a,.29):mix(bg,ink,sky?.20:.105);
   path(top,v?(glass?c+'a0':city?mix(c,ink,.18):c):tile,v?edge:glass?mix(bg,a,.54):mix(bg,ink,.23),glass?1:.54);
   if(city&&v){
     const dormer=dims.map(([u,v])=>P(x+u*.46,level+.13,z+v*.46));
     path(dormer,bg,c,1);
     const end=P(x,level+.65,z);path([roof,end],null,c,1);dot(...end,1.8,b);glow(...end,8,b,1)
   }
   if(glass&&v)path([roof,P(x,level+1,z)],null,b+'80',1.2);
   hit(d,...roof,Math.min(14,scale*.44))
 }
};
