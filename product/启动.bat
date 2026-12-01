@echo off
rem ============================================================
rem  心云 —— 双击这个文件
rem
rem  分工：
rem    · desktop\start.ps1  —— 启动宿主：起后端、开窗口、等窗口关掉后收尾
rem    · desktop\launch.mjs —— 后端＋页面服务（窗口不由它开：由 node 开的窗口渲染不出来）
rem
rem  日志：state\logs\host.log（启动过程）／ state\logs\main.log（后端）
rem ============================================================
setlocal
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=
set "PS=powershell"
where pwsh >nul 2>nul && set "PS=pwsh"
start "" /b "%PS%" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0desktop\start.ps1"
endlocal
