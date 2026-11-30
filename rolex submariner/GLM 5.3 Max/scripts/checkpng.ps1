param(
  [Parameter(Mandatory = $true)][string]$File,
  [int]$Step = 8
)
# Coarse pixel census of a PNG without a browser (System.Drawing).
Add-Type -AssemblyName System.Drawing
$bmp = [System.Drawing.Bitmap]::FromFile((Resolve-Path $File))
$w = $bmp.Width
$h = $bmp.Height
$stats = @{
  dark   = 0   # luma < 70
  light  = 0   # luma > 200
  blue   = 0   # b - r > 60 and b > 120
  ivory  = 0   # luma > 190, near-neutral
  total  = 0
}
for ($y = 0; $y -lt $h; $y += $Step) {
  for ($x = 0; $x -lt $w; $x += $Step) {
    $c = $bmp.GetPixel($x, $y)
    $l = 0.2126 * $c.R + 0.7152 * $c.G + 0.0722 * $c.B
    $stats.total++
    if ($l -lt 70) { $stats.dark++ }
    if ($l -gt 200) { $stats.light++ }
    if (($c.B - $c.R) -gt 60 -and $c.B -gt 120) { $stats.blue++ }
    if ($l -gt 190 -and [Math]::Abs($c.R - $c.G) -lt 18 -and [Math]::Abs($c.G - $c.B) -lt 18) { $stats.ivory++ }
  }
}
# region sample: percent columns at a given height fraction
function Sample-Row([double]$yFrac) {
  $y = [int]($h * $yFrac)
  $vals = @()
  foreach ($xFrac in 0.15, 0.3, 0.45, 0.6, 0.75, 0.9) {
    $c = $bmp.GetPixel([int]($w * $xFrac), $y)
    $vals += "$($c.R),$($c.G),$($c.B)"
  }
  return $vals -join '  '
}
Write-Host "file: $File ($w x $h, sample step $Step, n=$($stats.total))"
Write-Host ("dark={0} ({1:P1})  light={2} ({3:P1})  blue={4}  ivory={5}" -f `
  $stats.dark, ($stats.dark / $stats.total), $stats.light, ($stats.light / $stats.total), $stats.blue, $stats.ivory)
Write-Host "row@25%: $(Sample-Row 0.25)"
Write-Host "row@50%: $(Sample-Row 0.50)"
Write-Host "row@75%: $(Sample-Row 0.75)"
$bmp.Dispose()
