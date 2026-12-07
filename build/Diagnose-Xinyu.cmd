@echo off
setlocal
set "ELECTRON_RUN_AS_NODE="
set "ELECTRON_NO_ATTACH_CONSOLE="
set "XINYU_DEBUG_LOG=%~dp0startup.log"
echo ======================================
echo   Xinyu - Diagnose startup
echo ======================================
echo.
echo Starting Xinyu-Runtime.exe --no-sandbox --disable-gpu ...
echo.
if not exist "%~dp0Xinyu-Runtime.exe" (
  echo [ERROR] Xinyu-Runtime.exe was not found.
  pause
  exit /b 1
)
start "" /wait "%~dp0Xinyu-Runtime.exe" --no-sandbox --disable-gpu
set "EXIT_CODE=%ERRORLEVEL%"
echo.
echo Xinyu exited with code: %EXIT_CODE%
echo.
if exist "%~dp0startup.log" (
  echo ---------- startup.log ----------
  type "%~dp0startup.log"
  echo ---------------------------------
) else (
  echo startup.log was not created.
)
echo.
pause
