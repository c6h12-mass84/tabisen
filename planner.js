(() => {
 const modal=el('planner'),svg=el('railmap');
 let data,origin=null,target=null,legs=[],view,drag,frame;
 let currentRegion,regionData;let home={x:0,y:0,w:2000,h:2300};
 const majors=new Set('札幌 函館 青森 仙台 新潟 東京 長野 名古屋 大阪 京都 広島 松山 博多 鹿児島中央 那覇空港'.split(' '));
 const station=id=>data.stations[id];
 const area=svg.parentElement,tip=document.createElement('div');
 tip.className='stationTip';tip.hidden=true;area.append(tip);
 function showTip(e){
  const hit=e.target.closest('[data-station]');
  if(!hit||drag||e.pointerType==='touch'){tip.hidden=true;return}
  const [name,,,lines]=station(Number(hit.dataset.station));
  tip.innerHTML='<b>'+esc(name)+'</b><small>'+lines.map(k=>esc(data.lines[k][0])).join('・')+'</small>';
  tip.hidden=false;const box=area.getBoundingClientRect();
  tip.style.left=Math.max(6,Math.min(e.clientX-box.left+16,box.width-tip.offsetWidth-6))+'px';
  tip.style.top=Math.max(6,Math.min(e.clientY-box.top+12,box.height-tip.offsetHeight-6))+'px'
 }
 svg.addEventListener('pointermove',showTip);svg.addEventListener('pointerleave',()=>tip.hidden=true);
 svg.addEventListener('pointerdown',()=>tip.hidden=true);
 const card=document.createElement('div');card.className='stationTip selectedCard';card.hidden=true;area.append(card);
 function positionCard(){
  const id=target??origin;
  if(id==null||!data.membership[id].includes(currentRegion)){card.hidden=true;return}
  const [name,x,y,lines]=station(id),p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM()),box=area.getBoundingClientRect();
  if(p.x<box.left||p.x>box.right||p.y<box.top||p.y>box.bottom){card.hidden=true;return}
  const last=legs.at(-1),route=target!==null?station(origin)[3].filter(l=>lines.includes(l)).map(l=>data.lines[l][0]).join('・'):last?.b===id?last.line:'';
  card.innerHTML='<b>'+esc(name)+'</b><small>'+(target!==null||last?.b===id?'到着駅':'出発駅')+'　'+esc(route||lines.map(l=>data.lines[l][0]).join('・'))+'</small>';card.hidden=false;
  const left=p.x-box.left,top=p.y-box.top;
  card.style.left=Math.max(5,Math.min(box.width-card.offsetWidth-5,left+22+card.offsetWidth<box.width?left+22:left-card.offsetWidth-16))+'px';
  card.style.top=Math.max(5,Math.min(box.height-card.offsetHeight-5,top-card.offsetHeight-12))+'px'
 }
 function resetView(){view={...home};paint()}
 function paint(){
  tip.hidden=true;
  svg.setAttribute('viewBox',[view.x,view.y,view.w,view.h].join(' '));
  cancelAnimationFrame(frame);frame=requestAnimationFrame(markers);
 }
 function markers(){
  const rect=svg.getBoundingClientRect(),unit=1/Math.min(rect.width/view.w,rect.height/view.h);
  if(!Number.isFinite(unit)||!regionData)return;refreshDetail(unit,rect);
  const selected=new Set(legs.flatMap(l=>[l.a,l.b]).concat([origin,target]));
  const boxes=[];let html='',topMarker='';
  // Respect the letterboxed portion of the SVG as well as the requested viewBox.
  const cx=view.x+view.w/2,cy=view.y+view.h/2;
  const visible=regionData.ids.map(id=>{const [name,x,y]=station(id);return {name,x,y,id}}).filter(p=>Math.abs(p.x-cx)<=rect.width*unit/2+10*unit&&Math.abs(p.y-cy)<=rect.height*unit/2+10*unit&&(selected.has(p.id)||majors.has(p.name)||unit<=1.3));visible.sort((a,b)=>Number(b.id===(target??origin))-Number(a.id===(target??origin))||Number(selected.has(b.id))-Number(selected.has(a.id))||Number(majors.has(b.name))-Number(majors.has(a.name)));visible.forEach(({name,x,y,id})=>{
   if(Math.abs(x-cx)>rect.width*unit/2+10*unit||Math.abs(y-cy)>rect.height*unit/2+10*unit)return;
   const active=selected.has(id),major=majors.has(name);
   if(!active&&!major&&unit>1.3)return;
   let label=false,tx=x+6*unit,ty=y-4*unit;
   if(active||major||unit<.28){
    const width=(Array.from(name).length*13+6)*unit;
    for(const [dx,dy] of [[6,-4],[6,16],[-width/unit-6,-4],[-width/unit-6,16]]){
     const left=x+dx*unit,base=y+dy*unit,right=left+width,top=base-14*unit,bottom=base+3*unit;
     if(boxes.some(b=>left<b.right&&right>b.left&&top<b.bottom&&bottom>b.top))continue;
     boxes.push({left,right,top,bottom});tx=left;ty=base;label=true;break
    }
   }
   const marker=`<g class="${id===(target??origin)?'pinnedStation':''}" data-station="${id}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${(active?5:2.8)*unit}" fill="${active?'#ffbf55':'white'}"/>${label?`<text x="${tx}" y="${ty}" fill="white" stroke="#11191e" stroke-width="${2.8*unit}" paint-order="stroke" font-size="${12*unit}">${esc(name)}</text>`:''}<circle cx="${x}" cy="${y}" r="${6*unit}" fill="transparent"/></g>`;
   if(id===(target??origin))topMarker=marker;else html+=marker;
  });el('dots').innerHTML=html+topMarker;positionCard();
 }
 function zoom(f,x=view.x+view.w/2,y=view.y+view.h/2){
  const w=Math.max(2,Math.min(home.w,view.w*f)),ratio=w/view.w;
  view={x:x-(x-view.x)*ratio,y:y-(y-view.y)*ratio,w,h:view.h*ratio};paint()
 }
 function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())}
 svg.onwheel=e=>{e.preventDefault();const p=point(e);zoom(e.deltaY<0?.73:1.37,p.x,p.y)};
 svg.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,view:{...view},id:e.target.closest('[data-station]')?.dataset.station,moved:false};svg.setPointerCapture(e.pointerId)};
 svg.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){const scale=svg.getScreenCTM().a;view.x=drag.view.x-dx/scale;view.y=drag.view.y-dy/scale;paint()}};
 svg.onpointerup=()=>{if(drag&&!drag.moved&&drag.id!==undefined&&target===null)pick(Number(drag.id),false);drag=null};
 svg.onpointercancel=()=>drag=null;
 el('zoomIn').onclick=()=>zoom(.5);el('zoomOut').onclick=()=>zoom(2);el('homeMap').onclick=resetView;
 function search(){
  const q=el('lookup').value.trim();
  const results=q?data.stations.map((s,i)=>({s,i})).filter(({s})=>s[0].includes(q)).sort((a,b)=>Number(b.s[0]===q)-Number(a.s[0]===q)).slice(0,20):[];
  el('matches').innerHTML=results.map(({s,i})=>`<button data-id="${i}">${esc(s[0])}<small>${s[3].map(k=>esc(data.lines[k].join(' · '))).join('／')}</small></button>`).join('')||(q?'該当する駅がありません':'');
 }
 el('lookup').oninput=search;el('matches').onclick=e=>{const b=e.target.closest('[data-id]');if(b)pick(Number(b.dataset.id),true)};
 async function pick(id,focus){
  if(!data||target!==null||id===origin)return;
  if(!data.membership[id].includes(currentRegion)&&!await switchRegion(data.membership[id][0]))return;
  if(origin===null)origin=id;else target=id;if(target!==null)toggleSide(true);
  if(focus){const [,x,y]=station(id);view={x:x-10,y:y-11.5,w:20,h:23};paint()}
  el('lookup').value='';update();
 }
 function applyFocus(){const common=target===null?[]:station(origin)[3].filter(k=>station(target)[3].includes(k));
  const focus=new Set(target!==null?common:origin!==null?station(origin)[3]:[]);
  for(const path of el('geography').querySelectorAll('[data-route]')){
   const on=focus.has(Number(path.dataset.route));
   path.classList.toggle('inFocus',on);path.classList.toggle('subdued',focus.size>0&&!on)
  }
 }
 function update(){
  el('step').textContent=origin===null?'出発駅を選択':target===null?'次の到着駅を選択':'利用する路線を選択';
  el('chosen').textContent=origin===null?'地図を拡大するか、駅名で検索してください。':station(origin)[0]+(target===null?' 発':' → '+station(target)[0]);
  el('stationSearch').hidden=target!==null;search();
  const common=target===null?[]:station(origin)[3].filter(k=>station(target)[3].includes(k));
  applyFocus();
  el('choices').innerHTML=target===null?'':common.map(k=>`<button data-line="${k}">${esc(data.lines[k][0])}<small>${esc(data.lines[k][1])}</small></button>`).join('')+`<details ${common.length?'':'open'}><summary>その他（手入力）</summary><label>路線名<input id="customLine"></label><button id="useCustom">この路線で追加</button></details>`;
  el('journey').innerHTML=legs.map(l=>`<li>${esc(station(l.a)[0])} → ${esc(station(l.b)[0])}<small>${esc(l.line)}</small></li>`).join('');
  el('finish').disabled=!legs.length||target!==null;el('undo').disabled=origin===null;paint();
 }
 el('choices').onclick=e=>{const b=e.target.closest('button');if(!b)return;let line,operator='';
  if(b.id==='useCustom'){const input=el('customLine');line=input.value.trim();if(!line){input.focus();return}}
  else [line,operator]=data.lines[Number(b.dataset.line)];
  legs.push({a:origin,b:target,line,operator});origin=target;target=null;update()
 };
 el('undo').onclick=()=>{if(target!==null)target=null;else if(legs.length){const l=legs.pop();origin=l.a;target=l.b}else origin=null;update()};
 el('finish').onclick=()=>{if(!legs.length||target!==null)return;const first=trip.legs.length;
  trip.legs.push(...legs.map(l=>({type:'鉄道',from:station(l.a)[0],to:station(l.b)[0],line:l.line,operator:l.operator,dep:'',arr:'',note:''})));
  legs=[];origin=target=null;save();modal.close();openEditor(first);selectEditor(first);el('list').querySelector('.selected')?.scrollIntoView({block:'nearest'});
 };
 async function fetchMap(url){const response=await fetch(url);if(!response.ok)throw Error();return response.json()}
 let epoch=0,tileKey='',loadedKey='',detailTimer;
 const tileCache=new Map();
 function trackMarkup(paths){
   return Object.entries(paths).map(([i,path])=>{
    const [name,operator]=data.rawLines[i],company=data.jr[operator],color=data.colors[operator+'|'+name]||company||'#9ca5a9';
    const dash=company?`<use href="#track-${i}" class="jrDash" data-route="${data.canonical[i]}" pointer-events="none"/>`:'';
    return `<g><defs><path id="track-${i}" vector-effect="non-scaling-stroke" d="${path}"/></defs><use href="#track-${i}" fill="none" stroke="${color}" class="networkLine${company?' jr':''}" data-route="${data.canonical[i]}" stroke-width="${company?3.4:1.25}"/>${dash}</g>`
   }).join('');
 }
 function refreshDetail(unit,rect){
  const id=currentRegion,cx=view.x+view.w/2,cy=view.y+view.h/2;
  const dx=unit*rect.width*.55,dy=unit*rect.height*.55;
  const keys=unit>.22?[]:regionData.tiles.filter(([,b])=>b[0]<=cx+dx&&b[2]>=cx-dx&&b[1]<=cy+dy&&b[3]>=cy-dy).map(t=>t[0]);
  const key=id+':'+keys.join(';');if(key===tileKey)return;tileKey=key;clearTimeout(detailTimer);
  if(!keys.length){if(loadedKey){el('mapTracks').innerHTML=trackMarkup(regionData.paths);applyFocus()}loadedKey='';return}
  detailTimer=setTimeout(async()=>{
   try{
    const pieces=await Promise.all(keys.map(k=>{
     const url='./regions/tiles/'+id+'/'+k+'.json';
     if(!tileCache.has(url)){if(tileCache.size>=60)tileCache.delete(tileCache.keys().next().value);tileCache.set(url,fetchMap(url).catch(e=>{tileCache.delete(url);throw e}))}
     return tileCache.get(url)
    }));
    if(tileKey!==key||currentRegion!==id)return;
    const paths={};for(const piece of pieces)for(const [line,path] of Object.entries(piece))paths[line]=(paths[line]||'')+path;
    el('mapTracks').innerHTML=trackMarkup(paths);loadedKey=key;applyFocus()
   }catch{if(tileKey===key){tileKey='';el('mapTracks').innerHTML=trackMarkup(regionData.paths);loadedKey='';applyFocus()}}
  },75)
 }
 async function switchRegion(id){
  const revision=++epoch,select=el('region');
  try{
   const region=await fetchMap('./regions/tiles/'+id+'/overview.json');if(revision!==epoch)return false;
   el('geography').innerHTML=`<path fill="#fafbf8" stroke="#afbeb8" stroke-width=".65" vector-effect="non-scaling-stroke" d="${data.land}"/><path class="prefBoundary" fill="none" stroke="#67777c" stroke-width=".8" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" d="${data.borders}"/>`+'<g id="mapTracks">'+trackMarkup(region.paths)+'</g>';tileKey='';loadedKey='';
   currentRegion=id;regionData=region;select.value=String(id);
   const [x,y,right,bottom]=region.bounds;home={x:x-6,y:y-6,w:right-x+12,h:bottom-y+12};resetView();update();return true
  }catch{if(revision===epoch){select.value=String(currentRegion??1);alert('エリアを読み込めませんでした。もう一度お試しください。')}return false}
 }
 el('region').onchange=e=>switchRegion(Number(e.target.value));
 function toggleSide(show){
  el('mapSide').hidden=!show;
  el('toggleSide').textContent=show?'入力欄を隠す':'入力欄を表示';
  el('toggleSide').setAttribute('aria-expanded',String(show))
 }
 el('toggleSide').onclick=()=>toggleSide(el('mapSide').hidden);
 el('closeMap').onclick=()=>modal.close();
 el('mapStart').onclick=async()=>{
  if(!canSwitch())return;
  const b=el('mapStart');b.disabled=true;b.textContent='地図を読み込み中…';
  try{
   if(!data){
    const index=await fetchMap('./regions/index.json');
    index.rawLines=index.lines;
    index.lines=index.rawLines.map(([n,o])=>[passengerName(n,o),o]);
    const keys=new Map();
    index.canonical=index.lines.map(([n,o],i)=>{const key=o+'|'+n;if(!keys.has(key))keys.set(key,i);return keys.get(key)});
    for(const s of index.stations)s[3]=[...new Set(s[3].map(i=>index.canonical[i]))];
    data=index;
   }
   if(!regionData&&!await switchRegion(Number(el('region').value)))return;
   modal.showModal();toggleSide(true);if(!view)resetView();update()
  }catch{alert('地図データを読み込めませんでした。通信状態を確認してもう一度お試しください。')}
  finally{b.disabled=false;b.textContent='地図で経路を作成'}
 };
 window.addEventListener('resize',()=>{if(modal.open)paint()});
})();










