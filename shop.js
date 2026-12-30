function loadSort(i=0){onlyParts=false;let p=copy(examples[i]);if(!i)upgradePLC(p);p.route3d=true;$('visible').checked=true;$('length').value=575;$('angle').value=125;$('opacity').value=100;reset(p);$('status').textContent=p.title+' · '+p.items.length+' 个部件 · '+p.wires.length+' 根演示接线'}
function samples(){info('添加样例柜体',sampleCards()+'<p>所选柜体将加入当前项目，保留已有柜体。</p>',null,'',true)}
function applyPlan(batch,init,label){
 if(init){P.wires.push(...batch);draw();return}
 if(!batch.length){$('visible').checked=true;draw();$('status').textContent='没有可新增的接线 · 已保留现有导线';return}
 startWires(batch,label)
}
function restoreNet(init=false,include=()=>true,label='一键接线'){
 const batch=[],pairs=new Set(P.wires.map(pairKey)),numbers=new Set(P.wires.map(w=>w.no));let n=1;
 for(const w of P.links||[]){
  if(!include(w)||pairs.has(pairKey(w))||![w.a,w.b].every(s=>{let [id,p]=s.split(':');return get(id)&&pins(get(id)).includes(p)}))continue;
  let v=copy(w);while(!v.no||numbers.has(v.no))v.no='R'+n++;
  numbers.add(v.no);pairs.add(pairKey(v));batch.push(v)
 }
 applyPlan(batch,init,label)
}
function linkedRename(old,v){let endpoint=t=>t===old?v:t.startsWith(old+':')?v+t.slice(old.length):t;for(let w of P.links||[]){w.a=endpoint(w.a);w.b=endpoint(w.b)}for(let row of P.io||[]){row[0]=endpoint(row[0]);row[2]=endpoint(row[2])}for(let row of P.terminals||[])for(let j of [0,1,2])row[j]=endpoint(row[j])}
function jobData(){let job=copy(P);job.wires.forEach((w,i)=>{w.path=route(w);w.space=wireSpace(w,i)});return job}
function cut(w){let a=route(w),n=0;for(let j=1;j<a.length;j++){let [x,y,f]=a[j-1],[u,v,g]=a[j];n+=f===g?Math.abs(x-u)+Math.abs(y-v):P.d+(P.hinge??250)}return Math.ceil((n*(1+(P.reserve??10)/100)+2*(P.tail??60))/10)*10}
function schedule(){let lengths=P.wires.map(cut);info('导线下线与型材统计',`<div id="cut"><div class="row">${[['reserve','余量 %',10,100],['tail','每端留长 mm',60,1000],['hinge','跨面附加 mm',250,3000]].map(([k,s,v,max])=>`<label>${s}<input type="number" id="set${k}" min="0" max="${max}" value="${P[k]??v}"></label>`).join('')}<button onclick="applyCut()">重新计算</button></div><div class="row">${[['导线',lengths.reduce((a,b)=>a+b,0)],['导轨',barTotal(17)],['线槽',barTotal(18)]].map(([n,v])=>`<div class="tile">${n}<b>${(v/1000).toFixed(2)} m</b></div>`).join('')}</div><small>按线槽路径估算，跨面另计柜深，向上取整至 10 mm。柜外段未计。点行可查看导线流动走向。</small><input id="findwire" placeholder="输入位号、编号或功能筛选" oninput="document.querySelectorAll('#cut tbody tr').forEach(t=>t.hidden=!t.textContent.toLowerCase().includes(this.value.toLowerCase()))"><div class="listbox"><table><thead><tr>${['编号','线号','起点','终点','用途','mm²','估长 mm','操作'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${P.wires.map((w,i)=>`<tr onclick="$('dialog').close();flowFromList(${i})">${[w.no,w.net||'—',w.a,w.b,w.fn||'—',w.area||'待核',lengths[i]].map(t=>`<td>${esc(t)}</td>`).join('')}<td><button onclick="event.stopPropagation();$('dialog').close();editWire(${i})">编辑</button></td></tr>`).join('')}</tbody></table></div></div>`,null,'',true)}
function barTotal(k){return P.items.filter(d=>d.k===k).reduce((n,d)=>n+Math.max(d.w,d.h),0)}
function applyCut(){let ids=['tail','reserve','hinge'];if(!ids.every(k=>$('set'+k).value!==''&&$('set'+k).checkValidity()))return alert('请检查余量、留长和跨面附加值');record();for(let k of ids)P[k]=+$('set'+k).value;$('dialog').close();schedule()}
let focusWire=-1;
function traceWire(i){wiring=false;routing=false;focusWire=i;let w=P.wires[i];face=point(w.a)[2]===6||point(w.b)[2]===6?0:point(w.a)[2]>2?point(w.a)[2]:point(w.b)[2]>2?point(w.b)[2]:0;sel=-1;$('visible').checked=true;draw();$('status').textContent=`${w.no}　${w.a} → ${w.b}　估长 ${cut(w)} mm　Esc 恢复`;if(view===2){view=1;draw()}}

function useWirePart(nr){let r=wireStock[nr];if(r){$('gauge').value=r.area;$('paint').value=r.color}}
function editWire(i){let w=P.wires[i];info('编辑导线 · '+w.no,`<div>${esc(w.a)} → ${esc(w.b)}　　估长 ${cut(w)} mm</div><br><div class="row"><label>编号<input id="refno" maxlength="20" value="${esc(w.no)}"></label><label>线号<input id="potential" maxlength="22" value="${esc(w.net||'')}"></label></div><label>功能<input id="purpose" maxlength="20" value="${esc(w.fn||'')}"></label><label>EPLAN 2027 单芯线 · LAPP Multi-Standard SC 2.2<select id="wireArticle" onchange="useWirePart(this.value)"><option value="">自定义 / 待核</option>${Object.entries(wireStock).map(([nr,r])=>`<option value="${nr}" ${w.article===nr?'selected':''}>${nr}　${r.area} mm²　${r.code}　外径 ${r.diameter} mm</option>`).join('')}</select></label><div class="row"><label>截面积 mm²（0 待核）<input id="gauge" oninput="$('wireArticle').value=''" type="number" min="0" max="500" step="0.01" value="${w.area}"></label><label>线色<input id="paint" oninput="$('wireArticle').value=''" type="color" value="${w.color}"></label></div><button onclick="$('dialog').close();traceWire(${i})">定位并拖线</button> ${w.manual?`<button onclick="$('dialog').close();resetRoute(${i})">恢复自动走线</button>`:''} <button class="danger" onclick="record();focusWire=-1;P.wires.splice(${i},1);$('dialog').close();draw()">移除此线</button>`,()=>{let no=$('refno').value.trim();if(!no||P.wires.some(q=>q!==w&&q.no===no)||!$('gauge').checkValidity()){alert('编号不能为空或重复，请检查线径');return false}record();if($('wireArticle').value)w.article=$('wireArticle').value;else delete w.article;Object.assign(w,{no,net:$('potential').value,fn:$('purpose').value,area:+$('gauge').value,color:$('paint').value});draw()},'保存',true)}
async function pdfBook(){let btn=$('pdfBtn');if(!P.items.length)return info('暂时无法出图','请先添加器件');btn.disabled=true;btn.textContent='排版中…';try{let r=await api().pdf(jobData());if(r.cancelled)return;if(r.error)return info('生成失败',r.error);info('PDF 与工程清单已生成',`<b>${r.count} 页设计复核稿　·　含制图自查表</b><p>${esc(r.path)}</p><div class="row"><button class="primary" onclick="api().document('pdf')">查看 PDF</button><button onclick="api().document('xlsx')">打开 Excel</button><button onclick="api().folder()">输出目录</button></div><p>出图自查.csv、制图规则.json 和接线点核验.csv 已保存。导线长度为估算，线径和端子仍需复核。</p>`,null,'',true)}catch(e){info('生成失败',String(e))}finally{btn.disabled=false;btn.textContent='生成 PDF'}}
const images=Object.fromEntries(Object.entries(photos).map(([key,v])=>[key,URL.createObjectURL(new Blob([Uint8Array.from(atob(v.split(',')[1]),x=>x.charCodeAt(0))],{type:'image/png'}))]));
function artwork(d){if(!d.art||!Object.hasOwn(photos,d.art))return '';return `<image width="${d.w}" height="${d.h}" preserveAspectRatio="none" href="${images[d.art]}"/>`}

function issueDrawing(native){return native?generate():pdfBook()}

function flowFromList(i){
 const w=P.wires[i];if(!w)return;
 const [a,b]=[point(w.a)[2],point(w.b)[2]];
 wiring=routing=false;focusWire=-1;flowWire=null;onlyParts=false;$('visible').checked=true;
 face=a===b?a:0;zoom=1;dx=dy=0;showFlow(w);studioMode('all')
}

async function savePlate(){
 if(!P.items.some(d=>d.f===1))return info('安装板为空','请先放置安装板部件。');
 try{const path=await api().plate_png(copy(P));if(path)info('高清安装板已保存',esc(path),()=>api().folder(),'打开目录')}
 catch(e){info('导出失败',esc(String(e)))}
}
