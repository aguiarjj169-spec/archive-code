// Archive Code Uninstall - remove a instalacao por usuario do Archive Code.
// Compilado por tools/build-setup.cjs com o csc.exe do .NET Framework 4.x (C# 5).
// Uso: uninstall.exe [/silent] [/purge]
//   /silent  sem janelas (codigo 0 = removido, 1 = falha)
//   /purge   remove tambem os dados do usuario (%APPDATA%\ai.archive.desktop e %USERPROFILE%\.config\archive)
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Archive Code Uninstall")]
[assembly: AssemblyProduct("Archive Code")]
[assembly: AssemblyCompany("Archive Code")]
[assembly: AssemblyDescription("Desinstalador do Archive Code")]
[assembly: AssemblyVersion("2.5.4.0")]
[assembly: AssemblyFileVersion("2.5.4.0")]
[assembly: AssemblyInformationalVersion("2.5.4")]

namespace ArchiveUninstall
{
    internal static class Program
    {
        private const string UninstallKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\ArchiveCode";

        [STAThread]
        private static int Main(string[] args)
        {
            bool silent = false;
            bool purge = false;
            bool cleanup = false;
            bool gui = false;
            string cleanupDir = null;
            int cleanupPid = 0;
            for (int i = 0; i < args.Length; i++)
            {
                string a = (args[i] ?? "").Trim().Trim('"');
                if (a.Equals("/silent", StringComparison.OrdinalIgnoreCase) || a.Equals("--silent", StringComparison.OrdinalIgnoreCase)) silent = true;
                else if (a.Equals("/purge", StringComparison.OrdinalIgnoreCase) || a.Equals("--purge", StringComparison.OrdinalIgnoreCase)) purge = true;
                else if (a.Equals("/gui", StringComparison.OrdinalIgnoreCase)) gui = true;
                else if (a.Equals("/cleanup", StringComparison.OrdinalIgnoreCase))
                {
                    if (i + 2 >= args.Length) return Fail("argumentos de /cleanup ausentes", silent);
                    cleanup = true;
                    cleanupDir = (args[++i] ?? "").Trim().Trim('"');
                    int.TryParse(args[++i], out cleanupPid);
                }
            }

            try
            {
                if (cleanup) return Cleanup(cleanupDir, cleanupPid, purge, gui && !silent);

                string self = Assembly.GetExecutingAssembly().Location;
                string dir = Path.GetDirectoryName(Path.GetFullPath(self)).TrimEnd('\\', '/');
                if (!IsInstallDir(dir)) return Fail("uninstall.exe precisa estar na pasta de instalacao do Archive Code: " + dir, silent);

                if (!silent)
                {
                    DialogResult confirm = MessageBox.Show(
                        "Remover o Archive Code de:\n" + dir + "\n\nO programa, os atalhos e o registro de desinstalacao serao removidos.",
                        "Archive Code", MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2);
                    if (confirm != DialogResult.Yes) return 0;
                    DialogResult data = MessageBox.Show(
                        "Remover tambem os dados e configuracoes do usuario?\n\n" + AppProfileDir() + "\n" + ConfigDir() +
                        "\n\nIsso apaga conversas, configuracoes, skills e jailbreaks do usuario.",
                        "Archive Code", MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2);
                    purge = data == DialogResult.Yes;
                }

                StopRunning(dir);
                RemoveShortcuts();
                RemoveUninstallEntry();

                // A copia em %TEMP% espera este processo sair e apaga a pasta de instalacao.
                string temp = Path.Combine(Path.GetTempPath(), "ArchiveCode-Uninstall-" + Guid.NewGuid().ToString("N") + ".exe");
                File.Copy(self, temp, true);
                string cleanupArgs = "/cleanup \"" + dir + "\" " + Process.GetCurrentProcess().Id +
                                     (purge ? " /purge" : "") + (silent ? " /silent" : " /gui");
                ProcessStartInfo psi = new ProcessStartInfo(temp, cleanupArgs);
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                Process.Start(psi);
                return 0;
            }
            catch (Exception ex)
            {
                return Fail("Falha ao desinstalar: " + ex.Message, silent);
            }
        }

        private static int Cleanup(string dir, int pid, bool purge, bool showGui)
        {
            if (!IsInstallDir(dir)) return Fail("Pasta de instalacao invalida: " + dir, !showGui);
            if (pid > 0)
            {
                try
                {
                    Process original = Process.GetProcessById(pid);
                    original.WaitForExit(15000);
                }
                catch { }
            }
            Thread.Sleep(400);

            bool ok = DeleteDirectory(dir);
            RemoveShortcuts();
            RemoveUninstallEntry();
            if (purge)
            {
                DeleteUserDirectory(AppProfileDir(), "ai.archive.desktop");
                DeleteUserDirectory(ConfigDir(), "archive");
            }

            if (showGui)
            {
                string message = ok
                    ? "Archive Code removido."
                    : "Archive Code removido, mas alguns arquivos nao puderam ser apagados de:\n" + dir + "\n\nFeche os programas que estejam usando a pasta e apague-a manualmente.";
                MessageBox.Show(message, "Archive Code", MessageBoxButtons.OK, ok ? MessageBoxIcon.Information : MessageBoxIcon.Warning);
            }
            SelfDelete();
            return ok ? 0 : 1;
        }

        private static bool IsInstallDir(string dir)
        {
            if (string.IsNullOrEmpty(dir)) return false;
            try
            {
                string full = Path.GetFullPath(dir);
                string root = Path.GetPathRoot(full);
                if (string.IsNullOrEmpty(root)) return false;
                if (full.TrimEnd('\\', '/').Equals(root.TrimEnd('\\', '/'), StringComparison.OrdinalIgnoreCase)) return false;
                return File.Exists(Path.Combine(full, "electron", "ArchiveCode.exe"));
            }
            catch { return false; }
        }

        private static void StopRunning(string installDir)
        {
            string prefix = Path.GetFullPath(installDir).TrimEnd('\\', '/') + "\\";
            // O motor CLI roda da copia em %APPDATA%\ai.archive.desktop\cli\<versao> e os MCPs
            // sao node.exe filhos usando runtime\node.exe; feche os dois grupos.
            string cliPrefix = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "ai.archive.desktop", "cli") + "\\";
            string[] names = new string[] { "ArchiveCode", "opencode-cli", "whisper-cli", "node" };
            foreach (string name in names)
            {
                Process[] processes;
                try { processes = Process.GetProcessesByName(name); }
                catch { continue; }
                foreach (Process p in processes)
                {
                    try
                    {
                        string path = null;
                        try { path = p.MainModule.FileName; } catch { path = null; }
                        if (path == null) continue;
                        bool inInstall = path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase);
                        bool ownCli = name == "opencode-cli" && path.StartsWith(cliPrefix, StringComparison.OrdinalIgnoreCase);
                        if (!inInstall && !ownCli) continue;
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
            Thread.Sleep(600);
        }

        private static void RemoveShortcuts()
        {
            string[] folders = new string[]
            {
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                Environment.GetFolderPath(Environment.SpecialFolder.Programs)
            };
            foreach (string folder in folders)
            {
                if (string.IsNullOrEmpty(folder)) continue;
                try
                {
                    string lnk = Path.Combine(folder, "Archive Code.lnk");
                    if (File.Exists(lnk)) File.Delete(lnk);
                }
                catch { }
            }
        }

        private static void RemoveUninstallEntry()
        {
            try { Registry.CurrentUser.DeleteSubKeyTree(UninstallKeyPath, false); } catch { }
        }

        private static string AppProfileDir()
        {
            string appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
            return string.IsNullOrEmpty(appData) ? null : Path.Combine(appData, "ai.archive.desktop");
        }

        private static string ConfigDir()
        {
            string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            return string.IsNullOrEmpty(home) ? null : Path.Combine(home, ".config", "archive");
        }

        private static void DeleteUserDirectory(string dir, string expectedLeaf)
        {
            if (string.IsNullOrEmpty(dir)) return;
            try
            {
                string full = Path.GetFullPath(dir).TrimEnd('\\', '/');
                if (!Path.GetFileName(full).Equals(expectedLeaf, StringComparison.OrdinalIgnoreCase)) return;
                DeleteDirectory(full);
            }
            catch { }
        }

        private static bool DeleteDirectory(string dir)
        {
            if (string.IsNullOrEmpty(dir)) return false;
            string full;
            try
            {
                full = Path.GetFullPath(dir).TrimEnd('\\', '/');
            }
            catch { return false; }
            string root = Path.GetPathRoot(full);
            if (string.IsNullOrEmpty(root)) return false;
            if (full.Equals(root.TrimEnd('\\', '/'), StringComparison.OrdinalIgnoreCase)) return false;
            for (int attempt = 0; attempt < 40; attempt++)
            {
                if (!Directory.Exists(full)) return true;
                try
                {
                    foreach (string file in Directory.GetFiles(full, "*", SearchOption.AllDirectories))
                    {
                        try { File.SetAttributes(file, FileAttributes.Normal); } catch { }
                    }
                    Directory.Delete(full, true);
                    return true;
                }
                catch { Thread.Sleep(250); }
            }
            return !Directory.Exists(full);
        }

        private static void SelfDelete()
        {
            try
            {
                string self = Assembly.GetExecutingAssembly().Location;
                ProcessStartInfo psi = new ProcessStartInfo("cmd.exe", "/c ping -n 2 127.0.0.1 >nul & del /f /q \"" + self + "\"");
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                Process.Start(psi);
            }
            catch { }
        }

        private static int Fail(string message, bool silent)
        {
            if (!silent) MessageBox.Show(message, "Archive Code", MessageBoxButtons.OK, MessageBoxIcon.Error);
            else
            {
                try { File.AppendAllText(Path.Combine(Path.GetTempPath(), "ArchiveCode-uninstall.log"), DateTime.Now.ToString("s") + " " + message + Environment.NewLine); } catch { }
            }
            return 1;
        }
    }
}
