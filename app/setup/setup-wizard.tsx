"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, Database, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/dashboard/ui";
import { saveSettings } from "@/app/dashboard/actions";
import type { StudioSettings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { runMigrationsAction } from "./actions";

interface Check {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
}

function StepHeader({ n, title, done }: { n: number; title: string; done: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs",
          done ? "border-success/40 bg-success/15 text-success-text" : "border-border/60 text-muted-foreground"
        )}
      >
        {done ? <Check className="h-3.5 w-3.5" /> : String(n).padStart(2, "0")}
      </span>
      <h2 className="text-sm font-medium">{title}</h2>
    </div>
  );
}

export function SetupWizard({
  checks,
  canMigrate,
  migrated,
  sql,
  settings,
}: {
  checks: Check[];
  canMigrate: boolean;
  migrated: boolean;
  sql: string;
  settings: StudioSettings | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const required = checks.filter((c) => ["db", "auth", "owners"].includes(c.key));
  const envsOk = required.every((c) => c.ok);

  return (
    <ol className="space-y-6">
      <li className="rounded-lg border border-border/60 bg-card/40 p-5">
        <StepHeader n={1} title="Variáveis de ambiente" done={envsOk} />
        <ul className="mt-4 divide-y divide-border/60 rounded-lg border border-border/60">
          {checks.map((c) => (
            <li key={c.key} className="flex items-center gap-3 px-3 py-2.5">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", c.ok ? "bg-success" : "bg-warning")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm">{c.label}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{c.detail}</p>
              </div>
              <span className={cn("font-mono text-[10px]", c.ok ? "text-success-text" : "text-warning-text")}>
                {c.ok ? "OK" : required.includes(c) ? "FALTA" : "OPCIONAL"}
              </span>
            </li>
          ))}
        </ul>
        {!envsOk && (
          <p className="mt-3 text-xs text-muted-foreground">
            Na Vercel: Project → Settings → Environment Variables. Depois de salvar, faça um redeploy e recarregue esta
            página. A integração Supabase do marketplace da Vercel preenche as três primeiras sozinha.
          </p>
        )}
      </li>

      <li className={cn("rounded-lg border border-border/60 bg-card/40 p-5", !envsOk && "opacity-50")}>
        <StepHeader n={2} title="Criar as tabelas" done={migrated} />
        {migrated ? (
          <p className="mt-3 text-sm text-muted-foreground">Banco pronto. Tabelas criadas e versionadas.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {canMigrate ? (
              <Button
                leadingIcon={Database}
                loading={pending}
                disabled={!envsOk}
                onClick={() =>
                  startTransition(async () => {
                    const res = await runMigrationsAction();
                    if (res.ok) {
                      toast.success("Tabelas criadas");
                      router.refresh();
                    } else toast.error("Não deu certo", { description: res.error });
                  })
                }
              >
                Criar tabelas automaticamente
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                Sem conexão direta ao Postgres: copie o SQL abaixo, cole no <span className="font-medium text-foreground">SQL Editor</span> do
                Supabase e clique em Run.
              </p>
            )}
            <details className="rounded-lg border border-border/60">
              <summary className="cursor-pointer px-3 py-2 text-xs text-muted-foreground">Ver SQL ({sql.split("\n").length} linhas)</summary>
              <pre className="max-h-64 overflow-auto border-t border-border/60 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">{sql}</pre>
            </details>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                leadingIcon={Copy}
                onClick={() => navigator.clipboard.writeText(sql).then(() => toast.success("SQL copiado"))}
              >
                Copiar SQL
              </Button>
              <Button size="sm" variant="ghost" leadingIcon={RefreshCw} onClick={() => router.refresh()}>
                Verificar de novo
              </Button>
            </div>
          </div>
        )}
      </li>

      <li className={cn("rounded-lg border border-border/60 bg-card/40 p-5", !migrated && "opacity-50")}>
        <StepHeader n={3} title="Seu estúdio" done={Boolean(settings?.onboarded)} />
        <form
          className="mt-4 space-y-4"
          action={(form) =>
            startTransition(async () => {
              const res = await saveSettings(form);
              if (res.ok) {
                toast.success("Tudo pronto");
                router.push("/dashboard");
              } else toast.error(res.error ?? "Erro");
            })
          }
        >
          <fieldset disabled={!migrated} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome do estúdio *" htmlFor="st-name">
              <Input id="st-name" name="studio_name" required defaultValue={settings?.onboarded ? settings.studio_name : ""} />
            </Field>
            <Field label="E-mail do estúdio" htmlFor="st-email" hint="Recebe os avisos de lead, aceite e assinatura.">
              <Input id="st-email" name="email" type="email" defaultValue={settings?.email ?? ""} />
            </Field>
            <Field label="Razão social / nome completo" htmlFor="st-legal">
              <Input id="st-legal" name="legal_name" defaultValue={settings?.legal_name ?? ""} />
            </Field>
            <Field label="CNPJ / CPF / NIF" htmlFor="st-tax">
              <Input id="st-tax" name="tax_id" defaultValue={settings?.tax_id ?? ""} />
            </Field>
            <Field label="Quem assina os contratos" htmlFor="st-signer">
              <Input id="st-signer" name="signer_name" defaultValue={settings?.signer_name ?? ""} />
            </Field>
            <Field label="Cargo" htmlFor="st-role">
              <Input id="st-role" name="signer_role" defaultValue={settings?.signer_role ?? "Sócio(a)"} />
            </Field>
            {/* Campos que o saveSettings espera — completados depois em Configurações. */}
            <input type="hidden" name="accent" value={settings?.accent ?? "#8E90A1"} />
            <input type="hidden" name="services" value={(settings?.services ?? []).join("\n")} />
            <input type="hidden" name="address" value={settings?.address ?? ""} />
            <input type="hidden" name="whatsapp" value={settings?.whatsapp ?? ""} />
            <input type="hidden" name="logo_url" value={settings?.logo_url ?? ""} />
            {(settings?.reminders ?? true) && <input type="hidden" name="reminders" value="on" />}
          </fieldset>
          <Button type="submit" disabled={!migrated} loading={pending}>
            Concluir e abrir o dashboard
          </Button>
        </form>
      </li>
    </ol>
  );
}
