'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const popup = $('#popup'), app = $('#app'), rail = $('#rail'), page = $('#page');
const storageKey = 'thox.tidal.visual.v1';
const sections = [
  ["Player","player",[
    ["Jogador","cube",null,[
      ["mirror","Espelhar modelo"],
      ["hp","Vida",1,100,1,""],
      ["meters","Distância",1,99,1," m"]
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
      ["team","Exibir para",["Inimigos","Aliados","Todos"]],
      ["box","ESP Box","tint"],
      ["skeleton","ESP Skeleton","tint"],
      ["tracers","ESP Tracers","tint"],
      ["name","Nome","tint"],
      ["health","Barra de vida","tint"],
      ["weapon","Arma","tint"],
      ["distance","Distância","tint"]
    ]],
    ["Aparência","sliders",null,[
      ["style","Formato",["Cantos","ESP 2D"]],
      ["weight","Espessura",1,4,0.5," px"],
      ["opacity","Opacidade do ESP",15,100,1,"%"],
      ["numeric","Vida numérica"],
      ["caps","Nome em maiúsculas"]
    ]],
    ["Equipamento","shield",null,[
      ["model","Arma exibida",["M4A1-S","AK-47","AWP"]],
      ["gunIcon","Ícone da arma"],
      ["ammo","Munição","tint"],
      ["rounds","Carga",0,100,5,"%"],
      ["armor","Colete","tint"],
      ["plate","Proteção",0,100,1,"%"]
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
  aim:true,shape:'Cruz',ink:'#48eefe',dot:true,outline:false,size:6,gap:3,stroke:1.5,
  esp:true,team:'Inimigos',box:true,boxColor:'#38dcff',name:true,nameColor:'#f4f7ff',health:true,
  healthColor:'#2bf3cd',weapon:true,weaponColor:'#e2ecff',distance:true,distanceColor:'#b6e5ff',
  style:'Cantos',weight:2,tone:'#008bff',waves:true,stars:true,
  mirror:false,hp:86,meters:24,opacity:100,numeric:true,caps:false,
  model:'M4A1-S',gunIcon:true,ammo:false,ammoColor:'#bddcff',rounds:85,armor:true,armorColor:'#67bcff',plate:100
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
let active = 2, visualGroup=0;
const visualLabels=['Jogadores','Aparência','Equipamento'];
function visualContent(groups) {
  const tabs=groups.map((entry,i)=>`<button data-sub="${i}" aria-pressed="${visualGroup===i}">${icon(entry[1],17)}${visualLabels[i]}</button>`).join('');
  return `<nav class="subnav" aria-label="Grupos de visuais">${tabs}</nav>${group(groups[visualGroup])}`;
}
function revealSetting(target){
  if(target.index===2){
    const i=sections[2][2].findIndex(g=>g[0]===target.heading);
    if(i>=0)visualGroup=i;
  }
  render(target.index);
}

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
  return `<button class="switch" type="button" id="c-${key}" data-switch="${key}" role="switch" aria-label="${text}">${icon('check',14)}</button>`;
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
  active=idx;
  rail.style.setProperty('--tab',idx);
  $$('.tab').forEach((b,i)=>{
    b.setAttribute('aria-selected',String(i===idx));
    b.tabIndex=i===idx ? 0 : -1;
  });
  const [name,ico,groups]=sections[idx];
  $('#title').textContent=name;
  document.title='TIDAL · '+name;
  page.dataset.section=idx;
  page.setAttribute('aria-labelledby','tab'+idx);
  page.innerHTML=idx===4 ? profileList() : idx===2 ? visualContent(groups) : groups.map(group).join('');
  page.classList.remove('enter');
  if (animate){void page.offsetHeight; page.classList.add('enter')}
  sync();
}
const keyLabel=()=>session.prefs.key==='Insert'?'INS':session.prefs.key.toUpperCase();
function sync(){
  const s=state();
  document.documentElement.classList.toggle('still',s.still||motion.matches);
  rail.classList.toggle('no-info',!s.info);
  $('#profiles').innerHTML=icon('layers',17)+'<span>'+esc(current().label)+'</span>'+icon('down',14);
  $('#hide').innerHTML=icon('close',17);$('#hide').title='Ocultar menu · '+keyLabel();
  $('#reopen').innerHTML=`<kbd>${keyLabel()}</kbd>Mostrar menu`;
  $$('[data-switch]').forEach(el=>el.setAttribute('aria-checked',s[el.dataset.switch]));
  $$('[data-color]').forEach(el=>{
    const value=s[el.dataset.color];
    el.style.setProperty('--swatch',value); el.title=value.toUpperCase(); el.dataset.hex=el.title;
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
  $('#preview-heading').innerHTML=icon(aim?'target':'cube')+'Prévia';
  $('#operator').style.transform=s.mirror?'scaleX(-1)':'none';
  $('#flip').setAttribute('aria-pressed',s.mirror);
  $('#preview').style.setProperty('--tint',s.tone.slice(1).match(/../g).map(v=>parseInt(v,16)).join(','));
  for(const id of ['box','name','health','weapon','distance','ammo','armor']){
    const el=$('#'+id);
    el.classList.toggle('off',!s.esp||!s[id]);
    el.style.color=s[id+'Color'];
  }
  $('#box').classList.toggle('solid',s.style==='ESP 2D');
  $('#box').style.setProperty('--weight',s.weight+'px');
  $('#health div').style.height=s.hp+'%';
  $('#health span').textContent=s.hp;
  $('#health span').style.top=s.hp>97?'0px':s.hp<4?'-15px':'-8px';
  $('#name').textContent=({Inimigos:'Player 01',Aliados:'Player 02',Todos:'Player 01'})[s.team];
  $('#distance').textContent=s.meters+' m';
  $('#name').style.textTransform=s.caps?'uppercase':'none';
  $('#health span').hidden=!s.numeric;
  $('#subject').style.setProperty('--alpha',s.opacity/100);
  $('#armor').innerHTML=icon('shield',14)+s.plate;
  const magazines={'AK-47':30,'AWP':5,'M4A1-S':20};
  const capacity=magazines[s.model];
  $('#ammo').innerHTML=icon('rounds',14)+Math.round(capacity*s.rounds/100)+'/'+capacity;
  $('#ammo').classList.toggle('raised',!s.armor);
  $('#weapon span').textContent=s.model;
  const gun=$('#weapon svg');
  gun.style.display=s.gunIcon?'':'none';
  gun.setAttribute('aria-label',s.model);
  gun.dataset.standard??=gun.innerHTML;
  gun.innerHTML=s.model==='M4A1-S'?gun.dataset.standard:s.model==='AWP'?
    '<path d="M1 10H19V9H40V7H59V9H72V11H80L94 9V19L80 15H68L65 20H60L62 15H55V17H46V14H32V13H1ZM40 3H47V4H56V3H61V7H55V6H46V7H40Z"/>':
    '<path d="M1 11H11V7H13V11H21L25 7H41V5L45 8H66L71 11H82L94 15V23L77 15H69L67 22H62L63 15H54Q52 22 46 25L40 21Q47 18 46 14H21V13H1Z"/>';
  $('#current').style.display=s.waves?'':'none';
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
