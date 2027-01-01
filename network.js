/* Decorative, cursor-driven shortest-path network. No external dependencies. */
(function initializeNetwork(doc, win) {
  'use strict';
  const canvas=doc.getElementById('network-background');
  const main=doc.querySelector('main.home');
  if(!canvas || !main || !win.matchMedia) return;
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  const wide=win.matchMedia('(min-width: 1040px) and (hover: hover) and (pointer: fine)');
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  let width=0,height=0,graphs=[],pointer=null,frame=0;
  const hypot=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  function rng(seed) {
    return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  }
  function buildGraph(left,right,seed,flip) {
    const random=rng(seed);
    const span=Math.min(right-left,300);
    const center=(left+right)/2;
    const cols=span<160?3:4,rows=6;
    const graphHeight=Math.min(height*.64,450);
    const top=(height-graphHeight)*.5;
    const dx=span/(cols-1),dy=graphHeight/(rows-1);
    const nodes=[];
    for(let y=0;y<rows;y++){
      for(let x=0;x<cols;x++){
        const index=y*cols+x;
        nodes.push({x:center-span/2+x*dx+(random()-.5)*dx*.32,y:top+y*dy+(random()-.5)*dy*.32,index});
      }
    }
    const edges=[],adj=nodes.map(()=>[]);
    function edge(a,b){
      const weight=hypot(nodes[a],nodes[b]);
      edges.push([a,b]);
      adj[a].push([b,weight]);adj[b].push([a,weight]);
    }
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const i=y*cols+x;
      if(x<cols-1)edge(i,i+1);
      if(y<rows-1)edge(i,i+cols);
      if(x<cols-1&&y<rows-1&&random()>.55)edge(i,i+cols+1);
    }
    return {nodes,edges,adj,source:Math.floor(rows/2)*cols+(flip?cols-1:0),center,left,right};
  }
  function shortestPath(graph,target){
    const n=graph.nodes.length,dist=Array(n).fill(Infinity),prev=Array(n).fill(-1),seen=Array(n).fill(false);
    dist[graph.source]=0;
    for(let i=0;i<n;i++){
      let u=-1;
      for(let j=0;j<n;j++)if(!seen[j]&&(u===-1||dist[j]<dist[u]))u=j;
      if(u===-1||!Number.isFinite(dist[u])||u===target)break;
      seen[u]=true;
      for(const [v,w] of graph.adj[u])if(!seen[v]&&dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u;}
    }
    const path=[];
    for(let u=target;u!==-1;u=prev[u])path.push(u);
    return path.reverse();
  }
  function line(a,b,color,lineWidth){
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
    ctx.strokeStyle=color;ctx.lineWidth=lineWidth;ctx.stroke();
  }
  function dot(p,r,color){
    ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  }
  function draw(){
    frame=0;
    ctx.clearRect(0,0,width,height);
    if(!wide.matches)return;
    const active=pointer&&!reduced.matches?graphs.reduce((best,g)=>!best||Math.abs(g.center-pointer.x)<Math.abs(best.center-pointer.x)?g:best,null):null;
    for(const g of graphs){
      const focus=g===active?{x:clamp(pointer.x,g.left,g.right),y:clamp(pointer.y,0,height)}:null;
      for(const [a,b] of g.edges){
        const p=g.nodes[a],q=g.nodes[b];
        const m={x:(p.x+q.x)/2,y:(p.y+q.y)/2};
        const strength=focus?Math.max(0,1-hypot(m,focus)/135):0;
        line(p,q,'rgba(83,106,118,'+(.10+.15*strength)+')',.75);
      }
      for(const p of g.nodes){
        const strength=focus?Math.max(0,1-hypot(p,focus)/105):0;
        dot(p,1.65+strength*.95,'rgba(83,106,118,'+(.24+.26*strength)+')');
      }
      dot(g.nodes[g.source],2.6,'rgba(52,90,115,.35)');
      if(focus){
        const target=g.nodes.reduce((best,p)=>hypot(p,focus)<hypot(best,focus)?p:best,g.nodes[0]).index;
        const route=shortestPath(g,target);
        for(let i=1;i<route.length;i++)line(g.nodes[route[i-1]],g.nodes[route[i]],'rgba(52,90,115,.52)',1.25);
        for(const id of route)dot(g.nodes[id],2.15,'rgba(52,90,115,.62)');
        const end=g.nodes[target];
        ctx.beginPath();ctx.arc(end.x,end.y,5.2,0,Math.PI*2);
        ctx.strokeStyle='rgba(52,90,115,.40)';ctx.lineWidth=.9;ctx.stroke();
      }
    }
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(draw);}
  function resize(){
    width=win.innerWidth;height=win.innerHeight;
    if(frame){win.cancelAnimationFrame(frame);frame=0;}
    graphs=[];
    if(!wide.matches){canvas.width=1;canvas.height=1;return;}
    const dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const bounds=main.getBoundingClientRect();
    // Keep the full graph outside the content column, with room for jitter.
    if(bounds.left>175)graphs.push(buildGraph(34,bounds.left-38,47,false));
    if(width-bounds.right>175)graphs.push(buildGraph(bounds.right+38,width-34,113,true));
    schedule();
  }
  function clear(){pointer=null;schedule();}
  win.addEventListener('pointermove',e=>{if(!wide.matches||reduced.matches||e.pointerType==='touch')return;pointer={x:e.clientX,y:e.clientY};schedule();},{passive:true});
  doc.documentElement.addEventListener('pointerleave',clear);
  win.addEventListener('blur',clear);
  win.addEventListener('resize',resize,{passive:true});
  const onPreference=()=>{pointer=null;resize();};
  for(const query of [wide,reduced]){
    if(query.addEventListener)query.addEventListener('change',onPreference);
    else if(query.addListener)query.addListener(onPreference);
  }
  resize();
})(document, window);
