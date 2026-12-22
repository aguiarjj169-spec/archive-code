//! Transições locais. Cada ID guarda a posição no início da última mudança.
use egui::{Id, Ui};

pub const HOVER: f64 = 0.12;
pub const SWITCH: f64 = 0.16;
pub const TAB: f64 = 0.20;
pub const MENU: f64 = 0.22;

#[derive(Clone, Copy)]
struct Tween {
    from: f32,
    to: f32,
    start: f64,
    pass: u64,
}

impl Tween {
    fn fixed(value: f32, now: f64, pass: u64) -> Self {
        Self {
            from: value,
            to: value,
            start: now,
            pass,
        }
    }

    fn sample(&mut self, now: f64, pass: u64, target: f32, duration: f64) -> f32 {
        // Um controle ausente no quadro anterior precisa refletir o perfil atual.
        if duration <= 0. || pass > self.pass + 1 {
            *self = Self::fixed(target, now, pass);
            return target;
        }
        self.pass = pass;
        let u = ((now - self.start) / duration).clamp(0., 1.) as f32;
        let ease = u * u * (3. - 2. * u);
        let value = if u >= 1. {
            self.to
        } else {
            self.from + (self.to - self.from) * ease
        };
        if self.to != target {
            self.from = value;
            self.to = target;
            self.start = now;
        }
        value
    }
}

/// Use um identificador próprio para cada propriedade do componente.
pub fn blend(ui: &Ui, id: Id, active: bool, seconds: f64) -> f32 {
    position(ui, id, u8::from(active) as f32, seconds)
}

/// Uma única posição contínua para o indicador, inclusive entre abas não adjacentes.
pub fn position(ui: &Ui, id: Id, target: f32, seconds: f64) -> f32 {
    let now = ui.input(|i| i.time);
    let pass = ui.ctx().cumulative_pass_nr();
    let duration = if ui.style().animation_time <= 0. {
        0.
    } else {
        seconds
    };
    let value = ui.data_mut(|data| {
        let curve = data.get_temp_mut_or_insert_with(id, || Tween::fixed(target, now, pass));
        curve.sample(now, pass, target, duration)
    });
    if value != target {
        ui.ctx().request_repaint();
    }
    value
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reverse_then_stop() {
        let mut tween = Tween::fixed(0., 0., 0);
        assert_eq!(tween.sample(0., 1, 1., SWITCH), 0.);
        let half = tween.sample(0.08, 2, 1., SWITCH);
        assert!((half - 0.5).abs() < 0.001);
        assert_eq!(tween.sample(0.08, 3, 0., SWITCH), half);
        let back = tween.sample(0.12, 4, 0., SWITCH);
        assert!(back > 0. && back < half);
        assert_eq!(tween.sample(0.12, 5, 1., 0.), 1.);
        assert_eq!(tween.sample(0.13, 6, 1., SWITCH), 1.);
        assert_eq!(tween.sample(0.14, 10, 0., SWITCH), 0.);
    }

    #[test]
    fn one_selector_changes_direction() {
        let mut tween = Tween::fixed(2., 0., 0);
        assert_eq!(tween.sample(0., 1, 5., TAB), 2.);
        let mid = tween.sample(TAB * 0.5, 2, 5., TAB);
        assert_eq!(mid, 3.5);
        assert_eq!(tween.sample(TAB * 0.5, 3, 0., TAB), mid);
        assert_eq!(tween.sample(TAB, 4, 0., TAB), 1.75);
        assert_eq!(tween.sample(TAB, 5, 4., 0.), 4.);
    }
}
