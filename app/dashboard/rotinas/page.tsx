import { PageHeader } from "@/components/dashboard/ui";
import { Rotinas } from "@/components/rotinas";
import { isDemo, repo } from "@/lib/data";
import { lerIcps } from "@/lib/icp";
import { lerMeta, progressoDoDia } from "@/lib/meta";
import { ResumoEmail } from "@/components/resumo-email";
import { mailConfigured } from "@/lib/mailer";
import { lerResumo } from "@/lib/resumo";
import { destinoDoResumo } from "@/lib/resumo-enviar";
import { FUSO_PADRAO, lerAlerta, lerRotinas, situacaoDaRotina } from "@/lib/rotinas";
import { siteUrl } from "@/lib/site-url";
import { requestTime } from "@/lib/time";

export const metadata = { title: "Rotinas" };
/** "Rodar agora" pode fazer uma pesquisa inteira. */
export const maxDuration = 300;

export default async function Pagina() {
  const settings = await repo().getSettings();
  const c = settings.prospeccao;
  const tg = c?.canais?.telegram;
  const fuso = c?.fuso || FUSO_PADRAO;
  const rotinas = lerRotinas(c?.rotinas);
  const agora = requestTime();
  const situacoes = Object.fromEntries(rotinas.map((r) => [r.id, situacaoDaRotina(r, c?.rodadas ?? {}, c?.rodou_em ?? {}, agora, fuso)]));
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader title="Rotinas" description="Pesquisas que rodam sozinhas e a fila do dia chegando no seu Discord ou Telegram." />
      <Rotinas
        rotinas={rotinas}
        situacoes={situacoes}
        fuso={fuso}
        alerta={lerAlerta(c?.alerta)}
        icps={lerIcps(c?.icps).map((i) => ({ id: i.id, nome: i.nome }))}
        temApi={Boolean(c?.api)}
        temMcp={Boolean(c?.mcp) || isDemo()}
        discord={c?.canais?.discord ? { final: c.canais.discord.final } : null}
        telegram={tg ? { bot: tg.bot, ligado: Boolean(tg.chat_id), link: `https://t.me/${tg.bot}?start=${tg.vinculo}` } : null}
        agendadorEm={c?.agendador_em ?? null}
        ultimoAlerta={c?.alerta_estado?.ultimo ?? null}
        erroAlerta={c?.alerta_estado?.erro ?? null}
        base={await siteUrl()}
        cronSecret={Boolean(process.env.CRON_SECRET)}
        demo={isDemo()}
        meta={lerMeta(c?.meta)}
        progresso={progressoDoDia(await repo().listProspects(), agora, fuso)}
      />
      <ResumoEmail inicial={lerResumo(c?.resumo)} destino={destinoDoResumo(settings.email)} emailOk={mailConfigured()} demo={isDemo()} />
    </div>
  );
}
