import { ConexaoIA } from "@/components/conexao-ia";
import { RecomecarDemo } from "./recomecar";
import { Integracoes } from "@/components/integracoes";
import { lerIntegracoes } from "@/lib/integracoes";
import { siteUrl } from "@/lib/site-url";
import { PageHeader } from "@/components/dashboard/ui";
import { isDemo, repo } from "@/lib/data";
export const metadata = { title: "Conexões" };
/** Salvar a chave faz um pedido de teste à IA. */
export const maxDuration = 60;
export default async function Pagina() {
  const { prospeccao } = await repo().getSettings();
  const demo = isDemo();
  // Segredos (hash dos tokens, segredo dos webhooks) ficam no servidor.
  const integ = lerIntegracoes(prospeccao?.integracoes);
  // Só o que a tela precisa: a chave cifrada e o hash do token ficam no servidor.
  const api = prospeccao?.api ? { provedor: prospeccao.api.provedor, modelo: prospeccao.api.modelo, final: prospeccao.api.final } : null;
  const mcp = prospeccao?.mcp ? { criado_em: prospeccao.mcp.criado_em, usado_em: prospeccao.mcp.usado_em ?? null } : null;
  return <div className="mx-auto max-w-3xl space-y-8"><PageHeader title="Conexões" description={demo ? "No demo, nada sai daqui e nenhuma conta é usada. O endereço MCP do demo funciona com dados fictícios." : "A IA que pesquisa por você e onde chegam os alertas."} />
    <section><h3 className="text-base font-medium">Sua IA</h3><p className="mb-4 mt-1 text-sm text-muted-foreground">É ela que pesquisa e traz as empresas com prova.</p><ConexaoIA api={api} automatica={Boolean(prospeccao?.automatica)} mcp={mcp} ultima={prospeccao?.ultima ?? null} demo={demo} /></section>
    <section className="rounded-xl border border-border/60 p-4 text-sm"><h3 className="font-medium">Alertas e pesquisas agendadas</h3><p className="mt-1 text-muted-foreground">Ficam em <a className="underline underline-offset-4" href="/dashboard/rotinas">Rotinas</a>: quando pesquisar, em qual ICP, e a fila do dia chegando no Discord ou no Telegram.</p></section>
    <section><h3 className="text-base font-medium">Integrações</h3><p className="mb-4 mt-1 text-sm text-muted-foreground">Para o seu dashboard, o seu OS ou automações lerem e receberem o que acontece aqui.</p><Integracoes tokens={integ.api.map(({ id, nome, final, criado_em, usado_em }) => ({ id, nome, final, criado_em, usado_em }))} webhooks={integ.webhooks.map(({ id, url, eventos, ativo, ultimo }) => ({ id, url, eventos, ativo, ultimo }))} base={await siteUrl()} /></section>
    {demo && <RecomecarDemo />}</div>;
}
