// Archive Code Setup - instalador do Archive Code (OpenCode modificado + Auto WARP).
// Compilado por tools/build-setup.cjs com o csc.exe do .NET Framework 4.x (C# 5).
// Uso: ArchiveCode-Setup.exe [/dir=<pasta>] [/silent] [/no-shortcuts] [/no-warp] [/no-launch] [/wait-pid=<pid>] [/log=<arquivo>]
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Archive Code Setup")]
[assembly: AssemblyProduct("Archive Code")]
[assembly: AssemblyDescription("Instalador do Archive Code: OpenCode modificado + Auto WARP")]
[assembly: AssemblyCompany("Archive Code")]
[assembly: AssemblyVersion("2.11.0.0")]
[assembly: AssemblyFileVersion("2.11.0.0")]
[assembly: AssemblyInformationalVersion("2.11.0")]

namespace ArchiveSetup
{
    internal sealed class SetupOptions
    {
        public string InstallDir;
        public bool Silent;
        public bool NoShortcuts;
        public bool NoWarp;
        public bool NoLaunch;
        public string LogFile;
        public int WaitPid;
    }

    internal static class Program
    {
        public const string Version = "2.11.0";
        public const string ResourceName = "payload.zip";
        public const string WarpMsiUrl = "https://1111-releases.cloudflareclient.com/windows/Cloudflare_WARP_Release-x64.msi";

        [STAThread]
        private static int Main(string[] args)
        {
            SetupOptions options;
            try
            {
                options = ParseArgs(args);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("erro: " + ex.Message);
                return 2;
            }

            if (options.Silent)
            {
                try
                {
                    Installer.Run(options, delegate(int percent, string text)
                    {
                        if (options.LogFile != null && percent >= 0) LogLine(options.LogFile, "progresso " + percent + "%");
                        if (options.LogFile != null && percent < 0 && text != null) LogLine(options.LogFile, text);
                    });
                    if (options.LogFile != null) LogLine(options.LogFile, "resultado=ok");
                    return 0;
                }
                catch (Exception ex)
                {
                    if (options.LogFile != null) LogLine(options.LogFile, "resultado=erro " + ex.Message);
                    Console.Error.WriteLine("erro: " + ex.Message);
                    return 1;
                }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (SetupForm form = new SetupForm(options))
            {
                Application.Run(form);
                return form.ExitCode;
            }
        }

        private static SetupOptions ParseArgs(string[] args)
        {
            string defaultDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "ArchiveOpencode");
            SetupOptions o = new SetupOptions();
            o.InstallDir = defaultDir;
            foreach (string raw in args)
            {
                if (string.IsNullOrEmpty(raw)) continue;
                string a = raw.Trim().Trim('"');
                if (a.Equals("/silent", StringComparison.OrdinalIgnoreCase) || a.Equals("--silent", StringComparison.OrdinalIgnoreCase)) o.Silent = true;
                else if (a.Equals("/no-shortcuts", StringComparison.OrdinalIgnoreCase)) o.NoShortcuts = true;
                else if (a.Equals("/no-warp", StringComparison.OrdinalIgnoreCase)) o.NoWarp = true;
                else if (a.Equals("/no-launch", StringComparison.OrdinalIgnoreCase)) o.NoLaunch = true;
                else if (a.StartsWith("/dir=", StringComparison.OrdinalIgnoreCase)) o.InstallDir = a.Substring(5).Trim('"');
                else if (a.StartsWith("--dir=", StringComparison.OrdinalIgnoreCase)) o.InstallDir = a.Substring(6).Trim('"');
                else if (a.StartsWith("/log=", StringComparison.OrdinalIgnoreCase)) o.LogFile = a.Substring(5).Trim('"');
                else if (a.StartsWith("/wait-pid=", StringComparison.OrdinalIgnoreCase))
                {
                    int pid;
                    if (!int.TryParse(a.Substring(10).Trim('"'), out pid) || pid <= 0) throw new ArgumentException("pid invalido em " + raw);
                    o.WaitPid = pid;
                }
                else throw new ArgumentException("argumento desconhecido: " + raw);
            }
            if (string.IsNullOrWhiteSpace(o.InstallDir)) throw new ArgumentException("diretorio de instalacao vazio");
            return o;
        }

        internal static void LogLine(string file, string line)
        {
            if (string.IsNullOrEmpty(file)) return;
            try
            {
                string dir = Path.GetDirectoryName(Path.GetFullPath(file));
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                File.AppendAllText(file, line + Environment.NewLine, System.Text.Encoding.UTF8);
            }
            catch { }
        }
    }

    internal static class Installer
    {
        private static readonly string[] RequiredFiles = new string[]
        {
            "electron\\ArchiveCode.exe",
            "electron\\resources\\opencode-cli.exe",
            "runtime\\node.exe",
            "runtime\\warp.cjs",
            "runtime\\screen-stream.cjs",
            "runtime\\archive-mcp.cjs",
            "runtime\\archive-skills.cjs",
            "runtime\\plugins\\archive-agents-control.js",
            "runtime\\defaults\\agents\\master.md",
            "runtime\\defaults\\agents\\analisador.md",
            "runtime\\defaults\\agents\\roteirista.md",
            "runtime\\defaults\\agents\\pesquisador.md",
            "runtime\\defaults\\agents\\diretor-criativo.md",
            "runtime\\defaults\\agents\\storyboard.md",
            "runtime\\defaults\\agents\\prompt-visual.md",
            "runtime\\defaults\\agents\\gerador-imagens.md",
            "runtime\\defaults\\agents\\animador.md",
            "runtime\\defaults\\agents\\locutor.md",
            "runtime\\defaults\\agents\\trilha-sonora.md",
            "runtime\\defaults\\agents\\editor-video.md",
            "runtime\\defaults\\agents\\legendas.md",
            "runtime\\defaults\\agents\\renderizador.md",
            "runtime\\defaults\\agents\\publicador.md",
            "runtime\\defaults\\agents\\programador.md",
            "runtime\\defaults\\agents\\designer-ui.md",
            "runtime\\defaults\\agents\\redator.md",
            "runtime\\defaults\\agents\\revisor.md",
            "runtime\\defaults\\agents\\seguranca-re.md",
            "runtime\\defaults\\skills\\computer-use\\SKILL.md",
            "uninstall.exe"
        };

        // Chave em HKCU (instalacao por usuario) exibida em Aplicativos / Programas e Recursos.
        internal const string UninstallKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\ArchiveCode";

        private static string Mb(long bytes)
        {
            return (bytes / (1024.0 * 1024.0)).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + " MB";
        }

        public static void Run(SetupOptions options, Action<int, string> progress)
        {
            string installDir = Path.GetFullPath(options.InstallDir).TrimEnd('\\', '/');
            if (File.Exists(installDir)) throw new InvalidOperationException("O destino e um arquivo: " + installDir);
            Directory.CreateDirectory(installDir);

            string root = Path.GetPathRoot(installDir);
            if (string.IsNullOrEmpty(root)) throw new InvalidOperationException("Destino sem unidade: " + installDir);

            long total = 0;
            using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream(Program.ResourceName))
            {
                if (resource == null) throw new InvalidOperationException("Payload ausente no instalador (payload.zip).");
                using (ZipArchive zip = new ZipArchive(resource, ZipArchiveMode.Read, false))
                {
                    int fileCount = 0;
                    foreach (ZipArchiveEntry entry in zip.Entries)
                    {
                        if (entry.FullName.EndsWith("/", StringComparison.Ordinal)) continue;
                        total += entry.Length;
                        fileCount++;
                    }
                    long required = total + 96L * 1024 * 1024;
                    long available = new DriveInfo(root).AvailableFreeSpace;
                    if (available < required)
                    {
                        throw new InvalidOperationException("Espaco insuficiente em " + root + ": livre " + Mb(available) + ", necessario " + Mb(required) + ".");
                    }

                    progress(-1, "Preparando " + installDir + "...");
                    WaitForPid(options.WaitPid, progress);
                    StopRunning(installDir, progress);
                    progress(0, "Extraindo " + fileCount + " arquivos (" + Mb(total) + ")...");

                    long done = 0;
                    int lastPercent = -1;
                    int lastTick = 0;
                    foreach (ZipArchiveEntry entry in zip.Entries)
                    {
                        string name = entry.FullName.Replace('/', '\\');
                        string dest = Path.GetFullPath(Path.Combine(installDir, name));
                        if (!dest.StartsWith(installDir + "\\", StringComparison.OrdinalIgnoreCase))
                        {
                            throw new InvalidOperationException("Entrada invalida no payload: " + entry.FullName);
                        }
                        if (name.EndsWith("\\", StringComparison.Ordinal))
                        {
                            Directory.CreateDirectory(dest);
                            continue;
                        }
                        string parent = Path.GetDirectoryName(dest);
                        if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
                        if (File.Exists(dest)) File.SetAttributes(dest, FileAttributes.Normal);
                        entry.ExtractToFile(dest, true);
                        done += entry.Length;
                        int percent = total > 0 ? (int)(done * 100L / total) : 100;
                        int tick = Environment.TickCount;
                        if (percent != lastPercent && (tick - lastTick > 150 || percent == 100))
                        {
                            lastPercent = percent;
                            lastTick = tick;
                            progress(percent, "Extraindo... " + percent + "% (" + Mb(done) + " de " + Mb(total) + ")");
                        }
                    }
                    if (lastPercent != 100) progress(100, "Extraindo... 100% (" + Mb(total) + " de " + Mb(total) + ")");
                }
            }

            foreach (string rel in RequiredFiles)
            {
                string file = Path.Combine(installDir, rel);
                if (!File.Exists(file)) throw new InvalidOperationException("Instalacao incompleta: arquivo ausente " + rel);
            }

            List<string> notes = new List<string>();
            if (options.NoShortcuts)
            {
                notes.Add("Atalhos: ignorados (/no-shortcuts)");
            }
            else
            {
                try
                {
                    CreateShortcuts(installDir);
                    notes.Add("Atalhos: Area de Trabalho e Menu Iniciar");
                }
                catch (Exception ex)
                {
                    notes.Add("Atalhos: falha (" + ex.Message + ")");
                }
            }

            notes.Add(RegisterUninstall(installDir, total));

            if (options.NoWarp)
            {
                notes.Add("WARP: verificacao ignorada (/no-warp)");
            }
            else
            {
                notes.Add(EnsureWarp(progress));
            }

            progress(100, "Instalado em " + installDir + " (" + Mb(new DriveInfo(root).AvailableFreeSpace) + " livres)");
            foreach (string note in notes)
            {
                progress(-1, note);
                if (options.LogFile != null) Program.LogLine(options.LogFile, "nota " + note);
            }
            if (options.LogFile != null)
            {
                Program.LogLine(options.LogFile, "instalacao=" + installDir);
                Program.LogLine(options.LogFile, "versoes=" + Program.Version);
                Program.LogLine(options.LogFile, "notas=" + string.Join(" | ", notes.ToArray()));
            }
        }

        // O atualizador automatico inicia o instalador com /wait-pid=<pid do app>; espera o app
        // fechar sozinho antes de encerrar qualquer processo remanescente da instalacao.
        private static void WaitForPid(int pid, Action<int, string> progress)
        {
            if (pid <= 0) return;
            try
            {
                Process p = Process.GetProcessById(pid);
                progress(-1, "Aguardando o Archive Code fechar para atualizar...");
                if (!p.WaitForExit(20000))
                {
                    try { p.Kill(); p.WaitForExit(5000); } catch { }
                }
                p.Dispose();
                System.Threading.Thread.Sleep(700);
            }
            catch { }
        }

        private static void StopRunning(string installDir, Action<int, string> progress)
        {
            string prefix = installDir + "\\";
            // O motor CLI se copia para %APPDATA%\ai.archive.desktop\cli\<versao> e roda de la,
            // e os MCPs sao node.exe filhos segurando runtime\node.exe. Feche todos antes de extrair.
            string cliPrefix = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "ai.archive.desktop", "cli") + "\\";
            string[] names = new string[] { "ArchiveCode", "opencode-cli", "whisper-cli", "node" };
            bool announced = false;
            foreach (string name in names)
            {
                Process[] processes;
                try { processes = Process.GetProcessesByName(name); }
                catch { continue; }
                foreach (Process p in processes)
                {
                    string path = null;
                    try { path = p.MainModule.FileName; } catch { path = null; }
                    if (path == null) continue;
                    bool inInstall = path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase);
                    bool ownCli = name == "opencode-cli" && path.StartsWith(cliPrefix, StringComparison.OrdinalIgnoreCase);
                    if (!inInstall && !ownCli) continue;
                    if (!announced)
                    {
                        progress(-1, "Fechando Archive Code em execucao (" + installDir + ")...");
                        announced = true;
                    }
                    try
                    {
                        if (name == "ArchiveCode")
                        {
                            p.CloseMainWindow();
                            if (!p.WaitForExit(2500)) p.Kill();
                        }
                        else
                        {
                            p.Kill();
                        }
                        p.WaitForExit(5000);
                    }
                    catch { }
                    finally { try { p.Dispose(); } catch { } }
                }
            }
            if (announced) System.Threading.Thread.Sleep(800);
        }

        private static void CreateShortcuts(string installDir)
        {
            string wscript = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "wscript.exe");
            string vbs = Path.Combine(installDir, "shortcuts", "ArchiveCode.vbs");
            string icon = Path.Combine(installDir, "shortcuts", "icon.ico") + ",0";
            if (!File.Exists(vbs) || !File.Exists(wscript)) throw new InvalidOperationException("launcher ausente em shortcuts");
            string[] targets = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Archive Code.lnk"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Archive Code.lnk")
            };
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) throw new InvalidOperationException("WScript.Shell indisponivel");
            object shell = Activator.CreateInstance(shellType);
            foreach (string lnk in targets)
            {
                object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnk });
                Type t = shortcut.GetType();
                t.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { wscript });
                t.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { "\"" + vbs + "\"" });
                t.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { installDir });
                t.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { icon });
                t.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { "Archive Code" });
                t.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, new object[0]);
            }
        }

        // Grava a entrada de desinstalacao em HKCU: Aplicativos e Programas e Recursos
        // listam "Archive Code" e chamam uninstall.exe.
        private static string RegisterUninstall(string installDir, long installedBytes)
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(UninstallKeyPath))
                {
                    if (key == null) return "Registro: chave de desinstalacao indisponivel";
                    string uninstaller = Path.Combine(installDir, "uninstall.exe");
                    key.SetValue("DisplayName", "Archive Code", RegistryValueKind.String);
                    key.SetValue("DisplayVersion", Program.Version, RegistryValueKind.String);
                    key.SetValue("Publisher", "Archive Code", RegistryValueKind.String);
                    key.SetValue("Comments", "OpenCode modificado + Auto WARP, visao em tempo real e ditado local", RegistryValueKind.String);
                    key.SetValue("InstallLocation", installDir, RegistryValueKind.String);
                    key.SetValue("DisplayIcon", Path.Combine(installDir, "shortcuts", "icon.ico") + ",0", RegistryValueKind.String);
                    key.SetValue("UninstallString", "\"" + uninstaller + "\"", RegistryValueKind.String);
                    key.SetValue("QuietUninstallString", "\"" + uninstaller + "\" /silent", RegistryValueKind.String);
                    key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd", CultureInfo.InvariantCulture), RegistryValueKind.String);
                    key.SetValue("EstimatedSize", (int)Math.Min(int.MaxValue, Math.Max(1024L, installedBytes / 1024L)), RegistryValueKind.DWord);
                    key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                    key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                    key.SetValue("URLInfoAbout", "https://github.com/aguiarjj169-spec/archive-code", RegistryValueKind.String);
                }
                return "Registro: Archive Code listado em Aplicativos/Programas e Recursos";
            }
            catch (Exception ex)
            {
                return "Registro: falha ao criar entrada de desinstalacao (" + ex.Message + ")";
            }
        }

        private static string EnsureWarp(Action<int, string> progress)
        {
            string cli = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Cloudflare", "Cloudflare WARP", "warp-cli.exe");
            if (File.Exists(cli)) return "WARP: cliente Cloudflare WARP ja instalado";
            progress(-1, "Cloudflare WARP ausente; baixando o cliente oficial...");
            string msi = Path.Combine(Path.GetTempPath(), "Cloudflare_WARP_Release-x64.msi");
            try
            {
                ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;
                using (WebClient client = new WebClient())
                {
                    client.Headers.Add("User-Agent", "ArchiveCodeSetup/" + Program.Version);
                    client.DownloadFile(Program.WarpMsiUrl, msi);
                }
                if (!File.Exists(msi) || new FileInfo(msi).Length < 1024 * 1024) return "WARP: download invalido; instale o Cloudflare WARP manualmente";
                progress(-1, "Instalando Cloudflare WARP (msiexec /qn)...");
                ProcessStartInfo psi = new ProcessStartInfo("msiexec.exe", "/i \"" + msi + "\" /qn /norestart");
                // Setup roda sem admin: o MSI por maquina pede elevacao so aqui; recusar nao falha a instalacao.
                psi.UseShellExecute = true;
                psi.Verb = "runas";
                using (Process p = Process.Start(psi))
                {
                    if (!p.WaitForExit(600000))
                    {
                        try { p.Kill(); } catch { }
                        return "WARP: instalacao do MSI excedeu 10 minutos";
                    }
                }
                return File.Exists(cli) ? "WARP: cliente instalado agora (ative o Auto WARP na barra do app)" : "WARP: MSI executado, warp-cli.exe nao encontrado; instale manualmente";
            }
            catch (System.ComponentModel.Win32Exception ex)
            {
                if (ex.NativeErrorCode == 1223) return "WARP: elevacao cancelada; instale o Cloudflare WARP manualmente";
                return "WARP: falha ao instalar (" + ex.Message + "); instale o Cloudflare WARP manualmente";
            }
            catch (Exception ex)
            {
                return "WARP: falha ao instalar (" + ex.Message + "); instale o Cloudflare WARP manualmente";
            }
            finally
            {
                try { if (File.Exists(msi)) File.Delete(msi); } catch { }
            }
        }
    }

    internal sealed class SetupForm : Form
    {
        private readonly SetupOptions options;
        private readonly Label titleLabel;
        private readonly Label subLabel;
        private readonly Label statusLabel;
        private readonly ProgressBar bar;
        private readonly Button openButton;
        private readonly Button closeButton;
        private readonly List<string> notes = new List<string>();
        private bool finished;
        private bool success;
        private string errorMessage = "";
        private int exitCode = 1;

        public int ExitCode { get { return exitCode; } }

        public SetupForm(SetupOptions options)
        {
            this.options = options;
            Text = "Archive Code Setup";
            Font = new Font("Segoe UI", 9F, FontStyle.Regular, GraphicsUnit.Point);
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(600, 230);
            BackColor = Color.FromArgb(20, 22, 27);
            ForeColor = Color.FromArgb(232, 235, 240);

            titleLabel = new Label();
            titleLabel.Text = "Archive Code";
            titleLabel.Font = new Font("Segoe UI", 16F, FontStyle.Bold, GraphicsUnit.Point);
            titleLabel.ForeColor = Color.FromArgb(240, 243, 248);
            titleLabel.AutoSize = true;
            titleLabel.Location = new Point(24, 20);
            Controls.Add(titleLabel);

            subLabel = new Label();
            subLabel.Text = "OpenCode modificado + Auto WARP, visao em tempo real e ditado local - v" + Program.Version;
            subLabel.ForeColor = Color.FromArgb(160, 168, 180);
            subLabel.AutoSize = false;
            subLabel.Location = new Point(26, 56);
            subLabel.Size = new Size(550, 20);
            Controls.Add(subLabel);

            statusLabel = new Label();
            statusLabel.Text = "Iniciando...";
            statusLabel.AutoEllipsis = true;
            statusLabel.AutoSize = false;
            statusLabel.Location = new Point(26, 92);
            statusLabel.Size = new Size(548, 40);
            Controls.Add(statusLabel);

            bar = new ProgressBar();
            bar.Location = new Point(26, 136);
            bar.Size = new Size(548, 18);
            bar.Minimum = 0;
            bar.Maximum = 100;
            bar.Style = ProgressBarStyle.Continuous;
            Controls.Add(bar);

            openButton = new Button();
            openButton.Text = "Abrir Archive Code";
            openButton.Location = new Point(330, 178);
            openButton.Size = new Size(150, 30);
            openButton.Visible = false;
            openButton.Enabled = false;
            openButton.Click += delegate
            {
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo(Path.Combine(options.InstallDir, "electron", "ArchiveCode.exe"));
                    psi.UseShellExecute = true;
                    psi.WorkingDirectory = Path.Combine(options.InstallDir, "electron");
                    Process.Start(psi);
                }
                catch (Exception ex)
                {
                    MessageBox.Show(this, "Nao foi possivel abrir o Archive Code: " + ex.Message, "Archive Code Setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                }
                Close();
            };
            Controls.Add(openButton);

            closeButton = new Button();
            closeButton.Text = "Fechar";
            closeButton.Location = new Point(490, 178);
            closeButton.Size = new Size(84, 30);
            closeButton.Enabled = false;
            closeButton.Click += delegate { Close(); };
            Controls.Add(closeButton);
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            Task.Factory.StartNew(delegate
            {
                try
                {
                    Installer.Run(options, Report);
                    success = true;
                }
                catch (Exception ex)
                {
                    errorMessage = ex.Message;
                }
                try { BeginInvoke(new Action(Finish)); } catch { }
            });
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!finished && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                return;
            }
            base.OnFormClosing(e);
        }

        private void Report(int percent, string text)
        {
            if (IsDisposed) return;
            try { BeginInvoke(new Action<int, string>(ApplyProgress), percent, text); } catch { }
        }

        private void ApplyProgress(int percent, string text)
        {
            if (IsDisposed) return;
            if (percent >= 0) bar.Value = Math.Max(0, Math.Min(100, percent));
            if (text == null) return;
            if (percent < 0 && (text.StartsWith("WARP:", StringComparison.Ordinal) || text.StartsWith("Atalhos:", StringComparison.Ordinal)))
            {
                notes.Add(text);
                statusLabel.Text = text;
                return;
            }
            statusLabel.Text = text;
        }

        private void Finish()
        {
            finished = true;
            closeButton.Enabled = true;
            if (success)
            {
                exitCode = 0;
                bar.Value = 100;
                string summary = "Instalado com sucesso em " + options.InstallDir;
                statusLabel.Text = summary + (notes.Count > 0 ? " | " + string.Join(" | ", notes.ToArray()) : "");
                if (!options.NoLaunch)
                {
                    openButton.Visible = true;
                    openButton.Enabled = true;
                }
            }
            else
            {
                exitCode = 1;
                statusLabel.Text = "Falha: " + errorMessage;
                MessageBox.Show(this, "A instalacao falhou:\n\n" + errorMessage, "Archive Code Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }
}
