import { SettingsForm } from "@/components/dashboard/settings-form";
import { PageHeader } from "@/components/dashboard/ui";
import { repo, isDemo } from "@/lib/data";
import { integrationStatus } from "@/lib/integrations";
import { siteUrl } from "@/lib/site-url";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const [settings, base] = await Promise.all([repo().getSettings(), siteUrl()]);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        eyebrow="Estúdio"
        title="Configurações"
        description="A marca e os dados que aparecem para o seu cliente — nas propostas, nos contratos e nos e-mails."
      />
      <SettingsForm
        settings={settings}
        integrations={integrationStatus()}
        formUrl={`${base}/f`}
        demo={isDemo()}
      />
    </div>
  );
}
