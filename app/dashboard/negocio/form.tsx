"use client";
import { useRef, useState, useTransition } from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import { salvarPerfil } from "@/app/dashboard/prospeccao/actions";
import { IcpsCampos } from "@/components/icps";
import { IcpLivre } from "@/components/icp-livre";
import { PerfilCampos } from "@/components/perfil-form";
import { Button } from "@/components/ui/button";
import type { Icp } from "@/lib/icp";
import { icpsDeArquivo, jsonDoArquivo, perfilDeArquivo, type Perfil } from "@/lib/prospeccao";

export function NegocioForm({ inicial, icpsIniciais, temApi }: { inicial: Perfil; icpsIniciais: Icp[]; temApi: boolean }) {
  const [p, setP] = useState(inicial);
  const [icps, setIcps] = useState(icpsIniciais);
  const [ocupado, start] = useTransition();
  const arquivo = useRef<HTMLInputElement>(null);
  /** Preenche com um perfil.json, sem-planilhas.config.json ou .md que traga um deles (perfil e ICPs). Só salva no "Salvar". */
  const importar = async (f: File | undefined) => {
    if (!f) return;
    const raw = jsonDoArquivo(await f.text());
    if (arquivo.current) arquivo.current.value = "";
    const novo = perfilDeArquivo(raw);
    if (!novo) return void toast.error("Não reconheci o arquivo. Use um perfil.json, um sem-planilhas.config.json ou um .md com esse bloco.");
    const novosIcps = icpsDeArquivo(raw);
    setP(novo);
    if (novosIcps.length) setIcps(novosIcps);
    const extra = novosIcps.length ? ` e ${novosIcps.length} ICP${novosIcps.length > 1 ? "s" : ""}` : "";
    toast.success(novo.sinal ? `Perfil${extra} importado. Revise e clique em Salvar.` : `Perfil${extra} importado. Falta o sinal para ficar de olho: preencha e salve.`);
  };
  const salvar = () => start(async () => {
    const r = await salvarPerfil(p, icps);
    if (r.ok) toast.success("Salvo. Vale a partir da próxima pesquisa."); else toast.error(r.error);
  });
  return (
    <form className="space-y-8" onSubmit={(e) => { e.preventDefault(); salvar(); }}>
      <IcpLivre temApi={temApi} perfil={p} icps={icps} aplicar={(np, ni) => { setP(np); setIcps(ni); }} />
      <section className="rounded-xl border border-border/60 bg-card p-6" aria-label="Perfil geral">
        <h2 className="mb-1 text-base font-medium">Perfil geral</h2>
        <p className="mb-5 text-sm text-muted-foreground">Vale para toda pesquisa. Os ICPs abaixo estreitam este perfil.</p>
        <PerfilCampos perfil={p} mudar={setP} />
      </section>
      <IcpsCampos icps={icps} mudar={setIcps} geral={p} />
      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-2 border-t border-border/60 bg-background/90 px-1 py-3 backdrop-blur">
        <Button type="submit" disabled={ocupado}>{ocupado ? "Salvando…" : "Salvar"}</Button>
        <Button type="button" variant="secondary" onClick={() => arquivo.current?.click()}><FileUp />Importar arquivo</Button>
        <input ref={arquivo} type="file" accept="application/json,.json,text/markdown,.md" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => importar(e.target.files?.[0])} />
      </div>
    </form>
  );
}
