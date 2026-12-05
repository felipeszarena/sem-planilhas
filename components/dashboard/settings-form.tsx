"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Copy, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Panel } from "@/components/dashboard/ui";
import { saveSettings } from "@/app/dashboard/actions";
import { type StudioSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface IntegrationStatus {
  label: string;
  ok: boolean;
  detail: string;
}

export function SettingsForm({
  settings,
  integrations,
  formUrl,
  demo,
}: {
  settings: StudioSettings;
  integrations: IntegrationStatus[];
  formUrl: string;
  demo: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [accent, setAccent] = useState(settings.accent);
  const embed = `<iframe src="${formUrl}?embed=1" style="width:100%;min-height:720px;border:0" title="Contato"></iframe>`;

  return (
    <form
      className="space-y-6"
      action={(form) =>
        startTransition(async () => {
          const res = await saveSettings(form);
          if (res.ok) toast.success("Configurações salvas");
          else toast.error(res.error ?? "Erro ao salvar");
        })
      }
    >
      <Panel title="Marca do estúdio">
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <Field label="Nome público" htmlFor="s-name" hint="Aparece no dashboard, nas propostas e nos e-mails.">
            <Input id="s-name" name="studio_name" defaultValue={settings.studio_name} required />
          </Field>
          <Field label="URL do logo" htmlFor="s-logo" hint="Imagem quadrada (PNG/SVG). Sem logo, usamos a inicial.">
            <Input id="s-logo" name="logo_url" defaultValue={settings.logo_url ?? ""} placeholder="https://…/logo.png" />
          </Field>
          <Field label="Cor de destaque" htmlFor="s-accent" hint="Usada com moderação nas páginas públicas (hover, marca).">
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Escolher cor"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded-lg border border-input bg-transparent"
              />
              <Input
                id="s-accent"
                name="accent"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                pattern="#[0-9a-fA-F]{6}"
                className="font-mono"
              />
            </div>
          </Field>
        </div>
      </Panel>

      <Panel title="Dados da contratada">
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <Field label="Razão social / nome completo" htmlFor="s-legal">
            <Input id="s-legal" name="legal_name" defaultValue={settings.legal_name} />
          </Field>
          <Field label="CNPJ / CPF / NIF" htmlFor="s-tax">
            <Input id="s-tax" name="tax_id" defaultValue={settings.tax_id} />
          </Field>
          <Field label="Endereço" htmlFor="s-address" className="sm:col-span-2">
            <Input id="s-address" name="address" defaultValue={settings.address} />
          </Field>
          <Field label="E-mail do estúdio" htmlFor="s-email" hint="Recebe avisos de lead novo, aceite e assinatura.">
            <Input id="s-email" name="email" type="email" defaultValue={settings.email} />
          </Field>
          <Field label="WhatsApp" htmlFor="s-wpp">
            <Input id="s-wpp" name="whatsapp" defaultValue={settings.whatsapp} />
          </Field>
          <Field label="Quem assina pelo estúdio" htmlFor="s-signer">
            <Input id="s-signer" name="signer_name" defaultValue={settings.signer_name} />
          </Field>
          <Field label="Cargo" htmlFor="s-role">
            <Input id="s-role" name="signer_role" defaultValue={settings.signer_role} />
          </Field>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Funil">
          <div className="space-y-3 p-4 text-sm text-muted-foreground">
            <p>Tipo de funil, nomes, ordem e fases ficam no próprio quadro de leads.</p>
            <Button size="sm" variant="secondary" render={<Link href="/dashboard/leads?configurar=1" />}>Configurar funil</Button>
          </div>
        </Panel>
        <Panel title="Serviços oferecidos">
          <div className="space-y-2 p-4">
            <Textarea name="services" rows={8} defaultValue={settings.services.join("\n")} aria-label="Serviços, um por linha" />
            <p className="text-[11px] text-muted-foreground">
              Um por linha. Viram as opções do formulário público e as sugestões no cadastro de leads.
            </p>
          </div>
        </Panel>
      </div>

      <Panel title="Lembretes de vencimento">
        <label className="flex items-start gap-3 p-4 text-sm">
          <input type="checkbox" name="reminders" defaultChecked={settings.reminders} className="mt-1" />
          <span>
            Lembrar o cliente por e-mail 3 dias antes, no dia e 3 e 7 dias depois do vencimento de cada parcela em aberto.
            <span className="mt-1 block text-xs text-muted-foreground">
              Precisa do Resend e da variável CRON_SECRET (veja o README). O lembrete leva o link ou o Pix da parcela.
            </span>
          </span>
        </label>
      </Panel>

      <div className="sticky bottom-4 z-10 flex justify-end">
        <Button type="submit" leadingIcon={Save} loading={pending} className="shadow-2xl">
          Salvar configurações
        </Button>
      </div>

      <Panel title="Formulário público de contato">
        <div className="space-y-3 p-4">
          <p className="text-sm text-muted-foreground">
            Todo envio vira um lead em “Novo” e você recebe um aviso por e-mail. Use o link direto ou embuta no seu site.
          </p>
          <div className="flex flex-wrap gap-2">
            <Input readOnly value={formUrl} className="h-8 flex-1 font-mono text-xs" aria-label="Link do formulário" />
            <Button
              type="button"
              size="sm"
              variant="outline"
              leadingIcon={Copy}
              onClick={() => navigator.clipboard.writeText(formUrl).then(() => toast.success("Link copiado"))}
            >
              Link
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              leadingIcon={Copy}
              onClick={() => navigator.clipboard.writeText(embed).then(() => toast.success("Código do embed copiado"))}
            >
              Embed
            </Button>
          </div>
        </div>
      </Panel>

      <Panel title="Integrações">
        <ul className="divide-y divide-border/60">
          {integrations.map((i) => (
            <li key={i.label} className="flex items-center gap-3 px-4 py-3">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", i.ok ? "bg-success" : "bg-warning")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm">{i.label}</p>
                <p className="text-xs text-muted-foreground">{i.detail}</p>
              </div>
              <span className={cn("font-mono text-[10px]", i.ok ? "text-success-text" : "text-warning-text")}>
                {i.ok ? "ATIVO" : "PENDENTE"}
              </span>
            </li>
          ))}
        </ul>
        {demo && (
          <p className="border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
            Modo demo: as alterações valem até o servidor reiniciar. Configure o Supabase para salvar de verdade — veja o
            README.
          </p>
        )}
      </Panel>
    </form>
  );
}
