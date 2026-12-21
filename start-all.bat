@echo off
setlocal enabledelayedexpansion

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "ADB=%ROOT%\studymind-android\.tools\sdk\platform-tools\adb.exe"

echo ============================================
echo   StudyMind AI - USB Cable Launch All
echo ============================================

for %%P in (8000 5173 8081) do (
    echo Checking port %%P...
    for /f "tokens=5" %%A in ('netstat -ano ^| findstr ":%%P " ^| findstr "LISTENING"') do (
        if not "%%A"=="0" (
            echo Killing PID %%A on port %%P...
            taskkill /F /PID %%A >nul 2>&1
        )
    )
)

echo.
echo [1/4] Starting Backend (0.0.0.0:8000)...
start "StudyMind Backend" cmd /k "cd /d "%ROOT%\backend" && .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000"

echo [2/4] Starting Frontend (http://localhost:5173)...
start "StudyMind Frontend" cmd /k "cd /d "%ROOT%\frontend" && npm.cmd run dev"

echo [3/4] Starting Mobile Metro (localhost:8081 for USB)...
start "StudyMind Metro" cmd /k "cd /d "%ROOT%\studymind-android" && .\node_modules\.bin\expo.cmd start --dev-client --localhost"

echo [4/4] Connecting USB phone(s), forwarding ports, and launching Debug APK...
cd /d "%ROOT%\studymind-android"
"%ADB%" start-server >nul 2>&1
"%ADB%" devices

set "FOUND=0"
for /f "skip=1 tokens=1,2" %%D in ('"%ADB%" devices') do (
    if "%%E"=="device" (
        set "FOUND=1"
        echo.
        echo Device: %%D
        "%ADB%" -s %%D reverse tcp:8000 tcp:8000
        "%ADB%" -s %%D reverse tcp:8081 tcp:8081
        "%ADB%" -s %%D install -r StudyMind-AI-debug.apk
        "%ADB%" -s %%D shell monkey -p com.aistudy.planner -c android.intent.category.LAUNCHER 1 >nul 2>&1
    )
)

if "%FOUND%"=="0" (
    echo.
    echo No USB phone detected. Connect your phone via USB with USB Debugging enabled and re-run.
) else (
    echo.
    echo Done! Backend, Frontend, Metro, USB port forwarding, and Debug APK are running.
)
pause
