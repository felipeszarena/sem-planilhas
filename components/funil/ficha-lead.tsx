"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { Banknote, Briefcase, Building2, CalendarDays, Check, FileSignature, FileText, Gauge, Layers, Mail, MessageCircle, Phone, Repeat, Tag, UserRound } from "lucide-react";
import { toast } from "sonner";
import { addNote, createContract, createProposal } from "@/app/dashboard/actions";
import { SelectNative } from "@/components/dashboard/ui";
import { CampoData, CampoInline, LinhaDetalhe, Tile } from "@/components/os/campos";
import { AcoesRapidas, PerfilSecao } from "@/components/os/registro";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { prazoRelativo } from "@/lib/dias";
import { nomeDaFase, posDoLead, type Funil } from "@/lib/funil";
import { probabilidadeDoLead, proximoPassoDoLead } from "@/lib/pipeline";
import { CONTRACT_TEMPLATES, PROPOSAL_TEMPLATES } from "@/lib/templates";
import { ACTIVITY_KIND_LABELS, brl, daysAgoLabel, formatDate, LEAD_SOURCES, proposalStatusLabel, sourceLabel, type Activity, type Lead, type Proposal } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Moldura das fichas do OS: conteúdo à esquerda, detalhes à direita e as notas num cartão flutuante em telas largas. */
export function FichaLayout({ titulo, nav, identidade, acoes, notas, nNotas, children, detalhes }: { titulo: string; nav: ReactNode; identidade: ReactNode; acoes: ReactNode; notas: ReactNode; nNotas: number; children: ReactNode; detalhes: ReactNode }) {
  const [aba, setAba] = useState<"geral" | "notas">("geral");
  return (
    <>
      <SheetHeader className="sr-only"><SheetTitle>{titulo}</SheetTitle></SheetHeader>
      <aside aria-label="Notas e atividade" className="absolute inset-y-6 right-[calc(100%+1.5rem)] hidden w-[22rem] flex-col overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-2xl min-[1440px]:flex">
        <div className="flex items-baseline justify-between border-b border-border/60 px-5 py-4"><h3 className="text-sm font-medium">Notas e atividade</h3><span className="text-xs tabular-nums text-muted-foreground">{nNotas}</span></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{notas}</div>
      </aside>
      <div className="h-full overflow-y-auto"><div className="grid min-h-full md:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-8 px-6 pb-10 pt-6 md:px-10">
          <div className="flex min-h-8 items-center pr-8 md:pr-0">{nav}</div>
          {identidade}
          {acoes}
          <div role="tablist" aria-label="Seções da ficha" className="flex gap-5 border-b border-border/60 text-sm min-[1440px]:hidden">
            {([["geral", "Visão geral"], ["notas", `Notas e atividade · ${nNotas}`]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={aba === k} onClick={() => setAba(k)} className={cn("-mb-px border-b-2 pb-2 transition-colors max-md:min-h-11", aba === k ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{l}</button>)}
          </div>
          {aba === "notas" && <div className="min-[1440px]:hidden">{notas}</div>}
          <div className={cn("space-y-8", aba === "notas" && "max-[1439px]:hidden")}>{children}</div>
        </div>
        <aside className="space-y-6 border-t border-border/60 px-6 pb-10 pt-8 md:border-l md:border-t-0 md:pt-14">{detalhes}</aside>
      </div></div>
    </>
  );
}

/** As fases em linha: o que já passou, onde está e o que vem. Tocar move. */
export function Trilho({ fases, atual, perdido, onIr }: { fases: { id: string; nome: string }[]; atual: string; perdido?: boolean; onIr: (id: string) => void }) {
  const i = fases.findIndex((f) => f.id === atual);
  return (
    <ol className="flex flex-wrap gap-x-1 gap-y-2">
      {fases.map((f, k) => {
        const feito = !perdido && k < i;
        const aqui = !perdido && k === i;
        return (
          <li key={f.id} className="min-w-24 flex-1">
            <button type="button" aria-current={aqui ? "step" : undefined} onClick={() => onIr(f.id)} className="group w-full rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
              <span className="flex items-center gap-1.5"><span className={cn("grid size-5 shrink-0 place-items-center rounded-full border transition-[background-color,border-color,transform] duration-200 group-active:scale-95", feito ? "border-success bg-success text-white" : aqui ? "border-2 border-[#4679EA]" : "border-border group-hover:border-foreground/40")}>{feito ? <Check className="size-3" aria-hidden /> : aqui && <span className="size-1.5 rounded-full bg-[#4679EA]" />}</span><span aria-hidden className={cn("h-px flex-1", feito ? "bg-success/60" : "bg-border")} /></span>
              <span className={cn("mt-1.5 block pr-2 text-xs", aqui ? "font-medium" : "text-muted-foreground group-hover:text-foreground")}>{f.nome}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function FichaLead({ lead, funil, atividades, propostas, servicos, now, nav, onMover, onPatch, onExcluir }: {
  lead: Lead; funil: Funil; atividades: Activity[]; propostas: Proposal[]; servicos: string[]; now: number; nav: ReactNode;
  onMover: (stage: string) => void; onPatch: (p: Record<string, unknown>) => void; onExcluir: () => void;
}) {
  const [ocupado, start] = useTransition();
  const [nota, setNota] = useState("");
  const wa = lead.whatsapp?.replace(/\D/g, "");
  const passo = proximoPassoDoLead(lead, now);
  const aberto = lead.stage !== "ganho" && lead.stage !== "perdido";

  const notas = (
    <div className="space-y-6">
      <form className="space-y-2 rounded-xl border border-border/60 p-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await addNote(lead.id, nota); if (r.ok) setNota(""); else toast.error(r.error); }); }}>
        <Textarea aria-label="Registrar contato" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="O que foi conversado?" className="min-h-0 resize-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent" />
        <div className="flex justify-end"><Button type="submit" size="sm" disabled={ocupado || !nota.trim()}>Registrar</Button></div>
      </form>
      {atividades.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma nota ainda.</p> : <ol className="space-y-4 border-l border-border/60 pl-4">{atividades.map((a) => <li key={a.id} className="relative"><span className="absolute -left-[19px] top-1.5 size-1.5 rounded-full bg-foreground/40" /><p className="break-words text-sm">{a.text}</p><p className="text-xs text-muted-foreground">{[ACTIVITY_KIND_LABELS[a.kind], a.author, daysAgoLabel(a.created_at, now)].filter(Boolean).join(", ")}</p></li>)}</ol>}
    </div>
  );

  const detalhes = (
    <>
      <PerfilSecao titulo="Detalhes">
        <LinhaDetalhe icone={Layers} label="Fase"><SelectNative aria-label="Fase" value={lead.stage} onChange={(e) => onMover(e.target.value)} className="h-7 text-[13px]">{funil.fases.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}<option value="ganho">{funil.ganho}</option><option value="perdido">{funil.perdido}</option></SelectNative></LinhaDetalhe>
        {lead.stage === "ganho" && funil.posVenda.length > 0 && <LinhaDetalhe icone={Repeat} label="Pós-venda"><SelectNative aria-label="Fase do pós-venda" value={posDoLead(funil, lead) ?? ""} onChange={(e) => onPatch({ pos_venda: e.target.value })} className="h-7 text-[13px]">{funil.posVenda.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</SelectNative></LinhaDetalhe>}
        <CampoInline icone={Banknote} label="Valor" value={lead.value != null ? String(lead.value) : ""} display={lead.value != null ? brl.format(lead.value) : undefined} onSave={(v) => { const n = v ? Number(v.replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) : null; if (n !== null && !Number.isFinite(n)) return void toast.error("Confira o valor"); onPatch({ value: n }); }} />
        {aberto && <CampoInline icone={Gauge} label="Chance" value={String(probabilidadeDoLead(lead))} display={`${probabilidadeDoLead(lead)}%`} onSave={(v) => onPatch({ probabilidade: v === "" ? null : Number(v.replace("%", "")) })} />}
        {aberto && <CampoData icone={CalendarDays} label="Previsão" value={lead.fechamento_previsto} onSave={(v) => onPatch({ fechamento_previsto: v })} />}
        <CampoInline icone={Briefcase} label="Serviço" value={lead.service} placeholder={servicos[0] ?? "Adicionar"} onSave={(v) => onPatch({ service: v })} />
        <LinhaDetalhe icone={Tag} label="Origem"><SelectNative aria-label="Origem" value={lead.source} onChange={(e) => onPatch({ source: e.target.value })} className="h-7 text-[13px]">{LEAD_SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</SelectNative></LinhaDetalhe>
      </PerfilSecao>
      <PerfilSecao titulo="Contato">
        <CampoInline icone={UserRound} label="Nome" value={lead.name} onSave={(v) => v && onPatch({ name: v })} />
        <CampoInline icone={Building2} label="Empresa" value={lead.company} onSave={(v) => onPatch({ company: v })} />
        <CampoInline icone={Mail} label="E-mail" value={lead.email} href={lead.email ? `mailto:${lead.email}` : null} onSave={(v) => onPatch({ email: v })} />
        <CampoInline icone={Phone} label="WhatsApp" value={lead.whatsapp} href={wa ? `https://wa.me/${wa}` : null} onSave={(v) => onPatch({ whatsapp: v })} />
      </PerfilSecao>
      <section><h3 className="mb-2 text-sm font-medium"><label htmlFor="notas-internas">Notas internas</label></h3><Textarea id="notas-internas" key={lead.notes ?? ""} rows={4} defaultValue={lead.notes ?? ""} placeholder="Contexto e combinados" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (lead.notes ?? "")) onPatch({ notes: v }); }} /></section>
      <div className="border-t border-border/60 pt-5"><Button type="button" variant="ghost" size="sm" onClick={onExcluir} className="text-danger-text">Excluir lead</Button></div>
    </>
  );

  return (
    <FichaLayout titulo={lead.name} nav={nav} notas={notas} nNotas={atividades.length} detalhes={detalhes}
      identidade={<div className="flex items-start gap-4"><Tile nome={lead.name} size={56} round /><div className="min-w-0"><h2 className="break-words text-2xl font-semibold leading-tight tracking-tight">{lead.name}</h2><p className="mt-0.5 text-sm text-muted-foreground">{lead.company ?? "Sem empresa informada"}</p><p className="mt-1.5 text-xs text-muted-foreground">{nomeDaFase(funil, lead.stage)}. {sourceLabel(lead.source)}, entrou em {formatDate(lead.created_at)}</p></div></div>}
      acoes={<AcoesRapidas>
        <form action={createProposal} className="flex gap-1.5"><input type="hidden" name="lead_id" value={lead.id} /><SelectNative name="template" aria-label="Modelo de proposta" defaultValue="" className="h-7 w-40 text-xs"><option value="">Proposta em branco</option>{PROPOSAL_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</SelectNative><Button type="submit" size="sm" leadingIcon={FileText}>Criar proposta</Button></form>
        <form action={createContract}><input type="hidden" name="lead_id" value={lead.id} /><input type="hidden" name="template" value={CONTRACT_TEMPLATES[0].key} /><Button type="submit" size="sm" variant="outline" leadingIcon={FileSignature}>Gerar contrato</Button></form>
        {lead.email && <Button size="sm" variant="outline" leadingIcon={Mail} render={<a href={`mailto:${lead.email}`} />}>E-mail</Button>}
        {wa && <Button size="sm" variant="outline" leadingIcon={MessageCircle} render={<a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" />}>WhatsApp</Button>}
      </AcoesRapidas>}>
      {lead.message && <p className="max-w-prose whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{lead.message}</p>}
      <section><h3 className="mb-3 text-sm font-medium">Fases da venda</h3><Trilho fases={[...funil.fases, { id: "ganho", nome: funil.ganho }]} atual={lead.stage} perdido={lead.stage === "perdido"} onIr={onMover} />{lead.stage === "perdido" && <p className="mt-3 text-sm text-danger-text">{funil.perdido}{lead.lost_reason ? `: ${lead.lost_reason}` : ""}</p>}</section>
      {lead.stage === "ganho" && funil.posVenda.length > 0 && <section><h3 className="mb-3 text-sm font-medium">Depois da venda</h3><Trilho fases={funil.posVenda} atual={posDoLead(funil, lead) ?? ""} onIr={(id) => onPatch({ pos_venda: id })} /></section>}
      {aberto && <section><h3 className="text-sm font-medium">Próximo passo</h3>
        <form key={`${lead.proximo_passo}-${lead.proximo_passo_em}`} className="mt-2 grid gap-2 sm:grid-cols-[1fr_10rem_auto]" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); onPatch({ proximo_passo: String(d.get("p") ?? ""), proximo_passo_em: String(d.get("em") ?? "") }); }}><Input name="p" aria-label="Próximo passo" maxLength={500} defaultValue={lead.proximo_passo ?? ""} placeholder="Ex.: ligar para tirar dúvidas" /><Input name="em" type="date" aria-label="Prazo" defaultValue={lead.proximo_passo_em ?? ""} /><Button type="submit" variant="outline">Salvar</Button></form>
        {passo?.dias != null && <p className={cn("mt-1.5 text-xs", passo.estado === "vencido" ? "text-danger-text" : "text-muted-foreground")}>{passo.estado === "hoje" ? "É hoje" : prazoRelativo(passo.dias)}</p>}</section>}
      {propostas.length > 0 && <section><h3 className="mb-2 text-sm font-medium">Propostas</h3><ul className="space-y-px">{propostas.map((p) => <li key={p.id}><Link href={`/dashboard/proposals/${p.id}`} className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-card px-3 text-sm transition-colors hover:bg-secondary/70"><span className="truncate">{p.title}</span><span className="shrink-0 text-xs text-muted-foreground">{proposalStatusLabel(p.status)}</span></Link></li>)}</ul></section>}
    </FichaLayout>
  );
}
