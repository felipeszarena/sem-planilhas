import type { Config } from "./config.ts";
import type { DB, Prospect } from "./db.ts";
import { botoes, trecho } from "./actions.ts";
import { enviar, enviarTexto, type NomeCanal } from "./channels/index.ts";
import { filaAbordagem, filaReativacao, oQueFazer, relogio } from "./queue.ts";
import { coletar, recentes } from "./feeds.ts";
import { pesquisar } from "./research.ts";
import { provedorAtual } from "./llm.ts";

const ler = (db: DB, k: string) => (db.prepare("select valor from config where chave = ?").get(k) as { valor: string } | undefined)?.valor;
const gravar = (db: DB, k: string, v: string) => db.prepare("insert into config (chave, valor) values (?, ?) on conflict(chave) do update set valor = excluded.valor").run(k, v);

/** Manda os próximos `n` da fila (ou a reativação do dia). */
export async function alertar(db: DB, cfg: Config, tipo: "abordagem" | "reativacao", agora = Date.now()) {
  const todos = db.prepare("select * from prospects where status in ('identificado','qualificado','abordado')").all() as Prospect[];
  const fila = tipo === "abordagem" ? filaAbordagem(todos, agora).slice(0, cfg.ritmo.porAlerta) : filaReativacao(todos, cfg.ritmo.diasParaReativar, agora).slice(0, 15);
  for (const p of fila) {
    const canais = await enviar(cfg.canais as NomeCanal[], {
      p,
      titulo: tipo === "abordagem" ? "Abordar" : "Reativar",
      texto: trecho(p.mensagem, tipo === "abordagem" ? 1 : 2),
      botoes: botoes(tipo === "reativacao"),
    });
    db.prepare("update prospects set alertado_em = ? where id = ?").run(new Date(agora).toISOString(), p.id);
    db.prepare("insert into alertas (prospect_id, tipo, canal) values (?, ?, ?)").run(p.id, tipo, canais.join(","));
  }
  return fila.length;
}

/** Clipping diário: links do dia, sem IA. */
export async function clipping(cfg: Config, agora = Date.now()) {
  const { materias, falhas } = await coletar(cfg.clipping.feeds);
  const sel = recentes(materias, agora).slice(0, 30);
  const dia = new Date(agora).toLocaleDateString("pt-BR", { timeZone: cfg.ritmo.fuso });
  let msg = `Clipping · ${dia} · ${sel.length} matérias`;
  for (const m of sel) {
    const linha = `\n• ${m.titulo} — ${m.fonte}\n  ${m.link}`;
    if ((msg + linha).length > 1900) {
      await enviarTexto(cfg.canais as NomeCanal[], msg);
      msg = "";
    }
    msg += linha;
  }
  if (falhas.length) msg += `\nSem leitura hoje: ${falhas.join(", ")}`;
  if (msg) await enviarTexto(cfg.canais as NomeCanal[], msg);
  return sel.length;
}

/** Chamado a cada minuto pelo "sem-planilhas serve" (ou pelo cron do sistema). */
export async function tick(db: DB, cfg: Config, agora = Date.now()) {
  const feito: string[] = [];
  if (ler(db, "pausado_ate") && Date.parse(ler(db, "pausado_ate")!) > agora) return ["pausado"];
  const hoje = new Date(agora).toLocaleDateString("en-CA", { timeZone: cfg.ritmo.fuso });
  const { hora } = relogio(agora, cfg.ritmo.fuso);

  // Pesquisa: 2 horas antes da janela de alertas, uma vez por dia.
  if (provedorAtual() && hora === Math.max(0, cfg.ritmo.inicio - 2) && ler(db, "pesquisa_dia") !== hoje) {
    gravar(db, "pesquisa_dia", hoje);
    const r = await pesquisar(db, cfg, agora);
    await enviarTexto(cfg.canais as NomeCanal[], `Pesquisa do dia: ${r.novos} prospects novos (${r.lidas} matérias lidas). Meta: ${cfg.ritmo.metaDiaria}.`);
    feito.push(`pesquisa:${r.novos}`);
  }
  if (cfg.clipping.ativo && hora === cfg.clipping.hora && ler(db, "clipping_dia") !== hoje) {
    gravar(db, "clipping_dia", hoje);
    feito.push(`clipping:${await clipping(cfg, agora)}`);
  }
  const o = oQueFazer(agora, cfg.ritmo, { abordagem: Number(ler(db, "ultimo_alerta") ?? 0) || undefined, reativacao: ler(db, "reativacao_dia") });
  if (o.abordar) {
    gravar(db, "ultimo_alerta", String(agora));
    feito.push(`abordagem:${await alertar(db, cfg, "abordagem", agora)}`);
  }
  if (o.reativar) {
    gravar(db, "reativacao_dia", o.hoje);
    feito.push(`reativacao:${await alertar(db, cfg, "reativacao", agora)}`);
  }
  return feito;
}

export function pausar(db: DB, ate: Date | null) {
  gravar(db, "pausado_ate", ate ? ate.toISOString() : "");
}
