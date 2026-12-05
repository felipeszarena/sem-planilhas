"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, CircleDot, Copy, ExternalLink, Kanban, Link2, Pencil, RotateCcw, Rows3, Star, Sun, TextCursorInput, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { salvarFunil } from "@/app/dashboard/funil/actions";
import { agir, anotarProspect, criarProspect, desfazer, editarProspect, excluirProspect, moverProspect, pesquisarExemplo, virarLead } from "@/app/dashboard/prospeccao/actions";
import { Pergunta } from "@/components/dashboard/leads-board";
import { EmptyState, Field, Panel } from "@/components/dashboard/ui";
import { ColunaFase } from "@/components/funil/coluna";
import { FichaProspect } from "@/components/funil/ficha-prospect";
import { Tabela } from "@/components/funil/tabela";
import { BotaoMais, BotaoVista, Busca, Cabecalho, CARTAO_SOLTO, QuadroSolto, Segmento, SELO } from "@/components/os/base";
import { Tile } from "@/components/os/campos";
import { acaoExcluir, useMenu, type Acoes } from "@/components/os/menu-contexto";
import { DicaInicial } from "@/components/os/guia";
import { RegistroNav } from "@/components/os/registro";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Funil } from "@/lib/funil";
import { mensagem, MOTIVOS, STATUS_PROSPECT, type Acao, type Prospect, type StatusProspect } from "@/lib/prospeccao";
import { cn } from "@/lib/utils";
import { GERAL, nomeDoIcp, type Icp } from "@/lib/icp";
import { Selecionar } from "@/components/os/selecionar";

const FEITO: Record<Acao, string> = { abordei: "Abordada", qualificar: "Subiu na fila", adiar: "Volta amanhã", descartar: "Descartada", respondeu: "Foi para o Inbox", reenviei: "Retomada registrada", encerrar: "Encerrada" };
const EASE = [0.16, 1, 0.3, 1] as const;
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" });

export function useAcoes() {
  const [ocupado, start] = useTransition();
  const router = useRouter();
  const fazer = (p: Prospect, acao: Acao, motivo?: string) =>
    start(async () => {
      const r = await agir(p.id, acao, motivo ?? null);
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${p.empresa}: ${FEITO[acao]}`, { action: { label: "Desfazer", onClick: () => start(async () => { const d = await desfazer(p.id); if (!d.ok) toast.error(d.error); }) } });
    });
  const lead = (p: Prospect) =>
    start(async () => {
      const r = await virarLead(p.id);
      if (!r.ok || !r.leadId) return void toast.error(r.error);
      toast.success(`${p.empresa} entrou no funil`);
      router.push(`/dashboard/leads?lead=${r.leadId}`);
    });
  return { ocupado, fazer, lead };
}

async function copiar(t: string) {
  try {
    await navigator.clipboard.writeText(t);
    toast.success("Mensagem copiada. Cole no LinkedIn ou onde for conversar.");
  } catch {
    toast.error("Não consegui copiar. Selecione o texto e copie.");
  }
}

function Cartao({ p, abertura, retomar, acoes, onAbrir, icp }: { p: Prospect; abertura: string; retomar?: boolean; acoes: (p: Prospect) => Acoes; onAbrir: (id: string) => void; icp?: string | null }) {
  const menu = useMenu();
  const { ocupado, fazer } = useAcoes();
  const [descartando, setDescartando] = useState(false);
  const texto = retomar ? `Oi, ${p.contato?.split(" ")[0] ?? "tudo bem"}! Voltando aqui: ainda faz sentido conversar sobre isso? Se não for o momento, sem problema.` : mensagem(p, abertura);
  return (
    <motion.article layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, scale: 0.98 }} transition={{ duration: 0.35, ease: EASE }} data-tour="cartao" className="rounded-xl border border-border/60 bg-card p-5">
      <div {...menu(() => acoes(p))}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-base font-medium"><button type="button" onClick={() => onAbrir(p.id)} className="text-left outline-none hover:underline focus-visible:underline">{p.empresa}</button>{p.qualificada && <span className="ml-2 text-xs text-info-text">Prioridade</span>}{icp && <span className="ml-2 inline-flex rounded-full border border-border/60 px-2 py-0.5 align-middle text-[11px] font-normal text-muted-foreground" title="ICP da pesquisa que trouxe esta empresa">{icp}</span>}</h3>
          <p className="text-sm text-muted-foreground">{[p.contato, p.cargo].filter(Boolean).join(", ")}</p>
        </div>
        <div className="flex shrink-0 items-start gap-2"><p className="text-right text-xl tabular-nums">{p.nota}<span className="block text-xs text-muted-foreground">de 100</span></p><BotaoMais nome={p.empresa} acoes={() => acoes(p)} /></div>
      </div>
      <dl data-tour="prova" className="mt-4 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[110px_1fr]">
        <dt className="text-muted-foreground">Por que agora</dt><dd>A empresa {p.fato}{p.fato_em && `, em ${dia(p.fato_em)}`}</dd>
        <dt className="text-muted-foreground">Prova</dt><dd>{p.fonte_url ? <a href={p.fonte_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">{p.fonte}<ExternalLink className="h-3 w-3" /></a> : `${p.fonte} (exemplo, sem link)`}</dd>
        <dt className="text-muted-foreground">Por que combina</dt><dd>{p.combina}</dd>
      </dl>
      <div data-tour="mensagem" className="mt-4 flex items-start gap-3 rounded-lg bg-secondary/60 p-3 text-sm"><p className="flex-1 select-text">{texto}</p><Button type="button" size="icon-compact" variant="ghost" aria-label="Copiar mensagem" onClick={() => copiar(texto)}><Copy /></Button></div>
      <div data-tour="acoes" className="mt-4 flex flex-wrap gap-2">
        {descartando ? (
          <>
            <p className="w-full text-sm">Por que descartar?</p>
            {MOTIVOS.map((m) => <Button key={m} type="button" size="compact" variant="secondary" disabled={ocupado} onClick={() => fazer(p, "descartar", m)}>{m}</Button>)}
            <Button type="button" size="compact" variant="ghost" onClick={() => setDescartando(false)}>Cancelar</Button>
          </>
        ) : retomar ? (
          <><Button type="button" disabled={ocupado} onClick={() => fazer(p, "reenviei")}>Reenviei</Button><Button type="button" variant="secondary" disabled={ocupado} onClick={() => fazer(p, "respondeu")}>Respondeu</Button><Button type="button" variant="ghost" disabled={ocupado} onClick={() => fazer(p, "encerrar")}>Encerrar</Button></>
        ) : (
          <><Button type="button" disabled={ocupado} onClick={() => fazer(p, "abordei")}>Abordei</Button>{!p.qualificada && <Button type="button" variant="secondary" disabled={ocupado} onClick={() => fazer(p, "qualificar")}>Qualificar</Button>}<Button type="button" variant="secondary" disabled={ocupado} onClick={() => fazer(p, "adiar")}>Adiar</Button><Button type="button" variant="ghost" disabled={ocupado} onClick={() => setDescartando(true)}>Descartar</Button></>
        )}
      </div>
      </div>
    </motion.article>
  );
}

/** Pesquisar no geral ou em um ICP. Sem ICPs, só o botão. */
export function BotaoPesquisar({ demo, icps = [] }: { demo: boolean; icps?: Icp[] }) {
  const [ocupado, start] = useTransition();
  const [alvo, setAlvo] = useState(GERAL);
  const valido = alvo === GERAL || icps.some((i) => i.id === alvo) ? alvo : GERAL;
  const pesquisar = () => start(async () => {
    const r = await pesquisarExemplo(valido);
    if (!r.ok) return void toast.error(r.error);
    const onde = r.icp ? ` do ICP “${r.icp}”` : "";
    const ex = demo ? " de exemplo" : "";
    toast.success(r.novas ? `${r.novas} empresas${ex}${onde} na fila` : demo ? `Nenhuma empresa nova${onde}. As de exemplo já estão na base.` : `Nenhuma empresa nova${onde} nas notícias recentes. Tente outro ICP ou amanhã.`);
  });
  const botao = <Button type="button" data-tour="pesquisar" variant="secondary" disabled={ocupado} onClick={pesquisar} className={icps.length ? "rounded-l-none" : undefined}>{ocupado ? "Pesquisando…" : "Pesquisar agora"}</Button>;
  if (!icps.length) return botao;
  return (
    <span className="flex items-center" role="group" aria-label="Pesquisa">
      <Selecionar aria-label="O que pesquisar" value={valido} onChange={(e) => setAlvo(e.target.value)} disabled={ocupado} className="h-9 max-w-44 rounded-r-none border-r-0">
        <option value={GERAL}>Geral</option>
        {icps.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
      </Selecionar>
      {botao}
    </span>
  );
}

type Visao = "hoje" | "quadro" | "tabela";
const CARTAO = "text/prospect-id";
const ORDEM: StatusProspect[] = ["fila", "abordada", "respondeu", "lead", "encerrada"];
const PONTO: Record<StatusProspect, string> = { fila: "bg-info", abordada: "bg-warning", respondeu: "bg-progress", lead: "bg-success", encerrada: "bg-border" };

export function Prospeccao({ fila, retomar, espera, todos, abertura: aberturaGeral, demo, funil: salvo, icps = [] }: { fila: Prospect[]; retomar: Prospect[]; espera: Prospect[]; todos: Prospect[]; abertura: string; demo: boolean; funil: Funil; icps?: Icp[] }) {
  const { ocupado, fazer, lead } = useAcoes();
  const menu = useMenu();
  const router = useRouter();
  const params = useSearchParams();
  const [salvando, start] = useTransition();
  const [visao, setVisao] = useState<Visao>("hoje");
  const [q, setQ] = useState("");
  const [de, setDe] = useState("");
  const [painel, setPainel] = useState(false);
  /** "" = todos; GERAL = sem ICP; senão, o id do ICP. */
  const [filtroIcp, setFiltroIcp] = useState("");
  const aberturaDe = (p: Prospect) => icps.find((i) => i.id === p.icp)?.abertura.trim() || aberturaGeral;
  const [novo, setNovo] = useState(false);
  const [renomeando, setRenomeando] = useState<StatusProspect | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const [funil, otimistaFunil] = useOptimistic(salvo);
  const [lista, mover] = useOptimistic(todos, (xs, m: { id: string; status: StatusProspect | null }) => (m.status ? xs.map((p) => (p.id === m.id ? { ...p, status: m.status! } : p)) : xs.filter((p) => p.id !== m.id)));
  const nomes = Object.fromEntries(ORDEM.map((s) => [s, funil.prospeccao[s] ?? STATUS_PROSPECT[s]])) as Record<StatusProspect, string>;
  const aberta = params.get("empresa");
  const ir = (id: string | null) => { const x = new URLSearchParams(params.toString()); if (id) x.set("empresa", id); else x.delete("empresa"); router.replace(`/dashboard/prospeccao${x.size ? `?${x}` : ""}`, { scroll: false }); };

  const salvar = (f: () => Promise<{ ok: boolean; error?: string }>, feito?: () => void, otimista?: () => void) => start(async () => { otimista?.(); const r = await f().catch(() => ({ ok: false, error: "Sem conexão. Tente de novo." })); if (!r.ok) toast.error(r.error); else feito?.(); });
  const virar = (p: Prospect) => (p.status === "respondeu" ? lead(p) : salvar(() => moverProspect(p.id, "respondeu"), () => lead({ ...p, status: "respondeu" })));
  const status = (p: Prospect, para: StatusProspect) => { if (p.status === para) return; if (para === "lead") return virar(p); if (p.status === "lead") return void toast.error("Essa empresa já virou lead. Siga pelo quadro de leads."); salvar(() => moverProspect(p.id, para), () => toast.success(`${p.empresa}: ${nomes[para]}`), () => mover({ id: p.id, status: para })); };
  const excluir = (id: string) => { if (aberta === id) ir(null); salvar(() => excluirProspect(id), () => toast.success("Empresa excluída"), () => mover({ id, status: null })); };
  const acoes = (p: Prospect): Acoes => [
    { label: "Abrir e editar", icon: Pencil, onSelect: () => ir(p.id) },
    { label: "Copiar mensagem", icon: Copy, onSelect: () => void copiar(mensagem(p, aberturaDe(p))) },
    !!p.linkedin && { label: "Abrir LinkedIn", icon: Link2, onSelect: () => void window.open(p.linkedin!, "_blank", "noopener") },
    p.status !== "lead" && { label: "Mudar de etapa", icon: CircleDot, divide: true, sub: ORDEM.filter((s) => s !== "lead").map((s) => ({ label: nomes[s], checked: s === p.status, onSelect: () => status(p, s) })) },
    p.status !== "lead" && { label: "Transformar em lead", icon: ArrowUpRight, onSelect: () => virar(p) },
    p.status === "fila" && !p.qualificada && { label: "Dar prioridade", icon: Star, onSelect: () => fazer(p, "qualificar") },
    acaoExcluir(p.empresa, () => excluir(p.id), Trash2, "As notas vão junto."),
  ];
  const renomear = (s: StatusProspect, nome: string) => { const f = { ...funil, prospeccao: { ...funil.prospeccao, [s]: nome } }; salvar(() => salvarFunil(f), undefined, () => otimistaFunil(f)); };
  const acoesEtapa = (s: StatusProspect): Acoes => [{ label: "Renomear", icon: TextCursorInput, onSelect: () => setRenomeando(s) }, !!funil.prospeccao[s] && { label: `Voltar para "${STATUS_PROSPECT[s]}"`, icon: RotateCcw, onSelect: () => renomear(s, STATUS_PROSPECT[s]) }];

  const busca = q.trim().toLowerCase();
  const casaIcp = (p: Prospect) => !filtroIcp || (filtroIcp === GERAL ? !p.icp : p.icp === filtroIcp);
  const casa = (p: Prospect) => casaIcp(p) && (!de || p.created_at.slice(0, 10) >= de) && (!busca || [p.empresa, p.contato, p.fato].some((t) => t?.toLowerCase().includes(busca)));
  const visiveis = lista.filter(casa);
  const atual = lista.find((p) => p.id === aberta);
  const pos = visiveis.findIndex((p) => p.id === aberta);
  const vizinho = (d: number) => (visiveis[pos + d] && pos >= 0 ? { onClick: () => ir(visiveis[pos + d].id) } : null);
  const cartoes = (xs: Prospect[], r = false) => xs.filter((p) => casa(p) && lista.some((x) => x.id === p.id && x.status === p.status)).map((p) => <Cartao key={`${r ? "r" : ""}${p.id}`} p={p} abertura={aberturaDe(p)} icp={nomeDoIcp(icps, p.icp)} retomar={r} acoes={acoes} onAbrir={ir} />);

  return (
    <div className="space-y-4">
      <Cabecalho titulo="Prospecção" onNovo={() => setNovo(true)} rotuloNovo="Nova empresa">
        <span data-tour="visoes" className="contents"><Segmento label="Visão da prospecção" valor={visao} onChange={setVisao} opcoes={[{ value: "hoje", label: "Hoje", icon: Sun, n: fila.length + retomar.length }, { value: "quadro", label: "Quadro", icon: Kanban }, { value: "tabela", label: "Tabela", icon: Rows3 }]} /></span>
        <Busca valor={q} onChange={setQ} rotulo="Buscar empresa" />
        <BotaoVista rotulo="Filtros" aberto={painel} mudou={Boolean(de || filtroIcp)} onClick={() => setPainel(!painel)} />
        <BotaoPesquisar demo={demo} icps={icps} />
      </Cabecalho>
      <DicaInicial />
      {painel && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <label className="flex items-center gap-2">Adicionada desde<Input type="date" className="w-40" value={de} onChange={(e) => setDe(e.target.value)} /></label>
          {icps.length > 0 && <label className="flex items-center gap-2">ICP<Selecionar aria-label="Filtrar por ICP" value={filtroIcp || "todos"} onChange={(e) => setFiltroIcp(e.target.value === "todos" ? "" : e.target.value)} className="h-9 w-48"><option value="todos">Todos</option><option value={GERAL}>Pesquisa geral</option>{icps.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</Selecionar></label>}
          {(de || filtroIcp) && <Button type="button" size="sm" variant="ghost" onClick={() => { setDe(""); setFiltroIcp(""); }}>Limpar</Button>}
        </div>
      )}
      {demo && <p className="text-[13px] text-muted-foreground">As empresas são fictícias, para você ver o formato.</p>}

      {visao === "hoje" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-3">
            <AnimatePresence mode="popLayout" initial={false}>{cartoes(retomar, true)}{cartoes(fila)}</AnimatePresence>
            {!fila.length && !retomar.length && <EmptyState title="Fila do dia concluída" hint={demo ? "Peça uma nova pesquisa para encher a fila com empresas de exemplo." : "A próxima pesquisa traz mais empresas."} action={<BotaoPesquisar demo={demo} icps={icps} />} />}
          </div>
          <div data-tour="espera"><Panel title={`Esperando resposta · ${espera.length}`}>
            {espera.length ? <ul className="divide-y divide-border/60">{espera.map((p) => <li key={p.id} {...menu(() => acoes(p))} className="flex items-center justify-between gap-3 px-4 py-3"><button type="button" onClick={() => ir(p.id)} className="min-w-0 text-left outline-none focus-visible:underline"><span className="block truncate text-sm">{p.empresa}</span><span className="text-xs text-muted-foreground">{p.ultimo_toque && `Último contato em ${dia(p.ultimo_toque)}`}</span></button><Button type="button" size="compact" variant="secondary" disabled={ocupado} onClick={() => fazer(p, "respondeu")}>Respondeu</Button></li>)}</ul> : <p className="p-4 text-sm text-muted-foreground">Quem você abordar aparece aqui. Sem resposta em 3 dias, volta uma vez para retomar.</p>}
          </Panel></div>
        </div>
      )}

      {visao === "quadro" && (
        <QuadroSolto>
          {ORDEM.map((s) => {
            const col = visiveis.filter((p) => p.status === s);
            return (
              <ColunaFase key={s} titulo={nomes[s]} ponto={PONTO[s]} n={col.length} vazio={s === "lead" ? "Arraste quem respondeu" : "Arraste uma empresa para cá"} acoes={() => acoesEtapa(s)} aceita={CARTAO} onSoltarCartao={(id) => { const p = lista.find((x) => x.id === id); if (p) status(p, s); }} renomeando={renomeando === s} onRenomear={(v) => renomear(s, v)} onFecharNome={() => setRenomeando(null)}>
                <AnimatePresence initial={false} mode="popLayout">
                  {col.map((p) => (
                    <motion.div key={p.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25, ease: EASE }}>
                      <div {...menu(() => acoes(p))} draggable={s !== "lead"} onDragStart={(e) => { e.dataTransfer.setData(CARTAO, p.id); e.dataTransfer.effectAllowed = "move"; }} className={cn(CARTAO_SOLTO, s !== "lead" && "cursor-grab active:cursor-grabbing")}>
                        <div className="flex items-center gap-2"><Tile nome={p.empresa} size={22} /><button type="button" onClick={() => ir(p.id)} className="min-w-0 flex-1 truncate text-left text-sm font-medium outline-none after:absolute after:inset-0 after:content-['']">{p.empresa}</button><span className="text-xs tabular-nums text-muted-foreground" title="Nota, de 0 a 100">{p.nota}</span><span className="relative z-10 -mr-1"><BotaoMais nome={p.empresa} acoes={() => acoes(p)} /></span></div>
                        {p.contato && <p className="mt-1.5 truncate text-xs text-muted-foreground">{[p.contato, p.cargo].filter(Boolean).join(", ")}</p>}
                        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">A empresa {p.fato}</p>
                        {(p.qualificada || p.motivo) && <p className="mt-2"><span className={cn(SELO, p.qualificada && s === "fila" ? "border-info/40 bg-info/10 text-info-text" : "border-border/60 text-muted-foreground")}>{s === "fila" ? "Prioridade" : (p.motivo ?? "Prioridade")}</span></p>}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </ColunaFase>
            );
          })}
        </QuadroSolto>
      )}

      {visao === "tabela" && <Tabela linhas={visiveis} nome={(p) => p.empresa} acoes={acoes} onAbrir={ir} vazio={todos.length ? "Nada com essa busca." : "Nenhuma empresa ainda."} colunas={[
        { label: "Empresa", valor: (p) => p.empresa, celula: (p) => <span className="flex items-center gap-2.5"><Tile nome={p.empresa} size={22} /><span className="truncate font-medium">{p.empresa}</span></span> },
        { label: "Contato", valor: (p) => p.contato, celula: (p) => p.contato ?? <span className="text-muted-foreground">sem contato</span> },
        { label: "Etapa", valor: (p) => ORDEM.indexOf(p.status), celula: (p) => <span className="inline-flex items-center gap-2"><span className={cn("size-1.5 rounded-full", PONTO[p.status])} />{nomes[p.status]}</span> },
        { label: "Por que agora", celula: (p) => <span className="text-muted-foreground">A empresa {p.fato}</span> },
        ...(icps.length ? [{ label: "ICP", valor: (p: Prospect) => nomeDoIcp(icps, p.icp) ?? "", celula: (p: Prospect) => <span className="text-muted-foreground">{nomeDoIcp(icps, p.icp) ?? "Geral"}</span> }] : []),
        { label: "Nota", valor: (p) => p.nota, direita: true, celula: (p) => p.nota },
        { label: "Adicionada", valor: (p) => p.created_at, celula: (p) => <span className="text-muted-foreground">{dia(p.created_at)}</span> },
      ]} />}

      <Sheet open={Boolean(atual)} onOpenChange={(o) => !o && ir(null)}>
        <SheetContent className="gap-0 overflow-visible p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-5xl">
          {atual && <FichaProspect key={atual.id} p={atual} nomes={nomes} abertura={aberturaDe(atual)} ocupado={ocupado || salvando} onStatus={(s) => status(atual, s)} onPatch={(x) => salvar(() => editarProspect(atual.id, x))} onNota={(t, limpar) => salvar(() => anotarProspect(atual.id, t), limpar)} onLead={() => virar(atual)} onExcluir={() => setExcluindo(atual.id)} nav={<RegistroNav nome="empresa" posicao={pos + 1} total={visiveis.length} anterior={vizinho(-1)} proximo={vizinho(1)} />} />}
        </SheetContent>
      </Sheet>
      <Pergunta aberto={Boolean(excluindo)} perigo titulo={`Excluir ${lista.find((p) => p.id === excluindo)?.empresa ?? "empresa"}?`} texto="As notas vão junto e não dá para desfazer." botao="Excluir" onFechar={() => setExcluindo(null)} onOk={() => excluindo && excluir(excluindo)} />
      <Sheet open={novo} onOpenChange={setNovo}>
        <SheetContent side="center" className="sm:max-w-xl"><SheetHeader><SheetTitle>Nova empresa</SheetTitle></SheetHeader>
          <form className="grid gap-4 px-4 pb-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); salvar(() => criarProspect(d), () => { setNovo(false); toast.success("Empresa na fila"); }); }}>
            <Field label="Empresa" htmlFor="p-emp"><Input id="p-emp" name="empresa" required /></Field>
            <Field label="Link da prova" htmlFor="p-url"><Input id="p-url" name="fonte_url" placeholder="https://" /></Field>
            <Field label="Por que agora? A empresa…" htmlFor="p-fato" className="sm:col-span-2"><Input id="p-fato" name="fato" required placeholder="anunciou a segunda unidade" /></Field>
            <Field label="Contato" htmlFor="p-cont"><Input id="p-cont" name="contato" /></Field>
            <Field label="Cargo" htmlFor="p-cargo"><Input id="p-cargo" name="cargo" /></Field>
            <Field label="E-mail" htmlFor="p-mail"><Input id="p-mail" name="email" type="email" /></Field>
            <Field label="LinkedIn" htmlFor="p-in"><Input id="p-in" name="linkedin" /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="ghost" onClick={() => setNovo(false)}>Cancelar</Button><Button type="submit" disabled={salvando}>Adicionar à fila</Button></div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
