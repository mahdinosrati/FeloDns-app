param([switch]$Native)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!$Native) { & .\build.ps1 }
$version = '3.14.1'
$expected = '15D50463C73DCE31FBEA5440AC33AF47E92D54D4188166D207E9E39577B8FE0F'
$cache = Join-Path $PSScriptRoot 'obj'
New-Item -ItemType Directory -Force -Path $cache | Out-Null
$package = Join-Path $cache "wix.$version.nupkg"
if (!(Test-Path -LiteralPath $package)) {
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/wix/$version/wix.$version.nupkg" -OutFile $package
}
if ((Get-FileHash $package -Algorithm SHA256).Hash -ne $expected) { throw 'WiX package checksum mismatch' }
$dir = Join-Path $cache 'wix'
[IO.Compression.ZipFile]::ExtractToDirectory($package, $dir, $true)
& "$dir\tools\candle.exe" -nologo -arch x64 -out obj\Setup.wixobj Setup.wxs
if ($LASTEXITCODE -ne 0) { throw 'WiX compilation failed' }
& "$dir\tools\light.exe" -nologo -pdbout obj\Setup.wixpdb -out FeloDns-Setup.msi obj\Setup.wixobj
if ($LASTEXITCODE -ne 0) { throw 'MSI packaging failed' }
Get-FileHash FeloDns-Setup.msi -Algorithm SHA256

