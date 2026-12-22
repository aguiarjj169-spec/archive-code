//! Composição local sobre a textura do personagem. Todos os dados vêm de Settings.
use crate::{
    motion,
    preset::*,
    thox::{Panel, Settings},
    widgets::*,
};
use egui::{pos2, vec2, Color32, Painter, Rect, Shape, StrokeKind, Ui};
/// Marcas desenhadas em coordenadas da ilustração, incluindo o espelhamento.
fn guides(p: &Painter, frame: Rect, s: &Settings, bones: f32, tracer: f32) {
    let xy = |u: f32, v: f32| frame.min + frame.size() * vec2(if s.mirror { 1. - u } else { u }, v);
    let ink = rgb(s.colors[0]).lerp_to_gamma(INK, 0.38);
    let strength = s.opacity / 100.;
    if tracer > 0. {
        let line = [xy(0.30, 0.94), xy(-0.17, 1.12)];
        let col = ink.gamma_multiply(strength * tracer);
        p.line_segment(line, (3.8, panel().gamma_multiply(strength * tracer)));
        p.line_segment(line, (1.6, col));
        p.circle_filled(line[0], 3., col);
    }
    if bones <= 0. {
        return;
    }
    // Silhueta frontal, braços ao lado do corpo e botas afastadas.
    let joints = [
        xy(0.50, 0.16),
        xy(0.50, 0.46),
        xy(0.31, 0.20),
        xy(0.24, 0.34),
        xy(0.21, 0.51),
        xy(0.69, 0.20),
        xy(0.76, 0.34),
        xy(0.79, 0.51),
        xy(0.40, 0.49),
        xy(0.35, 0.69),
        xy(0.30, 0.91),
        xy(0.60, 0.49),
        xy(0.65, 0.69),
        xy(0.70, 0.91),
    ];
    let alpha = strength * bones;
    for (width, color) in [(4., panel()), (1.7, ink)] {
        let stroke = (width, color.gamma_multiply(alpha));
        p.circle_stroke(xy(0.5, 0.105), frame.height() * 0.055, stroke);
        for (a, b) in [
            (0, 1),
            (0, 2),
            (2, 3),
            (3, 4),
            (0, 5),
            (5, 6),
            (6, 7),
            (1, 8),
            (8, 9),
            (9, 10),
            (1, 11),
            (11, 12),
            (12, 13),
        ] {
            p.line_segment([joints[a], joints[b]], stroke);
        }
    }
    for joint in joints {
        p.circle_filled(joint, 2.5, INK.gamma_multiply(alpha));
    }
}
fn effects(p: &Painter, r: Rect, s: &Settings, t: f32) {
    let phase = t * s.speed * 2.3;
    let tint = accent();
    if s.pulse {
        let intensity = 0.5 + 0.35 * phase.sin();
        p.circle_stroke(
            r.center(),
            r.width() * (0.64 + intensity * 0.13),
            (1.7, tint.gamma_multiply(intensity)),
        );
    }
    if s.scan {
        let y = r.center().y + 0.48 * r.height() * phase.sin();
        let points = [pos2(r.left() - 9., y), pos2(r.right() + 9., y)];
        p.line_segment(points, (8., tint.gamma_multiply(0.19)));
        p.line_segment(points, (1.7, tint.lerp_to_gamma(INK, 0.38)));
    }
}
fn overlay(p: &Painter, r: Rect, s: &Settings) {
    if !s.enabled {
        return;
    }
    let alpha = s.opacity / 100.;
    let color = |i: usize| rgb(s.colors[i]).gamma_multiply(alpha);
    let draw = |i: usize| s.flags[i];
    if draw(0) {
        let stroke = (s.weight, color(0));
        if s.full {
            p.rect_stroke(r, 1, stroke, StrokeKind::Inside);
        } else {
            for c in [
                r.left_top(),
                r.left_bottom(),
                r.right_top(),
                r.right_bottom(),
            ] {
                let d = r.center() - c;
                p.add(Shape::line(
                    vec![
                        c + vec2(d.x.signum() * 24., 0.),
                        c,
                        c + vec2(0., d.y.signum() * 24.),
                    ],
                    stroke,
                ));
            }
        }
    }
    if draw(1) {
        let name = ["Player 01", "Player 02", "Player 01  /  02"][s.team];
        center(p, r.center_top() - vec2(0., 19.), name, 15., color(1));
    }
    if draw(2) {
        let end = r.left_bottom() - vec2(11., 0.);
        let start = end - vec2(0., r.height() * s.hp / 100.);
        p.line_segment([r.left_top() - vec2(11., 0.), end], (3., outline()));
        p.line_segment([start, end], (3., color(2)));
        center(
            p,
            start - vec2(17., 0.),
            &format!("{}", s.hp),
            12.,
            color(2),
        );
    }
    if draw(3) {
        center(
            p,
            r.center_bottom() + vec2(0., 19.),
            "M4A1-S",
            14.,
            color(3),
        );
    }
    if draw(4) {
        center(
            p,
            r.center_bottom() + vec2(0., 39.),
            &format!("{} m", s.distance),
            13.,
            color(4),
        );
    }
    if draw(5) {
        p.line_segment(
            [
                r.right_top() + vec2(9., 0.),
                r.right_bottom() + vec2(9., 0.),
            ],
            (2., color(5)),
        );
    }
    if draw(6) {
        p.circle_stroke(
            r.center_top() + vec2(0., r.height() * 0.11),
            r.height() * 0.085,
            (2., color(6)),
        );
    }
    if draw(7) {
        p.line_segment(
            [
                r.left_bottom() + vec2(0., 6.),
                r.right_bottom() + vec2(-r.width() * 0.3, 6.),
            ],
            (3., color(7)),
        );
    }
}
pub fn show(ui: &Ui, view: Rect, app: &mut Panel, time: f32) {
    let p = ui.painter();
    let s = &mut app.settings;
    tile(p, view, if STYLE == 3 { 23 } else { 15 }, card());
    let heading = view.min + vec2(21., 26.);
    p.circle_filled(heading, 4., accent().lerp_to_gamma(INK, 0.3));
    label(
        p,
        heading + vec2(14., 0.),
        if STYLE == 2 { "PRÉVIA" } else { "Prévia" },
        16.,
        INK,
    );
    if app.tab != COMBAT
        && button(
            ui,
            area(view.right() - 188., view.top() + 11., 86., 31.),
            "Espelhar",
            s.mirror,
        )
    {
        s.mirror = !s.mirror;
    }
    if button(
        ui,
        area(view.right() - 94., view.top() + 11., 80., 31.),
        if app.zoom { "Voltar" } else { "Ampliar" },
        false,
    ) {
        app.zoom = !app.zoom;
    }
    let mut scene = view.shrink(2.);
    scene.min.y += 50.;
    if app.tab != COMBAT {
        let row = area(
            view.left() + 14.,
            view.bottom() - 44.,
            view.width() - 28.,
            40.,
        );
        let half = (row.width() - 18.) / 2.;
        toggle(
            ui,
            area(row.left(), row.top(), half, 40.),
            "ESP Skeleton",
            &mut s.skeleton,
            s.motion,
        );
        toggle(
            ui,
            area(row.right() - half, row.top(), half, 40.),
            "ESP Tracers",
            &mut s.tracers,
            s.motion,
        );
        scene.max.y -= 46.;
        line(p, scene.left_bottom(), scene.right_bottom(), outline());
    }
    let p = p.with_clip_rect(scene);
    let mid = scene.center() - vec2(0., 7.);
    if app.tab == COMBAT {
        let c = rgb(s.reticle);
        let on = motion::blend(
            ui,
            ui.make_persistent_id("fov-circle"),
            s.aimbot,
            motion::SWITCH,
        );
        let max = scene.width().min(scene.height() - 76.) * 0.44;
        let radius = 8. + (max - 8.) * (s.fov - 1.) / 179.;
        p.circle_stroke(mid, max, (1., outline()));
        if on > 0. {
            p.circle_stroke(mid, radius, (1.7, c.gamma_multiply(on)));
        }
        center(
            &p,
            scene.center_bottom() - vec2(0., 24.),
            &format!("FOV   {:.0}°   ·   Prévia local", s.fov),
            14.,
            MUTED,
        );
        if s.dot {
            p.circle_filled(mid, 3., c);
        }
        if s.cross {
            for d in [vec2(-1., 0.), vec2(1., 0.), vec2(0., -1.), vec2(0., 1.)] {
                p.line_segment(
                    [mid + d * s.gap * 4., mid + d * (s.gap + s.length) * 4.],
                    (5., c),
                );
            }
        }
        return;
    }
    let h = scene.height() - 110.;
    let frame = Rect::from_center_size(mid, vec2(h * 0.5, h));
    if let Some(image) = &app.image {
        let size = image.size_vec2() * (h * 0.96 / image.size_vec2().y);
        let uv = if s.mirror {
            Rect {
                min: pos2(1., 0.),
                max: pos2(0., 1.),
            }
        } else {
            area(0., 0., 1., 1.)
        };
        p.image(
            image.id(),
            Rect::from_center_size(mid, size),
            uv,
            Color32::WHITE,
        );
    }
    if app.tab == EXPLOIT && (s.scan || s.pulse) {
        effects(&p, frame, s, time);
    }
    let bones = motion::blend(
        ui,
        ui.make_persistent_id("bone-guide"),
        s.enabled && s.skeleton,
        motion::SWITCH,
    );
    let tracer = motion::blend(
        ui,
        ui.make_persistent_id("trace-guide"),
        s.enabled && s.tracers,
        motion::SWITCH,
    );
    guides(&p, frame, s, bones, tracer);
    overlay(&p, frame, s);
}
