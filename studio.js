// Yifan cabinet preview. Units are millimetres. Decorative geometry stays out of the engineering model.
function createStudio(T,renderer,scene){
 const cache=new Map(),memo=(k,make)=>{if(!cache.has(k))cache.set(k,make());return cache.get(k)};
 const gray='#d2d5d4',edge='#b4babd',black='#232b34',rubber='#161c22',alloy='#a8b1b8';
 const color=v=>new T.Color(v).convertSRGBToLinear();
 renderer.physicallyCorrectLights=true;renderer.outputEncoding=T.sRGBEncoding;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const hemi=new T.HemisphereLight(0xf4f7ff,0xd3c8bb,1.22),key=new T.DirectionalLight(0xfff8ec,1.72),fill=new T.DirectionalLight(0xe3efff,.44),rim=new T.DirectionalLight(0xf4f8ff,.54);
 fill.position.set(2,.4,1.3);rim.position.set(1,1,-2);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00014;key.shadow.normalBias=1.6;scene.add(hemi,key,key.target,fill,rim);
 function canvas(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex}
 // Neutral studio softboxes supply broad reflections on the zinc and lacquer.
 let sky=canvas(512,256,(c,w,h)=>{let g=c.createLinearGradient(0,0,0,h);for(let [a,b] of [[0,'#eaf1ff'],[.42,'#8a97a8'],[.54,'#344358'],[1,'#acb1b8']])g.addColorStop(a,b);c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fff';for(let x of [40,202,332,464])c.fillRect(x,44,40,90)});
 let pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(sky).texture;pm.dispose();sky.dispose();
 const steel=canvas(512,512,(c,w,h)=>{let pix=c.createImageData(w,h),seed=233;for(let i=0;i<pix.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let a=192+(seed>>>26)*.7;pix.data.set([a,a+4,a+8,255],i)}c.putImageData(pix,0,0)});steel.wrapS=steel.wrapT=T.RepeatWrapping;steel.repeat.set(3,5);
 function paint(col,alpha=1,metal=.16,rough=.54){return memo([col,alpha,metal,rough].join(),()=>new T.MeshStandardMaterial({color:color(col),metalness:metal,roughness:rough,envMapIntensity:.45,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1}))}
 const zinc=new T.MeshStandardMaterial({color:color('#d4dce2'),map:steel,metalness:.43,roughness:.48,envMapIntensity:.65});
 const plain=new T.BoxGeometry(),quad=new T.PlaneGeometry(),pin=new T.CylinderGeometry(1,1,1,32);
 function add(group,g,m,x,y,z,sx=1,sy=1,sz=1){const obj=new T.Mesh(g,typeof m==='string'?paint(m):m);obj.position.set(x,-y,z);obj.scale.set(sx,sy,sz);obj.castShadow=!obj.material.transparent;obj.receiveShadow=true;group.add(obj);return obj}
 function block(parent,x,y,z,w,h,d,m,r=0){if(Math.min(w,h,d)<=0)return;
  if(!r)return add(parent,plain,m,x+w/2,y+h/2,z+d/2,w,h,d);
  r=Math.min(r,.49*Math.min(w,h,d));const g=memo('b'+[w,h,d,r],()=>{const geo=new T.BoxGeometry(w,h,d,4,4,4),p=geo.attributes.position,n=geo.attributes.normal,lim=new T.Vector3(w/2-r,h/2-r,d/2-r),neg=lim.clone().negate();for(let i=0;i<p.count;i++){
   let a=new T.Vector3().fromBufferAttribute(p,i);for(let k of ['x','y','z'])if(Math.abs(a[k])>.01&&Math.abs(a[k])<lim[k]+r-.001)a[k]=Math.sign(a[k])*lim[k];let q=a.clone().clamp(neg,lim),dir=a.sub(q);if(dir.lengthSq()<1e-9)continue;dir.normalize();n.setXYZ(i,dir.x,dir.y,dir.z);q.addScaledVector(dir,r);p.setXYZ(i,q.x,q.y,q.z)}return geo});return add(parent,g,m,x+w/2,y+h/2,z+d/2)
 }
 function cylinder(group,x,y,z,r,len,m,axis='z'){let v=add(group,pin,m,x,y,z,r,len,r);if(axis==='z')v.rotation.x=Math.PI/2;return v}
 function sticker(group,id,x,y,z,w,h,draw,back=false){let m=memo('s'+id,()=>new T.MeshBasicMaterial({map:canvas(Math.min(512,Math.max(32,Math.round(2048*w/h))),Math.min(2048,Math.max(64,Math.round(512*h/w))),draw),transparent:true,depthWrite:false}));let v=add(group,quad,m,x,y,z,w,h);if(back)v.rotation.y=Math.PI;v.castShadow=v.receiveShadow=false;return v}
 const ao=canvas(256,256,(c,w,h)=>{let g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'#101927ae');g.addColorStop(.6,'#16202e47');g.addColorStop(1,'#1c273800');c.fillStyle=g;c.fillRect(0,0,w,h)});
 function ground(model,w,h,d,floor,mode){let l=Math.max(w,h,d),y=floor?h+(P.cabinet&&(P.enclosure==='macro'||onlyParts)?20:Math.min(105,h*.065)):h;
  key.position.set(w*.5-.75*l,-h*.5+1.63*l,d+1.51*l);key.target.position.set(w*.5,-h*.5,d*.45);let cam=key.shadow.camera,s=Math.max(w*1.6,h*.96,d*1.4);Object.assign(cam,{left:-s,right:s,top:s,bottom:-s,near:1,far:l*6});cam.updateProjectionMatrix();key.shadow.normalBias=Math.min(2,l*.001);renderer.shadowMap.needsUpdate=true;
  if(mode!=='all')return;
  const wall=!floor,base=add(model,quad,memo('shadow',()=>new T.ShadowMaterial({opacity:.105,transparent:true,depthWrite:false})),w/2,wall?h/2:y+1,wall?-42:d*.5,l*10,l*10);base.castShadow=false;
  let shade=add(model,quad,memo('ao',()=>new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false})),w/2,wall?h*.51:y,wall?-41:d*.48,w*(wall?1.35:1.7),(wall?h*1.34:d*1.85));shade.castShadow=shade.receiveShadow=false;
  if(!wall){shade.rotation.x=base.rotation.x=-Math.PI/2}
 }
 function panel(group,w,h){block(group,0,0,-6,w,h,6,zinc,1.4);for(let x of [10,w-10])for(let y of [12,h-12]){cylinder(group,x,y,1,6.8,2,edge);cylinder(group,x,y,3,4.8,3,black);block(group,x-3,y-.5,4.5,6,1,.6,alloy)}}
 function shell(model,door,p,floor,a){let {w,h,d}=p;const r=Math.min(1,w/440,h/580,d/165),lip=Math.min(28*r,(w-size(1)[0])*.43),top=Math.min(32*r,(h-size(1)[1])*.43),j=4*r;
  let coat=paint(gray,a),trim=paint(edge,a),seal=paint(rubber,a),dark=paint(black,a),metal=paint(alloy,a,.6,.32);
  block(model,0,0,-6,w,h,6,coat,2);for(let x of [0,w-j])block(model,x,0,0,j,h,d-5,coat,1.4);
  for(let y of [0,h-j])block(model,j,y,0,w-j*2,j,d-5,coat,1.4);
  for(let x of [0,w-lip]){block(model,x,0,d-18,lip,h,12,coat,2);block(model,x?x:x+lip-j,top,d-44,j,h-top*2,29,trim,1);}
  for(let y of [0,h-top]){block(model,lip,y,d-18,w-2*lip,top,12,coat,2);block(model,lip,y?y:y+top-j,d-44,w-2*lip,j,29,trim,1)}
  for(let x of [lip*.5,w-lip*.5])sticker(model,'perfs'+Math.round(h),x,h*.5,d-5.8,lip*.46,h-2*top,(c,W,H)=>{c.fillStyle='#596169';let n=Math.floor(h/25);for(let i=0;i<n;i++)c.fillRect(.23*W,(i+.32)*H/n,.54*W,.34*H/n)});
  if(floor&&w>160){let pl=Math.min(105,h*.065);block(model,5,h,1,w-10,pl,d-10,paint('#353b42'),4);for(let x of [4,w-68])block(model,x,h,d-32,64,pl,27,black,3);block(model,68,h+6,d-12,w-136,pl-12,5,'#494f55',2)}
  else if(!floor)for(let x of [w*.1,w*.9])for(let y of [-15,h-25]){block(model,x-16,y,-12,32,40,5,metal,2);cylinder(model,x,y<0?-7:h+7,-6,4,3,black)}
  block(door,2,2,1,w-4,h-4,6,coat,2.2);
  if(a>.7){for(let x of [3,w-4])block(door,x,3,7,1,h-6,.4,'#91979a');for(let y of [3,h-4])block(door,3,y,7,w-6,1,.4,'#91979a')}

  for(let x of [4,w-9])block(door,x,6,-13,5,h-12,15,trim,1.3);
  for(let y of [5,h-10])block(door,7,y,-13,w-14,5,15,trim,1.3);
  for(let x of [13,w-20])block(door,x,14,-8,7,h-28,10,seal,3);
  for(let y of [14,h-21])block(door,15,y,-8,w-30,7,10,seal,3);
  for(let t of floor?[.09,.5,.91]:[.16,.84]){
   block(door,6,h*t-25,-19,19,50,9,dark,2);cylinder(model,0,h*t,d,6.5,61,dark,'y');for(let n of [-21,21])cylinder(model,0,h*t+n,d,6.8,3,metal,'y');
  }
  const lx=w-43*r,ly=h*.52;
  if(floor&&h>=250){block(door,lx-16,ly-94,7,32,188,13,dark,5);block(door,lx-10,ly-84,18,20,123,18,seal,6);cylinder(door,lx,ly+62,21,9,5,metal);block(door,lx-1,ly+57,24,2,10,1,black)}
  else{cylinder(door,lx,ly,11,15*r,9,dark);cylinder(door,lx,ly,17,10*r,6,metal);block(door,lx-1,ly-6*r,20,2,12*r,1.5,black)}
  block(door,lx-10*r,ly-18*r,-28,20*r,36*r,28,dark,2);block(door,lx,ly-6*r,-32,33*r,12*r,5,metal,1);
  const clear=(x,y,W,H)=>!p.items.some(q=>q.f===2&&q.x+q.w>x&&q.x<x+W&&q.y+q.h>y&&q.y<y+H);
  let y0=Math.min(116,h*.105);if(a>.5&&clear(w*.5-95*r,y0-26*r,190*r,52*r)){
   sticker(door,'yf',w*.5-27*r,y0,7.6,123*r,34*r,(c,W,H)=>{c.fillStyle='#27394d';c.fillRect(0,0,W,H);c.fillStyle='#3460de';c.fillRect(0,0,H,H);c.fillStyle='white';c.font='bold 76px Arial';c.fillText('YF',21,97);c.font='bold 57px Arial';c.fillText('YIFAN',167,71);c.font='27px Arial';c.fillText('E L E C T R I C',170,113)});
   sticker(door,'warn',w*.5+66*r,y0,7.7,41*r,37*r,(c,W,H)=>{c.fillStyle='#ffce27';c.lineWidth=24;c.lineJoin='round';c.beginPath();c.moveTo(256,26);c.lineTo(486,440);c.lineTo(26,440);c.closePath();c.fill();c.stroke();c.fillStyle='#191f25';c.beginPath();for(let [x,y] of [[268,124],[210,284],[267,263],[237,386],[321,213],[260,236],[303,124]])c.lineTo(x,y);c.fill()})
  }
  let pw=Math.min(w*.62,385),ph=pw*.62,py=h*.78;if(floor&&clear((w-pw)/2,py-ph/2,pw,ph)){
   block(door,(w-pw)/2,py-ph*.5,-34,pw,ph,28,dark,5);block(door,(w-pw)/2+10,py-ph*.5-26,-29,pw-20,60,4,paint('#e3dbc6',a),1);block(door,(w-pw)/2+5,py-ph*.5,-37,pw-10,ph*.22,4,paint('#475465',a),1)
  }
 }
 return {paint,block,cylinder,sticker,ground,panel,shell,color,add,quad,canvas,memo};
}
