use crate::{
    layouts::Layout,
    preset::*,
    thox::{Panel, Settings},
    widgets::{COMBAT, EXPLOIT, OPTIONS, PLAYER, PROFILES, TABS, VISUALS},
};
use egui::{
    pos2, vec2, CentralPanel, Context, Event, Frame, Modifiers, PointerButton, Pos2, RawInput, Rect,
};

struct TestApp {
    ctx: Context,
    app: Panel,
}
#[test]
fn active_ink_tracks_visible_fill() {
    use crate::widgets::{contrast_ink, rgb, INK};
    assert_eq!(contrast_ink(rgb(0xc6ff00), INK), rgb(0x050705));
    assert_eq!(contrast_ink(rgb(0xdc143c), INK), INK);
    assert_eq!(contrast_ink(rgb(0x101010), INK), INK);
}
impl TestApp {
    fn frame(&mut self, events: Vec<Event>) {
        let input = RawInput {
            screen_rect: Some(Rect::from_min_size(Pos2::ZERO, vec2(1344., 840.))),
            events,
            ..Default::default()
        };
        let out = self.ctx.run(input, |ctx| {
            CentralPanel::default()
                .frame(Frame::NONE)
                .show(ctx, |ui| self.app.show(ui));
        });
        let meshes = self.ctx.tessellate(out.shapes, out.pixels_per_point);
        let mut model = false;
        for shape in &meshes {
            if let egui::epaint::Primitive::Mesh(mesh) = &shape.primitive {
                assert!(mesh.is_valid());
                assert!(mesh.vertices.iter().all(|v| v.pos.is_finite()));
                if mesh.texture_id == self.app.image.as_ref().unwrap().id() {
                    model = true;
                }
            }
        }
        assert!(!meshes.is_empty());
        assert_eq!(model, self.app.tab != COMBAT && !self.app.hidden);
    }
    fn click(&mut self, pos: Pos2) {
        self.frame(vec![Event::PointerMoved(pos)]);
        for pressed in [true, false] {
            self.frame(vec![Event::PointerButton {
                pos,
                button: PointerButton::Primary,
                pressed,
                modifiers: Modifiers::NONE,
            }]);
        }
    }
}

#[test]
fn all_tab_layouts() {
    let screen = Rect::from_min_size(Pos2::ZERO, vec2(1344., 840.));
    for style in 0..5 {
        for dock in 0..5 {
            for placement in 0..2 {
                for shape in 0..4 {
                    let layout = Layout::arrange(screen.center(), style, dock, placement, shape);
                    assert!(screen.contains_rect(layout.frame));
                    assert!(screen.contains_rect(layout.rail));
                    if placement == 1 {
                        assert!(layout.frame.contains_rect(layout.rail));
                        let body = layout.menu.union(layout.view);
                        assert_eq!(layout.frame, body.union(layout.rail));
                        assert_eq!(layout.frame.area(), body.area() + layout.rail.area());
                    } else {
                        assert!(!layout.frame.intersects(layout.rail));
                    }
                    assert!(!layout.controls.intersects(layout.rail));
                    assert!(!layout.view.shrink(0.1).intersects(layout.rail));
                    for i in 0..TABS.len() {
                        let r = layout.tab(i);
                        assert!(layout.rail.contains_rect(r));
                        if i > 0 {
                            let prev = layout.tab(i - 1);
                            assert!(!prev.intersects(r));
                            assert_eq!(
                                layout.cursor(i as f32 - 0.5).center(),
                                prev.center() + (r.center() - prev.center()) * 0.5
                            );
                        }
                    }
                }
            }
        }
    }
}

#[test]
fn render_clicks_and_saved_profile() {
    let path =
        std::env::temp_dir().join(format!("thox-test-{}-{}.json", std::process::id(), STYLE));
    let mut app = TestApp {
        ctx: Context::default(),
        app: Panel {
            settings: Settings::default(),
            file: path.clone(),
            ..Panel::default()
        },
    };
    let layout = Layout::new(pos2(672., 420.));
    assert_eq!(app.app.tab, VISUALS);
    for i in 0..TABS.len() {
        let tab = layout.tab(i);
        assert!(layout.rail.contains_rect(tab));
        if i > 0 {
            assert!(!layout.tab(i - 1).intersects(tab));
        }
    }
    assert_eq!(layout.frame.contains_rect(layout.rail), PLACEMENT == 1);
    assert!(!layout.menu.shrink(0.1).intersects(layout.rail));
    assert!(!layout.controls.intersects(layout.view));
    let (toggle, chip) = [
        ((486., 339.), (458., 339.)),
        ((632., 403.), (1030., 403.)),
        ((538., 275.), (709., 275.)),
        ((719., 307.), (686., 307.)),
        ((505., 326.), (354., 326.)),
    ][STYLE];
    assert!(!layout.rail.intersects(layout.view.shrink(0.1)));
    let base = [
        (180., 80.),
        (140., 84.),
        (238., 79.),
        (196., 67.),
        (309., 100.),
    ][STYLE];
    let delta = layout.menu.min - pos2(base.0, base.1);
    if STYLE == 0 {
        let format = layout.extra.right_top() + vec2(-75., 79.);
        app.click(format);
        assert!(app.app.settings.full);
        app.click(layout.extra.right_top() + vec2(-35., 470.));
        assert!(app.app.settings.flags[7]);
    }
    app.click(pos2(toggle.0, toggle.1) + delta);
    assert_eq!(app.app.settings.flags[0], !BOX);
    let chip = pos2(chip.0, chip.1) + delta;
    let center = layout.controls.center();
    let choose = center + vec2(53., -95.);
    app.click(chip);
    app.frame(vec![]);
    assert!(app.app.picker.is_some());
    assert_eq!(app.app.settings.colors[0], ACCENT);
    app.click(center + vec2(-67., 41.));
    app.click(choose);
    assert_ne!(app.app.settings.colors[0], ACCENT);
    app.click(center + vec2(-65., 141.));
    assert!(app.app.picker.is_none());
    assert_eq!(app.app.settings.colors[0], ACCENT);
    app.frame(vec![]);
    app.click(chip);
    app.frame(vec![]);
    app.click(choose);
    app.frame(vec![Event::Key {
        key: egui::Key::Escape,
        physical_key: None,
        pressed: true,
        repeat: false,
        modifiers: Modifiers::NONE,
    }]);
    assert!(app.app.picker.is_none());
    assert_eq!(app.app.settings.colors[0], ACCENT);
    app.frame(vec![]);
    app.click(chip);
    app.frame(vec![]);
    app.click(center + vec2(-67., 41.));
    app.click(choose);
    let draft = app.app.settings.colors[0];
    assert_ne!(draft, ACCENT);
    app.click(center + vec2(65., 141.));
    assert!(app.app.picker.is_none());
    assert_eq!(app.app.settings.colors[0], draft);
    app.frame(vec![]);
    app.click(layout.view.left_bottom() + vec2(50., -24.));
    app.click(layout.view.right_bottom() + vec2(-50., -24.));
    assert!(app.app.settings.skeleton && app.app.settings.tracers);
    let inner = layout.controls.shrink(22.);
    app.click(layout.tab(COMBAT).center());
    assert_eq!(app.app.settings.fov, 90.);
    app.click(inner.min + vec2(44., 30.));
    assert!(!app.app.settings.aimbot);
    app.click(inner.min + vec2(8., 106.));
    assert_eq!(app.app.settings.fov, 1.);
    app.click(inner.right_top() + vec2(-8., 106.));
    assert_eq!(app.app.settings.fov, 180.);
    app.click(layout.tab(EXPLOIT).center());
    app.click(inner.min + vec2(30., 103.));
    app.click(inner.min + vec2(30., 175.));
    assert!(app.app.settings.scan && app.app.settings.pulse);
    for i in [COMBAT, VISUALS, OPTIONS, PLAYER] {
        app.click(layout.tab(i).center());
        assert_eq!(app.app.tab, i);
    }
    app.click(inner.min + vec2(8., 190.));
    assert_eq!(app.app.settings.hp, 1.);
    app.click(layout.tab(PROFILES).center());
    assert_eq!(app.app.tab, PROFILES);
    let save = inner.min + vec2(30., 25.);
    app.click(save);
    assert_eq!(app.app.profile_error, None);
    assert_eq!(Settings::load(&path), Some(app.app.settings));
    app.click(save + vec2(0., 132.));
    assert_eq!(app.app.settings, Settings::default());
    app.click(save + vec2(0., 66.));
    assert_eq!(app.app.settings.flags[0], !BOX);
    assert!(app.app.settings.skeleton && app.app.settings.tracers);
    assert_eq!(app.app.settings.fov, 180.);
    std::fs::write(&path, br#"{"fov":220,"speed":0}"#).unwrap();
    let loaded = Settings::load(&path).unwrap();
    assert_eq!(loaded.fov, 180.);
    assert_eq!(loaded.speed, 0.25);
    assert!(!loaded.skeleton && !loaded.tracers);
    std::fs::write(&path, b"{}").unwrap();
    assert_eq!(Settings::load(&path), Some(Settings::default()));
    std::fs::remove_file(path).unwrap();
}
