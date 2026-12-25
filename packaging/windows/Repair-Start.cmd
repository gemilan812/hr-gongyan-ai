@echo off
setlocal DisableDelayedExpansion
set "app=%LOCALAPPDATA%\GongyanAI"
if not exist "%app%\node.exe" goto missing
if not exist "%app%\launcher.mjs" goto missing
copy /y "%~dp0Start.cmd" "%app%\Start.cmd" >nul
if errorlevel 1 goto failed
echo Launch repair installed. Starting Gongyan AI.
"%app%\node.exe" "%app%\launcher.mjs"
if not errorlevel 1 exit /b 0
echo Gongyan AI could not start. See the error above.
pause
exit /b 1

:missing
echo Gongyan AI was not found. Run the updated installer.
pause
exit /b 1

:failed
echo Windows could not replace Start.cmd. Extract this ZIP before running the repair.
pause
exit /b 1
