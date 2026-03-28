param(
  [string]$EnvId = "card-learning-env-9eiw0k94d03584",
  [string]$SourceRoot = "scripts/monster-upload",
  [string]$CloudRoot = "monster-icons"
)

$ErrorActionPreference = "Stop"

$tcbCommand = (Get-Command "tcb.cmd" -ErrorAction SilentlyContinue).Source
if (-not $tcbCommand) {
  $tcbCommand = (Get-Command "tcb" -ErrorAction SilentlyContinue).Source
}

if (-not $tcbCommand) {
  throw "CloudBase CLI not found. Please make sure tcb is installed and available in PATH."
}

function Resolve-WorkspacePath {
  param([string]$RelativePath)

  if ([System.IO.Path]::IsPathRooted($RelativePath)) {
    return $RelativePath
  }

  return Join-Path (Split-Path -Parent $PSScriptRoot) $RelativePath
}

$resolvedSourceRoot = Resolve-WorkspacePath -RelativePath $SourceRoot

if (-not (Test-Path -LiteralPath $resolvedSourceRoot)) {
  throw "Source folder not found: $resolvedSourceRoot"
}

$files = Get-ChildItem -Path $resolvedSourceRoot -Recurse -File -Filter *.png |
  Sort-Object FullName

if (-not $files.Count) {
  throw "No monster png files found under $resolvedSourceRoot"
}

Write-Host "Uploading $($files.Count) monster assets to CloudBase..." -ForegroundColor Cyan

foreach ($file in $files) {
  $levelName = Split-Path -Parent $file.FullName | Split-Path -Leaf
  $cloudPath = ($CloudRoot.TrimEnd("/") + "/" + $levelName + "/" + $file.Name).Replace("\", "/")

  Write-Host "-> $cloudPath" -ForegroundColor Yellow
  & $tcbCommand storage upload $file.FullName $cloudPath -e $EnvId

  if ($LASTEXITCODE -ne 0) {
    throw "Upload failed for $($file.FullName)"
  }
}

Write-Host "All monster assets uploaded." -ForegroundColor Green
