"use client";

import { Children, isValidElement, useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { DropdownContent, DropdownEmpty, DropdownMenu, DropdownSearch, DropdownTrigger } from "@/components/fluid/dropdown";
import { MenuItem } from "@/components/fluid/menu-item";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Opcao = { value: string; label: string; disabled?: boolean };
const texto = (n: ReactNode): string => Children.toArray(n).map((c) => (isValidElement<{ children?: ReactNode }>(c) ? texto(c.props.children) : String(c))).join("");
const ler = (children: ReactNode): Opcao[] =>
  Children.toArray(children).flatMap((c) => {
    if (!isValidElement<{ value?: string; disabled?: boolean; children?: ReactNode }>(c)) return [];
    const label = texto(c.props.children);
    return [{ value: c.props.value ?? label, label, disabled: c.props.disabled }];
  });
const simples = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export interface SelecionarProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  /** Mesma forma do campo nativo, para trocar um pelo outro sem mudar a tela. */
  onChange?: (e: { target: { value: string } }) => void;
  /** <option>s, como no campo nativo. */
  children?: ReactNode;
}

/** Campo de escolha do app: Dropdown do Fluid, com busca quando a lista é longa. */
export function Selecionar({ id, name, value, defaultValue, disabled, className, "aria-label": rotulo, onChange, children }: SelecionarProps) {
  const opcoes = ler(children);
  const proprio = useId();
  const [interno, setInterno] = useState(defaultValue ?? opcoes[0]?.value ?? "");
  const [q, setQ] = useState("");
  const atual = value ?? interno;
  const escolhida = opcoes.find((o) => o.value === atual) ?? opcoes[0];
  const longa = opcoes.length > 9;
  const visiveis = longa && q.trim() ? opcoes.filter((o) => simples(o.label).includes(simples(q.trim()))) : opcoes;
  const marcada = visiveis.findIndex((o) => o.value === escolhida?.value);
  const escolher = (v: string) => { setInterno(v); if (v !== atual) onChange?.({ target: { value: v } }); };
  return (
    <>
      {name && <input type="hidden" name={name} value={escolhida?.value ?? ""} disabled={disabled} />}
      <DropdownMenu>
        <DropdownTrigger
          disabled={disabled}
          render={
            <button
              type="button"
              id={id ?? proprio}
              aria-label={rotulo ? `${rotulo}: ${escolhida?.label ?? ""}` : undefined}
              className={cn("group/sel flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-sm text-foreground outline-none transition-colors hover:border-ring/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-expanded:border-ring/60 aria-expanded:bg-secondary disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30", className)}
            >
              <span className="min-w-0 flex-1 truncate">{escolhida?.label}</span>
              <ChevronDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-aria-expanded/sel:rotate-180" />
            </button>
          }
        />
        <DropdownContent className="min-w-44 max-w-[min(24rem,calc(100vw-2rem))]" collisionPadding={8} checkedIndex={marcada < 0 ? undefined : marcada}>
          {longa && <DropdownSearch value={q} onValueChange={setQ} placeholder="Buscar" aria-label="Buscar opção" />}
          {visiveis.map((o, i) => <MenuItem key={o.value} index={i} label={o.label} checked={o.value === escolhida?.value} disabled={o.disabled} onSelect={() => escolher(o.value)} />)}
          {longa && !visiveis.length && <DropdownEmpty>Nada encontrado</DropdownEmpty>}
        </DropdownContent>
      </DropdownMenu>
    </>
  );
}

const OUTRO = "__outro";
/** Escolhe da lista ou escreve outro. */
export function EscolherOuEscrever({ id, name, opcoes, rotulo, vazio = "Não definido" }: { id?: string; name: string; opcoes: string[]; rotulo: string; vazio?: string }) {
  const [v, setV] = useState("");
  const escrevendo = v === OUTRO;
  return (
    <div className="space-y-2">
      <Selecionar id={id} name={escrevendo ? undefined : name} value={v} onChange={(e) => setV(e.target.value)}><option value="">{vazio}</option>{opcoes.map((o) => <option key={o} value={o}>{o}</option>)}<option value={OUTRO}>Outro, vou escrever</option></Selecionar>
      {escrevendo && <Input name={name} autoFocus aria-label={rotulo} placeholder={rotulo} maxLength={120} />}
    </div>
  );
}
