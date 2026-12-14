import { PageHeader } from "@/components/dashboard/ui";
import { isDemo, repo } from "@/lib/data";
import { lerIcps } from "@/lib/icp";
import { lerPerfil } from "@/lib/prospeccao";
import { NegocioForm } from "./form";
export const metadata = { title: "Meu negócio" };
export default async function Pagina() {
  const { prospeccao } = await repo().getSettings();
  return <div className="mx-auto max-w-3xl"><PageHeader title="Meu negócio" description="É daqui que saem quem procurar, onde pesquisar e como começar a conversa: no geral e em cada ICP." /><NegocioForm inicial={prospeccao?.perfil ?? lerPerfil(null)} icpsIniciais={lerIcps(prospeccao?.icps)} temApi={Boolean(prospeccao?.api) || isDemo()} /></div>;
}
