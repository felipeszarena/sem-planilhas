import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createAuthClient } from "@/lib/auth";
import { siteUrl } from "@/lib/site-url";

/** Magic link enviado pelo Resend. Redireciona pela URL pública (atrás de proxy, req.nextUrl aponta para localhost) (token_hash gerado no servidor). */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = (url.searchParams.get("type") ?? "magiclink") as EmailOtpType;
  if (tokenHash) {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL("/dashboard", await siteUrl()));
  }
  return NextResponse.redirect(new URL("/login?error=1", await siteUrl()));
}
