#pragma once
#include "thox.hpp"
#include <filesystem>
#include <fstream>

namespace thox {
// Formato textual e versionado. Um arquivo incompleto não substitui os valores gerados.
inline bool saveProfiles(const std::filesystem::path& path,const State& s){
    std::ofstream out(path);
    out<<"THOX02 "<<s.style<<' '<<s.second<<' '<<s.motion<<'\n';
    for(const auto& p:s.profiles){
        // Preserve os campos reservados para leitura por versões anteriores.
        for(bool b:{p.esp,p.box,p.name,p.health,p.weapon,p.distance,p.armor,p.head,
                    false,false,false,p.mirror,p.complete,p.cross,p.dot}) out<<b<<' ';
        out<<p.hp<<' '<<p.meters<<' '<<0<<' '<<p.opacity<<' '
           <<p.size<<' '<<p.gap<<' '<<p.weight<<' '<<p.team<<' ';
        for(auto value:p.colors)out<<value<<' ';
        out<<p.aimbot<<' '<<p.fov<<' '<<p.skeleton<<' '<<p.tracers<<' '
           <<p.scan<<' '<<p.pulse<<' '<<p.speed<<'\n';
    }
    out.close();return bool(out);
}
inline bool loadProfiles(const std::filesystem::path& path,State& s){
    std::ifstream in(path);
    std::string version;State temp;
    if(!(in>>version>>temp.style>>temp.second>>temp.motion)||
       (version!="THOX01"&&version!="THOX02")||temp.style!=s.style)return false;
    for(auto& p:temp.profiles){
        bool reserved;int level;
        in>>p.esp>>p.box>>p.name>>p.health>>p.weapon>>p.distance>>p.armor>>p.head
          >>reserved>>reserved>>reserved>>p.mirror>>p.complete>>p.cross>>p.dot
          >>p.hp>>p.meters>>level>>p.opacity>>p.size>>p.gap>>p.weight>>p.team;
        for(auto& value:p.colors)if(!(in>>value)||value>0xffffff)return false;
        if(version=="THOX02"&&!(in>>p.aimbot>>p.fov>>p.skeleton>>p.tracers
                                   >>p.scan>>p.pulse>>p.speed))return false;
        if(p.fov<1||p.fov>180||p.speed<1||p.speed>100)return false;
        if(p.hp<1||p.hp>100||p.meters<1||p.meters>99||level<0||level>100||
           p.opacity<0||p.opacity>100||p.size<3||p.size>40||p.gap<0||p.gap>30||
           !(p.weight>=1&&p.weight<=4)||p.team<0||p.team>2)return false;
    }
    s=temp;return true;
}
} // namespace thox
