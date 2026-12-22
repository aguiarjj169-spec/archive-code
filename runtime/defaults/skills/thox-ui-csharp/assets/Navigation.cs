using System;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using T=Thox.Theme;

namespace Thox
{
    public sealed partial class ThoxView
    {
        readonly TranslateTransform tabOffset=new TranslateTransform();
        readonly Button[] tabButtons=new Button[T.Tabs.Length];
        int lastTab=-1;

        static Geometry CutCorners(double width,double height,double cut)
        {
            var g=new StreamGeometry();
            using(var path=g.Open()){
                path.BeginFigure(new Point(0,cut),true,true);
                path.LineTo(new Point(cut,0),true,false);
                path.LineTo(new Point(width,0),true,false);
                path.LineTo(new Point(width,height-cut),true,false);
                path.LineTo(new Point(width-cut,height),true,false);
                path.LineTo(new Point(0,height),true,false);
            }
            return g;
        }
        static Rect TabBounds(Rect rail,int order)
        {
            int count=T.NavOrder.Length;
            double width=T.Horizontal?114:T.Pick(48,66,96,56,105);
            double height=T.Horizontal?50:T.Pick(48,68,79,56,50);
            double gap=T.Horizontal?5:T.Pick(13,10,7,15,10);
            double index=order-(count-1)*.5;
            return new Rect(rail.X+(rail.Width-width)/2+(T.Horizontal?index*(width+gap):0),
                rail.Y+(rail.Height-height)/2+(T.Horizontal?0:index*(height+gap)),width,height);
        }
        static Geometry TabMask(Rect r)
        {
            double w=r.Width,h=r.Height;
            if(T.TabShape==3)return CutCorners(w,h,Math.Min(12,Math.Min(w,h)*.2));
            if(T.TabShape==2){
                // Na vertical o filete ocupa a borda mais próxima do conteúdo.
                Rect line=T.Horizontal?new Rect(6,h-3,w-12,3)
                    :new Rect(T.Dock==2||(T.Dock==0&&T.T)?0:w-3,6,3,h-12);
                return new RectangleGeometry(line);
            }
            double radius=T.TabShape!=0?0:T.Horizontal?Math.Min(19,T.Radius):T.Pick(24,15,1,30,12);
            return new RectangleGeometry(new Rect(0,0,w,h),radius,radius);
        }
        static void TabLabel(Canvas layer,Rect r,int id,string ink)
        {
            if(T.Horizontal||T.O){
                Icon(layer,T.NavIcon[id],r.X+12,r.Y+(r.Height-20)/2,20,ink);
                Text(layer,T.Tabs[id],r.X+35,r.Y,r.Width-37,r.Height,13,ink,true,T.V);
            }else{
                bool label=T.V||T.T;
                Icon(layer,T.NavIcon[id],r.X+r.Width/2-10,r.Y+(label?14:r.Height/2-10),20,ink);
                if(label)Text(layer,T.V?T.Tabs[id].ToUpperInvariant():T.Tabs[id],r.X,r.Bottom-30,r.Width,20,11,ink,true,T.V);
            }
        }
        void DrawRail(Rect r)
        {
            if(T.Inside){
                if(T.Horizontal)Box(layout,r.X+1,T.Dock==3?r.Bottom-1:r.Top,r.Width-2,1,T.B(T.Edge),0);
                else Box(layout,T.Dock==1?r.Right-1:r.Left,r.Y+1,1,r.Height-2,T.B(T.Edge),0);
                return;
            }
            if(T.Horizontal||T.A||T.T||T.TabShape!=0){
                if(!T.Horizontal&&!T.A&&!T.T)r.Inflate(5,5);
                double radius=T.TabShape!=0?0:T.Horizontal?(T.Corner>=0?T.Radius:22):T.A?34:22;
                var rail=Box(layout,r.X,r.Y,r.Width,r.Height,T.Mix(T.Face,T.Deep),radius,T.Edge);
                if(T.TabShape==3)rail.Clip=CutCorners(r.Width,r.Height,10);
            }
        }
        void ChooseTab(int id,bool focus)
        {
            Go(id);
            if(focus)tabButtons[id].Focus();
        }
        void Navigation()
        {
            Rect rail=T.Rail();
            DrawRail(rail);
            var idle=Put(layout,new Canvas{IsHitTestVisible=false},0,0,1344,840);
            var indicator=Put(layout,new Canvas{IsHitTestVisible=false},0,0,1344,840);
            AutomationProperties.SetAutomationId(indicator,"tabIndicator");
            int count=T.NavOrder.Length;
            Rect target=TabBounds(rail,Array.IndexOf(T.NavOrder,section));
            var mask=TabMask(target);
            mask.Transform=tabOffset;indicator.Clip=mask;
            // Um único recorte desloca o fundo e a tinta de alto contraste em conjunto.
            var fill=Box(indicator,0,0,target.Width,target.Height,
                T.TabShape==2?T.B(T.Light):T.ActiveFill,0);
            fill.RenderTransform=tabOffset;
            if(lastTab!=section){
                int duration=lastTab<0?0:210;
                Tween(tabOffset,TranslateTransform.XProperty,target.X,duration);
                Tween(tabOffset,TranslateTransform.YProperty,target.Y,duration);
                lastTab=section;
            }
            for(int i=0;i<count;i++){
                int index=i,id=T.NavOrder[i];
                Rect r=TabBounds(rail,i);
                if(!T.Inside&&!T.Horizontal&&T.TabShape==0&&(T.N||T.O||T.V))
                    Box(idle,r.X,r.Y,r.Width,r.Height,T.Mix(T.Face,T.Deep),T.Pick(24,15,1,30,12),T.Edge);
                TabLabel(idle,r,id,T.TabShape==2&&section==id?T.Ink:T.Soft);
                if(T.TabShape!=2)TabLabel(indicator,r,id,T.ActiveInk);
                // O botão retangular fica parado, inclusive durante a inversão do seletor.
                var button=Tap(layout,"tab"+id,T.Tabs[id],r.X,r.Y,r.Width,r.Height,
                    ()=>ChooseTab(id,tabButtons[id].IsKeyboardFocused));
                if(T.TabShape!=0)button.Tag="StraightTab";
                tabButtons[id]=button;
                button.KeyDown+=(o,e)=>{
                    int step=e.Key==(T.Horizontal?Key.Right:Key.Down)?1:e.Key==(T.Horizontal?Key.Left:Key.Up)?-1:0;
                    if(step==0)return;
                    e.Handled=true;
                    ChooseTab(T.NavOrder[(index+step+count)%count],true);
                };
            }
        }
    }
}
