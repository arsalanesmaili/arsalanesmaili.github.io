/* Cursor-revealed contours of an illustrative mathematical cost surface. */
(function contours(doc,win){
  'use strict';
  const canvas=doc.getElementById('terrain-background'),main=doc.querySelector('main.home');
  if(!canvas||!main||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const wide=win.matchMedia('(min-width: 1040px) and (hover: hover) and (pointer: fine)');
  const reduce=win.matchMedia('(prefers-reduced-motion: reduce)');
  let w=0,h=0,dpr=1,regions=[],segments=[],pointer=null,raf=0;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  // A synthetic accessibility/cost surface: curved ridges and smooth local extrema.
  function field(x,y){
    const a=x/190,b=y/190;
    return .7*Math.sin(a*.94+b*.39)+.46*Math.cos(b*1.26-a*.55)+
      .23*Math.sin(a*1.92+b*1.38)+.18*Math.cos(a*2.5-b*.84);
  }
  function makeContours(){
    const step=9, xs=Math.ceil(w/step),ys=Math.ceil(h/step),grid=[];
    for(let j=0;j<=ys;j++){
      const row=[];
      for(let i=0;i<=xs;i++)row.push(field(i*step,j*step));
      grid.push(row);
    }
    const result=[];
    for(let level=-1.6;level<=1.61;level+=.115){
      const lines=[];
      for(let j=0;j<ys;j++)for(let i=0;i<xs;i++){
        const points=[[i*step,j*step],[(i+1)*step,j*step],[(i+1)*step,(j+1)*step],[i*step,(j+1)*step]];
        const values=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]];
        const hits=[];
        for(let k=0;k<4;k++){
          const n=(k+1)%4;
          if((values[k]<level)===(values[n]<level))continue;
          const t=(level-values[k])/(values[n]-values[k]);
          hits.push([points[k][0]+t*(points[n][0]-points[k][0]),points[k][1]+t*(points[n][1]-points[k][1])]);
        }
        if(hits.length===2)lines.push(hits);
        else if(hits.length===4){
          // Resolve saddle cells with the value at their center.
          if((field((i+.5)*step,(j+.5)*step)<level)===(values[0]<level))lines.push([hits[0],hits[1]],[hits[2],hits[3]]);
          else lines.push([hits[0],hits[3]],[hits[1],hits[2]]);
        }
      }
      result.push(lines);
    }
    return result;
  }
  function reveal(x,y,r,alpha){
    // Only a soft-edged circular window is illuminated, never the entire surface.
    ctx.save();
    ctx.beginPath();
    for(const [left,right] of regions)ctx.rect(left,0,right-left,h);
    ctx.clip();
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba(89,107,107,'+alpha+')');
    g.addColorStop(.42,'rgba(89,107,107,'+(alpha*.77)+')');
    g.addColorStop(1,'rgba(89,107,107,0)');
    ctx.strokeStyle=g;
    ctx.lineWidth=.85;
    ctx.lineCap='round';
    for(const lines of segments){
      ctx.beginPath();
      for(const [a,b] of lines){
        if(Math.min(a[0],b[0])>x+r||Math.max(a[0],b[0])<x-r||Math.min(a[1],b[1])>y+r||Math.max(a[1],b[1])<y-r)continue;
        ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function draw(){
    raf=0;ctx.clearRect(0,0,w,h);
    if(!wide.matches||reduce.matches||!regions.length)return;
    // A single very faint, cropped motif at the lower right when idle.
    reveal(w+18,h*.78,Math.min(245,w*.19),.12);
    if(pointer){
      const r=regions.reduce((best,region)=>{
        const distance=region=>Math.abs(pointer.x-clamp(pointer.x,region[0],region[1]));
        return !best||distance(region)<distance(best)?region:best;
      },null);
      const x=clamp(pointer.x,r[0],r[1]);
      const distance=Math.abs(x-pointer.x);
      const alpha=.32*Math.max(.27,1-distance/440);
      reveal(x,pointer.y,190,alpha);
    }
  }
  function schedule(){if(!raf)raf=win.requestAnimationFrame(draw);}
  function resize(){
    w=win.innerWidth;h=win.innerHeight;
    if(raf){win.cancelAnimationFrame(raf);raf=0;}
    regions=[];segments=[];
    if(!wide.matches||reduce.matches){canvas.width=1;canvas.height=1;return;}
    dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const bounds=main.getBoundingClientRect();
    if(bounds.left>130)regions.push([0,bounds.left-24]);
    if(w-bounds.right>130)regions.push([bounds.right+24,w]);
    if(regions.length)segments=makeContours();
    schedule();
  }
  function clear(){pointer=null;schedule();}
  win.addEventListener('pointermove',e=>{
    if(!wide.matches||reduce.matches||e.pointerType==='touch')return;
    pointer={x:e.clientX,y:e.clientY};schedule();
  },{passive:true});
  doc.documentElement.addEventListener('pointerleave',clear);
  win.addEventListener('blur',clear);
  win.addEventListener('resize',resize,{passive:true});
  for(const query of [wide,reduce]){
    const change=()=>{pointer=null;resize();};
    if(query.addEventListener)query.addEventListener('change',change);
    else if(query.addListener)query.addListener(change);
  }
  resize();
})(document, window);
