void UI::preview(Area q){
    float x=q.x,y=q.y,w=q.w,h=q.h,c=x+w*.5f,m=y+h*.5f+26;
    block(x,y,w,h,card);
    heading(x,y,"Prévia",w);
    if(s.page!=Combate){
        label(x+w-78,y+27,"<|>",muted,res.fine,true);
        if(hit("flip",x+w-98,y+8,40,36))p.mirror=!p.mirror;
    }
    label(x+w-30,y+26,s.zoom?"−":"+",white,res.brand,true);
    if(hit("zoom",x+w-50,y+8,40,36))s.zoom=!s.zoom;
    d->PushClipRect(at(x+1,y+53),at(x+w-1,y+h-2),true);
    auto tint=[&](int i){return s.picker.displayed(p,i);};
    if(s.page==Combate){
        const auto reticle=tint(7);
        const float shown=animate("fov-ring",p.aimbot?1.f:0.f,menuTime);
        if(shown>0.f){
            // Escala ilustrativa da prévia. Mantenha o retículo independente.
            const float radius=12.f+(.43f*std::min(w,h-52)-12.f)*p.fov/180.f;
            disk(c,m,radius,reticle,int(18*shown));
            d->AddCircle(at(c,m),radius*k,rgb(reticle,int(220*shown)),96,1.8f*k);
            if(p.aimbot)label(c,y+78,("Aimbot FOV   "+std::to_string(p.fov)+"°").c_str(),white,res.fine,true);
        }
        if(p.cross)for(float f:{1.f,-1.f}){
            line(c+f*p.gap,m,c+f*(p.size+p.gap),m,reticle,3);
            line(c,m+f*p.gap,c,m+f*(p.size+p.gap),reticle,3);
        }
        if(p.dot)disk(c,m,3,reticle);
        d->PopClipRect();return;
    }
    float top=y+97,bottom=y+h-69,H=bottom-top,W=std::min(w*.52f,H*.51f);
    const float half=(H-12)*res.ratio/2;
    if(res.texture){
        d->AddImage(res.texture,at(c-half,top+6),at(c+half,bottom-6),{p.mirror?1.f:0.f,0},{p.mirror?0.f:1.f,1});
    }
    if(s.page==Exploit){
        const float phase=moving()?s.effectPhase:0.f;
        if(p.pulse){
            const float wave=.5f+.5f*std::sin(phase);
            d->AddCircle(at(c,m),(.24f+.17f*wave)*w*k,rgb(a,int(175-90*wave)),80,2.f*k);
        }
        if(p.scan){
            const float cy=top+H*(.5f+.48f*std::sin(phase));
            for(int n=-8;n<=8;++n)line(c-W*.76f,cy+n,c+W*.76f,cy+n,a,1,5*(8-std::abs(n)));
            line(c-W*.76f,cy,c+W*.76f,cy,a,2,225);
        }
    }
    if(p.esp){
        // Coordenadas da ilustração em operator.png. O espelhamento acompanha a arte.
        auto joint=[&](float dx,float dy){
            return at(c+(p.mirror?-dx:dx)*half,top+6+(H-12)*dy);
        };
        if(p.tracers){
            const auto from=at(c+(p.mirror?1.f:-1.f)*w*.4f,y+h-13);
            const auto boot=joint(-.27f,.96f);
            d->AddLine(from,boot,rgb(a,210),1.7f*k);
            d->AddCircleFilled(from,3.5f*k,rgb(a));
        }
        if(p.skeleton){
            const ImVec2 points[]={
                joint(0,.09f),joint(0,.19f),joint(0,.49f),
                joint(-.28f,.20f),joint(-.36f,.36f),joint(-.40f,.52f),
                joint(.28f,.20f),joint(.36f,.36f),joint(.40f,.52f),
                joint(-.17f,.51f),joint(-.22f,.73f),joint(-.27f,.96f),
                joint(.17f,.51f),joint(.22f,.73f),joint(.27f,.96f)
            };
            const unsigned links[][2]={{0,1},{1,2},{1,3},{3,4},{4,5},{1,6},{6,7},{7,8},
                                      {2,9},{9,10},{10,11},{2,12},{12,13},{13,14}};
            for(const auto& link:links){
                const auto from=points[link[0]],to=points[link[1]];
                d->AddLine(from,to,rgb(0x050705,205),3.6f*k);
                d->AddLine(from,to,rgb(white,240),1.65f*k);
            }
            for(const auto& pt:points)d->AddCircleFilled(pt,2.4f*k,rgb(a));
        }
        if(p.box)for(float f:{1.f,-1.f})for(float j:{1.f,-1.f}){
            float u=c+f*W/2,v=j<0?top:bottom;
            float part=p.complete?.504f:.14f;
            line(u,v,u-f*W*part,v,tint(0),p.weight,p.opacity*255/100);
            line(u,v,u,v-j*H*(p.complete?part:.08f),tint(0),p.weight,p.opacity*255/100);
        }
        const char* aliases[]={"Player 01","Player 02","Player 03"};
        if(p.name)label(c,top-20,aliases[p.team],tint(1),res.title,true);
        if(p.health){
            float hp=H*p.hp/100,u=c-W/2-10;
            rect(u,top,3,H,0x28394e);rect(u,bottom-hp,3,hp,tint(2));
            label(u-16,bottom-hp,std::to_string(p.hp).c_str(),tint(2),res.fine,true);
        }
        if(p.weapon)label(c,bottom+19,"M4A1-S",tint(3),res.title,true);
        if(p.distance)label(c,bottom+42,(std::to_string(p.meters)+" m").c_str(),tint(4),res.fine,true);
        if(p.armor){
            if(t==Onyx)rect(c-W/2,bottom+6,W*.8f,2,tint(5));
            else rect(c+W/2+10,top+H*.3f,3,H*.7f,tint(5));
        }
        if(p.head)d->AddCircle(at(c,top+H*.09f),H*.072f*k,rgb(tint(6)),24,1.4f*k);
    }
    d->PopClipRect();
}
