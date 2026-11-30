# Sem Planilhas

**Prospecção ativa no piloto automático.** Todo dia o Sem Planilhas lê as notícias do seu mercado, usa o modelo de IA que você já tem para achar quem é seu cliente ideal, monta a mensagem de cada um e te chama no Discord, Telegram ou WhatsApp, dois por vez, com a mensagem pronta para copiar. Você aborda, aperta um botão, e ele cuida do resto: fila, reativação de quem não respondeu e histórico.

![Como o Sem Planilhas funciona depois de configurado](docs/video/sem-planilhas-demo.gif)

[Vídeo em MP4](docs/video/sem-planilhas-demo.mp4) · 36 s · dados fictícios

- **Sem dependências.** Node 23.6+ e um arquivo SQLite. Nada para instalar além do Node.
- **Qualquer IA.** Anthropic, OpenAI (ou qualquer API compatível: OpenRouter, Groq), Gemini ou Ollama local. Ou nenhuma: importe CSV.
- **Prova antes de mensagem.** Todo prospect vem de uma matéria real, com link. Sem fonte, ele fica marcado para pesquisar mais e não entra na fila.
- **Seu ritmo.** Meta diária, janela de horário, intervalo e régua de mensagens no `sem-planilhas.config.json`.

> English summary: daily AI-assisted prospecting from real news sources, a queue of ready-to-send messages, alerts with action buttons on Discord, Telegram or WhatsApp, and automatic follow-ups. Zero dependencies (Node 23.6+, built-in SQLite). Docs are in Portuguese for now.

## Começar em 5 minutos

```bash
git clone <este repositório> sem-planilhas && cd sem-planilhas
node src/cli.ts init          # cria sem-planilhas.config.json e .env
# edite o config (seu negócio, cliente ideal, régua) e o .env (IA e canais)
node src/cli.ts serve         # liga tudo
```

## Como funciona

```
06:00  pesquisa   feeds do seu mercado (sem IA) → o modelo escolhe quem é cliente ideal
                  → cada prospect entra com gatilho, link da fonte e mensagem montada
07:00  clipping   os links do dia no seu canal (sem IA)
08–20h alertas    a cada 20 min, 2 prospects: cartão + mensagem para copiar + botões
09:00  reativação quem foi abordado e não respondeu em 2 dias volta com o follow-up
```

Botões: **Abordei · Qualificar · Adiar · Descartar**. Depois de abordar: **Aceitou o convite** (a mensagem pós-aceite chega na hora) e **Respondeu**. Na reativação: **Reenviei · Respondeu · Sem resposta**.

## Comandos

| Comando | O que faz |
|---|---|
| `serve` | Roda tudo: pesquisa, alertas, reativação, clipping e botões do Telegram |
| `pesquisar` | Roda a pesquisa agora |
| `importar lista.csv` | Importa prospects (CSV ou JSON), sem IA |
| `fila` | Mostra os próximos da fila |
| `alertar [reativacao]` | Manda o próximo alerta agora |
| `marcar <id> <ação>` | Registra uma ação pela linha de comando |
| `pausar [off]` | Pausa os alertas por 24 h |
| `status` | Números do dia |

## Documentação

- [Configuração e régua de mensagens](docs/configuracao.md)
- [Provedores de IA](docs/provedores-ia.md)
- [Canais: Discord, Telegram e WhatsApp](docs/canais.md)
- [Arquitetura](docs/arquitetura.md)
- [Rodar 24 h num servidor](docs/servidor.md)

## Origem

Nasceu do sistema de prospecção que eu uso no meu estúdio. Esta é a versão aberta, sem nada de uma empresa específica: as regras de negócio são suas e ficam no seu config.

Licença MIT.
