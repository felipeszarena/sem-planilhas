"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { pesquisarExemplo, salvarPerfil } from "@/app/dashboard/prospeccao/actions";
import { Conexao } from "@/components/conexoes";
import { PerfilCampos } from "@/components/perfil-form";
import { Button } from "@/components/ui/button";
import { CANAIS, IAS, lerPerfil, PERGUNTAS, type Perfil } from "@/lib/prospeccao";
import { cn } from "@/lib/utils";

const PASSOS = ["Seu negócio", "Sua IA", "Alertas", "Primeira pesquisa"];
const EASE = [0.16, 1, 0.3, 1] as const;

/** As respostas do site chegam depois do # do endereço, que não é enviado a nenhum servidor. */
function doSite(): Perfil | null {
  const r = new URLSearchParams(location.hash.slice(1)).get("r");
  if (!r) return null;
  try {
    const bytes = Uint8Array.from(atob(r.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    return lerPerfil(JSON.parse(new TextDecoder().decode(bytes)));
  } catch { return null; }
}

export function Comecar({ demo, ia, canal, salvo }: { demo: boolean; ia: string | null; canal: string | null; salvo: Perfil | null }) {
  const [passo, setPasso] = useState(0);
  const [perfil, setPerfil] = useState<Perfil>(salvo ?? lerPerfil(null));
  const [veio, setVeio] = useState(false);
  const [ocupado, start] = useTransition();
  const [feitos, setFeitos] = useState(-1);
  const [novas, setNovas] = useState<number | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const router = useRouter();

  useEffect(() => {
    const p = doSite();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o # só existe no navegador
    if (p) { setPerfil(p); setVeio(true); history.replaceState(null, "", location.pathname); }
  }, []);
  const ir = (n: number) => { setPasso(n); scrollTo({ top: 0 }); setTimeout(() => titulo.current?.focus(), 60); };

  const ETAPAS = ["Lendo o seu cliente ideal", `Procurando: ${perfil.sinal || "o seu sinal"}`, "Conferindo se cada fato tem prova", "Montando as mensagens"];
  async function pesquisar() {
    setFeitos(0);
    for (let i = 1; i <= ETAPAS.length; i++) { await new Promise((r) => setTimeout(r, 850)); setFeitos(i); }
    const r = await pesquisarExemplo();
    if (!r.ok) { setFeitos(-1); toast.error(r.error); return; }
    setNovas(r.novas ?? 0);
  }
  const h = (t: string, s: string) => <><h1 ref={titulo} tabIndex={-1} className="text-3xl tracking-tight outline-none md:text-4xl">{t}</h1><p className="mb-8 mt-3 text-base text-muted-foreground">{s}</p></>;

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG local pequeno */}
        <span className="flex items-center gap-2.5 font-medium"><img src="/simbolo.svg" alt="" className="h-6 w-auto" />Sem Planilhas</span>
        {demo && <span className="text-sm text-muted-foreground">Demo, com dados de exemplo</span>}
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-24">
        <ol className="mb-12 grid grid-cols-4 gap-2" aria-label="Passos">{PASSOS.map((p, i) => <li key={p} aria-current={i === passo ? "step" : undefined} className={cn("text-xs md:text-sm", i <= passo ? "text-foreground" : "text-muted-foreground")}><span className="mb-2 block h-1 overflow-hidden rounded-full bg-secondary"><motion.span className="block h-full rounded-full bg-[#4679EA]" initial={false} animate={{ width: i <= passo ? "100%" : "0%" }} transition={{ duration: 0.6, ease: EASE }} /></span>{p}</li>)}</ol>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={passo} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.4, ease: EASE }}>
            {passo === 0 && <form onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await salvarPerfil(perfil); if (r.ok) ir(1); else toast.error(r.error); }); }}>
              {h(veio ? "Confira o que você contou" : "Conte sobre o seu negócio", veio ? "Trouxemos as suas respostas do site. Ajuste o que quiser." : "Responda como contaria para alguém. Dá para mudar depois.")}
              <PerfilCampos perfil={perfil} mudar={setPerfil} /><div className="mt-8"><Button type="submit" disabled={ocupado}>{ocupado ? "Salvando…" : "Está certo, continuar"}</Button></div></form>}
            {passo === 1 && <div>{h("Qual IA vai pesquisar para você?", demo ? "Aqui é uma simulação: escolha uma e veja como segue. Nenhuma conta é usada." : "A conexão real ainda está em construção.")}<Conexao tipo="ia" opcoes={IAS} atual={ia} demo={demo} /><div className="mt-8 flex gap-2"><Button type="button" onClick={() => ir(2)}>{ia ? "Continuar" : "Pular por enquanto"}</Button><Button type="button" variant="ghost" onClick={() => ir(0)}>Voltar</Button></div></div>}
            {passo === 2 && <div>{h("Onde quer receber os cartões?", "Você também vê tudo no painel. Dá para ligar depois.")}<Conexao tipo="canal" opcoes={CANAIS} atual={canal} demo={demo} /><div className="mt-8 flex gap-2"><Button type="button" onClick={() => ir(3)}>{canal ? "Continuar" : "Usar só o painel"}</Button><Button type="button" variant="ghost" onClick={() => ir(1)}>Voltar</Button></div></div>}
            {passo === 3 && <div>{h(novas === null ? "Pronto para a primeira pesquisa" : novas ? `${novas} empresas na sua fila` : "Sua fila já está pronta", demo ? "No demo, as empresas são fictícias e não dependem das suas respostas. No sistema real, a sua IA pesquisa na internet." : "A pesquisa real ainda está em construção.")}
              {feitos < 0 ? <dl className="rounded-xl border border-border/60 bg-card p-5 text-sm">{PERGUNTAS.filter((q) => perfil[q.id]).map((q) => <div key={q.id} className="grid gap-1 py-2 sm:grid-cols-[170px_1fr]"><dt className="text-muted-foreground">{q.vira}</dt><dd>{perfil[q.id]}</dd></div>)}</dl>
                : <ul className="space-y-3" role="status">{ETAPAS.map((e, i) => <motion.li key={e} animate={{ opacity: i <= feitos ? 1 : 0.35 }} className="flex items-center gap-3 rounded-xl border border-border/60 bg-card px-4 py-3 text-sm"><span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors", i < feitos ? "bg-[#4679EA] text-white" : "bg-secondary")}>{i < feitos && <Check className="h-3 w-3" />}</span>{e}</motion.li>)}</ul>}
              <div className="mt-8 flex gap-2">{novas === null ? <><Button type="button" disabled={!demo || feitos >= 0} onClick={pesquisar}>{feitos >= 0 ? "Pesquisando…" : "Começar a pesquisa"}</Button>{feitos < 0 && <Button type="button" variant="ghost" onClick={() => ir(2)}>Voltar</Button>}</> : <Button type="button" onClick={() => router.push("/dashboard/prospeccao")}>Ver a fila do dia</Button>}</div></div>}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
