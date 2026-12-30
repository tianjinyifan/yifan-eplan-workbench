// All sources use the same review queue. An assistant cannot commit edits.
let assistant=null;
function signature(){return JSON.stringify([P.title,P.items,P.wires,P.io])}
function snapshot(){return {title:P.title,request:assistant.request,devices:P.items.filter(d=>pins(d).length).map(d=>({id:d.id,name:d.name,model:d.model,ports:pins(d)})),connections:P.wires.map(w=>[w.a,w.b,w.net||'']),io:P.io||[],notes:P.notes||[]}}
function aiStatus(t){if($('aiStatus'))$('aiStatus').textContent=t;if(!$('dialog').open&&!wiringJob)$('status').textContent=t}
function pairKey(w){return [w.a,w.b].sort().join('|')}
function checkedRows(wires,source){
 if(assistant.rows.length+wires?.length>2000)throw Error('请先处理已有建议');
 if(!Array.isArray(wires)||!wires.length||wires.length>500)throw Error('请一次提交 1 至 500 条建议');
 const used=new Set(P.wires.map(pairKey)),queued=new Set(assistant.rows.filter(r=>!r.error).map(r=>pairKey(r.w))),pinsUsed=new Map();
 for(let w of [...P.wires,...assistant.rows.filter(r=>!r.error).map(r=>r.w)])for(let q of [w.a,w.b])pinsUsed.set(q,w.net||'');
 const allowed=new Set(P.items.flatMap(d=>pins(d).map(n=>d.id+':'+n)));
 for(let raw of wires){
  let {a,b,fn='',net='',color='#2870b9',area=0}=raw||{};
  let w={a:String(a??'').trim(),b:String(b??'').trim(),fn:String(fn).slice(0,50),net:String(net).slice(0,32),color:String(color),area:Number(area)};
  let key=pairKey(w),error='',warn=[];
  if(!allowed.has(w.a)||!allowed.has(w.b))error='端点不存在';else if(w.a===w.b)error='同一端点';else if(used.has(key))error='已接';else if(queued.has(key))error='建议重复';else if(!/^#[\da-f]{6}$/i.test(w.color)||!Number.isFinite(w.area)||w.area<0||w.area>500)error='线色或线径无效';
  if(!error){
   for(let q of [w.a,w.b]){
    if(pinsUsed.has(q)){if(w.net&&pinsUsed.get(q)&&pinsUsed.get(q)!==w.net){error='同端点线号冲突';break}warn.push('共端待核')}
   }
   if(!error){queued.add(key);for(let q of [w.a,w.b])pinsUsed.set(q,w.net);if(!w.area)warn.push('线径待核')}
  }
  assistant.rows.push({w,source,error,warn:[...new Set(warn)].join(' · '),selected:false});
 }
}
function renderRows(){
 shareLabel();let el=$('review');if(!el||!assistant)return;
 let rows=assistant.rows;el.hidden=!rows.length;$('reviewBody').innerHTML=rows.map(({w,source,error,warn,selected},i)=>`<tr data-row="${i}"><td><input type="checkbox" ${error?'disabled':''} ${selected?'checked':''} onchange="assistant.rows[${i}].selected=this.checked;aiCount()"></td><td class="${error?'fail':warn?'warn':''}">${esc(error||warn||'新增')}</td><td>${esc(w.a)} → ${esc(w.b)}</td><td>${esc(w.net)}　${esc(w.fn)}</td><td>${error?'—':`<b style="color:${w.color}">━</b> ${w.area||'待核'} / ${cut(w)}`}</td><td>${source}</td></tr>`).join('');filterReview();aiCount();
}
function aiCount(){let r=assistant.rows,n=r.filter(x=>x.selected).length;$('aiSummary').textContent=`建议 ${r.length}　可新增 ${r.filter(x=>!x.error).length}　选中 ${n}`;shareLabel()}
function filterReview(){let q=$('reviewFilter').value.toLowerCase();for(let t of $('reviewBody').rows)t.hidden=!t.textContent.toLowerCase().includes(q)}
function chooseReview(v){for(let t of $('reviewBody').rows){let r=assistant.rows[+t.dataset.row];if(!r.error&&!t.hidden)r.selected=v}renderRows()}
function endAssistant(){let a=assistant;if(!a)return;assistant=null;clearInterval(a.timer);if(a.key)api().end_wiring();shareLabel()}
function commitReview(){
 const a=assistant;if(!a||wiringJob)return;
 if(a.sig!==signature())return aiStatus('当前项目有变化，请重新读取。');
 const rows=a.rows.filter(r=>r.selected&&!r.error);if(!rows.length)return;
 let n=1,used=new Set(P.wires.map(w=>w.no));
 let batch=rows.map(r=>{let no;do{no='W'+String(n++).padStart(3,'0')}while(used.has(no));return {...r.w,no,source:r.source}});
 startWires(batch,'AI 接线 · 已选建议')
}
function runAIWiring(){
 if(wiringJob)return;
 const status=t=>$('status').textContent=t;
 if(assistant&&assistant.sig!==signature()){
  endAssistant();return status('项目已更改，旧建议已失效，请重新共享。')
 }
 prepareAssistant();
 if(assistant.rows.length){
  if(!assistant.rows.some(r=>r.selected&&!r.error))return status('没有可执行的建议，请在 AI 共享中核对并勾选。');
  return commitReview()
 }
 if(assistant.key||assistant.starting)return status('正在等待 AI 返回接线建议，收到后再点击 AI 接线。');
 if(P.links?.length)return restoreNet(false,()=>true,'AI 接线 · 本机参考表');
 status('暂无接线建议，请先通过 AI 共享发送项目或导入建议。')
}
function pasteWires(){try{let data=JSON.parse($('returned').value.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));checkedRows(data.wires??data,'粘贴');renderRows();$('returned').value='';$('pastePanel').open=false;aiStatus('已导入，请核对建议，关闭窗口后点击 AI 接线。')}catch(e){aiStatus('请粘贴 JSON 数组或包含 wires 的对象。'+e.message)}}
function sharePrompt(web=false){
 const a=assistant;
 const task=`请为天津益帆Eplan工作台项目「${P.title}」补充接线。${a.request}`;
 const rules='只使用项目已有的位号和端口，保留现有接线，避免重复。端口不明确时请先询问。未知截面积填 0，保护及安全回路需人工复核。';
 if(web)return `${task}\n${rules}\n请仅返回 JSON 对象，wires 数组每项含 a、b（位号:端口）、fn（用途）、net（线号）、color（#RRGGBB）、area（平方毫米），每批不超过 500 根。\n项目数据：${JSON.stringify(snapshot())}`;
 return `请为「${P.title}」补充接线：${a.request}
有 eplan-wiring 时，读取会话 ${a.key}，提交接线建议。否则在 PowerShell 读取以下连接文件，按其中说明操作：
Get-Content -LiteralPath (Join-Path $env:LOCALAPPDATA 'YifanCommunity/sessions/${a.key}/connection.json') -Raw -Encoding UTF8
保留已有线，不确定先问，完成后报告实际提交条数。`
}
async function copySharePrompt(web=false){
 const a=assistant;if(!a?.key)return;
 const text=sharePrompt(web);if($('promptText'))$('promptText').value=text;
 let ok=false;try{ok=await api().copy_ai_prompt(text)}catch{}
 if(a!==assistant||!a.key)return;
 if(!ok&&$('promptText')){$('promptText').closest('details').open=true;$('promptText').focus();$('promptText').select()}
 aiStatus(ok?'已复制'+(web?'含项目数据的网页 AI 说明':'接线说明')+'，到 AI 对话框按 Ctrl+V 发送即可。':'复制失败，请选中下方说明按 Ctrl+C。')
}
function shareLabel(){
 if($('shareBtn'))$('shareBtn').textContent=assistant?.key?'停止共享':'共享并复制';
 if($('promptBox'))$('promptBox').hidden=!assistant?.key;
 if($('copyShared'))$('copyShared').hidden=!assistant?.key;
 if($('copyWebShare'))$('copyWebShare').disabled=!assistant?.key;
 $('aiLink').textContent=assistant?.key?'AI 共享中':'AI 共享';$('aiLink').classList.toggle('sharing',!!assistant?.key);
 const n=assistant?.rows.filter(r=>r.selected&&!r.error).length||0;
 $('aiBtn').textContent=n?`✦ AI 接线 (${n})`:'✦ AI 接线';
}
async function toggleShare(){
 const a=assistant;if(!a||a.starting)return;
 if(a.key){clearInterval(a.timer);a.key=null;shareLabel();await api().end_wiring();aiStatus('已停止共享，保留待审建议。');return}
 if(a.sig!==signature())return aiStatus('项目已改变，请结束会话后重新打开。');
 a.starting=true;a.read=false;if($('request'))$('request').disabled=true;a.request=$('request')?.value.trim()??a.request;
 try{
  const key=await api().begin_wiring(snapshot());if(assistant!==a){await api().end_wiring();return}
  a.key=key;shareLabel();copySharePrompt();
  a.timer=setInterval(async()=>{
   if(assistant!==a||a.busy||a.key!==key)return;
   if(a.sig!==signature()){await toggleShare();aiStatus('项目已改变，已自动停止共享。请重新打开 AI 共享。');return}
   a.busy=true;
   try{let data=await api().wiring_batches(key,a.seen);if(assistant!==a||a.key!==key)return;
    if(data.error){clearInterval(a.timer);a.key=null;shareLabel();aiStatus(data.error);return}
    if(data.read&&!a.read){a.read=true;shareLabel();aiStatus('AI 已读取项目，等待建议。')}
    if(data.id){a.read=true;a.seen.push(data.id);checkedRows(data.wires,'AI');renderRows();aiStatus('已收到 AI 建议，请在 AI 共享中核对并勾选');shareLabel()}
   }catch(e){aiStatus(String(e))}finally{a.busy=false}
  },1200)
 }catch(e){aiStatus(String(e))}finally{a.starting=false;if($('request'))$('request').disabled=false}
}
async function showConfig(){let el=$('clientConfig');if(el)el.value=await api().mcp_config()}
function saveQueue(){P.wiringReview={request:assistant.request,rows:assistant.rows.map(r=>r.w)};save();delete P.wiringReview}
function prepareAssistant(){
 if(assistant&&assistant.sig!==signature())endAssistant();
 assistant??={sig:signature(),rows:[],seen:[],request:P.station?'四个工位独立启停，SA1 总使能，SB1 至 SB4 分别控制各工位，PLC 通过中间继电器控制接触器和指示灯，接入接触器反馈，补全主回路和控制回路。':'根据现有器件与 I/O 分配补充缺失连接，保留已有导线，未明确的端点先询问。'};
 if(P.wiringReview){assistant.request=P.wiringReview.request;if(P.wiringReview.rows?.length)checkedRows(P.wiringReview.rows,'已保存');delete P.wiringReview}
 }
function openConnection(){
 prepareAssistant();
 info('AI 共享 · '+P.title,`<div id="assist" class="aiConnect">
 <small class="sharePrivacy">共享后，同一账户的本机工具可读取当前柜体和接线数据，可能传至模型服务。关闭弹窗后仍共享，最长 2 小时。</small>
 <b>接线要求</b><textarea id="request" oninput="assistant.request=this.value;if(assistant.key)toggleShare()">${esc(assistant.request)}</textarea>
 <div class="row shareActions"><button class="primary" id="shareBtn" onclick="toggleShare()">${assistant.key?'停止共享':'共享并复制'}</button><button id="copyShared" ${assistant.key?'':'hidden'} onclick="copySharePrompt()">复制给 AI</button></div>
 <div id="aiStatus">${assistant.key?(assistant.read?'客户端已读取项目':'已开启共享，等待客户端读取'):'共享已关闭'}</div>
 <div id="promptBox" ${assistant.key?'':'hidden'}><details><summary>查看说明</summary><textarea id="promptText" readonly rows="3">${assistant.key?esc(sharePrompt()):''}</textarea></details></div>
 <details id="advancedShare"><summary>更多</summary><div class="row"><button onclick="$('importAI').click()">导入建议文件</button><input hidden id="importAI" type="file" accept=".json,application/json" onchange="importSuggestions(this)"><button id="copyWebShare" onclick="copySharePrompt(true)" ${assistant.key?'':'disabled'}>复制网页版说明</button></div>
 <details id="clientSetup" ontoggle="if(this.open)showConfig()"><summary>通用 MCP · 本机 stdio 客户端</summary><small>将下方 eplan-wiring 服务加入客户端。开启共享后，请 AI 调用 wiring_get_project 读取项目，再用 wiring_connect 提交接线建议。</small><textarea id="clientConfig" readonly rows="7"></textarea></details>
 <details><summary>命令行 · 可运行本机命令的 AI</summary><small>在源码目录使用虚拟环境的 Python 运行 wiring_cli.py list 和 wiring_cli.py read。提交时运行 wiring_cli.py submit --session &lt;会话码&gt;，通过标准输入传入 JSON 数组。</small></details>
 <details><summary>JSON 文件 · 网页及其他 AI</summary><small>导出本项目的接线任务文件，交给所选 AI 处理。返回的 JSON 文件可用上方「导入接线建议」导入。无需开启共享。</small><button onclick="exportRequest()">导出任务文件</button></details>
 <details id="pastePanel"><summary>粘贴接线建议</summary><textarea id="returned" placeholder='{"wires":[{"a":"CPU:Q0.0","b":"KA1:A1","fn":"控制"}]}'></textarea><button onclick="pasteWires()">导入建议</button></details></details>
 <div id="review" hidden><div class="row"><b id="aiSummary"></b><span class="sp"></span><input id="reviewFilter" placeholder="筛选位号、用途、状态" oninput="filterReview()"><button onclick="chooseReview(true)">选中筛选结果</button><button onclick="chooseReview(false)">取消选择</button></div>
 <div class="listbox"><table><thead><tr><th>采纳</th><th>检查</th><th>连接端点</th><th>线号 / 功能</th><th>mm² / 估长 mm</th><th>来源</th></tr></thead><tbody id="reviewBody"></tbody></table></div><div class="row"><small>关闭窗口后点击工具栏「AI 接线」绘制已选建议。请先勾选要应用的建议。电压、保护、共端容量、线径须人工复核。</small><span class="sp"></span><button onclick="assistant.rows=[];renderRows()">清空建议</button></div></div></div>`,null,'',true);setupChatWindow();renderRows();
 if(!window.pywebview?.api){
  $('shareBtn').hidden=true;$('clientSetup').hidden=true;
  $('advancedShare').open=true;$('copyWebShare').hidden=true;
  $('advancedShare').querySelectorAll('details:not(#pastePanel)').forEach(el=>el.hidden=true);
  aiStatus('浏览器预览支持导入和粘贴建议。启动桌面版即可共享项目。')
 }
}
async function exportRequest(){try{let path=await api().export_ai_request(snapshot());if(!path)return;aiStatus('已保存至 '+path);await api().folder()}catch(e){aiStatus(String(e))}}
async function importSuggestions(input){
 const file=input.files[0],a=assistant;if(!file)return;
 try{if(file.size>2000000)throw Error('文件过大，请分批导入');let s=await file.text();if(assistant!==a||!$('returned'))return;$('returned').value=s;pasteWires()}catch(e){aiStatus(String(e))}finally{input.value=''}
}
