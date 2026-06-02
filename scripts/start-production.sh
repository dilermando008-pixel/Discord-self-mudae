#!/bin/bash
set -e

echo "[Start] Iniciando Discord Bot..."
DISCORD_BOT_TOKEN="$DISCORD_BOT_TOKEN" node artifacts/discord-bot/dist/index.cjs &
BOT_PID=$!

echo "[Start] Iniciando API Server..."
PORT="${PORT:-8080}" node artifacts/api-server/dist/index.cjs &
API_PID=$!

# Se qualquer processo morrer, matar o outro e sair
wait -n
echo "[Start] Um processo encerrou — reiniciando em 3s..."
sleep 3
kill $BOT_PID $API_PID 2>/dev/null || true
wait
exit 1
