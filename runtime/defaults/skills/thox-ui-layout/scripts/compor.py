"""Distribui painel, abas, prévia e controles no mesmo espaço lógico."""
import argparse
import json


DOCKS = ('top', 'bottom', 'left', 'right')
FIGURES = ('left', 'right', 'center')
PLACEMENTS = ('inside', 'outside')
SHAPES = ('auto', 'square', 'underline', 'cut')
TABS = 6
RAIL_W, RAIL_H = 100, 64


def navigation(rail, horizontal, shape):
    x, y, w, h = rail
    if horizontal:
        bw = min(114, (w-14-(TABS-1)*5)//TABS)
        left = x+(w-TABS*bw-(TABS-1)*5)//2
        buttons = [[left+i*(bw+5), y+7, bw, 50] for i in range(TABS)]
    else:
        top = y+(h-TABS*60-(TABS-1)*6)//2
        buttons = [[x+6, top+i*66, 88, 60] for i in range(TABS)]
    # Estes são os destinos de um único seletor. Os botões permanecem fixos.
    targets = [[x+6, y+h-3, w-12, 3] if shape == 'underline' else [x,y,w,h]
               for x,y,w,h in buttons]
    return buttons, targets


def compose(width, height, dock, figure, ratio, radius, gap,
            placement='outside', tab_shape='auto'):
    if dock not in DOCKS or figure not in FIGURES:
        raise ValueError('Confira o lado das abas e a posição da figura.')
    if placement not in PLACEMENTS or tab_shape not in SHAPES:
        raise ValueError('Confira a posição interna ou externa e a forma das abas.')
    if not all(type(v) is int for v in (width, height, ratio, radius, gap)):
        raise ValueError('Use medidas inteiras.')
    if not 25 <= ratio <= 55 or not 0 <= radius <= 32 or not 8 <= gap <= 40:
        raise ValueError('Use figura de 25 a 55%, raio de 0 a 32 e vão de 8 a 40.')
    horizontal = dock in ('top', 'bottom')
    inside = placement == 'inside'
    shape = 'square' if inside and tab_shape == 'auto' else tab_shape
    clearance = 0 if inside else gap
    reserve_w = 0 if horizontal else RAIL_W+clearance
    reserve_h = RAIL_H+clearance if horizontal else 0
    # Em janelas baixas encolha a margem antes de reduzir o cabeçalho.
    mx = min(32, max(8, (width-720-reserve_w)//2))
    my = min(32, max(8, (height-500-reserve_h)//2))
    x = mx+(reserve_w if dock == 'left' else 0)
    y = my+(reserve_h if dock == 'top' else 0)
    pw, ph = width-2*mx-reserve_w, height-2*my-reserve_h
    if pw < 720 or ph < 500:
        raise ValueError('Reserve 720 × 500 para a área que contém o cabeçalho, os controles e o rodapé.')
    panel = [mx,my,width-2*mx,height-2*my] if inside else [x,y,pw,ph]
    if horizontal:
        rw = pw if inside else min(724, pw)
        rail = [(width-rw)//2, my if dock == 'top' else y+ph+clearance, rw, RAIL_H]
    else:
        rh = ph if inside else 406
        rail = [mx if dock == 'left' else x+pw+clearance, (height-rh)//2, RAIL_W, rh]
    buttons, targets = navigation(rail, horizontal, shape)
    header_h, footer_h, pad = (60,40,16) if ph < 560 else (76,46,18)
    header = [x,y,pw,header_h]
    footer = [x,y+ph-footer_h,pw,footer_h]
    x0,y0,body,h = x+22,y+header_h+pad,pw-44,ph-header_h-footer_h-2*pad
    n = 2 if figure == 'center' else 1
    available = body-gap*n
    figw = round(available*ratio/100)
    rest = available-figw
    if figw < 215 or rest//n < 216:
        raise ValueError('Coluna muito estreita. Aumente a largura, altere a proporção ou mova a figura para um lado.')
    if figure == 'center':
        a = rest//2
        px = x0+a+gap
        groups = [[x0,y0,a,h],[px+figw+gap,y0,rest-a,h]]
    else:
        px = x0 if figure == 'left' else x0+rest+gap
        groups = [[px+figw+gap if figure == 'left' else x0,y0,rest,h]]
    return dict(tela=[width,height], painel=panel, raio=radius, dock=dock,
                placement=placement, tab_shape=shape, vao_externo=clearance,
                trilho=rail, abas=buttons, destinos_seletor=targets,
                chanfro=10 if shape == 'cut' else 0, cabecalho=header,
                conteudo=[x0,y0,body,h], rodape=footer, grupos=groups, previa=[px,y0,figw,h])


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--dock',choices=DOCKS,default='bottom')
    ap.add_argument('--figure',choices=FIGURES,default='center')
    ap.add_argument('--placement',choices=PLACEMENTS,default='outside',
                    help='inside integra as abas ao painel e outside reserva um vão externo')
    ap.add_argument('--tab-shape',choices=SHAPES,default='auto',
                    help='auto usa abas retas dentro do painel e a forma do estilo fora')
    for name,value in [('width',1344),('height',840),('radius',22),('gap',16),('ratio',34)]:
        ap.add_argument('--'+name,type=int,default=value)
    try:
        print(json.dumps(compose(**vars(ap.parse_args())),indent=2))
    except ValueError as exc:
        ap.error(str(exc))
