import type { Prospect } from "../db.ts";
import { type Acao, ROTULO } from "../actions.ts";
import * as discord from "./discord.ts";
import * as telegram from "./telegram.ts";
import * as whatsapp from "./whatsapp.ts";

export type Alerta = { p: Prospect; titulo: string; texto: string; botoes: Acao[] };

/** Cartão em texto simples, igual em todos os canais. */
export function cartao(a: Alerta) {
  const p = a.p;
  return [
    `${a.titulo}: ${p.empresa}${p.faixa ? ` · ${p.faixa}` : ""}${p.fit ? ` · fit ${p.fit}` : ""}`,
    [p.contato, p.cargo].filter(Boolean).join(" · "),
    p.gatilho ? `Gatilho: ${p.gatilho}` : "",
    p.gatilho_url ? `Fonte: ${p.gatilho_url}` : "",
    p.linkedin ? `LinkedIn: ${p.linkedin}` : "LinkedIn: não encontrado (procure antes de enviar)",
    `id ${p.id} · ações: ${a.botoes.map((b) => ROTULO[b]).join(", ")}`,
  ].filter(Boolean).join("\n");
}

export const CANAIS = { discord, telegram, whatsapp };
export type NomeCanal = keyof typeof CANAIS;

export async function enviar(nomes: NomeCanal[], a: Alerta) {
  const usados: string[] = [];
  for (const n of nomes) {
    const c = CANAIS[n];
    if (!c.configurado()) continue;
    await c.enviar(a);
    usados.push(n);
  }
  return usados;
}

export async function enviarTexto(nomes: NomeCanal[], texto: string) {
  for (const n of nomes) if (CANAIS[n].configurado()) await CANAIS[n].texto(texto);
}
