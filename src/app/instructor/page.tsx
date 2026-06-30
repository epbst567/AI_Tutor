import type { Metadata } from "next";
import { requireInstructor } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Instructor home" };

type CourseSummary = {
  id: string;
  code: string;
  title: string;
};

export default async function InstructorPage() {
  const { profile, memberships } = await requireInstructor();
  const supabase = await createClient();
  let query = supabase.from("courses").select("id, code, title").order("code");

  if (profile.role !== "admin") {
    query = query.in("id", memberships.map((membership) => membership.course_id));
  }

  const { data, error } = await query;
  if (error) throw new Error("Unable to load instructor courses");
  const courses = (data ?? []) as CourseSummary[];

  return (
    <main className="shell py-10">
      <section className="card p-6 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-700">Pilot administration</p>
        <h1 className="mt-3 text-3xl font-bold">Instructor home</h1>
        <p className="mt-3 max-w-2xl leading-7 text-slate-600">
          Course membership controls this area. Content tools and activity dashboard arrive in later pilot stages.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-xl font-bold">Authorized courses</h2>
        {courses.length === 0 ? (
          <p className="notice mt-4">No course membership is configured.</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {courses.map((course) => (
              <article className="card p-5" key={course.id}>
                <p className="text-sm font-bold text-blue-700">{course.code}</p>
                <h3 className="mt-2 text-lg font-bold">{course.title}</h3>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
