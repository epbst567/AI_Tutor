import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(join(process.cwd(), "supabase/migrations/202606300001_storage_policy_split.sql"), "utf8");

describe("course-content Storage policy split", () => {
  it("gives students only published released classifications", () => {
    expect(migration).toContain("create policy course_content_student_select");
    expect(migration).toContain("d.status = 'published'");
    expect(migration).toContain("d.classification in ('student_material', 'practice_questions')");
  });

  it("authorizes instructors through course membership", () => {
    expect(migration).toContain("create policy course_content_instructor_select");
    expect(migration).toContain("app.is_course_instructor(d.course_id)");
  });
});

