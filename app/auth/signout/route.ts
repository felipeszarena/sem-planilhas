import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, createAuthClient } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (authConfigured()) {
    const supabase = await createAuthClient();
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(new URL("/login", req.nextUrl), { status: 303 });
}
