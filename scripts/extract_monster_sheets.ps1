param(
  [switch]$NormalizeOnly,
  [string[]]$Levels = @()
)

Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"

function Ensure-Directory {
  param([string]$Path)

  if (-not (Test-Path -LiteralPath $Path)) {
    New-Item -ItemType Directory -Path $Path | Out-Null
  }
}

function Invoke-GarbageCollection {
  [System.GC]::Collect()
  [System.GC]::WaitForPendingFinalizers()
  [System.GC]::Collect()
}

function Get-ColorDistance {
  param(
    [System.Drawing.Color]$A,
    [System.Drawing.Color]$B
  )

  $dr = [double]$A.R - [double]$B.R
  $dg = [double]$A.G - [double]$B.G
  $db = [double]$A.B - [double]$B.B

  return [Math]::Sqrt(($dr * $dr) + ($dg * $dg) + ($db * $db))
}

function Get-AverageColor {
  param([System.Drawing.Color[]]$Colors)

  if ($null -eq $Colors -or $Colors.Count -eq 0) {
    return [System.Drawing.Color]::FromArgb(255, 0, 0, 0)
  }

  $sumR = 0.0
  $sumG = 0.0
  $sumB = 0.0
  $sumA = 0.0

  foreach ($color in $Colors) {
    $sumR += $color.R
    $sumG += $color.G
    $sumB += $color.B
    $sumA += $color.A
  }

  $count = [double]$Colors.Count
  return [System.Drawing.Color]::FromArgb(
    [int][Math]::Round($sumA / $count),
    [int][Math]::Round($sumR / $count),
    [int][Math]::Round($sumG / $count),
    [int][Math]::Round($sumB / $count)
  )
}

function Get-BorderReferenceColor {
  param([System.Drawing.Bitmap]$Bitmap)

  $samplePoints = New-Object 'System.Collections.Generic.List[System.Drawing.Color]'
  $stepX = [Math]::Max([int]($Bitmap.Width / 12), 1)
  $stepY = [Math]::Max([int]($Bitmap.Height / 12), 1)

  for ($x = 0; $x -lt $Bitmap.Width; $x += $stepX) {
    $samplePoints.Add($Bitmap.GetPixel($x, 0))
    $samplePoints.Add($Bitmap.GetPixel($x, $Bitmap.Height - 1))
  }

  for ($y = 0; $y -lt $Bitmap.Height; $y += $stepY) {
    $samplePoints.Add($Bitmap.GetPixel(0, $y))
    $samplePoints.Add($Bitmap.GetPixel($Bitmap.Width - 1, $y))
  }

  $samplePoints.Add($Bitmap.GetPixel(0, 0))
  $samplePoints.Add($Bitmap.GetPixel($Bitmap.Width - 1, 0))
  $samplePoints.Add($Bitmap.GetPixel(0, $Bitmap.Height - 1))
  $samplePoints.Add($Bitmap.GetPixel($Bitmap.Width - 1, $Bitmap.Height - 1))

  return Get-AverageColor -Colors $samplePoints.ToArray()
}

function Remove-BackgroundFromBorders {
  param(
    [System.Drawing.Bitmap]$Bitmap,
    [double]$Tolerance
  )

  $width = $Bitmap.Width
  $height = $Bitmap.Height
  $visited = New-Object 'bool[,]' $width, $height
  $queue = [System.Collections.Generic.Queue[System.Drawing.Point]]::new()

  for ($x = 0; $x -lt $width; $x += 1) {
    $queue.Enqueue([System.Drawing.Point]::new($x, 0))
    $queue.Enqueue([System.Drawing.Point]::new($x, $height - 1))
  }

  for ($y = 1; $y -lt ($height - 1); $y += 1) {
    $queue.Enqueue([System.Drawing.Point]::new(0, $y))
    $queue.Enqueue([System.Drawing.Point]::new($width - 1, $y))
  }

  while ($queue.Count -gt 0) {
    $point = $queue.Dequeue()
    $x = $point.X
    $y = $point.Y

    if ($x -lt 0 -or $y -lt 0 -or $x -ge $width -or $y -ge $height) {
      continue
    }

    if ($visited[$x, $y]) {
      continue
    }

    $visited[$x, $y] = $true
    $current = $Bitmap.GetPixel($x, $y)

    if ($current.A -eq 0) {
      continue
    }

    $neighbors = @(
      [System.Drawing.Point]::new($x - 1, $y),
      [System.Drawing.Point]::new($x + 1, $y),
      [System.Drawing.Point]::new($x, $y - 1),
      [System.Drawing.Point]::new($x, $y + 1)
    )

    $neighborColors = @()
    foreach ($neighbor in $neighbors) {
      if ($neighbor.X -ge 0 -and $neighbor.Y -ge 0 -and $neighbor.X -lt $width -and $neighbor.Y -lt $height) {
        $neighborColors += $Bitmap.GetPixel($neighbor.X, $neighbor.Y)
      }
    }

    $markAsBackground = $false
    if ($neighborColors.Count -eq 0) {
      $markAsBackground = $true
    } else {
      foreach ($neighborColor in $neighborColors) {
        if ((Get-ColorDistance -A $current -B $neighborColor) -le $Tolerance) {
          $markAsBackground = $true
          break
        }
      }
    }

    if (-not $markAsBackground) {
      continue
    }

    $Bitmap.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, $current.R, $current.G, $current.B))

    foreach ($neighbor in $neighbors) {
      if ($neighbor.X -ge 0 -and $neighbor.Y -ge 0 -and $neighbor.X -lt $width -and $neighbor.Y -lt $height) {
        if (-not $visited[$neighbor.X, $neighbor.Y]) {
          $queue.Enqueue($neighbor)
        }
      }
    }
  }
}

function Remove-BackgroundByReferenceColor {
  param(
    [System.Drawing.Bitmap]$Bitmap,
    [System.Drawing.Color]$ReferenceColor,
    [double]$Tolerance
  )

  $width = $Bitmap.Width
  $height = $Bitmap.Height
  $visited = New-Object 'bool[,]' $width, $height
  $queue = [System.Collections.Generic.Queue[System.Drawing.Point]]::new()

  for ($x = 0; $x -lt $width; $x += 1) {
    $queue.Enqueue([System.Drawing.Point]::new($x, 0))
    $queue.Enqueue([System.Drawing.Point]::new($x, $height - 1))
  }

  for ($y = 1; $y -lt ($height - 1); $y += 1) {
    $queue.Enqueue([System.Drawing.Point]::new(0, $y))
    $queue.Enqueue([System.Drawing.Point]::new($width - 1, $y))
  }

  while ($queue.Count -gt 0) {
    $point = $queue.Dequeue()
    $x = $point.X
    $y = $point.Y

    if ($x -lt 0 -or $y -lt 0 -or $x -ge $width -or $y -ge $height) {
      continue
    }

    if ($visited[$x, $y]) {
      continue
    }

    $visited[$x, $y] = $true
    $current = $Bitmap.GetPixel($x, $y)

    if ($current.A -eq 0) {
      continue
    }

    if ((Get-ColorDistance -A $current -B $ReferenceColor) -gt $Tolerance) {
      continue
    }

    $Bitmap.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, $current.R, $current.G, $current.B))

    $queue.Enqueue([System.Drawing.Point]::new($x - 1, $y))
    $queue.Enqueue([System.Drawing.Point]::new($x + 1, $y))
    $queue.Enqueue([System.Drawing.Point]::new($x, $y - 1))
    $queue.Enqueue([System.Drawing.Point]::new($x, $y + 1))
  }
}

function Remove-GrayBackgroundFromBorders {
  param(
    [System.Drawing.Bitmap]$Bitmap,
    [int]$MaxChannelSpread = 28,
    [int]$MinBrightness = 35,
    [int]$MaxBrightness = 235
  )

  $width = $Bitmap.Width
  $height = $Bitmap.Height
  $visited = New-Object 'bool[,]' $width, $height
  $queue = [System.Collections.Generic.Queue[System.Drawing.Point]]::new()

  for ($x = 0; $x -lt $width; $x += 1) {
    $queue.Enqueue([System.Drawing.Point]::new($x, 0))
    $queue.Enqueue([System.Drawing.Point]::new($x, $height - 1))
  }

  for ($y = 1; $y -lt ($height - 1); $y += 1) {
    $queue.Enqueue([System.Drawing.Point]::new(0, $y))
    $queue.Enqueue([System.Drawing.Point]::new($width - 1, $y))
  }

  while ($queue.Count -gt 0) {
    $point = $queue.Dequeue()
    $x = $point.X
    $y = $point.Y

    if ($x -lt 0 -or $y -lt 0 -or $x -ge $width -or $y -ge $height) {
      continue
    }

    if ($visited[$x, $y]) {
      continue
    }

    $visited[$x, $y] = $true
    $current = $Bitmap.GetPixel($x, $y)

    if ($current.A -eq 0) {
      continue
    }

    $maxChannel = [Math]::Max($current.R, [Math]::Max($current.G, $current.B))
    $minChannel = [Math]::Min($current.R, [Math]::Min($current.G, $current.B))
    $brightness = [int][Math]::Round(($current.R + $current.G + $current.B) / 3.0)
    $isGrayish = (($maxChannel - $minChannel) -le $MaxChannelSpread) -and ($brightness -ge $MinBrightness) -and ($brightness -le $MaxBrightness)

    if (-not $isGrayish) {
      continue
    }

    $Bitmap.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, $current.R, $current.G, $current.B))

    $queue.Enqueue([System.Drawing.Point]::new($x - 1, $y))
    $queue.Enqueue([System.Drawing.Point]::new($x + 1, $y))
    $queue.Enqueue([System.Drawing.Point]::new($x, $y - 1))
    $queue.Enqueue([System.Drawing.Point]::new($x, $y + 1))
  }
}

function Remove-StrictGrayBackgroundFromBorders {
  param([System.Drawing.Bitmap]$Bitmap)

  Remove-GrayBackgroundFromBorders -Bitmap $Bitmap -MaxChannelSpread 10 -MinBrightness 35 -MaxBrightness 235
}

function Remove-LightBlueBackgroundFromBorders {
  param(
    [System.Drawing.Bitmap]$Bitmap,
    [int]$MinBrightness = 120,
    [int]$MaxBrightness = 245,
    [int]$MaxChannelSpread = 85
  )

  $width = $Bitmap.Width
  $height = $Bitmap.Height
  $visited = New-Object 'bool[,]' $width, $height
  $queue = [System.Collections.Generic.Queue[System.Drawing.Point]]::new()

  for ($x = 0; $x -lt $width; $x += 1) {
    $queue.Enqueue([System.Drawing.Point]::new($x, 0))
    $queue.Enqueue([System.Drawing.Point]::new($x, $height - 1))
  }

  for ($y = 1; $y -lt ($height - 1); $y += 1) {
    $queue.Enqueue([System.Drawing.Point]::new(0, $y))
    $queue.Enqueue([System.Drawing.Point]::new($width - 1, $y))
  }

  while ($queue.Count -gt 0) {
    $point = $queue.Dequeue()
    $x = $point.X
    $y = $point.Y

    if ($x -lt 0 -or $y -lt 0 -or $x -ge $width -or $y -ge $height) {
      continue
    }

    if ($visited[$x, $y]) {
      continue
    }

    $visited[$x, $y] = $true
    $current = $Bitmap.GetPixel($x, $y)

    if ($current.A -eq 0) {
      continue
    }

    $brightness = [int][Math]::Round(($current.R + $current.G + $current.B) / 3.0)
    $maxChannel = [Math]::Max($current.R, [Math]::Max($current.G, $current.B))
    $minChannel = [Math]::Min($current.R, [Math]::Min($current.G, $current.B))
    $channelSpread = $maxChannel - $minChannel
    $isLightBlue = ($brightness -ge $MinBrightness) -and ($brightness -le $MaxBrightness) -and ($current.B -ge $current.G) -and ($current.G -gt $current.R) -and (($current.B - $current.R) -ge 18) -and ($channelSpread -le $MaxChannelSpread)

    if (-not $isLightBlue) {
      continue
    }

    $Bitmap.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, $current.R, $current.G, $current.B))

    $queue.Enqueue([System.Drawing.Point]::new($x - 1, $y))
    $queue.Enqueue([System.Drawing.Point]::new($x + 1, $y))
    $queue.Enqueue([System.Drawing.Point]::new($x, $y - 1))
    $queue.Enqueue([System.Drawing.Point]::new($x, $y + 1))
  }
}

function Trim-TransparentBounds {
  param([System.Drawing.Bitmap]$Bitmap)

  $left = $Bitmap.Width
  $top = $Bitmap.Height
  $right = -1
  $bottom = -1

  for ($x = 0; $x -lt $Bitmap.Width; $x += 1) {
    for ($y = 0; $y -lt $Bitmap.Height; $y += 1) {
      if ($Bitmap.GetPixel($x, $y).A -gt 0) {
        if ($x -lt $left) { $left = $x }
        if ($y -lt $top) { $top = $y }
        if ($x -gt $right) { $right = $x }
        if ($y -gt $bottom) { $bottom = $y }
      }
    }
  }

  if ($right -lt $left -or $bottom -lt $top) {
    return $null
  }

  return [System.Drawing.Rectangle]::new($left, $top, $right - $left + 1, $bottom - $top + 1)
}

function Export-NormalizedSprite {
  param(
    [string]$SheetPath,
    [System.Drawing.Rectangle]$CropBox,
    [string]$OutputPath,
    [double]$Tolerance = 18,
    [string]$BackgroundMode = "AdaptiveBorderFlood",
    [int]$CanvasSize = 160,
    [int]$Padding = 12
  )

  $sourceBitmap = [System.Drawing.Bitmap]::FromFile($SheetPath)
  try {
    $cropped = $sourceBitmap.Clone($CropBox, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  } finally {
    $sourceBitmap.Dispose()
  }

  try {
    if ($BackgroundMode -eq "ReferenceColorFlood") {
      $referenceColor = Get-BorderReferenceColor -Bitmap $cropped
      Remove-BackgroundByReferenceColor -Bitmap $cropped -ReferenceColor $referenceColor -Tolerance $Tolerance
    } elseif ($BackgroundMode -eq "GrayCheckerFlood") {
      Remove-GrayBackgroundFromBorders -Bitmap $cropped
    } elseif ($BackgroundMode -eq "GrayCheckerStrict") {
      Remove-StrictGrayBackgroundFromBorders -Bitmap $cropped
    } elseif ($BackgroundMode -eq "LightBlueFlood") {
      Remove-LightBlueBackgroundFromBorders -Bitmap $cropped
    } else {
      Remove-BackgroundFromBorders -Bitmap $cropped -Tolerance $Tolerance
    }
    $bounds = Trim-TransparentBounds -Bitmap $cropped

    if ($null -eq $bounds) {
      throw "No visible pixels found after background removal for $OutputPath"
    }

    $trimmed = $cropped.Clone($bounds, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $target = New-Object System.Drawing.Bitmap($CanvasSize, $CanvasSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      try {
        $graphics = [System.Drawing.Graphics]::FromImage($target)
        try {
          $graphics.Clear([System.Drawing.Color]::Transparent)
          $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
          $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
          $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
          $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

          $maxTarget = $CanvasSize - ($Padding * 2)
          $scale = [Math]::Min($maxTarget / [double]$trimmed.Width, $maxTarget / [double]$trimmed.Height)
          $drawWidth = [int][Math]::Round($trimmed.Width * $scale)
          $drawHeight = [int][Math]::Round($trimmed.Height * $scale)
          $drawX = [int][Math]::Round(($CanvasSize - $drawWidth) / 2.0)
          $drawY = [int][Math]::Round(($CanvasSize - $drawHeight) / 2.0)

          $graphics.DrawImage($trimmed, [System.Drawing.Rectangle]::new($drawX, $drawY, $drawWidth, $drawHeight))
        } finally {
          $graphics.Dispose()
        }

        $target.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
      } finally {
        $target.Dispose()
      }
    } finally {
      $trimmed.Dispose()
    }
  } finally {
    $cropped.Dispose()
  }
}

function Get-RuntimeOutputPath {
  param(
    [string]$MonsterDir,
    [string]$SpriteName
  )

  $match = [System.Text.RegularExpressions.Regex]::Match($SpriteName, "^(?<type>[a-z]+)-(?<level>lv0|lv1|lv2|lv3|lvmax)\.png$")
  if (-not $match.Success) {
    throw "Unexpected sprite name format: $SpriteName"
  }

  $levelDir = Join-Path $MonsterDir $match.Groups["level"].Value
  Ensure-Directory -Path $levelDir
  return Join-Path $levelDir ($match.Groups["type"].Value + ".png")
}

function Get-SignificantOpaqueBounds {
  param(
    [System.Drawing.Bitmap]$Bitmap,
    [int]$MinAlpha = 12,
    [double]$RelativeAreaThreshold = 0.015,
    [int]$AbsoluteAreaThreshold = 24
  )

  $width = $Bitmap.Width
  $height = $Bitmap.Height
  $visited = New-Object 'bool[,]' $width, $height
  $components = New-Object System.Collections.ArrayList

  for ($y = 0; $y -lt $height; $y += 1) {
    for ($x = 0; $x -lt $width; $x += 1) {
      if ($visited[$x, $y]) {
        continue
      }

      $pixel = $Bitmap.GetPixel($x, $y)
      if ($pixel.A -le $MinAlpha) {
        $visited[$x, $y] = $true
        continue
      }

      $queue = [System.Collections.Generic.Queue[System.Drawing.Point]]::new()
      $queue.Enqueue([System.Drawing.Point]::new($x, $y))
      $visited[$x, $y] = $true

      $area = 0
      $minX = $x
      $minY = $y
      $maxX = $x
      $maxY = $y

      while ($queue.Count -gt 0) {
        $point = $queue.Dequeue()
        $area += 1

        if ($point.X -lt $minX) { $minX = $point.X }
        if ($point.Y -lt $minY) { $minY = $point.Y }
        if ($point.X -gt $maxX) { $maxX = $point.X }
        if ($point.Y -gt $maxY) { $maxY = $point.Y }

        foreach ($offset in @(
          @{ X = -1; Y = -1 }, @{ X = 0; Y = -1 }, @{ X = 1; Y = -1 },
          @{ X = -1; Y = 0 },                       @{ X = 1; Y = 0 },
          @{ X = -1; Y = 1 },  @{ X = 0; Y = 1 },  @{ X = 1; Y = 1 }
        )) {
          $nextX = $point.X + $offset.X
          $nextY = $point.Y + $offset.Y

          if ($nextX -lt 0 -or $nextY -lt 0 -or $nextX -ge $width -or $nextY -ge $height) {
            continue
          }

          if ($visited[$nextX, $nextY]) {
            continue
          }

          $visited[$nextX, $nextY] = $true
          $neighbor = $Bitmap.GetPixel($nextX, $nextY)
          if ($neighbor.A -gt $MinAlpha) {
            $queue.Enqueue([System.Drawing.Point]::new($nextX, $nextY))
          }
        }
      }

      [void]$components.Add([PSCustomObject]@{
        Area = $area
        Left = $minX
        Top = $minY
        Right = $maxX
        Bottom = $maxY
      })
    }
  }

  if ($components.Count -eq 0) {
    return $null
  }

  $largestArea = ($components | Measure-Object -Property Area -Maximum).Maximum
  $minimumArea = [Math]::Max($AbsoluteAreaThreshold, [int][Math]::Ceiling($largestArea * $RelativeAreaThreshold))
  $significant = $components | Where-Object { $_.Area -ge $minimumArea }

  if (-not $significant -or $significant.Count -eq 0) {
    $significant = $components | Sort-Object Area -Descending | Select-Object -First 1
  }

  $left = ($significant | Measure-Object -Property Left -Minimum).Minimum
  $top = ($significant | Measure-Object -Property Top -Minimum).Minimum
  $right = ($significant | Measure-Object -Property Right -Maximum).Maximum
  $bottom = ($significant | Measure-Object -Property Bottom -Maximum).Maximum

  return [System.Drawing.Rectangle]::new($left, $top, $right - $left + 1, $bottom - $top + 1)
}

function Normalize-RuntimeSprite {
  param(
    [string]$Path,
    [int]$CanvasSize = 160,
    [int]$Padding = 12,
    [int]$MinAlpha = 12
  )

  $bitmap = [System.Drawing.Bitmap]::FromFile($Path)
  try {
    $bounds = Get-SignificantOpaqueBounds -Bitmap $bitmap -MinAlpha $MinAlpha
    if ($null -eq $bounds) {
      throw "No visible pixels found for runtime sprite $Path"
    }

    $trimmed = $bitmap.Clone($bounds, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $target = New-Object System.Drawing.Bitmap($CanvasSize, $CanvasSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      try {
        $graphics = [System.Drawing.Graphics]::FromImage($target)
        try {
          $graphics.Clear([System.Drawing.Color]::Transparent)
          $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
          $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
          $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
          $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

          $maxTarget = $CanvasSize - ($Padding * 2)
          $scale = [Math]::Min($maxTarget / [double]$trimmed.Width, $maxTarget / [double]$trimmed.Height)
          $drawWidth = [int][Math]::Round($trimmed.Width * $scale)
          $drawHeight = [int][Math]::Round($trimmed.Height * $scale)
          $drawX = [int][Math]::Round(($CanvasSize - $drawWidth) / 2.0)
          $drawY = [int][Math]::Round(($CanvasSize - $drawHeight) / 2.0)

          $graphics.DrawImage($trimmed, [System.Drawing.Rectangle]::new($drawX, $drawY, $drawWidth, $drawHeight))
        } finally {
          $graphics.Dispose()
        }

        $tempPath = [System.IO.Path]::Combine([System.IO.Path]::GetDirectoryName($Path), ([System.IO.Path]::GetFileNameWithoutExtension($Path) + ".normalized.tmp.png"))
        if (Test-Path -LiteralPath $tempPath) {
          Remove-Item -LiteralPath $tempPath -Force
        }

        $target.Save($tempPath, [System.Drawing.Imaging.ImageFormat]::Png)
      } finally {
        $target.Dispose()
      }
    } finally {
      $trimmed.Dispose()
    }
  } finally {
    $bitmap.Dispose()
  }

  Move-Item -LiteralPath $tempPath -Destination $Path -Force
}

$root = Split-Path -Parent $PSScriptRoot
$monsterDir = Join-Path $root "assets\\monsters"
$sourceDir = Join-Path $PSScriptRoot "monster-source"

Ensure-Directory -Path $sourceDir

$sheets = @{
  "lv0" = @{
    File = "lv0.png"
    Tolerance = 34
    BackgroundMode = "ReferenceColorFlood"
    Sprites = @(
      @{ Name = "power-lv0.png"; Box = [System.Drawing.Rectangle]::new(40, 110, 520, 620) }
      @{ Name = "magic-lv0.png"; Box = [System.Drawing.Rectangle]::new(650, 80, 700, 650) }
      @{ Name = "speed-lv0.png"; Box = [System.Drawing.Rectangle]::new(1320, 120, 620, 580) }
      @{ Name = "guard-lv0.png"; Box = [System.Drawing.Rectangle]::new(430, 700, 610, 690) }
      @{ Name = "balanced-lv0.png"; Box = [System.Drawing.Rectangle]::new(1080, 760, 760, 610) }
    )
  }
  "lv1" = @{
    File = "lv1.png"
    Tolerance = 22
    BackgroundMode = "AdaptiveBorderFlood"
    Sprites = @(
      @{ Name = "power-lv1.png"; Box = [System.Drawing.Rectangle]::new(20, 30, 460, 460) }
      @{ Name = "magic-lv1.png"; Box = [System.Drawing.Rectangle]::new(470, 10, 580, 470) }
      @{ Name = "speed-lv1.png"; Box = [System.Drawing.Rectangle]::new(980, 20, 540, 460) }
      @{ Name = "guard-lv1.png"; Box = [System.Drawing.Rectangle]::new(170, 455, 560, 430) }
      @{ Name = "balanced-lv1.png"; Box = [System.Drawing.Rectangle]::new(760, 450, 600, 540) }
    )
  }
  "lv2" = @{
    File = "lv2.png"
    Tolerance = 22
    BackgroundMode = "AdaptiveBorderFlood"
    Sprites = @(
      @{ Name = "power-lv2.png"; Box = [System.Drawing.Rectangle]::new(20, 30, 470, 500) }
      @{ Name = "magic-lv2.png"; Box = [System.Drawing.Rectangle]::new(20, 20, 1120, 1540); SourceFile = "lv2-magic-balanced.png"; BackgroundMode = "GrayCheckerFlood"; Tolerance = 24 }
      @{ Name = "speed-lv2.png"; Box = [System.Drawing.Rectangle]::new(980, 20, 540, 460) }
      @{ Name = "guard-lv2.png"; Box = [System.Drawing.Rectangle]::new(180, 470, 620, 520) }
      @{ Name = "balanced-lv2.png"; Box = [System.Drawing.Rectangle]::new(1260, 20, 1100, 1540); SourceFile = "lv2-magic-balanced.png"; BackgroundMode = "GrayCheckerStrict"; Tolerance = 24 }
    )
  }
  "lv3" = @{
    File = "lv3.png"
    Tolerance = 24
    BackgroundMode = "GrayCheckerFlood"
    Sprites = @(
      @{ Name = "power-lv3.png"; Box = [System.Drawing.Rectangle]::new(170, 90, 760, 640) }
      @{ Name = "magic-lv3.png"; Box = [System.Drawing.Rectangle]::new(1010, 70, 720, 630) }
      @{ Name = "speed-lv3.png"; Box = [System.Drawing.Rectangle]::new(1870, 90, 720, 620) }
      @{ Name = "guard-lv3.png"; Box = [System.Drawing.Rectangle]::new(650, 840, 760, 560) }
      @{ Name = "balanced-lv3.png"; Box = [System.Drawing.Rectangle]::new(1540, 830, 710, 560) }
    )
  }
  "lvmax" = @{
    File = "lvmax.png"
    Tolerance = 26
    BackgroundMode = "LightBlueFlood"
    Sprites = @(
      @{ Name = "power-lvmax.png"; Box = [System.Drawing.Rectangle]::new(50, 25, 360, 350) }
      @{ Name = "magic-lvmax.png"; Box = [System.Drawing.Rectangle]::new(440, 5, 370, 360) }
      @{ Name = "speed-lvmax.png"; Box = [System.Drawing.Rectangle]::new(885, 20, 485, 340) }
      @{ Name = "guard-lvmax.png"; Box = [System.Drawing.Rectangle]::new(305, 420, 455, 275) }
      @{ Name = "balanced-lvmax.png"; Box = [System.Drawing.Rectangle]::new(760, 420, 370, 305) }
    )
  }
}

function Should-ProcessLevel {
  param([string]$LevelKey)

  if (-not $Levels -or $Levels.Count -eq 0) {
    return $true
  }

  return $Levels -contains $LevelKey
}

if (-not $NormalizeOnly) {
  foreach ($levelKey in ($sheets.Keys | Sort-Object)) {
    if (-not (Should-ProcessLevel -LevelKey $levelKey)) {
      continue
    }

    $sheetConfig = $sheets[$levelKey]
    $sheetPath = Join-Path $monsterDir $sheetConfig.File
    $archivedPath = Join-Path $sourceDir $sheetConfig.File

    if (Test-Path -LiteralPath $sheetPath) {
      if (-not (Test-Path -LiteralPath $archivedPath)) {
        Move-Item -LiteralPath $sheetPath -Destination $archivedPath
      } else {
        Remove-Item -LiteralPath $sheetPath
      }
    } elseif (-not (Test-Path -LiteralPath $archivedPath)) {
      continue
    }

    foreach ($sprite in $sheetConfig.Sprites) {
      $outputPath = Get-RuntimeOutputPath -MonsterDir $monsterDir -SpriteName $sprite.Name
      $spriteSheetPath = $archivedPath
      if ($sprite.ContainsKey("SourceFile")) {
        $spriteSheetPath = Join-Path $sourceDir $sprite.SourceFile
      }

      $spriteTolerance = $sheetConfig.Tolerance
      if ($sprite.ContainsKey("Tolerance")) {
        $spriteTolerance = $sprite.Tolerance
      }

      $spriteBackgroundMode = $sheetConfig.BackgroundMode
      if ($sprite.ContainsKey("BackgroundMode")) {
        $spriteBackgroundMode = $sprite.BackgroundMode
      }

      Export-NormalizedSprite -SheetPath $spriteSheetPath -CropBox $sprite.Box -OutputPath $outputPath -Tolerance $spriteTolerance -BackgroundMode $spriteBackgroundMode
      Write-Output ("OK " + $sprite.Name)
      Invoke-GarbageCollection
    }
  }
}

Get-ChildItem -Path $monsterDir -Recurse -File -Filter *.png | ForEach-Object {
  Normalize-RuntimeSprite -Path $_.FullName
  Write-Output ("Normalized " + $_.Name)
  Invoke-GarbageCollection
}
