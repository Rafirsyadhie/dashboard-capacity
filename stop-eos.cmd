@echo off
rem Stop EOS Monitoring - double-click to run (see docs\LOCAL_USE.md).
cd /d "%~dp0"
title Stop EOS Monitoring
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop.ps1" %*
pause
