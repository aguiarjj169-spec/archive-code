'use strict';
// Altere coordenadas, desenho e teclado juntos. Calcule as posições pelo total de abas.
window.setThoxDock = function(dock, radius, placement, shape) {
  const root=document.getElementById('app'), nav=document.getElementById('rail');
  const flat=dock==='bottom'||dock==='top';
  const panel=document.getElementById('panel');
  placement=placement||root.dataset.placement||'outside';
  shape=shape||root.dataset.tabShape||'auto';
  const side=dock==='auto'?(root.dataset.design==='tidal'?'right':'left'):dock;
  const inside=placement==='inside';
  Object.assign(root.dataset,{dock,side,placement,tabShape:shape,
    form:inside&&shape==='auto'?'square':shape,axis:flat?'x':'y'});
  // Mova o próprio tablist. Os nós, IDs, estado e eventos continuam únicos.
  if(inside){
    if(side==='bottom')panel.append(nav);
    else panel.prepend(nav);
  }else root.insertBefore(nav,panel);
  root.dataset.radius=String(radius);
  root.style.setProperty('--corner',radius==='auto'?'20px':Number(radius)+'px');
  nav.setAttribute('aria-orientation',flat?'horizontal':'vertical');
  const tabs=nav.querySelectorAll('.tab'), n=tabs.length;
  nav.style.setProperty('--tab-count',n);
  tabs.forEach((btn,i)=>{
    const label=btn.getAttribute('aria-label');
    let tag=btn.querySelector('.horizontal-name');
    if(!tag){tag=document.createElement('b');tag.className='horizontal-name';btn.append(tag)}
    tag.textContent=label;
    if(!Object.hasOwn(btn,'_verticalKey'))btn._verticalKey=btn.onkeydown;
    const verticalKey=btn._verticalKey;
    btn.onkeydown=!flat?verticalKey:e=>{
      const id=({ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1})[e.key];
      if(id===undefined)return;
      e.preventDefault();
      const next=document.getElementById('tab'+id);
      next.click();next.focus();
    };
  });
};
window.setThoxDock(app.dataset.dock,app.dataset.radius);

// O foco acompanha a seleção imediatamente. O ícone ganha contraste ao chegar.
{
  const track=document.getElementById('rail'), mark=track.querySelector('.indicator');
  if(mark){
    mark.addEventListener('transitionrun',e=>{
      if(e.propertyName==='transform')track.dataset.travel='';
    });
    const stop=e=>{if(e.propertyName==='transform')delete track.dataset.travel};
    mark.addEventListener('transitionend',stop);
    mark.addEventListener('transitioncancel',stop);
  }
}

// Reserve a altura de Visuals. Uma página curta não deve puxar os botões para longe do ponteiro.
{
  const root=document.getElementById('app'), content=document.getElementById('content');
  const rail=document.getElementById('rail'), visuals=document.getElementById('tab2');
  const measure=()=>{
    if(visuals.ariaSelected==='true'&&!root.classList.contains('zoom')&&content.offsetHeight>0){
      root.style.setProperty('--visual-height',content.offsetHeight+'px');
    }
  };
  const update=()=>{
    content.scrollTop=0;
    measure();
  };
  measure();
  document.fonts.ready.then(measure);
  new ResizeObserver(measure).observe(content);
  new MutationObserver(update).observe(rail,{attributes:true,subtree:true,attributeFilter:['aria-selected']});
}
