let resetCam=()=>{},studioMode=()=>{},doorSlide=()=>{},swingDoor=()=>{},saveRender=()=>{};
function toggleDucts(){
 const b=$('duct3'),hidden=b.classList.toggle('on');b.textContent=hidden?'显示线槽':'隐藏线槽';b.setAttribute('aria-pressed',String(hidden));sceneDraw()
}


function init3D(){
const T=THREE,host=$('render'),renderer=new T.WebGLRenderer({alpha:true,antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(25,1,5,90000),ctrl=new T.OrbitControls(cam,renderer.domElement);
ctrl.mouseButtons.MIDDLE=T.MOUSE.PAN;ctrl.screenSpacePanning=true;
renderer.domElement.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
host.appendChild(renderer.domElement);renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const render=()=>renderer.render(scene,cam);ctrl.addEventListener('change',render);
const dotCanvas=document.createElement('canvas');dotCanvas.width=dotCanvas.height=64;
const dotCtx=dotCanvas.getContext('2d');
for(const [r,fill] of [[31,'#fffbe7'],[23,'#ff980b']]){dotCtx.fillStyle=fill;dotCtx.beginPath();dotCtx.arc(32,32,r,0,Math.PI*2);dotCtx.fill()}
const dotMap=new T.CanvasTexture(dotCanvas);dotMap.encoding=T.sRGBEncoding;
const dotMaterial=new T.SpriteMaterial({map:dotMap,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
let pulseFrame=0,trail=null;
function animateFlow(time){
 pulseFrame=0;if(!trail||trail.wire!==flowWire||view===0||!$('visible').checked)return;
 const {curve,dots}=trail,units=2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,host.clientHeight);
 for(let i=0;i<dots.length;i++){
  const dot=dots[i],t=(time/Math.max(750,620*dots.length)+i/dots.length)%1;
  dot.position.copy(curve.getPoint(t));dot.scale.setScalar(6.8*units*cam.position.distanceTo(dot.position));
 }
 render();pulseFrame=requestAnimationFrame(animateFlow)
}
const model=new T.Group();scene.add(model);const S=createStudio(T,renderer,scene);
const cube=new T.BoxGeometry(),tex=new Map(),wireCache=new Map();
const geometry=new Map(),pickable=[],natural=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.15,roughness:.57,envMapIntensity:.33}),highlight=S.paint('#ffb536'),skin=natural.clone();
let mode='all',prior=null,angleMode=1,needFit=true,grounded=false,manual=false;
ctrl.addEventListener('start',()=>manual=true);
let down;
renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
renderer.domElement.addEventListener('pointerup',e=>{
if(e.button!==0||wiringJob||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
let r=host.getBoundingClientRect(),ray=new T.Raycaster();
ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),cam);
let hit=ray.intersectObjects(pickable)[0];if(hit?.object.userData.wire&&!routing&&!wiring&&focusWire<0){showFlow(hit.object.userData.wire);return}
if(flowWire){flowWire=null;draw()}
if(hit&&hit.object.userData.index!==undefined){sel=hit.object.userData.index;draw();$('status').textContent='已选 '+P.items[sel].id+' · 点击上方编辑按钮修改属性'}
});
async function decode(){
 for(let [name,b64] of Object.entries(meshes)){if(geometry.has(name))continue;
  const bytes=Uint8Array.from(atob(b64),v=>v.charCodeAt(0)),stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const values=new Float32Array(await new Response(stream).arrayBuffer()),g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(values,6);
  g.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));g.setAttribute('color',new T.InterleavedBufferAttribute(buf,3,3));for(let i=3;i<values.length;i+=6){let [red,green,blue]=[values[i],values[i+1],values[i+2]];
 if(['shell','door','shell5','door5'].includes(name)){let a=Math.min(.86,Math.max(red,green,blue));values[i]=a*.98;values[i+1]=a;values[i+2]=a*1.01}
 else if(name.startsWith('RIT.880075')||name==='RIT.2313150'){let a=(red+green+blue)/3*.27+.62;values[i]=a*.95;values[i+1]=a;values[i+2]=a*1.04}
 for(let j=i;j<i+3;j++)values[j]=Math.pow(values[j],2.2)}g.computeVertexNormals();g.computeBoundingBox();geometry.set(name,g);
 }
 sceneDraw();window.meshReady=geometry.size;
}
let decoding=decode();window.decodeAdded=()=>decoding=decoding.then(decode);decoding.catch(e=>$('status').textContent='本地模型加载失败 '+e);
function mat(c,alpha=1){return S.paint(c,alpha)}
function box(group,x,y,z,w,h,d,color,alpha=1,part){
let m=mat(color,alpha);
if(part){
let key=[part.k,part.art,part.model,P.code,w,h,live.has(part.id),P.on].join();
if(!tex.has(key)){
let img=new Image(),texture=new T.Texture(img);texture.encoding=T.sRGBEncoding;texture.anisotropy=4;img.onload=()=>{texture.needsUpdate=true;render()};
img.src=faceImages[part.model]||(part.art&&images[part.art]&&!(P.on&&part.art==='HMI')?images[part.art]:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.min(w*3,2048)}" height="${Math.min(h*3,2048)}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${art(part)}</svg>`));
tex.set(key,new T.MeshStandardMaterial({map:texture,alphaTest:.2,roughness:.74,envMapIntensity:.21}))}
m=[m,m,m,m,tex.get(key),m]}
let mesh=new T.Mesh(cube,m);mesh.scale.set(w,h,d);mesh.position.set(x+w/2,-y-h/2,z+d/2);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh}
let pending=false;sceneDraw=()=>{if(pending||view===0)return;pending=true;requestAnimationFrame(()=>{
pending=false;if(wiringJob)wiringJob.advance3D=null;for(let obj of model.children)if(obj.isLine)obj.geometry.dispose();model.clear();trail=null;
let {w,h,d}=P,alpha=+$('opacity').value/100;
if(prior!==P){prior=P;mode='all';manual=false;needFit=true;angleMode=1}
const vx5=P.cabinet==='RIT.8885000',suffix=vx5?'5':'',vx=(vx5||P.cabinet==='RIT.8886000')&&geometry.has('door'+suffix)&&geometry.has('shell'+suffix);grounded=P.cabinet||P.enclosure==='floor'||(P.enclosure!=='wall'&&h>=1200);
$('edpAudit').textContent=onlyParts?'仅已绑定':'部件核验';$('edpAudit').classList.toggle('on',onlyParts);
for(let v of ['all','door','plate'])$(v+'3').classList.toggle('on',mode===v);
for(let id of ['angle','toggle3','opacity'])$(id).disabled=mode!=='all';
$('toggle3').textContent=+$('angle').value>1?'关门':'开门';$('degree').textContent=$('angle').value+'°';
pickable.length=0;
let groups=[null,...faces.slice(1).map(()=>new T.Group())],frame=new T.Group();
if(mode==='all')model.add(frame);groups.slice(1).forEach((g,i)=>{if(mode==='all'||i===0&&mode==='plate'||i===1&&mode==='door')model.add(g)});
groups[1].position.set((w-size(1)[0])/2,-(h-size(1)[1])/2,22);groups[2].position.z=d;groups[2].rotation.y=mode==='all'?-$('angle').value*Math.PI/180:0;groups[3].rotation.y=-Math.PI/2;groups[4].position.set(w,0,d);groups[4].rotation.y=Math.PI/2;groups[5].position.set(w,0,-6);groups[5].rotation.y=Math.PI;groups[6].rotation.x=-Math.PI/2;
S.ground(model,w,h,d,grounded,mode);
if(vx)groups[1].position.set(50.5,vx5?-55.5:-56.75,115);
if(vx&&(P.enclosure==="macro"||onlyParts)){skin.opacity=mode==='all'?alpha:1;skin.transparent=skin.opacity<1;skin.depthWrite=!skin.transparent;for(let [o,k] of [[frame,'shell'],[groups[2],'door']]){let v=new T.Mesh(geometry.get(k+suffix),skin);v.castShadow=!skin.transparent;v.receiveShadow=true;o.add(v)}if(mode==='plate')S.panel(groups[1],...size(1))}
else if(!onlyParts){S.panel(groups[1],...size(1));S.shell(frame,groups[2],P,grounded,mode==='all'?alpha:1)}
if(mode==='all'&&alpha>.8)for(let g of [frame,groups[2]])g.traverse(v=>{if(v.isMesh&&!v.material.transparent)pickable.push(v)});
for(let i of order()){let part=P.items[i],{x,y,f,k,w:pw,h:ph}=part,depth=[65,65,82,54,105,105,105,115,55,74,45,30,30,30,32,32,35,8,38][k],color=k===7||k===2?'#242832':k===17?'#c3a96e':k===18?'#c0cacc':k>=4&&k<=6||k===10?'#283d44':'#a8b3b5';
if(onlyParts&&!isBound(part)||!groups[f].parent||(k===18&&$('duct3').classList.contains('on')))continue;
if(($('tag3').classList.contains('on')||sel===i)&&k<17){
 const back=f===2&&mode==='all'&&+$('angle').value>95;
 const ww=Math.min(pw*.98,Math.max(34,part.id.length*12)),hh=Math.min(18,ww*.45),zz=f===2?(back?-54:43):Math.max(part.depth||depth,70)+17;
 S.sticker(groups[f],'tag'+part.id+'_'+(sel===i),x+pw/2,Math.max(hh/2,y-hh*.62),zz,ww,hh,(c,w,h)=>{
 c.fillStyle=sel===i?'#ffb335':'#f7f9fd';c.fillRect(0,0,w,h);c.strokeStyle='#405773';c.lineWidth=9;c.strokeRect(0,0,w,h);c.fillStyle='#102845';c.font='bold '+Math.round(h*.75)+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(part.id,w/2,h*.53,w*.89)},back)
}
let mesh;
const rail=k<17&&P.items.some(r=>r.k===17&&r.f===f&&x+pw*.5>=r.x&&x+pw*.5<=r.x+r.w&&y+ph*.5>=r.y&&y+ph*.5<=r.y+r.h);
if(hasSocket(part)&&!onlyParts)socketModel(T,S,box,groups[f],part,i,rail?15:0,pickable);
let bound=isBound(part)&&geometry.has(part.model);
if(!bound&&buildCustom(T,S,groups[f],part,i,rail?15:0,sel===i,pickable))continue;
if(!bound&&part.model?.startsWith('YF-')&&[2,7,8,9].includes(k)){
 const z=(rail?15:0)+part.depth;
 if(k===7){for(let j=0;j<5;j++)S.block(groups[f],x+4,y+ph-16+j*3,z,pw-8,1.4,2,'#101419');S.block(groups[f],x+4,y+31,z,pw-8,30,1,'#34454c',1)}
 if(k===8&&part.art==='KA')S.block(groups[f],x+1,y+24,z,11,46,6,S.paint('#756581',.42),1);
}
if(!bound&&addCabinetPart(T,S,groups[f],part,i,rail?15:0,sel===i,pickable,live))continue;
if(isBound(part)&&geometry.has(part.model)){
 let g=geometry.get(part.model),sz=g.boundingBox.getSize(new T.Vector3()),cx=x+pw/2,cy=y+ph/2;
 const operator=f===2&&part.model.startsWith('NP2-')&&Object.hasOwn(faceImages,part.model)&&!onlyParts;
 if(operator)g=trimOperator(T,S,part,g);
 mesh=new T.Mesh(g,sel===i?highlight:operator||onlyParts?natural:photoMaterial(T,S,part,g,natural,render));
 if(edp[part.model].roof){
  const skin=S.memo('roofImage'+part.model,()=>{const map=new T.TextureLoader().load(faceImages[part.model],()=>render());map.encoding=T.sRGBEncoding;return new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.25})});
  const plane=S.memo('roofFace'+part.model,()=>new T.PlaneGeometry(pw,part.depth));
  mesh=new T.Mesh(plane,skin);mesh.rotation.x=Math.PI/2;
  const side=new T.Mesh(plane,skin);side.rotation.y=Math.PI/2;mesh.add(side);side.userData.index=i;pickable.push(side)
 }
 if(k>=17){mesh.scale.x=Math.max(pw,ph)/sz.x;if(pw<ph)mesh.rotation.z=Math.PI/2}
 let onRail=k<17&&P.items.some(r=>r.k===17&&r.f===f&&cx>=r.x&&cx<=r.x+r.w&&cy>=r.y&&cy<=r.y+r.h);
 mesh.position.set(cx,-cy,f===2?Math.min(protrusion(part),sz.z/2)-sz.z/2:(edp[part.model].roof?part.depth:sz.z)/2+(onRail?15:0)+(hasSocket(part)&&!onlyParts?33:0));groups[f].add(mesh)
 if(operator||hasSocket(part)&&!onlyParts)detailFront(T,S,groups[f],part,i,pickable,operator?0:mesh.position.z+sz.z/2);
}else{mesh=box(groups[f],x,y,f===2?12:rail?15:0,pw,ph,f===2?5:part.depth||depth,sel===i?'#ffb536':color,1,part);if(f===2&&k!==10&&k!==0)box(groups[f],x+pw*.1,y+ph*.1,-depth,pw*.8,ph*.8,depth,'#30414a')}
mesh.castShadow=mesh.receiveShadow=true;mesh.userData.index=i;pickable.push(mesh)}
model.updateMatrixWorld(true);const usedWires=new Set();
if($('visible').checked)displayWires(true).forEach((w,i)=>{
 if(onlyParts&&(!wireStock[w.article]||![w.a,w.b].every(s=>{let [id,p]=s.split(':');return assignedPin(get(id),p)}))||focusWire>=0&&w!==P.wires[focusWire])return;
 const points=wireSpace(w,i).filter(q=>groups[q[2]].parent).map(([x,y,f,z])=>groups[f].localToWorld(new T.Vector3(x,-y,z))).filter((v,j,a)=>!j||v.distanceTo(a[j-1])>.05);
 if(points.length<2)return;
 const growing=wiringJob&&w===wiringJob.batch[wiringJob.index];
 const radius=wireStock[w.article]?wireStock[w.article].diameter/2:w.area?Math.min(5,Math.sqrt(w.area/Math.PI)+.62):1.25;const flowing=w===flowWire;const cacheKey=JSON.stringify([radius,focusWire>=0,!!growing,points]);usedWires.add(cacheKey);
 let tube=wireCache.get(cacheKey);
 if(!tube){let curve=new T.CurvePath();let prev=points[0];
 for(let j=1;j<points.length-1;j++){
  const u=points[j-1],v=points[j],b=points[j+1],r=Math.min(9,v.distanceTo(u)*.33,v.distanceTo(b)*.33),l=v.clone().lerp(u,r/v.distanceTo(u)),h=v.clone().lerp(b,r/v.distanceTo(b));
  curve.add(new T.LineCurve3(prev,l));curve.add(new T.QuadraticBezierCurve3(l,v,h));prev=h
 }
 curve.add(new T.LineCurve3(prev,points.at(-1)));
 tube=new T.TubeGeometry(curve,Math.max(36,points.length*12),growing?2.2:focusWire>=0?2:radius,8,false);wireCache.set(cacheKey,tube)}
 if(growing){let session=wiringJob;session.advance3D=t=>{tube.setDrawRange(0,Math.ceil(t*tube.index.count/3)*3);render()};tube.setDrawRange(0,Math.ceil(session.fraction*tube.index.count/3)*3)}
 let obj=new T.Mesh(tube,growing?S.memo("activeWire",()=>new T.MeshBasicMaterial({color:0xffa421})):mat(w.color));obj.userData.wire=w;pickable.push(obj);model.add(obj);
 if(flowing){
  const curve=tube.parameters.path,count=Math.max(1,Math.min(48,Math.floor(curve.getLength()/120)));
  const dots=Array.from({length:count},()=>{const dot=new T.Sprite(dotMaterial);dot.renderOrder=99;dot.scale.setScalar(0);model.add(dot);return dot});
  trail={curve,dots,wire:w};if(!pulseFrame)pulseFrame=requestAnimationFrame(animateFlow)
 }
 });for(let [key,g] of wireCache)if(!usedWires.has(key)){g.dispose();wireCache.delete(key)}
 if(needFit){needFit=false;fitCamera()}render()})};
function fitCamera(){
 if(!P||!host.clientHeight||!host.clientWidth)return;
 let {w,h,d}=P,open=mode==='all'?+$('angle').value:0,theta=open*Math.PI/180;
 cam.aspect=host.clientWidth/host.clientHeight;cam.updateProjectionMatrix();if(renderer.domElement.clientWidth!==host.clientWidth||renderer.domElement.clientHeight!==host.clientHeight)renderer.setSize(host.clientWidth,host.clientHeight);
 let dir=new T.Vector3(angleMode?(.50-.27*Math.min(open/110,1)):0,angleMode?.14:0,1).normalize();
 let right=new T.Vector3().crossVectors(cam.up,dir).normalize(),up=new T.Vector3().crossVectors(dir,right),bounds=new T.Box3();
 function pt(x,y,z){let p=new T.Vector3(x,-y,z);bounds.expandByPoint(new T.Vector3(p.dot(right),p.dot(up),p.dot(dir)))}
 if(mode==='all')for(let q of P.items)if(q.f===6)pt(q.x+q.w/2,-(q.depth||55)-12,q.y+q.h/2);
 if(mode==='all')for(let x of [0,w])for(let y of [-8,h+(grounded?Math.min(110,h*.07):20)])for(let z of [-18,d])pt(x,y,z);
 if(mode!=='plate')for(let x of [0,w])for(let y of [0,h])for(let z of [-45,40])pt(x*Math.cos(theta)-z*Math.sin(theta),y,d+x*Math.sin(theta)+z*Math.cos(theta));
 if(mode==='plate'){let [pw,ph]=size(1);for(let x of [-pw/2,pw/2])for(let y of [-ph/2,ph/2])for(let z of [0,145])pt(w/2+x,h/2+y,z+(P.cabinet?115:22))}
 let mid=bounds.getCenter(new T.Vector3()),span=bounds.getSize(new T.Vector3()),dist=Math.max(span.y,span.x/cam.aspect)*.55/Math.tan(cam.fov*Math.PI/360)+span.z*.49;
 ctrl.target.copy(right.multiplyScalar(mid.x).addScaledVector(up,mid.y).addScaledVector(dir,mid.z));cam.position.copy(ctrl.target).addScaledVector(dir,dist);ctrl.update();render()
}
resetCam=(a=1)=>{angleMode=a;manual=false;fitCamera()};
studioMode=m=>{prior=P;mode=m;for(let v of ['all','door','plate'])$(v+'3').classList.toggle('on',mode===v);needFit=true;manual=false;angleMode=m==='all'?1:0;sceneDraw()};
doorSlide=()=>{if(!manual)needFit=true;sceneDraw()};swingDoor=()=>{$('angle').value=+$('angle').value>1?0:125;manual=false;doorSlide()};
saveRender=async()=>{try{if(!model.children.length||pending)await new Promise(done=>requestAnimationFrame(done));if(!model.children.length)throw Error('场景加载中，请稍后存图');render();let out=document.createElement('canvas');out.width=renderer.domElement.width;out.height=renderer.domElement.height;let c=out.getContext('2d'),g=c.createLinearGradient(0,0,0,out.height);g.addColorStop(0,'#f8fbff');g.addColorStop(1,'#d9e2ed');c.fillStyle=g;c.fillRect(0,0,out.width,out.height);c.drawImage(renderer.domElement,0,0);if(!window.pywebview?.api){const link=document.createElement('a');link.download='三维预览.png';link.href=out.toDataURL();link.click();return}let path=await api().preview_png(out.toDataURL('image/png'));if(!path)return;info('三维预览已保存',path,()=>api().folder(),'打开目录')}catch(e){info('存图失败',String(e))}};
host.ondblclick=()=>resetCam();new ResizeObserver(()=>{
 if(!host.clientWidth||!host.clientHeight)return;
 if(!manual)return fitCamera();
 cam.aspect=host.clientWidth/host.clientHeight;cam.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);render()
}).observe(host)}
async function generate(){if(!P.items.length)return info('暂无器件','请添加器件后再生成工程。');let missing=P.items.filter(d=>!isBound(d)||!edp[d.model]).length;if(missing&&!confirm(`其中 ${missing} 个器件没有对应的本机部件号，将以尺寸占位体写入布局空间。继续出图？`))return;let btn=$('go');btn.disabled=true;btn.textContent='正在出图…';try{let job=jobData();job.useNativeParts=missing<P.items.length&&confirm('使用本机已导入的原厂宏？点取消可按尺寸导出全部部件，无需宏文件。');let r=await api().export(job);if(r.cancelled)return;if(r.error)info('出图提示',r.error);else info('EPLAN 工程已生成',`布局空间 S1 · ${r.real} 个绑定部件，${r.proxy} 个尺寸占位。\n${r.count} 张图页及三维坐标已回读验证。${job.route3d?`\n已回读 ${r.routes} / ${job.wires.length} 条三维示意路径，含安装板、柜门及柜顶。`:``}\n${r.path}\n\n${r.warning||'查看图纸.pdf 和工程清单.xlsx。'}\n请在布局空间导航器中双击 S1。导线仅用于演示。`,()=>api().folder(),'打开目录')}catch(e){info('出图失败',String(e))}finally{btn.disabled=false;btn.textContent='生成 Eplan 工程'}}
try{init3D()}catch(e){$('render').textContent='三维初始化失败 '+e;console.error(e)}if(location.hash==='#projects'){reset(blank());home()}else restoreProject({name:'示例项目',format:'YF-project-1',active:0,cabinets:[copy(examples[0])]});library();window.addEventListener("pywebviewready",loadPrivate);if(window.pywebview?.api)loadPrivate();

// 双击 index.html 也能使用布局、查线和三维存图。桌面文件对话框由 WebView 提供。
document.addEventListener('click',e=>{
 if(window.pywebview?.api)return;
 const action=e.target.closest('button')?.getAttribute('onclick');
 if(['openProject()','save()','openRules()','api().folder()','issueDrawing(false)','savePlate()'].includes(action)){
  e.preventDefault();e.stopImmediatePropagation();
  info('当前为浏览器预览','此操作需要 Windows 桌面版。请按 README.md 安装桌面依赖，再双击「启动工作台.bat」。')
 }
},true);
