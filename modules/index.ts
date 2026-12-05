import type { ModuleManifest } from "@/lib/modules";

/**
 * Módulos instalados. Vazio na edição Community — o CI do repositório
 * público recusa qualquer outra coisa aqui (`scripts/guarda-publico.mjs`).
 * Ver `lib/modules.ts`.
 */
export const MODULES: ModuleManifest[] = [];
