import { NextResponse, type NextRequest } from "next/server";
import { createAuthClient } from "@/lib/auth";

/** Magic link padrão do Supabase (PKCE: troca o code pela sessão). */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }
  return NextResponse.redirect(new URL("/login?error=1", req.nextUrl));
}
