@echo off
cd /d "%~dp0"

start "Yilbasi Backend" cmd /k "cd /d "%~dp0" && backend\venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"
start "Yilbasi Frontend" cmd /k "cd /d "%~dp0" && backend\venv\Scripts\python.exe -m http.server 5510 --directory frontend"

timeout /t 4 /nobreak >nul
start "" "http://127.0.0.1:5510/index.html"