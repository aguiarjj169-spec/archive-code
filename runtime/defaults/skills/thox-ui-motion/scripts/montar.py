"""Recrie o laboratório offline a partir das cinco interfaces da skill thox-ui."""
import argparse
import base64
import re
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
HERE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(HERE.parent/"thox-ui/scripts"))
try:
    import thox
except ModuleNotFoundError:
    sys.exit("Instale thox-ui ao lado de thox-ui-motion para montar a galeria.")


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("saida",type=Path)
    args=ap.parse_args()
    pages={}
    resources={}
    def store(match):
        uri=match.group()
        if uri not in resources:resources[uri]=len(resources)
        return "%%resource"+str(resources[uri])+"%%"
    # O laboratório gera as páginas e o pedido salvo com os mesmos campos.
    themes={
        "base":{},
        "lime":{"theme":"verde-limão","brand":"Lunx","typography":"condensed"},
        "red":{"theme":"carmesim"},
        "purple":{"theme":"#8B4DFF"},
    }
    with TemporaryDirectory() as temp:
        for key,theme in ((k,t) for k in thox.STYLES for t in themes):
            path=Path(temp)/(key+theme)
            thox.generate(dict(style=key,lang="web",**themes[theme]),path)
            html=thox.read(path/"Preview.html")
            # A demonstração não mexe nos perfis locais de outras prévias.
            html=html.replace("localStorage.getItem(storageKey)","null")
            html=html.replace("localStorage.setItem(storageKey,JSON.stringify(session))","void 0")
            html=html.replace("const state=()=>","const state=window.readPreview=()=>")
            html=html.replace("transition:transform .36s var(--ease)","transition:transform calc(var(--smooth) * 1.5) var(--ease)")
            html=html.replace("transition:all .26s var(--fast)","transition:all calc(var(--smooth) * 1.0833) var(--fast)")
            assert "window.readPreview" in html
            pages[key+theme]=re.sub(r"data:(?:image/png|font/woff2);base64,[A-Za-z0-9+/=]+",store,html)
    def inline(obj):
        return json.dumps(obj,ensure_ascii=False).replace("<","\\u003c")
    def font(name):
        return "data:font/woff2;base64,"+base64.b64encode((thox.ASSETS/"fonts"/(name+".woff2")).read_bytes()).decode()
    text=thox.read(HERE/"assets/laboratorio.html")
    text=text.replace("@@GEIST@@",font("geist")).replace("@@MONO@@",font("ibm-plex-mono"))
    text=text.replace("@@PROMPT@@",inline(thox.read(thox.HOME/"references/prompt.txt")))
    text=text.replace("@@SKINS@@",inline(themes))
    text=text.replace("@@PAGES@@",inline(pages)).replace("@@EMBED@@",inline(list(resources)))
    with args.saida.open("x",encoding="utf-8",newline="\n") as f:
        f.write(text)
    print(args.saida.absolute())


if __name__=="__main__":
    try:
        main()
    except (ValueError,OSError) as exc:
        sys.exit("Thox: "+str(exc))
