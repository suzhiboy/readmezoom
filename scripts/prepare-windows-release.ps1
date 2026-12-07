param(
  [Parameter(Mandatory)] [string]$Tag,
  [Parameter(Mandatory)] [string]$RepositoryUrl,
  [switch]$IncludeOffline
)

$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..'
$version = (Get-Content -Raw -LiteralPath (Join-Path $root 'package.json') | ConvertFrom-Json).version
if ($Tag -ne "v$version") { throw 'The release tag must match package.json.' }

$bundle = Join-Path $root 'src-tauri/target/release/bundle/nsis'
$standard = Get-Item -LiteralPath (Join-Path $bundle "ReadmeZoom_${version}_x64-setup.exe")
$installers = @($standard)
if ($IncludeOffline) {
  $installers += Get-Item -LiteralPath (Join-Path $bundle "ReadmeZoom_${version}_x64-offline-setup.exe")
}
$signatures = @($installers | ForEach-Object { Get-Item -LiteralPath "$($_.FullName).sig" })
$signature = (Get-Content -Raw -LiteralPath $signatures[0].FullName).Trim()

$manifest = Join-Path $bundle 'latest.json'
@{
  version = $version
  platforms = @{
    'windows-x86_64' = @{
      url = "$($RepositoryUrl.TrimEnd('/'))/releases/download/$Tag/$($standard.Name)"
      signature = $signature
    }
  }
} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $manifest -Encoding utf8NoBOM

$checksumFile = Join-Path $bundle 'SHA256SUMS.txt'
$installers | ForEach-Object {
  $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLowerInvariant()
  "$hash  $($_.Name)"
} | Set-Content -LiteralPath $checksumFile -Encoding ascii

$installers.FullName
$signatures.FullName
(Get-Item -LiteralPath $manifest).FullName
(Get-Item -LiteralPath $checksumFile).FullName
