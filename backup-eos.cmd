@echo off
rem Back up EOS Monitoring - double-click to run (see docs\LOCAL_USE.md).
cd /d "%~dp0"
title Back up EOS Monitoring
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\backup.ps1" %*
pause
