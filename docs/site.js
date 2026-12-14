'use strict';
const $ = selector => document.querySelector(selector);
const root=document.documentElement;
const system=matchMedia('(prefers-color-scheme: light)');
const theme=$('#mode');
let choice='system';
try{
  const saved=localStorage.getItem('contour-appearance');
  if(['light','dark','system'].includes(saved))choice=saved;
}catch{}
function appearance(){
  const light=choice==='system'?system.matches:choice==='light';
  root.dataset.theme=light?'light':'dark';
  theme.textContent={system:'◐',dark:'☾',light:'☀'}[choice];
  const next={system:'dark',dark:'light',light:'system'}[choice];
  theme.title='Using '+choice+' appearance. Switch to '+next;
  theme.setAttribute('aria-label',theme.title);
  document.querySelectorAll('picture source:not([data-dark])').forEach(source=>{
    const rule=source.hasAttribute('data-still')?'(prefers-reduced-motion: reduce)':'all';
    source.media=light?rule:'not all';
  });
}
theme.hidden=false;
theme.onclick=()=>{choice={system:'dark',dark:'light',light:'system'}[choice];try{localStorage.setItem('contour-appearance',choice)}catch{}appearance()};
system.addEventListener('change',appearance);
appearance();
const modal=$('dialog');
if(modal.showModal){
  for(const card of document.querySelectorAll('article')){
    const title=card.querySelector('h3');
    const button=document.createElement('button');
    button.textContent=title.textContent;
    button.setAttribute('aria-haspopup','dialog');
    title.replaceChildren(button);
    button.onclick=()=>{
      const detail=$('#detail');
      detail.replaceChildren(card.querySelector('template').content.cloneNode(true));
      detail.querySelector('h2').id='projectTitle';
      modal.showModal();
    };
  }
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  });
}
function draw(data){
  const fields={contributions:'Contributions',activeDays:'Active days',publicRepositories:'Public repos',stars:'Stars received'};
  const totals=data.weekly;
  if(totals.length!==13||totals.some(n=>!Number.isSafeInteger(n)||n<0)||totals.reduce((a,b)=>a+b,0)!==data.contributions)return;
  $('#period').textContent=data.start+' — '+data.end;
  for(const [k,name] of Object.entries(fields)){
    const item=document.createElement('div');
    for(const [tag,text] of [['dt',name],['dd',data[k]]]){
      const el=document.createElement(tag);el.textContent=text;item.append(el);
    }
    $('dl').append(item);
  }
  const day=n=>new Date(Date.parse(data.start)+86400000*n).toISOString().slice(0,10);
  totals.forEach((value,i)=>{
    const bar=document.createElement('button');
    const column=document.createElement('i');
    column.style.height=(126*value/Math.max(1,...totals))+'px';
    const text=day(7*i)+' – '+day(7*i+6)+' · '+value+' contribution'+(value===1?'':'s');
    bar.setAttribute('aria-label',text);
    bar.append(String(value),column);
    bar.onclick=()=>{
      for(const b of document.querySelectorAll('.chart button'))b.setAttribute('aria-pressed',b===bar);
      $('output').textContent=text;
    };
    $('.chart').append(bar);
  });
  $('.chart button:last-child').click();
  $('#plot').hidden=false;$('#fallback').hidden=true;
}
try { draw(JSON.parse($('#plot').dataset.series)); }
catch { /* The native activity link stays visible if the data is unavailable. */ }
