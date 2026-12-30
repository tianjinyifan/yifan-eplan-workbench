// RXM 插入式继电器，按分离式底座表示。位置为安装示意，保留原接线编号。
const hasSocket=d=>d?.model==='RXM2AB1BD'&&d.k===8&&d.f===1;
const socketPorts={'1':[7,0,13],'4':[20,0,13],'5':[7,10,23],'8':[20,10,23],'9':[7,20,33],'12':[20,20,33],'13':[7,95,22],'14':[20,95,22]};
function footprint(d){return hasSocket(d)?{...d,x:d.x+d.w/2-13.5,y:d.y+d.h/2-47.5,w:27,h:95}:d}
function socketArt(d){return `<image href="${productImages['SE.RXZE2S108M'].url}" x="${(d.w-27)/2}" y="${(d.h-82.5)/2}" width="27" height="82.5" preserveAspectRatio="none"/>`}
function socketModel(T,S,box,parent,d,i,z,pick){
 const a=footprint(d),dark='#303944',grey='#47545e';
 function block(x,y,b,w,h,t,c){let m=box(parent,a.x+x,a.y+y,z+b,w,h,t,c);m.userData.index=i;pick.push(m);return m}
 block(0,0,0,27,95,10,dark);block(0,30,10,27,35,23,grey);block(1,65,10,25,13,15,dark);block(2,66,25,23,8,1,'#e7e7dd');
 for(let [pin,[x,y,depth]] of Object.entries(socketPorts)){
  const bottom=y===95,cy=bottom?88:y+5;
  block(x-6.3,bottom?78:y,9,12.6,bottom?17:10,depth-5,grey);
  block(x-2.6,bottom?94.55:y-.25,depth-2.4,5.2,.7,4.8,'#101720');
  block(x-3.3,cy-3.3,depth+4,6.6,6.6,.3,'#192125');
  const screw=new T.Mesh(S.memo('rxsocketScrew',()=>new T.CylinderGeometry(2.45,2.45,1,16)),S.paint('#bec2c6'));screw.rotation.x=Math.PI/2;screw.position.set(a.x+x,-a.y-cy,z+depth+4.6);parent.add(screw);
  block(x-1.8,cy-.32,depth+5.1,3.6,.64,.1,'#242c34');block(x-.32,cy-1.8,depth+5.1,.64,3.6,.1,'#242c34');
  S.sticker(parent,'socketNo'+pin,a.x+x-4.5,a.y+cy-2,z+depth+4.3,3.7,3,(c,w,h)=>{c.fillStyle='#47545e';c.fillRect(0,0,w,h);c.font='bold '+Math.round(h*.88)+'px Arial';c.fillStyle='white';c.textAlign='center';c.fillText(pin,w/2,h*.85,w)})
 }
}
