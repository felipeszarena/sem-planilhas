import type { Metadata } from "next";
import { repo } from "@/lib/data";
import { lerAcao } from "@/lib/link-acao";
import { ROTULO_ACAO } from "@/lib/rotinas";
import { confirmarAcao } from "./actions";

export const metadata: Metadata = { title: "Confirmar ação", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Confirmação de uma ação vinda de um alerta (link assinado). Só age no clique, nunca ao abrir. */
export default async function Pagina({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ feito?: string; erro?: string }> }) {
  const { token } = await params;
  const { feito, erro } = await searchParams;
  const a = lerAcao(token);
  const p = a ? await repo().getProspect(a.id) : null;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
      <p className="label-micro">Sem Planilhas</p>
      {!a || !p ? (
        <><h1 className="text-2xl font-medium">Link vencido</h1><p className="text-muted-foreground">Este link de ação vale por 3 dias. Abra a empresa direto em Prospecção.</p></>
      ) : feito ? (
        <><h1 className="text-2xl font-medium">Feito: {ROTULO_ACAO[a.acao]}</h1><p className="text-muted-foreground">{p.empresa} foi atualizada. Pode fechar esta página.</p></>
      ) : (
        <form action={confirmarAcao} className="flex flex-col gap-5">
          <input type="hidden" name="token" value={token} />
          <h1 className="text-2xl font-medium">{ROTULO_ACAO[a.acao]}: {p.empresa}?</h1>
          <p className="text-muted-foreground">A empresa {p.fato}.</p>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <button type="submit" className="h-11 rounded-lg bg-foreground px-4 text-background">Confirmar</button>
        </form>
      )}
    </main>
  );
}
