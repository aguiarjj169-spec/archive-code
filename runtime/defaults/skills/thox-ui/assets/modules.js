// Camadas locais da ilustração. As coordenadas são relativas à arte, em uma grade 100 × 200.
function drawModules(s,tab) {
  const figure=$('.figure');
  if(!$('#skeleton')) {
    const joint=(x,y)=>`<circle cx="${x}" cy="${y}" r="1.65" fill="currentColor" stroke="none"/>`;
    // Ajuste os centros das articulações ao usar --portrait com outra pose.
    const v=[50,25,30,43,21,70,19,105,70,43,79,70,81,105,33,137,29,184,67,137,71,184];
    const pt=i=>v[i*2]+' '+v[i*2+1];
    const joints=Array.from({length:11},(_,i)=>joint(v[i*2],v[i*2+1])).join('');
    figure.insertAdjacentHTML('beforeend',`
      <svg id="skeleton" class="esp demo-layer" viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="${v[0]}" cy="${v[1]-4}" r="7"/>
        <path d="M${v[0]} ${v[1]+3} L50 40 50 74 50 100 M${pt(3)} L${pt(2)} ${pt(1)} 50 40 ${pt(4)} ${pt(5)} ${pt(6)} M${pt(8)} L${pt(7)} 42 100 58 100 ${pt(9)} ${pt(10)}"/>
        ${joints}${joint(50,40)}${joint(50,100)}
      </svg>
      <svg id="tracers" class="esp demo-layer" viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-32 225 50 185"/><circle cx="50" cy="185" r="2.4"/>
      </svg>
      <i id="demo-sweep" aria-hidden="true"></i><i id="demo-pulse" aria-hidden="true"></i>`);
    $('#range').insertAdjacentHTML('afterbegin','<div id="fov-ring"><i></i><i></i><i></i><i></i></div>');
  }
  for(const id of ['skeleton','tracers']){
    const el=$('#'+id);
    el.classList.toggle('off',!s.esp||!s[id]);
    el.style.color=s[id+'Color'];
    el.style.setProperty('--alpha',(s.opacity??100)/100);
    el.style.strokeWidth=Math.max(.75,s.weight*.54);
  }
  const tracer=$('#tracers');
  const x0=s.origin==='Centro'?0:-30;
  const y0=s.origin==='Topo'?-16:s.origin==='Centro'?100:218;
  const y1=s.endpoint==='Cabeça'?21:s.endpoint==='Peito'?55:185;
  tracer.style.strokeWidth=(s.lineWidth??1.5)*.6;
  tracer.querySelector('path').setAttribute('d',`M${x0} ${y0} 50 ${y1}`);
  tracer.querySelector('circle').setAttribute('cy',y1);
  $('#skeleton').style.transform=s.mirror?'scaleX(-1)':'none';
  const ring=$('#fov-ring');
  ring.style.color=s.ink;
  ring.style.setProperty('--fov-fill',s.fovFill+'%');
  ring.style.width=`min(90%,${Math.round(52+1.5*s.fov)}px)`;
  ring.hidden=!s.aimbot||!s.showFov;
  const note=$('#range small');
  if(note)note.textContent=ring.hidden?'RETÍCULO':`FOV  ${s.fov}°  ·  PRÉVIA`;
  for(const [id,enabled,color] of [['sweep',s.sweep,s.sweepColor],['pulse',s.pulseFx,s.pulseColor]]){
    const el=$('#demo-'+id);
    el.hidden=!enabled||tab!==3;
    el.style.color=color;
  }
  $('#demo-sweep').style.height=s.beamWidth+'px';
  $('#demo-sweep').style.animationDuration=(5/s.beamSpeed)+'s';
  $('#demo-pulse').style.setProperty('--intensity',s.pulseStrength/100);
  if(tab===3)$('#preview-heading').innerHTML='<i class="live"></i>Simulação';
}
