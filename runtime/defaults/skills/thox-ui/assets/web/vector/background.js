/* The two ribbons are continuous parametric curves, drawn only while visible. */
(() => {
  const canvas=$('#waves'),ctx=canvas.getContext('2d');
  let w,h,dpr,handle=0,prev=0,settings;
  function paint(time){
    ctx.clearRect(0,0,w,h);
    const t=time/9000;
    if(settings.stars){
      for(let i=0;i<195;i++){
        const x=(Math.sin(i*104.5)*.5+.5)*w, y=(Math.sin(i*34.91+92.3)*.5+.5)*h;
        ctx.fillStyle='rgba(79,204,227,'+(.27+.22*Math.sin(i*7.2+t*5))+')';
        const r=i%5===0?1.5:.9;
        ctx.fillRect(x,y,r,r);
      }
    }
    if(!settings.waves)return;
    for(let side=0;side<2;side++){
      ctx.save();
      if(side){ctx.translate(w,h);ctx.scale(-1,-1)}
      const gradient=ctx.createLinearGradient(0,0,w*.56,0);
      gradient.addColorStop(0,'#136c90');
      gradient.addColorStop(.53,'#093956');
      gradient.addColorStop(1,'#0e324300');
      ctx.strokeStyle=gradient;
      for(let i=0;i<21;i++){
        const y=h*.27 + 22*i+18*Math.sin(t);
        const x=w*.1 + 6*i;
        ctx.beginPath();ctx.moveTo(0,y+x);ctx.lineTo(x,y);
        ctx.lineTo(x+120,y);ctx.lineTo(w*.7,y-(w*.7-x-120));
        ctx.lineWidth=i%6===1?2:1;ctx.globalAlpha=i%6===1?.29:.14;ctx.stroke();
      }
      ctx.restore();
    }
  }
  function frame(time){
    if(time-prev>42){paint(time);prev=time}
    handle=requestAnimationFrame(frame);
  }
  function refresh(){
    const s=state();
    const next={waves:s.waves,stars:s.stars,still:motion.matches||s.still||document.hidden};
    if(JSON.stringify(next)===JSON.stringify(settings)) return;
    settings=next;
    cancelAnimationFrame(handle);
    paint(settings.still?0:performance.now());
    if((settings.stars||settings.waves)&&!settings.still)handle=requestAnimationFrame(frame);
  }
  function resize(){
    w=innerWidth;h=innerHeight;dpr=Math.min(1.5,devicePixelRatio);
    canvas.width=w*dpr;canvas.height=h*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    settings=null;refresh();
  }
  window.refreshBackdrop=refresh;
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',refresh);
  resize();
})();
