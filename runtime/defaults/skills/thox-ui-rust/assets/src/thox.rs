//! Estado local, persistência explícita e páginas compartilhadas.
use crate::picker::{Picker, Target};
use crate::{layouts, motion, preset::*, preview, widgets::*};
use egui::{vec2, Color32, Key, Rect, TextureHandle, Ui};
use std::path::PathBuf;

pub const BACKGROUND: Color32 = rgb(0x04070e);
pub const ELEMENTS: [&str; 8] = [
    "ESP Box",
    "Nome",
    "Barra de vida",
    "Arma",
    "Distância",
    "Colete",
    "Cabeça",
    "Munição",
];

#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
#[serde(default)]
pub struct Settings {
    pub enabled: bool,
    pub flags: [bool; 8],
    pub colors: [u32; 8],
    pub motion: bool,
    pub full: bool,
    pub mirror: bool,
    pub hp: f32,
    pub distance: f32,
    pub weight: f32,
    pub opacity: f32,
    pub team: usize,
    pub reticle: u32,
    pub length: f32,
    pub gap: f32,
    pub dot: bool,
    pub cross: bool,
    pub aimbot: bool,
    pub fov: f32,
    pub skeleton: bool,
    pub tracers: bool,
    pub scan: bool,
    pub pulse: bool,
    pub speed: f32,
}
impl Default for Settings {
    fn default() -> Self {
        Self {
            enabled: true,
            flags: [
                BOX,
                NAME,
                HEALTH,
                WEAPON,
                DISTANCE,
                STYLE < 2,
                false,
                STYLE == 4,
            ],
            colors: [
                ACCENT, 0xf4f7ff, 0x43e9b5, 0xe2ecff, 0xa8c4eb, 0x68a6ff, 0xffbf65, 0x8ab6ff,
            ],
            motion: MOTION,
            full: STYLE == 4,
            mirror: false,
            hp: HP.clamp(1, 100) as f32,
            distance: METERS.clamp(1, 99) as f32,
            weight: WEIGHT.clamp(1., 4.),
            opacity: 93.,
            team: 0,
            reticle: 0x70eaff,
            length: 6.,
            gap: 3.,
            dot: true,
            cross: true,
            aimbot: true,
            fov: 90.,
            skeleton: false,
            tracers: false,
            scan: false,
            pulse: false,
            speed: 1.,
        }
    }
}
impl Settings {
    pub fn load(path: &std::path::Path) -> Option<Self> {
        let mut s: Self = serde_json::from_slice(&std::fs::read(path).ok()?).ok()?;
        s.team = s.team.min(2);
        s.hp = s.hp.clamp(1., 100.);
        s.distance = s.distance.clamp(1., 99.);
        s.weight = s.weight.clamp(1., 4.);
        s.opacity = s.opacity.clamp(0., 100.);
        s.length = s.length.clamp(1., 12.);
        s.gap = s.gap.clamp(0., 10.);
        s.fov = s.fov.round().clamp(1., 180.);
        s.speed = s.speed.clamp(0.25, 2.);
        Some(s)
    }
    fn save(&self, path: &std::path::Path) -> std::io::Result<()> {
        std::fs::write(path, serde_json::to_vec_pretty(self)?)
    }
}

pub struct Panel {
    pub picker: Option<Picker>,
    pub settings: Settings,
    pub tab: usize,
    pub sub: usize,
    pub zoom: bool,
    pub hidden: bool,
    pub image: Option<TextureHandle>,
    pub profile_error: Option<&'static str>,
    pub file: PathBuf,
}
impl Default for Panel {
    fn default() -> Self {
        let file = PathBuf::from(format!("thox-{}.json", STYLE));
        let loaded = Settings::load(&file);
        Self {
            settings: loaded.unwrap_or_default(),
            picker: None,
            tab: VISUALS,
            sub: 0,
            zoom: false,
            hidden: false,
            image: None,
            profile_error: None,
            file,
        }
    }
}
impl Panel {
    fn profiles(&mut self, ui: &Ui, r: Rect) {
        for (i, t) in ["Salvar perfil", "Carregar perfil", "Restaurar padrões"]
            .iter()
            .enumerate()
        {
            if button(
                ui,
                area(r.left(), r.top() + i as f32 * 66., r.width(), 50.),
                t,
                i == 0,
            ) {
                self.profile_error = match i {
                    0 => self
                        .settings
                        .save(&self.file)
                        .err()
                        .map(|_| "Falha ao salvar"),
                    1 => {
                        if let Some(s) = Settings::load(&self.file) {
                            self.settings = s;
                            None
                        } else {
                            Some("Perfil indisponível")
                        }
                    }
                    _ => {
                        self.settings = Settings::default();
                        None
                    }
                };
            }
        }
        if let Some(message) = self.profile_error {
            label(
                ui.painter(),
                r.left_top() + vec2(0., 231.),
                message,
                14.,
                Color32::LIGHT_RED,
            );
        }
    }
    fn general(&mut self, ui: &Ui, r: Rect) {
        let p = ui.painter();
        tile(p, r, 16, card());
        let inner = r.shrink(22.);
        let step: f32 = if self.tab == COMBAT { 62. } else { 72. };
        let row = |i: usize| {
            area(
                inner.left(),
                inner.top() + i as f32 * step,
                inner.width(),
                (step - 2.).min(62.),
            )
        };
        let s = &mut self.settings;
        let motion = s.motion;
        match self.tab {
            COMBAT => {
                toggle(ui, row(0), "Aimbot", &mut s.aimbot, motion);
                slider(ui, row(1), "Aimbot FOV", &mut s.fov, 1., 180., 1., "°");
                label(p, row(2).left_center(), "Cor da mira", 15., INK);
                tone(
                    ui,
                    area(inner.right() - 100., row(2).center().y - 16., 100., 32.),
                    "Cor da mira",
                    s.reticle,
                    &mut self.picker,
                    Target::Reticle,
                );
                if STYLE == 0 {
                    return;
                }
                toggle(ui, row(3), "Ponto central", &mut s.dot, motion);
                toggle(ui, row(4), "Hastes", &mut s.cross, motion);
                slider(ui, row(5), "Tamanho", &mut s.length, 1., 12., 1., " px");
                slider(ui, row(6), "Espaçamento", &mut s.gap, 0., 10., 1., " px");
            }
            OPTIONS => {
                label(p, row(0).left_center(), "Interface", 17., INK);
                toggle(ui, row(1), "Animações", &mut s.motion, motion);
                toggle(ui, row(2), "Exibir ESP", &mut s.enabled, motion);
                toggle(ui, row(3), "Espelhar modelo", &mut s.mirror, motion);
                line(p, row(4).left_top(), row(4).right_top(), outline());
                for (i, (key, action)) in
                    [("INS", "Ocultar menu"), ("ESC", "Fechar seletor ou prévia")]
                        .iter()
                        .enumerate()
                {
                    let r = row(4 + i);
                    label(p, r.left_center(), key, 14., MUTED);
                    label(p, r.left_center() + vec2(51., 0.), action, 14., INK);
                }
            }
            EXPLOIT => {
                label(p, row(0).left_center(), "Efeitos da prévia local", 17., INK);
                toggle(ui, row(1), "Varredura", &mut s.scan, motion);
                toggle(ui, row(2), "Pulsação", &mut s.pulse, motion);
                slider(ui, row(3), "Velocidade", &mut s.speed, 0.25, 2., 0.25, "×");
                label(
                    p,
                    row(4).left_center(),
                    if motion {
                        "Simulação sobre o personagem"
                    } else {
                        "Movimento reduzido em Ajustes"
                    },
                    13.,
                    MUTED,
                );
            }
            PROFILES => self.profiles(ui, inner),
            PLAYER => {
                label(p, row(0).left_center(), "Personagem da prévia", 17., INK);
                toggle(ui, row(1), "Espelhar modelo", &mut s.mirror, motion);
                slider(ui, row(2), "Vida", &mut s.hp, 1., 100., 1., "%");
                slider(ui, row(3), "Distância", &mut s.distance, 1., 99., 1., " m");
                if STYLE != 0 {
                    slider(ui, row(4), "Opacidade", &mut s.opacity, 0., 100., 1., "%");
                }
            }
            _ => {}
        }
    }
    pub fn show(&mut self, ui: &mut Ui) {
        let bounds = ui.available_rect_before_wrap();
        ui.scope(|ui| self.frame(ui, bounds));
        ui.advance_cursor_after_rect(bounds);
    }

    fn frame(&mut self, ui: &mut Ui, bounds: Rect) {
        if !self.settings.motion {
            ui.style_mut().animation_time = 0.;
        }
        let motion_before = self.settings.motion;
        let was_hidden = self.hidden;
        let center_pt = bounds.center();
        if self.picker.is_none()
            && ui.input(|i| {
                i.events.iter().any(|e| {
                    matches!(
                        e,
                        egui::Event::Key {
                            key: Key::Insert,
                            pressed: true,
                            repeat: false,
                            ..
                        }
                    )
                })
            })
        {
            self.hidden = !self.hidden;
        }
        if self.picker.is_none() && ui.input(|i| i.key_pressed(Key::Escape)) {
            self.zoom = false;
        }
        let visible = motion::blend(
            ui,
            ui.make_persistent_id("menu-opacity"),
            !self.hidden,
            motion::MENU,
        );
        if self.hidden && visible <= 0. {
            if button(
                ui,
                Rect::from_center_size(center_pt, vec2(206., 50.)),
                "INS   Mostrar menu",
                true,
            ) {
                self.hidden = false;
                ui.ctx().request_repaint();
            }
            return;
        }
        if self.hidden {
            ui.disable();
        }
        // Não criar uma segunda árvore de controles durante a transição.
        ui.multiply_opacity(visible);
        if self.image.is_none() {
            let image = image::load_from_memory(include_bytes!("../operator.png"))
                .expect("operator.png inválido")
                .into_rgba8();
            let sz = [image.width() as usize, image.height() as usize];
            let rgba = egui::ColorImage::from_rgba_unmultiplied(sz, image.as_raw());
            self.image = Some(ui.ctx().load_texture(
                "operator",
                rgba,
                egui::TextureOptions::LINEAR,
            ));
        }
        let mut layout = layouts::Layout::new(center_pt);
        if self.zoom {
            layout.view =
                Rect::from_center_size(center_pt, vec2(570., (bounds.height() - 50.).min(800.)));
        } else {
            layout.chrome(ui, self);
            let mut strength = 1.;
            for i in 0..TABS.len() {
                let amount = motion::blend(
                    ui,
                    ui.make_persistent_id(("page", i)),
                    self.tab == i,
                    motion::TAB,
                );
                if self.tab == i {
                    strength = amount;
                }
            }
            ui.scope(|ui| {
                ui.multiply_opacity(0.65 + 0.35 * strength);
                if self.tab == VISUALS {
                    layout.visuals(ui, self);
                } else {
                    self.general(ui, layout.controls);
                }
                if STYLE == 0 {
                    ui.push_id("aether-extra", |ui| {
                        if self.tab == COMBAT {
                            layout.reticle(ui, &mut self.settings);
                        } else {
                            layout.appearance(ui, &mut self.settings, &mut self.picker);
                        }
                    });
                }
            });
        }
        if let Some(picker) = self.picker.as_mut() {
            let host = if STYLE == 0 && layout.extra.contains(picker.anchor) {
                layout.extra
            } else {
                layout.controls
            };
            if picker.show(ui, host, &mut self.settings).is_some() {
                self.picker = None;
                ui.ctx().request_repaint();
            }
        }
        let clock = if self.settings.motion
            && !self.hidden
            && self.tab == EXPLOIT
            && (self.settings.scan || self.settings.pulse)
        {
            ui.ctx()
                .request_repaint_after(std::time::Duration::from_millis(33));
            ui.input(|i| i.time as f32)
        } else {
            0.
        };
        preview::show(ui, layout.view, self, clock);
        if motion_before != self.settings.motion || was_hidden != self.hidden {
            ui.ctx().request_repaint();
        }
    }
}
