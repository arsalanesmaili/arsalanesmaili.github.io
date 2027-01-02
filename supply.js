/* Cursor-revealed synthetic network; weighted shortest path and animated flow pulse. */
(function(){
function buildGraph(w,h){
  const spacing=43,cols=Math.ceil(w/spacing)+3,rows=Math.ceil(h/spacing)+3;
  const nodes=[],edges=[],adj=[];
  function rand(i,j,k){const z=Math.sin(i*127.1+j*311.7+k*74.7)*43758.5453;return z-Math.floor(z);}
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    nodes.push({x:(i-1)*spacing+(rand(i,j,1)-.5)*20,y:(j-1)*spacing+(rand(i,j,2)-.5)*20});
    adj.push([]);
  }
  function link(a,b){
    const p=nodes[a],q=nodes[b],length=Math.hypot(p.x-q.x,p.y-q.y);
    const cost=length*(1+.38*rand(a,b,3));
    edges.push({a,b,length,cost});adj[a].push({to:b,cost});adj[b].push({to:a,cost});
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*cols+i;
    if(i+1<cols)link(a,a+1);
    if(j+1<rows)link(a,a+cols);
    if(i+1<cols&&j+1<rows&&rand(i,j,4)>.38){
      if(rand(i,j,5)>.5)link(a,a+cols+1);else link(a+1,a+cols);
    }
  }
  return {nodes,edges,adj,spacing};
}

function nearestNode(graph,pointer,w,h){
  let target=-1,best=Infinity;
  for(let i=0;i<graph.nodes.length;i++){
    const p=graph.nodes[i];
    if(p.x<0||p.y<0||p.x>w||p.y>h)continue;
    const d=(p.x-pointer.x)**2+(p.y-pointer.y)**2;
    if(d<best){best=d;target=i;}
  }
  return target;
}

function findRoute(graph,target,w,h,radius,previous=null,random=Math.random){
  const nodes=graph.nodes,empty={ids:[],points:[],target};
  if(target<0)return empty;
  const destination=nodes[target],d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const local=[];
  for(let i=0;i<nodes.length;i++)if(d(nodes[i],destination)<radius&&nodes[i].x>=0&&nodes[i].x<=w&&nodes[i].y>=0&&nodes[i].y<=h)local.push(i);
  if(local.length<2)return empty;
  const allowed=new Set(local);
  // Solve toward the destination first, so every candidate origin is reachable
  // and its eventual route is an actual minimum-cost graph path.
  const dist=new Map(local.map(i=>[i,Infinity])),next=new Map(),seen=new Set();
  dist.set(target,0);
  for(let count=0;count<local.length;count++){
    let u=-1,low=Infinity;
    for(const i of local)if(!seen.has(i)&&dist.get(i)<low){low=dist.get(i);u=i;}
    if(u<0)break;
    seen.add(u);
    for(const e of graph.adj[u]){
      if(!allowed.has(e.to)||seen.has(e.to))continue;
      const alt=low+e.cost;
      if(alt<dist.get(e.to)){dist.set(e.to,alt);next.set(e.to,u);}
    }
  }
  function sector(p){return (Math.round(Math.atan2(p.y-destination.y,p.x-destination.x)/(Math.PI/4))+8)%8;}
  const candidates=[];
  for(const i of local){
    if(i===target||!Number.isFinite(dist.get(i)))continue;
    const range=d(nodes[i],destination);
    let u=i;
    while(next.has(u)&&next.get(u)!==target)u=next.get(u);
    if(next.get(u)!==target)continue;
    candidates.push({source:i,range,sector:sector(nodes[i]),arrival:sector(nodes[u])});
  }
  if(!candidates.length)return empty;
  let pool=candidates.filter(c=>c.range>=radius*.40&&c.range<=radius*.75);
  if(!pool.length)pool=candidates;
  // Avoid repeating the origin direction AND the final approach when possible.
  if(previous){
    const different=pool.filter(c=>c.sector!==previous.sector&&c.arrival!==previous.arrival);
    const differentArrival=pool.filter(c=>c.arrival!==previous.arrival);
    const differentOrigin=pool.filter(c=>c.sector!==previous.sector);
    if(different.length)pool=different;else if(differentArrival.length)pool=differentArrival;else if(differentOrigin.length)pool=differentOrigin;
  }
  // Sample an available direction uniformly rather than favoring dense sectors.
  const sectors=[...new Set(pool.map(c=>c.sector))];
  const chosenSector=sectors[Math.min(sectors.length-1,Math.floor(random()*sectors.length))];
  pool=pool.filter(c=>c.sector===chosenSector);
  const chosen=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
  const ids=[chosen.source];
  while(ids[ids.length-1]!==target){
    const n=next.get(ids[ids.length-1]);if(n===undefined)return empty;ids.push(n);
  }
  return {ids,points:ids.map(i=>nodes[i]),source:chosen.source,target,cost:dist.get(chosen.source),sector:chosen.sector,arrival:chosen.arrival};
}

function paint(ctx,graph,pointer,route,radius,opacity,phase){
  const ink=a=>'rgba(76,92,103,'+Math.max(0,Math.min(1,a*opacity))+')';
  const fade=p=>{const t=Math.max(0,1-Math.hypot(p.x-pointer.x,p.y-pointer.y)/radius);return t*t*(3-2*t);};
  const weights=graph.nodes.map(fade);
  ctx.lineCap='round';ctx.lineJoin='round';
  // The graph is fixed in space; the cursor reveals a softly fading neighborhood.
  for(const e of graph.edges){
    const a=weights[e.a],b=weights[e.b];
    if(a<=0&&b<=0)continue;
    const p=graph.nodes[e.a],q=graph.nodes[e.b];
    const gradient=ctx.createLinearGradient(p.x,p.y,q.x,q.y);
    gradient.addColorStop(0,ink(.09*a));gradient.addColorStop(1,ink(.09*b));
    ctx.strokeStyle=gradient;ctx.lineWidth=.65;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
  }
  for(let i=0;i<graph.nodes.length;i++){
    const a=weights[i];if(a<.015)continue;
    const p=graph.nodes[i];ctx.beginPath();ctx.arc(p.x,p.y,1.15,0,Math.PI*2);
    ctx.fillStyle=ink(.16*a);ctx.fill();
  }
  const points=route.points;
  if(points.length<2)return;
  // Every highlighted segment is an existing edge, ending at the snapped graph node.
  ctx.lineWidth=.9;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.y-a.y);
    if(len<.01)continue;
    const g=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
    g.addColorStop(0,ink(.055+.13*fade(a)));g.addColorStop(1,ink(.055+.13*fade(b)));
    ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  const cumulative=[0];
  for(let i=1;i<points.length;i++)cumulative.push(cumulative[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  const total=cumulative[cumulative.length-1];if(total<1)return;
  // A single quiet pulse traverses the route, with a short tapered trail.
  const travel=Math.min(1,phase/.90)*total;
  const visibility=Math.min(1,phase/.07,(1-phase)/.10);
  if(visibility<=0)return;
  function at(s){
    s=Math.max(0,Math.min(total,s));
    let i=1;while(i<cumulative.length-1&&cumulative[i]<s)i++;
    const a=points[i-1],b=points[i],t=(s-cumulative[i-1])/(cumulative[i]-cumulative[i-1]||1);
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  }
  const trail=22;
  for(let j=0;j<12;j++){
    const a=Math.max(0,travel-trail+(j/12)*trail),b=Math.max(0,travel-trail+((j+1)/12)*trail);
    if(b<=a)continue;
    const p=at(a),q=at(b);
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
    ctx.lineWidth=1.2;ctx.strokeStyle=ink(.30*visibility*((j+1)/12)**1.6);ctx.stroke();
  }
  const p=at(travel);ctx.beginPath();ctx.arc(p.x,p.y,1.6,0,Math.PI*2);
  ctx.fillStyle=ink(.47*visibility);ctx.fill();
}

function setup(doc,win){
  'use strict';
  const canvas=doc.getElementById('supply-background');if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const enabled=win.matchMedia('(prefers-reduced-motion: no-preference)');
  let w=0,h=0,graph=null,pointer=null,route=null,dirty=true,frame=0,lastMove=0,started=0,lastDirection=null,touchMode=false;
  const hold=6800,fadeTime=1800,cycle=1900;
  function radius(){return touchMode?Math.min(175,w*.43):210;}
  function draw(now){
    frame=0;ctx.clearRect(0,0,w,h);
    if(!enabled.matches||!pointer||!graph)return;
    const age=Math.max(0,now-lastMove);
    if(age>=hold+fadeTime){pointer=null;route=null;return;}
    const r=radius();
    if(dirty||!route){
      const target=nearestNode(graph,pointer,w,h);
      if(!route||route.target!==target){route=findRoute(graph,target,w,h,r,lastDirection);lastDirection=route;started=now;}
      dirty=false;
    }
    const opacity=(age<=hold?1:1-(age-hold)/fadeTime)*(touchMode?.85:1);
    if(now-started>=cycle){
      route=findRoute(graph,route.target,w,h,r,lastDirection);lastDirection=route;started=now;
    }
    const phase=Math.max(0,now-started)/cycle;
    paint(ctx,graph,pointer,route,r,opacity,phase);
    schedule();
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(draw);}
  function clear(){
    if(frame){win.cancelAnimationFrame(frame);frame=0;}
    pointer=null;route=null;dirty=true;ctx.clearRect(0,0,w,h);
  }
  function resize(){
    const width=win.innerWidth,height=win.innerHeight;
    // Mobile browser address-bar changes often resize only the viewport height.
    // Preserve an active touch effect across such changes when possible.
    const preserve=touchMode&&pointer&&width===w&&enabled.matches;
    if(!preserve)clear();
    w=width;h=height;graph=null;route=null;dirty=true;
    if(!enabled.matches){canvas.width=1;canvas.height=1;return;}
    const dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);graph=buildGraph(w,h);
    if(preserve){pointer={x:Math.min(w,pointer.x),y:Math.min(h,pointer.y)};schedule();}
  }
  function activate(x,y,touch){
    if(!enabled.matches)return;
    const now=win.performance.now();
    if(!pointer||touchMode!==touch){started=now;route=null;}
    touchMode=touch;pointer={x,y};lastMove=now;dirty=true;schedule();
  }
  if(win.PointerEvent){
    win.addEventListener('pointerdown',e=>{
      if(e.isPrimary===false)return;
      activate(e.clientX,e.clientY,e.pointerType==='touch');
    },{passive:true});
    win.addEventListener('pointermove',e=>{
      if(e.isPrimary===false)return;
      activate(e.clientX,e.clientY,e.pointerType==='touch');
    },{passive:true});
  }else{
    win.addEventListener('mousemove',e=>activate(e.clientX,e.clientY,false),{passive:true});
    const touch=e=>{const t=e.touches[0];if(t)activate(t.clientX,t.clientY,true);};
    win.addEventListener('touchstart',touch,{passive:true});
    win.addEventListener('touchmove',touch,{passive:true});
  }
  // Touch release is not hover exit: let the pulse complete, then fade normally.
  doc.documentElement.addEventListener('pointerleave',e=>{if(!touchMode&&e.pointerType!=='touch')clear();});
  win.addEventListener('blur',clear);win.addEventListener('resize',resize,{passive:true});
  if(enabled.addEventListener)enabled.addEventListener('change',resize);else if(enabled.addListener)enabled.addListener(resize);
  resize();
}
setup(document,window);
})();
