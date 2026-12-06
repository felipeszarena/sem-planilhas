# Sem Planilhas

**Saiba quem abordar hoje, e o que dizer.** O Sem Planilhas encontra empresas com um motivo real para conversar com você, prepara a mensagem e acompanha cada conversa até o contrato e o recebimento. Código aberto, roda nas suas contas, e os dados dos seus clientes ficam com você.

```
pesquisa com prova → fila do dia → conversa → lead → proposta → contrato → recebimento
```

## O que tem

| Parte | O que faz |
| --- | --- |
| **Prospecção** | Fila do dia com o motivo da conversa, o link da fonte e a mensagem pronta. Quem não responde em 3 dias volta uma vez para retomar. |
| **Pesquisa com a sua IA** | Geral ou por ICP (recortes do seu cliente ideal). Pela chave de API, o próprio sistema lê as notícias recentes e a IA escolhe quem combina, todo dia. Pelo MCP, a sua IA (Claude, Codex, Gemini CLI, Copilot, OpenCode) pesquisa com o seu plano e grava aqui. Toda empresa precisa de um fato com link: sem prova, não entra. |
| **Rotinas** | Pesquisas agendadas (geral ou por ICP, nos dias e horários que você escolhe) e o alerta de abordagem: a fila do dia chega aos poucos no Discord ou no Telegram, com a mensagem pronta e os botões. Quem não respondeu volta uma vez, no horário da retomada. |
| **Meu negócio** | O cliente ideal em cinco perguntas, os ICPs e a mensagem de abertura. Importa de arquivo (JSON ou Markdown). |
| **Funil de leads** | Fases que você define, arrastar e soltar, menu do botão direito, chance de fechar e valor ponderado. |
| **Propostas e contratos** | Proposta por link com aceite, contrato gerado da proposta e assinado por link, com código de verificação do que foi assinado. |
| **Recebimentos** | Parcelas lidas do contrato, Pix ou link de pagamento, lembrete por e-mail antes e depois do vencimento. |
| **Integrações** | API v1 de leitura (empresas, leads, propostas, contratos, recebimentos e números do dia) para dashboards e sistemas internos, e webhooks de saída assinados para o seu OS, n8n, Zapier ou Make. Veja [docs/integracoes.md](docs/integracoes.md). |
| **Formulário público** | `/f`, embutível no seu site, que cria o lead. |

## Testar sem instalar nada

```bash
npm install
npm run dev
```

Abra `http://localhost:3000`. Sem nenhuma variável de ambiente, o app abre em **modo demonstração**, com dados fictícios em memória.

## Colocar no ar

1. **Fork** deste repositório na sua conta do GitHub.
2. **Vercel:** *Add New › Project* e importe o fork.
3. **Banco:** no projeto da Vercel, *Storage › Connect Database › Supabase*. A integração cria o banco e preenche as variáveis.
4. **Quem entra:** `OWNER_EMAILS=voce@suaempresa.com` e publique de novo.
5. **Primeiro acesso:** abra o endereço, entre pelo link que chega no seu e-mail, clique em *Criar tabelas* e preencha os dados da empresa.

Opcional:

- **E-mails** (propostas, contratos, lembretes): `RESEND_API_KEY` e `EMAIL_FROM` com domínio verificado no Resend.
- **Agendador** (lembretes, pesquisas agendadas e alertas): `CRON_SECRET` com um valor aleatório (`openssl rand -hex 32`). Na Vercel grátis, o `vercel.json` chama uma vez por dia e as pesquisas do dia rodam. Para os alertas ao longo do dia, chame `GET /api/cron/rotinas` a cada 10 minutos com `Authorization: Bearer <CRON_SECRET>` (Coolify, cron do servidor ou um agendador externo).
- **Chave da IA cifrada:** `APP_SECRET` com um valor aleatório. Sem ela, a cifra usa a service key do Supabase.
- **Fora da Vercel:** roda em qualquer servidor Node.js (Coolify, Railway, VPS). Agende `GET /api/cron/lembretes` uma vez por dia e `GET /api/cron/rotinas` a cada 10 minutos, com `Authorization: Bearer <CRON_SECRET>`.

Todas as variáveis estão em [`.env.example`](.env.example). Para conferir uma instalação real: `npm run check:prod` (envs, banco, migrations, RLS, login e e-mail).

## Ligar a sua IA

Em **Conexões**:

- **Chave de API** (Anthropic, OpenAI, OpenRouter ou Gemini): o sistema pesquisa sozinho. A chave fica cifrada no seu banco e o provedor cobra por uso.
- **MCP** (Claude, Codex, Gemini CLI, Copilot, OpenCode): gere o endereço e conecte a sua IA. Ela lê o cliente ideal e os ICPs e grava as empresas com prova. O endereço pode ser revogado a qualquer momento.

**Quem paga a pesquisa:** pela chave de API, o provedor cobra por uso. Pelo MCP, a pesquisa usa o limite do plano que você já tem (Claude, ChatGPT), sem custo extra. Para agendar a pesquisa no seu plano, a rotina roda no seu computador:

```bash
npx sem-planilhas rotina instalar --agente claude --icp geral --hora 6 --mcp "SEU_ENDERECO_MCP"
```

O comando agenda no launchd (macOS) ou no cron (Linux) e chama o Claude Code ou o Codex no horário. O computador precisa estar ligado.

### Pacote `npx` (skill + MCP local)

A pasta [`npx/`](npx) é o pacote `sem-planilhas`: instala a metodologia (skill) e um MCP local no Claude Code ou no Codex, com pesquisa profunda opcional pelo [hyperresearch](https://github.com/jordan-gibbs/hyperresearch).

```bash
npx sem-planilhas instalar --mcp "ENDEREÇO DO SEU SEM PLANILHAS"
```

O endereço fica em Conexões. Com ele, a sua IA grava direto no app. Sem o app no ar, `--sem-app` cria uma base local só para testar.

## Atualizar

No GitHub, *Sync fork*. A Vercel publica sozinha, e as tabelas novas são criadas na próxima vez que você abrir a configuração.

## Arquitetura em 30 segundos

- Next.js 16 (App Router), React 19, Tailwind v4.
- `lib/data/`: um repositório com dois adaptadores, Supabase (REST com service key, RLS ligado) e demonstração (memória). As telas não sabem qual.
- `lib/pesquisa.ts`: a pesquisa, pura (notícias, prompts e a regra de prova). `lib/ia.ts`: os provedores. `lib/mcp.ts`: o servidor MCP.
- `lib/prospeccao.ts`, `lib/icp.ts`, `lib/types.ts`: regras puras, testadas com `node --test`.
- `supabase/migrations/`: SQL idempotente e versionado.

## Seus dados são seus

Tudo roda na sua conta. Os dados dos seus clientes ficam no seu banco, e ninguém mais tem acesso a eles.

## Licença

[MIT](LICENSE). O nome e a marca Sem Planilhas não fazem parte da licença: um fork redistribuído precisa usar outro nome.
