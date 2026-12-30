// 以安装面左上为原点。图样的 Y 轴向上，Z 轴从器件背面朝外。
let onlyParts=false;
function assignedPin(d,p){return isBound(d)?edp[d.model]?.pins[p]:null}
function terminalPoint(s){
 const [id,p]=s.split(':'),d=get(id),pin=assignedPin(d,p),ps=pins(d),i=ps.indexOf(p),n=Math.ceil(ps.length/2),t=i<n?-1:1;
 if(d.model==='SIE.6GK5005-0BA00-1AB2')return [d.x+13+Number(p)*5,d.y+d.h,d.f,1];
 if(d.model==='SIE.6SL3210-5FB10-4UF1'){
  const pos={'+24V':.11,M:.14,L1:.39,L2:.415,L3:.44,U:.69,V:.72,W:.75,PE1:.91,PE2:.95}[p];
  if(pos)return [d.x+6,d.y+pos*d.h,d.f,pos<.5?-1:1]
 }
 if(hasSocket(d)&&socketPorts[p]){const a=footprint(d),[x,y]=socketPorts[p];return [a.x+x,a.y+y,1,y===95?1:-1]}
 if(!pin&&d.model==='WDR-480-24'&&['+V','-V'].includes(p))return [d.x+(p==='+V'?19.4:32.2),d.y,d.f,-1];
 if(pin)return [d.x+pin.xpos,d.y+d.h-pin.ypos,d.f,-pin.ydir||t];
 return [d.x+d.w*((i%n+.5)/(i<n?n:ps.length-n)),d.y+(i<n?0:d.h),d.f,t]
}
function railBase(d){return P.items.some(r=>r.k===17&&r.f===d.f&&d.x+d.w/2>=r.x&&d.x+d.w/2<=r.x+r.w&&d.y+d.h/2>=r.y&&d.y+d.h/2<=r.y+r.h)?15:0}
function shortLink(w){
 const a=get(w.a.split(':')[0]),b=get(w.b.split(':')[0]);if(!a||!b||a.f!==1||b.f!==1)return false;
 const [x,y,,t]=point(w.a),[u,v,,s]=point(w.b);
 return a!==b&&s===-t&&(v-y)*t>0&&Math.abs(v-y)<62&&Math.abs(x-u)<18&&Math.abs(a.x+a.w/2-b.x-b.w/2)<3
}
function wireSpace(w,i){
 const lane=w.manual||shortLink(w)?0:(i%11-5)*2.2,depth=32+(Math.floor(i/11)%7)*3;
 const path=route(w).map(([x,y,f],j,a)=>{
  if(j&&j<a.length-1){y+=lane;if(j>1&&j<a.length-2)x+=f===1?lane:Math.abs(lane)}
  return [x,y,f,f===6?-18:f===2?-65:depth]
 });
 function ends(s,next){
  const [id,p]=s.split(':'),d=get(id),pin=assignedPin(d,p),[x,y,f,t]=point(s),base=railBase(d);
  if(hasSocket(d)&&socketPorts[p]){const z=base+socketPorts[p][2],a=footprint(d),away=a.y+(t>0?105:-10);return [[x,y,1,z],[x,away,1,z],[x,next[1],1,next[3]]]}
  if(f===6)return [[x,y,6,-18]];
  if(f===2&&pin){
   const z=pin.zpos+protrusion(d)-edp[d.model].mesh[2],exit=y+t*12;
   return [[x,y,f,z],[x,exit,f,z],[x,exit,f,-65]]
  }
  if(f===2){const button=d.k>=11&&d.k<=16&&d.w/d.h<1.6;return [[button?d.x+d.w/2:x,button?d.y+d.h/2+t*8:d.y+d.h*.8,2,button?-49:-42],[button?d.x+d.w/2:x,button?d.y+d.h/2+t*8:d.y+d.h*.8,2,-65]]}
  const z=base+(pin?.zpos??(d.k===7&&d.model.startsWith('SIE.6SL')?d.depth:d.model==='WDR-480-24'?120:d.k===1&&['QF','Q2'].includes(d.art)?19:d.k===3?23:Math.min(41,(d.depth||55)*.6)));
  if(pin?.zdir===1)return [[x,y,f,z],[x,y,f,z+12],[x,next[1],f,z+12]];
  const edge=d.y+(t>0?d.h:0),exit=edge+t*Math.min(12,Math.abs(next[1]-edge)*.44);
  return [[x,y,f,z],[x,exit,f,z],[x,next[1],f,next[3]]]
 }
 return [...ends(w.a,path[1]),...path.slice(1,-1),...ends(w.b,path.at(-2)).reverse()].filter((v,j,a)=>!j||v.some((n,k)=>n!==a[j-1][k]))
}
function partsAudit(){
 let rows=new Map(),total=0,pinsUsed=0,issues=[],counts=new Map();
 for(let d of P.items){let ok=isBound(d),key=d.model+'|'+ok;if(ok)total++;
  if(!rows.has(key))rows.set(key,[ok?edp[d.model]?.article||d.model:d.model,[],ok?(edp[d.model]?.outline?'原厂尺寸 · 无三维宏':d.k>=17?'EPLAN 型材':'三维宏'):d.model==='XVGB3SH'?'有部件记录，无三维宏':'缺宏或尺寸不符',ok?Object.keys(edp[d.model]?.pins||{}).length:0]);rows.get(key)[1].push(d.id)}
 for(let w of P.wires)for(let s of [w.a,w.b]){let [id,p]=s.split(':'),q=assignedPin(get(id),p);if(!q)continue;pinsUsed++;let n=(counts.get(s)||0)+1;counts.set(s,n);if(q.maxwirecount&&n>q.maxwirecount)issues.push(`${s} 超过 ${q.maxwirecount} 根`);if(w.area&&(w.area<q.mincrosssection||q.maxcrosssection&&w.area>q.maxcrosssection))issues.push(`${w.no} 在 ${s} 截面积超出图样范围`)}
 const cab=P.cabinet==='RIT.8885000'?'RIT.8885000 同尺寸参考宏 · 原 BOM 为仿威图':P.cabinet==='RIT.8886000'?'RIT.8886000 三维宏':`${P.w} × ${P.h} × ${P.d} mm · 待选型`;
 info('EPLAN 2027 · 部件与接线点',`<p>EPLAN 部件 ${total} / ${P.items.length} 件　图样定位 ${pinsUsed} / ${P.wires.length*2} 个线端</p><p>柜体 ${cab}　导线 ${P.wires.filter(w=>!wireStock[w.article]).length} 根未绑定线材部件，${P.wires.filter(w=>!w.area).length} 根截面待核。</p><p>${P.code==='PLC'?'DC1 正负分支未分配到 TB2 实体端子，继电器接线请核对端子图样。':''}其余外观和端点按尺寸示意。图样列为该型号可读点数。${esc([...new Set(issues)].join('，'))}</p><p><button onclick="onlyParts=!onlyParts;$('dialog').close();sceneDraw()">${onlyParts?'恢复完整预览':'仅显示已绑定部件和线材'}</button>　仅影响 3D 预览，筛选后仅显示已选线材且两端都有图样的线</p><div class="listbox"><table><thead><tr><th>部件号 / 型号</th><th>数量</th><th>模型</th><th>图样</th><th>位号</th></tr></thead><tbody>${[...rows.values()].map(([m,t,s,n])=>`<tr><td>${esc(m)}</td><td>${t.length}</td><td>${s}</td><td>${n||'—'}</td><td>${esc(t.join(' '))}</td></tr>`).join('')}</tbody></table></div>`,null,'',true)
}
