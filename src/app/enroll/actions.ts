"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const enrollmentSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  inviteCode: z.string().trim().min(6).max(128)
});

function enrollmentError(message: string): never {
  redirect(`/enroll?error=${encodeURIComponent(message)}`);
}

export async function redeemInvite(formData: FormData) {
  const parsed = enrollmentSchema.safeParse({
    displayName: formData.get("displayName"),
    inviteCode: formData.get("inviteCode")
  });

  if (!parsed.success) {
    enrollmentError("Enter your name and a valid invite code.");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Fenroll");
  }

  if (!user.email_confirmed_at) {
    redirect("/verify-email");
  }

  const { data: existingProfile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    enrollmentError("Course access could not be checked. Try again later.");
  }

  if (existingProfile && existingProfile.role !== "student") {
    redirect("/instructor");
  }

  const { error } = await supabase.rpc("redeem_invite_code", {
    p_code: parsed.data.inviteCode,
    p_display_name: parsed.data.displayName
  });

  if (error) {
    enrollmentError("Invite code is invalid, expired, or fully used.");
  }

  redirect("/student?enrolled=1");
}
