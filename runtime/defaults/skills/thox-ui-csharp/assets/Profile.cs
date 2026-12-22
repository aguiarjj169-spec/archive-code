using System;
using System.IO;
using System.Xml;
using System.Xml.Serialization;
using System.Text.RegularExpressions;

namespace Thox
{
    // Os nomes e as cores dos oito indicadores compartilham os mesmos índices.
    public sealed class Profile
    {
        public static readonly string[] Labels={"ESP Box","Nome","Barra de vida","Arma","Distância","Colete","Cabeça","Munição"};
        public bool[] Visible={Preset.Box,Preset.Name,Preset.Health,Preset.Weapon,Preset.Distance,
            Theme.A || Theme.T,false,Theme.O};
        public string[] Colors={Preset.Accent,
            "#F4F7FF",Theme.T?"#2BF3CD":"#42E7AD","#E2ECFF",Theme.T?"#B6E5FF":"#A3B7D8","#65ACFF","#FFB856","#91B7FF"};
        public bool Esp=true, Full=Theme.O, Motion=Preset.Motion, Flip=false;
        public bool Aim=true, Dot=true, Upper=false, Number=true;
        // Campos adicionais independentes das listas de indicadores de perfis anteriores.
        public bool Aimbot=true, Skeleton=false, Tracers=false, Sweep=false, Pulse=false;
        public int Fov=90, SweepStrength=65, PulseStrength=45;
        public int Hp=Preset.Hp, Meters=Preset.Meters, Mode=0, Team=0, Alpha=Theme.A?93:100;
        public int Size=7, Gap=3, Ammo=70, Armor=100;
        public double Weight=Preset.Weight;
        public string Ink=Theme.Light;
        public Profile Copy()
        {
            var p=(Profile)MemberwiseClone();
            p.Colors=(string[])Colors.Clone();p.Visible=(bool[])Visible.Clone();return p;
        }
        static bool Hex(string value) {return value!=null && Regex.IsMatch(value,"^#[0-9A-Fa-f]{6}$");}
        static int Limit(int value,int min=0,int max=100){return Math.Max(min,Math.Min(max,value));}
        internal bool Check()
        {
            if(Visible==null||Colors==null||Visible.Length!=Labels.Length||Colors.Length!=Labels.Length) return false;
            if(!Hex(Ink)||!Array.TrueForAll(Colors,Hex))return false;
            Hp=Limit(Hp,1);Meters=Limit(Meters,1,99);Alpha=Limit(Alpha,10);
            Mode=Limit(Mode,0,2);Team=Limit(Team,0,2);Size=Limit(Size,1,14);Gap=Limit(Gap,0,10);
            Ammo=Limit(Ammo);Armor=Limit(Armor);
            Fov=Limit(Fov,1,180);SweepStrength=Limit(SweepStrength);PulseStrength=Limit(PulseStrength);
            Weight=double.IsNaN(Weight)?2:Math.Max(1,Math.Min(4,Weight));return true;
        }
    }
    public sealed class Slots
    {
        public static readonly string[] Names={"Principal","Alternativo","Treino"};
        public int Active;
        public Profile[] Items={new Profile(),new Profile(),new Profile()};
        [XmlIgnore] public Profile Current {get{return Items[Active];}}
        static string FileName {
            get {
                string folder=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                if(string.IsNullOrEmpty(folder))throw new IOException();
                return Path.Combine(folder,"Thox","Wpf",Theme.Id+".xml");
            }
        }
        public static Slots Load()
        {
            try {
                var reader=new XmlReaderSettings{DtdProcessing=DtdProcessing.Prohibit,XmlResolver=null,MaxCharactersInDocument=64000};
                using(var xml=XmlReader.Create(FileName,reader)){
                    var s=(Slots)new XmlSerializer(typeof(Slots)).Deserialize(xml);
                    if(s.Active>=0&&s.Active<3&&s.Items!=null&&s.Items.Length==3&&Array.TrueForAll(s.Items,p=>p!=null&&p.Check()))return s;
                }
            } catch(IOException){}catch(XmlException){}catch(InvalidOperationException){}catch(UnauthorizedAccessException){}
            return new Slots();
        }
        public bool Save()
        {
            try {
                string path=FileName,temp=path+".tmp";
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                using(var fs=new FileStream(temp,FileMode.Create,FileAccess.Write,FileShare.None))
                    new XmlSerializer(typeof(Slots)).Serialize(fs,this);
                if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);
                return true;
            } catch(IOException){}catch(UnauthorizedAccessException){}catch(InvalidOperationException){}
            return false;
        }
    }
}
