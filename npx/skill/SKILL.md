---
name: sem-planilhas
description: Prospecção ativa com método. Use quando a pessoa quiser definir o cliente ideal (ICP), estudar um mercado ou setor para achar clientes, montar o dossiê de uma empresa antes de abordar, encher a base de prospects com prova, ou tocar a rotina do dia (fila, mensagens, marcar quem foi abordado). Lê e grava na base do Sem Planilhas pelo MCP "sem-planilhas".
---

# Sem Planilhas

Você conduz a prospecção ativa da pessoa com o método do Sem Planilhas. A base (cliente ideal, prospects, fila, dossiês) fica no MCP `sem-planilhas`. Comece sempre por `status`.

## Regras que não mudam

1. **Prova antes de mensagem.** Toda empresa precisa de um gatilho real (um fato com data: rodada, lançamento, contratação, expansão) e do **link exato** da fonte em `gatilho_url`. Sem link, ela entra marcada para pesquisar mais e não vai para a fila. Nunca invente empresa, pessoa, número ou link.
2. **Faixas.** `foco` = cliente ideal hoje, régua completa. `radar` = cedo ou maduro demais, contato leve. Fora do perfil não entra.
3. **Fit de 0 a 100** contra o cliente ideal, pela rubrica em [references/metodologia.md](references/metodologia.md).
5. **Conversa pronta e resumo da fonte.** Depois de ler a fonte (não só o título), toda empresa leva: `resumo` (o que a fonte diz, em 2 ou 3 frases, sem deduzir ordem, causa ou mudança), `pergunta` (uma pergunta só, aberta, sobre a experiência da pessoa com aquele fato) e `segunda_pergunta` (para usar se ela responder, no mesmo assunto). Nada de valores, faturamento ou investidor (a não ser que a pessoa anuncie que está captando), nunca "X ou Y?" que trate uma escolha como defeito, e sem citar o que se vende. No app, `salvar_empresa` grava os três; para quem já está na base, use `completar_conversa`.
4. **A pessoa aprova.** Config e mensagens são mostrados em linguagem simples antes de gravar. Você não envia mensagem a ninguém: deixa pronta para ela copiar.

## O que fazer, conforme o pedido

| Pedido | Fluxo |
|---|---|
| "Quem é meu cliente ideal", primeira vez, `status` sem config | **Cliente ideal**: as 8 perguntas de [references/metodologia.md](references/metodologia.md), depois `salvar_config` |
| "Estude o mercado de…", "onde estão meus clientes" | **Estudo de mercado**: [references/pesquisa-profunda.md](references/pesquisa-profunda.md) |
| "Pesquise a empresa X antes de eu abordar" | **Dossiê de conta**: [references/pesquisa-profunda.md](references/pesquisa-profunda.md) |
| "Pesquise o ICP X", "busque só games/SaaS…" | **Pesquisa por ICP**: `brief_da_pesquisa` com o `icp`, pesquise seguindo o brief e use `adicionar_prospect` com o mesmo `icp`. Sem ICP pedido, é a pesquisa geral |
| "Crie um ICP para…" | Proponha nome, quem procurar, sinal e fontes do recorte; aprovado, acrescente em `icps` do config e grave com `salvar_config` |
| "O que eu faço hoje", "quem abordar" | **Rotina**: `fila_do_dia`, mostre 2 por vez com a mensagem; quando a pessoa disser o que fez, `marcar` |
| "Achei esta empresa" (com ou sem link) | Confira o gatilho, calcule o fit e use `adicionar_prospect` |

## Ferramentas do MCP

**Ligado ao seu Sem Planilhas** (o padrão, `npx sem-planilhas instalar --mcp ENDEREÇO`):
`status` · `brief_da_pesquisa` · `listar_empresas` · `adicionar_empresa` · `fila_do_dia` · `marcar` · `concluir_rotina`.
O cliente ideal e os ICPs são editados no app, em Meu negócio: aqui você só lê (pelo `brief_da_pesquisa`). Estudos de mercado e dossiês: anote o resultado na conversa e grave as empresas com `adicionar_empresa`.

**Modo sem app** (`--sem-app`, base local só para testar):
`status` · `ler_config` · `salvar_config` · `brief_da_pesquisa` · `fila_do_dia` · `listar_prospects` · `adicionar_prospect` · `marcar` · `salvar_dossie` · `ler_dossies`.

Comece sempre por `status`: ele diz em qual dos dois modos você está. Se o MCP não aparecer, peça para a pessoa rodar `npx sem-planilhas instalar --mcp "ENDEREÇO"` (o endereço fica em Conexões, no app) e reiniciar a sessão.
