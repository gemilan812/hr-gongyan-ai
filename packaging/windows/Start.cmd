@echo off
setlocal DisableDelayedExpansion
title Gongyan AI
echo Starting Gongyan AI. Keep this window open while using the app.
"%~dp0node.exe" "%~dp0launcher.mjs"
if not errorlevel 1 exit /b 0
echo Gongyan AI could not start. See the error above.
pause
exit /b 1
