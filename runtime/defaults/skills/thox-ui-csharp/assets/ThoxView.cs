using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;
using T=Thox.Theme;

namespace Thox
{
    public sealed partial class ThoxView : UserControl
    {
        readonly Canvas root=new Canvas{Width=1344,Height=840};
        readonly Canvas layout=new Canvas(),page=new Canvas(),overlay=new Canvas();
        readonly Artwork scene=new Artwork();
        readonly DemoEffects effects=new DemoEffects();
        readonly DispatcherTimer saveTimer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(450)};
        readonly Slots slots;
        readonly bool persist;
        int section=1,group=0;
        bool menuOpen=true;
        readonly TranslateTransform pageOffset=new TranslateTransform();
        readonly TranslateTransform menuOffset=new TranslateTransform();
        Profile S{get{return slots.Current;}}
        bool Moving{get{return IsLoaded&&S.Motion&&SystemParameters.ClientAreaAnimation;}}
        public Profile Snapshot(){return S.Copy();}

        public ThoxView():this(true){}
        public ThoxView(bool storage)
        {
            persist=storage;
            slots=storage?Slots.Load():new Slots();
            using(Stream input=typeof(ThoxView).Assembly.GetManifestResourceStream("Thox.xaml"))
                Resources=(ResourceDictionary)System.Windows.Markup.XamlReader.Load(input);
            Resources["Ice"]=T.B(T.Light);Resources["Blue"]=T.B(T.Accent);
            Resources["Ink"]=T.B(T.Ink);Resources["Edge"]=T.B(T.Edge);
            Background=T.B("#040509");Foreground=T.B(T.Ink);
            root.Background=new ImageBrush(Artwork.Wallpaper());
            Content=new Viewbox{Child=root,Stretch=Stretch.Uniform};
            Put(root,layout,0,0,1344,840);Put(root,overlay,0,0,1344,840);
            overlay.Visibility=Visibility.Collapsed;
            saveTimer.Tick+=delegate{Flush();};
            PreviewKeyDown+=Keys;
            page.RenderTransform=pageOffset;
            layout.RenderTransform=menuOffset;
            Canvas.SetLeft(layout,T.MoveX);Canvas.SetTop(layout,T.MoveY);
            Loaded+=delegate{
                SystemParameters.StaticPropertyChanged+=MotionPreference;
                Focusable=true;Focus();
                MoveMenu(true);
            };
            Unloaded+=delegate{
                SystemParameters.StaticPropertyChanged-=MotionPreference;
                FinishMotion();
            };
            RenderPage(false);
        }
        void MotionPreference(object sender,System.ComponentModel.PropertyChangedEventArgs e)
        {
            if(e.PropertyName!="ClientAreaAnimation"&&!String.IsNullOrEmpty(e.PropertyName))return;
            if(Dispatcher.CheckAccess()){if(!Moving)FinishMotion();}
            else Dispatcher.BeginInvoke(new Action(delegate{if(!Moving)FinishMotion();}));
        }
        public void Flush()
        {
            if(!saveTimer.IsEnabled)return;
            saveTimer.Stop();
            if(persist&&!slots.Save())System.Diagnostics.Trace.TraceWarning("Falha ao gravar o perfil Thox.");
        }
        void Changed()
        {
            if(!Moving)FinishMotion();
            scene.Data=S;scene.InvalidateVisual();
            if(section==5)effects.Refresh(S);
            saveTimer.Stop();saveTimer.Start();
        }
        void Keys(object sender,KeyEventArgs e)
        {
            if(e.IsRepeat&&(e.Key==Key.Insert||e.Key==Key.Escape)){e.Handled=true;return;}
            if(e.Key==Key.Escape){if(!menuOpen)ToggleMenu();else CloseOverlay();e.Handled=true;}
            else if(e.Key==Key.Insert){ToggleMenu();e.Handled=true;}
            else if(e.Key==Key.K&&Keyboard.Modifiers==ModifierKeys.Control){Find();e.Handled=true;}
        }
        void ToggleMenu()
        {
            CloseOverlay();
            menuOpen=!menuOpen;
            MoveMenu(false);
            if(!menuOpen){
                overlay.Visibility=Visibility.Visible;
                Chip(overlay,"show","INS   Mostrar menu",570,396,204,48,ToggleMenu);
            }
            Focus();
        }
        void MoveMenu(bool initial)
        {
            layout.Visibility=Visibility.Visible;
            layout.IsEnabled=menuOpen;
            layout.IsHitTestVisible=menuOpen;
            if(initial&&menuOpen&&Moving){layout.Opacity=.25;menuOffset.Y=10;}
            Tween(menuOffset,TranslateTransform.YProperty,menuOpen?0:10,menuOpen?220:140);
            Tween(layout,OpacityProperty,menuOpen?1:0,menuOpen?180:140,delegate{
                if(!menuOpen)layout.Visibility=Visibility.Collapsed;
            });
        }
        void Go(int index){CloseOverlay();bool changed=section!=index;section=index;RenderPage(changed);}
        void RenderPage(bool animate)
        {
            var m=T.Frame;
            if(scene.Parent is Canvas)((Canvas)scene.Parent).Children.Remove(scene);
            layout.Children.Clear();page.Children.Clear();
            var frame=Box(layout,m.X,m.Y,m.Width,m.Height,T.Mix(T.Pick("#0F182E","#081931","#07101A","#19152F","#0C111B"),T.Deep,80),T.Corner>=0?T.Corner:T.V?1:23,T.Edge);
            if(T.V&&T.Corner<0)frame.Clip=CutCorners(m.Width,m.Height,20);
            Header(T.Body);Navigation();
            Put(layout,page,0,0,1344,840);
            if(section==1)Visuals();else General();
            Preview();
            if(animate&&Moving){
                // Ao repetir a navegação, continue a partir da posição atual.
                if(!Running(pageOffset,TranslateTransform.YProperty)){
                    page.Opacity=.4;
                    pageOffset.Y=7;
                }
                Tween(page,OpacityProperty,1,160);
                Tween(pageOffset,TranslateTransform.YProperty,0,240);
            }
        }
        void Header(Rect m)
        {
            double x=m.X+26,y=m.Y,h=T.O?72:76;
            Box(layout,m.X+1,y+h,m.Width-2,1,T.B(T.Edge),0);
            Box(layout,m.X+42,y,m.Width*.5,1,T.Mix(T.Edge,T.Light,0),0);
            double logoW=T.Pick(44,42,38,35,32);
            var logo=new System.Windows.Shapes.Path{Data=Geometry.Parse(T.Logos[T.Id]),Fill=T.Mix(T.Light,T.Accent,75),Stretch=Stretch.Uniform};
            Put(layout,logo,x,y+(h-34)/2,logoW,34);
            string brand=T.O && String.Equals(Preset.Brand,"ONYX",StringComparison.Ordinal)?"onyx":Preset.Brand;
            var word=Text(layout,brand,x+logoW+8,y,T.O?79:125,h,T.O?27:23,T.Ink,false,T.N,true);
            if(T.T||T.V)word.FontStyle=FontStyles.Italic;
            word.RenderTransform=new ScaleTransform(T.Pick(1.19,1.32,1.30,1.22,1.04),1);
            if(T.V)word.FontWeight=FontWeights.Black;
            double title=x+T.Pick(206,186,206,194,142);
            if(!T.N)Text(layout,T.V?T.Tabs[section].ToUpperInvariant():T.Tabs[section],title,y,126,h,T.O?17:20,T.Ink,false,false,true);
            double right=m.Right-26;
            var profileButton=Chip(layout,"profiles",Slots.Names[slots.Active]+"  ⌄",right-132,y+(h-36)/2,132,36,()=>Go(3));
            var body=(Canvas)profileButton.Content;
            Canvas.SetLeft(body.Children[1],26);
            ((TextBlock)body.Children[1]).Width=104;
            Icon(body,7,10,11,14,T.Light);
            var search=Chip(layout,"find","Buscar  Ctrl K",right-285,y+(h-36)/2,143,36,Find);
            var input=(Canvas)search.Content;
            Canvas.SetLeft(input.Children[1],29);
            ((TextBlock)input.Children[1]).Width=110;
            Icon(input,13,11,11,14,T.Soft);
            double foot=m.Bottom-46;
            Box(layout,m.X+1,foot,m.Width-2,1,T.B(T.Edge),0);
            Text(layout,"Ctrl + K     Buscar",x,foot,155,46,12,T.Soft);
            var hide=Tap(layout,"hide","Ocultar menu",right-125,foot+4,125,37,ToggleMenu);
            hide.Content=new TextBlock{Text="INS    Ocultar menu",Foreground=T.B(T.Soft),VerticalAlignment=VerticalAlignment.Center,HorizontalAlignment=HorizontalAlignment.Center,FontSize=12};
        }
        void Preview()
        {
            Rect r=T.Stage;
            double h=T.O?48:56;
            var holder=Put(layout,new Canvas(),r.X,r.Y,r.Width,r.Height);
            holder.Clip=new RectangleGeometry(new Rect(0,0,r.Width,r.Height),T.V||T.T||T.O?0:T.Radius,T.V||T.T||T.O?0:T.Radius);
            Box(holder,0,0,r.Width,r.Height,T.Mix(T.Face,T.Deep),0);
            scene.Data=S;scene.Aim=section==0;scene.InvalidateVisual();
            scene.ClipToBounds=true;Put(holder,scene,0,h,r.Width,r.Height-h-(section==1?46:0));
            if(effects.Parent is Canvas)((Canvas)effects.Parent).Children.Remove(effects);
            if(section==5){
                effects.Refresh(S);
                Put(holder,effects,0,h,r.Width,r.Height-h);
            }
            if(section==1){
                double y=r.Height-46;
                Box(holder,0,y,r.Width,1,T.B(T.Edge),0);
                Box(holder,r.Width/2,y+11,1,24,T.B(T.Edge),0);
                for(int i=0;i<2;i++){
                    bool bones=i==0;
                    string label=bones?"ESP Skeleton":"ESP Tracers";
                    double x=i*r.Width/2+14;
                    Text(holder,label,x,y,r.Width/2-68,46,13);
                    Toggle(holder,bones?"skeleton":"tracers",label,x+r.Width/2-(T.T||T.V?48:64),y+13,
                        ()=>bones?S.Skeleton:S.Tracers,v=>{if(bones)S.Skeleton=v;else S.Tracers=v;});
                }
            }
            Icon(holder,section==0?0:14,19,(h-16)/2,16);
            string caption=section==0?"Prévia · FOV":section==5?"Simulação local":"Prévia";
            Text(holder,T.V?caption.ToUpperInvariant():caption,45,0,190,h,T.V?18:15,T.Ink,false,false,true);
            if(section!=0)IconButton(holder,"mirror","Espelhar modelo",15,r.Width-85,(h-34)/2,delegate{S.Flip=!S.Flip;Changed();});
            IconButton(holder,"expand","Ampliar prévia",16,r.Width-47,(h-34)/2,Zoom);
            var line=Box(holder,0,0,r.Width,r.Height,null,T.V||T.T||T.O?0:T.Radius,T.Edge);line.IsHitTestVisible=false;
        }
        void IconButton(Canvas p,string id,string title,int icon,double x,double y,Action action)
        {
            var c=new Canvas();Icon(c,icon,9,9,16,T.Soft);
            Tap(p,id,title,x,y,34,34,action).Content=c;
        }
    }
}


