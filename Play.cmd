@echo off
cd /d "%~dp0"
node tools/preview.cjs
if errorlevel 1 pause
