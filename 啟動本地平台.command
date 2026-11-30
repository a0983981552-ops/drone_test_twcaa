#!/bin/bash
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  echo "❌ 找不到 Node.js，請先至 https://nodejs.org 安裝 Node.js 22.5 以上版本。"
  read -p "按 Enter 鍵離開..."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "📦 首次啟動，正在安裝必要套件..."
  npm install
fi

if [ ! -d "dist" ]; then
  echo "🔨 正在建置前端介面..."
  npm run build
fi

echo "🚀 正在啟動遙控無人機學科測驗平台（本地版）..."
(sleep 2 && open "http://localhost:3000") &
npm start
