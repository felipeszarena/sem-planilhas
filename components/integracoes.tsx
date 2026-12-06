"use client";
import { useState, useTransition } from "react";
import { Copy, KeyRound, Plus, Send, Trash2, Webhook as IconeWebhook } from "lucide-react";
import { toast } from "sonner";
import { atualizarWebhook, criarTokenApi, criarWebhook, removerWebhook, revogarTokenApi, testarWebhook } from "@/app/dashboard/conexoes/integracoes-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EVENTOS, LISTA_EVENTOS, type Evento } from "@/lib/eventos";
import { cn } from "@/lib/utils";

type TokenVisivel = { id: string; nome: string; final: string; criado_em: string; usado_em?: string | null };
type WebhookVisivel = { id: string; url: string; eventos: Evento[]; ativo: boolean; ultimo?: { em: string; evento: string; status: number | null; erro: string | null } | null };

const quando = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : null);
const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); toast.success("Copiado"); } catch { toast.error("Não consegui copiar."); } };

function Segredo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="space-y-1 rounded-lg border border-border/60 p-3">
      <p className="text-sm font-medium">{rotulo}</p>
      <p className="text-xs text-muted-foreground">Guarde agora: ele não aparece de novo.</p>
      <div className="flex items-start gap-2 rounded-lg bg-secondary/60 p-2.5"><code className="min-w-0 flex-1 break-all font-mono text-[12.5px]">{valor}</code><Button type="button" size="icon-compact" variant="ghost" aria-label={`Copiar ${rotulo}`} onClick={() => copiar(valor)}><Copy /></Button></div>
    </div>
  );
}

/** API v1 de leitura e webhooks de saída, em Conexões. */
export function Integracoes({ tokens, webhooks, base }: { tokens: TokenVisivel[]; webhooks: WebhookVisivel[]; base: string }) {
  const [nome, setNome] = useState("");
  const [novoToken, setNovoToken] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [eventos, setEventos] = useState<Evento[]>(["empresa.respondeu", "lead.novo", "proposta.aceita", "contrato.assinado", "parcela.paga"]);
  const [novoSegredo, setNovoSegredo] = useState<string | null>(null);
  const [ocupado, start] = useTransition();
  const fazer = (f: () => Promise<{ ok: boolean; error?: string; info?: string }>, msg = "Salvo") => start(async () => { const r = await f(); if (r.ok) toast.success(r.info ?? msg); else toast.error(r.error); });

  return (
    <div className="space-y-8">
      <div className="space-y-4 rounded-xl border border-border/60 bg-card p-5">
        <div><h4 className="flex items-center gap-2 text-sm font-medium"><KeyRound className="size-4" aria-hidden />API de leitura</h4><p className="mt-1 text-sm text-muted-foreground">Para dashboards e sistemas internos lerem empresas, leads, propostas, contratos, recebimentos e os números do dia. Só leitura.</p></div>
        <code className="block break-all rounded-lg bg-secondary/60 p-2.5 font-mono text-[12.5px]">GET {base}/api/v1/numeros · Authorization: Bearer sp_…</code>
        {novoToken && <Segredo rotulo="Token novo" valor={novoToken} />}
        {tokens.length > 0 && (
          <ul className="divide-y divide-border/60 rounded-lg border border-border/60">
            {tokens.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1"><span className="font-medium">{t.nome}</span> <span className="text-muted-foreground">· …{t.final} · {t.usado_em ? `usado em ${quando(t.usado_em)}` : "ainda sem uso"}</span></span>
                <Button type="button" size="compact" variant="ghost" disabled={ocupado} onClick={() => { setNovoToken(null); fazer(() => revogarTokenApi(t.id), "Token revogado"); }}>Revogar</Button>
              </li>
            ))}
          </ul>
        )}
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await criarTokenApi(nome); if (r.ok) { setNovoToken(r.segredo ?? null); setNome(""); toast.success("Token criado"); } else toast.error(r.error); }); }}>
          <label className="grid gap-1 text-xs text-muted-foreground">Para quê<Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: painel do Metabase" className="h-9 w-64" maxLength={60} /></label>
          <Button type="submit" variant="secondary" disabled={ocupado}><Plus />Criar token</Button>
        </form>
      </div>

      <div className="space-y-4 rounded-xl border border-border/60 bg-card p-5">
        <div><h4 className="flex items-center gap-2 text-sm font-medium"><IconeWebhook className="size-4" aria-hidden />Webhooks</h4><p className="mt-1 text-sm text-muted-foreground">O sistema avisa um endereço seu quando algo acontece: o seu OS, n8n, Zapier ou Make. Cada aviso vai assinado, para você conferir que veio daqui.</p></div>
        {novoSegredo && <Segredo rotulo="Segredo da assinatura" valor={novoSegredo} />}
        {webhooks.length > 0 && (
          <ul className="space-y-2">
            {webhooks.map((w) => (
              <li key={w.id} className="space-y-2 rounded-lg border border-border/60 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 break-all font-mono text-[12.5px]">{w.url}</code>
                  <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={w.ativo} disabled={ocupado} onChange={(e) => fazer(() => atualizarWebhook(w.id, { ativo: e.target.checked }), e.target.checked ? "Webhook ligado" : "Webhook pausado")} />Ligado</label>
                  <Button type="button" size="compact" variant="secondary" disabled={ocupado} onClick={() => fazer(() => testarWebhook(w.id))}><Send />Testar</Button>
                  <Button type="button" size="icon-compact" variant="ghost" aria-label="Remover webhook" disabled={ocupado} onClick={() => fazer(() => removerWebhook(w.id), "Webhook removido")}><Trash2 /></Button>
                </div>
                <p className="text-xs text-muted-foreground">{w.eventos.join(" · ")}</p>
                {w.ultimo && <p className={cn("text-xs", w.ultimo.erro ? "text-destructive" : "text-success-text")}>Último envio ({w.ultimo.evento}) em {quando(w.ultimo.em)}: {w.ultimo.erro ?? `entregue (${w.ultimo.status})`}</p>}
              </li>
            ))}
          </ul>
        )}
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await criarWebhook({ url, eventos }); if (r.ok) { setNovoSegredo(r.segredo ?? null); setUrl(""); toast.success("Webhook criado"); } else toast.error(r.error); }); }}>
          <label className="grid gap-1 text-xs text-muted-foreground">Endereço (https)<Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://seu-sistema.com/webhooks/sem-planilhas" spellCheck={false} /></label>
          <fieldset className="grid gap-1.5 sm:grid-cols-2"><legend className="mb-1 text-xs text-muted-foreground">Avisar quando</legend>
            {LISTA_EVENTOS.map((ev) => (
              <label key={ev} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={eventos.includes(ev)} onChange={(e) => setEventos(e.target.checked ? [...eventos, ev] : eventos.filter((x) => x !== ev))} /><span>{EVENTOS[ev]} <code className="text-[11px] text-muted-foreground">{ev}</code></span></label>
            ))}
          </fieldset>
          <Button type="submit" variant="secondary" disabled={ocupado || !url.trim()}><Plus />Adicionar webhook</Button>
        </form>
      </div>
      <p className="text-xs text-muted-foreground">Formato, eventos e como conferir a assinatura: <a className="underline underline-offset-4" href="https://github.com/felipeszarena/sem-planilhas/blob/main/docs/integracoes.md" target="_blank" rel="noreferrer">documentação de integrações</a>.</p>
    </div>
  );
}
