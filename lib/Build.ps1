$ErrorActionPreference = "Stop"
$root = Split-Path -Path $PSScriptRoot -Parent
$csc = "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
Add-Type -AssemblyName System.Drawing
$bm = [Drawing.Bitmap]::new(64,64)
$g = [Drawing.Graphics]::FromImage($bm)
$g.SmoothingMode = 'AntiAlias'
$g.Clear([Drawing.Color]::FromArgb(17,105,90))
$p = [Drawing.Pen]::new([Drawing.Color]::White,4)
$g.DrawLines($p,[Drawing.Point[]]@([Drawing.Point]::new(12,17),[Drawing.Point]::new(32,26),[Drawing.Point]::new(52,17),[Drawing.Point]::new(52,42),[Drawing.Point]::new(32,51),[Drawing.Point]::new(12,42),[Drawing.Point]::new(12,17)))
$g.DrawLine($p,32,26,32,51)
$g.FillEllipse([Drawing.Brushes]::Wheat,27,8,10,10)
$ico = [Drawing.Icon]::FromHandle($bm.GetHicon())
$icopath = Join-Path $PSScriptRoot 'mark.ico'
$out = [IO.File]::Create($icopath)
$ico.Save($out)
$out.Dispose()
$g.Dispose()
$bm.Dispose()
$filename=(-join [char[]](0x542f,0x52a8,0x53d9,0x56fe)) + '.exe'
& $csc /nologo /target:winexe /optimize+ /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll "/win32icon:$icopath" "/out:$(Join-Path $root $filename)" (Join-Path $PSScriptRoot 'Launcher.cs')
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
