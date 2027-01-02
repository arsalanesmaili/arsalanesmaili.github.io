/* Quiet local supply allocation: decorative, synthetic network. */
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

function allocation(network,demand){
  // Independent supplier-to-hub lanes, each with its own capacity.
  // Greedy allocation in increasing unit cost is optimal for this linear model.
  const candidates=network.map(f=>({...f,unitCost:f.fixedCost+Math.hypot(f.hub.x-demand.x,f.hub.y-demand.y)})).sort((a,b)=>a.unitCost-b.unitCost);
  let remaining=10;const result=[];
  for(const f of candidates){
    const flow=Math.min(remaining,f.capacity);
    if(flow>0)result.push({...f,flow});
    remaining-=flow;if(!remaining)break;
  }
  return result;
}

function backdrop(ctx,network,pointer,selected){
  const scale=.68;
  const local=p=>({x:pointer.x+(p.x-pointer.x)*scale,y:pointer.y+(p.y-pointer.y)*scale});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  // Same supplier/hub geometry as the active allocation, plus nearby illustrative
  // hub-to-hub connectivity. The latter is context, not an extra allocation lane.
  const close=network.slice().sort((a,b)=>distance(a.hub,pointer)-distance(b.hub,pointer)).slice(0,6);
  const facilities=close.slice();
  for(const f of selected)if(!facilities.some(a=>a.hub===f.hub))facilities.push(f);
  const points=facilities.map(f=>({h:local(f.hub),s:local(f.supplier),active:selected.some(a=>a.hub===f.hub)}));
  function edge(a,b,alpha){
    if(distance(a,b)<1)return;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
    ctx.lineWidth=.65;ctx.strokeStyle='rgba(76,92,103,'+alpha+')';ctx.stroke();
  }
  const links=new Set();
  for(let i=0;i<points.length;i++){
    const p=points[i];
    if(!p.active){edge(p.s,p.h,.12);edge(p.h,pointer,.075);}
    const near=points.map((q,j)=>({j,d:distance(p.h,q.h)})).filter(q=>q.j!==i&&q.d<108).sort((a,b)=>a.d-b.d).slice(0,2);
    for(const q of near){
      const key=[Math.min(i,q.j),Math.max(i,q.j)].join(':');
      if(!links.has(key)){links.add(key);edge(p.h,points[q.j].h,.125);}
    }
  }
  for(const p of points){
    if(p.active)continue;
    for(const q of [p.h,p.s]){
      ctx.beginPath();ctx.arc(q.x,q.y,1.15,0,Math.PI*2);
      ctx.fillStyle='rgba(76,92,103,.19)';ctx.fill();
    }
  }
}

function setup(doc,win){
  'use strict';
  const canvas=doc.getElementById('supply-background');
  if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const enabled=win.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let w=0,h=0,network=[],pointer=null,frame=0,timer=0;
  function ink(alpha){return 'rgba(76,92,103,'+(alpha*.80)+')';}
  function circle(p,r,alpha){
    ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=ink(alpha);ctx.fill();
  }
  function lane(a,b,flow,bend,accent=1){
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1)return;
    const c={x:(a.x+b.x)/2-dy/len*bend,y:(a.y+b.y)/2+dx/len*bend};
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(c.x,c.y,b.x,b.y);
    ctx.lineWidth=.65+.15*flow/7;ctx.lineCap='round';
    ctx.strokeStyle=ink((.12+.08*flow/7)*accent);ctx.stroke();
  }
  function draw(){
    frame=0;ctx.clearRect(0,0,w,h);
    if(!enabled.matches||!pointer||!network.length)return;
    const lanes=allocation(network,pointer);
    backdrop(ctx,network,pointer,lanes);
    lanes.forEach((f,i)=>{
      const bend=(i%2===0?1:-1)*Math.min(10,Math.hypot(f.hub.x-pointer.x,f.hub.y-pointer.y)*.08);
      // Compress the entire illustration around demand without changing the allocation.
      const local=p=>({x:pointer.x+(p.x-pointer.x)*.68,y:pointer.y+(p.y-pointer.y)*.68});
      const supplier=local(f.supplier),hub=local(f.hub);
      lane(supplier,hub,f.flow,-bend*.5);
      lane(hub,pointer,f.flow,bend,i===0?1.8:1);
      circle(supplier,1.5,.20);
      circle(hub,1.8,i===0?.46:.27);
    });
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
