"""Verifica os modelos locais do pacote, a validação e a geração."""
from pathlib import Path
import sys
import unittest
from tempfile import TemporaryDirectory
sys.dont_write_bytecode=True
import thox
from revisar import review


class Testes(unittest.TestCase):
    def test_linguagem(self):
        self.assertEqual(thox.validate({"style":"aether"})["lang"],"cpp")
        for q,lang in [("menu verde-limão","cpp"),("Menu em C++","cpp"),("C# com prévia HTML","csharp"),
                       ("C Sharp","csharp"),("Rust com egui","rust"),("WPF","csharp"),
                       ("só HTML","web"),("sem HTML","cpp"),("C# com ImGui","csharp")]:
            with self.subTest(pedido=q):
                self.assertEqual(review(q,dict(style="aether",lang="web"))[0]["lang"],lang)
        self.assertIn("lang", review("C++ ou Rust",dict(style="aether",lang="rust"))[2])
        with TemporaryDirectory() as folder:
            dest=Path(folder)/"menu"
            thox.generate({"style":"aether"},dest)
            self.assertTrue((dest/"cpp/CMakeLists.txt").exists() and (dest/"Preview.html").exists())
            html=thox.read(dest/"Preview.html")
            for term in ("ESP Skeleton","ESP Tracers","ESP 2D","Aimbot FOV","color-editor"):
                self.assertIn(term,html)
            for term in ("Salvo localmente","Cor do brilho","Sombra no chão","Base holográfica","Realce"):
                self.assertNotIn(term,html)

    def test_regras(self):
        pedido={"style":"vector","lang":"cpp"}
        for k,v in [("style","other"),("lang","none"),("distance",20),("hp",True),("meters",100),
                    ("motion","false"),("weight",2.25),("accent","#FFE"),("xyz",True),("brand",'"NOME"')]:
            with self.subTest(campo=k),self.assertRaises(ValueError):
                thox.validate({**pedido,k:v})
        with self.assertRaises(ValueError):
            thox.parse('{"hp":3,"hp":4}')
        self.assertEqual(thox.parse('```json\n{"brand":"ABC"}\n```'),{"brand":"ABC"})

    def test_tema(self):
        import paleta
        spec=dict(style="aether",lang="web",theme="vermelho carmesim")
        self.assertEqual(thox.validate(spec)["accent"],"#DC143C")
        self.assertEqual(thox.validate(dict(spec,accent="#BB66FF"))["accent"],"#BB66FF")
        self.assertNotIn("theme",thox.validate(dict(style="vector",lang="cpp")))
        for bad in ["foo",42,"#01234",False]:
            with self.assertRaises(ValueError):thox.validate(dict(spec,theme=bad))
        self.assertEqual(paleta.pintar("#48e6a4","#DC143C","web"),"#48e6a4")
        self.assertEqual(paleta.pintar("#2058e700","#DC143C","web")[-2:],"00")
        self.assertEqual(paleta.pintar("#1E25CCFA","#DC143C","wpf")[:3],"#1E")
        self.assertEqual(review("interface vermelho carmesim com animações",{"style":"aether","lang":"web"})[0]["theme"],"#DC143C")
        with TemporaryDirectory() as folder:
            out=Path(folder)/"tema"
            thox.generate(spec,out)
            self.assertNotIn("#2058e7",thox.read(out/"web/background.js"))
            self.assertIn("#DC143C",thox.read(out/"web/app.js"))

    def test_geometria(self):
        mini={"style":"aether","lang":"cpp"}
        for key,value in (("dock","horizontal"),("radius",33),("radius",True),("radius",-1)):
            with self.assertRaises(ValueError):
                thox.validate({**mini,key:value})
        result,_,doubts=review("Aether em C++ com abas embaixo e raio de 22 px.", mini)
        self.assertEqual(result,{**mini,"radius":22,"dock":"bottom"})
        self.assertFalse(doubts)
        for pos in thox.DOCKS:
            for lang in thox.PRESETS:
                self.assertIn("22",thox.preset(thox.validate({**mini,"lang":lang,"dock":pos,"radius":22})))

    def test_abas(self):
        base=dict(style="noctis",lang="cpp")
        default=thox.validate(dict(style="noctis"))
        self.assertEqual((default["lang"],default["placement"],default["tabShape"]),("cpp","outside","auto"))
        for key,val in (("placement",1),("placement","left"),("tabShape","circle"),("tabShape",None)):
            with self.assertRaises(ValueError):
                thox.validate({**base,key:val})
        for text,values in (
            ("UI roxa com abas sem serem fora da UI e sem serem arredondadas",
             dict(placement="inside",tabShape="square",theme="#8B4DFF")),
            ("Abas internas sublinhadas no topo e raio de 22 px",
             dict(placement="inside",tabShape="underline",dock="top",radius=22)),
            ("Abas externas chanfradas embaixo",
             dict(placement="outside",tabShape="cut",dock="bottom")),
            ("Abas no painel, à esquerda",dict(placement="inside",dock="left")),
            ("Abas retas",dict(tabShape="square"))
        ):
            with self.subTest(text=text):
                answer,_,doubts=review(text,dict(base,lang="web"))
                self.assertFalse(doubts)
                self.assertEqual(answer,{**base,**values})
        self.assertIn("placement",review("Abas externas ou internas",base)[2])

    def test_exportar_abas(self):
        expected = {"cpp": ("int placement = 1;", "int tab_shape = 2;"),
                    "csharp": ("int Placement = 1;", "int TabShape = 2;"),
                    "rust": ("PLACEMENT: usize = 1;", "TAB_SHAPE: usize = 2;")}
        sample=thox.parse(thox.read(thox.HOME/"examples"/"rob-run.json"))
        self.assertNotIn("lang",sample)
        with TemporaryDirectory() as root:
            for lang,items in expected.items():
                if not (thox.HOME.parent/("thox-ui-"+lang)).is_dir():
                    continue
                dest=Path(root)/lang
                thox.generate(sample if lang=="cpp" else dict(sample,lang=lang),dest)
                preset=thox.read(dest/lang/thox.PRESETS[lang])
                for field in items:
                    self.assertIn(field,preset)
                html=thox.read(dest/"web/index.html")
                self.assertIn('<title>Rob Run · Visuals</title>',html)
                self.assertIn('data-placement="inside"',html)
                self.assertIn('data-tab-shape="underline"',html)
                self.assertIn("document.title='Rob Run · '+name;",thox.read(dest/"web/app.js"))

    def test_cores_do_pedido(self):
        base={"style":"aether","lang":"cpp"}
        entrada=dict(base,theme="#234567",accent="#AA0044")
        for texto,extra in [
            ("Uma interface de cheat vermelho carmesim com animações.",dict(theme="#DC143C",motion=True)),
            ("Quero apenas o destaque em vermelho carmesim.",dict(accent="#DC143C")),
            ("Tema #123a45 e destaque #ff0022.",dict(theme="#123A45",accent="#FF0022")),
            ("#112233 como cor de destaque, tema crimson.",dict(theme="#DC143C",accent="#112233")),
            ("Somente o menu padrão.",{})]:
            with self.subTest(pedido=texto):
                revisado,_,avisos=review(texto,entrada)
                self.assertEqual(revisado,{**base,**extra})
                self.assertFalse(avisos)
        for texto in ("Cor do ESP carmesim", "Caixa em #ffeeaa", "#eeccff só no ESP"):
            with self.subTest(pedido=texto):
                revisado,_,avisos=review(texto,entrada)
                self.assertEqual(revisado,base)
                self.assertIn("cor local em Visuals",avisos)
        revisado,_,avisos=review("Interface carmesim e caixa em #335577",entrada)
        self.assertEqual(revisado,dict(base,theme="#DC143C"))
        self.assertIn("cor local em Visuals",avisos)
        self.assertIn("theme",review("Tema #ffeeaa ou tema #12eeff",entrada)[2])

    def test_titulos_e_limao(self):
        base=dict(style="aether",lang="cpp")
        esperado=dict(base,theme="#C6FF00",typography="condensed")
        for nome in ("verde-limão","verde limão","lime"):
            with self.subTest(nome=nome):
                self.assertEqual(thox.validate(dict(base,theme=nome))["accent"],"#C6FF00")
                obj,_,avisos=review("Menu "+nome+" com títulos condensados",base)
                self.assertEqual(obj,esperado)
                self.assertFalse(avisos)
                local,_,avisos=review("Cor do ESP "+nome,esperado)
                self.assertEqual(local,base)
                self.assertIn("cor local em Visuals",avisos)
        errado=dict(base,style="lunx",brand="LUNX")
        self.assertEqual(review("Estilo Lunx",errado)[0],esperado)
        self.assertEqual(review("Tidal estilo Lunx em Rust, tema carmesim",errado)[0],
                         dict(esperado,style="tidal",lang="rust",theme="#DC143C"))
        self.assertEqual(review("Menu com Barlow Condensed",base)[0],dict(base,typography="condensed"))
        self.assertEqual(review("Marca LUNX",dict(base,brand="LUNX"))[0],dict(base,brand="LUNX"))
        self.assertEqual(review("Destaque verde-limão sem títulos condensados",esperado)[0],
                         dict(base,accent="#C6FF00"))
        with self.assertRaises(ValueError):
            thox.validate(dict(base,typography="compact"))

    def test_exemplos_de_prompt(self):
        ref=thox.HOME/"references"
        prompt,exemplos=thox.read(ref/"prompt.txt").strip().split("\n\nExemplos\n")
        mensagens=thox.parse(thox.read(ref/"mensagens.json"))
        self.assertEqual(len(mensagens),19)
        self.assertEqual(mensagens[0],dict(role="system",content=prompt))
        pares=exemplos.split("\n\n")
        self.assertEqual(len(pares),9)
        for i,par in enumerate(pares):
            pedido,resposta=par.splitlines()
            self.assertEqual(mensagens[2*i+1],dict(role="user",content=pedido))
            self.assertEqual(mensagens[2*i+2],dict(role="assistant",content=resposta))
            obj=thox.parse(resposta)
            revisado,_,avisos=review(pedido,obj)
            self.assertFalse(avisos,pedido)
            self.assertEqual(thox.validate(obj),thox.validate(revisado),pedido)
        exemplo=thox.parse(thox.read(thox.HOME/"examples"/"carmesim.json"))
        self.assertEqual(exemplo,dict(style="aether",lang="cpp",theme="carmesim",motion=True))

    def test_revisao(self):
        inicial={"style":"aether","lang":"cpp","distance":4,"orbit":True}
        obj,changes,warnings=review("Noctis em Rust com 4 metros e sem distância",inicial)
        self.assertEqual(obj,{"style":"noctis","lang":"rust","distance":False,"meters":4})
        self.assertTrue(changes)
        self.assertFalse(warnings)
        self.assertEqual(inicial["style"],"aether")
        self.assertTrue(review("Vector ou Tidal em Rust",{"style":"vector","lang":"rust"})[2])

    def test_todos(self):
        langs=["web"]+[k for k in thox.PRESETS if (thox.HOME.parent/("thox-ui-"+k)).is_dir()]
        with TemporaryDirectory() as folder:
            for style in thox.STYLES:
                for lang in langs:
                    with self.subTest(style=style,lang=lang):
                        dest=Path(folder)/(style+"-"+lang)
                        spec=dict(style=style,lang=lang,brand="LUA",accent="#3567FF",weight=3.5,box=False,hp=41,motion=False)
                        thox.generate(spec,dest)
                        actual=thox.parse(thox.read(dest/"menu.json"))
                        self.assertEqual(actual,thox.validate(spec))
                        png=thox.ASSETS/"art"/"operador.png"
                        self.assertEqual((dest/"web/assets/operator.png").read_bytes(),png.read_bytes())
                        preview=thox.read(dest/"Preview.html")
                        self.assertTrue(preview==thox.build_html(dest/"web"))
                        self.assertTrue("data:image/png;base64," in preview)
                        self.assertTrue('LUA' in preview)
                        if lang!="web":
                            self.assertEqual((dest/lang/"operator.png").read_bytes(),png.read_bytes())
                            self.assertEqual(thox.read(dest/lang/thox.PRESETS[lang]),thox.preset(actual))
                        with self.assertRaises(ValueError):
                            thox.generate(spec,dest)


if __name__=="__main__":
    unittest.main(verbosity=2)
