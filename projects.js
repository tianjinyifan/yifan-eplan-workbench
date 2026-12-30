// 每个柜体保持原来的单柜数据格式。视图状态、撤销栈和追线效果不写入文件。
let project={name:'示例项目',active:0,cabinets:[]},undoStacks=new Map(),flowWire=null,savedProject='';
const sampleDefs=[['1200 PLC 柜',800,1800,500],['配电箱',500,650,220]];
function sampleCards(){return `<div class="gallery">${sampleDefs.map(([name,w,h,d],i)=>`<button onclick="addSample(${i})"><b>${name}</b><small>${w} × ${h} × ${d} mm</small></button>`).join('')}</div>`}
function projectData(){if(project.active>=0)project.cabinets[project.active]=P;return {format:'YF-project-1',...project}}
function fingerprint(){let {name,cabinets}=projectData();return JSON.stringify([name,cabinets])}
function mayLeave(){return !savedProject||fingerprint()===savedProject||confirm('项目有未保存的修改。继续将放弃这些修改，是否继续？')}
function home(){
 $('home').hidden=false;$('home').innerHTML=`<div class="welcome"><img src="yf.png" width="58"><h1>天津益帆Eplan工作台</h1><p>项目管理　/　电气设计与三维布局</p><div class="row"><button class="primary" onclick="newProject()">＋ 新建项目</button><button onclick="openProject()">打开项目</button></div><h3>从样例开始</h3>${sampleCards()}<button class="guide" hidden>查看制图规则 PDF　↗</button></div>`;
 for(let el of document.querySelectorAll('header,nav,main,footer'))el.inert=true
}
function leaveHome(){ $('home').hidden=true;$('home').replaceChildren();for(let el of document.querySelectorAll('header,nav,main,footer'))el.inert=false }
function newProject(){
 info('新建项目','<label>项目名称<input id="projectName" maxlength="60" placeholder="例如　物料搬运生产线"></label><small>创建后可从左侧项目树添加多个柜体。</small>',()=>{
 const name=$('projectName').value.trim();if(!name){$('projectName').focus();return false}if(!mayLeave())return false;
 restoreProject({format:'YF-project-1',name,active:-1,cabinets:[]});savedProject='new';
 },'创建项目',true);$('projectName').focus()
}
function restoreProject(data){
 if(wiringJob||drag)return;
 leaveHome();project=data.format==='YF-project-1'?data:{name:data.title||'导入项目',active:0,cabinets:[data]};undoStacks.clear();activate(project.active,true);savedProject=fingerprint()
}
function activate(i,initial=false){
 if(wiringJob||drag)return;
 if(!initial&&i===project.active)return;
 if(!initial&&project.active>=0){projectData();undoStacks.set(P,historyList)}
 project.active=i;const empty=i<0;$('left').classList.remove('hide');
 document.body.classList.toggle('emptyProject',empty);
 for(const el of document.querySelectorAll('nav,section.pane,main>section,footer,#left>:not(#tree),#title,#go,#pdfBtn,#ruleBtn,#undoBtn'))el.inert=empty;
 $('emptyProject').hidden=!empty;$('pinPop').hidePopover();$('partPop').hidePopover();$('a').value=$('b').value='';
 historyList=[];P=null;onlyParts=false;view=1;$('opacity').value=100;$('visible').checked=true;$('angle').value=125;
 reset(empty?blank():project.cabinets[i]);historyList=undoStacks.get(P)||[];face=P.items.length?0:1;if(P.title==='1200 PLC 柜'&&P.items.some(d=>d.f===6)){zoom=1.19;dy=185}$('length').value=Math.min(575,size(1)[0]-20);draw();resetCam();
 if(empty){$('title').value='请新建柜体';$('emptyName').textContent=project.name}
 else $('cabList').querySelector('.current')?.scrollIntoView({block:'nearest'})
}
function renderTree(){
 const {name,active,cabinets}=projectData();let key=JSON.stringify([name,active,cabinets.map(p=>[p.title,p.w,p.h,p.d])]);if($('tree').dataset.key===key)return;
 $('tree').dataset.key=key;$('rootName').textContent=name;$('rootName').title=name+' · 重命名项目';$('cabCount').textContent=cabinets.length;
 $('cabList').innerHTML=cabinets.map((c,i)=>`<button class="${i===active?'current':''}" onclick="activate(${i})" title="${esc(c.title)}"><b>${String(i+1).padStart(2,'0')}　${esc(c.title)}</b><small>${c.w} × ${c.h} × ${c.d} mm</small></button>`).join('');$('cabManage').hidden=active<0
}
function renameProject(){info('项目名称',`<input id="projectName" maxlength="60" value="${esc(project.name)}">`,()=>{const name=$('projectName').value.trim();if(!name)return false;project.name=name;renderTree();$('emptyName').textContent=name},'保存',true)}
function uniqueTitle(name){let t=name,n=2;while(project.cabinets.some(c=>c.title===t))t=name+' '+n++;return t}
function insertCabinet(c){
 projectData();c.title=uniqueTitle(c.title);const names=project.cabinets.map(v=>v.rules?.location||v.location||'CAB01');let n=1;while(names.includes('CAB'+String(n).padStart(2,'0')))n++;
 c.location='CAB'+String(n).padStart(2,'0');if(c.rules){c.rules.location=c.location;c.rules.door='DOOR'+String(n).padStart(2,'0')}
 project.cabinets.push(c);activate(project.cabinets.length-1)
}
function addSample(i){if($('dialog').open)$('dialog').close();if(!$('home').hidden)restoreProject({format:'YF-project-1',name:'示例项目',active:-1,cabinets:[]});let [title,w,h,d]=sampleDefs[i];insertCabinet({...(!i?upgradePLC(copy(examples[0])):{...blank(),enclosure:'wall'}),title,w,h,d,route3d:true})}
function newCabinet(){
 info('新建柜体',`<label>柜体名称<input id="cabName" maxlength="48" value="${uniqueTitle('控制柜')}"></label><label>柜体形式<select id="cabKind" style="width:100%"><option value="floor">落地柜</option><option value="wall">壁挂配电箱</option>${macroOptions()}</select></label><div class="row">${['宽','高','深'].map((t,i)=>`<label>${t} mm<input id="cab${i}" type="number" min="150" max="5000" value="${sampleDefs[0][i+1]}"></label>`).join('')}</div><small>尺寸范围 150 – 5000 mm，初始为空柜。</small>`,()=>{
 const title=$('cabName').value.trim(),dims=[0,1,2].map(i=>+$('cab'+i).value);if(!title||dims.some(v=>!Number.isInteger(v)||v<150||v>5000)){alert('请填写名称和有效的整数尺寸');return false}
 let [w,h,d]=dims;insertCabinet({...blank(),w,h,d,title,...shellFields($('cabKind').value),route3d:true})
 },'添加柜体',true);$('cabKind').onchange=()=>{let n=$('cabKind').selectedIndex,[name,...dims]=sampleDefs[n===1?1:0];if(n>1)dims=boxes[$('cabKind').value];dims.forEach((v,i)=>$('cab'+i).disabled=n>1);dims.forEach((v,i)=>$('cab'+i).value=v);if(/^(控制柜|配电箱)( \d+)?$/.test($('cabName').value))$('cabName').value=uniqueTitle(n===1?name:'控制柜')}
}
function deleteCabinet(){if(!confirm(`移除「${P.title}」及其全部接线？此操作无法撤销。`))return;let i=project.active;undoStacks.delete(P);project.cabinets.splice(i,1);activate(Math.min(i,project.cabinets.length-1),true)}
async function save(){let data=copy(projectData()),mark=fingerprint();let result=await api().save(data);if(result){if(result.startsWith('已保存'))savedProject=mark;$('status').textContent=result;if(project.active<0)info('保存项目',result)}}
async function openProject(){let p=await api().load();if(p?.error)return info('打开失败',p.error);if(p&&mayLeave())restoreProject(p)}
function showFlow(w){flowWire=flowWire===w?null:w;sel=-1;draw()}
function leftPane(open,libraryFocus=false){$('left').classList.toggle('hide',!open);$('collapseLeft').setAttribute('aria-expanded',String(open));if(open&&libraryFocus)$('libSearch').focus();requestAnimationFrame(()=>{flat();sceneDraw()})}
