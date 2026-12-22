"""Adapta as tintas frias das cópias Thox. Não altera a arte ou os arquivos do pacote."""
import colorsys
import re
from pathlib import Path

NOMES = {"carmesim":"#DC143C","vermelho carmesim":"#DC143C","crimson":"#DC143C",
         "roxo":"#8B4DFF","roxa":"#8B4DFF",
         "verde limão":"#C6FF00","verde limao":"#C6FF00","lime":"#C6FF00"}
HEX = re.compile(r'#[\da-fA-F]{6}(?![\da-fA-F])')


def cor(value):
    if not isinstance(value,str):
        raise ValueError("theme deve ser uma cor #RRGGBB, carmesim, verde-limão ou roxo.")
    value=NOMES.get(value.lower().strip().replace("-"," "),value)
    if not HEX.fullmatch(value):
        raise ValueError("theme deve ser uma cor #RRGGBB, carmesim, verde-limão ou roxo.")
    return value.upper()


def canais(h):
    return tuple(int(h[i:i+2],16) for i in (0,2,4))


def adaptar(rgb, base):
    h,l,s=colorsys.rgb_to_hls(*(x/255 for x in rgb))
    # Proteja os neutros, o verde de vida, o âmbar e os estados de alerta.
    if not 172 <= h*360 <= 282 or s<.075:
        return rgb
    matiz,_,saturacao=colorsys.rgb_to_hls(*(x/255 for x in canais(base[1:])))
    # Superfícies pouco saturadas e diferenciação tonal nos relevos.
    fator=0.47 if l<.21 else 0.73 if l<.38 else 1.
    sat=min(.96,s*(.65+.55*saturacao)*fator) if saturacao>.08 else 0.
    return tuple(round(255*x) for x in colorsys.hls_to_rgb(matiz,l,sat))


def pintar(text,base,fmt):
    """Mantém os canais alfa ARGB do WPF e RGBA do CSS nas posições corretas."""
    def recolor(match):
        prefix,raw=match.groups()
        if fmt=='wpf' and len(raw)==8:
            alpha,part=raw[:2],raw[2:]
        else:
            alpha,part='',raw
        if len(part)<5:
            part=''.join(x*2 for x in part)
        old=canais(part)
        new=adaptar(old,base)
        if new==old:return match[0]
        return prefix+alpha+''.join(f'{x:02X}' for x in new)+part[6:]
    if fmt in ('cpp','rust'):
        return re.sub(r'\b(0x)([a-fA-F0-9]{6})(?![a-fA-F0-9])',recolor,text)
    if fmt=='wpf':
        return re.sub(r'(#)([a-fA-F0-9]{8}|[a-fA-F0-9]{6})(?![\w-])',recolor,text)
    # Cores em atributos, literais JS, gradientes e regras CSS.
    text=re.sub(r'(#)([a-fA-F0-9]{8}|[a-fA-F0-9]{6}|[a-fA-F0-9]{4}|[a-fA-F0-9]{3})(?![\w-])',recolor,text)
    def tuple_rgb(m):
        values=tuple(map(int,m.groups()[1:]))
        if max(values)>255:return m[0]
        return m[1]+','.join(str(x) for x in adaptar(values,base))
    return re.sub(r'(rgba?\(\s*|--tint:\s*)(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})(?=\s*[,;)])',tuple_rgb,text)


def aplicar(folder,c,lang):
    if not c.get("theme"):return
    base=c["theme"]
    # Não modificar IDs, testes, presets, bibliotecas, paletas manuais ou recursos binários.
    paths={
        'web':['index.html','controls.css','style.css','dock.css','app.js','actions.js','background.js','icons.js'],
        'cpp':['thox.hpp','thox.cpp','chrome.inl','controls.inl','preview.inl'],
        'rust':['src/thox.rs','src/layouts.rs','src/widgets.rs','src/preview.rs'],
        'csharp':['Theme.cs','ThoxView.cs','Profile.cs','Artwork.cs','Components.cs','Pages.cs','Thox.xaml']
    }
    for file in paths[lang]:
        p=Path(folder)/file
        original=p.read_text('utf-8-sig')
        updated=pintar(original,base,'wpf' if lang=='csharp' else lang)
        if file=='Profile.cs':
            updated=updated.replace('Theme.Id+".xml"','Theme.Id+"-'+base[1:]+'.xml"')
        if file=='src/thox.rs':
            updated=updated.replace('thox-{}.json','thox-{}-'+base[1:]+'.json')
        if updated!=original:
            p.write_text(updated,encoding='utf-8')
