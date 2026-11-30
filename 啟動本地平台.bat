@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo 找不到 Node.js，請先至 https://nodejs.org 安裝 Node.js 22.5 以上版本。
  pause
  exit /b 1
)

if not exist node_modules (
  echo 首次啟動，正在安裝必要套件...
  call npm install
)

if not exist dist (
  echo 正在建置前端介面...
  call npm run build
)

echo 正在啟動遙控無人機學科測驗平台（本地版）...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"
call npm start
pause
