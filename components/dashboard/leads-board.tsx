"use client";

import { useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, CalendarClock, CalendarRange, CircleDot, Kanban, Mail, MessageCircle, Palette, Pencil, Plus, Rows3, Settings2, TextCursorInput, Trash2, Workflow } from "lucide-react";
import { toast } from "sonner";
import { createLead, deleteLead, editarLead, moveLead } from "@/app/dashboard/actions";
import { salvarFunil } from "@/app/dashboard/funil/actions";
import { Field, SelectNative } from "@/components/dashboard/ui";
import { ColunaFase } from "@/components/funil/coluna";
import { DesenhoFunil } from "@/components/funil/desenho";
import { EditorFunil } from "@/components/funil/editor";
import { FichaLead } from "@/components/funil/ficha-lead";
import { Tabela } from "@/components/funil/tabela";
import { BotaoMais, BotaoVista, btnIcone, Busca, Cabecalho, CARTAO_SOLTO, ComFiltros, EstadoVazio, FiltrosLigados, Numeros, PAINEL, QuadroSolto, Segmento, SELO, type Filtro } from "@/components/os/base";
import { Tile } from "@/components/os/campos";
import { acaoExcluir, copiar, useMenu, type Acoes } from "@/components/os/menu-contexto";
import { DicaInicial } from "@/components/os/guia";
import { EscolherOuEscrever } from "@/components/os/selecionar";
import { RegistroNav } from "@/components/os/registro";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { prazoRelativo } from "@/lib/dias";
import { colunas, comFunil, CORES, MAX_FASES, nomeDaFase, novaFase, reordenar, type Funil } from "@/lib/funil";
import { modeloDoFunil } from "@/lib/funil-flow";
import { previsaoPorMes, probabilidadeDoLead, proximoPassoDoLead, resumoPipeline, valorPonderado } from "@/lib/pipeline";
import type { Prospect } from "@/lib/prospeccao";
import { brl, daysAgoLabel, lastTouchOf, LEAD_SOURCES, leadIdleDays, leadTemperature, sourceLabel, STALL_DAYS, TEMPERATURES, temperatureMeta, type Activity, type Lead, type Proposal } from "@/lib/types";
import { cn } from "@/lib/utils";

type Visao = "quadro" | "tabela" | "previsao" | "funil";
const CHAVE = "sp:leads-visao";
const CARTAO = "text/lead-id";
const semAssinatura = () => () => {};
const salva = (): Visao | null => { try { const v = localStorage.getItem(CHAVE); return v === "quadro" || v === "tabela" || v === "previsao" || v === "funil" ? v : null; } catch { return null; } };
const tomPrazo = (e: string) => (e === "vencido" ? "text-danger-text" : e === "hoje" ? "text-warning-text" : "text-muted-foreground");
type Mudanca = { tipo: "mover"; id: string; stage: string } | { tipo: "patch"; id: string; patch: Partial<Lead> } | { tipo: "apagar"; id: string };

export function LeadsBoard({ leads: crus, atividades, propostas, prospects, funil: salvo, servicos, now }: { leads: Lead[]; atividades: Activity[]; propostas: Proposal[]; prospects: Prospect[]; funil: Funil; servicos: string[]; now: number }) {
  const router = useRouter();
  const params = useSearchParams();
  const menu = useMenu();
  const [, start] = useTransition();
  const [funil, otimistaFunil] = useOptimistic(salvo);
  const [otimistas, mudar] = useOptimistic(crus, (xs, m: Mudanca) => (m.tipo === "apagar" ? xs.filter((l) => l.id !== m.id) : xs.map((l) => (l.id !== m.id ? l : m.tipo === "mover" ? { ...l, stage: m.stage } : { ...l, ...m.patch }))));
  const leads = comFunil(otimistas, funil);

  const daMemoria = useSyncExternalStore(semAssinatura, salva, () => null);
  const [escolhida, setEscolhida] = useState<Visao | null>(null);
  const visao = escolhida ?? daMemoria ?? "quadro";
  const verVisao = (v: Visao) => { setEscolhida(v); try { localStorage.setItem(CHAVE, v); } catch { /* navegação privada */ } };

  const [q, setQ] = useState("");
  const [temp, setTemp] = useState("");
  const [origem, setOrigem] = useState("");
  const [painel, setPainel] = useState(false);
  const [novo, setNovo] = useState<string | null>(null);
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [perdendo, setPerdendo] = useState<string | null>(null);
  const [apagando, setApagando] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const aberto = params.get("lead");
  const configurando = params.get("configurar") === "1";
  const ir = (k: "lead" | "configurar", v: string | null) => { const p = new URLSearchParams(params.toString()); if (v) p.set(k, v); else p.delete(k); router.replace(`/dashboard/leads${p.size ? `?${p}` : ""}`, { scroll: false }); };

  const sinais = (l: Lead) => { const t = lastTouchOf(l, atividades); return { temp: leadTemperature(l, t, now, funil.fases.find((f) => f.id === l.stage)?.chance), parado: leadIdleDays(l, t, now) }; };
  const busca = q.trim().toLowerCase();
  const visiveis = leads.filter((l) => (!origem || l.source === origem) && (!temp || sinais(l).temp === temp) && (!busca || [l.name, l.company, l.email, l.service, l.message].some((v) => v?.toLowerCase().includes(busca))));
  const contagem = Object.fromEntries(colunas(funil).map((c) => [c.id, leads.filter((l) => l.stage === c.id).length]));

  /* ── Leads ── */
  const executar = (m: Mudanca, f: () => Promise<{ ok: boolean; error?: string }>, feito?: () => void) => start(async () => { mudar(m); const r = await f().catch(() => ({ ok: false, error: "Sem conexão. Tente de novo." })); if (!r.ok) toast.error(r.error ?? "Não salvou. Tente de novo."); else feito?.(); });
  const moverPara = (id: string, stage: string, motivo?: string) => {
    const l = leads.find((x) => x.id === id);
    if (!l || l.stage === stage) return;
    if (stage === "perdido" && motivo === undefined) return setPerdendo(id);
    const de = l.stage;
    executar({ tipo: "mover", id, stage }, () => moveLead(id, stage, motivo), () => toast.success(`${l.name}: ${nomeDaFase(funil, stage)}`, { action: { label: "Desfazer", onClick: () => executar({ tipo: "mover", id, stage: de }, () => moveLead(id, de)) } }));
  };
  const patch = (id: string, p: Record<string, unknown>) => executar({ tipo: "patch", id, patch: p as Partial<Lead> }, () => editarLead(id, p));
  const excluir = (id: string) => { if (aberto === id) ir("lead", null); executar({ tipo: "apagar", id }, () => deleteLead(id), () => toast.success("Lead excluído")); };
  const acoesLead = (l: Lead): Acoes => {
    const wa = l.whatsapp?.replace(/\D/g, "");
    return [
      { label: "Abrir e editar", icon: Pencil, onSelect: () => ir("lead", l.id) },
      !!l.email && { label: "Copiar e-mail", icon: Mail, onSelect: () => copiar(l.email!, "E-mail copiado.") },
      !!wa && { label: "Abrir WhatsApp", icon: MessageCircle, onSelect: () => void window.open(`https://wa.me/${wa}`, "_blank", "noopener") },
      { label: "Mudar de fase", icon: CircleDot, divide: true, sub: colunas(funil).map((c) => ({ label: c.nome, checked: c.id === l.stage, onSelect: () => moverPara(l.id, c.id) })) },
      acaoExcluir(l.name, () => excluir(l.id), Trash2, `O histórico vai junto. Para só tirar do caminho, mova para "${funil.perdido}".`),
    ];
  };

  /* ── Fases ── */
  const gravarFunil = (f: Funil, destinos?: Record<string, string>) => start(async () => { otimistaFunil(f); const r = await salvarFunil(f, destinos).catch(() => ({ ok: false, error: "Sem conexão. Tente de novo." })); if (!r.ok) toast.error(r.error); });
  const renomear = (id: string, nome: string) => gravarFunil(id === "ganho" || id === "perdido" ? { ...funil, [id]: nome } : { ...funil, fases: funil.fases.map((f) => (f.id === id ? { ...f, nome } : f)) });
  const acoesFase = (id: string): Acoes => {
    const i = funil.fases.findIndex((f) => f.id === id);
    const f = funil.fases[i];
    const config = { label: "Configurar funil", icon: Settings2, divide: true, onSelect: () => ir("configurar", "1") };
    const nome = { label: "Renomear", icon: TextCursorInput, onSelect: () => { verVisao("quadro"); setRenomeando(id); } };
    if (!f) return [nome, config];
    const mover = (para: number) => gravarFunil({ ...funil, fases: reordenar(funil.fases, i, para) });
    return [
      nome,
      { label: "Novo lead aqui", icon: Plus, onSelect: () => setNovo(id) },
      { label: "Cor", icon: Palette, sub: CORES.map((c) => ({ label: c.label, checked: c.key === f.cor, onSelect: () => gravarFunil({ ...funil, fases: funil.fases.map((x) => (x.id === id ? { ...x, cor: c.key } : x)) }) })) },
      { label: "Mover para a esquerda", icon: ArrowLeft, divide: true, disabled: i === 0, onSelect: () => mover(i - 1) },
      { label: "Mover para a direita", icon: ArrowRight, disabled: i === funil.fases.length - 1, onSelect: () => mover(i + 1) },
      { label: "Adicionar fase depois", icon: Plus, disabled: funil.fases.length >= MAX_FASES, onSelect: () => { const n = novaFase("Nova fase", f); verVisao("quadro"); gravarFunil({ ...funil, fases: [...funil.fases.slice(0, i + 1), n, ...funil.fases.slice(i + 1)] }); setRenomeando(n.id); } },
      config,
      { label: "Apagar fase", icon: Trash2, destructive: true, disabled: funil.fases.length === 1, onSelect: () => setApagando(id) },
    ];
  };
  const faseApagada = funil.fases.find((f) => f.id === apagando);

  const resumo = resumoPipeline(visiveis, atividades, now);
  const filtros: Filtro[] = [
    { label: "Temperatura", valor: temp, opcoes: TEMPERATURES.map((t) => ({ value: t.key, label: t.label })), onChange: setTemp },
    { label: "Origem", valor: origem, opcoes: LEAD_SOURCES.map((s) => ({ value: s.key, label: s.label })), onChange: setOrigem },
  ];
  const atual = leads.find((l) => l.id === aberto);
  const pos = visiveis.findIndex((l) => l.id === aberto);
  const vizinho = (d: number) => (visiveis[pos + d] && pos >= 0 ? { onClick: () => ir("lead", visiveis[pos + d].id) } : null);

  return (
    <div className="space-y-4">
      <Cabecalho titulo="Leads" onNovo={() => setNovo(funil.fases[0].id)} rotuloNovo="Novo lead">
        <Segmento label="Visão dos leads" valor={visao} onChange={verVisao} opcoes={[{ value: "quadro", label: "Quadro", icon: Kanban }, { value: "tabela", label: "Tabela", icon: Rows3 }, { value: "previsao", label: "Previsão", icon: CalendarRange }, { value: "funil", label: "Funil", icon: Workflow }]} />
        <Busca valor={q} onChange={setQ} rotulo="Buscar lead" />
        <BotaoVista rotulo="Filtros" aberto={painel} mudou={filtros.some((f) => f.valor)} onClick={() => setPainel(!painel)} />
        <button type="button" onClick={() => ir("configurar", "1")} aria-label="Configurar funil" title="Configurar funil" className={cn(btnIcone, "bg-secondary/60")}><Settings2 className="size-4" aria-hidden /></button>
      </Cabecalho>
      <Numeros itens={[
        { label: "Em aberto", valor: brl.format(resumo.pipelineAberto), hint: `${resumo.abertos} leads em andamento` },
        { label: "Ponderado", valor: brl.format(resumo.ponderado), hint: "Valor vezes a chance de fechar de cada lead" },
        { label: "Ganho em 90 dias", valor: resumo.taxaGanho === null ? "sem dados" : `${resumo.taxaGanho}%`, hint: `${resumo.ganhos} ganhos e ${resumo.perdidos} perdidos` },
        resumo.diasParaFechar !== null && { label: "Dias para fechar", valor: resumo.diasParaFechar },
      ]} />
      <DicaInicial />
      <div data-tour="funil" className="space-y-4">
      <FiltrosLigados filtros={filtros} />
      <ComFiltros aberto={painel} filtros={filtros}>
        {visao === "quadro" && (
          <QuadroSolto>
            {colunas(funil).map((c, i) => {
              const doGrupo = visiveis.filter((l) => l.stage === c.id);
              const total = doGrupo.reduce((s, l) => s + (l.value ?? 0), 0);
              return (
                <ColunaFase key={c.id} titulo={c.nome} ponto={c.ponto} n={doGrupo.length} total={total ? brl.format(total) : undefined} vazio="Arraste um lead para cá" acoes={() => acoesFase(c.id)} aceita={CARTAO}
                  faseId={c.fixa ? undefined : c.id} onSoltarCartao={(id) => moverPara(id, c.id)} onSoltarFase={c.fixa ? undefined : (id) => { const de = funil.fases.findIndex((f) => f.id === id); if (de >= 0 && de !== i) gravarFunil({ ...funil, fases: reordenar(funil.fases, de, i) }); }}
                  renomeando={renomeando === c.id} onRenomear={(v) => renomear(c.id, v)} onFecharNome={() => setRenomeando(null)}>
                  <AnimatePresence initial={false} mode="popLayout">
                    {doGrupo.map((l) => {
                      const s = sinais(l);
                      const passo = proximoPassoDoLead(l, now);
                      return (
                        <motion.div key={l.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
                          <div {...menu(() => acoesLead(l))} draggable onDragStart={(e) => { e.dataTransfer.setData(CARTAO, l.id); e.dataTransfer.effectAllowed = "move"; }} className={cn(CARTAO_SOLTO, "cursor-grab active:cursor-grabbing")}>
                            <div className="flex items-center gap-2">
                              <Tile nome={l.name} size={24} round />
                              <button type="button" onClick={() => ir("lead", l.id)} className="min-w-0 flex-1 truncate text-left text-sm font-medium outline-none after:absolute after:inset-0 after:content-['']">{l.name}</button>
                              <span className="relative z-10 -mr-1 transition-opacity duration-150 md:opacity-0 md:group-focus-within/card:opacity-100 md:group-hover/card:opacity-100"><BotaoMais nome={l.name} acoes={() => acoesLead(l)} /></span>
                            </div>
                            {(l.company || l.service) && <p className="mt-1.5 truncate text-xs text-muted-foreground">{[l.company, l.service].filter(Boolean).join(", ")}</p>}
                            {l.value != null && <p className="mt-1 text-xs tabular-nums" title={`Ponderado ${brl.format(valorPonderado(l))}`}>{brl.format(l.value)} <span className="text-muted-foreground">{probabilidadeDoLead(l)}%</span></p>}
                            {passo && <p className={cn("mt-1 flex items-center gap-1 text-xs", tomPrazo(passo.estado))}><CalendarClock className="size-3 shrink-0" aria-hidden /><span className="truncate">{passo.texto}</span>{passo.dias != null && <span className="shrink-0">{passo.estado === "hoje" ? "hoje" : prazoRelativo(passo.dias)}</span>}</p>}
                            <div className="mt-2 flex flex-wrap gap-1"><span className={cn(SELO, "border-border/60 text-muted-foreground")}>{sourceLabel(l.source)}</span>{s.temp && <span className={cn(SELO, temperatureMeta(s.temp).className)}>{temperatureMeta(s.temp).label}</span>}{s.parado >= STALL_DAYS && <span className={cn(SELO, "border-danger/40 bg-danger/10 text-danger-text")}>Parado há {s.parado} dias</span>}</div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </ColunaFase>
              );
            })}
          </QuadroSolto>
        )}

        {visao === "tabela" && <Tabela linhas={visiveis} nome={(l) => l.name} acoes={acoesLead} onAbrir={(id) => ir("lead", id)} vazio={leads.length ? "Nada com esses filtros." : "Nenhum lead ainda."} colunas={[
          { label: "Lead", valor: (l) => l.name, celula: (l) => <span className="flex items-center gap-2.5"><Tile nome={l.name} size={24} round /><span className="truncate font-medium">{l.name}{l.company && <span className="font-normal text-muted-foreground"> {l.company}</span>}</span></span> },
          { label: "Fase", valor: (l) => colunas(funil).findIndex((c) => c.id === l.stage), celula: (l) => <span className="inline-flex items-center gap-2"><span className={cn("size-1.5 rounded-full", colunas(funil).find((c) => c.id === l.stage)?.ponto)} />{nomeDaFase(funil, l.stage)}</span> },
          { label: "Valor", valor: (l) => l.value, direita: true, celula: (l) => (l.value == null ? <span className="text-muted-foreground">sem valor</span> : brl.format(l.value)) },
          { label: "Próximo passo", valor: (l) => l.proximo_passo_em ?? null, celula: (l) => { const p = proximoPassoDoLead(l, now); return p ? <span className={tomPrazo(p.estado)}>{p.texto}</span> : <span className="text-muted-foreground">sem próximo passo</span>; } },
          { label: "Origem", valor: (l) => sourceLabel(l.source), celula: (l) => sourceLabel(l.source) },
          { label: "Entrou", valor: (l) => l.created_at, celula: (l) => <span className="text-muted-foreground">{daysAgoLabel(l.created_at, now)}</span> },
        ]} />}

        {visao === "previsao" && (() => { const p = previsaoPorMes(visiveis, now); const grupos = [p.atrasados, ...p.meses, p.depois, p.semData].filter((g) => g.leads.length); return grupos.length ? <div className="space-y-3">{grupos.map((g) => <section key={g.chave} className={cn(PAINEL, "p-1")}><header className="flex h-10 items-center justify-between px-3 text-[13px]"><h3 className={cn("font-medium", g.chave === "atrasados" && "text-danger-text")}>{g.rotulo}</h3><span className="tabular-nums text-muted-foreground">{brl.format(g.ponderado)} ponderado de {brl.format(g.total)}</span></header><ul className="space-y-px">{g.leads.map((l) => <li key={l.id} {...menu(() => acoesLead(l))}><button type="button" onClick={() => ir("lead", l.id)} className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-card px-3 text-left text-[13px] transition-colors hover:bg-secondary/70"><Tile nome={l.name} size={24} round /><span className="min-w-0 flex-1 truncate font-medium">{l.name}</span><span className="text-muted-foreground max-sm:hidden">{nomeDaFase(funil, l.stage)}</span><span className="tabular-nums">{l.value == null ? "sem valor" : `${brl.format(l.value)}, ${probabilidadeDoLead(l)}%`}</span></button></li>)}</ul></section>)}</div> : <EstadoVazio>Nenhum lead em andamento.</EstadoVazio>; })()}

        {visao === "funil" && <DesenhoFunil m={modeloDoFunil(funil, visiveis, prospects, atividades)} acoesFase={acoesFase} onAbrirFase={() => verVisao("quadro")} />}
      </ComFiltros>
      </div>

      <Sheet open={Boolean(atual)} onOpenChange={(o) => !o && ir("lead", null)}>
        <SheetContent className="gap-0 overflow-visible p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-5xl">
          {atual && <FichaLead key={atual.id} lead={atual} funil={funil} atividades={atividades.filter((a) => a.lead_id === atual.id)} propostas={propostas.filter((p) => p.lead_id === atual.id)} servicos={servicos} now={now} onMover={(s) => moverPara(atual.id, s)} onPatch={(p) => patch(atual.id, p)} onExcluir={() => setExcluindo(atual.id)} nav={<RegistroNav nome="lead" posicao={pos + 1} total={visiveis.length} anterior={vizinho(-1)} proximo={vizinho(1)} />} />}
        </SheetContent>
      </Sheet>
      <EditorFunil atual={salvo} contagem={contagem} aberto={configurando} onFechar={() => ir("configurar", null)} onSalvo={() => router.refresh()} />
      <NovoLead fase={novo} funil={funil} servicos={servicos} onFechar={() => setNovo(null)} />
      <Pergunta aberto={Boolean(perdendo)} titulo={`Mover para ${funil.perdido}`} texto="O motivo ajuda a entender onde o funil perde gente." campo="Motivo, se souber" botao="Mover" onFechar={() => setPerdendo(null)} onOk={(m) => perdendo && moverPara(perdendo, "perdido", m)} />
      <Pergunta aberto={Boolean(excluindo)} perigo titulo={`Excluir ${leads.find((l) => l.id === excluindo)?.name ?? "lead"}?`} texto="O histórico vai junto e não dá para desfazer." botao="Excluir" onFechar={() => setExcluindo(null)} onOk={() => excluindo && excluir(excluindo)} />
      <Pergunta aberto={Boolean(faseApagada)} perigo titulo={`Apagar a fase "${faseApagada?.nome ?? ""}"?`} texto={contagem[apagando ?? ""] ? `${contagem[apagando!]} ${contagem[apagando!] === 1 ? "lead está" : "leads estão"} nela. Escolha para onde vão.` : "Ninguém está nela."} botao="Apagar fase"
        opcoes={contagem[apagando ?? ""] ? colunas(funil).filter((c) => c.id !== apagando).map((c) => ({ value: c.id, label: c.nome })) : undefined} padrao={(() => { const i = funil.fases.findIndex((f) => f.id === apagando); return (funil.fases[i - 1] ?? funil.fases[i + 1])?.id; })()}
        onFechar={() => setApagando(null)} onOk={(d) => apagando && gravarFunil({ ...funil, fases: funil.fases.filter((f) => f.id !== apagando) }, { [apagando]: d })} />
    </div>
  );
}

/** Pergunta curta antes de agir, com campo de texto ou escolha quando precisa. */
export function Pergunta({ aberto, titulo, texto, campo, opcoes, padrao, botao, perigo, onOk, onFechar }: { aberto: boolean; titulo: string; texto: string; campo?: string; opcoes?: { value: string; label: string }[]; padrao?: string; botao: string; perigo?: boolean; onOk: (v: string) => void; onFechar: () => void }) {
  return (
    <AlertDialog.Root open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-[70] bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-[71] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-popover p-5 text-popover-foreground shadow-lg outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
          <form onSubmit={(e) => { e.preventDefault(); onOk(String(new FormData(e.currentTarget).get("v") ?? "")); onFechar(); }}>
            <AlertDialog.Title className="break-words text-base font-semibold">{titulo}</AlertDialog.Title>
            <AlertDialog.Description className="mt-1.5 text-sm text-muted-foreground">{texto}</AlertDialog.Description>
            {campo && <Input name="v" aria-label={campo} placeholder={campo} maxLength={300} className="mt-4" />}
            {opcoes && <SelectNative name="v" aria-label="Destino" defaultValue={padrao} className="mt-4">{opcoes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectNative>}
            <div className="mt-5 flex justify-end gap-2"><AlertDialog.Close render={<Button type="button" variant="ghost" />}>Cancelar</AlertDialog.Close><Button type="submit" variant={perigo ? "destructive" : "default"}>{botao}</Button></div>
          </form>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

function NovoLead({ fase, funil, servicos, onFechar }: { fase: string | null; funil: Funil; servicos: string[]; onFechar: () => void }) {
  const [ocupado, start] = useTransition();
  return (
    <Sheet open={fase !== null} onOpenChange={(o) => !o && onFechar()}>
      <SheetContent side="center" className="sm:max-w-xl">
        <SheetHeader><SheetTitle>Novo lead</SheetTitle></SheetHeader>
        <form className="grid gap-4 px-4 pb-4 sm:grid-cols-2" action={(d) => start(async () => { const r = await createLead(d); if (!r.ok) return void toast.error(r.error); toast.success("Lead criado"); onFechar(); })}>
          <Field label="Nome" htmlFor="n-nome"><Input id="n-nome" name="name" required maxLength={120} /></Field>
          <Field label="Empresa" htmlFor="n-emp"><Input id="n-emp" name="company" /></Field>
          <Field label="E-mail" htmlFor="n-mail"><Input id="n-mail" name="email" type="email" /></Field>
          <Field label="WhatsApp" htmlFor="n-wa"><Input id="n-wa" name="whatsapp" type="tel" /></Field>
          <Field label="Serviço" htmlFor="n-serv"><EscolherOuEscrever id="n-serv" name="service" opcoes={servicos} rotulo="Qual serviço?" /></Field>
          <Field label="Valor estimado (R$)" htmlFor="n-val"><Input id="n-val" name="value" inputMode="numeric" /></Field>
          <Field label="Fase" htmlFor="n-fase"><SelectNative key={fase} id="n-fase" name="stage" defaultValue={fase ?? undefined}>{funil.fases.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</SelectNative></Field>
          <Field label="Origem" htmlFor="n-ori"><SelectNative id="n-ori" name="source" defaultValue="manual">{LEAD_SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</SelectNative></Field>
          <Field label="Contexto" htmlFor="n-msg" className="sm:col-span-2"><Textarea id="n-msg" name="message" rows={3} /></Field>
          <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="ghost" onClick={onFechar}>Cancelar</Button><Button type="submit" disabled={ocupado}>Criar lead</Button></div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
