use crate::motion;
use crate::picker::{Picker, Target};
use crate::preset::*;
use egui::{
    pos2, vec2, Align2, Color32 as Color, CursorIcon, FontId, Key, Painter, Pos2, Rect, Response,
    Sense, Shape, Stroke, StrokeKind, Ui, WidgetInfo, WidgetType,
};

pub const INK: Color = rgb(0xf0f5ff);
pub const MUTED: Color = rgb(0x9eafc8);
pub const EDGE: Color = rgb(0x28354d);
pub const PLAYER: usize = 0;
pub const COMBAT: usize = 1;
pub const VISUALS: usize = 2;
pub const EXPLOIT: usize = 3;
pub const PROFILES: usize = 4;
pub const OPTIONS: usize = 5;
pub const TABS: [&str; 6] = [
    "Player", "Combate", "Visuals", "Exploit", "Perfis", "Ajustes",
];

pub const fn rgb(c: u32) -> Color {
    Color::from_rgb((c >> 16) as u8, (c >> 8) as u8, c as u8)
}
pub fn accent() -> Color {
    rgb(ACCENT)
}
// Avalie o preenchimento atual, inclusive na transição entre duas abas.
pub fn contrast_ink(fill: Color, light: Color) -> Color {
    let linear = |v: u8| {
        let c = v as f32 / 255.0;
        if c <= 0.04045 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        }
    };
    let y = 0.2126 * linear(fill.r()) + 0.7152 * linear(fill.g()) + 0.0722 * linear(fill.b());
    if y > 0.18 {
        rgb(0x050705)
    } else {
        light
    }
}
pub fn panel() -> Color {
    rgb([0x0b1020, 0x061326, 0x08131c, 0x0d0d1c, 0x0b101a][STYLE])
}
pub fn card() -> Color {
    panel().lerp_to_gamma(accent(), if STYLE == 2 { 0.038 } else { 0.055 })
}
pub fn outline() -> Color {
    panel().lerp_to_gamma(accent().lerp_to_gamma(INK, 0.52), 0.22)
}
pub fn radius(r: u8) -> u8 {
    if STYLE == 2 {
        2
    } else {
        r
    }
}
pub fn area(x: f32, y: f32, w: f32, h: f32) -> Rect {
    Rect::from_min_size(pos2(x, y), vec2(w, h))
}
pub fn line(p: &Painter, a: Pos2, b: Pos2, c: Color) {
    p.line_segment([a, b], (1., c));
}
pub fn tile(p: &Painter, r: Rect, round: u8, c: Color) {
    let corner = if RADIUS >= 0 && (r.width() > 200. || (DOCK >= 3 && r.width() == 114.)) {
        (RADIUS as u8).min((r.width().min(r.height()) / 2.) as u8)
    } else {
        radius(round)
    };
    p.rect_filled(r, corner, c);
    p.rect_stroke(r, corner, (1., outline()), StrokeKind::Inside);
}
pub fn label(p: &Painter, at: Pos2, text: &str, size: f32, c: Color) {
    p.text(at, Align2::LEFT_CENTER, text, FontId::proportional(size), c);
}
pub fn center(p: &Painter, at: Pos2, text: &str, size: f32, c: Color) {
    p.text(
        at,
        Align2::CENTER_CENTER,
        text,
        FontId::proportional(size),
        c,
    );
}
pub fn focus_ring(p: &Painter, r: &Response) {
    if r.has_focus() {
        p.rect_stroke(r.rect, 5, (1., INK), StrokeKind::Inside);
    }
}
pub fn click(ui: &Ui, r: Rect, code: &str) -> Response {
    let response = ui
        .interact(r, ui.make_persistent_id(code), Sense::click())
        .on_hover_cursor(CursorIcon::PointingHand);
    response.widget_info(|| WidgetInfo::labeled(WidgetType::Button, true, code));
    focus_ring(ui.painter(), &response);
    response
}
pub fn button(ui: &Ui, r: Rect, title: &str, active: bool) -> bool {
    let hit = click(ui, r, title);
    let hover = motion::blend(ui, hit.id.with("hover"), hit.hovered(), motion::HOVER);
    let on = motion::blend(ui, hit.id.with("selected"), active, motion::SWITCH);
    let c = card()
        .lerp_to_gamma(outline(), hover)
        .lerp_to_gamma(accent(), on);
    tile(ui.painter(), r, 8, c);
    center(
        ui.painter(),
        r.center(),
        title,
        14.,
        contrast_ink(c, MUTED.lerp_to_gamma(INK, hover.max(on))),
    );
    hit.clicked()
}
pub fn toggle(ui: &Ui, r: Rect, name: &str, value: &mut bool, motion: bool) {
    let p = ui.painter();
    let mut hit = ui
        .interact(r, ui.make_persistent_id(name), Sense::click())
        .on_hover_cursor(CursorIcon::PointingHand);
    if hit.clicked() {
        *value = !*value;
        hit.mark_changed();
    }
    hit.widget_info(|| WidgetInfo::selected(WidgetType::Checkbox, true, *value, name));
    focus_ring(p, &hit);
    let seconds = if motion { motion::SWITCH } else { 0. };
    let t = motion::blend(ui, hit.id.with("knob"), *value, seconds);
    let fill = rgb(0x374057).lerp_to_gamma(accent(), t);
    let mark = contrast_ink(fill, INK);
    let mid = r.right_center() - vec2(20., 0.);
    if STYLE == 1 || STYLE == 2 {
        p.rect_filled(
            Rect::from_center_size(mid, vec2(20., 20.)),
            radius(10),
            fill,
        );
        if t > 0. {
            p.add(Shape::line(
                vec![
                    mid + vec2(-5., -1.),
                    mid + vec2(-1., 4.),
                    mid + vec2(6., -4.),
                ],
                (2., mark.gamma_multiply(t)),
            ));
        }
    } else {
        p.rect_filled(Rect::from_center_size(mid, vec2(38., 21.)), 11, fill);
        p.circle_filled(mid + vec2(t * 17. - 8.5, 0.), 7.6, mark);
    }
    if r.width() > 55. {
        label(
            p,
            r.left_center(),
            name,
            14.,
            if hit.hovered() { INK } else { rgb(0xd5dfef) },
        );
    }
}
pub fn tone(ui: &Ui, r: Rect, name: &str, color: u32, picker: &mut Option<Picker>, target: Target) {
    let hit = click(ui, r, &format!("Cor de {name}"));
    if hit.clicked() && picker.is_none() {
        *picker = Some(Picker::new(target, name, color, r.center()));
    }
    let p = ui.painter();
    if r.width() > 62. {
        tile(p, r, 6, panel());
        label(
            p,
            r.left_center() + vec2(6., 0.),
            &format!("#{:06X}", color),
            11.,
            MUTED,
        );
    }
    let mid = r.right_center() - vec2(15., 0.);
    let hover = motion::blend(ui, hit.id.with("ring"), hit.hovered(), motion::HOVER);
    let chip = Rect::from_center_size(mid, vec2(16., 16.));
    p.rect_filled(chip, radius(9), rgb(color));
    p.rect_stroke(
        chip.expand(2.),
        radius(11),
        (1., outline().lerp_to_gamma(INK, hover)),
        StrokeKind::Inside,
    );
    hit.on_hover_text(format!("Editar cor · {name}"));
}
pub fn icon(p: &Painter, center: Pos2, tab: usize, color: Color) {
    let stroke = Stroke::new(1.7, color);
    let at = |x, y| center + vec2(x, y);
    match tab {
        0 => {
            p.circle_stroke(center, 8., stroke);
            for d in [vec2(1., 0.), vec2(-1., 0.), vec2(0., 1.), vec2(0., -1.)] {
                p.line_segment([center + d * 5., center + d * 11.], stroke);
            }
        }
        1 => {
            for side in [-1., 1.] {
                p.add(Shape::line(
                    (0..=16)
                        .map(|i| {
                            let t = (i as f32 - 8.) / 8.;
                            at(11. * t, side * 7. * (1. - t * t))
                        })
                        .collect(),
                    stroke,
                ));
            }
            p.circle_stroke(center, 3., stroke);
        }
        2 => {
            p.add(Shape::closed_line(
                vec![
                    at(-11., 7.),
                    at(-3., -6.),
                    at(2., 1.),
                    at(5., -3.),
                    at(11., 7.),
                ],
                stroke,
            ));
            p.circle_stroke(at(6., -8.), 2., stroke);
        }
        3 => {
            p.circle_stroke(at(0., -5.), 4., stroke);
            p.rect_stroke(
                Rect::from_min_max(at(-8., 2.), at(8., 10.)),
                4,
                stroke,
                StrokeKind::Inside,
            );
        }
        5 => {
            p.add(Shape::closed_line(
                vec![
                    at(2., -10.),
                    at(-8., 2.),
                    at(-1., 2.),
                    at(-3., 10.),
                    at(8., -2.),
                    at(1., -2.),
                ],
                stroke,
            ));
        }
        6 => {
            p.rect_stroke(
                Rect::from_min_max(at(-9., -8.), at(9., 9.)),
                3,
                stroke,
                StrokeKind::Inside,
            );
            p.line_segment([at(-4., -3.), at(4., -3.)], stroke);
            p.line_segment([at(-4., 3.), at(2., 3.)], stroke);
        }
        _ => {
            for (x, y) in [(4., -6.), (-4., 0.), (4., 6.)] {
                p.line_segment([at(-10., y), at(x - 2., y)], stroke);
                p.line_segment([at(x + 2., y), at(10., y)], stroke);
                p.circle_stroke(at(x, y), 2., stroke);
            }
        }
    }
}

pub fn slider(
    ui: &Ui,
    rect: Rect,
    name: &str,
    value: &mut f32,
    min: f32,
    max: f32,
    step: f32,
    unit: &str,
) {
    let p = ui.painter();
    let id = ui.make_persistent_id(name);
    let inner = rect.shrink(8.);
    let compact = rect.height() < 54.;
    let track = if compact {
        Rect::from_min_max(
            inner.left_center() + vec2(133., -8.),
            inner.right_center() - vec2(78., -8.),
        )
    } else {
        Rect::from_min_size(
            inner.left_bottom() - vec2(0., 16.),
            vec2(inner.width(), 16.),
        )
    };
    let mut r = ui
        .interact(track.expand(5.), id, Sense::click_and_drag())
        .on_hover_cursor(CursorIcon::ResizeHorizontal);
    let before = *value;
    if r.clicked() || r.is_pointer_button_down_on() || r.dragged() {
        if !r.has_focus() {
            r.request_focus();
        }
        if let Some(pos) = r.interact_pointer_pos() {
            *value = min
                + (((pos.x - track.left()) / track.width()).clamp(0., 1.) * (max - min) / step)
                    .round()
                    * step;
        }
    }
    if r.has_focus() {
        ui.memory_mut(|m| {
            m.set_focus_lock_filter(
                id,
                egui::EventFilter {
                    horizontal_arrows: true,
                    ..Default::default()
                },
            )
        });
        if ui.input_mut(|i| i.consume_key(egui::Modifiers::NONE, Key::ArrowLeft)) {
            *value = (*value - step).max(min);
        }
        if ui.input_mut(|i| i.consume_key(egui::Modifiers::NONE, Key::ArrowRight)) {
            *value = (*value + step).min(max);
        }
    }
    if before != *value {
        r.mark_changed();
    }
    r.widget_info(|| WidgetInfo::slider(true, f64::from(*value), name));
    label(
        p,
        if compact {
            inner.left_center()
        } else {
            inner.left_top() + vec2(0., 8.)
        },
        name,
        14.,
        INK,
    );
    p.text(
        if compact {
            inner.right_center()
        } else {
            inner.right_top() + vec2(0., 8.)
        },
        Align2::RIGHT_CENTER,
        format!("{value}{unit}"),
        FontId::monospace(14.),
        accent().lerp_to_gamma(INK, 0.5),
    );
    let start = track.left_center();
    let current = start + vec2(track.width() * (*value - min) / (max - min), 0.);
    p.line_segment([start, track.right_center()], (4., EDGE));
    p.line_segment([start, current], (4., accent()));
    let hover = motion::blend(
        ui,
        id.with("thumb"),
        r.hovered() || r.dragged(),
        motion::HOVER,
    );
    p.circle_filled(
        current,
        7.,
        INK.lerp_to_gamma(accent().lerp_to_gamma(INK, 0.5), hover),
    );
    focus_ring(p, &r);
}
