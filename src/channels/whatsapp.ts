import type { Alerta } from "./index.ts";
import { cartao } from "./index.ts";
import { ROTULO } from "../actions.ts";

/**
 * WhatsApp Cloud API (Meta): número de teste grátis no developers.facebook.com.
 * Botões de resposta (até 3) chegam por webhook — exigem URL pública
 * ("sem-planilhas serve --porta 3000" atrás de um túnel). Sem webhook, o
 * WhatsApp só avisa, e as ações saem pelo Telegram ou pela linha de comando.
 */
const TOKEN = () => process.env.WHATSAPP_TOKEN;
const PHONE = () => process.env.WHATSAPP_PHONE_ID;
const PARA = () => process.env.WHATSAPP_TO;
export const configurado = () => Boolean(TOKEN() && PHONE() && PARA());

async function post(body: unknown) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${PHONE()}/messages`, { method: "POST", headers: { Authorization: `Bearer ${TOKEN()}`, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", to: PARA(), ...(body as object) }) });
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${await r.text()}`);
}

export async function enviar(a: Alerta) {
  await post({
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: cartao(a).slice(0, 1024) },
      action: { buttons: a.botoes.slice(0, 3).map((b) => ({ type: "reply", reply: { id: `${b}:${a.p.id}`, title: ROTULO[b].slice(0, 20) } })) },
    },
  });
  if (a.texto) await post({ type: "text", text: { body: a.texto } });
}
export const texto = (t: string) => post({ type: "text", text: { body: t.slice(0, 4000), preview_url: false } });
