using System;
using System.Globalization;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;
using T = Thox.Theme;

namespace Thox
{
    // Camada leve sobre a prévia. A silhueta continua em cache durante o ciclo.
    sealed class DemoEffects : FrameworkElement
    {
        static readonly DependencyProperty PhaseProperty=DependencyProperty.Register("Phase",typeof(double),
            typeof(DemoEffects),new FrameworkPropertyMetadata(.5,FrameworkPropertyMetadataOptions.AffectsRender));
        Profile data;
        bool running;
        public DemoEffects()
        {
            ClipToBounds=true;IsHitTestVisible=false;
            Loaded+=delegate{SystemParameters.StaticPropertyChanged+=Preference;SyncClock();};
            Unloaded+=delegate{SystemParameters.StaticPropertyChanged-=Preference;Stop();};
            IsVisibleChanged+=delegate{SyncClock();};
        }
        void Preference(object sender,System.ComponentModel.PropertyChangedEventArgs e)
        {
            if(Dispatcher.CheckAccess())SyncClock();else Dispatcher.BeginInvoke(new Action(SyncClock));
        }
        public void Refresh(Profile value){data=value;SyncClock();InvalidateVisual();}
        void Stop()
        {
            if(running)BeginAnimation(PhaseProperty,null);
            running=false;
        }
        void SyncClock()
        {
            if(data==null||!IsLoaded||!IsVisible||!data.Motion||!SystemParameters.ClientAreaAnimation||
                !((data.Sweep&&data.SweepStrength>0)||(data.Pulse&&data.PulseStrength>0))){Stop();return;}
            if(running)return;
            var sweep=new DoubleAnimation(0,1,TimeSpan.FromSeconds(3.2)){RepeatBehavior=RepeatBehavior.Forever};
            BeginAnimation(PhaseProperty,sweep);running=true;
        }
        protected override void OnRender(DrawingContext d)
        {
            double w=ActualWidth,h=ActualHeight,t=(double)GetValue(PhaseProperty);
            if(data==null||w<1||h<1)return;
            if(data.Pulse){
                double wave=.5-.5*Math.Cos(t*Math.PI*2);
                double r=Math.Min(w,h)*(.26+.16*wave);
                d.PushOpacity(data.PulseStrength/100d*(1-wave*.55));
                d.DrawEllipse(null,new Pen(T.B(T.Light),2),new Point(w/2,h/2),r,r);
                d.DrawEllipse(null,new Pen(T.B(T.Accent),1),new Point(w/2,h/2),r+6,r+6);
                d.Pop();
            }
            if(data.Sweep){
                double y=t*h;
                d.PushOpacity(data.SweepStrength/100d);
                d.DrawLine(new Pen(T.B(T.Light),1.5),new Point(w*.06,y),new Point(w*.94,y));
                d.Pop();
            }
        }
    }

    sealed class Artwork : FrameworkElement
    {
        readonly BitmapImage model=new BitmapImage();
        public Profile Data;
        public bool Aim;
        public Artwork()
        {
            using(var stream=typeof(Artwork).Assembly.GetManifestResourceStream("operator.png")){
                if(stream==null)throw new InvalidOperationException("operator.png ausente.");
                model.BeginInit();model.CacheOption=BitmapCacheOption.OnLoad;model.StreamSource=stream;
                model.EndInit();model.Freeze();
            }
            RenderOptions.SetBitmapScalingMode(this,BitmapScalingMode.HighQuality);
        }
        static void Line(DrawingContext d,Pen pen,double x,double y,double a,double b)
        {d.DrawLine(pen,new Point(x,y),new Point(a,b));}
        static void Text(DrawingContext d,string value,string color,double x,double y,int size=12,bool mono=true)
        {
            var font=mono?new Typeface("Consolas"):new Typeface("Segoe UI Semibold");
            // A assinatura de seis argumentos também atende ao Framework 4.0.
#pragma warning disable 0618
            var label=new FormattedText(value,CultureInfo.CurrentCulture,FlowDirection.LeftToRight,font,size,T.B(color));
#pragma warning restore 0618
            d.DrawText(label,new Point(x-label.Width/2,y));
        }
        static void Wave(DrawingContext d,Pen p,double w,double y,double phase,double height)
        {
            var line=new StreamGeometry();
            using(var g=line.Open()){
                for(int i=0;i<=110;i++){
                    var pos=new Point(i*w/110,y+height*Math.Sin(phase+i*.055)+height*.22*Math.Cos(i*.143));
                    if(i==0)g.BeginFigure(pos,false,false);else g.LineTo(pos,true,true);
                }
            }
            line.Freeze();d.DrawGeometry(null,p,line);
        }
        public static DrawingImage Wallpaper()
        {
            var picture=new DrawingGroup();
            using(var d=picture.Open()){
                d.PushClip(new RectangleGeometry(new Rect(0,0,1344,840)));
                d.DrawRectangle(T.B(T.N?"#050511":"#030509"),null,new Rect(0,0,1344,840));
                var rng=new Random(23);
                for(int i=0;i<280;i++)d.DrawEllipse(T.B("#4C7FADFF"),null,new Point(rng.Next(1344),rng.Next(840)),.8,.8);
                var pen=new Pen(T.B(T.V?"#1E25CCFA":"#243371D1"),.8);
                if(T.V||T.O){
                    int step=T.V?25:110;
                    for(int x=-850;x<1344;x+=step) Line(d,pen,x,840,x+840,0);
                }else{
                    for(int j=0;j<2;j++){
                        if(j==1)d.PushTransform(new RotateTransform(180,672,420));
                        for(int i=0;i<43;i++) Wave(d,pen,1060,534+i*5,-1.14+i*.011,176);
                        if(j==1)d.Pop();
                    }
                }
                d.Pop();
            }
            picture.Freeze();return new DrawingImage(picture);
        }
        void Cross(DrawingContext d,double x,double y)
        {
            if(Data.Aimbot){
                double r=12+(Math.Min(x,y)-62)*(Data.Fov-1)/179d;
                var mid=new Point(x,y);
                d.DrawEllipse(null,new Pen(T.B(T.Accent),2),mid,r,r);
                for(int j=0;j<12;j++){
                    d.PushTransform(new RotateTransform(j*30,x,y));
                    Line(d,new Pen(T.B(T.Light),j%3==0?2:1),x+r+3,y,x+r+(j%3==0?11:7),y);
                    d.Pop();
                }
                Text(d,"AIMBOT FOV  "+Data.Fov+"°",T.Light,x,22,14);
            }
            if(!Data.Aim)return;
            double gap=Data.Gap*4,length=Data.Size*4;
            var pen=new Pen(T.B(Data.Ink),Data.Weight*4);
            if(Data.Mode==0){
                for(int j=0;j<4;j++){
                    d.PushTransform(new RotateTransform(j*90,x,y));
                    Line(d,pen,x+gap,y,x+gap+length,y);
                    d.Pop();
                }
            }
            if(Data.Mode==1)d.DrawEllipse(T.B(Data.Ink),null,new Point(x,y),length/2,length/2);
            if(Data.Mode==2)d.DrawEllipse(null,pen,new Point(x,y),length+gap,length+gap);
            if(Data.Dot)d.DrawEllipse(T.B(Data.Ink),null,new Point(x,y),pen.Thickness/2,pen.Thickness/2);
        }
        // Pontos ilustrativos definidos em frações da altura da arte local.
        static void Skeleton(DrawingContext d,double x,double top,double height)
        {
            const double hand=.142,handY=.51,elbow=.132,lean=0;
            var ink=T.B(T.Ink);
            var joint=T.B(T.Accent);
            var pen=new Pen(ink,1.7);
            var edge=new Pen(T.B("#C0000000"),4);
            Func<double,double,Point> pt=(a,b)=>new Point(x+height*a,top+height*b);
            Point neck=pt(lean,.185),hips=pt(0,.455);
            var head=pt(lean,.106);
            d.DrawLine(edge,neck,hips);d.DrawLine(pen,neck,hips);
            d.DrawLine(pen,neck,pt(lean,.147));
            d.DrawEllipse(null,edge,head,height*.04,height*.04);
            d.DrawEllipse(null,pen,head,height*.04,height*.04);
            foreach(int side in new[]{-1,1}){
                Point[] joints={pt(side*hand,handY),pt(side*elbow,.32),pt(side*.087+lean,.2),neck,
                    hips,pt(side*.061,.47),pt(side*.09,.65),pt(side*.113,.91)};
                for(int j=1;j<joints.Length;j++){
                    if(j==4)continue;
                    d.DrawLine(edge,joints[j-1],joints[j]);d.DrawLine(pen,joints[j-1],joints[j]);
                }
                foreach(var node in joints)d.DrawEllipse(joint,new Pen(ink,1),node,2.6,2.6);
            }
        }
        protected override void OnRender(DrawingContext d)
        {
            double w=ActualWidth,h=ActualHeight,x=w/2;
            if(w<1||h<1||Data==null)return;
            d.DrawRectangle(T.Mix(T.Face,T.Deep,90),null,new Rect(0,0,w,h));
            if(Aim){Cross(d,x,h/2);Text(d,"AMPLIAÇÃO  4×",T.Soft,x,h-34);return;}
            var s=Data;
            double top=T.Pick(36,47,51,50,35),bottom=h-T.Pick(70,75,70,83,76),height=bottom-top,half=height*(T.A?.24:.252);
            if(s.Flip)d.PushTransform(new ScaleTransform(-1,1,x,0));
            d.DrawImage(model,new Rect(x-height*.317,top+height*.025,height*.634,height*.95));
            if(s.Flip)d.Pop();
            if(!s.Esp)return;
            d.PushOpacity(s.Alpha/100d);
            var a=s.Visible;var c=s.Colors;
            if(s.Tracers){
                var start=new Point(w*.085,h-15);
                var end=new Point(x,bottom-height*.064);
                d.DrawLine(new Pen(T.B("#B0000000"),4),start,end);
                d.DrawLine(new Pen(T.B(T.Light),1.8),start,end);
                d.DrawEllipse(T.B(T.Accent),new Pen(T.B(T.Ink),1),start,3,3);
                d.DrawEllipse(T.B(T.Accent),new Pen(T.B(T.Ink),1),end,3,3);
            }
            if(s.Skeleton){
                if(s.Flip)d.PushTransform(new ScaleTransform(-1,1,x,0));
                Skeleton(d,x,top,height);
                if(s.Flip)d.Pop();
            }
            if(a[0]){
                var boxPen=new Pen(T.B(c[0]),s.Weight);
                if(s.Full)d.DrawRectangle(null,boxPen,new Rect(x-half,top,half*2,height));
                else foreach(double i in new[]{-1d,1d})foreach(double j in new[]{-1d,1d}){
                    double px=x+i*half,py=j<0?top:bottom;
                    Line(d,boxPen,px,py,px-i*half*.3,py);
                    Line(d,boxPen,px,py,px,py-j*height*.08);
                }
            }
            string user=s.Team==1?"Player 02":s.Team==2?T.Nick+" · Inimigo":T.Nick;
            if(a[1])Text(d,s.Upper?user.ToUpperInvariant():user,c[1],x,top-29,14,false);
            if(a[2]){
                double bar=x-half-12,y=bottom-height*s.Hp/100d;
                Line(d,new Pen(T.B("#25364B"),3),bar,top,bar,bottom);
                Line(d,new Pen(T.B(c[2]),3),bar,y,bar,bottom);
                if(s.Number)Text(d,s.Hp.ToString(),c[2],bar-18,y-7);
            }
            if(a[3]){
                d.PushTransform(new TranslateTransform(x-56,bottom+12));
                d.DrawGeometry(T.B(c[3]),null,Geometry.Parse("M0 3H18L21 1H31V3H46L54 5V11L45 6H37L40 11H36L33 6H29L28 10H23L24 6H17V5H0Z"));
                d.Pop();Text(d,"M4A1-S",c[3],x+27,bottom+9);
            }
            if(a[4])Text(d,s.Meters+" m",c[4],x,bottom+31);
            if(a[5]){
                if(T.T)Text(d,"+"+s.Armor,c[5],x+half+26,top);
                else Line(d,new Pen(T.B(c[5]),3),x+half+10,bottom-height*s.Armor/100d,x+half+10,bottom);
            }
            if(a[6])d.DrawEllipse(null,new Pen(T.B(c[6]),1.5),new Point(x,top+height*.104),24,24);
            if(a[7])Line(d,new Pen(T.B(c[7]),3),x-half,bottom+5,x-half+2*half*s.Ammo/100d,bottom+5);
            d.Pop();
        }
    }
}
