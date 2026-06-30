import type { Metadata } from "next";
import Link from "next/link";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Student home" };

type StudentPageProps = {
  searchParams: Promise<{ enrolled?: string }>;
};

export default async function StudentPage({ searchParams }: StudentPageProps) {
  const { sectionId } = await requireStudent();
  const { enrolled } = await searchParams;
  const supabase = await createClient();

  const { data: section, error: sectionError } = await supabase
    .from("course_sections")
    .select("course_id, name, term")
    .eq("id", sectionId)
    .single();

  if (sectionError) throw new Error("Unable to load course section");

  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("code, title")
    .eq("id", section.course_id)
    .single();

  if (courseError) throw new Error("Unable to load course");

  return (
    <main className="shell py-10">
      {enrolled === "1" && <p className="success-message mb-6">Course joined. Your pilot access is ready.</p>}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="card p-6 sm:p-8">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-700">{course.code}</p>
          <h1 className="mt-3 text-3xl font-bold">{course.title}</h1>
          <p className="mt-3 text-slate-600">{section.name} · {section.term}</p>
          <div className="notice mt-7">
            Tutoring chat arrives in Stage 3. Account, verified-email, and enrollment controls are active now.
          </div>
        </section>
        <aside className="card p-6 sm:p-8">
          <h2 className="text-xl font-bold">Pilot setup</h2>
          <ol className="mt-5 grid gap-4 text-slate-600">
            <li><strong className="text-slate-900">1. Account verified</strong><br />Email access confirmed.</li>
            <li><strong className="text-slate-900">2. Course joined</strong><br />Invite code redeemed.</li>
            <li><strong className="text-slate-900">3. Onboarding next</strong><br />Learning preferences arrive in Stage 3.</li>
          </ol>
          <Link className="button button-secondary mt-6 w-full" href="/">Pilot information</Link>
        </aside>
      </div>
    </main>
  );
}

