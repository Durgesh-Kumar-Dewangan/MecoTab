@echo off
setlocal enabledelayedexpansion
title ZaQDesk Windows EXE Builder

echo ========================================================
echo   ZaQDesk - Building Native Windows Installer (.exe)
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed. Download LTS from https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/4] Installing project dependencies...
  call npm install
  if errorlevel 1 goto :fail
) else (
  echo [1/4] Project dependencies already installed.
)

if not exist node_modules\electron (
  echo [2/4] Installing Electron packager dev dependencies...
  call npm install --save-dev electron electron-builder esbuild
  if errorlevel 1 goto :fail
) else (
  echo [2/4] Electron packager already installed.
)

echo [3/4] Building web UI (dist/) and bundled server (dist-electron/server.mjs)...
call npm run build
if errorlevel 1 goto :fail
call npm run electron:bundle-server
if errorlevel 1 goto :fail

echo [4/4] Packaging Windows NSIS installer and Portable .exe into release\ ...
call npx electron-builder --win nsis portable
if errorlevel 1 goto :fail

echo.
echo ========================================================
echo   SUCCESS! Your ZaQDesk .exe packages are in:
echo   %CD%\release\
echo ========================================================
explorer "%CD%\release"
pause
exit /b 0

:fail
echo.
echo [ERROR] Build failed. Check the messages above.
pause
exit /b 1
