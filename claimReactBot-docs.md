# claimReactBot — Comandos e Funcionamento

## Comandos Discord (enviados pela própria conta do selfbot)

| Comando | Quem pode usar | O que faz |
|---------|---------------|-----------|
| `!1` | Qualquer conta | Liga o Auto Giro da própria conta |
| `!2` | Qualquer conta | Desliga o Auto Giro da própria conta |
| `!c [usuario]` | Apenas admin (Ban) | Liga o Auto Giro de outra conta (ou da própria se omitir o usuário) |
| `!pr [usuario]` | Apenas admin (Ban) | Desliga o Auto Giro de outra conta (ou da própria se omitir o usuário) |
| `!e <comando>` | Qualquer conta | Muda o comando de giro em tempo real (ex: `!e $wa`) |
| `!r` | Qualquer conta | Responda à mensagem do Mudae para iniciar extração de nomes de personagens |
| `!o` | Qualquer conta | Finaliza a extração e envia a lista completa formatada com `$` entre nomes |

---

## Automações (sem interação do usuário)

### Auto React (Kakera)
- Detecta mensagens do Mudae nos canais configurados
- **Método principal:** clica no botão de kakera (`clickButton`) — Mudae moderno
- **Fallback:** reage com emoji — Mudae legacy (via `messageReactionAdd`)
- Só clica nos tipos de kakera habilitados na config

**Tipos de kakera disponíveis:**

| Código | Cor | Valor aprox. |
|--------|-----|-------------|
| `kakeraP` | Roxo | 100 (grátis) |
| `kakeraB` | Azul | 101–150 |
| `kakeraT` | Turquesa | 171–220 |
| `kakeraG` | Verde | 251–300 |
| `kakeraY` | Amarelo | 401–500 |
| `kakeraO` | Laranja | 701–800 |
| `kakeraR` | Vermelho | 1401–1601 |
| `kakeraW` | Arco-íris | 3001–3100 |
| `kakeraL` | Luz | ~594 |
| `kakera` | Escuro | vira outro aleatório |
| `kakeraC` | Chaos | recompensa aleatória |

---

### Auto Claim
- Monitora embeds do Mudae nos canais de claim configurados
- Extrai o nome do personagem do embed (`author.name` ou `title`)
- Compara com a wishlist usando match **exato** (normalizado: sem acento, lowercase)
- Prefixo `$` na wishlist = aceita personagem **superada** (com dono)
- Aguarda 300ms e busca a mensagem atualizada antes de clicar
- **Método 1:** clica no botão ❤️ (`clickButton`)
- **Método 2 (fallback):** reage com ❤️ via emoji reaction

**Formato da wishlist:**
```
Nami, $Mai Sakurajima, $2B
Nami $Mai Sakurajima $2B
```
- Com vírgula ou com `$` como separador
- `$Nome` = aceita superada; `Nome` = só aceita sem dono

---

### Auto Sphere (Ourosfera)
- Detecta botões de ourosfera em mensagens novas (`messageCreate`) e editadas (`messageUpdate`)
- Identifica pelo nome do emoji (`ouro*`, `*esfera*`, `*sphere*`, `*orb*`, `*gem*`) ou pelo `customId`
- Clica automaticamente com `clickButton`
- Canais de esfera são configuráveis separadamente (ou usa canais de react)
- Evita duplo clique com cache de IDs já processados

---

### Auto $dk
- Detecta mensagem de cooldown do Mudae (em PT, EN ou ES):
  - `"não pode reagir a um kakera antes"`
  - `"cannot react to a kakera before"`
  - `"($ku)"`
- Envia `$dk` no canal onde detectou, com cooldown de 5 minutos entre envios

---

### Extração de Nomes (`!r` / `!o`)
1. Usuário responde à mensagem do Mudae com `!r`
2. Bot extrai nomes da página atual e abre uma sessão
3. Usuário navega com ➡️ — cada edição da mensagem pelo Mudae acumula mais nomes
4. Usuário digita `!o` — bot envia a lista completa pronta para colar na wishlist
5. Sessão expira automaticamente em 10 minutos

**Formatos suportados na extração:**
- Ranking com dono: `#2 - Zero Two 💗 => dono`
- Ranking sem dono: `#1 - Hatsune Miku 4x | 🖼️`
- Lista `$wly` / soul list: `Nome ✅⭐ +100%`

---

## Fluxo interno resumido

```
messageCreate (do Mudae)
  ├─ isReactChannel?  → clickKakeraButtons() ou reactToKakera()
  ├─ isSphereChannel? → clickSphereButton()
  ├─ cooldown msg?    → send $dk
  └─ isClaimChannel?  → parseWishlist → matchesWishlist → clickButton ❤️

messageUpdate (Mudae editou msg)
  ├─ AutoSphere ativo? → clickSphereButton()
  └─ Sessão !r ativa?  → extractNamesFromEmbed() → acumula nomes

messageCreate (da própria conta)
  ├─ !1 / !2          → onSelfCommand (liga/desliga giro)
  ├─ !c / !pr         → onAdminCommand (liga/desliga giro de outra conta)
  ├─ !e <cmd>         → onSetCommand (muda o comando de giro)
  ├─ !r (reply Mudae) → inicia sessão de extração
  └─ !o               → finaliza sessão e envia lista
```
