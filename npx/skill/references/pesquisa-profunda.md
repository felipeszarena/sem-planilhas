# Pesquisa profunda

Dois momentos usam pesquisa profunda: o **estudo de mercado** (no começo, ou quando a pessoa abre um setor novo) e o **dossiê de conta** (antes de abordar uma empresa promissora). A rotina diária não usa: ela fica com a pesquisa leve de notícias.

## Com hyperresearch (recomendado)

Se o projeto tem hyperresearch instalado (existe `.claude/skills/hyperresearch` ou `.agents/skills/hyperresearch`, ou o comando `hyperresearch` responde), use-o. Ele lê centenas de fontes, confere cada citação e guarda tudo em `research/`, então cada estudo aproveita o anterior.

- Claude Code: `/hyperresearch <pergunta>`
- Codex: `$hyperresearch <pergunta>` (a sessão precisa de escrita e rede: `codex --sandbox workspace-write -c sandbox_workspace_write.network_access=true`)

Avise a pessoa antes: um estudo completo leva de 30 minutos a mais de uma hora e consome bastante do plano de IA dela.

Sem hyperresearch, faça uma versão leve com a busca na web que você tiver, seguindo as mesmas perguntas, e diga que é a versão leve. Para instalar: `npx sem-planilhas instalar --hyperresearch`.

### Estudo de mercado

Leia o cliente ideal com `ler_config` e monte a pergunta com as palavras dele:

> Mapeie empresas de **[setor/porte do cliente ideal]** em **[região]** que, nos últimos 90 dias, tiveram **[sinais da pergunta 3]**. Para cada uma: nome, site, o fato com data e o link da fonte, e quem decide sobre **[oferta]** (nome e cargo, se público). Exclua **[fora do perfil]**. Explique também o que está movendo esse mercado agora e quais sinais antecedem a compra de **[oferta]**.

Quando o relatório sair (o mais novo em `research/runs/*/final_report.md`):

1. `salvar_dossie` com `tipo: "mercado"`, o relatório em `conteudo` e as URLs citadas em `fontes`.
2. Para cada empresa citada **com link do fato**: aplique a rubrica de fit e use `adicionar_prospect` com `fonte: "hyperresearch · estudo de mercado"`.
3. Se o estudo mostrar sinais ou fontes melhores que os do config, proponha a mudança à pessoa e, aprovada, `salvar_config`.

### Dossiê de conta

Pergunta:

> Dossiê da empresa **[empresa]** (**[site]**) para uma primeira conversa sobre **[oferta]**: momento atual e fatos recentes com data e fonte, quem decide e como essa pessoa fala publicamente, prioridades declaradas, sinais de dor ligados a **[oferta]**, concorrentes e o que já usam. Termine com 3 aberturas de conversa específicas, cada uma presa a um fato com link.

Depois: `salvar_dossie` com `tipo: "conta"` e o `prospect_id`, e proponha à pessoa uma mensagem de convite nova, a partir da melhor abertura.
