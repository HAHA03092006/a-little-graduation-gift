@echo off
cd /d "%~dp0"
if not exist node_modules\vite call npm.cmd ci
node tools\editor.mjs
pause
