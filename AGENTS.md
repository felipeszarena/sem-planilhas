<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Sem Planilhas — regras do projeto

- Sistema comercial de código aberto (MIT): prospecção com a IA da pessoa, funil, propostas, contratos e recebimentos, hospedado na conta de quem instala.
- **Design**: tokens em `app/globals.css`. Import de motion sempre de `motion/react`; botões-link com `render={<Link/>}`, nunca `asChild`.
- **Dados**: toda leitura/escrita passa por `repo()` (`lib/data`). Nada de SDK do Supabase no data-layer: REST com service key (`lib/db.ts`). O modo demonstração (`lib/data/demo.ts`) precisa continuar navegável sem env.
- **Regras puras** (prospecção, ICPs, pesquisa, temperatura, totais, vencido) vivem em `lib/` sem I/O e recebem `now` por parâmetro (`requestTime()` nas páginas).
- **Pesquisa**: regra de prova sempre. Empresa só entra com um fato recente e o link da fonte (`lib/pesquisa.ts`, `lib/mcp.ts`). Segredos (chave de API, token do MCP) nunca vão para o navegador: chave cifrada em `lib/cofre.ts`, token só como hash.
- **Schema**: só via novo arquivo em `supabase/migrations/NNNN_nome.sql`, idempotente, registrando a versão em `schema_migrations`.
- Nada de nenhuma empresa hard-coded: nome, marca e dados fiscais vêm de `settings`.
- `modules/` só tem o `index.ts` vazio; o CI recusa o resto.
- `npx/` é o pacote npm `sem-planilhas` (skill + MCP local), com testes e build próprios.
- Antes de dizer que uma instalação real funciona: `npm run check:prod`.
