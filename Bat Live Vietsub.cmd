@echo off
setlocal
cd /d "%~dp0engine"
set PYTHONUTF8=1
set PYTHONNOUSERSITE=1
chcp 65001 >nul
title Live Vietsub
python -u server.py
if errorlevel 1 pause
