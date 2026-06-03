#!/data/data/com.termux/files/usr/bin/bash
# Script de start para Termux — roda API Server + Discord Bot

cd "$(dirname "$0")/.."

# Carrega .env se existir
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

if [ -z "$DATABASE_URL" ]; then
  echo "[ERRO] DATABASE_URL não definido. Crie o arquivo .env"
  exit 1
fi

if [ -z "$DISCORD_BOT_TOKEN" ]; then
  echo "[ERRO] DISCORD_BOT_TOKEN não definido. Crie o arquivo .env"
  exit 1
fi

echo "=== Iniciando serviços Mudae ==="
echo ""

# Inicia Discord Bot em background
echo "[1/2] Iniciando Discord Bot..."
node artifacts/discord-bot/dist/index.cjs &
BOT_PID=$!
echo "      PID: $BOT_PID"

sleep 2

# Inicia API Server em foreground
echo "[2/2] Iniciando API Server na porta ${PORT:-8080}..."
PORT="${PORT:-8080}" node artifacts/api-server/dist/index.cjs &
API_PID=$!
echo "      PID: $API_PID"

echo ""
echo "=== Serviços rodando ==="
echo "  API:  http://localhost:${PORT:-8080}/api"
echo "  Bot:  Diablo#7195 ativo"
echo ""
echo "Para encerrar: kill $BOT_PID $API_PID"
echo "(ou pressione Ctrl+C)"

# Mantém script rodando — se qualquer processo morrer, reinicia ambos
trap "echo 'Encerrando...'; kill $BOT_PID $API_PID 2>/dev/null; exit 0" SIGINT SIGTERM

while true; do
  if ! kill -0 $BOT_PID 2>/dev/null; then
    echo "[WARN] Discord Bot caiu — reiniciando..."
    node artifacts/discord-bot/dist/index.cjs &
    BOT_PID=$!
  fi
  if ! kill -0 $API_PID 2>/dev/null; then
    echo "[WARN] API Server caiu — reiniciando..."
    PORT="${PORT:-8080}" node artifacts/api-server/dist/index.cjs &
    API_PID=$!
  fi
  sleep 10
done
