@echo off
rem Double-cliquez ici pour ouvrir le Musee des Reussites dans votre navigateur.
cd /d "%~dp0"
title Musee des Reussites - serveur local
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\serveur.ps1"
if errorlevel 1 (
  echo.
  echo PowerShell indisponible : tentative avec Python...
  start "" http://localhost:8765/
  python -m http.server 8765 || py -m http.server 8765
  pause
)
