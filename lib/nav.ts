import {
  CalendarClock,
  FileSignature,
  Inbox,
  Plug,
  Radar,
  Target,
  FileText,
  LayoutGrid,
  Settings,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { MODULES } from "@/modules";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const CORE_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Prospecção",
    items: [
      { href: "/dashboard/prospeccao", label: "Prospecção", icon: Radar },
      { href: "/dashboard/inbox", label: "Inbox", icon: Inbox },
      { href: "/dashboard/negocio", label: "Meu negócio", icon: Target },
      { href: "/dashboard/rotinas", label: "Rotinas", icon: CalendarClock },
      { href: "/dashboard/conexoes", label: "Conexões", icon: Plug },
    ],
  },
  {
    label: "Comercial",
    items: [
      { href: "/dashboard", label: "Visão geral", icon: LayoutGrid },
      { href: "/dashboard/leads", label: "Leads", icon: Workflow },
      { href: "/dashboard/proposals", label: "Propostas", icon: FileText },
      { href: "/dashboard/contracts", label: "Contratos", icon: FileSignature },
    ],
  },
  {
    label: "Relacionamento",
    items: [
      { href: "/dashboard/clients", label: "Clientes", icon: Users },
      { href: "/dashboard/receivables", label: "Recebimentos", icon: Wallet },
    ],
  },
  {
    label: "Estúdio",
    items: [{ href: "/dashboard/settings", label: "Configurações", icon: Settings }],
  },
];

/**
 * Menu do núcleo + itens dos módulos instalados (`modules/index.ts`). Item
 * de grupo que não existe cria o grupo antes de "Estúdio".
 */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = MODULES.flatMap((m) => m.nav ?? []).reduce(
  (groups, { group, ...item }) => {
    const existing = groups.find((g) => g.label === group);
    if (existing) existing.items.push(item);
    else groups.splice(groups.length - 1, 0, { label: group, items: [item] });
    return groups;
  },
  CORE_GROUPS.map((g) => ({ ...g, items: [...g.items] }))
);

export function isActive(pathname: string, href: string): boolean {
  return href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}

export function breadcrumb(pathname: string): { group: string; page: string } {
  for (const g of NAV_GROUPS) {
    const hit = [...g.items].reverse().find((i) => isActive(pathname, i.href));
    if (hit) return { group: g.label, page: hit.label };
  }
  return { group: "Comercial", page: "Visão geral" };
}
