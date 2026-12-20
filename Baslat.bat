@echo off
chcp 65001 >nul
cd /d "%%~dp0"

set "PY_EXE=backend\venv\Scripts\python.exe"
if not exist "%%PY_EXE%%" (
    echo Sanal ortam olusturuluyor ve paketler kuruluyor...
    python -m venv backend\venv
    "%%PY_EXE%%" -m pip install -r backend\requirements.txt
)

start "Yilbasi Backend" cmd /k "%%PY_EXE%% -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"
start "Yilbasi Frontend" cmd /k "%%PY_EXE%% -m http.server 5500 --directory frontend"

timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:5500/index.html"
