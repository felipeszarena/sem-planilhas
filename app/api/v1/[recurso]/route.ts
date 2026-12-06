import { NextResponse } from "next/server";
import { repo } from "@/lib/data";
import { contratoApi, empresaApi, leadApi, lerIntegracoes, numeros, paginar, propostaApi, recebimentoApi, tokenDaApi } from "@/lib/integracoes";
import { CONFIG_VAZIA } from "@/lib/prospeccao";
import { rateLimited } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const RECURSOS = ["empresas", "leads", "propostas", "contratos", "recebimentos", "numeros"] as const;
type Recurso = (typeof RECURSOS)[number];

const erro = (status: number, mensagem: string) => NextResponse.json({ erro: mensagem }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * API v1 de leitura: GET /api/v1/<recurso> com `Authorization: Bearer <token>`.
 * Tokens criados em Conexões › Integrações. Só leitura; nada de links
 * públicos, CPF/CNPJ ou endereço de quem assinou.
 */
export async function GET(req: Request, { params }: { params: Promise<{ recurso: string }> }) {
  const { recurso } = await params;
  if (!RECURSOS.includes(recurso as Recurso)) return erro(404, `Recurso desconhecido. Use: ${RECURSOS.join(", ")}.`);
  const r = repo();
  const s = await r.getSettings();
  const recebido = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const integ = lerIntegracoes(s.prospeccao?.integracoes);
  const token = tokenDaApi(integ.api, recebido);
  if (!token) return erro(401, "Token ausente ou revogado. Crie um em Conexões › Integrações.");
  if (rateLimited(`api-v1:${token.id}`, 120, 60_000)) return erro(429, "Muitas chamadas. Espere um minuto.");

  // Marca o uso no máximo uma vez por hora (evita gravar a cada chamada).
  const agora = Date.now();
  if (!token.usado_em || agora - Date.parse(token.usado_em) > 36e5) {
    integ.api = integ.api.map((t) => (t.id === token.id ? { ...t, usado_em: new Date(agora).toISOString() } : t));
    await r.updateSettings({ prospeccao: { ...CONFIG_VAZIA, ...s.prospeccao, integracoes: integ } }).catch(() => {});
  }

  const q = new URL(req.url).searchParams;
  const resposta = async () => {
    switch (recurso as Recurso) {
      case "empresas": {
        let xs = await r.listProspects();
        if (q.get("etapa")) xs = xs.filter((p) => p.status === q.get("etapa"));
        if (q.get("icp")) xs = xs.filter((p) => (q.get("icp") === "geral" ? !p.icp : p.icp === q.get("icp")));
        return paginar(xs.map(empresaApi), q, "criada_em");
      }
      case "leads": {
        let xs = await r.listLeads();
        if (q.get("fase")) xs = xs.filter((l) => l.stage === q.get("fase"));
        return paginar(xs.map(leadApi), q, "criado_em");
      }
      case "propostas": return paginar((await r.listProposals()).map(propostaApi), q, "criada_em");
      case "contratos": return paginar((await r.listContracts()).map(contratoApi), q, "criado_em");
      case "recebimentos": {
        let xs = await r.listReceivables();
        if (q.get("status")) xs = xs.filter((x) => x.status === q.get("status"));
        return paginar(xs.map(recebimentoApi), q, "vencimento");
      }
      case "numeros": {
        const [prospects, leads, proposals, contracts, receivables] = await Promise.all([r.listProspects(), r.listLeads(), r.listProposals(), r.listContracts(), r.listReceivables()]);
        return numeros({ prospects, leads, proposals, contracts, receivables }, agora);
      }
    }
  };
  return NextResponse.json(await resposta(), { headers: { "Cache-Control": "no-store" } });
}
