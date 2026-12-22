using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using T=Thox.Theme;

namespace Thox
{
    public sealed partial class ThoxView
    {
        static U Put<U>(Canvas parent,U child,double x,double y,double width,double height) where U:FrameworkElement
        {
            child.Width=width;child.Height=height;Canvas.SetLeft(child,x);Canvas.SetTop(child,y);
            parent.Children.Add(child);return child;
        }
        static Border Box(Canvas p,double x,double y,double w,double h,Brush bg,double radius,string edge=null)
        {
            var border=new Border{Background=bg,CornerRadius=new CornerRadius(radius)};
            if(edge!=null){border.BorderThickness=new Thickness(1);border.BorderBrush=T.B(edge);}
            return Put(p,border,x,y,w,h);
        }
        static TextBlock Text(Canvas p,string name,double x,double y,double w,double h,double size=14,
            string color=null,bool center=false,bool mono=false,bool bold=false)
        {
            var t=new TextBlock{Text=name,Foreground=T.B(color??T.Ink),FontSize=size,IsHitTestVisible=false,
                FontFamily=new FontFamily(mono?"Consolas, Segoe UI":"Segoe UI"),
                FontWeight=bold?FontWeights.Bold:FontWeights.SemiBold,
                TextAlignment=center?TextAlignment.Center:TextAlignment.Left,TextTrimming=TextTrimming.CharacterEllipsis};
            Put(p,t,x,y+(h-size*1.42)/2,w,size*1.5);return t;
        }
        static void Icon(Canvas p,int index,double x,double y,double size,string color=null)
        {
            var path=new System.Windows.Shapes.Path{Data=Geometry.Parse(T.Icons[index]),
                Stroke=T.B(color??T.Light),StrokeThickness=1.45,Stretch=Stretch.Uniform,
                StrokeLineJoin=PenLineJoin.Round,StrokeStartLineCap=PenLineCap.Round,StrokeEndLineCap=PenLineCap.Round};
            Put(p,path,x,y,size,size);
        }
        Button Tap(Canvas p,string id,string name,double x,double y,double w,double h,Action click)
        {
            var b=new Button{Style=(Style)Resources["Tile"],ToolTip=name};
            AutomationProperties.SetAutomationId(b,id);AutomationProperties.SetName(b,name);
            // O controle continua com o mesmo alvo de clique. Só o conteúdo afunda.
            var press=new TranslateTransform();
            b.PreviewMouseLeftButtonDown+=delegate{Press(b,press,true);};
            b.PreviewMouseLeftButtonUp+=delegate{Press(b,press,false);};
            b.LostMouseCapture+=delegate{Press(b,press,false);};
            b.PreviewKeyDown+=(o,e)=>{if(e.Key==System.Windows.Input.Key.Space&&!e.IsRepeat)Press(b,press,true);};
            b.PreviewKeyUp+=(o,e)=>{if(e.Key==System.Windows.Input.Key.Space)Press(b,press,false);};
            b.LostKeyboardFocus+=delegate{Press(b,press,false);};
            b.Click+=delegate{click();};Put(p,b,x,y,w,h);return b;
        }
        void Press(Button b,TranslateTransform press,bool down)
        {
            var content=b.Content as FrameworkElement;
            if(content==null||(!down&&press.Y==0&&!press.HasAnimatedProperties))return;
            content.RenderTransform=press;
            Tween(press,TranslateTransform.YProperty,down?1.5:0,down?75:125);
        }
        Canvas Group(Canvas p,double x,double y,double w,double h,string name,int icon)
        {
            var g=Put(p,new Canvas(),x,y,w,h);
            if(!T.O)Box(g,0,0,w,h,T.Mix(T.Face,T.Shade),T.Radius,T.Edge);
            Heading(g,name,icon);
            return g;
        }
        void Heading(Canvas g,string name,int icon)
        {
            if(T.V)Box(g,0,18,3,19,T.B(T.Light),0);
            Icon(g,icon,T.O?1:20,19,17);
            Text(g,T.V?name.ToUpperInvariant():name,T.O?28:47,0,g.Width-58,55,T.V?17:16,T.Ink,false,false,true);
            if(!T.O)Box(g,1,55,g.Width-2,1,T.B(T.Edge),0);
        }
        Button Chip(Canvas p,string id,string text,double x,double y,double width,double height,Action action,bool on=false)
        {
            var body=new Canvas();
            Box(body,0,0,width,height,on?T.ActiveFill:T.B(T.Deep),T.V?2:8,on?T.Accent:T.Edge);
            Text(body,text,5,0,width-10,height,13,on?T.ActiveInk:T.Ink,true,T.V);
            var b=Tap(p,id,text,x,y,width,height,action);b.Content=body;return b;
        }
        void Toggle(Canvas g,string id,string title,double x,double y,Func<bool> read,Action<bool> set)
        {
            bool square=T.T||T.V;
            double width=square?21:36,height=21;
            var body=new Canvas();
            Box(body,0,0,width,height,T.B("#354057"),T.V?2:11,T.Edge);
            var bg=Box(body,0,0,width,height,T.ActiveFill,T.V?2:11,T.Light);
            var dot=Box(body,3,3,15,15,T.B(T.Ink),8);
            var shift=new TranslateTransform();dot.RenderTransform=shift;
            var mark=Text(body,"✓",0,-1,width,height,14,T.ActiveInk,true,false,true);
            Action<bool> draw=animate=>{
                bool on=read();
                dot.Background=T.B(on?T.ActiveInk:T.Ink);
                dot.Visibility=square?Visibility.Hidden:Visibility.Visible;
                mark.Visibility=square?Visibility.Visible:Visibility.Hidden;
                double ms=animate?160:0;
                Tween(bg,OpacityProperty,on?1:0,ms);
                if(square)Tween(mark,OpacityProperty,on?1:0,ms);
                else Tween(shift,TranslateTransform.XProperty,on?15:0,ms);
            };
            draw(false);
            var button=Tap(g,id,title,x,y,width,height,delegate{set(!read());draw(true);Changed();});
            button.Content=body;
        }
        void ColorButton(Canvas g,string id,string title,double x,double y,string color,Action<Profile,string> set)
        {
            double w=T.T?90:23;
            var content=new Canvas();
            if(T.T){
                Box(content,0,-3,w,30,T.B(T.Deep),8,T.Edge);
                Text(content,color.ToUpperInvariant(),7,0,64,23,11,T.Soft,false,true);
            }
            Box(content,w-20,3,17,17,T.B(color),T.O||T.V?3:10,T.Edge);
            Tap(g,id,"Cor · "+title,x,y,w,23,()=>Palette(title,color,set)).Content=content;
        }
        void Range(Canvas parent,string id,string label,double y,double value,double min,double max,
            double step,string unit,Action<double> set,bool stacked=false)
        {
            double w=parent.Width,indent=T.O?0:19;
            var output=Text(parent,"",w-indent-62,y,62,stacked?32:48,13,T.Light,true,true);
            Text(parent,label,indent,y,w*.42,stacked?32:48,14,T.Ink);
            var slider=new Slider{Style=(Style)Resources["Range"],Minimum=min,Maximum=max,
                Value=value,TickFrequency=step,SmallChange=step,LargeChange=step*2};
            AutomationProperties.SetAutomationId(slider,id);AutomationProperties.SetName(slider,label);
            double x=stacked?indent:w*.43;
            Put(parent,slider,x,y+(stacked?30:10),w-x-indent-(stacked?0:70),28);
            Action update=()=>output.Text=slider.Value.ToString("0.#")+unit;
            update();slider.ValueChanged+=delegate{update();set(slider.Value);Changed();};
        }
        // Mantenha a posição visível até o primeiro quadro do próximo relógio.
        readonly Dictionary<Tuple<DependencyObject,DependencyProperty>,Action> jobs=
            new Dictionary<Tuple<DependencyObject,DependencyProperty>,Action>();
        bool Running(DependencyObject node,DependencyProperty property)
        {
            return jobs.ContainsKey(Tuple.Create(node,property));
        }
        void Tween(DependencyObject node,DependencyProperty property,double goal,double ms,Action done=null)
        {
            var anim=(IAnimatable)node;
            var key=Tuple.Create(node,property);
            double start=(double)node.GetValue(property);
            jobs.Remove(key);
            anim.BeginAnimation(property,null);
            if(!Moving||ms<=0||Math.Abs(goal-start)<.001){
                node.SetValue(property,goal);
                if(done!=null)done();
                return;
            }
            node.SetValue(property,start);
            Action finish=null;
            finish=delegate{
                Action current;
                if(!jobs.TryGetValue(key,out current)||current!=finish)return;
                jobs.Remove(key);
                node.SetValue(property,goal);
                anim.BeginAnimation(property,null);
                if(done!=null)done();
            };
            jobs[key]=finish;
            var track=new DoubleAnimation(start,goal,TimeSpan.FromMilliseconds(ms)){
                EasingFunction=new CubicEase{EasingMode=EasingMode.EaseOut},
                FillBehavior=FillBehavior.HoldEnd
            };
            track.Completed+=delegate{finish();};
            anim.BeginAnimation(property,track,HandoffBehavior.SnapshotAndReplace);
        }
        void FinishMotion()
        {
            foreach(Action finish in new List<Action>(jobs.Values))finish();
        }
    }
}
