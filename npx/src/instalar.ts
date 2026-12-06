import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { VERSAO } from "./versao.ts";

/** `npx sem-planilhas instalar`: liga a skill e o MCP no Claude Code e/ou no Codex
 * da pasta atual e, se a pessoa quiser, o hyperresearch para pesquisa profunda. */

export type Alvo = "claude" | "codex";
/** `mcp`: o endereço do seu Sem Planilhas (Conexões). `semApp`: base local, só para testar sem o app. */
export type Opcoes = { dir: string; alvos: Alvo[]; hyperresearch: boolean | null; mcp?: string | null; semApp?: boolean; log?: (s: string) => void };

/** Endereço MCP do app: https (ou localhost para testes), terminando em /api/mcp/<token>. */
export const enderecoValido = (v: string | null | undefined) => {
  const u = (v ?? "").trim();
  return /^https:\/\/\S+\/api\/mcp\/\S+$/.test(u) || /^http:\/\/localhost(:\d+)?\/api\/mcp\/\S+$/.test(u) ? u : null;
};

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
  const mcp = argv.find((a) => a.startsWith("--mcp="))?.slice(6) ?? (argv.includes("--mcp") ? argv[argv.indexOf("--mcp") + 1] : null);
  return { dir, alvos, hyperresearch, mcp: mcp ?? null, semApp: argv.includes("--sem-app") };
}

/** Escreve o MCP no .mcp.json do projeto (Claude Code), sem mexer nos outros servidores. */
function mcpClaude(dir: string, url: string | null) {
  const arq = join(dir, ".mcp.json");
  const atual = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : {};
  atual.mcpServers = { ...(atual.mcpServers ?? {}), "sem-planilhas": url ? { type: "http", url } : MCP };
  writeFileSync(arq, JSON.stringify(atual, null, 2) + "\n");
  return arq;
}

/** Escreve o MCP no .codex/config.toml do projeto (Codex), trocando só o bloco do sem-planilhas. */
function mcpCodex(dir: string, url: string | null) {
  const arq = join(dir, ".codex", "config.toml");
  mkdirSync(dirname(arq), { recursive: true });
  const bloco = url ? `[mcp_servers.sem-planilhas]\nurl = ${JSON.stringify(url)}\n` : `[mcp_servers.sem-planilhas]\ncommand = "${MCP.command}"\nargs = [${MCP.args.map((a) => JSON.stringify(a)).join(", ")}]\n`;
  const atual = existsSync(arq) ? readFileSync(arq, "utf8") : "";
  const semBloco = atual.replace(/\[mcp_servers\.(?:"sem-planilhas"|sem-planilhas)\][\s\S]*?(?=\n\[|$)/, "").trimEnd();
  writeFileSync(arq, (semBloco ? semBloco + "\n\n" : "") + bloco);
  return arq;
}

function ignorar(dir: string, linhas: string[], sempre = false) {
  const arq = join(dir, ".gitignore");
  if (!sempre && !existsSync(join(dir, ".git")) && !existsSync(arq)) return;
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

  // 0. Onde ficam as empresas: no seu Sem Planilhas (padrão) ou, só para testar, numa base local.
  let url = o.semApp ? null : enderecoValido(o.mcp);
  if (!o.semApp && !url) {
    if (o.mcp) throw new Error("Esse endereço não parece o do Sem Planilhas. Copie em Conexões › “Claude, Codex e outras” (termina em /api/mcp/…).");
    if (!process.stdin.isTTY) throw new Error("Informe o endereço do seu Sem Planilhas: npx sem-planilhas instalar --mcp \"ENDEREÇO\" (em Conexões). Sem o app, use --sem-app.");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const r = await rl.question("Cole o endereço do seu Sem Planilhas (Conexões › “Claude, Codex e outras”).\nSem o sistema no ar? Deixe vazio e rode de novo com --sem-app.\n> ");
    rl.close();
    url = enderecoValido(r);
    if (!url) throw new Error("Sem endereço, nada foi instalado. Gere em Conexões, no Sem Planilhas, ou use --sem-app.");
  }

  if (url) {
    // O endereço leva o token: os arquivos de configuração não podem ir para o git.
    ignorar(dir, [".mcp.json", ".codex/config.toml"], true);
    log("  ✓ Ligado ao seu Sem Planilhas: as empresas que a sua IA achar entram direto no app.");
  } else {
    // Modo sem app: config e base local (SQLite) nesta pasta.
    for (const [de, para] of [["sem-planilhas.config.example.json", "sem-planilhas.config.json"], ["env.example", ".env"]]) {
      if (!existsSync(join(dir, para))) copyFileSync(join(PACOTE, de), join(dir, para)), log(`  ✓ ${para} criado do exemplo`);
    }
    ignorar(dir, [".env", "data/"]);
    log("  · Modo sem app: as empresas ficam numa base local (data/), fora do Sem Planilhas.");
  }

  // 2. Skill e MCP por IA.
  for (const a of alvos) {
    const destino = join(dir, a === "claude" ? ".claude" : ".agents", "skills", "sem-planilhas");
    cpSync(join(PACOTE, "skill"), destino, { recursive: true, force: true });
    const mcp = a === "claude" ? mcpClaude(dir, url) : mcpCodex(dir, url);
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
  2. Peça: ${url ? '"use o sem-planilhas: leia o brief da pesquisa e grave 10 empresas novas"' : '"monte meu cliente ideal com o sem-planilhas"'}
  3. ${comHyper ? 'Depois: "estude o mercado e encha minha base"' : 'Depois: "quem eu abordo hoje?"'}
  ${url ? "Para pesquisar sozinho todo dia: crie a pesquisa em Rotinas, no app, e rode o comando que aparece lá." : "Para alertas e pesquisa diária sem o app: preencha o .env e rode npx sem-planilhas serve"}`);
  return { alvos, hyperresearch: comHyper, app: Boolean(url) };
}
