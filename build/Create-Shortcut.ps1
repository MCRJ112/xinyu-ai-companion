$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$name = [string]([char]0x5FC3) + [char]0x5C7F
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop ($name + '.lnk')
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($shortcutPath)
$sc.TargetPath = Join-Path $root 'Xinyu.exe'
$sc.WorkingDirectory = $root
$sc.IconLocation = (Join-Path $root 'build\icon.ico') + ',0'
$sc.Description = 'Xinyu AI companion'
$sc.Save()
Write-Host ('Created: ' + $shortcutPath)
