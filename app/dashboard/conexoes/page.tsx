import { Conexao } from "@/components/conexoes";
import { ConexaoIA } from "@/components/conexao-ia";
import { RecomecarDemo } from "./recomecar";
import { PageHeader } from "@/components/dashboard/ui";
import { isDemo, repo } from "@/lib/data";
import { CANAIS } from "@/lib/prospeccao";
export const metadata = { title: "Conexões" };
/** Salvar a chave faz um pedido de teste à IA. */
export const maxDuration = 60;
export default async function Pagina() {
  const { prospeccao } = await repo().getSettings();
  const demo = isDemo();
  // Só o que a tela precisa: a chave cifrada e o hash do token ficam no servidor.
  const api = prospeccao?.api ? { provedor: prospeccao.api.provedor, modelo: prospeccao.api.modelo, final: prospeccao.api.final } : null;
  const mcp = prospeccao?.mcp ? { criado_em: prospeccao.mcp.criado_em, usado_em: prospeccao.mcp.usado_em ?? null } : null;
  return <div className="mx-auto max-w-3xl space-y-8"><PageHeader title="Conexões" description={demo ? "No demo, nada sai daqui e nenhuma conta é usada. O endereço MCP do demo funciona com dados fictícios." : "A IA que pesquisa por você e onde chegam os alertas."} />
    <section><h3 className="text-base font-medium">Sua IA</h3><p className="mb-4 mt-1 text-sm text-muted-foreground">É ela que pesquisa e traz as empresas com prova.</p><ConexaoIA api={api} automatica={Boolean(prospeccao?.automatica)} mcp={mcp} ultima={prospeccao?.ultima ?? null} demo={demo} /></section>
    <section><h3 className="text-base font-medium">Alertas</h3><p className="mb-4 mt-1 text-sm text-muted-foreground">{demo ? "Os mesmos cartões e botões da fila, onde você já conversa." : "Os alertas no Discord e no Telegram chegam numa próxima versão. Por enquanto, a fila fica em Prospecção › Hoje."}</p><Conexao tipo="canal" opcoes={CANAIS} atual={prospeccao?.canal ?? null} demo={demo} /></section>
    {demo && <RecomecarDemo />}</div>;
}
