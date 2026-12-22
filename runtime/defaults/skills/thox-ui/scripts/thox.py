"""Gera uma cópia de trabalho Thox a partir de um pedido JSON. Apenas biblioteca padrão."""
import argparse
import time
import base64
import hashlib
import json
import math
import re
import shutil
import struct
import sys
sys.dont_write_bytecode = True
import paleta
from pathlib import Path
from tempfile import TemporaryDirectory

HOME = Path(__file__).resolve().parents[1]
ASSETS = HOME / "assets"
STYLES = {
    "aether": (0, "#528AFF", 92, 18, 2.0),
    "tidal": (1, "#38DCFF", 86, 24, 2.0),
    "vector": (2, "#57E5FF", 86, 24, 2.0),
    "noctis": (3, "#A392FF", 86, 24, 2.0),
    "onyx": (4, "#528AFF", 78, 32, 1.5),
}
PRESETS = {"cpp": "thox_preset.hpp", "csharp": "Preset.cs", "rust": "src/preset.rs"}
FLAGS = ("box", "name", "health", "weapon", "distance", "motion")
LIMITS = {"hp": (1, 100), "meters": (1, 99)}
DOCKS = ("auto","left","right","top","bottom")
PLACEMENTS = ("outside", "inside")
SHAPES = ("auto", "square", "underline", "cut")
FIELDS = {"placement", "tabShape", "typography","theme","dock","radius","style", "lang", "brand", "accent", "weight", *LIMITS, *FLAGS}


def read(path):
    return path.read_text(encoding="utf-8-sig")


def put(path, text):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(text, encoding="utf-8")


def unique(items):
    obj = {}
    for k, v in items:
        if k in obj:
            raise ValueError("Chave repetida: " + k)
        obj[k] = v
    return obj


def parse(text):
    text = text.strip().lstrip("\ufeff")
    if text.startswith("```") and text.endswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text[:-3], flags=re.I)
    return json.loads(text, object_pairs_hook=unique)


def validate(obj):
    if not isinstance(obj, dict):
        raise ValueError("Envie um único objeto JSON.")
    obj={"lang":"cpp", **obj}
    extra = set(obj) - FIELDS
    if extra:
        raise ValueError("Campos desconhecidos: " + ", ".join(sorted(extra)))
    for key, values in (("style", list(STYLES)), ("lang", ["web", *PRESETS])):
        if not isinstance(obj.get(key), str) or obj[key].lower() not in values:
            raise ValueError(f"{key} deve ser um de {', '.join(values)}.")
    style = obj["style"].lower()
    _, accent, hp, meters, weight = STYLES[style]
    cfg = dict.fromkeys(FLAGS, True)
    cfg.update(dock="auto",placement="outside",tabShape="auto",brand=style.upper(), accent=accent, hp=hp, meters=meters, weight=weight)
    cfg.update(obj)
    if "typography" in obj and obj["typography"] not in ("default","condensed"):
        raise ValueError("typography deve ser default ou condensed.")
    if "theme" in obj:
        cfg["theme"]=paleta.cor(obj["theme"])
        if "accent" not in obj:cfg["accent"]=cfg["theme"]
    cfg.update(style=style, lang=obj["lang"].lower())
    if cfg["dock"] not in DOCKS:
        raise ValueError("dock deve ser auto, left, right, top ou bottom.")
    for key, values in (("placement", PLACEMENTS), ("tabShape", SHAPES)):
        if cfg[key] not in values:
            raise ValueError(f"{key} deve ser um de {', '.join(values)}.")
    if "radius" in cfg and (type(cfg["radius"]) is not int or not 0 <= cfg["radius"] <= 32):
        raise ValueError("radius deve ser um inteiro de 0 a 32.")
    for k in FLAGS:
        if type(cfg[k]) is not bool:
            msg = " Use meters para a distância numérica." if k == "distance" else ""
            raise ValueError(f"{k} aceita apenas true ou false." + msg)
    for k, (lo, hi) in LIMITS.items():
        if type(cfg[k]) is not int or not lo <= cfg[k] <= hi:
            raise ValueError(f"{k} deve ser inteiro de {lo} a {hi}.")
    if type(cfg["weight"]) not in (int, float) or not 1 <= cfg["weight"] <= 4 or cfg["weight"] * 2 % 1:
        raise ValueError("weight deve ser de 1 a 4, em passos de 0.5.")
    cfg["weight"] = float(cfg["weight"])
    for k, pattern, msg in (("brand", r"[a-zA-Z0-9][a-zA-Z0-9 _-]{0,11}", "1 a 12 caracteres ASCII, letras, números, espaços, _ ou -"),
                            ("accent", r"#[0-9a-fA-F]{6}", "#RRGGBB")):
        if not isinstance(cfg[k], str) or not re.fullmatch(pattern, cfg[k]):
            raise ValueError(f"{k} deve usar {msg}.")
    cfg["accent"] = cfg["accent"].upper()
    return cfg


def preset(c):
    """Mantém os nomes e tipos esperados pelas três aplicações nativas."""
    lang = c["lang"]
    data = [("style", "id", STYLES[c["style"]][0]), ("brand", "text", c["brand"]),
            ("accent", "color", c["accent"]), ("hp", "int", c["hp"]), ("meters", "int", c["meters"])]
    data += [("dock","id",DOCKS.index(c["dock"])),("radius","radius",c.get("radius",-1))]
    data += [("placement", "id", PLACEMENTS.index(c["placement"])),
             ("tab_shape", "id", SHAPES.index(c["tabShape"]))]
    data += [(k, "bool", c[k]) for k in FLAGS] + [("weight", "real", c["weight"])]
    headers = {"cpp": "#pragma once\nnamespace preset {\n", "csharp": "namespace Thox {\n    public static class Preset {\n", "rust": ""}
    trailers = {"cpp": "}\n", "csharp": "    }\n}\n", "rust": ""}
    lines = []
    for k, kind, val in data:
        literal = json.dumps(val)
        if kind == "color" and lang != "csharp":
            literal = "0x" + val[1:]
        if lang == "cpp":
            typ = dict(radius="int",id="int", text="char", color="unsigned", int="int", bool="bool", real="float")[kind]
            suffix = "[]" if kind == "text" else ""
            lines.append(f"inline constexpr {typ} {k}{suffix} = {literal}"+("f" if kind == "real" else "")+";")
        elif lang == "rust":
            typ = dict(radius="i32",id="usize", text="&str", color="u32", int="u8", bool="bool", real="f32")[kind]
            lines.append(f"pub const {k.upper()}: {typ} = {literal};")
        else:
            typ = dict(radius="int",id="int", text="string", color="string", int="int", bool="bool", real="double")[kind]
            lines.append(f"        public const {typ} {k.title().replace('_', '')} = {literal};")
    return headers[lang] + "\n".join(lines) + "\n" + trailers[lang]


def portrait_check(p):
    with p.open("rb") as f:
        b = f.read(33)
    if len(b) < 33 or b[:8] != b"\x89PNG\r\n\x1a\n" or b[12:16] != b"IHDR":
        raise ValueError("A imagem deve ser PNG.")
    x, y = struct.unpack(">II", b[16:24])
    if not x or not y or x*y > 24000000:
        raise ValueError("Dimensões PNG inválidas ou acima de 24 megapixels.")
    if b[25] not in (4, 6) or not .54 <= x/y <= .79:
        print("Aviso: confira o recorte. O modelo usa PNG com transparência em 2:3.", file=sys.stderr)


def build_html(web):
    """Empacota a cópia editável, incluindo as licenças das fontes utilizadas."""
    html = read(web/"index.html")
    for pattern, tag in ((r'<link rel="stylesheet" href="([\w.-]+)">', "style"),
                         (r'<script src="([\w.-]+)"></script>', "script")):
        html = re.sub(pattern, lambda m: f"<{tag}>\n{read(web/m[1])}\n</{tag}>", html)

    def embed(match):
        path = web / match[0]
        mime = "image/png" if path.suffix == ".png" else "font/woff2"
        return "data:"+mime+";base64,"+base64.b64encode(path.read_bytes()).decode("ascii")

    html = re.sub(r"assets/[\w-]+\.(?:woff2|png)", embed, html)
    licenses = "\n".join(read(p) for p in sorted((web/"assets").glob("*-OFL.txt")))
    return html.replace("</head>", '<script id="licenses" type="text/plain">\n'+licenses+'\n</script></head>')


def make_web(c, web, image):
    name = c["style"]
    shutil.copytree(ASSETS / "web" / name, web)
    sub = web / "assets"
    sub.mkdir()
    shutil.copyfile(image, sub/"operator.png")
    condensed=c.get("typography")=="condensed"
    for p in (ASSETS/"fonts").iterdir():
        if p.name.startswith("barlow-") and name != "vector" and not condensed:
            continue
        shutil.copyfile(p, sub/p.name)
    for component in ("dock.js","dock.css"):
        shutil.copyfile(ASSETS/component,web/component)
    paleta.aplicar(web,c,"web")
    values = {k:c[k] for k in ("hp","meters","weight",*FLAGS) if k != "motion"}
    values["boxColor"] = values["tracersColor"] = c["accent"]
    custom = bool(c.get("theme")) or c["accent"] != STYLES[name][1]
    if custom:
        values.update(ink=c["accent"], tone=c["accent"])

    ident = hashlib.sha256(json.dumps(c, sort_keys=True).encode()).hexdigest()[:16]
    code = read(web/"app.js")
    code = re.sub(r"const storageKey\s*=\s*['\"][^'\"]+['\"]", "const storageKey='thox.local."+ident+"'",code)
    pos = code.index("const motion=")
    code = (code[:pos] + "Object.assign(sample, "+json.dumps(values)+");\npreferences.still = "+
            json.dumps(not c["motion"])+";\n"+code[pos:])
    code = re.sub(r"document.title\s*=\s*'.*?'\s*\+\s*name;", "document.title='"+c["brand"]+" · '+name;",code)
    put(web/"actions.js",read(ASSETS/"picker.js")+"\n"+read(web/"actions.js"))
    put(web/"app.js",code+"\n"+read(ASSETS/"modules.js"))
    html = read(web/"index.html")
    html = re.sub(r'<title>.*?</title>', '<title>'+c['brand']+' · Visuals</title>', html, count=1)
    html = re.sub(r'(<img id="operator"[^>]*?alt=")[^"]*', r'\1Operador da prévia',html)
    css = ""
    if c["brand"] != name.upper():
        header = re.search(r"<header>(.*?)</header>",html,flags=re.S)[1]
        if 'class="word"' in header:
            logo = re.search(r'<div class="word">.*?</div>',header,re.S)[0]
        else:
            logo = re.search(r'<svg [^>]*class="brand".*?</svg>',header,re.S)[0]
        html = html.replace(logo,'<div class="custom-brand">'+c["brand"]+'</div>',1)
        css += ".custom-brand{font:800 19px Geist,system-ui;letter-spacing:.02em;max-width:30%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-left:3px solid "+c['accent']+";padding-left:9px}\n"
    if custom:
        css += (":root{--blue:"+c["accent"]+"}\n.switch[aria-checked=true]{"
                "background:linear-gradient(125deg,"+c["accent"]+",color-mix(in srgb,"+c["accent"]+" 52%,#09132c))!important}"
                "\n#app:is([data-design=aether],[data-design=tidal],[data-dock=top],[data-dock=bottom]) #rail .indicator{"
                "background:linear-gradient(140deg,"+c["accent"]+",color-mix(in srgb,"+c["accent"]+" 70%,#080a13));}"
                "\n#app:is([data-design=aether],[data-design=tidal],[data-dock=top],[data-dock=bottom]) #rail .tab[aria-selected=true]{color:white}")
    if c.get("theme"):
        css = paleta.pintar(css,c["theme"],"web").replace(paleta.pintar(c["accent"],c["theme"],"web"),c["accent"])
        css += "\n#app #rail .tab[aria-selected=true]{text-shadow:0 1px 4px #0008}\n"
    css += "\n"+read(ASSETS/"modules.css")+"\n"+read(ASSETS/"picker.css")
    if condensed:
        css += "\n"+read(ASSETS/"condensada.css")
    if custom:
        # O texto da aba ativa e o polegar precisam se destacar no degradê inteiro.
        rgb=paleta.canais(c["accent"][1:])
        linear=[(x/255/12.92 if x<11 else ((x/255+.055)/1.055)**2.4) for x in rgb]
        luminosidade=sum(v*k for v,k in zip(linear,(.2126,.7152,.0722)))
        if luminosidade>.38:
            css+="\n"+read(ASSETS/"clara.css").replace("ACCENT",c["accent"])
    if c.get("theme")=="#C6FF00" and c["accent"]==c["theme"]:
        css += "\n"+read(ASSETS/"limao.css")
    corner = str(c.get("radius","auto"))
    html = html.replace('<main id="app"', f'<main id="app" data-design="{name}" data-dock="{c["dock"]}" data-placement="{c["placement"]}" data-tab-shape="{c["tabShape"]}" data-radius="{corner}"')
    html = html.replace("</head>",'<link rel="stylesheet" href="dock.css"></head>')
    html = html.replace("</body>",'<script src="dock.js"></script></body>')
    put(web/"index.html",html)
    put(web/"controls.css",read(web/"controls.css")+"\n"+css+"\n"+read(ASSETS/"motion.css"))


def generate(spec, output, image=None):
    c = validate(spec)
    lang = c["lang"]
    image = image or ASSETS / "art" / "operador.png"
    portrait_check(image)
    output = Path(output).absolute()
    if output.exists() or output.is_symlink():
        raise ValueError("Destino já existe. Use outro diretório para preservar suas edições.")
    adapter = HOME.parent / ("thox-ui-" + lang)
    if lang != "web" and not (adapter/"assets"/PRESETS[lang]).is_file():
        raise ValueError(f"Instale a pasta {adapter.name} ao lado de thox-ui.")
    output.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix=".thox-", dir=output.parent) as tmp:
        base = Path(tmp) / "render"
        base.mkdir()
        put(base/"menu.json", json.dumps(c,ensure_ascii=False,indent=2)+"\n")
        make_web(c,base/"web",image)
        put(base/"Preview.html",build_html(base/"web"))
        if lang != "web":
            native = base / lang
            shutil.copytree(adapter/"assets",native,ignore=shutil.ignore_patterns("target","build","bin","obj","*.exe","*.pdb",".vs",".git"))
            shutil.copyfile(image,native/"operator.png")
            paleta.aplicar(native,c,lang)
            put(native/PRESETS[lang],preset(c))
            put(base/"Compilar.md",read(adapter/"references"/"compilar.md"))
        # No Windows uma verificação de arquivos pode reter o diretório por instantes.
        for attempt in range(6):
            if output.exists() or output.is_symlink():
                raise ValueError("Destino ocupado durante a geração.")
            try:
                base.rename(output)
                break
            except PermissionError:
                if sys.platform!="win32" or attempt==5:raise
                time.sleep(.05*(2**attempt))
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec",nargs="?",help="JSON UTF-8 ou - para ler do stdin")
    parser.add_argument("-o","--out",type=Path,help="Pasta nova")
    parser.add_argument("--portrait",type=Path,help="Personagem PNG local com transparência")
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument("--check",action="store_true",help="Validar o JSON e mostrar valores finais")
    modes.add_argument("--list",action="store_true",help="Listar estilos")
    modes.add_argument("--bundle",type=Path,help="Recriar Preview.html da pasta gerada após editar web/")
    modes.add_argument("--messages",metavar="PEDIDO",help="Emitir mensagens de exemplo e pedido para uma IA local")
    args=parser.parse_args()
    if args.list:
        print("\n".join(STYLES))
        return
    if args.messages is not None:
        messages=json.loads(read(HOME/"references"/"mensagens.json"))
        print(json.dumps(messages+[{"role":"user","content":args.messages}],ensure_ascii=False,indent=2))
        return
    if args.bundle:
        p = args.bundle
        if not (p/"menu.json").is_file():
            raise ValueError("Selecione a pasta gerada que contém menu.json e web/.")
        put(p/"Preview.html",build_html(p/"web"))
        print(p/"Preview.html")
        return
    if not args.spec:
        parser.error("Informe o arquivo do pedido.")
    data = parse(sys.stdin.read() if args.spec=="-" else read(Path(args.spec)))
    if args.check:
        print(json.dumps(validate(data),ensure_ascii=False,indent=2))
        return
    if not args.out:
        parser.error("Informe -o com o caminho de uma pasta nova.")
    project=generate(data,args.out,args.portrait)
    print(project/"Preview.html")
    if (project/"Compilar.md").is_file():
        print(project/"Compilar.md")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as exc:
        sys.exit("Thox: "+str(exc))
