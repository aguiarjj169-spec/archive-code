using System;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using T=Thox.Theme;

namespace Thox
{
    sealed class Hsv
    {
        public double Hue,Saturation,Value;
        public bool Read(string text)
        {
            text=text.Trim();
            if(!Regex.IsMatch(text,@"\A#?[0-9a-fA-F]{6}\z"))return false;
            var c=(Color)ColorConverter.ConvertFromString("#"+text.TrimStart('#'));
            double r=c.R,g=c.G,b=c.B,max=Math.Max(r,Math.Max(g,b));
            double range=max-Math.Min(r,Math.Min(g,b));
            // Ao voltar do cinza, mantenha a última matiz escolhida.
            if(range>0){
                Hue=60*(r==max?(g-b)/range:g==max?2+(b-r)/range:4+(r-g)/range);
                if(Hue<0)Hue+=360;
            }
            Saturation=max==0?0:range/max;Value=max/255;
            return true;
        }
        static byte Channel(double n){return (byte)Math.Round(255*Math.Min(1,Math.Max(0,n)));}
        public static Color Rgb(double hue,double s,double v)
        {
            double h=(hue%360)/60;
            int sector=(int)h;
            double f=h-sector,a=v*(1-s),b=v*(1-s*f),c=v*(1-s*(1-f));
            double r=sector==0||sector==5?v:sector==1?b:sector==4?c:a;
            double g=sector==1||sector==2?v:sector==0?c:sector==3?b:a;
            double blue=sector==3||sector==4?v:sector==2?c:sector==5?b:a;
            return Color.FromRgb(Channel(r),Channel(g),Channel(blue));
        }
        public string Hex()
        {
            var c=Rgb(Hue,Saturation,Value);
            return String.Format("#{0:X2}{1:X2}{2:X2}",c.R,c.G,c.B);
        }
    }

    sealed class ColorPad : Canvas
    {
        readonly Action<double,double> select;
        public ColorPad(string id,string label,Action<double,double> callback)
        {
            select=callback;Focusable=true;Cursor=Cursors.Cross;Background=Brushes.Transparent;
            AutomationProperties.SetAutomationId(this,id);AutomationProperties.SetName(this,label);
            MouseLeftButtonDown+=(o,e)=>{Focus();CaptureMouse();MoveTo(e.GetPosition(this));e.Handled=true;};
            MouseMove+=(o,e)=>{if(IsMouseCaptured&&e.LeftButton==MouseButtonState.Pressed)MoveTo(e.GetPosition(this));};
            MouseLeftButtonUp+=(o,e)=>{if(IsMouseCaptured){MoveTo(e.GetPosition(this));ReleaseMouseCapture();e.Handled=true;}};
        }
        static double Unit(double n){return Math.Min(1,Math.Max(0,n));}
        public void MoveTo(Point point){select(Unit(point.X/Width),Unit(point.Y/Height));}
    }

    public sealed partial class ThoxView
    {
        static void AdjustPad(ColorPad pad,Func<Point> position,bool hue)
        {
            pad.KeyDown+=(o,e)=>{
                int dx=e.Key==Key.Left?-1:e.Key==Key.Right?1:0;
                int dy=e.Key==Key.Up?-1:e.Key==Key.Down?1:0;
                if(dx==0&&dy==0)return;
                double step=(Keyboard.Modifiers&ModifierKeys.Shift)!=0?10:1;
                Point current=position();
                double x=current.X+(hue?(dx-dy)/360d:dx/100d)*step;
                double y=current.Y+dy*step/100d;
                pad.MoveTo(new Point(x*pad.Width,y*pad.Height));e.Handled=true;
            };
        }
        static Canvas CursorRing(Canvas pad)
        {
            var ring=Put(pad,new Canvas{IsHitTestVisible=false},0,0,16,16);
            var dark=Box(ring,0,0,16,16,null,8,"#100F16");
            var light=Box(ring,1,1,14,14,null,7,"#FFFFFF");
            light.BorderThickness=new Thickness(2);
            Box(ring,3,3,10,10,null,5,"#77000000");
            pad.GotKeyboardFocus+=delegate{dark.BorderThickness=new Thickness(3);dark.BorderBrush=T.B(T.Light);};
            pad.LostKeyboardFocus+=delegate{dark.BorderThickness=new Thickness(1);dark.BorderBrush=T.B("#100F16");};
            return ring;
        }
        void Palette(string title,string original,Action<Profile,string> set)
        {
            // A gravação automática sempre lê o perfil aplicado, mesmo com o seletor aberto.
            var draft=S.Copy();
            var hsv=new Hsv();hsv.Read(original);
            var p=Dialog("Cor · "+title,346,464,true);
            Action<bool> draw=null;
            var sv=Put(p,new ColorPad("sv","Saturação e valor",(x,y)=>{
                hsv.Saturation=x;hsv.Value=1-y;draw(true);
            }),21,61,304,198);
            var tint=Box(sv,0,0,sv.Width,sv.Height,Brushes.White,7);
            var black=new LinearGradientBrush(Color.FromArgb(0,0,0,0),Colors.Black,90);
            Box(sv,0,0,sv.Width,sv.Height,black,7);
            var cursor=CursorRing(sv);
            var hue=Put(p,new ColorPad("hue","Matiz",(x,y)=>{hsv.Hue=360*x;draw(true);}),21,277,304,18);
            var rainbow=new LinearGradientBrush{StartPoint=new Point(0,0),EndPoint=new Point(1,0)};
            for(int i=0;i<=6;i++)rainbow.GradientStops.Add(new GradientStop(Hsv.Rgb(i*60,1,1),i/6d));
            Box(hue,0,0,hue.Width,hue.Height,rainbow,9);
            var pointer=CursorRing(hue);
            AdjustPad(sv,()=>new Point(hsv.Saturation,1-hsv.Value),false);
            AdjustPad(hue,()=>new Point(hsv.Hue/360,.5),true);
            Text(p,"Anterior",21,307,74,28,12,T.Soft);
            Text(p,"Nova",101,307,74,28,12,T.Soft);
            Text(p,"HEX",185,307,140,28,12,T.Soft);
            Box(p,21,335,70,36,T.B(original),7,T.Edge);
            var sample=Box(p,101,335,70,36,T.B(original),7,T.Edge);
            AutomationProperties.SetAutomationId(sample,"colorSample");
            var hex=Put(p,new TextBox{Background=T.B(T.Deep),Foreground=T.B(T.Ink),BorderBrush=T.B(T.Edge),
                CharacterCasing=CharacterCasing.Upper,FontFamily=new FontFamily("Consolas"),FontSize=16,
                Padding=new Thickness(12,0,8,0),VerticalContentAlignment=VerticalAlignment.Center,
                CaretBrush=T.B(T.Light)},185,335,140,36);
            AutomationProperties.SetAutomationId(hex,"hex");AutomationProperties.SetName(hex,"Cor hexadecimal");
            var readout=Text(p,"",21,373,304,31,12,T.Soft,false,true);
            string chosen=original;bool syncing=false;
            Chip(p,"cancelColor","Cancelar",21,407,145,37,CloseOverlay);
            Action commit=delegate{
                if(!hsv.Read(hex.Text))return;
                chosen=hsv.Hex();CloseOverlay();Update(()=>set(S,chosen));
            };
            var apply=Chip(p,"applyColor","Aplicar",180,407,145,37,commit,true);
            draw=updateText=>{
                chosen=hsv.Hex();
                tint.Background=new LinearGradientBrush(Colors.White,Hsv.Rgb(hsv.Hue,1,1),0);
                Canvas.SetLeft(cursor,hsv.Saturation*sv.Width-8);Canvas.SetTop(cursor,(1-hsv.Value)*sv.Height-8);
                Canvas.SetLeft(pointer,hsv.Hue/360*hue.Width-8);Canvas.SetTop(pointer,hue.Height/2-8);
                if(updateText){syncing=true;hex.Text=chosen;syncing=false;}
                apply.IsEnabled=true;apply.Opacity=1;hex.BorderBrush=T.B(T.Edge);
                sample.Background=T.B(chosen);readout.Foreground=T.B(T.Soft);
                readout.Text=String.Format("H {0:0}°     S {1:0}%     V {2:0}%",hsv.Hue,hsv.Saturation*100,hsv.Value*100);
                set(draft,chosen);scene.Data=draft;scene.InvalidateVisual();
            };
            hex.TextChanged+=delegate{
                if(syncing)return;
                if(hsv.Read(hex.Text)){draw(false);return;}
                apply.IsEnabled=false;apply.Opacity=.42;
                readout.Foreground=hex.BorderBrush=T.B("#FF917F");readout.Text="Digite seis dígitos HEX (#RRGGBB).";
            };
            hex.KeyDown+=(o,e)=>{if(e.Key==Key.Enter){commit();e.Handled=true;}};
            draw(true);hex.Focus();hex.SelectAll();
        }
    }
}
