// HSV contínuo, com rascunho local. A confirmação é o único caminho até save().
function colors(anchor,key){
  const profile=current().data, original=profile[key];
  const title=anchor.getAttribute('aria-label')?.replace(/^Cor · /,'')||'Cor';
  show(`<form id="color-editor">
    <div class="ce-head"><strong>${esc(title)}</strong><button type="button" data-close aria-label="Fechar">${icon('close',16)}</button></div>
    <div class="ce-sv" tabindex="0" role="group" aria-label="Saturação e brilho. Use as setas e Shift para passos de dez."><i></i></div>
    <input class="ce-h" type="range" min="0" max="359" step="1" aria-label="Matiz">
    <div class="ce-values"><button type="button" aria-label="Restaurar cor inicial" class="ce-before"></button><span class="ce-now"></span>
      <label>HEX<input id="hex" aria-label="Cor HEX" maxlength="7" pattern="#?[a-fA-F0-9]{6}" required spellcheck="false" autocomplete="off"></label></div>
    <div class="ce-details"><span class="ce-hsv"></span><span class="ce-rgb"></span></div>
    <div class="ce-bottom"><button type="button" data-close>Cancelar</button><button class="ce-apply" type="submit">Aplicar</button></div>
  </form>`,'Seletor de cor · '+title,anchor,'color-picker');
  const form=$('#color-editor'),sv=$('.ce-sv'),hue=$('.ce-h'),input=$('#hex');
  const clamp=x=>Math.min(1,Math.max(0,x));
  let h=0,s=0,v=0,commit=false,pointer=null;
  function loadHex(str){
    const [r,g,b]=str.replace('#','').match(/../g).map(x=>parseInt(x,16)/255);
    v=Math.max(r,g,b);
    const d=v-Math.min(r,g,b);
    s=v?d/v:0;
    if(d)h=((r===v?(g-b)/d:g===v?(b-r)/d+2:(r-g)/d+4)*60+360)%360;
  }
  function renderColor(typing=false){
    const rgb=[5,3,1].map(n=>{
      const k=(n+h/60)%6;
      return Math.round(255*(v-v*s*Math.max(0,Math.min(k,4-k,1))));
    });
    const hex='#'+rgb.map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
    if(!typing)input.value=hex;
    hue.value=Math.min(359,Math.round(h));
    hue.setAttribute('aria-valuetext',hue.value+' graus');
    sv.style.setProperty('--h',h);
    sv.firstElementChild.style.left=s*100+'%';
    sv.firstElementChild.style.top=(1-v)*100+'%';
    $('.ce-now').style.background=hex;
    $('.ce-now').title=hex;
    $('.ce-hsv').textContent=`S ${Math.round(s*100)}%   V ${Math.round(v*100)}%`;
    $('.ce-rgb').textContent='RGB '+rgb.join(' ');
    sv.setAttribute('aria-description',$('.ce-hsv').textContent);
    profile[key]=hex;
    sync();
  }
  function pick(e){
    const r=sv.getBoundingClientRect();
    s=clamp((e.clientX-r.left)/r.width);
    v=clamp(1-(e.clientY-r.top)/r.height);
    renderColor();
  }
  sv.onpointerdown=e=>{
    if(e.button!==0||pointer!==null)return;
    pointer=e.pointerId;sv.setPointerCapture(pointer);pick(e);
  };
  sv.onpointermove=e=>{if(pointer===e.pointerId)pick(e)};
  sv.onlostpointercapture=()=>{pointer=null};
  sv.onkeydown=e=>{
    const amount=e.shiftKey ? .1 : .01;
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(!dir)return;
    e.preventDefault();s=clamp(s+dir[0]*amount);v=clamp(v+dir[1]*amount);renderColor();
  };
  hue.oninput=()=>{h=Number(hue.value);renderColor()};
  input.oninput=()=>{if(input.validity.valid){loadHex(input.value);renderColor(true)}};
  input.onfocus=()=>input.select();
  $('.ce-before').style.background=original;
  $('.ce-before').title='Restaurar '+original;
  $('.ce-before').onclick=()=>{loadHex(original);renderColor()};
  form.onsubmit=e=>{
    e.preventDefault();loadHex(input.value);renderColor();commit=true;save();popup.close();
  };
  popup.addEventListener('close',()=>{
    if(!commit){profile[key]=original;sync()}
    if(anchor.isConnected)anchor.focus({preventScroll:true});
  },{once:true});
  loadHex(original);renderColor();sv.focus({preventScroll:true});
}
