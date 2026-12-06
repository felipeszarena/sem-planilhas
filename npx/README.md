# Sem Planilhas

**Prospecção ativa no piloto automático.** Todo dia o Sem Planilhas lê as notícias do seu mercado, usa o modelo de IA que você já tem para achar quem é seu cliente ideal, monta a mensagem de cada um e te chama no Discord, Telegram ou WhatsApp, dois por vez, com a mensagem pronta para copiar. Você aborda, aperta um botão, e ele cuida do resto: fila, reativação de quem não respondeu e histórico.

![Como o Sem Planilhas funciona depois de configurado](docs/video/sem-planilhas-demo.gif)

[Vídeo em MP4](docs/video/sem-planilhas-demo.mp4) · 36 s · dados fictícios

- **Sem dependências.** Node 23.6+ e um arquivo SQLite. Nada para instalar além do Node.
- **Skill + MCP.** Funciona dentro do Claude Code e do Codex, com pesquisa profunda opcional (hyperresearch).
- **Qualquer IA.** Anthropic, OpenAI (ou qualquer API compatível: OpenRouter, Groq), Gemini ou Ollama local. Ou nenhuma: importe CSV.
- **Prova antes de mensagem.** Todo prospect vem de uma matéria real, com link. Sem fonte, ele fica marcado para pesquisar mais e não entra na fila.
- **Seu ritmo.** Meta diária, janela de horário, intervalo e régua de mensagens no `sem-planilhas.config.json`.

> English summary: daily AI-assisted prospecting from real news sources, a queue of ready-to-send messages, alerts with action buttons on Discord, Telegram or WhatsApp, and automatic follow-ups. Zero dependencies (Node 23.6+, built-in SQLite). Docs are in Portuguese for now.

## Começar em 5 minutos

```bash
npx sem-planilhas init        # cria sem-planilhas.config.json e .env
# edite o config (seu negócio, cliente ideal, régua) e o .env (IA e canais)
npx sem-planilhas serve       # liga tudo
```

## Usar com Claude Code ou Codex

Na pasta do seu projeto:

```bash
npx sem-planilhas instalar --mcp "ENDEREÇO"       # liga a sua IA ao seu Sem Planilhas (Conexões)
npx sem-planilhas instalar --sem-app              # sem o app: base local, só para testar
npx sem-planilhas instalar --mcp "ENDEREÇO" --hyperresearch   # + pesquisa profunda (Python 3.11+)
```

Isso instala a **skill** com a metodologia (cliente ideal em 8 perguntas, rubrica de fit, régua de mensagens, regra de prova) e liga o **MCP** `sem-planilhas`, que dá à sua IA acesso à base: `status`, `ler_config`, `salvar_config`, `fila_do_dia`, `listar_prospects`, `adicionar_prospect`, `marcar`, `salvar_dossie` e `ler_dossies`.

Depois, abra a IA na pasta e peça: *"monte meu cliente ideal com o sem-planilhas"*, *"estude o mercado e encha minha base"* ou *"quem eu abordo hoje?"*.

**Pesquisa profunda (opcional).** Com [hyperresearch](https://github.com/jordan-gibbs/hyperresearch) (MIT), o estudo de mercado e o dossiê de conta leem centenas de fontes com citação conferida, e o relatório volta para a base como dossiê. Leva de 30 min a mais de uma hora por estudo: fica para o começo e para contas promissoras, não para a rotina diária.

| | Skill | MCP | hyperresearch |
|---|---|---|---|
| Claude Code | `.claude/skills/sem-planilhas` | `.mcp.json` | `/hyperresearch` |
| Codex | `.agents/skills/sem-planilhas` | `.codex/config.toml` | `$hyperresearch` |

## Rotinas com a sua IA

Com o Sem Planilhas no ar, a pesquisa pode rodar sozinha no seu computador, com o Claude Code ou o Codex, dentro do limite do seu plano:

```bash
npx sem-planilhas rotina instalar --agente claude --icp geral --hora 6 --dias 1,2,3,4,5 --mcp "SEU_ENDERECO_MCP"
npx sem-planilhas rotina listar
npx sem-planilhas rotina rodar geral-6h     # testa agora
npx sem-planilhas rotina remover geral-6h
```

O endereço MCP é gerado em Conexões, no app, e fica guardado só em `~/.sem-planilhas/rotinas.json` (permissão 600). O log de cada rotina fica em `~/.sem-planilhas/logs/`.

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
