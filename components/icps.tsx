"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ICP_VAZIO, MAX_ICPS, type Icp } from "@/lib/icp";
import type { Perfil } from "@/lib/prospeccao";
import { cn } from "@/lib/utils";

const resumo = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);

function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: React.ReactNode }) {
  return <label className="block"><span className="text-sm font-medium">{rotulo}</span>{dica && <span className="block text-xs text-muted-foreground">{dica}</span>}<span className="mt-1.5 block">{children}</span></label>;
}

/** Lista de ICPs do formulário Meu negócio. Campo vazio = usa o do perfil geral. */
export function IcpsCampos({ icps, mudar, geral }: { icps: Icp[]; mudar: (x: Icp[]) => void; geral: Perfil }) {
  const [aberto, setAberto] = useState<number | null>(null);
  const trocar = (i: number, patch: Partial<Icp>) => mudar(icps.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const novo = () => { mudar([...icps, { ...ICP_VAZIO }]); setAberto(icps.length); };
  const tirar = (i: number) => { mudar(icps.filter((_, n) => n !== i)); setAberto(null); };

  return (
    <section className="space-y-3" aria-labelledby="icps-titulo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="icps-titulo" className="text-base font-medium">ICPs para pesquisa</h2>
          <p className="text-sm text-muted-foreground">Recortes do seu cliente ideal. Na Prospecção, você escolhe pesquisar no geral ou em um ICP.</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={novo} disabled={icps.length >= MAX_ICPS}><Plus />Novo ICP</Button>
      </div>

      {!icps.length && <p className="rounded-xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">Nenhum ICP ainda. Sem eles, toda pesquisa usa o perfil acima. Exemplos de recorte: “SaaS que acabou de captar”, “estúdio de games com edital”, “clínicas abrindo a segunda unidade”.</p>}

      <ul className="space-y-2">
        {icps.map((icp, i) => {
          const abertoAqui = aberto === i;
          return (
            <li key={i} className="rounded-xl border border-border/60 bg-card">
              <div className="flex items-center gap-2 px-4 py-3">
                <button type="button" onClick={() => setAberto(abertoAqui ? null : i)} aria-expanded={abertoAqui} className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none focus-visible:underline">
                  <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !abertoAqui && "-rotate-90")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{icp.nome || "ICP sem nome"}</span>
                    {!abertoAqui && <span className="block truncate text-xs text-muted-foreground">{icp.quem ? resumo(icp.quem) : "Diga quem procurar"}</span>}
                  </span>
                </button>
                <button type="button" onClick={() => tirar(i)} aria-label={`Excluir ${icp.nome || "ICP"}`} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="size-4" aria-hidden /></button>
              </div>
              <AnimatePresence initial={false}>
                {abertoAqui && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                    <div className="space-y-4 border-t border-border/60 px-4 py-4">
                      <Campo rotulo="Nome"><Input value={icp.nome} maxLength={60} placeholder="Ex.: SaaS pós-seed" onChange={(e) => trocar(i, { nome: e.target.value })} autoFocus={!icp.nome} /></Campo>
                      <Campo rotulo="Quem procurar neste recorte" dica="Setor, porte, momento, região. Fica mais específico que o perfil geral."><Textarea rows={2} maxLength={600} value={icp.quem} onChange={(e) => trocar(i, { quem: e.target.value })} /></Campo>
                      <Campo rotulo="Sinal para ficar de olho" dica="Opcional. Vazio usa o do perfil geral."><Textarea rows={2} maxLength={600} value={icp.sinal} placeholder={resumo(geral.sinal, 140)} onChange={(e) => trocar(i, { sinal: e.target.value })} /></Campo>
                      <Campo rotulo="Onde pesquisar" dica="Opcional. Vazio usa o do perfil geral."><Textarea rows={2} maxLength={600} value={icp.onde} placeholder={resumo(geral.onde, 140)} onChange={(e) => trocar(i, { onde: e.target.value })} /></Campo>
                      <Campo rotulo="Como começar a conversa" dica="Opcional. {nome}, {empresa} e {fato} são trocados em cada mensagem."><Textarea rows={2} maxLength={600} value={icp.abertura} placeholder={resumo(geral.abertura, 140)} onChange={(e) => trocar(i, { abertura: e.target.value })} /></Campo>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
      {icps.length >= MAX_ICPS && <p className="text-xs text-muted-foreground">Até {MAX_ICPS} ICPs.</p>}
    </section>
  );
}
