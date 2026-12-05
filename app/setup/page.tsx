import Link from "next/link";
import { redirect } from "next/navigation";
import { authConfigured, getSession } from "@/lib/auth";
import { isDemo, repo } from "@/lib/data";
import { integrationStatus } from "@/lib/integrations";
import { appliedVersions, databaseUrl, migrationFiles } from "@/lib/migrate";
import { versaoAtende } from "@/lib/modules";
import { CORE_VERSION } from "@/lib/version";
import { MODULES } from "@/modules";
import { SetupWizard } from "./setup-wizard";

export const metadata = { title: "Configuração inicial" };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const demo = isDemo();
  // Com auth disponível, só o dono configura (evita que um estranho “adote” o deploy).
  if (!demo && authConfigured() && !(await getSession())) redirect("/login");

  const [files, applied] = await Promise.all([migrationFiles(), appliedVersions()]);
  const migrated = applied != null && files.every((f) => applied.includes(f.version));
  const settings = migrated ? await repo().getSettings().catch(() => null) : null;
  // Módulo que não aceita esta versão do núcleo: avisa antes de quebrar.
  const incompatible = MODULES.filter((m) => !versaoAtende(m.core, CORE_VERSION));

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-2xl px-6 py-16">
        <p className="font-medium tracking-tight">Sem Planilhas</p>
        <p className="label-micro mt-8">Sem Planilhas · configuração inicial</p>
        <h1 className="mt-3 font-display text-[clamp(1.875rem,4vw,2.75rem)] leading-[1.05] tracking-tight">
          Três passos e o seu Sem Planilhas está no ar.
        </h1>
        <p className="mb-10 mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
          Tudo roda na sua conta — Vercel, Supabase e Resend. Seus dados e os dos seus clientes nunca passam por nós.
        </p>
        {demo && (
          <div className="mb-6 rounded-lg border border-info/40 bg-info/10 p-4 text-sm text-info-text">
            Sem banco configurado, o app roda em <strong>modo demo</strong> com dados fictícios.{" "}
            <Link href="/dashboard" className="underline underline-offset-4">
              Explorar o demo
            </Link>
          </div>
        )}
        {incompatible.length > 0 && (
          <div className="mb-6 rounded-lg border border-danger/40 bg-danger/10 p-4 text-sm text-danger-text">
            {incompatible.map((m) => (
              <p key={m.key}>
                O módulo {m.label} {m.version} pede o núcleo {m.core}; este é o {CORE_VERSION}. Atualize o módulo antes de
                continuar.
              </p>
            ))}
          </div>
        )}
        <SetupWizard
          checks={integrationStatus()}
          canMigrate={Boolean(databaseUrl())}
          migrated={migrated}
          sql={files.map((f) => f.sql).join("\n\n")}
          settings={settings}
        />
      </div>
    </div>
  );
}
