function addCabinetPart(T,S,parent,p,i,base,selected,pickable,live){
 const {x,y,w,h,k,f,id}=p,z=base,mid=x+w/2,cy=y+h/2;
 const {block,cylinder,paint,sticker,memo,add,canvas,quad}=S;
 const metal=paint('#b5bec7',1,.56,.34),black=paint('#272e36'),light=paint('#d6dbdf'),accent=paint('#efa424');
 function active(obj){if(obj){obj.userData.index=i;pickable.push(obj)}return obj}
 if(f===6&&p.art==='TOWER'){
  let radius=Math.min(w,h)/2,height=p.depth||165;
  const ring=(bottom,top,r,m)=>active(cylinder(parent,mid,cy,(bottom+top)*height/330,r*radius,(top-bottom)*height/165,m));
  if(p.model==='XVGB3SH'){
   const neck=Math.max(18,height-178), ivory=paint('#d7d8cf');
   function layer(start,len,r,m){active(cylinder(parent,mid,cy,start+len/2,r,len,m))}
   layer(0,8,radius,selected?accent:ivory);layer(8,8,radius*.55,ivory);layer(16,neck-16,7,metal);
   for(let a of [-1,1])cylinder(parent,mid+a*24,cy,8.5,3,2,metal);
   layer(neck,15,20,ivory);layer(neck+15,20,radius,ivory);
   ['#159657','#ffae0f','#d62436'].forEach((c,n)=>{let b=neck+35+n*44;let m=memo('glass'+c,()=>new T.MeshStandardMaterial({color:S.color(c),roughness:.19,metalness:.13,emissive:S.color(c),emissiveIntensity:.28}));layer(b,43,radius*.985,m);layer(b+43,1,radius,black);for(let j=1;j<8;j++)layer(b+5*j,.8,radius,paint(c,1,.12,.25))});
   layer(neck+167,11,radius,selected?accent:ivory);return true
  }
  ring(0,7,1,selected?accent:black);ring(7,16,.82,black);ring(16,44,.38,metal);ring(44,58,.96,black);
  ['#009957','#ffb009','#ec2533'].forEach((color,j)=>{
   let start=58+33*j;
   let lens=memo('tower'+color,()=>new T.MeshStandardMaterial({color,roughness:.22,metalness:.05,emissive:color,emissiveIntensity:.24}));
   ring(start,start+30,.94,lens);ring(start+30,start+33,.98,black);
   for(let n=1;n<5;n++)ring(start+n*6,start+n*6+.65,.96,lens)
  });ring(157,163,1,selected?accent:black);ring(163,165,.88,black);return true
 }
 if(k>=17){
  let group=new T.Group(),len=Math.max(w,h),sw=Math.min(w,h);group.position.set(mid,-cy,0);if(h>w)group.rotation.z=Math.PI/2;parent.add(group);
  if(k===17){active(block(group,-len/2,-sw/2,.3,len,sw,3,selected?accent:metal));for(let a of [-1,1]){active(block(group,-len/2,a*(sw/2-4)-1,2,len,2,10,metal));block(group,-len/2,a*(sw/2-2)-2,12,len,4,2,metal)}
   let n=Math.max(1,Math.round(len/36));let tex=memo('rail'+n,()=>new T.MeshBasicMaterial({transparent:true,map:canvas(Math.min(4096,n*48),32,(c,W,H)=>{c.fillStyle='#7f8c97';for(let j=0;j<n;j++){c.beginPath();c.roundRect((j+.2)*W/n,8,W*.6/n,16,8);c.fill()}})}));add(group,quad,tex,0,0,3.5,len,sw*.55)
  }else{
   let tall=Math.min(90,p.depth||sw),body=selected?accent:paint('#9da7ae');active(block(group,-len/2,-sw/2,1,len,sw,tall-3,body,1));active(block(group,-len/2,-sw/2-.6,tall-2,len,sw+1.2,4,selected?accent:paint('#c9d0d5'),1.4));
   for(let a of [-1,1]){let n=Math.max(1,Math.floor(len/11)),m=memo('slots'+n,()=>new T.MeshStandardMaterial({map:canvas(Math.min(n*20,4096),96,(c,W,H)=>{c.fillStyle='#abb4ba';c.fillRect(0,0,W,H);c.fillStyle='#505d68';for(let j=0;j<n;j++)c.fillRect((j+.22)*W/n,6,W*.39/n,75)}),roughness:.72}));let obj=add(group,quad,m,0,a*(sw/2+.08),tall*.5,len,tall-4);obj.rotation.x=a*Math.PI/2}
  }return true
 }
 if(f===2){
  let r=Math.min(w,h)*.48;
  if(k>=11&&k<=16&&w/h<1.6&&w/h>.66){
   let col=selected?'#ffaf22':k===16||k===15||k===13?'#c51d24':k===12||p.art==='SB3'?'#ffbd17':k===14&&p.art==='SA'?'#20262d':'#00a461';
   active(cylinder(parent,mid,cy,9,r,6,k===16?paint('#ffd031'):black));active(cylinder(parent,mid,cy,13,r*.87,5,metal));active(cylinder(parent,mid,cy,17,r*.77,5,black));
   let lens=paint(col,1,.14,.24);if(k<14&&live.has(id)){lens=memo('lit'+col,()=>new T.MeshStandardMaterial({color:S.color(col),emissive:S.color(col),emissiveIntensity:1.4,roughness:.22}))}
   if(k===16){active(cylinder(parent,mid,cy,24,r*.45,14,lens));active(cylinder(parent,mid,cy,34,r*.8,13,lens))}else{active(cylinder(parent,mid,cy,20,r*.7,6,lens));if(p.art==='SA'){const lever=active(block(parent,mid-5,cy-r*.83,21,10,r*1.66,16,black,2));lever.rotation.z=.6}}
   cylinder(parent,mid,cy,-9,Math.min(r*.8,13),21,black);active(block(parent,mid-10,cy-13,-46,20,26,30,black,2));block(parent,mid-7,cy-10,-47,14,20,3,k===15||k===16?'#98342a':'#207061',1);
   for(let b of [-8,8])cylinder(parent,mid,cy+b,-49,2.8,2,metal);return true
  }
  if(k===10||k===0){active(block(parent,x+5,y+5,-43,w-10,h-10,46,black,4));active(block(parent,x,y,6,w,h,10,selected?accent:black,3));for(let a of [.22,.45,.68])block(parent,x+w*a,y+h-30,-48,w*.15,14,6,metal,2);return false}
 }
 if(k===1&&['QF','Q2'].includes(p.art)){
  if(p.depth){let holder=new T.Group();holder.position.z=z;holder.scale.z=p.depth/67;parent.add(holder);parent=holder;holder.position.z-=z*holder.scale.z}
  let count=p.art==='QF'?3:2;active(block(parent,x,y,z,w,h,34,light,2));active(block(parent,x,y+18,z+33,w,h-36,24,selected?accent:light,2));
  for(let j=0;j<count;j++){let u=x+w*(j+.5)/count;for(let v of [y+8,y+h-8]){cylinder(parent,u,v,z+34,4.3,2,black);cylinder(parent,u,v,z+35.3,3.2,1.2,metal);block(parent,u-2,v-.5,z+36,4,1,.5,black)}for(let b of [-1,1]){let port=active(cylinder(parent,u,cy+b*h/2,z+19,3.6,1,black));port.rotation.x=0}if(j)block(parent,x+j*w/count,y+18,z+57,.6,h-36,.6,'#838b92')}
  block(parent,x+2,y+22,z+57,w-4,2,1,'#008555');sticker(parent,'breaker'+p.model,mid,cy+14,z+57.4,w-3,13,(c,W,H)=>{c.fillStyle='#f5f6f2';c.fillRect(0,0,W,H);c.fillStyle='#183536';c.textAlign='center';c.font='bold '+Math.round(H*.4)+'px Arial';c.fillText(p.model.split('-')[0],W/2,H*.43,W*.94);c.fillText(p.model.split('-').slice(1).join('-'),W/2,H*.9,W*.94)});active(block(parent,x+2,cy-4,z+57,w-4,9,10,'#19519b',1));return true
 }
 if(k===3&&w<20){active(block(parent,x,y,z,w-.3,h,38,selected?accent:({PE:paint('#adc63a'),N:paint('#2687bf')}[p.art]||light),.9));block(parent,x,cy-6,z+38,w,12,1,metal);for(let v of [y+8,y+h-8]){cylinder(parent,mid,v,z+38,w*.32,1,black);cylinder(parent,mid,v,z+39,w*.23,1,metal)}return true}
 return false
}
function loadWallBox(){
 $('visible').checked=true;$('angle').value=120;$('length').value=430;$('opacity').value=100;onlyParts=false;
 reset({...blank(),title:'配电箱',w:500,h:650,d:220,enclosure:'wall',route3d:true});face=1;view=1;draw();resetCam()
}
