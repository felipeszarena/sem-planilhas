# Integrações

Três formas de ligar o seu Sem Planilhas a outros sistemas. Todas usam **o endereço do seu Sem Planilhas** (por exemplo, `https://comercial.suaempresa.com`) e são criadas em **Conexões**, no app.

| Para | Use | Direção |
|---|---|---|
| A sua IA (Claude, Codex, Gemini CLI, Copilot, OpenCode) pesquisar e gravar empresas | **MCP** (`/api/mcp/<token>`) | IA → app |
| Dashboards, BI, planilhas e sistemas internos lerem os dados | **API v1 de leitura** (`/api/v1/...`) | sistema → app |
| O seu OS, n8n, Zapier ou Make saberem quando algo acontece | **Webhooks de saída** | app → sistema |

Os dados ficam no seu banco (Supabase). Uma ferramenta de BI também pode ler o banco direto, com um usuário só de leitura.

## Sua IA: MCP

Em **Conexões › Claude, Codex e outras**, gere o endereço (aparece uma vez; gerar outro desliga o anterior).

```bash
# Claude Code, Codex: skill com a metodologia + MCP no endereço do app
npx sem-planilhas instalar --mcp "https://SEU-SISTEMA/api/mcp/SEU-TOKEN"

# ou só o MCP
claude mcp add --transport http sem-planilhas https://SEU-SISTEMA/api/mcp/SEU-TOKEN
codex mcp add sem-planilhas --url https://SEU-SISTEMA/api/mcp/SEU-TOKEN
gemini mcp add --transport http sem-planilhas https://SEU-SISTEMA/api/mcp/SEU-TOKEN
```

Ferramentas: `status`, `brief_da_pesquisa`, `listar_empresas`, `adicionar_empresa` (exige o link da fonte), `fila_do_dia`, `marcar`, `concluir_rotina`.

`npx sem-planilhas instalar --sem-app` cria uma base local só para testar sem o app. As empresas ficam nela, não no Sem Planilhas.

## API v1 de leitura

Em **Conexões › Integrações › API de leitura**, crie um token (aparece uma vez). Mande em todo pedido:

```
Authorization: Bearer sp_...
```

| Recurso | Filtros |
|---|---|
| `GET /api/v1/numeros` | Números do momento: fila, abordagens, funil, propostas, contratos, a receber, vencido e recebido no mês |
| `GET /api/v1/empresas` | `etapa` (fila, abordada, respondeu, lead, encerrada), `icp` (id ou `geral`) |
| `GET /api/v1/leads` | `fase` |
| `GET /api/v1/propostas` | |
| `GET /api/v1/contratos` | |
| `GET /api/v1/recebimentos` | `status` (pendente, pago, cancelado) |

Todas as listas aceitam `limite` (até 500, padrão 100), `de` (posição) e `desde` (data AAAA-MM-DD) e respondem:

```json
{ "dados": [ ... ], "total": 42, "proximo": 100 }
```

`proximo` é o `de` da próxima página (`null` na última). Limite de 120 pedidos por minuto por token.

**O que a API nunca devolve:** o token dos links públicos de proposta e contrato (ele dá acesso ao documento), CPF/CNPJ e endereço de quem assinou, notas internas das fichas.

```bash
curl -H "Authorization: Bearer sp_..." "https://SEU-SISTEMA/api/v1/empresas?etapa=abordada&limite=50"
```

## Webhooks de saída

Em **Conexões › Integrações › Webhooks**, cadastre um endereço `https` público e escolha os eventos. O segredo da assinatura aparece uma vez.

| Evento | Quando |
|---|---|
| `empresa.nova` | Empresa nova na fila (pesquisa, sua IA ou à mão) |
| `empresa.abordada` | Você marcou Abordei (no painel, no alerta ou pela IA) |
| `empresa.respondeu` | A empresa respondeu |
| `empresa.lead` | A empresa virou lead no funil |
| `lead.novo` | Lead novo (formulário, à mão ou vindo da prospecção) |
| `proposta.aceita` | Proposta aceita pelo cliente |
| `contrato.assinado` | Contrato assinado pelo cliente |
| `parcela.paga` | Parcela marcada como paga |

Cada aviso é um `POST` com corpo JSON:

```json
{ "evento": "proposta.aceita", "em": "2026-12-06T14:03:00.000Z", "dados": { "id": "...", "titulo": "...", "total": 8500 } }
```

`dados` tem o mesmo formato do recurso na API v1. Cabeçalhos:

- `X-Sem-Planilhas-Evento`: o evento (ou `teste`, pelo botão Testar)
- `X-Sem-Planilhas-Assinatura`: `sha256=` + HMAC-SHA256 do corpo, com o segredo

Confira a assinatura antes de confiar no aviso (Node.js):

```js
import { createHmac, timingSafeEqual } from "node:crypto";

function veioDoSemPlanilhas(corpoCru, cabecalho, segredo) {
  const esperado = Buffer.from("sha256=" + createHmac("sha256", segredo).update(corpoCru).digest("hex"));
  const recebido = Buffer.from(cabecalho ?? "");
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}
```

Use o corpo **cru** (o texto recebido), não o JSON já convertido. Responda com qualquer status 2xx em até 8 segundos. Não há nova tentativa: o resultado do último envio aparece em Conexões, e a API v1 serve para conferir o que faltou.
