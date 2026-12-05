import "server-only";
import { dbConfigured } from "@/lib/db";
import { demoRepo } from "./demo";
import { supabaseRepo } from "./supabase";
import type { Repo } from "./repo";

export type { Repo } from "./repo";

/** Supabase quando as envs existem; senão, modo demo em memória. */
export function repo(): Repo {
  return dbConfigured() ? supabaseRepo : demoRepo;
}

export function isDemo(): boolean {
  return !dbConfigured();
}
