"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { recomecarDemo } from "@/app/dashboard/prospeccao/actions";
import { Button } from "@/components/ui/button";
export function RecomecarDemo() {
  const [ocupado, start] = useTransition();
  const router = useRouter();
  return <section className="border-t border-border/60 pt-6"><h3 className="text-base font-medium">Testar de novo</h3><p className="mb-4 mt-1 text-sm text-muted-foreground">Apaga o que você fez no demo e volta para o primeiro passo.</p><Button type="button" variant="secondary" disabled={ocupado} onClick={() => start(async () => { await recomecarDemo(); router.push("/comecar"); })}>Recomeçar o demo</Button></section>;
}
