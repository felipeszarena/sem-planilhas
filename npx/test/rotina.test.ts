import { test } from "node:test";
import assert from "node:assert/strict";
import { chamada, lerArgsRotina, linhaCron, pedidoDaRotina, plist } from "../src/rotina.ts";

const MCP = "https://app.exemplo.com/api/mcp/tok123";

test("lerArgsRotina: padrões, validação do endereço e dos dias", () => {
  assert.deepEqual(lerArgsRotina(["--mcp", MCP]), { agente: "claude", icp: "geral", hora: 6, dias: [1, 2, 3, 4, 5], quantas: 20, mcp: MCP });
  assert.deepEqual(lerArgsRotina([`--mcp=${MCP}`, "--agente", "codex", "--icp", "saas-pos-seed", "--hora", "7", "--dias", "5,1,1", "--quantas", "99"]), { agente: "codex", icp: "saas-pos-seed", hora: 7, dias: [1, 5], quantas: 50, mcp: MCP });
  assert.throws(() => lerArgsRotina([]), /--mcp/);
  assert.throws(() => lerArgsRotina(["--mcp", "http://exemplo.com/api/mcp/x"]), /--mcp/);
  assert.throws(() => lerArgsRotina(["--mcp", MCP, "--agente", "gpt"]), /claude ou --agente codex/);
  assert.throws(() => lerArgsRotina(["--mcp", MCP, "--hora", "25"]), /0 a 23/);
});

test("agendamento: launchd com um horário por dia e cron marcado com o id", () => {
  const r = { id: "geral-6h", ...lerArgsRotina(["--mcp", MCP, "--dias", "1,3"]) };
  const x = plist(r);
  assert.match(x, /<string>com\.semplanilhas\.rotina\.geral-6h<\/string>/);
  assert.equal(x.match(/<key>Weekday<\/key>/g)?.length, 2);
  assert.match(x, /npx -y sem-planilhas@[\d.]+ rotina rodar geral-6h/);
  assert.doesNotMatch(x, /tok123/, "o token não vai para o plist");
  assert.match(linhaCron(r), /^0 6 \* \* 1,3 .*rotina rodar geral-6h.* # sem-planilhas:geral-6h$/);
});

test("chamada: Claude só com o MCP e a web liberados; Codex com o MCP por URL", () => {
  const r = { id: "x", ...lerArgsRotina(["--mcp", MCP, "--icp", "games"]) };
  const c = chamada(r, "/tmp/mcp.json");
  assert.equal(c.cmd, "claude");
  assert.deepEqual(c.args.slice(2), ["--mcp-config", "/tmp/mcp.json", "--allowedTools", "mcp__sem-planilhas__*", "WebSearch", "WebFetch"]);
  assert.match(c.args[1], /brief_da_pesquisa com icp "games"/);
  const cx = chamada({ ...r, agente: "codex" }, "");
  assert.equal(cx.cmd, "codex");
  assert.ok(cx.args.includes(`mcp_servers.sem-planilhas.url="${MCP}"`));
  assert.match(pedidoDaRotina("geral", 5), /Pare em 5 empresas novas/);
});

test("--rotina e --fuso: id do app no pedido e fuso validado", () => {
  const d = lerArgsRotina(["--mcp", MCP, "--rotina", "r1abc", "--fuso", "America/Sao_Paulo"]);
  assert.equal(d.rotina, "r1abc");
  assert.equal(d.fuso, "America/Sao_Paulo");
  assert.throws(() => lerArgsRotina(["--mcp", MCP, "--fuso", "Marte/Base"]), /--fuso inválido/);
  const c = chamada({ id: "r1abc", ...d }, "/tmp/x.json");
  assert.match(c.args[1], /concluir_rotina com quantas gravou e rotina "r1abc"/);
  assert.doesNotMatch(pedidoDaRotina("geral", 3), /rotina "/);
});
