"""Testes geométricos sem renderizador ou dependências externas."""
from itertools import combinations, product
import sys
import unittest

sys.dont_write_bytecode = True
from compor import DOCKS, FIGURES, PLACEMENTS, SHAPES, TABS, compose


def contains(parent, child):
    x,y,w,h = parent
    a,b,c,d = child
    return c > 0 and d > 0 and x <= a and y <= b and a+c <= x+w and b+d <= y+h


def overlap(first, second):
    x,y,w,h = first
    a,b,c,d = second
    return x < a+c and a < x+w and y < b+d and b < y+h


class LayoutTests(unittest.TestCase):
    def test_geometria(self):
        sizes = [(1344,840),(1024,600),(1121,705)]
        for (w,h), dock, figure, placement, shape in product(sizes,DOCKS,FIGURES,PLACEMENTS,SHAPES):
            with self.subTest(size=(w,h), dock=dock, figure=figure, placement=placement, shape=shape):
                result = compose(w,h,dock,figure,34,22,16,placement,shape)
                panel, rail = result['painel'], result['trilho']
                header, footer, body = result['cabecalho'], result['rodape'], result['conteudo']
                inside = placement == 'inside'
                self.assertTrue(contains([0,0,w,h],panel))
                self.assertTrue(contains([0,0,w,h],rail))
                self.assertEqual(contains(panel,rail),inside)
                self.assertEqual(overlap(panel,rail),inside)
                self.assertEqual(result['vao_externo'],0 if inside else 16)
                for rect in (header,body,footer):
                    self.assertTrue(contains(panel,rect))
                for a,b in combinations([rail,header,body,footer],2):
                    self.assertFalse(overlap(a,b))
                row = result['grupos']+[result['previa']]
                for rect in row:
                    self.assertTrue(contains(body,rect))
                for a,b in combinations(row,2):
                    self.assertFalse(overlap(a,b))
                self.assertEqual(sum(r[2] for r in row)+16*(len(row)-1),body[2])
                self.assertEqual(result['tab_shape'],'square' if inside and shape=='auto' else shape)
                self.assertEqual(result['chanfro'],10 if shape=='cut' else 0)
                self.assertEqual(len(result['abas']),TABS)
                self.assertEqual(len(result['destinos_seletor']),TABS)
                for a,b in combinations(result['abas'],2):
                    self.assertFalse(overlap(a,b))
                for button,target in zip(result['abas'],result['destinos_seletor']):
                    self.assertTrue(contains(rail,button))
                    self.assertTrue(contains(button,target))
                    if shape=='underline':
                        self.assertEqual(target[3],3)
                        self.assertEqual(button[1]+button[3],target[1]+target[3])
                    else:
                        self.assertEqual(target,button)

    def test_exemplo_tidal(self):
        result = compose(1344,840,'top','right',40,26,18)
        self.assertEqual(result['painel'],[32,114,1280,694])
        self.assertEqual(result['trilho'],[310,32,724,64])
        self.assertEqual(result['grupos'],[[54,208,731,536]])
        self.assertEqual(result['previa'],[803,208,487,536])

    def test_exemplo_interno(self):
        result = compose(1344,840,'top','right',40,26,18,'inside','underline')
        self.assertEqual(result['painel'],[32,32,1280,776])
        self.assertEqual(result['trilho'],[32,32,1280,64])
        self.assertEqual(result['cabecalho'],[32,96,1280,76])
        self.assertEqual(result['previa'],[803,190,487,554])
        self.assertEqual(result['abas'][0],[317,39,114,50])
        self.assertEqual(result['destinos_seletor'][0],[323,86,102,3])

    def test_faixas(self):
        args = dict(width=1344,height=840,dock='top',figure='center',ratio=34,radius=22,gap=16)
        for key,value in [('width',650),('height',400),('ratio',65),('figure','middle'),
                          ('gap',-3),('radius',33),('tab_shape','unknown'),('placement','wrong')]:
            with self.subTest(key=key),self.assertRaises(ValueError):
                compose(**{**args,key:value})


if __name__ == '__main__':
    unittest.main(verbosity=2)
