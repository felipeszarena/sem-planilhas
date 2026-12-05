import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isDemo } from "@/lib/data";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getSession();
  if (isDemo() || session) redirect("/dashboard");
  const { error } = await searchParams;
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm">
        <p className="label-micro">Sem Planilhas</p>
        <h1 className="mt-3 font-display text-3xl tracking-tight">Entrar</h1>
        <p className="mb-8 mt-2 text-sm text-muted-foreground">Sem senha: mandamos um link de acesso para o seu e-mail.</p>
        {error && (
          <p className="mb-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger-text">
            Link inválido ou expirado. Peça um novo.
          </p>
        )}
        <LoginForm />
      </div>
    </div>
  );
}
