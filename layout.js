// 所有布局入口共用同一套安装面规则。贴边允许，导轨可以承载器件。
function clashes(a,b){
 if(a===b||a.f!==b.f||(a.k===17&&b.k<17)||(b.k===17&&a.k<17))return false;
 const fr=a.plugInto===b.id?a:b.plugInto===a.id?b:null,km=fr===a?b:a;
 if(fr&&fr.model.startsWith('CHT.268')&&km.model.startsWith('CHT.223')&&Math.abs(fr.x+fr.w/2-km.x-km.w/2)<.1&&fr.y>=km.y+km.h-11)return false;
 a=footprint(a);b=footprint(b);return Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1e-6&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1e-6
}
function blocked(d,ignore=d){return P.items.find(t=>t!==ignore&&clashes(d,t))}
function layoutError(d,ignore=d){
 const [w,h]=size(d.f),original=d;d=footprint(d);
 if(![d.x,d.y,d.w,d.h].every(Number.isFinite)||d.w<5||d.h<5||d.w>w||d.h>h||d.x<0||d.y<0||d.x+d.w>w+1e-6||d.y+d.h>h+1e-6)return `${d.id} 超出${faces[d.f]}范围或尺寸无效`;
 let hit=blocked(original,ignore);return hit?`${d.id} 与 ${hit.id} 重叠`:''
}
function placementError(reason){draw();$('status').textContent='已阻止放置 · '+reason;info('无法放置',reason+'，请调整位置或尺寸。');return false}
function placeNew(k,w,h,target,model){
 const f=target||face||((k>=10&&k<=16)?2:1),[W,H]=size(f),d=item(k,0,0,f,w,h);P.items.pop();if(model)d.model=model;
 if(!(d.w>=5&&d.h>=5&&d.w<=W&&d.h<=H))return placementError('部件尺寸不适合当前安装面');
 const peers=P.items.filter(t=>t.f===f),edges=(pos,len,max)=>[...new Set([10,0,...peers.map(t=>t[pos]+t[len])])].filter(x=>x+d[len]<=max).sort((a,b)=>Math.abs(a-10)-Math.abs(b-10));
 let xs=edges('x','w',W),ys=edges('y','h',H);if(hasSocket(d)){xs=xs.map(x=>x+(27-w)/2);ys=ys.map(y=>y+(95-h)/2)}
 for(let y of ys)for(let x of xs){d.x=x;d.y=y;if(layoutError(d))continue;record();sel=P.items.push(d)-1;draw();return true}
 return placementError(`${faces[f]}剩余空间不足`)
}
function movePart(d,x,y){
 let q={...d,x,y};if($('snap').checked&&d.k<17)for(let r of P.items)if(r.k===17&&r.f===d.f&&r.w>r.h&&Math.abs(q.y+d.h/2-r.y-r.h/2)<20)q.y=r.y+(r.h-d.h)/2;
 fit(q);if(hasSocket(q)){const [W,H]=size(q.f);q.x=clamp(q.x,(27-q.w)/2,W-(27+q.w)/2);q.y=clamp(q.y,(95-q.h)/2,H-(95+q.h)/2)}let hit=blocked(q,d);drag.ghost=null;
 if(hit){
  const near=[{...q,x:hit.x-d.w},{...q,x:hit.x+hit.w},{...q,y:hit.y-d.h},{...q,y:hit.y+hit.h}],dist=p=>Math.hypot(p.x-q.x,p.y-q.y);
  let free=near.sort((a,b)=>dist(a)-dist(b)).find(p=>dist(p)<=Math.min(15,8/drag.scale)&&!layoutError(p,d));
  if(!free){drag.ghost=q;$('status').textContent=`位置冲突 · ${d.id} 与 ${hit.id} 重叠，松开保留上次有效位置`;return}
  q=free
 }
 d.x=q.x;d.y=q.y;$('status').textContent=`${d.id}　X ${d.x.toFixed(1)}　Y ${d.y.toFixed(1)} mm${hit?' · 已贴边':''}`;sceneDraw()
}
// 手调折线的端点始终跟随端子，换面时恢复自动走线。
function route(w){
 if(!w.manual)return autoRoute(w);
 const a=point(w.a),b=point(w.b),p=w.manual.map(([x,y,f])=>[clamp(x,0,size(f)[0]),clamp(y,0,size(f)[1]),f]);
 if(a[2]!==p[0][2]||b[2]!==p.at(-1)[2])return autoRoute(w);
 p[0]=a.slice(0,3);p[1][0]=a[0];p[p.length-2][0]=b[0];p[p.length-1]=b.slice(0,3);return p
}
function shiftRun(path,j,delta){
 const p=copy(path),a=p[j],b=p[j+1],axis=a[2]!==b[2]||a[1]===b[1]?1:0;
 const move=v=>clamp(Math.round((v[axis]+delta)*100)/100,0,size(v[2])[axis]);
 // 端子出线段平移时增加两个直角，保留端子的固定坐标。
 if(j===0||j===p.length-2){
  const end=j===0?a:b,mid=[end[0],(a[1]+b[1])/2,end[2]],bend=[move(end),mid[1],end[2]];
  if(j===0){b[0]=bend[0];p.splice(1,0,mid,bend)}else{a[0]=bend[0];p.splice(j+1,0,bend,mid)}
 }else{a[axis]=move(a);b[axis]=move(b)}
 return p
}
let routing=false;
function toggleRouting(){routing=!(routing||focusWire>=0);focusWire=-1;wiring=false;$('visible').checked=true;draw()}
function resetRoute(i){if(!P.wires[i]?.manual)return;record();delete P.wires[i].manual;draw()}
function wireLayer(fs){
 const editLines=(routing||focusWire>=0)&&!wiring,scale=svg.getScreenCTM()?.a||1;
 $('routeEdit').classList.toggle('on',editLines);$('routeEdit').textContent=editLines?'完成拖线':'拖动接线';
 $('autoPath').hidden=!(focusWire>=0&&P.wires[focusWire]?.manual);
 if(!$('visible').checked)return '';
 let html='',lit='';displayWires().forEach((w,i)=>{
  if(focusWire>=0&&i!==focusWire)return;
  const pts=route(w);let path='';
  for(let j=0;j<pts.length-1;j++){
   let [x,y,f]=pts[j],[u,v,g]=pts[j+1];if(!fs.includes(f)||!fs.includes(g))continue;x+=offset(f);u+=offset(g);y+=roofY(f);v+=roofY(g);
   if(x===u&&y===v)continue;
   path+=(path.endsWith(`L${x} ${y}`)?'':`M${x} ${y}`)+`L${u} ${v}`;
   if(editLines){let across=f!==g||y===v;html+=`<line data-wire="${i}" data-run="${j}" x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="transparent" stroke-width="${10/scale}" style="cursor:${across?'ns':'ew'}-resize"><title>${esc(w.no)} · ${esc(w.a)} → ${esc(w.b)}</title></line>`}
  }
  html+=`<path d="${path}" fill="none" stroke="${w.color}" stroke-linecap="round" stroke-width="${focusWire>=0?3/scale:P.on?3:2}" opacity="${focusWire>=0?1:P.on?.88:.55}" pointer-events="none"/>`
  if(!editLines&&!wiring&&!wiringJob&&path){
   html+=`<path data-flow="${i}" d="${path}" fill="none" stroke="transparent" pointer-events="stroke" stroke-width="${6/scale}"><title>${esc(w.no)} · ${esc(w.a)} → ${esc(w.b)}</title></path>`;
   if(flowWire===w){
    const guide=document.createElementNS('http://www.w3.org/2000/svg','path');guide.setAttribute('d',path);
    const length=guide.getTotalLength(),count=Math.max(1,Math.min(48,Math.floor(length*scale/42))),duration=Math.max(.75,count*.62);
    lit=`<g data-moving-dots="true" pointer-events="none" fill="#ff980b" stroke="#fffbe7" stroke-width="${.9/scale}">${Array.from({length:count},(_,j)=>`<circle r="${3.15/scale}"><animateMotion path="${path}" dur="${duration}s" begin="${svg.getCurrentTime()-j*duration/count}s" calcMode="paced" repeatCount="indefinite"/></circle>`).join('')}</g>`
   }
  }
 });return html+lit
}
function nearestPin(e){
 let best=null,limit=10;
 const {a:s,e:x,f:y}=svg.getScreenCTM();
 for(let el of svg.querySelectorAll('[data-pin]')){
  let dist=Math.hypot(el.cx.baseVal.value*s+x-e.clientX,el.cy.baseVal.value*s+y-e.clientY);
  if(dist<limit){best=el.dataset.pin;limit=dist}
 }
 return best
}
function overlay(){
 const q=drag?.ghost;
 if(q)return `<rect pointer-events="none" x="${q.x+offset(q.f)}" y="${q.y+roofY(q.f)}" width="${q.w}" height="${q.h}" fill="#dc303044" stroke="#da2525" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
 if(!drag?.pin||!drag.moved)return '';
 let [x,y,f]=point(drag.pin),{px,py}=drag;
 if(drag.dest){let [u,v,g]=point(drag.dest);px=u+offset(g);py=v+roofY(g)}
 return `<path d="M${x+offset(f)} ${y+roofY(f)}V${py}H${px}" stroke="${$('color').value}" stroke-width="2" vector-effect="non-scaling-stroke" fill="none" pointer-events="none"/>`
}
let svg=$('flat');
svg.onwheel=e=>{e.preventDefault();if(drag)return;const cursor=()=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
 const a=cursor(),prev=zoom,v=svg.viewBox.baseVal;zoom=clamp(zoom*(e.deltaY<0?1.15:1/1.15),.4,15);
 dx+=(a.x-v.x-v.width/2)*(1-prev/zoom);dy+=(a.y-v.y-v.height/2)*(1-prev/zoom);flat()};
svg.onauxclick=e=>{if(e.button===1||e.button===2)e.preventDefault()};
svg.oncontextmenu=e=>e.preventDefault();
svg.onpointerdown=e=>{
 if(e.button===1||e.button===2){e.preventDefault();if(drag)return;drag={pan:true,id:e.pointerId,cx:e.clientX,cy:e.clientY,x:dx,y:dy,scale:svg.getScreenCTM().a};svg.setPointerCapture(e.pointerId);svg.classList.add('panning');return}
 if(drag||e.button!==0)return;
 if(wiringJob){drag={id:e.pointerId,cx:e.clientX,cy:e.clientY,x:dx,y:dy,scale:svg.getScreenCTM().a};svg.setPointerCapture(e.pointerId);return}
 if(e.target.dataset.flow!==undefined){showFlow(P.wires[+e.target.dataset.flow]);return}
 flowWire=null;
 const {wire,run}=e.target.dataset,pin=wiring?(e.target.dataset.pin||nearestPin(e)):null,group=e.target.closest('[data-i]');
 if(e.target.closest('[data-switch]')&&!wiring){P.on=!P.on;draw();return}
 drag={cx:e.clientX,cy:e.clientY,id:e.pointerId,scale:svg.getScreenCTM().a,pin};svg.setPointerCapture(e.pointerId);
 if(pin){$('status').textContent=pin+' · 拖到目标端子';return}
 if(wire!==undefined){focusWire=+wire;sel=-1;let path=route(P.wires[focusWire]),j=+run,a=path[j],b=path[j+1];Object.assign(drag,{path,j,horizontal:a[2]!==b[2]||a[1]===b[1]});draw();$('status').textContent=`${P.wires[focusWire].no} · 拖动调整走线，Esc 显示全部`;return}
 sel=group?+group.dataset.i:-1;let d=P.items[sel];Object.assign(drag,{d,x:d?d.x:dx,y:d?d.y:dy});draw()
};
svg.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const t=drag,u=(e.clientX-t.cx)/t.scale,v=(e.clientY-t.cy)/t.scale;
 if(!t.moved&&Math.hypot(u,v)*t.scale<3)return;t.moved=true;
 if(t.pin){let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());t.px=p.x;t.py=p.y;let dest=t.dest=nearestPin(e);$('status').textContent=`${t.pin} → ${dest||'拖到目标端子'}`}
 else if(t.path){let w=P.wires[focusWire];let delta=t.horizontal?v:u;if(!t.before&&Math.abs(delta)*t.scale<2)return;if(!t.before)t.before=copy(P);w.manual=shiftRun(t.path,t.j,delta);$('status').textContent=`${w.no} · 估长 ${cut(w)} mm`;sceneDraw()}
 else if(t.d){if(!t.before)t.before=copy(P);movePart(t.d,t.x+u,t.y+v)}
 else{dx=t.x-u;dy=t.y-v}flat()
};
function finishDrag(e,cancel=false){
 if(!drag||e&&e.pointerId!==drag.id)return;let t=drag;drag=null;
 if(svg.hasPointerCapture(t.id))svg.releasePointerCapture(t.id);
 if(t.pan){svg.classList.remove('panning');if(cancel){dx=t.x;dy=t.y;flat()}return}
 if(t.pin&&!cancel){
  if(t.moved){let to=nearestPin(e);if(to&&to!==t.pin){$('a').value=t.pin;$('b').value=to;flat();connect();return}}
  else if(!$('a').value)$('a').value=t.pin;else{$('b').value=t.pin;connect();return}
 }
 if(t.before){if(cancel)P=t.before;else if(JSON.stringify(P)!==JSON.stringify(t.before))record(t.before)}
 draw();if(t.ghost&&!cancel)$('status').textContent='已阻止重叠 · 保留上次有效位置';if(t.path&&!cancel)$('status').textContent=`${P.wires[focusWire].no} · Esc 显示全部导线`
}
svg.onpointerup=e=>finishDrag(e);svg.onpointercancel=svg.onlostpointercapture=e=>finishDrag(e,true);
document.onkeydown=e=>{if(!$('home').hidden||project.active<0)return;if(wiringJob){if(e.key==='Escape')finishWires();return}if(e.target.matches('input,select,textarea')||$('dialog').open)return;if(drag){if(e.key==='Escape')finishDrag(null,true);return}if(e.key==='Delete')removeItem();if(e.ctrlKey&&e.key==='z')undo();if(e.key==='Escape'){flowWire=null;routing=false;focusWire=-1;if(wiring)mode();else draw()}};
