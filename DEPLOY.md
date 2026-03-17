# Guia de Deploy Permanente - Mudae Auto Claim

Este guia explica como colocar o seu sistema de automação Mudae online 24/7 de forma gratuita.

## 1. Subir para o GitHub
1. Crie um novo repositório **privado** no seu GitHub.
2. Extraia o arquivo `.zip` que eu te enviei.
3. Suba todos os arquivos para o seu repositório.

---

## 2. Deploy do Backend (API & Bot)
Recomendamos o **Render** ou **Railway**.

### No Render:
1. Crie uma conta em [render.com](https://render.com).
2. Clique em **New +** > **Web Service**.
3. Conecte seu repositório do GitHub.
4. Configure:
   - **Root Directory:** `artifacts/api-server`
   - **Build Command:** `pnpm install && pnpm run build`
   - **Start Command:** `node dist/index.cjs`
5. Em **Environment Variables**, adicione:
   - `PORT`: `3001`
   - `TOKEN_SECRET`: Uma frase aleatória para segurança (ex: `meu-segredo-123`)
   - `DATABASE_URL`: (Opcional, se for usar banco de dados persistente)
6. Após o deploy, copie a URL gerada (ex: `https://mudae-api.onrender.com`).

---

## 3. Deploy do Dashboard (Frontend)
Recomendamos a **Vercel**.

### Na Vercel:
1. Crie uma conta em [vercel.com](https://vercel.com).
2. Clique em **Add New** > **Project**.
3. Importe o seu repositório do GitHub.
4. Configure:
   - **Root Directory:** `artifacts/mudae-dashboard`
   - **Framework Preset:** `Vite`
5. Em **Environment Variables**, adicione:
   - `VITE_API_URL`: A URL que você copiou do Render (ex: `https://mudae-api.onrender.com/api`)
   - `BASE_PATH`: `/`
6. Clique em **Deploy**.

---

## ⚠️ Avisos Importantes
- **Selfbots:** O uso de selfbots (bots em contas de usuário) é contra os termos do Discord. Use com moderação para evitar banimentos.
- **Segurança:** Nunca compartilhe seu Token do Discord com ninguém. Insira-o apenas no seu Dashboard privado.
- **Plano Gratuito:** O Render pode "dormir" após 15 minutos de inatividade no plano gratuito. Para evitar isso, você pode usar um serviço como o [Cron-job.org](https://cron-job.org) para chamar a URL da sua API a cada 10 minutos.
