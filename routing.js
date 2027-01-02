/* One quiet least-cost route. All network geometry is hidden. */
(function(){
function makeRoutingGraph(width,height){
  const cols=Math.max(5,Math.ceil(width/43)),rows=Math.max(5,Math.ceil(height/43));
  const dx=width/cols,dy=height/rows;
  const nodes=[],edges=[],adj=[];
  const noise=(x,y,k)=>{const a=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return a-Math.floor(a);};
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    nodes.push({x:(x+.5)*dx+(noise(x,y,1)-.5)*dx*.25,y:(y+.5)*dy+(noise(x,y,2)-.5)*dy*.25});
    adj.push([]);
  }
  function add(a,b){
    const p=nodes[a],q=nodes[b],cost=Math.hypot(p.x-q.x,p.y-q.y)*(1+.36*noise(a,b,3));
    edges.push({a,b,cost});adj[a].push({id:b,cost});adj[b].push({id:a,cost});
  }
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const i=y*cols+x;
    // A connected street-like mesh with sparse diagonal shortcuts.
    if(x<cols-1)add(i,i+1);
    if(y<rows-1)add(i,i+cols);
    if(x<cols-1&&y<rows-1&&noise(x,y,4)>.87)add(i,i+cols+1);
  }
  const closest=(x,y)=>{
    let best=0,d=Infinity;
    for(let i=0;i<nodes.length;i++){const p=nodes[i],v=(p.x-x)**2+(p.y-y)**2;if(v<d){d=v;best=i;}}
    return best;
  };
  const origins=[closest(width*.13,height*.24),closest(width*.85,height*.72)];
  return {nodes,edges,adj,origins,closest};
}

function dijkstra(graph,source){
  const n=graph.nodes.length,dist=new Float64Array(n),parent=new Int32Array(n),seen=new Uint8Array(n);
  dist.fill(Infinity);parent.fill(-1);dist[source]=0;
  for(let k=0;k<n;k++){
    let u=-1,best=Infinity;
    for(let i=0;i<n;i++)if(!seen[i]&&dist[i]<best){u=i;best=dist[i];}
    if(u===-1)break;seen[u]=1;
    for(const {id,cost} of graph.adj[u])if(!seen[id]&&best+cost<dist[id]){dist[id]=best+cost;parent[id]=u;}
  }
  return {dist,parent,source};
}

function traceRoute(tree,target){
  const path=[];
  for(let u=target;u!==-1;u=tree.parent[u])path.push(u);
  return path.reverse();
}

function setup(doc,win){
  'use strict';
  const canvas=doc.getElementById('routing-background');
  if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const enabled=win.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let w=0,h=0,graph=null,tree=null,pointer=null,raf=0,hideTimer=0;
  function draw(){
    raf=0;ctx.clearRect(0,0,w,h);
    if(!enabled.matches||!graph||!pointer)return;
    const target=graph.closest(pointer.x,pointer.y),path=traceRoute(tree,target);
    const first=graph.nodes[path[0]],end=graph.nodes[target];
    // Only a single least-cost path is visible; the underlying graph is never drawn.
    if(path.length>1){
      ctx.beginPath();ctx.moveTo(first.x,first.y);
      for(let i=1;i<path.length;i++){
        const p=graph.nodes[path[i]];
        if(i<path.length-1){
          const next=graph.nodes[path[i+1]],prev=graph.nodes[path[i-1]];
          const r=0.16;
          ctx.lineTo(p.x+(prev.x-p.x)*r,p.y+(prev.y-p.y)*r);
          ctx.quadraticCurveTo(p.x,p.y,p.x+(next.x-p.x)*r,p.y+(next.y-p.y)*r);
        }else ctx.lineTo(p.x,p.y);
      }
      ctx.strokeStyle='rgba(52,90,115,.22)';ctx.lineWidth=1;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
    }
    ctx.beginPath();ctx.arc(end.x,end.y,2,0,Math.PI*2);ctx.fillStyle='rgba(52,90,115,.32)';ctx.fill();
  }
  function schedule(){if(!raf)raf=win.requestAnimationFrame(draw);}
  function clear(){pointer=null;if(hideTimer){win.clearTimeout(hideTimer);hideTimer=0;}schedule();}
  function resize(){
    if(raf){win.cancelAnimationFrame(raf);raf=0;}
    w=win.innerWidth;h=win.innerHeight;graph=null;tree=null;pointer=null;
    if(hideTimer){win.clearTimeout(hideTimer);hideTimer=0;}
    if(!enabled.matches){canvas.width=1;canvas.height=1;return;}
    const dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    graph=makeRoutingGraph(w,h);tree=dijkstra(graph,graph.closest(w*.15,h*.25));schedule();
  }
  win.addEventListener('pointermove',e=>{
    if(!enabled.matches||e.pointerType==='touch')return;
    pointer={x:e.clientX,y:e.clientY};schedule();
    if(hideTimer)win.clearTimeout(hideTimer);
    hideTimer=win.setTimeout(()=>{hideTimer=0;pointer=null;schedule();},1400);
  },{passive:true});
  doc.documentElement.addEventListener('pointerleave',clear);
  win.addEventListener('blur',clear);win.addEventListener('resize',resize,{passive:true});
  if(enabled.addEventListener)enabled.addEventListener('change',resize);else if(enabled.addListener)enabled.addListener(resize);
  resize();
}
setup(document,window);
})();
