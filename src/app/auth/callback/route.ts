import { NextResponse, type NextRequest } from "next/server";
import { getAppUrl } from "@/lib/app-url";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const appUrl = getAppUrl();
  const code = requestUrl.searchParams.get("code");
  const next = safeNextPath(requestUrl.searchParams.get("next"), "/enroll");

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=Verification+link+is+invalid+or+expired.", appUrl));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/login?error=Verification+link+is+invalid+or+expired.", appUrl));
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/verify-email", appUrl));
  }

  return NextResponse.redirect(new URL(next, appUrl));
}
