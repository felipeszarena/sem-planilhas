import { requireSession } from "@/lib/auth";
import { isDemo, repo } from "@/lib/data";
import { Comecar } from "./comecar";
export const metadata = { title: "Começar" };
export default async function Pagina() {
  await requireSession();
  const { prospeccao } = await repo().getSettings();
  return <Comecar demo={isDemo()} ia={prospeccao?.ia ?? null} canal={prospeccao?.canal ?? null} salvo={isDemo() ? null : (prospeccao?.perfil ?? null)} />;
}
