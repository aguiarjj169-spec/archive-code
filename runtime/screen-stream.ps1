# Archive Code - stream de tela em tempo real (processo persistente)
# Captura continua via GDI (CopyFromScreen) em thread propria e serve JPEG/MJPEG em 127.0.0.1.
# Uso: powershell -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File screen-stream.ps1 -ArgsB64 <json-base64>
# Args: { port, fps, scale, quality, idleTimeoutSec }
# Rotas: GET /status, GET /frame.jpg[?scale&quality&region=x,y,w,h], GET /stream (MJPEG), GET /stop
param(
  [Parameter(Mandatory = $true)][string]$ArgsB64
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

$script:Params = @{}
$json = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($ArgsB64))
$parsed = $json | ConvertFrom-Json
foreach ($p in $parsed.PSObject.Properties) { $script:Params[$p.Name] = $p.Value }

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class ArchiveScreenStream
{
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int n);

    static volatile bool running;
    static Thread captureThread;
    static Thread acceptThread;
    static TcpListener listener;
    static readonly object frameLock = new object();
    static Bitmap full;
    static byte[] latestJpeg;
    static long latestSeq;
    static long latestTicks;
    static long frameCount;
    static int captureX, captureY, captureW, captureH, outW, outH;
    static double scale = 0.75;
    static int quality = 70;
    static int fps = 15;
    static int port = 0;
    static long startedTicks;
    static long lastRequestTicks;
    static int idleTimeoutSec = 600;
    static string lastError = "";
    static ImageCodecInfo jpegCodec;

    static long NowMs()
    {
        return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;
    }

    static void MakeDpiAware()
    {
        try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; } catch { }
        try { SetProcessDPIAware(); } catch { }
    }

    static ImageCodecInfo JpegCodec()
    {
        if (jpegCodec != null) return jpegCodec;
        foreach (ImageCodecInfo info in ImageCodecInfo.GetImageEncoders())
        {
            if (info.MimeType == "image/jpeg") { jpegCodec = info; break; }
        }
        if (jpegCodec == null) throw new Exception("Codec JPEG nao encontrado.");
        return jpegCodec;
    }

    static byte[] Encode(Bitmap source, Rectangle rc, double s, int q)
    {
        if (rc.Width <= 0 || rc.Height <= 0) throw new Exception("Regiao de captura vazia.");
        int w = Math.Max(1, (int)Math.Round(rc.Width * s));
        int h = Math.Max(1, (int)Math.Round(rc.Height * s));
        using (Bitmap target = new Bitmap(w, h, PixelFormat.Format24bppRgb))
        {
            using (Graphics g = Graphics.FromImage(target))
            {
                g.InterpolationMode = InterpolationMode.Bilinear;
                g.PixelOffsetMode = PixelOffsetMode.Half;
                g.DrawImage(source, new Rectangle(0, 0, w, h), rc, GraphicsUnit.Pixel);
            }
            using (MemoryStream ms = new MemoryStream(65536))
            {
                EncoderParameters eps = new EncoderParameters(1);
                eps.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, (long)Math.Max(5, Math.Min(100, q)));
                target.Save(ms, JpegCodec(), eps);
                return ms.ToArray();
            }
        }
    }

    static void CaptureLoop()
    {
        int interval = Math.Max(20, 1000 / Math.Max(1, fps));
        using (Bitmap local = new Bitmap(captureW, captureH, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(local))
        {
            while (running)
            {
                long start = NowMs();
                try
                {
                    g.CopyFromScreen(captureX, captureY, 0, 0, new Size(captureW, captureH), CopyPixelOperation.SourceCopy);
                    Rectangle rc = new Rectangle(0, 0, captureW, captureH);
                    byte[] jpeg = Encode(local, rc, scale, quality);
                    lock (frameLock)
                    {
                        if (full == null || full.Width != captureW || full.Height != captureH)
                        {
                            if (full != null) full.Dispose();
                            full = new Bitmap(captureW, captureH, PixelFormat.Format32bppArgb);
                        }
                        using (Graphics fg = Graphics.FromImage(full)) fg.DrawImageUnscaled(local, 0, 0);
                        latestJpeg = jpeg;
                        latestSeq++;
                        latestTicks = NowMs();
                        frameCount++;
                    }
                    lastError = "";
                }
                catch (Exception ex)
                {
                    lastError = ex.Message;
                }
                long elapsed = NowMs() - start;
                int wait = (int)(interval - elapsed);
                if (wait > 0) Thread.Sleep(wait);
            }
        }
    }

    static string ReadHeader(NetworkStream ns)
    {
        byte[] buf = new byte[8192];
        int len = 0;
        ns.ReadTimeout = 3000;
        while (len < buf.Length)
        {
            int n = ns.Read(buf, len, 1);
            if (n <= 0) return null;
            len += n;
            if (len >= 4 && buf[len - 4] == 13 && buf[len - 3] == 10 && buf[len - 2] == 13 && buf[len - 1] == 10)
            {
                return Encoding.ASCII.GetString(buf, 0, len);
            }
        }
        return null;
    }

    static Dictionary<string, string> ParseQuery(string query)
    {
        Dictionary<string, string> map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrEmpty(query)) return map;
        foreach (string pair in query.Split('&'))
        {
            if (pair.Length == 0) continue;
            int eq = pair.IndexOf('=');
            string k = eq >= 0 ? pair.Substring(0, eq) : pair;
            string v = eq >= 0 ? pair.Substring(eq + 1) : "";
            try { k = Uri.UnescapeDataString(k.Replace('+', ' ')); v = Uri.UnescapeDataString(v.Replace('+', ' ')); } catch { }
            map[k] = v;
        }
        return map;
    }

    static string Q(Dictionary<string, string> q, string key, string fallback)
    {
        string v;
        return q.TryGetValue(key, out v) && v != null ? v : fallback;
    }

    static double QDouble(Dictionary<string, string> q, string key, double fallback)
    {
        string v = Q(q, key, "");
        double d;
        if (double.TryParse(v, NumberStyles.Float, CultureInfo.InvariantCulture, out d)) return d;
        return fallback;
    }

    static int QInt(Dictionary<string, string> q, string key, int fallback)
    {
        string v = Q(q, key, "");
        int i;
        if (int.TryParse(v, NumberStyles.Integer, CultureInfo.InvariantCulture, out i)) return i;
        return fallback;
    }

    static void WriteAscii(NetworkStream ns, string text)
    {
        byte[] b = Encoding.ASCII.GetBytes(text);
        ns.Write(b, 0, b.Length);
    }

    static void WriteBytes(NetworkStream ns, int status, string contentType, string extraHeaders, byte[] body)
    {
        string head = "HTTP/1.1 " + status + " " + (status == 200 ? "OK" : "Error") + "\r\n" +
            "Content-Type: " + contentType + "\r\n" +
            "Content-Length: " + body.Length + "\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n" + (extraHeaders ?? "") + "\r\n";
        WriteAscii(ns, head);
        if (body.Length > 0) ns.Write(body, 0, body.Length);
        ns.Flush();
    }

    static void WriteJson(NetworkStream ns, int status, string json)
    {
        WriteBytes(ns, status, "application/json; charset=utf-8", "", Encoding.UTF8.GetBytes(json));
    }

    static string StatusJson()
    {
        long now = NowMs();
        long seq = latestSeq;
        long ticks = latestTicks;
        int lw = outW, lh = outH;
        int len = latestJpeg != null ? latestJpeg.Length : 0;
        string err = lastError.Replace("\\", "\\\\").Replace("\"", "\\\"");
        return "{\"ok\":true,\"running\":" + (running ? "true" : "false") +
            ",\"port\":" + port +
            ",\"seq\":" + seq +
            ",\"frames\":" + frameCount +
            ",\"fps\":" + fps +
            ",\"width\":" + lw + ",\"height\":" + lh +
            ",\"originalWidth\":" + captureW + ",\"originalHeight\":" + captureH +
            ",\"scale\":" + scale.ToString(CultureInfo.InvariantCulture) +
            ",\"quality\":" + quality +
            ",\"lastFrameAtMs\":" + ticks +
            ",\"frameAgeMs\":" + (ticks > 0 ? now - ticks : -1) +
            ",\"uptimeMs\":" + (startedTicks > 0 ? now - startedTicks : 0) +
            ",\"jpegBytes\":" + len +
            ",\"error\":\"" + err + "\"}";
    }

    static void ServeFrame(NetworkStream ns, Dictionary<string, string> q)
    {
        long now = NowMs();
        long seq = 0, ticks = 0;
        byte[] data = null;
        int width = outW, height = outH;
        lock (frameLock)
        {
            data = latestJpeg;
            seq = latestSeq;
            ticks = latestTicks;
        }
        if (data == null)
        {
            WriteJson(ns, 503, "{\"ok\":false,\"error\":\"nenhum frame capturado ainda\"}");
            return;
        }
        double reqScale = QDouble(q, "scale", scale);
        if (reqScale < 0.1) reqScale = 0.1;
        if (reqScale > 1.0) reqScale = 1.0;
        int reqQuality = QInt(q, "quality", quality);
        if (reqQuality < 10) reqQuality = 10;
        if (reqQuality > 100) reqQuality = 100;
        bool hasRegion = q.ContainsKey("region") || q.ContainsKey("rx");
        bool custom = hasRegion || Math.Abs(reqScale - scale) > 0.001 || reqQuality != quality;
        if (custom)
        {
            int rx = 0, ry = 0, rw = captureW, rh = captureH;
            if (q.ContainsKey("region"))
            {
                string[] parts = Q(q, "region", "").Split(',');
                if (parts.Length == 4)
                {
                    int.TryParse(parts[0], NumberStyles.Integer, CultureInfo.InvariantCulture, out rx);
                    int.TryParse(parts[1], NumberStyles.Integer, CultureInfo.InvariantCulture, out ry);
                    int.TryParse(parts[2], NumberStyles.Integer, CultureInfo.InvariantCulture, out rw);
                    int.TryParse(parts[3], NumberStyles.Integer, CultureInfo.InvariantCulture, out rh);
                }
            }
            else
            {
                rx = QInt(q, "rx", 0); ry = QInt(q, "ry", 0);
                rw = QInt(q, "rw", captureW); rh = QInt(q, "rh", captureH);
            }
            if (rx < 0) rx = 0;
            if (ry < 0) ry = 0;
            if (rw <= 0) rw = captureW;
            if (rh <= 0) rh = captureH;
            if (rx + rw > captureW) rw = captureW - rx;
            if (ry + rh > captureH) rh = captureH - ry;
            if (rw < 1) rw = 1;
            if (rh < 1) rh = 1;
            Bitmap copy = null;
            lock (frameLock)
            {
                if (full != null) copy = full.Clone(new Rectangle(0, 0, full.Width, full.Height), PixelFormat.Format32bppArgb);
            }
            if (copy != null)
            {
                try
                {
                    data = Encode(copy, new Rectangle(rx, ry, rw, rh), reqScale, reqQuality);
                    width = Math.Max(1, (int)Math.Round(rw * reqScale));
                    height = Math.Max(1, (int)Math.Round(rh * reqScale));
                }
                finally { copy.Dispose(); }
            }
        }
        string extra = "X-Seq: " + seq + "\r\n" +
            "X-Time-Ms: " + ticks + "\r\n" +
            "X-Frame-Age-Ms: " + Math.Max(0, now - ticks) + "\r\n" +
            "X-Width: " + width + "\r\n" +
            "X-Height: " + height + "\r\n" +
            "X-Orig-Width: " + captureW + "\r\n" +
            "X-Orig-Height: " + captureH + "\r\n" +
            "X-Scale: " + reqScale.ToString(CultureInfo.InvariantCulture) + "\r\n" +
            "X-Fps: " + fps + "\r\n";
        WriteBytes(ns, 200, "image/jpeg", extra, data);
    }

    static void ServeStream(NetworkStream ns, Dictionary<string, string> q)
    {
        ns.WriteTimeout = 8000;
        WriteAscii(ns, "HTTP/1.1 200 OK\r\nContent-Type: multipart/x-mixed-replace; boundary=frame\r\nCache-Control: no-store\r\nPragma: no-cache\r\nConnection: close\r\n\r\n");
        ns.Flush();
        long lastSeq = -1;
        while (running)
        {
            byte[] jpeg = null;
            long seq = 0, ticks = 0;
            lock (frameLock)
            {
                if (latestJpeg != null && latestSeq != lastSeq)
                {
                    jpeg = latestJpeg;
                    seq = latestSeq;
                    ticks = latestTicks;
                    lastSeq = seq;
                }
            }
            if (jpeg == null) { Thread.Sleep(3); continue; }
            string part = "--frame\r\nContent-Type: image/jpeg\r\nContent-Length: " + jpeg.Length +
                "\r\nX-Seq: " + seq + "\r\nX-Time-Ms: " + ticks +
                "\r\nX-Width: " + outW + "\r\nX-Height: " + outH + "\r\n\r\n";
            WriteAscii(ns, part);
            ns.Write(jpeg, 0, jpeg.Length);
            WriteAscii(ns, "\r\n");
            ns.Flush();
        }
    }

    static void HandleClient(object state)
    {
        TcpClient client = (TcpClient)state;
        try
        {
            client.NoDelay = true;
            NetworkStream ns = client.GetStream();
            string header = ReadHeader(ns);
            if (header == null) return;
            string line = header.Split('\n')[0].Trim();
            string[] parts = line.Split(' ');
            if (parts.Length < 2) { WriteJson(ns, 400, "{\"ok\":false,\"error\":\"bad request\"}"); return; }
            string path = parts[1];
            string query = "";
            int qi = path.IndexOf('?');
            if (qi >= 0) { query = path.Substring(qi + 1); path = path.Substring(0, qi); }
            Dictionary<string, string> q = ParseQuery(query);
            Interlocked.Exchange(ref lastRequestTicks, NowMs());
            if (path == "/status") { WriteJson(ns, 200, StatusJson()); return; }
            if (path == "/stop") { WriteJson(ns, 200, "{\"ok\":true,\"stopping\":true}"); Stop(); return; }
            if (path == "/frame.jpg" || path == "/look") { ServeFrame(ns, q); return; }
            if (path == "/stream") { ServeStream(ns, q); return; }
            WriteJson(ns, 404, "{\"ok\":false,\"error\":\"not found\"}");
        }
        catch { }
        finally { try { client.Close(); } catch { } }
    }

    static void AcceptLoop()
    {
        while (running)
        {
            try
            {
                TcpClient client = listener.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(HandleClient, client);
            }
            catch
            {
                if (!running) break;
            }
        }
    }

    static void IdleLoop()
    {
        while (running)
        {
            Thread.Sleep(1000);
            if (idleTimeoutSec > 0 && NowMs() - Interlocked.Read(ref lastRequestTicks) > idleTimeoutSec * 1000L)
            {
                Stop();
                break;
            }
        }
    }

    public static void Start(int portArg, int fpsArg, double scaleArg, int qualityArg, int idleArg)
    {
        if (running) return;
        MakeDpiAware();
        port = portArg;
        fps = Math.Max(1, Math.Min(30, fpsArg));
        scale = Math.Max(0.1, Math.Min(1.0, scaleArg));
        quality = Math.Max(10, Math.Min(95, qualityArg));
        idleTimeoutSec = idleArg > 0 ? idleArg : 600;
        captureX = GetSystemMetrics(76);
        captureY = GetSystemMetrics(77);
        captureW = GetSystemMetrics(78);
        captureH = GetSystemMetrics(79);
        if (captureW < 1 || captureH < 1) throw new Exception("Tela virtual indisponivel.");
        outW = Math.Max(1, (int)Math.Round(captureW * scale));
        outH = Math.Max(1, (int)Math.Round(captureH * scale));
        running = true;
        startedTicks = NowMs();
        lastRequestTicks = startedTicks;
        captureThread = new Thread(CaptureLoop);
        captureThread.IsBackground = true;
        captureThread.Start();
        long deadline = NowMs() + 5000;
        while (latestSeq == 0 && NowMs() < deadline) Thread.Sleep(10);
        if (latestSeq == 0) throw new Exception("Falha ao capturar o primeiro frame: " + lastError);
        listener = new TcpListener(IPAddress.Loopback, port);
        listener.Start();
        acceptThread = new Thread(AcceptLoop);
        acceptThread.IsBackground = true;
        acceptThread.Start();
        Thread idleThread = new Thread(IdleLoop);
        idleThread.IsBackground = true;
        idleThread.Start();
    }

    public static void Stop()
    {
        if (!running) return;
        running = false;
        try { if (listener != null) listener.Stop(); } catch { }
    }

    public static string ReadyJson()
    {
        return "{\"ok\":true,\"port\":" + port + ",\"fps\":" + fps + ",\"width\":" + outW + ",\"height\":" + outH +
            ",\"originalWidth\":" + captureW + ",\"originalHeight\":" + captureH +
            ",\"scale\":" + scale.ToString(CultureInfo.InvariantCulture) + ",\"quality\":" + quality + "}";
    }
}
'@ | Out-Null

try {
  [ArchiveScreenStream]::Start(
    [int]$script:Params['port'],
    [int]$(if ($script:Params.ContainsKey('fps')) { $script:Params['fps'] } else { 15 }),
    [double]$(if ($script:Params.ContainsKey('scale')) { $script:Params['scale'] } else { 0.75 }),
    [int]$(if ($script:Params.ContainsKey('quality')) { $script:Params['quality'] } else { 70 }),
    [int]$(if ($script:Params.ContainsKey('idleTimeoutSec')) { $script:Params['idleTimeoutSec'] } else { 600 })
  ) | Out-Null
  [Console]::Out.WriteLine([ArchiveScreenStream]::ReadyJson())
  [Console]::Out.Flush()
  while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    if ($line.Trim() -eq 'stop') { break }
  }
} catch {
  $msg = $_.Exception.Message
  if (-not $msg) { $msg = [string]$_ }
  $escaped = $msg.Replace('\', '\\').Replace('"', '\"').Replace("`r", ' ').Replace("`n", ' ')
  [Console]::Out.WriteLine('{"ok":false,"error":"' + $escaped + '"}')
  [Console]::Out.Flush()
  exit 1
} finally {
  try { [ArchiveScreenStream]::Stop() } catch { }
}
