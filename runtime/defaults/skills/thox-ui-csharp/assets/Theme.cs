using System;
using System.Windows;
using System.Windows.Media;
using System.Collections.Generic;

namespace Thox
{
    // A área lógica mede 1344 × 840 DIPs em todos os temas.
    static class Theme
    {
        public static readonly int Id = Math.Max(0, Math.Min(4, Preset.Style));
        public static readonly bool A = Id == 0, T = Id == 1, V = Id == 2, N = Id == 3, O = Id == 4;
        public static readonly bool Inside = Preset.Placement==1;
        public static TVal Pick<TVal>(params TVal[] options) { return options[Id]; }
        public static readonly Rect Menu = Pick(new Rect(180,80,1070,681),new Rect(140,84,960,672),
            new Rect(238,79,980,683),new Rect(196,68,586,705),new Rect(309,100,846,640));
        public static readonly Rect Stage = Pick(new Rect(542,181,352,509),new Rect(140,160,432,550),
            new Rect(769,176,428,517),Inside?new Rect(808,166,424,539):new Rect(808,106,424,629),new Rect(779,172,376,524));
        public static readonly Rect Nav = Pick(new Rect(94,232.5,66,377),new Rect(1120,178,84,484),
            new Rect(126,166,96,509),new Rect(113,214.5,56,412),new Rect(190,245,105,350));
        public static readonly Rect Left = Pick(new Rect(203,181,323,509),new Rect(594,183,483,504),
            new Rect(259,176,492,517),new Rect(221,166,536,539),new Rect(332,187,425,489));
        public static readonly Rect Right = new Rect(910,181,317,509);
        static int ResolveDock(int dock){return Inside&&dock==0?(T?2:1):dock;}
        static int ResolveShape(int shape){return shape==0&&(Inside||Corner==0)?1:shape;}
        public static readonly int Dock = ResolveDock(Preset.Dock);
        public static readonly bool Horizontal = Dock>=3;
        public static readonly int Corner = Preset.Radius;
        public static readonly int Radius = Corner<0?Pick(15,16,2,16,11):Corner;
        public static readonly int TabShape = ResolveShape(Preset.TabShape);
        public static readonly double PanelWidth = N?Stage.Right-Menu.Left+(Inside?22:0):Menu.Width;
        public static readonly Rect Body = new Rect(Menu.X,Menu.Y,Inside?PanelWidth:Menu.Width,Menu.Height);
        // As abas internas e o conteúdo compartilham a mesma moldura.
        public static readonly double Band = Horizontal?64:Math.Max(72,Nav.Width+12);
        public static readonly Rect Frame = Inside?new Rect(Body.X-(Dock==1?Band:0),Body.Y-(Dock==3?Band:0),
            Body.Width+(Horizontal?0:Band),Body.Height+(Horizontal?Band:0)):Menu;
        public static readonly double MoveX = Inside?672-Frame.X-Frame.Width/2:
            Dock==0?0:672-PanelWidth/2-Menu.Left+(Horizontal?0:(Dock==1?1:-1)*(Nav.Width+20)/2);
        public static readonly double MoveY = Inside?420-Frame.Y-Frame.Height/2:Horizontal?(Dock==3?40:-40):0;
        public static Rect Rail() {
            if(Inside){
                if(Horizontal)return new Rect(Frame.X,Dock==3?Frame.Y:Body.Bottom,Frame.Width,Band);
                return new Rect(Dock==1?Frame.X:Body.Right,Frame.Y,Band,Frame.Height);
            }
            if(Dock==0)return Nav;
            if(Horizontal)return new Rect(672-361.5-MoveX,Dock==3?Menu.Top-80:Menu.Bottom+16,723,64);
            return new Rect(Dock==1?Menu.Left-20-Nav.Width:Menu.Left+PanelWidth+20,Nav.Y,Nav.Width,Nav.Height);
        }
        public static readonly string Ink="#F0F5FF";
        public static readonly string Soft=Pick("#9EAFCA","#96B6D6","#92AEC1","#B7B3D6","#A8B3C8");
        public static readonly string Edge=Pick("#293A5B","#21476B","#25404F","#393757","#25324C");
        public static readonly string Face=Pick("#151F35","#0C213B","#10202C","#1A1A30","#121C2D");
        public static readonly string Shade=Pick("#0F1421","#081629","#09131D","#121322","#0D1729");
        public static readonly string Deep=Pick("#0A101E","#040F20","#060F18","#090A14","#080B12");
        public static readonly string Light=Pick("#84B3FF","#55E7FF","#5DECFF","#BDB1FF","#9CC4FF");
        public static readonly string Accent=Preset.Accent;
        public const string Nick="Player 01";
        // A ordem visual independe dos IDs usados nos testes e nos atalhos.
        public static readonly string[] Tabs={"Combate","Visuals","Player","Perfis","Ajustes","Exploit"};
        public static readonly int[] NavOrder={2,0,1,5,3,4};
        public static readonly int[] NavIcon={0,1,18,3,4,19};
        public static readonly string[] Logos={
            "M0 34L22 0 44 34H34L22 14 10 34Z M14 34L22 21 30 34 22 30Z",
            "M0 29C9 30 10 5 27 2Q37 0 43 10C31 4 27 24 12 29Q6 31 0 29Z M4 33C25 34 28 11 38 12Q46 13 44 25C42 17 37 21 32 27Q18 40 4 33Z M30 35Q39 25 46 29Q39 29 30 35Z",
            "M0 0H10L16 11 12 18Z M14 0H24L19 9Z M29 0H39L19 32 14 22Z",
            "M14 0A16 16 0 1 0 30 24A14 14 0 0 1 14 0Z M24 0Q25 11 36 12Q25 13 24 24Q23 13 12 12Q23 11 24 0Z",
            "F0 M16 0L32 16 16 32 0 16Z M16 6L26 16 16 26 6 16Z M10 19L20 9 23 12 13 22Z"
        };
        public static string[] Icons = {
            "M12,4A8,8 0 1 0 12.01,4 M12,1V7 M12,17V23 M1,12H7 M17,12H23",
            "M1,12Q12,-4 23,12Q12,28 1,12Z M12,8.5A3.5,3.5 0 1 0 12.01,8.5",
            "M12 2A10 10 0 1 0 12.01 2 M12 2A4 10 0 1 0 12.01 2 M3 9H21 M3 15H21",
            "M3 20V4H10L13 7H21V20Z M3 10H21",
            "M9 4L10 2H14L15 4 17 5 20 5 22 9 20 11V13L22 15 20 19H17L15 20 14 22H10L9 20 7 19H4L2 15 4 13V11L2 9 4 5H7Z M12 8A4 4 0 1 0 12.01 8",
            "M3 8V3H8 M16 3H21V8 M21 16V21H16 M8 21H3V16 M7 18C7 12 17 12 17 18 M12 6A3 3 0 1 0 12.01 6",
            "M3 7H6 M12 7H21 M3 17H12 M18 17H21 M9 4A3 3 0 1 0 9.01 4 M15 14A3 3 0 1 0 15.01 14",
            "M2 8L12 3 22 8 12 13Z M2 12L12 17 22 12 M2 16L12 21 22 16",
            "M3 9V4H8 M16 4H21V9 M21 15V20H16 M8 20H3V15",
            "M2 10H7L10 4 14 20 17 13H22",
            "M2 10H22 M5 10L4 14 M10 10L12 15 M16 10V8H20",
            "M2 5V19 M22 5V19 M5 12H19 M8 9L5 12 8 15 M16 9L19 12 16 15",
            "M12 2L20 5V11Q20 18 12 22Q4 18 4 11V5Z",
            "M10 3A7 7 0 1 0 10.01 3 M15 15L21 21",
            "M12 2L21 7V17L12 22 3 17V7Z M3 7L12 12 21 7 M12 12V22",
            "M12 2V22 M8 5L2 17H8Z M16 5L22 17H16Z",
            "M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15",
            "M6 18A5 5 0 0 1 5 8A7 7 0 0 1 18 10A4 4 0 0 1 18 18 M9 16L12 19 17 13",
            "M12 2A4 4 0 1 0 12.01 2 M4 21V19C4 11 20 11 20 19V21Z",
            "M14 2L4 14H11L10 22L20 10H13Z"
        };
        static readonly Dictionary<string,SolidColorBrush> Colors=new Dictionary<string,SolidColorBrush>();
        static bool Bright(string hex)
        {
            var c=B(hex).Color;
            return .2126*c.ScR+.7152*c.ScG+.0722*c.ScB>.18;
        }
        public static readonly string ActiveInk=Bright(Accent)?"#050705":Ink;
        // Se os extremos pedem tintas opostas, use a cor principal em toda a faixa.
        public static readonly Brush ActiveFill=Bright(Accent)==Bright(Light)?Mix(Light,Accent,70):B(Accent);
        public static SolidColorBrush B(string hex)
        {
            SolidColorBrush b;
            if (!Colors.TryGetValue(hex,out b)) {
                // O seletor contínuo pode visitar milhares de cores em poucos segundos.
                if(Colors.Count>=256)Colors.Clear();
                b=(SolidColorBrush)new BrushConverter().ConvertFromInvariantString(hex);
                b.Freeze(); Colors.Add(hex,b);
            }
            return b;
        }
        public static Brush Mix(string from,string to,double angle=60)
        {
            var b=new LinearGradientBrush(B(from).Color,B(to).Color,angle);
            b.Freeze();return b;
        }
    }
}
