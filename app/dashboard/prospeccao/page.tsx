import { Suspense } from "react";
import { Prospeccao } from "@/components/dashboard/fila";
import { isDemo, repo } from "@/lib/data";
import { lerFunil } from "@/lib/funil";
import { lerIcps } from "@/lib/icp";
import { ABERTURA_PADRAO, aguardando, filaDoDia, paraRetomar } from "@/lib/prospeccao";
import { requestTime } from "@/lib/time";
import { ProgressoDoDia } from "@/components/meta-do-dia";
import { lerMeta, progressoDoDia } from "@/lib/meta";
import { FUSO_PADRAO } from "@/lib/rotinas";

export const metadata = { title: "Prospecção" };
/** A pesquisa pela chave de API roda dentro da ação desta página. */
export const maxDuration = 300;

export default async function Pagina() {
  const [settings, todos] = await Promise.all([repo().getSettings(), repo().listProspects()]);
  const now = requestTime();
  const meta = lerMeta(settings.prospeccao?.meta);
  const progresso = progressoDoDia(todos, now, settings.prospeccao?.fuso || FUSO_PADRAO);
  return <><div className="mb-6 rounded-xl border border-border/60 bg-card px-4 py-3"><ProgressoDoDia meta={meta} progresso={progresso} /></div><Suspense><Prospeccao fila={filaDoDia(todos, now)} retomar={paraRetomar(todos, now)} espera={aguardando(todos, now)} todos={todos} abertura={settings.prospeccao?.perfil?.abertura ?? ABERTURA_PADRAO} demo={isDemo()} funil={lerFunil(settings)} icps={lerIcps(settings.prospeccao?.icps)} /></Suspense></>;
}
