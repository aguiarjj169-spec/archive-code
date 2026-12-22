using System;
using System.Windows;
using System.Windows.Controls;
using T=Thox.Theme;

namespace Thox
{
    public sealed partial class ThoxView
    {
        void Update(Action change){change();Changed();RenderPage(false);}
        void Segments(Canvas p,string id,string[] labels,int active,double x,double y,double w,Action<int> choose)
        {
            double step=w/labels.Length;
            Box(p,x,y,w,40,T.B(T.Deep),9,T.Edge);
            for(int i=0;i<labels.Length;i++){
                int k=i;
                var item=Chip(p,id+i,labels[i],x+i*step+4,y+4,step-8,32,()=>choose(k),i==active);
                if(i!=active)((Canvas)item.Content).Children[0].Visibility=Visibility.Hidden;
            }
        }
        void Teams(Canvas p,double x,double y,double w)
        {
            string[] labels={"Inimigos","Aliados","Todos"};
            if(T.A||T.N)Segments(p,"team",labels,S.Team,x,y,w,k=>Update(()=>S.Team=k));
            else Chip(p,"team",labels[S.Team]+"     ⌄",x,y,w,34,()=>Update(()=>S.Team=(S.Team+1)%3));
        }
        void PlayerRow(Canvas p,int i,double y,double h)
        {
            if(i>0)Box(p,19,y,p.Width-38,1,T.B("#1B90AACE"),0);
            string label=Profile.Labels[i];
            if(!T.T)Icon(p,new[]{8,5,9,10,11,12,0,7}[i],20,y+h/2-7,15,T.Soft);
            Text(p,label,T.T?56:46,y,p.Width-162,h,14);
            ColorButton(p,"color"+i,label,p.Width-(T.T?110:95),y+h/2-11,S.Colors[i],(draft,v)=>draft.Colors[i]=v);
            Toggle(p,"flag"+i,label,T.T?20:p.Width-55,y+h/2-10,()=>S.Visible[i],v=>S.Visible[i]=v);
        }
        void GridItem(Canvas p,int i,double x,double y,double w,double h)
        {
            Box(p,x,y,w,h,T.Mix(T.Face,T.Shade),T.V?1:11,T.Edge);
            string label=i<0?"Ativar ESP":Profile.Labels[i];
            Toggle(p,i<0?"esp":"flag"+i,label,x+(T.V?14:w-49),y+(T.V?17:36),
                ()=>i<0?S.Esp:S.Visible[i],v=>{if(i<0)S.Esp=v;else S.Visible[i]=v;});
            Text(p,label,x+(T.V?44:14),y,T.V?w-82:w-30,T.V?h:37,14,i<0?T.Light:T.Ink);
            if(i>=0)ColorButton(p,"color"+i,label,x+(T.V?w-34:10),y+(T.V?16:35),S.Colors[i],(draft,v)=>draft.Colors[i]=v);
        }
        void Format(Canvas p,double y,double h)
        {
            Text(p,T.A?"Formato":"Estilo da caixa",T.O?0:19,y,p.Width*.54,h);
            Segments(p,"format",new[]{"2D","Cantos"},S.Full?0:1,p.Width-(T.O?158:177),y+(h-40)/2,158,i=>Update(()=>S.Full=i==0));
        }
        void Weight(Canvas p,double y,bool stack=false)
        {
            Range(p,"weight","Espessura",y,S.Weight,1,4,.5," px",v=>S.Weight=v,stack);
        }
        void Check(Canvas p,string id,string title,double y,Func<bool> read,Action<bool> set)
        {
            Text(p,title,20,y,p.Width-91,48);
            Toggle(p,id,title,p.Width-(T.T||T.V?42:56),y+13,read,set);
        }
        void Visuals()
        {
            var r=T.Left;
            var c=Put(page,new Canvas(),r.X,r.Y,r.Width,r.Height);
            double w=c.Width;
            if(T.T){
                Segments(c,"sub",new[]{"Jogadores","Aparência","Equipamento"},group,0,0,w,k=>{group=k;RenderPage(true);});
                var t=Group(c,0,62,w,442,new[]{"ESP de jogadores","Aparência","Equipamento"}[group],new[]{5,6,12}[group]);
                if(group==0){
                    Toggle(t,"esp","Ativar ESP",w-44,18,()=>S.Esp,v=>S.Esp=v);
                    Text(t,"Exibir para",20,58,180,65);Teams(t,w-150,74,129);
                    for(int i=0;i<5;i++)PlayerRow(t,i,123+i*63,63);
                }else if(group==1){
                    Format(t,65,55);Weight(t,130);
                    Range(t,"alpha","Opacidade",190,S.Alpha,10,100,1,"%",v=>S.Alpha=(int)v);
                    Check(t,"head","Cabeça",250,()=>S.Visible[6],v=>S.Visible[6]=v);
                    Check(t,"numeric","Vida numérica",310,()=>S.Number,v=>S.Number=v);
                    Check(t,"upper","Nome em maiúsculas",370,()=>S.Upper,v=>S.Upper=v);
                }else{
                    PlayerRow(t,3,56,64);PlayerRow(t,5,120,64);PlayerRow(t,7,184,64);
                    Range(t,"armor","Proteção",270,S.Armor,0,100,1,"%",v=>S.Armor=(int)v);
                    Range(t,"ammo","Carga",340,S.Ammo,0,100,1,"%",v=>S.Ammo=(int)v);
                }
                return;
            }
            if(T.A){
                var a=Group(c,0,0,w,r.Height,"ESP de jogadores",5);
                Toggle(a,"esp","Ativar ESP",w-55,18,()=>S.Esp,v=>S.Esp=v);
                Teams(a,20,72,w-40);
                for(int i=0;i<7;i++)PlayerRow(a,i,120+i*54,54);
                Details();return;
            }
            if(T.N){
                Text(c,T.Tabs[section],2,0,200,40,26,T.Ink,false,false,true);Teams(c,w-268,0,266);
                var n=Group(c,0,60,w,302,"ESP de jogadores",5);
                Toggle(n,"esp","Ativar ESP",w-58,18,()=>S.Esp,v=>S.Esp=v);
                for(int i=0;i<5;i++)PlayerRow(n,i,55+i*49,49);
                var look=Group(c,0,376,w,163,"Aparência",6);
                Format(look,55,52);Weight(look,108);return;
            }
            if(T.V){
                var v=Group(c,0,0,w,276,"ESP de jogadores",5);
                Teams(v,w-148,12,127);
                for(int n=0;n<6;n++)GridItem(v,n-1,19+233*(n%2),75+n/2*64,220,55);
                var look=Group(c,0,292,w,225,"Aparência",6);
                Format(look,58,82);Weight(look,155);return;
            }
            Heading(c,"ESP",5);Toggle(c,"esp","Ativar ESP",w-36,17,()=>S.Esp,v=>S.Esp=v);
            Text(c,"Exibir para",0,40,158,34);Teams(c,w-130,40,130);
            for(int n=0;n<6;n++)GridItem(c,n==5?7:n,217*(n%2),90+n/2*79,207,70);
            var foot=Group(c,0,341,w,148,"Aparência",6);
            Format(foot,48,54);Weight(foot,102);
        }
        void Details()
        {
            var r=T.Right;
            var top=Group(page,r.X,r.Y,r.Width,253,"Estilo da caixa",6);
            Format(top,57,52);Weight(top,112,true);
            Range(top,"alpha","Opacidade",183,S.Alpha,10,100,1,"%",v=>S.Alpha=(int)v,true);
            var bottom=Group(page,r.X,450,r.Width,240,"Equipamento",12);
            PlayerRow(bottom,7,56,55);
            Range(bottom,"ammo","Carga",115,S.Ammo,0,100,1,"%",v=>S.Ammo=(int)v);
            Range(bottom,"armor","Proteção",173,S.Armor,0,100,1,"%",v=>S.Armor=(int)v);
        }
        void General()
        {
            var r=T.Left;
            var p=Group(page,r.X,r.Y,r.Width,r.Height,T.Tabs[section],T.NavIcon[section]);
            if(T.A&&section!=0)Details();
            if(section==0){
                Check(p,"aimbot","Aimbot",63,()=>S.Aimbot,v=>S.Aimbot=v);
                Range(p,"fov","Aimbot FOV",115,S.Fov,1,180,1,"°",v=>S.Fov=(int)v,T.A);
                if(T.A){
                    Text(p,"Presets do círculo",20,198,p.Width-40,40,14,T.Soft);
                    int[] angles={30,60,90,120,150,180};
                    for(int i=0;i<angles.Length;i++){
                        int fov=angles[i];
                        Chip(p,"angle"+fov,fov+"°",20+i%3*97,245+i/3*52,89,42,()=>Update(()=>S.Fov=fov));
                    }
                    Box(p,20,372,p.Width-40,1,T.B(T.Edge),0);
                    Text(p,"Círculo de demonstração",20,393,p.Width-40,34,14,T.Ink);
                    Text(p,"De 1° a 180° na prévia local.",20,432,p.Width-40,30,13,T.Soft);
                    var a=T.Right;
                    p=Group(page,a.X,a.Y,a.Width,a.Height,"Mira",0);
                }
                double y=T.A?80:168,step=T.A?66:50;
                Check(p,"aim","Exibir mira",y,()=>S.Aim,v=>S.Aim=v);
                Segments(p,"shape",new[]{"Cruz","Ponto","Círculo"},S.Mode,18,y+step,p.Width-36,i=>Update(()=>S.Mode=i));
                Range(p,"size","Tamanho",y+2*step,S.Size,1,14,1," px",v=>S.Size=(int)v);
                Range(p,"gap","Abertura",y+3*step,S.Gap,0,10,1," px",v=>S.Gap=(int)v);
                Check(p,"dot","Ponto central",y+4*step,()=>S.Dot,v=>S.Dot=v);
                Text(p,"Cor da mira",20,y+5*step,152,45);
                ColorButton(p,"ink","Cor da mira",p.Width-(T.T?110:44),y+5*step+11,S.Ink,(draft,v)=>draft.Ink=v);
            }else if(section==2){
                if(T.A||T.N)Teams(p,20,77,p.Width-40);
                else {Text(p,"Exibir para",20,72,150,44);Teams(p,p.Width-155,77,135);}
                Range(p,"hp","Vida",140,S.Hp,1,100,1,"",v=>S.Hp=(int)v);
                Range(p,"meters","Distância",207,S.Meters,1,99,1," m",v=>S.Meters=(int)v);
                Check(p,"flip","Espelhar personagem",275,()=>S.Flip,v=>S.Flip=v);
                PlayerRow(p,5,343,53);
                if(!T.A)Range(p,"armor","Proteção",408,S.Armor,0,100,1,"%",v=>S.Armor=(int)v);
            }else if(section==3){
                for(int i=0;i<3;i++){
                    int k=i;
                    Chip(p,"profile"+i,Slots.Names[i],20,85+61*i,p.Width-40,44,()=>Update(()=>slots.Active=k),i==slots.Active);
                }
                Chip(p,"restore","Restaurar perfil atual…",20,314,p.Width-40,42,Confirm);
            }else if(section==4){
                Check(p,"motion","Animações",78,()=>S.Motion,v=>S.Motion=v);
                Check(p,"numeric","Vida numérica",145,()=>S.Number,v=>S.Number=v);
                Check(p,"upper","Nome em maiúsculas",215,()=>S.Upper,v=>S.Upper=v);
                Check(p,"flip","Espelhar personagem",285,()=>S.Flip,v=>S.Flip=v);
                Text(p,"Ctrl + K   Buscar       Ins   Menu",18,385,p.Width-36,36,13,T.Soft,true,true);
            }else{
                Text(p,"Efeitos da simulação local",20,69,p.Width-40,36,13,T.Soft);
                Check(p,"sweep","Varredura",117,()=>S.Sweep,v=>S.Sweep=v);
                Range(p,"sweepStrength","Opacidade",168,S.SweepStrength,0,100,1,"%",v=>S.SweepStrength=(int)v,true);
                Box(p,20,252,p.Width-40,1,T.B(T.Edge),0);
                Check(p,"pulse","Pulsação",270,()=>S.Pulse,v=>S.Pulse=v);
                Range(p,"pulseStrength","Opacidade",322,S.PulseStrength,0,100,1,"%",v=>S.PulseStrength=(int)v,true);
                Check(p,"motion","Animações",411,()=>S.Motion,v=>S.Motion=v);
            }
        }
    }
}
