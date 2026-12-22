#include "profiles.hpp"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>

void check(bool value,const char* text){
    if(!value){std::fprintf(stderr,"Falha: %s\n",text);std::exit(1);}
}
// Amostre o título e os controles da página, longe da navegação e da prévia.
int contentAlpha(float left,float top,float scale){
    int alpha=0;
    for(const auto& v:ImGui::GetDrawData()->CmdLists[0]->VtxBuffer){
        const float x=v.pos.x/scale-left,y=v.pos.y/scale-top;
        if(x>20&&x<190&&y>15&&y<115)
            alpha=std::max(alpha,int((v.col&IM_COL32_A_MASK)>>IM_COL32_A_SHIFT));
    }
    return alpha;
}
void checkNavigation(){
    using namespace thox;
    for(int style=0;style<5;++style)for(int dock=0;dock<5;++dock)
    for(int place=0;place<2;++place)for(int shape=0;shape<4;++shape){
        const Navigation n(style,dock,place,shape);
        const float panel=n.origin+n.dx;
        const float height=n.flat?780.f:704.f;
        const float panelTop=12.f+(n.inside?0.f:n.dy);
        check(n.outerLeft()>=0&&n.outerLeft()+n.outerWidth()<=1180,"Largura do painel");
        check(panelTop+n.outerHeight()<=height,"Altura do painel");
        check(n.shape==(place&&shape==0?Square:shape),"Formato da seleção");
        for(int i=0;i<PageCount;++i){
            float cx=n.tabX(float(i)),cy=n.tabY(float(i));
            float left=cx-n.width/2,right=cx+n.width/2,top=cy-n.height/2,bottom=cy+n.height/2;
            check(left>=0&&right<=1180&&top>=0&&bottom<=height,"Aba fora da janela");
            const bool inPanel=left>=n.outerLeft()&&right<=n.outerLeft()+n.outerWidth()&&
                               top>=panelTop&&bottom<=panelTop+n.outerHeight();
            check(inPanel==n.inside,"Posição da aba em relação ao contorno");
            check(right<=panel||left>=panel+n.content||bottom<=12+n.dy||top>=692+n.dy,
                  "Navegação sobre o conteúdo");
            if(i>0)check(cx-n.tabX(float(i-1))>=n.width||cy-n.tabY(float(i-1))>=n.height,
                         "Áreas de clique sobrepostas");
        }
    }
}
void run(int style,float k){
    using namespace thox;
    ImGui::CreateContext();
    auto& io=ImGui::GetIO();io.IniFilename=nullptr;io.DisplaySize={1200*k,(canvasHeight+20)*k};
    io.ConfigFlags|=ImGuiConfigFlags_NavEnableKeyboard;io.Fonts->Build();
    State s;s.style=style;
    Resources res;
    auto frame=[&](){ImGui::NewFrame();draw(s,k,res);ImGui::Render();check(ImGui::GetDrawData()->TotalVtxCount>0,"Geometria");};
    auto click=[&](float x,float y){
        io.AddMousePosEvent((10+x)*k,(10+y)*k);frame();
        for(bool v:{true,false}){io.AddMouseButtonEvent(0,v);frame();}
    };
    frame();frame();
    const float dx=panelShiftX(style),dy=panelShiftY;
    const float master[]={415,948,172,638,638};
    const float y[]={136,195,207,190,136};
    click(master[style]+dx,y[style]+dy);check(!s.current().esp,"ESP local");
    auto tab=[&](Page page){click(tabX(style,page),tabY(style,page));check(s.page==page,"Aba clicada");};
    float left=style==Tidal?496:style==Onyx?247:134;
    auto alpha=[&](){return contentAlpha(10+left+dx,120+dy,k);};
    s.motion=true;
    io.DeltaTime=.3f;frame();io.DeltaTime=1.f/60.f;
    check(alpha()==255,"Conteúdo em repouso");
    tab(Combate);
    const float outbound=s.selector.value;
    check(outbound>float(Combate)&&outbound<float(Visuals),"Seletor em trânsito");
    int first=alpha();frame();
    check(first>165&&first<alpha()&&alpha()<255,"Entrada da página");
    tab(Visuals);
    check(alpha()>first&&alpha()<255,"Retomar a curva da página anterior");
    tab(Player);
    res.reduceMotion=true;frame();
    check(alpha()==255,"Preferência do sistema durante a transição");
    check(s.selector.value==float(Player),"Seletor com movimento reduzido");
    const float w[]={319,490,490,542,429};
    const bool initialName=s.current().name;
    click(left+dx+w[style]-40,204+dy);check(s.current().name!=initialName,"Nome em Player");
    click(left+dx+w[style]-40,204+dy);check(s.current().name==initialName,"Reativar nome");
    res.reduceMotion=false;s.motion=false;
    tab(Combate);check(alpha()==255,"Transição desativada no menu");
    check(s.selector.value==float(Combate),"Seletor sem animação");
    click(left+dx+w[style]-40,194+dy);check(!s.current().aimbot,"Círculo desativado");
    click(left+dx+20+(w[style]-34)*.36f,258+dy);check(s.current().fov<10,"Slider do círculo local");
    click(left+dx+w[style]-40,194+dy);check(s.current().aimbot,"Círculo ativado");
    const auto original=s.current().colors[7];
    click(left+dx+w[style]-40,321+dy);frame();
    check(s.picker.slot==7,"Abrir seletor contínuo");
    std::strcpy(s.picker.hex,"#872C91");s.picker.fromHex();frame();
    check(s.picker.displayed(s.current(),7)==0x872c91&&s.current().colors[7]==original,"Prévia sem gravar");
    io.AddKeyEvent(ImGuiKey_Escape,true);frame();io.AddKeyEvent(ImGuiKey_Escape,false);frame();
    check(s.picker.slot<0&&s.current().colors[7]==original,"Cancelar seletor por Escape");
    tab(Exploit);
    check(!s.current().scan&&!s.current().pulse,"Prévia inicial limpa");
    click(left+dx+w[style]-40,204+dy);check(s.current().scan,"Varredura");
    click(left+dx+100,574+dy);check(!s.current().scan&&!s.current().pulse,"Restaurar efeitos");
    s.motion=preset::motion;
    tab(Perfis);
    click(left+dx+100,289+dy);check(s.second&&s.current().esp,"Separação dos perfis");
    tab(Ajustes);
    click(left+dx+w[style]-40,213+dy);check(s.motion!=preset::motion,"Alternar animações");
    click(left+dx+20+(w[style]-34)*.36f,478+dy);check(s.current().hp<10,"Controle deslizante");
    tab(Visuals);
    const float skX[]={415,526,172,638,423.5f},skY[]={551.5f,545.4f,405,410.5f,450};
    const float trX[]={415,526,409,638,630.f},trY[]={595.f,593.1f,405,445.5f,450};
    click(skX[style]+dx,skY[style]+dy);check(s.current().skeleton,"ESP Skeleton");
    click(trX[style]+dx,trY[style]+dy);check(s.current().tracers,"ESP Tracers");
    ImGui::DestroyContext();
}
int main(){
    IMGUI_CHECKVERSION();
    checkNavigation();
    thox::Tween knob;
    check(knob.step(0.f,0.f,.16f,true)==0.f,"Valor inicial");
    float mid=knob.step(1.f,.08f,.16f,true);
    check(mid>.86f && mid<.89f,"Curva aos 80 ms");
    check(knob.step(0.f,0.f,.16f,true)==mid,"Inverter sem salto");
    float back=knob.step(0.f,.04f,.16f,true);
    check(back>0.f && back<mid,"Inversão em curso");
    check(knob.step(1.f,0.f,.16f,false)==1.f,"Reduzir movimento");
    check(knob.step(0.f,.4f,.16f,true)==0.f,"Quadro longo");
    thox::State a,b;a.second=true;a.current().team=2;
    auto& picker=a.picker;
    const unsigned oldColor=a.current().colors[0];
    picker.open(a.current(),0);
    std::strcpy(picker.hex,"#0a1BF5");picker.fromHex();
    check(picker.valid&&picker.displayed(a.current(),0)==0x0a1bf5,"HEX com prefixo");
    std::strcpy(picker.hex,"#123");picker.fromHex();
    check(!picker.valid&&picker.value==0x0a1bf5,"HEX incompleto conserva a última cor");
    picker.finish(a.current(),true);
    check(a.current().colors[0]==oldColor,"Bloquear HEX inválido");
    picker.open(a.current(),0);
    std::strcpy(picker.hex,"A2b516");picker.fromHex();picker.fromPicker();
    check(!std::strcmp(picker.hex,"#A2B516"),"Precisão RGB e normalização HEX");
    picker.finish(a.current(),false);
    check(picker.displayed(a.current(),0)==oldColor,"Cancelar alteração");
    picker.open(a.current(),0);
    picker.channels[0]=1.f;picker.channels[1]=.5f;picker.channels[2]=0.f;
    picker.fromPicker();picker.finish(a.current(),true);
    check(a.current().colors[0]==0xff8000&&a.profiles[0].colors[0]==oldColor,"Aplicar somente ao perfil atual");
    a.current().fov=124;a.current().skeleton=true;a.current().tracers=true;a.current().scan=true;
    check(thox::saveProfiles("test.profiles",a),"Gravar");
    check(thox::loadProfiles("test.profiles",b)&&b.second&&b.current().team==2,"Ler");
    check(b.current().colors[0]==0xff8000,"Cor aplicada e carregada");
    check(b.current().fov==124&&b.current().skeleton&&b.current().tracers&&b.current().scan,"Efeitos gravados");
    for(int i=0;i<5;i++)for(float k:{1.f,1.25f,1.5f})run(i,k);
}

