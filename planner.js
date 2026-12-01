(() => {
 const modal=el('planner'),svg=el('railmap'),palette=['#82afc8','#91c796','#e1ae67','#b199cf','#cc9290'];
 let data,origin=null,target=null,legs=[],view,drag,frame;
 const home={x:0,y:0,w:2000,h:2300};
 const majors=new Set('札幌 函館 青森 仙台 新潟 東京 長野 名古屋 大阪 京都 広島 松山 博多 鹿児島中央 那覇空港'.split(' '));
 const station=id=>data.stations[id];
 function resetView(){view={...home};paint()}
 function paint(){
  svg.setAttribute('viewBox',[view.x,view.y,view.w,view.h].join(' '));
  cancelAnimationFrame(frame);frame=requestAnimationFrame(markers);
 }
 function markers(){
  const rect=svg.getBoundingClientRect(),unit=1/Math.min(rect.width/view.w,rect.height/view.h);
  if(!Number.isFinite(unit))return;
  const selected=new Set(legs.flatMap(l=>[l.a,l.b]).concat([origin,target]));
  const labels=new Set();let html='';
  // Respect the letterboxed portion of the SVG as well as the requested viewBox.
  const cx=view.x+view.w/2,cy=view.y+view.h/2;
  data.stations.forEach(([name,x,y],id)=>{
   if(Math.abs(x-cx)>rect.width*unit/2+10*unit||Math.abs(y-cy)>rect.height*unit/2+10*unit)return;
   const active=selected.has(id),major=majors.has(name);
   if(!active&&!major&&unit>1.3)return;
   const cell=Math.floor(x/(75*unit))+','+Math.floor(y/(19*unit));
   const label=active||((major||unit<.28)&&!labels.has(cell));if(label)labels.add(cell);
   html+=`<g data-station="${id}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${(active?5:2.8)*unit}" fill="${active?'#ffbf55':'white'}"/>${label?`<text x="${x+5*unit}" y="${y-4*unit}" fill="white" stroke="#11191e" stroke-width="${2.8*unit}" paint-order="stroke" font-size="${12*unit}">${esc(name)}</text>`:''}<circle cx="${x}" cy="${y}" r="${6*unit}" fill="transparent"/></g>`;
  });el('dots').innerHTML=html;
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
 function pick(id,focus){
  if(!data||target!==null||id===origin)return;
  if(origin===null)origin=id;else target=id;
  if(focus){const [,x,y]=station(id);view={x:x-10,y:y-11.5,w:20,h:23};paint()}
  el('lookup').value='';update();
 }
 function update(){
  el('step').textContent=origin===null?'出発駅を選択':target===null?'次の到着駅を選択':'利用する路線を選択';
  el('chosen').textContent=origin===null?'地図を拡大するか、駅名で検索してください。':station(origin)[0]+(target===null?' 発':' → '+station(target)[0]);
  el('stationSearch').hidden=target!==null;search();
  const common=target===null?[]:station(origin)[3].filter(k=>station(target)[3].includes(k));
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
 el('closeMap').onclick=()=>modal.close();
 el('mapStart').onclick=async()=>{
  if(!canSwitch())return;
  const b=el('mapStart');b.disabled=true;b.textContent='地図を読み込み中…';
  try{
   if(!data){const res=await fetch('./rail.json');if(!res.ok)throw Error();data=await res.json();
    el('geography').innerHTML=`<path fill="#233035" stroke="#68787f" stroke-width=".65" vector-effect="non-scaling-stroke" d="${data.land}"/>`+data.routes.map((path,i)=>`<path fill="none" stroke="${palette[i%palette.length]}" stroke-width="1.15" vector-effect="non-scaling-stroke" d="${path}"/>`).join('');
   }
   modal.showModal();if(!view)resetView();update()
  }catch{alert('地図データを読み込めませんでした。通信状態を確認してもう一度お試しください。')}
  finally{b.disabled=false;b.textContent='地図で経路を作成'}
 };
 window.addEventListener('resize',()=>{if(modal.open)paint()});
})();
