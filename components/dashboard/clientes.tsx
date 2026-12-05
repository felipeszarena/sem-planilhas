"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Mail, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { criarCliente, deleteLead } from "@/app/dashboard/actions";
import { Field } from "@/components/dashboard/ui";
import { Tabela } from "@/components/funil/tabela";
import { Busca, Cabecalho, Numeros } from "@/components/os/base";
import { Tile } from "@/components/os/campos";
import { acaoExcluir, copiar, type Acoes } from "@/components/os/menu-contexto";
import { EscolherOuEscrever } from "@/components/os/selecionar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { ClientRow } from "@/lib/clients";
import { brl, daysAgoLabel } from "@/lib/types";

type Linha = ClientRow & { id: string };

export function Clientes({ clientes, servicos, now }: { clientes: ClientRow[]; servicos: string[]; now: number }) {
  const router = useRouter();
  const [novo, setNovo] = useState(false);
  const [q, setQ] = useState("");
  const [ocupado, start] = useTransition();
  const busca = q.trim().toLowerCase();
  const linhas: Linha[] = clientes.map((c) => ({ ...c, id: c.lead.id })).filter((c) => !busca || [c.lead.name, c.lead.company, c.lead.email].some((v) => v?.toLowerCase().includes(busca)));
  const total = clientes.reduce((s, c) => s + c.contracted, 0);
  const abrir = (id: string) => router.push(`/dashboard/clients/${id}`);
  const acoes = ({ lead: l, contracts, received, pending }: Linha): Acoes => {
    const wa = l.whatsapp?.replace(/\D/g, "");
    return [
      { label: "Abrir cliente", icon: ArrowUpRight, onSelect: () => abrir(l.id) },
      { label: "Editar dados", icon: Pencil, onSelect: () => router.push(`/dashboard/leads?lead=${l.id}`) },
      !!l.email && { label: "Copiar e-mail", icon: Mail, onSelect: () => copiar(l.email!, "E-mail copiado.") },
      !!wa && { label: "Abrir WhatsApp", icon: MessageCircle, onSelect: () => void window.open(`https://wa.me/${wa}`, "_blank", "noopener") },
      contracts || received || pending
        ? { label: "Excluir (tem contrato ou parcela)", icon: Trash2, destructive: true, disabled: true }
        : acaoExcluir(l.company ?? l.name, () => start(async () => { const r = await deleteLead(l.id); if (r.ok) toast.success("Cliente excluído"); else toast.error(r.error); }), Trash2, "O histórico vai junto."),
    ];
  };
  return (
    <div className="space-y-4">
      <Cabecalho titulo="Clientes" onNovo={() => setNovo(true)} rotuloNovo="Novo cliente"><Busca valor={q} onChange={setQ} rotulo="Buscar cliente" /></Cabecalho>
      <Numeros itens={[{ label: "Clientes", valor: clientes.length }, { label: "Contratado", valor: brl.format(total) }, clientes.length > 0 && { label: "Média por cliente", valor: brl.format(Math.round(total / clientes.length)) }]} />
      <Tabela linhas={linhas} nome={(c) => c.lead.company ?? c.lead.name} acoes={acoes} onAbrir={abrir} vazio={clientes.length ? "Nada com essa busca." : "Nenhum cliente ainda. Crie um aqui ou feche um lead."} colunas={[
        { label: "Cliente", valor: (c) => c.lead.company ?? c.lead.name, celula: (c) => <span className="flex items-center gap-2.5"><Tile nome={c.lead.company ?? c.lead.name} size={24} /><span className="truncate font-medium">{c.lead.company ?? c.lead.name}{c.lead.company && <span className="font-normal text-muted-foreground"> {c.lead.name}</span>}</span></span> },
        { label: "Contratado", valor: (c) => c.contracted, direita: true, celula: (c) => brl.format(c.contracted) },
        { label: "Recebido", valor: (c) => c.received, direita: true, celula: (c) => <span className="text-success-text">{brl.format(c.received)}</span> },
        { label: "A receber", valor: (c) => c.pending, direita: true, celula: (c) => <>{brl.format(c.pending)}{c.overdue > 0 && <span className="ml-2 text-xs text-danger-text">{c.overdue} {c.overdue === 1 ? "vencida" : "vencidas"}</span>}</> },
        { label: "Último movimento", valor: (c) => c.lastTouch, celula: (c) => <span className="text-muted-foreground">{daysAgoLabel(new Date(c.lastTouch).toISOString(), now)}</span> },
      ]} />
      <Sheet open={novo} onOpenChange={setNovo}>
        <SheetContent side="center" className="sm:max-w-xl">
          <SheetHeader><SheetTitle>Novo cliente</SheetTitle><SheetDescription>Para quem já fechou com você. Quem ainda está em negociação entra em Leads.</SheetDescription></SheetHeader>
          <form className="grid gap-4 px-4 pb-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); start(async () => { const r = await criarCliente(d); if (!r.ok || !r.id) return void toast.error(r.error); toast.success("Cliente criado"); setNovo(false); abrir(r.id); }); }}>
            <Field label="Nome do contato" htmlFor="c-nome"><Input id="c-nome" name="name" required maxLength={120} /></Field>
            <Field label="Empresa" htmlFor="c-emp"><Input id="c-emp" name="company" maxLength={120} /></Field>
            <Field label="E-mail" htmlFor="c-mail"><Input id="c-mail" name="email" type="email" /></Field>
            <Field label="WhatsApp" htmlFor="c-wa"><Input id="c-wa" name="whatsapp" type="tel" /></Field>
            <Field label="Serviço" htmlFor="c-serv"><EscolherOuEscrever id="c-serv" name="service" opcoes={servicos} rotulo="Qual serviço?" /></Field>
            <Field label="Valor (R$)" htmlFor="c-val"><Input id="c-val" name="value" inputMode="numeric" /></Field>
            <Field label="Notas internas" htmlFor="c-nota" className="sm:col-span-2"><Textarea id="c-nota" name="notes" rows={3} /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="ghost" onClick={() => setNovo(false)}>Cancelar</Button><Button type="submit" disabled={ocupado}>{ocupado ? "Criando…" : "Criar cliente"}</Button></div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
