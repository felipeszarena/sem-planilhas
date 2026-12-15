import { NextResponse } from "next/server";
import { authConfigured, createAuthClient } from "@/lib/auth";
import { siteUrl } from "@/lib/site-url";

export async function POST() {
  if (authConfigured()) {
    const supabase = await createAuthClient();
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(new URL("/login", await siteUrl()), { status: 303 });
}
