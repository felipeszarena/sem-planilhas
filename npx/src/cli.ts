#!/usr/bin/env node
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { carregarEnv, CONFIG_PATH, lerConfig } from "./config.ts";
import { abrir, type Prospect } from "./db.ts";
import { ACOES, aplicar, botoes, ROTULO, trecho, type Acao } from "./actions.ts";
import { pesquisar } from "./research.ts";
import { alertar, clipping, pausar, tick } from "./scheduler.ts";
import { filaAbordagem } from "./queue.ts";
import { api as telegram, configurado as telegramOk } from "./channels/telegram.ts";
import { provedorAtual } from "./llm.ts";
import { servirMcp } from "./mcp.ts";
import { instalar, lerArgs, PACOTE } from "./instalar.ts";
import { rotina } from "./rotina.ts";
import { join } from "node:path";

carregarEnv();
const [cmd, ...args] = process.argv.slice(2);
const log = (...a: unknown[]) => console.log(new Date().toLocaleTimeString("pt-BR"), ...a);

async function main() {
  if (!cmd || cmd === "ajuda" || cmd === "help") return ajuda();
  if (cmd === "init") return init();
  if (cmd === "mcp") return servirMcp();
  if (cmd === "rotina") return rotina(args);
  if (cmd === "instalar" || cmd === "install") return void (await instalar(lerArgs(args)));
  const cfg = lerConfig();
  const db = abrir();

  switch (cmd) {
    case "pesquisar": {
      const icp = args.find((a) => a.startsWith("--icp="))?.split("=")[1];
      return log(await pesquisar(db, cfg, Date.now(), undefined, icp));
    }
    case "icps":
      return console.table((cfg.icps ?? []).map((i) => ({ id: i.id, nome: i.nome, quem: i.clienteIdeal.slice(0, 70) })));
    case "importar":
      return importar(db, args[0]);
    case "fila": {
      const ps = filaAbordagem(db.prepare("select * from prospects").all() as Prospect[]);
      return console.table(ps.slice(0, 20).map((p) => ({ id: p.id, empresa: p.empresa, faixa: p.faixa, fit: p.fit, status: p.status })));
    }
    case "alertar":
      return log(`${await alertar(db, cfg, args[0] === "reativacao" ? "reativacao" : "abordagem")} alertas enviados`);
    case "clipping":
      return log(`${await clipping(cfg)} matérias enviadas`);
    case "marcar": {
      const [id, acao] = args;
      if (!ACOES.includes(acao as Acao)) throw new Error(`Ação inválida. Use: ${ACOES.join(", ")}`);
      const p = aplicar(db, Number(id), acao as Acao);
      log(p ? `${p.empresa}: ${p.status}` : "Prospect não encontrado");
      if (p && acao === "aceitou") console.log(`\nMensagem pós-aceite:\n${trecho(p.mensagem, 2)}`);
      return;
    }
    case "pausar":
      pausar(db, args[0] === "off" ? null : new Date(Date.now() + 864e5));
      return log(args[0] === "off" ? "Alertas retomados" : "Alertas pausados por 24 h");
    case "status": {
      const c = (q: string) => (db.prepare(q).get() as { n: number }).n;
      return console.table({
        prospects: c("select count(*) n from prospects"),
        "na fila": filaAbordagem(db.prepare("select * from prospects").all() as Prospect[]).length,
        "alertas hoje": c("select count(*) n from alertas where date(criado_em) = date('now')"),
        "abordados hoje": c("select count(*) n from alertas where acao = 'abordei' and date(acao_em) = date('now')"),
        "provedor de IA": provedorAtual() ?? "nenhum (importe CSV/JSON)",
        canais: cfg.canais.join(", "),
      });
    }
    case "tick":
      return log(await tick(db, cfg));
    case "serve":
      return serve(db, cfg);
    default:
      return ajuda();
  }
}

function ajuda() {
  console.log(`Sem Planilhas — prospecção ativa no piloto automático

  instalar                liga a skill e o MCP no Claude Code e/ou Codex desta pasta
                          --alvo=claude|codex|todos   --hyperresearch | --sem-hyperresearch
  mcp                     servidor MCP (stdio), usado pela IA
  rotina …                pesquisas agendadas com Claude Code ou Codex no seu computador (rotina ajuda)
  init                    cria sem-planilhas.config.json e .env a partir dos exemplos
  serve                   roda tudo: pesquisa diária, alertas, reativação, clipping e botões do Telegram
  pesquisar [--icp=id]    roda a pesquisa agora: geral ou de um ICP
  icps                    lista os ICPs do config
  importar <arquivo>      importa prospects de CSV ou JSON (sem IA)
  fila                    mostra os próximos da fila
  alertar [reativacao]    manda o próximo alerta agora
  marcar <id> <ação>      ${ACOES.join(" | ")}
  pausar [off]            pausa os alertas por 24 h (ou retoma)
  clipping                manda o clipping de links agora
  status                  números do dia`);
}

function init() {
  if (!existsSync(CONFIG_PATH)) copyFileSync(join(PACOTE, "sem-planilhas.config.example.json"), CONFIG_PATH);
  if (!existsSync(".env")) copyFileSync(join(PACOTE, "env.example"), ".env");
  console.log(`Pronto. Agora:
  1. Edite sem-planilhas.config.json com o seu negócio, cliente ideal e régua de mensagens.
  2. No .env, escolha o provedor de IA (SEM_PLANILHAS_AI) e preencha a chave dele.
  3. Ligue pelo menos um canal (Discord webhook, Telegram ou WhatsApp). Veja docs/canais.md.
  4. Rode: npx sem-planilhas serve`);
}

function importar(db: ReturnType<typeof abrir>, arquivo?: string) {
  if (!arquivo) throw new Error("Informe o arquivo: sem-planilhas importar lista.csv");
  const txt = readFileSync(arquivo, "utf8");
  let linhas: Record<string, string>[];
  if (arquivo.endsWith(".json")) linhas = JSON.parse(txt);
  else {
    const [cab, ...resto] = lerCsv(txt);
    linhas = resto.map((l) => Object.fromEntries(cab.map((c, i) => [c.trim(), l[i] ?? ""])));
  }
  const ins = db.prepare("insert or ignore into prospects (empresa, site, contato, cargo, linkedin, faixa, fit, gatilho, gatilho_url, fonte, mensagem, pesquisar_mais) values (?,?,?,?,?,?,?,?,?,?,?,?)");
  let n = 0;
  for (const l of linhas) {
    if (!l.empresa) continue;
    n += Number(ins.run(l.empresa, l.site || null, l.contato || null, l.cargo || null, l.linkedin || null, l.faixa === "radar" ? "radar" : "foco", Number(l.fit) || null, l.gatilho || null, l.gatilho_url || null, l.fonte || `Importação · ${arquivo}`, l.mensagem || null, l.gatilho_url ? 0 : 1).changes);
  }
  log(`${n} prospects importados`);
}

/** CSV com aspas, vírgulas e quebras de linha dentro do campo. */
export function lerCsv(txt: string): string[][] {
  const linhas: string[][] = [];
  let campo = "", linha: string[] = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) {
      if (c === '"' && txt[i + 1] === '"') (campo += '"'), i++;
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") linha.push(campo), (campo = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && txt[i + 1] === "\n") i++;
      linha.push(campo), linhas.push(linha), (linha = []), (campo = "");
    } else campo += c;
  }
  if (campo || linha.length) linha.push(campo), linhas.push(linha);
  return linhas.filter((l) => l.some((v) => v.trim()));
}

async function serve(db: ReturnType<typeof abrir>, cfg: ReturnType<typeof lerConfig>) {
  log("sem-planilhas rodando. Ctrl+C para parar.");
  const rodar = async () => {
    try {
      const f = await tick(db, cfg);
      if (f.length) log(f.join(" · "));
    } catch (e) {
      log("erro no ciclo:", (e as Error).message);
    }
  };
  await rodar();
  setInterval(rodar, 60_000);

  // Botões do Telegram: busca os cliques (sem servidor público).
  if (telegramOk()) {
    let offset = 0;
    (async function ouvir() {
      for (;;) {
        try {
          const ups = await telegram<any[]>("getUpdates", { offset, timeout: 30, allowed_updates: ["callback_query"] });
          for (const u of ups) {
            offset = u.update_id + 1;
            const q = u.callback_query;
            if (!q?.data) continue;
            const [acao, id] = String(q.data).split(":");
            const p = aplicar(db, Number(id), acao as Acao);
            await telegram("answerCallbackQuery", { callback_query_id: q.id, text: p ? `${p.empresa}: ${acao}` : "Não encontrado" });
            const seguir = acao === "abordei" || acao === "reenviei" ? botoes(false, true) : [];
            await telegram("editMessageReplyMarkup", { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [seguir.map((b) => ({ text: ROTULO[b], callback_data: `${b}:${id}` }))] } }).catch(() => null);
            if (p && acao === "aceitou") await telegram("sendMessage", { chat_id: q.message.chat.id, text: trecho(p.mensagem, 2) });
          }
        } catch (e) {
          log("telegram:", (e as Error).message);
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
    })();
  }

  // Webhook do WhatsApp (opcional): SEM_PLANILHAS_PORT=3000 e um túnel público.
  const porta = Number(process.env.SEM_PLANILHAS_PORT ?? 0);
  if (porta) {
    createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", "http://x");
      if (req.method === "GET" && url.searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN) return res.end(url.searchParams.get("hub.challenge") ?? "");
      let corpo = "";
      for await (const c of req) corpo += c;
      try {
        const id = JSON.parse(corpo)?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.interactive?.button_reply?.id as string | undefined;
        if (id) aplicar(db, Number(id.split(":")[1]), id.split(":")[0] as Acao);
      } catch {}
      res.end("ok");
    }).listen(porta, () => log(`webhook do WhatsApp em :${porta}`));
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
