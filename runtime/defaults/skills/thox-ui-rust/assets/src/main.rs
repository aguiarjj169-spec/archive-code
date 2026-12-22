#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

mod layouts;
mod motion;
mod picker;
mod preset;
mod preview;
mod thox;
mod widgets;

impl eframe::App for thox::Panel {
    fn update(&mut self, ctx: &egui::Context, _: &mut eframe::Frame) {
        egui::CentralPanel::default()
            .frame(egui::Frame::NONE.fill(thox::BACKGROUND))
            .show(ctx, |ui| self.show(ui));
    }
}

fn main() -> eframe::Result<()> {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1344., 840.])
            .with_min_inner_size([1180., if preset::DOCK >= 3 { 810. } else { 732. }]),
        ..Default::default()
    };
    eframe::run_native(
        preset::BRAND,
        options,
        Box::new(|_| Ok(Box::new(thox::Panel::default()))),
    )
}
#[cfg(test)]
mod tests;
