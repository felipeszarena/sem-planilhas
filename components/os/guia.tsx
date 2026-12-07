"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleHelp, Copy, MousePointerClick, Pencil, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { KeyCaps } from "@/components/fluid/key-cap";
import { BotaoMais, CARTAO_SOLTO } from "@/components/os/base";
import { Tile } from "@/components/os/campos";
import { iniciarTour } from "@/components/os/tour";
import { MenuContextoProvider, useMenu, type Acoes } from "@/components/os/menu-contexto";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const ABRIR = "sp:abrir-guia";
export const abrirGuia = () => window.dispatchEvent(new Event(ABRIR));

const IR: Record<string, { href: string; nome: string }> = {
  p: { href: "/dashboard/prospeccao", nome: "Prospecção" },
  i: { href: "/dashboard/inbox", nome: "Inbox" },
  l: { href: "/dashboard/leads", nome: "Leads" },
  c: { href: "/dashboard/clients", nome: "Clientes" },
};
const GERAIS: [string[], string][] = [
  [["N"], "Criar lead, empresa ou cliente"],
  [["/"], "Buscar na tela"],
  [["1"], "Primeira visão da tela. 2, 3 e 4 abrem as outras"],
  [["["], "Ficha anterior"],
  [["]"], "Próxima ficha"],
  [["Shift", "F10"], "Menu do item selecionado"],
  [["Esc"], "Fechar o que está aberto"],
  [["?"], "Abrir este guia"],
];

/** Cartão de mentira para experimentar o botão direito sem mexer em nada. */
function Experimente() {
  const menu = useMenu();
  const [prioridade, setPrioridade] = useState(false);
  const acoes = (): Acoes => [
    { label: "Abrir e editar", icon: Pencil, onSelect: () => toast.message("No quadro, isso abre a ficha.") },
    { label: "Copiar mensagem", icon: Copy, onSelect: () => toast.message("No quadro, isso copia a mensagem.") },
    { label: prioridade ? "Tirar prioridade" : "Dar prioridade", icon: Star, onSelect: () => setPrioridade(!prioridade) },
    { label: "Excluir", icon: Trash2, destructive: true, onSelect: () => toast.message("No quadro, isso pergunta antes de excluir.") },
  ];
  return (
    <div {...menu(acoes)} tabIndex={0} className={cn(CARTAO_SOLTO, "max-w-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50")}>
      <div className="flex items-center gap-2"><Tile nome="Casa Inventada" size={22} /><span className="flex-1 text-sm font-medium">Casa Inventada</span><BotaoMais nome="cartão de teste" acoes={acoes} /></div>
      <p className="mt-1.5 text-xs text-muted-foreground">{prioridade ? "Marcada como prioridade" : "Clique aqui com o botão direito"}</p>
    </div>
  );
}

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section className="space-y-3"><h3 className="text-sm font-medium">{titulo}</h3>{children}</section>;
const Linhas = ({ itens }: { itens: [ReactNode, string][] }) => <dl className="divide-y divide-border/60 rounded-xl border border-border/60">{itens.map(([a, b]) => <div key={b} className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-sm"><dt className="order-2 shrink-0">{a}</dt><dd className="text-muted-foreground">{b}</dd></div>)}</dl>;
const P = ({ children }: { children: ReactNode }) => <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>;

/** Botão "?" do topo, o guia e os atalhos de teclado do painel. */
export function Guia() {
  const [aberto, setAberto] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const abrir = () => setAberto(true);
    let g = 0;
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat || alvo?.closest("input, textarea, select, [contenteditable='true']")) return;
      // Com janela ou menu aberto, as teclas são deles.
      if (document.querySelector("[role=dialog], [role=alertdialog], [role=menu]")) return;
      const k = e.key.toLowerCase();
      const clicar = (s: string) => { const b = document.querySelector<HTMLElement>(s); if (b) { e.preventDefault(); b.click(); } };
      if (Date.now() - g < 1200 && IR[k]) { g = 0; e.preventDefault(); return router.push(IR[k].href); }
      g = k === "g" ? Date.now() : 0;
      if (e.key === "?") { e.preventDefault(); setAberto(true); }
      else if (k === "n") clicar("[data-atalho=novo]");
      else if (k === "/") { const c = document.querySelector<HTMLElement>("[data-atalho=buscar]"); if (c) { e.preventDefault(); c.focus(); } }
      else if (/^[1-9]$/.test(k)) clicar(`[data-atalho=visao] > :nth-child(${k})`);
    };
    window.addEventListener(ABRIR, abrir);
    document.addEventListener("keydown", tecla);
    return () => { window.removeEventListener(ABRIR, abrir); document.removeEventListener("keydown", tecla); };
  }, [router]);

  return (
    <>
      <button type="button" data-tour="guia" onClick={() => setAberto(true)} aria-label="Guia de uso e atalhos" title="Guia de uso e atalhos (?)" className="flex h-9 min-w-9 justify-center sm:h-8 items-center gap-1.5 rounded-lg border border-border/60 px-2.5 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground"><CircleHelp className="size-3.5" aria-hidden /><span className="max-sm:sr-only">Guia</span></button>
      <Sheet open={aberto} onOpenChange={setAberto}>
        <SheetContent className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          <SheetHeader className="border-b border-border/60 px-6 py-5"><SheetTitle className="text-lg">Guia de uso</SheetTitle><SheetDescription>O que não está à vista, e os atalhos.</SheetDescription></SheetHeader>
          <MenuContextoProvider>
            <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-6 py-6">
              <Parte titulo="Tour pela prospecção"><P>Passo a passo, na tela, de onde clicar: do cliente ideal até o lead no funil.</P><Button type="button" variant="secondary" size="sm" onClick={() => { setAberto(false); setTimeout(iniciarTour, 250); }}>Fazer o tour</Button></Parte>
              <Parte titulo="Botão direito faz quase tudo"><P>Clique com o botão direito em um cartão, uma linha da tabela, o título de uma coluna ou uma fase do desenho do funil. No celular, use os três pontos. Experimente neste:</P><Experimente /></Parte>
              <Parte titulo="Arraste para mover"><P>Arraste um cartão para outra coluna e ele muda de fase. Em Leads, arraste o título da coluna para mudar a ordem das fases. No celular, mude a fase pelos três pontos ou pela ficha.</P></Parte>
              <Parte titulo="Clique para editar"><P>Na ficha de um lead ou empresa, clique em qualquer dado à direita para mudar. Enter salva e Esc cancela.</P></Parte>
              <Parte titulo="Ajuste o funil"><P>Em Leads, o botão de ajustes ao lado de “Novo lead” troca o tipo de funil, as fases e o pós-venda.</P></Parte>
              <Parte titulo="Desfazer"><P>Depois de mover um lead ou marcar uma empresa, o aviso no canto da tela mostra “Desfazer” por alguns segundos.</P></Parte>
              <Parte titulo="Atalhos de teclado"><Linhas itens={GERAIS.map(([k, t]) => [<KeyCaps key={t} keys={k} />, t])} /></Parte>
              <Parte titulo="Ir para"><P>Aperte G e, em seguida, a letra.</P><Linhas itens={Object.entries(IR).map(([k, x]) => [<span key={k} className="flex items-center gap-1.5"><KeyCaps keys={["G"]} /><KeyCaps keys={[k.toUpperCase()]} /></span>, x.nome])} /></Parte>
            </div>
          </MenuContextoProvider>
        </SheetContent>
      </Sheet>
    </>
  );
}

const DICA = "sp:dica-botao-direito";
const ouvir = (f: () => void) => { window.addEventListener(DICA, f); return () => window.removeEventListener(DICA, f); };
const vista = () => { try { return localStorage.getItem(DICA) === "1"; } catch { return false; } };
let fechouAgora = false;

/** Aviso da primeira visita. Some para sempre neste navegador quando a pessoa fecha. */
export function DicaInicial() {
  const some = useSyncExternalStore(ouvir, () => fechouAgora || vista(), () => true);
  if (some) return null;
  const fechar = () => { fechouAgora = true; try { localStorage.setItem(DICA, "1"); } catch { /* navegação privada: volta na próxima visita */ } window.dispatchEvent(new Event(DICA)); };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-card px-3.5 py-2.5 text-sm">
      <MousePointerClick className="size-4 shrink-0 text-info-text" aria-hidden />
      <p className="min-w-0 flex-1 basis-60">Clique com o botão direito em qualquer cartão ou coluna para editar, mover ou excluir. No celular, use os três pontos.</p>
      <Button type="button" size="sm" variant="secondary" onClick={() => { fechar(); abrirGuia(); }}>Ver o guia</Button>
      <button type="button" onClick={fechar} aria-label="Fechar dica" className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"><X className="size-4" aria-hidden /></button>
    </div>
  );
}
