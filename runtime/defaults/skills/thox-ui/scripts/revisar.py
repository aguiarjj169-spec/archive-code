"""Compara um pedido em português com os campos extraídos pela IA."""
import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.dont_write_bytecode = True
from thox import parse, read, validate, STYLES, FIELDS
from paleta import cor


def fold(text):
    return "".join(c for c in unicodedata.normalize("NFD", text.lower()) if not unicodedata.combining(c))


def review_colors(q, result, uncertain, lunx=False):
    """Separe tema, destaque e cores locais antes de aceitar a sugestão da IA."""
    scopes = {"theme": r"tema|theme|paleta|cor principal|interface|ui|menu",
              "accent": r"destaque|accent",
              "local": r"esp|caixa|contorno|barra de vida|indicador"}
    labels = "|".join(scopes.values())
    before = re.compile(r"\b("+labels+r")\b(?:\s+(?:em|na|no|com|de|da|do|cor|tom|para|vermelho))*\s*[:=]?\s*$")
    after = re.compile(r"^\s+(?:(?:como|cor|de|da|do|no|na|para|apenas|so|o|a)\s+)+("+labels+r")\b")
    found = {k:set() for k in scopes}
    colors = r"#[a-f0-9]{6}\b|\b(?:carmesim|crimson|verde[-\s]+limao|lime|rox[oa])\b"
    skip_default = False
    for match in re.finditer(colors,q):
        if re.search(r"\b(?:sem|evite|nao use)\s+(?:(?:a cor|o tema|o|a)\s+)?$",q[:match.start()]):
            skip_default = True
            continue
        label = after.search(q[match.end():]) or before.search(q[:match.start()])
        if label:
            key = next(k for k,pattern in scopes.items() if re.fullmatch(pattern,label[1]))
        else:
            key = "accent" if match[0].startswith("#") else "theme"
        found[key].add(cor("lime" if match[0].startswith("verde") else match[0]))
    if found["local"]:
        uncertain.append("cor local em Visuals")
    if lunx and not skip_default and not found["theme"] and not found["accent"]:
        # Não force a paleta padrão sobre uma cor diferente ou uma negação.
        if re.search(r"\b(?:azul|violeta|vermelho|rosa|laranja|amarelo|ciano|magenta|turquesa)\b",q):
            uncertain.append("theme")
        else:
            found["theme"].add(cor("lime"))
    for key in ("accent","theme"):
        old = result.pop(key,None)
        if len(found[key]) == 1:
            result[key] = next(iter(found[key]))
        elif len(found[key]) > 1 or (old is not None and not any(found.values())
                                     and re.search(r"\b(?:tema|theme|paleta|cor|destaque|accent|tom)\b",q)):
            uncertain.append(key)


NAV = r"(?:abas?|trilho|navegacao|guias?|tabs?)"
PANEL = r"(?:ui|painel|menu|interface|janela)"
NEG = r"\b(?:sem|nao|nem|evite)\s+(?:(?:que|as?|os?|sejam?|ser(?:em)?|fiquem?|ficar(?:em)?|usar|use|quero|deixe|com|"+NAV+r")\s+)*"
SQUARE = NEG + r"(?:(?:cantos?|bordas?)\s+)?arredond(?:amento|ad[oa]s?)\b"
PANEL_SQUARE = (r"\b"+PANEL+r"\s+(?:com\s+)?(?:sem\s+(?:arredondamento|"
                r"(?:cantos?|bordas?)\s+arredondad[oa]s?)|(?:bordas?|cantos?)\s+ret[oa]s?)\b")


def review_tabs(q, result, resolve):
    """Mantenha a localização do trilho independente do desenho das abas."""
    # Ignore os palpites de forma e posição que o texto não sustenta.
    result.pop("placement", None)
    result.pop("tabShape", None)
    outside = r"extern[ao]s?|outside|(?:do lado de |por )?fora(?: d[oa] "+PANEL+r")?"
    inside = r"intern[ao]s?|inside|(?:do lado de |por )?dentro(?: d[oa] "+PANEL+r")?|n[oa] "+PANEL
    places = set()
    shapes = set()
    nav = re.search(r"\b"+NAV+r"\b", q)
    for match in re.finditer(r"\b(?P<out>"+outside+r")\b|\b(?:"+inside+r")\b", q):
        previous = q[:match.start()]
        negative = re.search(NEG+r"$", previous)
        if re.search(r"\b(?:personagem|figura|operador|modelo|previa)\s*$",previous):
            continue
        if not nav and not negative:
            continue
        if nav and match.end() <= nav.start() and not negative:
            continue
        if bool(match["out"]) != bool(negative):
            places.add("outside")
        else:
            places.add("inside")
    resolve("placement",places)
    if not nav and not places and not re.search(r"\b(?:underline|chanfradas|sublinhadas|sem serem arredondadas)\b",q):
        return
    # Um pedido sobre o raio do painel pode coexistir com abas de lados retos.
    tail = re.sub(PANEL_SQUARE,"",q[nav.start():] if nav else q)
    if (re.search(SQUARE,tail) or re.search(r"\b(?:quadradas?|retas?|square|cantos? retos?)\b",tail)
            or re.search(r"\bsem abas externas (?:ou|e) arredondadas\b",q)):
        shapes.add("square")
    if re.search(r"\b(?:sublinhad[ao]s?|underline)\b",tail):
        shapes.add("underline")
    if re.search(r"\b(?:chanfrad[ao]s?|chanfro|cut)\b",tail):
        shapes.add("cut")
    resolve("tabShape",shapes)


def review(request, answer):
    if not isinstance(answer,dict):
        raise ValueError("A resposta precisa ser um objeto JSON.")
    q = fold(request)
    result = {k:v for k,v in answer.items() if k in FIELDS}
    uncertain = []

    def resolve(k,values):
        if len(values) == 1:
            result[k] = next(iter(values))
        elif len(values)>1:
            uncertain.append(k)

    named = {name for name in STYLES if re.search(r"\b"+name+r"\b",q)}
    lunx = bool(re.search(r"\b(?:estilo|visual|design|referencia)\s+(?:(?:da|do)\s+)?lunx\b",q))
    hints = {"aether": r"tres colunas|3 colunas|personagem (?:no centro|central)|modelo central",
             "tidal": r"ondas|abas (?:a|na) direita|trilho (?:a|na) direita|personagem a esquerda",
             "vector": r"cantos cortados|recortes|caixas quadradas|tatic[oa]",
             "noctis": r"orbita|previa (?:separada|destacada)|violeta|abas circulares",
             "onyx": r"compact[oa]|montanhas"}
    resolve("style",named or {s for s,pat in hints.items() if re.search(pat,q)})
    if lunx and str(result.get("style","lunx")).lower()=="lunx":
        result["style"]="aether"
    if fold(str(result.get("brand","")))=="lunx" and not re.search(
            r"\b(?:marca|brand|logo|nome do menu)\b\s*(?:de |e |vai ser )?[:=]?\s*['\"]?lunx\b",q):
        del result["brand"]
    condensed = r"(?:barlow\s+condensed|(?:titulos?|fontes?|tipografia|letras?)\s+condensad[oa]s?|typography\s*[:=]?\s*condensed)"
    omit = re.search(r"\b(?:sem|nao use|evite)\s+(?:(?:a|o|as|os)\s+)?"+condensed+r"\b",q)
    if not omit and (lunx or re.search(r"\b"+condensed+r"\b",q)):
        result["typography"]="condensed"
    else:
        result.pop("typography",None)
    langs={"cpp":r"\bc\+\+|\bcpp\b|\bc plus plus\b", "rust":r"\brust\b","csharp":r"\bc#|\bc\s*sharp\b"}
    native={k for k,pat in langs.items() if re.search(pat,q)}
    engines={k for k,pat in {"cpp":r"\b(?:dear )?imgui\b","rust":r"\b(?:egui|eframe|cargo)\b","csharp":r"\bwpf\b"}.items() if re.search(pat,q)}
    if native:
        resolve("lang",native)
    elif engines:
        resolve("lang",engines)
    elif re.search(r"\b(?:web|html)\b",q) and not re.search(r"\b(?:sem|nao use|nao quero)\s+(?:web|html)\b",q):
        result["lang"]="web"
    else:
        result["lang"]="cpp"

    # Os campos numéricos requerem uma unidade ou uma palavra que os identifique.
    num=r"(\d+(?:[.,]\d+)?)"
    review_tabs(q,result,resolve)
    side=(r"\b"+NAV+r"\b(?:\s+(?:intern[ao]s?|extern[ao]s?|retas?|quadradas?|chanfradas?|"
          r"sublinhadas?|verticais|e|(?:n[oa]|(?:dentro|fora) d[oa]) "+PANEL+r"))*,?\s+(?:a |na )?")
    dock_hints={"bottom":r"embaixo|abaixo|na base|inferior", "top":r"no topo|acima|em cima|superior",
                "left":side+r"esquerda", "right":side+r"direita"}
    if re.search(r"\b"+NAV+r"\b",q):
        docks={s for s,pat in dock_hints.items() if re.search(pat,q)}
        if not docks and "horizontal" in q:docks={"bottom"}
        if docks and not (result.get("style")=="tidal" and docks=={"right"} and "dock" not in result):
            resolve("dock",docks)
    radius=re.findall(r"(?:raio|cantos?(?: arredondados?)?|bordas?(?: arredondadas?)?)\s*(?:de\s+|com\s+|[:=]\s*)?"+num,q)
    if radius:
        resolve("radius",{int(v) if v.isdigit() else float(v.replace(",",".")) for v in radius})
    elif re.search(PANEL_SQUARE,q):
        result["radius"]=0
    elif re.search(r"(?:bordas?|cantos?|"+PANEL+r") arredondad[oa]s?",re.sub(SQUARE,"",q)):
        result.setdefault("radius",22)
    elif result.get("tabShape")=="square" and not re.search(r"\braio\b",q):
        result.pop("radius",None)
    elif "radius" in result:
        uncertain.append("radius")
    patterns={
        "meters":[num+r"\s*(?:metros?|m)\b",r"distancia\s*(?:de\s+|[:=]\s*)?"+num],
        "weight":[r"(?:espessura|traco)\s*(?:de\s+|com\s+|em\s+|[:=]\s*)?"+num,num+r"\s*px\b" if not radius else r"(?!)"],
        "hp":[r"\b(?:vida|hp)\s*(?:de\s+|[:=]\s*)?"+num,num+r"\s*%?\s*(?:de\s+)?(?:vida|hp)\b"]}
    for key,options in patterns.items():
        values={float(v.replace(",",".")) for pat in options for v in re.findall(pat,q)}
        if values:
            resolve(key,{int(v) if v.is_integer() else v for v in values})
        elif key in result:
            uncertain.append(key)
    review_colors(q,result,uncertain,lunx)
    for key,label in {"box":"caixa","name":"nome(?: do jogador)?","health":"(?:barra de )?vida",
                      "distance":"distancia","motion":"animac(?:ao|oes)|movimento","weapon":"arma"}.items():
        before=r"\b(?:sem|desligue|oculte|remova|desative|esconda|nem)\s+(?:(?:a|o|as|os)\s+)?"
        if re.search(before+"(?:"+label+r")\b",q):
            result[key]=False
        elif re.search(r"\b(?:com|ative|mostre|exiba)\s+(?:a |o |as |os )?(?:"+label+r")\b",q) and (key in result or key=="motion"):
            result[key]=True
    if "brand" in result and fold(str(result["brand"])) not in q:
        uncertain.append("brand")
    changes = {k: {"recebido":answer.get(k),"sugerido":result.get(k)}
               for k in sorted(set(answer)|set(result)) if answer.get(k)!=result.get(k) or (k in answer)!=(k in result)}
    validate(result)
    return result,changes,uncertain


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("resposta",type=Path)
    ap.add_argument("pedido",help="Texto do pedido original")
    ap.add_argument("-o","--out",type=Path,help="Nova cópia sugerida. Nunca altera a resposta original.")
    a=ap.parse_args()
    suggestion,changed,uncertain=review(a.pedido,parse(read(a.resposta)))
    if changed:
        print(json.dumps(changed,ensure_ascii=False,indent=2),file=sys.stderr)
    if uncertain:
        raise ValueError("Confira os campos ambíguos "+", ".join(uncertain)+". Use o validador após revisar.")
    text=json.dumps(suggestion,ensure_ascii=False,indent=2)
    if a.out:
        with a.out.open("x",encoding="utf-8") as f:
            f.write(text+"\n")
    print(text)


if __name__=="__main__":
    try:
        main()
    except (OSError,ValueError) as exc:
        sys.exit("Thox: "+str(exc))
