# Installs the packaged app (npm run package) for this Windows user:
#   %LOCALAPPDATA%\Programs\Fantom Studio\Fantom Studio.exe
# The app adds its own Start Menu shortcut the first time it opens.
param(
    [string]$Source = (Join-Path $PSScriptRoot '..\out\Fantom Studio-win32-x64'),
    [string]$Destination = (Join-Path $env:LOCALAPPDATA 'Programs\Fantom Studio'),
    [switch]$NoLaunch
)
$ErrorActionPreference = 'Stop'
$Source = (Resolve-Path -LiteralPath $Source).Path
$exe = Join-Path $Destination 'Fantom Studio.exe'
if (-not (Test-Path -LiteralPath (Join-Path $Source 'Fantom Studio.exe'))) { throw "No packaged build at $Source. Run: npm run package" }

# Close an open copy, so its files can be replaced.
$running = @(Get-Process -Name 'Fantom Studio' -ErrorAction SilentlyContinue | Where-Object { $_.Path -ieq $exe })
$running | ForEach-Object { $_.CloseMainWindow() | Out-Null }
$running | ForEach-Object { if (-not $_.WaitForExit(4000)) { Stop-Process -Id $_.Id -Force; $_.WaitForExit(4000) | Out-Null } }

New-Item -ItemType Directory -Force -Path $Destination | Out-Null
& robocopy.exe $Source $Destination /MIR /NFL /NDL /NJH /NJS /NP /R:2 /W:1 | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying the app failed (robocopy exit $LASTEXITCODE)." }
$global:LASTEXITCODE = 0
Write-Host "Installed $exe"
if (-not $NoLaunch) { Start-Process -FilePath $exe }
