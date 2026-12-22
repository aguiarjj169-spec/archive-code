function show(html,label,anchor=null,kind=''){
  popup.className=(anchor?'popover ':'')+kind;
  popup.setAttribute('aria-label',label);
  popup.innerHTML=html;
  popup.style.left=popup.style.top='';
  if(!popup.open)popup.showModal();
  if(anchor){
    const r=anchor.getBoundingClientRect(),p=popup.getBoundingClientRect();
    const x=Math.max(10,Math.min(innerWidth-p.width-10,r.right-p.width));
    const y=r.bottom+p.height+14<=innerHeight?r.bottom+7:Math.max(10,r.top-7-p.height);
    popup.style.left=x+'px';popup.style.top=y+'px';
  }
}
function choice(anchor,key){
  const options=key?all.find(o=>o.key===key).kind:session.profiles.map(p=>p.label);
  const idx=key?options.indexOf(state()[key]):session.current;
  const html=options.map((v,i)=>`<button class="entry" data-idx="${i}" aria-pressed="${i===idx}"><span>${esc(v)}</span>${i===idx?icon('check',16):''}</button>`).join('');
  show(html+(key?'':`<button id="manage" class="entry">${icon('folder',16)}Gerenciar perfis</button>`),
       key?all.find(o=>o.key===key).text:'Perfil',anchor,'choices');
  const items=$$('#popup button');
  items[idx].focus({preventScroll:true});
  items.forEach((b,i)=>{
    b.onclick=()=>{
      popup.close();
      if(key) change(key,options[i]);
      else if(i===options.length) render(4);
      else selectProfile(i);
    };
    b.onkeydown=e=>{
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
      }
    };
  });
}
const dlgTitle=text=>`<div class="dlg-title"><h2>${text}</h2><button aria-label="Fechar" class="icon-btn" data-close>${icon('close',18)}</button></div>`;
function selectProfile(i){
  session.current=i;
  save(); render(active,false);
}
function profileAction(action,i){
  const profile=session.profiles[i]||current();
  const title={create:'Novo perfil',rename:'Renomear perfil',delete:'Excluir perfil',reset:'Restaurar valores'}[action];
  const named=action==='create'||action==='rename';
  show(dlgTitle(title)+`<form id="edit">${named?
    `<input class="field" id="profile-name" aria-label="Nome do perfil" placeholder="Nome do perfil" required maxlength="22" value="${action==='rename'?esc(profile.label):''}" autocomplete="off">`:
    `<p>${action==='delete'?'Excluir o perfil':'Restaurar todas as opções visuais do perfil'} <strong>${esc(profile.label)}</strong>?</p>`}
    <div class="dlg-buttons"><button type="button" class="secondary" data-close>Cancelar</button><button class="primary">${named?'Salvar':action==='delete'?'Excluir':'Restaurar'}</button></div></form>`,title);
  const input=$('#profile-name');
  if(input){
    input.focus();input.select();
    input.oninput=()=>input.setCustomValidity('');
  }
  $('#edit').onsubmit=e=>{
    e.preventDefault();
    if(named){
      const label=input.value.trim();
      const clash=session.profiles.some((p,j)=>j!==i&&label.toLowerCase()===p.label.toLowerCase());
      if(!label||clash){input.setCustomValidity(clash?'Já existe um perfil com esse nome.':'Dê um nome ao perfil.');input.reportValidity();return}
      if(action==='create'){
        session.profiles.push({label,data:{...current().data}});
        session.current=session.profiles.length-1;
      }else profile.label=label;
    }else if(action==='delete' && session.profiles.length>1){
      session.profiles.splice(i,1);
      if(session.current===i) session.current=0;
      else if(session.current>i) session.current--;
    }else if(action==='reset') current().data={...sample};
    popup.close();selectProfile(session.current);
  };
}
function search(){
  const norm=str=>str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  show(`<div class="find">${icon('search',19)}<input id="query" type="search" aria-label="Buscar ajustes" placeholder="Buscar ajustes" autocomplete="off"><button data-close><kbd>ESC</kbd></button></div><div id="matches"></div>`,'Buscar ajustes',null,'finder');
  const input=$('#query'),results=$('#matches');
  input.focus();
  const entries=sections.map(([text],index)=>({index,text})).concat(all);
  input.oninput=()=>{
    const terms=norm(input.value.trim()).split(/\s+/);
    const hits=entries.filter(r=>{
      if(current().data.shape==='Ponto' && ['dot','stroke','gap'].includes(r.key))return false;
      return terms.every(t=>norm([r.text,r.heading,sections[r.index][0],({style:'box esp 2d completa formato',skeleton:'esqueleto ossos',tracers:'linha rastros',aimbot:'mira',esp:'visuais jogadores',fov:'campo de visão'})[r.key]||''].join(' ')).includes(t));
    });
    results.innerHTML=hits.map(r=>`<button class="entry">${icon(sections[r.index][1],17)}${r.text}<small>${r.key?sections[r.index][0]:'Abrir aba'}</small></button>`).join('')||'<p>Nenhum ajuste encontrado.</p>';
    results.scrollTop=0;
    $$('#matches button').forEach((b,i)=>b.onclick=()=>{
      const r=hits[i];popup.close();render(r.index);
      const target=$('[data-row="'+r.key+'"]');
      if(target&&!target.hidden){
        target.dataset.match=true;
        target.querySelector('button,input')?.focus();
      }else $('#tab'+r.index).focus();
    });
  };
  input.oninput();
  popup.onkeydown=e=>{
    if(!popup.classList.contains('finder'))return;
    if(e.key==='Enter'&&document.activeElement===input){e.preventDefault();$('#matches button')?.click()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();const els=[input,...$$('#matches button')];
      els[(els.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+els.length)%els.length].focus();
    }
  };
}
function zoom(){
  const on=app.classList.toggle('zoom');
  const b=$('#expand');b.innerHTML=icon(on?'collapse':'expand',19);
  b.title=on?'Diminuir prévia':'Ampliar prévia';b.setAttribute('aria-label',b.title);
}
function hide(){
  app.hidden=!app.hidden;
  $('#reopen').hidden=!app.hidden;
  (app.hidden?$('#reopen'):$('#tab'+active)).focus({preventScroll:true});
}
rail.innerHTML='<div class="indicator"></div>'+sections.map(([name,ico],i)=>
  `<button id="tab${i}" class="tab" role="tab" aria-controls="page" aria-label="${name}">${icon(ico,23)}<span>${name}</span></button>`).join('');
$$('.tab').forEach((b,i)=>{
  b.onclick=()=>{if(active!==i)render(i)};
  b.onkeydown=e=>{
    const n=sections.length;
    const idx=({ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1})[e.key];
    if(idx===undefined)return;
    e.preventDefault();render(idx);$('#tab'+idx).focus();
  };
});
$('#search').innerHTML=icon('search',17)+'<span>Buscar</span><kbd>Ctrl K</kbd>';
$('#search').onclick=search;
$('#profiles').onclick=e=>choice(e.currentTarget);
$('#flip').innerHTML=icon('flip',18);
$('#flip').onclick=()=>change('mirror',!state().mirror);
$('#expand').innerHTML=icon('expand',19);
$('#expand').onclick=zoom;
$('#reopen').onclick=$('#hide').onclick=hide;
page.addEventListener('input',e=>{
  const b=e.target;
  if(b.dataset.slider) change(b.dataset.slider,Number(b.value));
});
page.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if(d.switch) change(d.switch,!state()[d.switch]);
  if(d.option)choice(b,d.option);
  if(d.color)colors(b,d.color);
  if(d.choose)selectProfile(Number(d.choose));
  if(d.action)profileAction(d.action,Number(d.id));
});
popup.addEventListener('click',e=>{
  const rect=popup.getBoundingClientRect();
  if(e.target.closest('[data-close]')||(e.target===popup&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))) popup.close();
});
window.addEventListener('resize',()=>{if(popup.open&&popup.classList.contains('popover'))popup.close()});
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.repeat||popup.open)return;
  if(e.key===session.prefs.key&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();hide();return}
  if(app.hidden)return;
  if(e.key==='Escape'&&app.classList.contains('zoom')) zoom();
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();if(app.classList.contains('zoom'))zoom();search();
  }
});
motion.addEventListener('change',sync);
for(const label of all.find(o=>o.key==='team').kind){
  const button=document.createElement('button');
  button.textContent=label;
  button.onclick=()=>change('team',label);
  $('#team').append(button);
}
let seed=4004;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
for(let i=0;i<145;i++){
  const star=document.createElement('i');
  star.style.cssText=`left:${rand()*100}%;top:${rand()*100}%;--size:${i%17===0?10:rand()*2+.6}px;animation-delay:-${rand()*5}s`;
  $('#sky-dust').append(star);
}
render(active,false);save();
