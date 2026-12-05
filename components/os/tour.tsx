"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Tour de primeira visita: destaca o elemento real e diz onde clicar,
 * passando pelas telas da prospecção. Reabre pelo Guia. */

type Passo = { alvo?: string; rota?: string; titulo: string; texto: string };

export const PASSOS: Passo[] = [
  { titulo: "Bem-vindo ao Sem Planilhas", texto: "Em um minuto, você vê onde clicar para prospectar: do cliente ideal até o lead no funil. Use as setas do teclado ou os botões abaixo." },
  { alvo: 'a[href="/dashboard/negocio"]', titulo: "1. Comece pelo seu negócio", texto: "Em Meu negócio você responde quem é o seu cliente ideal e que sinal mostra que ele precisa de você agora. A pesquisa usa essas respostas." },
  { alvo: 'a[href="/dashboard/conexoes"]', titulo: "2. Ligue a sua IA e os avisos", texto: "Em Conexões você liga a IA que já usa (Claude, ChatGPT, Gemini…) e onde quer ser avisado: Telegram, Discord ou WhatsApp." },
  { alvo: '[data-tour="pesquisar"]', rota: "/dashboard/prospeccao", titulo: "3. Pesquise empresas", texto: "Pesquisar agora busca empresas com um fato recente que combina com o seu cliente ideal. Depois disso, a pesquisa roda sozinha todo dia." },
  { alvo: '[data-tour="prova"]', rota: "/dashboard/prospeccao", titulo: "4. Por que agora, e a prova", texto: "Cada empresa chega com o fato que motiva a conversa, o link da fonte e por que ela combina com você. Sem prova, ela não entra na fila." },
  { alvo: '[data-tour="mensagem"]', rota: "/dashboard/prospeccao", titulo: "5. A mensagem já vem pronta", texto: "Leia, ajuste se quiser e clique no ícone de copiar. Cole no LinkedIn, e-mail ou WhatsApp e envie você mesmo." },
  { alvo: '[data-tour="acoes"]', rota: "/dashboard/prospeccao", titulo: "6. Conte o que fez", texto: "Abordei tira da fila e começa a contar o prazo. Qualificar dá prioridade, Adiar guarda para depois e Descartar pede o motivo." },
  { alvo: '[data-tour="espera"]', rota: "/dashboard/prospeccao", titulo: "7. Esperando resposta", texto: "Quem você abordou fica aqui. Se não responder em 3 dias, volta para a fila com uma mensagem de retomada. Respondeu? Clique e vira lead." },
  { alvo: '[data-tour="visoes"] > *', rota: "/dashboard/prospeccao", titulo: "8. Hoje, Quadro e Tabela", texto: "Hoje é a fila do dia. Quadro e Tabela mostram todas as empresas por etapa. Clique com o botão direito em qualquer cartão para mais ações." },
  { alvo: '[data-tour="funil"]', rota: "/dashboard/leads", titulo: "9. O funil de leads", texto: "Quem responde entra aqui. Arraste o cartão entre as fases até fechar. O botão de ajustes ao lado de Novo lead muda as fases do funil." },
  { alvo: '[data-tour="guia"]', titulo: "Pronto para começar", texto: "O Guia tem os atalhos e o que não está à vista. Por ele você também refaz este tour quando quiser." },
];

const CHAVE = "sp:tour";
const INICIAR = "sp:iniciar-tour";
export const iniciarTour = () => window.dispatchEvent(new Event(INICIAR));
const visto = () => { try { return localStorage.getItem(CHAVE) === "1"; } catch { return true; } };
const marcar = () => { try { localStorage.setItem(CHAVE, "1"); } catch { /* navegação privada */ } };

/** O primeiro elemento visível que casa com o seletor (a nav existe em versão desktop e celular). */
function achar(sel: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

type Caixa = { top: number; left: number; width: number; height: number };
const FOLGA = 6;

export function Tour() {
  const [i, setI] = useState<number | null>(null);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [cartao, setCartao] = useState({ top: 0, left: 0 });
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const passo = i === null ? null : PASSOS[i];


  const destaque = passo?.alvo ? caixa : null;
  const fechar = useCallback(() => { marcar(); setI(null); setCaixa(null); }, []);
  const ir = useCallback((n: number) => (n < 0 ? null : n >= PASSOS.length ? fechar() : setI(n)), [fechar]);

  // Primeira visita: começa sozinho. Depois, só pelo Guia.
  useEffect(() => {
    const abrir = () => setI(0);
    window.addEventListener(INICIAR, abrir);
    const t = visto() ? undefined : setTimeout(abrir, 700);
    return () => { window.removeEventListener(INICIAR, abrir); clearTimeout(t); };
  }, []);

  const medir = useCallback(() => {
    const el = passo?.alvo ? achar(passo.alvo) : null;
    if (!el) return setCaixa(null);
    const r = el.getBoundingClientRect();
    setCaixa({ top: r.top - FOLGA, left: r.left - FOLGA, width: r.width + FOLGA * 2, height: r.height + FOLGA * 2 });
  }, [passo]);

  // Troca de tela quando o passo pede, e espera o elemento aparecer.
  useEffect(() => {
    if (!passo) return;
    if (passo.rota && pathname !== passo.rota) { router.push(passo.rota); return; }
    if (!passo.alvo) return;
    let vivo = true, tentativas = 0;
    const procurar = () => {
      if (!vivo) return;
      const el = achar(passo.alvo!);
      if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => vivo && medir(), 350); }
      else if (tentativas++ < 25) setTimeout(procurar, 160);
      else setCaixa(null); // não achou (fila vazia, por exemplo): mostra o texto no centro
    };
    procurar();
    return () => { vivo = false; };
  }, [passo, pathname, router, medir]);

  useEffect(() => {
    if (!passo) return;
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => { window.removeEventListener("resize", medir); window.removeEventListener("scroll", medir, true); };
  }, [passo, medir]);

  // Cartão abaixo do destaque; sem espaço, acima. Sempre dentro da tela.
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !passo) return;
    const w = c.offsetWidth, h = c.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, m = 12;
    if (!destaque) return setCartao({ top: (vh - h) / 2, left: (vw - w) / 2 });
    const abaixo = destaque.top + destaque.height + m;
    const top = abaixo + h < vh - m ? abaixo : Math.max(m, destaque.top - h - m);
    const left = Math.min(Math.max(m, destaque.left + destaque.width / 2 - w / 2), vw - w - m);
    setCartao({ top, left });
  }, [destaque, passo]);

  useEffect(() => {
    if (!passo) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); fechar(); }
      else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); ir(i! + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); ir(i! - 1); }
    };
    document.addEventListener("keydown", tecla, true);
    return () => document.removeEventListener("keydown", tecla, true);
  }, [passo, i, ir, fechar]);

  if (typeof document === "undefined") return null;
  // Portal: o cabeçalho tem backdrop-filter, que prenderia o position: fixed dentro dele.
  return createPortal(
    <AnimatePresence>
      {passo && (
        <motion.div key="tour" className="fixed inset-0 z-[100]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {/* Bloqueia cliques na página durante o tour. */}
          <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
          {destaque ? (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute rounded-xl ring-2 ring-primary/80"
              style={{ boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.55)" }}
              initial={false}
              animate={destaque}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
            />
          ) : (
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/55" />
          )}
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-titulo"
            className="absolute w-[min(360px,calc(100vw-24px))] rounded-2xl border border-border/60 bg-popover p-5 text-popover-foreground shadow-2xl"
            initial={false}
            animate={cartao}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
          >
            <div className="flex items-start gap-3">
              <h2 id="tour-titulo" className="flex-1 text-base font-medium">{passo.titulo}</h2>
              <button type="button" onClick={fechar} aria-label="Fechar o tour" className="-mr-1.5 -mt-1 grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"><X className="size-4" aria-hidden /></button>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={i} className="mt-2 text-sm leading-relaxed text-muted-foreground" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>{passo.texto}</motion.p>
            </AnimatePresence>
            <div className="mt-4 flex items-center gap-2">
              <div className="flex flex-1 gap-1" aria-label={`Passo ${i! + 1} de ${PASSOS.length}`}>
                {PASSOS.map((_, n) => <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? "w-4 bg-foreground" : "w-1.5 bg-border"}`} />)}
              </div>
              {i! > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => ir(i! - 1)} aria-label="Passo anterior"><ArrowLeft /></Button>}
              <Button type="button" size="sm" onClick={() => ir(i! + 1)} autoFocus>{i === PASSOS.length - 1 ? "Começar" : i === 0 ? "Mostrar" : "Próximo"}{i! < PASSOS.length - 1 && <ArrowRight />}</Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
