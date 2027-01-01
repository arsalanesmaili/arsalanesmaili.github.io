/* Cursor-driven least-cost routes over an illustrative spatial network. No external dependencies. */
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
  const canvas=doc.getElementById('routing-background');if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const enabled=win.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let w=0,h=0,graph=null,trees=[],pointer=null,raf=0;
  function dot(p,r,alpha){ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle='rgba(61,84,96,'+alpha+')';ctx.fill();}
  function strokePath(path,alpha,width){
    if(path.length<2)return;
    ctx.beginPath();const first=graph.nodes[path[0]];ctx.moveTo(first.x,first.y);
    for(let i=1;i<path.length;i++){const p=graph.nodes[path[i]];ctx.lineTo(p.x,p.y);}
    ctx.strokeStyle='rgba(52,90,115,'+alpha+')';ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
  }
  function draw(){
    raf=0;ctx.clearRect(0,0,w,h);if(!enabled.matches||!graph)return;
    // At rest: an almost invisible, full-page set of intersections.
    ctx.fillStyle='rgba(61,84,96,.075)';ctx.beginPath();
    for(const p of graph.nodes){ctx.moveTo(p.x+1,p.y);ctx.arc(p.x,p.y,1,0,Math.PI*2);}ctx.fill();
    if(!pointer)return;
    const {x,y}=pointer,radius=220,target=graph.closest(x,y),end=graph.nodes[target];
    // Reveal only the streets around the cursor with a soft radial mask.
    const grad=ctx.createRadialGradient(x,y,0,x,y,radius);
    grad.addColorStop(0,'rgba(61,84,96,.17)');grad.addColorStop(.55,'rgba(61,84,96,.085)');grad.addColorStop(1,'rgba(61,84,96,0)');
    ctx.strokeStyle=grad;ctx.lineWidth=.65;ctx.beginPath();
    for(const {a,b} of graph.edges){
      const p=graph.nodes[a],q=graph.nodes[b];
      if(Math.abs((p.x+q.x)/2-x)>radius+50||Math.abs((p.y+q.y)/2-y)>radius+50)continue;
      ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
    }ctx.stroke();
    // Show the least-cost route from the better origin and a quieter comparison.
    const ranked=trees.slice().sort((a,b)=>a.dist[target]-b.dist[target]);
    if(ranked.length>1)strokePath(traceRoute(ranked[1],target),.14,.85);
    strokePath(traceRoute(ranked[0],target),.34,1.35);
    for(const t of ranked)dot(graph.nodes[t.source],2.5,t===ranked[0]?.34:.18);
    dot(end,2.2,.48);
    ctx.beginPath();ctx.arc(end.x,end.y,5.5,0,Math.PI*2);ctx.lineWidth=.8;ctx.strokeStyle='rgba(52,90,115,.33)';ctx.stroke();
  }
  function schedule(){if(!raf)raf=win.requestAnimationFrame(draw);}
  function resize(){
    if(raf){win.cancelAnimationFrame(raf);raf=0;}w=win.innerWidth;h=win.innerHeight;graph=null;trees=[];
    if(!enabled.matches){canvas.width=1;canvas.height=1;return;}
    const dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    graph=makeRoutingGraph(w,h);trees=graph.origins.map(o=>dijkstra(graph,o));schedule();
  }
  function clear(){pointer=null;schedule();}
  win.addEventListener('pointermove',e=>{if(!enabled.matches||e.pointerType==='touch')return;pointer={x:e.clientX,y:e.clientY};schedule();},{passive:true});
  doc.documentElement.addEventListener('pointerleave',clear);
  win.addEventListener('blur',clear);win.addEventListener('resize',resize,{passive:true});
  const change=()=>{pointer=null;resize();};
  if(enabled.addEventListener)enabled.addEventListener('change',change);else if(enabled.addListener)enabled.addListener(change);
  resize();
}
setup(document,window);
})();
