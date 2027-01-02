/* A local least-cost accessibility field with one highlighted optimal route. Synthetic costs, no external dependencies. */
(function(){
function solveField(tx,ty,step,extent){
  const size=2*extent+1,n=size*size,dist=new Float64Array(n),cost=new Float64Array(n),parent=new Int32Array(n),seen=new Uint8Array(n);
  dist.fill(Infinity);parent.fill(-1);
  const nodes=[];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const gx=tx+x-extent,gy=ty+y-extent,px=(gx+.5)*step,py=(gy+.5)*step;
    nodes.push({x:px,y:py});
    // A fixed illustrative street network: periodically placed costly city blocks.
    const bx=((gx%9)+9)%9,by=((gy%8)+8)%8;
    const block=bx>=3&&bx<=4&&by>=2&&by<=4;
    cost[y*size+x]=1+.5*(.5+.5*Math.sin(px/95+py/130))+(block?7:0);
  }
  const source=extent*size+extent;dist[source]=0;
  const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
  for(let k=0;k<n;k++){
    let u=-1,best=Infinity;
    for(let i=0;i<n;i++)if(!seen[i]&&dist[i]<best){u=i;best=dist[i];}
    if(u<0)break;seen[u]=1;
    const x=u%size,y=Math.floor(u/size);
    for(const [dx,dy] of directions){
      const xx=x+dx,yy=y+dy;
      if(xx<0||yy<0||xx>=size||yy>=size)continue;
      const v=yy*size+xx,edge=step*Math.hypot(dx,dy)*(cost[u]+cost[v])/2;
      if(!seen[v]&&best+edge<dist[v]){dist[v]=best+edge;parent[v]=u;}
    }
  }
  const vectors=[];
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
    const i=y*size+x;
    if(i===source||cost[i]>5)continue;
    const dx=dist[i-1]-dist[i+1],dy=dist[i-size]-dist[i+size],norm=Math.hypot(dx,dy);
    if(norm>0)vectors.push({x:nodes[i].x,y:nodes[i].y,dx:dx/norm,dy:dy/norm});
  }
  return {vectors,nodes,dist,cost,parent,size,source};
}

function routeFrom(s,x,y){
  let best=-1,d=Infinity;
  for(let i=0;i<s.nodes.length;i++){
    if(s.cost[i]>5||i===s.source)continue;
    const p=s.nodes[i],r=(p.x-x)**2+(p.y-y)**2;
    if(r<d){d=r;best=i;}
  }
  const path=[];
  for(let u=best;u>=0;u=s.parent[u])path.push(u);
  return path;
}

function setup(doc,win){
  'use strict';
  const canvas=doc.getElementById('routing-background');
  if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const enabled=win.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const step=19,radius=224,extent=Math.ceil(radius/step)+3;
  let w=0,h=0,pointer=null,raf=0,solution=null,key='';
  function draw(){
    raf=0;ctx.clearRect(0,0,w,h);
    if(!enabled.matches||!pointer)return;
    const {x,y}=pointer,tx=Math.floor(x/step),ty=Math.floor(y/step),nextKey=tx+','+ty;
    if(nextKey!==key||!solution){solution=solveField(tx,ty,step,extent);key=nextKey;}
    ctx.lineCap='round';ctx.lineWidth=.8;
    // Keep the airy visual language of the original vector-field background.
    for(const p of solution.vectors){
      const r=Math.hypot(x-p.x,y-p.y);
      if(r>=radius||p.x<0||p.x>w||p.y<0||p.y>h)continue;
      const t=1-r/radius,fade=t*t*(3-2*t),length=1+10*fade;
      ctx.strokeStyle='rgba(64,82,94,'+(.17*fade)+')';
      ctx.beginPath();ctx.moveTo(p.x-p.dx*length/2,p.y-p.dy*length/2);
      ctx.lineTo(p.x+p.dx*length/2,p.y+p.dy*length/2);ctx.stroke();
    }
    // One nearby origin, connected by actual least-cost edges to the destination.
    // The route uses the same short-stroke vocabulary rather than a solid overlay.
    const ox=x+(x<185?135:-135),oy=y+(y<100?62:-62);
    const route=routeFrom(solution,ox,oy);
    if(route.length>1){
      ctx.beginPath();const first=solution.nodes[route[0]];ctx.moveTo(first.x,first.y);
      for(let i=1;i<route.length;i++){
        const p=solution.nodes[route[i]];
        if(i<route.length-1){
          const a=solution.nodes[route[i-1]],b=solution.nodes[route[i+1]],r=.16;
          ctx.lineTo(p.x+(a.x-p.x)*r,p.y+(a.y-p.y)*r);
          ctx.quadraticCurveTo(p.x,p.y,p.x+(b.x-p.x)*r,p.y+(b.y-p.y)*r);
        }else ctx.lineTo(p.x,p.y);
      }
      ctx.setLineDash([5,5]);ctx.lineWidth=1.25;ctx.lineJoin='round';
      ctx.strokeStyle='rgba(52,90,115,.43)';ctx.stroke();ctx.setLineDash([]);
      ctx.beginPath();ctx.arc(first.x,first.y,2.6,0,Math.PI*2);ctx.lineWidth=.9;ctx.strokeStyle='rgba(52,90,115,.43)';ctx.stroke();
    }
    const destination=solution.nodes[solution.source];
    ctx.beginPath();ctx.arc(destination.x,destination.y,2.3,0,Math.PI*2);ctx.fillStyle='rgba(52,90,115,.44)';ctx.fill();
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
