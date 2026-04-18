@echo off
echo ========================================
echo   StempelUhr - Starting...
echo ========================================
echo.

:: Check Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please download it from https://nodejs.org
    pause
    exit /b 1
)

echo [1/4] Installing server dependencies...
cd /d "%~dp0server"
call npm install --silent
if %errorlevel% neq 0 (
    echo ERROR: Failed to install server dependencies
    pause
    exit /b 1
)

echo [2/4] Installing client dependencies...
cd /d "%~dp0client"
call npm install --silent
if %errorlevel% neq 0 (
    echo ERROR: Failed to install client dependencies
    pause
    exit /b 1
)

echo [3/4] Starting API server on http://localhost:3001 ...
cd /d "%~dp0server"
start "StempelUhr API" cmd /k "npm run dev"

echo [4/4] Starting frontend on http://localhost:5173 ...
cd /d "%~dp0client"
timeout /t 2 /nobreak >nul
start "StempelUhr Frontend" cmd /k "npm run dev"

echo.
echo ========================================
echo   Both servers are starting up!
echo   Open: http://localhost:5173
echo ========================================
echo.
timeout /t 4 /nobreak >nul
start http://localhost:5173
