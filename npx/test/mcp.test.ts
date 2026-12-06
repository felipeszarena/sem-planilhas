import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { abrir } from "../src/db.ts";
import { responder } from "../src/mcp.ts";
import { instalar } from "../src/instalar.ts";

const chamar = (db: ReturnType<typeof abrir>, name: string, args: object = {}) => {
  const r = responder(db, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) as any;
  return { erro: Boolean(r.result.isError), dados: r.result.isError ? r.result.content[0].text : JSON.parse(r.result.content[0].text) };
};

test("mcp: handshake, lista de ferramentas e notificação sem resposta", () => {
  const db = abrir(":memory:");
  const init = responder(db, { jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-06-18" } }) as any;
  assert.equal(init.result.serverInfo.name, "sem-planilhas");
  assert.equal(init.result.protocolVersion, "2025-06-18");
  assert.equal(responder(db, { jsonrpc: "2.0", method: "notifications/initialized" }), null);
  const nomes = (responder(db, { jsonrpc: "2.0", id: 2, method: "tools/list" }) as any).result.tools.map((t: any) => t.name);
  assert.ok(["status", "adicionar_prospect", "fila_do_dia", "marcar", "salvar_dossie"].every((n) => nomes.includes(n)));
  assert.equal((responder(db, { jsonrpc: "2.0", id: 3, method: "x/y" }) as any).error.code, -32601);
});

test("mcp: regra de prova — sem link fica fora da fila; com link entra", () => {
  const db = abrir(":memory:");
  const sem = chamar(db, "adicionar_prospect", { empresa: "Sem Prova", fit: 80 });
  assert.equal(sem.dados.na_fila, false);
  const com = chamar(db, "adicionar_prospect", { empresa: "Com Prova", fit: 80, gatilho: "captou R$ 5 mi", gatilho_url: "https://exemplo.com/materia", contato: "Ana Lima", mensagem: "1. CONVITE\nOi, Ana!" });
  assert.equal(com.dados.na_fila, true);
  assert.equal(chamar(db, "adicionar_prospect", { empresa: "com prova" }).dados.ok, false);
  assert.deepEqual(chamar(db, "fila_do_dia").dados.map((p: any) => p.empresa), ["Com Prova"]);
  assert.equal(chamar(db, "marcar", { id: com.dados.id, acao: "abordei" }).dados.status, "abordado");
  assert.equal(chamar(db, "marcar", { id: com.dados.id, acao: "xyz" }).erro, true);
});

test("mcp: dossiês de mercado e de conta", () => {
  const db = abrir(":memory:");
  const { id } = chamar(db, "adicionar_prospect", { empresa: "Alfa", gatilho_url: "https://a.com" }).dados;
  assert.equal(chamar(db, "salvar_dossie", { tipo: "conta", titulo: "x", conteudo: "y" }).erro, true);
  chamar(db, "salvar_dossie", { tipo: "mercado", titulo: "Mercado", conteudo: "# Relatório", fontes: ["https://f.com"] });
  const d = chamar(db, "salvar_dossie", { tipo: "conta", prospect_id: id, titulo: "Alfa", conteudo: "# Alfa" }).dados;
  assert.equal(chamar(db, "ler_dossies", { prospect_id: id }).dados.length, 1);
  assert.deepEqual(chamar(db, "ler_dossies", { id: 1 }).dados.fontes, ["https://f.com"]);
  assert.equal(chamar(db, "ler_dossies", { id: d.id }).dados.conteudo, "# Alfa");
});

test("mcp: servidor stdio responde linha a linha", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sp-mcp-"));
  const p = spawn(process.execPath, [join(import.meta.dirname, "../src/cli.ts"), "mcp"], { cwd: dir, env: { ...process.env, SEM_PLANILHAS_DB: ":memory:" } });
  p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
  p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "status", arguments: {} } }) + "\n");
  let out = "";
  for await (const c of p.stdout) {
    out += c;
    if (out.split("\n").filter(Boolean).length >= 2) break;
  }
  p.kill();
  const [a, b] = out.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(a.id, 1);
  assert.equal(JSON.parse(b.result.content[0].text).prospects, 0);
});

test("instalar --sem-app: skill e MCP local no Claude Code e no Codex, sem apagar o que existe", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sp-inst-"));
  writeFileSync(join(dir, ".mcp.json"), JSON.stringify({ mcpServers: { outro: { command: "x" } } }));
  writeFileSync(join(dir, ".gitignore"), "node_modules/\n");
  const log: string[] = [];
  await instalar({ dir, alvos: ["claude", "codex"], hyperresearch: false, semApp: true, log: (s) => log.push(s) });
  await instalar({ dir, alvos: ["codex"], hyperresearch: false, semApp: true, log: () => {} }); // idempotente

  assert.ok(existsSync(join(dir, ".claude/skills/sem-planilhas/SKILL.md")));
  assert.ok(existsSync(join(dir, ".agents/skills/sem-planilhas/references/metodologia.md")));
  const mcp = JSON.parse(readFileSync(join(dir, ".mcp.json"), "utf8"));
  assert.deepEqual(Object.keys(mcp.mcpServers).sort(), ["outro", "sem-planilhas"]);
  assert.equal(mcp.mcpServers["sem-planilhas"].args.at(-1), "mcp");
  const toml = readFileSync(join(dir, ".codex/config.toml"), "utf8");
  assert.equal(toml.match(/\[mcp_servers\.sem-planilhas\]/g)?.length, 1);
  assert.ok(existsSync(join(dir, "sem-planilhas.config.json")));
  assert.match(readFileSync(join(dir, ".gitignore"), "utf8"), /^\.env$/m);
  assert.ok(log.some((l) => l.includes("Pesquisa profunda desligada")));
});

test("instalar com o endereço do app: MCP remoto, sem base local, arquivos fora do git", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sp-app-"));
  const URL_APP = "https://app.exemplo.com/api/mcp/tok_abc";
  writeFileSync(join(dir, ".mcp.json"), JSON.stringify({ mcpServers: { outro: { command: "x" } } }));
  const log: string[] = [];
  const r = await instalar({ dir, alvos: ["claude", "codex"], hyperresearch: false, mcp: URL_APP, log: (s) => log.push(s) });
  assert.equal(r.app, true);
  const mcp = JSON.parse(readFileSync(join(dir, ".mcp.json"), "utf8"));
  assert.deepEqual(mcp.mcpServers["sem-planilhas"], { type: "http", url: URL_APP });
  assert.ok(mcp.mcpServers.outro, "não apaga os outros servidores");
  assert.match(readFileSync(join(dir, ".codex/config.toml"), "utf8"), /\[mcp_servers\.sem-planilhas\]\nurl = "https:\/\/app\.exemplo\.com\/api\/mcp\/tok_abc"/);
  const gi = readFileSync(join(dir, ".gitignore"), "utf8");
  assert.match(gi, /^\.mcp\.json$/m);
  assert.match(gi, /^\.codex\/config\.toml$/m);
  assert.ok(!existsSync(join(dir, "sem-planilhas.config.json")), "sem base local");
  assert.ok(existsSync(join(dir, ".claude/skills/sem-planilhas/SKILL.md")));
  await assert.rejects(instalar({ dir, alvos: ["claude"], hyperresearch: false, mcp: "https://outro.com/qualquer", log: () => {} }), /não parece o do Sem Planilhas/);
});
