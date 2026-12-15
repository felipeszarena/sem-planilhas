import { NextResponse, type NextRequest } from "next/server";
import { createAuthClient } from "@/lib/auth";
import { siteUrl } from "@/lib/site-url";

/** Magic link padrão do Supabase (PKCE: troca o code pela sessão). */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/dashboard", await siteUrl()));
  }
  return NextResponse.redirect(new URL("/login?error=1", await siteUrl()));
}
