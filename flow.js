/* A cursor-responsive mathematical flow field; decorative, full viewport. */
(function field(doc,win){
  'use strict';
  const canvas=doc.getElementById('flow-background');
  if(!canvas||!win.matchMedia)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const enabled=win.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let w=0,h=0,raf=0,pointer=null,grid=[];
  const step=18, radius=230;
  function draw(){
    raf=0;
    ctx.clearRect(0,0,w,h);
    if(!enabled.matches)return;
    // A quiet stippled field, transforming locally into a smooth directional flow.
    ctx.fillStyle='rgba(63,79,88,.075)';
    ctx.beginPath();
    for(const p of grid){
      const r=pointer?Math.hypot(p.x-pointer.x,p.y-pointer.y):Infinity;
      if(r>=radius){ctx.rect(p.x-.55,p.y-.55,1.1,1.1);}
    }
    ctx.fill();
    if(!pointer)return;
    for(const p of grid){
      const dx=pointer.x-p.x,dy=pointer.y-p.y,r=Math.hypot(dx,dy);
      if(r>=radius)continue;
      const t=1-r/radius,weight=t*t*(3-2*t);
      // Flow lines follow a softened local attraction field with a slight curl.
      // This is a mathematical illustration, not measured data.
      const ambient=.40*Math.sin(p.y/125)+.32*Math.cos(p.x/155);
      const angle=Math.atan2(dy,dx)+.5*Math.sin(Math.PI*r/radius);
      const ax=Math.cos(ambient)*(1-weight)+Math.cos(angle)*weight;
      const ay=Math.sin(ambient)*(1-weight)+Math.sin(angle)*weight;
      const norm=Math.hypot(ax,ay)||1;
      const half=.55+5.5*weight;
      ctx.strokeStyle='rgba(63,79,88,'+(.075+.19*weight)+')';
      ctx.lineWidth=.85;
      ctx.lineCap='round';
      ctx.beginPath();
      ctx.moveTo(p.x-half*ax/norm,p.y-half*ay/norm);
      ctx.lineTo(p.x+half*ax/norm,p.y+half*ay/norm);
      ctx.stroke();
    }
  }
  function schedule(){if(!raf)raf=win.requestAnimationFrame(draw);}
  function resize(){
    if(raf){win.cancelAnimationFrame(raf);raf=0;}
    grid=[];w=win.innerWidth;h=win.innerHeight;
    if(!enabled.matches){canvas.width=1;canvas.height=1;return;}
    const dpr=Math.min(win.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    // The grid deliberately spans the entire viewport, including the reading column.
    for(let y=step/2;y<h;y+=step)for(let x=step/2;x<w;x+=step)grid.push({x,y});
    schedule();
  }
  function clear(){pointer=null;schedule();}
  win.addEventListener('pointermove',e=>{
    if(!enabled.matches||e.pointerType==='touch')return;
    pointer={x:e.clientX,y:e.clientY};schedule();
  },{passive:true});
  doc.documentElement.addEventListener('pointerleave',clear);
  win.addEventListener('blur',clear);
  win.addEventListener('resize',resize,{passive:true});
  const change=()=>{pointer=null;resize();};
  if(enabled.addEventListener)enabled.addEventListener('change',change);
  else if(enabled.addListener)enabled.addListener(change);
  resize();
})(document, window);
