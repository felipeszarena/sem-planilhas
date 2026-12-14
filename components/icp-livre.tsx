"use client";
import { useState, useTransition } from "react";
import { ClipboardPaste, Copy, Sparkles, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { organizarIcp } from "@/app/dashboard/prospeccao/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Icp } from "@/lib/icp";
import { lerIcpOrganizado, MAX_TEXTO, MIN_TEXTO, pedidoOrganizarIcp } from "@/lib/icp-ia";
import type { Perfil } from "@/lib/prospeccao";

/**
 * O cliente ideal do jeito da pessoa: texto livre que a IA dela organiza na
 * metodologia (perfil geral + ICPs). O resultado preenche o formulário abaixo
 * para revisão; só vale depois do Salvar.
 */
export function IcpLivre({ temApi, perfil, icps, aplicar }: { temApi: boolean; perfil: Perfil; icps: Icp[]; aplicar: (p: Perfil, i: Icp[]) => void }) {
  const [texto, setTexto] = useState("");
  const [colado, setColado] = useState("");
  const [colar, setColar] = useState(!temApi);
  const [antes, setAntes] = useState<{ perfil: Perfil; icps: Icp[] } | null>(null);
  const [ocupado, start] = useTransition();
  const curto = texto.trim().length < MIN_TEXTO;

  const usar = (r: { perfil: Perfil; icps: Icp[] }) => {
    setAntes({ perfil, icps });
    aplicar(r.perfil, r.icps.length ? r.icps : icps);
    toast.success(`Perfil${r.icps.length ? ` e ${r.icps.length} ICP${r.icps.length > 1 ? "s" : ""}` : ""} organizados. Revise abaixo e clique em Salvar.`);
  };
  const organizar = () => start(async () => {
    const r = await organizarIcp(texto);
    if (r.ok) usar(r); else toast.error(r.error);
  });
  const copiar = async () => {
    try { await navigator.clipboard.writeText(pedidoOrganizarIcp(texto, perfil, icps)); setColar(true); toast.success("Pedido copiado. Cole na sua IA e traga a resposta aqui."); }
    catch { toast.error("Não consegui copiar."); }
  };
  const usarColado = () => {
    const r = lerIcpOrganizado(colado);
    if (!r) return void toast.error("Não reconheci a resposta. Cole o JSON que a IA devolveu.");
    setColado("");
    usar(r);
  };

  return (
    <section className="space-y-4 rounded-xl border border-border/60 bg-card p-6" aria-labelledby="icp-livre">
      <div>
        <h2 id="icp-livre" className="text-base font-medium">Descreva do seu jeito</h2>
        <p className="mt-1 text-sm text-muted-foreground">Conte quem é o seu cliente ideal, sem se preocupar com as perguntas. A sua IA organiza no método do sistema: o que você vende, quem procurar e evitar, o sinal, onde pesquisar, a mensagem e os ICPs. Você revisa antes de salvar.</p>
      </div>
      <Textarea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, MAX_TEXTO))} rows={5} aria-label="Seu cliente ideal, do seu jeito" placeholder="Ex.: Faço identidade visual e posicionamento de marca. Atendo de pequenos negócios a empresas grandes que cresceram e a marca ficou para trás. Os melhores clientes estavam abrindo filial ou mudando de público…" />
      <div className="flex flex-wrap items-center gap-2">
        {temApi && <Button type="button" onClick={organizar} disabled={ocupado || curto} leadingIcon={Sparkles}>{ocupado ? "Organizando…" : "Organizar com IA"}</Button>}
        <Button type="button" variant={temApi ? "secondary" : "default"} onClick={copiar} disabled={curto} leadingIcon={Copy}>Copiar pedido para a sua IA</Button>
        {antes && <Button type="button" variant="ghost" onClick={() => { aplicar(antes.perfil, antes.icps); setAntes(null); toast.success("Voltei como estava."); }} leadingIcon={Undo2}>Desfazer</Button>}
        {curto && texto.trim() && <span className="text-xs text-muted-foreground">Escreva mais um pouco.</span>}
      </div>
      {temApi && <p className="text-xs text-muted-foreground">Usa a chave de API ligada em Conexões; o provedor cobra pelo uso.</p>}
      {colar && (
        <div className="space-y-2 border-t border-border/60 pt-4">
          <p className="text-sm text-muted-foreground">Colou o pedido no Claude, ChatGPT ou outra IA? Cole aqui o que ela respondeu.</p>
          <Textarea value={colado} onChange={(e) => setColado(e.target.value)} rows={4} aria-label="Resposta da sua IA" placeholder='{"perfil": { … }}' className="font-mono text-xs" />
          <Button type="button" variant="secondary" onClick={usarColado} disabled={!colado.trim()} leadingIcon={ClipboardPaste}>Usar a resposta</Button>
        </div>
      )}
    </section>
  );
}
