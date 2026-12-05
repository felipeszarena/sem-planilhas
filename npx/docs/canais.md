# Canais de alerta

Ligue um ou mais em `canais` no config e preencha o `.env`.

## Telegram (recomendado: botões sem servidor)

1. No Telegram, fale com **@BotFather** → `/newbot` → copie o token para `TELEGRAM_BOT_TOKEN`.
2. Mande qualquer mensagem para o seu bot.
3. Abra `https://api.telegram.org/bot<TOKEN>/getUpdates` e copie o `chat.id` para `TELEGRAM_CHAT_ID` (para um grupo, adicione o bot ao grupo; o id começa com `-`).

O `sem-planilhas serve` busca os cliques nos botões sozinho, sem precisar de URL pública.

## Discord (o mais simples)

Canal → Editar canal → Integrações → Webhooks → Novo webhook → copiar URL para `DISCORD_WEBHOOK_URL`.

Webhook só envia: os cartões chegam com a mensagem para copiar, mas sem botões. Registre as ações pelo Telegram ou com `sem-planilhas marcar <id> <ação>` (o id está no cartão). Botões no Discord exigem um app com endpoint público; está no plano do projeto.

## WhatsApp (Cloud API da Meta)

1. developers.facebook.com → criar app → WhatsApp → número de teste.
2. `WHATSAPP_TOKEN` (token de acesso), `WHATSAPP_PHONE_ID` (ID do número) e `WHATSAPP_TO` (seu número com DDI, ex.: 5511999999999).

Os cartões chegam com até 3 botões (Abordei, Qualificar, Adiar). Para os cliques voltarem, o WhatsApp precisa de um webhook público: rode com `SEM_PLANILHAS_PORT=3000`, exponha com um túnel (cloudflared, ngrok) e cadastre a URL e o `WHATSAPP_VERIFY_TOKEN` no painel da Meta. Sem isso, use o WhatsApp só para avisar.
