import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { redeemInvite } from "./actions";
import { AuthCard } from "@/components/auth-card";
import { getProfile, requireVerifiedUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Enter invite code" };

type EnrollPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function EnrollPage({ searchParams }: EnrollPageProps) {
  const user = await requireVerifiedUser("/enroll");
  const profile = await getProfile(user.id);
  const { error } = await searchParams;

  if (profile && profile.role !== "student") {
    redirect("/instructor");
  }

  if (profile) {
    const supabase = await createClient();
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    if (enrollment) redirect("/student");
  }

  return (
    <AuthCard eyebrow="Course enrollment" title="Enter invite code" description="Your instructor provides one pilot course code.">
      {error && <p className="error-message mb-5" role="alert">{error}</p>}
      <form action={redeemInvite} className="grid gap-5">
        <div className="field">
          <label htmlFor="displayName">Display name</label>
          <input autoComplete="name" defaultValue={profile?.display_name ?? ""} id="displayName" maxLength={120} name="displayName" required />
        </div>
        <div className="field">
          <label htmlFor="inviteCode">Invite code</label>
          <input autoCapitalize="characters" autoComplete="off" id="inviteCode" name="inviteCode" required spellCheck={false} />
        </div>
        <button className="button w-full" type="submit">Join course</button>
      </form>
      <p className="notice mt-6 text-sm">Codes expire and have limited uses. Ask your instructor for help if your code is not accepted.</p>
    </AuthCard>
  );
}
