import "server-only";
import { avisar, enviarAlertas } from "@/lib/canais";
import { repo } from "@/lib/data";
import { GERAL, lerIcps } from "@/lib/icp";
import { rodarPesquisa } from "@/lib/pesquisa-rodar";
import { ABERTURA_PADRAO, CONFIG_VAZIA, type Prospect } from "@/lib/prospeccao";
import { lerResumo, resumoDevido } from "@/lib/resumo";
import { enviarResumo } from "@/lib/resumo-enviar";
import { faltamAbordar, faltamPesquisar, lerMeta, progressoDoDia } from "@/lib/meta";
import { atrasadasParaAvisar, FUSO_PADRAO, lerAlerta, lerRotinas, planoDoAlerta, registrarEnvio, relogio, rotinasDevidas } from "@/lib/rotinas";

export type Tique = { pesquisas: { rotina: string; ok: boolean; novas?: number; erro?: string }[]; alertas: number; retomadas: number; erroAlerta?: string; atrasadas?: string[]; resumo?: string };

const config = async () => {
  const s = await repo().getSettings();
  return { ...CONFIG_VAZIA, ...s.prospeccao };
};
const gravar = async (patch: Record<string, unknown>) => {
  const atual = await config();
  await repo().updateSettings({ prospeccao: { ...atual, ...patch } });
};

/**
 * Um tique do agendador (a cada 10 minutos, ou uma vez por dia na Vercel
 * grátis): roda as pesquisas devidas pela chave de API e manda o alerta de
 * abordagem, se for hora.
 */
export async function tique(base: string, agora = Date.now(), opts: { maxPesquisas?: number } = {}): Promise<Tique> {
  const out: Tique = { pesquisas: [], alertas: 0, retomadas: 0 };
  let cfg = await config();
  const fuso = cfg.fuso || FUSO_PADRAO;
  await gravar({ agendador_em: new Date(agora).toISOString() });

  // 1. Pesquisas agendadas pela chave de API (no máximo uma ou duas por tique, pelo tempo da função).
  if (cfg.api) {
    let rotinas = lerRotinas(cfg.rotinas);
    // Quem ligou a "pesquisa diária" antes das rotinas: vira uma rotina geral às 6h.
    if (!rotinas.length && cfg.automatica) rotinas = lerRotinas([{ id: "diaria", dias: [0, 1, 2, 3, 4, 5, 6], hora: 6 }]);
    const devidas = rotinasDevidas(rotinas, cfg.rodadas ?? {}, agora, fuso).slice(0, opts.maxPesquisas ?? 1);
    const meta = lerMeta(cfg.meta);
    for (const r of devidas) {
      // Marca antes de rodar: se a função cair no meio, não repete em loop.
      await gravar({ rodadas: { ...((await config()).rodadas ?? {}), [r.id]: relogio(agora, fuso).data } });
      // Meta do dia: não pesquisa além do que falta.
      const faltam = faltamPesquisar(meta, progressoDoDia(await repo().listProspects(), agora, fuso));
      if (!faltam) { out.pesquisas.push({ rotina: r.id, ok: true, novas: 0 }); continue; }
      const res = await rodarPesquisa(r.icp, "agendada", Math.min(r.quantas, faltam));
      await gravar({ rodou_em: { ...((await config()).rodou_em ?? {}), [r.id]: new Date().toISOString() } });
      out.pesquisas.push(res.ok ? { rotina: r.id, ok: true, novas: res.novas } : { rotina: r.id, ok: false, erro: res.error });
    }
  }

  // 2. Alerta de abordagem.
  cfg = await config();
  const alerta = lerAlerta(cfg.alerta);
  if (alerta.ativo && alerta.canal && cfg.canais) {
    const prospects = await repo().listProspects();
    const plano = planoDoAlerta(alerta, cfg.alerta_estado ?? {}, prospects, agora, fuso, faltamAbordar(lerMeta(cfg.meta), progressoDoDia(prospects, agora, fuso)));
    const itens = [...plano.abordar.map((p) => ({ p, retomada: false })), ...plano.retomar.map((p) => ({ p, retomada: true }))];
    if (itens.length) {
      const icps = lerIcps(cfg.icps);
      const abertura = (p: Prospect) => icps.find((i) => i.id === p.icp)?.abertura.trim() || cfg.perfil?.abertura || ABERTURA_PADRAO;
      try {
        await enviarAlertas(alerta.canal, cfg.canais, itens, abertura, base);
        out.alertas = plano.abordar.length;
        out.retomadas = plano.retomar.length;
      } catch (e) {
        out.erroAlerta = (e as Error).message.slice(0, 200);
      }
      // Mesmo com erro, registra: não reenviar o mesmo lote a cada tique.
      let estado = cfg.alerta_estado ?? {};
      if (plano.abordar.length) estado = registrarEnvio(estado, plano.abordar.map((p) => p.id), agora, false, fuso);
      if (plano.retomar.length) estado = registrarEnvio(estado, plano.retomar.map((p) => p.id), agora, true, fuso);
      await gravar({ alerta_estado: { ...estado, erro: out.erroAlerta ?? null } });
    }
  }
  // 3. Rotinas da máquina sem sinal até 2 h depois do horário: um aviso por dia no canal.
  cfg = await config();
  const atrasadas = atrasadasParaAvisar(lerRotinas(cfg.rotinas), cfg.rodadas ?? {}, agora, fuso);
  if (atrasadas.length) {
    const canal = lerAlerta(cfg.alerta).canal;
    const icps = lerIcps(cfg.icps);
    const nome = (id: string) => (id === GERAL ? "geral" : icps.find((i) => i.id === id)?.nome ?? id);
    if (canal && cfg.canais) {
      const texto = `Sem Planilhas: a pesquisa ${atrasadas.map((r) => `${nome(r.icp)} das ${r.hora}h`).join(", ")} não deu sinal hoje. Confira se o computador estava ligado e se o Claude Code ou o Codex está logado (npx sem-planilhas rotina rodar <id> testa na hora).`;
      await avisar(canal, cfg.canais, texto).catch(() => {});
    }
    const data = relogio(agora, fuso).data;
    out.atrasadas = atrasadas.map((r) => r.id);
    await gravar({ rodadas: { ...((await config()).rodadas ?? {}), ...Object.fromEntries(atrasadas.map((r) => [`aviso:${r.id}`, data])) } });
  }
  // 4. Resumo de ontem por e-mail, uma vez por dia a partir da hora escolhida.
  cfg = await config();
  if (resumoDevido(lerResumo(cfg.resumo), cfg.resumo_em, agora, fuso)) {
    const r = await enviarResumo(base, agora);
    out.resumo = r.ok ? `enviado para ${r.para}` : r.error;
  }
  return out;
}
