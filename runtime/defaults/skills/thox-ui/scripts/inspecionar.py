"""Revise uma resposta HTML ou CSS. O modo de navegador abre uma prévia local já revisada."""
from pathlib import Path
from html.parser import HTMLParser
import re, argparse, sys, json

ABAS = 'button[data-tab],button[data-page],[role=tab],nav button[aria-controls]'
PREVIA = '.player:visible,figure.radar:visible,#preview:visible'
JANELA = '.window,#app,[role=dialog][aria-modal=true],main:not(:has(.window,#app))'

def ids_aba(a):
    if a.get('aria-controls'):
        return [a['aria-controls']]
    if a.get('data-tab'):
        return [a['data-tab']]
    if a.get('data-page'):
        return ['page-'+a['data-page'],a['data-page']]
    return []

class Markup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.tabs=[]
        self.errors=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'):
            if a['id'] in self.ids:self.errors.append('ID repetido '+a['id'])
            self.ids.add(a['id'])
        if a.get('data-tab') or a.get('role')=='tab' or (tag=='button' and a.get('data-page')):
            choices=ids_aba(a)
            if choices:self.tabs.append(choices)

def inspect(text):
    m=Markup()
    m.feed(text)
    errors=m.errors
    if re.search(r'(?:\s*>\s*div){6,}',text):errors.append('Possível repetição de seletores. Separe o componente.')
    if re.search('<html',text,re.I) and not re.search('</html>',text,re.I):errors.append('HTML incompleto')
    if text.count('{')!=text.count('}'):errors.append('Chaves sem par. Confira o fim da geração.')
    if '<aside' in text and '<section' in text and '<nav' not in text and not m.tabs:errors.append('Confira a navegação ausente.')
    for choices in m.tabs:
        if m.ids.isdisjoint(choices):errors.append('Aba sem destino estático. Confira '+ ' ou '.join(choices))
    return errors

def movimento(page,result):
    # Meça antes de suspender qualquer animação para comparar pixels.
    anims="""()=>document.getAnimations().filter(a=>a.playState==='running' &&
      a.effect?.getTiming().iterations===Infinity).map(a=>a.animationName||'Web Animations')"""
    result['animacoes_continuas']=sorted(set(page.evaluate(anims)))
    page.emulate_media(reduced_motion='reduce')
    page.reload()
    page.wait_for_timeout(1150)
    anim=page.evaluate(anims)
    result['animacoes_com_reducao']=len(anim)
    result['efeitos_com_reducao']=sorted(set(anim))
    if anim:result['avisos'].append('Há animações contínuas com a redução de movimento ativada.')
    canvas=page.evaluate("""async()=>{
      const l=[...document.querySelectorAll('canvas')].filter(c=>c.getClientRects().length);
      const ler=c=>{try{return c.toDataURL()}catch{return null}};
      const a=l.map(ler);
      await new Promise(f=>setTimeout(f,250));
      return l.flatMap((c,i)=>a[i]!==null && a[i]!==ler(c)?[c.id||'canvas '+i]:[]);
    }""")
    result['canvas_com_reducao']=canvas
    if canvas:result['avisos'].append('Confira o canvas. Os pixels variaram com movimento reduzido.')
    page.emulate_media(reduced_motion='no-preference')
    page.reload()
    page.wait_for_timeout(1100)

def limites(page,result,janela):
    result['largura']=page.evaluate('document.documentElement.scrollWidth')
    result['cortes_px']={}
    result['com_rolagem']=[]
    for w,h in ((1344,840),(1280,720),(1024,600),(960,540)):
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(220)
        info=page.evaluate("""sel=>{
          const w=[...document.querySelectorAll(sel)].find(e=>e.getClientRects().length);
          if(!w)return null;
          const r=w.getBoundingClientRect();
          return {esquerda:-r.left,direita:r.right-innerWidth,topo:-r.top,base:r.bottom-innerHeight}
        }""",janela)
        if info is None:
            result['avisos'].append('Janela não identificada. Indique --janela para medir os cortes.')
            break
        cortes={k:round(v,1) for k,v in info.items() if v>1}
        if 'base' in cortes:
            # Um painel alto ainda pode ser inteiramente acessível com a rolagem vertical.
            chega=page.evaluate('''sel=>{
              const w=[...document.querySelectorAll(sel)].find(e=>e.getClientRects().length);
              if(!w||[document.body,document.documentElement].some(el=>
                ['hidden','clip'].includes(getComputedStyle(el).overflowY)))return false;
              const y=scrollY;
              window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
              const alcança=w.getBoundingClientRect().bottom<=innerHeight+1;
              window.scrollTo({top:y,behavior:'instant'});
              return alcança;
            }''',janela)
            if chega:
                del cortes['base']
                result['com_rolagem'].append(f'{w}x{h}')
        result['cortes_px'][f'{w}x{h}']=cortes
        if cortes:result['avisos'].append(f'Janela fora da área disponível em {w}x{h}. Confira a rolagem.')
    page.set_viewport_size(dict(width=1344,height=840))
    page.wait_for_timeout(250)

def alternar(page,result,janela,tecla):
    def estado():
        return page.locator(janela).first.evaluate("""el=>{
          for(let x=el;x;x=x.parentElement){
            const c=getComputedStyle(x);
            if(c.display==='none'||c.visibility==='hidden'||Number(c.opacity)<.02)return false;
          }
          const r=el.getBoundingClientRect();
          return r.right>0 && r.bottom>0 && r.top<innerHeight && r.left<innerWidth;
        }""") if page.locator(janela).count() else False
    states=[estado()]
    for _ in range(2):
        page.keyboard.press(tecla)
        page.wait_for_timeout(650)
        states.append(estado())
    result['janela_visivel']=states
    if states!=[True,False,True]:
        result['avisos'].append('Falha ao ocultar e reabrir a janela com '+tecla+'. Confira o estado final da animação.')

def testar_atalhos(page,result,sel):
    campos=[x for x in page.locator(sel).all() if x.is_visible()]
    if len(campos)<2:return
    a,b=campos[:2]
    def labels():
        return [x.evaluate("el=>(el.value||el.textContent).trim()") for x in (a,b)]
    before=labels()
    key=next(c for c in 'JKLQ' if c not in [x.upper() for x in before])
    a.click()
    b.click()
    page.keyboard.press(key.lower())
    page.wait_for_timeout(120)
    after=labels()
    result['atalhos']={'antes':before,'depois':after,'tecla':key}
    if after[0]!=before[0] or after[1]==before[1]:
        result['avisos'].append('Ao passar a captura de A para B, somente B deve mudar.')
    b.click()
    page.keyboard.press('Escape')
    page.wait_for_timeout(120)
    result['atalhos']['cancelar']=labels()
    if labels()!=after:result['avisos'].append('Escape alterou um atalho em vez de cancelar a captura.')

def testar_cor(page,result,sel):
    escolhas=[x for x in page.locator(sel).all() if x.is_visible()]
    if len(escolhas)<2:return
    def tokens():
        return page.evaluate("""()=>{
          const s=getComputedStyle(document.documentElement);
          return Object.fromEntries(Array.from(s).filter(k=>k.startsWith('--')).map(k=>[k,s.getPropertyValue(k)]))
        }""")
    escolhas[0].click()
    before=tokens()
    escolhas[-1].click()
    after=tokens()
    result['variaveis_globais_alteradas']=sorted(k for k in set(before)|set(after) if before.get(k)!=after.get(k))
    if result['variaveis_globais_alteradas']:
        result['avisos'].append('A paleta local alterou variáveis da raiz. Confira se o tema também mudou.')

def controles(page,scope,result):
    def sample():
        page.evaluate("""document.getAnimations().forEach(a=>{
          if(a.effect.getTiming().iterations===Infinity){a.pause();a.currentTime=420}
          else if(a.playState==='running')a.finish()
        })""")
        return page.locator(scope).first.screenshot(timeout=1700)
    for el in page.locator('input[type=checkbox]:visible,input[type=range]:visible,button[role=switch]:visible').all():
        key=el.get_attribute('id') or el.get_attribute('data-esp') or el.get_attribute('name')
        if not key:continue
        if key in ('c-still','c-info','c-key','c-stars','c-waves'):
            result['controles'][key]='conferir fora da figura'
            continue
        before=sample()
        if el.get_attribute('type')=='checkbox' or el.get_attribute('role')=='switch':
            el.evaluate('e=>e.click()')
            after=sample()
            el.evaluate('e=>e.click()')
        else:
            initial=el.input_value()
            el.evaluate("e=>{e.value=Number(e.value)==Number(e.min)?e.max:e.min;e.dispatchEvent(new Event('input',{bubbles:true}))}")
            after=sample()
            el.evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}",initial)
        result['controles'][key]='mudou' if before!=after else 'conferir'

def navegar(page,result,scope,selectors,atalhos,paleta):
    nav=page.locator(selectors)
    result['navegacao']=nav.count()
    result['inicio']=page.evaluate('''()=>{const current=document.querySelector('[role=tab][aria-selected=true],nav button.active,.nav-item.active');return current?.ariaLabel||current?.innerText.trim()||null}''')
    if not nav.count():result['avisos'].append('Nenhuma aba testada. Informe --abas.')
    targets=[ids_aba(a) for a in nav.evaluate_all("l=>l.map(e=>({'data-page':e.dataset.page,'data-tab':e.dataset.tab,'aria-controls':e.getAttribute('aria-controls')}))")]
    expected=sorted({s for choices in targets for s in choices})
    for i,tab in enumerate(nav.all()):
        label=(tab.get_attribute('aria-label') or tab.inner_text() or str(i)).strip().replace('\n',' ')
        if label in result['abas']:label+=' #'+str(i+1)
        tab.click()
        page.wait_for_timeout(440)
        visible=page.evaluate("""ids=>ids.filter(id=>{
          const el=document.getElementById(id);
          if(!el||getComputedStyle(el).visibility==='hidden')return false;
          if(getComputedStyle(el).display==='contents')return [...el.children].some(c=>c.getClientRects().length);
          return el.getClientRects().length>0
        })""",expected)
        ok=bool(set(visible)&set(targets[i])) if targets[i] else None
        if ok and tab.get_attribute('aria-selected')=='false':ok=False
        if ok is False or len(visible)>1:result['avisos'].append('Confira o painel ativo de '+label)
        has=any(x.is_visible() for x in page.locator(scope).all())
        result['abas'][label]=dict(paineis=len(visible),correspondente=ok,previa=has)
        if has:controles(page,scope,result)
        if atalhos and 'atalhos' not in result:testar_atalhos(page,result,atalhos)
        if paleta and 'variaveis_globais_alteradas' not in result:testar_cor(page,result,paleta)
    if not any(row['previa'] for row in result['abas'].values()):
        result['avisos'].append('Nenhuma prévia reconhecida nas abas. Confira a figura ou passe --preview.')
    if atalhos and 'atalhos' not in result:result['avisos'].append('Não encontrei dois atalhos visíveis juntos.')
    if paleta and 'variaveis_globais_alteradas' not in result:result['avisos'].append('Não encontrei duas cores visíveis juntas.')

def browser(path,exe,scope=PREVIA,selectors=ABAS,janela=JANELA,tecla=None,atalhos=None,paleta=None):
    from playwright.sync_api import sync_playwright, Error
    result={'erros':[],'avisos':[],'abas':{},'controles':{}}
    with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,**({'executable_path':exe} if exe else {}))
        p=b.new_page(viewport={'width':1344,'height':840},offline=True,service_workers='block')
        p.set_default_timeout(2300)
        p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('file:','data:')) else r.abort())
        p.on('pageerror',lambda e:result['erros'].append(str(e)))
        try:
            p.goto(path.resolve().as_uri())
            p.wait_for_timeout(1100)
            movimento(p,result)
            limites(p,result,janela)
            if tecla:alternar(p,result,janela,tecla)
            navegar(p,result,scope,selectors,atalhos,paleta)
        except Error as e:
            result['erros'].append(str(e).splitlines()[0])
            result['avisos'].append('Teste interrompido. A cobertura pode estar incompleta.')
        finally:b.close()
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('arquivo',type=Path)
    parser.add_argument('--browser',action='store_true',help='Abre o HTML local já revisado com Playwright')
    parser.add_argument('--chrome')
    parser.add_argument('--preview',default=PREVIA)
    parser.add_argument('--abas',default=ABAS)
    parser.add_argument('--janela',default=JANELA,help='Seletor do painel inteiro')
    parser.add_argument('--alternar',help='Tecla para ocultar e reabrir o menu, por exemplo Insert')
    parser.add_argument('--atalhos',help='Seletor de dois ou mais campos de atalho editáveis')
    parser.add_argument('--paleta-local',help='Seletor das amostras de cor de um indicador')
    a=parser.parse_args()
    avisos=inspect(a.arquivo.read_text('utf-8-sig'))
    out={'avisos':[]}
    if a.browser:
        try:out=browser(a.arquivo,a.chrome,a.preview,a.abas,a.janela,a.alternar,a.atalhos,a.paleta_local)
        except ImportError:sys.exit('A opção --browser precisa do pacote Python playwright e de um Chromium.')
    out['avisos']=avisos+out['avisos']
    print(json.dumps(out,ensure_ascii=False,indent=2))
