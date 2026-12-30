// 只有已经到达终点的线才进入项目。当前线仅在视图里绘制。
let wiringJob=null,wireSpeed=1250;
function displayWires(active=false){
 return active&&wiringJob?P.wires.concat(wiringJob.batch[wiringJob.index]):P.wires
}
function motorDemo(){restoreNet(false,w=>/主回路|动力母线|电源进线|^U[1-4] (单相|电机出线|保护接地)/.test(w.fn),'电机接线')}
function startWires(batch,label='一键接线'){
 if(wiringJob||!batch.length)return;
 if(assistant?.key)toggleShare();
 wiringJob={batch,index:0,fraction:0,paused:false,last:null,frame:0,project:P};
 focusWire=-1;wiring=routing=false;sel=-1;$('visible').checked=true;
 wiringJob.locked=[...document.querySelectorAll('header,nav> :not(#fitView),aside,footer,#editPart,#routeEdit,#autoPath,#enclosure,#png3')].filter(el=>!el.inert);
 for(const el of wiringJob.locked)el.inert=true;
 $('wirePlayer').hidden=false;$('playTitle').textContent=label;
 $('playPause').textContent='暂停';$('playSpeed').value=wireSpeed;
 draw();wiringJob.frame=requestAnimationFrame(advanceWire)
}
function wireProgress(){
 const p=wiringJob,w=p.batch[p.index];
 $('playCount').textContent=`${p.index+1} / ${p.batch.length}`;
 $('playEndpoints').textContent=`${w.no}　${w.a}  →  ${w.b}　${w.fn||w.net||''}`;
 $('stats').textContent=`${P.items.length} 个部件 · ${P.wires.length} 根导线`;
 $('status').textContent='滚轮缩放 · 拖动平移或旋转 · 停止保留已接线'
}
function activeStroke(fs){
 const p=wiringJob,w=p.batch[p.index];p.line=null;
 const pts=route(w).filter(q=>fs.includes(q[2])).map(([x,y,f])=>[x+offset(f),y+roofY(f)]);
 if(pts.length<2||view===2)return;
 const d=pts.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' '),r=5/(svg.getScreenCTM()?.a||1);
 svg.insertAdjacentHTML('beforeend',`<g pointer-events="none"><path id="layWire" d="${d}" pathLength="1" fill="none" stroke="${w.color}" stroke-width="${r*.7}" stroke-linecap="round" stroke-dasharray="1 1" stroke-dashoffset="1"/><circle id="layTip" r="${r}" fill="#ffad28" stroke="#142747" stroke-width="1.5" vector-effect="non-scaling-stroke"/></g>`);
 p.line=$('layWire');p.tip=$('layTip');p.length=p.line.getTotalLength();paintStroke(p)
}
function paintStroke(p){
 if(!p.line)return;
 let pt=p.line.getPointAtLength(p.length*p.fraction);
 p.line.setAttribute('stroke-dashoffset',1-p.fraction);p.tip.setAttribute('cx',pt.x);p.tip.setAttribute('cy',pt.y)
}
function advanceWire(now){
 const p=wiringJob;if(!p||p.paused)return;
 if(P!==p.project)return finishWires();
 if(p.last!==null)p.fraction=Math.min(1,p.fraction+Math.min(100,now-p.last)/wireSpeed);p.last=now;
 paintStroke(p);p.advance3D?.(p.fraction);
 $('playFill').style.width=(p.index+p.fraction)/p.batch.length*100+'%';
 if(p.fraction===1){
  if(!p.index)record();
  P.wires.push(p.batch[p.index++]);
  if(p.index===p.batch.length)return finishWires();
  p.fraction=0;p.advance3D=null;simulate();flat();sceneDraw();wireProgress()
 }
 p.frame=requestAnimationFrame(advanceWire)
}
function pauseWires(){
 const p=wiringJob;if(!p)return;p.paused=!p.paused;$('playPause').textContent=p.paused?'继续':'暂停';
 if(p.paused)cancelAnimationFrame(p.frame);else{p.last=null;p.frame=requestAnimationFrame(advanceWire)}
}
function finishWires(){
 const p=wiringJob;if(!p)return;cancelAnimationFrame(p.frame);wiringJob=null;
 $('wirePlayer').hidden=true;for(const el of p.locked)el.inert=false;
 if(assistant&&p.index){
  const done=new Set(p.batch.slice(0,p.index).map(pairKey));
  const pending=assistant.rows.filter(r=>!done.has(pairKey(r.w)));assistant.rows=[];
  for(const r of pending){checkedRows([r.w],r.source);const next=assistant.rows.at(-1);next.selected=r.selected&&!next.error}
  if(!assistant.rows.length)endAssistant();else{assistant.sig=signature();shareLabel()}
 }
 draw();$('status').textContent=`${p.index===p.batch.length?'接线完成':'已停止'} · 本批已接 ${p.index} / ${p.batch.length} 根${p.index?' · 可整批撤销':''}`
}
