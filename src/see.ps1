# Reads the text in scanned pages with the reader that is built into Windows. Nothing leaves this PC.
param([string]$File, [string]$Pages)
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
function Send-Line($o) { [Console]::Out.WriteLine((ConvertTo-Json $o -Compress -Depth 6)); [Console]::Out.Flush() }
# Windows skips tables with drawn lines. So the lines are taken out of the picture first, and kept to build the table again.
$code = @'
using System; using System.Collections.Generic;
public static class TideInk {
  static bool Dark(byte[] p, int i, int most = 15000) { return p[i] * 11 + p[i + 1] * 59 + p[i + 2] * 30 < most; }
  static void White(byte[] p, int w, int h, int x0, int y0, int x1, int y1) { for (int y = Math.Max(0, y0); y <= Math.Min(h - 1, y1); y++) for (int x = Math.Max(0, x0); x <= Math.Min(w - 1, x1); x++) { int i = (y * w + x) * 4; p[i] = p[i + 1] = p[i + 2] = 255; } }
  static List<int[]> Runs(bool[] d, int w, int h, bool down, int min, int thick) {
    var found = new List<int[]>(); int lanes = down ? w : h, len = down ? h : w;
    for (int a = 0; a < lanes; a++) { int from = -1, gap = 0, last = -1; for (int b = 0; b <= len; b++) {
      bool on = b < len && (down ? d[b * w + a] : d[a * w + b]); if (on) { if (from < 0) from = b; last = b; gap = 0; continue; } if (from < 0) continue; if (b < len && ++gap <= 2) continue;
      if (last - from >= min) { int thin = 0, n = 0; for (int k = from; k <= last; k += Math.Max(1, (last - from) / 24)) { int t = 1; for (int s = -1; s <= 1; s += 2) for (int q = a + s; q >= 0 && q < lanes && t <= thick + 1; q += s) { if (down ? d[k * w + q] : d[q * w + k]) t++; else break; } n++; if (t <= thick) thin++; } if (thin * 10 >= n * 6) found.Add(new[] { a, from, last }); }
      from = -1; gap = 0; } }
    var lines = new List<int[]>(); foreach (var r in found) { int[] at = null; for (int i = lines.Count - 1; i >= 0 && i > lines.Count - 400; i--) { var l = lines[i]; if (r[0] - l[1] <= 3 && r[1] <= l[3] + 6 && r[2] >= l[2] - 6) { at = l; break; } } if (at == null) lines.Add(new[] { r[0], r[0], r[1], r[2] }); else { at[1] = Math.Max(at[1], r[0]); at[2] = Math.Min(at[2], r[1]); at[3] = Math.Max(at[3], r[2]); } }
    return lines;
  }
  public static int[][] Lines(byte[] p, int w, int h) {
    var d = new bool[w * h]; var f = new bool[w * h]; for (int i = 0; i < d.Length; i++) { d[i] = Dark(p, i * 4); f[i] = Dark(p, i * 4, 20500); } int thick = Math.Max(5, w / 220);
    // Faint lines must be long, because blurred letters can touch each other.
    var across = Runs(d, w, h, false, Math.Max(40, w / 45), thick); across.AddRange(Runs(f, w, h, false, w / 16, thick)); var up = Runs(d, w, h, true, Math.Max(30, w / 60), thick); up.AddRange(Runs(f, w, h, true, w / 38, thick)); var outp = new List<int[]>();
    foreach (var l in up) { bool meets = l[3] - l[2] > w / 9; foreach (var a in across) { if (meets) break; if (a[2] - 6 <= l[1] && a[3] + 6 >= l[0] && (Math.Abs(a[0] - l[2]) < 12 || Math.Abs(a[1] - l[3]) < 12 || a[0] > l[2] && a[1] < l[3])) meets = true; } if (meets) outp.Add(new[] { 1, (l[0] + l[1]) / 2, l[2], l[3], l[0], l[1] }); }
    foreach (var a in across) outp.Add(new[] { 0, (a[0] + a[1]) / 2, a[2], a[3], a[0], a[1] });
    foreach (var l in outp) if (l[0] == 0) White(p, w, h, l[2] - 2, l[4] - 3, l[3] + 2, l[5] + 3); else White(p, w, h, l[4] - 3, l[2] - 2, l[5] + 3, l[3] + 2);
    return outp.ToArray();
  }
  public static void Hide(byte[] p, int w, int h, int x, int y, int bw, int bh) { White(p, w, h, x - 4, y - 5, x + bw + 4, y + bh + 5); }
  // How many places of about the size of a letter still hold ink.
  public static int Left(byte[] p, int w, int h) { int s = Math.Max(16, w / 90), n = 0; for (int y = 0; y + s <= h; y += s) for (int x = 0; x + s <= w; x += s) { int c = 0; for (int j = 0; j < s; j += 2) for (int i = 0; i < s; i += 2) if (Dark(p, ((y + j) * w + x + i) * 4)) c++; if (c * 4 * 12 > s * s) n++; } return n; }
}
'@
try {
  Add-Type -TypeDefinition $code -Language CSharp; Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime], [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime], [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime], [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime], [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime], [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics, ContentType = WindowsRuntime]
  $all = [WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
  $withResult = $all | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1; $noResult = $all | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
  function Wait-For($job, $type) { $t = $withResult.MakeGenericMethod($type).Invoke($null, @($job)); $null = $t.Wait(-1); $t.Result }
  function Wait-Done($job) { $t = $noResult.Invoke($null, @($job)); $null = $t.Wait(-1) }
  $reader = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
  if (-not $reader) { Send-Line @{ error = 'none' }; exit 0 }
  Send-Line @{ language = $reader.RecognizerLanguage.LanguageTag }
  $doc = Wait-For ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync((Wait-For ([Windows.Storage.StorageFile]::GetFileFromPathAsync($File)) ([Windows.Storage.StorageFile])))) ([Windows.Data.Pdf.PdfDocument])
  foreach ($n in ($Pages -split ',')) {
    try {
      $page = $doc.GetPage([uint32]([int]$n - 1)); $o = New-Object Windows.Data.Pdf.PdfPageRenderOptions; $long = [Math]::Max($page.Size.Width, $page.Size.Height); $k = [Math]::Min(3.2, [Math]::Min(4200, [Windows.Media.Ocr.OcrEngine]::MaxImageDimension) / $long); $o.DestinationWidth = [uint32]($page.Size.Width * $k); $o.DestinationHeight = [uint32]($page.Size.Height * $k)
      $s = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream; Wait-Done ($page.RenderToStreamAsync($s, $o)); $d = Wait-For ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder]); $w = [int]$d.PixelWidth; $h = [int]$d.PixelHeight
      $px = (Wait-For ($d.GetPixelDataAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Ignore, (New-Object Windows.Graphics.Imaging.BitmapTransform), [Windows.Graphics.Imaging.ExifOrientationMode]::IgnoreExifOrientation, [Windows.Graphics.Imaging.ColorManagementMode]::DoNotColorManage)) ([Windows.Graphics.Imaging.PixelDataProvider])).DetachPixelData()
      $rules = @([TideInk]::Lines($px, $w, $h) | ForEach-Object { , @($_[0..3]) }); $lines = @(); $ink = [TideInk]::Left($px, $w, $h); $left = $ink
      # What was read is covered, and the rest is read again: short numbers alone are often missed the first time.
      for ($try = 0; $try -lt 3 -and $left -gt 0; $try++) {
        $b = [Windows.Graphics.Imaging.SoftwareBitmap]::CreateCopyFromBuffer([System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions]::AsBuffer($px), [Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, $w, $h); $r = Wait-For ($reader.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult]); $b.Dispose(); if (-not $r.Lines.Count) { break }
        $lines += @(foreach ($l in $r.Lines) { , @(foreach ($t in $l.Words) { $q = $t.BoundingRect; [TideInk]::Hide($px, $w, $h, [int]$q.X, [int]$q.Y, [int]$q.Width, [int]$q.Height); @{ s = $t.Text; x = [int]$q.X; y = [int]$q.Y; w = [int]$q.Width; h = [int]$q.Height } }) }); $left = [TideInk]::Left($px, $w, $h)
      }
      Send-Line @{ page = [int]$n; w = $w; rules = $rules; ink = $ink; left = $left; lines = $lines }; $s.Dispose(); $page.Dispose()
    } catch { Send-Line @{ page = [int]$n; error = 'page' } }
  }
} catch { Send-Line @{ error = 'failed' } }
