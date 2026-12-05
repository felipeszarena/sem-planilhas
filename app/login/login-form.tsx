"use client";

import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestMagicLink } from "./actions";

export function LoginForm() {
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <div className="rounded-lg border border-border/60 bg-card p-6 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Confira sua caixa de entrada.</p>
        <p className="mt-2">
          Se este e-mail tiver acesso, o link de entrada chega em instantes. Não chegou? Veja o spam ou confira se o
          e-mail está em <span className="font-mono text-xs">OWNER_EMAILS</span>.
        </p>
      </div>
    );
  }
  return (
    <form
      className="space-y-3"
      action={(form) =>
        startTransition(async () => {
          await requestMagicLink(String(form.get("email") ?? ""));
          setSent(true);
        })
      }
    >
      <Input name="email" type="email" required placeholder="voce@estudio.com" autoComplete="email" aria-label="E-mail" />
      <Button type="submit" className="w-full" leadingIcon={Mail} loading={pending}>
        Receber link de acesso
      </Button>
    </form>
  );
}
