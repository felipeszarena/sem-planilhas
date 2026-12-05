"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { AppWindow, ArrowUpRight, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuContext } from "@/components/fluid/context-menu";
import { DropdownSeparator, DropdownSub, DropdownSubContent, DropdownSubTrigger } from "@/components/fluid/dropdown";
import { MenuItem, type MenuItemProps } from "@/components/fluid/menu-item";
import { toast } from "sonner";

/**
 * Menu do botão direito (ContextMenu do Fluid Functionalism). Há um só
 * na tela: cada item espalha `{...menu(() => [ações])}` no próprio elemento.
 * Shift+F10 ou a tecla Menu abrem pelo teclado. Campo de texto e texto
 * selecionado ficam com o menu do navegador.
 */
export interface Acao {
  label: string;
  icon?: MenuItemProps["icon"];
  onSelect?: () => void;
  /** Submenu (etapa, prioridade, responsável…). */
  sub?: Acao[];
  /** Opção escolhida, dentro de um submenu. */
  checked?: boolean;
  disabled?: boolean;
  /** Apaga ou encerra: vermelho e separado das demais. */
  destructive?: boolean;
  /** Pergunta antes de agir. */
  confirmar?: { titulo: string; texto?: string; botao?: string };
  /** Linha divisória antes deste item. */
  divide?: boolean;
}
export type Acoes = (Acao | false | null | undefined)[];
type Abrir = (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, acoes: () => Acoes) => void;

const Contexto = createContext<Abrir | null>(null);
const EDITAVEL = "input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable]:not([contenteditable=false])";

/** `menu(() => ações)` devolve os handlers para espalhar no item. */
export function useMenu() {
  const abrir = useContext(Contexto);
  return useCallback(
    (acoes: () => Acoes) => ({
      onContextMenu: (e: MouseEvent<HTMLElement>) => abrir?.(e, acoes),
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) abrir?.(e, acoes);
      },
    }),
    [abrir]
  );
}

/** O mesmo menu, aberto por um botão (três pontos). */
export function useAbrirMenu() {
  const abrir = useContext(Contexto);
  return useCallback((e: MouseEvent<HTMLElement>, acoes: () => Acoes) => abrir?.(e, acoes), [abrir]);
}

/** useMenu em forma de componente, para o conteúdo logo abaixo de um provider. */
export function ComMenu({ children }: { children: (menu: ReturnType<typeof useMenu>) => ReactNode }) {
  return children(useMenu());
}

export function copiar(texto: string, aviso = "Link copiado.") {
  navigator.clipboard.writeText(texto).then(
    () => toast.success(aviso),
    () => toast.error("Não foi possível copiar.")
  );
}

/** Abrir, abrir em nova aba e copiar o link de uma página do OS ou de fora. */
export function useAcoesLink() {
  const router = useRouter();
  return useCallback(
    (href: string, rotulo = "Abrir"): Acao[] => {
      const fora = /^https?:/.test(href);
      const url = () => new URL(href, window.location.origin).href;
      return [
        ...(fora ? [] : [{ label: rotulo, icon: ArrowUpRight, onSelect: () => router.push(href) }]),
        { label: "Abrir em nova aba", icon: AppWindow, onSelect: () => void window.open(url(), "_blank", "noopener") },
        { label: "Copiar link", icon: Link2, onSelect: () => copiar(url()) },
      ];
    },
    [router]
  );
}

function Linhas({ acoes, escolher }: { acoes: Acao[]; escolher: (a: Acao) => void }) {
  return acoes.map((a, i) => (
    <Fragment key={`${i}-${a.label}`}>
      {i > 0 && (a.divide || (a.destructive && !acoes[i - 1].destructive)) && <DropdownSeparator />}
      {a.sub ? (
        <DropdownSub>
          <DropdownSubTrigger index={i} icon={a.icon} label={a.label} disabled={a.disabled || !a.sub.length} />
          <DropdownSubContent className="min-w-44" checkedIndex={marcada(a.sub)}>
            <Linhas acoes={a.sub} escolher={escolher} />
          </DropdownSubContent>
        </DropdownSub>
      ) : (
        <MenuItem index={i} icon={a.icon} label={a.label} checked={a.checked} disabled={a.disabled} destructive={a.destructive} onSelect={() => escolher(a)} />
      )}
    </Fragment>
  ));
}
const marcada = (acoes: Acao[]) => {
  const i = acoes.findIndex((a) => a.checked);
  return i < 0 ? undefined : i;
};

/** Link do OS sem menu próprio: abrir, abrir em nova aba e copiar o link. */
function MenuDosLinks() {
  const abrir = useContext(Contexto);
  const link = useAcoesLink();
  const atual = useRef({ abrir, link });
  useEffect(() => {
    atual.current = { abrir, link };
  });
  useEffect(() => {
    const ouvir = (e: globalThis.MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      // Só nas telas do OS: o texto de um documento pode ter link de fora, que fica com o navegador.
      if (!a || e.defaultPrevented || !a.getAttribute("href")!.startsWith("/dashboard")) return;
      atual.current.abrir?.({ type: "contextmenu", target: e.target, currentTarget: a, clientX: e.clientX, clientY: e.clientY, defaultPrevented: false, preventDefault: () => e.preventDefault() } as unknown as MouseEvent<HTMLElement>, () => atual.current.link(a.getAttribute("href")!));
    };
    document.addEventListener("contextmenu", ouvir);
    return () => document.removeEventListener("contextmenu", ouvir);
  }, []);
  return null;
}

/** Também vai dentro de janelas (Sheet): assim um clique no menu não conta como fora da janela. */
export function MenuContextoProvider({ children, links = false }: { children: ReactNode; links?: boolean }) {
  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [pergunta, setPergunta] = useState<Acao | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const aceso = useRef<HTMLElement | null>(null);
  const apagar = () => {
    aceso.current?.removeAttribute("data-menu-aberto");
    aceso.current = null;
  };

  const escolher = (a: Acao) => {
    if (!a.confirmar) return a.onSelect?.();
    setPergunta(a);
    setPerguntando(true);
  };

  return (
    <ContextMenu size="compact" onOpenChange={(aberto) => !aberto && apagar()}>
      <ContextMenuContext.Consumer>
        {(raiz) => (
          <Contexto.Provider
            value={(e, montar) => {
              const alvo = e.target as Element;
              // Um item mais interno já abriu o dele.
              if (e.defaultPrevented || alvo.closest(EDITAVEL)) return;
              const ponto = "clientX" in e && e.type === "contextmenu";
              const selecao = window.getSelection();
              if (ponto && selecao?.toString().trim() && selecao.containsNode(alvo, true)) return;
              const lista = montar().filter((a): a is Acao => !!a);
              if (!lista.length) return;
              e.preventDefault();
              apagar();
              aceso.current = e.currentTarget;
              aceso.current.setAttribute("data-menu-aberto", "");
              setAcoes(lista);
              const r = alvo.getBoundingClientRect();
              raiz!.open(ponto ? { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY } : { x: r.left + 8, y: r.bottom }, e.currentTarget, "os");
            }}
          >
            {children}
            {links && <MenuDosLinks />}
          </Contexto.Provider>
        )}
      </ContextMenuContext.Consumer>
      <ContextMenuContent className="min-w-52 max-w-72" collisionPadding={8}>
        <Linhas acoes={acoes} escolher={escolher} />
      </ContextMenuContent>
      <AlertDialog.Root open={perguntando} onOpenChange={setPerguntando}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-[70] bg-black/30 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-[71] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-popover p-5 text-popover-foreground shadow-lg outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
            <AlertDialog.Title className="break-words text-base font-semibold">{pergunta?.confirmar?.titulo}</AlertDialog.Title>
            <AlertDialog.Description className="mt-1.5 text-sm text-muted-foreground">{pergunta?.confirmar?.texto ?? "Esta ação não pode ser desfeita."}</AlertDialog.Description>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialog.Close render={<Button variant="ghost" size="sm" className="max-md:min-h-11" />}>Cancelar</AlertDialog.Close>
              <Button
                variant={pergunta?.destructive ? "destructive" : "default"}
                size="sm"
                className="max-md:min-h-11"
                onClick={() => {
                  setPerguntando(false);
                  pergunta?.onSelect?.();
                }}
              >
                {pergunta?.confirmar?.botao ?? pergunta?.label}
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ContextMenu>
  );
}

/** Excluir com a pergunta padrão. */
export const acaoExcluir = (nome: string, onSelect: () => void, icon: Acao["icon"], texto?: string): Acao => ({
  label: "Excluir",
  icon,
  destructive: true,
  confirmar: { titulo: `Excluir “${nome}”?`, texto, botao: "Excluir" },
  onSelect,
});
