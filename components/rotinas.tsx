"use client";
import { MetaDoDia } from "@/components/meta-do-dia";
import { capacidadeDoAlerta, type Progresso } from "@/lib/meta";
import { useState, useTransition } from "react";
import { Copy, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { desligarCanal, ligarDiscord, ligarTelegram, rodarAgora, salvarAlerta, salvarFuso, salvarRotinas, testarAlerta } from "@/app/dashboard/rotinas/actions";
import { Selecionar } from "@/components/os/selecionar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GERAL } from "@/lib/icp";
import { FUSOS, pedidoDaRotina, type AlertaConfig, type RotinaPesquisa, type SituacaoRotina } from "@/lib/rotinas";
import { cn } from "@/lib/utils";

type Props = {
  rotinas: RotinaPesquisa[];
  situacoes: Record<string, SituacaoRotina>;
  fuso: string;
  alerta: AlertaConfig;
  icps: { id: string; nome: string }[];
  temApi: boolean;
  temMcp: boolean;
  discord: { final: string } | null;
  telegram: { bot: string; ligado: boolean; link: string } | null;
  agendadorEm: string | null;
  ultimoAlerta: string | null;
  erroAlerta: string | null;
  base: string;
  cronSecret: boolean;
  demo: boolean;
  meta: number;
  progresso: Progresso;
};

const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const HORAS = Array.from({ length: 24 }, (_, h) => h);
const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : null);
const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); toast.success("Copiado"); } catch { toast.error("Não consegui copiar."); } };

function Dias({ valor, mudar, rotulo }: { valor: number[]; mudar: (d: number[]) => void; rotulo: string }) {
  return (
    <div role="group" aria-label={rotulo} className="flex gap-1">
      {DIAS.map((d, i) => {
        const on = valor.includes(i);
        return <button key={i} type="button" aria-pressed={on} aria-label={NOMES_DIAS[i]} onClick={() => mudar(on ? valor.filter((x) => x !== i) : [...valor, i].sort())} className={cn("grid size-7 place-items-center rounded-md border text-xs", on ? "border-foreground bg-foreground text-background" : "border-border/60 text-muted-foreground")}>{d}</button>;
      })}
    </div>
  );
}

function Secao({ titulo, desc, children }: { titulo: string; desc: string; children: React.ReactNode }) {
  return <section className="space-y-4"><div><h2 className="text-base font-medium">{titulo}</h2><p className="mt-1 text-sm text-muted-foreground">{desc}</p></div>{children}</section>;
}

/** Como a rotina está hoje (calculado no servidor, no fuso da pessoa). */
function Situacao({ s, executor, fuso }: { s: SituacaoRotina | undefined; executor: RotinaPesquisa["executor"]; fuso: string }) {
  if (!s) return <p className="text-xs text-muted-foreground">Salve para acompanhar.</p>;
  const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: fuso }) : null);
  const [cor, texto] =
    s.tipo === "rodou" ? ["text-success-text", `Rodou hoje${s.em ? ` às ${hora(s.em)}` : ""}.`] :
    s.tipo === "atrasada" ? ["text-destructive", `Atrasada: a pesquisa das ${s.desde}h não deu sinal. Confira se o computador estava ligado e se a IA está logada.`] :
    s.tipo === "aguardando" ? ["text-muted-foreground", executor === "maquina" ? `Aguardando o sinal da sua IA até as ${s.ate}h.` : "Roda no próximo tique do agendador."] :
    s.tipo === "agendada" ? ["text-muted-foreground", `Hoje às ${s.hora}h.`] :
    s.tipo === "amanha" ? ["text-muted-foreground", `Começa amanhã às ${s.hora}h.`] :
    s.tipo === "hoje-nao" ? ["text-muted-foreground", "Hoje não é dia desta pesquisa."] :
    ["text-muted-foreground", "Pausada."];
  return <p role="status" className={cn("text-xs", cor)}>{texto}</p>;
}

function Comando({ texto }: { texto: string }) {
  return <div className="flex items-start gap-2 rounded-lg bg-secondary/60 p-2.5"><code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-[12px]">{texto}</code><Button type="button" size="icon-compact" variant="ghost" aria-label="Copiar" onClick={() => copiar(texto)}><Copy /></Button></div>;
}

export function Rotinas(p: Props) {
  const [rotinas, setRotinas] = useState(p.rotinas);
  const [alerta, setAlerta] = useState(p.alerta);
  const [webhook, setWebhook] = useState("");
  const [tokenBot, setTokenBot] = useState("");
  const [fuso, setFuso] = useState(p.fuso);
  const [linkTg, setLinkTg] = useState<string | null>(p.telegram && !p.telegram.ligado ? p.telegram.link : null);
  const [ocupado, start] = useTransition();
  const fazer = (f: () => Promise<{ ok: boolean; error?: string; info?: string }>, msg = "Salvo") => start(async () => { const r = await f(); if (r.ok) toast.success(r.info ?? msg); else toast.error(r.error); });
  const mudarRotina = (i: number, patch: Partial<RotinaPesquisa>) => setRotinas(rotinas.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const nomeIcp = (id: string) => (id === GERAL ? "geral" : p.icps.find((i) => i.id === id)?.nome ?? id);

  return (
    <div className="space-y-12">
      <MetaDoDia meta={p.meta} progresso={p.progresso} capacidade={capacidadeDoAlerta(alerta)} alertaAtivo={alerta.ativo} aoDividir={setRotinas} />
      <label className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted-foreground">Horários no fuso</span>
        <Selecionar aria-label="Fuso dos horários" value={fuso} disabled={ocupado} onChange={(e) => { const f = e.target.value; setFuso(f); fazer(() => salvarFuso(f), "Fuso salvo"); }} className="w-80">
          {(FUSOS.some(([id]) => id === fuso) ? FUSOS : [[fuso, fuso] as const, ...FUSOS]).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </Selecionar>
      </label>
      <Secao titulo="Pesquisas agendadas" desc="Quando pesquisar, em qual ICP e quantas empresas. Pela chave de API, o sistema pesquisa sozinho e o provedor cobra por uso. Pelo Claude ou Codex, a pesquisa roda no seu computador, dentro do limite do seu plano.">
        {!rotinas.length && <p className="rounded-xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">Nenhuma pesquisa agendada. Crie uma para encher a fila sem pedir.</p>}
        <ul className="space-y-3">
          {rotinas.map((r, i) => (
            <li key={r.id} className="space-y-3 rounded-xl border border-border/60 bg-card p-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid gap-1 text-xs text-muted-foreground">O que pesquisar<Selecionar aria-label="O que pesquisar" value={r.icp} onChange={(e) => mudarRotina(i, { icp: e.target.value })} className="w-48"><option value={GERAL}>Geral</option>{p.icps.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecionar></label>
                <label className="grid gap-1 text-xs text-muted-foreground">Hora<Selecionar aria-label="Hora" value={String(r.hora)} onChange={(e) => mudarRotina(i, { hora: Number(e.target.value) })} className="w-24">{HORAS.map((h) => <option key={h} value={String(h)}>{`${h}h`}</option>)}</Selecionar></label>
                <label className="grid gap-1 text-xs text-muted-foreground">Até quantas<Input type="number" min={1} max={100} value={r.quantas} onChange={(e) => mudarRotina(i, { quantas: Number(e.target.value) })} className="h-9 w-20" /></label>
                <label className="grid gap-1 text-xs text-muted-foreground">Quem pesquisa<Selecionar aria-label="Quem pesquisa" value={r.executor} onChange={(e) => mudarRotina(i, { executor: e.target.value as RotinaPesquisa["executor"] })} className="w-60"><option value="api">O sistema (chave de API)</option><option value="maquina">Claude ou Codex (seu computador)</option></Selecionar></label>
                <div className="grid gap-1 text-xs text-muted-foreground">Dias<Dias rotulo="Dias da pesquisa" valor={r.dias} mudar={(dias) => mudarRotina(i, { dias })} /></div>
                <label className="flex h-9 items-center gap-2 text-sm"><input type="checkbox" checked={r.ativa} onChange={(e) => mudarRotina(i, { ativa: e.target.checked })} />Ativa</label>
                <Button type="button" variant="ghost" size="icon-compact" aria-label="Excluir pesquisa" onClick={() => setRotinas(rotinas.filter((_, n) => n !== i))}><Trash2 /></Button>
              </div>
              <Situacao s={p.situacoes[r.id]} executor={r.executor} fuso={fuso} />
              {r.executor === "api" && !p.temApi && <p className="text-xs text-destructive">Ligue a chave de API em Conexões para esta pesquisa rodar.</p>}
              {r.executor === "maquina" && (
                <div className="space-y-2 text-sm">
                  <p className="text-muted-foreground">No computador onde você usa o Claude Code ou o Codex, rode uma vez. A pesquisa {nomeIcp(r.icp)} passa a rodar às {r.hora}h nos dias marcados, com a sua IA{p.temMcp ? "" : " (gere antes o endereço MCP em Conexões)"}:</p>
                  <Comando texto={`npx sem-planilhas rotina instalar --agente claude --rotina ${r.id} --icp ${r.icp} --hora ${r.hora} --dias ${r.dias.join(",")} --quantas ${r.quantas} --fuso ${fuso} --mcp "COLE_O_ENDERECO_MCP"`} />
                  <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">O que a sua IA recebe</summary><p className="mt-2 whitespace-pre-wrap">{pedidoDaRotina(r.icp, r.quantas, r.id)}</p></details>
                  <p className="text-xs text-muted-foreground">Use <code>--agente codex</code> para o Codex. O computador precisa estar ligado no horário. Se a sua IA não der sinal até 2 horas depois, a pesquisa aparece aqui como atrasada e, com o alerta ligado, você recebe um aviso no canal. Para rodar com o computador desligado, crie uma tarefa agendada no Claude com o texto acima. Salve a pesquisa antes de rodar o comando.</p>
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={rotinas.length >= 10} onClick={() => setRotinas([...rotinas, { id: `r${Date.now().toString(36)}`, icp: GERAL, dias: [1, 2, 3, 4, 5], hora: 6, quantas: 20, executor: p.temApi ? "api" : "maquina", ativa: true }])}><Plus />Nova pesquisa</Button>
          <Button type="button" disabled={ocupado} onClick={() => fazer(() => salvarRotinas(rotinas), "Pesquisas salvas")}>Salvar pesquisas</Button>
        </div>
      </Secao>

      <Secao titulo="Alerta de abordagem" desc="A fila do dia chega aos poucos no seu canal, com a mensagem pronta e os botões. Quem não respondeu volta uma vez, no horário da retomada.">
        <div className="space-y-4 rounded-xl border border-border/60 bg-card p-4">
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={alerta.ativo} onChange={(e) => setAlerta({ ...alerta, ativo: e.target.checked })} />Mandar alertas</label>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-xs text-muted-foreground">Canal<Selecionar aria-label="Canal" value={alerta.canal ?? "nenhum"} onChange={(e) => setAlerta({ ...alerta, canal: e.target.value === "nenhum" ? null : (e.target.value as "discord" | "telegram") })} className="w-36"><option value="nenhum">Escolha</option><option value="discord">Discord</option><option value="telegram">Telegram</option></Selecionar></label>
            <label className="grid gap-1 text-xs text-muted-foreground">Das<Selecionar aria-label="Início" value={String(alerta.inicio)} onChange={(e) => setAlerta({ ...alerta, inicio: Number(e.target.value) })} className="w-20">{HORAS.map((h) => <option key={h} value={String(h)}>{`${h}h`}</option>)}</Selecionar></label>
            <label className="grid gap-1 text-xs text-muted-foreground">Até<Selecionar aria-label="Fim" value={String(alerta.fim)} onChange={(e) => setAlerta({ ...alerta, fim: Number(e.target.value) })} className="w-20">{HORAS.slice(1).concat(24).map((h) => <option key={h} value={String(h)}>{`${h}h`}</option>)}</Selecionar></label>
            <label className="grid gap-1 text-xs text-muted-foreground">A cada (min)<Input type="number" min={10} max={240} step={10} value={alerta.intervaloMin} onChange={(e) => setAlerta({ ...alerta, intervaloMin: Number(e.target.value) })} className="h-9 w-20" /></label>
            <label className="grid gap-1 text-xs text-muted-foreground">Empresas por alerta<Input type="number" min={1} max={5} value={alerta.porAlerta} onChange={(e) => setAlerta({ ...alerta, porAlerta: Number(e.target.value) })} className="h-9 w-20" /></label>
            <label className="grid gap-1 text-xs text-muted-foreground">Retomada às<Selecionar aria-label="Retomada" value={String(alerta.horaRetomada)} onChange={(e) => setAlerta({ ...alerta, horaRetomada: Number(e.target.value) })} className="w-20">{HORAS.map((h) => <option key={h} value={String(h)}>{`${h}h`}</option>)}</Selecionar></label>
            <div className="grid gap-1 text-xs text-muted-foreground">Dias<Dias rotulo="Dias dos alertas" valor={alerta.dias} mudar={(dias) => setAlerta({ ...alerta, dias })} /></div>
          </div>
          <p className="text-xs text-muted-foreground">{Math.floor(((alerta.fim - alerta.inicio) * 60) / Math.max(10, alerta.intervaloMin)) * alerta.porAlerta} empresas por dia no máximo, se a fila tiver.{p.ultimoAlerta ? ` Último alerta: ${quando(p.ultimoAlerta)}.` : ""}</p>
          {p.erroAlerta && <p role="alert" className="text-xs text-destructive">Último envio falhou: {p.erroAlerta}</p>}
          <Button type="button" disabled={ocupado} onClick={() => fazer(() => salvarAlerta(alerta), "Alerta salvo")}>Salvar alerta</Button>
        </div>
      </Secao>

      <Secao titulo="Canais" desc="Onde os alertas chegam. Os segredos ficam cifrados no seu banco.">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-border/60 bg-card p-4">
            <h3 className="text-sm font-medium">Discord</h3>
            {p.discord ? (
              <><p className="text-sm text-muted-foreground">Webhook ligado (final {p.discord.final}). Cada ação vem como link: toque e confirme.</p><div className="flex gap-2"><Button type="button" size="sm" variant="secondary" disabled={ocupado} onClick={() => fazer(() => testarAlerta("discord"))}>Testar</Button><Button type="button" size="sm" variant="ghost" disabled={ocupado} onClick={() => fazer(() => desligarCanal("discord"), "Discord desligado")}>Desligar</Button></div></>
            ) : (
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); fazer(() => ligarDiscord(webhook)); }}>
                <p className="text-xs text-muted-foreground">No Discord: Editar canal › Integrações › Webhooks › Novo webhook › Copiar URL.</p>
                <Input value={webhook} onChange={(e) => setWebhook(e.target.value)} placeholder="https://discord.com/api/webhooks/…" spellCheck={false} />
                <Button type="submit" size="sm" disabled={ocupado || p.demo || !webhook.trim()}>Ligar Discord</Button>
              </form>
            )}
          </div>
          <div className="space-y-3 rounded-xl border border-border/60 bg-card p-4">
            <h3 className="text-sm font-medium">Telegram</h3>
            {p.telegram?.ligado ? (
              <><p className="text-sm text-muted-foreground">Bot @{p.telegram.bot} ligado à sua conversa, com botões.</p><div className="flex gap-2"><Button type="button" size="sm" variant="secondary" disabled={ocupado} onClick={() => fazer(() => testarAlerta("telegram"))}>Testar</Button><Button type="button" size="sm" variant="ghost" disabled={ocupado} onClick={() => fazer(() => desligarCanal("telegram"), "Telegram desligado")}>Desligar</Button></div></>
            ) : linkTg ? (
              <div className="space-y-2 text-sm"><p>Falta um passo: abra o link no celular e toque em <b>Começar</b>.</p><a className="underline underline-offset-4" href={linkTg} target="_blank" rel="noreferrer">{linkTg}</a><p className="text-xs text-muted-foreground">Depois, atualize esta página.</p></div>
            ) : (
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await ligarTelegram(tokenBot); if (r.ok) { setLinkTg(r.link ?? null); toast.success(r.info ?? "Bot ligado"); } else toast.error(r.error); }); }}>
                <p className="text-xs text-muted-foreground">No Telegram, fale com o @BotFather, mande /newbot e copie o token.</p>
                <Input value={tokenBot} onChange={(e) => setTokenBot(e.target.value)} type="password" placeholder="Token do bot" autoComplete="off" spellCheck={false} />
                <Button type="submit" size="sm" disabled={ocupado || p.demo || !tokenBot.trim()}>Ligar Telegram</Button>
              </form>
            )}
          </div>
        </div>
      </Secao>

      <Secao titulo="Agendador" desc="O que acorda as rotinas. Sem ele, nada roda sozinho.">
        <div className="space-y-3 rounded-xl border border-border/60 bg-card p-4 text-sm">
          <p>{p.agendadorEm ? <>Última chamada: <b>{quando(p.agendadorEm)}</b>.</> : <b>Ainda não foi chamado.</b>}{!p.cronSecret && <span className="text-destructive"> Defina a variável CRON_SECRET para ligar.</span>}</p>
          <p className="text-muted-foreground"><b className="text-foreground">Na Vercel grátis:</b> o sistema chama uma vez por dia (7h de Brasília) e roda as pesquisas do dia. Para os alertas ao longo do dia, ligue um agendador a cada 10 minutos.</p>
          <p className="text-muted-foreground"><b className="text-foreground">A cada 10 minutos</b> (Coolify › Scheduled tasks, o cron do seu servidor ou um serviço como o cron-job.org), chame este endereço com o cabeçalho <code>Authorization: Bearer SEU_CRON_SECRET</code>:</p>
          <Comando texto={`${p.base}/api/cron/rotinas`} />
          <Button type="button" variant="secondary" size="sm" disabled={ocupado || p.demo} onClick={() => fazer(rodarAgora)}><Play />Rodar agora</Button>
        </div>
      </Secao>
    </div>
  );
}
