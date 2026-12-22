//! Todas as coordenadas estão em pontos lógicos e seguem a referência de 1344 × 840.
use crate::{
    motion,
    picker::{Picker, Target},
    preset::*,
    thox::{Panel, Settings, ELEMENTS},
    widgets::*,
};
use egui::{
    pos2, vec2, Color32, CursorIcon, Painter, Pos2, Rect, Sense, Shape, Stroke, StrokeKind, Ui,
    WidgetInfo, WidgetType,
};

pub struct Layout {
    /// Moldura comum que inclui as abas quando PLACEMENT é interna.
    pub frame: Rect,
    pub menu: Rect,
    pub rail: Rect,
    pub view: Rect,
    pub controls: Rect,
    pub extra: Rect,
    dock: usize,
    style: usize,
    inside: bool,
    shape: usize,
}
impl Layout {
    pub fn new(center: Pos2) -> Self {
        Self::arrange(center, STYLE, DOCK, PLACEMENT, TAB_SHAPE)
    }
    pub(crate) fn arrange(
        center: Pos2,
        style: usize,
        dock: usize,
        placement: usize,
        shape: usize,
    ) -> Self {
        let at = |x, y, w, h| area(x, y, w, h).translate(center - pos2(672., 420.));
        let (menu, rail, view, controls, extra) = match style {
            0 => (
                at(180., 80., 1070., 680.),
                at(94., 263., 66., 316.),
                at(542., 181., 352., 509.),
                at(203., 181., 323., 509.),
                at(910., 181., 317., 509.),
            ),
            1 => (
                at(140., 84., 960., 672.),
                at(1120., 217., 84., 406.),
                at(141., 161., 430., 548.),
                at(594., 183., 483., 504.),
                Rect::NOTHING,
            ),
            2 => (
                at(238., 79., 980., 683.),
                at(126., 209., 96., 423.),
                at(769., 176., 428., 517.),
                at(259., 176., 492., 517.),
                Rect::NOTHING,
            ),
            3 => (
                at(196., 67., 586., 706.),
                at(113., 250., 56., 340.),
                at(808., 105., 424., 630.),
                at(221., 226., 536., 479.),
                Rect::NOTHING,
            ),
            _ => (
                at(309., 100., 846., 640.),
                at(190., 275., 105., 290.),
                at(779., 172., 375., 523.),
                at(332., 185., 425., 485.),
                Rect::NOTHING,
            ),
        };
        // Um novo botão conserva o espaçamento e o centro do trilho.
        let rail = rail.expand2(vec2(0., [61., 78., 86., 71., 60.][style] * 0.5));
        let inside = placement == 1;
        let shape = if shape == 0 && (inside || RADIUS == 0) {
            1
        } else {
            shape
        };
        if inside {
            let dock = if dock == 0 {
                if style == 1 {
                    2
                } else {
                    1
                }
            } else {
                dock
            };
            // Em Noctis a prévia passa para dentro do mesmo contorno.
            let body = if style == 3 { menu.union(view) } else { menu };
            let strip = if dock < 3 {
                vec2([72., 88., 108., 72., 112.][style], 0.)
            } else {
                vec2(0., 64.)
            };
            let frame = Rect::from_center_size(center, body.size() + strip);
            let shift = frame.min - body.min
                + if dock == 1 || dock == 3 {
                    strip
                } else {
                    vec2(0., 0.)
                };
            let rail = match dock {
                1 => area(frame.left(), frame.top(), strip.x, frame.height()),
                2 => area(
                    frame.right() - strip.x,
                    frame.top(),
                    strip.x,
                    frame.height(),
                ),
                3 => area(frame.left(), frame.top(), frame.width(), strip.y),
                _ => area(
                    frame.left(),
                    frame.bottom() - strip.y,
                    frame.width(),
                    strip.y,
                ),
            };
            return Self {
                frame,
                menu: menu.translate(shift),
                rail,
                view: view.translate(shift),
                controls: controls.translate(shift),
                extra: extra.translate(shift),
                style,
                dock,
                inside,
                shape,
            };
        }
        if dock != 0 {
            let width = if style == 3 {
                view.right() - menu.left()
            } else {
                menu.width()
            };
            let horizontal = dock >= 3;
            let side = if dock == 1 { 1. } else { -1. };
            let dx = center.x - width / 2. - menu.left()
                + if horizontal {
                    0.
                } else {
                    side * (rail.width() + 20.) / 2.
                };
            let dy = if horizontal {
                if dock == 3 {
                    40.
                } else {
                    -40.
                }
            } else {
                0.
            };
            let shift = vec2(dx, dy);
            let menu = menu.translate(shift);
            let origin = if horizontal {
                pos2(
                    center.x,
                    if dock == 3 {
                        menu.top() - 48.
                    } else {
                        menu.bottom() + 48.
                    },
                )
            } else {
                pos2(center.x - side * (width + 20.) / 2., center.y)
            };
            let rail = Rect::from_center_size(
                origin,
                if horizontal {
                    vec2(724., 64.)
                } else {
                    rail.size()
                },
            );
            return Self {
                frame: menu,
                style,
                dock,
                inside,
                shape,
                menu,
                rail,
                view: view.translate(shift),
                controls: controls.translate(shift),
                extra: extra.translate(shift),
            };
        }
        Self {
            frame: menu,
            style,
            dock: if style == 1 { 2 } else { 1 },
            inside,
            shape,
            menu,
            rail,
            view,
            controls,
            extra,
        }
    }
    pub fn tab(&self, i: usize) -> Rect {
        self.cursor(i as f32)
    }
    pub(crate) fn cursor(&self, index: f32) -> Rect {
        let offset = index - (TABS.len() - 1) as f32 / 2.;
        if self.dock >= 3 {
            return Rect::from_center_size(
                self.rail.center() + vec2(offset * 119., 0.),
                vec2(114., 50.),
            );
        }
        let (w, h, gap) = [
            (48., 48., 13.),
            (66., 68., 10.),
            (96., 79., 7.),
            (56., 56., 15.),
            (105., 50., 10.),
        ][self.style];
        Rect::from_center_size(
            self.rail.center() + vec2(0., offset * (h + gap)),
            vec2(w, h),
        )
    }
    fn tab_label(&self, p: &Painter, r: Rect, i: usize, tint: Color32) {
        let glyph = [3, 0, 1, 5, 6, 4][i];
        if self.dock >= 3 || self.style == 4 {
            icon(p, r.left_center() + vec2(21., 0.), glyph, tint);
            label(p, r.left_center() + vec2(39., 0.), TABS[i], 13., tint);
        } else if matches!(self.style, 1 | 2) {
            icon(p, r.center() - vec2(0., 9.), glyph, tint);
            center(p, r.center() + vec2(0., 16.), TABS[i], 12., tint);
        } else {
            icon(p, r.center(), glyph, tint);
        }
    }

    fn tab_fill(&self, p: &Painter, r: Rect, color: Color32) {
        match self.shape {
            3 => {
                let cut = 9.;
                p.add(Shape::convex_polygon(
                    vec![
                        r.left_top(),
                        r.right_top() - vec2(cut, 0.),
                        r.right_top() + vec2(0., cut),
                        r.right_bottom(),
                        r.left_bottom() + vec2(cut, 0.),
                        r.left_bottom() - vec2(0., cut),
                    ],
                    color,
                    Stroke::NONE,
                ));
            }
            2 => {
                let bar = match self.dock {
                    3 => area(r.left() + 6., r.bottom() - 3., r.width() - 12., 3.),
                    4 => area(r.left() + 6., r.top(), r.width() - 12., 3.),
                    2 => area(r.left(), r.top() + 5., 3., r.height() - 10.),
                    _ => area(r.right() - 3., r.top() + 5., 3., r.height() - 10.),
                };
                p.rect_filled(bar, 0, color);
            }
            _ => {
                let rounding = if self.shape == 1 {
                    0
                } else {
                    [25, 16, 2, 28, 13][self.style]
                };
                p.rect_filled(r, rounding, color);
            }
        }
    }

    fn tabs(&self, ui: &Ui, app: &mut Panel) {
        let p = ui.painter();
        let rail = self.rail;
        if self.inside {
            let (from, to) = match self.dock {
                1 => (rail.right_top(), rail.right_bottom()),
                2 => (rail.left_top(), rail.left_bottom()),
                3 => (rail.left_bottom(), rail.right_bottom()),
                _ => (rail.left_top(), rail.right_top()),
            };
            line(p, from, to, outline());
        } else if self.shape != 0 || self.dock >= 3 || self.style < 2 {
            let rounding = if self.shape != 0 {
                0
            } else if self.dock >= 3 {
                22
            } else {
                32
            };
            p.rect_filled(rail, rounding, card());
            p.rect_stroke(rail, rounding, (1., outline()), StrokeKind::Inside);
        }

        // Os alvos de clique ficam estáticos. Resolva todas as entradas antes de desenhar o seletor.
        let hits: [_; TABS.len()] = std::array::from_fn(|i| {
            let name = TABS[i];
            let r = self.tab(i);
            let hit = ui
                .interact(r, ui.make_persistent_id(("nav", name)), Sense::click())
                .on_hover_cursor(CursorIcon::PointingHand);
            if hit.clicked() {
                app.tab = i;
            }
            if self.shape == 0 && self.style >= 2 {
                self.tab_fill(p, r, card());
            }
            hit
        });
        let selected = motion::position(
            ui,
            ui.make_persistent_id("tab-indicator"),
            app.tab as f32,
            motion::TAB,
        );
        let marker = self.cursor(selected);
        let tint = if self.shape == 2 {
            accent().lerp_to_gamma(INK, 0.18)
        } else {
            accent()
        };
        self.tab_fill(p, marker, tint);
        let on_marker = p.with_clip_rect(marker);
        for (i, hit) in hits.into_iter().enumerate() {
            hit.widget_info(|| {
                WidgetInfo::selected(WidgetType::Button, true, app.tab == i, TABS[i])
            });
            let r = self.tab(i);
            let hover = motion::blend(ui, hit.id.with("hover"), hit.hovered(), motion::HOVER);
            let ink = if self.shape == 2 && app.tab == i {
                INK
            } else {
                MUTED.lerp_to_gamma(INK, hover)
            };
            self.tab_label(p, r, i, ink);
            // Só o trecho que passa sobre o destaque recebe a cor de contraste.
            if self.shape != 2 && r.intersects(marker) {
                self.tab_label(&on_marker, r, i, contrast_ink(tint, INK));
            }
            if hit.has_focus() {
                p.rect_stroke(
                    r.shrink(2.),
                    0,
                    (
                        1.,
                        if marker.contains(r.center()) && self.shape != 2 {
                            contrast_ink(tint, INK)
                        } else {
                            INK
                        },
                    ),
                    StrokeKind::Inside,
                );
            }
            if self.dock < 3 && matches!(self.style, 0 | 3) {
                hit.on_hover_text(TABS[i]);
            }
        }
    }
    fn brand(&self, ui: &Ui) {
        let p = ui.painter();
        let c = self.menu.min + vec2(45., 38.);
        let a = accent().lerp_to_gamma(INK, 0.32);
        match STYLE {
            0 | 2 => {
                let d = if STYLE == 0 { 1. } else { -1. };
                p.add(Shape::line(
                    vec![
                        c + vec2(-17., 13. * d),
                        c - vec2(0., 13. * d),
                        c + vec2(17., 13. * d),
                    ],
                    (7., a),
                ));
                p.add(Shape::convex_polygon(
                    vec![
                        c + vec2(-7., 13. * d),
                        c + vec2(0., 2. * d),
                        c + vec2(7., 13. * d),
                    ],
                    INK,
                    egui::Stroke::NONE,
                ));
            }
            1 => {
                for i in 0..3 {
                    p.add(Shape::line(
                        (0..30)
                            .map(|k| {
                                c + vec2(
                                    k as f32 - 15.,
                                    (i as f32 - 1.) * 6. + (k as f32 * 0.13 + 1.3).sin() * 6.,
                                )
                            })
                            .collect(),
                        (4., a),
                    ));
                }
            }
            3 => {
                p.circle_filled(c, 17., a);
                p.circle_filled(c + vec2(7., -5.), 14., panel());
                icon(p, c + vec2(8., -4.), 0, INK);
            }
            _ => {
                p.add(Shape::closed_line(
                    vec![
                        c - vec2(14., 0.),
                        c - vec2(0., 14.),
                        c + vec2(14., 0.),
                        c + vec2(0., 14.),
                    ],
                    (5., a),
                ));
            }
        }
        label(p, c + vec2(29., 0.), BRAND, 22., INK);
    }
    pub fn chrome(&self, ui: &Ui, app: &mut Panel) {
        let p = ui.painter();
        let m = self.menu;
        tile(p, self.frame, if self.inside { 0 } else { 22 }, panel());
        let header = area(m.left(), m.top(), m.width(), 77.);
        let top = header.left_bottom();
        let bottom = m.bottom() - 48.;
        line(p, top, header.right_bottom(), outline());
        line(
            p,
            pos2(m.left(), bottom),
            pos2(m.right(), bottom),
            outline(),
        );
        line(
            p,
            m.left_top() + vec2(30., 0.),
            m.left_top() + vec2(165., 0.),
            if self.dock == 3 && self.inside {
                outline()
            } else {
                accent()
            },
        );
        self.brand(ui);
        let profile = area(m.right() - 146., m.top() + 20., 122., 36.);
        if button(ui, profile, "Principal", app.tab == PROFILES) {
            app.tab = PROFILES;
        }
        if button(
            ui,
            profile.translate(vec2(-134., 0.)),
            "Configurar",
            app.tab == OPTIONS,
        ) {
            app.tab = OPTIONS;
        }
        self.tabs(ui, app);
        let title = if STYLE == 3 {
            m.min + vec2(25., 117.)
        } else {
            m.min + vec2(198., 38.)
        };
        label(
            p,
            title,
            TABS[app.tab],
            if STYLE == 3 { 26. } else { 19. },
            INK,
        );
        if button(
            ui,
            area(m.right() - 152., bottom + 8., 128., 32.),
            "INS   Ocultar menu",
            false,
        ) {
            app.hidden = true;
        }
    }
    pub fn reticle(&self, ui: &Ui, s: &mut Settings) {
        let r = self.extra;
        tile(ui.painter(), r, 15, card());
        heading(ui, r, "Mira");
        let row = |i: usize| {
            area(
                r.left() + 18.,
                r.top() + 75. + i as f32 * 84.,
                r.width() - 36.,
                68.,
            )
        };
        toggle(ui, row(0), "Ponto central", &mut s.dot, s.motion);
        toggle(ui, row(1), "Hastes", &mut s.cross, s.motion);
        slider(ui, row(2), "Tamanho", &mut s.length, 1., 12., 1., " px");
        slider(ui, row(3), "Espaçamento", &mut s.gap, 0., 10., 1., " px");
    }
    pub fn appearance(&self, ui: &Ui, s: &mut Settings, picker: &mut Option<Picker>) {
        let r = self.extra;
        let row = |y, h| area(r.left() + 15., r.top() + y, r.width() - 30., h);
        let upper = area(r.left(), r.top(), r.width(), 248.);
        let lower = area(r.left(), r.top() + 264., r.width(), r.height() - 264.);
        tile(ui.painter(), upper, 15, card());
        heading(ui, upper, "ESP Box");
        box_style(ui, row(58., 42.), s);
        slider(
            ui,
            row(105., 64.),
            "Espessura",
            &mut s.weight,
            1.,
            4.,
            0.5,
            " px",
        );
        slider(
            ui,
            row(176., 64.),
            "Opacidade",
            &mut s.opacity,
            0.,
            100.,
            1.,
            "%",
        );
        tile(ui.painter(), lower, 15, card());
        heading(ui, lower, "Indicadores");
        for k in 5..8 {
            element(ui, row(322. + (k - 5) as f32 * 59., 59.), s, k, picker);
        }
    }
    pub fn visuals(&self, ui: &Ui, app: &mut Panel) {
        let mut r = self.controls;
        let p = ui.painter();
        let s = &mut app.settings;
        if STYLE == 1 {
            let mut part = app.sub;
            segments(
                ui,
                area(r.left(), r.top(), r.width(), 46.),
                &["Jogadores", "Aparência", "Equipamento"],
                &mut part,
            );
            app.sub = part;
            r.min.y += 61.;
            if part == 1 {
                appearance(ui, r, s);
                return;
            }
            if part == 2 {
                tile(p, r, 15, card());
                heading(ui, r, "Equipamento");
                for (i, k) in [3, 5, 7].iter().copied().enumerate() {
                    element(
                        ui,
                        area(
                            r.left() + 16.,
                            r.top() + 65. + i as f32 * 72.,
                            r.width() - 32.,
                            62.,
                        ),
                        s,
                        k,
                        &mut app.picker,
                    );
                }
                return;
            }
        }
        if STYLE == 2 {
            let group = area(r.left(), r.top(), r.width(), 276.);
            tile(p, group, 2, card());
            heading(ui, group, "ESP DE JOGADORES");
            team_cycle(ui, area(r.right() - 150., r.top() + 11., 130., 34.), s);
            for i in 0..6 {
                let cell = area(
                    r.left() + 18. + (i % 2) as f32 * 233.,
                    r.top() + 75. + (i / 2) as f32 * 64.,
                    221.,
                    55.,
                );
                tile(p, cell, 2, panel().lerp_to_gamma(accent(), 0.05));
                if i == 0 {
                    toggle(ui, cell.shrink(12.), "Ativar ESP", &mut s.enabled, s.motion);
                } else {
                    element(ui, cell.shrink(9.), s, i - 1, &mut app.picker);
                }
            }
            r.min.y += 292.;
            appearance(ui, r, s);
            return;
        }
        if STYLE == 4 {
            toggle(
                ui,
                area(r.left(), r.top(), r.width(), 40.),
                "ESP",
                &mut s.enabled,
                s.motion,
            );
            label(p, r.min + vec2(0., 60.), "Exibir para", 14., INK);
            team_cycle(ui, area(r.right() - 130., r.top() + 44., 130., 32.), s);
            for (j, k) in [0, 1, 2, 3, 4, 7].into_iter().enumerate() {
                let cell = area(
                    r.left() + (j % 2) as f32 * 217.,
                    r.top() + 91. + (j / 2) as f32 * 79.,
                    208.,
                    70.,
                );
                tile(p, cell, 12, card());
                label(p, cell.min + vec2(14., 19.), ELEMENTS[k], 14., INK);
                tone(
                    ui,
                    area(cell.left() + 7., cell.top() + 35., 30., 30.),
                    ELEMENTS[k],
                    s.colors[k],
                    &mut app.picker,
                    Target::Element(k),
                );
                toggle(
                    ui,
                    area(cell.right() - 56., cell.top() + 31., 42., 36.),
                    ELEMENTS[k],
                    &mut s.flags[k],
                    s.motion,
                );
            }
            r.min.y += 343.;
            appearance(ui, r, s);
            return;
        }
        if STYLE == 3 {
            segments(
                ui,
                area(self.menu.right() - 292., self.menu.top() + 97., 266., 40.),
                &["Inimigos", "Aliados", "Todos"],
                &mut s.team,
            );
            let mut style = r;
            style.min.y += 315.;
            appearance(ui, style, s);
            r.max.y = r.min.y + 302.;
        }
        tile(p, r, 16, card());
        heading(ui, r, "ESP de jogadores");
        toggle(
            ui,
            area(r.right() - 57., r.top() + 5., 40., 44.),
            "Ativar ESP",
            &mut s.enabled,
            s.motion,
        );
        let mut top = r.top() + 58.;
        if STYLE == 0 {
            segments(
                ui,
                area(r.left() + 18., top + 10., r.width() - 36., 39.),
                &["Inimigos", "Aliados", "Todos"],
                &mut s.team,
            );
            top += 62.;
        }
        if STYLE == 1 {
            label(p, pos2(r.left() + 20., top + 32.), "Exibir para", 14., INK);
            team_cycle(ui, area(r.right() - 152., top + 15., 132., 34.), s);
            top += 65.;
        }
        let n = 5;
        let h = (r.bottom() - top - 8.) / n as f32;
        for k in 0..n {
            element(
                ui,
                area(r.left() + 18., top + h * k as f32, r.width() - 36., h),
                s,
                k,
                &mut app.picker,
            );
        }
    }
}
fn heading(ui: &Ui, r: Rect, text: &str) {
    let p = ui.painter();
    icon(
        p,
        r.min + vec2(28., 28.),
        4,
        accent().lerp_to_gamma(INK, 0.4),
    );
    label(p, r.min + vec2(49., 28.), text, 16., INK);
    line(
        p,
        r.min + vec2(0., 55.),
        r.right_top() + vec2(0., 55.),
        outline(),
    );
}
fn segments(ui: &Ui, r: Rect, names: &[&str], selected: &mut usize) {
    tile(ui.painter(), r, 10, panel());
    let width = (r.width() - 6.) / names.len() as f32;
    for (i, name) in names.iter().enumerate() {
        let hit = area(
            r.left() + 3. + i as f32 * width,
            r.top() + 4.,
            width - 3.,
            r.height() - 8.,
        );
        if button(ui, hit, name, i == *selected) {
            *selected = i;
        }
    }
}
fn team_cycle(ui: &Ui, r: Rect, s: &mut Settings) {
    if button(ui, r, ["Inimigos", "Aliados", "Todos"][s.team], false) {
        s.team = (s.team + 1) % 3;
    }
}
fn element(ui: &Ui, r: Rect, s: &mut Settings, k: usize, picker: &mut Option<Picker>) {
    let p = ui.painter();
    let name = ELEMENTS[k];
    let mut control = r;
    let mut chip = area(r.right() - 68., r.center().y - 15., 30., 30.);
    if STYLE == 1 || STYLE == 2 {
        let width = if STYLE == 1 { 88. } else { 32. };
        chip = area(r.right() - width, r.center().y - 15., width, 30.);
        control.max.x = r.left() + 40.;
        label(p, r.left_center() + vec2(43., 0.), name, 14., INK);
    } else {
        control.min.x = r.right() - 40.;
        label(p, r.left_center() + vec2(27., 0.), name, 14., INK);
        icon(
            p,
            r.left_center() + vec2(9., 0.),
            [0, 3, 4, 2, 1, 3, 0, 4][k],
            MUTED,
        );
    }
    tone(ui, chip, name, s.colors[k], picker, Target::Element(k));
    toggle(ui, control, name, &mut s.flags[k], s.motion);
    if STYLE != 2 {
        line(
            p,
            r.left_bottom(),
            r.right_bottom(),
            outline().gamma_multiply(0.44),
        );
    }
}
fn box_style(ui: &Ui, r: Rect, s: &mut Settings) {
    label(ui.painter(), r.left_center(), "Estilo da caixa", 14., INK);
    if button(
        ui,
        area(r.right() - 120., r.center().y - 16., 120., 32.),
        if s.full { "2D" } else { "Cantos" },
        false,
    ) {
        s.full = !s.full;
    }
}
fn appearance(ui: &Ui, r: Rect, s: &mut Settings) {
    if STYLE != 4 {
        tile(ui.painter(), r, 16, card());
    }
    heading(ui, r, "Aparência");
    box_style(
        ui,
        area(r.left() + 18., r.top() + 55., r.width() - 36., 42.),
        s,
    );
    slider(
        ui,
        area(
            r.left() + 10.,
            r.top() + 99.,
            r.width() - 20.,
            r.height().clamp(143., 160.) - 99.,
        ),
        "Espessura",
        &mut s.weight,
        1.,
        4.,
        0.5,
        " px",
    );
    if r.height() > 207. {
        slider(
            ui,
            area(r.left() + 10., r.top() + 157., r.width() - 20., 58.),
            "Opacidade",
            &mut s.opacity,
            0.,
            100.,
            1.,
            "%",
        );
    }
}
