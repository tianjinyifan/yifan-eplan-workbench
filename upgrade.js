const boxes={'RIT.8885000':[800,1800,500],'RIT.8886000':[800,1800,600]};
function macroOptions(){return Object.entries(boxes).map(([key,v])=>`<option value="${key}">尺寸预设 · ${key}　${v.join(' × ')}</option>`).join('')}
function shellFields(key){return boxes[key]?{cabinet:key,plate:[699,1696],enclosure:'floor'}:{enclosure:key}}
function sizes(){
 const old=P.cabinet||(P.plate&&Object.keys(boxes).find(key=>boxes[key].join()===[P.w,P.h,P.d].join()))||P.enclosure||'auto',manual=[P.w,P.h,P.d];
 info('柜体尺寸 · mm',`<label>尺寸来源<select id="dimSource" style="width:100%"><option value="auto">手动设定 · 自动柜型</option><option value="floor">手动设定 · 落地柜</option><option value="wall">手动设定 · 壁挂箱</option>${macroOptions()}</select></label><div class="row">${['宽度','高度','深度'].map((v,i)=>`<label>${v}<input type="number" id="dim${i}" min="150" max="5000" value="${manual[i]}"></label>`).join('')}</div><small id="dimInfo"></small><p id="dimWarn" style="color:#ba441c"></p>`,()=>{
  const key=$('dimSource').value,[w,h,d]=boxes[key]||manual;
  if([w,h,d].some(n=>!Number.isInteger(n)||n<150||n>5000)){$('dimWarn').textContent='请输入 150 到 5000 毫米的整数';return false}
  const fields=shellFields(key),plate=fields.plate||[w-50,h-50];
  for(let v of P.items.map(footprint)){
   let [a,b]=v.f===1?plate:[v.f===3||v.f===4?d:w,v.f===6?d:h];
   if(v.x<0||v.y<0||v.x+v.w>a+.001||v.y+v.h>b+.001){$('dimWarn').textContent=v.id+' 将超出'+faces[v.f]+'，请先移动部件。';return false}
  }
  record();delete P.cabinet;delete P.plate;delete P.cabinetReference;if(P.notes)P.notes=P.notes.filter(t=>!t.startsWith('三维柜体采用同标称尺寸'));Object.assign(P,fields,{w,h,d});zoom=1;dx=dy=0;draw();resetCam()
 },'应用到二维和三维',true);
 const src=$('dimSource');src.value=old;
 src.onchange=()=>{let vals=boxes[src.value];manual.forEach((v,i)=>{let input=$('dim'+i);input.disabled=!!vals;input.value=vals?vals[i]:v;input.oninput=()=>{manual[i]=+input.value;preview()}});preview()};
 function preview(){$('dimWarn').textContent='';$('dimInfo').textContent=boxes[src.value]?'尺寸预设 · 安装面 699 × 1696 mm':'手动柜体 · 安装面 '+(manual[0]-50)+' × '+(manual[1]-50)+' mm。保留原部件坐标。'}src.onchange()
}
function upgradePLC(p){return p}
function protrusion(d){return ({'NP2-BD21':27,'NP2-BS542':32})[d.model]||16}
function trimOperator(T,S,part,g){return S.memo('body'+part.model,()=>{
 const body=g.clone(),p=body.attributes.position,c=body.attributes.color,cut=g.boundingBox.max.z-protrusion(part);
 for(let i=0;i<p.count;i++){const z=p.getZ(i);p.setZ(i,Math.min(cut,z));if(z<cut-15)c.setXYZ(i,.022,.031,.038);else c.setXYZ(i,.6,.47,.24)}body.computeVertexNormals();return body
})}
function detailFront(T,S,parent,part,index,pick,z){
 const key=part.model,group=new T.Group(),chrome=S.paint('#e2ecf4',1,.86,.17),black=S.paint('#141a20',1,.15,.32);
 group.position.set(part.x+part.w/2,-part.y-part.h/2,z);parent.add(group);
 function turn(points,m){const geo=S.memo('lathe'+JSON.stringify(points),()=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),96));let o=S.add(group,geo,m,0,0,0);o.rotation.x=Math.PI/2;return o}
 if(key==='RXM2AB1BD'){
  S.block(group,-10.7,-14,-45,21.4,28,43,S.paint('#1a202c',.78,.22,.17),1);
  S.block(group,-10.7,-14,-4,21.4,28,4.1,'#25303e',.7);
  S.block(group,-8.1,-11.6,.1,7.3,11.3,1.6,'#00854f',.4);S.block(group,-5.8,-11.7,1.7,2.6,4.4,.7,'#c21720',.25);S.cylinder(group,-4.5,-9.5,2.4,.64,.12,black);
  S.block(group,-8.6,6.8,.1,12.7,4.5,.24,'#e0e1dc');S.sticker(group,'rxMark',4.65,1.3,.25,9,7,(c,w,h)=>{c.fillStyle='#e7e9eb';c.textAlign='center';for(let [t,y,size] of [['RXM',.24,.21],['Schneider',.68,.24],['Electric',.91,.19]]){c.font=`bold ${h*size}px Arial`;c.fillText(t,w/2,h*y,w)}})
 }else{
  const stop=key==='NP2-BS542',dial=key==='NP2-BD21';let color=S.paint(({'NP2-BA31':'#00984e','NP2-BA51':'#ffb809'})[key]||'#d50d1a',1,.04,.27);
  S.cylinder(group,0,0,.7,14.95,1.5,black);
  let top=stop?9:dial?11:16;
  turn([[14,1],[14.8,1.6],[14.8,top-1],[14.3,top-.25],[13.6,top],[12.7,top],[12.2,top-.45],[12.2,1]],chrome);
  S.cylinder(group,0,0,top-2.4,12.5,1.5,black);
  if(dial){turn([[12,10],[13.9,11.3],[13.9,12.6],[13.4,13.3],[0,13.4]],black);S.block(group,-4.2,-13.3,12,8.4,26.6,15,black,1.5);S.block(group,-1,-12.2,26.94,2,9,.13,'#fafaf7',.05)}
  else if(stop){turn([[12,8],[14,9],[14,18],[18.5,19],[19.4,20.2],[19.4,29.2],[18.6,30.6],[16,31.5],[0,32]],color);for(let j=0;j<48;j++){let a=Math.PI*j/24;S.cylinder(group,19.3*Math.cos(a),19.3*Math.sin(a),24.8,.36,8.6,color)}
  S.sticker(group,'turnArrows',0,0,32.08,34,34,(c,w,h)=>{c.translate(w/2,h/2);c.lineWidth=10;c.strokeStyle='#ff8276';for(let i=0;i<3;i++){c.beginPath();c.arc(0,0,185,-1.25,0);c.lineTo(163,-25);c.moveTo(185,0);c.lineTo(206,-26);c.stroke();c.rotate(2*Math.PI/3)}})}
  else turn([[11,11],[11.95,13.6],[11.95,14.8],[11.6,15.25],[10,15.42],[0,15.58]],color)
 }
 group.traverse(o=>{if(o.isMesh){o.userData.index=index;pick.push(o)}})
}
