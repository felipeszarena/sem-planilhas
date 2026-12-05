import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { VERSAO } from "./versao.ts";

/** `npx sem-planilhas instalar`: liga a skill e o MCP no Claude Code e/ou no Codex
 * da pasta atual e, se a pessoa quiser, o hyperresearch para pesquisa profunda. */

export type Alvo = "claude" | "codex";
export type Opcoes = { dir: string; alvos: Alvo[]; hyperresearch: boolean | null; log?: (s: string) => void };

/** Raiz do pacote (funciona de src/ e de dist/). */
export const PACOTE = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const MCP = { command: "npx", args: ["-y", `sem-planilhas@${VERSAO}`, "mcp"] };

const temComando = (cmd: string) => spawnSync(process.platform === "win32" ? "where" : "which", [cmd], { stdio: "ignore" }).status === 0;

/** Detecta quais IAs a pessoa usa; sem pista nenhuma, Claude Code. */
export function detectarAlvos(dir: string): Alvo[] {
  const a: Alvo[] = [];
  if (existsSync(join(dir, ".claude")) || temComando("claude")) a.push("claude");
  if (existsSync(join(dir, ".codex")) || existsSync(join(dir, ".agents")) || temComando("codex")) a.push("codex");
  return a.length ? a : ["claude"];
}

export function lerArgs(argv: string[], dir = process.cwd()): Opcoes {
  const alvoArg = argv.find((a) => a.startsWith("--alvo="))?.split("=")[1];
  const alvos: Alvo[] = alvoArg === "all" || alvoArg === "todos" ? ["claude", "codex"] : alvoArg === "claude" || alvoArg === "codex" ? [alvoArg] : detectarAlvos(dir);
  const hyperresearch = argv.includes("--hyperresearch") ? true : argv.includes("--sem-hyperresearch") ? false : null;
  return { dir, alvos, hyperresearch };
}

/** Escreve o MCP no .mcp.json do projeto (Claude Code), sem mexer nos outros servidores. */
function mcpClaude(dir: string) {
  const arq = join(dir, ".mcp.json");
  const atual = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : {};
  atual.mcpServers = { ...(atual.mcpServers ?? {}), "sem-planilhas": MCP };
  writeFileSync(arq, JSON.stringify(atual, null, 2) + "\n");
  return arq;
}

/** Escreve o MCP no .codex/config.toml do projeto (Codex), trocando só o bloco do sem-planilhas. */
function mcpCodex(dir: string) {
  const arq = join(dir, ".codex", "config.toml");
  mkdirSync(dirname(arq), { recursive: true });
  const bloco = `[mcp_servers.sem-planilhas]\ncommand = "${MCP.command}"\nargs = [${MCP.args.map((a) => JSON.stringify(a)).join(", ")}]\n`;
  const atual = existsSync(arq) ? readFileSync(arq, "utf8") : "";
  const semBloco = atual.replace(/\[mcp_servers\.(?:"sem-planilhas"|sem-planilhas)\][\s\S]*?(?=\n\[|$)/, "").trimEnd();
  writeFileSync(arq, (semBloco ? semBloco + "\n\n" : "") + bloco);
  return arq;
}

function ignorar(dir: string, linhas: string[]) {
  const arq = join(dir, ".gitignore");
  if (!existsSync(join(dir, ".git")) && !existsSync(arq)) return;
  const atual = existsSync(arq) ? readFileSync(arq, "utf8") : "";
  const faltam = linhas.filter((l) => !atual.split(/\r?\n/).includes(l));
  if (faltam.length) appendFileSync(arq, `${atual && !atual.endsWith("\n") ? "\n" : ""}# sem-planilhas\n${faltam.join("\n")}\n`);
}

/** Instala o hyperresearch (Python) com o que houver: uv, pipx ou pip. */
function instalarHyperresearch(dir: string, alvos: Alvo[], log: (s: string) => void): boolean {
  if (!temComando("hyperresearch")) {
    const tentativas: [string, string[]][] = [
      ["uv", ["tool", "install", "hyperresearch"]],
      ["pipx", ["install", "hyperresearch"]],
      ["python3", ["-m", "pip", "install", "--user", "hyperresearch"]],
    ];
    const t = tentativas.find(([c]) => temComando(c));
    if (!t) {
      log("  ✗ hyperresearch precisa de Python 3.11+ (uv, pipx ou pip). Instale o Python e rode de novo com --hyperresearch.");
      return false;
    }
    log(`  … instalando hyperresearch com ${t[0]}`);
    if (spawnSync(t[0], t[1], { stdio: "inherit" }).status !== 0 || !temComando("hyperresearch")) {
      log("  ✗ Não consegui instalar o hyperresearch. Veja https://github.com/jordan-gibbs/hyperresearch#install");
      return false;
    }
  }
  const target = alvos.length > 1 ? "all" : alvos[0];
  const r = spawnSync("hyperresearch", ["install", dir, "--target", target], { stdio: "inherit" });
  if (r.status !== 0) {
    log(`  ✗ "hyperresearch install --target ${target}" falhou. Se for Codex, a versão do PyPI pode ainda não ter suporte: pip install git+https://github.com/jordan-gibbs/hyperresearch`);
    return false;
  }
  return true;
}

export async function instalar(o: Opcoes) {
  const log = o.log ?? ((s: string) => console.log(s));
  const { dir, alvos } = o;
  log(`Sem Planilhas ${VERSAO} → ${dir}\n`);

  // 1. Config e .env de exemplo (sem sobrescrever).
  for (const [de, para] of [["sem-planilhas.config.example.json", "sem-planilhas.config.json"], ["env.example", ".env"]]) {
    if (!existsSync(join(dir, para))) copyFileSync(join(PACOTE, de), join(dir, para)), log(`  ✓ ${para} criado do exemplo`);
  }
  ignorar(dir, [".env", "data/"]);

  // 2. Skill e MCP por IA.
  for (const a of alvos) {
    const destino = join(dir, a === "claude" ? ".claude" : ".agents", "skills", "sem-planilhas");
    cpSync(join(PACOTE, "skill"), destino, { recursive: true, force: true });
    const mcp = a === "claude" ? mcpClaude(dir) : mcpCodex(dir);
    log(`  ✓ ${a === "claude" ? "Claude Code" : "Codex"}: skill em ${destino.replace(dir + "/", "")}, MCP em ${mcp.replace(dir + "/", "")}`);
  }

  // 3. hyperresearch (opcional).
  let hyper = o.hyperresearch;
  const jaTem = temComando("hyperresearch");
  if (hyper === null && process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const r = await rl.question(`\nLigar a pesquisa profunda com hyperresearch${jaTem ? "" : " (instala um pacote Python)"}? [s/N] `);
    rl.close();
    hyper = /^s/i.test(r.trim());
  }
  const comHyper = hyper ? instalarHyperresearch(dir, alvos, log) : false;
  if (comHyper) log("  ✓ hyperresearch ligado para estudos de mercado e dossiês de conta");
  else if (!hyper) log("  · Pesquisa profunda desligada. Para ligar depois: npx sem-planilhas instalar --hyperresearch");

  const usa = (a: Alvo) => alvos.includes(a);
  log(`
Pronto. Agora:
  1. ${usa("claude") ? "Abra o Claude Code nesta pasta (aprove o servidor MCP sem-planilhas quando ele pedir)" : ""}${usa("claude") && usa("codex") ? "\n     ou " : ""}${usa("codex") ? "Abra o Codex nesta pasta (o projeto precisa ser confiável para ele ler .codex/config.toml)" : ""}
  2. Peça: "monte meu cliente ideal com o sem-planilhas"
  3. ${comHyper ? 'Depois: "estude o mercado e encha minha base"' : 'Depois: "quem eu abordo hoje?"'}
  Para alertas no Discord/Telegram/WhatsApp e a pesquisa diária: preencha o .env e rode npx sem-planilhas serve`);
  return { alvos, hyperresearch: comHyper };
}
