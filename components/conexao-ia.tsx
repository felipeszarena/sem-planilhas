"use client";
import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, PlugZap } from "lucide-react";
import { toast } from "sonner";
import { definirAutomatica, gerarEnderecoMcp, removerChaveIA, revogarMcp, salvarChaveIA } from "@/app/dashboard/conexoes/actions";
import { Selecionar } from "@/components/os/selecionar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PROVEDORES, type UltimaPesquisa } from "@/lib/prospeccao";
import { cn } from "@/lib/utils";

type Props = {
  api: { provedor: string; modelo: string; final: string } | null;
  automatica: boolean;
  mcp: { criado_em: string; usado_em?: string | null } | null;
  ultima: UltimaPesquisa | null;
  demo: boolean;
};

const quando = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : null);

async function copiar(t: string) {
  try { await navigator.clipboard.writeText(t); toast.success("Copiado"); } catch { toast.error("Não consegui copiar. Selecione e copie."); }
}

function Copiavel({ rotulo, texto }: { rotulo: string; texto: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <div className="flex items-start gap-2 rounded-lg bg-secondary/60 p-2.5"><code className="min-w-0 flex-1 break-all font-mono text-[12.5px]">{texto}</code><Button type="button" size="icon-compact" variant="ghost" aria-label={`Copiar: ${rotulo}`} onClick={() => copiar(texto)}><Copy /></Button></div>
    </div>
  );
}

/** As duas formas de ligar a IA: chave de API (o sistema pesquisa) ou MCP (a sua IA pesquisa e grava). */
export function ConexaoIA({ api, automatica, mcp, ultima, demo }: Props) {
  const [modo, setModo] = useState<"api" | "mcp">(api || !mcp ? "api" : "mcp");
  const [provedor, setProvedor] = useState(api?.provedor ?? "anthropic");
  const [modelo, setModelo] = useState(api?.modelo ?? PROVEDORES[0].modelo);
  const [chave, setChave] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [ocupado, start] = useTransition();
  const p = PROVEDORES.find((x) => x.id === provedor) ?? PROVEDORES[0];

  const fazer = (f: () => Promise<{ ok: boolean; error?: string }>, msg: string) => start(async () => { const r = await f(); if (r.ok) toast.success(msg); else toast.error(r.error); });

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Como ligar a IA" className="inline-flex rounded-lg border border-border/60 p-0.5">
        {([["api", "Chave de API", KeyRound], ["mcp", "Claude, Codex e outras", PlugZap]] as const).map(([id, nome, Icone]) => (
          <button key={id} type="button" role="tab" aria-selected={modo === id} onClick={() => setModo(id)} className={cn("flex h-8 items-center gap-1.5 rounded-md px-3 text-sm transition-colors", modo === id ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}><Icone className="size-3.5" aria-hidden />{nome}</button>
        ))}
      </div>

      {modo === "api" ? (
        <div className="space-y-4 rounded-xl border border-border/60 bg-card p-5">
          <p className="text-sm text-muted-foreground">O próprio sistema pesquisa: lê as notícias recentes e a IA escolhe quem combina com o seu cliente ideal. O provedor cobra por uso, direto na sua conta.</p>
          {api ? (
            <>
              <p className="flex flex-wrap items-center gap-2 text-sm"><Check className="size-4 text-success-text" aria-hidden /><span>{PROVEDORES.find((x) => x.id === api.provedor)?.nome} · <code className="font-mono text-[13px]">{api.modelo}</code> · chave terminada em {api.final}</span></p>
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={automatica} disabled={ocupado} onChange={(e) => fazer(() => definirAutomatica(e.target.checked), e.target.checked ? "Pesquisa diária ligada" : "Pesquisa diária desligada")} /><span><span className="font-medium">Pesquisar sozinho todo dia</span><span className="block text-muted-foreground">Uma pesquisa geral por dia, de manhã. Os ICPs você pesquisa quando quiser, em Prospecção.</span></span></label>
              <Button type="button" variant="ghost" size="compact" disabled={ocupado} onClick={() => fazer(removerChaveIA, "Chave removida")}>Remover a chave</Button>
            </>
          ) : (
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); fazer(() => salvarChaveIA({ provedor, modelo, chave }), "IA ligada e testada"); }}>
              <label className="grid gap-1.5 text-sm">Provedor<Selecionar aria-label="Provedor" value={provedor} onChange={(e) => { setProvedor(e.target.value); setModelo(PROVEDORES.find((x) => x.id === e.target.value)?.modelo ?? ""); }}>{PROVEDORES.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecionar></label>
              <label className="grid gap-1.5 text-sm">Modelo<Input value={modelo} onChange={(e) => setModelo(e.target.value)} spellCheck={false} /></label>
              <label className="grid gap-1.5 text-sm sm:col-span-2">Chave de API<Input type="password" value={chave} onChange={(e) => setChave(e.target.value)} autoComplete="off" spellCheck={false} placeholder="Cole a chave aqui" /><span className="text-xs text-muted-foreground">Crie em <a className="underline underline-offset-4" href={p.chaveEm} target="_blank" rel="noreferrer">{new URL(p.chaveEm).hostname}</a>. Ela fica cifrada no seu banco e nunca aparece de novo.</span></label>
              <div className="sm:col-span-2"><Button type="submit" disabled={ocupado || demo || !chave.trim()}>{ocupado ? "Testando…" : "Salvar e testar"}</Button>{demo && <span className="ml-3 text-xs text-muted-foreground">No demo não guardamos chaves.</span>}</div>
            </form>
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-border/60 bg-card p-5">
          <p className="text-sm text-muted-foreground">A sua IA, com o seu plano, pesquisa na web e grava as empresas aqui. Ela lê o seu cliente ideal e os ICPs, e só consegue gravar empresa com fato e link da fonte.</p>
          {url ? (
            <div className="space-y-3">
              <p className="text-sm font-medium">Guarde este endereço agora: ele não aparece de novo.</p>
              <Copiavel rotulo="Endereço (Claude, Copilot, OpenCode: cole como conector ou servidor MCP remoto)" texto={url} />
              <Copiavel rotulo="Claude Code" texto={`claude mcp add --transport http sem-planilhas ${url}`} />
              <Copiavel rotulo="Codex" texto={`codex mcp add sem-planilhas --url ${url}`} />
              <Copiavel rotulo="Gemini CLI" texto={`gemini mcp add --transport http sem-planilhas ${url}`} />
              <p className="text-xs text-muted-foreground">Depois, peça à sua IA: “use o sem-planilhas: leia o brief da pesquisa e grave 10 empresas novas”. Para a pesquisa diária, crie uma tarefa agendada na sua IA com esse mesmo pedido.</p>
            </div>
          ) : mcp ? (
            <p className="text-sm">Endereço ativo desde {quando(mcp.criado_em)}{mcp.usado_em ? `, usado por último em ${quando(mcp.usado_em)}` : ", ainda sem uso"}.</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={ocupado} onClick={() => start(async () => { const r = await gerarEnderecoMcp(); if (r.ok) setUrl(r.url); else toast.error(r.error); })}>{mcp || url ? "Gerar novo endereço" : "Gerar endereço"}</Button>
            {(mcp || url) && !demo && <Button type="button" variant="ghost" disabled={ocupado} onClick={() => { setUrl(null); fazer(revogarMcp, "Endereço revogado"); }}>Revogar</Button>}
          </div>
          {(mcp || url) && <p className="text-xs text-muted-foreground">Gerar um novo endereço desliga o anterior.</p>}
        </div>
      )}

      {ultima && (
        <p role="status" className={cn("text-sm", ultima.erro ? "text-destructive" : "text-muted-foreground")}>
          Última pesquisa {ultima.origem === "agendada" ? "automática" : ""} em {quando(ultima.em)}: {ultima.erro ? ultima.erro : `${ultima.novas} empresas novas de ${ultima.lidas} notícias lidas.`}
        </p>
      )}
    </div>
  );
}
