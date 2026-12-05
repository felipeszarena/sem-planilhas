import { redirect } from "next/navigation";
import { requestTime } from "@/lib/time";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireSession } from "@/lib/auth";
import { repo } from "@/lib/data";
import { filaDoDia, paraRetomar } from "@/lib/prospeccao";
import { ShapeProvider } from "@/lib/shape-context";
import { lastTouchOf, leadIdleDays, STALL_DAYS, type StudioSettings } from "@/lib/types";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const r = repo();

  let settings: StudioSettings;
  try {
    settings = await r.getSettings();
  } catch {
    // Banco configurado mas sem tabelas: o wizard cria.
    redirect("/setup");
  }
  if (!session.demo && !settings.onboarded) redirect("/setup");

  const [leads, activities, prospects] = await Promise.all([r.listLeads(), r.listActivities(), r.listProspects()]);
  const now = requestTime();
  const stalled = leads.filter(
    (l) => leadIdleDays(l, lastTouchOf(l, activities), now) >= STALL_DAYS
  ).length;

  return (
    // O dashboard usa cantos "rounded" (idioma interno do painel).
    <ShapeProvider defaultShape="rounded">
      <DashboardShell
        studioName={settings.studio_name}
        logoUrl={settings.logo_url}
        identity={session.email}
        demo={session.demo}
        counts={{
          "/dashboard/leads": stalled,
          "/dashboard/prospeccao": filaDoDia(prospects, now).length + paraRetomar(prospects, now).length,
          "/dashboard/inbox": prospects.filter((p) => p.status === "respondeu").length,
        }}
      >
        {children}
      </DashboardShell>
    </ShapeProvider>
  );
}
