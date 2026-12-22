'use strict';
const localImages=new URLSearchParams(location.search).has('local');
const asset=path=>window.embeddedAssets?.[path]||(localImages?path:window.publicMedia?.[path])||path;
// Keep labels and ship information usable when a provider's image is unavailable.
document.addEventListener('error',e=>{
  if(e.target instanceof HTMLImageElement){
    e.target.style.visibility='hidden';
    e.target.addEventListener('load',()=>{e.target.style.visibility=''}, {once:true});
  }
},true);
const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const {ships,makers,roles}=catalog;
const byID=new Map(ships.map(s=>[s.id,s]));
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const label=s=>s[0].toUpperCase()+s.slice(1);
const money=s=>s.usd?'$'+fmt(s.usd):'Unlisted';
const game=s=>s.shops.length?fmt(s.shops[0][0])+' aUEC':'Unlisted';
const sizes=['vehicle','snub','small','medium','large','capital'];
const statuses={'Flight ready':'ready','Concept':'concept','Unconfirmed':'unknown','NPC':'npc'};
const icons={
  menu:'M3 6h18M3 12h18M3 18h18',
  tree:'M3 3h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6zM9 6h6M6 9v9h9',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 1v6m0 10v6M1 12h6m10 0h6M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  star:'M12 2 15 8.5 22 9.6 17 14.7 18.2 22 12 18.5 5.8 22 7 14.7 2 9.6 9 8.5Z',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  type:'M12 2 22 20 12 16 2 20Z M12 9v7',
  sliders:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4h4v6H9zM13 14h4v6h-4z',
  down:'m6 9 6 6 6-6',reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0ZM12 6v4',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',fit:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  close:'M5 5l14 14M5 19 19 5',cube:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
  shield:'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6Z',
  medical:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 16l2-6 6-2-2 6z',
  bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',
  tool:'M21 5l-4 4-3-3 4-4q-9-1-8 8l-8 8 4 4 8-8q9 1 7-9Z',
  mining:'M3 5q10-5 16 4l2 6-8-7L4 21l-2-2 8-12Z',
  rings:'M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0M1 21 23 3',
  scan:'M3 5q-4 7 0 14M7 8q-3 4 0 8M21 5q4 7 0 14M17 8q3 4 0 8M10 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
  flag:'M5 22V3l14 4-14 5', arrow:'M3 12h17M14 6l6 6-6 6'
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(icons[name]||icons.type)+'"/></svg>';
}
const roleIcons=['target','cube','compass','mining','layers','tool','medical','type','bolt','rings','scan','cube','tree','flag'];
const roleIcon=r=>roleIcons[Object.keys(roles).indexOf(r)]||'layers';
for(const el of $$('[data-icon]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
for(const l of $$('.filters label'))l.insertAdjacentHTML('beforeend',icon('down'));
let saved=new Set();
try{saved=new Set(JSON.parse(localStorage.getItem('ship-tree.ships')||'[]'))}catch{}
let mode='maker',group='AEGS',current=[],savedChanged=false;
const last={maker:'AEGS',role:'Combat'};
const sizeFilter=$('#size'),typeFilter=$('#type'),statusFilter=$('#status');
const filters=[sizeFilter,typeFilter,statusFilter], board=$('#viewport'),tree=$('#tree'),tip=$('#tip');
const detail=$('#detail'),help=$('#help');
const marker=s=>'<i class="mark '+statuses[s]+'"></i>';
function groupShips(key) {
  if(key==='saved')return ships.filter(s=>saved.has(s.id));
  if(key==='all')return ships;
  return ships.filter(s=>mode==='maker'?s.maker===key:s.roles.includes(key));
}
function groupLabel(key){
  return key==='all'?'All ships':key==='saved'?'Saved ships':makers[key]||key;
}
function buildList(){
  const groups=mode==='maker'?Object.keys(makers).sort((a,b)=>makers[a].localeCompare(makers[b])):Object.keys(roles);
  $('#sideTitle').textContent=mode==='maker'?'Manufacturers':'Roles';
  $('#total').textContent=groups.length;
  $('#list').innerHTML=['all',...groups].map(k=>{
    const img=k==='all'?icon('layers'):mode==='maker'?'<img src="'+asset('brands/'+k+'.png')+'" alt="">':icon(roleIcon(k));
    return `<button data-key="${esc(k)}" aria-pressed="${group===k}">${img}<span>${esc(groupLabel(k))}</span><small>${groupShips(k).length}</small></button>`;
  }).join('');
  for(const m of ['maker','role','saved'])$('#'+m).setAttribute('aria-pressed',m===(group==='saved'?'saved':mode));
  $('#list [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
}
function options(el,first,values){
  el.replaceChildren(new Option(first,''),...values.map(x=>new Option(label(x),x)));
}
function choose(key,next=mode){
  mode=next;group=key;
  if(key!=='saved')last[mode]=key;
  if(matchMedia('(max-width: 900px)').matches)document.body.classList.remove('open');
  buildList();
  const source=groupShips(key);
  const present=sizes.filter(x=>source.some(s=>s.size===x));
  if(present.includes('vehicle')&&present.length>1)present.unshift('Ships only');
  options(sizeFilter,'All sizes',present);
  options(typeFilter,'All types',[...new Set(source.flatMap(s=>s.types))].sort());
  options(statusFilter,'All statuses',[...Object.keys(statuses).filter(x=>source.some(s=>s.status===x)),'In-game purchase','USD price']);
  draw();
}
$('#list').onclick=e=>{const b=e.target.closest('button');if(b)choose(b.dataset.key)};
for(const m of ['maker','role'])$('#'+m).onclick=()=>choose(last[m],m);
$('#saved').onclick=()=>choose(group==='saved'?last[mode]:'saved');
$('#menu').onclick=()=>document.body.classList.toggle(matchMedia('(max-width: 900px)').matches?'open':'collapsed');
$('#version').textContent='ALPHA '+catalog.version;
filters.forEach(el=>el.onchange=draw);
$('#reset').onclick=$('#clear').onclick=()=>choose(group);
function draw(){
  const status=statusFilter.value;
  const size=sizeFilter.value;
  current=groupShips(group).filter(s=>(size==='Ships only'?s.size!=='vehicle':!size||s.size===size)&&(!typeFilter.value||s.types.includes(typeFilter.value))
    &&(!status||(status==='In-game purchase'?s.shops.length:status==='USD price'?s.usd:s.status===status)));
  $('#clear').hidden=!filters.some(el=>el.value);
  filters.forEach(el=>el.parentElement.classList.toggle('changed',!!el.value));
  $('h1').textContent=groupLabel(group);
  $('#count').textContent=current.length+(current.length===1?' MODEL':' MODELS');
  $('#legend').innerHTML=Object.keys(statuses).filter(st=>current.some(s=>s.status===st)).map(st=>'<span>'+marker(st)+st+'</span>').join('');
  $('#empty').hidden=!!current.length;
  const none=group==='saved'&&saved.size===0;
  $('#empty h2').textContent=none?'No saved ships':'No matching ships';
  $('#empty p').textContent=none?'Select a ship and click the star to save it here.':'Try a different size, type or status.';
  $('#reset').hidden=none;
  layout(current);
  fit(true);
}
function thumb(s,large=false){
  const art=(large||s.status==='Concept')&&s.art;
  return `<img class="${art?'art':'hull'}" draggable="false" alt="" src="${asset('ships/'+(art||s.image))}">`;
}
function tile(s,x,y,w,h){
  const name=s.name.replace('Constellation Mk IV ','C. Mk IV ').replace('Constellation Mk V ','C. Mk V ')
    .replace('F7C-M Super Hornet Heartseeker Mk I','F7C-M Heartseeker I').replace('Hornet Tracker','Tracker')
    .replace('Hornet Ghost','Ghost').replace('Starkitten Edition','Starkitten')
    .replace('Executive Edition','Executive').replace('Pirate Edition','Pirate');
  return `<button class="node ${statuses[s.status]} ${saved.has(s.id)?'favorite':''}" data-id="${s.id}" aria-label="${esc(s.name)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">
    ${marker(s.status)}${icon('star')}${thumb(s)}<span class="${name.length>17?'long':''}">${esc(name)}</span></button>`;
}
const roleColors=['#ffb3a5','#76caff','#6de1b6','#eed36f','#ebac7c','#b2ceff','#ff8e96',
  '#82d5ea','#e2abfe','#fac98a','#b9b5fa','#ffd067','#b3e4e7','#9dedc7'];
function kind(s){
  if(group==='all'&&!typeFilter.value){
    if(mode==='maker')return makers[s.maker];
    const primary=s.types[0];
    return s.roles.find(r=>roles[r].includes(primary))||s.roles[0];
  }
  const t=typeFilter.value || s.types.find(t=>roles[group]?.includes(t)) || s.types[0];
  if(!typeFilter.value&&s.size==='medium'&&/^(Heavy|Medium|Light) Fighter$/.test(t))return 'Fighter';
  return t==='Stealth bomber'?'Bomber':t;
}
// Each column shares a size junction. A type is kept intact even when its ships wrap.
let width=1,height=1;
function layout(data){
  hideTip();
  const cols=[];let miniature='';
  for(const size of sizes){
    const batch=data.filter(s=>s.size===size);
    if(!batch.length)continue;
    const buckets=new Map();
    batch.forEach(s=>{const k=kind(s);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(s)});
    const max=batch.length>70?9:batch.length>26?6:batch.length>15?4:batch.length>9?3:2;
    const wide=Math.min(max,Math.max(...[...buckets.values()].map(b=>b.length)));
    const w=batch.length<=4?132:112,h=batch.length<=4?108:88;
    const minSpan=group==='all'&&mode==='maker'?225:170;
    const col={size,w,h,count:batch.length,span:Math.max(minSpan,(w+6)*wide)+75,groups:[],depth:[0,0]};
    for(const [title,models] of buckets){
      const rows=Math.ceil(models.length/max);
      col.groups.push({title,models,rows,n:Math.ceil(models.length/rows),extent:rows*(h+6)+31});
    }
    col.groups.sort((a,b)=>b.extent-a.extent||b.models.length-a.models.length||a.title.localeCompare(b.title));
    for(const g of col.groups){
      g.down=col.depth[0]>col.depth[1]?1:0;
      g.offset=col.depth[g.down];col.depth[g.down]+=g.extent;
    }
    cols.push(col);
  }
  let top=Math.max(0,...cols.map(c=>c.depth[0])),bottom=Math.max(0,...cols.map(c=>c.depth[1]));
  const axis=top+39;
  width=cols.reduce((a,c)=>a+c.span,0)+20;height=top+bottom+78;
  let lines='',nodes='',x=30;
  function line(d,cls=''){lines+='<path class="'+cls+'" d="'+d+'"/>'}
  function dot(x,y,r=3){lines+=`<rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" transform="rotate(45 ${x} ${y})"/>`}
  let lastX=0;
  for(const c of cols){
    const {w,h}=c;
    line(`M${lastX} ${axis}H${x}`,'spine');
    nodes+=`<div class="junction" style="left:${x-16}px;top:${axis-16}px"><b>${icon('layers')}</b><strong>${c.size}</strong><small>${c.count}</small></div>`;
    lastX=x+155;
    for(const side of [0,1]){
      const direction=side?1:-1;
      const gs=c.groups.filter(g=>g.down===side);
      if(!gs.length)continue;
      const depth=side?bottom:top;
      const gap=Math.min(74,(depth-c.depth[side])/(gs.length+1));
      let end=axis;
      gs.forEach((g,index)=>{
        const offset=39+g.offset+gap*(index+1);
        const y=axis+direction*offset-(side?0:g.extent-11);
        const anchor=y+9;
        const joint=anchor-direction*23;
        line(`M${x} ${joint}l23 ${direction*23}h14`,'twig');
        dot(x,joint);dot(x+37,anchor,3);
        end=joint;
        const length=g.n*(w+6)-6;
        const tint=roleColors[Object.keys(roles).indexOf(g.title)]||'#aeccde';
        nodes+=`<div class="branch" style="color:${tint};left:${x+47}px;top:${y-1}px;width:${Math.max(length,164)}px">${esc(g.title)}</div>`;
        g.models.forEach((s,j)=>{
          const left=x+45+(j%g.n)*(w+6),start=y+22+Math.floor(j/g.n)*(h+6);
          nodes+=tile(s,left,start,w,h);
          miniature+=`<rect x="${left}" y="${start}" width="${w-7}" height="${h-7}"/>`;
        });
      });
      line(`M${x} ${axis}V${end}`,'trunk');
    }
    x+=c.span;
  }
  if(cols.length){line(`M${lastX} ${axis}H${width-20}`,'spine');dot(width-20,axis,4)}
  tree.style.width=width+'px';tree.style.height=height+'px';
  tree.innerHTML=`<svg class="lines" width="${width}" height="${height}">${lines}</svg>`+nodes;
  $('#diagram').setAttribute('viewBox',`0 0 ${width} ${height}`);
  $('#diagram').innerHTML=miniature+'<rect id="frame"/>';
}

// Viewport coordinates stay in CSS pixels. Zoom is anchored at the pointer.
let scale=1,tx=0,ty=0,minimum=.15;
function transform(){
  const constrain=(v,limit,length)=>Math.min(limit-48,Math.max(48-length*scale,v));
  tx=constrain(tx,board.clientWidth,width);ty=constrain(ty,board.clientHeight,height);
  tree.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
  $('#scale').textContent=Math.round(scale*100)+'%';
  $('main').style.backgroundPosition=tx+'px '+ty+'px';
  const overflow=width*scale>board.clientWidth+1||height*scale>board.clientHeight+1;
  $('#map').hidden=!overflow;
  $('.guide').hidden=overflow;
  if(overflow){
    const frame=$('#frame');
    for(const [key,val] of Object.entries({x:-tx/scale,y:-ty/scale,width:board.clientWidth/scale,height:board.clientHeight/scale})){
      frame.setAttribute(key,val);
    }
  }
}
function fit(initial=false){
  const w=board.clientWidth,h=board.clientHeight;
  const full=Math.max(.025,Math.min((w-28)/width,(h-12)/height,1.24));
  minimum=Math.min(.25,full);
  scale=initial?Math.max(full,w<680?.75:full<.46?.7:full):full;
  tx=group==='all'&&width*scale>w?(w-width*scale)/2:Math.max(10,(w-width*scale)/2);
  ty=(h-height*scale)/2;
  transform();
}
function zoom(z,x=board.clientWidth/2,y=board.clientHeight/2){
  hideTip();
  const next=Math.min(2.6,Math.max(minimum,z));
  tx=x-(x-tx)*next/scale;ty=y-(y-ty)*next/scale;
  scale=next;transform();
}
$('#map').onclick=e=>{
  const m=$('#diagram'),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.getScreenCTM().inverse());
  tx=board.clientWidth/2-scale*Math.max(0,Math.min(width,p.x));
  ty=board.clientHeight/2-scale*Math.max(0,Math.min(height,p.y));
  transform();
};
$('#fit').onclick=()=>fit();
$('#less').onclick=()=>zoom(scale/1.22);
$('#more').onclick=()=>zoom(scale*1.22);
$('#scale').onclick=()=>zoom(1);
new ResizeObserver(()=>fit(true)).observe(board);
board.onwheel=e=>{
  e.preventDefault();
  const rect=board.getBoundingClientRect();
  zoom(scale*Math.exp(Math.max(-.4,Math.min(.4,-e.deltaY*.0019))),e.clientX-rect.left,e.clientY-rect.top);
};
const pointers=new Map();
let moved=false,drag=null;
function pinch(){
  const [a,b]=pointers.values();
  return {d:Math.hypot(b.x-a.x,b.y-a.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2};
}
board.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('#empty'))return;
  hideTip();
  if(!pointers.size){moved=false;drag={x:e.clientX-tx,y:e.clientY-ty}}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>1)moved=true;
};
board.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const two=pointers.size===2,old=two&&pinch();
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(two){
    const after=pinch(),r=board.getBoundingClientRect();
    tx+=after.x-old.x;ty+=after.y-old.y;
    zoom(scale*after.d/old.d,after.x-r.left,after.y-r.top);return;
  }
  if(!moved&&Math.hypot(e.clientX-drag.x-tx,e.clientY-drag.y-ty)<4)return;
  moved=true;board.setPointerCapture(e.pointerId);board.classList.add('moving');
  tx=e.clientX-drag.x;ty=e.clientY-drag.y;transform();
};
function finish(e){
  pointers.delete(e.pointerId);
  board.classList.remove('moving');
  if(pointers.size===1){
    const a=pointers.values().next().value;drag={x:a.x-tx,y:a.y-ty};
  }
}
window.addEventListener('pointerup',finish);
window.addEventListener('pointercancel',finish);
tree.onclick=e=>{
  const node=e.target.closest('.node');
  if(node&&(!moved||!e.detail))show(node.dataset.id);
};
function hideTip(){tip.hidden=true;clearTimeout(hideTip.timer)}
function hover(node){
  hideTip();
  if(!node||pointers.size)return;
  const s=byID.get(node.dataset.id);
  hideTip.timer=setTimeout(()=>{
    const r=node.getBoundingClientRect();
    tip.innerHTML=`<b>${esc(s.name)}</b><div>${esc(s.types[0])} · ${label(s.size)} · ${s.crew||'—'} crew</div>
       <div class="prices">${game(s)} <strong>${money(s)}</strong></div>`;
    tip.hidden=false;
    tip.style.top=Math.max(8,r.top>tip.offsetHeight+12?r.top-tip.offsetHeight-9:r.bottom+9)+'px';
    tip.style.left=Math.min(innerWidth-tip.offsetWidth-10,Math.max(10,r.left+r.width/2-tip.offsetWidth/2))+'px';
  },270);
}
tree.onpointerover=e=>{if(e.pointerType==='mouse')hover(e.target.closest('.node'))};
tree.onpointerout=hideTip;
tree.onfocusin=e=>{
  const n=e.target.closest('.node');
  if(!n||!n.matches(':focus-visible'))return;
  const a=n.getBoundingClientRect(),r=board.getBoundingClientRect();
  if(a.left<r.left||a.right>r.right||a.top<r.top||a.bottom>r.bottom){
    tx+=(r.left+r.right-a.left-a.right)/2;ty+=(r.top+r.bottom-a.top-a.bottom)/2;transform();
  }
  hover(n);
};
tree.onfocusout=hideTip;
function closeBtn(){return '<button class="close" aria-label="Close" title="Close (Esc)">'+icon('close')+'</button>'}
function overview(s){
  const stats=[['Crew',s.crew],['Cargo',s.cargo,' SCU'],['Length',s.length,' m'],['Beam',s.beam,' m'],
    ['Height',s.height,' m'],['SCM speed',s.scm,' m/s'],['Max speed',s.speed,' m/s']];
  return `<dl>${stats.map(([k,v,unit])=>`<div><dt>${k}</dt><dd>${v==null?'—':esc(v)+(unit||'')}</dd></div>`).join('')}</dl>
    <h3>Roles</h3><div class="tags">${s.roles.map(r=>`<button data-role="${esc(r)}">${esc(r)}${icon('arrow')}</button>`).join('')}</div>
    <h3>Manufacturer</h3><div class="tags"><button data-maker="${s.maker}">${esc(makers[s.maker])}${icon('arrow')}</button></div>`;
}
function components(s){
  return s.parts.length?`<p class="note">Stock equipment · LIVE ${catalog.build}. Includes nested mounts. Modular or custom fits can differ.</p>
    <div class="equipment">${s.parts.map(([type,name,size,n])=>`<div><span>${n}×</span><b>${esc(name)}<small>${esc(type)}</small></b><em>${size?'S'+size:'—'}</em></div>`).join('')}</div>`:
    '<p>No confirmed stock loadout for this model in the LIVE snapshot.</p>';
}
function pricing(s){
  const rows=p=>p.shops.map(([cost,shop,patch])=>`<div><span>${esc(shop)}<small>UEX · ${esc(patch)}</small></span><b>${fmt(cost)} aUEC</b></div>`).join('');
  return `<h3>In-game purchase</h3><section class="shops">${rows(s)||'<p>No purchase location listed in UEX.</p>'}</section>
    <h3>Standalone pledge</h3><section class="shops"><div><span>${s.source||'No reference price'}<small>USD</small></span><b>${money(s)}</b></div></section>
    <p class="note">Reference prices as of ${catalog.date}. Limited pledges may be unavailable. Taxes, packages and warbond discounts are excluded. A missing price does not mean a ship is free.</p>
    ${s.editions.length?'<h3>Other editions & configurations</h3>'+s.editions.map(e=>`<section class="shops edition">${e.art?'<img alt="Concept art" src="'+asset('ships/'+e.art)+'">':''}<div><span>${esc(e.name)}<small>UEX · USD</small></span><b>${money(e)}</b></div>${rows(e)||'<p>No in-game price listed.</p>'}</section>`).join(''):''}`;
}
function show(id,tab=0){
  hideTip();closeSearch();
  const s=byID.get(id);
  $$('.node.selected').forEach(n=>n.classList.remove('selected'));
  $('.node[data-id="'+id+'"]')?.classList.add('selected');
  const note=s.illustration?'Family render · '+s.illustration:s.art?'Concept art':'';
  detail.innerHTML=`
    <div class="dialogbar"><img src="${asset('brands/'+s.maker+'.png')}" alt="">${esc(makers[s.maker])}
    <button id="save" aria-label="Save ship" title="Save ship" aria-pressed="${saved.has(id)}">${icon('star')}</button>${closeBtn()}</div>
    <div class="hero">${thumb(s,true)}${note?'<small>'+esc(note)+'</small>':''}</div>
    <div class="identity">
      <div class="state">${marker(s.status)}${s.status} <span> / </span> ${label(s.size)}</div>
      <h2>${esc(s.name)}</h2><div>${esc(s.types.join(' · '))}</div>
      <div class="cost"><div><small>In-game${s.shops.length?' · from':''}</small><b>${game(s)}</b></div><div><small>Pledge · USD</small><b>${money(s)}</b></div></div>
    </div>
    <div class="tabs">${['Overview','Components','Prices'+(s.editions.length?' + editions':'')].map((t,i)=>`<button data-tab="${i}">${t}</button>`).join('')}</div>
    <article></article>`;
  function switchTo(index){
    $$('.tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
    $('article').innerHTML=[overview,components,pricing][index](s);
    $('article').scrollTop=0;
  }
  switchTo(tab);
  $('#save').onclick=()=>{
    if(saved.has(id))saved.delete(id);else saved.add(id);
    try{localStorage.setItem('ship-tree.ships',JSON.stringify([...saved]))}catch{}
    $('#save').setAttribute('aria-pressed',saved.has(id));
    $('.node[data-id="'+id+'"]')?.classList.toggle('favorite',saved.has(id));
    if(group==='saved')savedChanged=true;
  };
  if(s.art&&s.art!==s.image){
    const hero=$('.hero');
    const toggle=document.createElement('button');
    toggle.textContent='Angled view';
    toggle.onclick=()=>{
      const img=hero.querySelector('img'),art=img.classList.contains('art');
      img.className=art?'hull':'art';img.src=asset('ships/'+(art?s.image:s.art));
      hero.querySelector('small').textContent=art?'Concept render':'Concept art';
      toggle.textContent=art?'Concept art':'Angled view';
    };
    hero.append(toggle);
  }
  $('.tabs').onclick=e=>{const btn=e.target.closest('button');if(btn)switchTo(+btn.dataset.tab)};
  $('article').onclick=e=>{
    const btn=e.target.closest('button');if(!btn)return;
    detail.close();choose(btn.dataset.role||btn.dataset.maker,btn.dataset.role?'role':'maker');locate(s.id);
  };
  detail.showModal();detail.scrollTop=0;$('#detail .close').focus({preventScroll:true});
}
detail.onclose=()=>{if(savedChanged&&group==='saved')choose(group);savedChanged=false};
for(const d of [detail,help]){
  d.onclick=e=>{if(e.target===d||e.target.closest('.close'))d.close()};
}
$('#sources').onclick=$('#about').onclick=()=>{
  help.innerHTML=`<div><div class="dialogbar">Ship tree ${closeBtn()}</div><section>
    <h2>Exploring the fleet</h2>
    <p>All ships groups models by manufacturer or primary role. Choose a group to see individual types by size. Branches do not represent required upgrades. Multi-role ships can appear under several roles.</p>
    <p>Drag to pan, scroll or pinch to zoom, and press <kbd>F</kbd> to fit the tree. Press <kbd>/</kbd> to search all models and editions. Select any ship for specifications, stock equipment and prices. Stars save ships in this browser.</p>
    <h3>Catalogue · ${catalog.date}</h3>
    <p>${ships.length} models including ground vehicles, plus ${ships.reduce((n,s)=>n+s.editions.length,0)} linked editions under Prices. Status reflects the catalogue snapshot. Unconfirmed marks conflicting or incomplete availability data. NPC models are included for reference.</p>
    <p><a href="https://fleetyards.net/" target="_blank" rel="noreferrer">FleetYards</a> supplies ship renders, concept artwork, manufacturer marks, specifications, classifications and fallback pledge values. Role groups and some types are curated. Family renders are marked in the details.</p>
    <p><a href="https://uexcorp.space/api/documentation/" target="_blank" rel="noreferrer">UEX</a> provides market and pledge price references, additional variants and concept pictures. See Prices for reported patch and location. Values are offline snapshots.</p>
    <p>Stock loadouts from SC Data Explorer · LIVE ${catalog.build}. Missing specifications are shown as dashes. Concept specifications can change.</p>
    <p class="note">Independent fan project. Star Citizen, ship designs and associated trademarks belong to Cloud Imperium and their respective owners. Inspired by <a target="_blank" rel="noreferrer" href="https://www.eveonline.com/news/view/patch-notes-for-rubicon">EVE Online’s ship tree</a>.</p>
    </section></div>`;
  help.showModal();
};
const query=$('#query'),results=$('#results');
const normalize=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
let index=-1;
function closeSearch(){
  results.hidden=true;query.value='';index=-1;query.blur();
}
function locate(id){
  const n=$('.node[data-id="'+id+'"]');
  if(!n)return;
  n.classList.add('selected');
  if(scale<.74)scale=.92;
  const r=n.getBoundingClientRect(),b=board.getBoundingClientRect();
  if(r.left<b.left||r.right>b.right||r.top<b.top||r.bottom>b.bottom||scale===.92){
    tx=board.clientWidth/2-(n.offsetLeft+n.offsetWidth/2)*scale;
    ty=board.clientHeight/2-(n.offsetTop+n.offsetHeight/2)*scale;transform();
  }
}
function runSearch(){
  const term=normalize(query.value);
  index=-1;results.hidden=!term;if(!term)return;
  const hits=[];
  for(const s of ships){
    const name=normalize(s.name);
    const edition=s.editions.find(e=>normalize(e.name).includes(term));
    const match=[s.name,makers[s.maker]+' '+s.name,s.maker+' '+s.name,...s.types,...s.roles].some(v=>normalize(v).includes(term));
    if(match||edition)hits.push({s,edition:match?null:edition,rank:name===term?0:name.startsWith(term)?1:name.includes(term)?2:3});
  }
  hits.sort((a,b)=>a.rank-b.rank||a.s.name.localeCompare(b.s.name));
  results.innerHTML=hits.map(({s,edition})=>`<button data-ship="${s.id}" data-price="${edition?2:0}">${thumb(s)}
    <span>${esc(edition?.name||s.name)}<small>${esc(makers[s.maker])} · ${esc(s.types[0])}</small></span>${marker(s.status)}</button>`).join('')||'<p>No ships found</p>';
  results.scrollTop=0;
}
query.oninput=runSearch;
results.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const s=byID.get(b.dataset.ship);
  if(!current.includes(s))choose(s.maker,'maker');
  locate(s.id);show(s.id,+b.dataset.price);
};
query.onkeydown=e=>{
  const buttons=$$('#results button');if(!buttons.length)return;
  if(e.key==='Enter'){e.preventDefault();buttons[Math.max(0,index)].click()}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();index=(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
    buttons.forEach((b,i)=>b.classList.toggle('highlight',i===index));buttons[index].scrollIntoView({block:'nearest'});
  }
};
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.search'))closeSearch();
  if(!e.target.closest('aside,#menu'))document.body.classList.remove('open');
});
document.addEventListener('keydown',e=>{
  if(detail.open||help.open||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='Escape'){closeSearch();document.body.classList.remove('open')}
  if(e.target===query)return;
  if(e.key==='/'){e.preventDefault();query.focus()}
  if(e.key.toLowerCase()==='f')fit();
  if(e.key==='+'||e.key==='=')zoom(scale*1.22);
  if(e.key==='-')zoom(scale/1.22);
});
choose(group);
