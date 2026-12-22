//! Seletor HSV local. O perfil armazena apenas o RGB final de cada controle.
use crate::{thox::Settings, widgets::*};
use egui::{
    ecolor::Hsva, pos2, vec2, Align2, Color32, CursorIcon, FontId, Frame, Key, Mesh, Modal,
    Painter, Pos2, Rect, Sense, StrokeKind, TextEdit, Ui,
};

#[derive(Clone, Copy)]
pub enum Target {
    Element(usize),
    Reticle,
}

pub struct Picker {
    target: Target,
    name: String,
    original: u32,
    hsv: Hsva,
    hex: String,
    pub anchor: Pos2,
}

fn parse_hex(text: &str) -> Option<u32> {
    let text = text.trim();
    let digits = text.strip_prefix('#').unwrap_or(text);
    if digits.len() != 6 || !digits.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    u32::from_str_radix(digits, 16).ok()
}

// A escala HSV da mesa de cores usa diretamente os canais do HEX em sRGB.
fn decode(value: u32) -> Hsva {
    let c = rgb(value);
    Hsva::from_rgb([c.r(), c.g(), c.b()].map(|x| x as f32 / 255.))
}
fn encode(hsv: Hsva) -> u32 {
    let [r, g, b] = hsv.to_rgb().map(|v| (255. * v).round() as u8);
    u32::from_be_bytes([0, r, g, b])
}

fn gradient(p: &Painter, rect: Rect, hue: Option<f32>) {
    let (cols, rows) = if hue.is_some() {
        (24u32, 16u32)
    } else {
        (6, 1)
    };
    let mut mesh = Mesh::default();
    for row in 0..=rows {
        for col in 0..=cols {
            let x = col as f32 / cols as f32;
            let y = row as f32 / rows as f32;
            let value = match hue {
                Some(h) => Hsva::new(h, x, 1. - y, 1.),
                None => Hsva::new(x, 1., 1., 1.),
            };
            mesh.colored_vertex(rect.min + rect.size() * vec2(x, y), rgb(encode(value)));
            if row > 0 && col > 0 {
                let end = row * (cols + 1) + col;
                let top = end - cols - 1;
                mesh.add_triangle(top - 1, top, end);
                mesh.add_triangle(top - 1, end, end - 1);
            }
        }
    }
    p.add(mesh);
}

fn cursor(p: &Painter, center: Pos2, color: Color32) {
    p.circle_filled(center, 8., Color32::BLACK);
    p.circle_filled(center, 7., Color32::WHITE);
    p.circle_filled(center, 5., color);
}

fn drag(ui: &Ui, rect: Rect, label: &str) -> Option<Pos2> {
    let hit = ui
        .interact(
            rect.expand(3.),
            ui.make_persistent_id(label),
            Sense::click_and_drag(),
        )
        .on_hover_cursor(CursorIcon::Crosshair);
    if hit.clicked() || hit.dragged() || hit.is_pointer_button_down_on() {
        return hit.interact_pointer_pos().map(|pos| rect.clamp(pos));
    }
    None
}

impl Picker {
    pub fn new(target: Target, name: &str, original: u32, anchor: Pos2) -> Self {
        Self {
            target,
            name: name.to_owned(),
            original,
            hsv: decode(original),
            hex: format!("#{original:06X}"),
            anchor,
        }
    }

    /// Some(true) confirma uma mudança. Some(false) fecha sem mudar o perfil.
    pub fn show(&mut self, ui: &Ui, host: Rect, settings: &mut Settings) -> Option<bool> {
        let ctx = ui.ctx();
        let id = ui.make_persistent_id("thox-hsv");
        let size = vec2(288., 350.);
        let offset = host.center() - ctx.screen_rect().center();
        let layer = Modal::default_area(id)
            .anchor(Align2::CENTER_CENTER, offset)
            .default_size(size)
            .fade_in(settings.motion);
        let escape = ui.input(|input| input.key_pressed(Key::Escape));
        let modal = Modal::new(id)
            .area(layer)
            .backdrop_color(Color32::from_black_alpha(21))
            .frame(Frame::NONE)
            .show(ctx, |ui| {
                ui.set_min_size(size);
                let r = Rect::from_min_size(ui.min_rect().min, size);
                self.contents(ui, r)
            });
        let dest = match self.target {
            Target::Element(k) => &mut settings.colors[k],
            Target::Reticle => &mut settings.reticle,
        };
        if escape || modal.backdrop_response.clicked() || modal.inner == Some(false) {
            *dest = self.original;
            return Some(false);
        }
        if let Some(value) = parse_hex(&self.hex) {
            if *dest != value {
                *dest = value;
                ctx.request_repaint();
            }
        }
        modal.inner.map(|_| *dest != self.original)
    }

    fn contents(&mut self, ui: &mut Ui, r: Rect) -> Option<bool> {
        let at = |x, y, w, h| area(r.left() + x, r.top() + y, w, h);
        let p = ui.painter().clone();
        p.rect_filled(r.expand(5.), 19, Color32::from_black_alpha(70));
        tile(&p, r, 15, card());
        label(&p, r.min + vec2(18., 24.), &self.name, 16., INK);
        let sv = at(19., 48., 250., 142.);
        let hue = at(19., 208., 250., 16.);
        if let Some(pos) = drag(ui, hue, "Matiz") {
            self.hsv.h = (pos.x - hue.left()) / hue.width();
            self.hex = format!("#{:06X}", encode(self.hsv));
        }
        if let Some(pos) = drag(ui, sv, "Saturação e brilho") {
            self.hsv.s = (pos.x - sv.left()) / sv.width();
            self.hsv.v = 1. - (pos.y - sv.top()) / sv.height();
            self.hex = format!("#{:06X}", encode(self.hsv));
        }
        label(&p, r.min + vec2(19., 259.), "HEX", 13., MUTED);
        let field = at(60., 242., 209., 34.);
        tile(&p, field, 7, panel());
        let hex = ui.put(
            field.shrink2(vec2(8., 5.)),
            TextEdit::singleline(&mut self.hex)
                .font(FontId::monospace(15.))
                .text_color(INK)
                .frame(false),
        );
        let parsed = parse_hex(&self.hex);
        if hex.changed() {
            if let Some(value) = parsed {
                let mut next = decode(value);
                if next.s == 0. {
                    next.h = self.hsv.h;
                }
                self.hsv = next;
            }
        }
        if parsed.is_none() {
            label(
                &p,
                r.min + vec2(19., 286.),
                "Use seis dígitos de 0 a 9 ou A a F",
                12.,
                Color32::LIGHT_RED,
            );
        }
        gradient(&p, sv, Some(self.hsv.h));
        gradient(&p, hue, None);
        cursor(
            &p,
            sv.min + sv.size() * vec2(self.hsv.s, 1. - self.hsv.v),
            rgb(encode(self.hsv)),
        );
        cursor(
            &p,
            pos2(hue.left() + self.hsv.h * hue.width(), hue.center().y),
            rgb(encode(Hsva::new(self.hsv.h, 1., 1., 1.))),
        );
        for (i, (text, c)) in [("Anterior", self.original), ("Nova", encode(self.hsv))]
            .iter()
            .enumerate()
        {
            let chip = at(163. + i as f32 * 55., 10., 51., 27.);
            p.rect_filled(chip, 6, rgb(*c));
            p.rect_stroke(chip, 6, (1., outline()), StrokeKind::Inside);
            center(&p, chip.center(), text, 11., contrast_ink(rgb(*c), INK));
        }
        if button(ui, at(19., 299., 120., 35.), "Cancelar", false) {
            return Some(false);
        }
        let apply = at(149., 299., 120., 35.);
        if parsed.is_some() {
            if button(ui, apply, "Aplicar", true)
                || (hex.lost_focus() && ui.input(|i| i.key_pressed(Key::Enter)))
            {
                return Some(true);
            }
        } else {
            tile(&p, apply, 8, panel());
            center(&p, apply.center(), "Aplicar", 14., MUTED);
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn hex_and_hsv_roundtrip() {
        for color in [
            0, 0xffffff, 0x808080, 0x80ffff, 0x90122f, 0xff0000, 0x00ff00, 0x0000ff,
        ] {
            assert_eq!(encode(decode(color)), color);
        }
        assert_eq!(parse_hex(" #aa43d5 "), Some(0xaa43d5));
        assert_eq!(parse_hex("FF3322"), Some(0xff3322));
        for invalid in ["", "#fff", "+12345", "ZZ9922", "1234567"] {
            assert_eq!(parse_hex(invalid), None);
        }
    }
}
