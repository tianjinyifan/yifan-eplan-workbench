// 独立教学项目。所有尺寸、端口、导线均为演示值，不依赖本机工程或厂商库。
function plcDemo(){
 const items=[],wires=[],io=[],terminals=[];
 function put(id,k,name,x,y,w,h,depth,ports='',f=1,art=''){
  const model=`YF-${art||k}-${w}-${h}`,part={model,k,name,w,h,depth,ports:ports?ports.split(' '):[],f,art};
  if(!stock.some(r=>r.model===model))stock.push({...part});
  items.push({...part,id,x:x-w/2,y:y-h/2});return items.at(-1)
 }
 function link(a,b,net,fn,color='#263239'){
  wires.push({a,b,net,fn,color,no:'W'+String(wires.length+1).padStart(3,'0'),area:0})
 }
 const blue='#2870b9',red='#b33831',green='#49853a';
 for(const [i,y] of [68,302,548,755,1184,1315,1578].entries())put('D'+(i+1),18,'水平线槽',350,y,576,60,76);
 for(const [i,x] of [47,653].entries())put('DV'+i,18,'垂直线槽',x,823,30,1570,76);
 for(const [i,y] of [185,439,657,891,1250,1418].entries())put('R'+(i+1),17,'安装导轨',i===3?201:350,y,i===3?250:i===4?96:576,35,14);
 for(let i=0;i<11;i++){
  const poles=[3,3,3,3,2,2,2][i]||2;
  put('QF'+(i+1),1,'断路器 '+poles+'P',[114,171,228,285,342,382,422,368,454,528,602][i],i<7?185:657,poles*18,87,67,poles===3?'1 3 5 2 4 6':'1 3 2 4',1,poles===3?'QF':'Q2')
 }
 put('DC1',2,'直流电源 24 V',554,185,86,130,123,'+V -V L N',1,'DC');
 put('SW1',4,'工业交换机',95,439,44,120,86,'L+ M',1,'NET');
 put('CPU',4,'1200 PLC',199,439,150,104,85,'L+ M I0.0 I0.1 I0.2 I0.3 I0.4 Q0.0 Q0.1 Q0.2 Q0.3 Q0.4 Q0.5 Q0.6',1,'CPU');
 put('DI1',5,'输入模块',301,439,46,104,85,'L+ M I1.0 I1.1 I1.2 I1.3',1,'DI');
 put('DQ1',6,'输出模块',350,439,46,104,85,'L+ M Q1.0 Q1.1 Q1.2',1,'DQ');
 function terminal(id,x,y,art='XT'){put(id,3,'接线端子 '+art,x,y,8,60,41,'1 2',1,art)}
 function feed(id,src,dst,net,fn,c){link(src,id+':1',net,fn,c);link(id+':2',dst,net,fn,c);terminals.push([id,src,dst,net,fn])}
 for(const [i,id] of ['CPU','DI1','DQ1','SW1','HMI1','U2','U3','U4','KA1','KA2','KA3','KA4','KA5','KA6','KA7'].entries()){
  const plus='X2.'+(i+1),minus='X3.'+(i+1),coil=id.startsWith('KA');
  terminal(minus,506+i*8,439,'M');
  feed(minus,'DC1:-V',id+(coil?':A2':':M'),'0V',id+' 公共端',blue);
  if(!coil){terminal(plus,435+i*8,439,'P');feed(plus,'DC1:+V',id+(i>=5?':+24V':':L+'),'24V',id+' 控制电源',red)}
 }
 for(let i=1;i<=7;i++){
  put('KA'+i,8,'继电器及插座',95+14*(i-1),657,13,94,75,'A1 11 A2 14',1,'KA');
  const pin='Q0.'+(i-1),dst='KA'+i+':A1';link('CPU:'+pin,dst,pin,'输出 '+i,red);io.push(['CPU',pin,dst,'输出 '+i]);
 }
 for(let i=0;i<4;i++){
  const x=128+54*i,km='KM'+(i+1),fr='FR'+(i+1),u='U'+(i+1),q='QF'+(8+i);
  put(km,9,'接触器',x,891,48,86,78,'1 3 5 A1 2 4 6 A2',1,'KM');
  link('KA'+(i+1)+':14',km+':A1','K'+(i+1),'接触器控制',red);
  if(i<3){
   put(fr,8,'直插热继电器',x,967,48,66,76,'1 3 5 2 4 6',1,'FR').plugInto=km;
   for(let j=0;j<3;j++){
    const n='X'+(4+i)+'.'+(j+1),net='L'+(j+1);terminal(n,192+55*i+j*9,1418);
    link('QF1:'+(2*j+2),'QF'+(i+2)+':'+(2*j+1),net,'支路进线');
    link('QF'+(i+2)+':'+(2*j+2),km+':'+(2*j+1),net,'动力支路');
    link(fr+':'+(2*j+2),n+':1','UVW'[j],'电机出线');terminals.push([n,fr+':'+(2*j+2),'电机 '+(i+1),'UVW'[j],'电机出线'])
   }
  }
  put(u,7,i?'V90 伺服 0.4 kW PN':'V20 变频器 0.75 kW',[368,454,528,602][i],970,i?55:89,i?200:150,145,i?'+24V M L1 L2 U V W PE':'L1 N PE U V W',1,i?'V90':'V20');
  terminal('N'+i,119+8*i,1418,'N');terminal('PE'+i,68+8*i,1418,'PE');
  link('QF1:'+[2,4,6,4][i],q+':1','L'+[1,2,3,2][i],'驱动支路');link('N'+i+':2',q+':3','N','中性线',blue);
  link(q+':2',u+':L1','L','220 V 示意');link(q+':4',u+(i?':L2':':N'),'N','220 V 示意',blue);
  link('PE'+i+':2',u+':PE','PE','保护接地待复核',green)
 }
 for(let i=0;i<4;i++){
  const id='X9.'+(i+1),net=['U','V','W','PE'][i];terminal(id,338+i*8,1250,i===3?'PE':'XT');
  const src=i===3?'PE0:1':'U1:'+net;link(src,id+':1',net,'变频器输出',i===3?green:'#263239');terminals.push([id,src,'电机',net,'变频器输出'])
 }
 for(let i=0;i<18;i++){
  const id='X7.'+(1+i);terminal(id,362+12*i,1418);if(i<4)feed(id,'DC1:+V','DI1:I1.'+i,'I1.'+i,'输入演示',red)
 }
 put('HMI1',10,'触摸屏',390,456,325,236,46,'L+ M',2,'HMI');
 for(const [i,id] of ['JT1','SA1','SB1','SB2','SB3'].entries()){
  const d=i?32:43,pin='I0.'+i;
  put(id,[16,14,14,15,14][i],['急停状态示意','选择开关','启动按钮','停止按钮','复位按钮'][i],160+i*106,716,d,d,46,'1 2',2,['STOP','SA','SB1','SB2','SB3'][i]);
  link('DC1:+V',id+':1','24V','面板信号',red);link(id+':2','CPU:'+pin,pin,'面板状态',red);io.push(['CPU',pin,id+':2','面板状态'])
 }
 put('HL1',11,'柜顶三色灯',400,250,62,62,195,'RD YE GR M',6,'TOWER');
 for(const [i,pin] of ['RD','YE','GR'].entries())link('DQ1:Q1.'+i,'HL1:'+pin,'Q1.'+i,'状态灯',red);
 link('DC1:-V','HL1:M','0V','灯公共端',blue);
 return {title:'1200 PLC 柜',w:800,h:1800,d:500,plate:[699,1696],enclosure:'floor',items,wires,links:wires.map(w=>({...w})),io,terminals,on:false,route3d:true,notes:['独立布局演示。供电、控制、保护接地、急停安全链、端子容量与线径均未验证，部分回路未闭合，禁止用于施工或送电。']}
}
examples.unshift(plcDemo());