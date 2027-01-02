/* Local least-cost accessibility field. The illustrative network is never drawn. */
(function(){
function costAt(x,y){
  // Synthetic spatial impedance: smooth, overlapping high-cost areas.
  const a=Math.sin(x/93+y/137),b=Math.cos(x/151-y/82);
  return 1+.65*(.5+.5*a)*(.5+.5*b)+.30*(.5+.5*Math.sin(x/65-y/111));
}

function solveField(tx,ty,step,extent){
  const size=2*extent+1,n=size*size,dist=new Float64Array(n),cost=new Float64Array(n),seen=new Uint8Array(n);
  dist.fill(Infinity);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)cost[y*size+x]=costAt((tx+x-extent+.5)*step,(ty+y-extent+.5)*step);
  const source=extent*size+extent;dist[source]=0;
  const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
  for(let k=0;k<n;k++){
    let u=-1,best=Infinity;
    for(let i=0;i<n;i++)if(!seen[i]&&dist[i]<best){u=i;best=dist[i];}
    if(u<0)break;
    seen[u]=1;
    const x=u%size,y=Math.floor(u/size);
    for(const [dx,dy] of directions){
      const xx=x+dx,yy=y+dy;
      if(xx<0||yy<0||xx>=size||yy>=size)continue;
      const v=yy*size+xx;
      const edge=step*Math.hypot(dx,dy)*(cost[u]+cost[v])/2;
      if(!seen[v]&&best+edge<dist[v])dist[v]=best+edge;
    }
  }
  const vectors=[];
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
    const i=y*size+x;
    if(i===source)continue;
    // Negative spatial gradient of the computed least-cost travel-distance field.
    const dx=dist[i-1]-dist[i+1],dy=dist[i-size]-dist[i+size],norm=Math.hypot(dx,dy);
    if(norm>0)vectors.push({x:(tx+x-extent+.5)*step,y:(ty+y-extent+.5)*step,dx:dx/norm,dy:dy/norm});
  }
  return {vectors,dist,cost,size,source};
}

function setup(doc,win){
  'use strict';
  const canvas=doc.getElementById('routing-background');
  if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const enabled=win.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const step=19,radius=215,extent=Math.ceil(radius/step)+3;
  let w=0,h=0,pointer=null,raf=0,solution=null,key='';
  function draw(){
    raf=0;ctx.clearRect(0,0,w,h);
    if(!enabled.matches||!pointer)return;
    const {x,y}=pointer,tx=Math.floor(x/step),ty=Math.floor(y/step),nextKey=tx+','+ty;
    if(nextKey!==key||!solution){solution=solveField(tx,ty,step,extent);key=nextKey;}
    ctx.lineCap='round';ctx.lineWidth=.8;
    for(const p of solution.vectors){
      const rx=x-p.x,ry=y-p.y,r=Math.hypot(rx,ry);
      if(r>=radius||p.x<0||p.x>w||p.y<0||p.y>h)continue;
      const u=1-r/radius;
      const fade=u*u*(3-2*u);
      // Blend near the cursor for a soft, continuous focal point between grid cells.
      const blend=Math.max(0,1-r/54)*.65;
      let vx=p.dx*(1-blend)+(r?rx/r:0)*blend,vy=p.dy*(1-blend)+(r?ry/r:0)*blend;
      const norm=Math.hypot(vx,vy)||1;vx/=norm;vy/=norm;
      const length=.8+10.7*fade;
      ctx.strokeStyle='rgba(64,82,94,'+(.20*fade)+')';
      ctx.beginPath();ctx.moveTo(p.x-vx*length/2,p.y-vy*length/2);
      ctx.lineTo(p.x+vx*length/2,p.y+vy*length/2);ctx.stroke();
    }
  }
  function schedule(){if(!raf)raf=win.requestAnimationFrame(draw);}
  function clear(){pointer=null;schedule();}
  function resize(){
    if(raf){win.cancelAnimationFrame(raf);raf=0;}
    w=win.innerWidth;h=win.innerHeight;pointer=null;solution=null;key='';
    if(!enabled.matches){canvas.width=1;canvas.height=1;return;}
    const dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);schedule();
  }
  win.addEventListener('pointermove',e=>{if(!enabled.matches||e.pointerType==='touch')return;pointer={x:e.clientX,y:e.clientY};schedule();},{passive:true});
  doc.documentElement.addEventListener('pointerleave',clear);
  win.addEventListener('blur',clear);win.addEventListener('resize',resize,{passive:true});
  if(enabled.addEventListener)enabled.addEventListener('change',resize);else if(enabled.addListener)enabled.addListener(resize);
  resize();
}
setup(document,window);
})();
