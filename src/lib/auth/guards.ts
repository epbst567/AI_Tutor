import "server-only";

import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "student" | "instructor" | "admin";

export type Profile = {
  user_id: string;
  institution_id: string;
  display_name: string;
  role: AppRole;
};

export async function requireVerifiedUser(nextPath: string): Promise<User> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (!user.email_confirmed_at) {
    redirect("/verify-email");
  }

  return user;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, institution_id, display_name, role")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Unable to load account profile");
  }

  return data as Profile | null;
}

export async function requireStudent() {
  const user = await requireVerifiedUser("/student");
  const profile = await getProfile(user.id);

  if (!profile) {
    redirect("/enroll");
  }

  if (profile.role !== "student") {
    redirect("/instructor");
  }

  const supabase = await createClient();
  const { data: enrollment, error } = await supabase
    .from("enrollments")
    .select("section_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error("Unable to verify course enrollment");
  }

  if (!enrollment) {
    redirect("/enroll");
  }

  return { user, profile, sectionId: enrollment.section_id as string };
}

export async function requireInstructor() {
  const user = await requireVerifiedUser("/instructor");
  const profile = await getProfile(user.id);

  if (!profile) {
    redirect("/enroll");
  }

  if (profile.role === "student") {
    redirect("/student");
  }

  const supabase = await createClient();
  const { data: memberships, error } = await supabase
    .from("course_memberships")
    .select("course_id, membership_role")
    .eq("user_id", user.id);

  if (error) {
    throw new Error("Unable to verify instructor access");
  }

  if (profile.role !== "admin" && (!memberships || memberships.length === 0)) {
    redirect("/login?error=Instructor+course+access+is+not+configured.");
  }

  return { user, profile, memberships: memberships ?? [] };
}

