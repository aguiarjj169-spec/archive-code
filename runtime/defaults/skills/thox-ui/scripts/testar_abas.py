"""Compara o seletor do trilho com os fundos das abas em uma prévia local."""
import json
from pathlib import Path
import sys

try:
    from playwright.sync_api import sync_playwright
except ModuleNotFoundError:
    sys.exit("O teste de abas pede Playwright para Python.")


SETUP = r"""() => {
    const rail = document.querySelector('#rail');
    const indicator = rail.querySelector('.indicator');
    const tabs = [...rail.querySelectorAll('.tab')];
    const active = () => tabs.findIndex(t => t.ariaSelected === 'true');
    const start = active(), next = start + 1 < tabs.length ? start + 1 : start - 1;
    const center = el => {
        const r = el.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
    };
    const distance = (a,b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const a = center(tabs[start]), b = center(tabs[next]), step = distance(a,b);
    const fix = v => +v.toFixed(3);
    const canvas = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
    canvas.canvas.width = canvas.canvas.height = 1;
    function paint(el) {
        const css = getComputedStyle(el);
        canvas.clearRect(0,0,1,1);
        canvas.fillStyle = css.backgroundColor;
        canvas.fillRect(0,0,1,1);
        const alpha = canvas.getImageData(0,0,1,1).data[3] / 255;
        const image = css.backgroundImage !== 'none';
        const visible = el.getClientRects().length && css.visibility === 'visible';
        return {id:el.id, gradiente:image, alfa:fix(alpha),
                visivel:!!(visible && css.opacity > 0 && (image || alpha > 0))};
    }
    let anim = null, origin = null, halfMs = null;
    // O clique é real. Só o relógio da transição CSS é pausado, após o handler da aba.
    rail.addEventListener('click', () => {
        origin = center(indicator);
        anim = indicator.getAnimations().find(x => x.transitionProperty === 'transform');
        halfMs = null;
        if (!anim) return;
        anim.pause();
        const duration = anim.effect.getTiming().duration;
        let lo = 0, hi = duration;
        // A metade do percurso com easing não coincide com a metade da duração.
        const target = center(tabs[active()]);
        const midpoint = origin.map((v,i)=>(v+target[i])/2);
        for (let i=0;i<15;i++) {
            const ms = (lo+hi)/2;
            anim.currentTime = ms;
            if (distance(center(indicator),target) > distance(midpoint,target)) lo = ms;
            else hi = ms;
        }
        anim.currentTime = (lo+hi)/2;
        halfMs = fix(anim.currentTime);
    });
    window.inspectRail = () => {
        const loc = center(indicator), selected = active();
        const hover = tabs.find(t=>t.matches(':hover'));
        const backgrounds = tabs.map(paint).filter(x => x.visivel);
        return {ativa:tabs[selected]?.id, hover:hover?.id || null,
            corHover:hover ? getComputedStyle(hover).backgroundColor : null,
            imagemHover:hover ? getComputedStyle(hover).backgroundImage : null,
            indicador:paint(indicator).visivel,
            fundosExtras:backgrounds.length, fundos:backgrounds,
            fundoAtivo:backgrounds.some(x=>x.id===tabs[selected]?.id),
            gradientesExtras:backgrounds.filter(x=>x.gradiente).length,
            centro:loc.map(fix), erroPx:fix(distance(loc,center(tabs[selected]))),
            percurso:fix(distance(loc,a)/step), inicio:origin && fix(distance(origin,a)/step),
            instanteMs:halfMs};
    };
    window.finishRail = () => { if (anim) anim.play(); };
    return {a,b,origem:tabs[start].id,destino:tabs[next].id,passo:step};
}"""


def run(source, capture):
    result = {}
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe", headless=True)
        p = browser.new_page(viewport={"width":1344, "height":840}, offline=True,
                             service_workers="block", reduced_motion="no-preference")
        p.set_default_timeout(3000)
        p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(("file:","data:")) else r.abort())
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('file:','data:')) else r.abort())
        p.goto(source.resolve().as_uri())
        p.evaluate("document.fonts.ready")
        p.wait_for_timeout(1500)
        pos = p.evaluate(SETUP)
        result["abas"] = pos

        def sample(key):
            result[key] = p.evaluate("inspectRail()")

        sample("repouso")
        p.mouse.move(*pos["b"])
        p.wait_for_timeout(220)
        sample("hover")
        p.mouse.click(*pos["b"])
        p.wait_for_timeout(80)
        sample("meioIda")
        if capture:
            box = p.locator("#rail").bounding_box()
            clip = dict(x=box["x"]-14, y=box["y"]-14, width=box["width"]+28, height=box["height"]+28)
            p.screenshot(path=str(capture), clip=clip, animations="allow")
        p.mouse.click(*pos["a"])
        p.wait_for_timeout(80)
        sample("meioRetorno")
        p.evaluate("finishRail()")
        p.wait_for_timeout(550)
        sample("final")
        browser.close()

    for key in ("repouso","hover","meioIda","meioRetorno","final"):
        frame = result[key]
        if not frame["indicador"] or frame["gradientesExtras"] or frame["fundoAtivo"]:
            errors.append(f"{key} — verifique o preenchimento de seleção")
    for key, expected in [("meioIda",0.5),("meioRetorno",0.25)]:
        if abs(result[key]["percurso"]-expected)>0.025:
            errors.append(f"{key} — percurso divergente")
    if result["hover"]["hover"] != pos["destino"]:
        errors.append("O ponteiro não alcançou a aba vizinha.")
    if abs(result["meioRetorno"]["inicio"]-result["meioIda"]["percurso"])>0.025:
        errors.append("O indicador saltou ao inverter a direção.")
    if result["meioIda"]["ativa"] != pos["destino"] or result["final"]["ativa"] != pos["origem"]:
        errors.append("A navegação não trocou de aba e retornou à origem.")
    if result["final"]["erroPx"]>1 or result["repouso"]["erroPx"]>1:
        errors.append("O centro do indicador está fora da aba ativa.")
    result["erros"] = errors
    print(json.dumps(result,indent=2,ensure_ascii=False))
    return int(bool(errors))


if __name__ == "__main__":
    if len(sys.argv)<2:sys.exit("Uso: python testar_abas.py MinhaUI/Preview.html [recorte.png]")
    raise SystemExit(run(Path(sys.argv[1]),Path(sys.argv[2]) if len(sys.argv)>2 else None))
