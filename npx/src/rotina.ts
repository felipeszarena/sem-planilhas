import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { VERSAO } from "./versao.ts";

/**
 * Rotinas de pesquisa na máquina da pessoa: no horário marcado, chama o
 * Claude Code ou o Codex com o pedido pronto, e a IA grava no Sem Planilhas
 * pelo endereço MCP do app. Usa o limite do plano da pessoa, sem API.
 *
 *   npx sem-planilhas rotina instalar --agente claude --icp geral --hora 6 --dias 1,2,3,4,5 --quantas 20 --mcp URL
 *   npx sem-planilhas rotina listar | rodar <id> | remover <id>
 */

export type Agente = "claude" | "codex";
export type Rotina = { id: string; agente: Agente; icp: string; hora: number; dias: number[]; quantas: number; mcp: string; rotina?: string; fuso?: string };

export const PASTA = process.env.SEM_PLANILHAS_HOME ?? join(homedir(), ".sem-planilhas");
const ARQUIVO = () => join(PASTA, "rotinas.json");
const ROTULO = (id: string) => `com.semplanilhas.rotina.${id}`;
const MARCA_CRON = (id: string) => `# sem-planilhas:${id}`;

export function lerArgsRotina(args: string[]): Omit<Rotina, "id"> {
  const v = (n: string) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
  const agente = v("agente") ?? "claude";
  if (agente !== "claude" && agente !== "codex") throw new Error('Use --agente claude ou --agente codex.');
  const mcp = (v("mcp") ?? "").trim();
  if (!/^https:\/\/\S+\/api\/mcp\/\S+$/.test(mcp) && !/^http:\/\/localhost(:\d+)?\/api\/mcp\/\S+$/.test(mcp)) throw new Error("Informe --mcp com o endereço MCP gerado em Conexões, no Sem Planilhas.");
  const hora = Number(v("hora") ?? 6);
  if (!Number.isInteger(hora) || hora < 0 || hora > 23) throw new Error("--hora vai de 0 a 23.");
  const dias = (v("dias") ?? "1,2,3,4,5").split(",").map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (!dias.length) throw new Error("--dias: números de 0 (domingo) a 6 (sábado), separados por vírgula.");
  const quantas = Math.max(1, Math.min(50, Number(v("quantas") ?? 20) || 20));
  const icp = (v("icp") ?? "geral").replace(/[^\w-]/g, "").slice(0, 40) || "geral";
  const rotina = (v("rotina") ?? "").replace(/[^\w-]/g, "").slice(0, 40);
  const fuso = (v("fuso") ?? "").trim();
  if (fuso) {
    try { new Intl.DateTimeFormat("en-US", { timeZone: fuso }); } catch { throw new Error(`--fuso inválido: ${fuso}`); }
  }
  return { agente, icp, hora, dias: [...new Set(dias)].sort(), quantas, mcp, ...(rotina ? { rotina } : {}), ...(fuso ? { fuso } : {}) };
}

/** O pedido que a IA recebe (o mesmo texto que o app mostra em Rotinas). */
export function pedidoDaRotina(icp: string, quantas: number, rotina?: string): string {
  const geral = icp === "geral";
  const qual = geral ? "geral" : `do ICP ${icp}`;
  return `Use o MCP sem-planilhas. Faça a pesquisa ${qual} de hoje:
1. Chame brief_da_pesquisa${geral ? "" : ` com icp "${icp}"`} e listar_empresas para não repetir ninguém.
2. Pesquise na web empresas que combinam com o brief e têm um fato recente (últimos 90 dias), com o link exato da fonte.
3. Para cada uma, chame adicionar_empresa${geral ? "" : ` com icp "${icp}"`}. Nunca invente empresa, pessoa, cargo nem link: sem fonte, não grave.
4. Pare em ${quantas} empresas novas ou quando não houver mais nada com prova. No fim, chame concluir_rotina com quantas gravou${rotina ? ` e rotina "${rotina}"` : ""}.`;
}

const comando = (id: string) => `npx -y sem-planilhas@${VERSAO} rotina rodar ${id}`;
const log = (id: string) => join(PASTA, "logs", `${id}.log`);

/** launchd (macOS): um horário por dia marcado. */
export function plist(r: Rotina): string {
  const horarios = r.dias.map((d) => `      <dict><key>Weekday</key><integer>${d}</integer><key>Hour</key><integer>${r.hora}</integer><key>Minute</key><integer>0</integer></dict>`).join("\n");
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key><string>${ROTULO(r.id)}</string>
    <key>ProgramArguments</key>
    <array><string>/bin/zsh</string><string>-lc</string><string>${esc(comando(r.id))}</string></array>
    <key>StartCalendarInterval</key>
    <array>
${horarios}
    </array>
    <key>StandardOutPath</key><string>${esc(log(r.id))}</string>
    <key>StandardErrorPath</key><string>${esc(log(r.id))}</string>
  </dict>
</plist>
`;
}

/** cron (Linux): uma linha marcada com o id. */
export const linhaCron = (r: Rotina) => `0 ${r.hora} * * ${r.dias.join(",")} /bin/sh -lc '${comando(r.id)}' >> '${log(r.id)}' 2>&1 ${MARCA_CRON(r.id)}`;

function lerTodas(): Rotina[] {
  try {
    return (JSON.parse(readFileSync(ARQUIVO(), "utf8")).rotinas ?? []) as Rotina[];
  } catch {
    return [];
  }
}
function gravarTodas(rs: Rotina[]) {
  mkdirSync(join(PASTA, "logs"), { recursive: true });
  // O endereço MCP leva o token: só o dono do computador lê.
  writeFileSync(ARQUIVO(), JSON.stringify({ rotinas: rs }, null, 2) + "\n", { mode: 0o600 });
  chmodSync(ARQUIVO(), 0o600);
}

const tem = (cmd: string) => spawnSync(platform() === "win32" ? "where" : "which", [cmd], { stdio: "ignore" }).status === 0;
const crontab = () => (spawnSync("crontab", ["-l"], { encoding: "utf8" }).stdout ?? "");
const gravarCrontab = (txt: string) => spawnSync("crontab", ["-"], { input: txt, encoding: "utf8" });

function agendar(r: Rotina) {
  if (platform() === "darwin") {
    const arq = join(homedir(), "Library", "LaunchAgents", `${ROTULO(r.id)}.plist`);
    mkdirSync(join(homedir(), "Library", "LaunchAgents"), { recursive: true });
    spawnSync("launchctl", ["unload", arq], { stdio: "ignore" });
    writeFileSync(arq, plist(r));
    const res = spawnSync("launchctl", ["load", arq], { encoding: "utf8" });
    if (res.status !== 0) throw new Error(`launchctl: ${res.stderr || res.stdout}`);
    return arq;
  }
  if (platform() === "linux") {
    const outras = crontab().split("\n").filter((l) => l.trim() && !l.includes(MARCA_CRON(r.id)));
    gravarCrontab([...outras, linhaCron(r)].join("\n") + "\n");
    return "crontab";
  }
  throw new Error("No Windows, agende no Agendador de Tarefas o comando: " + comando(r.id));
}

function desagendar(id: string) {
  if (platform() === "darwin") {
    const arq = join(homedir(), "Library", "LaunchAgents", `${ROTULO(id)}.plist`);
    spawnSync("launchctl", ["unload", arq], { stdio: "ignore" });
    rmSync(arq, { force: true });
  } else if (platform() === "linux") {
    gravarCrontab(crontab().split("\n").filter((l) => l.trim() && !l.includes(MARCA_CRON(id))).join("\n") + "\n");
  }
}

/** Monta a chamada da IA para uma rotina. Exposto para os testes. */
export function chamada(r: Rotina, mcpConfig: string): { cmd: string; args: string[] } {
  const pedido = pedidoDaRotina(r.icp, r.quantas, r.rotina);
  if (r.agente === "claude") {
    return { cmd: "claude", args: ["-p", pedido, "--mcp-config", mcpConfig, "--allowedTools", "mcp__sem-planilhas__*", "WebSearch", "WebFetch"] };
  }
  return { cmd: "codex", args: ["exec", "--skip-git-repo-check", "--sandbox", "read-only", "-c", `mcp_servers.sem-planilhas.url=${JSON.stringify(r.mcp)}`, "-c", "tools.web_search=true", pedido] };
}

function rodar(id: string) {
  const r = lerTodas().find((x) => x.id === id);
  if (!r) throw new Error(`Rotina ${id} não existe. Veja: npx sem-planilhas rotina listar`);
  if (!tem(r.agente)) throw new Error(`O comando "${r.agente}" não está instalado ou não está no PATH desta sessão.`);
  const cfg = join(PASTA, `mcp-${r.id}.json`);
  writeFileSync(cfg, JSON.stringify({ mcpServers: { "sem-planilhas": { type: "http", url: r.mcp } } }), { mode: 0o600 });
  const { cmd, args } = chamada(r, cfg);
  const inicio = new Date();
  console.log(`[${inicio.toISOString()}] rotina ${r.id}: ${r.agente}, pesquisa ${r.icp}`);
  const res = spawnSync(cmd, args, { encoding: "utf8", timeout: 45 * 60_000, maxBuffer: 20 * 1024 * 1024 });
  console.log((res.stdout ?? "").trim().slice(-4000));
  if (res.status !== 0) console.error(`[erro] ${cmd} saiu com ${res.status}: ${(res.stderr ?? "").trim().slice(-2000)}`);
  console.log(`[${new Date().toISOString()}] fim (${Math.round((Date.now() - inicio.getTime()) / 1000)} s)`);
  if (res.status !== 0) process.exitCode = 1;
}

export function rotina(args: string[], log: (s: string) => void = console.log) {
  const [sub, ...resto] = args;
  if (sub === "instalar") {
    const dados = lerArgsRotina(resto);
    if (!tem(dados.agente)) log(`  ! "${dados.agente}" não foi encontrado agora. Instale e faça login antes do primeiro horário.`);
    const todas = lerTodas();
    const id = dados.rotina || `${dados.icp}-${dados.hora}h`.replace(/[^\w-]/g, "");
    const daMaquina = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (dados.fuso && dados.fuso !== daMaquina) log(`  ! O horário usa o relógio deste computador (${daMaquina}), e no Sem Planilhas o fuso é ${dados.fuso}. Ajuste --hora para a hora daqui ou mude o fuso no app.`);
    const r: Rotina = { id, ...dados };
    gravarTodas([...todas.filter((x) => x.id !== id), r]);
    const onde = agendar(r);
    const nomes = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
    log(`✓ Rotina ${id}: ${r.agente} pesquisa ${r.icp} às ${r.hora}h (${r.dias.map((d) => nomes[d]).join(", ")}), até ${r.quantas} empresas.`);
    log(`  Agendada em ${onde}. Log: ${log === console.log ? join(PASTA, "logs", `${id}.log`) : "logs"}`);
    log(`  Para testar agora: npx sem-planilhas rotina rodar ${id}`);
    log("  O computador precisa estar ligado (e com a sessão aberta) no horário.");
    return;
  }
  if (sub === "listar") {
    const todas = lerTodas();
    if (!todas.length) return log("Nenhuma rotina. Crie em Rotinas, no Sem Planilhas, e rode o comando que aparece lá.");
    for (const r of todas) log(`${r.id}: ${r.agente} · ${r.icp} · ${r.hora}h · dias ${r.dias.join(",")} · até ${r.quantas}`);
    return;
  }
  if (sub === "remover") {
    const id = resto[0];
    if (!id) throw new Error("Informe o id: npx sem-planilhas rotina remover <id>");
    desagendar(id);
    gravarTodas(lerTodas().filter((x) => x.id !== id));
    rmSync(join(PASTA, `mcp-${id}.json`), { force: true });
    return log(`✓ Rotina ${id} removida.`);
  }
  if (sub === "rodar") return rodar(resto[0] ?? "");
  log(`Rotinas de pesquisa com a sua IA (Claude Code ou Codex), no seu computador:

  rotina instalar --agente claude|codex --mcp URL [--icp geral] [--hora 6] [--dias 1,2,3,4,5] [--quantas 20]
  rotina listar
  rotina rodar <id>       roda agora
  rotina remover <id>`);
}

/** Linha de log da rotina, para quem quiser registrar fora do launchd/cron. */
export const anotar = (id: string, texto: string) => {
  if (existsSync(join(PASTA, "logs"))) appendFileSync(log(id), `${new Date().toISOString()} ${texto}\n`);
};
