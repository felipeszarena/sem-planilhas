import type { Metadata } from "next";
import { IntakeForm } from "@/components/public/intake-form";
import { PoweredBy, StudioMark, studioStyle } from "@/components/public/studio-chrome";
import { repo } from "@/lib/data";

export async function generateMetadata(): Promise<Metadata> {
  const s = await repo().getSettings();
  return { title: { absolute: `Fale com ${s.studio_name}` } };
}

export default async function IntakePage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const { embed } = await searchParams;
  const studio = await repo().getSettings();
  const form = <IntakeForm services={studio.services} studioName={studio.studio_name} />;

  if (embed === "1") {
    return (
      <div className="bg-background p-1" style={studioStyle(studio)}>
        {form}
      </div>
    );
  }
  return (
    <div className="min-h-dvh bg-background" style={studioStyle(studio)}>
      <div className="mx-auto max-w-xl px-6 py-16 md:py-24">
        <StudioMark studio={studio} label="Contato" />
        <h1 className="mt-8 font-display text-[clamp(1.875rem,4vw,3rem)] leading-[1.05] tracking-tight">
          Vamos conversar sobre o seu projeto.
        </h1>
        <p className="mt-4 mb-10 max-w-md text-base leading-relaxed text-muted-foreground">
          Conte o essencial — {studio.studio_name} responde pessoalmente.
        </p>
        {form}
        <PoweredBy />
      </div>
    </div>
  );
}
