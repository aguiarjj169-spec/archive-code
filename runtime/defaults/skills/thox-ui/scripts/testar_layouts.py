"""Verifica lado, moldura, indicador, teclado e movimento reduzido nas prévias locais."""
import argparse
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
import thox

CHECK = r"""([dock,placement,shape])=>{
    window.setThoxDock(dock,18,placement,shape);
    const rail=document.getElementById("rail"), panel=document.getElementById("panel");
    const rect=e=>e.getBoundingClientRect();
    const contains=(a,b)=>a.left>=b.left-1 && a.right<=b.right+1 &&
                         a.top>=b.top-1 && a.bottom<=b.bottom+1;
    const tabs=[...rail.querySelectorAll(".tab")], failures=[];
    if(tabs.length!==6 || rail.querySelectorAll(".indicator").length!==1)failures.push("contagem");
    const mark=rail.querySelector(".indicator");
    const selected=rail.querySelectorAll('[aria-selected=true]');
    if(selected.length!==1 || !rect(mark).width)failures.push("seleção");
    const a=rect(rail), b=rect(panel);
    if(contains(a,b)!==(placement==="inside"))failures.push("moldura");
    if(placement==="outside" && a.left<b.right && a.right>b.left &&
       a.top<b.bottom && a.bottom>b.top)failures.push("sobreposição");
    if(!tabs.every(t=>contains(rect(t),a)))failures.push("limites");
    if(Math.min(a.left,b.left)<-1 || Math.max(a.right,b.right)>innerWidth+1)failures.push("largura");
    const horizontal=dock==="top"||dock==="bottom";
    if(rail.ariaOrientation!==(horizontal?"horizontal":"vertical"))failures.push("eixo");
    const i=tabs.indexOf(selected[0]), next=tabs[(i+1)%tabs.length];
    selected[0].dispatchEvent(new KeyboardEvent("keydown",{
        bubbles:true,key:horizontal?"ArrowRight":"ArrowDown",cancelable:true
    }));
    if(next.ariaSelected!=="true" || document.activeElement!==next)failures.push("teclado");
    const m=rect(mark),n=rect(next);
    if(Math.max(Math.abs(m.x+m.width/2-n.x-n.width/2),
                Math.abs(m.y+m.height/2-n.y-n.height/2))>1)failures.push("centro");
    if(mark.getAnimations().length)failures.push("movimento reduzido");
    document.getElementById("tab2").click();
    return failures;
}"""


def main():
    from playwright.sync_api import sync_playwright
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--chrome",type=Path,help="Caminho do Chrome ou Chromium instalado")
    args=ap.parse_args()
    errors=[]
    total=0
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path=args.chrome)
        p=browser.new_page(offline=True,service_workers="block",reduced_motion="reduce")
        p.route("**/*",lambda r:r.continue_() if r.request.url.startswith(("file:","data:")) else r.abort())
        p.on("pageerror",lambda error:errors.append(str(error)))
        for style in thox.STYLES:
            out=Path(tmp)/style
            thox.generate(dict(style=style,lang="web",theme="roxo"),out)
            p.goto((out/"Preview.html").as_uri())
            p.evaluate("document.fonts.ready")
            for width in [1344,390]:
                p.set_viewport_size(dict(width=width,height=840))
                for dock in thox.DOCKS:
                    for placement in thox.PLACEMENTS:
                        for shape in thox.SHAPES:
                            total+=1
                            issues=p.evaluate(CHECK,[dock,placement,shape])
                            if issues:
                                errors.append((style,width,dock,placement,shape,issues))
        browser.close()
    print(f"{total} configurações, {len(errors)} falhas")
    for e in errors[:20]:
        print(e)
    return int(bool(errors))


if __name__=="__main__":
    try:
        sys.exit(main())
    except ModuleNotFoundError:
        sys.exit("Instale Playwright para Python e informe --chrome com o caminho do navegador.")
