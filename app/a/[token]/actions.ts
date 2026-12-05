"use server";

import { redirect } from "next/navigation";
import { aplicarNoBanco } from "@/lib/acoes";
import { lerAcao } from "@/lib/link-acao";

export async function confirmarAcao(form: FormData) {
  const token = String(form.get("token") ?? "");
  const a = lerAcao(token);
  if (!a) redirect(`/a/${token}`);
  const r = await aplicarNoBanco(a.id, a.acao, { origem: "alerta" });
  redirect(`/a/${token}?${r.ok ? "feito=1" : `erro=${encodeURIComponent(r.error)}`}`);
}
