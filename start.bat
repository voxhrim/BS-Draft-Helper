@echo off
cd /d "%~dp0"
chcp 65001 >nul

where python >nul 2>&1
if %errorlevel%==0 (
    set "PY=python"
) else (
    where py >nul 2>&1
    if %errorlevel%==0 (
        set "PY=py"
    ) else (
        echo Python not found in PATH. Install Python from python.org with "Add python.exe to PATH".
        pause
        exit /b 1
    )
)

if exist "program\launcher.py" (
    where pythonw >nul 2>&1
    if not errorlevel 1 (
        start "" pythonw "program\launcher.py"
        exit /b 0
    )
    %PY% "program\launcher.py"
    exit /b %errorlevel%
)

echo Starting BS Draft Helper...
start "" /min cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:8000/"
%PY% "program\server.py"

echo.
echo Server stopped.
pause
