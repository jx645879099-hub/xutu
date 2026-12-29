@echo off
setlocal
pushd "%~dp0"
runtime\node.exe --no-warnings cli.mjs list
echo Local URL http://127.0.0.1:18643/
netstat -ano | findstr "18643"
popd
pause
