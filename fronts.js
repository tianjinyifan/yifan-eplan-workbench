// 共用矢量面板，二维图和三维贴图在任意安装位置都可离线生成。
function demoFront({w,h,k,art:a,model}){
 const ink='#242d37',metal='#a5afb8',paper='#f1f3f4',teal='#008c8c',blue='#1653a1';
 let s='';
 const rect=(x,y,b,d,c,r=0)=>s+=`<rect x="${x}" y="${y}" width="${b}" height="${d}" rx="${r}" fill="${c}"/>`;
 const disk=(x,y,r,c)=>s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
 const text=(x,y,t,n,c=paper)=>s+=`<text x="${x}" y="${y}" fill="${c}" font-family="Arial" font-size="${n}" font-weight="bold">${t}</text>`;
 const screw=(x,y,r)=>{disk(x,y,r,ink);disk(x,y,r*.75,metal);rect(x-r*.6,y-.35,r*1.2,.7,ink)};
 if(k>=17){rect(0,0,w,h,k===17?'#9ea8af':'#adb6bf');rect(0,0,w,1,'#e9edf0');rect(0,h-1,w,1,'#83909c');return s}
 if(!model?.startsWith('YF-')||!a)return '';
 if(k>=11){
  let r=w/2;disk(r,r,r,ink);disk(r,r,r*.92,metal);disk(r,r,r*.83,ink);disk(r,r,r*(k===16?.92:.68),({SB1:'#118750',SB3:'#e5aa20',SA:ink})[a]||'#c3131c');
  if(a==='SA'){rect(r-3,2,6,w-4,'#090e11');rect(r-1,3,2,9,paper)}return s
 }
 rect(0,0,w,h,metal,1);rect(.5,.5,w-1,h-1,paper,1);
 if(k===1){
  for(let x=0;x<w;x+=18){rect(x,0,.6,h,metal);for(const y of [8,h-8])screw(x+9,y,3.7);rect(x+1,16,16,51,'#e5e8ed');rect(x+2,20,14,4,blue);text(x+3,23,'YF',3);text(x+3,30,'MCB',3.5,ink);rect(x+4,34,10,3,'#b94741');rect(x+3,42,12,19,ink);rect(x+4,44,10,14,blue)}
  rect(1,50,w-2,9,blue);rect(1,51,w-2,1,'#6094c8');rect(1,59,w-2,2,'#0c3476')
 }else if(k===10){
  rect(0,0,w,h,ink,4);rect(6,5,w-12,7,'#36424e');text(19,21,'YIFAN',9,'#3dbdb5');text(244,21,'HMI  1200',8);rect(19,32,287,186,'#ecf1f5');rect(19,32,287,16,'#6288aa');text(25,43,'DRIVE CONTROL     /     LINE 01',8);
  for(let i=0;i<3;i++){
   let x=27+i*91;rect(x,58,84,64,'#cbd6e0',3);rect(x+4,62,76,56,'#fafbfc');text(x+7,72,'AXIS 0'+(i+1),7,ink);rect(x+10,97,64,5,ink);rect(x+24,82,22,14,'#f19821');rect(x+47,89,15,7,teal);disk(x+71,70,3,'#35ad5e');disk(x+40,165,34,ink);disk(x+40,165,30,metal);disk(x+40,165,25,paper);s+=`<path d="M${x+40} 165 l${i*12-12} -21" stroke="#c34731" stroke-width="3"/>`;text(x+31,181,`${i+1}20`,9,ink);rect(x,202,81,10,blue)
  }
 }else if(a==='NET'){
  rect(4,1,w-8,h-2,'#bac3ca');rect(6,7,8,103,ink);for(let j=0;j<5;j++){rect(18,6+j*22,20,18,ink);rect(20,8+j*22,16,11,'#0c151c');disk(10,11+j*22,1.6,'#55cd71')}
 }else if(k>=4&&k<=6){
  rect(0,0,w,h,'#414b51');rect(1,1,w-2,28,'#556068');rect(1,h-30,w-2,29,'#505b61');rect(2,4,Math.min(33,w-5),7,teal);text(4,9,'YIFAN',5);text(w-23,10,'1200',6);rect(0,29,w,2,ink);rect(0,h-31,w,2,ink);
  for(let x=5;x<w-3;x+=6)for(let y of [24,h-24])disk(x,y,1.2,x%3?'#adbfc2':'#76d659');text(4,63,a,7);rect(w-18,50,13,2,teal)
 }else if(k===7||k===2){
  const v=a==='V90';rect(0,0,w,h,k===2?'#2a2030':'#232831');rect(0,0,w,14,'#464e59');rect(4,5,21,6,k===2?'#cb3f3f':teal);text(5,10,'YIFAN',4);text(5,25,k===2?'24V DC':a,7);
  for(let x=5;x<w-4;x+=4)rect(x,h-13,2,11,'#111419');
  if(k===2){rect(0,15,w,33,'#aaaab1');text(7,37,'POWER  24 V',9,ink);disk(w-11,61,3,'#54cc6c');for(let x=6;x<w-4;x+=10)screw(x,h-21,3)}
  else{rect(6,32,w-12,28,'#10161b');text(10,50,'0.00',11,'#acd3bd');for(let i=0;i<4;i++)disk(10+i*10,68,4,['#33b078','#ce4036',metal,metal][i]);for(let j=0;j<(v?4:1);j++){let y=83+j*26;rect(5,y,15,21,'#11141b');rect(7,y+2,11,16,'#dda343');rect(9,y+4,7,12,ink);rect(24,y+2,23,16,metal);rect(26,y+4,19,12,ink)}text(w-26,h-19,v?'0.4 kW':'0.75 kW',5)}
 }else if(k===3){
  rect(.3,0,w-.6,h,({PE:'#e4d037',N:'#1a87bc',P:'#b4a99c',M:'#82939e'})[a]||'#b8babc');if(a==='PE')rect(0,0,3,h,'#3b9950');for(let y of [6,54]){disk(w/2,y,2.4,ink);rect(2,y<30?12:45,4,3,'#dc893e')}rect(1,26,w-2,8,paper)
 }else if(a==='KA'){
  rect(0,0,w,h,'#919ca6');for(let y of [6,16,h-6,h-16])screw(6.5,y,3);rect(1,23,11,48,'#dadbe3');rect(2,29,9,31,'#887685');rect(2,30,9,8,'#586997');rect(2,60,9,6,'#d44b45')
 }else{
  for(let x=8;x<w;x+=16)for(let y of [7,h-7])screw(x,y,4);rect(1,14,w-2,h-28,'#d7dfe2');rect(3,17,w-6,5,teal);text(5,21,a,4);rect(6,26,w-12,16,paper);disk(15,34,6,ink);rect(27,28,11,10,a==='FR'?'#d04832':'#73838e')
 }
 return s
}