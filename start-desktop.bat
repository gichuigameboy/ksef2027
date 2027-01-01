@echo off
setlocal EnableDelayedExpansion
title Dawamu OS - Academic Environment
echo =========================================================
echo   Launching Dawamu OS Desktop with EduGuard...
echo =========================================================

cd /d "%~dp0"
set "ROOT_DIR=%CD%"

:: 1. Detect a real working Python executable (ignore Microsoft Store stub)
set "PY_EXE="
if exist "%ROOT_DIR%\EduGuard\backend\.venv\Scripts\python.exe" (
    set "PY_EXE=%ROOT_DIR%\EduGuard\backend\.venv\Scripts\python.exe"
)
if not defined PY_EXE (
    for /d %%D in ("%LOCALAPPDATA%\Programs\Python\Python3*") do (
        if exist "%%D\python.exe" set "PY_EXE=%%D\python.exe"
    )
)
if not defined PY_EXE (
    for /d %%D in ("C:\Program Files\Python3*" "C:\Python3*") do (
        if exist "%%D\python.exe" set "PY_EXE=%%D\python.exe"
    )
)
if not defined PY_EXE (
    python -c "import sys; sys.exit(0)" >nul 2>nul
    if !errorlevel! equ 0 set "PY_EXE=python"
)

:: Stop any stale listeners on 8080 / 8000 before starting fresh
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8080 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul

:: 2. Start EduGuard FastAPI Backend on 127.0.0.1:8000 (if Python + uvicorn available)
if defined PY_EXE (
    if exist "%ROOT_DIR%\EduGuard\backend\app\main.py" (
        "%PY_EXE%" -c "import uvicorn" >nul 2>nul
        if !errorlevel! equ 0 (
            echo [1/3] Starting EduGuard FastAPI Backend on http://127.0.0.1:8000...
            start "EduGuard-Backend" /MIN "%PY_EXE%" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --app-dir "%ROOT_DIR%\EduGuard\backend"
        ) else (
            echo [1/3] EduGuard Python backend dependencies not installed yet; continuing in offline-ready mode.
        )
    )
) else (
    echo [1/3] Python not detected; using built-in Windows HTTP server for Dawamu OS.
)

:: 3. Check if Electron native engine is installed locally
set "ELECTRON_EXE=%ROOT_DIR%\node_modules\electron\dist\electron.exe"
if exist "%ELECTRON_EXE%" (
    echo [2/2] Launching Dawamu OS Fullscreen with Electron native engine...
    start /WAIT "" "%ELECTRON_EXE%" . --kiosk %*
    goto :cleanup
)
if exist "%ROOT_DIR%\node_modules\.bin\electron.cmd" (
    echo [2/2] Launching Dawamu OS Fullscreen with Electron native engine...
    call "%ROOT_DIR%\node_modules\.bin\electron.cmd" . --kiosk %*
    goto :cleanup
)

:: 4. Start Local Static HTTP Server on http://127.0.0.1:8080 (Python or built-in PowerShell fallback)
echo [2/3] Starting Dawamu OS Local Server on http://127.0.0.1:8080...
if defined PY_EXE (
    start "Dawamu-StaticServer" /MIN "%PY_EXE%" -m http.server 8080 --bind 127.0.0.1 --directory "%ROOT_DIR%"
) else (
    start "Dawamu-StaticServer" /MIN powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT_DIR%\tools\static-server.ps1" -Port 8080 -RootDir "%ROOT_DIR%"
)

:: Wait until http://127.0.0.1:8080 is genuinely accepting connections (up to 10 seconds)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0;$i -lt 40;$i++){ try { $r=Invoke-WebRequest -Uri 'http://127.0.0.1:8080/index.html' -UseBasicParsing -TimeoutSec 1; if($r.StatusCode -eq 200){ $ok=$true; break } } catch {}; Start-Sleep -Milliseconds 250 }; if(-not $ok){ exit 1 }"
if errorlevel 1 (
    echo [ERROR] Local server on http://127.0.0.1:8080 failed to start.
    pause
    goto :cleanup
)

:: 5. Locate Browser (Chrome or Edge) for Desktop App Mode
set "BROWSER_EXE="
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    set "BROWSER_EXE=C:\Program Files\Google\Chrome\Application\chrome.exe"
) else if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
    set "BROWSER_EXE=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
) else if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
    set "BROWSER_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"
) else if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
    set "BROWSER_EXE=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
) else if exist "C:\Program Files\Microsoft\Edge\Application\msedge.exe" (
    set "BROWSER_EXE=C:\Program Files\Microsoft\Edge\Application\msedge.exe"
) else if exist "%LocalAppData%\Microsoft\Edge\Application\msedge.exe" (
    set "BROWSER_EXE=%LocalAppData%\Microsoft\Edge\Application\msedge.exe"
)

echo [3/3] Opening Dawamu OS Desktop App (http://127.0.0.1:8080)...
if defined BROWSER_EXE (
    start /WAIT "" "%BROWSER_EXE%" --app=http://127.0.0.1:8080/index.html --start-maximized --user-data-dir="%LOCALAPPDATA%\DawamuOS\AppProfile"
) else (
    start /WAIT http://127.0.0.1:8080/index.html
)

:cleanup
echo Shutting down Dawamu OS background processes...
taskkill /FI "WINDOWTITLE eq Dawamu-StaticServer*" /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq EduGuard-Backend*" /F >nul 2>nul
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8080 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul
exit /b 0
