let chatBounds=null;
function setupChatWindow(){
 const d=$('dialog'),panel=$('assist');if(!panel?.classList.contains('aiConnect'))return;
 const zoom=document.createElement('button');zoom.id='chatZoom';zoom.type='button';panel.append(zoom);
 const limit=(x,min,max)=>Math.max(min,Math.min(x,max));
 function fit(){
  const W=innerWidth-12,H=innerHeight-12;
  chatBounds??={w:Math.min(620,W*.9),h:Math.min(440,H*.9)};
  let {w,h,x=(innerWidth-w)/2,y=(innerHeight-h)/2,full}=chatBounds;
  w=full?W:Math.min(w,W);h=full?H:Math.min(h,H);
  x=limit(x,6,innerWidth-w-6);y=limit(y,6,innerHeight-h-6);
  for(const [k,v] of Object.entries({w,h,x,y}))d.style.setProperty('--chat-'+k,v+'px');
  zoom.textContent=full?'还原':'最大化';
 }
 zoom.onclick=()=>{chatBounds.full=!chatBounds.full;fit()};
 const heading=$('heading');
 heading.title='按住标题栏拖动窗口';
 heading.onpointerdown=e=>{
  if(e.button!==0||chatBounds.full)return;
  e.preventDefault();heading.setPointerCapture(e.pointerId);
  const r=d.getBoundingClientRect();
  heading.onpointermove=m=>{
   if(m.pointerId!==e.pointerId)return;
   chatBounds={w:r.width,h:r.height,x:r.left+m.clientX-e.clientX,y:r.top+m.clientY-e.clientY};
   fit();
  };
 };
 heading.onpointerup=e=>{if(heading.hasPointerCapture(e.pointerId))heading.releasePointerCapture(e.pointerId)};
 heading.onlostpointercapture=()=>heading.onpointermove=null;
 for(const edge of ['n','s','e','w','ne','nw','se','sw']){
  const grip=document.createElement('div');grip.className='chatGrip';grip.dataset.edge=edge;grip.style.cursor=edge+'-resize';panel.append(grip);
  grip.onpointerdown=e=>{
   if(e.button!==0)return;e.preventDefault();grip.setPointerCapture(e.pointerId);
   const r=d.getBoundingClientRect(),minW=Math.min(innerWidth-12,440),minH=Math.min(innerHeight-12,320);
   grip.onpointermove=m=>{
    if(m.pointerId!==e.pointerId)return;
    const dx=m.clientX-e.clientX,dy=m.clientY-e.clientY;
    const x=edge.includes('w')?limit(r.left+dx,6,r.right-minW):r.left;
    const y=edge.includes('n')?limit(r.top+dy,6,r.bottom-minH):r.top;
    const right=edge.includes('e')?limit(r.right+dx,r.left+minW,innerWidth-6):r.right;
    const bottom=edge.includes('s')?limit(r.bottom+dy,r.top+minH,innerHeight-6):r.bottom;
    chatBounds={x,y,w:right-x,h:bottom-y};fit();
   };
   grip.onlostpointercapture=()=>grip.onpointermove=null;
  };
 }
 fit();window.addEventListener('resize',fit);
 d.addEventListener('close',()=>{
  window.removeEventListener('resize',fit);
  heading.onpointerdown=heading.onpointermove=heading.onpointerup=heading.onlostpointercapture=null;
  heading.removeAttribute('title');
 },{once:true});
}
