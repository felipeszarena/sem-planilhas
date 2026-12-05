import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider, THEME_BOOT_SCRIPT } from "@/lib/theme-context";
import { ShapeProvider } from "@/lib/shape-context";
import { ThemedToaster } from "@/components/themed-toaster";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Sem Planilhas", template: "%s | Sem Planilhas" },
  description:
    "Quem abordar hoje, o que dizer, e cada conversa até o contrato. Código aberto.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Script
          id="theme-boot"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }}
        />
        <ThemeProvider>
          {/* square: idioma boxy das telas voltadas ao cliente final (proposta,
              contrato, formulário). O dashboard volta para "rounded" no próprio
              layout — mesma regra do design system. */}
          <ShapeProvider defaultShape="square">{children}</ShapeProvider>
          <ThemedToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
