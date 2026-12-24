@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Gongyan AI v1.1
echo 共研 AI 正在启动，请保留此窗口。结束时按 Ctrl+C。
node.exe launcher.mjs
if errorlevel 1 pause
