# Archive Code - Computer Use (controle de tela, mouse, teclado, janelas e UI Automation)
# Uso: powershell -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File computer-use.ps1 -Action <acao> -ArgsB64 <json-base64>
# Saida: um unico objeto JSON no stdout. Erros voltam como { "ok": false, "error": "..." }.
param(
  [Parameter(Mandatory = $true)][string]$Action,
  [string]$ArgsB64 = ''
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

$script:Params = @{}
if ($ArgsB64 -and $ArgsB64.Trim()) {
  $json = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($ArgsB64))
  if ($json.Trim()) {
    $parsed = $json | ConvertFrom-Json
    foreach ($p in $parsed.PSObject.Properties) { $script:Params[$p.Name] = $p.Value }
  }
}

function Get-Param([string]$name, $default = $null) {
  if ($script:Params.ContainsKey($name) -and $null -ne $script:Params[$name]) { return $script:Params[$name] }
  return $default
}

Add-Type -ReferencedAssemblies System.Drawing, System.Windows.Forms -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class ArchiveNative
{
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
    [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Explicit)] public struct INPUTUNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public INPUTUNION u; }

    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int n);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] public static extern uint SendInput(uint n, INPUT[] inputs, int size);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder sb, int max);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr SetActiveWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr SetFocus(IntPtr h);
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool attach);
    [DllImport("user32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern void SwitchToThisWindow(IntPtr h, bool altTab);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint code, uint mapType);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int index);

    public const uint INPUT_MOUSE = 0;
    public const uint INPUT_KEYBOARD = 1;
    public const uint KEYEVENTF_KEYUP = 0x0002;
    public const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    public const uint KEYEVENTF_UNICODE = 0x0004;
    public const uint KEYEVENTF_SCANCODE = 0x0008;
    public const uint MOUSEEVENTF_MOVE = 0x0001;
    public const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    public const uint MOUSEEVENTF_LEFTUP = 0x0004;
    public const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
    public const uint MOUSEEVENTF_RIGHTUP = 0x0010;
    public const uint MOUSEEVENTF_MIDDLEDOWN = 0x0020;
    public const uint MOUSEEVENTF_MIDDLEUP = 0x0040;
    public const uint MOUSEEVENTF_WHEEL = 0x0800;
    public const uint MOUSEEVENTF_ABSOLUTE = 0x8000;
    public const uint MOUSEEVENTF_VIRTUALDESK = 0x4000;

    public static void MakeDpiAware()
    {
        try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; } catch { }
        try { SetProcessDPIAware(); } catch { }
    }

    public static int VirtualX { get { return GetSystemMetrics(76); } }
    public static int VirtualY { get { return GetSystemMetrics(77); } }
    public static int VirtualW { get { return GetSystemMetrics(78); } }
    public static int VirtualH { get { return GetSystemMetrics(79); } }

    public static bool Send(INPUT[] list)
    {
        if (list == null || list.Length == 0) return true;
        uint sent = SendInput((uint)list.Length, list, Marshal.SizeOf(typeof(INPUT)));
        return sent == (uint)list.Length;
    }

    public static INPUT MouseInput(uint flags, int dx, int dy, uint data)
    {
        INPUT i = new INPUT();
        i.type = INPUT_MOUSE;
        i.u.mi.dx = dx; i.u.mi.dy = dy; i.u.mi.dwFlags = flags; i.u.mi.mouseData = data;
        return i;
    }

    public static INPUT KeyInput(ushort vk, ushort scan, uint flags)
    {
        INPUT i = new INPUT();
        i.type = INPUT_KEYBOARD;
        i.u.ki.wVk = vk; i.u.ki.wScan = scan; i.u.ki.dwFlags = flags;
        return i;
    }

    public static void NormalizeAbs(int x, int y, out int nx, out int ny)
    {
        int vx = VirtualX, vy = VirtualY, vw = VirtualW, vh = VirtualH;
        if (vw <= 1) vw = 2;
        if (vh <= 1) vh = 2;
        nx = (int)Math.Round((x - vx) * 65535.0 / (vw - 1));
        ny = (int)Math.Round((y - vy) * 65535.0 / (vh - 1));
    }

    static readonly Random Rng = new Random();
    static readonly object RngLock = new object();
    public static int Rand(int min, int max) { lock (RngLock) { return Rng.Next(min, max); } }
    public static double RandDouble() { lock (RngLock) { return Rng.NextDouble(); } }

    public static bool MouseMoveAbs(int x, int y)
    {
        int nx, ny;
        NormalizeAbs(x, y, out nx, out ny);
        INPUT[] list = new INPUT[] { MouseInput(MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK, nx, ny, 0) };
        bool ok = Send(list);
        SetCursorPos(x, y);
        return ok;
    }

    // Movimento humano: curva de Bezier com ponto de controle deslocado, ease-in-out,
    // micro-jitter decrescente e pausas variaveis por passo (reduz assinatura de bot).
    public static bool MouseMoveHuman(int x, int y)
    {
        POINT start;
        GetCursorPos(out start);
        double dx = x - start.X, dy = y - start.Y;
        double dist = Math.Sqrt(dx * dx + dy * dy);
        if (dist < 2.5) { MouseMoveAbs(x, y); return true; }
        double nx = -dy / dist, ny = dx / dist;
        double bend = (RandDouble() - 0.5) * Math.Min(0.35 * dist, 160.0);
        double cx = (start.X + x) / 2.0 + nx * bend;
        double cy = (start.Y + y) / 2.0 + ny * bend;
        int steps = (int)Math.Max(8, Math.Min(42, dist / 18.0 + Rand(2, 8)));
        for (int s = 1; s <= steps; s++)
        {
            double t = (double)s / steps;
            double e = t < 0.5 ? 2 * t * t : 1 - Math.Pow(-2 * t + 2, 2) / 2;
            double jitter = (1 - t) * 1.2;
            double bx = (1 - e) * (1 - e) * start.X + 2 * (1 - e) * e * cx + e * e * x;
            double by = (1 - e) * (1 - e) * start.Y + 2 * (1 - e) * e * cy + e * e * y;
            int px = (int)Math.Round(bx + (RandDouble() - 0.5) * jitter);
            int py = (int)Math.Round(by + (RandDouble() - 0.5) * jitter);
            MouseMoveAbs(px, py);
            Thread.Sleep(Rand(6, 15));
        }
        MouseMoveAbs(x, y);
        return true;
    }

    public static bool ClickAt(int x, int y, string button, int count, int intervalMs)
    {
        return ClickAt(x, y, button, count, intervalMs, false);
    }

    public static bool ClickAt(int x, int y, string button, int count, int intervalMs, bool human)
    {
        if (human) MouseMoveHuman(x, y); else MouseMoveAbs(x, y);
        Thread.Sleep(human ? Rand(35, 95) : 25);
        uint down = MOUSEEVENTF_LEFTDOWN, up = MOUSEEVENTF_LEFTUP;
        string b = (button ?? "left").ToLowerInvariant();
        if (b == "right") { down = MOUSEEVENTF_RIGHTDOWN; up = MOUSEEVENTF_RIGHTUP; }
        else if (b == "middle") { down = MOUSEEVENTF_MIDDLEDOWN; up = MOUSEEVENTF_MIDDLEUP; }
        for (int n = 0; n < count; n++)
        {
            Send(new INPUT[] { MouseInput(down, 0, 0, 0) });
            Thread.Sleep(human ? Rand(45, 105) : 30);
            Send(new INPUT[] { MouseInput(up, 0, 0, 0) });
            if (n < count - 1) Thread.Sleep(Math.Max(20, intervalMs) + (human ? Rand(0, 45) : 0));
        }
        return true;
    }

    public static void ScrollAt(int x, int y, int notches)
    {
        ScrollAt(x, y, notches, false);
    }

    public static void ScrollAt(int x, int y, int notches, bool human)
    {
        if (x >= 0 || y >= 0) { if (human) MouseMoveHuman(x, y); else MouseMoveAbs(x, y); Thread.Sleep(human ? Rand(25, 70) : 25); }
        int step = notches > 0 ? 120 : -120;
        int total = Math.Abs(notches);
        for (int n = 0; n < total; n++)
        {
            Send(new INPUT[] { MouseInput(MOUSEEVENTF_WHEEL, 0, 0, unchecked((uint)step)) });
            Thread.Sleep(human ? Rand(35, 85) : 35);
        }
    }

    public static void Drag(int x1, int y1, int x2, int y2, string button, int durationMs)
    {
        Drag(x1, y1, x2, y2, button, durationMs, false);
    }

    public static void Drag(int x1, int y1, int x2, int y2, string button, int durationMs, bool human)
    {
        uint down = MOUSEEVENTF_LEFTDOWN, up = MOUSEEVENTF_LEFTUP;
        string b = (button ?? "left").ToLowerInvariant();
        if (b == "right") { down = MOUSEEVENTF_RIGHTDOWN; up = MOUSEEVENTF_RIGHTUP; }
        else if (b == "middle") { down = MOUSEEVENTF_MIDDLEDOWN; up = MOUSEEVENTF_MIDDLEUP; }
        if (human) MouseMoveHuman(x1, y1); else MouseMoveAbs(x1, y1);
        Thread.Sleep(human ? Rand(45, 110) : 60);
        Send(new INPUT[] { MouseInput(down, 0, 0, 0) });
        int steps = Math.Max(8, Math.Min(60, durationMs / (human ? 14 : 16)));
        for (int s = 1; s <= steps; s++)
        {
            double t = (double)s / steps;
            double e = human ? (t < 0.5 ? 2 * t * t : 1 - Math.Pow(-2 * t + 2, 2) / 2) : t;
            double jx = human ? (RandDouble() - 0.5) * 1.5 : 0;
            double jy = human ? (RandDouble() - 0.5) * 1.5 : 0;
            int cx = (int)Math.Round(x1 + (x2 - x1) * e + jx);
            int cy = (int)Math.Round(y1 + (y2 - y1) * e + jy);
            MouseMoveAbs(cx, cy);
            Thread.Sleep(human ? Rand(9, 19) : 12);
        }
        Thread.Sleep(human ? Rand(35, 90) : 50);
        Send(new INPUT[] { MouseInput(up, 0, 0, 0) });
    }

    public static void SendUnicodeChar(char ch)
    {
        Send(new INPUT[] { KeyInput(0, ch, KEYEVENTF_UNICODE) });
        Send(new INPUT[] { KeyInput(0, ch, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP) });
    }

    public static void KeyVk(ushort vk, bool down, bool extended)
    {
        uint flags = down ? 0u : KEYEVENTF_KEYUP;
        if (extended) flags |= KEYEVENTF_EXTENDEDKEY;
        Send(new INPUT[] { KeyInput(vk, 0, flags) });
    }

    public static void KeyScan(ushort vk, bool down, bool extended)
    {
        ushort scan = (ushort)MapVirtualKey(vk, 0);
        uint flags = KEYEVENTF_SCANCODE | (down ? 0u : KEYEVENTF_KEYUP);
        if (extended) flags |= KEYEVENTF_EXTENDEDKEY;
        Send(new INPUT[] { KeyInput(0, scan, flags) });
    }

    public static bool Focus(IntPtr hwnd)
    {
        if (!IsWindow(hwnd)) return false;
        if (IsIconic(hwnd)) ShowWindow(hwnd, 9);
        if (GetForegroundWindow() == hwnd) return true;
        uint fgPid;
        uint fgThread = GetWindowThreadProcessId(GetForegroundWindow(), out fgPid);
        uint targetPid;
        uint targetThread = GetWindowThreadProcessId(hwnd, out targetPid);
        uint current = GetCurrentThreadId();
        bool a1 = false, a2 = false;
        try { a1 = AttachThreadInput(current, fgThread, true); } catch { }
        try { a2 = AttachThreadInput(current, targetThread, true); } catch { }
        // Um toque de ALT libera o SetForegroundWindow quando o chamador nao esta em primeiro plano.
        KeyVk(0x12, true, false); KeyVk(0x12, false, false);
        ShowWindow(hwnd, 5);
        BringWindowToTop(hwnd);
        SwitchToThisWindow(hwnd, true);
        SetForegroundWindow(hwnd);
        SetActiveWindow(hwnd);
        try { SetFocus(hwnd); } catch { }
        Thread.Sleep(120);
        if (a1) AttachThreadInput(current, fgThread, false);
        if (a2) AttachThreadInput(current, targetThread, false);
        return GetForegroundWindow() == hwnd;
    }

    public static string WindowTitle(IntPtr h)
    {
        int len = GetWindowTextLength(h);
        if (len <= 0) return "";
        StringBuilder sb = new StringBuilder(len + 2);
        GetWindowText(h, sb, sb.Capacity);
        return sb.ToString();
    }

    public static string ProcessName(uint pid)
    {
        try { return Process.GetProcessById((int)pid).ProcessName; } catch { return ""; }
    }

    public static RECT WindowBounds(IntPtr h)
    {
        RECT r;
        try
        {
            if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) == 0 && r.Right > r.Left && r.Bottom > r.Top) return r;
        }
        catch { }
        GetWindowRect(h, out r);
        return r;
    }

    public static List<IntPtr> TopWindows()
    {
        List<IntPtr> list = new List<IntPtr>();
        EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            if (IsWindowVisible(h) && GetWindowTextLength(h) > 0) list.Add(h);
            return true;
        }, IntPtr.Zero);
        return list;
    }

    public static void CaptureToFile(int x, int y, int w, int h, string path)
    {
        if (w <= 0 || h <= 0) throw new Exception("Regiao de captura vazia.");
        using (Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(bmp))
        {
            g.CopyFromScreen(x, y, 0, 0, new Size(w, h), CopyPixelOperation.SourceCopy);
            bmp.Save(path, ImageFormat.Png);
        }
    }

    public static void CaptureWindowPrint(IntPtr hwnd, string path)
    {
        RECT r = WindowBounds(hwnd);
        int w = Math.Max(1, r.Right - r.Left), h = Math.Max(1, r.Bottom - r.Top);
        using (Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb))
        {
            using (Graphics g = Graphics.FromImage(bmp))
            {
                IntPtr hdc = g.GetHdc();
                try { PrintWindow(hwnd, hdc, 2); } finally { g.ReleaseHdc(hdc); }
            }
            bmp.Save(path, ImageFormat.Png);
        }
    }

    public static void ScaleImage(string src, string dst, double scale)
    {
        using (Bitmap input = new Bitmap(src))
        {
            int w = Math.Max(1, (int)Math.Round(input.Width * scale));
            int h = Math.Max(1, (int)Math.Round(input.Height * scale));
            using (Bitmap output = new Bitmap(w, h, PixelFormat.Format32bppArgb))
            using (Graphics g = Graphics.FromImage(output))
            {
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
                g.DrawImage(input, 0, 0, w, h);
                output.Save(dst, ImageFormat.Png);
            }
        }
    }
}
'@ | Out-Null

[ArchiveNative]::MakeDpiAware() | Out-Null

# ------------------------------------------------------------------ helpers

function Get-WindowInfo([IntPtr]$hwnd) {
  if ($hwnd -eq [IntPtr]::Zero -or -not [ArchiveNative]::IsWindow($hwnd)) { return $null }
  $pidValue = [uint32]0
  [ArchiveNative]::GetWindowThreadProcessId($hwnd, [ref]$pidValue) | Out-Null
  $rect = [ArchiveNative]::WindowBounds($hwnd)
  $fg = [ArchiveNative]::GetForegroundWindow()
  return [ordered]@{
    hwnd       = $hwnd.ToInt64()
    pid        = [int]$pidValue
    process    = [ArchiveNative]::ProcessName($pidValue)
    title      = [ArchiveNative]::WindowTitle($hwnd)
    rect       = [ordered]@{ x = $rect.Left; y = $rect.Top; width = ($rect.Right - $rect.Left); height = ($rect.Bottom - $rect.Top) }
    minimized  = [ArchiveNative]::IsIconic($hwnd)
    maximized  = [ArchiveNative]::IsZoomed($hwnd)
    foreground = ($fg -eq $hwnd)
  }
}

function Resolve-Window {
  $hwndRaw = Get-Param 'hwnd' $null
  if ($null -ne $hwndRaw -and "$hwndRaw" -ne '') {
    $h = [IntPtr][int64]$hwndRaw
    if ([ArchiveNative]::IsWindow($h)) { return $h }
  }
  $pidRaw = Get-Param 'pid' $null
  $titleRaw = Get-Param 'title' $null
  $candidates = @()
  $fg = [ArchiveNative]::GetForegroundWindow()
  foreach ($h in ([ArchiveNative]::TopWindows())) {
    if ($null -ne $pidRaw -and [int]$pidRaw -gt 0) {
      $p = [uint32]0; [ArchiveNative]::GetWindowThreadProcessId($h, [ref]$p) | Out-Null
      if ([int]$p -ne [int]$pidRaw) { continue }
    }
    if ($titleRaw) {
      $t = [ArchiveNative]::WindowTitle($h)
      if ($t -notmatch [string]$titleRaw) { continue }
    }
    $candidates += $h
  }
  if ($candidates.Count -eq 0) { return [IntPtr]::Zero }
  if ($candidates -contains $fg -and $titleRaw) { return $fg }
  return $candidates[0]
}

function Get-KeyTable {
  $k = @{
    'enter' = 0x0D; 'return' = 0x0D; 'tab' = 0x09; 'esc' = 0x1B; 'escape' = 0x1B; 'space' = 0x20; 'backspace' = 0x08; 'bksp' = 0x08
    'delete' = 0x2E; 'del' = 0x2E; 'insert' = 0x2D; 'ins' = 0x2D; 'home' = 0x24; 'end' = 0x23; 'pageup' = 0x21; 'pgup' = 0x21; 'pagedown' = 0x22; 'pgdn' = 0x22
    'left' = 0x25; 'up' = 0x26; 'right' = 0x27; 'down' = 0x28; 'capslock' = 0x14; 'caps' = 0x14; 'numlock' = 0x90; 'scrolllock' = 0x91
    'printscreen' = 0x2C; 'prtsc' = 0x2C; 'pause' = 0x13; 'win' = 0x5B; 'lwin' = 0x5B; 'rwin' = 0x5C; 'alt' = 0x12; 'menu' = 0x12; 'ctrl' = 0x11; 'control' = 0x11; 'shift' = 0x10
    'multiply' = 0x6A; 'add' = 0x6B; 'subtract' = 0x6D; 'decimal' = 0x6E; 'divide' = 0x6F
    'volumeup' = 0xAF; 'volumedown' = 0xAE; 'volumemute' = 0xAD; 'medianext' = 0xB0; 'mediaprev' = 0xB1; 'mediastop' = 0xB2; 'mediaplaypause' = 0xB3
    ';' = 0xBA; '=' = 0xBB; ',' = 0xBC; '-' = 0xBD; '.' = 0xBE; '/' = 0xBF; '`' = 0xC0; '[' = 0xDB; '\' = 0xDC; ']' = 0xDD; "'" = 0xDE
    'plus' = 0xBB; 'minus' = 0xBD; 'comma' = 0xBC; 'period' = 0xBE; 'slash' = 0xBF; 'backslash' = 0xDC; 'semicolon' = 0xBA; 'quote' = 0xDE
    'backtick' = 0xC0; 'grave' = 0xC0; 'leftbracket' = 0xDB; 'rightbracket' = 0xDD
  }
  for ($i = 1; $i -le 24; $i++) { $k["f$i"] = 0x6F + $i }
  for ($i = 0; $i -le 9; $i++) { $k["numpad$i"] = 0x60 + $i }
  for ($c = 97; $c -le 122; $c++) { $k[[string][char]$c] = [int][char]([string][char]$c).ToUpper()[0] }
  for ($c = 48; $c -le 57; $c++) { $k[[string][char]$c] = $c }
  return $k
}

$script:KeyTable = Get-KeyTable
$script:ExtendedVk = @(0x21,0x22,0x23,0x24,0x25,0x26,0x27,0x28,0x2D,0x2E,0x90,0x2C,0x5B,0x5C,0x6F,0xA3,0xA5)

function ConvertTo-KeyList($keys) {
  if ($null -eq $keys) { return @() }
  if ($keys -is [string]) {
    if ($keys -match '\+') { return @($keys -split '\+' | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }
    return @($keys.Trim())
  }
  return @($keys | ForEach-Object { [string]$_ })
}

function Resolve-Vk([string]$name) {
  $key = $name.Trim().ToLowerInvariant()
  if (-not $script:KeyTable.ContainsKey($key)) { throw "Tecla desconhecida: '$name'. Use nomes como a-z, 0-9, f1-f24, enter, esc, tab, space, direcionais, ctrl, alt, shift, win." }
  return [uint16]$script:KeyTable[$key]
}

function Test-Extended([uint16]$vk) { return ($script:ExtendedVk -contains [int]$vk) }

# ------------------------------------------------------------------ acoes

function Invoke-Action {
  switch ($Action) {
    'info' {
      $fg = [ArchiveNative]::GetForegroundWindow()
      $cursor = New-Object ArchiveNative+POINT
      [ArchiveNative]::GetCursorPos([ref]$cursor) | Out-Null
      $monitors = @()
      foreach ($s in [System.Windows.Forms.Screen]::AllScreens) {
        $monitors += [ordered]@{ device = $s.DeviceName; primary = $s.Primary; x = $s.Bounds.X; y = $s.Bounds.Y; width = $s.Bounds.Width; height = $s.Bounds.Height }
      }
      $primary = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
      return [ordered]@{
        ok         = $true
        screen     = [ordered]@{ x = [ArchiveNative]::VirtualX; y = [ArchiveNative]::VirtualY; width = [ArchiveNative]::VirtualW; height = [ArchiveNative]::VirtualH }
        primary    = [ordered]@{ x = $primary.X; y = $primary.Y; width = $primary.Width; height = $primary.Height }
        monitors   = $monitors
        dpiAware   = $true
        cursor     = [ordered]@{ x = $cursor.X; y = $cursor.Y }
        foreground = (Get-WindowInfo $fg)
        interactive = [Environment]::UserInteractive
        powershell = $PSVersionTable.PSVersion.ToString()
      }
    }
    'window_list' {
      $fg = [ArchiveNative]::GetForegroundWindow()
      $items = @()
      foreach ($h in ([ArchiveNative]::TopWindows())) {
        if ([ArchiveNative]::WindowTitle($h).Length -eq 0) { continue }
        $items += (Get-WindowInfo $h)
      }
      $items = @($items | Sort-Object @{ Expression = { if ($_.foreground) { 0 } else { 1 } } }, @{ Expression = { $_.process } }, @{ Expression = { $_.title } })
      $limit = [int](Get-Param 'limit' 80)
      if ($limit -gt 0 -and $items.Count -gt $limit) { $items = @($items[0..($limit - 1)]) }
      return [ordered]@{ ok = $true; count = $items.Count; windows = $items }
    }
    'window_focus' {
      $h = Resolve-Window
      if ($h -eq [IntPtr]::Zero) { throw 'Janela nao encontrada. Use window_list para ver hwnd, pid e titulo.' }
      $ok = [ArchiveNative]::Focus($h)
      Start-Sleep -Milliseconds 150
      $info = Get-WindowInfo $h
      return [ordered]@{ ok = $true; focused = [bool]$info.foreground; requested = $ok; window = $info }
    }
    'window_action' {
      $h = Resolve-Window
      if ($h -eq [IntPtr]::Zero) { throw 'Janela nao encontrada. Use window_list para ver hwnd, pid e titulo.' }
      $what = [string](Get-Param 'action' 'restore')
      switch ($what) {
        'minimize' { [ArchiveNative]::ShowWindow($h, 6) | Out-Null }
        'maximize' { [ArchiveNative]::ShowWindow($h, 3) | Out-Null }
        'restore'  { [ArchiveNative]::ShowWindow($h, 9) | Out-Null }
        'close'    { [ArchiveNative]::PostMessage($h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null }
        default    { throw "Acao de janela invalida: $what (use minimize, maximize, restore ou close)." }
      }
      $wait = [int](Get-Param 'waitMs' 350)
      if ($wait -gt 0) { Start-Sleep -Milliseconds $wait }
      if ($what -eq 'close' -and -not [ArchiveNative]::IsWindow($h)) { return [ordered]@{ ok = $true; action = $what; closed = $true } }
      return [ordered]@{ ok = $true; action = $what; window = (Get-WindowInfo $h) }
    }
    'screenshot' {
      $mode = [string](Get-Param 'mode' 'screen')
      $outPath = [string](Get-Param 'path' '')
      $tempDir = [System.IO.Path]::GetTempPath()
      $archiveDir = Join-Path $tempDir 'archive-computer-use'
      if (-not (Test-Path $archiveDir)) { New-Item -ItemType Directory -Path $archiveDir -Force | Out-Null }
      if (-not $outPath) {
        $outPath = Join-Path $archiveDir ('screen-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.png')
      } else {
        $parent = Split-Path -Parent $outPath
        if ($parent -and -not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
      }
      $source = ''
      if ($mode -eq 'window' -or (Get-Param 'hwnd' $null) -or (Get-Param 'pid' $null) -or (Get-Param 'title' $null)) {
        $h = Resolve-Window
        if ($h -eq [IntPtr]::Zero) { throw 'Janela nao encontrada para captura.' }
        $method = [string](Get-Param 'method' 'screen')
        if ($method -eq 'print') {
          [ArchiveNative]::CaptureWindowPrint($h, $outPath)
        } else {
          $r = [ArchiveNative]::WindowBounds($h)
          $w = $r.Right - $r.Left; $hh = $r.Bottom - $r.Top
          if ($w -le 0 -or $hh -le 0) { throw 'Janela minimizada ou sem area visivel.' }
          [ArchiveNative]::CaptureToFile($r.Left, $r.Top, $w, $hh, $outPath)
        }
        $source = 'window'
      } elseif (Get-Param 'region' $null) {
        $rg = Get-Param 'region'
        [ArchiveNative]::CaptureToFile([int]$rg.x, [int]$rg.y, [int]$rg.width, [int]$rg.height, $outPath)
        $source = 'region'
      } elseif ($null -ne (Get-Param 'monitor' $null)) {
        $idx = [int](Get-Param 'monitor' 0)
        $screens = [System.Windows.Forms.Screen]::AllScreens
        if ($idx -lt 0 -or $idx -ge $screens.Count) { throw "Monitor $idx inexistente (total: $($screens.Count))." }
        $b = $screens[$idx].Bounds
        [ArchiveNative]::CaptureToFile($b.X, $b.Y, $b.Width, $b.Height, $outPath)
        $source = "monitor:$idx"
      } else {
        [ArchiveNative]::CaptureToFile([ArchiveNative]::VirtualX, [ArchiveNative]::VirtualY, [ArchiveNative]::VirtualW, [ArchiveNative]::VirtualH, $outPath)
        $source = 'virtual-screen'
      }
      $scale = [double](Get-Param 'scale' 1)
      $origWidth = 0; $origHeight = 0
      $bmp = [System.Drawing.Image]::FromFile($outPath)
      try { $origWidth = $bmp.Width; $origHeight = $bmp.Height } finally { $bmp.Dispose() }
      $width = $origWidth; $height = $origHeight
      if ($scale -gt 0 -and $scale -lt 1.01) {
        $scaledPath = $outPath + '.scaled.png'
        [ArchiveNative]::ScaleImage($outPath, $scaledPath, $scale)
        Move-Item -Path $scaledPath -Destination $outPath -Force
        $width = [Math]::Max(1, [int][Math]::Round($origWidth * $scale)); $height = [Math]::Max(1, [int][Math]::Round($origHeight * $scale))
      }
      return [ordered]@{ ok = $true; path = $outPath; width = $width; height = $height; originalWidth = $origWidth; originalHeight = $origHeight; scale = $scale; source = $source; capturedAt = (Get-Date).ToString('o') }
    }
    'mouse_move' {
      $human = [bool](Get-Param 'human' $false)
      $x = Get-Param 'x' $null; $y = Get-Param 'y' $null
      if ($null -ne $x -and $null -ne $y) {
        if ($human) { [ArchiveNative]::MouseMoveHuman([int]$x, [int]$y) | Out-Null }
        else { [ArchiveNative]::MouseMoveAbs([int]$x, [int]$y) | Out-Null }
      } else {
        $dx = [int](Get-Param 'dx' 0); $dy = [int](Get-Param 'dy' 0)
        $cursor = New-Object ArchiveNative+POINT
        [ArchiveNative]::GetCursorPos([ref]$cursor) | Out-Null
        if ($human) { [ArchiveNative]::MouseMoveHuman($cursor.X + $dx, $cursor.Y + $dy) | Out-Null }
        else { [ArchiveNative]::MouseMoveAbs($cursor.X + $dx, $cursor.Y + $dy) | Out-Null }
      }
      Start-Sleep -Milliseconds 40
      $cursor = New-Object ArchiveNative+POINT
      [ArchiveNative]::GetCursorPos([ref]$cursor) | Out-Null
      return [ordered]@{ ok = $true; cursor = [ordered]@{ x = $cursor.X; y = $cursor.Y }; human = $human }
    }
    'mouse_click' {
      $human = [bool](Get-Param 'human' $false)
      $cursor = New-Object ArchiveNative+POINT
      [ArchiveNative]::GetCursorPos([ref]$cursor) | Out-Null
      $x = if ($null -ne (Get-Param 'x' $null)) { [int](Get-Param 'x') } else { $cursor.X }
      $y = if ($null -ne (Get-Param 'y' $null)) { [int](Get-Param 'y') } else { $cursor.Y }
      $button = [string](Get-Param 'button' 'left')
      $count = [Math]::Max(1, [Math]::Min(5, [int](Get-Param 'count' 1)))
      $interval = [int](Get-Param 'intervalMs' 70)
      [ArchiveNative]::ClickAt($x, $y, $button, $count, $interval, $human) | Out-Null
      Start-Sleep -Milliseconds 60
      return [ordered]@{ ok = $true; x = $x; y = $y; button = $button; count = $count; human = $human }
    }
    'mouse_drag' {
      $human = [bool](Get-Param 'human' $false)
      $fx = [int](Get-Param 'fromX' (Get-Param 'x1' 0)); $fy = [int](Get-Param 'fromY' (Get-Param 'y1' 0))
      $tx = [int](Get-Param 'toX' (Get-Param 'x2' 0)); $ty = [int](Get-Param 'toY' (Get-Param 'y2' 0))
      $button = [string](Get-Param 'button' 'left')
      $ms = [int](Get-Param 'durationMs' 400)
      [ArchiveNative]::Drag($fx, $fy, $tx, $ty, $button, $ms, $human)
      Start-Sleep -Milliseconds 80
      return [ordered]@{ ok = $true; from = [ordered]@{ x = $fx; y = $fy }; to = [ordered]@{ x = $tx; y = $ty }; button = $button; durationMs = $ms; human = $human }
    }
    'mouse_scroll' {
      $human = [bool](Get-Param 'human' $false)
      $cursor = New-Object ArchiveNative+POINT
      [ArchiveNative]::GetCursorPos([ref]$cursor) | Out-Null
      $x = if ($null -ne (Get-Param 'x' $null)) { [int](Get-Param 'x') } else { -1 }
      $y = if ($null -ne (Get-Param 'y' $null)) { [int](Get-Param 'y') } else { -1 }
      $amount = [int](Get-Param 'amount' 3)
      if ($amount -eq 0) { throw 'amount nao pode ser zero (positivo = rolar para cima, negativo = para baixo).' }
      if ($amount -gt 60) { $amount = 60 }; if ($amount -lt -60) { $amount = -60 }
      if ($human -and $x -ge 0) {
        # Rolar em passos com pausa irregular, como mao humana.
        $remaining = [Math]::Abs($amount); $sign = if ($amount -gt 0) { 1 } else { -1 }; $done = 0
        while ($remaining -gt 0) {
          $chunk = [Math]::Min($remaining, [ArchiveNative]::Rand(1, 4))
          [ArchiveNative]::ScrollAt($x, $y, $sign * $chunk, $false)
          $done += $chunk; $remaining -= $chunk
          if ($remaining -gt 0) { Start-Sleep -Milliseconds ([ArchiveNative]::Rand(60, 190)) }
        }
        $amount = $sign * $done
      } else {
        [ArchiveNative]::ScrollAt($x, $y, $amount, $human)
      }
      Start-Sleep -Milliseconds 80
      return [ordered]@{ ok = $true; amount = $amount; human = $human; at = if ($x -ge 0) { [ordered]@{ x = $x; y = $y } } else { [ordered]@{ x = $cursor.X; y = $cursor.Y } } }
    }
    'key_type' {
      $text = [string](Get-Param 'text' '')
      if (-not $text) { throw 'text vazio.' }
      if ($text.Length -gt 20000) { throw 'text longo demais (limite 20 mil caracteres por chamada).' }
      $human = [bool](Get-Param 'human' $false)
      $rawDelay = Get-Param 'delayMs' $null
      $delay = if ($null -ne $rawDelay) { [Math]::Max(0, [Math]::Min(200, [int]$rawDelay)) } elseif ($human) { 55 } else { 4 }
      $sent = 0
      foreach ($ch in $text.ToCharArray()) {
        $code = [int][char]$ch
        if ($code -eq 13) { continue }
        if ($code -eq 10) {
          [ArchiveNative]::KeyVk(0x0D, $true, $false); Start-Sleep -Milliseconds 15
          [ArchiveNative]::KeyVk(0x0D, $false, $false); $sent++; Start-Sleep -Milliseconds 20
          continue
        }
        if ($code -eq 9) {
          [ArchiveNative]::KeyVk(0x09, $true, $false); Start-Sleep -Milliseconds 15
          [ArchiveNative]::KeyVk(0x09, $false, $false); $sent++; Start-Sleep -Milliseconds 20
          continue
        }
        [ArchiveNative]::SendUnicodeChar($ch)
        $sent++
        if ($human) {
          # Ritmo irregular: variacao por caractere + pausa maior em espaco/pontuacao.
          $wait = [int]($delay * (0.55 + [ArchiveNative]::RandDouble() * 0.9))
          if ($code -eq 32 -or $code -eq 44 -or $code -eq 46 -or $code -eq 59) { $wait += [ArchiveNative]::Rand(25, 110) }
          Start-Sleep -Milliseconds ([Math]::Max(8, $wait))
        } elseif ($delay -gt 0) {
          Start-Sleep -Milliseconds $delay
        }
      }
      return [ordered]@{ ok = $true; characters = $sent; length = $text.Length; human = $human; delayMs = $delay }
    }
    'key_press' {
      $human = [bool](Get-Param 'human' $false)
      $list = @(ConvertTo-KeyList (Get-Param 'keys' $null))
      if ($list.Count -eq 0) { throw 'Informe keys, ex.: "ctrl+s" ou ["alt","f4"].' }
      $repeat = [Math]::Max(1, [Math]::Min(20, [int](Get-Param 'repeat' 1)))
      $vks = @(); foreach ($name in $list) { $vks += (Resolve-Vk $name) }
      $hold = [int](Get-Param 'holdMs' 35)
      for ($r = 0; $r -lt $repeat; $r++) {
        foreach ($vk in $vks) { [ArchiveNative]::KeyVk($vk, $true, (Test-Extended $vk)); Start-Sleep -Milliseconds 18 }
        $actualHold = if ($human) { [Math]::Max(12, $hold + [ArchiveNative]::Rand(-10, 35)) } else { $hold }
        Start-Sleep -Milliseconds $actualHold
        for ($i = $vks.Count - 1; $i -ge 0; $i--) { [ArchiveNative]::KeyVk($vks[$i], $false, (Test-Extended $vks[$i])); Start-Sleep -Milliseconds 18 }
        if ($repeat -gt 1) { Start-Sleep -Milliseconds $(if ($human) { [ArchiveNative]::Rand(55, 150) } else { 70 }) }
      }
      return [ordered]@{ ok = $true; keys = ($list -join '+'); repeat = $repeat; human = $human }
    }
    'key_state' {
      $list = @(ConvertTo-KeyList (Get-Param 'keys' $null))
      if ($list.Count -eq 0) { throw 'Informe keys (ex.: "w" ou ["shift","w"]).' }
      $state = [string](Get-Param 'state' 'down')
      if ($state -ne 'down' -and $state -ne 'up') { throw 'state deve ser down ou up.' }
      $down = ($state -eq 'down')
      $vks = @(); foreach ($name in $list) { $vks += (Resolve-Vk $name) }
      if ($down) { foreach ($vk in $vks) { [ArchiveNative]::KeyScan($vk, $true, (Test-Extended $vk)); Start-Sleep -Milliseconds 25 } }
      else { for ($i = $vks.Count - 1; $i -ge 0; $i--) { [ArchiveNative]::KeyScan($vks[$i], $false, (Test-Extended $vks[$i])); Start-Sleep -Milliseconds 25 } }
      return [ordered]@{ ok = $true; keys = ($list -join '+'); state = $state; scancode = $true }
    }
    'clipboard' {
      $op = [string](Get-Param 'op' 'get')
      if ($op -eq 'set') {
        $text = [string](Get-Param 'text' '')
        Set-Clipboard -Value $text
        return [ordered]@{ ok = $true; op = 'set'; length = $text.Length }
      }
      if ($op -eq 'get') {
        $text = ''
        try { $text = Get-Clipboard -Raw -ErrorAction Stop } catch { $text = '' }
        if ($null -eq $text) { $text = '' }
        return [ordered]@{ ok = $true; op = 'get'; text = [string]$text; length = ([string]$text).Length }
      }
      throw "op invalido: $op (use get ou set)."
    }
    'ui_find' {
      Add-Type -AssemblyName UIAutomationClient | Out-Null
      Add-Type -AssemblyName UIAutomationTypes | Out-Null
      $element = $null
      $scope = 'foreground'
      $hwndRaw = Get-Param 'hwnd' $null
      $titleRaw = Get-Param 'title' $null
      $pidRaw = Get-Param 'pid' $null
      $allWindows = [bool](Get-Param 'allWindows' $false)
      if ($null -ne $hwndRaw -and "$hwndRaw" -ne '') {
        $h = [IntPtr][int64]$hwndRaw
        if (-not [ArchiveNative]::IsWindow($h)) { throw 'hwnd invalido.' }
        $element = [System.Windows.Automation.AutomationElement]::FromHandle($h); $scope = "hwnd:$hwndRaw"
      } elseif ($titleRaw -or $pidRaw) {
        $h = Resolve-Window
        if ($h -eq [IntPtr]::Zero) { throw 'Janela nao encontrada.' }
        $element = [System.Windows.Automation.AutomationElement]::FromHandle($h); $scope = "window:$($h.ToInt64())"
      } elseif ($allWindows) {
        $element = [System.Windows.Automation.AutomationElement]::RootElement; $scope = 'desktop'
      } else {
        $h = [ArchiveNative]::GetForegroundWindow()
        $element = [System.Windows.Automation.AutomationElement]::FromHandle($h); $scope = "foreground:$($h.ToInt64())"
      }
      $query = [string](Get-Param 'query' '')
      $nameFilter = [string](Get-Param 'name' '')
      $typeFilter = [string](Get-Param 'controlType' '')
      $maxElements = [Math]::Max(1, [Math]::Min(400, [int](Get-Param 'maxElements' 120)))
      $maxDepth = [Math]::Max(1, [Math]::Min(12, [int](Get-Param 'maxDepth' 8)))
      $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
      $results = New-Object System.Collections.ArrayList
      $visited = 0
      $patterns = @('InvokePattern','SelectionItemPattern','TogglePattern','ValuePattern','ExpandCollapsePattern','ScrollItemPattern','SelectionPattern')
      $like = {
        param($el)
        try {
          $n = [string]$el.Current.Name
          $a = [string]$el.Current.AutomationId
          $t = [string]$el.Current.ControlType.ProgrammaticName
          if ($t.StartsWith('ControlType.')) { $t = $t.Substring(12) }
          if ($typeFilter -and $t -notmatch ('^' + [regex]::Escape($typeFilter) + '$')) { return $false }
          if ($nameFilter -and $n -notmatch $nameFilter) { return $false }
          if ($query) {
            $q = [regex]::Escape($query)
            if ($n -notmatch $q -and $a -notmatch $q -and $t -notmatch $q) { return $false }
          }
          return $true
        } catch { return $false }
      }
      $walk = $null
      $walk = {
        param($node, [int]$depth)
        if ($null -eq $node -or $depth -gt $maxDepth -or $visited -ge $maxElements -or $results.Count -ge $maxElements) { return }
        $child = $null
        try { $child = $walker.GetFirstChild($node) } catch { return }
        while ($null -ne $child) {
          $visited++
          try {
            if (& $like $child) {
              $cur = $child.Current
              $br = $cur.BoundingRectangle
              $isOff = [bool]$cur.IsOffscreen
              $rect = $null; $center = $null
              if (-not [double]::IsInfinity($br.X) -and -not [double]::IsNaN($br.X) -and $br.Width -gt 0) {
                $rect = [ordered]@{ x = [int]$br.X; y = [int]$br.Y; width = [int]$br.Width; height = [int]$br.Height }
                $center = [ordered]@{ x = [int]($br.X + $br.Width / 2); y = [int]($br.Y + $br.Height / 2) }
              }
              $pats = @()
              foreach ($p in $patterns) {
                try { if ($child.GetCurrentPattern([System.Windows.Automation.AutomationPattern]::$p) -ne $null) { $pats += $p } } catch { }
              }
              $ctl = [string]$cur.ControlType.ProgrammaticName
              if ($ctl.StartsWith('ControlType.')) { $ctl = $ctl.Substring(12) }
              [void]$results.Add([ordered]@{
                name = [string]$cur.Name; controlType = $ctl; automationId = [string]$cur.AutomationId; className = [string]$cur.ClassName
                rect = $rect; center = $center; enabled = [bool]$cur.IsEnabled; offscreen = $isOff; focused = [bool]$cur.HasKeyboardFocus
                patterns = $pats
              })
            }
          } catch { }
          if ($depth -lt $maxDepth -and $visited -lt $maxElements) { & $walk $child ($depth + 1) }
          if ($results.Count -ge $maxElements -or $visited -ge $maxElements) { return }
          try { $child = $walker.GetNextSibling($child) } catch { $child = $null }
        }
      }
      & $walk $element 0
      return [ordered]@{ ok = $true; scope = $scope; visited = $visited; count = $results.Count; elements = @($results) }
    }
    'ui_invoke' {
      Add-Type -AssemblyName UIAutomationClient | Out-Null
      Add-Type -AssemblyName UIAutomationTypes | Out-Null
      $hwndRaw = Get-Param 'hwnd' $null
      if ($null -ne $hwndRaw -and "$hwndRaw" -ne '') {
        $h = [IntPtr][int64]$hwndRaw
        if (-not [ArchiveNative]::IsWindow($h)) { throw 'hwnd invalido.' }
      } else {
        $h = Resolve-Window
        if ($h -eq [IntPtr]::Zero) { $h = [ArchiveNative]::GetForegroundWindow() }
      }
      $root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
      $nameFilter = [string](Get-Param 'name' '')
      $query = [string](Get-Param 'query' '')
      $typeFilter = [string](Get-Param 'controlType' '')
      $value = Get-Param 'value' $null
      $index = [int](Get-Param 'index' 0)
      if (-not $nameFilter -and -not $query -and -not $typeFilter -and $null -eq $value) { throw 'Informe name, query, controlType ou value para localizar o elemento.' }
      $cond = [System.Windows.Automation.Condition]::TrueCondition
      if ($typeFilter) {
        $ct = [System.Windows.Automation.ControlType]::$typeFilter
        if ($null -eq $ct) { throw "controlType invalido: $typeFilter (ex.: Button, Edit, CheckBox, TabItem, ListItem, MenuItem, ComboBox)." }
        $cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, $ct)
      }
      $found = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)
      $candidates = @()
      for ($i = 0; $i -lt $found.Count; $i++) {
        $el = $found.Item($i)
        try {
          $n = [string]$el.Current.Name
          if ($nameFilter -and $n -notmatch $nameFilter) { continue }
          if ($query) { $q = [regex]::Escape($query); if ($n -notmatch $q -and [string]$el.Current.AutomationId -notmatch $q) { continue } }
          $candidates += $el
        } catch { }
      }
      if ($candidates.Count -eq 0) { throw 'Elemento nao encontrado com os filtros informados. Use ui_find para listar.' }
      if ($index -lt 0 -or $index -ge $candidates.Count) { throw "index $index fora da faixa (encontrados: $($candidates.Count))." }
      $el = $candidates[$index]
      $actionDone = ''
      $clicked = $false
      $name = [string]$el.Current.Name
      $ctl = [string]$el.Current.ControlType.ProgrammaticName; if ($ctl.StartsWith('ControlType.')) { $ctl = $ctl.Substring(12) }
      $br = $el.Current.BoundingRectangle
      $used = $false
      if ($null -ne $value -and $value -ne '') {
        try {
          $vp = $el.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
          if ($vp -ne $null -and -not $vp.Current.IsReadOnly) { $vp.SetValue([string]$value); $used = $true; $actionDone = 'ValuePattern.SetValue' }
        } catch { }
      }
      if (-not $used) {
        try {
          $ip = $el.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
          if ($ip -ne $null) { $ip.Invoke(); $used = $true; $actionDone = 'InvokePattern.Invoke' }
        } catch { }
      }
      if (-not $used) {
        try {
          $sp = $el.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
          if ($sp -ne $null) { $sp.Select(); $used = $true; $actionDone = 'SelectionItemPattern.Select' }
        } catch { }
      }
      if (-not $used) {
        try {
          $tp = $el.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
          if ($tp -ne $null) { $tp.Toggle(); $used = $true; $actionDone = 'TogglePattern.Toggle' }
        } catch { }
      }
      if (-not $used) {
        try {
          $ep = $el.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
          if ($ep -ne $null) { $ep.Expand(); $used = $true; $actionDone = 'ExpandCollapsePattern.Expand' }
        } catch { }
      }
      if (-not $used) {
        if ([double]::IsInfinity($br.X) -or [double]::IsNaN($br.X) -or $br.Width -le 0) { throw 'Elemento sem padrao de invocacao e sem area clicavel (fora da tela?).' }
        [ArchiveNative]::Focus($h) | Out-Null
        Start-Sleep -Milliseconds 120
        $cx = [int]($br.X + $br.Width / 2); $cy = [int]($br.Y + $br.Height / 2)
        [ArchiveNative]::ClickAt($cx, $cy, 'left', 1, 70) | Out-Null
        $used = $true; $clicked = $true; $actionDone = 'mouse_click(center)'
      }
      Start-Sleep -Milliseconds 150
      return [ordered]@{ ok = $true; action = $actionDone; clicked = $clicked; element = [ordered]@{ name = $name; controlType = $ctl; matches = $candidates.Count; index = $index } }
    }
    default {
      throw "Acao desconhecida: $Action"
    }
  }
}

# ------------------------------------------------------------------ OCR (Windows.Media.Ocr)

function Invoke-WinRtAsync($operation, [Type]$resultType) {
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
  $netTask = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}

function Invoke-ScreenOcr {
  try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null
    [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
    [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
    [Windows.Storage.StorageFile, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
    [Windows.Storage.Streams.IRandomAccessStream, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
    if ($null -eq $engine) { throw 'Nenhum idioma de OCR instalado no Windows (Configuracoes > Hora e Idioma > Idioma).' }
    $maxDim = [int][Windows.Media.Ocr.OcrEngine]::MaxImageDimension
    # Captura primeiro numa pasta temporaria propria.
    $tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) 'archive-computer-use'
    if (-not (Test-Path $tmpDir)) { New-Item -ItemType Directory -Path $tmpDir -Force | Out-Null }
    $original = Join-Path $tmpDir ('ocr-src-' + (Get-Date -Format 'HHmmss-fff') + '.png')
    $mode = [string](Get-Param 'mode' 'screen')
    $capture = @{ ok = $true }
    if ($mode -eq 'window' -or (Get-Param 'hwnd' $null) -or (Get-Param 'pid' $null) -or (Get-Param 'title' $null)) {
      $h = Resolve-Window
      if ($h -eq [IntPtr]::Zero) { throw 'Janela nao encontrada para OCR.' }
      $r = [ArchiveNative]::WindowBounds($h)
      [ArchiveNative]::CaptureToFile($r.Left, $r.Top, ($r.Right - $r.Left), ($r.Bottom - $r.Top), $original)
    } elseif (Get-Param 'region' $null) {
      $rg = Get-Param 'region'
      [ArchiveNative]::CaptureToFile([int]$rg.x, [int]$rg.y, [int]$rg.width, [int]$rg.height, $original)
    } else {
      [ArchiveNative]::CaptureToFile([ArchiveNative]::VirtualX, [ArchiveNative]::VirtualY, [ArchiveNative]::VirtualW, [ArchiveNative]::VirtualH, $original)
    }
    $img = [System.Drawing.Image]::FromFile($original)
    try { $origW = $img.Width; $origH = $img.Height } finally { $img.Dispose() }
    $scale = [double](Get-Param 'scale' 1.5)
    if ($scale -lt 1) { $scale = 1 }
    $largest = [Math]::Max($origW, $origH)
    if ($largest * $scale -gt $maxDim) { $scale = [Math]::Floor(($maxDim / $largest) * 100) / 100; if ($scale -lt 1) { $scale = 1 } }
    $ocrFile = $original
    if ($scale -gt 1.01) {
      $ocrFile = Join-Path $tmpDir ('ocr-' + (Get-Date -Format 'HHmmss-fff') + '.png')
      [ArchiveNative]::ScaleImage($original, $ocrFile, $scale)
    }
    $file = Invoke-WinRtAsync ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ocrFile)) ([Windows.Storage.StorageFile])
    $stream = Invoke-WinRtAsync ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    try {
      $decoder = Invoke-WinRtAsync ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
      $bitmap = Invoke-WinRtAsync ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
      $result = Invoke-WinRtAsync ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    } finally {
      try { $stream.Dispose() } catch { }
    }
    $lines = @()
    foreach ($line in $result.Lines) {
      $words = @()
      foreach ($w in $line.Words) {
        $wr = $w.BoundingRect
        $words += [ordered]@{ text = $w.Text; x = [int]($wr.X / $scale); y = [int]($wr.Y / $scale); width = [int]($wr.Width / $scale); height = [int]($wr.Height / $scale) }
      }
      $lines += [ordered]@{ text = $line.Text; words = $words }
    }
    return [ordered]@{
      ok = $true; engine = 'Windows.Media.Ocr'; language = $engine.RecognizerLanguage.LanguageTag; text = [string]$result.Text
      lines = $lines; width = $origW; height = $origH; scale = $scale; maxImageDimension = $maxDim
    }
  } catch {
    return [ordered]@{ ok = $false; error = ('OCR indisponivel: ' + $_.Exception.Message) }
  }
}

try {
  if ($Action -eq 'ocr') {
    $result = Invoke-ScreenOcr
  } else {
    $result = Invoke-Action
  }
  $result | ConvertTo-Json -Depth 12 -Compress
} catch {
  $msg = $_.Exception.Message
  if (-not $msg) { $msg = [string]$_ }
  [ordered]@{ ok = $false; error = $msg } | ConvertTo-Json -Depth 6 -Compress
}
