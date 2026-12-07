@echo off
setlocal
if not exist "%~dp0Xinyu.exe" (
  echo [Xinyu] Xinyu.exe was not found next to this launcher.
  pause
  exit /b 1
)
start "" "%~dp0Xinyu.exe"
exit /b 0
