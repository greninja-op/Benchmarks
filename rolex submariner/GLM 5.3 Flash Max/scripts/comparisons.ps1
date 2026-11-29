# Side-by-side reference comparisons (PowerShell System.Drawing)
param()
$ws = "C:\ARJUN\PROJECTS\glm flash 5.3"
Add-Type -AssemblyName System.Drawing
$outDir = "$ws\qa\reference-comparisons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$pairs = @(
  @{ ref = "$ws\references\keyframes\phase01-arrival-pose.png";   cap = "$ws\qa\screenshots\desktop\p0060-final.png"; out = "phase01-arrival.png" },
  @{ ref = "$ws\references\keyframes\phase02-cyclops-date.png";   cap = "$ws\qa\screenshots\desktop\p0130-final.png"; out = "phase02-date.png" },
  @{ ref = "$ws\references\keyframes\phase03-crown.png";          cap = "$ws\qa\screenshots\desktop\p0210-final.png"; out = "phase03-crown.png" },
  @{ ref = "$ws\references\keyframes\phase04-bezel.png";          cap = "$ws\qa\screenshots\desktop\p0320-final.png"; out = "phase04-bezel.png" },
  @{ ref = "$ws\references\keyframes\phase05-front-explosion.png"; cap = "$ws\qa\screenshots\desktop\p0460-final.png"; out = "phase05-explosion.png" },
  @{ ref = "$ws\references\keyframes\phase07-lume-lowres.png";    cap = "$ws\qa\screenshots\desktop\p0670-final.png"; out = "phase07-lume.png" },
  @{ ref = "$ws\references\keyframes\phase09-impact.png";         cap = "$ws\qa\screenshots\desktop\p0840-final.png"; out = "phase09-impact.png" },
  @{ ref = "$ws\references\keyframes\phase11-finale.png";         cap = "$ws\qa\screenshots\desktop\p1000-final.png"; out = "phase11-finale.png" }
)

foreach ($p in $pairs) {
  if (-not (Test-Path $p.ref) -or -not (Test-Path $p.cap)) { Write-Host "skip $($p.out)"; continue }
  $ref = [System.Drawing.Image]::FromFile($p.ref)
  $cap = [System.Drawing.Image]::FromFile($p.cap)
  $h = 620
  $rw = [int]($ref.Width * $h / $ref.Height)
  $cw = [int]($cap.Width * $h / $cap.Height)
  $gap = 18
  $w = $rw + $gap + $cw
  $bmp = New-Object System.Drawing.Bitmap -ArgumentList $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::FromArgb(24, 28, 34))
  $g.DrawImage($ref, 0, 0, $rw, $h)
  $g.DrawImage($cap, $rw + $gap, 0, $cw, $h)
  $font = New-Object System.Drawing.Font('Arial', 13, [System.Drawing.FontStyle]::Bold)
  $bsh = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(230, 235, 240))
  $g.DrawString('PDF REFERENCE', $font, $bsh, 10, 4)
  $g.DrawString('BROWSER CAPTURE', $font, $bsh, ($rw + $gap + 10), 4)
  $g.Dispose()
  $bmp.Save("$outDir\$($p.out)", [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $ref.Dispose()
  $cap.Dispose()
  Write-Host "wrote $($p.out)"
}

