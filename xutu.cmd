@echo off
setlocal
"%~dp0runtime\node.exe" --no-warnings "%~dp0cli.mjs" %*
exit /b %errorlevel%
