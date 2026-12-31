#!/usr/bin/env bash
# 同时启动 vue-template 前端与 backend 后端开发服务
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/vue-template"

if [ ! -d "$BACKEND_DIR" ] || [ ! -d "$FRONTEND_DIR" ]; then
  echo "未找到 backend 或 vue-template 目录：$ROOT_DIR" >&2
  exit 1
fi

if [ ! -d "$BACKEND_DIR/node_modules" ]; then
  echo "[backend] 未找到 node_modules，正在安装依赖..."
  (cd "$BACKEND_DIR" && npm install --no-audit --no-fund)
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  if command -v pnpm >/dev/null 2>&1; then
    echo "[frontend] 未找到 node_modules，正在安装依赖..."
    (cd "$FRONTEND_DIR" && pnpm install)
  else
    echo "未找到 pnpm，请先安装 pnpm 或手动安装前端依赖" >&2
    exit 1
  fi
fi

port_in_use() {
  node -e "
    const net = require('net')
    const socket = net.connect(Number(process.argv[1]), '127.0.0.1')
    socket.on('connect', () => { socket.destroy(); process.exit(0) })
    socket.on('error', () => process.exit(1))
    setTimeout(() => process.exit(1), 500)
  " "$1"
}

pids=()

kill_tree() {
  local pid="$1"
  local child
  for child in $(pgrep -P "$pid" 2>/dev/null || true); do
    kill_tree "$child"
  done
  kill "$pid" 2>/dev/null || true
}

cleanup() {
  trap - INT TERM EXIT
  if [ "${#pids[@]}" -eq 0 ]; then return; fi
  echo ""
  echo "正在停止前后端服务..."
  for pid in "${pids[@]}"; do
    [ -n "$pid" ] && kill_tree "$pid"
  done
  wait 2>/dev/null || true
}

if port_in_use 3000; then
  echo "端口 3000 已被占用，跳过启动后端（可能后端已在运行）"
else
  echo "启动后端：http://localhost:3000/api"
  (cd "$BACKEND_DIR" && npm run start:dev) &
  pids+=($!)
fi

if port_in_use 5173; then
  echo "端口 5173 已被占用，跳过启动前端（可能前端已在运行）"
else
  echo "启动前端：http://localhost:5173"
  (cd "$FRONTEND_DIR" && pnpm dev) &
  pids+=($!)
fi

if [ "${#pids[@]}" -eq 0 ]; then
  echo "前后端服务均已在运行，无需重复启动"
  exit 0
fi

trap cleanup INT TERM EXIT
echo "服务已启动，按 Ctrl+C 同时停止本次启动的服务"

while true; do
  for pid in "${pids[@]}"; do
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "检测到有服务已退出，正在停止其余服务..." >&2
      cleanup
      exit 1
    fi
  done
  sleep 1
done
