"use server";

import { revalidatePath } from "next/cache";
import { assertSession } from "@/lib/auth";
import { runMigrations } from "@/lib/migrate";

export async function runMigrationsAction(): Promise<{ ok: boolean; error?: string; applied?: string[] }> {
  await assertSession();
  try {
    const { applied } = await runMigrations();
    revalidatePath("/setup");
    return { ok: true, applied };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Falha ao rodar migrations" };
  }
}
