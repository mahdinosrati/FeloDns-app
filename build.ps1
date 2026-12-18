$ErrorActionPreference="Stop"
Set-Location -LiteralPath $PSScriptRoot
$writer=[Resources.ResourceWriter]::new("$pwd\FeloDns.g.resources")
try {
 foreach($name in 'Vazir-Regular.ttf','Vazir-Bold.ttf','OFL.txt'){
 $writer.AddResource($name.ToLowerInvariant(),[IO.File]::OpenRead("$pwd\$name"),$true)
 }
}finally{$writer.Dispose()}
$fx="$env:windir\Microsoft.NET\Framework64\v4.0.30319"
& "$fx\csc.exe" /nologo /target:winexe /codepage:65001 /win32manifest:app.manifest /win32icon:FeloDns.ico /resource:Main.xaml /resource:FeloDns.g.resources /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Xaml.dll /r:System.Net.Http.dll /r:System.Security.dll /r:System.Web.Extensions.dll "/r:$fx\WPF\PresentationFramework.dll" "/r:$fx\WPF\PresentationCore.dll" "/r:$fx\WPF\WindowsBase.dll" /out:FeloDns.exe FeloDns.cs Features.cs Updates.cs
if($LASTEXITCODE -ne 0){throw "Client build failed"}
& "$fx\csc.exe" /nologo /target:exe /platform:x64 /codepage:65001 /r:System.ServiceProcess.dll /out:FeloDnsResolver.exe DnsService.cs
if($LASTEXITCODE -ne 0){throw "Service build failed"}
