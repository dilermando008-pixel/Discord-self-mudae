#!/data/data/com.termux/files/usr/bin/bash
# ============================================================
# Setup inicial do projeto Mudae Bot no Termux
# Execute UMA VEZ depois de extrair o ZIP do projeto
# ============================================================
set -e

echo "=== [1/4] Instalando dependências pnpm ==="
pnpm install

echo ""
echo "=== [2/4] Verificando arquivo .env ==="
if [ ! -f .env ]; then
  cat > .env << 'ENVEOF'
# Cole aqui a DATABASE_URL do Replit (aba "Database" → "External URL")
DATABASE_URL=

# Cole aqui o token do bot Discord (Replit → Secrets → DISCORD_BOT_TOKEN)
DISCORD_BOT_TOKEN=

# Deixe como está
SESSION_SECRET=mudae-sessao-local-2026
PORT=8080
ENVEOF
  echo "  ⚠️  Arquivo .env criado — EDITE com seus valores antes de continuar!"
  echo "      nano .env"
  exit 0
else
  echo "  ✅ .env encontrado"
fi

echo ""
echo "=== [3/4] Buildando serviços ==="
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/discord-bot run build

echo ""
echo "=== [4/4] Pronto! ==="
echo ""
echo "Para iniciar o bot:"
echo "  bash scripts/termux-start.sh"
echo ""
