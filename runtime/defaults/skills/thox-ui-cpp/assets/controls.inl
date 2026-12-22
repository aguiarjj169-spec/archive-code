void UI::visuals(Area q){
    float x=q.x,y=q.y,w=q.w;
    const char* names[]={"ESP Box","Nome","Barra de vida","Arma","Distância",t==Onyx?"Munição":"Colete","Cabeça","ESP Skeleton","ESP Tracers"};
    bool* values[]={&p.box,&p.name,&p.health,&p.weapon,&p.distance,&p.armor,&p.head,&p.skeleton,&p.tracers};
    const char* teams[]={"Inimigos","Aliados","Todos"};
    auto team=[&](float X,float Y){
        button(X,Y,120,teams[p.team]);if(hit("team",X,Y-17,120,34))p.team=(p.team+1)%3;
    };
    auto selectTeam=[&](float X,float Y,float total){
        for(int i=0;i<3;i++){
            float dx=X+total/3*i;
            button(dx,Y,total/3-4,teams[i],p.team==i);
            if(hit(teams[i],dx,Y-17,total/3-4,34))p.team=i;
        }
    };
    auto look=[&](float X,float Y,float W,float H){
        block(X,Y,W,H,card);heading(X,Y,t==Aether?"Estilo da caixa":"Aparência",W);
        float step=(H-52)/(t==Aether||t==Tidal?3:2);
        float cy=Y+52+step/2;
        label(X+18,cy,t==Aether?"Formato":"Estilo da caixa");
        button(X+W-140,cy,120,p.complete?"2D":"Cantos");
        if(hit("style",X+W-140,cy-17,120,34))p.complete=!p.complete;
        int weight=int(p.weight*2);
        slider(X+18,cy+step,W-36,"Espessura",weight,2,8);
        p.weight=weight*.5f;
        if(t==Aether||t==Tidal)slider(X+18,cy+2*step,W-36,"Opacidade",p.opacity,0,100,"%d%%");
    };
    auto indicators=[&](float X,float Y,float W,float H){
        block(X,Y,W,H,card);heading(X,Y,"Indicadores",W);
        const float step=(H-52)/3;
        slider(X+18,Y+52+step*.5f,W-36,"Vida",p.hp,1,100,"%d%%");
        slider(X+18,Y+52+step*1.5f,W-36,"Distância",p.meters,1,99,"%d m");
        label(X+18,Y+52+step*2.5f,"Espelhar modelo");
        toggle(X+W-38,Y+52+step*2.5f,p.mirror,"mirror");
    };
    if(t==Tidal){
        const char* sub[]={"Jogadores","Aparência","Equipamento"};
        for(int i=0;i<3;i++){
            float xx=x+i*w/3;
            button(xx,y+20,w/3-5,sub[i],s.sub==i);
            if(hit(sub[i],xx,y+3,w/3-5,34))s.sub=i;
        }
        y+=59;
        if(s.sub==1){look(x,y,w,222);indicators(x,y+240,w,214);return;}
        if(s.sub==2){block(x,y,w,454,card);heading(x,y,"Equipamento",w);
            for(int i=2;i<7;i++){float cy=y+93+(i-2)*76.f;label(x+23,cy,names[i]);toggle(x+w-38,cy,*values[i],names[i]);color(x+w-90,cy,i);}return;}
    }
    if(t==Noctis){label(x,y+18,"Visuals",white,res.brand);selectTeam(x+w-272,y+20,272);y+=54;}
    bool tiles=t==Vector||t==Onyx;
    float h=t==Aether?513:t==Tidal?454:t==Noctis?305:t==Onyx?366:338;
    block(x,y,w,h,card);heading(x,y,t==Onyx?"ESP":"ESP de jogadores",w);
    if(t==Vector)team(x+w-136,y+26);
    else toggle(x+w-38,y+26,p.esp,"master");
    if(t==Tidal||t==Onyx){label(x+20,y+86,"Exibir para");team(x+w-140,y+86);}
    if(t==Aether)selectTeam(x+16,y+87,w-28);
    if(tiles){
        float bw=(w-48)*.5f;
        for(int i=0;i<8;i++){
            float X=x+16+i%2*(bw+16),Y=y+(t==Onyx?117:70)+i/2*(t==Onyx?62.f:66.f);
            block(X,Y,bw,55,t==Vector?0x102532:0x14223a,4);
            int j=i>=6?i+1:t==Vector?i-1:i;
            const char* text=j<0?"Ativar ESP":names[j];
            label(X+(t==Vector?44:13),Y+(t==Onyx?15:27),text);
            toggle(X+(t==Vector?22:bw-30),Y+(t==Onyx?37:27),j<0?p.esp:*values[j],text);
            if(j>=0&&j<7)color(X+(t==Vector?bw-22:22),Y+(t==Onyx?37:27),j);
        }
    }else{
        const int baseRows=t==Aether?7:5;
        float offset=t==Noctis?54:114,step=(h-offset-6)/(baseRows+2);
        for(int i=0;i<baseRows+2;i++){
            const int j=i<baseRows?i:i-baseRows+7;
            float cy=y+offset+(i+.5f)*step;
            if(i)line(x+18,cy-step/2,x+w-18,cy-step/2,muted,1,26);
            label(x+(t==Tidal?56:20),cy,names[j]);
            toggle(x+(t==Tidal?30:w-38),cy,*values[j],names[j]);
            if(j<7)color(x+w-(t==Tidal?36:86),cy,j);
            if(t==Tidal&&j<7){char hex[12];std::snprintf(hex,sizeof hex,"#%06X",s.picker.displayed(p,j));label(x+w-120,cy,hex,muted,res.fine);}
        }
    }
    if(t==Aether){
        float X=x+703;
        look(X,y,304,252);
        indicators(X,y+269,304,244);
    }else if(t!=Tidal)look(x,y+h+15,w,q.y+q.h-y-h-15);
}

void UI::controls(Area q){
    float x=q.x,y=q.y,w=q.w;
    auto option=[&](const char* text,float Y,bool& v){label(x+20,Y,text);toggle(x+w-40,Y,v,text);};
    block(x,y,w,246,card);block(x,y+262,w,251,card);
    heading(x,y,tabs[s.page],w);
    switch(s.page){
    case Combate:
        option("Aimbot",y+84,p.aimbot);
        slider(x+17,y+148,w-34,"Aimbot FOV",p.fov,1,180,"%d°");
        label(x+20,y+211,"Cor da mira");color(x+w-40,y+211,7);
        heading(x,y+262,"Retículo",w);
        option("Cruz",y+339,p.cross);option("Ponto central",y+387,p.dot);
        slider(x+17,y+435,w-34,"Tamanho",p.size,3,40);
        slider(x+17,y+483,w-34,"Abertura",p.gap,0,30);break;
    case Player:
        option("Nome",y+94,p.name);option("Barra de vida",y+152,p.health);option("Distância",y+204,p.distance);
        heading(x,y+262,"Equipamento",w);
        option("Arma",y+352,p.weapon);option(t==Onyx?"Munição":"Colete",y+414,p.armor);
        option("Cabeça",y+476,p.head);break;
    case Exploit:
        option("Varredura",y+94,p.scan);option("Pulso",y+152,p.pulse);
        slider(x+17,y+204,w-34,"Velocidade",p.speed,1,100,"%d%%");
        heading(x,y+262,"Simulação local",w);
        label(x+20,y+362,"Efeitos sobre a prévia",white,res.title);
        label(x+20,y+415,!p.scan&&!p.pulse?"Efeitos desligados":moving()?"Animação ativa":"Quadro estático",muted);
        button(x+20,y+464,w-40,"Restaurar efeitos");
        if(hit("reset-effects",x+20,y+447,w-40,34)){p.scan=p.pulse=false;p.speed=50;}
        break;
    case Perfis:
        for(int i=0;i<2;i++){
            float cy=y+104+i*75;
            const char* text=i?"Alternativo":"Principal";
            button(x+20,cy,w-40,text,s.second==bool(i));if(hit(text,x+20,cy-17,w-40,34))s.second=bool(i);
        }
        heading(x,y+262,"Gerenciar",w);
        button(x+20,y+370,w-40,"Copiar para outro perfil");
        if(hit("copy",x+20,y+353,w-40,34))s.profiles[!s.second]=s.current();
        button(x+20,y+451,w-40,"Restaurar perfil ativo");
        if(hit("reset",x+20,y+434,w-40,34))s.current()=Profile{};
        break;
    case Ajustes:
        option("Animações",y+103,s.motion);option("Espelhar modelo",y+183,p.mirror);
        heading(x,y+262,"Personagem",w);
        slider(x+17,y+368,w-34,"Vida",p.hp,1,100,"%d%%");
        slider(x+17,y+444,w-34,"Distância",p.meters,1,99,"%d m");break;
    default:break;
    }
    if(t==Aether){
        block(x+703,y,304,513,card);heading(x+703,y,"Prévia do perfil",304);
        label(x+725,y+96,s.second?"Alternativo":"Principal",white,res.title);
        label(x+725,y+155,"Cor da caixa");color(x+969,y+155,0);
        label(x+725,y+219,"ESP");toggle(x+969,y+219,p.esp,"esp");
        label(x+725,y+283,"ESP Box");toggle(x+969,y+283,p.box,"box");
        label(x+725,y+347,"ESP Skeleton");toggle(x+969,y+347,p.skeleton,"skeleton");
        label(x+725,y+411,"ESP Tracers");toggle(x+969,y+411,p.tracers,"tracers");
        slider(x+725,y+475,260,"Opacidade",p.opacity,0,100,"%d%%");
    }
}

