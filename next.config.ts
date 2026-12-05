import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
  // O wizard /setup lê os .sql em runtime — garante que entrem no bundle
  // da função na Vercel.
  outputFileTracingIncludes: {
    "/setup": ["./supabase/migrations/**/*"],
  },
  // Nenhuma tela abre em iframe de outro site (clickjacking no painel),
  // exceto o formulário público /f, feito para ser embutido. Para a
  // mesma chave, a última regra que casa vence.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }],
      },
      {
        source: "/f",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
    ];
  },
};

export default nextConfig;
