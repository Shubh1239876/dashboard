@echo off
REM ============================================
REM  PETRODESK Intelligence Terminal — Launcher
REM  Run this script to start both servers.
REM ============================================

echo.
echo  =============================================
echo   PETRODESK Intelligence Terminal
echo   Starting Backend + Frontend...
echo  =============================================
echo.

REM --- Start Backend (FastAPI + Uvicorn) ---
echo [1/2] Starting Backend on http://localhost:8000 ...
cd /d "%~dp0backend"
start "PETRODESK Backend" cmd /k "python main.py"

REM --- Wait for backend to boot ---
timeout /t 3 /nobreak > nul

REM --- Start Frontend (Vite Dev Server) ---
echo [2/2] Starting Frontend on http://localhost:5173 ...
cd /d "%~dp0frontend"
start "PETRODESK Frontend" cmd /k "npm run dev"

REM --- Wait then open browser ---
timeout /t 4 /nobreak > nul
echo.
echo  Opening dashboard in your browser...
start http://localhost:5173

echo.
echo  Both servers are running in separate windows.
echo  Close this window when done, or press Ctrl+C in each server window.
pause
