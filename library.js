const shelf=[],byModel=new Map();let pendingPart=null,loadedPrivate=false;
function registerPart(r){
 if(r.official){const existing=stock.find(t=>t.model===r.model);if(existing&&existing.ports)return;
  const {mesh64,meta,picture,front,official,...row}=r;edp[r.model]=meta;meshes[r.model]=mesh64;if(existing)Object.assign(existing,row);else stock.push(row);if(picture)productImages[r.model]={url:picture,face:front}
 }
}
async function loadPrivate(){if(loadedPrivate)return;loadedPrivate=true;try{$('go').hidden=$('officialButton').hidden=!await api().eplan_available();for(const r of await api().library_parts())registerPart(r);library();await window.decodeAdded();draw()}catch(e){$('status').textContent='本地部件加载失败 '+e.message}}
function showOriginal(){
 const d=P.items[sel],photo=productImages[d.model];if(!photo)return;
 info('EPLAN 部件配图',`<div style="text-align:center"><img src="${esc(photo.url)}" style="width:100%;height:36vh;object-fit:contain"><p>${esc(d.model)}　${d.w} × ${d.h} × ${d.depth} mm</p><small>制造商可能为同系列不同规格提供共用图片。${photo.face?'已校正正面图片用于三维渲染。':'三维按模型及材质显示。'}</small></div>`,null,'',true)
}
const partGroups=['PLC','断路器','接触器','配电柜','柜内附件','端子','按钮','继电器','电源','触摸屏','指示灯','网络通信','隔离开关','变频器','伺服驱动器','其他'];
function partGroup(d){
 const n=d.name||'';
 if(/伺服|V90/.test(n))return '伺服驱动器';if(/交换机|路由器|网关/.test(n)||d.style==='net')return '网络通信';
 if(/插座|零排|地排|导轨|线槽|风扇|照明/.test(n))return '柜内附件';
 if(/按钮|急停|选择开关|旋钮/.test(n))return '按钮';
 if(/端子/.test(n))return '端子';
 return ['隔离开关','断路器','电源','端子','PLC','PLC','PLC','变频器','继电器','接触器','触摸屏','指示灯','指示灯','指示灯','按钮','按钮','按钮','柜内附件','柜内附件'][d.k]||'其他'
}
function library(){
 shelf.length=0;byModel.clear();
 const push=(d,source,tag='')=>{const key=d.model+'|'+source;if(byModel.has(key)){byModel.get(key).tag+=' '+tag;return}const row={d,source,tag};byModel.set(key,row);shelf.push(row)};
 for(let part of upgradePLC(copy(examples[0])).items){let {x,y,id,...d}=part;if(isBound(d))push(d,'示意件',id)}
 for(let r of stock)push({...r,name:r.name||types[r.k][1],f:r.f||(r.k>=10&&r.k<=16?2:1)},edp[r.model]?'本机部件':'示意件');

 const prev=$('libType').value;$('libType').innerHTML='<option value="">全部分类</option>'+partGroups.filter(g=>g==="配电柜"||shelf.some(r=>partGroup(r.d)===g)).map(v=>`<option>${esc(v)}</option>`).join('');$('libType').value=prev;refreshShelf()
}
function currentPart(r){
 const d={...r};if(hasSocket(d))d.name='继电器含底座';if(d.k>=17){const [w,h]=size(1);if(d.w>d.h&&d.w>w)d.w=w-20;else if(d.h>d.w&&d.h>h)d.h=h-20}return d
}
function refreshShelf(){
 const norm=v=>v.toLowerCase().replace(/[.\s_\-/]/g,''),q=$('libSearch').value.trim().toLowerCase().split(/\s+/),cat=$('libType').value;let count=0;
 if(cat==='配电柜'){

  $('lib').innerHTML=['落地配电柜','壁挂配电箱'].map((name,i)=>`<button class="partRow" onclick="newCabinet();$('cabKind').selectedIndex=${i};$('cabKind').onchange()"><section><strong>＋ ${name}</strong><small>${sampleDefs[i].slice(1).join(' × ')} mm · 可改尺寸</small></section></button>`).join('');$('libCount').textContent='2 款';return
 }

 $('lib').innerHTML=shelf.map(({d:row,source,tag},i)=>{const d=currentPart(row);
  let nr=edp[d.model]?.article||'',title=[d.brand,d.name].filter(Boolean).join(' '),words=norm([partGroup(d),nr,title,tag,types[d.k][0],types[d.k][1],({SIE:'西门子 Siemens',SE:'施耐德 Schneider',CHT:'正泰 CHINT',PXC:'菲尼克斯 Phoenix',RIT:'威图 Rittal',MWP:'明纬 Meanwell','A-B':'罗克韦尔 Allen Bradley'})[nr.split('.')[0]],d.model,d.source,source].join(' '));
  if(cat&&cat!==partGroup(d)||!q.every(v=>words.includes(norm(v))))return '';
  count++;let photo=productImages[d.model]?.url||faceImages[d.model];if(/^NP2-BA/.test(d.model))photo=faceImages[d.model];
  const icon=photo?`<img draggable="false" src="${esc(photo)}">`:`<svg viewBox="0 0 ${d.w} ${d.h}">${art({...d,id:tag||'P'})}</svg>`;
  return `<button class="partRow" draggable="true" data-shelf="${i}" title="${esc(title+' · '+d.model+' '+nr+' '+(d.source||''))}" onclick="placeShelf(${i})">${icon}<section><small><em class="${source==='示意件'?'':'alt'}">${source}</em>${esc(title)}</small><strong>${esc(d.model)}</strong><small>${hasSocket(d)?'底座示意 27 × 95':d.w+' × '+d.h+(d.depth?' × '+d.depth:'')} mm</small></section></button>`
 }).join('')||'<div class="empty">未找到部件<br>试试清除筛选或添加官方部件。</div>';$('libCount').textContent=count+' 款';$('lib').scrollTop=0
}
function shelfPos(e,d){
 const m=svg.getScreenCTM();if(!m)return;let pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
 for(let f of face?[face]:[1,2,6]){if(!face&&f===6&&!P.items.some(t=>t.f===6))continue;
  const [W,H]=size(f),x=pt.x-offset(f),y=pt.y-roofY(f);if(x<0||y<0||x>W||y>H)continue;
  const v={...d,id:d.model,f,x:Math.round(x-d.w/2),y:Math.round(y-d.h/2)};
  if($('snap').checked&&d.k<17){let r=P.items.find(r=>r.f===f&&r.k===17&&r.w>r.h&&x>=r.x&&x<=r.x+r.w&&Math.abs(y-r.y-r.h/2)<20);if(r)v.y=r.y+(r.h-d.h)/2}
  if(d.w<=W&&d.h<=H)fit(v);return v
 }
}
function placeShelf(i,at){
 if(wiringJob||drag)return;const d=currentPart(copy(shelf[i].d));const f=at?.f||(d.art==='TOWER'?6:face)||d.f||(d.k>=10&&d.k<=16?2:1);
 if((d.art==='TOWER'||d.style==='tower')&&f!==6){$('status').textContent='三色灯请放到柜顶';return}
 if(at){let reason=layoutError(at);if(reason){$('status').textContent=reason;return}record();sel=P.items.length;item(d.k,at.x,at.y,f,d.w,d.h)}
 else if(!placeNew(d.k,d.w,d.h,f,d.model))return;
 Object.assign(P.items[sel],d,{f});if(face&&face!==f){face=f;zoom=1;dx=dy=0}draw();$('status').textContent='已放置 '+P.items[sel].id+' · '+d.model+' · '+faces[f];return true
}
function clearShelfGhost(){$('shelfGhost')?.remove()}
$('lib').ondragstart=e=>{const card=e.target.closest('[data-shelf]');if(!card||wiringJob||drag){e.preventDefault();return}pendingPart=+card.dataset.shelf;e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain',shelf[pendingPart].d.model);if(view===2){view=1;draw()}};
document.addEventListener('dragend',()=>{pendingPart=null;clearShelfGhost()});
svg.addEventListener('dragover',e=>{if(pendingPart===null)return;e.preventDefault();const target=shelfPos(e,currentPart(shelf[pendingPart].d));clearShelfGhost();if(!target)return;const at=footprint(target),reason=layoutError(target),color=reason?'#d7452b':'#0069dc';e.dataTransfer.dropEffect=reason?'none':'copy';$('status').textContent=reason||`${faces[at.f]}　X ${at.x}　Y ${at.y} mm`;
 svg.insertAdjacentHTML('beforeend',`<rect id="shelfGhost" x="${at.x+offset(at.f)}" y="${at.y+roofY(at.f)}" width="${at.w}" height="${at.h}" fill="${color}33" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/>`)
});
svg.addEventListener('dragleave',e=>{if(!svg.contains(e.relatedTarget))clearShelfGhost()});
svg.addEventListener('drop',e=>{if(pendingPart===null)return;e.preventDefault();clearShelfGhost();let i=pendingPart;pendingPart=null;let at=shelfPos(e,currentPart(shelf[i].d));if(at)placeShelf(i,at)});
const partKinds=k=>types.slice(0,17).map(([tag,n,m],i)=>`<option value="${i}" ${i===k?'selected':''}>${i===4?'PLC / 工业网络':n}${i>=11?' · '+m:''}</option>`).join('');
function revealPart(r){registerPart(r);$('libType').value='';$('libSearch').value=r.model;library();if(r.official)window.decodeAdded();$('dialog').close();$('status').textContent='已加入部件库 · '+r.model+'，拖动到二维安装面即可放置'}
async function openOfficial(){
 info('添加 EPLAN 官方部件',`<div class="partEdit"><p>从本机 EPLAN 部件管理读取。新型号先在 Data Portal 导入本机，再刷新索引。仅列有 EDP 校验码、宏路径和尺寸的记录，入库时核验三维宏。</p><div class="row"><input type="search" id="offQuery" placeholder="名称、料号或型号"><button id="sync">刷新本机索引</button></div><p id="offHint"></p><div class="candidates" id="offList"></div><div class="row"><select id="offKind">${partKinds(1)}</select><button id="offAdd" class="primary" disabled>核验并添加</button></div></div>`,null,'',true);
 const query=$('offQuery'),list=$('offList'),hint=$('offHint'),button=$('offAdd'),sync=$('sync'),kind=$('offKind');let rows=[],chosen;
 function show(){chosen=null;button.disabled=true;const keys=query.value.toLowerCase().trim().split(/\s+/);let n=0;list.innerHTML=rows.map((r,i)=>{if(!keys.every(q=>[r.model,r.kind,r.brand,r.name].join(' ').toLowerCase().includes(q)))return '';n++;const exists=Object.values(edp).some(v=>v.article===r.model);return `<button data-index="${i}" ${exists?'disabled':''}>${exists?'已入库 · ':''}${esc(r.model)}　${esc(r.kind)} <small>${r.w} × ${r.h} × ${r.depth} mm　${esc(r.name)}</small></button>`}).join('');hint.textContent=`${n} 条记录 · 选择型号后确认下方器件类别`}
 async function read(refresh){sync.disabled=true;button.disabled=true;list.innerHTML='';rows=[];hint.textContent='正在读取本机 EPLAN 库…';try{rows=await api().official_parts(refresh);show()}catch(e){hint.textContent=e.message}finally{sync.disabled=false}}
 list.onclick=e=>{let b=e.target.closest('button');if(!b||b.disabled)return;list.querySelector('.on')?.classList.remove('on');b.classList.add('on');chosen=rows[b.dataset.index];kind.value=chosen.k;button.disabled=false;hint.textContent=chosen.model+' · 确认类别及尺寸后添加'};
 button.onclick=async()=>{if(!chosen)return;button.disabled=query.disabled=sync.disabled=kind.disabled=true;list.inert=true;hint.textContent='EPLAN 正在回读模型，请稍候…';try{let r=await api().add_official(chosen.model,+kind.value);if(hint.isConnected&&$('dialog').open)revealPart(r);else{registerPart(r);library();window.decodeAdded()}}catch(e){hint.textContent=e.message}finally{list.inert=false;button.disabled=query.disabled=sync.disabled=kind.disabled=false}};
 sync.onclick=()=>read(true);query.oninput=show;await read(false)
}
function manualArt(d){
 const {w,h,k,style}=d;
 if(style==='net'||style==='socket'||style==='bar'){
 let body='<rect width="100" height="100" fill="#d5dbe0" stroke="#536477"/>';
 if(style==='net')body+='<rect x="9" y="3" width="82" height="94" rx="3" fill="#22303a"/>'+Array.from({length:5},(_,j)=>`<rect x="22" y="${14+j*16}" width="56" height="13" fill="#849299"/><rect x="28" y="${15+j*16}" width="44" height="10" fill="#121720"/><circle cx="75" cy="${16+j*16}" r="2" fill="#58df86"/>`).join('');
 if(style==='bar')body+='<rect x="2" y="9" width="96" height="82" fill="#ad803b"/>'+Array.from({length:7},(_,j)=>`<ellipse cx="${8+j*14}" cy="50" rx="4" ry="31" fill="#ddd" stroke="#72604b"/><path stroke="#53585d" stroke-width="1.5" d="M${5+j*14} 50h6"/>`).join('');
 if(style==='socket')body+='<rect x="4" y="30" width="92" height="42" fill="#f8f9fa"/><path stroke="#202530" stroke-width="7" d="M50 36v10M20 55l11 9M80 55l-11 9"/>';
 return `<g transform="scale(${w/100} ${h/100})">${body}</g>`}
 return `<g transform="scale(${w/types[k][3]} ${h/types[k][4]})">${art({id:'P',k,w:types[k][3],h:types[k][4]})}</g>`
}
function buildCustom(T,S,parent,p,i,base,selected,pickable){
 const style=({'TL-SF1005':'net','EA9XN310':'socket','7孔地排':'bar','7孔零排':'bar'})[p.model]||p.style;
 if(!style||p.art==='TOWER')return false;
 const {x,y,w,h,k}=p,D=p.depth||55,z=p.f===2?Math.min(16,D/2)-D:base,ink='#222c35',steel='#aab7c0',ivory='#eff1ed';
 let group=new T.Group();group.position.set(x,-y,z);parent.add(group);
 const block=(a,b,c,u,v,t,m,r=0)=>S.block(group,a*w,b*h,c*D,u*w,v*h,t*D,m,r),pin=(a,b,c,r,t,m)=>S.cylinder(group,a*w,b*h,c*D,r,t*D,m);
 const label=(s,b,c,ww=.84,hh=.105)=>S.sticker(group,'model'+s+w+h,w/2,h*b,D*c,w*ww,h*hh,(ctx,W,H)=>{ctx.fillStyle='#e9eeef';ctx.fillRect(0,0,W,H);ctx.fillStyle='#1f3142';ctx.font='bold '+H*.65+'px Arial';ctx.textAlign='center';ctx.fillText(s,W/2,H*.74,W*.96)});
 if(style==='auto'&&k>=11&&k<=16){
  const r=Math.min(w,h)*.48;pin(.5,.5,.37,r*.66,.74,ink);pin(.5,.5,.74,r,.12,steel);pin(.5,.5,.83,r*.91,.1,ink);pin(.5,.5,.94,r*.8,.12,selected?'#ffad22':['#10a154','#eaa11a','#ca2236','#109763','#ce251c','#c12321'][k-11]);
 }else if(style==='net'){
  block(0,0,0,1,1,.94,selected?'#ffad28':steel,1.3);block(.06,.02,.94,.88,.96,.015,ink,.5);label('TP-LINK'===p.brand?p.brand:p.model,.069,.96,.8,.054);
  for(let a=0;a<5;a++){let b=.145+.16*a;block(.21,b,.95,.58,.139,.05,steel,.6);block(.26,b+.012,1,.48,.098,.002,'#12191d');block(.39,b+.104,1,.22,.022,.002,ink);for(let j=0;j<8;j++)block(.30+j*.052,b+.018,1.003,.023,.02,.002,'#d6ae50');pin(.84,b+.028, .96,.85,.009,'#4dc274')}
  for(let j=0;j<15;j++)for(let a of [0,.998])block(a,.13+.044*j,.19,.004,.018,.46,'#586370');block(.12,0,.18,.76,.05,.25,'#008558');
 }else if(style==='bar'){
  let r=Math.min(h*.29,w/22);block(0,.09,0,1,.82,.48,selected?'#ffb338':p.model.includes('地')?'#226644':'#215b91',2);block(.015,.13,.48,.97,.74,.26,S.paint('#cba15d',1,.67,.29),1);
  for(let j=0;j<7;j++){let a=(j+.5)/7;pin(a,.5,.79,r,.14,ink);pin(a,.5,.9,r*.86,.2,S.paint(steel,1,.6,.27));block(a-r*.65/w,.47,1,r*1.3/w,.065,.004,ink);block(a-.004,.32,1,.008,.36,.004,ink)}
 }else if(style==='socket'){
  block(0,0,0,1,1,.61,ivory,2);block(.01,.2,.6,.98,.61,.4,selected?'#ffab22':ivory,1.8);label(p.model,.255,1.002,.8,.067);for(let [a,b,ang] of [[.5,.4,0],[.27,.595,.55],[.73,.595,-.55]])block(a-.035,b-.061,1,.07,.122,.01,ink,.6).rotation.z=ang;
  for(let a of [.22,.78])for(let b of [.1,.91]){pin(a,b,.62,3.8,.02,ink);pin(a,b,.635,2.7,.015,steel)}
 }else{
  let dark=[4,5,6,7,8,9,10].includes(k);block(0,0,0,1,1,.84,selected?'#ffad32':dark?'#3c4b58':'#c4cbd0',1.5);block(.02,.13,.84,.96,.74,.155,dark?ink:ivory,1);
  label(p.model,.23,1);if(k===1)block(.065,.43,.987,.87,.14,.02,ink,1);else if(dark){block(.06,.34,.994,.88,.024,.01,'#08a594');for(let a=0;a<6;a++)block(.09+.075*a,.41,.994,.03,.025,.01,a===0?'#66bd61':steel)}
  for(let a=0;a<Math.min(12,Math.max(1,Math.round(w/15)));a++)for(let b of [.07,.935]){let r=Math.min(3.5,w*.18,h*.05);pin((a+.5)/Math.min(12,Math.max(1,Math.round(w/15))),b,.85,r,.02,ink)}
 }
 group.traverse(o=>{if(o.isMesh){o.userData.index=i;pickable.push(o)}});return true
}
// 在宏本身的前向三角面上投影校正后的照片，侧面保留原有几何和材质。
function photoMaterial(T,S,p,g,natural,render){
 let url=/^(CHT\.813|SIE\.6GK|WDR-480|6ES72|SIE\.6SL)/.test(p.model)&&faceImages[p.model]||productImages[p.model]?.face;
 if(!url&&/^NP2-/.test(p.model))return S.memo('cap'+p.model,()=>{
  let mat=natural.clone(),colour=({'NP2-BA31':'#00a564','NP2-BA51':'#ffb527','NP2-BD21':'#24272b'})[p.model]||'#d6242a';
  mat.onBeforeCompile=s=>{s.uniforms.cap={value:S.color(colour)};s.uniforms.tip={value:g.boundingBox.max.z-4};s.vertexShader='uniform vec3 cap; uniform float tip;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nif(position.z>tip)vColor.rgb=cap;')};return mat});
 if(!url)return natural;
 return S.memo('photo'+url,()=>{
  const mat=natural.clone(),texture=new T.TextureLoader().load(url,render);texture.anisotropy=8;
  mat.onBeforeCompile=s=>{s.uniforms.frontImage={value:texture};s.uniforms.partSize={value:g.boundingBox.getSize(new T.Vector3())};
   s.vertexShader='uniform vec3 partSize; varying vec3 projUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nprojUV=vec3(position.xy/partSize.xy+vec2(.5),smoothstep(.55,.91,normal.z)*smoothstep(-.34,.04,position.z/partSize.z));');
   s.fragmentShader='uniform sampler2D frontImage; varying vec3 projUV;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,pow(texture2D(frontImage,projUV.xy).rgb,vec3(2.2)),projUV.z*.97);')};return mat
 })
}
