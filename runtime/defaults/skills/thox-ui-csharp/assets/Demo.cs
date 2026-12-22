using System;
using System.Windows;
using System.Windows.Media;

namespace Thox
{
    internal static class Demo
    {
        [STAThread]
        static void Main()
        {
            var app = new Application();
            var view = new ThoxView();
            var window = new Window {
                Content = view, Title = Preset.Brand,
                Background = new SolidColorBrush(Color.FromRgb(4, 5, 10)),
                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Width = Math.Min(1360, SystemParameters.WorkArea.Width),
                Height = Math.Min(880, SystemParameters.WorkArea.Height),
                MinWidth = 800, MinHeight = 550
            };
            window.Closing += delegate { view.Flush(); };
            app.Run(window);
        }
    }
}
