# Arquitetura

```
src/
  cli.ts          comandos e o loop do "serve" (1 ciclo por minuto + botões do Telegram + webhook do WhatsApp)
  config.ts       lê sem-planilhas.config.json e .env
  db.ts           SQLite embutido (node:sqlite): prospects, toques, alertas, execucoes, config
  feeds.ts        RSS/Atom sem dependência
  research.ts     pesquisa: feeds → modelo → prospects com prova
  llm.ts          um "gerar" para Anthropic, OpenAI (e compatíveis), Gemini e Ollama, só com fetch
  queue.ts        fila, reativação, agendador e régua (puro, testado)
  actions.ts      o que cada botão faz
  scheduler.ts    o ciclo: pesquisa, clipping, alertas, reativação, pausa
  channels/       discord.ts · telegram.ts · whatsapp.ts (mesma interface: configurado, enviar, texto)
```

## Tabelas

| Tabela | Para quê |
|---|---|
| prospects | cada alvo: empresa, contato, faixa, fit, gatilho e link, mensagem, etapa, último toque, alertado em, adiado até |
| toques | histórico de cada ação |
| alertas | cada alerta enviado e a ação tomada nele |
| execucoes | registro de cada pesquisa |
| config | estado do agendador (último alerta, pausa) |

## Etapas

`identificado → qualificado → abordado → respondeu → reunião → convertido`, com `descartado` a qualquer momento. A fila de abordagem pega identificados e qualificados; a reativação pega abordados sem toque há `diasParaReativar` dias, no máximo uma vez por dia cada.

## Adicionar um canal

Crie `src/channels/<nome>.ts` exportando `configurado()`, `enviar(alerta)` e `texto(texto)`, e registre em `channels/index.ts`. Slack, e-mail e Teams cabem no mesmo molde.
