"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/lib/theme-context";

export function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme} position="bottom-right" />;
}
