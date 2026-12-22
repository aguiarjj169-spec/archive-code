#pragma once
#include "thox_preset.hpp"
#include <array>
#include <unordered_map>
#include "imgui.h"

namespace thox {
enum Style { Aether, Tidal, Vector, Noctis, Onyx };
enum Page { Player, Combate, Visuals, Exploit, Perfis, Ajustes, PageCount };

// Estado visual transitório. Nenhum desses campos vai para thox.profiles.
struct Tween {
    float value=-1.f, from=0.f, target=0.f, elapsed=0.f;
    int lastFrame=-1;
    float step(float goal,float dt,float duration,bool moving);
};

// Uma única geometria governa o contorno, os cliques, o foco e a animação.
enum TabShape { AutoShape, Square, Underline, Cut };
constexpr bool horizontal = preset::dock >= 3;
constexpr float tabCenter = (PageCount-1)*.5f;
constexpr float canvasHeight = horizontal ? 780.f : 704.f;
constexpr float panelShiftY = preset::dock==3 ? 76.f : 0.f;
struct Navigation {
    int style,side,shape;
    bool inside,flat;
    float width,height,step,rail,origin,content,dx,dy,railX;
    Navigation(int t,int dock=preset::dock,int placement=preset::placement,int form=preset::tab_shape)
        :style(t),side(dock?dock:(t==Tidal?2:1)),shape(form?form:(placement?Square:AutoShape)),
         inside(placement==1),flat(side>=3){
        const float widths[]={1050,970,980,1028,870},left[]={112,38,112,112,225};
        origin=left[t];
        content=widths[t]+(inside&&t==Noctis?14.f:0.f);
        width=flat?114.f:t==Vector?92.f:t==Onyx?104.f:t==Tidal?79.f:58.f;
        step=flat?120.f:t==Vector?86.f:t==Tidal?74.f:65.f;
        height=flat?52.f:step-10;
        rail=flat?76.f:width+12;
        dx=(!inside&&!dock)?0.f:(1180-content)*.5f-origin+
            (flat?0.f:(side==1?1.f:-1.f)*(rail+(inside?0.f:18.f))*.5f);
        dy=side==3?76.f:0.f;
        const float original[]={59,1072,48,59,152};
        railX=(!inside&&!dock)?original[t]:
            origin+dx+(side==1?-1.f:1.f)*(rail*.5f+(inside?0.f:18.f))+(side==2?content:0.f);
    }
    float tabX(float i) const {
        if(flat)return 590.f+step*(i-tabCenter);
        return railX;
    }
    float tabY(float i) const {
        if(flat)return side==3?(inside?50.f:38.f):(inside?730.f:742.f);
        return 352.f+step*(i-tabCenter);
    }
    float outerLeft() const {return origin+dx-(inside&&side==1?rail:0.f);}
    float outerWidth() const {return content+(inside&&!flat?rail:0.f);}
    float outerHeight() const {return 680.f+(inside&&flat?rail:0.f);}
};
inline float panelShiftX(int style){return Navigation(style).dx;}
inline float tabX(int style,int i){return Navigation(style).tabX(float(i));}
inline float tabY(int style,int i){return Navigation(style).tabY(float(i));}

struct Profile {
    bool esp=true, box=preset::box, name=preset::name, health=preset::health;
    bool weapon=preset::weapon, distance=preset::distance, armor=true, head=false;
    bool mirror=false, complete=preset::style==Onyx;
    bool cross=true, dot=true, aimbot=true, skeleton=false, tracers=false;
    bool scan=false, pulse=false;
    int fov=90, speed=50;
    int hp=preset::hp, meters=preset::meters, opacity=95, size=16, gap=6;
    float weight=preset::weight;
    unsigned colors[8]={preset::accent,0xf5f9ff,0x42efba,0xe2edff,0xa3bcea,0x719aff,0xffbd63,preset::accent};
    int team=0;
};
// A cor provisória vive fora do perfil até a confirmação.
struct ColorDraft {
    int slot=-1;
    float channels[3]{};
    unsigned value=0;
    char hex[8]{};
    bool valid=true;
    void open(const Profile& profile,int index);
    void fromPicker();
    void fromHex();
    void finish(Profile& profile,bool accept);
    unsigned displayed(const Profile& profile,int index) const {
        return slot==index?value:profile.colors[index];
    }
};
struct State {
    std::array<Profile,2> profiles;
    ColorDraft picker;
    Page page=Visuals;
    int style=preset::style;
    bool second=false, motion=preset::motion, hidden=false, zoom=false;
    int sub=0;
    float clock=0.f, effectPhase=0.f;
    Tween reveal{0.f}, selector;
    std::unordered_map<ImGuiID,Tween> effects;
    Profile& current(){return profiles[second];}
};
struct Resources {
    ImTextureID texture=0;
    float ratio=2.f/3.f;
    ImFont *title=nullptr,*brand=nullptr,*fine=nullptr;
    bool reduceMotion=false;
};
void draw(State& s, float dpi=1.f, const Resources& res={});
} // namespace thox
