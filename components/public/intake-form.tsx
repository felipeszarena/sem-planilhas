"use client";

import { useState } from "react";
import { Check, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const BUDGETS = ["Até R$ 5 mil", "R$ 5–10 mil", "R$ 10–20 mil", "R$ 20 mil+", "Ainda não sei"];

/** Formulário de contato → lead no funil. Honeypot `website` invisível (padrão do projeto). */
export function IntakeForm({ services, studioName }: { services: string[]; studioName: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [service, setService] = useState<string | null>(null);
  const [budget, setBudget] = useState<string | null>(null);

  if (state === "done") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-border/60 bg-card px-6 py-14 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success-text">
          <Check className="h-6 w-6" />
        </span>
        <h2 className="font-display text-xl tracking-tight">Recebido.</h2>
        <p className="max-w-xs text-sm text-muted-foreground">
          {studioName} vai ler com calma e responder no seu e-mail em breve.
        </p>
      </div>
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setState("sending");
    try {
      const res = await fetch("/api/public/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, service, budget }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("done");
    } catch {
      setState("idle");
      toast.error("Não foi possível enviar", { description: "Confira os campos e tente de novo." });
    }
  }

  const chip = (active: boolean) =>
    cn(
      "min-h-9 rounded-full border px-3 py-1.5 text-xs transition-colors",
      active
        ? "border-foreground bg-foreground text-background"
        : "border-border/60 text-muted-foreground hover:border-border hover:text-foreground"
    );

  return (
    <form onSubmit={submit} className="space-y-6 rounded-lg border border-border/60 bg-card p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs text-muted-foreground">
          Nome *
          <Input name="name" required autoComplete="name" />
        </label>
        <label className="space-y-1.5 text-xs text-muted-foreground">
          E-mail *
          <Input name="email" type="email" required autoComplete="email" />
        </label>
        <label className="space-y-1.5 text-xs text-muted-foreground">
          Empresa / projeto
          <Input name="company" autoComplete="organization" />
        </label>
        <label className="space-y-1.5 text-xs text-muted-foreground">
          WhatsApp
          <Input name="whatsapp" autoComplete="tel" placeholder="+55 11 90000-0000" />
        </label>
      </div>
      {services.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs text-muted-foreground">O que você precisa?</legend>
          <div className="flex flex-wrap gap-1.5">
            {services.map((s) => (
              <button key={s} type="button" aria-pressed={service === s} onClick={() => setService(service === s ? null : s)} className={chip(service === s)}>
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="space-y-2">
        <legend className="mb-2 text-xs text-muted-foreground">Orçamento previsto</legend>
        <div className="flex flex-wrap gap-1.5">
          {BUDGETS.map((b) => (
            <button key={b} type="button" aria-pressed={budget === b} onClick={() => setBudget(budget === b ? null : b)} className={chip(budget === b)}>
              {b}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1.5 text-xs text-muted-foreground">
        Conte um pouco do projeto
        <Textarea name="message" rows={4} placeholder="Contexto, prazo, referências…" />
      </label>
      {/* Honeypot: invisível para pessoas, irresistível para bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <Button type="submit" className="w-full hover:shadow-[0_0_0_1px_var(--studio)]" loading={state === "sending"} leadingIcon={Send}>
        Enviar
      </Button>
    </form>
  );
}
