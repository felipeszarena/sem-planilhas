"use client";

import { useState, useTransition } from "react";
import { Reorder, useDragControls } from "motion/react";
import { Check, GripVertical, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { salvarFunil } from "@/app/dashboard/funil/actions";
import { SelectNative } from "@/components/dashboard/ui";
import { DropdownContent, DropdownMenu, DropdownTrigger } from "@/components/fluid/dropdown";
import { MenuItem } from "@/components/fluid/menu-item";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CORES, funilDoTipo, GATILHOS, MAX_FASES, novaFase, novoId, pontoDe, reordenar, sugerirDestinos, TIPOS, type Fase, type FasePos, type Funil } from "@/lib/funil";
import { cn } from "@/lib/utils";

const bola = (cor: Fase["cor"]) => function Bola() { return <span aria-hidden className={cn("size-2.5 rounded-full", pontoDe(cor))} />; };
const ICONES_COR = CORES.map((c) => bola(c.key));

function Alca({ rotulo, controle, onSeta }: { rotulo: string; controle: ReturnType<typeof useDragControls>; onSeta: (d: -1 | 1) => void }) {
  return (
    <button type="button" aria-label={`Mover ${rotulo}. Use as setas para cima e para baixo`} title="Arraste para reordenar" onPointerDown={(e) => controle.start(e)}
      onKeyDown={(e) => { const d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0; if (d) { e.preventDefault(); onSeta(d); } }}
      className="grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing"><GripVertical className="size-4" aria-hidden /></button>
  );
}

function LinhaFase({ f, primeira, unica, n, gatilhosUsados, onMudar, onApagar, onSeta }: { f: Fase; primeira: boolean; unica: boolean; n: number; gatilhosUsados: Fase["gatilho"][]; onMudar: (f: Fase) => void; onApagar: () => void; onSeta: (d: -1 | 1) => void }) {
  const controle = useDragControls();
  return (
    <Reorder.Item value={f.id} dragListener={false} dragControls={controle} className="rounded-xl border border-border/60 bg-card p-2">
      <div className="flex items-center gap-1.5">
        <Alca rotulo={f.nome} controle={controle} onSeta={onSeta} />
        <DropdownMenu>
          <DropdownTrigger render={<button type="button" aria-label={`Cor de ${f.nome}`} className="grid size-8 shrink-0 place-items-center rounded-md outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50"><span className={cn("size-2.5 rounded-full", pontoDe(f.cor))} /></button>} />
          <DropdownContent className="min-w-40" checkedIndex={CORES.findIndex((c) => c.key === f.cor)}>{CORES.map((c, i) => <MenuItem key={c.key} index={i} icon={ICONES_COR[i]} label={c.label} checked={c.key === f.cor} onSelect={() => onMudar({ ...f, cor: c.key })} />)}</DropdownContent>
        </DropdownMenu>
        <Input value={f.nome} maxLength={40} aria-label="Nome da fase" onChange={(e) => onMudar({ ...f, nome: e.target.value })} className="h-8 min-w-0 flex-1" />
        <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground" title="Chance de fechar de quem está nesta fase"><Input type="number" min={0} max={100} value={f.chance} aria-label={`Chance de fechar em ${f.nome}`} onChange={(e) => onMudar({ ...f, chance: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))) })} className="h-8 w-16 text-right tabular-nums" />%</label>
        <button type="button" disabled={unica} aria-label={`Apagar ${f.nome}`} title={unica ? "O funil precisa de uma fase" : "Apagar fase"} onClick={onApagar} className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-danger/10 hover:text-danger-text focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-30"><Trash2 className="size-4" aria-hidden /></button>
      </div>
      <div className="flex items-center gap-2 pl-[4.4rem] pt-1.5 text-xs text-muted-foreground">
        <SelectNative aria-label={`O que traz o lead para ${f.nome}`} value={f.gatilho ?? ""} onChange={(e) => onMudar({ ...f, gatilho: (e.target.value || null) as Fase["gatilho"] })} className="h-7 w-auto max-w-full text-xs">
          <option value="">{primeira ? "Leads novos entram aqui" : "Você move o lead para cá"}</option>
          {GATILHOS.map((g) => <option key={g.key} value={g.key} disabled={g.key !== f.gatilho && gatilhosUsados.includes(g.key)}>{g.label}</option>)}
        </SelectNative>
        {n > 0 && <span className="ml-auto shrink-0">{n} {n === 1 ? "lead" : "leads"}</span>}
      </div>
    </Reorder.Item>
  );
}

function LinhaPos({ f, onMudar, onApagar, onSeta }: { f: FasePos; onMudar: (nome: string) => void; onApagar: () => void; onSeta: (d: -1 | 1) => void }) {
  const controle = useDragControls();
  return (
    <Reorder.Item value={f.id} dragListener={false} dragControls={controle} className="flex items-center gap-1.5 rounded-xl border border-border/60 bg-card p-1.5">
      <Alca rotulo={f.nome} controle={controle} onSeta={onSeta} />
      <Input value={f.nome} maxLength={40} aria-label="Nome da fase de pós-venda" onChange={(e) => onMudar(e.target.value)} className="h-8 min-w-0 flex-1" />
      <button type="button" aria-label={`Apagar ${f.nome}`} onClick={onApagar} className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-danger/10 hover:text-danger-text focus-visible:ring-2 focus-visible:ring-ring/50"><Trash2 className="size-4" aria-hidden /></button>
    </Reorder.Item>
  );
}

const porIds = <T extends { id: string }>(xs: T[], ids: string[]) => ids.map((id) => xs.find((x) => x.id === id)!);

/** Tipo do funil, fases e pós-venda. Nada muda no quadro até salvar. */
export function EditorFunil({ atual, contagem, aberto, onFechar, onSalvo }: { atual: Funil; /** Leads por fase. */ contagem: Record<string, number>; aberto: boolean; onFechar: () => void; onSalvo: (f: Funil) => void }) {
  return (
    <Sheet open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <SheetContent className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">{aberto && <Corpo atual={atual} contagem={contagem} onFechar={onFechar} onSalvo={onSalvo} />}</SheetContent>
    </Sheet>
  );
}

function Corpo({ atual, contagem, onFechar, onSalvo }: { atual: Funil; contagem: Record<string, number>; onFechar: () => void; onSalvo: (f: Funil) => void }) {
  const [f, setF] = useState(atual);
  const [destinos, setDestinos] = useState<Record<string, string>>({});
  const [verTipos, setVerTipos] = useState(false);
  const [ocupado, start] = useTransition();
  const saem = atual.fases.filter((x) => contagem[x.id] && !f.fases.some((y) => y.id === x.id));
  const sugestao = sugerirDestinos(atual, f);
  const destino = (id: string) => (f.fases.some((x) => x.id === destinos[id]) || ["ganho", "perdido"].includes(destinos[id]) ? destinos[id] : sugestao[id]);
  const tipo = TIPOS.find((t) => t.key === f.tipo) ?? TIPOS[0];
  const fases = (fs: Fase[]) => setF({ ...f, fases: fs });
  const pos = (posVenda: FasePos[]) => setF({ ...f, posVenda });
  const semNome = [...f.fases, ...f.posVenda].some((x) => !x.nome.trim()) || !f.ganho.trim() || !f.perdido.trim();

  const salvar = () =>
    start(async () => {
      const r = await salvarFunil(f, Object.fromEntries(saem.map((x) => [x.id, destino(x.id)])));
      if (!r.ok || !r.funil) return void toast.error(r.error);
      onSalvo(r.funil);
      toast.success("Funil salvo");
      onFechar();
    });

  return (
    <>
      <SheetHeader className="border-b border-border/60 px-6 py-5"><SheetTitle className="text-lg">Configurar funil</SheetTitle><SheetDescription>Escolha o tipo que mais parece com a sua venda e ajuste as fases.</SheetDescription></SheetHeader>
      <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-6 py-6">
        <section>
          <h3 className="mb-3 text-sm font-medium">Tipo de funil</h3>
          <button type="button" aria-expanded={verTipos} onClick={() => setVerTipos(!verTipos)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-card p-3.5 text-left outline-none transition-colors hover:border-border focus-visible:ring-2 focus-visible:ring-ring/50">
            <span><span className="block text-sm font-medium">{tipo.nome}</span><span className="text-xs text-muted-foreground">{tipo.paraQuem}</span></span><span className="shrink-0 text-xs text-muted-foreground">{verTipos ? "Fechar" : "Trocar"}</span>
          </button>
          {verTipos && (
            <ul className="mt-2 space-y-1.5">
              {TIPOS.map((t) => (
                <li key={t.key}>
                  <button type="button" aria-pressed={t.key === f.tipo} onClick={() => { setF(t.key === atual.tipo ? { ...f, tipo: atual.tipo, fases: atual.fases } : funilDoTipo(t.key, f)); setVerTipos(false); }} className={cn("w-full rounded-xl border p-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", t.key === f.tipo ? "border-info bg-info/10" : "border-border/60 hover:bg-secondary/40")}>
                    <span className="flex items-center justify-between text-sm font-medium">{t.nome}{t.key === f.tipo && <Check className="size-4" aria-hidden />}</span>
                    <span className="block text-xs text-muted-foreground">{t.paraQuem}</span>
                    <span className="mt-1.5 block text-xs">{t.fases.map((x) => x[0]).join(" → ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="mb-3 flex items-baseline justify-between"><h3 className="text-sm font-medium">Fases da venda</h3><span className="text-xs text-muted-foreground">Chance de fechar</span></div>
          <Reorder.Group axis="y" values={f.fases.map((x) => x.id)} onReorder={(ids) => fases(porIds(f.fases, ids))} className="space-y-1.5">
            {f.fases.map((x, i) => (
              <LinhaFase key={x.id} f={x} primeira={i === 0} unica={f.fases.length === 1} n={contagem[x.id] ?? 0} gatilhosUsados={f.fases.map((y) => y.gatilho)}
                onMudar={(y) => fases(f.fases.map((z) => (z.id === x.id ? y : z)))} onApagar={() => fases(f.fases.filter((z) => z.id !== x.id))} onSeta={(d) => fases(reordenar(f.fases, i, i + d))} />
            ))}
          </Reorder.Group>
          <Button type="button" variant="ghost" size="sm" leadingIcon={Plus} className="mt-2" disabled={f.fases.length >= MAX_FASES} onClick={() => fases([...f.fases, novaFase("Nova fase", f.fases.at(-1))])}>Adicionar fase</Button>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs text-muted-foreground">Negócio fechado<Input value={f.ganho} maxLength={40} onChange={(e) => setF({ ...f, ganho: e.target.value })} className="text-foreground" /></label>
            <label className="space-y-1.5 text-xs text-muted-foreground">Negócio que não deu certo<Input value={f.perdido} maxLength={40} onChange={(e) => setF({ ...f, perdido: e.target.value })} className="text-foreground" /></label>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Essas duas sempre existem, porque contratos e clientes dependem delas. O nome é seu.</p>
        </section>

        {saem.length > 0 && (
          <section className="rounded-xl border border-warning/40 bg-warning/5 p-4">
            <h3 className="text-sm font-medium">Para onde vão os leads</h3>
            <p className="mb-3 mt-1 text-xs text-muted-foreground">Estas fases saem do funil e têm leads. Confira o destino sugerido.</p>
            <ul className="space-y-2">{saem.map((x) => <li key={x.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{x.nome} <span className="text-muted-foreground">({contagem[x.id]})</span></span><SelectNative aria-label={`Destino dos leads de ${x.nome}`} value={destino(x.id)} onChange={(e) => setDestinos({ ...destinos, [x.id]: e.target.value })} className="h-8 w-52 max-w-[55%]">{f.fases.map((y) => <option key={y.id} value={y.id}>{y.nome || "Sem nome"}</option>)}<option value="ganho">{f.ganho}</option><option value="perdido">{f.perdido}</option></SelectNative></li>)}</ul>
          </section>
        )}

        <section>
          <h3 className="text-sm font-medium">Depois da venda</h3>
          <p className="mb-3 mt-1 text-xs text-muted-foreground">O lado direito do desenho: do início do trabalho à indicação e ao próximo pedido.</p>
          <Reorder.Group axis="y" values={f.posVenda.map((x) => x.id)} onReorder={(ids) => pos(porIds(f.posVenda, ids))} className="space-y-1.5">
            {f.posVenda.map((x, i) => <LinhaPos key={x.id} f={x} onMudar={(nome) => pos(f.posVenda.map((y) => (y.id === x.id ? { ...y, nome } : y)))} onApagar={() => pos(f.posVenda.filter((y) => y.id !== x.id))} onSeta={(d) => pos(reordenar(f.posVenda, i, i + d))} />)}
          </Reorder.Group>
          <Button type="button" variant="ghost" size="sm" leadingIcon={Plus} className="mt-2" disabled={f.posVenda.length >= MAX_FASES} onClick={() => pos([...f.posVenda, { id: novoId(), nome: "Nova fase" }])}>Adicionar fase</Button>
        </section>
      </div>
      <footer className="flex items-center justify-end gap-2 border-t border-border/60 px-6 py-4">{semNome && <p className="mr-auto text-xs text-danger-text">Toda fase precisa de um nome.</p>}<Button type="button" variant="ghost" onClick={onFechar}>Cancelar</Button><Button type="button" disabled={ocupado || semNome} onClick={salvar}>{ocupado ? "Salvando…" : "Salvar funil"}</Button></footer>
    </>
  );
}
