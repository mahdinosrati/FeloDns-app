$ErrorActionPreference='Stop'
$n=(Get-Content brand.json -Raw|ConvertFrom-Json).name
Copy-Item src-tauri/target/release/felodns.exe "$n.exe" -Force
Copy-Item src-tauri/icons/icon.ico "$n.ico" -Force
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /platform:x64 /codepage:65001 /r:System.ServiceProcess.dll "/out:$($n)Resolver.exe" DnsService.cs
if($LASTEXITCODE){throw "Service build failed"}
& .\package.ps1 -Native
Move-Item FeloDns-Setup.msi "$n-3.2.1-x64.msi" -Force
