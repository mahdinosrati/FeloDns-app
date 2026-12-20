param([Parameter(Mandatory)][string]$Msi)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
$msiPath=(Resolve-Path -LiteralPath $Msi).Path
$wi=New-Object -ComObject WindowsInstaller.Installer
$db=$wi.OpenDatabase($msiPath,0)
function Read-ProductField([string]$field){
    $view=$db.OpenView("SELECT Value FROM Property WHERE Property='$field'")
    [void]$view.Execute()
    $value=$view.Fetch().StringData(1)
    [void]$view.Close()
    return $value
}
$name=Read-ProductField ProductName
$version=Read-ProductField ProductVersion
$code=Read-ProductField ProductCode
if($name -cnotmatch '^[A-Za-z][A-Za-z0-9]{2,30}$' -or $version -notmatch '^\d+\.\d+\.\d+$' -or $code -notmatch '^\{[0-9A-F-]{36}\}$'){throw 'Invalid MSI identity'}
$view=$db.OpenView('SELECT Shortcut,Directory_,Component_ FROM Shortcut')
[void]$view.Execute()
$targets=@()
while($row=$view.Fetch()){
    if($row.StringData(3) -eq 'Client'){$targets+=$row.StringData(2)}
}
[void]$view.Close()
if($targets -notcontains 'DesktopFolder' -or $targets -notcontains 'ProgramMenuFolder'){throw 'Missing client shortcut'}
$hash=(Get-FileHash -LiteralPath $msiPath -Algorithm SHA256).Hash
$out=Join-Path (Split-Path $msiPath) "$name-$version-Setup-x64.exe"
$obj=Join-Path $root 'obj\installer'
New-Item -ItemType Directory -Force -Path $obj | Out-Null
$identity='internal static class Product {public const string Name="'+$name+'", Version="'+$version+'", Code="'+$code+'", Hash="'+$hash+'";}'
$meta='[assembly:System.Reflection.AssemblyFileVersion("'+$version+'.0")][assembly:System.Reflection.AssemblyProduct("'+$name+' Setup")]'
Set-Content -LiteralPath "$obj\Product.cs" -Encoding ASCII -Value ($meta+$identity)
$framework="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$pack=[IO.Path]::GetFileNameWithoutExtension($out)+'.g.resources'
$rw=[Resources.ResourceWriter]::new("$obj\$pack")
try{
    $rw.AddResource('dastkhat-regular.ttf',[IO.File]::OpenRead("$root\installer\Dastkhat-Regular.ttf"),$true)
}finally{$rw.Dispose()}
& "$framework\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ "/win32manifest:$root\app.manifest" "/out:$out" "/win32icon:$root\src-tauri\icons\icon.ico" "/resource:$obj\$pack,$pack" "/resource:$root\installer\Setup.xaml,Setup.xaml" "/resource:$root\web\logo.png,Logo.png" "/resource:$root\web\public\Dastkhat-OFL.txt,OFL.txt" "/resource:$msiPath,Payload.msi" "/r:$framework\WPF\PresentationFramework.dll" "/r:$framework\WPF\PresentationCore.dll" "/r:$framework\WPF\WindowsBase.dll" "/r:$framework\System.Xaml.dll" "$obj\Product.cs" "$root\installer\Setup.cs"
if($LASTEXITCODE){throw 'EXE compilation failed'}
Get-FileHash -LiteralPath $out -Algorithm SHA256
