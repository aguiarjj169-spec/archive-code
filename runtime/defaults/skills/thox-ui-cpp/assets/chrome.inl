void UI::backdrop(){
    for(int i=0;i<146;i++)disk((i*1427)%1537-130.f,(i*313)%904-100.f,.9f,a,90);
    for(int side=0;side<2;side++)for(int j=0;j<24;j++){
        float u=side?1180.f:0.f,v=side?704.f:0.f,b=side?-1.f:1.f;
        float y=180.f+j*6+std::sin(s.clock*.7f)*18;
        if(t==Vector||t==Onyx)line(u-200*b,v+(y+200)*b,u+400*b,v+(y-400)*b,a,1,16);
        else d->AddBezierCubic(at(u-150*b,v+y*b),at(u+400*b,v+(y+520)*b),
            at(u+540*b,v+(y-520)*b),at(u+1160*b,v-120*b),rgb(a,42),1);
    }
}
void UI::chrome(){
    float x=t==Tidal?38:112, w=t==Noctis?586:t==Onyx?870:t==Vector?980:t==Tidal?970:1050;
    if(t==Onyx)x=225;
    const Navigation nav(t);
    const bool names=horizontal||t==Tidal||t==Vector||t==Onyx;
    const float radius=nav.shape!=AutoShape?0.f:horizontal?std::min(18.f,r):names?r:nav.width/2;
    const float edge=preset::radius>=0?r:t==Vector?2.f:22.f;
    if(nav.inside){
        // Um só fundo e contorno, com uma divisória interna de um ponto.
        const float left=nav.outerLeft(), span=nav.outerWidth();
        block(left,12,span,nav.outerHeight(),bg,edge);
        if(horizontal){
            const float fy=nav.side==3?88.f:692.f;
            line(left+1,fy,left+span-1,fy,muted,1,55);
        }else{
            const float fx=left+(nav.side==1?nav.rail:nav.content);
            line(fx,13,fx,691,muted,1,55);
        }
    }else if(horizontal){
        block(nav.tabX(0)-64,nav.tabY(0)-32,120*PageCount+8,64,card,
              nav.shape==AutoShape?(preset::radius>=0?r:22.f):0.f);
    }else if(t==Tidal||t==Aether){
        const float outer=nav.shape==AutoShape?(preset::radius>=0?r:nav.width*.45f):0.f;
        block(nav.tabX(0)-nav.rail/2,nav.tabY(0)-nav.step/2-7,nav.rail,nav.step*PageCount+14,card,outer);
    }
    int focused=-1;
    for(int i=0;i<PageCount;++i){
        const float tx=nav.tabX(float(i)),ty=nav.tabY(float(i));
        const float left=tx-nav.width*.5f,top=ty-nav.height*.5f;
        if(!nav.inside&&!horizontal&&(t==Noctis||t==Vector||t==Onyx))
            block(left,top,nav.width,nav.height,card,radius);
        if(hit(tabs[i],left,top,nav.width,nav.height)){s.page=Page(i);s.sub=0;}
        if(ImGui::IsItemFocused())focused=i;
        if(!names)ImGui::SetItemTooltip("%s",tabs[i]);
    }
    // A posição fracionária permite inverter o movimento em qualquer instante.
    const float cursor=s.selector.step(float(s.page),ImGui::GetIO().DeltaTime,tabTime,moving());
    const float sx=nav.tabX(cursor)-nav.width*.5f,sy=nav.tabY(cursor)-nav.height*.5f;
    const float ex=sx+nav.width,ey=sy+nav.height;
    const float cut=std::min(10.f,nav.height*.2f);
    if(nav.shape==Underline){
        rect(sx+6,ey-3,nav.width-12,3,a);
    }else if(nav.shape==Cut){
        const ImVec2 poly[]={at(sx,sy),at(ex-cut,sy),at(ex,sy+cut),at(ex,ey),at(sx+cut,ey),at(sx,ey-cut)};
        d->AddConvexPolyFilled(poly,6,rgb(a,240));
    }else{
        rect(sx,sy,nav.width,nav.height,a,radius,240);
    }
    auto drawTab=[&](int i,unsigned ink){
        const float tx=nav.tabX(float(i)),ty=nav.tabY(float(i));
        float ix=tx-(horizontal?35:t==Onyx?30:0),iy=ty-(!horizontal&&names&&t!=Onyx?11:0);
        auto ring=[&](float rr){d->AddCircle(at(ix,iy),rr*k,rgb(ink),24,1.6f*k);};
        if(i==Player){
            d->AddCircle(at(ix,iy-5),4.5f*k,rgb(ink),20,1.6f*k);
            d->AddBezierCubic(at(ix-9,iy+9),at(ix-9,iy-1),at(ix+9,iy-1),at(ix+9,iy+9),rgb(ink),1.6f*k);
        }
        if(i==Combate){ring(9);ring(2);line(ix-12,iy,ix+12,iy,ink);line(ix,iy-12,ix,iy+12,ink);}
        if(i==Visuals){ring(4);for(float sign:{1.f,-1.f})d->AddBezierCubic(at(ix-10,iy),at(ix-3,iy+10*sign),at(ix+3,iy+10*sign),at(ix+10,iy),rgb(ink),1.5f*k);}
        if(i==Exploit){
            const ImVec2 bolt[]={at(ix+3,iy-11),at(ix-8,iy+1),at(ix,iy+1),at(ix-3,iy+11),at(ix+8,iy-1),at(ix,iy-1)};
            d->AddPolyline(bolt,6,rgb(ink),ImDrawFlags_Closed,1.6f*k);
        }
        if(i==Perfis){d->AddRect(at(ix-10,iy-6),at(ix+10,iy+7),rgb(ink),2*k);line(ix-10,iy-2,ix+10,iy-2,ink);}
        if(i==Ajustes){for(float f:{-1.f,1.f}){line(ix-10,iy+5*f,ix+10,iy+5*f,ink,1.4f);disk(ix+4*f,iy+5*f,3.4f,ink);}}
        if(names)label(tx+(horizontal?14:t==Onyx?11:0),ty+(horizontal||t==Onyx?0:14),tabs[i],ink,res.fine,true);
    };
    const unsigned activeInk=contrastInk(a,nav.inside?bg:card,240.f/255.f);
    float pageAmount=1.f;
    for(int i=0;i<PageCount;++i){
        const float tx=nav.tabX(float(i)),ty=nav.tabY(float(i));
        ImGui::PushID(tabs[i]);
        const float opacity=animate("page",s.page==i?1.f:0.f,tabTime);
        if(s.page==i)pageAmount=opacity;
        ImGui::PopID();
        const bool covered=tx+nav.width*.5f>sx&&tx-nav.width*.5f<ex&&
                           ty+nav.height*.5f>sy&&ty-nav.height*.5f<ey;
        drawTab(i,s.page==i?white:muted);
        // Apenas a parte do ícone sobre o seletor claro recebe tinta escura.
        if(covered&&nav.shape!=Underline){
            d->PushClipRect(at(sx,sy),at(ex,ey),true);
            drawTab(i,activeInk);
            d->PopClipRect();
        }
        if(focused==i&&ImGui::GetIO().NavVisible)
            d->AddRect(at(tx-nav.width*.5f-2,ty-nav.height*.5f-2),
                       at(tx+nav.width*.5f+2,ty+nav.height*.5f+2),rgb(white,185),radius,0,1.f*k);
    }
    o.x+=nav.dx*k;
    o.y+=nav.dy*k;
    if(!nav.inside)block(x,12,w,680,bg,edge);
    if(nav.inside){
        const float left=x+1,top=13;
        const float headerRadius=nav.side==3?0.f:std::min(22.f,edge);
        const ImDrawFlags corners=nav.side==1?ImDrawFlags_RoundCornersTopRight:
                                  nav.side==2?ImDrawFlags_RoundCornersTopLeft:ImDrawFlags_RoundCornersTop;
        d->AddRectFilled(at(left,top),at(x+w-1,89),rgb(a,26),headerRadius*k,corners);
    }else rect(x+1,13,w-2,76,a,r,26);
    float cx=x+47,cy=51;
    if(t==Noctis){disk(cx,cy,16,a);disk(cx+8,cy-5,14,card);disk(cx+13,cy-6,5,white);}
    else if(t==Onyx){for(float f:{-1.f,1.f})for(float g:{-1.f,1.f})line(cx+14*f,cy,cx,cy+14*g,f==g?a:white,5);}
    else if(t==Tidal){for(float f:{-1.f,1.f})d->AddBezierCubic(at(cx-17,cy+5+f*5),at(cx,cy+9+f*5),at(cx,cy-13+f*5),at(cx+17,cy-6+f*5),rgb(a),6*k);}
    else{float v=t==Vector?-1:1;line(cx-16,cy+14*v,cx,cy-13*v,a,7);line(cx+16,cy+14*v,cx,cy-13*v,a,7);disk(cx,cy+8*v,4,white);}
    label(x+76,50,preset::brand,white,res.brand);
    if(t!=Noctis)label(x+236,51,tabs[s.page],white,res.title);
    button(x+w-307,50,130,"Buscar    Ctrl K");
    if(hit("search",x+w-307,33,130,34)||(!s.hidden&&ImGui::GetIO().KeyCtrl&&ImGui::IsKeyPressed(ImGuiKey_K)))ImGui::OpenPopup("Buscar");
    if(ImGui::BeginPopup("Buscar")){
        static char query[64]{};
        if(ImGui::IsWindowAppearing()){query[0]=0;ImGui::SetKeyboardFocusHere();}
        ImGui::InputTextWithHint("##busca","Filtrar abas",query,sizeof query);
        for(int i=0;i<PageCount;++i){
            std::string text=tabs[i],q=query;
            for(char& c:text)if(c>='A'&&c<='Z')c+=32;
            for(char& c:q)if(c>='A'&&c<='Z')c+=32;
            if(text.find(q)!=std::string::npos&&ImGui::Selectable(tabs[i])){s.page=Page(i);s.sub=0;}
        }
        ImGui::EndPopup();
    }
    button(x+w-164,50,140,s.second?"Alternativo   v":"Principal    v");
    if(hit("profile",x+w-164,33,140,34))s.page=Perfis;
    line(x,89,x+w,89,a,1,60);
    line(x,645,x+w,645,muted,1,40);
    label(x+w-163,668,"INS  Ocultar menu",muted,res.fine);
    if(hit("hide",x+w-164,649,150,36))s.hidden=true;
    Area left={x+22,110,w*.5f-36,513};
    Area scene={x+w*.5f,110,w*.5f-22,513};
    if(t==Aether){left.w=319;scene={x+358,110,350,513};}
    if(t==Tidal){left={x+458,110,w-480,513};scene={x+1,90,436,554};}
    if(t==Vector){left.w=490;scene={x+530,110,w-552,513};}
    if(t==Onyx){left.w=429;scene={x+470,90,w-471,554};}
    if(t==Noctis){left.w=w-44;scene={x+w+23,45,419,614};}
    // A mesma curva governa a aba e o conteúdo, inclusive ao voltar antes do fim.
    const int first=d->VtxBuffer.Size;
    ImGui::PushID(int(s.page));
    if(s.page==Visuals)visuals(left);else controls(left);
    ImGui::PopID();
    if(moving())fade(d,first,.65f+.35f*pageAmount);
    preview(scene);
}

