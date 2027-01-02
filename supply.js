/* A small, capacity-constrained supply network: suppliers, hubs and demand. */
(function(){
function facilities(w,h){
  const result=[],spacing=132;
  const noise=(x,y,k)=>{const v=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return v-Math.floor(v);};
  for(let j=-1;j<=Math.ceil(h/spacing);j++)for(let i=-1;i<=Math.ceil(w/spacing);i++){
    const hub={x:(i+.5+(j%2)*.25)*spacing+(noise(i,j,1)-.5)*36,y:(j+.5)*spacing+(noise(i,j,2)-.5)*36};
    const angle=noise(i,j,3)*Math.PI*2,len=46+noise(i,j,4)*20;
    const supplier={x:hub.x+Math.cos(angle)*len,y:hub.y+Math.sin(angle)*len};
    result.push({hub,supplier,capacity:5+Math.floor(noise(i,j,5)*3),fixedCost:len*.45+noise(i,j,6)*14});
  }
  return result;
}

function nearbyCandidates(network,demand){
  const candidates=network.map(f=>({...f,unitCost:f.fixedCost+Math.hypot(f.hub.x-demand.x,f.hub.y-demand.y)})).sort((a,b)=>a.unitCost-b.unitCost).slice(0,3);
  let remaining=10;
  return candidates.map(f=>{const flow=Math.min(remaining,f.capacity);remaining-=flow;return {...f,flow};});
}
function renderNetwork(ctx,network,pointer){
  const lanes=nearbyCandidates(network,pointer);
  const local=p=>({x:pointer.x+(p.x-pointer.x)*.68,y:pointer.y+(p.y-pointer.y)*.68});
  const ink=a=>'rgba(76,92,103,'+a+')';
  function lane(a,b,alpha,bend,width){
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1)return;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo((a.x+b.x)/2-dy/len*bend,(a.y+b.y)/2+dx/len*bend,b.x,b.y);
    ctx.strokeStyle=ink(alpha);ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke();
  }
  function hub(p,active,preferred){
    ctx.beginPath();ctx.arc(p.x,p.y,3.4,0,Math.PI*2);
    ctx.fillStyle='#fafaf9';ctx.fill();ctx.strokeStyle=ink(preferred?.62:active?.43:.24);ctx.lineWidth=.9;ctx.stroke();
    if(active){ctx.beginPath();ctx.arc(p.x,p.y,1.25,0,Math.PI*2);ctx.fillStyle=ink(preferred?.65:.45);ctx.fill();}
  }
  function supplier(p,active){
    ctx.fillStyle='#fafaf9';ctx.fillRect(p.x-2.4,p.y-2.4,4.8,4.8);
    ctx.strokeStyle=ink(active?.43:.23);ctx.lineWidth=.85;ctx.strokeRect(p.x-2.4,p.y-2.4,4.8,4.8);
  }
  const points=lanes.map((f,i)=>({...f,index:i,s:local(f.supplier),h:local(f.hub)}));
  // Draw unselected alternatives first. Three branches make the network visible,
  // while only the two allocated supply chains receive stronger contrast.
  for(const f of points.slice().reverse()){
    const bend=(f.index%2===0?1:-1)*Math.min(7,Math.hypot(f.h.x-pointer.x,f.h.y-pointer.y)*.08);
    lane(f.s,f.h,f.flow?.15:.07,-bend*.5,.75);
    lane(f.h,pointer,f.index===0?.24:f.flow?.14:.07,bend,f.index===0?.95:.7);
  }
  for(const f of points){supplier(f.s,!!f.flow);hub(f.h,!!f.flow,f.index===0);}
  // One small destination ring completes the supplier–hub–demand hierarchy.
  ctx.beginPath();ctx.arc(pointer.x,pointer.y,2.8,0,Math.PI*2);ctx.fillStyle='#fafaf9';ctx.fill();ctx.strokeStyle=ink(.44);ctx.lineWidth=.85;ctx.stroke();
}
function setup(doc,win){
  'use strict';
  const canvas=doc.getElementById('supply-background');
  if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const enabled=win.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let w=0,h=0,network=[],pointer=null,frame=0,timer=0;
  function draw(){
    frame=0;ctx.clearRect(0,0,w,h);
    if(!enabled.matches||!pointer||!network.length)return;
    renderNetwork(ctx,network,pointer);
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(draw);}
  function clear(){pointer=null;if(timer){win.clearTimeout(timer);timer=0;}schedule();}
  function resize(){
    if(frame){win.cancelAnimationFrame(frame);frame=0;}
    if(timer){win.clearTimeout(timer);timer=0;}
    w=win.innerWidth;h=win.innerHeight;pointer=null;network=[];
    if(!enabled.matches){canvas.width=1;canvas.height=1;return;}
    const dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);network=facilities(w,h);schedule();
  }
  win.addEventListener('pointermove',e=>{
    if(!enabled.matches||e.pointerType==='touch')return;
    pointer={x:e.clientX,y:e.clientY};schedule();
    if(timer)win.clearTimeout(timer);
    timer=win.setTimeout(()=>{timer=0;pointer=null;schedule();},1600);
  },{passive:true});
  doc.documentElement.addEventListener('pointerleave',clear);
  win.addEventListener('blur',clear);win.addEventListener('resize',resize,{passive:true});
  if(enabled.addEventListener)enabled.addEventListener('change',resize);else if(enabled.addListener)enabled.addListener(resize);
  resize();
}

setup(document,window);
})();
