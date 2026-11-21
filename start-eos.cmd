@echo off
rem EOS Monitoring - double-click to run (see docs\LOCAL_USE.md).
cd /d "%~dp0"
title EOS Monitoring
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1" %*
if errorlevel 1 pause
