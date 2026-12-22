using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using T=Thox.Theme;

namespace Thox
{
    public sealed partial class ThoxView
    {
        void CloseOverlay()
        {
            if(overlay.IsMouseCaptureWithin)Mouse.Capture(null);
            if(scene.Data!=S){scene.Data=S;scene.InvalidateVisual();}
            overlay.Children.Clear();overlay.Visibility=Visibility.Collapsed;
            layout.IsEnabled=true;Focus();
        }
        Canvas Dialog(string title,double w,double h,bool besidePreview=false)
        {
            CloseOverlay();
            if(!menuOpen){menuOpen=true;MoveMenu(false);}
            layout.IsEnabled=false;
            overlay.Visibility=Visibility.Visible;
            var shade=Box(overlay,0,0,1344,840,T.B("#B500030C"),0);
            shade.MouseLeftButtonDown+=delegate{CloseOverlay();};
            var p=Put(overlay,new Canvas(),(1344-w)/2,(840-h)/2,w,h);
            if(besidePreview){
                Canvas.SetLeft(p,T.Left.X+T.MoveX+(T.Left.Width-w)/2);
                Canvas.SetTop(p,T.Left.Y+T.MoveY+(T.Left.Height-h)/2);
                var r=T.Stage;r.Offset(T.MoveX,T.MoveY);
                shade.Clip=new CombinedGeometry(GeometryCombineMode.Exclude,
                    new RectangleGeometry(new Rect(0,0,1344,840)),new RectangleGeometry(r));
            }
            Box(p,0,0,w,h,T.Mix(T.Face,T.Deep),T.Radius,T.Edge);
            Text(p,title,21,0,w-92,61,17,T.Ink,false,false,true);
            Chip(p,"close","×",w-54,13,34,34,CloseOverlay).Focus();
            if(Moving){
                p.Opacity=.4;
                Tween(p,OpacityProperty,1,160);
            }
            return p;
        }
        void Confirm()
        {
            var p=Dialog("Restaurar perfil atual?",360,136);
            Chip(p,"cancel","Cancelar",21,74,147,39,CloseOverlay);
            Chip(p,"confirm","Restaurar",188,74,150,39,delegate{
                CloseOverlay();Update(()=>slots.Items[slots.Active]=new Profile());
            },true);
        }
        void Zoom()
        {
            var p=Dialog("Prévia",592,788);
            Put(p,new Artwork{Data=S,Aim=section==0,ClipToBounds=true},1,58,590,711);
            if(section==5)Put(p,new DemoEffects(),1,58,590,711).Refresh(S);
        }
        void Find()
        {
            var p=Dialog("Buscar ajustes",466,530);
            var input=Put(p,new TextBox{Background=T.B(T.Deep),Foreground=T.B(T.Ink),BorderBrush=T.B(T.Edge),
                FontSize=16,Padding=new Thickness(9,6,8,4),CaretBrush=T.B(T.Light)},20,65,426,40);
            var rows=Put(p,new Canvas(),20,119,426,384);
            string[] terms={"Combate · Aimbot, FOV e mira","Visuals · ESP Box, Skeleton, Tracers, nome, vida e arma",
                "Player · Vida, distância, colete e equipe","Perfis · Alternar e restaurar","Ajustes · Animações, vida numérica e nome",
                "Exploit · Varredura e pulsação","Aparência · Caixa 2D, cantos e espessura","Equipamento · Munição e colete"};
            if(!T.T)terms[1]="Visuals · ESP Box, Skeleton, Tracers, caixa 2D e cantos";
            int first=0;
            Action<int> open=i=>{if(i<0)return;group=i>=6?i-5:0;Go(i>=6?1:i);};
            Action filter=delegate{
                first=-1;int line=0;rows.Children.Clear();
                for(int i=0;i<(T.T?8:6);i++){
                    if(terms[i].IndexOf(input.Text.Trim(),StringComparison.CurrentCultureIgnoreCase)<0)continue;
                    if(first<0)first=i;
                    int k=i;Chip(rows,"result"+i,terms[i],0,line++*48,426,42,()=>open(k));
                }
                if(first<0)Text(rows,"Nenhum resultado",0,0,426,44,14,T.Soft,true);
            };
            input.TextChanged+=delegate{filter();};
            input.KeyDown+=(o,e)=>{if(e.Key==Key.Enter){e.Handled=true;open(first);}};
            filter();input.Focus();
        }
    }
}
