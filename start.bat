@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONNOUSERSITE=1"
set "PYTHONPATH="
set "PYTHONDONTWRITEBYTECODE=1"
set "PY=python"
python -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 set "PY=py -3"
%PY% -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 goto failed
if exist "vendor\packages-win64-py313.zip" (
  %PY% -c "import sys,sysconfig;sys.exit(not(sys.implementation.name=='cpython' and sys.version_info[:2]==(3,13) and sysconfig.get_platform()=='win-amd64' and not sysconfig.get_config_var('Py_GIL_DISABLED')))"
  if not errorlevel 1 goto bundled
)
if not exist ".venv\Scripts\python.exe" (
  %PY% -m venv .venv
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" -c "import fastapi, uvicorn, networkx, httpx" 2>nul
if errorlevel 1 (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" run_local.py
goto done
:bundled
%PY% -S run_local.py --bundled
:done
if errorlevel 1 goto failed
exit /b 0
:failed
echo FinShield could not start. Check the error above.
echo Use 64-bit Python 3.13 for offline startup, or Python 3.10+ with internet for initial setup.
pause
exit /b 1
