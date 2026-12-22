'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const popup = $('#popup'), app = $('#app'), rail = $('#rail'), page = $('#page');
const storageKey = 'thox.aether.v2';
const sections = [
  ["Player","player",[
    ["Jogador","cube",null,[
      ["mirror","Espelhar modelo"],
      ["hp","Vida",1,100,1,""],
      ["meters","Distância",1,99,1," m"]
    ]],
    ["Indicadores","scan",null,[
      ["armor","Colete","tint"],
      ["head","Cabeça","tint"]
    ]]
  ]],
  ["Combate","target",[
    ["Aimbot","target","aimbot",[
      ["fov","Aimbot FOV",1,180,1,"°"],
      ["showFov","Mostrar FOV"],
      ["fovFill","Preenchimento",0,40,1,"%"]
    ]],
    ["Retículo","target","aim",[
      ["shape","Formato",["Cruz","Ponto","Círculo"]],
      ["ink","Cor da mira","color"],
      ["dot","Ponto central"],
      ["outline","Contorno"],
      ["size","Tamanho",1,12,1," px"],
      ["gap","Espaçamento",0,10,1," px"],
      ["stroke","Espessura",0.5,4,0.5," px"]
    ]]
  ]],
  ["Visuals","eye",[
    ["ESP de jogadores","scan","esp",[
      ["team","Equipe",["Inimigos","Aliados","Todos"]],
      ["box","ESP Box","tint"],
      ["skeleton","ESP Skeleton","tint"],
      ["tracers","ESP Tracers","tint"],
      ["name","Nome","tint"],
      ["health","Barra de vida","tint"],
      ["weapon","Arma","tint"],
      ["distance","Distância","tint"]
    ]],
    ["Estilo da caixa","sliders",null,[
      ["style","Formato",["Cantos","ESP 2D"]],
      ["weight","Espessura",1,4,0.5," px"],
      ["opacity","Opacidade",15,100,1,"%"]
    ]],
    ["ESP Tracers","tracers",null,[
      ["origin","Origem",["Base","Topo","Centro"]],
      ["endpoint","Destino",["Pés","Peito","Cabeça"]],
      ["lineWidth","Espessura",1,4,0.5," px"]
    ]]
  ]],
  ["Exploit","bolt",[
    ["Varredura","scan","sweep",[
      ["sweepColor","Cor da faixa","color"],
      ["beamWidth","Largura",1,8,1," px"],
      ["beamSpeed","Velocidade",1,5,1,"×"]
    ]],
    ["Pulso","layers","pulseFx",[
      ["pulseStrength","Intensidade",10,100,5,"%"],
      ["pulseColor","Cor do pulso","color"]
    ]]
  ]],
  ["Perfis","folder",[

  ]],
  ["Ajustes","settings",[
    ["Interface","sliders",null,[
      ["still","Reduzir movimento"],
      ["info","Dicas das abas"],
      ["key","Alternar menu",["Insert","F2","F4","Home"]]
    ]],
    ["Fundo","moon",null,[
      ["waves","Ondas"],
      ["stars","Partículas"]
    ]]
  ]]
];
const sample = {
  aimbot:true,fov:90,showFov:true,fovFill:8,
  skeleton:false,skeletonColor:'#F4FBFF',tracers:false,tracersColor:'#528AFF',
  sweep:false,sweepColor:'#64E6BD',beamWidth:3,beamSpeed:2,pulseFx:false,pulseStrength:60,pulseColor:'#EC9C62',
  aim:true,shape:'Cruz',ink:'#75c0ff',dot:true,outline:false,size:6,gap:3,stroke:1.5,
  esp:true,team:'Inimigos',box:true,boxColor:'#528aff',name:true,nameColor:'#f4f7ff',health:true,
  healthColor:'#48e6a4',weapon:true,weaponColor:'#e2ecff',distance:true,distanceColor:'#9fb3d8',
  style:'Cantos',weight:2,tone:'#286aff',waves:true,stars:true,
  mirror:false,hp:92,meters:18,
  armor:true,armorColor:'#63a2ff',head:false,headColor:'#ffbd67',opacity:93,origin:'Base',endpoint:'Pés',lineWidth:1.5
};
const preferences = {still:false,info:true,key:'Insert'};
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const all = sections.flatMap(([label,ico,groups],index)=>groups.flatMap(([heading,glyph,master,rows])=>
  [...(master ? [[master,heading]] : []), ...rows].map(([key,text,kind,max,step])=>({index,key,text,heading,kind,max,step}))));
const clearProfile = obj=>{
  const out={...sample};
  for (const [k,val] of Object.entries(sample)) {
    const spec=all.find(o=>o.key===k), data=obj?.[k];
    if(typeof val==='boolean' && typeof data==='boolean') out[k]=data;
    if(typeof val==='number' && Number.isFinite(data) && data>=spec.kind && data<=spec.max) out[k]=data;
    if(typeof val==='string' && typeof data==='string' && (val.startsWith('#') ? /^#[a-f\d]{6}$/i.test(data) : spec.kind.includes(data))) out[k]=data;
  }
  return out;
};
let session={ current:0, prefs:{...preferences}, profiles:[{label:'Principal', data:{...sample}}] };
try{
  const raw=JSON.parse(localStorage.getItem(storageKey));
  if(raw && Array.isArray(raw.profiles) && Number.isInteger(raw.current) && raw.profiles[raw.current]){
    const profiles=raw.profiles.map(p=>({ label:String(p.label).slice(0,22), data:clearProfile(p.data) }));
    session.profiles=profiles; session.current=raw.current;
    for (const k of Object.keys(preferences)){
      if (k==='key' ? all.find(o=>o.key===k).kind.includes(raw.prefs?.key) : typeof raw.prefs?.[k]==='boolean') session.prefs[k]=raw.prefs[k];
    }
  }
}catch{}
let active = 2;
const current=()=>session.profiles[session.current];
const state=()=>({...current().data,...session.prefs});
function save(){
  try{ localStorage.setItem(storageKey,JSON.stringify(session)) }catch{/* Perfil em memória. */}
}
function change(key,value){
  const dest=Object.hasOwn(preferences,key)?session.prefs:current().data;
  dest[key]=value;
  sync();
  save();
}
function toggle(key,text){
  return `<button class="switch" type="button" id="c-${key}" data-switch="${key}" role="switch" aria-label="${text}"></button>`;
}
function row([key,text,kind,max,step,unit]){
  const tint=kind==='tint', color=kind==='color';
  const swatch=tint||color ? `<button class="swatch" data-color="${key}${tint?'Color':''}" aria-label="${color?text:'Cor · '+text}" aria-haspopup="dialog" ${color?'id="c-'+key+'"':''}></button>`:'';
  let control;
  if(Array.isArray(kind)){
    control=`<button id="c-${key}" class="pick" data-option="${key}" aria-label="${text}" aria-haspopup="dialog"></button>`;
  }else if(typeof kind==='number'){
    control=`<div class="slider"><input id="c-${key}" data-slider="${key}" type="range" step="${step}" min="${kind}" max="${max}" data-unit="${unit}"><output for="c-${key}"></output></div>`;
  }else{
    control=`<div class="row-tools">${swatch}${color?'':toggle(key,text)}</div>`;
  }
  return `<div class="row" data-row="${key}"><label for="c-${key}">${text}</label>${control}</div>`;
}
function group([title,ico,master,rows]){
  return `<section class="card group"><div class="card-title" data-row="${master||''}"><h2>${icon(ico)}${title}</h2>${master?toggle(master,title):''}</div><div class="rows">${rows.map(row).join('')}</div></section>`;
}
function profileList(){
  return `<section class="card profiles"><div class="card-title"><h2>${icon('folder')}Meus perfis</h2><button data-action="create" class="primary">${icon('plus',16)}Novo perfil</button></div>
    <div class="list">${session.profiles.map(({label},i)=>`<div class="profile-line">
      <button data-choose="${i}" aria-pressed="${session.current===i}">${icon('layers',17)}<span>${esc(label)}</span>${i===session.current?icon('check',16):''}</button>
      <button data-action="rename" data-id="${i}" class="icon-btn" aria-label="Renomear ${esc(label)}">${icon('pencil',16)}</button>
      ${session.profiles.length>1?`<button data-action="delete" data-id="${i}" class="icon-btn" aria-label="Excluir ${esc(label)}">${icon('trash',16)}</button>`:''}
    </div>`).join('')}</div>
    </section><button data-action="reset" class="secondary">${icon('reset',16)}Restaurar valores do perfil atual</button>`;
}
function render(idx,animate=true){
  active=idx; app.dataset.view=idx;
  rail.style.setProperty('--tab',idx);
  $$('.tab').forEach((b,i)=>{
    b.setAttribute('aria-selected',String(i===idx));
    b.tabIndex=i===idx ? 0 : -1;
  });
  const [name,ico,groups]=sections[idx];
  $('#title').textContent=name;
  document.title='AETHER · '+name;
  page.setAttribute('aria-labelledby','tab'+idx);
  page.innerHTML=idx===4 ? profileList() : groups.map(group).join('');
  if(idx===2) {
    const bar=$('[data-row="team"]');
    bar.innerHTML=['Inimigos','Aliados','Todos'].map(t=>`<button data-t="${t}">${t}</button>`).join('');
    bar.querySelectorAll('button').forEach(b=>b.onclick=()=>change('team',b.dataset.t));
    const icons={box:'corners',name:'scan',health:'heart',distance:'range',weapon:'rifle',skeleton:'skeleton',tracers:'tracers'};
    for (const [k,i] of Object.entries(icons)) $('[data-row="'+k+'"] label').insertAdjacentHTML('afterbegin',icon(i,17));
  }
  page.classList.remove('enter');
  if (animate){void page.offsetHeight; page.classList.add('enter')}
  sync();
}
const keyLabel=()=>session.prefs.key==='Insert'?'INS':session.prefs.key.toUpperCase();
function sync(){
  const s=state();
  $$('[data-t]').forEach(el=>el.setAttribute('aria-pressed',s.team===el.dataset.t));
  document.documentElement.classList.toggle('still',s.still||motion.matches);
  rail.classList.toggle('no-info',!s.info);
  $('#profiles').innerHTML=icon('layers',17)+'<span>'+esc(current().label)+'</span>'+icon('down',14);
  $('#hide').innerHTML=icon('close',17);$('#hide').title='Ocultar menu · '+keyLabel();
  $('#reopen').innerHTML=`<kbd>${keyLabel()}</kbd>Mostrar menu`;
  $$('[data-switch]').forEach(el=>el.setAttribute('aria-checked',s[el.dataset.switch]));
  $$('[data-color]').forEach(el=>{
    const value=s[el.dataset.color];
    el.style.setProperty('--swatch',value); el.title=value.toUpperCase();
  });
  $$('[data-option]').forEach(el=>{
    const key=el.dataset.option;
    el.innerHTML='<span>'+(key==='style'?icon(s[key]==='Cantos'?'corners':'square',16):'')+s[key]+'</span>'+icon('down',14);
    el.setAttribute('aria-label',all.find(o=>o.key===key).text+', '+s[key]);
  });
  $$('[data-slider]').forEach(el=>{
    const v=s[el.dataset.slider], display=v.toLocaleString('pt-BR')+el.dataset.unit;
    el.value=v;el.style.setProperty('--pct',100*(v-el.min)/(el.max-el.min)+'%');
    el.setAttribute('aria-valuetext',display);
    el.nextElementSibling.value=display;
  });
  const aim=active===1;
  $('#subject').hidden=aim; $('#range').hidden=!aim; $('#flip').hidden=aim;
  $('#preview-heading').innerHTML='<i class=live></i>'+(aim?'Mira':'Prévia');
  $('#operator').style.transform=s.mirror?'scaleX(-1)':'none';
  $('#flip').setAttribute('aria-pressed',s.mirror);
  $('#preview').style.setProperty('--tint',s.tone.slice(1).match(/../g).map(v=>parseInt(v,16)).join(','));
  for(const id of ['box','name','health','weapon','distance','armor','head']){
    const el=$('#'+id);
    el.classList.toggle('off',!s.esp||!s[id]);
    el.style.color=s[id+'Color']; el.style.setProperty('--alpha',s.opacity/100);
  }
  $('#box').classList.toggle('solid',s.style==='ESP 2D');
  $('#box').style.setProperty('--weight',s.weight+'px');
  $('#health div').style.height=s.hp+'%';
  $('#health span').textContent=s.hp;
  $('#health span').style.top=s.hp>97?'0px':s.hp<4?'-15px':'-8px';
  $('#name').textContent=({Inimigos:'Player 01',Aliados:'Player 02',Todos:'Player 01'})[s.team];
  $('#distance').textContent=s.meters+' m';
  if(aim) drawReticle(s);
  drawModules(s,active);
  window.refreshBackdrop?.();
}
function drawReticle(s){
  const color=s.ink, w=s.stroke*4,g=s.gap*4,len=s.size*4;
  const disk=`<circle r="${w/2}" fill="${color}"/>`;
  let shape='';
  if(s.shape==='Cruz') shape=[0,90,180,270].map(angle=>`<path d="M${g} 0h${len}" stroke-width="${w}" stroke="${color}" transform="rotate(${angle})"/>`).join('');
  if(s.shape==='Círculo') shape=`<circle r="${g+len}" fill="none" stroke-width="${w}" stroke="${color}"/>`;
  if(s.shape==='Ponto') shape=`<circle r="${len/2}" fill="${color}"/>`;
  else if(s.dot) shape+=disk;
  $('#reticle').innerHTML=s.aim ? shape : '';
  $('#reticle').style.filter=s.outline?'drop-shadow(2px 0 #000) drop-shadow(-2px 0 #000) drop-shadow(0 2px #000) drop-shadow(0 -2px #000)':'none';
  ['stroke','gap','dot'].forEach(key=>{ $('[data-row="'+key+'"]').hidden=s.shape==='Ponto' });
}
