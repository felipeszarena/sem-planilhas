"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Briefcase, Building2, Copy, Gauge, Globe, Layers, Link2, Mail, MessageCircleQuestion, Newspaper, Target, UserRound } from "lucide-react";
import { FichaLayout } from "@/components/funil/ficha-lead";
import { SelectNative } from "@/components/dashboard/ui";
import { CampoInline, LinhaDetalhe, Tile, urlCurta } from "@/components/os/campos";
import { copiar } from "@/components/os/menu-contexto";
import { AcoesRapidas, PerfilSecao } from "@/components/os/registro";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { mensagem, STATUS_PROSPECT, type Prospect, type StatusProspect } from "@/lib/prospeccao";

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export function FichaProspect({ p, nomes, abertura, ocupado, nav, onStatus, onPatch, onNota, onLead, onExcluir }: {
  p: Prospect; nomes: Record<StatusProspect, string>; abertura: string; ocupado: boolean; nav: ReactNode;
  onStatus: (s: StatusProspect) => void; onPatch: (x: Record<string, string>) => void; onNota: (t: string, limpar: () => void) => void; onLead: () => void; onExcluir: () => void;
}) {
  const [nota, setNota] = useState("");
  const texto = mensagem(p, abertura);
  const virou = p.status === "lead";
  const lista = [...(p.notas ?? [])].reverse();
  const campo = (k: string) => (v: string) => onPatch({ [k]: v });
  return (
    <FichaLayout titulo={p.empresa} nav={nav} nNotas={lista.length}
      identidade={<div className="flex items-start gap-4"><Tile nome={p.contato ?? p.empresa} size={56} round={Boolean(p.contato)} /><div className="min-w-0"><h2 className="break-words text-2xl font-semibold leading-tight tracking-tight">{p.contato ?? p.empresa}</h2><p className="mt-0.5 text-sm text-muted-foreground">{p.contato ? `${p.cargo ?? "Cargo não informado"} em ${p.empresa}` : "Sem contato definido"}</p></div></div>}
      acoes={<AcoesRapidas>
        {virou ? p.lead_id && <Button size="sm" render={<Link href={`/dashboard/leads?lead=${p.lead_id}`} />}>Abrir o lead</Button> : <Button type="button" size="sm" disabled={ocupado} onClick={onLead}>Transformar em lead</Button>}
        {p.linkedin && <Button size="sm" variant="outline" leadingIcon={Link2} render={<a href={p.linkedin} target="_blank" rel="noreferrer" />}>LinkedIn</Button>}
        {p.email && <Button size="sm" variant="outline" leadingIcon={Mail} render={<a href={`mailto:${p.email}`} />}>E-mail</Button>}
      </AcoesRapidas>}
      notas={<div className="space-y-6">
        <form className="space-y-2 rounded-xl border border-border/60 p-3" onSubmit={(e) => { e.preventDefault(); onNota(nota, () => setNota("")); }}><Textarea aria-label="Escrever nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="O que foi conversado?" className="min-h-0 resize-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent" /><div className="flex justify-end"><Button type="submit" size="sm" disabled={ocupado || !nota.trim()}>Registrar</Button></div></form>
        {lista.length ? <ol className="space-y-4 border-l border-border/60 pl-4">{lista.map((n, i) => <li key={`${n.em}-${i}`} className="relative"><span className="absolute -left-[19px] top-1.5 size-1.5 rounded-full bg-foreground/40" /><p className="break-words text-sm">{n.texto}</p><p className="text-xs text-muted-foreground">{quando(n.em)}</p></li>)}</ol> : <p className="text-sm text-muted-foreground">Nenhuma nota ainda.</p>}
      </div>}
      detalhes={<>
        <PerfilSecao titulo="Detalhes">
          <LinhaDetalhe icone={Layers} label="Etapa"><SelectNative aria-label="Etapa" value={p.status} disabled={virou || ocupado} onChange={(e) => onStatus(e.target.value as StatusProspect)} className="h-7 text-[13px]">{(Object.keys(STATUS_PROSPECT) as StatusProspect[]).filter((s) => s !== "lead" || virou).map((s) => <option key={s} value={s}>{nomes[s]}</option>)}</SelectNative></LinhaDetalhe>
          <LinhaDetalhe icone={Gauge} label="Nota">{p.nota} de 100</LinhaDetalhe>
          <CampoInline icone={Building2} label="Empresa" value={p.empresa} onSave={(v) => v && onPatch({ empresa: v })} />
          <CampoInline icone={Globe} label="Site" value={p.site} display={urlCurta(p.site)} href={p.site} onSave={campo("site")} />
          <CampoInline icone={Newspaper} label="Fonte" value={p.fonte} onSave={campo("fonte")} />
          <CampoInline icone={Link2} label="Prova" value={p.fonte_url} display={urlCurta(p.fonte_url)} href={p.fonte_url} placeholder="Colar o link" onSave={campo("fonte_url")} />
        </PerfilSecao>
        <PerfilSecao titulo="Contato">
          <CampoInline icone={UserRound} label="Nome" value={p.contato} onSave={campo("contato")} />
          <CampoInline icone={Briefcase} label="Cargo" value={p.cargo} onSave={campo("cargo")} />
          <CampoInline icone={Mail} label="E-mail" value={p.email} href={p.email ? `mailto:${p.email}` : null} onSave={campo("email")} />
          <CampoInline icone={Link2} label="LinkedIn" value={p.linkedin} display={urlCurta(p.linkedin)} href={p.linkedin} placeholder="Colar o link" onSave={campo("linkedin")} />
        </PerfilSecao>
        <div className="border-t border-border/60 pt-5"><Button type="button" variant="ghost" size="sm" onClick={onExcluir} className="text-danger-text">Excluir empresa</Button></div>
      </>}>
      <section><h3 className="mb-2 text-sm font-medium">Por que agora</h3><p className="max-w-prose text-sm leading-relaxed">A empresa {p.fato}.</p><div className="mt-2"><CampoInline icone={Target} label="Motivo" value={p.fato} onSave={(v) => v && onPatch({ fato: v })} /><CampoInline icone={Target} label="Combina" value={p.combina} onSave={campo("combina")} /></div></section>
      <section>
        <h3 className="mb-2 text-sm font-medium">O que a fonte diz</h3>
        {p.resumo ? <p className="max-w-prose text-sm leading-relaxed">{p.resumo}</p> : <p className="text-sm text-muted-foreground">Sem resumo ainda. A pesquisa escreve um, ou peça à sua IA (MCP: completar_conversa).</p>}
        <p className="mt-1 text-xs text-muted-foreground">Leia antes de escrever: não deduza ordem, causa nem mudança que a fonte não diga. O que a pessoa contar vale mais e vai nas notas.</p>
        <div className="mt-2"><CampoInline icone={Newspaper} label="Resumo" value={p.resumo ?? null} onSave={campo("resumo")} /></div>
      </section>
      <section><h3 className="mb-2 text-sm font-medium">Mensagem para começar</h3><div className="rounded-xl bg-secondary/60 p-4 text-sm leading-relaxed"><p className="select-text">{texto}</p><Button type="button" size="sm" variant="secondary" leadingIcon={Copy} className="mt-3" onClick={() => copiar(texto, "Mensagem copiada.")}>Copiar</Button></div><div className="mt-2"><CampoInline icone={MessageCircleQuestion} label="Pergunta" value={p.pergunta ?? null} placeholder="Uma pergunta só, para essa pessoa" onSave={campo("pergunta")} /></div></section>
      <section>
        <h3 className="mb-2 text-sm font-medium">Se a pessoa responder</h3>
        {p.segunda_pergunta ? <div className="rounded-xl bg-secondary/60 p-4 text-sm leading-relaxed"><p className="select-text">{p.segunda_pergunta}</p><Button type="button" size="sm" variant="secondary" leadingIcon={Copy} className="mt-3" onClick={() => copiar(p.segunda_pergunta!, "Pergunta copiada.")}>Copiar</Button></div> : <p className="text-sm text-muted-foreground">Responda ao que ela disse e faça uma segunda pergunta, no mesmo assunto. Escreva aqui para ter pronta.</p>}
        <div className="mt-2"><CampoInline icone={MessageCircleQuestion} label="Segunda pergunta" value={p.segunda_pergunta ?? null} onSave={campo("segunda_pergunta")} /></div>
      </section>
      {p.motivo && <section><h3 className="mb-1 text-sm font-medium">{nomes.encerrada}</h3><p className="text-sm text-muted-foreground">{p.motivo}</p></section>}
    </FichaLayout>
  );
}
