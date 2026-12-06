# Changelog

## v1.3.0 — Integrações

- **API v1 de leitura** (`/api/v1/empresas`, `leads`, `propostas`, `contratos`, `recebimentos`, `numeros`), com tokens criados em Conexões. Nunca expõe links públicos, CPF/CNPJ nem endereço de quem assinou.
- **Webhooks de saída** assinados (HMAC-SHA256) para 8 eventos: empresa nova, abordada, respondeu, virou lead, lead novo, proposta aceita, contrato assinado e parcela paga.
- **MCP:** ferramenta `marcar` e `status` dizendo o modo.
- **npx 0.4.0:** `npx sem-planilhas instalar --mcp ENDEREÇO` liga a sua IA direto no app (padrão); a base local só com `--sem-app`.
- Documentação em `docs/integracoes.md`.

## v1.2.1 — Rotinas: atrasadas e fuso

- **Rotina da máquina atrasada:** cada pesquisa mostra como está hoje (agendada, aguardando, rodou às, atrasada). Sem sinal da sua IA até 2 horas depois do horário, aparece como atrasada e, com o alerta ligado, chega um aviso no canal (uma vez por dia).
- **Fuso na tela:** os horários das pesquisas e dos alertas seguem o fuso escolhido em Rotinas.
- `npx sem-planilhas rotina instalar` aceita `--rotina` (o id da pesquisa no app, para o sinal de volta) e `--fuso` (avisa se o relógio do computador estiver em outro fuso).

## v1.2.0 — Rotinas

- **Pesquisas agendadas:** geral ou por ICP, nos dias e horários escolhidos. Pela chave de API, o próprio sistema pesquisa; pelo Claude Code ou Codex, o pacote `npx sem-planilhas rotina` agenda no seu computador e usa o limite do seu plano.
- **Alerta de abordagem:** a fila do dia no Discord (webhook, ações por link de confirmação) ou no Telegram (bot com botões), em janela, intervalo e quantidade definidos, com a retomada de quem não respondeu.
- **Agendador:** `GET /api/cron/rotinas` (a cada 10 minutos, ou uma vez por dia na Vercel grátis). `/api/cron/pesquisa` continua funcionando.
- MCP: ferramenta `concluir_rotina`.

## v1.1.0 — primeira versão aberta do Sem Planilhas

- **Prospecção** com fila do dia, prova por link, mensagem pronta e retomada em 3 dias.
- **Pesquisa real**: pela chave de API (Anthropic, OpenAI, OpenRouter, Gemini), geral ou por ICP, com pesquisa diária pelo cron; ou pela IA da pessoa via MCP (`/api/mcp/<token>`).
- **Meu negócio** com ICPs e importação de arquivo (JSON ou Markdown).
- **Funil configurável**, fichas, atalhos, guia e tour da primeira visita.
- **Pacote `npx sem-planilhas`** (pasta `npx/`): skill com a metodologia e MCP local para Claude Code e Codex, com pesquisa profunda opcional.
- Migrations novas: `0003_prospeccao`, `0004_funil`, `0005_icps` (o `/setup` aplica sozinho).

O que vem abaixo é o histórico do módulo comercial em que o projeto nasceu.

## v1.0.0 — edição Community

Primeira versão pública. Tudo do MVP (lead → proposta → contrato →
recebimento, modo demo, `/setup` com migrations) e mais:

- **Pipeline**: chance de fechar por lead (ou o padrão da etapa), valor
  ponderado, próximo passo com prazo, taxa de ganho e dias para fechar em 90
  dias, previsão de fechamento por mês na visão geral.
- **Contratos**: pedido de revisão por cláusula na página de assinatura, com
  aviso ao estúdio e ao cliente quando a revisão é resolvida; PDF pelo
  navegador; código de verificação (SHA-256) do que foi assinado, com aviso
  no painel se o conteúdo mudar depois.
- **Recebimentos**: parcelas lidas da cláusula de pagamento do contrato;
  lembrete de vencimento por e-mail (cron diário, `CRON_SECRET`).
- **Segurança**: o painel não abre em iframe de outro site; só o formulário
  `/f` continua embutível.
- **Instalação**: `npm run check:prod` confere uma instalação real (envs,
  migrations, RLS, login, Resend e o deploy).
- **Extensões**: `modules/index.ts`, migrations por pasta de módulo e itens
  de menu vindos dos manifestos.

Migration nova: `0002_comercial.sql` (o `/setup` aplica sozinho).
