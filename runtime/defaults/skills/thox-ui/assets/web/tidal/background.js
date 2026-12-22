/* The two ribbons are continuous parametric curves, drawn only while visible. */
(() => {
  const canvas=$('#waves'),ctx=canvas.getContext('2d');
  let w,h,dpr,handle=0,prev=0,settings;
  function paint(time){
    ctx.clearRect(0,0,w,h);
    const t=time/16000;
    if(settings.stars){
      for(let i=0;i<195;i++){
        const x=(Math.sin(i*104.5)*.5+.5)*w, y=(Math.sin(i*34.91+92.3)*.5+.5)*h;
        ctx.fillStyle='rgba(68,205,255,'+(.27+.22*Math.sin(i*7.2+t*5))+')';
        const r=i%5===0?1.5:.9;
        ctx.fillRect(x,y,r,r);
      }
    }
    if(!settings.waves)return;
    const spread=Math.min(h,w*.84);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const side of [0,1]){
      ctx.save();
      if(side){ctx.translate(w,h);ctx.scale(-1,-1)}
      const fade=ctx.createLinearGradient(0,0,w*.63,0);
      fade.addColorStop(0,'#00baff');
      fade.addColorStop(.47,'#116ffe');
      fade.addColorStop(1,'#0e277200');
      ctx.strokeStyle=fade;
      for(let j=0;j<56;j++){
        const a=j/55;
        ctx.beginPath();
        for(let i=0;i<=98;i++){
          const f=i/98,x=f*w*.65;
          const curve=0.39+.50*f+.19*Math.sin(5.4*f-t*.7+side*.63-1.1+a*.9)
            +.075*Math.sin(8*f+a*1.2+1.4+t)+a*.253;
          const y=h*.44+(curve-.24)*spread;
          if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        const center=Math.exp(-Math.pow((a-.51)*5.7,2));
        ctx.globalAlpha=.04+.32*center;
        ctx.lineWidth=.7+center*.26;
        ctx.stroke();
        if(j%3===0){
          ctx.lineWidth=24;
          ctx.globalAlpha=.003+.013*center;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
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
/* Superfícies em três profundidades, recortadas pelo quadro da prévia. */
(() => {
  const scene=$('#current');
  let rays='<defs>';
  for(let i=0;i<3;i++){
    const colors=['#04f6ff','#008cff','#00c6ff'];
    rays+='<linearGradient id="tide'+i+'" x1="0" y1="0" x2="0" y2="1">'+
    '<stop stop-color="'+colors[i]+'" stop-opacity=".23"/><stop offset=".6" stop-color="#02347c" stop-opacity=".05"/><stop offset="1" stop-color="#030d27" stop-opacity="0"/></linearGradient>';
  }
  rays+='</defs>';
  for(let j=0;j<3;j++){
    const height=[167,240,332][j],phase=[-1.15,.28,1.69][j];
    const color=['#0ddbff','#0597ff','#0cb7e9'][j];
    rays+='<g>';
    for(let k=0;k<20;k++){
      let path='';
      for(let x=-30;x<=470;x+=5){
        const p=x/440;
        const y=height+60*Math.sin(p*5.6+phase+k*.035)+24*Math.cos(p*9.6+phase*1.2)+k*4.2;
        path+=(x===-30?'M':'L')+x+' '+y.toFixed(1);
      }
      if(k===0)rays+='<path d="'+path+'V560H-30Z" fill="url(#tide'+j+')"/>';
      rays+='<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="'+(k===0?1:.6)+'" opacity="'+(k===0?.62:.38*(1-k/20)).toFixed(2)+'"/>';
    }
    rays+='</g>';
  }
  scene.innerHTML=rays;
})();

