"use server";

import { revalidatePath } from "next/cache";
import { assertSession } from "@/lib/auth";
import { repo } from "@/lib/data";
import { faseValida, lerFunil, nomeDaFase, sanitizarFunil, type Funil } from "@/lib/funil";

/**
 * Grava o funil e leva os leads das fases que saíram para `destinos`
 * (fase antiga → nova). Sem destino para uma fase com leads, não grava nada.
 */
export async function salvarFunil(raw: unknown, destinos: Record<string, string> = {}): Promise<{ ok: boolean; error?: string; funil?: Funil }> {
  await assertSession();
  const novo = sanitizarFunil(raw);
  if (!novo) return { ok: false, error: "O funil precisa de pelo menos uma fase com nome." };
  const r = repo();
  const antigo = lerFunil(await r.getSettings());
  const fora = (await r.listLeads()).filter((l) => !faseValida(novo, l.stage));
  const semDestino = fora.find((l) => faseValida(antigo, l.stage) && !faseValida(novo, destinos[l.stage]));
  if (semDestino) return { ok: false, error: `Escolha para onde vão os leads de "${nomeDaFase(antigo, semDestino.stage)}".` };
  // Primeiro o funil: se algo falhar no meio, quem sobrou aparece na primeira fase e salvar de novo conclui.
  await r.updateSettings({ funil: novo });
  for (const l of fora) {
    const para = faseValida(novo, destinos[l.stage]) ? destinos[l.stage] : novo.fases[0].id;
    await r.updateLead(l.id, { stage: para });
    if (nomeDaFase(antigo, l.stage) !== nomeDaFase(novo, para)) await r.addActivity({ lead_id: l.id, kind: "system", text: `O funil mudou: de ${nomeDaFase(antigo, l.stage)} para ${nomeDaFase(novo, para)}`, author: "Você" });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, funil: novo };
}
