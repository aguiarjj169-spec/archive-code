#include "thox.hpp"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>

namespace thox {
void ColorDraft::open(const Profile& profile,int index){
    slot=index;
    std::snprintf(hex,sizeof hex,"#%06X",profile.colors[index]);
    fromHex();
}
void ColorDraft::fromHex(){
    const char* digits=hex+(hex[0]=='#');
    valid=false;
    if(std::strlen(digits)!=6)return;
    unsigned candidate=0;
    for(int i=0;i<6;++i){
        char c=digits[i];
        if(c>='a'&&c<='f')c=char(c-'a'+'A');
        if(c>='0'&&c<='9')candidate=candidate*16+(c-'0');
        else if(c>='A'&&c<='F')candidate=candidate*16+(c-'A'+10);
        else return;
    }
    valid=true;
    value=candidate;
    for(int i=0;i<3;++i)channels[i]=float((value>>(16-i*8))&255)/255.f;
}
void ColorDraft::fromPicker(){
    value=0;
    for(float c:channels)value=(value<<8)|unsigned(std::clamp(c,0.f,1.f)*255.f+.5f);
    std::snprintf(hex,sizeof hex,"#%06X",value);
    valid=true;
}
void ColorDraft::finish(Profile& profile,bool accept){
    if(accept&&valid&&slot>=0)profile.colors[slot]=value;
    slot=-1;
}
float Tween::step(float goal,float dt,float duration,bool moving){
    if(!moving || value<0.f || duration<=0.f){
        elapsed=0.f;
        return value=from=target=goal;
    }
    if(goal!=target){
        from=value;
        target=goal;
        elapsed=0.f;
    }
    elapsed=std::min(duration,elapsed+std::max(0.f,dt));
    if(elapsed>=duration)return value=target;
    const float u=1.f-elapsed/duration;
    return value=target+(from-target)*u*u*u;
}
namespace {
constexpr float switchTime=.160f, tabTime=.240f, hoverTime=.120f, menuTime=.180f;
// Aplique a opacidade ao lote local. ImDrawList ignora ImGuiStyle::Alpha.
void fade(ImDrawList* list,int first,float alpha){
    if(alpha>=1.f)return;
    for(int i=first;i<list->VtxBuffer.Size;++i){
        auto& c=list->VtxBuffer[i].col;
        auto a=ImU32(((c&IM_COL32_A_MASK)>>IM_COL32_A_SHIFT)*alpha+.5f);
        c=(c&~IM_COL32_A_MASK)|(a<<IM_COL32_A_SHIFT);
    }
}
constexpr unsigned white=0xf0f5ff, muted=0x93a7c4;
// Calcule a tinta sobre a superfície visível, inclusive durante a troca de aba.
unsigned contrastInk(unsigned fill,unsigned base,float opacity,unsigned light=white){
    auto channel=[&](unsigned shift){
        float fg=float((fill>>shift)&255), bg=float((base>>shift)&255);
        float c=(bg+(fg-bg)*opacity)/255.f;
        return c<=.04045f?c/12.92f:std::pow((c+.055f)/1.055f,2.4f);
    };
    float luminance=.2126f*channel(16)+.7152f*channel(8)+.0722f*channel(0);
    return luminance>.18f?0x050705:light;
}
const char* tabs[PageCount]={"Player","Combate","Visuals","Exploit","Perfis","Ajustes"};
ImU32 rgb(unsigned value,int alpha=255){return IM_COL32((value>>16)&255,(value>>8)&255,value&255,alpha);}
struct Area {float x,y,w,h;};
struct UI {
    State& s;
    Profile& p;
    const Resources& res;
    ImVec2 o;
    float k;
    ImDrawList* d;
    int t;
    unsigned a,bg,card;
    float r;
    bool moving() const {return s.motion&&!res.reduceMotion;}
    float animate(const char* id,float target,float duration){
        auto& track=s.effects[ImGui::GetID(id)];
        const int frame=ImGui::GetFrameCount();
        const bool continuous=track.lastFrame==frame-1;
        track.lastFrame=frame;
        return track.step(target,ImGui::GetIO().DeltaTime,duration,moving()&&continuous);
    }
    ImVec2 at(float x,float y) const {return {o.x+x*k,o.y+y*k};}
    void rect(float x,float y,float w,float h,unsigned color,float radius=0,int alpha=255){
        d->AddRectFilled(at(x,y),at(x+w,y+h),rgb(color,alpha),radius*k);
    }
    void line(float x,float y,float X,float Y,unsigned c,float size=1,int alpha=255){
        d->AddLine(at(x,y),at(X,Y),rgb(c,alpha),size*k);
    }
    void disk(float x,float y,float radius,unsigned c,int alpha=255){
        d->AddCircleFilled(at(x,y),radius*k,rgb(c,alpha),32);
    }
    void block(float x,float y,float w,float h,unsigned color,float rad=-1){
        float rounding=rad<0?r:rad;
        rect(x,y,w,h,color,rounding);
        d->AddRect(at(x,y),at(x+w,y+h),rgb(0x8ab3f4,51),rounding*k);
    }
    void label(float x,float y,const char* value,unsigned color=white,ImFont* font=nullptr,bool center=false){
        if(font)ImGui::PushFont(font);
        auto pos=at(x,y);
        if(center)pos.x-=ImGui::CalcTextSize(value).x*.5f;
        pos.y-=ImGui::GetFontSize()*.5f;
        d->AddText(pos,rgb(color),value);
        if(font)ImGui::PopFont();
    }
    bool hit(const char* id,float x,float y,float w,float h){
        ImGui::SetCursorScreenPos(at(x,y));
        bool click=ImGui::InvisibleButton(id,{w*k,h*k},ImGuiButtonFlags_EnableNav);
        bool hover=ImGui::IsItemHovered();
        if(hover)ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        ImGui::PushID(id);
        float f=animate("hover",hover?1.f:0.f,hoverTime);
        float press=animate("press",ImGui::IsItemActive()?1.f:0.f,.080f);
        ImGui::PopID();
        if(f>0.f||press>0.f)rect(x,y,w,h,white,4,int(10*f+18*press));
        return click;
    }
    void toggle(float x,float y,bool& value,const char* id){
        if(hit(id,x-22,y-17,44,34))value=!value;
        ImGui::PushID(id);
        const float f=animate("switch",value?1.f:0.f,switchTime);
        ImGui::PopID();
        if(t==Vector||t==Tidal){
            float rad=t==Vector?2:11;
            rect(x-10,y-10,20,20,0x34445a,rad);
            rect(x-10,y-10,20,20,a,rad,int(255*f));
            if(f>0.f){
                unsigned ink=contrastInk(a,0x34445a,f);
                line(x-5,y,x-1,y+4,ink,2,int(255*f));line(x-1,y+4,x+6,y-4,ink,2,int(255*f));
            }
        }else{
            rect(x-18,y-10,36,20,0x30374b,10);
            rect(x-18,y-10,36,20,a,10,int(255*f));
            disk(x-10+20*f,y,7,contrastInk(a,0x30374b,f));
        }
    }
    void color(float x,float y,int i){
        ImGui::PushID(i+100);
        auto& edit=s.picker;
        if(hit("tint",x-13,y-13,26,26)){
            edit.open(p,i);
            ImGui::OpenPopup("cor");
        }
        ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding,{14*k,14*k});
        ImGui::PushStyleVar(ImGuiStyleVar_PopupRounding,12*k);
        ImGui::PushStyleVar(ImGuiStyleVar_FrameRounding,5*k);
        ImGui::PushStyleVar(ImGuiStyleVar_ItemSpacing,{8*k,9*k});
        ImGui::PushStyleColor(ImGuiCol_PopupBg,rgb(card));
        ImGui::PushStyleColor(ImGuiCol_Border,rgb(muted,85));
        ImGui::PushStyleColor(ImGuiCol_FrameBg,rgb(bg));
        const float width=226*k;
        if(ImGui::IsPopupOpen("cor")){
            // O seletor fica do lado dos controles, sem cobrir o centro da prévia.
            const bool after=x>800||t==Tidal;
            ImGui::SetNextWindowPos(at(x+(after?18.f:-18.f),y),ImGuiCond_Appearing,
                                    {after?0.f:1.f,.5f});
        }
        if(ImGui::BeginPopup("cor")){
            ImGui::TextUnformatted("Selecionar cor");
            ImGui::SetNextItemWidth(width);
            constexpr auto pickerFlags=ImGuiColorEditFlags_PickerHueBar|ImGuiColorEditFlags_NoSidePreview|
                ImGuiColorEditFlags_NoInputs|ImGuiColorEditFlags_NoOptions|ImGuiColorEditFlags_NoLabel;
            if(ImGui::ColorPicker3("##HSV",edit.channels,pickerFlags))edit.fromPicker();
            ImGui::AlignTextToFramePadding();
            ImGui::TextUnformatted("HEX");
            ImGui::SameLine();
            ImGui::SetNextItemWidth(width-46*k);
            if(ImGui::InputText("##hex",edit.hex,sizeof edit.hex,ImGuiInputTextFlags_AutoSelectAll|
                                ImGuiInputTextFlags_CharsUppercase|ImGuiInputTextFlags_CharsNoBlank))edit.fromHex();
            if(!edit.valid)ImGui::TextColored({1.f,.54f,.45f,1.f},"Use #RRGGBB");
            const float half=(width-8*k)*.5f;
            const auto pos=ImGui::GetCursorScreenPos();
            auto* list=ImGui::GetWindowDrawList();
            list->AddRectFilled(pos,{pos.x+half,pos.y+12*k},rgb(p.colors[i]),4*k);
            list->AddRectFilled({pos.x+half+8*k,pos.y},{pos.x+width,pos.y+12*k},rgb(edit.value),4*k);
            ImGui::Dummy({width,12*k});
            const bool cancel=ImGui::Button("Cancelar",{half,32*k})||
                ImGui::IsKeyPressed(ImGuiKey_Escape,false);
            ImGui::SameLine();
            ImGui::BeginDisabled(!edit.valid);
            ImGui::PushStyleColor(ImGuiCol_Button,rgb(a));
            ImGui::PushStyleColor(ImGuiCol_ButtonHovered,rgb(a,235));
            ImGui::PushStyleColor(ImGuiCol_ButtonActive,rgb(a,210));
            ImGui::PushStyleColor(ImGuiCol_Text,rgb(contrastInk(a,card,1.f)));
            const bool apply=ImGui::Button("Aplicar",{half,32*k});
            ImGui::PopStyleColor(4);
            ImGui::EndDisabled();
            if(cancel||apply||edit.slot!=i){
                edit.finish(p,apply&&!cancel&&edit.slot==i);
                ImGui::CloseCurrentPopup();
            }
            ImGui::EndPopup();
        }else if(edit.slot==i){
            edit.finish(p,false);
        }
        ImGui::PopStyleColor(3);
        ImGui::PopStyleVar(4);
        disk(x,y,10,white,28);disk(x,y,8,edit.displayed(p,i));
        ImGui::PopID();
    }
    void slider(float x,float y,float w,const char* text,int& v,int lo,int hi,const char* fmt="%d"){
        label(x,y,text);
        float left=x+w*.36f, len=w*.64f-68;
        ImGui::SetCursorScreenPos(at(left,y-13));
        ImGui::SetNextItemWidth(len*k);
        ImGui::PushStyleVar(ImGuiStyleVar_FramePadding,{4*k,5*k});
        ImGui::PushStyleVar(ImGuiStyleVar_Alpha,.001f);
        ImGui::SliderInt(text,&v,lo,hi,fmt,ImGuiSliderFlags_NoInput|ImGuiSliderFlags_AlwaysClamp);
        bool focused=ImGui::IsItemFocused()||ImGui::IsItemActive();
        ImGui::PopStyleVar(2);
        ImGui::PushID(text);
        float emphasis=animate("focus",focused?1.f:0.f,hoverTime);
        ImGui::PopID();
        float pos=left+6+(len-12)*float(v-lo)/(hi-lo);
        rect(left,y-2,len,4,0x2a374e,2);rect(left,y-2,pos-left,4,a,2);
        disk(pos,y,6+2*emphasis,a);disk(pos,y,3,white);
        char num[48];
        if(hi==8&&lo==2)std::snprintf(num,sizeof num,"%.1f px",v*.5);
        else std::snprintf(num,sizeof num,fmt,v);
        label(x+w-28,y,num,0xb5c8ee,res.fine,true);
    }
    void heading(float x,float y,const char* title,float w){
        d->AddCircle(at(x+23,y+26),7*k,rgb(a),12,2*k);
        disk(x+23,y+26,2,a);
        label(x+42,y+26,title,white,res.title);
        line(x,y+52,x+w,y+52,muted,1,38);
    }
    void button(float x,float y,float w,const char* text,bool selected=false){
        block(x,y-17,w,34,selected?a:0x182337,std::min(7.f,r));
        label(x+w/2,y,text,selected?contrastInk(a,card,1.f):white,nullptr,true);
    }
    void backdrop();
    void chrome();
    void visuals(Area q);
    void controls(Area q);
    void preview(Area q);
};
#include "chrome.inl"
#include "controls.inl"
#include "preview.inl"
} // namespace
void draw(State& s,float dpi,const Resources& res){
    auto* vp=ImGui::GetMainViewport();
    auto size=vp->WorkSize;
    float k=std::max(.65f,dpi);
    if(s.picker.slot<0){
        if(ImGui::IsKeyPressed(ImGuiKey_Insert,false))s.hidden=!s.hidden;
        if(ImGui::IsKeyPressed(ImGuiKey_Escape,false))s.zoom=false;
    }
    if(s.motion&&!res.reduceMotion){
        const float dt=std::min(.05f,ImGui::GetIO().DeltaTime);
        s.clock+=dt;
        if(s.page==Exploit&&(s.current().scan||s.current().pulse))
            s.effectPhase=std::fmod(s.effectPhase+dt*(.5f+.04f*s.current().speed),6.2831853f);
    }
    ImGui::SetNextWindowPos(vp->WorkPos); ImGui::SetNextWindowSize(size);
    ImGui::SetNextWindowContentSize({1180*k,canvasHeight*k});
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding,{0,0});
    ImGui::PushStyleColor(ImGuiCol_WindowBg,rgb(0x04070e));
    auto flags=ImGuiWindowFlags_NoTitleBar|ImGuiWindowFlags_NoMove|ImGuiWindowFlags_NoResize|ImGuiWindowFlags_HorizontalScrollbar;
    if(ImGui::Begin("Thox",nullptr,flags)){
        auto pos=ImGui::GetCursorScreenPos();
        pos.x+=std::max(0.f,(size.x-1180*k)/2);
        pos.y+=std::max(0.f,(size.y-canvasHeight*k)/2);
        const int t=s.style;
        const unsigned bg[]={0x0a101e,0x061525,0x09141e,0x100f20,0x0a0e17};
        const unsigned card[]={0x101829,0x0a1c31,0x0d1d29,0x19182d,0x111b2d};
        UI u{s,s.current(),res,pos,k,ImGui::GetWindowDrawList(),t,preset::accent,bg[t],card[t],preset::radius>=0?float(preset::radius):(t==Vector?2.f:15.f)};
        u.backdrop();
        const bool hidden=s.hidden;
        const float visibility=s.reveal.step(hidden?0.f:1.f,ImGui::GetIO().DeltaTime,menuTime,u.moving());
        if(visibility>0.f||!hidden){
            const int start=u.d->VtxBuffer.Size;
            if(hidden)ImGui::BeginDisabled();
            if(s.zoom)u.preview({300,0,580,704});
            else {u.chrome();u.o=pos;}
            if(hidden)ImGui::EndDisabled();
            if(!u.moving())s.reveal.step(hidden?0.f:1.f,0.f,menuTime,false);
            fade(u.d,start,s.reveal.value);
        }
        if(hidden){
            const int start=u.d->VtxBuffer.Size;
            u.button(470,350,240,"Mostrar menu   [INS]");
            if(u.hit("open",470,333,240,34))s.hidden=false;
            fade(u.d,start,1.f-visibility);
        }
    }
    ImGui::End();
    ImGui::PopStyleColor();ImGui::PopStyleVar();
}
} // namespace thox
