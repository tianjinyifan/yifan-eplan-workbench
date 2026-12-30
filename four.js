function fourStation(){
 $('angle').value=125;$('opacity').value=100;
 const p={...blank(),title:'四工位独立启停控制箱',w:800,h:1200,d:400,links:[],io:[],station:true,route3d:true,notes:['四工位功能演示，按钮按单键启停逻辑分配，需另编 PLC 程序。','SA1 仅为控制信号。过载脱扣、保护接地、急停、安全链和导线规格未核实，禁止直接接线。']};
 function part(id,k,name,x,y,w,h,ports='',art='',f=1,model='示意件'){p.items.push({id,k,name,x,y,w,h,model,art,ports:ports.split(' ').filter(Boolean),f})}
 function link(a,b,net,fn,color='#b33831'){p.links.push({a,b,net,fn,color:net==='0V'||net==='N'?'#2870b9':color,no:'W'+String(p.links.length+1).padStart(3,'0'),area:0})}
 const poles='1 3 5 2 4 6';
 [138,388,644,990].forEach((y,i)=>part('R'+(i+1),17,'导轨',70,y-17,610,35,'','',1,'RIT.2313150'));
 [0,230,495,841,1090].forEach((y,i)=>part('D'+(i+1),18,'线槽',70,y,610,60,'','',1,'RIT.8800752'));
 [4,686].forEach((x,i)=>part('D'+(i+6),18,'线槽',x,0,60,1150,'','',1,'RIT.8800752'));
 part('X0',3,'电源进线',84,104,55,68,'1 2 3 N','X');part('QF1',1,'总断路器',156,93,54,88,poles,'QF');part('QF6',1,'控制电源断路器',228,93,36,88,'1 3 2 4','Q2');part('DC1',2,'直流电源',282,80,92,120,'L N +V -V','DC');
 part('CPU',4,'控制器',417,85,150,106,'L+ M I0.0 I0.1 I0.2 I0.3 I0.4 I0.5 I0.6 I0.7 I1.0 1L+ Q0.0 Q0.1 Q0.2 Q0.3','CPU',1,'S7-1200 示意');
 part('XP',3,'24V 分配',592,102,30,72,'1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16','X');part('XM',3,'0V 分配',636,102,30,72,'1 2 3 4 5 6 7 8 9 10 11 12 13 14','X');
 part('SA1',14,'总使能',370,740,60,60,'3 4','SA',2);
 const hues=['#b07d22','#378564','#c94647'];
 for(let j=0;j<3;j++){
  let n=j+1,l='L'+n;part('XL'+n,3,'三相分配',90+j*42,350,28,76,'1 2 3 4 5 6','X');link('X0:'+n,'QF1:'+(2*j+1),l,'电源进线',hues[j]);link('QF1:'+(2*j+2),'XL'+n+':1',l,'动力母线',hues[j]);
 }
 for(let i=1;i<=4;i++){
  let x=253+108*(i-1),q='QF'+(i+1),m='KM'+i,r='FR'+i,a='KA'+i,t='X'+i;
  part(q,1,'支路断路器',x,345,54,87,poles,'QF');part(a,8,'中间继电器',x+63,350,27,76,'A1 11 A2 14','KA');part(m,9,'接触器',x,600,54,88,'1 3 5 A1 13 2 4 6 A2 14','KM');part(r,8,'热继电器',x,692,54,69,poles+' 95 96','FR');part(t,3,'电机出线',x,958,54,64,'U V W','X');
  part('HL'+i,11,'运行指示灯',129+165*(i-1),370,46,46,'+ -','',2);part('SB'+i,14,'启停按钮',129+165*(i-1),535,46,46,'3 4','SB1',2);
  for(let j=0;j<3;j++){
   let u=2*j+1,v=u+1,net='L'+(j+1),fn='工位'+i+'主回路',c=hues[j];link(`XL${j+1}:${i+1}`,q+':'+u,net,fn,c);link(q+':'+v,m+':'+u,net+'.'+i,fn,c);link(m+':'+v,r+':'+u,'M'+i+'UVW'[j],fn,c);link(r+':'+v,t+':'+'UVW'[j],'M'+i+'UVW'[j]+'1',fn,c)
  }
 }
 link('XL1:6','QF6:1','L1','控制电源');link('X0:N','QF6:3','N','控制电源');link('QF6:2','DC1:L','L1.5','控制电源');link('QF6:4','DC1:N','N','控制电源');link('DC1:+V','XP:1','24V','直流分配');link('DC1:-V','XM:1','0V','直流分配');link('XP:2','CPU:L+','24V','CPU 电源');link('XM:2','CPU:M','0V','CPU 电源');link('XP:3','CPU:1L+','24V','输出组供电');
 for(let i=0;i<=4;i++){
  let s=i?'SB'+i:'SA1',fn=i?'工位'+i+'启停':'总使能',addr='I0.'+i;link('XP:'+(4+i),s+':3','24V',fn);link(s+':4','CPU:'+addr,addr,fn);p.io.push(['CPU',addr,s+':4',fn]);
  if(!i)continue;
  let m='KM'+i,a='KA'+i,h='HL'+i,run='工位'+i+'运行',out='Q0.'+(i-1),fb=i===4?'I1.0':'I0.'+(4+i);
  link('CPU:'+out,a+':A1',out,run);p.io.push(['CPU',out,a+':A1',run]);link(a+':A2','XM:'+(2+i),'0V',run);link('XP:'+(8+i),a+':11','24V',run);link(a+':14',m+':A1',m,run);link(m+':A2','XM:'+(6+i),'0V',run);link(a+':14',h+':+',m,run);link(h+':-','XM:'+(10+i),'0V',run);link('XP:'+(12+i),m+':13','24V',run);link(m+':14','CPU:'+fb,fb,'工位'+i+'反馈');p.io.push(['CPU',fb,m+':14','工位'+i+'反馈'])
 }
 $('visible').checked=true;reset(p)
}
